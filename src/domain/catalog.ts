import { EPIC_CATALOG } from "../catalog/epic";
import { emptyCatalog } from "./model";
import type { CatalogData, Character, Musical, Saga, Song } from "./model";

/** The bundled records and the manager's changes to them, read as one catalog. Sorted for display. */
export interface Catalog {
  readonly musicals: readonly Musical[];
  readonly sagas: readonly Saga[];
  readonly characters: readonly Character[];
  readonly songs: readonly Song[];
  readonly musical: (id: string) => Musical | undefined;
  readonly saga: (id: string) => Saga | undefined;
  readonly character: (id: string) => Character | undefined;
  readonly song: (id: string) => Song | undefined;
}

export const TITLE_LIMIT = 100;
export const ROLE_LIMIT = 40;
export const ROLE_NAME_LIMIT = 60;

type Identified = { readonly id: string };

/** Stored records replace bundled ones that share their ID. New IDs follow, in stored order. */
function overlay<T extends Identified>(bundled: readonly T[], stored: readonly T[]): T[] {
  const replacements = new Map(stored.map((record) => [record.id, record]));
  const known = new Set(bundled.map(({ id }) => id));
  return [...bundled.map((record) => replacements.get(record.id) ?? record), ...stored.filter(({ id }) => !known.has(id))];
}

export function effectiveCatalog(stored: CatalogData = emptyCatalog(), bundled: CatalogData = EPIC_CATALOG): Catalog {
  const musicals = overlay(bundled.musicals, stored.musicals);
  const musicalRank = new Map(musicals.map(({ id }, index) => [id, index]));
  const sagas = overlay(bundled.sagas, stored.sagas).sort((a, b) =>
    (musicalRank.get(a.musicalId) ?? 0) - (musicalRank.get(b.musicalId) ?? 0) || a.order - b.order);
  const sagaRank = new Map(sagas.map(({ id }, index) => [id, index]));
  const songs = overlay(bundled.songs, stored.songs).sort((a, b) =>
    (sagaRank.get(a.sagaId) ?? 0) - (sagaRank.get(b.sagaId) ?? 0) || a.order - b.order);
  const characters = overlay(bundled.characters, stored.characters);
  const lookup = <T extends Identified>(records: readonly T[]) => {
    const byId = new Map(records.map((record) => [record.id, record]));
    return (id: string) => byId.get(id);
  };
  return {
    musicals, sagas, characters, songs,
    musical: lookup(musicals), saga: lookup(sagas), character: lookup(characters), song: lookup(songs),
  };
}

export function isBuiltIn(kind: keyof CatalogData, id: string, bundled: CatalogData = EPIC_CATALOG): boolean {
  return (bundled[kind] as readonly Identified[]).some((record) => record.id === id);
}

/** A bundled song the manager has changed. */
export function isEdited(stored: CatalogData, songId: string, bundled: CatalogData = EPIC_CATALOG): boolean {
  return isBuiltIn("songs", songId, bundled) && stored.songs.some(({ id }) => id === songId);
}

/** The roles of a song in the order the song lists them. A role that no longer exists is left out. */
export function rolesOf(catalog: Catalog, song: Song): readonly Character[] {
  return song.characterIds.flatMap((id) => {
    const character = catalog.character(id);
    return character ? [character] : [];
  });
}

