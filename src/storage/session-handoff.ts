import { handoffVersion, upgradeHandoff } from "../domain/handoff";
import type { SessionHandoff, SharedHeldSinger, SharedPerformance } from "../domain/handoff";
import { isDiscordUserId, normalizeUsername } from "../domain/identity";
import { CUSTOM_ROLE_LIMIT } from "../domain/performance";
import { catalogData, isRecord, SnapshotError } from "./snapshot";
import { fromCompact, toCompact } from "./compact-session";
import { fragmentValue, packFragment, unpackFragment } from "./url-fragment";

const FORMAT = "rhapsode-session";
const FRAGMENT_KIND = "session";

/** Active and held singers combined. */
export const SESSION_SINGER_LIMIT = 500;
/** Applies to a session file and to the decompressed contents of a link. */
export const SESSION_BYTE_LIMIT = 128 * 1024;
/** Characters after `#session=`. Longer sessions use a file. */
export const LINK_VALUE_LIMIT = 16_000;

type RowKind = "guest" | "queued" | "held" | "held-v3";

const ROW_KEYS: Readonly<Record<RowKind, readonly string[]>> = {
  guest: [], queued: ["finalTurn"], held: ["finalTurn", "heldFrom"], "held-v3": ["finalTurn", "heldFrom", "returnToEnd"],
};

/** `queued` rows may carry a removal mark, and `held` rows a return position too. Both exist from version 2. */
function sharedSinger(value: unknown, kind: RowKind = "guest"): SharedHeldSinger {
  if (isRecord(value, ["username", "discordUserId", ...ROW_KEYS[kind]])) {
    const { username, discordUserId, heldFrom, finalTurn, returnToEnd } = value;
    const position = heldFrom === undefined ? {} : typeof heldFrom === "number" && Number.isSafeInteger(heldFrom) && heldFrom >= 1 ? { heldFrom } : undefined;
    const mark = finalTurn === undefined ? {} : finalTurn === true ? { finalTurn: true as const } : undefined;
    const end = returnToEnd === undefined ? {} : returnToEnd === true ? { returnToEnd: true as const } : undefined;
    const held = position && mark && end ? { ...position, ...mark, ...end } : undefined;
    if (held && typeof username === "string" && normalizeUsername(username) === username) {
      if (discordUserId === undefined) return { username, ...held };
      if (typeof discordUserId === "string" && isDiscordUserId(discordUserId)) return { username, discordUserId, ...held };
    }
  }
  throw new SnapshotError("The shared session contains an invalid username or Discord ID.");
}

function timestamp(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}

const INVALID_PERFORMANCE = "The shared song or cast is invalid.";
const text = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= 200;

function assignedSingers(value: unknown, rows: number): number[] {
  if (!Array.isArray(value) || value.length > rows) throw new SnapshotError(INVALID_PERFORMANCE);
  const numbers = value as unknown[];
  if (numbers.some((n) => typeof n !== "number" || !Number.isInteger(n) || n < 0 || n >= rows) || new Set(numbers).size !== numbers.length) {
    throw new SnapshotError(INVALID_PERFORMANCE);
  }
  return numbers as number[];
}

function sharedPerformance(value: unknown, rows: number): SharedPerformance {
  if (!isRecord(value, ["mode", "songId", "cast", "customRoles"]) || (value.mode !== "solo" && value.mode !== "group") ||
      !text(value.songId) || !Array.isArray(value.cast) || !Array.isArray(value.customRoles) ||
      value.cast.length > 200 || value.customRoles.length > CUSTOM_ROLE_LIMIT) throw new SnapshotError(INVALID_PERFORMANCE);
  const cast = (value.cast as unknown[]).map((role) => {
    if (!isRecord(role, ["characterId", "singers"]) || !text(role.characterId)) throw new SnapshotError(INVALID_PERFORMANCE);
    return { characterId: role.characterId, singers: assignedSingers(role.singers, rows) };
  });
  const customRoles = (value.customRoles as unknown[]).map((role) => {
    if (!isRecord(role, ["id", "name", "singers"]) || !text(role.id) || !text(role.name) || role.name.length > 60) throw new SnapshotError(INVALID_PERFORMANCE);
    return { id: role.id, name: role.name, singers: assignedSingers(role.singers, rows) };
  });
  if (new Set(cast.map(({ characterId }) => characterId)).size !== cast.length ||
      new Set(customRoles.map(({ id }) => id)).size !== customRoles.length) throw new SnapshotError(INVALID_PERFORMANCE);
  return { mode: value.mode, songId: value.songId, cast, customRoles };
}

