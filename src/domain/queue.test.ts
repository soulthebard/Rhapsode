import { describe, expect, test } from "vitest";
import { addSingers, applyQueueCommand, beginQueue } from "./queue";
import type { QueueCommand, QueueState } from "./queue";

const ID_A = "998800112233445566";
const ID_B = "998800112233445567";

function entry(id: string, username = id, discordUserId?: string) {
  return {
    entryId: id,
    newSingerId: `singer-${id}`,
    username,
    ...(discordUserId === undefined ? {} : { discordUserId }),
  };
}

function queue(...ids: string[]) {
  return addSingers(beginQueue(), ids.map((id) => entry(id))).state;
}

function order(state: QueueState) {
  return {
    active: state.queue.active.map(({ id }) => id),
    held: state.queue.held.map(({ id }) => id),
  };
}

function change(state: QueueState, command: QueueCommand) {
  const result = applyQueueCommand(state, command);
  expect(result.kind).toBe("changed");
  return result.state;
}

describe("queue operations", () => {
  test.each([{ ids: [] }, { ids: ["aa"] }])("advance leaves small queues in place ($ids)", ({ ids }) => {
    const state = queue(...ids);
    const result = applyQueueCommand(state, { type: "advance" });
    expect(result.kind).toBe("unchanged");
    expect(result.state).toBe(state);
  });

  test("rotation changes current and next without touching held singers or directory", () => {
    const start = change(queue("aa", "bb", "cc", "dd"), { type: "hold", entryId: "dd" });
    const advanced = change(start, { type: "advance" });
    expect(order(advanced)).toEqual({ active: ["bb", "cc", "aa"], held: ["dd"] });
    expect(advanced.directory).toBe(start.directory);
    expect(change(advanced, { type: "undo" }).queue).toBe(start.queue);
  });

  test.each([
    ["aa", ["bb", "cc", "aa"]],
    ["bb", ["aa", "cc", "bb"]],
  ] as const)("skip %s sends only that singer to the bottom", (entryId, expected) => {
    const start = queue("aa", "bb", "cc");
    const skipped = change(start, { type: "skip", entryId });
    expect(order(skipped).active).toEqual(expected);
    expect(change(skipped, { type: "undo" }).queue).toBe(start.queue);
  });

  test("skipping the last active singer does not spend an undo step", () => {
    const start = queue("aa", "bb");
    expect(applyQueueCommand(start, { type: "skip", entryId: "bb" })).toEqual({
      kind: "unchanged", state: start,
    });
  });

  test.each([
    [0, ["aa", "cc", "dd"]],
    [1, ["cc", "aa", "dd"]],
    [2, ["cc", "dd", "aa"]],
  ] as const)("return position %i is the final active index", (index, expected) => {
    const start = queue("aa", "bb", "cc", "dd");
    const held = change(change(start, { type: "hold", entryId: "aa" }), {
      type: "hold", entryId: "bb",
    });
    expect(order(held)).toEqual({ active: ["cc", "dd"], held: ["aa", "bb"] });
    const returned = change(held, { type: "return", entryId: "aa", index });
    expect(order(returned)).toEqual({ active: expected, held: ["bb"] });
    expect(change(returned, { type: "undo" }).queue).toBe(held.queue);
  });

  test("holding the only active singer, undoing, and returning to an empty queue", () => {
    const start = queue("aa");
    const held = change(start, { type: "hold", entryId: "aa" });
    expect(order(held)).toEqual({ active: [], held: ["aa"] });
    expect(applyQueueCommand(held, { type: "advance" }).state).toBe(held);
    expect(change(held, { type: "undo" }).queue).toBe(start.queue);
    expect(order(change(held, { type: "return", entryId: "aa", index: 0 }))).toEqual(order(start));
  });

  test.each(["aa", "bb", "cc"])("boot removes %s from either list and keeps identity", (entryId) => {
    const start = change(queue("aa", "bb", "cc"), { type: "hold", entryId: "cc" });
    const booted = change(start, { type: "boot", entryId });
    const before = order(start);
    expect(order(booted)).toEqual({
      active: before.active.filter((id) => id !== entryId),
      held: before.held.filter((id) => id !== entryId),
    });
    expect(booted.directory).toBe(start.directory);
    expect(change(booted, { type: "undo" }).queue).toBe(start.queue);
  });

  test("reorder uses the final index in both directions and can be undone", () => {
    const start = queue("aa", "bb", "cc");
    const down = change(start, { type: "reorder", entryId: "aa", index: 2 });
    expect(order(down).active).toEqual(["bb", "cc", "aa"]);
    const up = change(down, { type: "reorder", entryId: "cc", index: 0 });
    expect(order(up).active).toEqual(["cc", "bb", "aa"]);
    expect(change(change(up, { type: "undo" }), { type: "undo" }).queue).toBe(start.queue);
  });

  test.each([-1, 3, 0.5, NaN, Infinity])("rejects bad placement index %s", (index) => {
    const state = change(queue("aa", "bb", "cc"), { type: "hold", entryId: "cc" });
    for (const command of [
      { type: "return", entryId: "cc", index },
      { type: "reorder", entryId: "aa", index },
    ] as const) {
      const result = applyQueueCommand(state, command);
      expect(result).toMatchObject({ kind: "rejected", issue: { code: "invalid-position" } });
      expect(result.state).toBe(state);
    }
    expect(applyQueueCommand(state, { type: "reorder", entryId: "aa", index: 2 }).kind).toBe("rejected");
  });

  test.each([
    { type: "skip", entryId: "cc" },
    { type: "hold", entryId: "cc" },
    { type: "boot", entryId: "missing" },
    { type: "reorder", entryId: "cc", index: 0 },
    { type: "return", entryId: "aa", index: 0 },
    { type: "correct-username", entryId: "missing", username: "other" },
  ] as const)("rejects stale or wrong-list action $type", (command) => {
    const state = change(queue("aa", "bb", "cc"), { type: "hold", entryId: "cc" });
    const result = applyQueueCommand(state, command);
    expect(result).toMatchObject({ kind: "rejected", issue: { code: "unknown-entry" } });
    expect(result.state).toBe(state);
  });
});

