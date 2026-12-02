import { describe, expect, test, vi } from "vitest";
import { CUT_SONG_SAGA_ID, EPIC_CATALOG, EPIC_MUSICAL_ID } from "../catalog/epic";
import { effectiveCatalog } from "./catalog";
import type { RandomInt } from "./wheel";
import {
  addResult, checkState, clearAll, DEFAULT_POOL, drawDistinct, drawIndex, eligibleSongs, EMPTY_HISTORY,
  entryAtPointer, isCustomized, isOpenBatch, openBatch, planSpin, platformRandom, restingRotation, restoreOrder, rotationAt, selectAll,
  setScope, setSkipPerformed, setSongs, shuffle, SPIN_DURATION_MS, songsIn, spinProgress, withoutDrawn,
} from "./wheel";

const catalog = effectiveCatalog();
const ids = (songs: readonly { id: string }[]) => songs.map(({ id }) => id);

/** A small seeded generator, so a test that needs many draws still gives the same answer every run. */
function seeded(seed: number): RandomInt {
  let state = seed >>> 0;
  return (limit) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * limit);
  };
}

/** A generator that gives the scripted answers, then fails loudly. */
const scripted = (...values: number[]): RandomInt => {
  const queue = [...values];
  return (limit) => {
    const value = queue.shift();
    if (value === undefined || value >= limit) throw new Error(`Unscripted draw below ${limit}`);
    return value;
  };
};

describe("default eligibility", () => {
  test("starts with the 40 released songs and leaves the unofficial Cut Song Saga unchecked", () => {
    const entries = eligibleSongs(catalog, DEFAULT_POOL);
    expect(entries).toHaveLength(40);
    expect(entries.every(({ sagaId }) => sagaId !== CUT_SONG_SAGA_ID)).toBe(true);
    expect(ids(entries)).toEqual(ids(catalog.songs.filter(({ sagaId }) => sagaId !== CUT_SONG_SAGA_ID)));
    expect(checkState(catalog, DEFAULT_POOL, { kind: "section", id: CUT_SONG_SAGA_ID })).toBe("none");
    expect(checkState(catalog, DEFAULT_POOL, { kind: "musical", id: EPIC_MUSICAL_ID })).toBe("some");
    expect(isCustomized(DEFAULT_POOL)).toBe(false);
  });

  test("a song in a manager's own section is eligible, and a new song follows the default without any pool change", () => {
    const stored = {
      musicals: [], characters: [{ id: "c1", musicalId: EPIC_MUSICAL_ID, name: "Narrator" }],
      sagas: [{ id: "mine", musicalId: EPIC_MUSICAL_ID, title: "Mine", order: 20, official: false }],
      songs: [{ id: "mine:one", musicalId: EPIC_MUSICAL_ID, sagaId: "mine", title: "One", order: 0, characterIds: ["c1"] }],
    };
    const extended = effectiveCatalog(stored);
    expect(eligibleSongs(extended, DEFAULT_POOL)).toHaveLength(41);
  });
});

describe("hierarchical selection", () => {
  const troy = "epic:saga:troy";

  test("a section toggles together, shows a partial state, and returns to the default when put back", () => {
    const none = setScope(catalog, DEFAULT_POOL, { kind: "section", id: troy }, false);
    expect(checkState(catalog, none, { kind: "section", id: troy })).toBe("none");
    expect(checkState(catalog, none, { kind: "musical", id: EPIC_MUSICAL_ID })).toBe("some");
    const song = catalog.songs.find(({ sagaId }) => sagaId === troy)!;
    const one = setScope(catalog, none, { kind: "song", id: song.id }, true);
    expect(checkState(catalog, one, { kind: "section", id: troy })).toBe("some");
    expect(eligibleSongs(catalog, one)).toHaveLength(40 - (catalog.songs.filter(({ sagaId }) => sagaId === troy).length - 1));
    const restored = setScope(catalog, one, { kind: "section", id: troy }, true);
    expect(restored.overrides).toEqual({});
    expect(isCustomized(restored)).toBe(false);
  });

  test("a whole musical includes the Cut Song Saga, and Select all and Clear all cover everything", () => {
    const musical = setScope(catalog, DEFAULT_POOL, { kind: "musical", id: EPIC_MUSICAL_ID }, true);
    expect(eligibleSongs(catalog, musical)).toHaveLength(catalog.songs.length);
    expect(eligibleSongs(catalog, selectAll(catalog, DEFAULT_POOL))).toHaveLength(catalog.songs.length);
    expect(eligibleSongs(catalog, clearAll(catalog, DEFAULT_POOL))).toEqual([]);
    expect(checkState(catalog, clearAll(catalog, DEFAULT_POOL), { kind: "musical", id: EPIC_MUSICAL_ID })).toBe("none");
  });

  test("the songs a search shows can be set together without touching the others", () => {
    const shown = catalog.songs.filter(({ sagaId }) => sagaId === CUT_SONG_SAGA_ID);
    const pool = setSongs(catalog, DEFAULT_POOL, shown, true);
    expect(eligibleSongs(catalog, pool)).toHaveLength(40 + shown.length);
    expect(checkState(catalog, pool, { kind: "section", id: troy })).toBe("all");
  });

  test("an empty scope has no songs and stays none", () => {
    expect(checkState(catalog, DEFAULT_POOL, { kind: "section", id: "missing" })).toBe("none");
    expect(setScope(catalog, DEFAULT_POOL, { kind: "song", id: "missing" }, true)).toEqual(DEFAULT_POOL);
  });
});

