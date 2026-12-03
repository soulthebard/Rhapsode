import { describe, expect, test } from "vitest";
import { effectiveCatalog, rolesOf } from "./catalog";
import { changeDirectory } from "./directory";
import { renderCastAnnouncement, renderDiscordExport } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import { defaultReturnChoice, returnIndex } from "./queue";
import type { UndoEntry } from "./queue";
import { addToSession, chooseSolo, chooseSong, commitCast, removeSong, updateCatalog, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";
import type { CastEdit } from "./performance";

const ID_A = "998800112233445566";
const FSA = "epic:song:full-speed-ahead";
const MONSTER = "epic:song:monster";

type State = { snapshot: Snapshot; history: readonly UndoEntry[] };

function step(_from: State, result: SessionResult): State {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

/** alpha (with a Discord ID) is Now Playing, then beta, gamma, delta. */
function start(): State {
  const added = addToSession(emptySnapshot(), [], ["alpha", "beta", "gamma", "delta"].map((username, index) => ({
    entryId: `e-${username}`, newSingerId: username, username, ...(index === 0 ? { discordUserId: ID_A } : {}),
  })));
  return step({ snapshot: emptySnapshot(), history: [] }, added);
}

const ids = (state: State) => state.snapshot.session.queue.active.map(({ singerId }) => singerId);
const empty: CastEdit = { roles: [], customRoles: [] };
const cast = (roles: Record<string, string[]>, customRoles: CastEdit["customRoles"] = []): CastEdit => ({
  roles: Object.entries(roles).map(([characterId, singerIds]) => ({ characterId, singerIds })), customRoles,
});

describe("holding positions", () => {
  test("a held singer remembers their numerical position, and Now Playing returns as Next in Line", () => {
    let state = start();
    state = step(state, updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-gamma" }));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-alpha" }));
    expect(state.snapshot.session.queue.held).toEqual([
      { id: "e-gamma", singerId: "gamma", heldFrom: 2 }, { id: "e-alpha", singerId: "alpha", heldFrom: 1 },
    ]);
  });

  test("restores the position however the queue rotated, appends when it is too short or unknown", () => {
    let state = start();
    state = step(state, updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-gamma" }));
    const [gamma] = state.snapshot.session.queue.held;
    for (const command of [{ type: "advance" }, { type: "advance" }, { type: "skip", entryId: "e-alpha" }] as const) {
      state = step(state, updateQueue(state.snapshot, state.history, command));
    }
    const active = state.snapshot.session.queue.active;
    expect(returnIndex(active, gamma!)).toBe(2);
    expect(returnIndex(active.slice(0, 1), gamma!)).toBe(1);
    expect(returnIndex(active, { id: "x", singerId: "y" })).toBe(active.length);
    state = step(state, updateQueue(state.snapshot, state.history, { type: "return", entryId: "e-gamma", index: returnIndex(active, gamma!) }));
    expect(state.snapshot.session.queue.active[2]?.id).toBe("e-gamma");
    expect(state.snapshot.session.queue.active[2]).not.toHaveProperty("heldFrom");
  });

  test("undo restores the recorded position", () => {
    let state = start();
    state = step(state, updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-delta" }));
    const held = state;
    state = step(state, updateQueue(state.snapshot, state.history, { type: "return", entryId: "e-delta", index: 1 }));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "undo" }));
    expect(state.snapshot.session.queue.held).toEqual(held.snapshot.session.queue.held);
  });
});

