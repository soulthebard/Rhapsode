import { describe, expect, test } from "vitest";
import { describeQueueChange } from "./queue-feedback";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import type { UndoEntry } from "./queue";
import { addToSession, chooseSong, commitCast, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";

const FSA = "epic:song:full-speed-ahead";
type State = { snapshot: Snapshot; history: readonly UndoEntry[] };

function step(_from: State, result: SessionResult): State {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

function queueOf(...names: string[]): State {
  const base = { snapshot: emptySnapshot(), history: [] as readonly UndoEntry[] };
  return step(base, addToSession(base.snapshot, [], names.map((username) => ({ entryId: `e-${username}`, newSingerId: username, username }))));
}

const run = (state: State, command: Parameters<typeof updateQueue>[2]) => step(state, updateQueue(state.snapshot, state.history, command));
const mark = (state: State, name: string) => run(state, { type: "mark-final", entryId: `e-${name}` });
const active = (state: State) => state.snapshot.session.queue.active.map(({ singerId }) => singerId);
const held = (state: State) => state.snapshot.session.queue.held.map(({ singerId }) => singerId);
const marked = (state: State) => [...state.snapshot.session.queue.active, ...state.snapshot.session.queue.held]
  .filter(({ finalTurn }) => finalTurn).map(({ singerId }) => singerId);

describe("marking singers", () => {
  test("any number of current, waiting, and held singers can be marked, and each mark can be cancelled", () => {
    let state = queueOf("ann", "bob", "cat", "dan");
    state = run(state, { type: "hold", entryId: "e-dan" });
    for (const name of ["ann", "cat", "dan"]) state = mark(state, name);
    expect(marked(state).sort()).toEqual(["ann", "cat", "dan"]);
    state = run(state, { type: "clear-final", entryId: "e-cat" });
    expect(marked(state).sort()).toEqual(["ann", "dan"]);
  });

  test("marking changes nothing else: order, holding, casting, and the song stay as they were", () => {
    let state = queueOf("ann", "bob", "cat");
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, { roles: [{ characterId: "epic:char:polites", singerIds: ["bob"] }], customRoles: [] }, []));
    const before = state.snapshot.session;
    state = mark(mark(state, "ann"), "bob");
    expect(active(state)).toEqual(["ann", "bob", "cat"]);
    expect(state.snapshot.session.performance).toBe(before.performance);
    expect(state.snapshot.session.performedSongIds).toBe(before.performedSongIds);
  });

  test("repeating a mark or cancelling one that is not set changes nothing and adds no undo step", () => {
    const state = mark(queueOf("ann", "bob"), "bob");
    const again = updateQueue(state.snapshot, state.history, { type: "mark-final", entryId: "e-bob" });
    expect(again.change).toBeUndefined();
    expect(updateQueue(state.snapshot, state.history, { type: "clear-final", entryId: "e-ann" }).change).toBeUndefined();
    expect(updateQueue(state.snapshot, state.history, { type: "mark-final", entryId: "e-zzz" }).change).toBeUndefined();
  });

  test("the mark survives reordering, skipping, holding, and returning", () => {
    let state = mark(queueOf("ann", "bob", "cat", "dan"), "cat");
    state = run(state, { type: "reorder", entryId: "e-cat", index: 1 });
    state = run(state, { type: "skip", entryId: "e-cat" });
    state = run(state, { type: "hold", entryId: "e-cat" });
    expect(held(state)).toEqual(["cat"]);
    expect(marked(state)).toEqual(["cat"]);
    state = run(state, { type: "return", entryId: "e-cat", index: 1 });
    expect(marked(state)).toEqual(["cat"]);
    expect(state.snapshot.session.queue.active[1]).toEqual({ id: "e-cat", singerId: "cat", finalTurn: true });
  });

  test("marking, cancelling, and the held position are each one undo step", () => {
    let state = queueOf("ann", "bob");
    state = mark(state, "bob");
    state = run(state, { type: "clear-final", entryId: "e-bob" });
    expect(marked(state)).toEqual([]);
    state = run(state, { type: "undo" });
    expect(marked(state)).toEqual(["bob"]);
    state = run(state, { type: "undo" });
    expect(marked(state)).toEqual([]);
  });
});