describe("character selection", () => {
  const odysseus = catalog.characters.find(({ name }) => name === "Odysseus");
  const sings = (characterId: string) => catalog.songs.filter(({ characterIds }) => characterIds.includes(characterId));

  test("a character stands for every song they have a role in, in any section", () => {
    expect(odysseus).toBeDefined();
    const scope = { kind: "character", id: odysseus!.id } as const;
    const expected = sings(odysseus!.id);
    expect(expected.length).toBeGreaterThan(3);
    expect(new Set(expected.map(({ sagaId }) => sagaId)).size).toBeGreaterThan(1);
    expect(songsIn(catalog, scope).map(({ id }) => id)).toEqual(expected.map(({ id }) => id));
  });

  test("clearing everything and checking a character leaves exactly that character's songs on the wheel", () => {
    const scope = { kind: "character", id: odysseus!.id } as const;
    const only = setScope(catalog, clearAll(catalog, DEFAULT_POOL), scope, true);
    expect(ids(eligibleSongs(catalog, only))).toEqual(ids(sings(odysseus!.id)));
    expect(checkState(catalog, only, scope)).toBe("all");
  });

  test("a character shows a partial state while only some of their songs are included, and excluding them removes all", () => {
    const scope = { kind: "character", id: odysseus!.id } as const;
    const first = sings(odysseus!.id)[0]!;
    const partial = setScope(catalog, clearAll(catalog, DEFAULT_POOL), { kind: "song", id: first.id }, true);
    expect(checkState(catalog, partial, scope)).toBe("some");
    const without = setScope(catalog, DEFAULT_POOL, scope, false);
    expect(ids(eligibleSongs(catalog, without)).some((id) => ids(sings(odysseus!.id)).includes(id))).toBe(false);
  });

  test("a character that sings only in the Cut Song Saga can still be included, and an unknown character has no songs", () => {
    const cutOnly = catalog.characters.find((character) => sings(character.id).length > 0
      && sings(character.id).every(({ sagaId }) => sagaId === CUT_SONG_SAGA_ID));
    if (cutOnly) {
      const included = setScope(catalog, DEFAULT_POOL, { kind: "character", id: cutOnly.id }, true);
      expect(ids(eligibleSongs(catalog, included))).toEqual(expect.arrayContaining(ids(sings(cutOnly.id))));
    }
    expect(songsIn(catalog, { kind: "character", id: "missing" })).toEqual([]);
    expect(setScope(catalog, DEFAULT_POOL, { kind: "character", id: "missing" }, true)).toEqual(DEFAULT_POOL);
  });
});

describe("performed songs", () => {
  test("are left out only while the rule is on", () => {
    const performed = [catalog.songs[0]!.id, catalog.songs[1]!.id];
    expect(eligibleSongs(catalog, DEFAULT_POOL, performed)).toHaveLength(40);
    const skipping = setSkipPerformed(DEFAULT_POOL, true);
    expect(ids(eligibleSongs(catalog, skipping, performed))).not.toContain(performed[0]);
    expect(eligibleSongs(catalog, skipping, performed)).toHaveLength(38);
    expect(isCustomized(skipping)).toBe(true);
  });
});

