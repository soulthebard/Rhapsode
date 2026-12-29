import { catalogProblems, effectiveCatalog } from "./catalog";
import { matchIdentity } from "./identity";
import { emptyCatalog, emptySession } from "./model";
import type { CastRole, CatalogData, CustomRole, Performance, QueueEntry, Singer, Snapshot } from "./model";

/** Only what another manager needs to recognize a singer. Internal record IDs stay local. */
export interface SharedSinger {
  readonly username: string;
  readonly discordUserId?: string;
}

/** A queued singer. A removal mark travels with the session. */
export interface SharedQueuedSinger extends SharedSinger {
  readonly finalTurn?: true;
}

export interface SharedHeldSinger extends SharedQueuedSinger {
  /** Where the singer returns by default. See `QueueEntry.heldFrom`. */
  readonly heldFrom?: number;
  /** Return from hold selects the end of the queue. See `QueueEntry.returnToEnd`. Only in version 3. */
  readonly returnToEnd?: true;
}

/** A role assignment. Singers are numbered across the active rows, the held rows, then the guests. */
export interface SharedRole {
  readonly singers: readonly number[];
}

export interface SharedPerformance {
  readonly mode: "solo" | "group";
  readonly songId: string;
  readonly cast: readonly (SharedRole & { readonly characterId: string })[];
  readonly customRoles: readonly (SharedRole & { readonly id: string; readonly name: string })[];
}

/**
 * A point-in-time copy of one session. Active index 0 is Now Playing. Version 1 carried the queue alone and is
 * still opened. Songs and roles are shared by ID, so the catalog records that only this manager has added or
 * changed travel with the session. Version 3 adds the mark on held singers who are to return to the end. It is
 * written only when a held singer has that mark, so every other session stays readable by earlier releases.
 */
export interface SessionHandoff {
  readonly format: "rhapsode-session";
  readonly version: 2 | 3;
  readonly createdAt: string;
  readonly queue: {
    readonly active: readonly SharedQueuedSinger[];
    readonly held: readonly SharedHeldSinger[];
  };
  /** Cast singers who are not in the queue. */
  readonly guests: readonly SharedSinger[];
  readonly performance?: SharedPerformance;
  readonly performedSongIds: readonly string[];
  readonly catalog: CatalogData;
}

/** The oldest version that can carry these held rows. */
export const handoffVersion = (held: readonly SharedHeldSinger[]): SessionHandoff["version"] =>
  held.some(({ returnToEnd }) => returnToEnd) ? 3 : 2;

/** Active rows, then held rows, then guests. */
export const HANDOFF_LISTS = ["active", "held", "guest"] as const;
export type HandoffList = (typeof HANDOFF_LISTS)[number];

function sharedSinger({ username, discordUserId }: SharedSinger): SharedSinger {
  return discordUserId ? { username, discordUserId } : { username };
}

/** The catalog records the session needs that a receiving manager could not have: custom, or changed. */
function sharedCatalog(snapshot: Snapshot): CatalogData {
  const stored = snapshot.durable.catalog;
  const { performance, performedSongIds } = snapshot.session;
  const wanted = new Set([...performedSongIds, ...(performance.mode === "unspecified" ? [] : [performance.songId])]);
  const songs = stored.songs.filter(({ id }) => wanted.has(id));
  const roleIds = new Set(songs.flatMap(({ characterIds }) => characterIds));
  return {
    songs,
    sagas: stored.sagas.filter(({ id }) => songs.some(({ sagaId }) => sagaId === id)),
    musicals: stored.musicals.filter(({ id }) => songs.some(({ musicalId }) => musicalId === id)),
    characters: stored.characters.filter(({ id }) => roleIds.has(id)),
  };
}

