import { describe, expect, test } from "vitest";
import { CUT_SONG_SAGA_ID, EPIC_CATALOG, EPIC_MUSICAL_ID } from "../catalog/epic";
import { catalogProblems, changeCatalog, effectiveCatalog, filterSongs, isEdited, rolesOf } from "./catalog";
import type { CatalogCommand } from "./catalog";
import { emptyCatalog } from "./model";
import type { CatalogData } from "./model";

const bundled = effectiveCatalog();
const titles = (songs: readonly { title: string }[]) => songs.map(({ title }) => title);

function apply(stored: CatalogData, command: CatalogCommand): CatalogData {
  const result = changeCatalog(stored, command);
  if (result.kind !== "changed") throw new Error(result.message);
  return result.catalog;
}

describe("the bundled EPIC catalog", () => {
  const released = bundled.songs.filter(({ sagaId }) => sagaId !== CUT_SONG_SAGA_ID);
  const cut = bundled.songs.filter(({ sagaId }) => sagaId === CUT_SONG_SAGA_ID);

  test("holds the 40 released songs in official track order across the eight sagas", () => {
    expect(released).toHaveLength(40);
    expect(released.map(({ track }) => track)).toEqual(Array.from({ length: 40 }, (_, index) => index + 1));
    expect(bundled.sagas.filter(({ official }) => official).map(({ title }) => title)).toEqual([
      "Troy Saga", "Cyclops Saga", "Ocean Saga", "Circe Saga", "Underworld Saga", "Thunder Saga", "Wisdom Saga",
      "Vengeance Saga", "Ithaca Saga",
    ]);
    expect(titles(released).slice(0, 3)).toEqual(["The Horse and the Infant", "Just a Man", "Full Speed Ahead"]);
    expect(titles(released).at(-1)).toBe("Would You Fall in Love with Me Again");
  });

  test("keeps the unofficial Cut Song Saga apart: last, trackless, and never among the released songs", () => {
    const saga = bundled.saga(CUT_SONG_SAGA_ID);
    expect(saga).toMatchObject({ title: "Cut Song Saga", official: false });
    expect(bundled.sagas.at(-1)?.id).toBe(CUT_SONG_SAGA_ID);
    expect(cut).toHaveLength(10);
    expect(cut.every(({ track }) => track === undefined)).toBe(true);
    // The released order is the same with or without the Cut Song Saga.
    expect(bundled.songs.slice(0, 40)).toEqual(released);
    expect(titles(filterSongs(bundled, { sagaId: CUT_SONG_SAGA_ID }))).toContain("Man of the House (Eurylochus)");
    expect(filterSongs(bundled, { sagaId: "epic:saga:troy" }).some(({ sagaId }) => sagaId === CUT_SONG_SAGA_ID)).toBe(false);
  });

  test("does not bundle ILIUM or any second musical", () => {
    expect(bundled.musicals.map(({ id }) => id)).toEqual([EPIC_MUSICAL_ID]);
  });

  test("uses the approved roles exactly", () => {
    const roles = (title: string) => rolesOf(bundled, bundled.songs.find((song) => song.title === title)!).map(({ name }) => name);
    expect(roles("Full Speed Ahead")).toEqual(["Odysseus", "Eurylochus", "Polites", "Soldiers"]);
    expect(roles("Suffering")).toEqual(["Odysseus", "Siren (Penelope)"]);
    expect(roles("Love in Paradise")).toEqual(["Athena", "Odysseus", "Calypso", "Time Dive", "Polites", "Eurylochus", "Anticlea"]);
    expect(roles("Charybdis")).toEqual(["Odysseus"]);
    expect(roles("Keep Your Friends Close")).toHaveLength(10);
    expect(roles("Pick Me")).toContain("Helen's Suitors");
    expect(bundled.characters.some(({ name }) => /winion$/i.test(name) && name !== "Winions")).toBe(false);
  });

  test("is internally consistent and has unique stable IDs", () => {
    expect(catalogProblems(emptyCatalog())).toEqual([]);
    const ids = [...EPIC_CATALOG.musicals, ...EPIC_CATALOG.sagas, ...EPIC_CATALOG.characters, ...EPIC_CATALOG.songs].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(bundled.song("epic:song:full-speed-ahead")).toMatchObject({ title: "Full Speed Ahead", track: 3 });
    expect(bundled.character("epic:char:siren-penelope")?.name).toBe("Siren (Penelope)");
  });

  test("a role keeps one stable ID across songs, so songs can be filtered by character", () => {
    const polites = filterSongs(bundled, { characterId: "epic:char:polites" });
    expect(titles(polites)).toEqual(expect.arrayContaining(["Full Speed Ahead", "Open Arms", "Your Light"]));
    expect(polites.every(({ characterIds }) => characterIds.includes("epic:char:polites"))).toBe(true);
  });
});

