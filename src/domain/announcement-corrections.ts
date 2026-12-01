/**
 * The manager's changes to a suggested mapping. Each returns new corrections and
 * leaves every other decision as it was.
 */
import type { ImportChoice, ImportCorrections, LineCorrection, ListMeaning, MappedLine } from "./announcement-import";
import type { Role } from "./announcement-recognition";
import type { StyleEdit } from "./list-style";

function without<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}

/** Stores a line's correction, dropping whatever only repeats the suggestion. */
function tidy(line: MappedLine, correction: LineCorrection, suggestedGroup: string): LineCorrection | undefined {
  const kept: LineCorrection = {
    ...(correction.role !== undefined && correction.role !== line.suggestedRole ? { role: correction.role } : {}),
    ...(correction.group !== undefined && correction.group !== suggestedGroup ? { group: correction.group } : {}),
    ...(correction.singer !== undefined ? { singer: correction.singer } : {}),
  };
  return Object.keys(kept).length ? kept : undefined;
}

function change(
  corrections: ImportCorrections, lines: readonly MappedLine[], suggested: readonly { readonly group: string }[],
  next: (line: MappedLine, existing: LineCorrection) => LineCorrection,
): ImportCorrections {
  let record: Record<string, LineCorrection> = { ...corrections.lines };
  for (const line of lines) {
    const result = tidy(line, next(line, record[line.key] ?? {}), suggested[line.index]?.group ?? line.group);
    record = result ? { ...record, [line.key]: result } : without(record, line.key);
  }
  return { ...corrections, lines: record };
}

type Suggested = readonly { readonly group: string }[];

/** Gives a whole region a role. It stays one region, and individual choices are kept. */
export function setRegionRole(
  corrections: ImportCorrections, lines: readonly MappedLine[], suggested: Suggested, role: Role,
): ImportCorrections {
  return change(corrections, lines, suggested, (_line, existing) => ({ ...existing, role }));
}

/**
 * Makes a range of lines one region with a role. A range inside a region splits
 * it; a range reaching into its neighbors combines them.
 */
export function joinLines(
  corrections: ImportCorrections, lines: readonly MappedLine[], suggested: Suggested, role: Role,
): ImportCorrections {
  const [first] = lines;
  if (!first) return corrections;
  const taken = new Set(Object.values(corrections.lines).map(({ group }) => group));
  let number = 1;
  while (taken.has(`m${number}`)) number += 1;
  return change(corrections, lines, suggested, (_line, existing) => ({ ...existing, role, group: `m${number}` }));
}

/** The individual entry choices on these lines. */
export function overridesOn(corrections: ImportCorrections, lines: readonly MappedLine[]): readonly string[] {
  return Object.keys(corrections.entries).filter((key) => lines.some((line) => key.startsWith(`${line.key}␟`)));
}

/** Returns these lines to the suggestion, including their individual choices and picked singer text. */
export function restoreLines(corrections: ImportCorrections, lines: readonly MappedLine[]): ImportCorrections {
  let record = corrections.lines;
  for (const line of lines) record = without(record, line.key);
  let entries = corrections.entries;
  for (const key of overridesOn(corrections, lines)) entries = without(entries, key);
  return { ...corrections, lines: record, entries };
}

/** `undefined` makes the entry follow its section again. */
export function setEntryRole(corrections: ImportCorrections, key: string, role: Role | undefined): ImportCorrections {
  return {
    ...corrections,
    entries: role === undefined ? without(corrections.entries, key) : { ...corrections.entries, [key]: role },
  };
}

/** Picks out the singer text on a line. An empty value returns to what was recognized. */
export function setSingerText(
  corrections: ImportCorrections, line: MappedLine, suggested: Suggested, singer: string,
): ImportCorrections {
  return change(corrections, [line], suggested, (_line, existing) => {
    const { singer: _previous, ...rest } = existing;
    return singer.trim() ? { ...rest, singer } : rest;
  });
}

export function setChoice(corrections: ImportCorrections, raw: string, choice: ImportChoice): ImportCorrections {
  const empty = Object.values(choice).every((value) => value === undefined);
  return { ...corrections, choices: empty ? without(corrections.choices, raw) : { ...corrections.choices, [raw]: choice } };
}

export function setListMeaning(corrections: ImportCorrections, listMeaning: ListMeaning): ImportCorrections {
  return { ...corrections, listMeaning };
}

export function setAccepted(corrections: ImportCorrections, key: string, accepted: boolean): ImportCorrections {
  const others = corrections.accepted.filter((existing) => existing !== key);
  return { ...corrections, accepted: accepted ? [...others, key] : others };
}

/** `undefined` returns the list to its detected style. */
export function editStyle(
  corrections: ImportCorrections, list: "queue" | "held", edit: StyleEdit | undefined,
): ImportCorrections {
  const { [list]: existing, ...others } = corrections.styles;
  return { ...corrections, styles: edit ? { ...others, [list]: { ...existing, ...edit } } : others };
}