describe("directory matching and queue entry", () => {
  test("bulk add appends valid entries in order and is one undo step", () => {
    const before = queue("aa");
    const { state, rows } = addSingers(before, [
      entry("bb", " @Singer_B "),
      entry("cc", "two words"),
      entry("dd", "singer_b"),
      entry("ee"),
    ]);
    expect(rows).toEqual([
      { kind: "added", entry: { id: "bb", singerId: "singer-bb" } },
      { kind: "rejected", issue: { code: "invalid-username" } },
      { kind: "rejected", issue: { code: "already-queued", entryId: "bb" } },
      { kind: "added", entry: { id: "ee", singerId: "singer-ee" } },
    ]);
    expect(order(state).active).toEqual(["aa", "bb", "ee"]);
    expect(order(before).active).toEqual(["aa"]);
    const undone = change(state, { type: "undo" });
    expect(undone.queue).toBe(before.queue);
    expect(undone.directory.map(({ username }) => username)).toEqual(["aa", "singer_b", "ee"]);
    expect(undone.history).toEqual(before.history);
  });

  test("adding a held username reports its existing entry and does not mutate", () => {
    const before = change(queue("aa"), { type: "hold", entryId: "aa" });
    const result = addSingers(before, [entry("bb", "@AA")]);
    expect(result.rows).toEqual([{ kind: "rejected", issue: { code: "already-queued", entryId: "aa" } }]);
    expect(result.state).toBe(before);
  });

  test("an exact Discord ID is authoritative across a username change and both lists", () => {
    const { state } = addSingers(beginQueue(), [entry("aa", "old_name", ID_A)]);
    const held = change(state, { type: "hold", entryId: "aa" });
    expect(addSingers(held, [entry("bb", "new_name", ID_A)]).rows)
      .toEqual([{ kind: "rejected", issue: { code: "already-queued", entryId: "aa" } }]);
    const booted = change(held, { type: "boot", entryId: "aa" });
    const added = addSingers(booted, [entry("bb", "new_name", ID_A)]).state;
    expect(added.queue.active).toEqual([{ id: "bb", singerId: "singer-aa" }]);
    expect(added.directory).toEqual(state.directory);
  });

  test("distinct Discord IDs remain distinct even when usernames match", () => {
    const { state } = addSingers(beginQueue(), [
      entry("aa", "shared", ID_A),
      entry("bb", "shared", ID_B),
    ]);
    expect(order(state).active).toEqual(["aa", "bb"]);
    expect(state.directory.map(({ discordUserId }) => discordUserId)).toEqual([ID_A, ID_B]);
    expect(addSingers(state, [entry("cc", "shared")]).rows).toEqual([{
      kind: "rejected", issue: { code: "identity-conflict", singerIds: ["singer-aa", "singer-bb"] },
    }]);
    const removed = change(state, { type: "boot", entryId: "aa" });
    expect(addSingers(removed, [{ entryId: "dd", singerId: "singer-aa" }]).state.queue.active)
      .toEqual([{ id: "bb", singerId: "singer-bb" }, { id: "dd", singerId: "singer-aa" }]);
  });

  test("entering an ID for a sole username-only match requires review", () => {
    const state = queue("aa");
    const result = addSingers(state, [entry("bb", "aa", ID_A)]);
    expect(result.rows).toEqual([{
      kind: "rejected", issue: { code: "identity-conflict", singerIds: ["singer-aa"] },
    }]);
    expect(result.state).toBe(state);
  });

  test.each(["123e12", "00012", "-3", "123456789012345678901"])("rejects malformed Discord ID %s", (id) => {
    const result = addSingers(beginQueue(), [entry("aa", "singer", id)]);
    expect(result.rows).toEqual([{ kind: "rejected", issue: { code: "invalid-discord-id" } }]);
  });

  test("rejects reused internal IDs and references to missing singers", () => {
    const state = queue("aa");
    expect(addSingers(state, [
      entry("aa", "different"),
      { ...entry("bb", "different"), newSingerId: "singer-aa" },
      { entryId: "cc", singerId: "missing" },
      entry("", "different"),
    ]).rows.map((row) => row.kind === "rejected" && row.issue.code)).toEqual([
      "duplicate-entry-id", "duplicate-singer-id", "unknown-singer", "invalid-internal-id",
    ]);
  });
});

