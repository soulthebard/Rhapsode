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

export function normalizeAlias(input: string): string | undefined {
  const alias = input.trim().replace(/^@/, "");
  return normalizeUsername(input) ??
    (/^[^@#\p{C}]{2,32}#[0-9]{4}$/u.test(alias) ? alias : undefined);
}

export function identityKey(input: string): string | undefined {
  return normalizeAlias(input)?.toLowerCase();
}

export function searchDirectory(directory: readonly Singer[], input: string): readonly Singer[] {
  const query = input.trim().replace(/^@/, "").toLowerCase();
  if (!query) return [];
  return directory.filter((singer) =>
    [singer.username, ...(singer.aliases ?? []), singer.discordUserId].some(
      (value) => value?.toLowerCase().startsWith(query),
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
