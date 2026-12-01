import { identityKey, isDiscordUserId, normalizeAlias, normalizeUsername } from "../domain/identity";
import { isTemplateLists } from "../domain/list-style";
import type { Character, ExportTemplate, Musical, Performance, Queue, QueueEntry, SettingsV3, Singer, Snapshot, Song } from "../domain/model";

type Version = 1 | 2 | 3 | 4 | 5;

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
  if (!isRecord(value, ["id", "username", "discordUserId", "nickname", ...(version >= 2 ? ["aliases"] : [])])) return false;
  const { id, username, discordUserId, nickname, aliases } = value;
  return text(id) && text(username) && normalizeUsername(username) === username &&
    (discordUserId === undefined || (text(discordUserId) && isDiscordUserId(discordUserId))) &&
    (nickname === undefined || (text(nickname) && nickname.length <= 32 && !/\p{C}/u.test(nickname))) &&
    (aliases === undefined || (list(aliases, text) && aliases.every((alias) => normalizeAlias(alias) === alias) &&
      unique(aliases, (alias) => identityKey(alias) ?? "")));
}

function character(value: unknown): value is Character {
  return isRecord(value, ["id", "name"]) && text(value.id) && text(value.name);
}

function song(value: unknown): value is Song {
  return isRecord(value, ["id", "title", "source", "characters"]) && text(value.id) && text(value.title) &&
    (value.source === "built-in" || value.source === "custom") &&
    list(value.characters, character) && unique(value.characters, (entry) => entry.id);
}

function saga(value: unknown): value is Musical["sagas"][number] {
  return isRecord(value, ["id", "title", "songs"]) && text(value.id) && text(value.title) && list(value.songs, song);
}

function musical(value: unknown): value is Musical {
  return isRecord(value, ["id", "title", "sagas"]) && text(value.id) && text(value.title) &&
    list(value.sagas, saga) && unique(value.sagas, (entry) => entry.id);
}

function template(value: unknown, version: Version): value is ExportTemplate {
  return isRecord(value, ["id", "name", "markdown", ...(version >= 4 ? ["lists"] : [])]) && text(value.id) &&
    text(value.name) && typeof value.markdown === "string" &&
    (value.lists === undefined || isTemplateLists(value.lists));
}

function settings(value: unknown, version: Version): SettingsV3 | undefined {
  if (!isRecord(value, ["readinessDurationMs", "wheelSound", "externalWheelUrl", "theme", ...(version >= 3 ? ["discordExport"] : [])])) return undefined;
  const { readinessDurationMs, wheelSound, externalWheelUrl, theme } = value;
  if (typeof readinessDurationMs !== "number" || !Number.isSafeInteger(readinessDurationMs) ||
      readinessDurationMs <= 0 || typeof wheelSound !== "boolean" ||
      (externalWheelUrl !== undefined && (!text(externalWheelUrl) || !/^https?:\/\/\S+$/i.test(externalWheelUrl))) ||
      !isRecord(theme, ["mode", "themeId"])) return undefined;
  const decodedTheme: SettingsV3["theme"] | undefined = theme.mode === "fixed" && text(theme.themeId) ? { mode: "fixed", themeId: theme.themeId } :
    (theme.mode === "adaptive" || theme.mode === "neutral") && theme.themeId === undefined ? { mode: theme.mode } : undefined;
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
    ...(externalWheelUrl ? { externalWheelUrl } : {}),
    discordExport: exported.templateId ? { templateId: exported.templateId } : {},
  };
}

function entry(value: unknown): value is QueueEntry {
  return isRecord(value, ["id", "singerId"]) && text(value.id) && text(value.singerId);
}

function queue(value: unknown): value is Queue {
  return isRecord(value, ["active", "held"]) && list(value.active, entry) && list(value.held, entry);
}

function role(value: unknown): value is { character: Character; singerId?: string } {
  return isRecord(value, ["character", "singerId"]) && character(value.character) &&
    (value.singerId === undefined || text(value.singerId));
}

function performance(value: unknown): value is Performance {
  return isRecord(value, ["mode", "songId", "cast"]) && (value.songId === undefined || text(value.songId)) &&
    (value.mode === "group" ? list(value.cast, role) && unique(value.cast, (item) => item.character.id) :
      (value.mode === "solo" || value.mode === "unspecified") && value.cast === undefined);
}

export function decodeSnapshot(value: unknown): Snapshot {
  if (!isRecord(value) || !("version" in value)) throw new SnapshotError("The saved snapshot has an invalid structure.");
  const { version, session, durable } = value;
  if (version !== 1 && version !== 2 && version !== 3 && version !== 4 && version !== 5) throw new SnapshotError("This snapshot schema version is unsupported. Open it with a compatible Rhapsode version.");
  if (!isRecord(value, ["version", "session", "durable"])) throw new SnapshotError("The saved snapshot has an invalid structure.");
  if (!isRecord(session, ["version", "queue", "performance", "performedSongIds"]) ||
      !isRecord(durable, ["version", "directory", "catalog", "templates", "settings"])) {
    throw new SnapshotError("The snapshot is missing session or directory data.");
  }
  if (session.version !== 1 || durable.version !== version) throw new SnapshotError("The session or durable data schema version is unsupported.");
  if (!queue(session.queue) || !performance(session.performance) || !list(session.performedSongIds, text)) {
    throw new SnapshotError("The queue or performance data is malformed.");
  }
  const decodedSettings = settings(durable.settings, version);
  if (!list(durable.directory, (item): item is Singer => singer(item, version)) ||
      !list(durable.catalog, musical) || !list(durable.templates, (item): item is ExportTemplate => template(item, version)) ||
      !decodedSettings) {
    throw new SnapshotError("The directory, catalog, templates, or settings contain invalid values.");
  }
  const { templateId } = decodedSettings.discordExport;
  if (templateId && !durable.templates.some(({ id }) => id === templateId)) {
    throw new SnapshotError("The selected Discord template is missing.");
  }

  const directory = durable.directory;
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
  if (session.performance.mode === "group" &&
      session.performance.cast.some(({ singerId }) => singerId !== undefined && !singerIds.has(singerId))) {
    throw new SnapshotError("A cast assignment points to a missing singer.");
  }
  const songs = durable.catalog.flatMap(({ sagas }) => sagas.flatMap((entry) => entry.songs));
  const songIds = new Set(songs.map(({ id }) => id));
  if (songIds.size !== songs.length || !unique(durable.catalog, (item) => item.id) ||
      !unique(durable.templates, (item) => item.id) ||
      !unique(session.performedSongIds, (id) => id) ||
      session.performedSongIds.some((id) => !songIds.has(id)) ||
      (session.performance.songId !== undefined && !songIds.has(session.performance.songId))) {
    throw new SnapshotError("The catalog, templates, or performance contain duplicate or missing IDs.");
  }
  return {
    version: 5,
    session: { version: 1, queue: session.queue, performance: session.performance, performedSongIds: session.performedSongIds },
    durable: { version: 5, directory, catalog: durable.catalog, templates: durable.templates, settings: decodedSettings },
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
