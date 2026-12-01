import type { SessionHandoffV1, SharedSinger } from "../domain/handoff";
import { isDiscordUserId, normalizeUsername } from "../domain/identity";
import { isRecord, SnapshotError } from "./snapshot";
import { fragmentValue, packFragment, unpackFragment } from "./url-fragment";

const FORMAT = "rhapsode-session";
const FRAGMENT_KIND = "session";

/** Active and held singers combined. */
export const SESSION_SINGER_LIMIT = 500;
/** Applies to a session file and to the decompressed contents of a link. */
export const SESSION_BYTE_LIMIT = 128 * 1024;
/** Characters after `#session=`. Longer sessions use a file. */
export const LINK_VALUE_LIMIT = 16_000;

function sharedSinger(value: unknown): SharedSinger {
  if (isRecord(value, ["username", "discordUserId"])) {
    const { username, discordUserId } = value;
    if (typeof username === "string" && normalizeUsername(username) === username) {
      if (discordUserId === undefined) return { username };
      if (typeof discordUserId === "string" && isDiscordUserId(discordUserId)) return { username, discordUserId };
    }
  }
  throw new SnapshotError("The shared session contains an invalid username or Discord ID.");
}

function timestamp(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return false;
  const time = Date.parse(value);
  return !Number.isNaN(time) && new Date(time).toISOString() === value;
}

/** Rebuilds the payload from validated fields. Unknown fields are rejected. */
export function decodeHandoff(value: unknown): SessionHandoffV1 {
  if (!isRecord(value) || value.format !== FORMAT) throw new SnapshotError("This is not a Rhapsode session snapshot.");
  if (value.version !== 1) {
    throw new SnapshotError("This session snapshot version is unsupported. Open it with a compatible Rhapsode version.");
  }
  const { createdAt, queue } = value;
  if (!isRecord(value, ["format", "version", "createdAt", "queue"]) || !timestamp(createdAt) ||
      !isRecord(queue, ["active", "held"]) || !Array.isArray(queue.active) || !Array.isArray(queue.held)) {
    throw new SnapshotError("The shared session has an invalid structure.");
  }
  if (queue.active.length + queue.held.length > SESSION_SINGER_LIMIT) {
    throw new SnapshotError(`A shared session can hold up to ${SESSION_SINGER_LIMIT} singers.`);
  }
  const active = Array.from(queue.active as unknown[], sharedSinger);
  const held = Array.from(queue.held as unknown[], sharedSinger);

  // The same identity rules as the saved directory: IDs are unique, and a name without an ID stands alone.
  const ids = new Set<string>();
  const names = new Set<string>();
  const namesWithoutIds = new Set<string>();
  for (const { username, discordUserId } of [...active, ...held]) {
    if (namesWithoutIds.has(username) || (discordUserId ? ids.has(discordUserId) : names.has(username))) {
      throw new SnapshotError("The shared session lists the same singer more than once.");
    }
    names.add(username);
    if (discordUserId) ids.add(discordUserId);
    else namesWithoutIds.add(username);
  }
  return { format: FORMAT, version: 1, createdAt, queue: { active, held } };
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

export function encodeSessionFile(handoff: SessionHandoffV1): string {
  const source = JSON.stringify(decodeHandoff(handoff));
  if (!withinByteLimit(source)) throw new SnapshotError("This session is too large to share.");
  return source;
}

export function decodeSessionFile(source: string): SessionHandoffV1 {
  if (!withinByteLimit(source)) throw new SnapshotError("Choose a session file no larger than 128 KiB.");
  const data = parse(source);
  if (isRecord(data) && data.format === "rhapsode-backup") {
    throw new SnapshotError("This is a full backup. Use Restore JSON backup to open it.");
  }
  return decodeHandoff(data);
}

/** Returns undefined when the session is too long for a link. */
export async function encodeSessionLink(pageUrl: string, handoff: SessionHandoffV1): Promise<string | undefined> {
  const fragment = await packFragment(FRAGMENT_KIND, encodeSessionFile(handoff));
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

export async function decodeSessionFragment(value: string): Promise<SessionHandoffV1> {
  const source = await unpackFragment(value, { encodedLength: LINK_VALUE_LIMIT, decodedBytes: SESSION_BYTE_LIMIT });
  return decodeHandoff(parse(source));
}