describe("the default return destination", () => {
  const recorded = { id: "e", singerId: "s", heldFrom: 3 };
  const unknown = { id: "e", singerId: "s" };

  test("is the end of the queue unless the manager chose otherwise, including for installations that never chose", () => {
    expect(defaultReturnChoice(undefined, recorded)).toBe("bottom");
    expect(defaultReturnChoice("end", recorded)).toBe("bottom");
    expect(defaultReturnChoice(undefined, unknown)).toBe("bottom");
  });

  test("Previous position needs a recorded position, and Next in Line never does", () => {
    expect(defaultReturnChoice("previous", recorded)).toBe("previous");
    expect(defaultReturnChoice("previous", unknown)).toBe("bottom");
    expect(defaultReturnChoice("next", recorded)).toBe("front");
    expect(defaultReturnChoice("next", unknown)).toBe("front");
  });

  test("positions are recorded whatever the preference, so changing it applies to singers already held", () => {
    let state = start();
    state = { ...state, snapshot: { ...state.snapshot, durable: { ...state.snapshot.durable,
      settings: { ...state.snapshot.durable.settings, holdReturn: "end" } } } };
    state = step(state, updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-gamma" }));
    const [held] = state.snapshot.session.queue.held;
    expect(held?.heldFrom).toBe(2);
    expect(defaultReturnChoice("previous", held!)).toBe("previous");
  });
});

describe("choosing songs", () => {
  test("a new song selects Solo, the same song changes nothing, and a different song clears the cast", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    expect(state.snapshot.session.performance).toEqual({ mode: "solo", songId: FSA, cast: [], customRoles: [] });
    expect(chooseSong(state.snapshot, state.history, FSA).change).toBeUndefined();
    state = step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:odysseus": ["alpha"] }, [{ id: "c1", name: "Narrator", singerIds: ["beta"] }]), []));
    state = step(state, chooseSong(state.snapshot, state.history, MONSTER));
    expect(state.snapshot.session.performance).toEqual({ mode: "solo", songId: MONSTER, cast: [], customRoles: [] });
  });

  test("needs a singer and a real song, and a song can be cleared", () => {
    expect(chooseSong(emptySnapshot(), [], FSA).message).toMatch(/Add a singer/);
    const state = start();
    expect(chooseSong(state.snapshot, state.history, "missing").message).toMatch(/no longer in the catalog/);
    const chosen = step(state, chooseSong(state.snapshot, state.history, FSA));
    expect(step(chosen, removeSong(chosen.snapshot, chosen.history)).snapshot.session.performance).toEqual({ mode: "unspecified" });
  });
});

describe("group casting", () => {
  test("saves many-to-many assignments with empty roles, guests, and no change to the queue", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    const queue = state.snapshot.session.queue;
    const guest = { id: "guest-1", username: "visitor" };
    state = step(state, commitCast(state.snapshot, state.history, cast({
      "epic:char:odysseus": ["alpha", "guest-1"], "epic:char:eurylochus": ["alpha"], "epic:char:soldiers": ["beta", "gamma", "beta"],
    }), [guest]));
    expect(state.snapshot.session.performance).toEqual({
      mode: "group", songId: FSA, customRoles: [],
      cast: [
        { characterId: "epic:char:odysseus", singerIds: ["alpha", "guest-1"] },
        { characterId: "epic:char:eurylochus", singerIds: ["alpha"] },
        { characterId: "epic:char:polites", singerIds: [] },
        { characterId: "epic:char:soldiers", singerIds: ["beta", "gamma"] },
      ],
    });
    expect(state.snapshot.session.queue).toBe(queue);
    expect(state.snapshot.durable.directory.map(({ id }) => id)).toContain("guest-1");
  });

  test("a fully unassigned cast is valid, and does not assign the current singer", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, empty, []));
    const performance = state.snapshot.session.performance;
    expect(performance.mode).toBe("group");
    expect(performance.mode === "group" && performance.cast.every(({ singerIds }) => singerIds.length === 0)).toBe(true);
  });

  test("Solo keeps the cast unused and Group restores it; advancing clears it", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["beta"] }, [{ id: "c1", name: "Narrator", singerIds: ["gamma"] }]), []));
    const group = state.snapshot.session.performance;
    state = step(state, chooseSolo(state.snapshot, state.history));
    expect(state.snapshot.session.performance).toMatchObject({ mode: "solo", cast: expect.any(Array), customRoles: [{ name: "Narrator" }] });
    expect(renderCastAnnouncement(state.snapshot.session.performance, effectiveCatalog(), state.snapshot.durable.directory).text).toBe("");
    state = step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["beta"] }, [{ id: "c1", name: "Narrator", singerIds: ["gamma"] }]), []));
    expect(state.snapshot.session.performance).toEqual(group);
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
  });

  test("rejects an unknown singer, a repeated custom role name, and a song change under the draft", () => {
    let state = start();
    expect(commitCast(state.snapshot, state.history, empty, []).message).toMatch(/Choose a song/);
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    expect(commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["ghost"] }), []).message).toMatch(/no longer in the directory/);
    expect(commitCast(state.snapshot, state.history, cast({}, [{ id: "c1", name: "polites", singerIds: [] }]), []).message).toMatch(/already in this cast/);
    expect(commitCast(state.snapshot, state.history, cast({}, [{ id: "c1", name: "A", singerIds: [] }, { id: "c2", name: "a", singerIds: [] }]), []).message).toMatch(/already in this cast/);
    // Another tab added the same person meanwhile: the guest is no longer new.
    expect(commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["g"] }), [{ id: "g", username: "alpha" }]).message).toMatch(/matches someone/);
  });

  test("custom roles stay out of the catalog and can be renamed or removed by saving again", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    const before = state.snapshot.durable.catalog;
    state = step(state, commitCast(state.snapshot, state.history, cast({}, [{ id: "c1", name: "  Stage   Manager ", singerIds: ["beta", "gamma"] }]), []));
    expect(state.snapshot.durable.catalog).toBe(before);
    expect(state.snapshot.session.performance).toMatchObject({ customRoles: [{ id: "c1", name: "Stage Manager", singerIds: ["beta", "gamma"] }] });
    state = step(state, commitCast(state.snapshot, state.history, cast({}, [{ id: "c1", name: "Prompter", singerIds: ["beta"] }]), []));
    expect(state.snapshot.session.performance).toMatchObject({ customRoles: [{ name: "Prompter", singerIds: ["beta"] }] });
    state = step(state, commitCast(state.snapshot, state.history, empty, []));
    expect(state.snapshot.session.performance).toMatchObject({ customRoles: [] });
  });
});

