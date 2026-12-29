import { changeCatalog, effectiveCatalog } from "./catalog";
import type { CatalogCommand } from "./catalog";
import { singerLabel } from "./directory";
import { matchIdentity, normalizeUsername, isDiscordUserId } from "./identity";
import type { Session, Singer, Snapshot } from "./model";
import {
  abandonPerformance, clearSong, completePerformance, reconcilePerformance, rotatingParticipants, saveCast, selectSolo,
  selectSong,
} from "./performance";
import type { CastEdit, PerformanceResult } from "./performance";
import { addSingers, applyQueueCommand, markReturnToEnd, withUndoEntry } from "./queue";
import { ALIAS_RULE } from "./singer-input";
import type { AddSinger, QueueCommand, QueueIssue, QueueState, UndoEntry } from "./queue";

export type SessionChange = { readonly snapshot: Snapshot; readonly history: readonly UndoEntry[] };
export type SessionResult = { readonly message: string; readonly change?: SessionChange };

const currentEntryId = (session: Session) => session.queue.active[0]?.id;

/**
 * The song belongs to the turn it was chosen for. When the queue change leaves someone else as Now Playing,
 * advancing records the finished song and any other change clears it unrecorded. What was replaced is
 * remembered on the undo entry, so undoing brings the singer's song back and takes its record away.
 */
function update(
  snapshot: Snapshot,
  state: QueueState,
  command?: QueueCommand | { readonly type: "add" },
  previous: readonly UndoEntry[] = state.history,
): SessionChange {
  const before = snapshot.session;
  let session: Session = { ...before, queue: state.queue };
  let history = state.history;
  // Undoing a step that replaced the song brings it back, even when Now Playing did not change.
  const step = command?.type === "undo" ? previous.at(-1) : undefined;
  const undone = step?.performance;
  // Undoing a count reset puts the counts back and nothing else, so a song or cast chosen since then stays.
  if (step?.counts) session = { ...session, ...step.counts };
  else if (undone) session = { ...session, performance: undone.performance, performedSongIds: undone.performedSongIds };
  // Completing a turn records the song even when the same singer stays, which is a marked singer who is kept.
  // Clearing the queue leaves no one to perform, so the song and cast go too, even if no one was Now Playing.
  else if (command?.type === "advance" || command?.type === "clear-queue" || currentEntryId(before) !== currentEntryId(session)) {
    session = command?.type === "advance" ? completePerformance(session) : abandonPerformance(session);
    const last = history.at(-1);
    if (command?.type !== "undo" && last &&
        (session.performance !== before.performance || session.performedSongIds !== before.performedSongIds)) {
      history = [...history.slice(0, -1), {
        ...last, performance: { performance: before.performance, performedSongIds: before.performedSongIds },
      }];
    }
  }
  return {
    snapshot: { ...snapshot, session, durable: { ...snapshot.durable, directory: state.directory } },
    history,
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
    case "invalid-alias":
      return ALIAS_RULE;
    case "invalid-discord-id":
      return "Enter a Discord ID using decimal digits.";
    case "invalid-position":
      return "Choose an available queue position.";
    case "final-turn-undecided":
      return "This singer is marked to be removed after their turn. Choose Remove & Advance or Keep & Advance.";
    default:
      return "This queue action is no longer available. Review the queue and try again.";
  }
}

export function addToSession(snapshot: Snapshot, history: readonly UndoEntry[], inputs: readonly AddSinger[]): SessionResult {
  const state = { queue: snapshot.session.queue, directory: snapshot.durable.directory, history };
  const result = addSingers(state, inputs);
  const rejected = result.rows.flatMap((row, index) =>
    row.kind === "rejected" ? [`Row ${index + 1}: ${describeIssue(result.state, row.issue)}`] : [],
  );
  const added = result.rows.length - rejected.length;
  const message = [`${added} ${added === 1 ? "singer" : "singers"} added.`, ...rejected].join("\n");
  return added ? { change: update(snapshot, result.state, { type: "add" }), message } : { message };
}

