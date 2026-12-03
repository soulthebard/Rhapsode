/** Phase 8A: nicknames keep their capitalization and their default display name through every way data is saved and read. */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { displayName } from "../domain/directory";
import { emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { addToSession } from "../domain/session-actions";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace } from "./workspace";

function withSingers(): Snapshot {
  const result = addToSession(emptySnapshot(), [], [
    { entryId: "e1", newSingerId: "s1", username: "athena_fan", alias: "Athena" },
    { entryId: "e2", newSingerId: "s2", username: "captain_p", alias: "Captain Pancakes" },
    { entryId: "e3", newSingerId: "s3", username: "plain_person" },
  ]);
  if (!result.change) throw new Error(result.message);
  return result.change.snapshot;
}

describe("nicknames through persistence", () => {
  test("capitalization and the default display name survive a backup and a reload from storage", async () => {
    const snapshot = withSingers();
    const directory = snapshot.durable.directory;
    expect(directory[0]).toMatchObject({ aliases: ["Athena"], displayAlias: "Athena" });
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot, history: [] });
    const loaded = await loadWorkspace(name);
    expect(loaded).toMatchObject({ snapshot });
    const reloaded = (loaded as unknown as { snapshot: Snapshot }).snapshot.durable.directory;
    expect(reloaded.map(displayName)).toEqual(["Athena", "Captain Pancakes", "plain_person"]);
  });

  test("a record saved by the build before this change still opens, unchanged, and shows what it showed", () => {
    const snapshot = withSingers();
    // The earlier build saved a username-shaped nickname in lower case, and no choice of dashboard name.
    const directory = snapshot.durable.directory.map((singer) => {
      const { displayAlias: _shown, ...rest } = singer;
      return singer.username === "athena_fan" ? { ...rest, aliases: ["athena"] } : rest;
    });
    const earlier: Snapshot = { ...snapshot, durable: { ...snapshot.durable, directory } };
    const read = decodeSnapshot(JSON.parse(JSON.stringify(earlier)));
    expect(read.durable.directory).toEqual(directory);
    expect(read.durable.directory.map(displayName)).toEqual(["athena_fan", "captain_p", "plain_person"]);
  });

  test("a mixed-case nickname that repeats another only by capitalization is refused when it is read, as before", () => {
    const snapshot = withSingers();
    const bad = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer, index) =>
      index === 0 ? { ...singer, aliases: ["Athena", "athena"], displayAlias: "Athena" } : singer) } };
    expect(() => decodeSnapshot(bad)).toThrow(/invalid values/);
  });

  test("a username must still be lower case when it is read", () => {
    const snapshot = withSingers();
    const bad = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer, index) =>
      index === 0 ? { ...singer, username: "Athena_Fan" } : singer) } };
    expect(() => decodeSnapshot(bad)).toThrow(/invalid values/);
  });
});