describe("the cast announcement", () => {
  function casted() {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    return step(state, commitCast(state.snapshot, state.history, cast({
      "epic:char:odysseus": ["alpha"], "epic:char:eurylochus": ["beta", "gamma"], "epic:char:soldiers": ["gamma", "beta"],
    }, [{ id: "c1", name: "Narrator_*", singerIds: ["delta"] }, { id: "c2", name: "Cameo", singerIds: [] }]), []));
  }

  test("uses the approved layout with names, Unassigned, and custom roles last", () => {
    const { snapshot } = casted();
    const { text } = renderCastAnnouncement(snapshot.session.performance, effectiveCatalog(), snapshot.durable.directory);
    expect(text).toBe([
      "# Full Speed Ahead",
      "**Odysseus:** alpha",
      "**Eurylochus:** beta, gamma",
      "**Polites:** Unassigned",
      "**Soldiers:** gamma, beta",
      "**Narrator\\_\\*:** delta",
      "**Cameo:** Unassigned",
    ].join("\n"));
  });

  test("with mentions asked for, it keeps the earlier layout: ID-first mentions, and @username without an ID", () => {
    const { snapshot } = casted();
    const { text } = renderCastAnnouncement(snapshot.session.performance, effectiveCatalog(), snapshot.durable.directory, { mentions: true });
    expect(text).toBe([
      "# Full Speed Ahead",
      `**Odysseus:** <@${ID_A}>`,
      "**Eurylochus:** @beta, @gamma",
      "**Polites:** Unassigned",
      "**Soldiers:** @gamma, @beta",
      "**Narrator\\_\\*:** @delta",
      "**Cameo:** Unassigned",
    ].join("\n"));
  });

  test("when mentions are asked for, it never writes a mass mention for reserved names", () => {
    let { snapshot } = casted();
    const reserved = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer) => singer.id === "beta" ? { ...singer, username: "everyone" } : singer) } };
    snapshot = reserved;
    const { text, warnings } = renderCastAnnouncement(snapshot.session.performance, effectiveCatalog(), snapshot.durable.directory, { mentions: true });
    expect(text).toContain("**Eurylochus:** everyone, @gamma");
    expect(warnings.join(" ")).toMatch(/reserved name everyone/);
  });

  test("the cast field joins a template, and a field alone on its line disappears without a cast", () => {
    const { snapshot } = casted();
    const withTemplate = (state: Snapshot, markdown: string): Snapshot => ({ ...state, durable: { ...state.durable,
      templates: [{ id: "t", name: "T", markdown }], settings: { ...state.durable.settings, discordExport: { templateId: "t" } } } });
    const shown = renderDiscordExport(withTemplate(snapshot, "Now {{current}}\n\n{{cast}}\nEnd")).text;
    expect(shown).toBe(`Now <@${ID_A}>\n\n${renderCastAnnouncement(snapshot.session.performance, effectiveCatalog(), snapshot.durable.directory).text}\nEnd`);
    const solo = step({ snapshot, history: [] }, chooseSolo(snapshot, []));
    expect(renderDiscordExport(withTemplate(solo.snapshot, "Now {{current}}\n{{cast}}\nEnd")).text).toBe(`Now <@${ID_A}>\nEnd`);
    expect(renderDiscordExport(withTemplate(solo.snapshot, "Now {{current}}\n{{cast_mentions}}\nEnd")).text).toBe(`Now <@${ID_A}>\nEnd`);
    // The default template, which has no cast field, is exactly as it was.
    expect(renderDiscordExport(snapshot).text).not.toContain("Full Speed Ahead");
  });
});

