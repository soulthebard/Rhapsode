/**
 * Reads a pasted Discord announcement and suggests what each line is. It is local
 * and deterministic, and it only suggests: the manager reviews every mapping.
 * Anything it does not recognize stays static text. It never looks anyone up.
 * The directory only helps it find where a saved legacy handle ends.
 *
 * Every pattern is anchored and bounded, so long or hostile lines stay quick.
 */
import { identityKey } from "./identity";
import type { Singer } from "./model";
import type { SingerToken } from "./singer-input";

export const SOURCE_LIMIT = 32_000;
/** Longer lines are never read for singers. */
export const LINE_LIMIT = 600;

export type SingerRole = "current" | "next" | "waiting" | "held";
export type Role = SingerRole | "static" | "exclude";

/** A singer written on a line, as a span of that line. */
export interface SingerSpan {
  readonly from: number;
  readonly to: number;
  readonly token: SingerToken;
}

export interface Heading {
  readonly role: SingerRole;
  /** The heading's words, lowercased, without decoration. */
  readonly label: string;
  /** Where any inline value starts. */
  readonly valueFrom: number;
  /** True when a colon or similar introduces a value. */
  readonly introducesValue: boolean;
}

export interface LineAnalysis {
  readonly text: string;
  readonly blank: boolean;
  readonly fence: boolean;
  readonly heading?: Heading;
  /** Singers this line would hold if it belongs to a singer section. */
  readonly singers: readonly SingerSpan[];
  readonly layout: "inline" | "row" | "none";
  /** A written "nobody" such as `(none)`, which stands for an empty list. */
  readonly emptyMarker?: { readonly from: number; readonly to: number };
  /** The line begins with a bullet or a number. */
  readonly bulleted: boolean;
}

const CUSTOM_EMOJI = /^<a?:\w{1,32}:[0-9]{1,20}>/;
const SHORTCODE = /^:[a-z0-9_+-]{1,32}:/i;
const PICTOGRAPH = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|‍|⃣|️|\p{Emoji_Modifier})/u;
const NUMBERING = /^(?:[([`]?[0-9]{1,3}`?(?:[.):\]]|(?<=`[0-9]{1,3}`))(?=\s|[^0-9]|$)|[0-9]{1,3}\s{1,4}[-–—](?=\s))/;
const BULLET = /^(?:[-+>•‣◦▪▫▸►▹➤➜→»↳↪·∙○●▶☛✦✧]|\*(?!\*))(?=\s|$)/;
const MARKDOWN_OPENER = /^(?:\*\*\*|\*\*|~~|\|\||\*|`(?!`))/;
/** Punctuation and symbols that decorate a line. `@`, `<`, `_`, and `\` can begin a singer. */
const SYMBOL = /^(?![@<_\\])[\p{P}\p{S}]/u;

/** Skips bullets, numbering, emoji, and Markdown openers. */
export function skipDecoration(text: string, from = 0): { readonly end: number; readonly bulleted: boolean } {
  let index = from;
  let bulleted = false;
  while (index < text.length) {
    const rest = text.slice(index, index + 48);
    const space = /^\s+/.exec(rest);
    if (space) {
      index += space[0].length;
      continue;
    }
    const marker = BULLET.exec(rest) ?? NUMBERING.exec(rest);
    if (marker) {
      bulleted = true;
      index += marker[0].length;
      continue;
    }
    const unit = CUSTOM_EMOJI.exec(rest) ?? SHORTCODE.exec(rest) ?? PICTOGRAPH.exec(rest) ?? MARKDOWN_OPENER.exec(rest) ??
      SYMBOL.exec(rest);
    if (!unit) break;
    index += unit[0].length;
  }
  return { end: index, bulleted };
}

