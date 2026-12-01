/**
 * The staged Discord announcement import. The manager's corrections are applied
 * to the suggested mapping, identities go through the same rules as the rest of
 * the app, and each mode produces one snapshot change that is saved as a whole.
 * Nothing here saves anything.
 */
import { analyzeLine, recognizeAnnouncement, suggestsRemaining, suggestsWholeList } from "./announcement-recognition";
import type { LineAnalysis, Recognition, Role, SingerRole, SingerSpan } from "./announcement-recognition";
import { buildTemplate, namesInStaticLine } from "./announcement-template";
import type { TemplateDraft } from "./announcement-template";
import { changeExport, DEFAULT_TEMPLATE } from "./discord-export";
import { singerLabel } from "./directory";
import { identityKey, normalizeUsername } from "./identity";
import type { StyleEdit } from "./list-style";
import { emptySession, emptySnapshot } from "./model";
import type { QueueEntry, Singer, Snapshot } from "./model";
import { addSingers } from "./queue";
import type { UndoEntry } from "./queue";
import { parseSingerInput, resolveSinger } from "./singer-input";
import type { AdditionSpec, SingerChoice, SingerResolution, SingerToken } from "./singer-input";

export type ImportMode = "template" | "queue" | "both";
export const usesQueue = (mode: ImportMode) => mode !== "template";
export const usesTemplate = (mode: ImportMode) => mode !== "queue";

export const SINGER_ROLES: readonly SingerRole[] = ["current", "next", "waiting", "held"];
export const ROLE_LABELS: Readonly<Record<Role, string>> = {
  current: "Current singer", next: "Next in line", waiting: "Waiting singers", held: "Held singers",
  static: "Static text", exclude: "Excluded",
};
const isSingerRole = (role: Role): role is SingerRole => role !== "static" && role !== "exclude";

export interface LineCorrection {
  readonly role?: Role;
  /** Lines given a role together show as one region. */
  readonly group?: string;
  /** The singer text the manager picked out of this line. */
  readonly singer?: string;
}

export interface ImportChoice extends SingerChoice {
  /** What the manager typed instead of text that cannot be read as a singer. */
  readonly replacement?: string;
  /** A saved record the manager assigned by hand. */
  readonly assignId?: string;
}

export type ListMeaning = "after-next" | "whole";

export interface ImportCorrections {
  readonly lines: Readonly<Record<string, LineCorrection>>;
  /** Overrides for single entries, which a section change does not replace. */
  readonly entries: Readonly<Record<string, Role>>;
  /** Identity decisions, keyed by the entry's own text so they survive other edits. */
  readonly choices: Readonly<Record<string, ImportChoice>>;
  readonly listMeaning?: ListMeaning;
  readonly styles: Readonly<Partial<Record<"queue" | "held", StyleEdit>>>;
  /** Formatting changes and static names the manager has accepted. */
  readonly accepted: readonly string[];
}

export const NO_CORRECTIONS: ImportCorrections = { lines: {}, entries: {}, choices: {}, styles: {}, accepted: [] };

export interface MappedLine {
  readonly index: number;
  /** The line's text and which occurrence of that text it is. */
  readonly key: string;
  readonly text: string;
  readonly analysis: LineAnalysis;
  readonly heading: boolean;
  readonly role: Role;
  readonly suggestedRole: Role;
  readonly group: string;
  /** Set when the manager's section opens with its own heading, which holds no singer. */
  readonly label?: string;
}

export interface MappedEntry {
  readonly key: string;
  readonly line: number;
  /** The singer text. Absent for a written "nobody". */
  readonly span?: SingerSpan;
  readonly empty?: { readonly from: number; readonly to: number };
  readonly role: Role;
  /** The role its line gives it. */
  readonly inherited: Role;
  readonly overridden: boolean;
}

export interface Region {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly role: Role;
  readonly suggestedRole: Role;
  /** The manager changed this region or part of it. */
  readonly changed: boolean;
  readonly entries: readonly MappedEntry[];
}

export type IssueKind = "mapping" | "identity" | "conflict" | "formatting" | "template";

export interface Issue {
  readonly key: string;
  readonly kind: IssueKind;
  readonly message: string;
  readonly line?: number;
  readonly entry?: string;
  /** Stops the import until resolved, or accepted when `acceptable`. */
  readonly blocking: boolean;
  readonly acceptable?: boolean;
  readonly accepted?: boolean;
}

export const isOpen = (issue: Issue) => issue.blocking && !issue.accepted;

const SEPARATOR = "␟";

function lineKeys(lines: readonly LineAnalysis[]): readonly string[] {
  const seen = new Map<string, number>();
  return lines.map(({ text }) => {
    const nth = seen.get(text) ?? 0;
    seen.set(text, nth + 1);
    return `${text}${SEPARATOR}${nth}`;
  });
}

