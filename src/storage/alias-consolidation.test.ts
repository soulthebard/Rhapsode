/**
 * The alias consolidation needs no new schema version: a nickname saved by an earlier build is read into the aliases, and what
 * is written has no nickname unless one is waiting for the manager's decision. Every way data comes in is covered.
 */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { displayName } from "../domain/directory";
import { emptySnapshot } from "../domain/model";
import type { Singer, Snapshot } from "../domain/model";
import { addToSession } from "../domain/session-actions";
import { legacySession } from "./legacy-fixtures";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace } from "./workspace";

/** What a build with a separate nickname saved: the nickname beside the aliases, and nothing folded. */
function legacy(): Snapshot {
  const added = addToSession(emptySnapshot(), [], [
    { entryId: "e1", newSingerId: "s1", username: "athena_fan" },
    { entryId: "e2", newSingerId: "s2", username: "captain_p" },
    { entryId: "e3", newSingerId: "s3", username: "plain_person" },
    { entryId: "e4", newSingerId: "s4", username: "clash_one" },
  ]);
  if (!added.change) throw new Error(added.message);
  const { snapshot } = added.change;
  const by: Record<string, Partial<Singer>> = {
    s1: { nickname: "Athena" },
    s2: { aliases: ["captain pancakes", "cap"], displayAlias: "cap", nickname: "Captain Pancakes" },
    s4: { nickname: "plain_person" },
  };
  return { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((record) => ({ ...record, ...by[record.id] })) } };
}

const directoryOf = (snapshot: Snapshot) => Object.fromEntries(snapshot.durable.directory.map((record) => [record.id, record]));

describe("reading data saved with a separate nickname", () => {
  test("the nickname joins the aliases, the preferred name is untouched, and a cross-singer conflict is kept", () => {
    const read = decodeSnapshot(JSON.parse(JSON.stringify(legacy())));
    const saved = directoryOf(read);
    expect(saved.s1).toEqual({ id: "s1", username: "athena_fan", aliases: ["Athena"] });
    expect(saved.s2).toMatchObject({ aliases: ["Captain Pancakes", "cap"], displayAlias: "cap" });
    expect(saved.s2).not.toHaveProperty("nickname");
    // "plain_person" is another singer's username: it stays a nickname until the manager decides.
    expect(saved.s4).toEqual({ id: "s4", username: "clash_one", nickname: "plain_person" });
    // Nobody's shown name changed by being read.
    expect(read.durable.directory.map(displayName)).toEqual(["athena_fan", "cap", "plain_person", "clash_one"]);
    // The queue, Now Playing and Holding are exactly as they were.
    expect(read.session).toEqual(legacy().session);
  });

  test("a backup file round-trips, and restoring an old one gives the same result as opening old data", () => {
    const old = legacy();
    const restored = decodeBackup(JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: old }));
    expect(restored).toEqual(decodeSnapshot(JSON.parse(JSON.stringify(old))));
    // What is written now has no folded nickname, and reads back unchanged.
    const written = encodeBackup(restored);
    expect(written).not.toContain("Athena\"}");
    expect((JSON.parse(written) as { snapshot: { durable: { directory: Singer[] } } }).snapshot.durable.directory.filter((record) => "nickname" in record))
      .toEqual([{ id: "s4", username: "clash_one", nickname: "plain_person" }]);
    expect(decodeBackup(written)).toEqual(restored);
  });

  test("storage reads it the same way, and what is saved next reads back unchanged", async () => {
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot: legacy(), history: [] });
    const loaded = (await loadWorkspace(name)) as unknown as { snapshot: Snapshot };
    expect(loaded.snapshot).toEqual(decodeSnapshot(JSON.parse(JSON.stringify(legacy()))));
    const again = crypto.randomUUID();
    await commitWorkspace(again, undefined, { snapshot: loaded.snapshot, history: [] });
    expect(((await loadWorkspace(again)) as unknown as { snapshot: Snapshot }).snapshot).toEqual(loaded.snapshot);
  });

  test("earlier schema versions that had a nickname fold the same way", () => {
    const v7 = JSON.parse(JSON.stringify(legacy())) as { version: number; session: { version: number; performance?: unknown; earlierPerformedSongIds: string[] }; durable: Record<string, unknown> };
    // Version 5 had neither a performance nor a preferred name.
    const directory = (v7.durable.directory as Singer[]).map(({ displayAlias: _shown, ...record }) => record);
    const v5 = { ...v7, version: 5, session: { ...legacySession(v7.session), version: 1, performance: { mode: "unspecified" } },
      durable: { ...v7.durable, version: 5, directory, catalog: [], settings: { readinessDurationMs: 120_000, wheelSound: false, theme: { mode: "adaptive" }, discordExport: {} } } };
    const read = directoryOf(decodeSnapshot(v5));
    expect(read.s1).toEqual({ id: "s1", username: "athena_fan", aliases: ["Athena"] });
    expect(read.s4).toMatchObject({ nickname: "plain_person" });
  });
});
