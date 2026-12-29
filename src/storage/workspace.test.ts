import "fake-indexeddb/auto";
import { expect, test } from "vitest";
import { emptySession, emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { addToSession, updateQueue } from "../domain/session-actions";
import { readSnapshot, StorageConflict, writeSnapshot } from "./indexed-db";
import { legacySession, legacySettings, withMigratedTheme } from "./legacy-fixtures";
import { BACKUP_LIMIT, decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace } from "./workspace";

function fixture() {
  const result = addToSession(emptySnapshot(), [], [
    { entryId: "e1", newSingerId: "a", username: "alpha", discordUserId: "10001" },
    { entryId: "e2", newSingerId: "b", username: "beta" },
  ]);
  if (!result.change) throw new Error(result.message);
  const held = updateQueue(result.change.snapshot, result.change.history, { type: "hold", entryId: "e2" });
  if (!held.change) throw new Error(held.message);
  return held.change;
}

/** Held entries as an earlier version saved them, with no return position. */
function withoutPositions(snapshot: Snapshot) {
  return { ...snapshot.session.queue, held: snapshot.session.queue.held.map(({ heldFrom: _position, ...entry }) => entry) };
}

function legacy(version: 1 | 2 = 1) {
  const { snapshot } = fixture();
  const { discordExport: _phase3, ...settings } = legacySettings(snapshot.durable.settings);
  return {
    ...snapshot, version, session: { ...legacySession(snapshot.session), version: 1, queue: withoutPositions(snapshot) },
    durable: { ...snapshot.durable, version, catalog: [], settings },
  };
}

/** What migrating that earlier data produces: the same data, and no return positions to invent. */
function migrated(snapshot: Snapshot): Snapshot {
  return withMigratedTheme({ ...snapshot, session: { ...snapshot.session, queue: withoutPositions(snapshot) } });
}

function seedRaw(name: string, raw: unknown, databaseVersion = 1): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, databaseVersion);
    request.onupgradeneeded = () => request.result.createObjectStore("snapshots");
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction("snapshots", "readwrite");
      transaction.objectStore("snapshots").put(raw, "current");
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onabort = () => { database.close(); reject(transaction.error); };
    };
  });
}

test("commits active and held order and opens it in a new connection with fresh undo", async () => {
  const name = crypto.randomUUID();
  const initial = await loadWorkspace(name);
  expect(initial).toEqual({ kind: "ready", revision: undefined, snapshot: emptySnapshot(), history: [] });
  const change = fixture();
  const saved = await commitWorkspace(name, initial.revision, change);
  expect(saved).toMatchObject({ history: change.history });
  expect(await loadWorkspace(name)).toEqual({ kind: "ready", revision: saved.revision, snapshot: change.snapshot, history: [] });
});

test("racing writers can commit only one snapshot and stale destructive writes preserve the winner", async () => {
  const name = crypto.randomUUID();
  const change = fixture();
  const modified = { ...change.snapshot, session: emptySession() };
  const results = await Promise.allSettled([
    commitWorkspace(name, undefined, change),
    commitWorkspace(name, undefined, { snapshot: modified, history: [] }),
  ]);
  const winner = results.find((result) => result.status === "fulfilled");
  expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
  expect(results.find(({ status }) => status === "rejected")).toMatchObject({ reason: expect.any(StorageConflict) });
  const current = await loadWorkspace(name);
  expect(current.revision).toBe(winner?.value.revision);
  await expect(commitWorkspace(name, undefined, change)).rejects.toBeInstanceOf(StorageConflict);
  expect(await loadWorkspace(name)).toEqual(current);
});

test("validation and transaction failure each leave the previous snapshot intact", async () => {
  const name = crypto.randomUUID();
  const change = fixture();
  const saved = await commitWorkspace(name, undefined, change);
  const invalid = { ...change.snapshot, durable: { ...change.snapshot.durable, directory: [] } };
  await expect(commitWorkspace(name, saved.revision, { snapshot: invalid, history: [] })).rejects.toThrow(/missing singers/);
  const cannotClone = { ...change.snapshot, extra: () => {} };
  await expect(writeSnapshot(name, saved.revision, cannotClone)).rejects.toMatchObject({ name: "DataCloneError" });
  expect(await readSnapshot(name)).toEqual({ revision: saved.revision, raw: change.snapshot });
});