/** Singer text the manager picked, or the singers found once a line is given a singer role. */
function spansFor(analysis: LineAnalysis, picked: string | undefined, directory: readonly Singer[]): readonly SingerSpan[] {
  if (picked !== undefined) {
    const from = analysis.text.indexOf(picked);
    const [token] = parseSingerInput(picked, directory);
    if (from === -1 || !picked.trim() || !token) return [];
    return [{ from, to: from + picked.length, token: { ...token, raw: picked } }];
  }
  if (analysis.singers.length || analysis.emptyMarker || analysis.fence) return analysis.singers;
  // A line the manager mapped by hand: one clear mention or ID, or the text after a colon.
  const found = [...analysis.text.matchAll(/<@!?[0-9]{1,20}>|(?<![\w.@<])@(?:\\[_.]|[A-Za-z0-9_.]){2,32}|(?<![\w<@:])[1-9][0-9]{16,19}(?!\w)/g)];
  const [only] = found;
  if (only && found.length === 1) {
    const [span] = analyzeLine(only[0], directory).singers;
    if (span) return [{ ...span, from: only.index + span.from, to: only.index + span.to }];
  }
  const colon = analysis.text.lastIndexOf(":");
  if (colon === -1 || analysis.heading) return [];
  return analyzeLine(analysis.text.slice(colon + 1), directory).singers
    .map((span) => ({ ...span, from: colon + 1 + span.from, to: colon + 1 + span.to }));
}

/**
 * Whether the line that opens a section the manager made is its heading: it
 * ends like a label, or is the one unbulleted line above bulleted rows. A line
 * shaped like a username or mention is never treated as a heading.
 */