/** Who moves with Now Playing when this turn is completed, from the saved cast and the manager's preference. */
const turnParticipants = (snapshot: Snapshot) =>
  rotatingParticipants(snapshot.session.performance, snapshot.durable.settings.groupRotation);

/** What completing this turn would do to the other cast singers, so the manager can check it before advancing. */
export function turnForecast(snapshot: Snapshot) {
  const performed = new Set(turnParticipants(snapshot));
  const { active, held } = snapshot.session.queue;
  const among = (entries: typeof active) => entries.filter(({ singerId }) => performed.has(singerId)).map(({ singerId }) => singerId);
  const joining = among(active.slice(1));
  return {
    /** Waiting singers who move to the end with the current singer, in queue order. */
    joining,
    /** Held singers who stay on hold and will return to the end by default. */
    held: among(held),
    /** Everyone waiting is in the cast, so the next of them still goes up and only the current singer goes behind. */
    everyoneWaiting: joining.length > 0 && joining.length === active.length - 1,
  };
}

/**
 * Advance with one singer in the queue and a song selected finishes the song: it is recorded, the song, cast, and
 * performance roles are cleared, and the singer stays. Without a song there is nothing to finish, and the queue is
 * left alone, as it always was. Held singers who performed with them are marked to return to the end.
 */
function finishSong(snapshot: Snapshot, history: readonly UndoEntry[]): SessionResult | undefined {
  const { session } = snapshot;
  if (session.queue.active.length !== 1 || session.performance.mode === "unspecified") return undefined;
  // A marked singer needs the manager's decision, which the queue rules handle.
  if (session.queue.active[0]?.finalTurn === true) return undefined;
  const entry: UndoEntry = {
    queue: session.queue, performance: { performance: session.performance, performedSongIds: session.performedSongIds },
  };
  const title = effectiveCatalog(snapshot.durable.catalog).song(session.performance.songId)?.title;
  const held = markReturnToEnd(session.queue.held, turnParticipants(snapshot));
  const queue = held === session.queue.held ? session.queue : { ...session.queue, held };
  return {
    message: `${title ? `“${title}”` : "The song"} is recorded as performed. The current singer stays Now Playing.`,
    change: { snapshot: { ...snapshot, session: completePerformance({ ...session, queue }) }, history: withUndoEntry(history, entry) },
  };
}

export function updateQueue(snapshot: Snapshot, history: readonly UndoEntry[], command: QueueCommand): SessionResult {
  if (command.type === "advance") {
    const finished = finishSong(snapshot, history);
    if (finished) return finished;
  }
  const state = { queue: snapshot.session.queue, directory: snapshot.durable.directory, history };
  const result = applyQueueCommand(state,
    command.type === "advance" ? { ...command, participants: turnParticipants(snapshot) } : command);
  if (result.kind === "rejected") {
    const message = describeIssue(state, result.issue);
    return { message: command.type === "undo" ? `Undo could not be applied. ${message}` : message };
  }
  if (result.kind === "unchanged") return { message: "Queue order is unchanged." };
  return { message: command.type === "undo" ? "Queue action undone." : "Queue updated.", change: update(snapshot, result.state, command, history) };
}

/** Translate a drop before an active row (or after the last row) to a final index. */
export function placeBefore(snapshot: Snapshot, entryId: string, beforeId?: string): QueueCommand | undefined {
  const { active, held } = snapshot.session.queue;
  const before = beforeId === undefined ? active.length : active.findIndex(({ id }) => id === beforeId);
  if (before === -1) return undefined;
  const from = active.findIndex(({ id }) => id === entryId);
  if (from !== -1) return { type: "reorder", entryId, index: before - Number(from < before) };
  if (held.some(({ id }) => id === entryId)) return { type: "return", entryId, index: before };
  return undefined;
}

function performanceChange(snapshot: Snapshot, history: readonly UndoEntry[], result: PerformanceResult, message: string): SessionResult {
  if (result.kind === "rejected") return { message: result.message };
  if (result.kind === "unchanged") return { message: "Nothing changed." };
  return { message, change: { snapshot: { ...snapshot, session: result.session }, history } };
}

