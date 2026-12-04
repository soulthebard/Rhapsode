import type { SessionHandoff, SharedHeldSinger, SharedQueuedSinger, SharedSinger } from "../domain/handoff";
import type { CatalogData } from "../domain/model";
import { SnapshotError } from "./snapshot";

/**
 * The compact share format: the same session handoff as the session file, written as positional arrays instead of
 * objects, so a link does not repeat every key name. It is carried by link encoding 2. Compact format 1 holds
 * exactly the information of a version 2 session file, and format 2 that of a version 3 file, which adds the
 * return-to-end mark to held rows. Nothing is guessed on the way back: the arrays are rebuilt into the file's own
 * shape and then checked by the same validator as an opened file.
 *
 *   [1 | 2, createdMs, active, held, guests, performance, performedSongIds, catalog]
 *
 *   active   [[username, discordUserId | 0, removalMark 0 | 1], ...]         trailing defaults are left out
 *   held     [[username, discordUserId | 0, removalMark 0 | 1, heldFrom | 0, returnToEnd 0 | 1 (format 2)], ...]
 *   guests   [[username, discordUserId], ...]
 *   performance  0 | [mode 1 solo | 2 group, songId, [[characterId, [singer, ...]], ...], [[id, name, [singer, ...]], ...]]
 *   catalog  0 | [musicals, sagas, characters, songs], each record a positional array (see below)
 *
 * Singers in the performance are numbered across the active rows, then the held rows, then the guests.
 */
export const COMPACT_FORMAT = 1;
/** Written only for a version 3 session, so every other link stays readable by earlier releases. */
export const COMPACT_FORMAT_RETURN_TO_END = 2;

type Row = SharedQueuedSinger & SharedHeldSinger;

function trimmed(values: readonly unknown[], defaults: readonly unknown[]): unknown[] {
  const result = [...values];
  while (result.length > 1 && result.at(-1) === defaults[result.length - 1]) result.pop();
  return result;
}

const row = (r: Row): unknown[] =>
  trimmed([r.username, r.discordUserId ?? 0, r.finalTurn ? 1 : 0, r.heldFrom ?? 0, r.returnToEnd ? 1 : 0], [undefined, 0, 0, 0, 0]);
const guest = (r: SharedSinger): unknown[] => trimmed([r.username, r.discordUserId ?? 0], [undefined, 0]);

function compactCatalog(catalog: CatalogData): unknown {
  if (Object.values(catalog).every((records) => records.length === 0)) return 0;
  return [
    catalog.musicals.map((m) => [m.id, m.title]),
    catalog.sagas.map((s) => [s.id, s.musicalId, s.title, s.order, s.official ? 1 : 0]),
    catalog.characters.map((c) => [c.id, c.musicalId, c.name]),
    catalog.songs.map((s) => [s.id, s.musicalId, s.sagaId, s.title, s.order, s.track ?? 0, [...s.characterIds]]),
  ];
}

/** The text that link encoding 2 compresses. */
export function toCompact(handoff: SessionHandoff): string {
  const p = handoff.performance;
  return JSON.stringify([
    handoff.version === 3 ? COMPACT_FORMAT_RETURN_TO_END : COMPACT_FORMAT, Date.parse(handoff.createdAt),
    handoff.queue.active.map((r) => row(r as Row)), handoff.queue.held.map((r) => row(r as Row)), handoff.guests.map(guest),
    p ? [p.mode === "solo" ? 1 : 2, p.songId, p.cast.map((r) => [r.characterId, [...r.singers]]), p.customRoles.map((r) => [r.id, r.name, [...r.singers]])] : 0,
    [...handoff.performedSongIds], compactCatalog(handoff.catalog),
  ]);
}

// ---------- reading: every shape is checked, and a failure says only that the link is not valid ----------

const NOT_VALID = "The shared session link is not valid. Ask for a new link or a session file.";
function fail(): never { throw new SnapshotError(NOT_VALID); }

const list = (value: unknown, max: number, min = 0): unknown[] => {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail();
  return value;
};
const text = (value: unknown): string => typeof value === "string" ? value : fail();
const whole = (value: unknown): number => typeof value === "number" && Number.isSafeInteger(value) ? value : fail();
const flag = (value: unknown): boolean => value === 1 ? true : value === 0 ? false : fail();
const numbers = (value: unknown): number[] => list(value, 1000).map(whole);
const strings = (value: unknown, max: number): string[] => list(value, max).map(text);

