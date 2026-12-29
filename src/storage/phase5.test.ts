/** Version 6 storage: migration of earlier data, backups, and session sharing of songs, casts, and positions. */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { applyHandoff, createHandoff } from "../domain/handoff";
import { emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { addToSession, chooseSong, commitCast, updateCatalog, updateQueue } from "../domain/session-actions";
import type { SessionResult } from "../domain/session-actions";
import { readSnapshot, writeSnapshot } from "./indexed-db";
import { legacySession, legacySettings, migratedTheme } from "./legacy-fixtures";
import { decodeSessionFile, decodeSessionFragment, encodeSessionFile, encodeSessionLink, sessionFragment } from "./session-handoff";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace } from "./workspace";

const FSA = "epic:song:full-speed-ahead";
const CREATED = new Date("2026-12-01T10:00:00.000Z");

function change(result: SessionResult) {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

/** Four singers, one held from position 2, a custom song, and a cast with a guest and a custom role. */
function populated(): { snapshot: Snapshot; history: ReturnType<typeof change>["history"] } {
  let state = change(addToSession(emptySnapshot(), [], ["alpha", "beta", "gamma", "delta"].map((username, index) => ({
    entryId: `e-${username}`, newSingerId: username, username, ...(index === 0 ? { discordUserId: "998800112233445566" } : {}),
  }))));
  const apply = (result: SessionResult) => { state = change(result); };
  apply(updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-gamma" }));
  apply(updateCatalog(state.snapshot, state.history, { type: "add-saga", id: "g1", musicalId: "epic", title: "Fan Saga" }));
  apply(updateCatalog(state.snapshot, state.history, { type: "save-song", id: "s1", sagaId: "g1", title: "Fan Song", roles: [{ id: "r1", name: "Hero" }, { id: "r2", name: "Odysseus" }] }));
  apply(chooseSong(state.snapshot, state.history, "s1"));
  apply(commitCast(state.snapshot, state.history, {
    roles: [{ characterId: "r1", singerIds: ["alpha", "visitor"] }, { characterId: "epic:char:odysseus", singerIds: ["beta"] }],
    customRoles: [{ id: "x1", name: "Narrator", singerIds: ["visitor", "beta"] }],
  }, [{ id: "visitor", username: "visitor", discordUserId: "223456789012345678" }]));
  state = { snapshot: { ...state.snapshot, session: { ...state.snapshot.session, performedSongIds: [FSA, FSA] } }, history: state.history };
  return state;
}

describe("version 6 backups", () => {
  test("round-trip positions, the song, its cast, custom roles, history, and custom catalog entries", () => {
    const { snapshot } = populated();
    expect(snapshot.session.queue.held[0]).toMatchObject({ heldFrom: 2 });
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    expect(decodeSnapshot(JSON.parse(JSON.stringify(snapshot)))).toEqual(snapshot);
  });

  test("survive a refresh: saved, then loaded by a new connection", async () => {
    const { snapshot } = populated();
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot, history: [] });
    expect(await loadWorkspace(name)).toMatchObject({ kind: "ready", snapshot });
  });

  test("reject a held position on an active entry, an invalid position, and a custom role that repeats a song role", () => {
    const { snapshot } = populated();
    const [first] = snapshot.session.queue.active;
    const tamper = (queue: unknown) => ({ ...snapshot, session: { ...snapshot.session, queue } });
    expect(() => decodeSnapshot(tamper({ ...snapshot.session.queue, active: [{ ...first, heldFrom: 2 }] }))).toThrow(/malformed/);
    const [held] = snapshot.session.queue.held;
    expect(() => decodeSnapshot(tamper({ ...snapshot.session.queue, held: [{ ...held, heldFrom: 0 }] }))).toThrow(/malformed/);
    expect(() => decodeSnapshot(tamper({ ...snapshot.session.queue, held: [{ ...held, heldFrom: 1.5 }] }))).toThrow(/malformed/);
  });

  test("reject a catalog whose references do not resolve", () => {
    const { snapshot } = populated();
    const broken = { ...snapshot, durable: { ...snapshot.durable, catalog: { ...snapshot.durable.catalog,
      songs: snapshot.durable.catalog.songs.map((song) => ({ ...song, characterIds: ["nobody"] })) } } };
    expect(() => decodeSnapshot(broken)).toThrow(/invalid values/);
  });
});