describe("the song belongs to the turn", () => {
  test("advancing records the finished song and clears it; unspecified records nothing", () => {
    let state = start();
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    expect(state.snapshot.session.performedSongIds).toEqual([]);
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
  });

  test("choosing, casting, and clearing never count as performed", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, empty, []));
    state = step(state, chooseSolo(state.snapshot, state.history));
    state = step(state, removeSong(state.snapshot, state.history));
    expect(state.snapshot.session.performedSongIds).toEqual([]);
  });

  test.each([
    ["skipping", { type: "skip", entryId: "e-alpha" }],
    ["holding", { type: "hold", entryId: "e-alpha" }],
    ["booting", { type: "boot", entryId: "e-alpha" }],
    ["reordering someone into Now Playing", { type: "reorder", entryId: "e-gamma", index: 0 }],
  ] as const)("%s the current singer clears their song without recording it", (_name, command) => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, updateQueue(state.snapshot, state.history, command));
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(state.snapshot.session.performedSongIds).toEqual([]);
  });

  test("a change behind Now Playing keeps the song", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "hold", entryId: "e-gamma" }));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "reorder", entryId: "e-delta", index: 1 }));
    expect(state.snapshot.session.performance).toMatchObject({ mode: "solo", songId: FSA });
  });

  test("undoing an advance brings back the song, the cast, and the history", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["beta"] }, [{ id: "c1", name: "Narrator", singerIds: ["gamma"] }]), []));
    const before = state.snapshot.session;
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
    state = step(state, updateQueue(state.snapshot, state.history, { type: "undo" }));
    expect(state.snapshot.session).toEqual(before);
  });

  test("undoing a change that never touched the song leaves a newer song alone", () => {
    let state = start();
    state = step(state, updateQueue(state.snapshot, state.history, { type: "reorder", entryId: "e-delta", index: 2 }));
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "undo" }));
    expect(state.snapshot.session.performance).toMatchObject({ songId: FSA });
  });

  test("a song chosen for someone who an undo removes from Now Playing is cleared", () => {
    let state = start();
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "undo" }));
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(ids(state)[0]).toBe("alpha");
  });
});