export function createHandoff(snapshot: Snapshot, createdAt: Date): SessionHandoff {
  const singers = new Map(snapshot.durable.directory.map((singer) => [singer.id, singer]));
  const find = (singerId: string) => {
    const singer = singers.get(singerId);
    if (!singer) throw new Error("A queue entry points to a missing singer.");
    return singer;
  };
  const { active, held } = snapshot.session.queue;
  const { performance } = snapshot.session;
  const queued = [...active, ...held].map(({ singerId }) => singerId);
  const cast = performance.mode === "unspecified" ? [] : [...performance.cast, ...performance.customRoles];
  const guestIds = [...new Set(cast.flatMap(({ singerIds }) => singerIds))].filter((id) => !queued.includes(id));
  const numbering = new Map([...queued, ...guestIds].map((id, index) => [id, index]));
  const numbers = (ids: readonly string[]) => ids.map((id) => numbering.get(id) as number);
  const sharedPerformance: SharedPerformance | undefined = performance.mode === "unspecified" ? undefined : {
    mode: performance.mode, songId: performance.songId,
    cast: performance.cast.map(({ characterId, singerIds }) => ({ characterId, singers: numbers(singerIds) })),
    customRoles: performance.customRoles.map(({ id, name, singerIds }) => ({ id, name, singers: numbers(singerIds) })),
  };
  const sharedHeld: readonly SharedHeldSinger[] = held.map(({ singerId, heldFrom, finalTurn, returnToEnd }) => ({
    ...sharedSinger(find(singerId)), ...(heldFrom !== undefined ? { heldFrom } : {}), ...(finalTurn ? { finalTurn } : {}),
    ...(returnToEnd ? { returnToEnd } : {}),
  }));
  return {
    format: "rhapsode-session", version: handoffVersion(sharedHeld), createdAt: createdAt.toISOString(),
    queue: {
      active: active.map(({ singerId, finalTurn }) => ({ ...sharedSinger(find(singerId)), ...(finalTurn ? { finalTurn } : {}) })),
      held: sharedHeld,
    },
    guests: guestIds.map((id) => sharedSinger(find(id))),
    ...(sharedPerformance ? { performance: sharedPerformance } : {}),
    // Only the songs still counted are shared, so the receiving manager sees the same count. Earlier ones stay here.
    performedSongIds: snapshot.session.performedSongIds,
    catalog: sharedCatalog(snapshot),
  };
}

/** Whether the session holds a song, a cast, or completed songs, which replacing the session discards. */
export function hasPerformanceData(snapshot: Snapshot): boolean {
  const { performance, performedSongIds, earlierPerformedSongIds } = snapshot.session;
  return performance.mode !== "unspecified" || performedSongIds.length > 0 || earlierPerformedSongIds.length > 0;
}

/** Whether replacing this session would discard anything. */
export function hasLocalSession(snapshot: Snapshot): boolean {
  const { active, held } = snapshot.session.queue;
  return active.length > 0 || held.length > 0 || hasPerformanceData(snapshot);
}

export type HandoffRow = {
  readonly list: HandoffList;
  readonly position: number;
  readonly shared: SharedSinger;
  /** Non-empty when the directory rules require the manager to pick a record. */
  readonly candidates: readonly Singer[];
} & (
  | { readonly status: "new" | "needs-choice" }
  | {
      /** A collision means another shared singer resolved to the same record. */
      readonly status: "matched" | "collision";
      readonly singer: Singer;
      readonly basis: "discord-id" | "username" | "chosen";
    }
);

/** Row index (active rows, then held rows, then guests) to the directory record the manager picked. */
export type HandoffChoices = Readonly<Record<number, string>>;

export function resolveHandoff(
  directory: readonly Singer[],
  handoff: SessionHandoff,
  choices: HandoffChoices = {},
) {
  const rowsOf = (list: HandoffList): readonly SharedSinger[] =>
    list === "active" ? handoff.queue.active : list === "held" ? handoff.queue.held : handoff.guests;
  const incoming = HANDOFF_LISTS.flatMap((list) =>
    rowsOf(list).map((shared, position) => ({ list, position, shared: sharedSinger(shared) })),
  );
  // Every row is matched against the saved directory, so shared order cannot change who matches.
  const resolved = incoming.map((row, index): HandoffRow => {
    const { username, discordUserId } = row.shared;
    const match = matchIdentity(directory, username, discordUserId);
    if (match.kind === "new") return { ...row, candidates: [], status: "new" };
    if (match.kind === "match") {
      const basis = discordUserId && match.singer.discordUserId === discordUserId ? "discord-id" : "username";
      return { ...row, candidates: [], status: "matched", singer: match.singer, basis };
    }
    const candidates = directory.filter(({ id }) => match.singerIds.includes(id));
    const chosen = candidates.find(({ id }) => id === choices[index]);
    return chosen ? { ...row, candidates, status: "matched", singer: chosen, basis: "chosen" } :
      { ...row, candidates, status: "needs-choice" };
  });

  const uses = new Map<string, number>();
  for (const row of resolved) {
    if (row.status === "matched") uses.set(row.singer.id, (uses.get(row.singer.id) ?? 0) + 1);
  }
  const rows = resolved.map((row): HandoffRow =>
    row.status === "matched" && (uses.get(row.singer.id) ?? 0) > 1 ? { ...row, status: "collision" } : row,
  );
  return { rows, ready: rows.every(({ status }) => status === "new" || status === "matched") };
}