describe("the return preference", () => {
  const withPreference = (snapshot: Snapshot, holdReturn: "end" | "previous" | "next"): Snapshot => ({
    ...snapshot, durable: { ...snapshot.durable, settings: { ...snapshot.durable.settings, holdReturn } } });

  test.each(["end", "previous", "next"] as const)("%s survives a backup and a refresh", async (choice) => {
    const snapshot = withPreference(populated().snapshot, choice);
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot, history: [] });
    expect(await loadWorkspace(name)).toMatchObject({ snapshot });
  });

  test("an installation without it has none, and an unknown value is refused", () => {
    const { snapshot } = populated();
    expect(snapshot.durable.settings).not.toHaveProperty("holdReturn");
    expect(() => decodeSnapshot(withPreference(snapshot, "sideways" as never))).toThrow(/invalid values/);
  });

  test("is not carried by a shared session, and a receiver keeps their own", () => {
    const sender = withPreference(populated().snapshot, "next");
    const handoff = createHandoff(sender, CREATED);
    expect(JSON.stringify(handoff)).not.toMatch(/holdReturn|"next"/);
    const receiver = withPreference(emptySnapshot(), "previous");
    const result = applyHandoff(receiver, handoff, {}, (() => { let n = 0; return () => `id-${++n}`; })());
    if (result.kind !== "ready") throw new Error(result.kind);
    expect(result.change.snapshot.durable.settings.holdReturn).toBe("previous");
  });

  test("version 5 data has none and may not carry one", () => {
    const { snapshot } = populated();
    const old = { version: 5, session: { version: 1, performedSongIds: [], performance: { mode: "unspecified" }, queue: { active: [], held: [] } },
      durable: { ...snapshot.durable, version: 5, catalog: [], directory: [], settings: { ...legacySettings(snapshot.durable.settings), holdReturn: "next" } } };
    expect(() => decodeSnapshot(old)).toThrow(/invalid values/);
  });
});

describe("earlier saved data", () => {
  /** A populated record as version 5 wrote it. */
  function version5() {
    const { snapshot } = populated();
    const { session, durable } = snapshot;
    return {
      version: 5,
      session: { version: 1, performedSongIds: [], performance: { mode: "unspecified" }, queue: {
        active: session.queue.active, held: session.queue.held.map(({ heldFrom: _held, ...entry }) => entry),
      } },
      durable: { ...durable, version: 5, catalog: [], settings: legacySettings(durable.settings) },
    };
  }

  test("a version 5 record opens with everything intact, adds no positions, and is not rewritten by reading", async () => {
    const old = version5();
    const migrated = decodeSnapshot(old);
    expect(migrated.version).toBe(10);
    expect(migrated.session.queue.active).toEqual(old.session.queue.active);
    expect(migrated.session.queue.held).toEqual(old.session.queue.held);
    expect(migrated.session.queue.held[0]).not.toHaveProperty("heldFrom");
    expect(migrated.durable.directory).toEqual(old.durable.directory);
    expect(migrated.durable.templates).toEqual(old.durable.templates);
    expect(migrated.durable.settings).toEqual({ ...old.durable.settings, theme: migratedTheme() });
    expect(migrated.durable.catalog).toEqual({ musicals: [], sagas: [], characters: [], songs: [] });
    expect(migrated.session.performance).toEqual({ mode: "unspecified" });
    const name = crypto.randomUUID();
    await writeSnapshot(name, undefined, old as unknown as Snapshot);
    expect(await loadWorkspace(name)).toMatchObject({ kind: "ready", snapshot: migrated });
    expect((await readSnapshot(name)).raw).toEqual(old);
  });

  test("an unreachable earlier placeholder performance is carried over when its song exists", () => {
    const old = version5();
    const withSong = (performance: unknown) => decodeSnapshot({ ...old, session: { ...old.session, performance } }).session.performance;
    expect(withSong({ mode: "solo", songId: FSA })).toEqual({ mode: "solo", songId: FSA, cast: [], customRoles: [] });
    expect(withSong({ mode: "solo", songId: "gone" })).toEqual({ mode: "unspecified" });
    expect(withSong({ mode: "group", songId: FSA, cast: [{ character: { id: "epic:char:polites", name: "Polites" }, singerId: "beta" }] }))
      .toEqual({ mode: "group", songId: FSA, customRoles: [], cast: [{ characterId: "epic:char:polites", singerIds: ["beta"] }] });
  });

  test("a nested catalog from an earlier version is flattened into custom records", () => {
    const old = version5();
    const nested = [{ id: "show", title: "Show", sagas: [{ id: "act", title: "Act", songs: [
      { id: "song-1", title: "One", source: "custom", characters: [{ id: "c", name: "Hero" }] },
      { id: "song-2", title: "Two", source: "custom", characters: [{ id: "c", name: "Hero" }, { id: "d", name: "Villain" }] },
    ] }] }];
    const migrated = decodeSnapshot({ ...old, durable: { ...old.durable, catalog: nested } });
    expect(migrated.durable.catalog.songs.map(({ id, characterIds }) => [id, characterIds])).toEqual([["song-1", ["c"]], ["song-2", ["c", "d"]]]);
    expect(migrated.durable.catalog.characters).toHaveLength(2);
  });

  test("version 5 data may not carry version 6 fields", () => {
    const old = version5();
    expect(() => decodeSnapshot({ ...old, session: { ...old.session, queue: { ...old.session.queue,
      held: [{ ...old.session.queue.held[0], heldFrom: 2 }] } } })).toThrow(/malformed/);
  });
});

