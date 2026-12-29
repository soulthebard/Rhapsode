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
  /**
   * Held entries only: this singer performed in a completed group song while on hold, so Return from hold selects the
   * end of the queue, whatever the preference or the recorded position. The manager can still choose any position.
   */
  readonly returnToEnd?: true;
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

/**
 * Who moves to the end of the queue when a group song is completed: every singer cast in it, or only the singer whose
 * turn it was. Solo songs and turns without a song move only the current singer either way.
 */
export type GroupRotation = "all" | "current";

/**
 * Which performed songs the wheel leaves off: none, every one still counted this session, or those sung in the last
 * `recent` counted performances. `recent` is kept in every mode, so switching back does not lose the number.
 */
export interface WheelSkip {
  readonly mode: "off" | "session" | "recent";
  readonly recent: number;
}

/** The largest number of recent performances the rule can be set to. */
export const WHEEL_SKIP_LIMIT = 999;

export const DEFAULT_WHEEL_SKIP: WheelSkip = { mode: "off", recent: 5 };

export interface Settings {
  readonly readinessDurationMs: number;
  /** Absent means off, which is how every turn began before the choice was saved. */
  readonly wheelSkip?: WheelSkip;
  /** Absent means the end of the queue, which is how every installation began. */
  readonly holdReturn?: HoldReturn;
  /** Absent means `all`, the default for new and existing installations. */
  readonly groupRotation?: GroupRotation;
  readonly wheelSound: boolean;
  /** A custom song wheel address. Absent, with `wheelLinkOmitted` also absent, means the bundled Rhapsode wheel. */
  readonly externalWheelUrl?: string;
  /** The manager chose to leave the wheel link out. Never present together with `externalWheelUrl`. */
  readonly wheelLinkOmitted?: true;
  readonly theme: ThemeSettings;
}

/** The four base colors of a palette in one appearance, and its optional expressive secondary accent. */
export interface PaletteColors {
  readonly canvas: string;
  readonly surface: string;
  readonly accent: string;
  readonly foreground: string;
  readonly secondary?: string;
}

/** A palette the manager made. Its ID always starts with `custom:`, so it can never collide with a built-in one. */
export interface CustomPalette {
  readonly id: string;
  readonly name: string;
  readonly dark: PaletteColors;
  /** Absent means the light appearance is derived from the dark one. */
  readonly light?: PaletteColors;
}

export type ThemeAppearance = "system" | "light" | "dark";
export type ThemeIntensity = "subtle" | "tinted" | "immersive";

/**
 * The saved theme (docs/phase-7.md). It is the only place theme choices are stored, as part of the durable
 * settings, so backups and migrations carry it. The public song wheel never reads it.
 */
export type ThemeSettings = {
  readonly appearance: ThemeAppearance;
  readonly intensity: ThemeIntensity;
  /** The intensity used in fullscreen. `inherit` follows `intensity`. */
  readonly fullscreenIntensity: "inherit" | ThemeIntensity;
  /** The core foundation: what Tinted and Subtle blend toward, and what Adaptive uses when a song has no palette. */
  readonly base: "laurel" | "graphite" | "discord-inspired";
  /** Palette IDs the manager assigned to sections, by section ID. They take precedence over the built-in pairing. */
  readonly sectionPalettes: Readonly<Record<string, string>>;
  readonly customPalettes: readonly CustomPalette[];
} & (
  | { readonly mode: "adaptive" | "neutral" }
  | { readonly mode: "fixed"; readonly themeId: string }
);

/** The theme of a new installation. Saved data from before Phase 7 migrates to `dark`, the only appearance it had. */
export function defaultTheme(): ThemeSettings {
  return {
    mode: "adaptive", appearance: "system", intensity: "tinted", fullscreenIntensity: "immersive",
    base: "laurel", sectionPalettes: {}, customPalettes: [],
  };
}

export interface Session {
  readonly version: 4;
  readonly queue: Queue;
  readonly performance: Performance;
  /**
   * Songs completed this session and still counted, oldest first. A song sung twice appears twice. Its length is the
   * performance count, and it is what "skip songs already performed" leaves out.
   */
  readonly performedSongIds: readonly string[];
  /** Songs completed before the manager last reset the count. They are kept as history and no longer counted. */
  readonly earlierPerformedSongIds: readonly string[];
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
 * performance and its cast, completed-song history, and the catalog the manager has added to. Version 7
 * widened the theme setting (appearance, intensities, base, section palettes and custom palettes). Version 8 added the
 * choice to leave the wheel link out. Version 9 added the group rotation preference and the mark on held singers who
 * performed in a group song. Version 10 added the completed songs set aside by a performance count reset, and the
 * saved choice of which performed songs the wheel skips. Versions 1 to 9 migrate to it without losing anything.
 */
export interface Snapshot {
  readonly version: 10;
  readonly session: Session;
  readonly durable: {
    readonly version: 10;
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
  return {
    version: 4, queue: { active: [], held: [] }, performance: { mode: "unspecified" },
    performedSongIds: [], earlierPerformedSongIds: [],
  };
}

export function emptySnapshot(): Snapshot {
  return {
    version: 10,
    session: emptySession(),
    durable: {
      version: 10, directory: [], catalog: emptyCatalog(), templates: [],
      settings: {
        readinessDurationMs: 120_000, wheelSound: false, theme: defaultTheme(),
        discordExport: {},
      },
    },
  };
}