test("migrates the earlier raw snapshot without overwriting it until a successful write", async () => {
  const name = crypto.randomUUID();
  const old = legacy();
  await seedRaw(name, old);
  const loaded = await loadWorkspace(name);
  expect(loaded).toMatchObject({ kind: "ready", revision: null, snapshot: migrated(fixture().snapshot), history: [] });
  expect(await readSnapshot(name)).toEqual({ revision: null, raw: old });
  const saved = await commitWorkspace(name, loaded.revision, fixture());
  expect(saved.revision).toEqual(expect.any(String));
  expect(await readSnapshot(name)).toEqual({ revision: saved.revision, raw: fixture().snapshot });
});

test.each([null, { version: 99 }, { format: "rhapsode-storage", revision: "damaged" }])(
  "preserves unreadable data until a valid recovery commit (%j)", async (raw) => {
    const name = crypto.randomUUID();
    await seedRaw(name, raw);
    const recovery = await loadWorkspace(name);
    expect(recovery.kind).toBe("recovery");
    expect(await loadWorkspace(name)).toEqual(recovery);
    const saved = await commitWorkspace(name, recovery.revision, fixture());
    expect(saved).toMatchObject({ kind: "ready", snapshot: fixture().snapshot });
    await expect(commitWorkspace(name, recovery.revision, fixture())).rejects.toBeInstanceOf(StorageConflict);
  },
);

test("new session preserves directory and settings while fresh backup round-trips both versions", async () => {
  const name = crypto.randomUUID();
  const { snapshot } = fixture();
  const original = { ...snapshot, durable: { ...snapshot.durable, templates: [{ id: "t", name: "Template", markdown: "#" }] } };
  expect(decodeBackup(encodeBackup(original))).toEqual(original);
  expect(decodeBackup(JSON.stringify(legacy()))).toEqual(migrated(snapshot));
  const before = await commitWorkspace(name, undefined, { snapshot: original, history: [] });
  const next = { ...original, session: emptySession() };
  await commitWorkspace(name, before.revision, { snapshot: next, history: [] });
  expect(await loadWorkspace(name)).toMatchObject({ snapshot: next });
});

test("rejects broken JSON, unknown versions, extra fields, and oversized files", () => {
  expect(() => decodeBackup("{")).toThrow(/valid JSON/);
  expect(() => decodeBackup(JSON.stringify({ format: "rhapsode-backup", version: 9, snapshot: {} }))).toThrow(/format version/);
  expect(() => decodeSnapshot({ ...fixture().snapshot, version: 11 })).toThrow(/schema version/);
  expect(() => decodeSnapshot({ ...fixture().snapshot, unknown: true })).toThrow(/invalid structure/);
  expect(() => decodeBackup("x".repeat(BACKUP_LIMIT + 1))).toThrow(/5 MiB/);
});

test("a Phase 2 backup migrates with no export settings, and the template in use survives a new connection", async () => {
  const original = legacy(2);
  const older = { ...original, durable: { ...original.durable,
    templates: [{ id: "t1", name: "Announcements", markdown: "{{current}}" }],
  } };
  const snapshot = decodeBackup(JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: older }));
  expect(snapshot.durable.settings.discordExport).toEqual({});
  expect(snapshot.durable.templates).toEqual(older.durable.templates);
  const edited = { ...snapshot, durable: { ...snapshot.durable, settings: {
    ...snapshot.durable.settings, readinessDurationMs: 45_000,
    discordExport: { templateId: "t1" }, externalWheelUrl: "https://example.test/songs",
  } } };
  const name = crypto.randomUUID();
  await commitWorkspace(name, undefined, { snapshot: edited, history: [] });
  expect(await loadWorkspace(name)).toMatchObject({ snapshot: edited });
  expect(decodeBackup(encodeBackup(edited))).toEqual(edited);
  expect(() => decodeSnapshot({ ...edited, durable: { ...edited.durable, templates: [] } })).toThrow(/template is missing/);
});

