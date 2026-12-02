/** Wording and focus targets for committed queue changes. */
import type { Snapshot } from "./model";
import type { QueueCommand } from "./queue";

function entryName(snapshot: Snapshot, entryId: string | undefined) {
  const { active, held } = snapshot.session.queue;
  const entry = [...active, ...held].find(({ id }) => id === entryId);
  return snapshot.durable.directory.find(({ id }) => id === entry?.singerId)?.username ?? "The singer";
}

/** Names the affected singer and where they are now. */
export function describeQueueChange(before: Snapshot, after: Snapshot, command: QueueCommand): string {
  const placeAt = (index: number) => index === 0 ? "to Now Playing" : `to queue position ${index}`;
  switch (command.type) {
    case "advance": {
      const finished = before.session.queue.active[0];
      const next = after.session.queue.active[0];
      if (finished?.finalTurn && command.decision === "remove") {
        const name = entryName(before, finished.id);
        return next ? `${name} finished their final turn and was removed from this session. ${entryName(after, next.id)} is now playing.` :
          `${name} finished their final turn and was removed from this session. The queue is now empty.`;
      }
      if (finished?.finalTurn && finished.id === next?.id) {
        return `${entryName(after, next.id)}’s removal mark was cleared. They stay Now Playing.`;
      }
      if (finished?.finalTurn) {
        return `Queue advanced. ${entryName(after, finished.id)}’s removal mark was cleared and they moved to the bottom. ${entryName(after, next?.id)} is now playing.`;
      }
      // One singer and a finished song: nobody else moves.
      if (finished?.id === next?.id) return "Song recorded as performed. The current singer stays Now Playing.";
      return `Queue advanced. ${entryName(after, after.session.queue.active[0]?.id)} is now playing.`;
    }
    case "undo":
      return "Last queue change undone.";
    case "clear-queue": {
      const count = before.session.queue.active.length + before.session.queue.held.length;
      return `Queue cleared. ${count} ${count === 1 ? "singer was" : "singers were"} removed from this session. The singer directory is kept.`;
    }
    case "mark-final":
      return `${entryName(before, command.entryId)} will be removed from this session after their turn.`;
    case "clear-final":
      return `${entryName(before, command.entryId)} will no longer be removed after their turn.`;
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

export function describeAddition(before: Snapshot, after: Snapshot): string {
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