/** Rebuilds the payload from validated fields. Unknown fields are rejected. */
export function decodeHandoff(value: unknown): SessionHandoff {
  if (!isRecord(value) || value.format !== FORMAT) throw new SnapshotError("This is not a Rhapsode session snapshot.");
  if (value.version !== 1 && value.version !== 2 && value.version !== 3) {
    throw new SnapshotError("This session snapshot version is unsupported. Open it with a compatible Rhapsode version.");
  }
  // Everything version 2 added, which version 3 keeps.
  const version2 = value.version !== 1;
  const { createdAt, queue } = value;
  if (!isRecord(value, ["format", "version", "createdAt", "queue", ...(version2 ? ["guests", "performance", "performedSongIds", "catalog"] : [])]) ||
      !timestamp(createdAt) || !isRecord(queue, ["active", "held"]) || !Array.isArray(queue.active) || !Array.isArray(queue.held) ||
      (version2 && !Array.isArray(value.guests)) || (version2 && !Array.isArray(value.performedSongIds))) {
    throw new SnapshotError("The shared session has an invalid structure.");
  }
  const guestRows = version2 ? value.guests as unknown[] : [];
  const rowCount = queue.active.length + queue.held.length + guestRows.length;
  if (rowCount > SESSION_SINGER_LIMIT) {
    throw new SnapshotError(`A shared session can hold up to ${SESSION_SINGER_LIMIT} singers.`);
  }
  const active = Array.from(queue.active as unknown[], (row) => sharedSinger(row, version2 ? "queued" : "guest"));
  const heldKind: RowKind = value.version === 3 ? "held-v3" : version2 ? "held" : "guest";
  const held = Array.from(queue.held as unknown[], (row) => sharedSinger(row, heldKind));
  const guests = Array.from(guestRows, (row) => sharedSinger(row));

  // The same identity rules as the saved directory: IDs are unique, and a name without an ID stands alone.
  const ids = new Set<string>();
  const names = new Set<string>();
  const namesWithoutIds = new Set<string>();
  for (const { username, discordUserId } of [...active, ...held, ...guests]) {
    if (namesWithoutIds.has(username) || (discordUserId ? ids.has(discordUserId) : names.has(username))) {
      throw new SnapshotError("The shared session lists the same singer more than once.");
    }
    names.add(username);
    if (discordUserId) ids.add(discordUserId);
    else namesWithoutIds.add(username);
  }
  if (!version2) return upgradeHandoff({ createdAt, queue: { active, held } });

  const performedSongIds = value.performedSongIds as unknown[];
  const catalog = catalogData(value.catalog);
  if (performedSongIds.length > 5000 || !performedSongIds.every(text) || !catalog) {
    throw new SnapshotError("The shared song history or catalog is invalid.");
  }
  const performance = value.performance === undefined ? undefined : sharedPerformance(value.performance, rowCount);
  return {
    format: FORMAT, version: handoffVersion(held), createdAt, queue: { active, held }, guests,
    ...(performance ? { performance } : {}), performedSongIds: performedSongIds as string[], catalog,
  };
}

function withinByteLimit(source: string) {
  return new TextEncoder().encode(source).byteLength <= SESSION_BYTE_LIMIT;
}

function parse(source: string): unknown {
  try {
    return JSON.parse(source) as unknown;
  } catch {
    throw new SnapshotError("The shared session does not contain valid JSON.");
  }
}

export function encodeSessionFile(handoff: SessionHandoff): string {
  const source = JSON.stringify(decodeHandoff(handoff));
  if (!withinByteLimit(source)) throw new SnapshotError("This session is too large to share.");
  return source;
}

export function decodeSessionFile(source: string): SessionHandoff {
  if (!withinByteLimit(source)) throw new SnapshotError("Choose a session file no larger than 128 KiB.");
  const data = parse(source);
  if (isRecord(data) && data.format === "rhapsode-backup") {
    throw new SnapshotError("This is a full backup. Use Restore JSON backup to open it.");
  }
  return decodeHandoff(data);
}

/** Link encodings: 1 carries a session file's JSON, and 2 carries the compact format. Both are read. */
export const LINK_ENCODINGS = ["1", "2"] as const;

/**
 * Returns undefined when the session is too long for a link. New links use the compact encoding, which is
 * shorter. `encoding: "1"` still makes the earlier kind, for the tests and for comparison.
 */
export async function encodeSessionLink(
  pageUrl: string, handoff: SessionHandoff, encoding: (typeof LINK_ENCODINGS)[number] = "2",
): Promise<string | undefined> {
  // The same validation and size limit as a session file, whichever way the text is written.
  const file = encodeSessionFile(handoff);
  let body = file;
  if (encoding === "2") {
    body = toCompact(decodeHandoff(JSON.parse(file)));
    if (!withinByteLimit(body)) throw new SnapshotError("This session is too large to share.");
  }
  const fragment = await packFragment(FRAGMENT_KIND, body, encoding);
  if ((sessionFragment(fragment)?.length ?? 0) > LINK_VALUE_LIMIT) return undefined;
  const url = new URL(pageUrl);
  url.username = "";
  url.password = "";
  url.search = "";
  url.hash = fragment;
  return url.href;
}

/** The encoded payload when the location hash is a session link. */
export function sessionFragment(hash: string): string | undefined {
  return fragmentValue(hash, FRAGMENT_KIND);
}

export async function decodeSessionFragment(value: string): Promise<SessionHandoff> {
  const { encoding, text } = await unpackFragment(value, { encodedLength: LINK_VALUE_LIMIT, decodedBytes: SESSION_BYTE_LIMIT }, LINK_ENCODINGS);
  // Both ways end in the same validator, so a link is held to every rule that a session file is.
  return decodeHandoff(encoding === "2" ? fromCompact(text) : parse(text));
}