describe("completing the turn of a marked singer", () => {
  test("is refused without a decision, and nothing changes", () => {
    const state = mark(queueOf("ann", "bob"), "ann");
    const result = updateQueue(state.snapshot, state.history, { type: "advance" });
    expect(result.change).toBeUndefined();
    expect(result.message).toMatch(/Remove & Advance or Keep & Advance/);
  });

  test("Remove & Advance removes them from the session, completes the song, and keeps the directory and the rest", () => {
    let state = queueOf("ann", "bob", "cat");
    state = run(state, { type: "hold", entryId: "e-cat" });
    state = mark(mark(state, "ann"), "bob");
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    const directory = state.snapshot.durable.directory;
    state = run(state, { type: "advance", decision: "remove" });
    expect(active(state)).toEqual(["bob"]);
    expect(held(state)).toEqual(["cat"]);
    expect(marked(state)).toEqual(["bob"]);
    expect(state.snapshot.durable.directory).toBe(directory);
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
  });

  test("Keep & Advance rotates them to the bottom, clears only their mark, and completes the song", () => {
    let state = mark(mark(queueOf("ann", "bob", "cat"), "ann"), "cat");
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = run(state, { type: "advance", decision: "keep" });
    expect(active(state)).toEqual(["bob", "cat", "ann"]);
    expect(marked(state)).toEqual(["cat"]);
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
  });

  test("a decision is ignored for a singer who is not marked, so a stale choice cannot remove anyone", () => {
    let state = queueOf("ann", "bob");
    state = run(state, { type: "advance", decision: "remove" });
    expect(active(state)).toEqual(["bob", "ann"]);
  });

  test("with one singer, removal empties the active queue and a kept singer stays, even without a song", () => {
    const single = mark(queueOf("solo"), "solo");
    const removed = run(single, { type: "advance", decision: "remove" });
    expect(active(removed)).toEqual([]);
    expect(removed.snapshot.durable.directory.map(({ id }) => id)).toEqual(["solo"]);
    const kept = run(single, { type: "advance", decision: "keep" });
    expect(active(kept)).toEqual(["solo"]);
    expect(marked(kept)).toEqual([]);
    expect(updateQueue(single.snapshot, single.history, { type: "advance" }).change).toBeUndefined();
  });

  test("a single singer with a song and a mark records the song under either decision", () => {
    for (const decision of ["remove", "keep"] as const) {
      let state = mark(queueOf("solo"), "solo");
      state = step(state, chooseSong(state.snapshot, state.history, FSA));
      state = run(state, { type: "advance", decision });
      expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
      expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
    }
  });

  test("Skip, Hold, and Boot are not completed turns: a marked singer is not removed by Skip or Hold", () => {
    let state = mark(queueOf("ann", "bob", "cat"), "ann");
    state = run(state, { type: "skip", entryId: "e-ann" });
    expect(active(state)).toEqual(["bob", "cat", "ann"]);
    expect(marked(state)).toEqual(["ann"]);
    state = run(state, { type: "hold", entryId: "e-ann" });
    expect(held(state)).toEqual(["ann"]);
    expect(marked(state)).toEqual(["ann"]);
    expect(state.snapshot.session.performedSongIds).toEqual([]);
  });

  test("Undo of a removal restores the singer, their mark, the song and cast, and the history", () => {
    let state = queueOf("ann", "bob");
    state = mark(state, "ann");
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, { roles: [{ characterId: "epic:char:polites", singerIds: ["bob"] }], customRoles: [{ id: "x", name: "Extra", singerIds: ["ann"] }] }, []));
    const before = state.snapshot.session;
    state = run(state, { type: "advance", decision: "remove" });
    expect(active(state)).toEqual(["bob"]);
    state = run(state, { type: "undo" });
    expect(state.snapshot.session).toEqual(before);
    expect(marked(state)).toEqual(["ann"]);
  });

  test("Undo of the removal of the only singer, and of Keep & Advance, restores them", () => {
    let state = mark(queueOf("solo"), "solo");
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    const before = state.snapshot.session;
    for (const decision of ["remove", "keep"] as const) {
      const next = run(state, { type: "advance", decision });
      expect(run(next, { type: "undo" }).snapshot.session).toEqual(before);
    }
    const duo = mark(queueOf("ann", "bob"), "ann");
    const kept = run(duo, { type: "advance", decision: "keep" });
    expect(run(kept, { type: "undo" }).snapshot.session.queue).toEqual(duo.snapshot.session.queue);
  });
});

describe("what the manager is told", () => {
  test("names the outcome of each decision", () => {
    const duo = mark(queueOf("ann", "bob"), "ann");
    const text = (decision: "remove" | "keep", state: State = duo) => {
      const after = run(state, { type: "advance", decision });
      return describeQueueChange(state.snapshot, after.snapshot, { type: "advance", decision });
    };
    expect(text("remove")).toBe("ann finished their final turn and was removed from this session. bob is now playing.");
    expect(text("keep")).toMatch(/removal mark was cleared and they moved to the bottom/);
    const solo = mark(queueOf("solo"), "solo");
    expect(text("remove", solo)).toMatch(/The queue is now empty/);
    expect(text("keep", solo)).toMatch(/stay Now Playing/);
    expect(describeQueueChange(duo.snapshot, duo.snapshot, { type: "mark-final", entryId: "e-ann" })).toMatch(/removed from this session after their turn/);
  });
});

describe("merging singers who are marked", () => {
  test("keeps the mark on the entry that remains, whichever of the two was marked", async () => {
    const { changeDirectory } = await import("./directory");
    for (const marked of ["ann", "bob"]) {
      let state = queueOf("ann", "bob", "cat");
      state = mark(state, marked);
      const merged = changeDirectory(state.snapshot, state.history, { type: "merge", sourceId: "ann", targetId: "bob" });
      if (merged.kind !== "changed") throw new Error(merged.message);
      const entries = merged.snapshot.session.queue.active;
      expect(entries.map(({ singerId }) => singerId)).toEqual(["bob", "cat"]);
      expect(entries[0]?.finalTurn).toBe(true);
      expect(entries[1]?.finalTurn).toBeUndefined();
    }
  });

  test("does not mark anyone when neither was marked, and a mark elsewhere stays put", async () => {
    const { changeDirectory } = await import("./directory");
    const state = mark(queueOf("ann", "bob", "cat"), "cat");
    const merged = changeDirectory(state.snapshot, state.history, { type: "merge", sourceId: "ann", targetId: "bob" });
    if (merged.kind !== "changed") throw new Error(merged.message);
    expect(merged.snapshot.session.queue.active.map((entry) => [entry.singerId, entry.finalTurn === true])).toEqual([["bob", false], ["cat", true]]);
  });
});
