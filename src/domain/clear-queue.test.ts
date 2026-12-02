/** Clear Queue (Phase 6.1): everyone leaves the session's rotation in one change, and nothing else is touched. */
import { describe, expect, test } from "vitest";
import { changeDirectory } from "./directory";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import type { CastEdit } from "./performance";
import { readinessOwner } from "./readiness";
import { applyQueueCommand, beginQueue, withUndoEntry } from "./queue";
import type { UndoEntry } from "./queue";
import { describeQueueChange } from "./queue-feedback";
import { addToSession, chooseSong, commitCast, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";

const FSA = "epic:song:full-speed-ahead";
const MONSTER = "epic:song:monster";
const ID_A = "998800112233445566";

type State = { snapshot: Snapshot; history: readonly UndoEntry[] };

function step(result: SessionResult): State {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

/** alpha (with a Discord ID) is Now Playing, then beta, gamma and delta wait. */
function start(names = ["alpha", "beta", "gamma", "delta"]): State {
  return step(addToSession(emptySnapshot(), [], names.map((username, index) => ({
    entryId: `e-${username}`, newSingerId: username, username, ...(index === 0 ? { discordUserId: ID_A } : {}),
  }))));
}

const run = (state: State, command: Parameters<typeof updateQueue>[2]) => step(updateQueue(state.snapshot, state.history, command));
const cast = (roles: Record<string, string[]>): CastEdit => ({
  roles: Object.entries(roles).map(([characterId, singerIds]) => ({ characterId, singerIds })), customRoles: [],
});
const clear = (state: State) => updateQueue(state.snapshot, state.history, { type: "clear-queue" });

describe("clearing the queue", () => {
  test("removes Now Playing, the waiting list and Holding together, as one change", () => {
    let state = start(["alpha", "beta", "gamma", "delta", "epsilon"]);
    state = run(state, { type: "hold", entryId: "e-delta" });
    state = run(state, { type: "hold", entryId: "e-epsilon" });
    expect(state.snapshot.session.queue.held).toHaveLength(2);

    const cleared = step(clear(state));
    expect(cleared.snapshot.session.queue).toEqual({ active: [], held: [] });
    // One undo step for the whole operation, not one per singer.
    expect(cleared.history).toHaveLength(state.history.length + 1);
  });

  test("clears a queue that holds only held singers, and one with a single singer", () => {
    let state = start(["alpha"]);
    state = run(state, { type: "hold", entryId: "e-alpha" });
    expect(state.snapshot.session.queue).toMatchObject({ active: [], held: [{ singerId: "alpha" }] });
    expect(step(clear(state)).snapshot.session.queue).toEqual({ active: [], held: [] });
    expect(step(clear(start(["solo"]))).snapshot.session.queue).toEqual({ active: [], held: [] });
  });

  test("needs no decision for a singer marked for removal after their turn", () => {
    let state = start();
    state = run(state, { type: "mark-final", entryId: "e-alpha" });
    state = run(state, { type: "mark-final", entryId: "e-gamma" });
    expect(step(clear(state)).snapshot.session.queue).toEqual({ active: [], held: [] });
  });

  test("does nothing on an empty queue: no change, no undo step", () => {
    const empty = { snapshot: emptySnapshot(), history: [] as readonly UndoEntry[] };
    const result = clear(empty);
    expect(result.change).toBeUndefined();
    expect(applyQueueCommand(beginQueue(), { type: "clear-queue" }).kind).toBe("unchanged");
  });

  test("keeps the whole directory, aliases and Discord IDs, and every durable record", () => {
    const state = start();
    const before = state.snapshot;
    const after = step(clear(state)).snapshot;
    expect(after.durable).toEqual(before.durable);
    expect(after.durable.directory).toHaveLength(4);
    expect(after.durable.directory.find(({ username }) => username === "alpha")?.discordUserId).toBe(ID_A);
  });

  test("keeps a singer's aliases, and the same record matches again when they rejoin", () => {
    const added = step(addToSession(emptySnapshot(), [], [
      { entryId: "e1", newSingerId: "s1", username: "marrow.lark", alias: "Lark" },
    ]));
    const after = step(clear(added)).snapshot;
    expect(after.durable.directory).toEqual(added.snapshot.durable.directory);
    expect(after.durable.directory[0]?.aliases).toEqual(["lark"]);
    // They can be added again, matching the same record, once the queue is clear.
    const again = step(addToSession(after, [], [{ entryId: "e2", newSingerId: "s2", username: "marrow.lark" }]));
    expect(again.snapshot.durable.directory).toHaveLength(1);
    expect(again.snapshot.session.queue.active[0]?.singerId).toBe("s1");
  });

  test("leaves the performance history and the rest of the undo history alone", () => {
    let state = start();
    state = run(state, { type: "advance" });
    state = step(chooseSong(state.snapshot, state.history, FSA));
    state = run(state, { type: "advance" });
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
    const earlier = state.history;

    const cleared = step(clear(state));
    expect(cleared.snapshot.session.performedSongIds).toEqual([FSA]);
    // Not New Session: earlier undo steps remain, with the clear on top.
    expect(cleared.history.slice(0, -1).map(({ queue }) => queue)).toEqual(earlier.map(({ queue }) => queue));
    expect(cleared.snapshot.session.version).toBe(state.snapshot.session.version);
  });
});

describe("clearing the performance with the queue", () => {
  test("clears a solo song, and Undo brings it back with the completed songs unchanged", () => {
    let state = start();
    state = step(chooseSong(state.snapshot, state.history, FSA));
    state = run(state, { type: "advance" });
    state = step(chooseSong(state.snapshot, state.history, MONSTER));
    const performed = state.snapshot.session.performedSongIds;
    const before = state.snapshot.session;

    const cleared = step(clear(state));
    expect(cleared.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(cleared.snapshot.session.performedSongIds).toEqual(performed);

    const undone = run(cleared, { type: "undo" });
    expect(undone.snapshot.session).toEqual(before);
  });

  test("clears an active group performance with its cast and performance-specific roles, and Undo restores them", () => {
    let state = start();
    state = step(chooseSong(state.snapshot, state.history, FSA));
    state = step(commitCast(state.snapshot, state.history, {
      ...cast({ "epic:char:odysseus": ["alpha"], "epic:char:soldiers": ["beta", "gamma"] }),
      customRoles: [{ id: "c1", name: "Narrator", singerIds: ["delta"] }],
    }, []));
    expect(state.snapshot.session.performance.mode).toBe("group");
    const before = state.snapshot.session;

    const cleared = step(clear(state));
    expect(cleared.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(cleared.snapshot.session.queue).toEqual({ active: [], held: [] });

    const undone = run(cleared, { type: "undo" });
    expect(undone.snapshot.session).toEqual(before);
    expect(undone.snapshot.session.performance).toMatchObject({ mode: "group", customRoles: [{ name: "Narrator" }] });
  });

  test("clears a song kept while only held singers remain", () => {
    let state = start(["alpha"]);
    state = step(chooseSong(state.snapshot, state.history, FSA));
    state = run(state, { type: "hold", entryId: "e-alpha" });
    const cleared = step(clear(state));
    expect(cleared.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(run(cleared, { type: "undo" }).snapshot.session).toEqual(state.snapshot.session);
  });
});

describe("undoing a clear", () => {
  test("restores Now Playing, the waiting order, Holding, held positions and removal marks exactly", () => {
    let state = start(["alpha", "beta", "gamma", "delta", "epsilon"]);
    state = run(state, { type: "hold", entryId: "e-gamma" });
    state = run(state, { type: "mark-final", entryId: "e-beta" });
    state = run(state, { type: "skip", entryId: "e-alpha" });
    const before = state.snapshot.session.queue;

    const restored = run(step(clear(state)), { type: "undo" });
    expect(restored.snapshot.session.queue).toEqual(before);
    expect(restored.history).toEqual(state.history);
  });

  test("is one step: a second undo reaches what came before the clear", () => {
    let state = start();
    state = run(state, { type: "advance" });
    const afterAdvance = state.snapshot.session.queue;
    state = run(state, { type: "skip", entryId: state.snapshot.session.queue.active[1]!.id });
    const cleared = step(clear(state));
    const once = run(cleared, { type: "undo" });
    expect(once.snapshot.session.queue).toEqual(state.snapshot.session.queue);
    expect(run(once, { type: "undo" }).snapshot.session.queue).not.toEqual(state.snapshot.session.queue);
    expect(afterAdvance).not.toEqual({ active: [], held: [] });
  });

  test("follows the directory's own rules: a singer deleted after the clear is not brought back, and neither is their cast place", () => {
    let state = start();
    state = step(chooseSong(state.snapshot, state.history, FSA));
    state = step(commitCast(state.snapshot, state.history, cast({ "epic:char:odysseus": ["alpha"], "epic:char:soldiers": ["beta", "gamma"] }), []));
    const cleared = step(clear(state));
    const deleted = changeDirectory(cleared.snapshot, cleared.history, { type: "delete", id: "beta" });
    if (deleted.kind !== "changed") throw new Error("the directory refused the delete");
    const undone = run({ snapshot: deleted.snapshot, history: deleted.history }, { type: "undo" });
    expect(undone.snapshot.session.queue.active.map(({ singerId }) => singerId)).toEqual(["alpha", "gamma", "delta"]);
    const performance = undone.snapshot.session.performance;
    expect(performance.mode === "unspecified" ? [] : performance.cast.flatMap(({ singerIds }) => singerIds)).toEqual(["alpha", "gamma"]);
    expect(undone.snapshot.durable.directory.map(({ id }) => id)).not.toContain("beta");
  });

  test("keeps the oldest steps within the existing 50-step limit", () => {
    let history: readonly UndoEntry[] = [];
    for (let index = 0; index < 50; index += 1) history = withUndoEntry(history, { queue: { active: [], held: [] } });
    const state = { ...start(), history };
    expect(step(clear(state)).history).toHaveLength(50);
  });
});

describe("what the manager is told, and the timer", () => {
  test("names how many singers were removed and says the directory is kept", () => {
    const state = start();
    const cleared = step(clear(state));
    const message = describeQueueChange(state.snapshot, cleared.snapshot, { type: "clear-queue" });
    expect(message).toBe("Queue cleared. 4 singers were removed from this session. The singer directory is kept.");
    const one = start(["only"]);
    expect(describeQueueChange(one.snapshot, step(clear(one)).snapshot, { type: "clear-queue" }))
      .toBe("Queue cleared. 1 singer was removed from this session. The singer directory is kept.");
  });

  test("leaves no one Now Playing, so the readiness timer has no owner to count for", () => {
    const state = start();
    expect(readinessOwner(state.snapshot.session.queue.active[0])).not.toBe("");
    expect(readinessOwner(step(clear(state)).snapshot.session.queue.active[0])).toBe("");
  });
});