const unescape = (text: string) => text.replace(/\\([_.*~|`])/g, "$1");

/** Reads one identity starting exactly at `from`. */
function identityAt(text: string, from: number, directory: readonly Singer[]): SingerSpan | undefined {
  const rest = text.slice(from, from + 80);
  const span = (length: number, token: (raw: string) => SingerToken): SingerSpan =>
    ({ from, to: from + length, token: token(text.slice(from, from + length)) });
  const mention = /^<@!?([0-9]{1,20})>/.exec(rest);
  if (mention) return span(mention[0].length, (raw) => ({ raw, kind: "mention", discordUserId: mention[1] as string }));

  const handle = /^@((?:\\[_.]|[A-Za-z0-9_.]){1,40}(?:#[0-9]{4})?)/.exec(rest);
  if (handle) {
    const name = unescape(handle[1] as string);
    // Mass mentions address nobody in particular.
    if (/^(everyone|here)$/i.test(name) || identityKey(name) === undefined) return undefined;
    return span(handle[0].length, (raw) => ({ raw, kind: "name", text: name }));
  }

  // A saved legacy handle may hold spaces, so the saved spelling decides where it ends.
  const lower = rest.toLowerCase();
  const alias = directory.flatMap((singer) => singer.aliases ?? [])
    .filter((entry) => /[\s#]/.test(entry) && lower.replace(/^@/, "").startsWith(entry.toLowerCase()))
    .sort((a, b) => b.length - a.length)[0];
  if (alias) {
    const length = alias.length + (rest.startsWith("@") ? 1 : 0);
    return span(length, (raw) => ({ raw, kind: "name", text: unescape(raw.replace(/^@/, "")) }));
  }
  const legacy = /^[^\s@#,|<>]{2,32}#[0-9]{4}(?![0-9])/u.exec(rest);
  if (legacy) return span(legacy[0].length, (raw) => ({ raw, kind: "name", text: raw }));

  const digits = /^[0-9]{17,20}(?![A-Za-z0-9_.])/.exec(rest);
  if (digits) return span(digits[0].length, (raw) => ({ raw, kind: "digits", digits: raw }));

  const bare = /^(?:\\[_.]|[A-Za-z0-9_.]){1,40}/.exec(rest);
  if (!bare) return undefined;
  const written = bare[0];
  // Unescaped underscores around a name are italics or underlining in Discord, unless a saved name has them.
  const wrapped = /^(__?)(?!_)(.+?)(?<![\\_])\1$/.exec(written);
  if (wrapped && !directory.some((singer) => singer.username === written.toLowerCase())) {
    const inner = wrapped[2] as string;
    const name = unescape(inner);
    if (identityKey(name) === undefined) return undefined;
    const start = from + (wrapped[1] as string).length;
    return { from: start, to: start + inner.length, token: { raw: inner, kind: "name", text: name } };
  }
  const name = unescape(written);
  if (identityKey(name) === undefined) return undefined;
  return span(written.length, (raw) => ({ raw, kind: "name", text: name }));
}

const CLOSERS = /^(?:\*\*\*|\*\*|__|~~|\|\||\*|_|`(?!`))+/;
/** What may follow a singer on the same line: nothing, or a clearly separated note. Free words may not. */
function endsCleanly(text: string, from: number): boolean {
  const rest = text.slice(from).replace(CLOSERS, "");
  if (!rest.trim()) return true;
  const trimmed = rest.replace(/^\s+/, "");
  if (CUSTOM_EMOJI.test(trimmed) || SHORTCODE.test(trimmed) || PICTOGRAPH.test(trimmed)) return true;
  // A colon is not accepted, so "Spotlight: someone" never reads as a singer called Spotlight.
  return /^[-–—([{|·•/~«»<=♪♫★☆✨]/u.test(trimmed);
}

function singleIdentity(text: string, from: number, directory: readonly Singer[]): SingerSpan | undefined {
  const span = identityAt(text, skipDecoration(text, from).end, directory);
  return span && endsCleanly(text, span.to) ? span : undefined;
}

const EMPTY_WORDS = /^(?:none|nobody|no one|empty|no singers?|n\/a|tbd|vacant)$/i;

/** `(none)` and similar, ignoring surrounding formatting. A lone dash counts only as an inline value. */
function findEmptyMarker(text: string, from: number, inline: boolean) {
  const value = text.slice(from);
  const core = value.replace(/^[\s*_~|`>•·-]+/, "").replace(/[\s*_~|`.!]+$/, "");
  const word = core.replace(/^\(\s*|\s*\)$/g, "");
  const dash = inline && /^\s*[-–—]{1,3}\s*$/.test(value);
  if (!EMPTY_WORDS.test(word) && !dash) return undefined;
  const target = dash ? value.trim() : core;
  const at = from + value.indexOf(target);
  return { from: at, to: at + target.length };
}

/** Separators that can join an inline list, such as `Queue: a, b, c`. */
const LIST_SEPARATORS = [",", " • ", " · ", " | ", " / ", " → ", " ➜ ", " & "];

/** The singers written after a heading, or none if the value is not clearly singers. */
function valueSingers(text: string, from: number, directory: readonly Singer[]): readonly SingerSpan[] {
  for (const separator of LIST_SEPARATORS) {
    const value = text.slice(from);
    if (!value.includes(separator)) continue;
    const parts: SingerSpan[] = [];
    let offset = from;
    let whole = true;
    for (const piece of value.split(separator)) {
      const end = offset + piece.length;
      if (piece.trim()) {
        const span = singleIdentity(text.slice(0, end), offset, directory);
        if (!span) { whole = false; break; }
        parts.push(span);
      }
      offset = end + separator.length;
    }
    if (whole && parts.length > 1) return parts;
  }
  const one = singleIdentity(text, from, directory);
  return one ? [one] : [];
}

const INSTRUCTION = /\b(?:how to|react|join|joining|please|rules?|to be|if you|you will|you'll|click|don'?t|do not|welcome|thank|thanks|remember|vote|ping)\b/;
const HELD = /\b(?:on hold|holding|held|hold|paused|on break|afk|away)\b/;
const NEXT = /\b(?:next in line|up next|next up|next singer|on deck|next)\b/;
const LIST = /\b(?:queue|waiting|line ?up|lineup|rotation)\b/;
const CURRENT = /\b(?:now playing|now singing|currently singing|currently playing|current singer|now performing|performing now|singing now|on stage|on the mic|at the mic|current|now)\b/;
const WAITING = /\b(?:waiting|queue|line ?up|lineup|in line|up after|after that|later|singers|rotation|remaining|upcoming|then|after)\b/;

/** A section heading, read from the words before any value. */
function findHeading(text: string): Heading | undefined {
  // Emoji codes hold colons and words of their own, so they are blanked without moving anything.
  const masked = text.replace(/<a?:\w{1,32}:[0-9]{1,20}>|:[a-z0-9_+-]{1,32}:/gi, (code) => " ".repeat(code.length));
  const split = /<@|@|:|\s[-–—]\s|\s→\s|>>/.exec(masked);
  const labelText = split ? masked.slice(0, split.index) : masked;
  // Underscores stay inside words, so a username such as `queue_king` is not a "queue" heading.
  const words = labelText.toLowerCase().replace(/[^\p{L}\p{N}'_]+/gu, " ").split(" ")
    .map((word) => word.replace(/^_+|_+$/g, "").replace(/\\/g, "")).filter(Boolean);
  if (words.length === 0 || words.length > 6) return undefined;
  const label = words.join(" ");
  if (INSTRUCTION.test(masked.toLowerCase())) return undefined;
  const role: SingerRole | undefined = HELD.test(label) ? "held" : NEXT.test(label) ? "next" :
    LIST.test(label) ? "waiting" : CURRENT.test(label) ? "current" : WAITING.test(label) ? "waiting" : undefined;
  if (!role) return undefined;
  const mention = split !== null && (split[0] === "@" || split[0] === "<@");
  const valueFrom = !split ? text.length : mention ? split.index : split.index + split[0].length;
  return { role, label, valueFrom, introducesValue: split !== null };
}

/** Headings that describe the whole line, including the current and next singers. */
export const suggestsWholeList = (label: string) =>
  /\b(?:full|whole|entire|complete|all|everyone|order|line ?up|lineup|rotation)\b/.test(label);
export const suggestsRemaining = (label: string) =>
  /\b(?:after|then|following|later|rest|remaining|also|behind|upcoming)\b/.test(label);

export function analyzeLine(text: string, directory: readonly Singer[]): LineAnalysis {
  const base = { text, blank: !text.trim(), fence: /^\s*```[\w-]*\s*$/.test(text) };
  if (base.blank || base.fence || text.length > LINE_LIMIT) return { ...base, singers: [], layout: "none", bulleted: false };
  const { bulleted } = skipDecoration(text);
  const one = singleIdentity(text, 0, directory);
  // A bulleted name, or one shaped like a username, is a singer even if it contains a heading word.
  const namelike = one !== undefined && (bulleted || /[0-9_.@<]/.test(one.token.raw));
  const heading = namelike ? undefined : findHeading(text);
  if (heading) {
    const { valueFrom } = heading;
    const hasValue = /[\p{L}\p{N}(<@—–-]/u.test(text.slice(valueFrom));
    const emptyMarker = hasValue ? findEmptyMarker(text, valueFrom, true) : undefined;
    const singers = hasValue && !emptyMarker ? valueSingers(text, valueFrom, directory) : [];
    return {
      ...base, heading, singers, layout: singers.length ? "inline" : "none", bulleted: false,
      ...(emptyMarker ? { emptyMarker } : {}),
    };
  }
  const emptyMarker = findEmptyMarker(text, 0, false);
  if (emptyMarker) return { ...base, singers: [], layout: "none", bulleted, emptyMarker };
  if (one) return { ...base, singers: [one], layout: "row", bulleted };
  const several = valueSingers(text, 0, directory);
  return { ...base, singers: several, layout: several.length ? "inline" : "none", bulleted };
}

export interface LineSuggestion {
  readonly role: Role;
  /** Lines suggested as one region share a group. */
  readonly group: string;
}

export interface Recognition {
  readonly lines: readonly LineAnalysis[];
  readonly suggestions: readonly LineSuggestion[];
}

/** Splits on line breaks. Everything else, including leading and trailing spaces, is kept. */
export const sourceLines = (source: string) => source.replace(/\r\n?/g, "\n").split("\n");

const isKnown = (span: SingerSpan, directory: readonly Singer[]) => {
  if (span.token.kind !== "name") return false;
  const key = identityKey(span.token.text);
  return directory.some((singer) => singer.username === key || singer.aliases?.some((alias) => identityKey(alias) === key));
};

/** Whether a line reads as one row of a singer list. */
function listRow(line: LineAnalysis, bulletedList: boolean | undefined, directory: readonly Singer[]): boolean {
  if (line.heading) return false;
  if (line.emptyMarker) return true;
  const [only] = line.singers;
  if (!only || line.singers.length !== 1 || line.layout !== "row") return false;
  // Once a list uses bullets or numbers, a bare word after it is not another row.
  if (bulletedList === true && !line.bulleted) {
    return only.token.kind === "mention" || only.token.raw.startsWith("@") || isKnown(only, directory);
  }
  return true;
}

/** A line that continues a list's shape but holds no readable singer, such as a display name. */
function unreadRow(line: LineAnalysis, bulletedList: boolean): boolean {
  if (line.heading || INSTRUCTION.test(line.text.toLowerCase())) return false;
  const words = line.text.replace(/[^\p{L}\p{N}_.' ]+/gu, " ").trim().split(/\s+/).filter(Boolean).length;
  return words > 0 && words <= 5 && (bulletedList ? line.bulleted : !line.bulleted);
}

export function recognizeAnnouncement(source: string, directory: readonly Singer[]): Recognition {
  const lines = sourceLines(source).map((text) => analyzeLine(text, directory));
  const suggestions: LineSuggestion[] = lines.map(() => ({ role: "static", group: "static" }));
  let regions = 0;
  const claim = (from: number, to: number, role: SingerRole) => {
    regions += 1;
    for (let index = from; index <= to; index += 1) suggestions[index] = { role, group: `r${regions}` };
  };

  /** The last line of the rows that follow `start`, if there are any. */
  function rowsAfter(start: number, limit: number, needsBullets: boolean): number | undefined {
    let end: number | undefined;
    let count = 0;
    let fenced = false;
    let bulleted: boolean | undefined;
    for (let index = start + 1; index < lines.length; index += 1) {
      const line = lines[index] as LineAnalysis;
      if (line.fence) {
        if (fenced) return end === undefined ? undefined : index;
        if (count) break;
        fenced = true;
        continue;
      }
      if (line.blank) {
        // One blank line may separate a heading from its list. After a row, a blank ends the list.
        if (!count && index === start + 1) continue;
        break;
      }
      if (count >= limit || (needsBullets && !line.bulleted)) break;
      if (!listRow(line, bulleted, directory)) {
        // A row that cannot be read stays in the list, to be resolved, rather than quietly dropping a singer.
        if (!count || limit === 1 || !unreadRow(line, bulleted as boolean)) break;
      }
      bulleted ??= line.bulleted;
      count += 1;
      end = index;
    }
    return end;
  }

  let afterNext: number | undefined;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] as LineAnalysis;
    const { heading } = line;
    if (heading) {
      const list = heading.role === "waiting" || heading.role === "held";
      const inline = line.singers.length > 0 || line.emptyMarker !== undefined;
      // "Now playing: Sea Shanty Sam" is clearly meant as a singer, though it cannot be read as one.
      const value = line.text.slice(heading.valueFrom).replace(/[*_~|`]/g, "").trim();
      const unreadable = !inline && heading.introducesValue && value !== "" && /\p{L}/u.test(value) &&
        value.split(/\s+/).length <= 4;
      if (inline || unreadable) {
        const end = list ? rowsAfter(index, Number.POSITIVE_INFINITY, true) ?? index : index;
        claim(index, end, heading.role);
        if (heading.role === "next") afterNext = end;
        index = end;
        continue;
      }
      const end = rowsAfter(index, list ? Number.POSITIVE_INFINITY : 1, false);
      if (end !== undefined) {
        claim(index, end, heading.role);
        if (heading.role === "next") afterNext = end;
        index = end;
      }
      continue;
    }
    // Rows directly under Next, with no heading of their own, are the waiting list (as in the default format).
    if (afterNext === index - 1 && line.bulleted && listRow(line, undefined, directory)) {
      const end = rowsAfter(index - 1, Number.POSITIVE_INFINITY, true);
      if (end !== undefined) {
        claim(index, end, "waiting");
        index = end;
      }
    }
  }

  // Consecutive static lines form one region.
  let statics = 0;
  suggestions.forEach((suggestion, index) => {
    if (suggestion.role !== "static") return;
    if (suggestions[index - 1]?.role !== "static") statics += 1;
    suggestions[index] = { role: "static", group: `s${statics}` };
  });
  return { lines, suggestions };
}
