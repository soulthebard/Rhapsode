/**
 * Single and bulk singer entry. Parsing and identity decisions live here, and
 * additions are checked against the same `addSingers` rules that commit them.
 */
import { foldSearch, identityKey, isDiscordUserId, matchIdentity, normalizeAlias, normalizeUsername } from "./identity";
import type { Singer, Snapshot } from "./model";
import { addSingers } from "./queue";
import type { AddSinger } from "./queue";
import { sessionPlace } from "./session-place";
import type { SessionPlace } from "./session-place";

export type SingerToken = { readonly raw: string } & (
  | { readonly kind: "name"; readonly text: string }
  | { readonly kind: "digits"; readonly digits: string }
  | { readonly kind: "mention"; readonly discordUserId: string }
  | { readonly kind: "comma-handle"; readonly whole: string; readonly parts: readonly string[] }
  | { readonly kind: "invalid"; readonly message: string }
);

/** What the manager decided about one entry. Nothing here is inferred. */
export interface SingerChoice {
  /** How to read all-digit input, or an unquoted handle that contains a comma. */
  readonly as?: "username" | "id" | "whole";
  /** The current username the manager typed for an unknown Discord ID. */
  readonly username?: string;
  /** A directory record the manager picked from the offered candidates. */
  readonly singerId?: string;
}

export type SingerResolution =
  | { readonly kind: "known"; readonly singer: Singer; readonly basis: "discord-id" | "username" | "alias" | "chosen" }
  | { readonly kind: "new"; readonly username: string; readonly discordUserId?: string }
  /** An unknown Discord ID. `probable` marks bare digits that the manager may still read as a username. */
  | { readonly kind: "needs-username"; readonly discordUserId: string; readonly probable: boolean;
      readonly usernameMatches: readonly Singer[]; readonly problem?: string }
  | { readonly kind: "needs-record"; readonly candidates: readonly Singer[]; readonly discordUserId?: string }
  | { readonly kind: "needs-reading"; readonly whole: string; readonly parts: readonly string[] }
  | { readonly kind: "invalid"; readonly message: string };