describe("finishing a song with one singer", () => {
  function alone(): State {
    return step(start(), addToSession(emptySnapshot(), [], [{ entryId: "e-solo", newSingerId: "solo", username: "solo_singer" }]));
  }

  test("records the song, clears the cast and roles, keeps the singer, and Undo brings everything back", () => {
    let state = alone();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["solo"] }, [{ id: "c1", name: "Narrator", singerIds: ["solo"] }]), []));
    const before = state.snapshot.session;
    const queue = before.queue;
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    expect(state.snapshot.session.queue).toBe(queue);
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
    state = step(state, updateQueue(state.snapshot, state.history, { type: "undo" }));
    expect(state.snapshot.session).toEqual(before);
  });

  test("with no song, Advance still does nothing and says so", () => {
    const state = alone();
    const result = updateQueue(state.snapshot, state.history, { type: "advance" });
    expect(result.change).toBeUndefined();
    expect(result.message).toBe("Queue order is unchanged.");
  });

  test("a singer can finish several songs in a row, each recorded once, and the history is bounded by Undo only", () => {
    let state = alone();
    for (const song of [FSA, MONSTER, FSA]) {
      state = step(state, chooseSong(state.snapshot, state.history, song));
      state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    }
    expect(state.snapshot.session.performedSongIds).toEqual([FSA, MONSTER, FSA]);
  });

  test("with several singers, Advance still rotates and records as before", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, updateQueue(state.snapshot, state.history, { type: "advance" }));
    expect(ids(state)[0]).toBe("beta");
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
  });
});

describe("singers, merges, and the catalog while a song is selected", () => {
  function cast2() {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    return step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["beta", "gamma"] }, [{ id: "c1", name: "Narrator", singerIds: ["beta"] }]), []));
  }

  test("merging singers moves their roles to the one kept, once", () => {
    const state = cast2();
    const merged = changeDirectory(state.snapshot, state.history, { type: "merge", sourceId: "beta", targetId: "gamma" });
    if (merged.kind !== "changed") throw new Error(merged.message);
    expect(merged.snapshot.session.performance).toMatchObject({
      cast: expect.arrayContaining([{ characterId: "epic:char:polites", singerIds: ["gamma"] }]),
      customRoles: [{ singerIds: ["gamma"] }],
    });
  });

  test("deleting a singer removes them from the cast, and deleting Now Playing clears the song unrecorded", () => {
    const state = cast2();
    const gone = changeDirectory(state.snapshot, state.history, { type: "delete", id: "beta" });
    if (gone.kind !== "changed") throw new Error(gone.message);
    expect(gone.snapshot.session.performance).toMatchObject({ customRoles: [{ singerIds: [] }] });
    const current = changeDirectory(state.snapshot, state.history, { type: "delete", id: "alpha" });
    if (current.kind !== "changed") throw new Error(current.message);
    expect(current.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(current.snapshot.session.performedSongIds).toEqual([]);
  });

  test("deleting the selected custom song ends the performance and its history; removing a role drops it from the cast", () => {
    let state = start();
    const catalogEdit = (command: Parameters<typeof updateCatalog>[2]) => {
      state = step(state, updateCatalog(state.snapshot, state.history, command));
    };
    catalogEdit({ type: "add-saga", id: "g1", musicalId: "epic", title: "Fan" });
    catalogEdit({ type: "save-song", id: "s1", sagaId: "g1", title: "Fan Song", roles: [{ id: "r1", name: "Hero" }, { id: "r2", name: "Sidekick" }] });
    state = step(state, chooseSong(state.snapshot, state.history, "s1"));
    state = step(state, commitCast(state.snapshot, state.history, cast({ r1: ["beta"], r2: ["gamma"] }, [{ id: "x", name: "Sidekick 2", singerIds: [] }]), []));
    catalogEdit({ type: "save-song", id: "s1", sagaId: "g1", title: "Fan Song", roles: [{ id: "r1", name: "Hero" }, { id: "n", name: "sidekick 2" }] });
    expect(state.snapshot.session.performance).toMatchObject({
      cast: [{ characterId: "r1", singerIds: ["beta"] }], customRoles: [],
    });
    state = { snapshot: { ...state.snapshot, session: { ...state.snapshot.session, performedSongIds: ["s1", FSA] } }, history: state.history };
    catalogEdit({ type: "delete", kind: "song", id: "s1" });
    expect(state.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(state.snapshot.session.performedSongIds).toEqual([FSA]);
  });
});