/** The single way a song becomes the current singer's: a manual choice now, and a wheel result later. */
export function chooseSong(snapshot: Snapshot, history: readonly UndoEntry[], songId: string): SessionResult {
  const catalog = effectiveCatalog(snapshot.durable.catalog);
  const result = selectSong(snapshot.session, catalog, songId);
  const title = catalog.song(songId)?.title ?? "Song";
  return performanceChange(snapshot, history, result, `${title} selected. Solo.`);
}

export function removeSong(snapshot: Snapshot, history: readonly UndoEntry[]): SessionResult {
  return performanceChange(snapshot, history, clearSong(snapshot.session), "Song cleared.");
}

export function chooseSolo(snapshot: Snapshot, history: readonly UndoEntry[]): SessionResult {
  return performanceChange(snapshot, history, selectSolo(snapshot.session), "Solo selected. The group cast is kept.");
}

/**
 * Commits the cast, selects Group, and adds any singers who were not in the directory yet. Queue membership
 * and order are never touched. A new singer must still be new: another tab may have added them meanwhile.
 */
export function commitCast(
  snapshot: Snapshot,
  history: readonly UndoEntry[],
  draft: CastEdit,
  pending: readonly Singer[],
): SessionResult {
  const used = new Set([...draft.roles, ...draft.customRoles].flatMap(({ singerIds }) => singerIds));
  const directory = [...snapshot.durable.directory];
  for (const singer of pending.filter(({ id }) => used.has(id))) {
    const username = normalizeUsername(singer.username);
    const validId = singer.discordUserId === undefined || isDiscordUserId(singer.discordUserId);
    if (username === undefined || username !== singer.username || !validId || directory.some(({ id }) => id === singer.id) ||
        matchIdentity(directory, singer.username, singer.discordUserId).kind !== "new") {
      return { message: "A singer in this cast now matches someone in the directory. Review the cast and save again." };
    }
    directory.push(singer);
  }
  const catalog = effectiveCatalog(snapshot.durable.catalog);
  const result = saveCast(snapshot.session, catalog, draft, new Set(directory.map(({ id }) => id)));
  if (result.kind !== "changed") return performanceChange(snapshot, history, result, "");
  return {
    message: "Cast saved.",
    change: { snapshot: { ...snapshot, session: result.session, durable: { ...snapshot.durable, directory } }, history },
  };
}

/**
 * Starts the songs-performed count again at zero. The songs counted so far join the earlier ones, so none is deleted,
 * and the queue, the song and cast, and everything durable stay as they are. It is one undo step.
 */
export function resetPerformanceCounts(snapshot: Snapshot, history: readonly UndoEntry[]): SessionResult {
  const { session } = snapshot;
  const { performedSongIds, earlierPerformedSongIds } = session;
  if (performedSongIds.length === 0) return { message: "No performances are counted yet." };
  const entry: UndoEntry = { queue: session.queue, counts: { performedSongIds, earlierPerformedSongIds } };
  const reset = { ...session, performedSongIds: [], earlierPerformedSongIds: [...earlierPerformedSongIds, ...performedSongIds] };
  return {
    message: "Performance counts reset to zero. The queue is unchanged.",
    change: { snapshot: { ...snapshot, session: reset }, history: withUndoEntry(history, entry) },
  };
}

/** Edits to the catalog. A song that was removed or lost a role leaves the performance and the cast. */
export function updateCatalog(snapshot: Snapshot, history: readonly UndoEntry[], command: CatalogCommand): SessionResult {
  const result = changeCatalog(snapshot.durable.catalog, command);
  if (result.kind === "rejected") return { message: result.message };
  const durable = { ...snapshot.durable, catalog: result.catalog };
  const catalog = effectiveCatalog(result.catalog);
  let session = reconcilePerformance(snapshot.session, catalog);
  if (command.type === "delete" && command.kind === "song") {
    const others = (ids: readonly string[]) => ids.filter((id) => id !== command.id);
    session = {
      ...session, performedSongIds: others(session.performedSongIds),
      earlierPerformedSongIds: others(session.earlierPerformedSongIds),
    };
  }
  return { message: result.message, change: { snapshot: { ...snapshot, session, durable }, history } };
}