export const ALIAS_RULE = "A nickname can be 2–32 characters: letters, numbers, spaces, accents, or emoji, without commas, quotes, @, < or >.";
const USERNAME_RULE = "Usernames use 2–32 letters, numbers, underscores, or periods, without consecutive periods.";
const MENTION = /^<@!?([0-9]+)>$/;
const MENTION_RUN = /^(?:<@!?[0-9]+>\s*){2,}$/;
const ROLE_OR_CHANNEL = /^<(?:@&|#)[0-9]+>$/;

/** Current Discord IDs are 17 to 20 digits long. Shorter numbers read as usernames. */
export function isProbableSnowflake(input: string): boolean {
  return /^[1-9][0-9]{16,19}$/.test(input);
}

function knownAlias(directory: readonly Singer[], text: string) {
  const key = identityKey(text);
  return key !== undefined && directory.some((singer) => singer.aliases?.some((alias) => identityKey(alias) === key));
}

function knownIdentity(directory: readonly Singer[], text: string) {
  const bare = text.replace(/^@/, "");
  if (directory.some((singer) => singer.discordUserId === bare)) return true;
  const key = identityKey(text);
  return key !== undefined && matchIdentity(directory, key).kind !== "new";
}

function classify(raw: string, text: string): readonly SingerToken[] {
  const mention = MENTION.exec(text);
  if (mention) {
    const id = mention[1] ?? "";
    return [isDiscordUserId(id) ? { raw, kind: "mention", discordUserId: id } :
      { raw, kind: "invalid", message: "This mention does not hold a valid Discord ID." }];
  }
  if (MENTION_RUN.test(text)) {
    return (text.match(/<@!?[0-9]+>/g) ?? []).flatMap((one) => classify(one, one));
  }
  if (ROLE_OR_CHANNEL.test(text)) {
    return [{ raw, kind: "invalid", message: "This is a role or channel mention. Enter a person." }];
  }
  const bare = text.replace(/^@/, "");
  if (/^[0-9]+$/.test(bare)) return [{ raw, kind: "digits", digits: bare }];
  return [{ raw, kind: "name", text }];
}

type Segment = { readonly start: number; readonly end: number; readonly text: string; readonly quoted: boolean; readonly problem?: string };

/** Splits one line at commas, keeping commas inside a quoted entry. */
function segments(line: string): readonly Segment[] {
  const result: Segment[] = [];
  let start = 0;
  while (start < line.length) {
    const opening = /^\s*@?(["“])/.exec(line.slice(start));
    let end: number;
    if (opening) {
      const from = start + opening[0].length;
      const closing = line.slice(from).search(/["”]/);
      if (closing === -1) {
        result.push({ start, end: line.length, text: line.slice(start).trim(), quoted: true, problem: "Add the closing quote." });
        break;
      }
      const after = from + closing + 1;
      const comma = line.indexOf(",", after);
      end = comma === -1 ? line.length : comma;
      const trailing = line.slice(after, end).trim();
      result.push({
        start, end, text: line.slice(from, from + closing).trim(), quoted: true,
        ...(trailing ? { problem: "Put a comma or a new line after the closing quote." } : {}),
      });
    } else {
      const comma = line.indexOf(",", start);
      end = comma === -1 ? line.length : comma;
      const text = line.slice(start, end).trim();
      if (text) result.push({ start, end, text, quoted: false });
    }
    start = end + 1;
  }
  return result;
}

function lineTokens(line: string, directory: readonly Singer[]): readonly SingerToken[] {
  const parts = segments(line);
  const tokens: SingerToken[] = [];
  for (let first = 0; first < parts.length; first += 1) {
    const part = parts[first] as Segment;
    // A saved legacy handle such as "Last, First#1234" wins over splitting it at the comma.
    let last = -1;
    if (!part.quoted) {
      for (let candidate = parts.length - 1; candidate > first; candidate -= 1) {
        const run = parts.slice(first, candidate + 1);
        if (run.some(({ quoted }) => quoted)) continue;
        if (knownAlias(directory, line.slice(part.start, (run.at(-1) as Segment).end).trim())) {
          last = candidate;
          break;
        }
      }
    }
    if (last !== -1) {
      const run = parts.slice(first, last + 1);
      const whole = line.slice(part.start, (run.at(-1) as Segment).end).trim();
      const pieces = run.map(({ text }) => text);
      tokens.push(pieces.every((text) => knownIdentity(directory, text)) ?
        { raw: whole, kind: "comma-handle", whole, parts: pieces } : { raw: whole, kind: "name", text: whole });
      first = last;
      continue;
    }
    const raw = line.slice(part.start, part.end).trim();
    if (part.problem) tokens.push({ raw, kind: "invalid", message: part.problem });
    else if (part.text) tokens.push(...classify(raw, part.text));
  }
  return tokens;
}

/** Entries are separated by commas and line breaks, in any mixture. Input order is preserved. */
export function parseSingerInput(input: string, directory: readonly Singer[]): readonly SingerToken[] {
  return input.split(/\r\n?|\n/).flatMap((line) => lineTokens(line, directory));
}

function resolveName(
  directory: readonly Singer[], text: string, discordUserId: string | undefined, choice: SingerChoice,
): SingerResolution {
  const key = identityKey(text);
  if (key === undefined) {
    const hint = /\s/.test(text.trim()) ? "Put a comma or a new line between singers, or add this name as an alias." : USERNAME_RULE;
    return { kind: "invalid", message: `Not a Discord username or a saved alias. ${hint}` };
  }
  const match = matchIdentity(directory, key, discordUserId);
  if (match.kind === "match") {
    const basis = discordUserId && match.singer.discordUserId === discordUserId ? "discord-id" :
      match.singer.username === key ? "username" : "alias";
    return { kind: "known", singer: match.singer, basis };
  }
  if (match.kind === "ambiguous") {
    const candidates = directory.filter(({ id }) => match.singerIds.includes(id));
    const chosen = candidates.find(({ id }) => id === choice.singerId);
    return chosen ? { kind: "known", singer: chosen, basis: "chosen" } :
      { kind: "needs-record", candidates, ...(discordUserId ? { discordUserId } : {}) };
  }
  const username = normalizeUsername(text);
  if (username === undefined) {
    return { kind: "invalid", message: "No saved singer has this name or alias. Enter their current Discord username." };
  }
  return { kind: "new", username, ...(discordUserId ? { discordUserId } : {}) };
}

function unknownId(
  directory: readonly Singer[], discordUserId: string, probable: boolean,
  usernameMatches: readonly Singer[], choice: SingerChoice,
): SingerResolution {
  const needed = (problem?: string): SingerResolution =>
    ({ kind: "needs-username", discordUserId, probable, usernameMatches, ...(problem ? { problem } : {}) });
  const username = choice.username?.trim();
  if (!username) return needed();
  if (isProbableSnowflake(username.replace(/^@/, ""))) return needed("Enter the account’s username, not a Discord ID.");
  const resolved = resolveName(directory, username, discordUserId, choice);
  return resolved.kind === "invalid" ? needed(resolved.message) : resolved;
}

/**
 * Decides what one entry means. `explicitId` is the separate Discord ID field of
 * single entry, which the manager filled in on purpose.
 */
export function resolveSinger(
  directory: readonly Singer[], token: SingerToken, choice: SingerChoice = {}, explicitId?: string,
): SingerResolution {
  const id = explicitId?.trim() || undefined;
  if (id !== undefined && !isDiscordUserId(id)) return { kind: "invalid", message: "Enter a Discord ID using decimal digits." };
  const byId = (value: string) => directory.find((singer) => singer.discordUserId === value);
  const conflictingId = (value: string): SingerResolution | undefined => id !== undefined && id !== value ?
    { kind: "invalid", message: "The entry and the Discord ID field name different IDs." } : undefined;

  switch (token.kind) {
    case "invalid":
      return { kind: "invalid", message: token.message };
    case "comma-handle":
      return choice.as === "whole" ? resolveName(directory, token.whole, id, choice) :
        { kind: "needs-reading", whole: token.whole, parts: token.parts };
    case "name":
      return resolveName(directory, token.text, id, choice);
    case "mention": {
      const conflict = conflictingId(token.discordUserId);
      if (conflict) return conflict;
      const exact = byId(token.discordUserId);
      if (exact) return { kind: "known", singer: exact, basis: "discord-id" };
      return unknownId(directory, token.discordUserId, false, [], choice);
    }
    case "digits": {
      const { digits } = token;
      const exact = isDiscordUserId(digits) ? byId(digits) : undefined;
      if (exact && choice.as !== "username") {
        return conflictingId(digits) ?? { kind: "known", singer: exact, basis: "discord-id" };
      }
      const key = identityKey(digits);
      const usernameMatches = key === undefined ? [] : directory.filter((singer) =>
        singer.username === key || singer.aliases?.some((alias) => identityKey(alias) === key));
      const chosen = usernameMatches.find((singer) => singer.id === choice.singerId);
      if (chosen && choice.as === undefined) return { kind: "known", singer: chosen, basis: "chosen" };
      if (choice.as === "username" || (id !== undefined && !isProbableSnowflake(digits))) {
        return resolveName(directory, digits, id, choice);
      }
      if (choice.as === "id" || isProbableSnowflake(digits)) {
        if (!isDiscordUserId(digits)) return { kind: "invalid", message: "This number is not a valid Discord ID." };
        return conflictingId(digits) ?? unknownId(directory, digits, true, usernameMatches, choice);
      }
      if (key === undefined) {
        return { kind: "invalid", message: `Too short or too long to be a username or a current Discord ID. ${USERNAME_RULE}` };
      }
      return resolveName(directory, digits, id, choice);
    }
  }
}

export type AdditionSpec =
  | { readonly singerId: string }
  | { readonly username: string; readonly discordUserId?: string; readonly alias?: string };

export type PlanRow = {
  readonly token: SingerToken;
  readonly resolution: SingerResolution;
} & (
  | { readonly status: "ready"; readonly addition: AdditionSpec }
  /** Waits for a decision or correction from the manager. */
  | { readonly status: "attention" }
  /** Cannot be added: already in the session, or repeats an earlier entry. */
  | { readonly status: "duplicate"; readonly reason: string; readonly place?: SessionPlace }
);

export interface PlanEntry {
  readonly token: SingerToken;
  readonly choice?: SingerChoice;
  readonly explicitId?: string;
  /** The nickname field of single entry. It becomes an alias of a new singer. */
  readonly explicitAlias?: string;
}

export function toAddSinger(addition: AdditionSpec, newId: () => string): AddSinger {
  return "singerId" in addition ? { entryId: newId(), singerId: addition.singerId } :
    { entryId: newId(), newSingerId: newId(), ...addition };
}

const PLACE_REASON = { current: "Now Playing", waiting: "In queue", held: "On hold" } as const;

/**
 * Checks every entry in input order against the session and the entries before
 * it, by running each addition through the queue rules without saving.
 */
export function planAdditions(snapshot: Snapshot, entries: readonly PlanEntry[]): readonly PlanRow[] {
  const { queue } = snapshot.session;
  const { directory } = snapshot.durable;
  let state = { queue, directory, history: [] as Parameters<typeof addSingers>[0]["history"] };
  let counter = 0;
  const planId = () => `plan-${counter += 1}`;
  return entries.map(({ token, choice, explicitId, explicitAlias }): PlanRow => {
    const resolution = resolveSinger(directory, token, choice, explicitId);
    if (resolution.kind !== "known" && resolution.kind !== "new") return { token, resolution, status: "attention" };
    const nickname = explicitAlias?.trim();
    // A nickname joins a new singer only. A saved singer keeps their aliases, which are edited in Singers.
    if (nickname && resolution.kind === "known") {
      return { token, status: "attention", resolution: { kind: "invalid",
        message: `${resolution.singer.username} is already saved, so the nickname cannot be added here. Clear it, or add it as an alias in Singers.` } };
    }
    if (nickname && normalizeAlias(nickname) === undefined) {
      return { token, resolution: { kind: "invalid", message: ALIAS_RULE }, status: "attention" };
    }
    const addition: AdditionSpec = resolution.kind === "known" ? { singerId: resolution.singer.id } : {
      username: resolution.username,
      ...(resolution.discordUserId ? { discordUserId: resolution.discordUserId } : {}),
      ...(nickname ? { alias: nickname } : {}),
    };
    const result = addSingers(state, [toAddSinger(addition, planId)]);
    const [row] = result.rows;
    if (row?.kind === "added") {
      state = result.state;
      return { token, resolution, status: "ready", addition };
    }
    if (row?.issue.code === "already-queued") {
      const { entryId } = row.issue;
      const existing = [...queue.active, ...queue.held].find(({ id }) => id === entryId);
      const place = existing && sessionPlace(queue, existing.singerId);
      return place ? { token, resolution, status: "duplicate", reason: PLACE_REASON[place.where], place } :
        { token, resolution, status: "duplicate", reason: "Repeats an earlier entry" };
    }
    return { token, resolution, status: "duplicate", reason: "Conflicts with an earlier entry" };
  });
}

/** What single entry is aimed at right now, which decides what its action may offer. */
export type SingleTarget =
  /** Enter adds this: a highlighted saved singer, or the text as typed. */
  | { readonly kind: "open"; readonly highlighted: string | undefined }
  /** Already Now Playing or waiting, so there is nothing to add. */
  | { readonly kind: "present"; readonly name: string; readonly place: SessionPlace; readonly highlighted: boolean }
  /** On hold, so the way in is to return them. */
  | { readonly kind: "held"; readonly name: string; readonly entryId: string; readonly highlighted: boolean };

/**
 * A highlighted suggestion is what Enter acts on. Without one, it is the literal
 * entry, which is the identity the plan resolved. Duplicate rules are the plan's.
 */
export function singleTarget(
  snapshot: Snapshot, highlighted: Singer | undefined, literal: PlanRow | undefined,
): SingleTarget {
  const known = literal?.resolution.kind === "known" ? literal.resolution.singer : undefined;
  const singer = highlighted ?? (literal?.status === "duplicate" ? known : undefined);
  const place = singer && sessionPlace(snapshot.session.queue, singer.id);
  if (!singer || !place) return { kind: "open", highlighted: highlighted?.username };
  const aimed = { name: singer.username, highlighted: highlighted !== undefined };
  return place.where === "held" ? { kind: "held", entryId: place.entryId, ...aimed } : { kind: "present", place, ...aimed };
}

export interface Suggestion {
  readonly singer: Singer;
  /** Why this record is listed, when it is not the current username. */
  readonly matched?: { readonly by: "alias" | "id" | "nickname"; readonly value: string };
}

/**
 * Autocomplete candidates. Choosing one is an explicit selection of that record,
 * so listing nickname matches here does not treat a nickname as identity.
 */
export function suggestSingers(directory: readonly Singer[], input: string, limit = 8): readonly Suggestion[] {
  const query = foldSearch(input);
  if (!query || query.includes(",") || query.includes("\n")) return [];
  const starts = (value: string | undefined) => value !== undefined && foldSearch(value).startsWith(query);
  const ranked = directory.flatMap((singer): { rank: number; suggestion: Suggestion }[] => {
    if (singer.discordUserId === query) return [{ rank: 0, suggestion: { singer, matched: { by: "id", value: query } } }];
    if (singer.username === query) return [{ rank: 1, suggestion: { singer } }];
    if (starts(singer.username)) return [{ rank: 2, suggestion: { singer } }];
    const alias = singer.aliases?.find(starts);
    if (alias) return [{ rank: 3, suggestion: { singer, matched: { by: "alias", value: alias } } }];
    if (starts(singer.discordUserId)) {
      return [{ rank: 4, suggestion: { singer, matched: { by: "id", value: singer.discordUserId as string } } }];
    }
    return starts(singer.nickname) ?
      [{ rank: 5, suggestion: { singer, matched: { by: "nickname", value: singer.nickname as string } } }] : [];
  });
  return ranked.sort((a, b) => a.rank - b.rank).slice(0, limit).map(({ suggestion }) => suggestion);
}