describe("renaming never changes identity", () => {
  const edit = (state: State, command: Parameters<typeof updateCatalog>[2]) => step(state, updateCatalog(state.snapshot, state.history, command));

  test("a custom song's title and a role's name can change while the song, the cast, and the history keep pointing at them", () => {
    let state = start();
    state = edit(state, { type: "add-saga", id: "g1", musicalId: "epic", title: "Fan" });
    state = edit(state, { type: "save-song", id: "s1", sagaId: "g1", title: "Fan Song", roles: [{ id: "r1", name: "Hero" }, { id: "r2", name: "Sidekick" }] });
    state = step(state, chooseSong(state.snapshot, state.history, "s1"));
    state = step(state, commitCast(state.snapshot, state.history, cast({ r1: ["beta"], r2: ["gamma"] }), []));
    state = { ...state, snapshot: { ...state.snapshot, session: { ...state.snapshot.session, performedSongIds: ["s1", FSA] } } };
    const before = state.snapshot.session;

    state = edit(state, { type: "save-song", id: "s1", sagaId: "g1", title: "A Better Title", roles: [{ id: "r1", name: "Champion" }, { id: "r2", name: "Sidekick" }] });
    const catalog = effectiveCatalog(state.snapshot.durable.catalog);
    expect(catalog.song("s1")?.title).toBe("A Better Title");
    expect(catalog.character("r1")?.name).toBe("Champion");
    expect(state.snapshot.session).toEqual(before);
    const text = renderCastAnnouncement(state.snapshot.session.performance, catalog, state.snapshot.durable.directory).text;
    expect(text).toBe("# A Better Title\n**Champion:** beta\n**Sidekick:** gamma");
  });

  test("a bundled song and a bundled role can be renamed in place, keeping every ID and reference", () => {
    let state = start();
    state = step(state, chooseSong(state.snapshot, state.history, FSA));
    state = step(state, commitCast(state.snapshot, state.history, cast({ "epic:char:polites": ["beta"] }), []));
    state = { ...state, snapshot: { ...state.snapshot, session: { ...state.snapshot.session, performedSongIds: [FSA] } } };
    const before = state.snapshot.session;
    const roles = ["odysseus", "eurylochus", "polites", "soldiers"].map((key) => ({
      id: `epic:char:${key}`, name: key === "polites" ? "Polites (renamed)" : key[0]!.toUpperCase() + key.slice(1),
    }));
    state = edit(state, { type: "save-song", id: FSA, sagaId: "epic:saga:troy", title: "Full Speed Ahead!", roles });
    const catalog = effectiveCatalog(state.snapshot.durable.catalog);
    expect(catalog.song(FSA)).toMatchObject({ id: FSA, title: "Full Speed Ahead!", track: 3, order: 2 });
    expect(catalog.character("epic:char:polites")?.name).toBe("Polites (renamed)");
    expect(state.snapshot.session).toEqual(before);
    // The role is the same one in every other song that uses it.
    expect(rolesOf(catalog, catalog.song("epic:song:open-arms")!).map(({ name }) => name)).toContain("Polites (renamed)");
    expect(catalog.songs.map(({ id }) => id)).toEqual(effectiveCatalog().songs.map(({ id }) => id));
  });

  test("a rename to a name another role in the musical already has is refused", () => {
    const state = start();
    const result = updateCatalog(state.snapshot, state.history, { type: "save-song", id: FSA, sagaId: "epic:saga:troy", title: "Full Speed Ahead",
      roles: [{ id: "epic:char:odysseus", name: "Athena" }] });
    expect(result.change).toBeUndefined();
    expect(result.message).toMatch(/already named Athena/);
  });

  test("restoring a song leaves a role's new name, which is the role's own, and the IDs unchanged", () => {
    let state = start();
    const roles = [{ id: "epic:char:odysseus", name: "Odysseus the Wanderer" }, { id: "epic:char:ensemble", name: "Ensemble" }];
    state = edit(state, { type: "save-song", id: MONSTER, sagaId: "epic:saga:underworld", title: "Monster!", roles });
    state = edit(state, { type: "restore-song", id: MONSTER });
    const catalog = effectiveCatalog(state.snapshot.durable.catalog);
    expect(catalog.song(MONSTER)?.characterIds).toEqual(["epic:char:odysseus", "epic:char:ensemble"]);
    expect(catalog.character("epic:char:odysseus")?.name).toBe("Odysseus the Wanderer");
  });
});