test("rejects duplicate identities and queue entries across lists", () => {
  const { snapshot } = fixture();
  const singer = snapshot.durable.directory[0]!;
  expect(() => decodeSnapshot({ ...snapshot, durable: { ...snapshot.durable,
    directory: [singer, { ...singer, id: "b", username: "other" }],
  } })).toThrow(/duplicate account/);
  expect(() => decodeSnapshot({ ...snapshot, session: { ...snapshot.session,
    queue: { active: snapshot.session.queue.active, held: snapshot.session.queue.active },
  } })).toThrow(/duplicates/);
});

test("rejects broken references and malformed durable data before restoring a file", () => {
  const { snapshot } = fixture();
  const backup = (value: unknown) => JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: value });
  const song = "epic:song:full-speed-ahead";
  const group = (cast: unknown, customRoles: unknown = []) => backup({ ...snapshot, session: { ...snapshot.session,
    performance: { mode: "group", songId: song, cast, customRoles } } });
  expect(() => decodeBackup(backup({ ...snapshot, session: { ...snapshot.session,
    performance: { mode: "solo", songId: "missing", cast: [], customRoles: [] } } }))).toThrow(/not in the catalog/);
  expect(() => decodeBackup(group([{ characterId: "epic:char:odysseus", singerIds: ["unknown"] }]))).toThrow(/cast assignment/);
  expect(() => decodeBackup(group([], [{ id: "x", name: "Extra", singerIds: ["unknown"] }]))).toThrow(/cast assignment/);
  expect(() => decodeBackup(group([{ characterId: "epic:char:zeus", singerIds: [] }]))).toThrow(/does not have/);
  expect(() => decodeBackup(group([], [{ id: "x", name: "Odysseus", singerIds: [] }]))).toThrow(/repeats the name/);
  expect(() => decodeBackup(group([{ characterId: "epic:char:odysseus", singerIds: ["a", "a"] }]))).toThrow(/malformed/);
  expect(() => decodeBackup(backup({ ...snapshot, durable: { ...snapshot.durable,
    directory: [{ id: "a", username: "alpha", aliases: ["bad,alias"] }],
  } }))).toThrow(/invalid values/);
});

test("opening a newer browser database fails without modifying stored data", async () => {
  const name = crypto.randomUUID();
  await seedRaw(name, fixture().snapshot, 2);
  await expect(loadWorkspace(name)).rejects.toMatchObject({ name: "VersionError" });
  await expect(commitWorkspace(name, undefined, fixture())).rejects.toMatchObject({ name: "VersionError" });
});

test("restoring a reviewed backup replaces both boundaries and clears old undo in one commit", async () => {
  const name = crypto.randomUUID();
  const incoming = fixture();
  const old = await commitWorkspace(name, undefined, { snapshot: emptySnapshot(), history: [] });
  const imported = decodeBackup(encodeBackup(incoming.snapshot));
  const restored = await commitWorkspace(name, old.revision, { snapshot: imported, history: [] });
  expect(restored).toMatchObject({ kind: "ready", snapshot: incoming.snapshot, history: [] });
  expect(await loadWorkspace(name)).toEqual(restored);
});

test("a confirmed empty recovery uses the same stale-write protection as backup restore", async () => {
  const name = crypto.randomUUID();
  const empty = { snapshot: emptySnapshot(), history: [] };
  await seedRaw(name, { broken: true });
  const recovery = await loadWorkspace(name);
  expect(recovery.kind).toBe("recovery");
  const otherTab = await commitWorkspace(name, recovery.revision, fixture());
  await expect(commitWorkspace(name, recovery.revision, empty)).rejects.toBeInstanceOf(StorageConflict);
  const reset = await commitWorkspace(name, otherTab.revision, empty);
  expect(await loadWorkspace(name)).toEqual(reset);
});
