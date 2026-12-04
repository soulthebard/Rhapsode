import { rolesOf } from "./catalog";
import type { Catalog } from "./catalog";
import type { CastRole, CustomRole, GroupRotation, Performance, Session } from "./model";
import { searchKey } from "./catalog";

/**
 * What the current singer performs. A song is chosen once, and the singer performs it alone (Solo) until
 * the manager casts a group. Choosing, casting, and editing never mark a song performed: only advancing
 * past a singer who has a song does, and every other change of the current singer clears it unrecorded.
 */
export const NO_PERFORMANCE: Performance = { mode: "unspecified" };

export type PerformanceResult =
  | { readonly kind: "changed"; readonly session: Session }
  | { readonly kind: "unchanged" }
  | { readonly kind: "rejected"; readonly message: string };

/** The one operation behind choosing a song by hand now, and by a wheel result later. */
export function selectSong(session: Session, catalog: Catalog, songId: string): PerformanceResult {
  if (!session.queue.active[0]) return { kind: "rejected", message: "Add a singer before choosing a song." };
  if (!catalog.song(songId)) return { kind: "rejected", message: "This song is no longer in the catalog." };
  const { performance } = session;
  // Choosing the song that is already selected keeps its mode and cast.
  if (performance.mode !== "unspecified" && performance.songId === songId) return { kind: "unchanged" };
  return { kind: "changed", session: { ...session, performance: { mode: "solo", songId, cast: [], customRoles: [] } } };
}

export function clearSong(session: Session): PerformanceResult {
  if (session.performance.mode === "unspecified") return { kind: "unchanged" };
  return { kind: "changed", session: { ...session, performance: NO_PERFORMANCE } };
}

/** Back to Solo. The group cast stays saved, unused, for when the manager returns to Group. */
export function selectSolo(session: Session): PerformanceResult {
  const { performance } = session;
  if (performance.mode !== "group") return { kind: "unchanged" };
  return { kind: "changed", session: { ...session, performance: { ...performance, mode: "solo" } } };
}

export interface CastDraft {
  readonly characterId: string;
  readonly singerIds: readonly string[];
}

export const CUSTOM_ROLE_LIMIT = 20;

/** What the casting modal edits: the song's roles, and the roles added for this performance. */
export interface CastEdit {
  readonly roles: readonly CastDraft[];
  readonly customRoles: readonly CustomRole[];
}

/**
 * The roles to show when casting: every role of the song in the song's order, with the singers already
 * assigned. Nobody is assigned the first time.
 */
export function castCustomRoles(performance: Performance): readonly CustomRole[] {
  return performance.mode === "unspecified" ? [] : performance.customRoles;
}

export function castSheet(performance: Performance, catalog: Catalog): readonly (CastDraft & { readonly name: string })[] {
  if (performance.mode === "unspecified") return [];
  const song = catalog.song(performance.songId);
  if (!song) return [];
  const saved = new Map(performance.cast.map((role) => [role.characterId, role.singerIds]));
  return rolesOf(catalog, song).map(({ id, name }) => ({ characterId: id, name, singerIds: saved.get(id) ?? [] }));
}