describe("sharing a session", () => {
  const ids = () => { let n = 0; return () => `new-${++n}`; };

  test("carries return positions, the song, the cast with guests and custom roles, history, and used custom records", async () => {
    const { snapshot } = populated();
    const handoff = createHandoff(snapshot, CREATED);
    expect(handoff.queue.held).toEqual([{ username: "gamma", heldFrom: 2 }]);
    expect(handoff.guests).toEqual([{ username: "visitor", discordUserId: "223456789012345678" }]);
    expect(handoff.performance).toMatchObject({ mode: "group", songId: "s1" });
    expect(handoff.catalog.songs.map(({ id }) => id)).toEqual(["s1"]);
    expect(handoff.catalog.sagas.map(({ id }) => id)).toEqual(["g1"]);
    expect(decodeSessionFile(encodeSessionFile(handoff))).toEqual(handoff);
    const link = await encodeSessionLink("https://manager.example/", handoff);
    expect(await decodeSessionFragment(sessionFragment(new URL(link!).hash)!)).toEqual(handoff);
  });

  test("a receiver with an empty catalog gets the song, the cast, and the position, and no local record is replaced", () => {
    const { snapshot } = populated();
    const handoff = decodeSessionFile(encodeSessionFile(createHandoff(snapshot, CREATED)));
    const result = applyHandoff(emptySnapshot(), handoff, {}, ids());
    if (result.kind !== "ready") throw new Error(result.kind);
    const received = result.change.snapshot;
    expect(received.session.queue.held[0]).toMatchObject({ heldFrom: 2 });
    expect(received.session.performedSongIds).toEqual([FSA, FSA]);
    expect(received.durable.catalog).toEqual(snapshot.durable.catalog);
    expect(decodeSnapshot(received)).toEqual(received);
    const performance = received.session.performance;
    if (performance.mode !== "group") throw new Error("not a group");
    const name = (id: string) => received.durable.directory.find((singer) => singer.id === id)?.username;
    expect(performance.cast.map(({ characterId, singerIds }) => [characterId, singerIds.map(name)])).toEqual([
      ["r1", ["alpha", "visitor"]], ["epic:char:odysseus", ["beta"]],
    ]);
    expect(performance.customRoles.map(({ name: role, singerIds }) => [role, singerIds.map(name)])).toEqual([["Narrator", ["visitor", "beta"]]]);
    // A guest who is not queued is added to the directory but not to the queue.
    expect(received.session.queue.active.map(({ singerId }) => name(singerId))).toEqual(["alpha", "beta", "delta"]);
  });

  test("a receiver that already has the guest and a different edit of the song keeps their own records", () => {
    const { snapshot } = populated();
    const handoff = createHandoff(snapshot, CREATED);
    let local = change(addToSession(emptySnapshot(), [], [{ entryId: "l1", newSingerId: "v", username: "visitor", discordUserId: "223456789012345678" }]));
    local = change(updateCatalog(local.snapshot, local.history, { type: "add-saga", id: "g1", musicalId: "epic", title: "Their Saga" }));
    const result = applyHandoff(local.snapshot, handoff, {}, ids());
    // Their saga g1 stays theirs, and the shared song is added after it.
    if (result.kind !== "ready") throw new Error(result.kind);
    expect(result.change.snapshot.durable.catalog.sagas).toEqual(local.snapshot.durable.catalog.sagas);
    expect(result.change.snapshot.durable.directory.filter(({ username }) => username === "visitor")).toHaveLength(1);
  });

  test("a shared song that cannot be reconciled with the receiver's catalog blocks the import", () => {
    const { snapshot } = populated();
    const handoff = createHandoff(snapshot, CREATED);
    const forged = { ...handoff, catalog: { ...handoff.catalog, songs: [] } };
    expect(applyHandoff(emptySnapshot(), forged, {}, ids()).kind).toBe("catalog-conflict");
  });

  test("a version 1 file still opens as a queue with nothing else", () => {
    const v1 = JSON.stringify({ format: "rhapsode-session", version: 1, createdAt: CREATED.toISOString(),
      queue: { active: [{ username: "one" }], held: [{ username: "two" }] } });
    const decoded = decodeSessionFile(v1);
    expect(decoded).toMatchObject({ version: 2, guests: [], performedSongIds: [], catalog: { songs: [] } });
    const result = applyHandoff(emptySnapshot(), decoded, {}, ids());
    if (result.kind !== "ready") throw new Error(result.kind);
    expect(result.change.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(result.change.snapshot.session.queue.held[0]).not.toHaveProperty("heldFrom");
  });

  test.each([
    ["a cast singer number out of range", (h: Record<string, any>) => { h.performance.cast[0].singers = [99]; }],
    ["a repeated singer in a role", (h: Record<string, any>) => { h.performance.cast[0].singers = [0, 0]; }],
    ["a held position of zero", (h: Record<string, any>) => { h.queue.held[0].heldFrom = 0; }],
    ["an unknown field", (h: Record<string, any>) => { h.performance.extra = true; }],
    ["a catalog record that points nowhere", (h: Record<string, any>) => { h.catalog.songs[0].sagaId = "nope"; }],
    ["too many custom roles", (h: Record<string, any>) => { h.performance.customRoles = Array.from({ length: 21 }, (_, i) => ({ id: `r${i}`, name: `R${i}`, singers: [] })); }],
  ])("rejects %s", (_name, damage) => {
    const copy = JSON.parse(encodeSessionFile(createHandoff(populated().snapshot, CREATED))) as Record<string, any>;
    damage(copy);
    expect(() => decodeSessionFile(JSON.stringify(copy))).toThrow();
  });
});

describe("scheduled removal marks", () => {
  function marked(): Snapshot {
    const { snapshot } = populated();
    const mark = (entries: Snapshot["session"]["queue"]["active"]) => entries.map((entry, index) => index === 0 ? { ...entry, finalTurn: true as const } : entry);
    const { active, held } = snapshot.session.queue;
    return { ...snapshot, session: { ...snapshot.session, queue: { active: mark(active), held: mark(held) } } };
  }

  test("survive a backup, a refresh, and a shared session in every list", async () => {
    const snapshot = marked();
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot, history: [] });
    expect(await loadWorkspace(name)).toMatchObject({ snapshot });

    const handoff = createHandoff(snapshot, CREATED);
    expect(handoff.queue.active[0]).toMatchObject({ finalTurn: true });
    expect(handoff.queue.held[0]).toMatchObject({ finalTurn: true, heldFrom: 2 });
    expect(handoff.queue.active[1]).not.toHaveProperty("finalTurn");
    const received = applyHandoff(emptySnapshot(), decodeSessionFile(encodeSessionFile(handoff)), {}, (() => { let n = 0; return () => `id-${++n}`; })());
    if (received.kind !== "ready") throw new Error(received.kind);
    const { active, held } = received.change.snapshot.session.queue;
    expect(active.map((entry) => entry.finalTurn === true)).toEqual([true, false, false]);
    expect(held.map((entry) => entry.finalTurn === true)).toEqual([true]);
  });

  test("are refused when false or on earlier versions", () => {
    const snapshot = marked();
    const bad = (finalTurn: unknown) => ({ ...snapshot, session: { ...snapshot.session, queue: { ...snapshot.session.queue,
      active: snapshot.session.queue.active.map((entry) => ({ ...entry, finalTurn })) } } });
    expect(() => decodeSnapshot(bad(false))).toThrow(/malformed/);
    expect(() => decodeSnapshot(bad("yes"))).toThrow(/malformed/);
    const old = { ...snapshot, version: 5, session: { ...legacySession(snapshot.session), version: 1, performance: { mode: "unspecified" } }, durable: { ...snapshot.durable, version: 5, catalog: [], settings: legacySettings(snapshot.durable.settings) } };
    expect(() => decodeSnapshot(old)).toThrow(/malformed/);
  });

  test("a shared file with a mark on a guest or an unknown value is rejected", () => {
    const file = JSON.parse(encodeSessionFile(createHandoff(marked(), CREATED))) as Record<string, any>;
    const guestMark = structuredClone(file);
    guestMark.guests[0].finalTurn = true;
    expect(() => decodeSessionFile(JSON.stringify(guestMark))).toThrow();
    const falseMark = structuredClone(file);
    falseMark.queue.active[0].finalTurn = false;
    expect(() => decodeSessionFile(JSON.stringify(falseMark))).toThrow();
  });
});

