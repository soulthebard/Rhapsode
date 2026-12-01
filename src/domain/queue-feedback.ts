/** Wording and focus targets for committed queue changes. */
import type { SnapshotV3 } from "./model";
import type { QueueCommand } from "./queue";

function entryName(snapshot: SnapshotV3, entryId: string | undefined) {
  const { active, held } = snapshot.session.queue;
  const entry = [...active, ...held].find(({ id }) => id === entryId);
  return snapshot.durable.directory.find(({ id }) => id === entry?.singerId)?.username ?? "The singer";
}

/** Names the affected singer and where they are now. */
export function describeQueueChange(before: SnapshotV3, after: SnapshotV3, command: QueueCommand): string {
  const placeAt = (index: number) => index === 0 ? "to Now Playing" : `to queue position ${index}`;
  switch (command.type) {
    case "advance":
      return `Queue advanced. ${entryName(after, after.session.queue.active[0]?.id)} is now playing.`;
    case "undo":
      return "Last queue change undone.";
    case "skip":
      return `${entryName(before, command.entryId)} moved to the bottom of the queue.`;
    case "hold":
      return `${entryName(before, command.entryId)} is on hold.`;
    case "boot":
      return `${entryName(before, command.entryId)} removed from this session. Their directory record is kept.`;
    case "reorder":
      return `${entryName(before, command.entryId)} moved ${placeAt(command.index)}.`;
    case "return":
      return `${entryName(before, command.entryId)} returned from hold ${placeAt(command.index)}.`;
    case "correct-username":
      return `${entryName(before, command.entryId)} corrected to ${entryName(after, command.entryId)}.`;
  }
}

export function describeAddition(before: SnapshotV3, after: SnapshotV3): string {
  const known = new Set(before.session.queue.active.map(({ id }) => id));
  const added = after.session.queue.active.flatMap((entry, index) => known.has(entry.id) ? [] : [{ entry, index }]);
  const [first] = added;
  if (!first) return "No singers were added.";
  if (added.length > 1) return `${added.length} singers added to the queue.`;
  const name = entryName(after, first.entry.id);
  return first.index === 0 ? `${name} added as Now Playing.` : `${name} added at queue position ${first.index}.`;
}

/**
 * Which waiting row to come back to: the one that was left if it is still
 * waiting, and otherwise whatever now sits closest to its old place.
 */
export function returnTarget(ids: readonly string[], leftId: string | undefined, leftIndex: number): number | undefined {
  if (!ids.length) return undefined;
  const same = leftId === undefined ? -1 : ids.indexOf(leftId);
  return same === -1 ? Math.min(Math.max(0, leftIndex), ids.length - 1) : same;
}

/** When a row leaves its list, focus moves to the next row, or the previous one at the end. */
export function survivorAfterRemoval(ids: readonly string[], removed: string): string | undefined {
  const index = ids.indexOf(removed);
  return index === -1 ? undefined : ids[index + 1] ?? ids[index - 1];
}
