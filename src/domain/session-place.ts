import type { Queue, SnapshotV3 } from "./model";

export interface SessionPlace {
  readonly where: "current" | "waiting" | "held";
  readonly entryId: string;
  /** Position within the waiting or holding list, starting at 1. Zero for Now Playing. */
  readonly position: number;
}

/** Where a directory record sits in the session. The waiting list excludes Now Playing. */
export function sessionPlace(queue: Queue, singerId: string): SessionPlace | undefined {
  const active = queue.active.findIndex((entry) => entry.singerId === singerId);
  const activeEntry = queue.active[active];
  if (activeEntry) return { where: active === 0 ? "current" : "waiting", entryId: activeEntry.id, position: active };
  const held = queue.held.findIndex((entry) => entry.singerId === singerId);
  const heldEntry = queue.held[held];
  return heldEntry && { where: "held", entryId: heldEntry.id, position: held + 1 };
}

/** A session in the words the dashboard uses: Now Playing is counted apart from the waiting list. */
export function sessionSummary(snapshot: SnapshotV3) {
  const { active, held } = snapshot.session.queue;
  return {
    current: snapshot.durable.directory.find(({ id }) => id === active[0]?.singerId)?.username,
    waiting: Math.max(0, active.length - 1),
    held: held.length,
  };
}

export function describePlace({ where, position }: SessionPlace): string {
  switch (where) {
    case "current": return "Now Playing";
    case "waiting": return `In queue, position ${position}`;
    case "held": return "On hold";
  }
}