/** Commits a cast and selects Group. Every role of the song is kept, even without singers. */
export function saveCast(
  session: Session,
  catalog: Catalog,
  draft: CastEdit,
  directoryIds: ReadonlySet<string>,
): PerformanceResult {
  const { performance } = session;
  if (performance.mode === "unspecified") return { kind: "rejected", message: "Choose a song before casting it." };
  const song = catalog.song(performance.songId);
  if (!song) return { kind: "rejected", message: "This song is no longer in the catalog." };
  const assigned = new Map(draft.roles.map((role) => [role.characterId, role.singerIds]));
  const songRoles = rolesOf(catalog, song);
  const taken = new Set(songRoles.map(({ name }) => searchKey(name)));
  const customRoles: CustomRole[] = [];
  if (draft.customRoles.length > CUSTOM_ROLE_LIMIT) {
    return { kind: "rejected", message: `Add up to ${CUSTOM_ROLE_LIMIT} custom roles.` };
  }
  for (const role of draft.customRoles) {
    const name = role.name.replace(/\s+/g, " ").trim();
    if (!name || name.length > 60 || /\p{C}/u.test(name)) {
      return { kind: "rejected", message: "Give each custom role a name of up to 60 characters." };
    }
    if (taken.has(searchKey(name)) || customRoles.some(({ id }) => id === role.id) || !role.id.trim()) {
      return { kind: "rejected", message: `The role ${name} is already in this cast. Choose a different name.` };
    }
    taken.add(searchKey(name));
    customRoles.push({ id: role.id, name, singerIds: [...new Set(role.singerIds)] });
  }
  const cast: CastRole[] = [];
  for (const { id } of songRoles) {
    const singerIds = [...new Set(assigned.get(id) ?? [])];
    cast.push({ characterId: id, singerIds });
  }
  if ([...cast, ...customRoles].some(({ singerIds }) => singerIds.some((singerId) => !directoryIds.has(singerId)))) {
    return { kind: "rejected", message: "A cast singer is no longer in the directory. Review the cast and save again." };
  }
  return { kind: "changed", session: { ...session, performance: { mode: "group", songId: song.id, cast, customRoles } } };
}

/**
 * Drops what no longer exists after the catalog changed: a missing song ends the performance, and a role that
 * the song no longer has leaves the cast.
 */
export function reconcilePerformance(session: Session, catalog: Catalog): Session {
  const { performance } = session;
  if (performance.mode === "unspecified") return session;
  const song = catalog.song(performance.songId);
  if (!song) return { ...session, performance: NO_PERFORMANCE };
  const cast = performance.cast.filter(({ characterId }) => song.characterIds.includes(characterId));
  // A custom role that now repeats the name of one of the song's roles is dropped: the song's role is the one kept.
  const names = new Set(rolesOf(catalog, song).map(({ name }) => searchKey(name)));
  const customRoles = performance.customRoles.filter(({ name }) => !names.has(searchKey(name)));
  return cast.length === performance.cast.length && customRoles.length === performance.customRoles.length ? session :
    { ...session, performance: { ...performance, cast, customRoles } };
}

/** Records a finished performance, if there is one, and clears it. */
export function completePerformance(session: Session): Session {
  const { performance } = session;
  if (performance.mode === "unspecified") return session;
  return { ...session, performance: NO_PERFORMANCE, performedSongIds: [...session.performedSongIds, performance.songId] };
}

/** Clears the performance of a singer whose turn ended without finishing it. Nothing is recorded. */
export function abandonPerformance(session: Session): Session {
  return session.performance.mode === "unspecified" ? session : { ...session, performance: NO_PERFORMANCE };
}

/** Moves a singer's roles to the one that replaces them, or removes the singer when nobody does. */
export function replaceCastSinger(performance: Performance, sourceId: string, targetId?: string): Performance {
  if (performance.mode === "unspecified") return performance;
  const move = <T extends { readonly singerIds: readonly string[] }>(role: T): T => {
    if (!role.singerIds.includes(sourceId)) return role;
    const mapped = role.singerIds.flatMap((id) => id === sourceId ? (targetId === undefined ? [] : [targetId]) : [id]);
    return { ...role, singerIds: [...new Set(mapped)] };
  };
  return { ...performance, cast: performance.cast.map(move), customRoles: performance.customRoles.map(move) };
}

/** Every singer cast in any role, once, in the order the roles list them. */
export function castSingerIds(performance: Performance): readonly string[] {
  if (performance.mode === "unspecified") return [];
  return [...new Set([...performance.cast, ...performance.customRoles].flatMap(({ singerIds }) => singerIds))];
}

/**
 * The singers who move to the end with Now Playing when this performance is completed: everyone in the saved cast of a
 * group song, unless the manager rotates only the current singer. The cast is the record of who performed, so it is
 * the thing to correct before advancing. A solo song moves nobody else, even when a group cast is still saved.
 */
export function rotatingParticipants(performance: Performance, rotation: GroupRotation | undefined): readonly string[] {
  return rotation !== "current" && performance.mode === "group" ? castSingerIds(performance) : [];
}
