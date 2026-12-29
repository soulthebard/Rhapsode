import { identityKey, isDiscordUserId, normalizeAlias, normalizeUsername } from "../domain/identity";
import { isTemplateLists } from "../domain/list-style";
import { foldLegacyNicknames } from "../domain/legacy-nickname";
import { isRetiredDefaultWheelUrl } from "../domain/wheel-url";
import { catalogProblems, effectiveCatalog, searchKey } from "../domain/catalog";
import { defaultTheme, WHEEL_SKIP_LIMIT } from "../domain/model";
import type {
  CastRole, CustomRole, CatalogData, Character, CustomPalette, ExportTemplate, Musical, PaletteColors, Performance, Queue, QueueEntry, Saga,
  SettingsV3, Singer, Snapshot, Song, ThemeSettings, WheelSkip,
} from "../domain/model";
import { CUSTOM_PREFIX, THEME_LIMITS } from "../domain/theme-settings";

type Version = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export const BACKUP_LIMIT = 5 * 1024 * 1024;
const FORMAT = "rhapsode-backup";

export class SnapshotError extends Error {}

export function isRecord(value: unknown, keys?: readonly string[]): value is Record<string, unknown> {
  return typeof value === "object" && value !== null &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null) &&
    (keys === undefined || Object.keys(value).every((key) => keys.includes(key)));
}

