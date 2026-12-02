import { EPIC_CATALOG } from "../catalog/epic";
import type { SessionHandoff, SharedHeldSinger, SharedQueuedSinger, SharedSinger } from "../domain/handoff";
import { emptyCatalog } from "../domain/model";
import type { CatalogData } from "../domain/model";

/**
 * Fictional sessions for the share-format tests and the link benchmark. Every username and ID comes from a seeded
 * generator, so a run is reproducible, and none is a real account. The names are deliberately irregular (mixed
 * separators, digit runs, uneven lengths) so that the sizes measured do not depend on tidy, repetitive text, and
 * the Discord IDs are random 17 to 19 digit numbers, which do not compress.
 */

/** A small deterministic generator (mulberry32). The same seed always gives the same sequence. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SYLLABLES = [
  "ka", "to", "mi", "re", "lo", "vu", "sha", "den", "kyu", "bel", "no", "zi", "fa", "gru", "pen", "tal", "oh", "wex", "lum",
  "ar", "ix", "quo", "bri", "sol", "nym", "dra", "hex", "ul", "pa", "jin", "cor", "yo", "ven", "mar", "tik", "oro", "eld",
];
const SEPARATORS = ["", "", "_", ".", "__", "x", "_x_"];

export type Random = () => number;

const pick = <T,>(random: Random, values: readonly T[]): T => values[Math.floor(random() * values.length)] as T;
const between = (random: Random, low: number, high: number) => low + Math.floor(random() * (high - low + 1));

/** A valid, normalized Discord username: 2 to 32 characters of a-z, 0-9, `_` and `.`, with no `..`. */
export function fictionalUsername(random: Random): string {
  const parts = Array.from({ length: between(random, 1, 4) }, () => pick(random, SYLLABLES));
  let name = parts.map((part, index) => (index === 0 ? part : pick(random, SEPARATORS) + part)).join("");
  if (random() < 0.45) name += between(random, 0, 9999);
  if (random() < 0.12) name = `${pick(random, ["the", "not", "mr", "dj"])}_${name}`;
  name = name.replace(/\.{2,}/g, ".").replace(/^[._]+$/, "ab");
  return (name.length > 32 ? name.slice(0, 32) : name).padEnd(2, "0");
}

/** A random decimal ID of 17 to 19 digits, as a string, with no leading zero. */
export function fictionalDiscordId(random: Random): string {
  const length = between(random, 17, 19);
  return String(between(random, 1, 9)) + Array.from({ length: length - 1 }, () => between(random, 0, 9)).join("");
}

/** Distinct usernames and IDs, so that a generated session passes the duplicate-identity rules. */
function identities(random: Random, count: number, withId: number) {
  const names = new Set<string>();
  const ids = new Set<string>();
  const result: SharedSinger[] = [];
  while (result.length < count) {
    const username = fictionalUsername(random);
    if (names.has(username)) continue;
    names.add(username);
    if (random() < withId) {
      const discordUserId = fictionalDiscordId(random);
      if (ids.has(discordUserId)) continue;
      ids.add(discordUserId);
      result.push({ username, discordUserId });
    } else {
      result.push({ username });
    }
  }
  return result;
}

export interface SampleOptions {
  readonly seed: number;
  /** Queued singers: active rows, then held rows. */
  readonly singers: number;
  /** How many of those are held. */
  readonly held?: number;
  /** Cast guests who are not queued. */
  readonly guests?: number;
  /** The share of singers with a Discord ID. Default 0.8. */
  readonly withId?: number;
  /** Casts a Group song from the bundled EPIC catalog, with this share of the queue assigned to roles. */
  readonly group?: boolean;
  /** Songs already performed this session. */
  readonly performed?: number;
  /** Adds custom catalog records and a performance-specific role. */
  readonly custom?: boolean;
}

/**
 * Builds one valid version 2 session handoff. A Group cast uses the real EPIC role IDs of the song with the most
 * roles, so the IDs have the length and shape of a live session's.
 */
export function sampleSession(options: SampleOptions): SessionHandoff {
  const random = seededRandom(options.seed);
  const guestCount = options.guests ?? 0;
  const held = Math.min(options.held ?? Math.floor(options.singers / 4), options.singers);
  const people = identities(random, options.singers + guestCount, options.withId ?? 0.8);
  const queued = people.slice(0, options.singers);
  const mark = (): { finalTurn?: true } => (random() < 0.08 ? { finalTurn: true } : {});
  const active: SharedQueuedSinger[] = queued.slice(0, options.singers - held).map((row) => ({ ...row, ...mark() }));
  const heldRows: SharedHeldSinger[] = queued.slice(options.singers - held).map((row) => ({
    ...row, ...(random() < 0.6 ? { heldFrom: between(random, 1, Math.max(1, active.length + 1)) } : {}), ...mark(),
  }));
  const guests = people.slice(options.singers);
  const rowCount = people.length;

  const song = [...EPIC_CATALOG.songs].sort((a, b) => b.characterIds.length - a.characterIds.length)[0];
  const performedPool = EPIC_CATALOG.songs.map(({ id }) => id);
  const performedSongIds = Array.from({ length: options.performed ?? 0 }, () => pick(random, performedPool));

  let catalog: CatalogData = emptyCatalog();
  let songId = song?.id ?? "epic:song:the-horse-and-the-infant";
  let roleIds = song?.characterIds ?? [];
  if (options.custom) {
    songId = `song-${between(random, 100000, 999999)}`;
    roleIds = [...roleIds.slice(0, 3), "role-ab12cd"];
    catalog = {
      musicals: [],
      sagas: [{ id: "saga-fan-works", musicalId: "epic", title: "Fan Works & Covers", order: 20, official: false }],
      characters: [{ id: "role-ab12cd", musicalId: "epic", name: "Chorus Leader" }],
      songs: [{ id: songId, musicalId: "epic", sagaId: "saga-fan-works", title: "A Song Nobody Wrote Yet", order: 0, characterIds: roleIds }],
    };
  }

  let performance: SessionHandoff["performance"];
  if (options.group) {
    const order = Array.from({ length: rowCount }, (_, index) => index).sort(() => random() - 0.5);
    let next = 0;
    const take = () => (next < order.length ? [order[next++] as number] : []);
    const cast = roleIds.map((characterId) => ({ characterId, singers: [...take(), ...(random() < 0.3 ? take() : [])] }));
    performance = {
      mode: "group", songId, cast,
      customRoles: options.custom ? [{ id: "narrator-1", name: "Narrator ✨", singers: take() }] : [],
    };
  }

  return {
    format: "rhapsode-session", version: 2, createdAt: new Date(Date.UTC(2026, 11, 1, 20, 0, 0, between(random, 0, 999))).toISOString(),
    queue: { active, held: heldRows }, guests,
    ...(performance ? { performance } : {}), performedSongIds, catalog,
  };
}

/** The sizes the benchmark reports, with the ones the manager actually meets named by what they are. */
export const BENCHMARK_SAMPLES: readonly { readonly name: string; readonly options: SampleOptions }[] = [
  { name: "small: 6 singers, Solo", options: { seed: 11, singers: 6, held: 1 } },
  { name: "typical: 30 singers, Solo", options: { seed: 22, singers: 30, performed: 6 } },
  { name: "typical Group: 30 singers + cast", options: { seed: 33, singers: 30, group: true, guests: 3, performed: 6, custom: true } },
  { name: "large: 120 singers, Group", options: { seed: 44, singers: 120, group: true, guests: 4, performed: 12, custom: true } },
  { name: "limit: 500 singers", options: { seed: 55, singers: 500, group: false, performed: 20 } },
];
