/**
 * Turns a mapped announcement into a reusable template: singer text becomes the
 * existing fields, everything else stays literal, and list rows keep their own
 * style. Nothing here looks up or saves an identity. Every meaningful change to
 * the manager's formatting is reported, and a loss must be accepted.
 */
import { identityKey } from "./identity";
import type { Issue, MappedEntry, MappedLine } from "./announcement-import";
import type { SingerRole } from "./announcement-recognition";
import { applyStyleEdit, describeStyle } from "./list-style";
import type { StyleEdit } from "./list-style";
import type { ListStyle, MentionMode, QueueListStyle, Singer, TemplateLists } from "./model";

type ListRole = "waiting" | "held";
const FIELD: Record<SingerRole, string> = { current: "{{current}}", next: "{{next}}", waiting: "{{queue}}", held: "{{held}}" };
const LIST_NAME: Record<ListRole, string> = { waiting: "Waiting", held: "Holding" };
const isList = (role: string): role is ListRole => role === "waiting" || role === "held";

/** Literal text must never be read as a field, so a double brace is pulled apart. */
const neutralize = (text: string) => text.replace(/\{(?=\{)/g, "{ ");

const CUSTOM_EMOJI = /<a?:\w{1,32}:[0-9]{1,20}>/g;
const DECOR = /<a?:\w{1,32}:[0-9]{1,20}>|:[a-z0-9_+-]{1,32}:/gi;
/** A trailing note holds words or numbers beyond formatting and emoji. */
const hasWords = (suffix: string) => /[\p{L}\p{N}]/u.test(suffix.replace(DECOR, ""));
const closersOf = (suffix: string) => /^(?:\*\*\*|\*\*|__|~~|\|\||\*|_|`)+/.exec(suffix)?.[0] ?? "";

const quote = (text: string) => `“${text.length > 60 ? `${text.slice(0, 57)}…` : text}”`;
const examples = (items: readonly string[]) =>
  `${items.slice(0, 3).map(quote).join(", ")}${items.length > 3 ? `, and ${items.length - 3} more` : ""}`;

interface Row {
  readonly line: MappedLine;
  readonly entry: MappedEntry;
  readonly prefix: string;
  readonly suffix: string;
  readonly number?: { readonly value: number; readonly pad: number; readonly after: string };
}

/** Splits a row into its decoration, any list number, and what follows the singer. */
function readRow(line: MappedLine, entry: MappedEntry): Row {
  const span = entry.span as NonNullable<MappedEntry["span"]>;
  let prefix = line.text.slice(0, span.from);
  const suffix = line.text.slice(span.to);
  // An "@" written with the name is part of the row's style.
  if (line.text.slice(span.from, span.to).startsWith("@")) prefix += "@";
  const masked = prefix.replace(CUSTOM_EMOJI, (code) => "#".repeat(code.length));
  const match = /^((?:.*?[^0-9])?)([0-9]{1,3})(`?\s{0,4}[.):\]–—-][^0-9]{0,12}|`[^0-9]{0,12})$/s.exec(masked);
  if (!match) return { line, entry, prefix, suffix };
  const start = (match[1] as string).length;
  const digits = match[2] as string;
  return {
    line, entry, suffix, prefix: prefix.slice(0, start),
    number: {
      value: Number(digits), pad: digits.startsWith("0") ? digits.length : 0,
      after: prefix.slice(start + digits.length),
    },
  };
}

const signature = (row: Row, suffix: string) =>
  JSON.stringify([row.prefix, row.number ? [row.number.after, row.number.pad > 0] : null, suffix]);

interface Context {
  readonly issues: Issue[];
  readonly accepted: ReadonlySet<string>;
}

/** A formatting change the manager must accept before the template can be saved. */
function limitation(context: Context, key: string, message: string, line?: number) {
  context.issues.push({
    key, kind: "formatting", message, blocking: true, acceptable: true,
    accepted: context.accepted.has(key), ...(line === undefined ? {} : { line }),
  });
}

function notice(context: Context, key: string, message: string, line?: number) {
  context.issues.push({ key, kind: "formatting", message, blocking: false, ...(line === undefined ? {} : { line }) });
}

/**
 * Infers one reusable row style from a list written one singer per line, with
 * any change the manager made. Editing a style never accepts a loss by itself,
 * and each warning describes what the edited style will actually write.
 */
function rowStyle(role: ListRole, rows: readonly Row[], edit: StyleEdit | undefined, context: Context): ListStyle {
  const name = LIST_NAME[role];
  const notes = rows.filter((row) => hasWords(row.suffix));
  const sharedNote = rows.length > 1 && notes.length === rows.length && new Set(rows.map((row) => row.suffix)).size === 1;
  const suffixOf = (row: Row) => sharedNote || !hasWords(row.suffix) ? row.suffix : closersOf(row.suffix);

  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const key = signature(row, suffixOf(row));
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  const common = [...groups.values()].sort((a, b) => b.length - a.length)[0] as Row[];
  const model = common[0] as Row;
  const { number } = model;
  const start = rows.find((row) => row.number)?.number?.value ?? 1;
  const style = applyStyleEdit({
    prefix: model.prefix, suffix: suffixOf(model), separator: "\n",
    ...(number ? { numbering: { start, pad: number.pad, after: number.after } } : {}),
  }, edit);

  if (sharedNote) {
    const note = rows[0]?.suffix ?? "";
    const kept = style.suffix === note;
    limitation(context, `${role}:repeated-note:${kept}:${note}`, kept ?
      `${name}: every row will end with ${quote(note.trim())}. Change the row format if that note belongs to one singer.` :
      `${name}: your row format no longer ends each row with ${quote(note.trim())}.`, rows[0]?.line.index);
  } else if (notes.length) {
    const written = notes.map((row) => row.suffix.trim());
    limitation(context, `${role}:notes:${written.join("|")}`,
      `${name}: notes after individual singers are not repeated: ${examples(written)}.`, notes[0]?.line.index);
  }
  if (groups.size > 1) {
    const different = rows.filter((row) => !common.includes(row)).map((row) => row.line.text.trim());
    limitation(context, `${role}:mixed:${rows.map((row) => row.line.text).join("|")}`,
      `${name}: rows are decorated differently. Every row will use ${quote(describeStyle(style))}, which changes ${examples(different)}.`,
      rows.find((row) => !common.includes(row))?.line.index);
  } else if (number && style.numbering) {
    const irregular = rows.some((row, index) => row.number?.value !== start + index);
    if (irregular) {
      limitation(context, `${role}:numbers:${rows.map((row) => row.number?.value).join(",")}`,
        `${name}: the numbers are not consecutive. Rhapsode will number rows in order from ${start}.`, model.line.index);
    } else {
      notice(context, `${role}:numbered`, `${name}: row numbers are generated each time, starting at ${start}.`, model.line.index);
    }
  }
  return style;
}

export interface TemplateDraft {
  readonly markdown: string;
  readonly lists: TemplateLists | undefined;
  /** The styles as detected or edited, for the row-format controls. */
  readonly styles: Readonly<Partial<Record<ListRole, ListStyle>>>;
  readonly fields: ReadonlySet<SingerRole>;
}

export function buildTemplate({ lines, entries, mentionMode, listIncludesNext, styleEdits, accepted, issues }: {
  lines: readonly MappedLine[];
  entries: readonly MappedEntry[];
  mentionMode: MentionMode;
  /** From the Next convention: whether the waiting list repeats Next, or `undefined` if there is no choice to make. */
  listIncludesNext: boolean | undefined;
  styleEdits: Readonly<Partial<Record<"queue" | "held", StyleEdit>>>;
  accepted: ReadonlySet<string>;
  issues: Issue[];
}): TemplateDraft {
  const context: Context = { issues, accepted };
  const byLine = new Map<number, MappedEntry[]>();
  for (const entry of entries) byLine.set(entry.line, [...(byLine.get(entry.line) ?? []), entry]);

  /** A line that is one row of a list, so the whole line is part of the list's repeatable format. */
  const rowRole = (line: MappedLine): ListRole | "dropped" | undefined => {
    const found = byLine.get(line.index) ?? [];
    const [only] = found;
    if (!only?.span || found.length !== 1 || line.heading || !isList(only.inherited)) return undefined;
    return isList(only.role) ? only.role : only.role === "exclude" ? "dropped" : undefined;
  };

  const output: string[] = [];
  const rows: Record<ListRole, Row[]> = { waiting: [], held: [] };
  const inline: Partial<Record<ListRole, { items: MappedEntry[]; line: MappedLine }>> = {};
  const emptyLists: Partial<Record<ListRole, { text: string; inline: boolean }>> = {};
  /** Where each list's field sits in the output, to notice rows that were apart. */
  const placed: Partial<Record<ListRole, number>> = {};
  const gaps: Partial<Record<ListRole, number>> = {};
  const fields = new Set<SingerRole>();
  let braces: number | undefined;

  const literal = (text: string, index: number) => {
    const safe = neutralize(text);
    if (safe !== text) braces ??= index;
    return safe;
  };

  const placeList = (role: ListRole): boolean => {
    if (placed[role] === undefined) {
      placed[role] = output.length;
      fields.add(role);
      return true;
    }
    return false;
  };

  /** One warning for each list whose rows were apart. */
  const apart = new Set<ListRole>();
  const separated = (role: ListRole, line: MappedLine, message: string) => {
    if (apart.has(role)) return;
    apart.add(role);
    limitation(context, `${role}:apart:${line.key}`, `${LIST_NAME[role]}: ${message}`, line.index);
  };

  for (const line of lines) {
    if (line.role === "exclude") continue;
    const found = byLine.get(line.index) ?? [];
    if (line.role === "static" || found.length === 0) {
      // A row nothing could be read from is already blocking, so it does not also count as separating its list.
      const role = line.role;
      const unread = isList(role) && gaps[role] === output.length && !line.heading && /[\p{L}\p{N}]/u.test(line.text);
      output.push(literal(line.text, line.index));
      if (unread) gaps[role] = output.length;
      continue;
    }

    const asRow = rowRole(line);
    if (asRow === "dropped") continue;
    if (asRow) {
      const [entry] = found as [MappedEntry];
      if (placeList(asRow)) {
        output.push(FIELD[asRow]);
        gaps[asRow] = output.length;
      } else if (output.length !== gaps[asRow] || (inline[asRow] !== undefined)) {
        separated(asRow, line, "rows are separated by other text. The whole list will appear where its first row is.");
      }
      rows[asRow].push(readRow(line, entry));
      continue;
    }

    // Replace singer text within the line, from left to right, keeping what is between.
    const parts: string[] = [];
    let cursor = 0;
    for (let index = 0; index < found.length; index += 1) {
      const entry = found[index] as MappedEntry;
      const range = entry.span ?? entry.empty;
      if (!range || entry.role === "static") continue;
      if (entry.role === "exclude") {
        parts.push(literal(line.text.slice(cursor, range.from), line.index));
        cursor = range.to;
        continue;
      }
      parts.push(literal(line.text.slice(cursor, range.from), line.index));
      cursor = range.to;
      if (!isList(entry.role)) {
        parts.push(FIELD[entry.role]);
        fields.add(entry.role);
        continue;
      }
      // Neighboring entries of one list become a single field, which regenerates what was between them.
      const group = [entry];
      while (found[index + 1]?.role === entry.role) group.push(found[index += 1] as MappedEntry);
      const last = group.at(-1) as MappedEntry;
      cursor = (last.span ?? last.empty)?.to ?? cursor;
      const role = entry.role;
      if (!placeList(role)) {
        separated(role, line, "this list is written in more than one place. It will appear only at the first.");
        continue;
      }
      parts.push(FIELD[role]);
      if (entry.span) inline[role] = { items: group.filter((item) => item.span), line };
      else emptyLists[role] = { text: line.text.slice(range.from, range.to), inline: line.text.slice(0, range.from).trim() !== "" };
    }
    parts.push(literal(line.text.slice(cursor), line.index));
    output.push(parts.join(""));
  }

  // List styles.
  const styles: Partial<Record<ListRole, ListStyle>> = {};
  for (const role of ["waiting", "held"] as const) {
    const edit = styleEdits[role === "waiting" ? "queue" : "held"];
    const listRows = rows[role];
    const written = inline[role];
    const empty = emptyLists[role];
    if (listRows.length) {
      styles[role] = rowStyle(role, listRows, edit, context);
    } else if (written) {
      const { items, line } = written;
      const between = items.slice(1).map((item, index) =>
        line.text.slice(items[index]?.span?.to ?? 0, item.span?.from ?? 0));
      const at = items.every((item) => line.text.slice(item.span?.from, item.span?.to).startsWith("@"));
      const separator = (between[0] ?? ", ").slice(0, 20) || ", ";
      if (new Set(between).size > 1) {
        limitation(context, `${role}:separators:${between.join("|")}`,
          `${LIST_NAME[role]}: singers on this line are separated in different ways. Every one will use ${quote(separator)}.`,
          line.index);
      }
      if (items.length === 1) {
        notice(context, `${role}:single`, `${LIST_NAME[role]}: only one singer is shown on this line, so more will be joined with a comma.`, line.index);
      }
      styles[role] = applyStyleEdit({ prefix: at ? "@" : "", suffix: "", separator }, edit);
    } else if (empty) {
      styles[role] = applyStyleEdit(empty.inline ? { prefix: "", suffix: "", separator: ", ", empty: empty.text } :
        { prefix: "- ", suffix: "", separator: "\n", empty: empty.text }, edit);
      notice(context, `${role}:no-rows`,
        `${LIST_NAME[role]}: the list is written as ${quote(empty.text)}. That stays for an empty list, and singers will be listed as ${quote(describeStyle(styles[role] as ListStyle))}.`);
    }
    const listEntries = [...listRows.map(({ entry }) => entry), ...(written?.items ?? [])];
    if (listEntries.some((entry) => entry.span?.token.kind === "mention")) {
      limitation(context, `${role}:ids:${listEntries.map((entry) => entry.span?.token.raw).join("|")}`,
        `${LIST_NAME[role]}: list rows are written as usernames, so the ID mentions in your source are not reproduced.`,
        listEntries[0]?.line);
    }
  }

  // Current and Next follow the existing export rules for mentions.
  for (const role of ["current", "next"] as const) {
    const mapped = entries.filter((entry) => entry.role === role && entry.span);
    const [first] = mapped;
    if (!first?.span) continue;
    const label = role === "current" ? "Now Playing" : "Next in Line";
    const line = lines[first.line] as MappedLine;
    const written = line.text.slice(first.span.from, first.span.to);
    if (first.span.token.kind === "mention" && mentionMode === "username") {
      limitation(context, `${role}:id-mention:${written}`,
        `${label}: your source used an ID mention. Your mention format is Plain usernames, so it will copy as @username, which does not ping. The setting is not changed.`,
        first.line);
    } else if (first.span.token.kind !== "mention" && mentionMode === "id") {
      notice(context, `${role}:uses-id`,
        `${label}: your mention format is Discord ID markup, so a singer with a saved ID will copy as an ID mention.`, first.line);
    } else if (first.span.token.kind !== "mention" && !written.startsWith("@")) {
      notice(context, `${role}:adds-at`, `${label}: Rhapsode marks this singer for mention, so it adds “@” before the name.`, first.line);
    }
    if (new Set(mapped.map((entry) => entry.span?.token.raw.toLowerCase())).size > 1) {
      notice(context, `${role}:several`, `${label} is written in more than one way. Every one becomes the same field.`, first.line);
    }
  }

  const lists: { queue?: QueueListStyle; held?: ListStyle } = {};
  if (styles.waiting) {
    // Without a Next field, leaving Next out of the list would hide that singer altogether.
    const includesNext = fields.has("next") ? listIncludesNext ?? false : true;
    if (!fields.has("next")) {
      notice(context, "waiting:everyone", "No Next in Line field was mapped, so the waiting list includes everyone who is waiting.");
    }
    lists.queue = { ...styles.waiting, includesNext };
  }
  if (styles.held) lists.held = styles.held;

  if (braces !== undefined) {
    limitation(context, `braces:${lines[braces]?.text}`,
      "Text written with double braces would be read as a template field, so a space is added between them.", braces);
  }
  const markdown = output.join("\n");
  if (!markdown.trim()) {
    context.issues.push({ key: "template:empty", kind: "template", message: "The template would be empty.", blocking: true });
  } else if (fields.size === 0) {
    limitation(context, "template:no-fields",
      "No singer fields were mapped, so this announcement will never change with your queue.");
  }
  return { markdown, lists: lists.queue || lists.held ? lists : undefined, styles, fields };
}

/** Text that is never a person: role and channel mentions, custom emoji, timestamps, and links. */
const NOT_PEOPLE = /<@&[0-9]+>|<#[0-9]+>|<a?:\w{1,32}:[0-9]{1,20}>|<t:[0-9]+(?::\w)?>|<?https?:\/\/[^\s>)]+>?|:[a-z0-9_+-]{1,32}:/gi;

/**
 * Names that appear in a static line. In a template they would be repeated in
 * every announcement, so each one is shown for the manager to decide about.
 */
export function namesInStaticLine(line: MappedLine, directory: readonly Singer[], mapped: readonly string[]): readonly string[] {
  const text = line.text.replace(NOT_PEOPLE, (code) => " ".repeat(code.length));
  const found = new Set<string>();
  for (const [mention] of text.matchAll(/<@!?[0-9]{1,20}>/g)) found.add(mention);
  const rest = text.replace(/<@!?[0-9]{1,20}>/g, " ");
  for (const match of rest.matchAll(/(?<![\w.@])@((?:\\[_.]|[A-Za-z0-9_.]){2,32})/g)) {
    if (!/^(?:everyone|here)$/i.test(match[1] as string)) found.add(match[0]);
  }
  for (const [digits] of rest.matchAll(/(?<![\w@])[1-9][0-9]{16,19}(?!\w)/g)) found.add(digits);
  const known = new Set([
    ...directory.flatMap((singer) => [singer.username, ...(singer.aliases ?? []).map((alias) => alias.toLowerCase())]),
    ...mapped,
  ].filter((name) => name.length >= 3));
  const plain = rest.replace(/\\([_.])/g, "$1");
  for (const [word] of plain.matchAll(/[A-Za-z0-9_.]{3,32}/g)) {
    const key = identityKey(word.replace(/^[_.]+|[_.]+$/g, ""));
    if (key !== undefined && known.has(key) && !found.has(`@${word}`)) found.add(word);
  }
  // A bulleted name shaped like a username is probably a list that was not recognized.
  const [only] = line.analysis.singers;
  if (line.analysis.bulleted && line.analysis.layout === "row" && only && /[0-9_.]/.test(only.token.raw)) {
    found.add(only.token.raw);
  }
  return [...found];
}