describe("searching and filtering", () => {
  test("searches titles, sagas, and roles ignoring case, accents, and apostrophes", () => {
    expect(titles(filterSongs(bundled, { text: "wouldnt you" }))).toEqual(["Wouldn't You Like"]);
    expect(titles(filterSongs(bundled, { text: "CIRCE saga" }))).toHaveLength(4);
    expect(titles(filterSongs(bundled, { text: "tiresias" }))).toEqual(["No Longer You"]);
    expect(filterSongs(bundled, { text: "zzzz" })).toEqual([]);
  });

  test("combines the musical, saga, and search filters", () => {
    expect(filterSongs(bundled, { musicalId: EPIC_MUSICAL_ID }).length).toBe(50);
    expect(titles(filterSongs(bundled, { sagaId: CUT_SONG_SAGA_ID, text: "pick" }))).toEqual(["Pick Me"]);
    expect(filterSongs(bundled, { musicalId: "other" })).toEqual([]);
  });
});

describe("editing the catalog", () => {
  test("adds a custom musical, saga, and song with its own roles, without touching the bundled records", () => {
    let stored = apply(emptyCatalog(), { type: "add-musical", id: "m1", title: "My Show" });
    stored = apply(stored, { type: "add-saga", id: "g1", musicalId: "m1", title: "Act One" });
    stored = apply(stored, { type: "save-song", id: "s1", sagaId: "g1", title: "Opening", roles: [{ id: "c1", name: "Hero" }, { id: "c2", name: "Chorus" }] });
    const catalog = effectiveCatalog(stored);
    expect(catalog.song("s1")).toMatchObject({ musicalId: "m1", sagaId: "g1", order: 0, characterIds: ["c1", "c2"] });
    expect(rolesOf(catalog, catalog.song("s1")!).map(({ name }) => name)).toEqual(["Hero", "Chorus"]);
    expect(catalog.musicals.map(({ id }) => id)).toEqual([EPIC_MUSICAL_ID, "m1"]);
    expect(catalog.songs.slice(0, 50)).toEqual(bundled.songs);
    expect(catalogProblems(stored)).toEqual([]);
  });

  test("a bundled song can be edited and restored, and keeps its place in the official order", () => {
    const id = "epic:song:full-speed-ahead";
    const edited = apply(emptyCatalog(), { type: "save-song", id, sagaId: "epic:saga:troy", title: "Full Speed Ahead", roles: [
      { id: "epic:char:odysseus", name: "Odysseus" }, { id: "new-role", name: "Narrator" },
    ] });
    expect(isEdited(edited, id)).toBe(true);
    const catalog = effectiveCatalog(edited);
    expect(catalog.song(id)).toMatchObject({ track: 3, order: 2 });
    expect(rolesOf(catalog, catalog.song(id)!).map(({ name }) => name)).toEqual(["Odysseus", "Narrator"]);
    expect(catalog.songs.map(({ id: songId }) => songId)).toEqual(bundled.songs.map(({ id: songId }) => songId));
    const restored = apply(edited, { type: "restore-song", id });
    expect(restored).toEqual(emptyCatalog());
  });

  test("reuses an existing role by name instead of making a lookalike", () => {
    const stored = apply(emptyCatalog(), { type: "save-song", id: "epic:song:monster", sagaId: "epic:saga:underworld", title: "Monster", roles: [
      { id: "x1", name: "odysseus" }, { id: "x2", name: "Ensemble" }, { id: "x3", name: "Hermes" },
    ] });
    expect(effectiveCatalog(stored).song("epic:song:monster")?.characterIds).toEqual(["epic:char:odysseus", "epic:char:ensemble", "epic:char:hermes"]);
    expect(stored.characters).toEqual([]);
  });

  test.each<[string, CatalogCommand, RegExp]>([
    ["a blank title", { type: "add-musical", id: "m", title: "  " }, /musical title/],
    ["a repeated musical title", { type: "add-musical", id: "m", title: "epic: the musical" }, /already exists/],
    ["a saga without a musical", { type: "add-saga", id: "g", musicalId: "nope", title: "Act" }, /Choose a musical/],
    ["a duplicate song title", { type: "save-song", id: "s", sagaId: "epic:saga:troy", title: "just a man", roles: [{ id: "r", name: "A" }] }, /already has a song/],
    ["a song without roles", { type: "save-song", id: "s", sagaId: "epic:saga:troy", title: "New", roles: [] }, /between 1 and/],
    ["the same role twice", { type: "save-song", id: "s", sagaId: "epic:saga:troy", title: "New", roles: [{ id: "a", name: "Zed" }, { id: "b", name: "zed" }] }, /twice/],
    ["moving a bundled song to another saga", { type: "save-song", id: "epic:song:monster", sagaId: "epic:saga:troy", title: "Monster", roles: [{ id: "r", name: "A" }] }, /official order/],
    ["deleting a bundled song", { type: "delete", kind: "song", id: "epic:song:monster" }, /Built-in/],
    ["renaming a bundled saga", { type: "rename", kind: "saga", id: "epic:saga:troy", title: "Troy" }, /Built-in/],
    ["restoring an unchanged song", { type: "restore-song", id: "epic:song:monster" }, /not been changed/],
  ])("rejects %s", (_name, command, message) => {
    const result = changeCatalog(emptyCatalog(), command);
    expect(result).toMatchObject({ kind: "rejected", message: expect.stringMatching(message) });
  });

  test("a saga or musical can be deleted only when empty, and unused custom roles are pruned", () => {
    let stored = apply(emptyCatalog(), { type: "add-musical", id: "m1", title: "Show" });
    stored = apply(stored, { type: "add-saga", id: "g1", musicalId: "m1", title: "Act" });
    stored = apply(stored, { type: "save-song", id: "s1", sagaId: "g1", title: "Song", roles: [{ id: "c1", name: "Hero" }] });
    expect(changeCatalog(stored, { type: "delete", kind: "saga", id: "g1" })).toMatchObject({ kind: "rejected" });
    expect(changeCatalog(stored, { type: "delete", kind: "musical", id: "m1" })).toMatchObject({ kind: "rejected" });
    stored = apply(stored, { type: "delete", kind: "song", id: "s1" });
    expect(stored.characters).toEqual([]);
    stored = apply(apply(stored, { type: "delete", kind: "saga", id: "g1" }), { type: "delete", kind: "musical", id: "m1" });
    expect(stored).toEqual(emptyCatalog());
  });

  test("a custom song's saga can change within its musical, and its title can be renamed", () => {
    let stored = apply(emptyCatalog(), { type: "add-saga", id: "g1", musicalId: EPIC_MUSICAL_ID, title: "Fan Saga" });
    stored = apply(stored, { type: "save-song", id: "s1", sagaId: "g1", title: "Fan Song", roles: [{ id: "c1", name: "Fan" }] });
    stored = apply(stored, { type: "save-song", id: "s1", sagaId: CUT_SONG_SAGA_ID, title: "Fan Song II", roles: [{ id: "c1", name: "Fan" }] });
    expect(effectiveCatalog(stored).song("s1")).toMatchObject({ sagaId: CUT_SONG_SAGA_ID, title: "Fan Song II" });
    stored = apply(stored, { type: "rename", kind: "saga", id: "g1", title: "Fan Works" });
    expect(effectiveCatalog(stored).saga("g1")?.title).toBe("Fan Works");
  });
});
