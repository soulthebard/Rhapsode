/** What the directory screen lists, and when an inline edit has unsaved changes. */
import { searchDirectory } from "./identity";
import type { Singer } from "./model";

export interface EditValues {
  readonly username: string;
  readonly discordId: string;
  readonly nickname: string;
  /** One alias per line, as typed. */
  readonly aliases: string;
  /** The alias shown in the queue, on the dashboard and in the cast announcement. Empty shows the username. */
  readonly displayAlias: string;
}

export function editValues(singer: Singer): EditValues {
  return {
    username: singer.username, discordId: singer.discordUserId ?? "",
    nickname: singer.nickname ?? "", aliases: singer.aliases?.join("\n") ?? "", displayAlias: singer.displayAlias ?? "",
  };
}

export function sameValues(a: EditValues, b: EditValues): boolean {
  return a.username === b.username && a.discordId === b.discordId && a.nickname === b.nickname && a.aliases === b.aliases &&
    a.displayAlias === b.displayAlias;
}

/** The aliases typed so far, one per line, each once, in the capitalization typed. These are what can be shown. */
export function typedAliases(aliases: string): readonly string[] {
  const seen = new Set<string>();
  return aliases.split(/\r?\n/).map((line) => line.trim()).filter((line) => {
    const key = line.toLowerCase();
    if (!line || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * The typed alias that is the chosen one, or "" for the username. The chosen name follows its alias through a change of
 * capitalization, and falls back to the username when the alias was removed or renamed to something else.
 */
export function chosenAlias(values: EditValues): string {
  return typedAliases(values.aliases).find((alias) => alias.toLowerCase() === values.displayAlias.toLowerCase()) ?? "";
}

/**
 * Records to list for a search, in directory order. The open record stays listed
 * even when the search no longer matches it, so its form is never lost.
 */
export function visibleRecords(singers: readonly Singer[], query: string, openId: string | undefined) {
  const found = query.trim() ? searchDirectory(singers, query) : singers;
  const keep = new Set(found.map(({ id }) => id));
  return {
    matches: found.length,
    shown: singers.filter(({ id }) => keep.has(id) || id === openId),
  };
}

export function matchSummary(matches: number, total: number, query: string): string {
  const noun = total === 1 ? "singer" : "singers";
  if (total === 0) return "";
  return query.trim() ? `${matches} of ${total} ${noun} ${matches === 1 ? "matches" : "match"}` : `${total} ${noun}`;
}
