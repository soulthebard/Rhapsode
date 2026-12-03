import { identityKey, normalizeAlias } from "./identity";
import type { Singer } from "./model";

/**
 * Earlier builds saved a singer's "nickname" apart from their aliases. There is one collection now: the aliases, one of which
 * can be the preferred name. This folds a saved nickname into its singer's aliases when it is read, without losing it.
 *
 * - A nickname that is the singer's own username, in the same capitalization, adds nothing and is dropped.
 * - One that repeats an alias of the same singer, ignoring capitalization, is that alias. If the alias was saved in lower
 *   case and the nickname has capitals, the capitals win, because that is how it was typed. A preferred name follows it.
 * - Otherwise it becomes the singer's last alias, in its own capitalization. The preferred name is never changed.
 * - It is kept as a nickname, for the manager to resolve, when it cannot be an alias (it is longer than an alias may be or
 *   holds a character aliases cannot) or when another singer already has that name as a username or alias, or has the same
 *   nickname. Folding it would make one name mean two accounts, and that is never decided silently.
 *
 * Nothing else about a record changes, and a directory with no nicknames is returned as it is.
 */
export function foldLegacyNicknames(directory: readonly Singer[]): readonly Singer[] {
  if (!directory.some(({ nickname }) => nickname !== undefined)) return directory;

  // Who already uses each name: as the username, or as an alias.
  const holders = new Map<string, Set<string>>();
  const note = (map: Map<string, Set<string>>, key: string | undefined, id: string) => {
    if (key === undefined) return;
    map.set(key, (map.get(key) ?? new Set()).add(id));
  };
  for (const singer of directory) {
    note(holders, singer.username, singer.id);
    for (const alias of singer.aliases ?? []) note(holders, identityKey(alias), singer.id);
  }
  // And who is about to add each name.
  const pending = new Map<string, Set<string>>();
  for (const singer of directory) {
    const alias = singer.nickname === undefined ? undefined : normalizeAlias(singer.nickname);
    if (alias !== undefined && alias !== singer.username) note(pending, alias.toLowerCase(), singer.id);
  }
  const sharedWithAnother = (key: string, id: string) =>
    [...(holders.get(key) ?? []), ...(pending.get(key) ?? [])].some((other) => other !== id);

  return directory.map((singer): Singer => {
    if (singer.nickname === undefined) return singer;
    const alias = normalizeAlias(singer.nickname);
    if (alias === undefined) return singer;
    const { nickname: _folded, ...rest } = singer;
    if (alias === singer.username) return rest;
    const key = alias.toLowerCase();
    if (sharedWithAnother(key, singer.id)) return singer;

    const aliases = singer.aliases ?? [];
    const at = aliases.findIndex((existing) => identityKey(existing) === key);
    if (at < 0) return { ...rest, aliases: [...aliases, alias] };
    const saved = aliases[at] as string;
    if (saved !== key || alias === saved) return rest;
    // The same name saved in lower case: keep its place and take the capitals it was typed with.
    return {
      ...rest, aliases: aliases.map((existing, index) => index === at ? alias : existing),
      ...(singer.displayAlias === saved ? { displayAlias: alias } : {}),
    };
  });
}