const MAX_ROWS = 1000;
const MAX_RECORDS = 10_000;

const ROW_LENGTH = { guest: 2, active: 3, held: 4, "held-marked": 5 } as const;

function readRow(value: unknown, kind: keyof typeof ROW_LENGTH): Record<string, unknown> {
  const [username, id = 0, mark = 0, held = 0, end = 0] = list(value, ROW_LENGTH[kind], 1);
  if (id !== 0 && typeof id !== "string") fail();
  const result: Record<string, unknown> = { username: text(username) };
  if (id !== 0) result.discordUserId = id;
  if (flag(mark)) result.finalTurn = true;
  if (held !== 0) result.heldFrom = whole(held);
  if (flag(end)) result.returnToEnd = true;
  return result;
}

function readCatalog(value: unknown) {
  if (value === 0) return { musicals: [], sagas: [], characters: [], songs: [] };
  const [musicals, sagas, characters, songs] = list(value, 4, 4);
  const each = (records: unknown, size: number) => list(records, MAX_RECORDS).map((record) => list(record, size, size));
  return {
    musicals: each(musicals, 2).map(([id, title]) => ({ id: text(id), title: text(title) })),
    sagas: each(sagas, 5).map(([id, musicalId, title, order, official]) =>
      ({ id: text(id), musicalId: text(musicalId), title: text(title), order: whole(order), official: flag(official) })),
    characters: each(characters, 3).map(([id, musicalId, name]) => ({ id: text(id), musicalId: text(musicalId), name: text(name) })),
    songs: each(songs, 7).map(([id, musicalId, sagaId, title, order, track, characterIds]) => ({
      id: text(id), musicalId: text(musicalId), sagaId: text(sagaId), title: text(title), order: whole(order),
      ...(whole(track) !== 0 ? { track: whole(track) } : {}), characterIds: strings(characterIds, MAX_RECORDS),
    })),
  };
}

/**
 * Rebuilds the session object from the compact text. The result is untrusted: the caller passes it
 * to the session file's validator, which applies every identity, range and size rule.
 */
export function fromCompact(source: string): unknown {
  let data: unknown;
  try {
    data = JSON.parse(source) as unknown;
  } catch {
    return fail();
  }
  const [format, createdMs, active, held, guests, performance, performed, catalog] = list(data, 8, 8);
  if (format !== COMPACT_FORMAT && format !== COMPACT_FORMAT_RETURN_TO_END) throw new SnapshotError("This link uses a newer sharing format. Open it with a compatible Rhapsode version.");
  let createdAt: string;
  try {
    createdAt = new Date(whole(createdMs)).toISOString();
  } catch {
    return fail();
  }
  const result: Record<string, unknown> = {
    format: "rhapsode-session", version: format === COMPACT_FORMAT ? 2 : 3, createdAt,
    queue: {
      active: list(active, MAX_ROWS).map((r) => readRow(r, "active")),
      held: list(held, MAX_ROWS).map((r) => readRow(r, format === COMPACT_FORMAT ? "held" : "held-marked")),
    },
    guests: list(guests, MAX_ROWS).map((r) => readRow(r, "guest")),
  };
  if (performance !== 0) {
    const [mode, songId, cast, customRoles] = list(performance, 4, 4);
    if (mode !== 1 && mode !== 2) fail();
    result.performance = {
      mode: mode === 1 ? "solo" : "group", songId: text(songId),
      cast: list(cast, MAX_RECORDS).map((role) => {
        const [characterId, singers] = list(role, 2, 2);
        return { characterId: text(characterId), singers: numbers(singers) };
      }),
      customRoles: list(customRoles, MAX_RECORDS).map((role) => {
        const [id, name, singers] = list(role, 3, 3);
        return { id: text(id), name: text(name), singers: numbers(singers) };
      }),
    };
  }
  result.performedSongIds = strings(performed, MAX_RECORDS);
  result.catalog = readCatalog(catalog);
  return result;
}
