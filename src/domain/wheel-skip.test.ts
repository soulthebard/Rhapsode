/**
 * The saved rule for performed songs, and the account of what is off the wheel. The rule reads the session's counted
 * performances, oldest first, so a reset and its Undo change what it leaves off without anything of its own to update.
 */
import { describe, expect, test } from "vitest";
import { CUT_SONG_SAGA_ID, EPIC_CATALOG, EPIC_MUSICAL_ID } from "../catalog/epic";
import { legacySession } from "../storage/legacy-fixtures";
import { decodeSessionFile, encodeSessionFile } from "../storage/session-handoff";
import { decodeBackup, decodeSnapshot, encodeBackup } from "../storage/snapshot";
import { effectiveCatalog } from "./catalog";
import { applyHandoff, createHandoff } from "./handoff";
import { DEFAULT_WHEEL_SKIP, emptySnapshot, WHEEL_SKIP_LIMIT } from "./model";
import type { Snapshot, WheelSkip } from "./model";
import type { QueueCommand, UndoEntry } from "./queue";
import { addToSession, chooseSong, resetPerformanceCounts, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";
import { clearAll, DEFAULT_POOL, eligibleSongs, excludedSongs, setScope } from "./wheel";
import type { WheelPool } from "./wheel";

const catalog = effectiveCatalog();
const [A, B, C, D] = catalog.songs.map(({ id }) => id) as [string, string, string, string];
const TROY = catalog.songs[0]!.sagaId;
const RELEASED = eligibleSongs(catalog, DEFAULT_POOL).length;

const off: WheelSkip = { mode: "off", recent: 5 };
const whole: WheelSkip = { mode: "session", recent: 5 };
const last = (recent: number): WheelSkip => ({ mode: "recent", recent });

const ids = (songs: readonly { id: string }[]) => songs.map(({ id }) => id);
const onWheel = (performed: readonly string[], skip: WheelSkip, pool: WheelPool = DEFAULT_POOL) =>
  ids(eligibleSongs(catalog, pool, performed, skip));
/** The performed songs the rule holds off, latest first. */
const heldOff = (performed: readonly string[], skip: WheelSkip) =>
  excludedSongs(catalog, DEFAULT_POOL, performed, skip).filter(({ reasons }) => reasons.includes("performed")).map(({ song }) => song.id);

type State = { readonly snapshot: Snapshot; readonly history: readonly UndoEntry[] };
const step = (result: SessionResult): State => {
  if (!result.change) throw new Error(result.message);
  return result.change;
};
const run = (state: State, command: QueueCommand) => step(updateQueue(state.snapshot, state.history, command));
const perform = (state: State, songId: string) => run(step(chooseSong(state.snapshot, state.history, songId)), { type: "advance" });
const singers = (): State => step(addToSession(emptySnapshot(), [], ["ada", "bea"].map((name) => ({ entryId: `e-${name}`, newSingerId: name, username: name }))));
const counted = ({ snapshot }: State) => snapshot.session.performedSongIds;

describe("skipping performed songs", () => {
  test("is off by default, and off leaves every performed song on the wheel", () => {
    expect(DEFAULT_WHEEL_SKIP.mode).toBe("off");
    expect(onWheel([A, B, C], off)).toHaveLength(RELEASED);
    expect(ids(eligibleSongs(catalog, DEFAULT_POOL, [A, B, C]))).toEqual(onWheel([A, B, C], off));
    expect(heldOff([A, B, C], off)).toEqual([]);
  });

  test("for the entire session leaves off every counted song, once each however often it was sung", () => {
    const performed = [A, B, A, C, A];
    expect(onWheel(performed, whole)).toHaveLength(RELEASED - 3);
    expect(heldOff(performed, whole)).toEqual([A, C, B]);
    expect(new Set(onWheel(performed, whole)).size).toBe(RELEASED - 3);
  });

  test("for recent performances counts performances, not different songs", () => {
    const performed = [A, B, C, C, C];
    expect(heldOff(performed, last(1))).toEqual([C]);
    expect(heldOff(performed, last(3))).toEqual([C]);
    expect(heldOff(performed, last(4))).toEqual([C, B]);
    expect(heldOff(performed, last(5))).toEqual([C, B, A]);
    expect(onWheel(performed, last(3))).toHaveLength(RELEASED - 1);
  });

  test("with fewer performances than the limit leaves off all of them", () => {
    expect(heldOff([A, B], last(10))).toEqual([B, A]);
    expect(heldOff([], last(10))).toEqual([]);
    expect(onWheel([], last(WHEEL_SKIP_LIMIT))).toHaveLength(RELEASED);
  });

  test("says how many more performances until each recent song is back", () => {
    const back = excludedSongs(catalog, DEFAULT_POOL, [A, B, A, C], last(3))
      .filter(({ reasons }) => reasons.includes("performed")).map(({ song, returnsAfter }) => [song.id, returnsAfter]);
    // The window holds B, A and C. A was last sung two performances ago, so two more push it out.
    expect(back).toEqual([[C, 3], [A, 2], [B, 1]]);
  });

  test("brings a song back as it falls outside the window, in a live session", () => {
    let state = singers();
    state = perform(state, A);
    expect(onWheel(counted(state), last(2))).not.toContain(A);
    state = perform(state, B);
    expect(onWheel(counted(state), last(2))).not.toContain(A);
    state = perform(state, C);
    expect(onWheel(counted(state), last(2))).toContain(A);
    // Undoing that turn takes it off again.
    state = run(state, { type: "undo" });
    expect(onWheel(counted(state), last(2))).not.toContain(A);
  });

  test("does not put back a song that is off for another reason", () => {
    const unchecked = setScope(catalog, DEFAULT_POOL, { kind: "song", id: A }, false);
    expect(onWheel([A, B, C, D], last(1), unchecked)).not.toContain(A);
    expect(onWheel([A, B, C, D], off, unchecked)).not.toContain(A);
    const withoutTroy = setScope(catalog, DEFAULT_POOL, { kind: "section", id: TROY }, false);
    expect(onWheel([], last(1), withoutTroy)).not.toContain(B);
  });

  test("never lets a song back to fill an empty wheel", () => {
    const only = setScope(catalog, clearAll(catalog, DEFAULT_POOL), { kind: "song", id: A }, true);
    expect(eligibleSongs(catalog, only, [A], whole)).toEqual([]);
    expect(eligibleSongs(catalog, only, [A], last(1))).toEqual([]);
  });

  test("a count reset clears what it leaves off, and undoing the reset restores it, with nothing deleted", () => {
    const before = perform(perform(singers(), A), B);
    const after = step(resetPerformanceCounts(before.snapshot, before.history));
    for (const rule of [whole, last(5)]) expect(onWheel(counted(after), rule)).toHaveLength(RELEASED);
    expect(after.snapshot.session.earlierPerformedSongIds).toEqual([A, B]);
    // Performances since the reset are the only ones in the window.
    const next = perform(after, C);
    expect(heldOff(counted(next), last(5))).toEqual([C]);
    const undone = run(run(next, { type: "undo" }), { type: "undo" });
    expect(heldOff(counted(undone), last(5))).toEqual([B, A]);
  });
});

describe("what is off the wheel", () => {
  const stored = {
    musicals: [], sagas: [], characters: [{ id: "c1", musicalId: EPIC_MUSICAL_ID, name: "Narrator" }],
    songs: [{ id: "mine:one", musicalId: EPIC_MUSICAL_ID, sagaId: TROY, title: "Added", order: 90, characterIds: ["c1"] }],
  };
  const extended = effectiveCatalog(stored);
  const reasonsFor = (id: string, pool: WheelPool, performed: readonly string[] = [], skip: WheelSkip = off) =>
    excludedSongs(extended, pool, performed, skip).find(({ song }) => song.id === id)?.reasons;

  test("is exactly what is not on it, whatever the pool, the record and the rule", () => {
    const pools = [
      DEFAULT_POOL, clearAll(extended, DEFAULT_POOL), setScope(extended, DEFAULT_POOL, { kind: "section", id: TROY }, false),
      setScope(extended, DEFAULT_POOL, { kind: "song", id: "mine:one" }, true),
    ];
    for (const pool of pools) for (const skip of [off, whole, last(2)]) {
      const on = ids(eligibleSongs(extended, pool, [A, "mine:one", B], skip));
      const offWheel = excludedSongs(extended, pool, [A, "mine:one", B], skip).map(({ song }) => song.id);
      expect([...on, ...offWheel].sort()).toEqual(ids(extended.songs).sort());
    }
  });

  test("names why: unchecked, its section or musical unchecked, added, or unofficial", () => {
    const cut = EPIC_CATALOG.songs.find(({ sagaId }) => sagaId === CUT_SONG_SAGA_ID)!.id;
    expect(reasonsFor("mine:one", DEFAULT_POOL)).toEqual(["added"]);
    expect(reasonsFor(cut, DEFAULT_POOL)).toEqual(["unofficial"]);
    expect(reasonsFor(A, DEFAULT_POOL)).toBeUndefined();
    expect(reasonsFor(A, setScope(extended, DEFAULT_POOL, { kind: "song", id: A }, false))).toEqual(["unchecked"]);
    expect(reasonsFor(A, setScope(extended, DEFAULT_POOL, { kind: "section", id: TROY }, false))).toEqual(["section"]);
    expect(reasonsFor(A, clearAll(extended, DEFAULT_POOL))).toEqual(["musical"]);
  });

  test("gives every reason that applies, performed ones listed first and latest first", () => {
    const unchecked = setScope(extended, DEFAULT_POOL, { kind: "song", id: A }, false);
    expect(reasonsFor(A, unchecked, [A], whole)).toEqual(["performed", "unchecked"]);
    expect(reasonsFor("mine:one", DEFAULT_POOL, ["mine:one"], whole)).toEqual(["performed", "added"]);
    expect(excludedSongs(extended, DEFAULT_POOL, [B, A], whole).slice(0, 2).map(({ song }) => song.id)).toEqual([A, B]);
  });
});

describe("the rule as a saved setting", () => {
  const snapshot = emptySnapshot();
  const withSkip = (wheelSkip: unknown) =>
    ({ ...snapshot, durable: { ...snapshot.durable, settings: { ...snapshot.durable.settings, wheelSkip } } });

  test("round-trips through saved data and backups, keeping the number while another mode is chosen", () => {
    for (const rule of [off, whole, last(1), last(12), last(WHEEL_SKIP_LIMIT), { mode: "off", recent: 12 }]) {
      const saved = decodeSnapshot(withSkip(rule));
      expect(saved.durable.settings.wheelSkip).toEqual(rule);
      expect(decodeBackup(encodeBackup(saved))).toEqual(saved);
    }
    expect(decodeSnapshot(snapshot).durable.settings).not.toHaveProperty("wheelSkip");
  });

  test("is refused when it is not a mode with a whole number from 1 to the limit", () => {
    const bad = [null, "session", { mode: "session" }, { mode: "all", recent: 5 }, { mode: "recent", recent: 0 },
      { mode: "recent", recent: 1.5 }, { mode: "recent", recent: "5" }, { mode: "recent", recent: WHEEL_SKIP_LIMIT + 1 },
      { mode: "recent", recent: 5, extra: true }];
    for (const rule of bad) expect(() => decodeSnapshot(withSkip(rule))).toThrow();
  });

  test("is not part of schema 9 data, which opens with the rule off", () => {
    const schema9 = {
      ...snapshot, version: 9, session: { ...legacySession(snapshot.session), version: 3 },
      durable: { ...snapshot.durable, version: 9 },
    };
    expect(decodeSnapshot(schema9).durable.settings).not.toHaveProperty("wheelSkip");
    expect(() => decodeSnapshot({ ...schema9, durable: { ...withSkip(whole).durable, version: 9 } })).toThrow();
  });

  test("stays with each manager: a shared session neither carries it nor changes the receiver's", () => {
    const sender = decodeSnapshot(withSkip(last(3)));
    const file = encodeSessionFile(createHandoff(sender, new Date("2026-12-29T10:00:00.000Z")));
    expect(file).not.toContain("wheelSkip");
    const receiver = decodeSnapshot(withSkip(whole));
    const imported = applyHandoff(receiver, decodeSessionFile(file), {}, () => crypto.randomUUID());
    if (imported.kind !== "ready") throw new Error(imported.kind);
    expect(imported.change.snapshot.durable.settings.wheelSkip).toEqual(whole);
  });
});