describe("order", () => {
  test("a shuffle changes the order and not what is eligible, and restoring brings back the catalog order", () => {
    const original = ids(eligibleSongs(catalog, DEFAULT_POOL));
    const shuffled = shuffle(catalog, DEFAULT_POOL, seeded(7));
    const entries = ids(eligibleSongs(catalog, shuffled));
    expect(entries).not.toEqual(original);
    expect([...entries].sort()).toEqual([...original].sort());
    expect(shuffled.overrides).toEqual({});
    expect(ids(eligibleSongs(catalog, restoreOrder(shuffled)))).toEqual(original);
  });

  test("the shuffled order holds when eligibility changes, and a song with no place goes last", () => {
    const shuffled = shuffle(catalog, DEFAULT_POOL, seeded(11));
    const before = ids(eligibleSongs(catalog, shuffled));
    const without = ids(eligibleSongs(catalog, setScope(catalog, shuffled, { kind: "song", id: before[3]! }, false)));
    expect(without).toEqual(before.filter((id) => id !== before[3]));
    const earlier = { ...shuffled, order: shuffled.order!.filter((id) => id !== before[0]) };
    expect(ids(eligibleSongs(catalog, earlier)).at(-1)).toBe(before[0]);
  });

  test("a shuffle is a permutation of every catalog song, and the same randomness gives the same order", () => {
    const first = shuffle(catalog, DEFAULT_POOL, seeded(3)).order!;
    expect([...first].sort()).toEqual(ids(catalog.songs).sort());
    expect(shuffle(catalog, DEFAULT_POOL, seeded(3)).order).toEqual(first);
  });
});

describe("drawing", () => {
  test("the platform generator stays in range and discards the biased part of its range", () => {
    const real = crypto.getRandomValues.bind(crypto);
    const feed = [4294967295, 4294967294, 9];
    const spy = vi.spyOn(crypto, "getRandomValues").mockImplementation(((buffer: Uint32Array) => { buffer[0] = feed.shift()!; return buffer; }) as typeof crypto.getRandomValues);
    // 2^32 is not a multiple of 10, so the two top values would favor 0 to 5. They are skipped.
    expect(platformRandom(10)).toBe(9);
    expect(feed).toEqual([]);
    spy.mockRestore();
    expect(real).toBeTypeOf("function");
    for (const limit of [1, 2, 7, 40, 1000]) expect(platformRandom(limit)).toBeLessThan(limit);
    expect(() => platformRandom(0)).toThrow(RangeError);
  });

  test("every entry is equally likely over many seeded draws", () => {
    const random = seeded(2026);
    const counts = Array.from({ length: 8 }, () => 0);
    const draws = 80000;
    for (let index = 0; index < draws; index += 1) counts[drawIndex(8, random)]! += 1;
    for (const count of counts) expect(Math.abs(count / draws - 1 / 8)).toBeLessThan(0.006);
  });

  test("a draw from nothing is refused", () => {
    expect(() => drawIndex(0, seeded(1))).toThrow(RangeError);
  });

  test("Pick 3 gives three different songs, and fewer than three songs cannot start it", () => {
    const entries = eligibleSongs(catalog, DEFAULT_POOL);
    for (let seed = 1; seed <= 200; seed += 1) {
      expect(new Set(ids(drawDistinct(entries, 3, seeded(seed)))).size).toBe(3);
    }
    expect(ids(drawDistinct(entries.slice(0, 5), 3, scripted(0, 0, 0)))).toEqual(ids(entries.slice(0, 3)));
    expect(ids(drawDistinct(entries.slice(0, 3), 3, seeded(5))).sort()).toEqual(ids(entries.slice(0, 3)).sort());
    expect(() => drawDistinct(entries.slice(0, 2), 3, seeded(5))).toThrow(RangeError);
  });

  test("every song is equally likely in each place of a Pick 3 draw", () => {
    const entries = eligibleSongs(catalog, DEFAULT_POOL).slice(0, 5);
    const random = seeded(99);
    const tally = Array.from({ length: 3 }, () => new Map<string, number>());
    const batches = 30000;
    for (let index = 0; index < batches; index += 1) {
      drawDistinct(entries, 3, random).forEach(({ id }, place) => tally[place]!.set(id, (tally[place]!.get(id) ?? 0) + 1));
    }
    for (const place of tally) for (const { id } of entries) expect(Math.abs((place.get(id) ?? 0) / batches - 1 / 5)).toBeLessThan(0.012);
  });

  test("songs already drawn leave the wheel for the rest of a batch, and the pool itself is untouched", () => {
    const entries = eligibleSongs(catalog, DEFAULT_POOL);
    const drawn = [entries[2]!.id, entries[9]!.id];
    expect(withoutDrawn(entries, drawn)).toHaveLength(38);
    expect(ids(withoutDrawn(entries, drawn))).not.toContain(drawn[0]);
    expect(entries).toHaveLength(40);
  });
});

