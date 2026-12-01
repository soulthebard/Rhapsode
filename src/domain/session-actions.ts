import { singerLabel } from "./directory";
import type { SnapshotV3 } from "./model";
import { addSingers, applyQueueCommand } from "./queue";
import type { AddSinger, QueueCommand, QueueIssue, QueueState, UndoEntry } from "./queue";

export type SessionChange = { readonly snapshot: SnapshotV3; readonly history: readonly UndoEntry[] };
export type SessionResult = { readonly message: string; readonly change?: SessionChange };

function update(snapshot: SnapshotV3, state: QueueState): SessionChange {
  return {
    snapshot: {
      ...snapshot,
      session: { ...snapshot.session, queue: state.queue },
      durable: { ...snapshot.durable, directory: state.directory },
    },
    history: state.history,
  };
}

function describeIssue(state: QueueState, issue: QueueIssue): string {
  switch (issue.code) {
    case "already-queued": {
      const held = state.queue.held.find(({ id }) => id === issue.entryId);
      const entry = held ?? state.queue.active.find(({ id }) => id === issue.entryId);
      const singer = state.directory.find(({ id }) => id === entry?.singerId);
      return `${singer ? singerLabel(singer) : "That singer"} is already ${held ? "on hold" : "in the active queue"}.`;
    }
    case "identity-conflict": {
      const names = state.directory.filter(({ id }) => issue.singerIds.includes(id)).map(singerLabel);
      return `Identity conflicts with ${names.join("; ")}. Review the singer directory, then select the intended record or correct its details.`;
    }
    case "invalid-username":
      return "Enter a current Discord username, or select an existing singer by their historical alias.";
    case "invalid-discord-id":
      return "Enter a Discord ID using decimal digits.";
    case "invalid-position":
      return "Choose an available queue position.";
    default:
      return "This queue action is no longer available. Review the queue and try again.";
  }
}

export function addToSession(snapshot: SnapshotV3, history: readonly UndoEntry[], inputs: readonly AddSinger[]): SessionResult {
  const state = { queue: snapshot.session.queue, directory: snapshot.durable.directory, history };
  const result = addSingers(state, inputs);
  const rejected = result.rows.flatMap((row, index) =>
    row.kind === "rejected" ? [`Row ${index + 1}: ${describeIssue(result.state, row.issue)}`] : [],
  );
  const added = result.rows.length - rejected.length;
  const message = [`${added} ${added === 1 ? "singer" : "singers"} added.`, ...rejected].join("\n");
  return added ? { change: update(snapshot, result.state), message } : { message };
}

export function updateQueue(snapshot: SnapshotV3, history: readonly UndoEntry[], command: QueueCommand): SessionResult {
  const state = { queue: snapshot.session.queue, directory: snapshot.durable.directory, history };
  const result = applyQueueCommand(state, command);
  if (result.kind === "rejected") {
    const message = describeIssue(state, result.issue);
    return { message: command.type === "undo" ? `Undo could not be applied. ${message}` : message };
  }
  if (result.kind === "unchanged") return { message: "Queue order is unchanged." };
  return { message: command.type === "undo" ? "Queue action undone." : "Queue updated.", change: update(snapshot, result.state) };
}

/** Translate a drop before an active row (or after the last row) to a final index. */
export function placeBefore(snapshot: SnapshotV3, entryId: string, beforeId?: string): QueueCommand | undefined {
  const { active, held } = snapshot.session.queue;
  const before = beforeId === undefined ? active.length : active.findIndex(({ id }) => id === beforeId);
  if (before === -1) return undefined;
  const from = active.findIndex(({ id }) => id === entryId);
  if (from !== -1) return { type: "reorder", entryId, index: before - Number(from < before) };
  if (held.some(({ id }) => id === entryId)) return { type: "return", entryId, index: before };
  return undefined;
}
