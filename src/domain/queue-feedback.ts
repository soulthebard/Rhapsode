/** Wording and focus targets for committed queue changes. */
import { displayName } from "./directory";
import type { Snapshot } from "./model";
import type { FinalTurnDecision, QueueCommand, UndoEntry } from "./queue";
import { turnForecast } from "./session-actions";

function entryName(snapshot: Snapshot, entryId: string | undefined) {
  const { active, held } = snapshot.session.queue;
  const entry = [...active, ...held].find(({ id }) => id === entryId);
  return snapshot.durable.directory.find(({ id }) => id === entry?.singerId)?.username ?? "The singer";
}

/** "a", "a and b", or "a, b and c". */
export function listNames(names: readonly string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

/**
 * Shown with the cast before advancing: who else Advance will move, so the manager can correct the cast first.
 * Singers are named as the cast above it names them.
 */
export function rotationNote(snapshot: Snapshot): string | undefined {
  const { joining, held, everyoneWaiting } = turnForecast(snapshot);
  const names = (singerIds: readonly string[]) => listNames(singerIds.map((id) => {
    const singer = snapshot.durable.directory.find((record) => record.id === id);
    return singer ? displayName(singer) : "Unknown singer";
  }));
  const notes = [
    ...(everyoneWaiting ? ["Everyone waiting is in this cast, so Advance brings up the next of them and moves the current singer to the end."] :
      joining.length ? [`Advance also moves ${names(joining)} to the end.`] : []),
    ...(held.length ? [`${names(held)} ${held.length === 1 ? "is" : "are"} on hold and will return to the end by default.`] : []),
  ];
  return notes.length ? notes.join(" ") : undefined;
}

/** What a completed group song did to the cast besides the current singer. Empty when nobody else was affected. */
function describeCastRotation(before: Snapshot): string {
  const { joining, held, everyoneWaiting } = turnForecast(before);
  const names = (singerIds: readonly string[]) =>
    listNames(singerIds.map((id) => before.durable.directory.find((singer) => singer.id === id)?.username ?? "a singer"));
  const moved = joining.length === 0 ? "" : everyoneWaiting ? " Everyone waiting was in the cast." :
    ` ${names(joining)} also moved to the end after the group song.`;
  const waiting = held.length === 0 ? "" : ` ${names(held)} ${held.length === 1 ? "stays" : "stay"} on hold and will return to the end by default.`;
  return `${moved}${waiting}`;
}

/** What happened to the singer whose turn was completed, and who is up now. */
function describeTurn(before: Snapshot, after: Snapshot, decision: FinalTurnDecision | undefined): string {
  const finished = before.session.queue.active[0];
  const next = after.session.queue.active[0];
  if (finished?.finalTurn && decision === "remove") {
    const name = entryName(before, finished.id);
    return next ? `${name} finished their final turn and was removed from this session. ${entryName(after, next.id)} is now playing.` :
      `${name} finished their final turn and was removed from this session. The queue is now empty.`;
  }
  if (finished?.finalTurn && finished.id === next?.id) {
    return `${entryName(after, next.id)}’s removal mark was cleared. They stay Now Playing.`;
  }
  if (finished?.finalTurn) {
    // Singers who performed with them may stand behind them, so they are not always at the very bottom.
    const place = turnForecast(before).joining.length ? "end" : "bottom";
    return `Queue advanced. ${entryName(after, finished.id)}’s removal mark was cleared and they moved to the ${place}. ${entryName(after, next?.id)} is now playing.`;
  }
  // One singer and a finished song: nobody else moves.
  if (finished?.id === next?.id) return "Song recorded as performed. The current singer stays Now Playing.";
  return `Queue advanced. ${entryName(after, next?.id)} is now playing.`;
}

/** Names the affected singer and where they are now. */
export function describeQueueChange(before: Snapshot, after: Snapshot, command: QueueCommand, undone?: UndoEntry): string {
  const placeAt = (index: number) => index === 0 ? "to Now Playing" : `to queue position ${index}`;
  switch (command.type) {
    case "advance":
      return `${describeTurn(before, after, command.decision)}${describeCastRotation(before)}`;
    case "undo":
      return undone?.counts ? "Performance count reset undone." : "Last queue change undone.";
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