describe("where the wheel comes to rest", () => {
  test("the pointer ends in the middle of the winning segment for every wheel size, winner and random choice", () => {
    for (let count = 1; count <= 60; count += 1) {
      for (let winner = 0; winner < count; winner += 1) {
        for (const from of [0, 123.4, -770, 5000.5]) {
          for (let seed = 1; seed <= 3; seed += 1) {
            const plan = planSpin(count, from, winner, seeded(seed * 17 + winner));
            expect(entryAtPointer(plan.to, count)).toBe(winner);
            // Away from both edges of the segment, so a reader sees an unambiguous landing.
            const size = 360 / count;
            const within = ((((-plan.to) % 360) + 360) % 360) - winner * size;
            expect(within).toBeGreaterThan(size * 0.14);
            expect(within).toBeLessThan(size * 0.86);
            expect(plan.to - from).toBeGreaterThanOrEqual(4 * 360);
            expect(plan.to - from).toBeLessThan(8 * 360);
            expect(plan.durationMs).toBe(3000);
            expect(Math.abs(plan.offset)).toBeLessThanOrEqual(0.35);
            expect(entryAtPointer(restingRotation(count, winner, plan.offset), count)).toBe(winner);
          }
        }
      }
    }
  });

  test("the result of a plan does not depend on the animation: the winner passed in is the winner at the end", () => {
    const entries = eligibleSongs(catalog, DEFAULT_POOL);
    const index = drawIndex(entries.length, scripted(17));
    const plan = planSpin(entries.length, 0, index, scripted(500, 2));
    expect(entries[entryAtPointer(rotationAt(plan, SPIN_DURATION_MS), entries.length)]).toBe(entries[17]);
  });

  test("a winner that is not on the wheel is refused", () => {
    expect(() => planSpin(5, 0, 5, seeded(1))).toThrow(RangeError);
    expect(() => planSpin(5, 0, -1, seeded(1))).toThrow(RangeError);
  });

  test("motion speeds up quickly, then slows steadily, and ends exactly on the target", () => {
    expect(spinProgress(0)).toBe(0);
    expect(spinProgress(1)).toBeCloseTo(1, 12);
    expect(spinProgress(-1)).toBe(0);
    expect(spinProgress(2)).toBeCloseTo(1, 12);
    let last = 0;
    let lastStep = 0;
    const steps = 3000;
    for (let tick = 1; tick <= steps; tick += 1) {
      const value = spinProgress(tick / steps);
      expect(value).toBeGreaterThanOrEqual(last);
      const step = value - last;
      // Past the first few percent, the disc only ever slows.
      if (tick / steps > 0.09) expect(step).toBeLessThanOrEqual(lastStep + 1e-9);
      last = value;
      lastStep = step;
    }
    // Most of the turn is covered early: this is a spin, not a drift.
    expect(spinProgress(0.25)).toBeGreaterThan(0.45);
    const plan = planSpin(40, 10, 3, seeded(1));
    expect(rotationAt(plan, 0)).toBe(10);
    expect(rotationAt(plan, 3000)).toBeCloseTo(plan.to, 9);
    expect(rotationAt(plan, 10000)).toBeCloseTo(plan.to, 9);
  });
});

describe("result history", () => {
  test("a spin makes a batch of one and Pick 3 a batch of three, filled as songs land", () => {
    let history = openBatch(EMPTY_HISTORY, "spin");
    expect(history.batches[0]).toMatchObject({ size: 1, songIds: [] });
    history = addResult(history, "a");
    expect(isOpenBatch(history.batches[0]!)).toBe(false);
    history = openBatch(history, "pick");
    history = addResult(addResult(history, "b"), "c");
    expect(isOpenBatch(history.batches[1]!)).toBe(true);
    history = addResult(history, "d");
    expect(history.batches.map(({ songIds }) => songIds)).toEqual([["a"], ["b", "c", "d"]]);
    expect(history.batches.map(({ id }) => id)).toEqual([1, 2]);
  });

  test("a result with no open batch is ignored", () => {
    expect(addResult(EMPTY_HISTORY, "a")).toBe(EMPTY_HISTORY);
    const done = addResult(openBatch(EMPTY_HISTORY, "spin"), "a");
    expect(addResult(done, "b")).toBe(done);
  });
});

test("the bundled catalog has the 40 released songs the wheel starts with", () => {
  expect(EPIC_CATALOG.songs.filter(({ sagaId }) => sagaId !== CUT_SONG_SAGA_ID)).toHaveLength(40);
});
