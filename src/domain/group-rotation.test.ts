/**
 * Phase 9.1: completing a group song moves everyone in its cast to the end of the queue, unless the manager chooses to
 * rotate only the current singer. Fictional singers throughout.
 */
import { describe, expect, test } from "vitest";
import { decodeSessionFile, decodeSessionFragment, encodeSessionFile, encodeSessionLink, sessionFragment } from "../storage/session-handoff";
import { fromCompact, toCompact } from "../storage/compact-session";
import { decodeBackup, decodeSnapshot, encodeBackup } from "../storage/snapshot";
import { changeDirectory } from "./directory";
import { renderDiscordExport } from "./discord-export";
import { applyHandoff, createHandoff } from "./handoff";
import { emptySnapshot } from "./model";
import type { GroupRotation, HoldReturn, Snapshot } from "./model";
import { defaultReturnChoice } from "./queue";
import type { FinalTurnDecision, QueueCommand, UndoEntry } from "./queue";
import { describeQueueChange, rotationNote } from "./queue-feedback";
import { legacySession } from "../storage/legacy-fixtures";
import { addToSession, chooseSolo, chooseSong, commitCast, removeSong, turnForecast, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";

const SONG = "epic:song:full-speed-ahead";
const OTHER_SONG = "epic:song:monster";
const ODYSSEUS = "epic:char:odysseus";
const EURYLOCHUS = "epic:char:eurylochus";
const SOLDIERS = "epic:char:soldiers";

type State = { readonly snapshot: Snapshot; readonly history: readonly UndoEntry[] };

const step = (result: SessionResult): State => {
  if (!result.change) throw new Error(result.message);
  return result.change;
};

/** Each name is both the username and the internal ID, and its entry is `e-name`. */
function session(...names: string[]): State {
  return step(addToSession(emptySnapshot(), [], names.map((name) => ({ entryId: `e-${name}`, newSingerId: name, username: name }))));
}

const run = (state: State, command: QueueCommand) => step(updateQueue(state.snapshot, state.history, command));
const advance = (state: State, decision?: FinalTurnDecision) => run(state, { type: "advance", ...(decision ? { decision } : {}) });
const hold = (state: State, name: string) => run(state, { type: "hold", entryId: `e-${name}` });
const mark = (state: State, name: string) => run(state, { type: "mark-final", entryId: `e-${name}` });

/** A group song with these singers cast, each list being one role. */
function group(state: State, odysseus: string[], eurylochus: string[] = [], soldiers: string[] = [], custom: string[] = []): State {
  const chosen = step(chooseSong(state.snapshot, state.history, SONG));
  return step(commitCast(chosen.snapshot, chosen.history, {
    roles: [
      { characterId: ODYSSEUS, singerIds: odysseus },
      { characterId: EURYLOCHUS, singerIds: eurylochus },
      { characterId: SOLDIERS, singerIds: soldiers },
    ],
    customRoles: custom.length ? [{ id: "c1", name: "Narrator", singerIds: custom }] : [],
  }, []));
}

function prefer(state: State, change: { groupRotation?: GroupRotation; holdReturn?: HoldReturn }): State {
  const { durable } = state.snapshot;
  return { ...state, snapshot: { ...state.snapshot, durable: { ...durable, settings: { ...durable.settings, ...change } } } };
}

const active = ({ snapshot }: State) => snapshot.session.queue.active.map(({ singerId }) => singerId);
const held = ({ snapshot }: State) => snapshot.session.queue.held.map(({ singerId }) => singerId);
const heldEntry = (state: State, name: string) => {
  const entry = state.snapshot.session.queue.held.find(({ singerId }) => singerId === name);
  if (!entry) throw new Error(`${name} is not held`);
  return entry;
};

describe("rotating every participant, the default", () => {
  test("a new installation saves no preference and rotates the current singer and the waiting cast to the end", () => {
    const start = group(session("ada", "bea", "cal", "dot", "eve"), ["ada"], ["cal"], ["eve"]);
    expect(start.snapshot.durable.settings).not.toHaveProperty("groupRotation");
    const after = advance(start);
    // Those who did not sing keep their order, and the performers keep theirs behind them.
    expect(active(after)).toEqual(["bea", "dot", "ada", "cal", "eve"]);
    expect(after.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(after.snapshot.session.performedSongIds).toEqual([SONG]);
  });

  test("participants join in queue order, however the cast lists them", () => {
    expect(active(advance(group(session("ada", "bea", "cal", "dot", "eve"), ["eve"], ["dot"], ["bea"])))).toEqual(["cal", "ada", "bea", "dot", "eve"]);
  });

  test("a singer in several roles, and roles shared by several singers, move each singer once", () => {
    const after = advance(group(session("ada", "bea", "cal", "dot"), ["cal", "ada"], ["cal"], ["cal", "ada"], ["cal"]));
    expect(active(after)).toEqual(["bea", "dot", "ada", "cal"]);
  });

  test("custom roles count as participation", () => {
    expect(active(advance(group(session("ada", "bea", "cal"), [], [], [], ["bea"])))).toEqual(["cal", "ada", "bea"]);
  });

  test("the current singer rotates even when they are not in the cast", () => {
    expect(active(advance(group(session("ada", "bea", "cal", "dot"), ["cal"])))).toEqual(["bea", "dot", "ada", "cal"]);
  });

  test("a group song with an empty cast moves only the current singer", () => {
    expect(active(advance(group(session("ada", "bea", "cal"), [])))).toEqual(["bea", "cal", "ada"]);
  });

  test("a cast singer who is not in the queue is not added to it", () => {
    const base = session("ada", "bea", "guest");
    const gone = run(base, { type: "boot", entryId: "e-guest" });
    const after = advance(group(gone, ["ada", "guest"]));
    expect(active(after)).toEqual(["bea", "ada"]);
    expect(held(after)).toEqual([]);
  });

  test("when everyone waiting sang, the next of them is up and the current singer goes behind", () => {
    const start = group(session("ada", "bea", "cal"), ["ada"], ["bea"], ["cal"]);
    expect(active(advance(start))).toEqual(["bea", "cal", "ada"]);
    expect(turnForecast(start.snapshot)).toMatchObject({ joining: ["bea", "cal"], everyoneWaiting: true });
  });
});

describe("held participants", () => {
  const start = () => group(hold(session("ada", "bea", "cal", "dot"), "bea"), ["ada"], ["bea"]);

  test("stay on hold with their position, and are marked to return to the end", () => {
    const after = advance(start());
    expect(held(after)).toEqual(["bea"]);
    expect(heldEntry(after, "bea")).toMatchObject({ heldFrom: 1, returnToEnd: true });
    expect(active(after)).toEqual(["cal", "dot", "ada"]);
  });

  test.each([undefined, "end", "previous", "next"] as const)("Return selects the end whatever the %s preference", (preference) => {
    expect(defaultReturnChoice(preference, heldEntry(advance(start()), "bea"))).toBe("bottom");
  });

  test("a held singer who did not sing keeps following the preference", () => {
    const after = advance(group(hold(hold(session("ada", "bea", "cal", "dot"), "bea"), "cal"), ["ada"], ["bea"]));
    expect(heldEntry(after, "cal")).not.toHaveProperty("returnToEnd");
    expect(defaultReturnChoice("next", heldEntry(after, "cal"))).toBe("front");
  });

  test("the manager can still place them anywhere, and returning clears the mark", () => {
    const back = run(advance(start()), { type: "return", entryId: "e-bea", index: 1 });
    expect(active(back)).toEqual(["cal", "bea", "dot", "ada"]);
    expect(back.snapshot.session.queue.active[1]).toEqual({ id: "e-bea", singerId: "bea" });
  });

  test("the only singer's finished group song marks held participants in the same single step", () => {
    const before = group(hold(session("ada", "bea"), "bea"), ["ada", "bea"]);
    const after = advance(before);
    expect(active(after)).toEqual(["ada"]);
    expect(heldEntry(after, "bea").returnToEnd).toBe(true);
    expect(after.history.length).toBe(before.history.length + 1);
    expect(run(after, { type: "undo" }).snapshot.session).toEqual(before.snapshot.session);
  });

  test("merging records keeps the mark on the held entry that remains", () => {
    const after = advance(group(hold(session("ada", "bea", "cal"), "bea"), ["bea"]));
    const merged = changeDirectory(after.snapshot, after.history, { type: "merge", sourceId: "bea", targetId: "cal" });
    if (merged.kind !== "changed") throw new Error(merged.message);
    const entries = [...merged.snapshot.session.queue.active, ...merged.snapshot.session.queue.held];
    // The active entry is the one retained here, and an active entry never carries the mark.
    expect(entries.filter(({ singerId }) => singerId === "cal")).toHaveLength(1);
    expect(merged.snapshot.session.queue.active.every((entry) => !entry.returnToEnd)).toBe(true);
    expect(() => decodeSnapshot(merged.snapshot)).not.toThrow();
  });
});

describe("Remove after turn", () => {
  test("a marked waiting participant rotates and keeps the mark", () => {
    const after = advance(group(mark(session("ada", "bea", "cal"), "bea"), ["ada", "bea"]));
    expect(active(after)).toEqual(["cal", "ada", "bea"]);
    expect(after.snapshot.session.queue.active[2]?.finalTurn).toBe(true);
  });

  test("removing the marked current singer still moves the waiting participants", () => {
    expect(active(advance(group(mark(session("ada", "bea", "cal"), "ada"), ["ada", "bea"]), "remove"))).toEqual(["cal", "bea"]);
  });

  test("keeping the marked current singer puts them at the end ahead of the other participants", () => {
    const after = advance(group(mark(session("ada", "bea", "cal"), "ada"), ["ada", "bea"]), "keep");
    expect(active(after)).toEqual(["cal", "ada", "bea"]);
    expect(after.snapshot.session.queue.active[1]).not.toHaveProperty("finalTurn");
  });

  test("a decision is still required", () => {
    const start = group(mark(session("ada", "bea"), "ada"), ["ada", "bea"]);
    expect(updateQueue(start.snapshot, start.history, { type: "advance" }).change).toBeUndefined();
  });
});

describe("what does not rotate the cast", () => {
  const start = () => group(session("ada", "bea", "cal", "dot"), ["ada"], ["cal"]);

  test("rotating only the current singer keeps the earlier behavior, including for held participants", () => {
    const state = prefer(group(hold(session("ada", "bea", "cal", "dot"), "dot"), ["ada"], ["cal"], ["dot"]), { groupRotation: "current" });
    const after = advance(state);
    expect(active(after)).toEqual(["bea", "cal", "ada"]);
    expect(heldEntry(after, "dot")).not.toHaveProperty("returnToEnd");
    expect(rotationNote(state.snapshot)).toBeUndefined();
  });

  test("a solo song moves only the current singer, even with a group cast still saved", () => {
    const saved = start();
    const solo = step(chooseSolo(saved.snapshot, saved.history));
    expect(active(advance(solo))).toEqual(["bea", "cal", "dot", "ada"]);
  });

  test("a turn without a song moves only the current singer", () => {
    expect(active(advance(session("ada", "bea", "cal")))).toEqual(["bea", "cal", "ada"]);
  });

  test.each([
    ["Skip", { type: "skip", entryId: "e-ada" }, ["bea", "cal", "dot", "ada"]],
    ["Hold", { type: "hold", entryId: "e-ada" }, ["bea", "cal", "dot"]],
    ["Boot", { type: "boot", entryId: "e-ada" }, ["bea", "cal", "dot"]],
  ] as const)("%s leaves the cast where they were", (_name, command, expected) => {
    expect(active(run(start(), command))).toEqual(expected);
  });

  test("changing or clearing the song moves nobody", () => {
    const state = start();
    for (const result of [chooseSong(state.snapshot, state.history, OTHER_SONG), removeSong(state.snapshot, state.history)]) {
      expect(active(step(result))).toEqual(["ada", "bea", "cal", "dot"]);
    }
  });

  test("correcting the cast before advancing changes who moves", () => {
    const corrected = group(session("ada", "bea", "cal", "dot"), ["ada"], ["bea"]);
    expect(active(advance(corrected))).toEqual(["cal", "dot", "ada", "bea"]);
  });
});

describe("one atomic step", () => {
  test("Undo restores the queue, Holding, the song, its cast and the history of performed songs together", () => {
    const before = group(mark(hold(session("ada", "bea", "cal", "dot"), "dot"), "cal"), ["ada"], ["cal", "dot"]);
    const after = advance(before);
    expect(after.history.length).toBe(before.history.length + 1);
    const undone = run(after, { type: "undo" });
    expect(undone.snapshot.session).toEqual(before.snapshot.session);
    expect(undone.history).toEqual(before.history);
  });

  test("the announcement of the committed result lists the rotated order, which is what Advance & Copy copies", () => {
    const after = advance(group(session("ada", "bea", "cal", "dot", "eve"), ["ada"], ["bea"]));
    expect(renderDiscordExport(after.snapshot).text).toContain("# Now Playing: @cal\n## Next in line: @dot\n- eve\n- ada\n- bea");
  });
});

describe("what the manager is told", () => {
  test("before advancing, who else will move and who is held", () => {
    const state = group(hold(session("ada", "bea", "cal", "dot"), "dot"), ["ada"], ["cal", "dot"]);
    expect(rotationNote(state.snapshot)).toBe("Advance also moves cal to the end. dot is on hold and will return to the end by default.");
    expect(rotationNote(session("ada", "bea").snapshot)).toBeUndefined();
  });

  test("after advancing, what moved", () => {
    const state = group(hold(session("ada", "bea", "cal", "dot", "eve"), "eve"), ["ada"], ["cal", "dot", "eve"]);
    const after = advance(state);
    expect(describeQueueChange(state.snapshot, after.snapshot, { type: "advance" }))
      .toBe("Queue advanced. bea is now playing. cal and dot also moved to the end after the group song. eve stays on hold and will return to the end by default.");
  });
});

describe("saved data and backups", () => {
  /** The same state as schema 8 wrote it. */
  const asVersion8 = (snapshot: Snapshot) => ({
    ...snapshot, version: 8, session: { ...legacySession(snapshot.session), version: 2 }, durable: { ...snapshot.durable, version: 8 },
  });

  test("schema 8 data migrates without a preference, so an existing installation rotates every participant", () => {
    const saved = group(session("ada", "bea", "cal"), ["ada"], ["bea"]);
    const migrated = decodeSnapshot(asVersion8(saved.snapshot));
    expect(migrated.version).toBe(10);
    expect(migrated.session.version).toBe(4);
    expect(migrated.durable.settings).not.toHaveProperty("groupRotation");
    expect(migrated.session.queue).toEqual(saved.snapshot.session.queue);
    expect(active(advance({ snapshot: migrated, history: [] }))).toEqual(["cal", "ada", "bea"]);
  });

  test("the preference and the held mark are kept in a full backup", () => {
    const state = advance(prefer(group(hold(session("ada", "bea", "cal"), "bea"), ["bea"]), { groupRotation: "all" }));
    expect(decodeBackup(encodeBackup(state.snapshot))).toEqual(state.snapshot);
    const current = prefer(state, { groupRotation: "current" }).snapshot;
    expect(decodeBackup(encodeBackup(current)).durable.settings.groupRotation).toBe("current");
  });

  test("schema 8 data may carry neither new field, and malformed values are refused", () => {
    const marked = advance(group(hold(session("ada", "bea"), "bea"), ["bea"])).snapshot;
    expect(() => decodeSnapshot(asVersion8(marked))).toThrow(/malformed/);
    const preferred = prefer(session("ada"), { groupRotation: "current" }).snapshot;
    expect(() => decodeSnapshot(asVersion8(preferred))).toThrow(/invalid values/);
    const { durable, session: queued } = marked;
    expect(() => decodeSnapshot({ ...marked, durable: { ...durable, settings: { ...durable.settings, groupRotation: "everyone" } } }))
      .toThrow(/invalid values/);
    expect(() => decodeSnapshot({ ...marked, session: { ...queued, queue: { ...queued.queue,
      active: [{ id: "e-ada", singerId: "ada", returnToEnd: true }] } } })).toThrow(/malformed/);
    expect(() => decodeSnapshot({ ...marked, session: { ...queued, queue: { ...queued.queue,
      held: [{ id: "e-bea", singerId: "bea", returnToEnd: false }] } } })).toThrow(/malformed/);
  });
});

describe("sharing a session", () => {
  const marked = () => advance(prefer(group(hold(session("ada", "bea", "cal"), "bea"), ["bea"]), { groupRotation: "current", holdReturn: "next" }));
  /** Marked while rotating everyone, then the preference changed: the mark is part of the session. */
  const shared = () => advance(group(hold(session("ada", "bea", "cal"), "bea"), ["bea"]));
  const when = new Date("2026-12-03T10:00:00.000Z");
  let counter = 0;
  const newId = () => `new-${++counter}`;

  test("a session with no mark is still version 2, in the file and the link", () => {
    const handoff = createHandoff(marked().snapshot, when);
    expect(handoff.version).toBe(2);
    expect(JSON.parse(toCompact(handoff))[0]).toBe(1);
    expect(encodeSessionFile(handoff)).not.toContain("returnToEnd");
  });

  test("a marked session is version 3, round-trips by file and link, and applies with the mark", async () => {
    const handoff = createHandoff(shared().snapshot, when);
    expect(handoff.version).toBe(3);
    expect(decodeSessionFile(encodeSessionFile(handoff))).toEqual(handoff);
    expect(JSON.parse(toCompact(handoff))[0]).toBe(2);
    const url = await encodeSessionLink("https://example.test/", handoff);
    expect(await decodeSessionFragment(sessionFragment(new URL(url as string).hash) as string)).toEqual(handoff);
    const result = applyHandoff(emptySnapshot(), handoff, {}, newId);
    if (result.kind !== "ready") throw new Error(result.kind);
    expect(result.change.snapshot.session.queue.held[0]).toMatchObject({ heldFrom: 1, returnToEnd: true });
    expect(result.change.snapshot.durable.settings).toEqual(emptySnapshot().durable.settings);
    expect(() => decodeSnapshot(result.change.snapshot)).not.toThrow();
  });

  test("neither the rotation preference nor the return preference is shared", () => {
    const file = encodeSessionFile(createHandoff(marked().snapshot, when));
    expect(file).not.toMatch(/groupRotation|holdReturn/);
  });

  test("the mark is refused in a version 2 session, on a waiting row, and in compact format 1", () => {
    const file = JSON.parse(encodeSessionFile(createHandoff(shared().snapshot, when)));
    expect(() => decodeSessionFile(JSON.stringify({ ...file, version: 2 }))).toThrow(/invalid username or Discord ID/);
    expect(() => decodeSessionFile(JSON.stringify({ ...file, queue: { ...file.queue, active: [{ username: "dot", returnToEnd: true }] } })))
      .toThrow(/invalid username or Discord ID/);
    const compact = JSON.parse(toCompact(createHandoff(shared().snapshot, when)));
    compact[0] = 1;
    expect(() => fromCompact(JSON.stringify(compact))).toThrow(/not valid/);
  });
});
