/**
 * The song wheel: which songs are eligible, in what order, how a song is drawn, where the wheel comes to rest, and
 * what a manager has drawn so far. Nothing here touches the browser. Randomness comes in as a function, so every
 * rule can be tested with a fixed sequence, and the animation only plays out a result that was decided before it began.
 */
import { EPIC_CATALOG } from "../catalog/epic";
import type { Catalog } from "./catalog";
import type { CatalogData, Song } from "./model";

/** Every actual spin lasts exactly this long, in every motion setting. */
export const SPIN_DURATION_MS = 3000;
/** Songs in a Pick 3 batch. */
export const PICK_COUNT = 3;

/** A random whole number from 0 up to, and not including, `limit`. */
export type RandomInt = (limit: number) => number;

/** An unbiased draw from the platform's cryptographic generator. Rejection removes the modulo bias. */
export const platformRandom: RandomInt = (limit) => {
  if (!Number.isInteger(limit) || limit < 1 || limit > 2 ** 32) throw new RangeError("The limit must be a whole number from 1 to 2^32.");
  const span = 2 ** 32;
  const bound = span - (span % limit);
  const buffer = new Uint32Array(1);
  for (;;) {
    crypto.getRandomValues(buffer);
    const value = buffer[0] as number;
    if (value < bound) return value % limit;
  }
};

/* ---------------------------------------------------------------- eligibility */

/**
 * Which songs are eligible and in what order. Only the manager's departures from the default are stored, so a song
 * added to the catalog later follows the default without anyone touching the pool, and "customized" is just "has an
 * override, a shuffle, or the performed-song rule".
 */
export interface WheelPool {
  /** Song ID to the choice made for it. A song with no entry follows the default. */
  readonly overrides: Readonly<Record<string, boolean>>;
  /** A permutation of song IDs, or null for the catalog's own order. */
  readonly order: readonly string[] | null;
  /** Leave out songs already performed in this session. */
  readonly skipPerformed: boolean;
}

export const DEFAULT_POOL: WheelPool = { overrides: {}, order: null, skipPerformed: false };

/** The released songs are eligible. A bundled section that is not official, such as the Cut Song Saga, starts unchecked. */
export function isDefaultEligible(catalog: Catalog, song: Song, bundled: CatalogData = EPIC_CATALOG): boolean {
  const bundledSaga = bundled.sagas.find(({ id }) => id === song.sagaId);
  return !(bundledSaga && !bundledSaga.official) && catalog.saga(song.sagaId) !== undefined;
}

export function isIncluded(catalog: Catalog, pool: WheelPool, song: Song, bundled: CatalogData = EPIC_CATALOG): boolean {
  return pool.overrides[song.id] ?? isDefaultEligible(catalog, song, bundled);
}

/** The wheel's entries: every included song, minus performed ones if asked, in the pool's order. */
export function eligibleSongs(catalog: Catalog, pool: WheelPool, performed: readonly string[] = [], bundled: CatalogData = EPIC_CATALOG): readonly Song[] {
  const done = new Set(pool.skipPerformed ? performed : []);
  const songs = catalog.songs.filter((song) => !done.has(song.id) && isIncluded(catalog, pool, song, bundled));
  return pool.order ? inOrder(songs, pool.order) : songs;
}

function inOrder(songs: readonly Song[], order: readonly string[]): readonly Song[] {
  const rank = new Map(order.map((id, index) => [id, index]));
  // A song the shuffle did not know about, such as one added since, goes last in catalog order.
  return songs.map((song, index) => ({ song, index })).sort((a, b) =>
    (rank.get(a.song.id) ?? Number.MAX_SAFE_INTEGER) - (rank.get(b.song.id) ?? Number.MAX_SAFE_INTEGER) || a.index - b.index)
    .map(({ song }) => song);
}

/** A part of the catalog a checkbox stands for. */
export type WheelScope =
  | { readonly kind: "musical"; readonly id: string }
  | { readonly kind: "section"; readonly id: string }
  | { readonly kind: "character"; readonly id: string }
  | { readonly kind: "song"; readonly id: string };

export type CheckState = "all" | "some" | "none";

export function songsIn(catalog: Catalog, scope: WheelScope): readonly Song[] {
  switch (scope.kind) {
    case "musical": return catalog.songs.filter(({ musicalId }) => musicalId === scope.id);
    case "section": return catalog.songs.filter(({ sagaId }) => sagaId === scope.id);
    // Every song the character has a role in, whichever section it is in.
    case "character": return catalog.songs.filter(({ characterIds }) => characterIds.includes(scope.id));
    case "song": {
      const song = catalog.song(scope.id);
      return song ? [song] : [];
    }
  }
}