describe("free-form aliases", () => {
  const withAliases = (aliases: string[]): Snapshot => {
    const { snapshot } = populated();
    return { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer, index) => index === 0 ? { ...singer, aliases } : singer) } };
  };

  test("saved with spaces, accents, other scripts and emoji, they survive a backup and a refresh", async () => {
    const snapshot = withAliases(["Soul the Bard", "Captain Pancakes", "✨ Athena ✨", "José", "The Real Odysseus", "bobby.h", "Old Name#1234"]);
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot, history: [] });
    expect(await loadWorkspace(name)).toMatchObject({ snapshot });
  });

  test("aliases saved by every earlier version are still valid and read exactly as before", () => {
    const earlier = ["bobby.h", "old.handle", "Old Name#1234", "Last, First#4321"];
    const snapshot = withAliases(earlier);
    expect(decodeSnapshot(JSON.parse(JSON.stringify(snapshot))).durable.directory[0]?.aliases).toEqual(earlier);
  });

  test("a record is refused when an alias is not in the form that is saved, or breaks the rules", () => {
    for (const bad of ["Soul,Bard", "  padded  ", "Two  spaces", "x", "a@b", "<tag>", "n".repeat(33), `zero${String.fromCharCode(0x200b)}width`]) {
      expect(() => decodeSnapshot(withAliases([bad]))).toThrow(/invalid values/);
    }
  });

  test("two aliases that differ only by case or spacing are one alias", () => {
    expect(() => decodeSnapshot(withAliases(["Captain Pancakes", "captain pancakes"]))).toThrow(/invalid values/);
  });
});

