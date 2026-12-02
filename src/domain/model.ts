export interface Singer {
  readonly id: string;
  readonly username: string;
  readonly discordUserId?: string;
  readonly nickname?: string;
  readonly aliases?: readonly string[];
  /**
   * One of the aliases, shown on the dashboard in place of the username, which is then shown beside it. It changes
   * only what is displayed here. Announcements still use the Discord ID, or the username when there is no ID.
   */
  readonly displayAlias?: string;
}

export interface QueueEntry {
  readonly id: string;
  readonly singerId: string;
  /**
   * Held entries only: the numerical position in the active queue (0 is Now Playing) the singer held when
   * placed on hold, or 1 (Next in Line) for a singer held from Now Playing. Returning to it is the default.
   */
  readonly heldFrom?: number;
  /** Scheduled removal: the singer leaves the session after finishing their turn. Kept through moves and Holding. */
  readonly finalTurn?: true;
}

export interface Queue {
  /** Index 0 is Now Playing, index 1 is Next in Line. */
  readonly active: readonly QueueEntry[];
  readonly held: readonly QueueEntry[];
}

/** One assignment in a group performance. A role may have no singer, and a singer may fill several roles. */
export interface CastRole {
  readonly characterId: string;
  readonly singerIds: readonly string[];
}

/**
 * A role added for one performance only. It is never part of the catalog: it lasts until the song changes or
 * the turn ends, and it can be renamed or removed while it lasts.
 */
export interface CustomRole {
  readonly id: string;
  readonly name: string;
  readonly singerIds: readonly string[];
}

/**
 * What the current singer is performing. Without a song nothing else is held. The cast of a group
 * performance is kept when the mode returns to solo, and is cleared when the song changes or the turn ends.
 */
export type Performance =
  | { readonly mode: "unspecified" }
  | {
      readonly mode: "solo" | "group";
      readonly songId: string;
      readonly cast: readonly CastRole[];
      /** Roles added to this performance alone, after the song's own roles. */
      readonly customRoles: readonly CustomRole[];
    };

export interface Musical {
  readonly id: string;
  readonly title: string;
}

export interface Saga {
  readonly id: string;
  readonly musicalId: string;
  readonly title: string;
  /** Position among the musical's sagas. */
  readonly order: number;
  /** False for a manager-facing grouping that the musical's creators did not release as a saga. */
  readonly official: boolean;
}

/** A role a song can cast. Stable across songs of one musical, so filtering by character is possible. */
export interface Character {
  readonly id: string;
  readonly musicalId: string;
  readonly name: string;
}

export interface Song {
  readonly id: string;
  readonly musicalId: string;
  readonly sagaId: string;
  readonly title: string;
  /** Position within its saga. */
  readonly order: number;
  /** The song's number in the official track listing, when it has one. */
  readonly track?: number;
  readonly characterIds: readonly string[];
}

/**
 * The records a manager has added or edited. Built-in records are not stored. A stored record with a
 * built-in ID replaces that record, and removing it restores the built-in one.
 */
export interface CatalogData {
  readonly musicals: readonly Musical[];
  readonly sagas: readonly Saga[];
  readonly characters: readonly Character[];
  readonly songs: readonly Song[];
}

/**
 * How a template writes one list of singers. A row is `prefix`, then the number
 * and `numbering.after` when numbered, then the username, then `suffix`. Rows are
 * joined with `separator`. These are literal text: nothing in them is evaluated.
 */
export interface ListStyle {
  readonly prefix: string;
  readonly suffix: string;
  readonly separator: string;
  /** Written when the list is empty. */
  readonly empty?: string;
  readonly numbering?: { readonly start: number; readonly pad: number; readonly after: string };
}

export interface QueueListStyle extends ListStyle {
  /** True when the list repeats Next in Line as its first row. */
  readonly includesNext: boolean;
}

/** Only templates that need their own rows have these. Without them, the standard rows apply. */
export interface TemplateLists {
  readonly queue?: QueueListStyle;
  readonly held?: ListStyle;
}

export interface ExportTemplate {
  readonly id: string;
  readonly name: string;
  readonly markdown: string;
  readonly lists?: TemplateLists;
}

/** Where Return from hold offers to put a singer: the end of the queue, the position they held, or Next in Line. */
export type HoldReturn = "end" | "previous" | "next";

export interface Settings {
  readonly readinessDurationMs: number;
  /** Absent means the end of the queue, which is how every installation began. */
  readonly holdReturn?: HoldReturn;
  readonly wheelSound: boolean;
  readonly externalWheelUrl?: string;
  readonly theme:
    | { readonly mode: "adaptive" | "neutral" }
    | { readonly mode: "fixed"; readonly themeId: string };
}

export interface Session {
  readonly version: 2;
  readonly queue: Queue;
  readonly performance: Performance;
  /** Songs completed this session, oldest first. A song sung twice appears twice. */
  readonly performedSongIds: readonly string[];
}

/**
 * The saved announcement template in use. Mentions need no setting: Now Playing and Next in Line are
 * always written as a Discord ID mention when the singer has an ID, and as the plain @username when not.
 */
export interface DiscordExportSettings {
  readonly templateId?: string;
}

export interface SettingsV3 extends Settings {
  readonly discordExport: DiscordExportSettings;
}

/**
 * The current schema. Version 4 added the optional list styles on templates. Version 5 removed the
 * mention format, which no longer has a purpose. Version 6 added held-singer return positions, the song
 * performance and its cast, completed-song history, and the catalog the manager has added to. Versions 1
 * to 5 migrate to it without losing anything.
 */
export interface Snapshot {
  readonly version: 6;
  readonly session: Session;
  readonly durable: {
    readonly version: 6;
    readonly directory: readonly Singer[];
    readonly catalog: CatalogData;
    readonly templates: readonly ExportTemplate[];
    readonly settings: SettingsV3;
  };
}

export function emptyCatalog(): CatalogData {
  return { musicals: [], sagas: [], characters: [], songs: [] };
}

export function emptySession(): Session {
  return { version: 2, queue: { active: [], held: [] }, performance: { mode: "unspecified" }, performedSongIds: [] };
}

export function emptySnapshot(): Snapshot {
  return {
    version: 6,
    session: emptySession(),
    durable: {
      version: 6, directory: [], catalog: emptyCatalog(), templates: [],
      settings: {
        readinessDurationMs: 120_000, wheelSound: false, theme: { mode: "adaptive" },
        discordExport: {},
      },
    },
  };
}
