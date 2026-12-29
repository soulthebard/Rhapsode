import { describe, expect, test } from "vitest";
import { CUT_SONG_SAGA_ID, EPIC_CATALOG } from "../catalog/epic";
import { effectiveCatalog } from "./catalog";
import { DEFAULT_POOL, eligibleSongs, setScope } from "./wheel";
import {
  decodeSelection, encodeSelection, isLocalAddress, linkedSelection, parseWheelHash, SELECTION_SONGS_V1, selectionPool, wheelLink,
} from "./wheel-link";

const catalog = effectiveCatalog();
const all = new Set(EPIC_CATALOG.songs.map(({ id }) => id));
const defaults = new Set(EPIC_CATALOG.songs.filter(({ sagaId }) => sagaId !== CUT_SONG_SAGA_ID).map(({ id }) => id));
const FROZEN_V1 = [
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

const ids = (songs: readonly { id: string }[]) => songs.map(({ id }) => id);

describe("the version 1 song list", () => {
  test("is exactly the frozen list, so a link made once keeps its meaning", () => {
    // This copy is deliberate. Changing the list in wheel-link.ts without a new version breaks existing links, so a change
    // that makes this fail needs a new link version with its own list, and version 1 must keep reading.
    expect(SELECTION_SONGS_V1).toEqual(FROZEN_V1);
    expect(new Set(SELECTION_SONGS_V1).size).toBe(SELECTION_SONGS_V1.length);
  });

  test("has a place for every bundled song, so a new bundled song cannot be added without appending it", () => {
    for (const song of EPIC_CATALOG.songs) expect(SELECTION_SONGS_V1, `${song.id} needs a place at the end of the list`).toContain(song.id);
  });

  test("does not depend on the bundled catalog's order: a reordered or extended catalog gives the same bits", () => {
    const reordered = [...EPIC_CATALOG.songs].reverse();
    const selection = new Set([FROZEN_V1[0]!, FROZEN_V1[12]!, FROZEN_V1[44]!]);
    const payload = encodeSelection(selection);
    expect(reordered[0]!.id).not.toBe(FROZEN_V1[0]);
    expect(decodeSelection(payload)).toEqual(selection);
    // A song appended later gets the next place, and a link made before it is read with the new song off.
    const appended = [...FROZEN_V1, "epic:song:a-later-song"];
    expect(decodeSelection(payload, appended)).toEqual(selection);
    expect(decodeSelection(encodeSelection(new Set(["epic:song:a-later-song"]), appended), appended)).toEqual(new Set(["epic:song:a-later-song"]));
    // And the same link read against the shorter, older list refuses the bit it does not know.
    expect(decodeSelection(encodeSelection(new Set(["epic:song:a-later-song"]), [...FROZEN_V1, ...Array.from({ length: 6 }, (_, index) => `pad${index}`), "epic:song:a-later-song"]))).toBeUndefined();
  });

  test("a song removed from the catalog later is ignored when a link is opened, not an error", () => {
    const withGone = new Set([FROZEN_V1[0]!, FROZEN_V1[1]!]);
    const smaller = effectiveCatalog({ musicals: [], sagas: [], characters: [], songs: [] });
    expect(selectionPool(smaller, withGone).overrides).toBeDefined();
    expect(ids(eligibleSongs(smaller, selectionPool(smaller, withGone))).every((id) => withGone.has(id))).toBe(true);
  });
});

describe("selection links", () => {
  test("the bundled catalog's 50 songs fit in a short payload, pinned so no link made earlier changes meaning", () => {
    expect(EPIC_CATALOG.songs).toHaveLength(50);
    // Bit i is the i-th bundled song. The 40 released songs are the first 40 and the Cut Song Saga is the last 10.
    expect(encodeSelection(defaults)).toBe("______8AAA");
    expect(encodeSelection(all)).toBe("________Aw");
    expect(encodeSelection(new Set())).toBe("AAAAAAAAAA");
    expect(encodeSelection(new Set([EPIC_CATALOG.songs[0]!.id]))).toBe("AQAAAAAAAA");
  });

  test("every selection round-trips, including the empty and the single-song ones", () => {
    for (const selection of [defaults, all, new Set<string>(), new Set([EPIC_CATALOG.songs[49]!.id]), new Set([EPIC_CATALOG.songs[7]!.id, EPIC_CATALOG.songs[33]!.id])]) {
      expect([...(decodeSelection(encodeSelection(selection)) ?? [])].sort()).toEqual([...selection].sort());
    }
    for (let index = 0; index < 50; index += 1) {
      const one = new Set([EPIC_CATALOG.songs[index]!.id]);
      expect(decodeSelection(encodeSelection(one))).toEqual(one);
    }
  });

  test("a payload that cannot be read is refused, and a shorter one from an older catalog leaves the rest off", () => {
    expect(decodeSelection("")).toBeUndefined();
    expect(decodeSelection("!!!!")).toBeUndefined();
    expect(decodeSelection("A")).toBeUndefined();
    expect(decodeSelection("AAAAAAAAAAAA")).toBeUndefined();
    // A bit set for a 51st song, which the bundled catalog does not have.
    expect(decodeSelection("AAAAAAAABA")).toBeUndefined();
    expect(decodeSelection("AQ")).toEqual(new Set([EPIC_CATALOG.songs[0]!.id]));
  });

  test("a fragment is read for its version and selection, and anything else is ignored or refused", () => {
    expect(parseWheelHash("")).toEqual({ kind: "none" });
    expect(parseWheelHash("#other=1")).toEqual({ kind: "none" });
    expect(parseWheelHash(`#sel=1.${encodeSelection(defaults)}`)).toEqual({ kind: "selection", songIds: defaults });
    expect(parseWheelHash(`#x=2&sel=1.${encodeSelection(all)}`)).toEqual({ kind: "selection", songIds: all });
    expect(parseWheelHash(`#sel=2.${encodeSelection(all)}`)).toEqual({ kind: "invalid" });
    expect(parseWheelHash("#sel=1")).toEqual({ kind: "invalid" });
    expect(parseWheelHash("#sel=1.")).toEqual({ kind: "invalid" });
    // A selection of nothing opens nothing to spin, so it is not accepted as a selection.
    expect(parseWheelHash(`#sel=1.${encodeSelection(new Set())}`)).toEqual({ kind: "invalid" });
  });

  test("a link opens with exactly the songs it was made from", () => {
    const odysseus = catalog.characters.find(({ name }) => name === "Odysseus")!;
    const pool = setScope(catalog, setScope(catalog, DEFAULT_POOL, { kind: "section", id: CUT_SONG_SAGA_ID }, true), { kind: "character", id: odysseus.id }, false);
    const { songIds, customLeftOut } = linkedSelection(catalog, pool);
    expect(customLeftOut).toBe(0);
    const parsed = parseWheelHash(new URL(wheelLink("https://example.test/Rhapsode/", songIds)).hash);
    if (parsed.kind !== "selection") throw new Error("not a selection");
    expect(ids(eligibleSongs(catalog, selectionPool(catalog, parsed.songIds))).sort()).toEqual(ids(eligibleSongs(catalog, pool)).sort());
  });

  test("a custom song cannot be in a public link, and the link says how many were left out", () => {
    const custom = effectiveCatalog({
      musicals: [], sagas: [], characters: [],
      songs: [{ id: "custom:1", musicalId: EPIC_CATALOG.musicals[0]!.id, sagaId: EPIC_CATALOG.sagas[0]!.id, title: "Mine", order: 99, characterIds: [] }],
    });
    // It is off by default, so there is nothing to leave out until the manager checks it.
    expect(linkedSelection(custom, DEFAULT_POOL).customLeftOut).toBe(0);
    const { songIds, customLeftOut } = linkedSelection(custom, { ...DEFAULT_POOL, overrides: { "custom:1": true } });
    expect(customLeftOut).toBe(1);
    expect(songIds.has("custom:1")).toBe(false);
    expect(songIds.size).toBe(40);
  });

  test("the link is the app's own wheel page under whatever base the app is served from", () => {
    expect(wheelLink("https://example.test/Rhapsode/", defaults)).toBe("https://example.test/Rhapsode/wheel/#sel=1.______8AAA");
    expect(wheelLink("https://example.test/", all)).toBe("https://example.test/wheel/#sel=1.________Aw");
  });

  test("addresses that only this computer can open are recognised", () => {
    for (const local of ["http://localhost:5173/", "http://127.0.0.1:4319/", "http://[::1]:3000/", "file:///C:/app/index.html", "http://dev.localhost/", "http://pc.local/", "not a url"]) {
      expect(isLocalAddress(local)).toBe(true);
    }
    for (const reachable of ["https://soulthebard.github.io/Rhapsode/", "https://example.test/", "http://192.168.1.5/"]) {
      expect(isLocalAddress(reachable)).toBe(false);
    }
  });
});
