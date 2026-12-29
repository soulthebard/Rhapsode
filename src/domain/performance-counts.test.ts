/**
 * The songs-performed count and its reset. The count is the completed songs still counted; a reset sets them aside as
 * earlier ones, so nothing is deleted, and it changes nothing else.
 */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { decodeSessionFile, decodeSessionFragment, encodeSessionFile, encodeSessionLink, sessionFragment } from "../storage/session-handoff";
import { EPIC_MUSICAL_ID } from "../catalog/epic";
import { legacySession } from "../storage/legacy-fixtures";
import { decodeBackup, decodeSnapshot, encodeBackup } from "../storage/snapshot";
import { commitWorkspace, loadWorkspace } from "../storage/workspace";
import { effectiveCatalog } from "./catalog";
import { applyHandoff, createHandoff, hasPerformanceData } from "./handoff";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import type { QueueCommand, UndoEntry } from "./queue";
import { describeQueueChange } from "./queue-feedback";
import { addToSession, chooseSong, resetPerformanceCounts, updateCatalog, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";
import { DEFAULT_POOL, eligibleSongs } from "./wheel";

const SONG = "epic:song:full-speed-ahead";
const OTHER_SONG = "epic:song:monster";

type State = { readonly snapshot: Snapshot; readonly history: readonly UndoEntry[] };

const step = (result: SessionResult): State => {
  if (!result.change) throw new Error(result.message);
  return result.change;
};
const session = (...names: string[]): State =>
  step(addToSession(emptySnapshot(), [], names.map((name) => ({ entryId: `e-${name}`, newSingerId: name, username: name }))));
const run = (state: State, command: QueueCommand) => step(updateQueue(state.snapshot, state.history, command));
const choose = (state: State, songId: string) => step(chooseSong(state.snapshot, state.history, songId));
const perform = (state: State, songId: string) => run(choose(state, songId), { type: "advance" });
const reset = (state: State) => step(resetPerformanceCounts(state.snapshot, state.history));
const undo = (state: State) => run(state, { type: "undo" });
const counted = ({ snapshot }: State) => snapshot.session.performedSongIds;
const earlier = ({ snapshot }: State) => snapshot.session.earlierPerformedSongIds;
const onWheel = (state: State) =>
  eligibleSongs(effectiveCatalog(state.snapshot.durable.catalog), DEFAULT_POOL, counted(state), { mode: "session", recent: 5 })
    .map(({ id }) => id);

/** Two completed songs, one singer on hold, and a song already selected for the current singer. */
function live(): State {
  let state = perform(perform(session("ada", "bea", "cal"), SONG), OTHER_SONG);
  state = run(state, { type: "hold", entryId: "e-bea" });
  return choose(state, SONG);
}

describe("resetting the performance count", () => {
  test("sets the count to zero, keeps every completed song, and changes nothing else", () => {
    const before = live();
    const after = reset(before);
    expect(counted(after)).toEqual([]);
    expect(earlier(after)).toEqual([SONG, OTHER_SONG]);
    expect(after.snapshot.session.queue).toBe(before.snapshot.session.queue);
    expect(after.snapshot.session.performance).toBe(before.snapshot.session.performance);
    expect(after.snapshot.durable).toBe(before.snapshot.durable);
    expect(after.history).toHaveLength(before.history.length + 1);
    // The songs are available to the wheel again, even when it skips performed ones.
    expect(onWheel(before)).not.toContain(SONG);
    expect(onWheel(after)).toEqual(expect.arrayContaining([SONG, OTHER_SONG]));
  });

  test("does nothing when nothing is counted", () => {
    expect(resetPerformanceCounts(session("ada").snapshot, [])).toEqual({ message: "No performances are counted yet." });
    const once = reset(live());
    expect(resetPerformanceCounts(once.snapshot, once.history).change).toBeUndefined();
  });

  test("later performances count from zero, and a second reset adds to the earlier songs", () => {
    let state = perform(reset(perform(session("ada", "bea"), SONG)), OTHER_SONG);
    expect(counted(state)).toEqual([OTHER_SONG]);
    expect(earlier(state)).toEqual([SONG]);
    state = reset(state);
    expect(counted(state)).toEqual([]);
    expect(earlier(state)).toEqual([SONG, OTHER_SONG]);
  });

  test("is undone as one step that brings back the count and leaves a song chosen since", () => {
    const before = live();
    const chosenSince = choose(reset(before), OTHER_SONG);
    const restored = undo(chosenSince);
    expect(counted(restored)).toEqual([SONG, OTHER_SONG]);
    expect(earlier(restored)).toEqual([]);
    expect(restored.snapshot.session.performance).toBe(chosenSince.snapshot.session.performance);
    expect(restored.snapshot.session.queue).toEqual(before.snapshot.session.queue);
    expect(describeQueueChange(chosenSince.snapshot, restored.snapshot, { type: "undo" }, chosenSince.history.at(-1)))
      .toBe("Performance count reset undone.");
  });

  test("keeps the Undo order with the turns before and after it", () => {
    const first = perform(session("ada", "bea"), SONG);
    const second = perform(reset(first), OTHER_SONG);
    const afterSecond = undo(second);
    expect([counted(afterSecond), earlier(afterSecond)]).toEqual([[], [SONG]]);
    const afterReset = undo(afterSecond);
    expect([counted(afterReset), earlier(afterReset)]).toEqual([[SONG], []]);
    const afterFirst = undo(afterReset);
    expect([counted(afterFirst), earlier(afterFirst)]).toEqual([[], []]);
  });

  test("is separate from Clear queue, which keeps the count", () => {
    const cleared = run(live(), { type: "clear-queue" });
    expect(counted(cleared)).toEqual([SONG, OTHER_SONG]);
    const after = reset(cleared);
    expect(after.snapshot.session.queue).toEqual({ active: [], held: [] });
    expect(earlier(after)).toEqual([SONG, OTHER_SONG]);
  });

  test("still counts as session history, so replacing the session says it is discarded", () => {
    const state = reset(run(perform(session("ada"), SONG), { type: "clear-queue" }));
    expect(hasPerformanceData(state.snapshot)).toBe(true);
  });

  test("a deleted custom song leaves both lists", () => {
    let state: State = session("ada", "bea");
    state = step(updateCatalog(state.snapshot, state.history, { type: "add-saga", id: "mine", musicalId: EPIC_MUSICAL_ID, title: "Mine" }));
    state = step(updateCatalog(state.snapshot, state.history, {
      type: "save-song", id: "mine:one", sagaId: "mine", title: "One", roles: [{ id: "mine:role", name: "Narrator" }],
    }));
    state = perform(reset(perform(perform(state, "mine:one"), SONG)), "mine:one");
    state = step(updateCatalog(state.snapshot, state.history, { type: "delete", kind: "song", id: "mine:one" }));
    expect([counted(state), earlier(state)]).toEqual([[], [SONG]]);
  });
});

describe("a reset in saved and shared data", () => {
  test("survives a reload and a full backup", async () => {
    const after = perform(reset(live()), OTHER_SONG);
    expect(decodeBackup(encodeBackup(after.snapshot))).toEqual(after.snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, after);
    expect(await loadWorkspace(name)).toMatchObject({ snapshot: after.snapshot });
  });

  test("schema 9 data opens with every completed song still counted, and may not carry the new list", () => {
    const { snapshot } = live();
    const schema9 = {
      ...snapshot, version: 9, session: { ...legacySession(snapshot.session), version: 3 },
      durable: { ...snapshot.durable, version: 9 },
    };
    expect(decodeSnapshot(schema9)).toEqual(snapshot);
    expect(decodeBackup(JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: schema9 }))).toEqual(snapshot);
    expect(() => decodeSnapshot({ ...schema9, session: { ...schema9.session, earlierPerformedSongIds: [] } })).toThrow(/missing session/);
  });

  test("schema 10 data without a usable list of earlier songs is refused", () => {
    const { snapshot } = live();
    for (const bad of [undefined, "none", [""], [1]]) {
      expect(() => decodeSnapshot({ ...snapshot, session: { ...snapshot.session, earlierPerformedSongIds: bad } })).toThrow(/malformed/);
    }
  });

  test("a session file and link carry only the counted songs, in the same format as before", async () => {
    const after = perform(reset(live()), OTHER_SONG);
    const handoff = createHandoff(after.snapshot, new Date("2026-12-28T10:00:00.000Z"));
    expect(handoff.version).toBe(2);
    expect(handoff.performedSongIds).toEqual([OTHER_SONG]);
    expect(handoff).not.toHaveProperty("earlierPerformedSongIds");
    const fromFile = decodeSessionFile(encodeSessionFile(handoff));
    const link = await encodeSessionLink("https://example.test/Rhapsode/", handoff);
    const fromLink = await decodeSessionFragment(sessionFragment(new URL(link!).hash)!);
    for (const received of [fromFile, fromLink]) {
      const imported = applyHandoff(emptySnapshot(), received, {}, () => crypto.randomUUID());
      if (imported.kind !== "ready") throw new Error(imported.kind);
      expect(imported.change.snapshot.session.performedSongIds).toEqual([OTHER_SONG]);
      expect(imported.change.snapshot.session.earlierPerformedSongIds).toEqual([]);
    }
  });
});