/** Lowercase, without accents, apostrophes, or other punctuation, so "wouldnt" finds "Wouldn't You Like". */
export function searchKey(text: string): string {
  return text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export interface SongFilter {
  readonly text?: string;
  readonly musicalId?: string;
  readonly sagaId?: string;
  readonly characterId?: string;
}

/**
 * How well a song answers a search, best first: 1 the title is the search, 2 the title starts with it, 3 the title holds
 * it (as a phrase, or every word of it somewhere in the title), 4 a title alias (songs have none yet, so this tier is
 * empty), 5 a role's name holds every word, 6 the section, the musical, or words spread over several of these.
 * Zero means the song does not match at all. Matching ignores capitalization, accents and punctuation.
 */
function relevance(catalog: Catalog, song: Song, words: readonly string[]): 0 | 1 | 2 | 3 | 5 | 6 {
  const query = words.join(" ");
  const title = searchKey(song.title);
  if (title === query) return 1;
  if (title.startsWith(query)) return 2;
  if (title.includes(query) || words.every((word) => title.includes(word))) return 3;
  const roles = searchKey(rolesOf(catalog, song).map(({ name }) => name).join(" "));
  if (words.every((word) => roles.includes(word))) return 5;
  const everything = searchKey([
    song.title, catalog.saga(song.sagaId)?.title ?? "", catalog.musical(song.musicalId)?.title ?? "", roles,
  ].join(" "));
  return words.every((word) => everything.includes(word)) ? 6 : 0;
}

/**
 * Songs in catalog order. Every word of the search must appear in the song's title, its section, its musical, or one
 * of its roles. A section is whatever a musical groups its songs into: an act, a saga, or a manager's own grouping.
 * Choosing one shows only its songs, so an unofficial section never mixes into an official one.
 * (The stored records and their IDs still use the name saga, which is internal and unchanged.)
 *
 * With a search, songs whose title answers it come before songs that only have a matching role or other detail, in the
 * order `relevance` describes, and songs of equal relevance keep the catalog order. Without one, it is catalog order.
 * The same songs match as ever: only their order differs.
 */
export function filterSongs(catalog: Catalog, filter: SongFilter = {}): readonly Song[] {
  const words = searchKey(filter.text ?? "").split(" ").filter(Boolean);
  const inScope = catalog.songs.filter((song) => {
    if (filter.musicalId && song.musicalId !== filter.musicalId) return false;
    if (filter.sagaId && song.sagaId !== filter.sagaId) return false;
    return !(filter.characterId && !song.characterIds.includes(filter.characterId));
  });
  if (!words.length) return inScope;
  const ranked = inScope.flatMap((song) => {
    const tier = relevance(catalog, song, words);
    return tier ? [{ song, tier }] : [];
  });
  // Array.prototype.sort is stable, so equal tiers stay in catalog order.
  return ranked.sort((a, b) => a.tier - b.tier).map(({ song }) => song);
}

export type CatalogCommand =
  | { readonly type: "add-musical"; readonly id: string; readonly title: string }
  | { readonly type: "add-saga"; readonly id: string; readonly musicalId: string; readonly title: string }
  | { readonly type: "rename"; readonly kind: "musical" | "saga"; readonly id: string; readonly title: string }
  | {
      readonly type: "save-song";
      readonly id: string;
      readonly sagaId: string;
      readonly title: string;
      /**
       * An existing role by ID, or a new one with an unused ID. An existing role keeps its ID when its name changes,
       * so renaming it renames that one role wherever the musical uses it. A new row whose name already exists in
       * the musical reuses that role.
       */
      readonly roles: readonly { readonly id: string; readonly name: string }[];
    }
  | { readonly type: "restore-song"; readonly id: string }
  | { readonly type: "delete"; readonly kind: "musical" | "saga" | "song"; readonly id: string };

export type CatalogResult =
  | { readonly kind: "changed"; readonly catalog: CatalogData; readonly message: string }
  | { readonly kind: "rejected"; readonly message: string };

function cleanText(input: string, limit: number): string | undefined {
  const value = input.replace(/\s+/g, " ").trim();
  return value && value.length <= limit && !/\p{C}/u.test(value) ? value : undefined;
}

const sameRoles = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((id, index) => id === b[index]);

/** Custom characters that no song uses any longer. Bundled characters are never stored unless a song needs them. */
function pruned(data: CatalogData, bundled: CatalogData): CatalogData {
  const used = new Set(overlay(bundled.songs, data.songs).flatMap(({ characterIds }) => characterIds));
  return { ...data, characters: data.characters.filter(({ id }) => used.has(id)) };
}

function withSong(data: CatalogData, song: Song, bundled: CatalogData): CatalogData {
  const original = bundled.songs.find(({ id }) => id === song.id);
  const unchanged = original !== undefined && original.title === song.title && original.sagaId === song.sagaId &&
    sameRoles(original.characterIds, song.characterIds);
  const others = data.songs.filter(({ id }) => id !== song.id);
  return { ...data, songs: unchanged ? others : [...others, song] };
}

export function changeCatalog(
  stored: CatalogData,
  command: CatalogCommand,
  bundled: CatalogData = EPIC_CATALOG,
): CatalogResult {
  const catalog = effectiveCatalog(stored, bundled);
  const reject = (message: string): CatalogResult => ({ kind: "rejected", message });
  const done = (data: CatalogData, message: string): CatalogResult => ({ kind: "changed", catalog: pruned(data, bundled), message });
  const idTaken = (id: string) => !id.trim() ||
    [...catalog.musicals, ...catalog.sagas, ...catalog.characters, ...catalog.songs].some((record) => record.id === id);

  switch (command.type) {
    case "add-musical": {
      const title = cleanText(command.title, TITLE_LIMIT);
      if (!title) return reject(`Enter a musical title of up to ${TITLE_LIMIT} characters.`);
      if (idTaken(command.id)) return reject("The catalog changed. Try again.");
      if (catalog.musicals.some((musical) => searchKey(musical.title) === searchKey(title))) return reject("A musical with that title already exists.");
      return done({ ...stored, musicals: [...stored.musicals, { id: command.id, title }] }, `${title} added.`);
    }
    case "add-saga": {
      const title = cleanText(command.title, TITLE_LIMIT);
      if (!title) return reject(`Enter a section title of up to ${TITLE_LIMIT} characters.`);
      if (!catalog.musical(command.musicalId)) return reject("Choose a musical for this section.");
      if (idTaken(command.id)) return reject("The catalog changed. Try again.");
      if (catalog.sagas.some((saga) => saga.musicalId === command.musicalId && searchKey(saga.title) === searchKey(title))) {
        return reject("This musical already has a section with that title.");
      }
      const order = Math.max(-1, ...catalog.sagas.filter((saga) => saga.musicalId === command.musicalId).map((saga) => saga.order)) + 1;
      const saga = { id: command.id, musicalId: command.musicalId, title, order, official: false };
      return done({ ...stored, sagas: [...stored.sagas, saga] }, `${title} added.`);
    }
    case "rename": {
      const title = cleanText(command.title, TITLE_LIMIT);
      if (!title) return reject(`Enter a title of up to ${TITLE_LIMIT} characters.`);
      if (isBuiltIn(command.kind === "musical" ? "musicals" : "sagas", command.id, bundled)) return reject("Built-in titles cannot be renamed.");
      if (command.kind === "musical") {
        const musical = stored.musicals.find(({ id }) => id === command.id);
        if (!musical) return reject("This musical is no longer in the catalog.");
        if (catalog.musicals.some((other) => other.id !== musical.id && searchKey(other.title) === searchKey(title))) return reject("A musical with that title already exists.");
        return done({ ...stored, musicals: stored.musicals.map((other) => other === musical ? { ...other, title } : other) }, "Title saved.");
      }
      const saga = stored.sagas.find(({ id }) => id === command.id);
      if (!saga) return reject("This section is no longer in the catalog.");
      if (catalog.sagas.some((other) => other.id !== saga.id && other.musicalId === saga.musicalId && searchKey(other.title) === searchKey(title))) {
        return reject("This musical already has a section with that title.");
      }
      return done({ ...stored, sagas: stored.sagas.map((other) => other === saga ? { ...other, title } : other) }, "Title saved.");
    }
    case "save-song": {
      const title = cleanText(command.title, TITLE_LIMIT);
      if (!title) return reject(`Enter a song title of up to ${TITLE_LIMIT} characters.`);
      const saga = catalog.saga(command.sagaId);
      if (!saga) return reject("Choose a section for this song.");
      const existing = catalog.song(command.id);
      if (existing && existing.sagaId !== command.sagaId && isBuiltIn("songs", command.id, bundled)) {
        return reject("A built-in song stays in its section, so the official order does not change.");
      }
      if (existing && existing.musicalId !== saga.musicalId) return reject("A song cannot move to another musical.");
      if (!existing && idTaken(command.id)) return reject("The catalog changed. Try again.");
      if (catalog.songs.some((song) => song.id !== command.id && song.musicalId === saga.musicalId && searchKey(song.title) === searchKey(title))) {
        return reject("This musical already has a song with that title.");
      }
      if (command.roles.length === 0 || command.roles.length > ROLE_LIMIT) return reject(`Give the song between 1 and ${ROLE_LIMIT} roles.`);

      const characters = [...stored.characters];
      const known = (id: string) => catalog.character(id) ?? characters.find((character) => character.id === id);
      const characterIds: string[] = [];
      for (const role of command.roles) {
        const name = cleanText(role.name, ROLE_NAME_LIMIT);
        if (!name) return reject(`Each role needs a name of up to ${ROLE_NAME_LIMIT} characters.`);
        const current = catalog.character(role.id);
        const sameName = [...catalog.characters, ...characters].find((character) =>
          character.musicalId === saga.musicalId && searchKey(character.name) === searchKey(name));
        let id: string;
        if (current && current.musicalId === saga.musicalId) {
          id = current.id;
          if (current.name !== name) {
            if (sameName && sameName.id !== current.id) return reject(`Another role in this musical is already named ${sameName.name}.`);
            // The ID stays. Only the name changes, and the stored record replaces the bundled one by ID.
            const renamed = { ...current, name };
            const at = characters.findIndex((character) => character.id === current.id);
            if (at >= 0) characters[at] = renamed;
            else characters.push(renamed);
          }
        } else if (sameName) id = sameName.id;
        else {
          if (known(role.id) || !role.id.trim()) return reject("The catalog changed. Try again.");
          characters.push({ id: role.id, musicalId: saga.musicalId, name });
          id = role.id;
        }
        if (characterIds.includes(id)) return reject(`The role ${name} appears twice.`);
        characterIds.push(id);
      }
      const order = existing?.order ?? Math.max(-1, ...catalog.songs.filter((song) => song.sagaId === saga.id).map((song) => song.order)) + 1;
      const song: Song = {
        id: command.id, musicalId: saga.musicalId, sagaId: saga.id, title, order, characterIds,
        ...(existing?.track !== undefined ? { track: existing.track } : {}),
      };
      // A bundled role that this song now uses must stay available, so only new roles are stored.
      const stored2 = { ...stored, characters };
      return done(withSong(stored2, song, bundled), existing ? `${title} saved.` : `${title} added.`);
    }
    case "restore-song": {
      if (!isEdited(stored, command.id, bundled)) return reject("This song has not been changed.");
      return done({ ...stored, songs: stored.songs.filter(({ id }) => id !== command.id) }, "Built-in song restored.");
    }
    case "delete": {
      const kind = command.kind === "musical" ? "musicals" : command.kind === "saga" ? "sagas" : "songs";
      if (isBuiltIn(kind, command.id, bundled)) return reject("Built-in entries cannot be deleted.");
      if (!stored[kind].some(({ id }) => id === command.id)) return reject("This entry is no longer in the catalog.");
      if (command.kind === "musical" && catalog.sagas.some(({ musicalId }) => musicalId === command.id)) return reject("Delete this musical's sections first.");
      if (command.kind === "saga" && catalog.songs.some(({ sagaId }) => sagaId === command.id)) return reject("Delete this section's songs first.");
      return done({ ...stored, [kind]: stored[kind].filter(({ id }) => id !== command.id) }, "Deleted.");
    }
  }
}

/** Problems that make stored records unusable. Empty when every reference resolves. */
export function catalogProblems(stored: CatalogData, bundled: CatalogData = EPIC_CATALOG): string[] {
  const problems: string[] = [];
  const catalog = effectiveCatalog(stored, bundled);
  for (const kind of ["musicals", "sagas", "characters", "songs"] as const) {
    const ids = stored[kind].map(({ id }) => id);
    if (new Set(ids).size !== ids.length) problems.push(`Duplicate ${kind} IDs.`);
  }
  const every = [...catalog.musicals, ...catalog.sagas, ...catalog.characters, ...catalog.songs].map(({ id }) => id);
  if (new Set(every).size !== every.length) problems.push("An ID is used by two kinds of record.");
  for (const saga of catalog.sagas) if (!catalog.musical(saga.musicalId)) problems.push(`Saga ${saga.id} has no musical.`);
  for (const character of catalog.characters) if (!catalog.musical(character.musicalId)) problems.push(`Role ${character.id} has no musical.`);
  for (const song of catalog.songs) {
    const saga = catalog.saga(song.sagaId);
    if (!saga || saga.musicalId !== song.musicalId) problems.push(`Song ${song.id} has no matching saga.`);
    if (song.characterIds.length === 0 || new Set(song.characterIds).size !== song.characterIds.length) problems.push(`Song ${song.id} has invalid roles.`);
    for (const id of song.characterIds) {
      const character = catalog.character(id);
      if (!character || character.musicalId !== song.musicalId) problems.push(`Song ${song.id} uses a missing role.`);
    }
  }
  return problems;
}
