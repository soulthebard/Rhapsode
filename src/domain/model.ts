export interface Singer {
  readonly id: string;
  readonly username: string;
  readonly discordUserId?: string;
  readonly nickname?: string;
  readonly aliases?: readonly string[];
}

export interface QueueEntry {
  readonly id: string;
  readonly singerId: string;
}

export interface Queue {
  /** Index 0 is Now Playing, index 1 is Next in Line. */
  readonly active: readonly QueueEntry[];
  readonly held: readonly QueueEntry[];
}

export type Character = { readonly id: string; readonly name: string };

export type Performance =
  | { readonly mode: "unspecified" | "solo"; readonly songId?: string }
  | {
      readonly mode: "group";
      readonly songId?: string;
      readonly cast: readonly {
        readonly character: Character;
        readonly singerId?: string;
      }[];
    };

export interface Song {
  readonly id: string;
  readonly title: string;
  readonly characters: readonly Character[];
  readonly source: "built-in" | "custom";
}

export interface Musical {
  readonly id: string;
  readonly title: string;
  readonly sagas: readonly {
    readonly id: string;
    readonly title: string;
    readonly songs: readonly Song[];
  }[];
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

export interface Settings {
  readonly readinessDurationMs: number;
  readonly wheelSound: boolean;
  readonly externalWheelUrl?: string;
  readonly theme:
    | { readonly mode: "adaptive" | "neutral" }
    | { readonly mode: "fixed"; readonly themeId: string };
}

export interface SessionV1 {
  readonly version: 1;
  readonly queue: Queue;
  readonly performance: Performance;
  readonly performedSongIds: readonly string[];
}

export interface DurableDataV1 {
  readonly version: 1;
  readonly directory: readonly Omit<Singer, "aliases">[];
  readonly catalog: readonly Musical[];
  readonly templates: readonly ExportTemplate[];
  readonly settings: Settings;
}

export interface SnapshotV1 {
  readonly version: 1;
  readonly session: SessionV1;
  readonly durable: DurableDataV1;
}

export interface DurableDataV2 extends Omit<DurableDataV1, "version" | "directory"> {
  readonly version: 2;
  readonly directory: readonly Singer[];
}

export interface SnapshotV2 {
  readonly version: 2;
  readonly session: SessionV1;
  readonly durable: DurableDataV2;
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
 * mention format, which no longer has a purpose. Versions 1 to 4 migrate to it, and the saved mention
 * format is dropped without changing anything else.
 */
export interface Snapshot {
  readonly version: 5;
  readonly session: SessionV1;
  readonly durable: Omit<DurableDataV2, "version" | "settings"> & {
    readonly version: 5;
    readonly settings: SettingsV3;
  };
}

export function emptySession(): SessionV1 {
  return { version: 1, queue: { active: [], held: [] }, performance: { mode: "unspecified" }, performedSongIds: [] };
}

export function emptySnapshot(): Snapshot {
  return {
    version: 5,
    session: emptySession(),
    durable: {
      version: 5, directory: [], catalog: [], templates: [],
      settings: {
        readinessDurationMs: 120_000, wheelSound: false, theme: { mode: "adaptive" },
        discordExport: {},
      },
    },
  };
}
