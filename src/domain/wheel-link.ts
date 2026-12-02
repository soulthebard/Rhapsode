/**
 * Links to the public wheel that open with a chosen set of the bundled songs. The selection is one bit for each song in a
 * frozen, versioned list (`SELECTION_SONGS_V1`), written as base64url after the version: `#sel=1.<bits>`. The list is not
 * the bundled catalog's order, which may change: it is the meaning of version 1 and never changes. A new bundled song is
 * appended to the end of the list, so older links keep their meaning and simply leave it off. Removing, reordering or
 * inserting a song in the list would change what links already made mean, and needs a new version number with its own
 * list, while version 1 keeps being read. Tests pin the list and fail if a bundled song is missing from it. It is a fragment, so it is
 * never sent to the server, and it holds nothing but which bundled songs are on the wheel. It carries no order, no
 * results, no custom songs, and nothing from a session. A link that cannot be read is reported and never guessed at.
 */
import { EPIC_CATALOG } from "../catalog/epic";
import type { Catalog } from "./catalog";
import type { CatalogData } from "./model";
import type { WheelPool } from "./wheel";
import { clearAll, DEFAULT_POOL, isIncluded, setSongs } from "./wheel";

export const SELECTION_PARAMETER = "sel";
export const SELECTION_VERSION = "1";
/** The public wheel's path under the app's own address. */
export const WHEEL_PAGE = "wheel/";

/** The songs version 1 links refer to, by bit position. Append only. */
export const SELECTION_SONGS_V1: readonly string[] = [
  "epic:song:the-horse-and-the-infant",
  "epic:song:just-a-man",
  "epic:song:full-speed-ahead",
  "epic:song:open-arms",
  "epic:song:warrior-of-the-mind",
  "epic:song:polyphemus",
  "epic:song:survive",
  "epic:song:remember-them",
  "epic:song:my-goodbye",
  "epic:song:storm",
  "epic:song:luck-runs-out",
  "epic:song:keep-your-friends-close",
  "epic:song:ruthlessness",
  "epic:song:puppeteer",
  "epic:song:wouldnt-you-like",
  "epic:song:done-for",
  "epic:song:there-are-other-ways",
  "epic:song:the-underworld",
  "epic:song:no-longer-you",
  "epic:song:monster",
  "epic:song:suffering",
  "epic:song:different-beast",
  "epic:song:scylla",
  "epic:song:mutiny",
  "epic:song:thunder-bringer",
  "epic:song:legendary",
  "epic:song:little-wolf",
  "epic:song:well-be-fine",
  "epic:song:love-in-paradise",
  "epic:song:god-games",
  "epic:song:not-sorry-for-loving-you",
  "epic:song:dangerous",
  "epic:song:charybdis",
  "epic:song:get-in-the-water",
  "epic:song:six-hundred-strike",
  "epic:song:the-challenge",
  "epic:song:hold-them-down",
  "epic:song:odysseus",
  "epic:song:i-cant-help-but-wonder",
  "epic:song:would-you-fall-in-love-with-me-again",
  "epic:song:mercy-has-a-price",
  "epic:song:ismarus",
  "epic:song:your-light",
  "epic:song:man-of-the-house",
  "epic:song:man-of-the-house-eurylochus",
  "epic:song:unhand-him",
  "epic:song:comfort-zone",
  "epic:song:cope-with-that",
  "epic:song:pick-me",
  "epic:song:i-need-her-to-be-mine",
];

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function toBase64Url(bytes: readonly number[]): string {
  let out = "";
  for (let at = 0; at < bytes.length; at += 3) {
    const [a = 0, b = 0, c = 0] = [bytes[at], bytes[at + 1], bytes[at + 2]];
    const group = (a << 16) | (b << 8) | c;
    const chars = Math.min(4, bytes.length - at + 1);
    for (let index = 0; index < chars; index += 1) out += ALPHABET[(group >> (18 - 6 * index)) & 63];
  }
  return out;
}

/** Undefined if the text has a character outside the alphabet or an impossible length. */
function fromBase64Url(text: string): number[] | undefined {
  if (text.length % 4 === 1) return undefined;
  const values: number[] = [];
  for (const char of text) {
    const value = ALPHABET.indexOf(char);
    if (value < 0) return undefined;
    values.push(value);
  }
  const bytes: number[] = [];
  for (let at = 0; at < values.length; at += 4) {
    const chunk = values.slice(at, at + 4);
    const group = chunk.reduce((sum, value, index) => sum | (value << (18 - 6 * index)), 0);
    for (let index = 0; index < chunk.length - 1; index += 1) bytes.push((group >> (16 - 8 * index)) & 255);
  }
  return bytes;
}