/** How many of a scope's songs are included, out of how many it has. */
export function tally(catalog: Catalog, pool: WheelPool, scope: WheelScope, bundled: CatalogData = EPIC_CATALOG): { readonly included: number; readonly total: number } {
  const songs = songsIn(catalog, scope);
  return { included: songs.filter((song) => isIncluded(catalog, pool, song, bundled)).length, total: songs.length };
}

/** Whether all, some, or none of a scope's songs are included. An empty scope is none. */
export function checkState(catalog: Catalog, pool: WheelPool, scope: WheelScope, bundled: CatalogData = EPIC_CATALOG): CheckState {
  const { included, total } = tally(catalog, pool, scope, bundled);
  return included === 0 ? "none" : included === total ? "all" : "some";
}

function withOverrides(catalog: Catalog, pool: WheelPool, songs: readonly Song[], on: boolean, bundled: CatalogData): WheelPool {
  const overrides = { ...pool.overrides };
  for (const song of songs) {
    // Matching the default needs no entry, so a pool you put back by hand is the default pool again.
    if (isDefaultEligible(catalog, song, bundled) === on) delete overrides[song.id];
    else overrides[song.id] = on;
  }
  return { ...pool, overrides };
}

/** Includes or excludes a whole musical, a section, every song of one character, or one song. */
export function setScope(catalog: Catalog, pool: WheelPool, scope: WheelScope, on: boolean, bundled: CatalogData = EPIC_CATALOG): WheelPool {
  return withOverrides(catalog, pool, songsIn(catalog, scope), on, bundled);
}

export const selectAll = (catalog: Catalog, pool: WheelPool, bundled: CatalogData = EPIC_CATALOG) =>
  withOverrides(catalog, pool, catalog.songs, true, bundled);
export const clearAll = (catalog: Catalog, pool: WheelPool, bundled: CatalogData = EPIC_CATALOG) =>
  withOverrides(catalog, pool, catalog.songs, false, bundled);

/** Includes or excludes exactly these songs, for the songs a search is showing. */
export const setSongs = (catalog: Catalog, pool: WheelPool, songs: readonly Song[], on: boolean, bundled: CatalogData = EPIC_CATALOG) =>
  withOverrides(catalog, pool, songs, on, bundled);

/** Every song back to its default, leaving the order and the performed-song rule as they are. */
export const restoreDefaultSongs = (pool: WheelPool): WheelPool => ({ ...pool, overrides: {} });

export const setSkipPerformed = (pool: WheelPool, skipPerformed: boolean): WheelPool => ({ ...pool, skipPerformed });

/** Changes the order of the entries and nothing else: what is eligible does not change. */
export function shuffle(catalog: Catalog, pool: WheelPool, random: RandomInt): WheelPool {
  const ids = catalog.songs.map(({ id }) => id);
  for (let end = ids.length - 1; end > 0; end -= 1) {
    const other = random(end + 1);
    [ids[end], ids[other]] = [ids[other] as string, ids[end] as string];
  }
  return { ...pool, order: ids };
}

/** Back to the catalog's own order. */
export const restoreOrder = (pool: WheelPool): WheelPool => ({ ...pool, order: null });

/** True when the pool differs from what a new turn starts with. */
export const isCustomized = (pool: WheelPool): boolean =>
  Object.keys(pool.overrides).length > 0 || pool.order !== null || pool.skipPerformed;

/* ---------------------------------------------------------------------- drawing */

/** The index of one entry, every entry equally likely. */
export function drawIndex(count: number, random: RandomInt): number {
  if (count < 1) throw new RangeError("There is nothing to draw from.");
  return random(count);
}

/** Songs drawn one after another with none repeated. The entries themselves are not changed. */
export function drawDistinct(entries: readonly Song[], count: number, random: RandomInt): readonly Song[] {
  if (entries.length < count) throw new RangeError(`Drawing ${count} needs at least ${count} songs.`);
  const remaining = [...entries];
  const drawn: Song[] = [];
  while (drawn.length < count) drawn.push(remaining.splice(drawIndex(remaining.length, random), 1)[0] as Song);
  return drawn;
}

/** The entries still in play during a Pick 3 batch, which hides the songs already drawn from it. */
export const withoutDrawn = (entries: readonly Song[], drawn: readonly string[]): readonly Song[] =>
  entries.filter(({ id }) => !drawn.includes(id));

/* --------------------------------------------------------------------- geometry */

/**
 * Entry `index` of `count` fills the angles from index to index + 1 segments, measured clockwise from the top of the
 * disc. The disc turns clockwise by `rotation` degrees under a pointer at the top.
 */
export const segmentSize = (count: number) => 360 / count;

