import { matchIdentity } from "./identity";
import { emptySession } from "./model";
import type { QueueEntry, Singer, SnapshotV3 } from "./model";

/** Only what another manager needs to recognize a singer. Internal record IDs stay local. */
export interface SharedSinger {
  readonly username: string;
  readonly discordUserId?: string;
}

/** A point-in-time copy of one session. Active index 0 is Now Playing. */
export interface SessionHandoffV1 {
  readonly format: "rhapsode-session";
  readonly version: 1;
  readonly createdAt: string;
  readonly queue: {
    readonly active: readonly SharedSinger[];
    readonly held: readonly SharedSinger[];
  };
}

export function createHandoff(snapshot: SnapshotV3, createdAt: Date): SessionHandoffV1 {
  const singers = new Map(snapshot.durable.directory.map((singer) => [singer.id, singer]));
  const share = ({ singerId }: QueueEntry): SharedSinger => {
    const singer = singers.get(singerId);
    if (!singer) throw new Error("A queue entry points to a missing singer.");
    const { username, discordUserId } = singer;
    return discordUserId ? { username, discordUserId } : { username };
  };
  const { active, held } = snapshot.session.queue;
  return {
    format: "rhapsode-session", version: 1, createdAt: createdAt.toISOString(),
    queue: { active: active.map(share), held: held.map(share) },
  };
}

/** Version 1 carries the queue alone. */
export function hasUnsharedSessionData(snapshot: SnapshotV3): boolean {
  const { performance, performedSongIds } = snapshot.session;
  return performance.mode !== "unspecified" || performance.songId !== undefined || performedSongIds.length > 0;
}

/** Whether replacing this session would discard anything. */
export function hasLocalSession(snapshot: SnapshotV3): boolean {
  const { active, held } = snapshot.session.queue;
  return active.length > 0 || held.length > 0 || hasUnsharedSessionData(snapshot);
}

export type HandoffRow = {
  readonly list: "active" | "held";
  readonly position: number;
  readonly shared: SharedSinger;
  /** Non-empty when the directory rules require the manager to pick a record. */
  readonly candidates: readonly Singer[];
} & (
  | { readonly status: "new" | "needs-choice" }
  | {
      /** A collision means another shared singer resolved to the same record. */
      readonly status: "matched" | "collision";
      readonly singer: Singer;
      readonly basis: "discord-id" | "username" | "chosen";
    }
);

/** Row index (active rows, then held rows) to the directory record the manager picked. */
export type HandoffChoices = Readonly<Record<number, string>>;

export function resolveHandoff(
  directory: readonly Singer[],
  handoff: SessionHandoffV1,
  choices: HandoffChoices = {},
) {
  const incoming = (["active", "held"] as const).flatMap((list) =>
    handoff.queue[list].map((shared, position) => ({ list, position, shared })),
  );
  // Every row is matched against the saved directory, so shared order cannot change who matches.
  const resolved = incoming.map((row, index): HandoffRow => {
    const { username, discordUserId } = row.shared;
    const match = matchIdentity(directory, username, discordUserId);
    if (match.kind === "new") return { ...row, candidates: [], status: "new" };
    if (match.kind === "match") {
      const basis = discordUserId && match.singer.discordUserId === discordUserId ? "discord-id" : "username";
      return { ...row, candidates: [], status: "matched", singer: match.singer, basis };
    }
    const candidates = directory.filter(({ id }) => match.singerIds.includes(id));
    const chosen = candidates.find(({ id }) => id === choices[index]);
    return chosen ? { ...row, candidates, status: "matched", singer: chosen, basis: "chosen" } :
      { ...row, candidates, status: "needs-choice" };
  });

  const uses = new Map<string, number>();
  for (const row of resolved) {
    if (row.status === "matched") uses.set(row.singer.id, (uses.get(row.singer.id) ?? 0) + 1);
  }
  const rows = resolved.map((row): HandoffRow =>
    row.status === "matched" && (uses.get(row.singer.id) ?? 0) > 1 ? { ...row, status: "collision" } : row,
  );
  return { rows, ready: rows.every(({ status }) => status === "new" || status === "matched") };
}

export type HandoffResult =
  | { readonly kind: "ready"; readonly change: { readonly snapshot: SnapshotV3; readonly history: readonly [] } }
  | { readonly kind: "blocked" };

/**
 * Replaces the session and appends unknown singers. Existing directory records,
 * catalog, templates, and settings are carried over untouched.
 */
export function applyHandoff(
  snapshot: SnapshotV3,
  handoff: SessionHandoffV1,
  choices: HandoffChoices,
  newId: () => string,
): HandoffResult {
  const { rows, ready } = resolveHandoff(snapshot.durable.directory, handoff, choices);
  if (!ready) return { kind: "blocked" };
  const directory = [...snapshot.durable.directory];
  const queue: { active: QueueEntry[]; held: QueueEntry[] } = { active: [], held: [] };
  for (const row of rows) {
    let singerId: string;
    if (row.status === "matched") singerId = row.singer.id;
    else {
      singerId = newId();
      directory.push({ id: singerId, ...row.shared });
    }
    queue[row.list].push({ id: newId(), singerId });
  }
  return {
    kind: "ready",
    change: {
      snapshot: {
        ...snapshot,
        session: { ...emptySession(), queue },
        durable: { ...snapshot.durable, directory },
      },
      history: [],
    },
  };
}