function looksLikeLabel(analysis: LineAnalysis, rest: readonly LineAnalysis[]): boolean {
  if (analysis.bulleted || analysis.emptyMarker || !/\p{L}/u.test(analysis.text)) return false;
  const [only, ...more] = analysis.singers;
  if (more.length || (only && (only.token.kind !== "name" || /[0-9_.@<]/.test(only.token.raw)))) return false;
  const text = analysis.text.trim();
  if (!only && (/:[\s*_~|`]*$/.test(text) || /^#{1,3}\s/.test(text))) return true;
  const rows = rest.filter((line) => !line.blank && !line.fence);
  return rows.length > 0 && rows.every((line) => line.bulleted);
}

/** The heading line of each singer section the manager made, by line number. */
function sectionLabels(lines: readonly MappedLine[], corrections: ImportCorrections): ReadonlyMap<number, string> {
  const labels = new Map<number, string>();
  for (let start = 0; start < lines.length;) {
    const { role, group } = lines[start] as MappedLine;
    let end = start + 1;
    while (lines[end]?.role === role && lines[end]?.group === group) end += 1;
    const section = lines.slice(start, end);
    start = end;
    if (!isSingerRole(role)) continue;
    const at = section.findIndex((line) => !line.analysis.blank && !line.analysis.fence);
    const first = section[at];
    const correction = first && corrections.lines[first.key];
    if (!first || correction?.role === undefined || correction.singer !== undefined || first.analysis.heading) continue;
    if (looksLikeLabel(first.analysis, section.slice(at + 1).map(({ analysis }) => analysis))) {
      labels.set(first.index, first.text.toLowerCase().replace(/[^\p{L}\p{N}']+/gu, " ").trim());
    }
  }
  return labels;
}

export function applyCorrections(recognition: Recognition, corrections: ImportCorrections, directory: readonly Singer[]) {
  const keys = lineKeys(recognition.lines);
  const mapped = recognition.lines.map((analysis, index): MappedLine => {
    const key = keys[index] as string;
    const suggestion = recognition.suggestions[index] as Recognition["suggestions"][number];
    const correction = corrections.lines[key];
    return {
      index, key, text: analysis.text, analysis, heading: analysis.heading !== undefined,
      role: correction?.role ?? suggestion.role, suggestedRole: suggestion.role,
      group: correction?.group ?? suggestion.group,
    };
  });
  const labels = sectionLabels(mapped, corrections);
  const lines = mapped.map((line): MappedLine => {
    const label = labels.get(line.index);
    return label === undefined ? line : { ...line, heading: true, label };
  });

  const entries: MappedEntry[] = [];
  const unreadable: number[] = [];
  for (const line of lines) {
    if (!isSingerRole(line.role) || line.label !== undefined) continue;
    const picked = corrections.lines[line.key]?.singer;
    const spans = spansFor(line.analysis, picked, directory);
    const add = (suffix: number, content: Pick<MappedEntry, "span" | "empty">) => {
      const key = `${line.key}${SEPARATOR}${suffix}`;
      const override = corrections.entries[key];
      entries.push({
        key, line: line.index, ...content, role: override ?? line.role, inherited: line.role,
        overridden: override !== undefined,
      });
    };
    if (spans.length) spans.forEach((span, index) => add(index, { span }));
    else if (line.analysis.emptyMarker) add(0, { empty: line.analysis.emptyMarker });
    else {
      const { analysis } = line;
      const words = /[\p{L}\p{N}]/u.test(line.text);
      const headingOnly = analysis.heading !== undefined &&
        !/[\p{L}\p{N}]/u.test(line.text.slice(analysis.heading.valueFrom).replace(/\([^)]*\)/g, ""));
      if (words && !analysis.fence && !headingOnly) unreadable.push(line.index);
    }
  }

  const regions: Region[] = [];
  for (const line of lines) {
    const previous = regions.at(-1);
    const before = lines[line.index - 1];
    const changed = line.role !== line.suggestedRole || corrections.lines[line.key]?.singer !== undefined;
    if (previous && before && before.role === line.role && before.group === line.group) {
      regions[regions.length - 1] = { ...previous, to: line.index, changed: previous.changed || changed };
    } else {
      regions.push({
        id: `${line.group}:${line.index}`, from: line.index, to: line.index, role: line.role,
        suggestedRole: line.suggestedRole, changed, entries: [],
      });
    }
  }
  const withEntries = regions.map((region) => ({
    ...region, entries: entries.filter(({ line }) => line >= region.from && line <= region.to),
  }));
  return { lines, entries, regions: withEntries, unreadable };
}

export type ImportResolution =
  | SingerResolution
  /** The text matches only a saved nickname, which never verifies an identity. */
  | { readonly kind: "needs-nickname"; readonly name: string; readonly candidates: readonly Singer[] };

export const choiceKey = (entry: MappedEntry) => entry.span?.token.raw ?? "";

export function resolveEntry(directory: readonly Singer[], entry: MappedEntry, choice: ImportChoice = {}): ImportResolution {
  const original = entry.span?.token;
  if (!original) return { kind: "invalid", message: "No singer text on this line." };
  const assigned = choice.assignId === undefined ? undefined : directory.find(({ id }) => id === choice.assignId);
  if (assigned) return { kind: "known", singer: assigned, basis: "chosen" };
  let token: SingerToken = original;
  if (choice.replacement?.trim()) {
    const [replaced] = parseSingerInput(choice.replacement, directory);
    if (replaced) token = replaced;
  }
  if (token.kind === "name") {
    const key = identityKey(token.text);
    const bare = token.text.replace(/^@/, "").trim().toLowerCase();
    const byName = directory.some((singer) =>
      singer.username === key || singer.aliases?.some((alias) => identityKey(alias) === key));
    const nicknamed = directory.filter((singer) => singer.nickname?.toLowerCase() === bare);
    if (!byName && nicknamed.length > 0 && choice.as !== "username") {
      const chosen = nicknamed.find(({ id }) => id === choice.singerId);
      return chosen ? { kind: "known", singer: chosen, basis: "chosen" } :
        { kind: "needs-nickname", name: token.text, candidates: nicknamed };
    }
  }
  return resolveSinger(directory, token, choice);
}

/** The written identity, ignoring case, "@", and escaping. */
const written = (entry: MappedEntry) => {
  const token = entry.span?.token;
  if (!token) return "";
  if (token.kind === "mention") return `id:${token.discordUserId}`;
  if (token.kind === "digits") return `id:${token.digits}`;
  return token.raw.replace(/\\([_.])/g, "$1").replace(/^@/, "").toLowerCase();
};

export type NextRelation =
  /** There is no separate Next, or no waiting list, so there is nothing to settle. */
  | { readonly kind: "none" }
  /** The waiting list starts with Next: both mentions are one queue entry. */
  | { readonly kind: "repeat"; readonly merged: MappedEntry }
  /** The waiting list holds the singers after Next. */
  | { readonly kind: "after-next" }
  /** Its meaning is unclear, so the manager must say. */
  | { readonly kind: "unsure"; readonly first: MappedEntry }
  /** It reads as the whole waiting list, but does not start with Next. */
  | { readonly kind: "whole-mismatch"; readonly first: MappedEntry }
  /** Next is listed again lower down. */
  | { readonly kind: "later"; readonly again: MappedEntry };

export function nextRelation(
  next: MappedEntry | undefined, waiting: readonly MappedEntry[],
  same: (a: MappedEntry, b: MappedEntry) => boolean, heading: string | undefined, meaning: ListMeaning | undefined,
): NextRelation {
  const [first, ...rest] = waiting;
  if (!next || !first) return { kind: "none" };
  const again = rest.find((entry) => same(next, entry));
  if (again) return { kind: "later", again };
  if (same(next, first)) return { kind: "repeat", merged: first };
  // A different first entry is expected of the singers after Next. It is a contradiction only for a whole list.
  const unclear = heading !== undefined && suggestsWholeList(heading) && !suggestsRemaining(heading);
  const read = meaning ?? (unclear ? undefined : "after-next");
  return read === undefined ? { kind: "unsure", first } :
    read === "whole" ? { kind: "whole-mismatch", first } : { kind: "after-next" };
}

export type RowStatus = "ready" | "attention" | "duplicate" | "conflict";

export interface QueueRow {
  readonly entry: MappedEntry;
  readonly list: "active" | "held";
  /** What to show for this row: the matched username, or the source text. */
  readonly display: string;
  readonly resolution: ImportResolution;
  readonly status: RowStatus;
  readonly addition?: AdditionSpec;
  /** The earlier row this one repeats. */
  readonly repeats?: MappedEntry;
}

export interface QueuePlan {
  /** Now Playing first, then the waiting list, then Holding. */
  readonly rows: readonly QueueRow[];
  readonly relation: NextRelation;
  readonly matched: readonly Singer[];
  readonly added: readonly { readonly username: string; readonly discordUserId?: string }[];
}

const displayOf = (resolution: ImportResolution, entry: MappedEntry) =>
  resolution.kind === "known" ? resolution.singer.username :
    resolution.kind === "new" ? resolution.username : entry.span?.token.raw ?? "";

function sameResolved(a: ImportResolution, b: ImportResolution): boolean {
  if (a.kind === "known" && b.kind === "known") return a.singer.id === b.singer.id;
  if (a.kind === "new" && b.kind === "new") {
    return a.username === b.username &&
      (!a.discordUserId || !b.discordUserId || a.discordUserId === b.discordUserId);
  }
  return false;
}

function planQueue(
  directory: readonly Singer[], entries: readonly MappedEntry[], corrections: ImportCorrections,
  heading: (entry: MappedEntry) => string | undefined,
): QueuePlan {
  const resolved = new Map(entries.filter((entry) => entry.span)
    .map((entry) => [entry.key, resolveEntry(directory, entry, corrections.choices[choiceKey(entry)])]));
  const of = (role: SingerRole) => entries.filter((entry) => entry.role === role && entry.span);
  const [current, next, waiting, held] = [of("current"), of("next"), of("waiting"), of("held")];
  const same = (a: MappedEntry, b: MappedEntry) => written(a) === written(b) ||
    sameResolved(resolved.get(a.key) as ImportResolution, resolved.get(b.key) as ImportResolution);
  const relation = nextRelation(next[0], waiting, same, waiting[0] && heading(waiting[0]), corrections.listMeaning);
  const merged = relation.kind === "repeat" ? relation.merged : undefined;
  // When the two mentions differ only in detail, the one carrying a Discord ID names the account.
  if (merged && next[0]) {
    const first = resolved.get(next[0].key) as ImportResolution;
    const second = resolved.get(merged.key) as ImportResolution;
    const better = (first.kind !== "known" && first.kind !== "new") ||
      (first.kind === "new" && second.kind === "new" && !first.discordUserId && second.discordUserId);
    if (better && (second.kind === "known" || second.kind === "new")) resolved.set(next[0].key, second);
  }

  const ordered = [
    ...[...current, ...next, ...waiting.filter((entry) => entry !== merged)].map((entry) => ({ entry, list: "active" as const })),
    ...held.map((entry) => ({ entry, list: "held" as const })),
  ];
  // Each addition runs through the queue's own rules against an empty session, since the import replaces it.
  let state = { queue: { active: [] as readonly QueueEntry[], held: [] as readonly QueueEntry[] }, directory, history: [] as readonly UndoEntry[] };
  const owners = new Map<string, MappedEntry>();
  const rows = ordered.map(({ entry, list }, index): QueueRow => {
    const resolution = resolved.get(entry.key) as ImportResolution;
    const base = { entry, list, display: displayOf(resolution, entry), resolution };
    if (resolution.kind !== "known" && resolution.kind !== "new") return { ...base, status: "attention" };
    const addition: AdditionSpec = resolution.kind === "known" ? { singerId: resolution.singer.id } : {
      username: resolution.username, ...(resolution.discordUserId ? { discordUserId: resolution.discordUserId } : {}),
    };
    const entryId = `plan-entry-${index}`;
    const result = addSingers(state, ["singerId" in addition ? { entryId, singerId: addition.singerId } :
      { entryId, newSingerId: `plan-singer-${index}`, ...addition }]);
    const [row] = result.rows;
    if (row?.kind === "added") {
      state = result.state;
      owners.set(row.entry.id, entry);
      return { ...base, status: "ready", addition };
    }
    const repeats = row?.issue.code === "already-queued" ? owners.get(row.issue.entryId) : undefined;
    return { ...base, status: repeats ? "duplicate" : "conflict", ...(repeats ? { repeats } : {}) };
  });

  const matched: Singer[] = [];
  const added: { username: string; discordUserId?: string }[] = [];
  for (const row of rows) {
    if (row.status !== "ready") continue;
    if (row.resolution.kind === "known") matched.push(row.resolution.singer);
    else if (row.resolution.kind === "new") {
      const { username, discordUserId } = row.resolution;
      added.push({ username, ...(discordUserId ? { discordUserId } : {}) });
    }
  }
  return { rows, relation, matched, added };
}

const ROLE_WORD: Readonly<Record<SingerRole, string>> = {
  current: "Now Playing", next: "Next in line", waiting: "the waiting list", held: "Holding",
};
const place = (entry: MappedEntry) => `${ROLE_WORD[entry.role as SingerRole]} on line ${entry.line + 1}`;
const shown = (entry: MappedEntry) => entry.span?.token.raw ?? "";

function queueIssues(plan: QueuePlan, entries: readonly MappedEntry[]): readonly Issue[] {
  const issues: Issue[] = [];
  for (const role of ["current", "next"] as const) {
    const several = entries.filter((entry) => entry.role === role && entry.span);
    if (several.length > 1) {
      issues.push({
        key: `several:${role}`, kind: "conflict", blocking: true, line: several[1]?.line as number, entry: several[1]?.key as string,
        message: `More than one ${role === "current" ? "current singer" : "next singer"} is mapped: ${several.map((entry) => `${shown(entry)} (line ${entry.line + 1})`).join(", ")}. Keep one, and exclude or re-map the others.`,
      });
    }
  }
  const { relation } = plan;
  if (relation.kind === "unsure") {
    issues.push({
      key: "next:unsure", kind: "mapping", blocking: true, line: relation.first.line,
      message: "The waiting list does not start with Next in line, and its heading could mean the whole list. Say which it is.",
    });
  } else if (relation.kind === "whole-mismatch") {
    issues.push({
      key: "next:whole-mismatch", kind: "conflict", blocking: true, line: relation.first.line, entry: relation.first.key,
      message: `As the whole waiting list, it should start with Next in line, but starts with ${shown(relation.first)}. Say it lists the singers after Next, or correct the entries.`,
    });
  } else if (relation.kind === "later") {
    issues.push({
      key: "next:later", kind: "conflict", blocking: true, line: relation.again.line, entry: relation.again.key,
      message: `Next in line, ${shown(relation.again)}, appears again further down the waiting list. Exclude one mention or re-map it.`,
    });
  } else if (relation.kind === "repeat") {
    issues.push({
      key: "next:repeat", kind: "mapping", blocking: false, line: relation.merged.line,
      message: `The waiting list starts with Next in line, ${shown(relation.merged)}. Both mentions are one queue entry.`,
    });
  }
  for (const row of plan.rows) {
    const where = { line: row.entry.line, entry: row.entry.key };
    if (row.status === "attention") {
      issues.push({
        key: `identity:${row.entry.key}`, kind: "identity", blocking: true, ...where,
        message: `${shown(row.entry)} (line ${row.entry.line + 1}) needs a decision about who it is.`,
      });
    } else if (row.status === "duplicate" && row.repeats) {
      issues.push({
        key: `duplicate:${row.entry.key}`, kind: "conflict", blocking: true, ...where,
        message: `${row.display} is listed twice: in ${place(row.repeats)} and ${place(row.entry)}. Exclude one of them.`,
      });
    } else if (row.status !== "ready") {
      issues.push({
        key: `conflict:${row.entry.key}`, kind: "conflict", blocking: true, ...where,
        message: `${row.display} (line ${row.entry.line + 1}) could be the same account as another singer here. Correct one of them in Singers, or exclude it.`,
      });
    }
  }
  if (!plan.rows.some(({ status }) => status === "ready")) {
    issues.push({
      key: "queue:empty", kind: "mapping", blocking: true,
      message: plan.rows.length ? "No singer is ready to import yet. Resolve at least one entry." :
        "No singers were found. Give at least one section a singer role.",
    });
  }
  const active = plan.rows.filter(({ list }) => list === "active");
  const [first] = active;
  if (first && first.entry.role !== "current") {
    issues.push({
      key: "queue:no-current", kind: "mapping", blocking: false, line: first.entry.line,
      message: `No current singer is mapped. As in any Rhapsode queue, the first singer in line, ${first.display}, becomes Now Playing.`,
    });
  }
  for (const row of plan.rows) {
    if (row.resolution.kind !== "known") continue;
    const token = row.entry.span?.token;
    const id = token?.kind === "mention" ? token.discordUserId : undefined;
    if (id && !row.resolution.singer.discordUserId) {
      issues.push({
        key: `id-not-saved:${row.entry.key}`, kind: "identity", blocking: false, line: row.entry.line,
        message: `The ID ${id} will not be saved to your record ${singerLabel(row.resolution.singer)}. Add it in Singers first to keep it.`,
      });
    }
  }
  return issues;
}

export interface Interpretation {
  readonly lines: readonly MappedLine[];
  readonly entries: readonly MappedEntry[];
  readonly regions: readonly Region[];
  /** How a separately stated Next relates to the waiting list, in any mode. */
  readonly relation: NextRelation;
  readonly queue: QueuePlan | undefined;
  readonly template: TemplateDraft | undefined;
  readonly issues: readonly Issue[];
}

/** Everything the review shows, worked out from the source, the corrections, and the saved data. */
export function interpret(
  recognition: Recognition, corrections: ImportCorrections, snapshot: Snapshot, mode: ImportMode,
): Interpretation {
  const { directory } = snapshot.durable;
  const { lines, entries, regions, unreadable } = applyCorrections(recognition, corrections, directory);
  const accepted = new Set(corrections.accepted);
  const issues: Issue[] = unreadable.map((index) => ({
    key: `unreadable:${lines[index]?.key}`, kind: "mapping", blocking: true, line: index,
    message: `Line ${index + 1} is in a ${ROLE_LABELS[(lines[index] as MappedLine).role].toLowerCase()} section, but no singer could be read from it. Pick out the singer text, or make the line static or excluded.`,
  }));
  /** The nearest heading of the region an entry belongs to. */
  const heading = (entry: MappedEntry) => {
    const region = regions.find(({ from, to }) => entry.line >= from && entry.line <= to);
    const found = region && lines.slice(region.from, region.to + 1).find((line) => line.heading);
    return found && (found.label ?? found.analysis.heading?.label);
  };
  for (const line of lines) {
    if (line.label === undefined) continue;
    issues.push({
      key: `label:${line.key}`, kind: "mapping", blocking: false, line: line.index,
      message: `Line ${line.index + 1}, “${line.text.trim().slice(0, 60)}”, is read as this section’s heading, not a singer. To read a singer from it, use Adjust section to pick out the singer text.`,
    });
  }

  const queue = usesQueue(mode) ? planQueue(directory, entries, corrections, heading) : undefined;
  if (queue) issues.push(...queueIssues(queue, entries));

  // An individual choice outlives a section change. While its line holds no singers, say that it is set aside.
  for (const line of lines) {
    if (isSingerRole(line.role)) continue;
    if (!Object.keys(corrections.entries).some((key) => key.startsWith(`${line.key}${SEPARATOR}`))) continue;
    issues.push({
      key: `set-aside:${line.key}`, kind: "mapping", blocking: false, line: line.index,
      message: `Your individual choice on line ${line.index + 1} is set aside while the line is ${ROLE_LABELS[line.role].toLowerCase()}. It applies again if the line holds singers.`,
    });
  }

  // Without identities, Next is compared as written: sample names are never looked up.
  const of = (role: SingerRole) => entries.filter((entry) => entry.role === role && entry.span);
  const relation = queue?.relation ?? nextRelation(of("next")[0], of("waiting"), (a, b) => written(a) === written(b),
    of("waiting")[0] && heading(of("waiting")[0] as MappedEntry), corrections.listMeaning);

  let template: TemplateDraft | undefined;
  if (usesTemplate(mode)) {
    if (!queue && (relation.kind === "unsure" || relation.kind === "later" || relation.kind === "whole-mismatch")) {
      issues.push(...queueIssues({ rows: [], relation, matched: [], added: [] }, [])
        .filter(({ key }) => key.startsWith("next:")));
    }
    // With no separate Next and no list to compare, a chosen meaning still decides what the list repeats.
    const includes = relation.kind === "repeat" || relation.kind === "whole-mismatch" ||
      (relation.kind === "none" && corrections.listMeaning === "whole");
    template = buildTemplate({
      lines, entries, listIncludesNext: includes,
      styleEdits: corrections.styles, accepted, issues,
    });
  }

  // Static text that names someone: a risk in a template, and a hint when only the queue is imported.
  const mapped = [...new Set(entries.flatMap((entry) => entry.span?.token.kind === "name" ?
    [entry.span.token.text.replace(/^@/, "").toLowerCase()] : []))];
  for (const line of lines) {
    if (line.role !== "static") continue;
    const names = namesInStaticLine(line, directory, mapped);
    if (!names.length) continue;
    const key = `static:${line.key}`;
    issues.push(usesTemplate(mode) ? {
      key, kind: "template", blocking: true, acceptable: true, accepted: accepted.has(key), line: line.index,
      message: `Line ${line.index + 1} is static text that may name someone: ${names.join(", ")}. It would be repeated in every announcement.`,
    } : {
      key, kind: "mapping", blocking: false, line: line.index,
      message: `Line ${line.index + 1} may name someone (${names.join(", ")}). It is static, so it is not imported. Give it a role to include it.`,
    });
  }

  return {
    lines, entries, regions, relation, queue, template,
    issues:[...issues].sort((a, b) => (a.line ?? Number.MAX_SAFE_INTEGER) - (b.line ?? Number.MAX_SAFE_INTEGER)),
  };
}

/**
 * What changed since a review was based on `reviewed`, limited to what this mode
 * reads or replaces. A review is never applied while this is unacknowledged.
 */
export function reviewChanges(reviewed: Snapshot, current: Snapshot, mode: ImportMode): readonly string[] {
  const differs = (read: (snapshot: Snapshot) => unknown) => JSON.stringify(read(reviewed)) !== JSON.stringify(read(current));
  const changes: string[] = [];
  if (usesQueue(mode) && differs(({ session }) => session)) changes.push("the current session");
  if (differs(({ durable }) => durable.directory)) changes.push("your singer directory");
  if (usesTemplate(mode) && differs(({ durable }) => durable.templates)) changes.push("your saved templates");
  if (usesTemplate(mode) && differs(({ durable }) => durable.settings.discordExport)) {
    changes.push("your template in use");
  }
  return changes;
}

/** A name that no saved template or the default format already uses. */
export function suggestTemplateName(snapshot: Snapshot): string {
  const taken = new Set([DEFAULT_TEMPLATE, ...snapshot.durable.templates].map(({ name }) => name.toLowerCase()));
  let name = "Imported format";
  for (let number = 2; taken.has(name.toLowerCase()); number += 1) name = `Imported format ${number}`;
  return name;
}

export type ImportPlan =
  | { readonly kind: "blocked"; readonly message: string }
  | { readonly kind: "ready"; readonly change: { readonly snapshot: Snapshot; readonly history: readonly UndoEntry[] } };

/** The queue as imported. New singers are appended; no saved record is edited. */
function replaceSession(snapshot: Snapshot, plan: QueuePlan, newId: () => string): Snapshot {
  const directory = [...snapshot.durable.directory];
  const queue: { active: QueueEntry[]; held: QueueEntry[] } = { active: [], held: [] };
  for (const row of plan.rows) {
    if (!row.addition) continue;
    let singerId: string;
    if ("singerId" in row.addition) singerId = row.addition.singerId;
    else {
      singerId = newId();
      directory.push({ id: singerId, ...row.addition });
    }
    queue[row.list].push({ id: newId(), singerId });
  }
  return { ...snapshot, session: { ...emptySession(), queue }, durable: { ...snapshot.durable, directory } };
}

/**
 * One change for the chosen mode, to be saved in a single write. Queue modes
 * replace the session and clear Undo. A template-only import keeps both.
 */
export function planImport(
  snapshot: Snapshot, history: readonly UndoEntry[], interpretation: Interpretation, mode: ImportMode,
  templateName: string, newId: () => string,
): ImportPlan {
  const open = interpretation.issues.find(isOpen);
  if (open) return { kind: "blocked", message: open.message };
  let next = snapshot;
  if (usesQueue(mode)) {
    const plan = interpretation.queue;
    if (!plan || !plan.rows.length || plan.rows.some(({ status }) => status !== "ready")) {
      return { kind: "blocked", message: "The queue is not ready to import." };
    }
    next = replaceSession(next, plan, newId);
  }
  if (usesTemplate(mode)) {
    const draft = interpretation.template;
    if (!draft) return { kind: "blocked", message: "The template is not ready to save." };
    const result = changeExport(next, {
      type: "save-template", create: true,
      template: { id: newId(), name: templateName, markdown: draft.markdown, ...(draft.lists ? { lists: draft.lists } : {}) },
    });
    if (result.kind === "rejected") return { kind: "blocked", message: result.message };
    next = result.snapshot;
  }
  return { kind: "ready", change: { snapshot: next, history: usesQueue(mode) ? [] : history } };
}

/**
 * Fictional singers for previewing a template without anyone's real details. They have no Discord
 * IDs, so Now Playing and Next in Line show as @username and no invented ID can appear in text that
 * could be selected and pasted. A real singer with a saved ID is written as a mention when it is used.
 */
function sampleSnapshot(snapshot: Snapshot): Snapshot {
  const names = ["sample.current", "sample_next", "sample.waiting", "sample_later", "sample.held"];
  const directory = names.map((username, index) => ({ id: `sample-${index}`, username }));
  const entry = (index: number) => ({ id: `sample-entry-${index}`, singerId: `sample-${index}` });
  return {
    ...snapshot,
    session: { ...emptySnapshot().session, queue: { active: [0, 1, 2, 3].map(entry), held: [entry(4)] } },
    durable: { ...snapshot.durable, directory },
  };
}

/**
 * The data a staged preview renders: sample singers for a template alone, and
 * the incoming queue for Both. Rows that still need a decision show their text.
 */
export function previewSnapshot(snapshot: Snapshot, interpretation: Interpretation, mode: ImportMode): Snapshot {
  const draft = interpretation.template;
  const template = draft && {
    id: "import-preview", name: "Import preview", markdown: draft.markdown, ...(draft.lists ? { lists: draft.lists } : {}),
  };
  let base = mode === "both" ? snapshot : sampleSnapshot(snapshot);
  if (mode === "both" && interpretation.queue) {
    let counter = 0;
    const rows = interpretation.queue.rows.map((row): QueueRow => {
      if (row.addition) return row;
      const username = normalizeUsername(row.display) ?? "unresolved_singer";
      return { ...row, addition: { username: `${username.slice(0, 24)}_${counter += 1}` } };
    });
    base = replaceSession(snapshot, { ...interpretation.queue, rows }, () => `preview-${counter += 1}`);
  }
  if (!template) return base;
  const { settings, templates } = base.durable;
  return {
    ...base,
    durable: {
      ...base.durable, templates: [...templates, template],
      settings: { ...settings, discordExport: { ...settings.discordExport, templateId: template.id } },
    },
  };
}

/**
 * Carries corrections to an edited source. A correction survives only while the
 * line it belongs to is unchanged and not ambiguously repeated.
 */
export function carryCorrections(
  before: Recognition, after: Recognition, corrections: ImportCorrections, directory: readonly Singer[],
): { readonly corrections: ImportCorrections; readonly dropped: number } {
  const counts = (lines: readonly LineAnalysis[]) => {
    const found = new Map<string, number>();
    for (const { text } of lines) found.set(text, (found.get(text) ?? 0) + 1);
    return found;
  };
  const was = counts(before.lines);
  const now = counts(after.lines);
  const stays = (key: string) => {
    const text = key.slice(0, key.indexOf(SEPARATOR));
    return now.get(text) !== undefined && now.get(text) === was.get(text);
  };
  let dropped = 0;
  const keep = <T>(record: Readonly<Record<string, T>>, valid: (key: string) => boolean) =>
    Object.fromEntries(Object.entries(record).filter(([key]) => valid(key) || ((dropped += 1), false))) as Record<string, T>;

  const lines = keep(corrections.lines, stays);
  const entries = keep(corrections.entries, stays);
  // A decision stays while its singer text is still an entry once the kept corrections are applied.
  const present = new Set(applyCorrections(after, { ...corrections, lines, entries }, directory).entries.map(choiceKey));
  const choices = keep(corrections.choices, (raw) => present.has(raw));
  /** The written lines of one list, under the given corrections. */
  const listLines = (recognition: Recognition, applied: ImportCorrections, role: SingerRole) => {
    const mapped = applyCorrections(recognition, applied, directory);
    return mapped.lines.filter((line) => mapped.entries.some((entry) => entry.line === line.index && entry.role === role))
      .map(({ text }) => text).join("\n");
  };
  const unchanged = (role: SingerRole) =>
    listLines(before, corrections, role) === listLines(after, { ...corrections, lines, entries }, role);
  // A choice about a whole list belongs to that list, so it is asked again once the list changes.
  let { listMeaning } = corrections;
  if (listMeaning !== undefined && !unchanged("waiting")) {
    listMeaning = undefined;
    dropped += 1;
  }
  const styles: { -readonly [List in keyof ImportCorrections["styles"]]: ImportCorrections["styles"][List] } = {};
  for (const [list, role] of [["queue", "waiting"], ["held", "held"]] as const) {
    const edit = corrections.styles[list];
    if (!edit) continue;
    if (unchanged(role)) styles[list] = edit;
    else dropped += 1;
  }
  const { listMeaning: _previous, ...rest } = corrections;
  // Accepted notices are keyed by what they describe, so a changed line asks again by itself.
  return { corrections: { ...rest, lines, entries, choices, styles, ...(listMeaning ? { listMeaning } : {}) }, dropped };
}

export { recognizeAnnouncement };