/**
 * Adds the shared catalog records this manager does not have. A record the manager already has, whether
 * built in, added, or changed, is never replaced: a shared session must not rewrite their catalog.
 */
export function mergeSharedCatalog(local: CatalogData, shared: CatalogData): CatalogData {
  const have = (kind: keyof CatalogData) => new Set(local[kind].map(({ id }) => id));
  const add = <K extends keyof CatalogData>(kind: K): CatalogData[K] => {
    const known = have(kind);
    const fresh = (shared[kind] as readonly { readonly id: string }[]).filter(({ id }) => !known.has(id));
    return [...local[kind], ...fresh] as unknown as CatalogData[K];
  };
  return { musicals: add("musicals"), sagas: add("sagas"), characters: add("characters"), songs: add("songs") };
}

export type HandoffResult =
  | { readonly kind: "ready"; readonly change: { readonly snapshot: Snapshot; readonly history: readonly [] } }
  | { readonly kind: "blocked" }
  | { readonly kind: "catalog-conflict" };

/**
 * Replaces the session and appends unknown singers. Existing directory records, templates, and settings are
 * carried over untouched, and the catalog only gains the records the session needs.
 */
export function applyHandoff(
  snapshot: Snapshot,
  handoff: SessionHandoff,
  choices: HandoffChoices,
  newId: () => string,
): HandoffResult {
  const { rows, ready } = resolveHandoff(snapshot.durable.directory, handoff, choices);
  if (!ready) return { kind: "blocked" };
  const directory = [...snapshot.durable.directory];
  const queue: { active: QueueEntry[]; held: QueueEntry[] } = { active: [], held: [] };
  const singerIds: string[] = [];
  for (const row of rows) {
    let singerId: string;
    if (row.status === "matched") singerId = row.singer.id;
    else {
      singerId = newId();
      directory.push({ id: singerId, ...row.shared });
    }
    singerIds.push(singerId);
    if (row.list === "guest") continue;
    const shared = row.list === "held" ? handoff.queue.held[row.position] as SharedHeldSinger : handoff.queue.active[row.position];
    const { heldFrom, returnToEnd } = row.list === "held" ? shared as SharedHeldSinger : {} as Partial<SharedHeldSinger>;
    queue[row.list].push({
      id: newId(), singerId, ...(heldFrom !== undefined ? { heldFrom } : {}), ...(shared?.finalTurn ? { finalTurn: true as const } : {}),
      ...(returnToEnd ? { returnToEnd } : {}),
    });
  }

  const sharedRecords = Object.values(handoff.catalog).some((records) => records.length > 0);
  const catalogData = sharedRecords ? mergeSharedCatalog(snapshot.durable.catalog, handoff.catalog) : snapshot.durable.catalog;
  const catalog = effectiveCatalog(catalogData);
  const shared = handoff.performance;
  let performance: Performance = { mode: "unspecified" };
  if (shared) {
    const song = catalog.song(shared.songId);
    const ids = (numbers: readonly number[]) => [...new Set(numbers.flatMap((n) => singerIds[n] === undefined ? [] : [singerIds[n] as string]))];
    const cast: CastRole[] = shared.cast.map(({ characterId, singers }) => ({ characterId, singerIds: ids(singers) }));
    const customRoles: CustomRole[] = shared.customRoles.map(({ id, name, singers }) => ({ id, name, singerIds: ids(singers) }));
    if (!song || cast.some(({ characterId }) => !song.characterIds.includes(characterId))) return { kind: "catalog-conflict" };
    performance = { mode: shared.mode, songId: shared.songId, cast, customRoles };
  }
  if (catalogProblems(catalogData).length > 0) return { kind: "catalog-conflict" };
  return {
    kind: "ready",
    change: {
      snapshot: {
        ...snapshot,
        session: { ...emptySession(), queue, performance, performedSongIds: handoff.performedSongIds },
        durable: { ...snapshot.durable, directory, catalog: catalogData },
      },
      history: [],
    },
  };
}

/** A version 1 session upgraded to the current shape. It has no guests, performance, history, or catalog records. */
export function upgradeHandoff(version1: {
  readonly createdAt: string;
  readonly queue: { readonly active: readonly SharedQueuedSinger[]; readonly held: readonly SharedHeldSinger[] };
}): SessionHandoff {
  return {
    format: "rhapsode-session", version: 2, createdAt: version1.createdAt, queue: version1.queue,
    guests: [], performedSongIds: [], catalog: emptyCatalog(),
  };
}
