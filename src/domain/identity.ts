import type { Singer } from "./model";

export function normalizeUsername(input: string): string | undefined {
  const username = input.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_.]{2,32}$/.test(username) || username.includes("..")) {
    return undefined;
  }
  return username;
}

export function isDiscordUserId(input: string): boolean {
  return /^[1-9][0-9]{0,19}$/.test(input);
}

/** Characters an alias cannot hold: controls, invisible or direction-changing marks, and the ones that break entry lists. */
const ALIAS_FORBIDDEN = /[\p{Cc}\p{Cs}\u2028\u2029\u200B\u2060\uFEFF\u202A-\u202E\u2066-\u2069,"\u201C\u201D<>@]/u;

/**
 * A free-form alias: a nickname or display name with spaces, accents, other scripts, or emoji, such as
 * "Captain Pancakes" or "✨ Athena ✨". It is 2 to 32 characters, in Unicode composed form, with runs of spaces
 * reduced to one. It is only a way to find a singer. Usernames and Discord IDs keep their own strict rules.
 */
function displayName(alias: string): string | undefined {
  if (ALIAS_FORBIDDEN.test(alias)) return undefined;
  const name = alias.normalize("NFC").replace(/\s+/gu, " ").trim();
  const length = [...name].length;
  return length >= 2 && length <= 32 ? name : undefined;
}

/**
 * What an alias is saved as. A name shaped like a Discord username and a legacy Name#1234 handle are valid as they
 * always were, so every alias saved earlier is still valid and unchanged. Anything else that is a sensible display name
 * is accepted as free-form text. The capitalization the manager typed is kept in every case. Comparing is separate:
 * identityKey folds the case, so "Athena" and "athena" are the same name to a search, a duplicate check and a conflict
 * check, but each is shown as it was written. (An alias saved before this keeps the lower case it was saved in.)
 */
export function normalizeAlias(input: string): string | undefined {
  const alias = input.trim().replace(/^@/, "");
  return normalizeUsername(input) !== undefined ? alias :
    (/^[^@#\p{C}]{2,32}#[0-9]{4}$/u.test(alias) ? alias : displayName(alias));
}

/** The same folding the typed text of a search gets, so that "  captain   PANCAKES" finds "Captain Pancakes". */
export function foldSearch(input: string): string {
  return input.trim().replace(/^@/, "").normalize("NFC").replace(/\s+/gu, " ").toLowerCase();
}

export function identityKey(input: string): string | undefined {
  return normalizeAlias(input)?.toLowerCase();
}

export function searchDirectory(directory: readonly Singer[], input: string): readonly Singer[] {
  const query = foldSearch(input);
  if (!query) return [];
  return directory.filter((singer) =>
    [singer.username, ...(singer.aliases ?? []), singer.discordUserId].some(
      (value) => value !== undefined && foldSearch(value).startsWith(query),
    ),
  );
}

type IdentityMatch =
  | { readonly kind: "new" }
  | { readonly kind: "match"; readonly singer: Singer }
  | { readonly kind: "ambiguous"; readonly singerIds: readonly string[] };

/** Name key and Discord ID have already been normalized at the input boundary. */
export function matchIdentity(
  directory: readonly Singer[],
  username: string,
  discordUserId?: string,
): IdentityMatch {
  if (discordUserId !== undefined) {
    const exact = directory.find((singer) => singer.discordUserId === discordUserId);
    if (exact) return { kind: "match", singer: exact };
  }

  const candidates = directory.filter((singer) =>
    (singer.username === username || singer.aliases?.some((alias) => identityKey(alias) === username)) &&
    (discordUserId === undefined || singer.discordUserId === undefined),
  );
  const [candidate] = candidates;
  if (!candidate) return { kind: "new" };
  if (discordUserId === undefined && candidates.length === 1) {
    return { kind: "match", singer: candidate };
  }
  return { kind: "ambiguous", singerIds: candidates.map((singer) => singer.id) };
}