/** The text after the version for these songs. A song that is not in the list has no bit and is left out. */
export function encodeSelection(songIds: ReadonlySet<string>, mapping: readonly string[] = SELECTION_SONGS_V1): string {
  const bytes = Array.from({ length: Math.ceil(mapping.length / 8) }, () => 0);
  mapping.forEach((id, index) => {
    if (songIds.has(id)) bytes[index >> 3] = (bytes[index >> 3] ?? 0) | (1 << (index & 7));
  });
  return toBase64Url(bytes);
}

/**
 * The songs a payload selects. A payload made when the list was shorter may be shorter, and the songs added since are
 * off. A longer one, or one with a bit for a place the list does not have, is refused.
 */
export function decodeSelection(payload: string, mapping: readonly string[] = SELECTION_SONGS_V1): ReadonlySet<string> | undefined {
  const bytes = fromBase64Url(payload);
  const size = Math.ceil(mapping.length / 8);
  if (!bytes || bytes.length > size || bytes.length === 0) return undefined;
  const ids = new Set<string>();
  for (let index = 0; index < bytes.length * 8; index += 1) {
    if (((bytes[index >> 3] ?? 0) & (1 << (index & 7))) === 0) continue;
    const id = mapping[index];
    if (id === undefined) return undefined;
    ids.add(id);
  }
  return ids;
}

export type WheelHash =
  | { readonly kind: "none" }
  | { readonly kind: "invalid" }
  | { readonly kind: "selection"; readonly songIds: ReadonlySet<string> };

/** Reads the selection from a page's `location.hash`. Anything else in the fragment is ignored. */
export function parseWheelHash(hash: string, mapping: readonly string[] = SELECTION_SONGS_V1): WheelHash {
  const params = new URLSearchParams(hash.replace(/^#/, ""));
  const value = params.get(SELECTION_PARAMETER);
  if (value === null) return { kind: "none" };
  const dot = value.indexOf(".");
  if (dot < 0 || value.slice(0, dot) !== SELECTION_VERSION) return { kind: "invalid" };
  const songIds = decodeSelection(value.slice(dot + 1), mapping);
  return songIds && songIds.size > 0 ? { kind: "selection", songIds } : { kind: "invalid" };
}

/** A pool with exactly these songs on, and everything else off. The performed-song rule and the order are not in a link. */
export function selectionPool(catalog: Catalog, songIds: ReadonlySet<string>, bundled: CatalogData = EPIC_CATALOG): WheelPool {
  const chosen = catalog.songs.filter(({ id }) => songIds.has(id));
  return setSongs(catalog, clearAll(catalog, DEFAULT_POOL, bundled), chosen, true, bundled);
}

/** The songs a pool has on that a link can carry, and how many it has on that a link cannot (custom songs, or bundled songs not in the list). */
export function linkedSelection(catalog: Catalog, pool: WheelPool, bundled: CatalogData = EPIC_CATALOG, mapping: readonly string[] = SELECTION_SONGS_V1): { readonly songIds: ReadonlySet<string>; readonly customLeftOut: number } {
  const known = new Set(mapping);
  const on = catalog.songs.filter((song) => isIncluded(catalog, pool, song, bundled));
  return { songIds: new Set(on.filter(({ id }) => known.has(id)).map(({ id }) => id)), customLeftOut: on.filter(({ id }) => !known.has(id)).length };
}

/** `appBase` is the app's own address with a trailing slash, such as `https://example.test/Rhapsode/`. */
export function wheelLink(appBase: string, songIds: ReadonlySet<string>, mapping: readonly string[] = SELECTION_SONGS_V1): string {
  return `${appBase}${WHEEL_PAGE}#${SELECTION_PARAMETER}=${SELECTION_VERSION}.${encodeSelection(songIds, mapping)}`;
}

/** An address only this computer can open, which is not a link to share. */
export function isLocalAddress(url: string): boolean {
  try {
    const { protocol, hostname } = new URL(url);
    const host = hostname.replace(/^\[|\]$/g, "");
    return protocol === "file:" || host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "::1" || host.endsWith(".local");
  } catch {
    return true;
  }
}
