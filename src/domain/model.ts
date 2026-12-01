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

export interface ExportTemplate {
  readonly id: string;
  readonly name: string;
  readonly markdown: string;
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

export type MentionMode = "username" | "id";

export interface DiscordExportSettings {
  readonly mode: MentionMode;
  readonly templateId?: string;
}

export interface SettingsV3 extends Settings {
  readonly discordExport: DiscordExportSettings;
}

export interface SnapshotV3 {
  readonly version: 3;
  readonly session: SessionV1;
  readonly durable: Omit<DurableDataV2, "version" | "settings"> & {
    readonly version: 3;
    readonly settings: SettingsV3;
  };
}

export function emptySession(): SessionV1 {
  return { version: 1, queue: { active: [], held: [] }, performance: { mode: "unspecified" }, performedSongIds: [] };
}

export function emptySnapshot(): SnapshotV3 {
  return {
    version: 3,
    session: emptySession(),
    durable: {
      version: 3, directory: [], catalog: [], templates: [],
      settings: {
        readinessDurationMs: 120_000, wheelSound: false, theme: { mode: "adaptive" },
        discordExport: { mode: "username" },
      },
    },
  };
}
