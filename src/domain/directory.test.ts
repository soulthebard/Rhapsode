import { expect, test } from "vitest";
import { changeDirectory } from "./directory";
import { searchDirectory } from "./identity";
import { emptySnapshot } from "./model";
import { addToSession, placeBefore, updateQueue } from "./session-actions";
import type { SessionChange, SessionResult } from "./session-actions";

const ID_A = "998800112233445566";
const ID_B = "998800112233445567";

function changed(result: SessionResult): SessionChange {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

function filled() {
  return changed(addToSession(emptySnapshot(), [], [
    { entryId: "entry-a", newSingerId: "a", username: "alpha" },
    { entryId: "entry-b", newSingerId: "b", username: "beta", discordUserId: ID_B },
    { entryId: "entry-c", newSingerId: "c", username: "gamma", discordUserId: ID_A },
  ]));
}

test("edits metadata and associates a historical alias without moving the queue entry", () => {
  const { snapshot, history } = filled();
  const result = changeDirectory(snapshot, history, {
    type: "edit", id: "a", username: " @ALPHA_NEW ", discordUserId: " 10001 ", nickname: " Lead ",
    aliases: [" Old Name#0123 ", "@alpha", "old name#0123"],
  });
  if (result.kind !== "changed") throw new Error(result.message);
  expect(result.snapshot.session).toBe(snapshot.session);
  expect(result.snapshot.durable.directory[0]).toEqual({
    id: "a", username: "alpha_new", discordUserId: "10001", nickname: "Lead", aliases: ["Old Name#0123", "alpha"],
  });
  expect(searchDirectory(result.snapshot.durable.directory, "@old n")).toHaveLength(1);
  expect(searchDirectory(result.snapshot.durable.directory, "10001")).toHaveLength(1);
});

test("a legacy alias joins the existing record and an unknown legacy handle asks for a current username", () => {
  const { snapshot } = filled();
  const withAlias = { ...emptySnapshot(), durable: { ...snapshot.durable,
    directory: [{ id: "a", username: "alpha", aliases: ["Old Name#1234"] }],
  } };
  const added = changed(addToSession(withAlias, [], [
    { entryId: "legacy", newSingerId: "new", username: "@OLD NAME#1234" },
  ]));
  expect(added.snapshot.session.queue.active).toEqual([{ id: "legacy", singerId: "a" }]);
  expect(added.snapshot.durable.directory).toEqual(withAlias.durable.directory);
  expect(addToSession(withAlias, [], [
    { entryId: "unknown", newSingerId: "unknown", username: "Nobody#1234" },
  ])).toMatchObject({ message: expect.stringContaining("Enter a current Discord username") });
});

test("a shared alias requires explicit manager selection unless a Discord ID matches", () => {
  const source = filled().snapshot;
  const snapshot = { ...emptySnapshot(), durable: { ...source.durable, directory: source.durable.directory.map(
    (entry) => ({ ...entry, aliases: ["Shared#1234"] }),
  ) } };
  const rejected = addToSession(snapshot, [], [{ entryId: "e", newSingerId: "d", username: "shared#1234" }]);
  expect(rejected.change).toBeUndefined();
  expect(rejected.message).toMatch(/Identity conflicts with alpha; beta.+; gamma/);
  const added = changed(addToSession(snapshot, [], [
    { entryId: "e", newSingerId: "d", username: "shared#1234", discordUserId: ID_A },
    { entryId: "f", singerId: "a" },
  ]));
  expect(added.snapshot.session.queue.active.map(({ singerId }) => singerId)).toEqual(["c", "a"]);
});

test("rejects duplicate authoritative IDs and cross-account merges", () => {
  const { snapshot, history } = filled();
  const edit = changeDirectory(snapshot, history, {
    type: "edit", id: "a", username: "alpha", discordUserId: ID_B, nickname: "", aliases: [],
  });
  expect(edit).toEqual({ kind: "rejected", message: expect.stringContaining("beta") });
  const merge = changeDirectory(snapshot, history, { type: "merge", sourceId: "b", targetId: "c" });
  expect(merge).toEqual({ kind: "rejected", message: expect.stringContaining("different Discord IDs") });
});

test("merge preserves the earliest active slot, remaps casting and undo, and retains the source name as an alias", () => {
  const start = filled();
  const held = changed(updateQueue(start.snapshot, start.history, { type: "hold", entryId: "entry-b" }));
  const snapshot = { ...held.snapshot, session: { ...held.snapshot.session, performance: {
    mode: "group" as const, songId: "epic:song:monster",
    cast: [{ characterId: "epic:char:odysseus", singerIds: ["a"] }],
    customRoles: [{ id: "extra", name: "Extra", singerIds: ["a", "c"] }],
  } } };
  const result = changeDirectory(snapshot, held.history, { type: "merge", sourceId: "a", targetId: "b" });
  if (result.kind !== "changed") throw new Error(result.message);
  expect(result.snapshot.durable.directory.map(({ id }) => id)).toEqual(["b", "c"]);
  expect(result.snapshot.durable.directory[0]).toMatchObject({ username: "beta", discordUserId: ID_B, aliases: ["alpha"] });
  expect(result.snapshot.session.queue).toEqual({
    active: [{ id: "entry-a", singerId: "b" }, { id: "entry-c", singerId: "c" }], held: [],
  });
  expect(result.snapshot.session.performance).toMatchObject({
    cast: [{ singerIds: ["b"] }], customRoles: [{ singerIds: ["b", "c"] }],
  });
  for (const entry of result.history) {
    const all = [...entry.queue.active, ...entry.queue.held].map(({ singerId }) => singerId);
    expect(all).not.toContain("a");
    expect(new Set(all).size).toBe(all.length);
  }
});

test("delete clears references and undo cannot resurrect the directory record", () => {
  const start = filled();
  const booted = changed(updateQueue(start.snapshot, start.history, { type: "boot", entryId: "entry-c" }));
  const result = changeDirectory(booted.snapshot, booted.history, { type: "delete", id: "c" });
  if (result.kind !== "changed") throw new Error(result.message);
  const undone = changed(updateQueue(result.snapshot, result.history, { type: "undo" }));
  expect(undone.snapshot.session.queue.active.map(({ singerId }) => singerId)).toEqual(["a", "b"]);
  expect(undone.snapshot.durable.directory.map(({ id }) => id)).toEqual(["a", "b"]);
});

test("undo reports the conflicting singer and leaves data and history untouched", () => {
  const start = filled();
  const corrected = changed(updateQueue(start.snapshot, start.history, { type: "correct-username", entryId: "entry-a", username: "new_alpha" }));
  const added = changed(addToSession(corrected.snapshot, corrected.history, [{ entryId: "extra", newSingerId: "extra", username: "alpha" }]));
  const prior = changed(updateQueue(added.snapshot, added.history, { type: "undo" }));
  const rejected = updateQueue(prior.snapshot, prior.history, { type: "undo" });
  expect(rejected.change).toBeUndefined();
  expect(rejected.message).toContain("Identity conflicts with alpha. Review the singer directory");
  expect(prior.snapshot.durable.directory.map(({ username }) => username)).toContain("new_alpha");
  expect(prior.history).toHaveLength(2);
});

test("drop placement maps active and held moves to final indices", () => {
  const start = filled();
  expect(placeBefore(start.snapshot, "entry-a", "entry-c")).toEqual({ type: "reorder", entryId: "entry-a", index: 1 });
  expect(placeBefore(start.snapshot, "entry-a")).toEqual({ type: "reorder", entryId: "entry-a", index: 2 });
  const held = changed(updateQueue(start.snapshot, start.history, { type: "hold", entryId: "entry-c" }));
  expect(placeBefore(held.snapshot, "entry-c", "entry-a")).toEqual({ type: "return", entryId: "entry-c", index: 0 });
  expect(placeBefore(held.snapshot, "entry-c")).toEqual({ type: "return", entryId: "entry-c", index: 2 });
  expect(placeBefore(held.snapshot, "entry-c", "missing")).toBeUndefined();
});