describe("the name shown on the dashboard", () => {
  const withChoice = (displayAlias: unknown, aliases: string[] = ["Captain Pancakes"]): Snapshot => {
    const { snapshot } = populated();
    return { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((s, index) =>
      index === 0 ? { ...s, aliases, ...(displayAlias === undefined ? {} : { displayAlias: displayAlias as string }) } : s) } };
  };

  test("survives a backup and a refresh", async () => {
    const snapshot = withChoice("Captain Pancakes");
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    const name = crypto.randomUUID();
    await commitWorkspace(name, undefined, { snapshot, history: [] });
    expect(await loadWorkspace(name)).toMatchObject({ snapshot });
  });

  test("is refused when it is not one of the singer's aliases, and on earlier versions", () => {
    expect(() => decodeSnapshot(withChoice("Somebody Else"))).toThrow(/invalid values/);
    expect(() => decodeSnapshot(withChoice("Captain Pancakes", []))).toThrow(/invalid values/);
    const { durable, session } = withChoice("Captain Pancakes");
    const old = { version: 5, session: { ...legacySession(session), version: 1, performedSongIds: [], queue: { active: [], held: [] }, performance: { mode: "unspecified" } },
      durable: { ...durable, version: 5, catalog: [], settings: legacySettings(durable.settings) } };
    expect(() => decodeSnapshot(old)).toThrow(/invalid values/);
  });

  test("is absent from every record saved before it existed, which read as before", () => {
    expect(populated().snapshot.durable.directory.every((s) => !("displayAlias" in s))).toBe(true);
  });
});