describe("username correction and undo", () => {
  test.each(["aa", "bb", "cc"])("correcting %s preserves position, IDs, and other fields", (entryId) => {
    const filled = addSingers(beginQueue(), [
      entry("aa", "aa", ID_A),
      entry("bb", "bb", ID_B),
      entry("cc"),
    ]).state;
    const start = change(filled, { type: "hold", entryId: "cc" });
    const original = start.directory.find(({ id }) => id === `singer-${entryId}`);
    const corrected = change(start, { type: "correct-username", entryId, username: " @Corrected " });
    expect(corrected.queue).toBe(start.queue);
    expect(corrected.directory.find(({ id }) => id === original?.id)).toEqual({
      ...original, username: "corrected",
    });
    expect(change(corrected, { type: "undo" }).directory).toEqual(start.directory);
  });

  test("rejects corrections that collide or are invalid and ignores same-name corrections", () => {
    const state = queue("aa", "bb");
    for (const [username, code] of [["BB", "identity-conflict"], ["b..b", "invalid-username"]] as const) {
      const result = applyQueueCommand(state, { type: "correct-username", entryId: "aa", username });
      expect(result).toMatchObject({ kind: "rejected", issue: { code } });
      expect(result.state).toBe(state);
    }
    expect(applyQueueCommand(state, { type: "correct-username", entryId: "aa", username: " @AA " }))
      .toEqual({ kind: "unchanged", state });
  });

  test("an undo conflict preserves both directory records and the history", () => {
    const renamed = change(queue("aa"), { type: "correct-username", entryId: "aa", username: "new" });
    const added = addSingers(renamed, [entry("bb", "aa")]).state;
    const afterUndoAdd = change(added, { type: "undo" });
    const result = applyQueueCommand(afterUndoAdd, { type: "undo" });
    expect(result).toMatchObject({
      kind: "rejected", issue: { code: "identity-conflict", singerIds: ["singer-bb"] },
    });
    expect(result.state).toBe(afterUndoAdd);
    expect(result.state.directory.map(({ username }) => username)).toEqual(["new", "aa"]);
  });

  test("a fresh queue runtime has no undo history even when seeded from an earlier session", () => {
    const original = queue("aa", "bb");
    const reloaded = beginQueue(original.queue, original.directory);
    expect(applyQueueCommand(reloaded, { type: "undo" })).toEqual({ kind: "unchanged", state: reloaded });
  });

  test("undo history retains the latest 50 actions", () => {
    let state = queue("aa", "bb");
    for (let i = 0; i < 51; i += 1) state = change(state, { type: "advance" });
    expect(state.history).toHaveLength(50);
    for (let i = 0; i < 50; i += 1) state = change(state, { type: "undo" });
    expect(state.history).toHaveLength(0);
    expect(order(state).active).toEqual(["bb", "aa"]);
  });
});