function text(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function list<T>(value: unknown, check: (item: unknown) => item is T): value is T[] {
  if (!Array.isArray(value) || value.length > 100_000) return false;
  for (const item of value) if (!check(item)) return false;
  return true;
}

function unique<T>(items: readonly T[], key: (item: T) => string) {
  return new Set(items.map(key)).size === items.length;
}

function singer(value: unknown, version: Version): value is Singer {
  if (!isRecord(value, ["id", "username", "discordUserId", "nickname", ...(version >= 2 ? ["aliases"] : []), ...(version >= 6 ? ["displayAlias"] : [])])) return false;
  const { id, username, discordUserId, nickname, aliases, displayAlias } = value;
  return text(id) && text(username) && normalizeUsername(username) === username &&
    (discordUserId === undefined || (text(discordUserId) && isDiscordUserId(discordUserId))) &&
    (nickname === undefined || (text(nickname) && nickname.length <= 32 && !/\p{C}/u.test(nickname))) &&
    (aliases === undefined || (list(aliases, text) && aliases.every((alias) => normalizeAlias(alias) === alias) &&
      unique(aliases, (alias) => identityKey(alias) ?? ""))) &&
    // The name shown on the dashboard is always one of the singer's own aliases.
    (displayAlias === undefined || (text(displayAlias) && Array.isArray(aliases) && aliases.includes(displayAlias)));
}

const LABEL_LIMIT = 200;
const label = (value: unknown): value is string => text(value) && value.length <= LABEL_LIMIT;
const order = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

function character(value: unknown): value is Character {
  return isRecord(value, ["id", "musicalId", "name"]) && text(value.id) && text(value.musicalId) && label(value.name);
}

function song(value: unknown): value is Song {
  return isRecord(value, ["id", "musicalId", "sagaId", "title", "order", "track", "characterIds"]) && text(value.id) &&
    text(value.musicalId) && text(value.sagaId) && label(value.title) && order(value.order) &&
    (value.track === undefined || (order(value.track) && value.track > 0)) &&
    list(value.characterIds, text);
}

function saga(value: unknown): value is Saga {
  return isRecord(value, ["id", "musicalId", "title", "order", "official"]) && text(value.id) && text(value.musicalId) &&
    label(value.title) && order(value.order) && typeof value.official === "boolean";
}

function musical(value: unknown): value is Musical {
  return isRecord(value, ["id", "title"]) && text(value.id) && label(value.title);
}

/** The catalog the manager has added to. Every reference must resolve against the bundled records too. */
export function catalogData(value: unknown): CatalogData | undefined {
  if (!isRecord(value, ["musicals", "sagas", "characters", "songs"]) || !list(value.musicals, musical) ||
      !list(value.sagas, saga) || !list(value.characters, character) || !list(value.songs, song)) return undefined;
  const data = { musicals: value.musicals, sagas: value.sagas, characters: value.characters, songs: value.songs };
  return catalogProblems(data).length ? undefined : data;
}

/** Versions 1 to 5 reserved a nested catalog that nothing ever filled. It is kept, flattened, if present. */
type LegacyCharacter = { id: string; name: string };
type LegacySong = { id: string; title: string; source: "built-in" | "custom"; characters: LegacyCharacter[] };
type LegacyMusical = { id: string; title: string; sagas: { id: string; title: string; songs: LegacySong[] }[] };

function legacyCharacter(value: unknown): value is LegacyCharacter {
  return isRecord(value, ["id", "name"]) && text(value.id) && text(value.name);
}

function legacySong(value: unknown): value is LegacySong {
  return isRecord(value, ["id", "title", "source", "characters"]) && text(value.id) && text(value.title) &&
    (value.source === "built-in" || value.source === "custom") &&
    list(value.characters, legacyCharacter) && unique(value.characters, (entry) => entry.id);
}

function legacyMusical(value: unknown): value is LegacyMusical {
  return isRecord(value, ["id", "title", "sagas"]) && text(value.id) && text(value.title) && list(value.sagas, (item): item is LegacyMusical["sagas"][number] =>
    isRecord(item, ["id", "title", "songs"]) && text(item.id) && text(item.title) && list(item.songs, legacySong)) &&
    unique(value.sagas, (entry) => entry.id);
}

function flattenLegacyCatalog(legacy: readonly LegacyMusical[]): CatalogData {
  const used = new Set<string>();
  const unusedId = (id: string) => {
    let candidate = id;
    for (let n = 2; used.has(candidate); n += 1) candidate = `${id}-${n}`;
    used.add(candidate);
    return candidate;
  };
  const musicals: Musical[] = [];
  const sagas: Saga[] = [];
  const characters: Character[] = [];
  const songs: Song[] = [];
  for (const old of legacy) {
    const musicalId = unusedId(old.id);
    musicals.push({ id: musicalId, title: old.title });
    const roles = new Map<string, string>();
    old.sagas.forEach((oldSaga, sagaIndex) => {
      const sagaId = unusedId(oldSaga.id);
      sagas.push({ id: sagaId, musicalId, title: oldSaga.title, order: sagaIndex, official: false });
      oldSaga.songs.forEach((oldSong, songIndex) => {
        const characterIds = oldSong.characters.map((role) => {
          const key = role.name.trim().toLowerCase();
          let id = roles.get(key);
          if (!id) {
            id = unusedId(role.id);
            roles.set(key, id);
            characters.push({ id, musicalId, name: role.name });
          }
          return id;
        });
        songs.push({ id: unusedId(oldSong.id), musicalId, sagaId, title: oldSong.title, order: songIndex, characterIds: [...new Set(characterIds)] });
      });
    });
  }
  return { musicals, sagas, characters, songs };
}

function template(value: unknown, version: Version): value is ExportTemplate {
  return isRecord(value, ["id", "name", "markdown", ...(version >= 4 ? ["lists"] : [])]) && text(value.id) &&
    text(value.name) && typeof value.markdown === "string" &&
    (value.lists === undefined || isTemplateLists(value.lists));
}

const HEX = /^#[0-9A-Fa-f]{6}$/;
const APPEARANCES = ["system", "light", "dark"];
const INTENSITIES = ["subtle", "tinted", "immersive"];

function paletteColors(value: unknown): value is PaletteColors {
  return isRecord(value, ["canvas", "surface", "accent", "foreground", "secondary"]) &&
    ["canvas", "surface", "accent", "foreground"].every((key) => typeof value[key] === "string" && HEX.test(value[key])) &&
    (value.secondary === undefined || (typeof value.secondary === "string" && HEX.test(value.secondary)));
}

function customPalette(value: unknown): value is CustomPalette {
  return isRecord(value, ["id", "name", "dark", "light"]) && text(value.id) && value.id.startsWith(CUSTOM_PREFIX) &&
    value.id.length <= THEME_LIMITS.idLength && text(value.name) && value.name.length <= THEME_LIMITS.nameLength &&
    paletteColors(value.dark) && (value.light === undefined || paletteColors(value.light));
}

/**
 * Before version 7 the theme held only a mode and, for Fixed, a palette. That data keeps the dark appearance it was
 * always shown in, as the default for new installations does not apply to saved data. Version 7 holds every choice.
 */
function theme(value: unknown, version: Version): ThemeSettings | undefined {
  const fixed = isRecord(value) && value.mode === "fixed";
  if (version < 7) {
    if (!isRecord(value, ["mode", "themeId"])) return undefined;
    if (fixed) return text(value.themeId) ? { ...defaultTheme(), appearance: "dark", mode: "fixed", themeId: value.themeId } : undefined;
    return (value.mode === "adaptive" || value.mode === "neutral") && value.themeId === undefined ?
      { ...defaultTheme(), appearance: "dark", mode: value.mode } : undefined;
  }
  if (!isRecord(value, ["mode", "themeId", "appearance", "intensity", "fullscreenIntensity", "base", "sectionPalettes", "customPalettes"])) return undefined;
  const { mode, themeId, appearance, intensity, fullscreenIntensity, base, sectionPalettes, customPalettes } = value;
  if (typeof appearance !== "string" || !APPEARANCES.includes(appearance) || typeof intensity !== "string" || !INTENSITIES.includes(intensity) ||
      typeof fullscreenIntensity !== "string" || !["inherit", ...INTENSITIES].includes(fullscreenIntensity) || (base !== "laurel" && base !== "graphite" && base !== "discord-inspired") ||
      !isRecord(sectionPalettes) || Object.keys(sectionPalettes).length > THEME_LIMITS.sectionPalettes ||
      !Object.entries(sectionPalettes).every(([section, id]) => text(section) && text(id) && id.length <= THEME_LIMITS.idLength) ||
      !list(customPalettes, customPalette) || customPalettes.length > THEME_LIMITS.customPalettes || !unique(customPalettes, (item) => item.id)) return undefined;
  const common = {
    appearance: appearance as ThemeSettings["appearance"], intensity: intensity as ThemeSettings["intensity"],
    fullscreenIntensity: fullscreenIntensity as ThemeSettings["fullscreenIntensity"], base: base as ThemeSettings["base"],
    sectionPalettes: sectionPalettes as Record<string, string>, customPalettes,
  };
  if (mode === "fixed") return text(themeId) ? { ...common, mode, themeId } : undefined;
  return (mode === "adaptive" || mode === "neutral") && themeId === undefined ? { ...common, mode } : undefined;
}

function isWheelSkip(value: unknown): value is WheelSkip {
  return isRecord(value, ["mode", "recent"]) && (value.mode === "off" || value.mode === "session" || value.mode === "recent") &&
    typeof value.recent === "number" && Number.isInteger(value.recent) && value.recent >= 1 && value.recent <= WHEEL_SKIP_LIMIT;
}

function settings(value: unknown, version: Version): SettingsV3 | undefined {
  if (!isRecord(value, ["readinessDurationMs", "wheelSound", "externalWheelUrl", "theme", ...(version >= 3 ? ["discordExport"] : []), ...(version >= 6 ? ["holdReturn"] : []), ...(version >= 8 ? ["wheelLinkOmitted"] : []), ...(version >= 9 ? ["groupRotation"] : []), ...(version >= 10 ? ["wheelSkip"] : [])])) return undefined;
  const { readinessDurationMs, wheelSound, externalWheelUrl, holdReturn, wheelLinkOmitted, groupRotation, wheelSkip } = value;
  if (wheelSkip !== undefined && !isWheelSkip(wheelSkip)) return undefined;
  if (groupRotation !== undefined && groupRotation !== "all" && groupRotation !== "current") return undefined;
  // Leaving the link out is a choice of its own, so it cannot also name an address.
  if (wheelLinkOmitted !== undefined && (wheelLinkOmitted !== true || externalWheelUrl !== undefined)) return undefined;
  if (holdReturn !== undefined && holdReturn !== "end" && holdReturn !== "previous" && holdReturn !== "next") return undefined;
  if (typeof readinessDurationMs !== "number" || !Number.isSafeInteger(readinessDurationMs) ||
      readinessDurationMs <= 0 || typeof wheelSound !== "boolean" ||
      (externalWheelUrl !== undefined && (!text(externalWheelUrl) || !/^https?:\/\/\S+$/i.test(externalWheelUrl)))) return undefined;
  const decodedTheme = theme(value.theme, version);
  if (!decodedTheme) return undefined;
  // Data from before the setting existed keeps the plain usernames it was always exported with.
  // The default for new installations does not apply to saved data.
  // Versions 3 and 4 saved a mention format. It is checked as before and then dropped, because
  // mentions no longer have a setting. Earlier data had no export settings at all.
  const exported = version >= 3 ? value.discordExport : {};
  const savedFormat = version === 3 || version === 4;
  if (!isRecord(exported, savedFormat ? ["mode", "templateId"] : ["templateId"]) ||
      (savedFormat && exported.mode !== "username" && exported.mode !== "id") ||
      (exported.templateId !== undefined && !text(exported.templateId))) return undefined;
  return {
    readinessDurationMs, wheelSound, theme: decodedTheme,
    // An address an earlier build supplied as the default is not a choice the manager made, so it follows the default again.
    ...(externalWheelUrl && !isRetiredDefaultWheelUrl(externalWheelUrl) ? { externalWheelUrl } : {}),
    ...(holdReturn ? { holdReturn } : {}),
    ...(wheelLinkOmitted ? { wheelLinkOmitted } : {}),
    // Data from before the preference existed has none, which means the default: every participant rotates.
    ...(groupRotation ? { groupRotation } : {}),
    // Likewise, none means off.
    ...(wheelSkip ? { wheelSkip } : {}),
    discordExport: exported.templateId ? { templateId: exported.templateId } : {},
  };
}

function entry(value: unknown, version: Version, held = false): value is QueueEntry {
  return isRecord(value, ["id", "singerId", ...(version >= 6 ? ["finalTurn"] : []), ...(version >= 6 && held ? ["heldFrom"] : []),
    ...(version >= 9 && held ? ["returnToEnd"] : [])]) &&
    text(value.id) && text(value.singerId) && (value.finalTurn === undefined || value.finalTurn === true) &&
    (value.returnToEnd === undefined || value.returnToEnd === true) &&
    (value.heldFrom === undefined || (typeof value.heldFrom === "number" && Number.isSafeInteger(value.heldFrom) && value.heldFrom >= 1));
}

function queue(value: unknown, version: Version): value is Queue {
  return isRecord(value, ["active", "held"]) && list(value.active, (item): item is QueueEntry => entry(item, version)) &&
    list(value.held, (item): item is QueueEntry => entry(item, version, true));
}

function castRole(value: unknown): value is CastRole {
  return isRecord(value, ["characterId", "singerIds"]) && text(value.characterId) && list(value.singerIds, text) &&
    unique(value.singerIds, (id) => id);
}

export function customRole(value: unknown): value is CustomRole {
  return isRecord(value, ["id", "name", "singerIds"]) && text(value.id) && label(value.name) && list(value.singerIds, text) &&
    unique(value.singerIds, (id) => id);
}

function performance(value: unknown): value is Performance {
  if (!isRecord(value, ["mode", "songId", "cast", "customRoles"])) return false;
  if (value.mode === "unspecified") return value.songId === undefined && value.cast === undefined && value.customRoles === undefined;
  return (value.mode === "solo" || value.mode === "group") && text(value.songId) && list(value.cast, castRole) &&
    unique(value.cast, (role) => role.characterId) && list(value.customRoles, customRole) &&
    list(value.customRoles, customRole) && value.customRoles.length <= 20 && unique(value.customRoles, (role) => role.id);
}

/** Versions 1 to 5 had a placeholder performance that no screen ever set. A usable one is carried over. */
function legacyPerformance(value: unknown, singerIds: ReadonlySet<string>): Performance | undefined {
  if (!isRecord(value, ["mode", "songId", "cast"]) || (value.songId !== undefined && !text(value.songId))) return undefined;
  if (value.mode === "unspecified" || value.songId === undefined) return { mode: "unspecified" };
  if (value.mode === "solo") return { mode: "solo", songId: value.songId, cast: [], customRoles: [] };
  if (value.mode !== "group" || !Array.isArray(value.cast)) return undefined;
  const assigned = new Map<string, string[]>();
  for (const item of value.cast as unknown[]) {
    if (!isRecord(item, ["character", "singerId"]) || !isRecord(item.character, ["id", "name"]) || !text(item.character.id) ||
        (item.singerId !== undefined && (!text(item.singerId) || !singerIds.has(item.singerId)))) return undefined;
    const singers = assigned.get(item.character.id) ?? [];
    if (item.singerId !== undefined && !singers.includes(item.singerId)) singers.push(item.singerId);
    assigned.set(item.character.id, singers);
  }
  return {
    mode: "group", songId: value.songId, customRoles: [],
    cast: [...assigned].map(([characterId, singers]) => ({ characterId, singerIds: singers })),
  };
}

export function decodeSnapshot(value: unknown): Snapshot {
  if (!isRecord(value) || !("version" in value)) throw new SnapshotError("The saved snapshot has an invalid structure.");
  const { version, session, durable } = value;
  if (version !== 1 && version !== 2 && version !== 3 && version !== 4 && version !== 5 && version !== 6 && version !== 7 && version !== 8 && version !== 9 && version !== 10) throw new SnapshotError("This snapshot schema version is unsupported. Open it with a compatible Rhapsode version.");
  if (!isRecord(value, ["version", "session", "durable"])) throw new SnapshotError("The saved snapshot has an invalid structure.");
  if (!isRecord(session, ["version", "queue", "performance", "performedSongIds", ...(version >= 10 ? ["earlierPerformedSongIds"] : [])]) ||
      !isRecord(durable, ["version", "directory", "catalog", "templates", "settings"])) {
    throw new SnapshotError("The snapshot is missing session or directory data.");
  }
  if (session.version !== (version >= 10 ? 4 : version >= 9 ? 3 : version >= 6 ? 2 : 1) || durable.version !== version) throw new SnapshotError("The session or durable data schema version is unsupported.");
  if (!queue(session.queue, version) || !list(session.performedSongIds, text) || (version >= 6 && !performance(session.performance))) {
    throw new SnapshotError("The queue or performance data is malformed.");
  }
  // Before version 10 there was no count reset, so every completed song is still counted.
  const earlierPerformed = version >= 10 ? session.earlierPerformedSongIds : [];
  if (!list(earlierPerformed, text)) throw new SnapshotError("The queue or performance data is malformed.");
  const decodedSettings = settings(durable.settings, version);
  const decodedCatalog = version >= 6 ? catalogData(durable.catalog) :
    list(durable.catalog, legacyMusical) ? flattenLegacyCatalog(durable.catalog) : undefined;
  if (!list(durable.directory, (item): item is Singer => singer(item, version)) || !decodedCatalog ||
      !list(durable.templates, (item): item is ExportTemplate => template(item, version)) || !decodedSettings) {
    throw new SnapshotError("The directory, catalog, templates, or settings contain invalid values.");
  }
  const { templateId } = decodedSettings.discordExport;
  if (templateId && !durable.templates.some(({ id }) => id === templateId)) {
    throw new SnapshotError("The selected Discord template is missing.");
  }

  // A nickname saved by an earlier build joins the singer's aliases here, unless that would be a cross-singer conflict.
  const directory = foldLegacyNicknames(durable.directory);
  const singerIds = new Set(directory.map(({ id }) => id));
  const discordIds = directory.flatMap(({ discordUserId }) => discordUserId ? [discordUserId] : []);
  const usernames = new Set<string>();
  const namesWithoutIds = new Set<string>();
  for (const record of directory) {
    if (namesWithoutIds.has(record.username) || (!record.discordUserId && usernames.has(record.username))) {
      throw new SnapshotError("The directory contains unresolved duplicate usernames.");
    }
    usernames.add(record.username);
    if (!record.discordUserId) namesWithoutIds.add(record.username);
  }
  if (singerIds.size !== directory.length || new Set(discordIds).size !== discordIds.length) {
    throw new SnapshotError("The directory contains duplicate account or record IDs.");
  }

  const entries = [...session.queue.active, ...session.queue.held];
  if (!unique(entries, (item) => item.id) || !unique(entries, (item) => item.singerId) ||
      entries.some(({ singerId }) => !singerIds.has(singerId))) {
    throw new SnapshotError("Queue entries contain duplicates or point to missing singers.");
  }
  const catalog = effectiveCatalog(decodedCatalog);
  const decodedPerformance = version >= 6 ? session.performance as Performance : legacyPerformance(session.performance, singerIds);
  if (!decodedPerformance) throw new SnapshotError("The queue or performance data is malformed.");
  // A version 1 to 5 performance for a song that cannot be found is the unused placeholder, so it is not carried over.
  const settled: Performance = version < 6 && decodedPerformance.mode !== "unspecified" && !catalog.song(decodedPerformance.songId) ?
    { mode: "unspecified" } : decodedPerformance;
  if (settled.mode !== "unspecified") {
    const performed = catalog.song(settled.songId);
    if (!performed) throw new SnapshotError("The selected song is not in the catalog.");
    if (settled.cast.some(({ characterId }) => !performed.characterIds.includes(characterId))) {
      throw new SnapshotError("The cast has a role that the song does not have.");
    }
    const customNames = settled.customRoles.map(({ name }) => searchKey(name));
    const songNames = performed.characterIds.map((id) => searchKey(catalog.character(id)?.name ?? ""));
    if (new Set([...customNames, ...songNames]).size !== customNames.length + songNames.length) {
      throw new SnapshotError("A custom role repeats the name of another role in the cast.");
    }
    if ([...settled.cast, ...settled.customRoles].some(({ singerIds: assigned }) => assigned.some((id) => !singerIds.has(id)))) {
      throw new SnapshotError("A cast assignment points to a missing singer.");
    }
  }
  if (!unique(durable.templates, (item) => item.id)) throw new SnapshotError("The templates contain duplicate IDs.");
  return {
    version: 10,
    session: {
      version: 4, queue: session.queue, performance: settled,
      performedSongIds: session.performedSongIds, earlierPerformedSongIds: earlierPerformed,
    },
    durable: { version: 10, directory: directory as readonly Singer[], catalog: decodedCatalog, templates: durable.templates, settings: decodedSettings },
  };
}

export function encodeBackup(snapshot: Snapshot) {
  return JSON.stringify({ format: FORMAT, version: 1, snapshot });
}

export function decodeBackup(source: string): Snapshot {
  if (new TextEncoder().encode(source).byteLength > BACKUP_LIMIT) throw new SnapshotError("Choose a backup no larger than 5 MiB.");
  let data: unknown;
  try {
    data = JSON.parse(source) as unknown;
  } catch {
    throw new SnapshotError("This file does not contain valid JSON.");
  }
  if (isRecord(data) && data.format === FORMAT) {
    if (data.version !== 1) throw new SnapshotError("This JSON backup format version is unsupported.");
    if (!isRecord(data, ["format", "version", "snapshot"])) throw new SnapshotError("The JSON backup has an invalid structure.");
    return decodeSnapshot(data.snapshot);
  }
  if (isRecord(data) && data.version === 1 && "session" in data) return decodeSnapshot(data);
  if (isRecord(data) && data.format === "rhapsode-session") {
    throw new SnapshotError("This is a session file. Use Import session file to open it.");
  }
  throw new SnapshotError("Choose a Rhapsode JSON backup.");
}