/** The entry under the pointer once the disc has turned by `rotation`. */
export function entryAtPointer(rotation: number, count: number): number {
  const underPointer = (((-rotation) % 360) + 360) % 360;
  return Math.min(count - 1, Math.floor(underPointer / segmentSize(count)));
}

export interface SpinPlan {
  readonly winnerIndex: number;
  /** Where in the winner's segment the pointer rests: -0.35 to 0.35 of a segment either side of its middle. */
  readonly offset: number;
  readonly from: number;
  readonly to: number;
  readonly durationMs: typeof SPIN_DURATION_MS;
}

/** How far into the winning segment the pointer comes to rest, as a share of the segment either side of its middle. */
const REST_SPREAD = 0.7;
const MIN_TURNS = 4;
const EXTRA_TURNS = 3;

/**
 * Where the disc ends so the winner is under the pointer, with a few whole turns on the way. The rest point is
 * anywhere in the middle of the winner's segment, never near an edge, so the landing is unambiguous. The winner was
 * chosen before this runs, and the turns and the rest point do not influence it.
 */
export function planSpin(count: number, from: number, winnerIndex: number, random: RandomInt): SpinPlan {
  if (winnerIndex < 0 || winnerIndex >= count) throw new RangeError("The winner is not on the wheel.");
  const offset = (random(1001) / 1000 - 0.5) * REST_SPREAD;
  const turns = MIN_TURNS + random(EXTRA_TURNS + 1);
  const wanted = restingRotation(count, winnerIndex, offset);
  const gap = ((((wanted - from) % 360) + 360) % 360);
  return { winnerIndex, offset, from, to: from + turns * 360 + gap, durationMs: SPIN_DURATION_MS };
}

/** The rotation, within one turn, that puts a point `offset` segments from the middle of entry `index` under the pointer. */
export const restingRotation = (count: number, index: number, offset = 0): number => -(index + 0.5 + offset) * segmentSize(count);

/**
 * Share of the whole turn covered after share `elapsed` of the three seconds. The disc speeds up over the first
 * 8% and then slows steadily to a stop, with no jump in speed anywhere, and ends exactly on 1.
 */
export function spinProgress(elapsed: number): number {
  const ramp = 0.08;
  const x = Math.min(1, Math.max(0, elapsed));
  const total = ramp / 2 + (1 - ramp) / 3;
  if (x <= ramp) return (x * x) / (2 * ramp) / total;
  const u = (x - ramp) / (1 - ramp);
  return (ramp / 2 + ((1 - ramp) / 3) * (1 - (1 - u) ** 3)) / total;
}

/** The share of the three seconds at which `spinProgress` reaches `progress`. The exact inverse of `spinProgress`. */
export function spinTimeAt(progress: number): number {
  const ramp = 0.08;
  const total = ramp / 2 + (1 - ramp) / 3;
  const share = Math.min(1, Math.max(0, progress));
  const atRampEnd = ramp / 2 / total;
  if (share <= atRampEnd) return Math.sqrt(2 * ramp * total * share);
  const cubic = Math.min(1, ((share * total - ramp / 2) * 3) / (1 - ramp));
  return ramp + (1 - (1 - cubic) ** (1 / 3)) * (1 - ramp);
}

/** The disc's rotation at `elapsedMs` into a spin. */
export function rotationAt(plan: SpinPlan, elapsedMs: number): number {
  return plan.from + (plan.to - plan.from) * spinProgress(elapsedMs / plan.durationMs);
}

/* ---------------------------------------------------------------------- history */

/** One spin, or one Pick 3, and the songs it has produced so far. */
export interface Batch {
  readonly id: number;
  readonly kind: "spin" | "pick";
  /** How many songs the batch ends with: 1 for a spin, 3 for Pick 3. */
  readonly size: number;
  readonly songIds: readonly string[];
}

/** What was drawn while the wheel has been open. It is separate from the session's performed-song history. */
export interface WheelHistory {
  readonly batches: readonly Batch[];
  readonly nextId: number;
}

export const EMPTY_HISTORY: WheelHistory = { batches: [], nextId: 1 };

export const isOpenBatch = ({ size, songIds }: Batch) => songIds.length < size;

export function openBatch(history: WheelHistory, kind: Batch["kind"]): WheelHistory {
  const size = kind === "pick" ? PICK_COUNT : 1;
  return { batches: [...history.batches, { id: history.nextId, kind, size, songIds: [] }], nextId: history.nextId + 1 };
}

/** Adds a landed song to the batch that is still open. With none open, nothing changes. */
export function addResult(history: WheelHistory, songId: string): WheelHistory {
  const last = history.batches.at(-1);
  if (!last || !isOpenBatch(last)) return history;
  return { ...history, batches: [...history.batches.slice(0, -1), { ...last, songIds: [...last.songIds, songId] }] };
}
