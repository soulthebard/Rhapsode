import { identityKey, isDiscordUserId, matchIdentity, normalizeAlias, normalizeUsername } from "./identity";
import type { HoldReturn, Performance, Queue, QueueEntry, Session, Singer } from "./model";

/** The performance state a queue change replaced, so undoing the change brings the singer's song back. */
export interface PerformanceMemory {
  readonly performance: Performance;
  readonly performedSongIds: readonly string[];
}

export interface UndoEntry {
  readonly queue: Queue;
  readonly correction?: { readonly singerId: string; readonly previousUsername: string };
  readonly performance?: PerformanceMemory;
  /** A performance count reset: the completed songs as they stood, which is all that undoing it puts back. */
  readonly counts?: Pick<Session, "performedSongIds" | "earlierPerformedSongIds">;
}

export interface QueueState {
  readonly queue: Queue;
  readonly directory: readonly Singer[];
  readonly history: readonly UndoEntry[];
}

export function beginQueue(
  queue: Queue = { active: [], held: [] },
  directory: readonly Singer[] = [],
): QueueState {
  return { queue, directory, history: [] };
}

/** What to do with a singer marked for removal when their turn is completed. */
export type FinalTurnDecision = "remove" | "keep";

export type QueueCommand =
  | { readonly type: "undo" }
  /** Removes everyone from the session's rotation at once: Now Playing, waiting and held. Directory records are untouched. */
  | { readonly type: "clear-queue" }
  /** `participants` are the singers who performed with Now Playing and move to the end with them. */
  | { readonly type: "advance"; readonly decision?: FinalTurnDecision; readonly participants?: readonly string[] }
  | { readonly type: "mark-final" | "clear-final"; readonly entryId: string }
  | { readonly type: "skip" | "hold" | "boot"; readonly entryId: string }
  | { readonly type: "reorder" | "return"; readonly entryId: string; readonly index: number }
  | { readonly type: "correct-username"; readonly entryId: string; readonly username: string };

export type AddSinger = { readonly entryId: string } & (
  | { readonly singerId: string }
  | {
      readonly newSingerId: string;
      readonly username: string;
      readonly discordUserId?: string;
      /** A nickname for a new singer, stored as their first alias, so it is found wherever aliases are. */
      readonly alias?: string;
    }
);

export type QueueIssue =
  | { readonly code: "unknown-entry" | "unknown-singer" | "invalid-position" | "final-turn-undecided" }
  | { readonly code: "invalid-username" | "invalid-discord-id" | "invalid-internal-id" | "invalid-alias" }
  | { readonly code: "duplicate-entry-id" | "duplicate-singer-id" }
  | { readonly code: "already-queued"; readonly entryId: string }
  | { readonly code: "identity-conflict"; readonly singerIds: readonly string[] };

export type QueueResult =
  | { readonly kind: "changed" | "unchanged"; readonly state: QueueState }
  | { readonly kind: "rejected"; readonly state: QueueState; readonly issue: QueueIssue };

type AddResult =
  | { readonly kind: "added"; readonly entry: QueueEntry }
  | { readonly kind: "rejected"; readonly issue: QueueIssue };

const UNDO_LIMIT = 50;

/** Appends one undo step, dropping the oldest beyond the limit. */
export function withUndoEntry(history: readonly UndoEntry[], entry: UndoEntry): readonly UndoEntry[] {
  return [...history.slice(1 - UNDO_LIMIT), entry];
}

function remember(state: QueueState, correction?: UndoEntry["correction"]): readonly UndoEntry[] {
  return withUndoEntry(state.history, correction ? { queue: state.queue, correction } : { queue: state.queue });
}

function prepareAdd(
  queue: Queue,
  directory: readonly Singer[],
  input: AddSinger,
): { entry: QueueEntry; newSinger?: Singer } | QueueIssue {
  const entries = [...queue.active, ...queue.held];
  if (!input.entryId.trim()) return { code: "invalid-internal-id" };
  if (entries.some((entry) => entry.id === input.entryId)) return { code: "duplicate-entry-id" };

  let singer: Singer | undefined;
  let newSinger: Singer | undefined;
  if ("singerId" in input) {
    singer = directory.find((record) => record.id === input.singerId);
    if (!singer) return { code: "unknown-singer" };
  } else {
    const nameKey = identityKey(input.username);
    if (nameKey === undefined) return { code: "invalid-username" };
    const discordUserId = input.discordUserId?.trim() || undefined;
    if (discordUserId !== undefined && !isDiscordUserId(discordUserId)) {
      return { code: "invalid-discord-id" };
    }
    const match = matchIdentity(directory, nameKey, discordUserId);
    if (match.kind === "ambiguous") {
      return { code: "identity-conflict", singerIds: match.singerIds };
    }
    if (match.kind === "match") {
      singer = match.singer;
    } else {
      const username = normalizeUsername(input.username);
      if (username === undefined) return { code: "invalid-username" };
      if (!input.newSingerId.trim()) return { code: "invalid-internal-id" };
      if (directory.some((record) => record.id === input.newSingerId)) {
        return { code: "duplicate-singer-id" };
      }
      // The same rule as aliases in the directory: kept as written, and one identical to the username adds nothing.
      // One that differs from the username only by capitalization is kept. A new singer's nickname is the name the
      // dashboard shows by default, and the username is shown beside it. The manager can choose the username later.
      const aliasInput = input.alias?.trim();
      const alias = aliasInput ? normalizeAlias(aliasInput) : undefined;
      if (aliasInput && alias === undefined) return { code: "invalid-alias" };
      newSinger = {
        id: input.newSingerId, username, ...(discordUserId ? { discordUserId } : {}),
        ...(alias !== undefined && alias !== username ? { aliases: [alias], displayAlias: alias } : {}),
      };
      singer = newSinger;
    }
  }

  const existing = entries.find((entry) => entry.singerId === singer.id);
  if (existing) return { code: "already-queued", entryId: existing.id };
  const entry = { id: input.entryId, singerId: singer.id };
  return newSinger ? { entry, newSinger } : { entry };
}

/** Valid rows join in input order. The batch records a single undo step. */
export function addSingers(
  state: QueueState,
  inputs: readonly AddSinger[],
): { readonly state: QueueState; readonly rows: readonly AddResult[] } {
  const active = [...state.queue.active];
  const directory = [...state.directory];
  const queue = { active, held: state.queue.held };
  const rows = inputs.map((input): AddResult => {
    const addition = prepareAdd(queue, directory, input);
    if ("code" in addition) return { kind: "rejected", issue: addition };
    active.push(addition.entry);
    if (addition.newSinger) directory.push(addition.newSinger);
    return { kind: "added", entry: addition.entry };
  });
  if (active.length === state.queue.active.length) return { state, rows };
  return { state: { queue, directory, history: remember(state) }, rows };
}

function withUsername(directory: readonly Singer[], singerId: string, username: string) {
  return directory.map((singer) => singer.id === singerId ? { ...singer, username } : singer);
}

export function usernameConflict(directory: readonly Singer[], singer: Singer, username: string) {
  const others = directory.filter(({ id }) => id !== singer.id);
  const match = matchIdentity(others, username, singer.discordUserId);
  if (match.kind === "match") return [match.singer.id];
  if (match.kind === "ambiguous") return match.singerIds;
  return [];
}

function without(entries: readonly QueueEntry[], id: string) {
  return entries.filter((entry) => entry.id !== id);
}

function insert(entries: readonly QueueEntry[], index: number, entry: QueueEntry) {
  return [...entries.slice(0, index), entry, ...entries.slice(index)];
}

/**
 * Where a held singer goes back by default: the position they held, counted from Now Playing, however the
 * queue has moved since. When the queue has become shorter than that, or the position was never recorded,
 * they join the end.
 */
export function returnIndex(active: readonly QueueEntry[], entry: QueueEntry): number {
  return entry.heldFrom === undefined ? active.length : Math.min(entry.heldFrom, active.length);
}

export type ReturnChoice = "previous" | "front" | "bottom";

/**
 * What Return from hold selects first. Previous position needs a recorded position: without one the singer
 * joins the end, like every return before positions were recorded. Positions are recorded whatever the
 * preference, so changing it later applies to singers who are already held.
 */
export function defaultReturnChoice(preference: HoldReturn | undefined, entry: QueueEntry): ReturnChoice {
  // A singer who has just performed goes to the end by default, ahead of any preference. It is only a default.
  if (entry.returnToEnd) return "bottom";
  if (preference === "next") return "front";
  if (preference === "previous" && entry.heldFrom !== undefined) return "previous";
  return "bottom";
}

function withoutMark(entry: QueueEntry): QueueEntry {
  const { finalTurn: _mark, ...rest } = entry;
  return rest;
}

/** Marks the held singers among `participants` to return to the end. The same array when nobody changes. */
export function markReturnToEnd(held: readonly QueueEntry[], participants: readonly string[]): readonly QueueEntry[] {
  const performed = new Set(participants);
  const due = (entry: QueueEntry) => performed.has(entry.singerId) && !entry.returnToEnd;
  return held.some(due) ? held.map((entry) => due(entry) ? { ...entry, returnToEnd: true as const } : entry) : held;
}

function isPosition(index: number, max: number) {
  return Number.isInteger(index) && index >= 0 && index <= max;
}

export function applyQueueCommand(state: QueueState, command: QueueCommand): QueueResult {
  const { queue, directory, history } = state;
  const { active, held } = queue;
  const unchanged: QueueResult = { kind: "unchanged", state };
  const reject = (issue: QueueIssue): QueueResult => ({ kind: "rejected", state, issue });
  const change = (next: Queue): QueueResult => ({
    kind: "changed",
    state: { queue: next, directory, history: remember(state) },
  });

  switch (command.type) {
    case "clear-queue": {
      // One change and one undo step, whatever the queue holds. It is not a series of single removals, so a marked
      // singer needs no decision, and the directory is not touched here or anywhere else.
      if (active.length === 0 && held.length === 0) return unchanged;
      return change({ active: [], held: [] });
    }
    case "advance": {
      const [current, ...upcoming] = active;
      if (!current) return unchanged;
      const marked = current.finalTurn === true;
      // A marked singer is never rotated or removed without the manager's decision.
      if (marked && command.decision === undefined) return reject({ code: "final-turn-undecided" });
      // Removal takes the entry out of the session. The directory record is not touched here or anywhere else.
      const kept = !marked ? [current] : command.decision === "remove" ? [] : [withoutMark(current)];
      // Singers who performed together join the end together, behind the current singer, in the order they stood.
      // Their own removal marks stay: only the singer whose turn it was is decided here.
      const participants = command.participants ?? [];
      const performed = new Set(participants);
      const together = upcoming.filter(({ singerId }) => performed.has(singerId));
      const others = upcoming.filter(({ singerId }) => !performed.has(singerId));
      // When everyone waiting performed, the turn still passes: the next of them is up, and the current singer is last.
      const next = others.length === 0 && together.length > 0 ? [...together, ...kept] : [...others, ...kept, ...together];
      const nextHeld = markReturnToEnd(held, participants);
      if (!marked && upcoming.length === 0 && nextHeld === held) return unchanged;
      return change({ active: next, held: nextHeld });
    }
    case "mark-final":
    case "clear-final": {
      const entry = [...active, ...held].find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      const wanted = command.type === "mark-final";
      if ((entry.finalTurn === true) === wanted) return unchanged;
      const next = wanted ? { ...entry, finalTurn: true as const } : withoutMark(entry);
      const swap = (entries: readonly QueueEntry[]) => entries.map((other) => other.id === entry.id ? next : other);
      return change({ active: swap(active), held: swap(held) });
    }
    case "skip": {
      const entry = active.find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      if (active.at(-1) === entry) return unchanged;
      return change({ active: [...without(active, entry.id), entry], held });
    }
    case "hold": {
      const index = active.findIndex(({ id }) => id === command.entryId);
      const entry = active[index];
      if (!entry) return reject({ code: "unknown-entry" });
      // Someone held from Now Playing returns as Next in Line, which is where the next singer leaves them.
      const heldEntry = { ...entry, heldFrom: Math.max(index, 1) };
      return change({ active: without(active, entry.id), held: [...held, heldEntry] });
    }
    case "return": {
      const entry = held.find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      if (!isPosition(command.index, active.length)) return reject({ code: "invalid-position" });
      const { heldFrom: _position, returnToEnd: _performed, ...returned } = entry;
      return change({ active: insert(active, command.index, returned), held: without(held, entry.id) });
    }
    case "boot": {
      if (!active.some(({ id }) => id === command.entryId) &&
          !held.some(({ id }) => id === command.entryId)) return reject({ code: "unknown-entry" });
      return change({ active: without(active, command.entryId), held: without(held, command.entryId) });
    }
    case "reorder": {
      const entry = active.find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      if (!isPosition(command.index, active.length - 1)) return reject({ code: "invalid-position" });
      if (active[command.index] === entry) return unchanged;
      return change({ active: insert(without(active, entry.id), command.index, entry), held });
    }
    case "correct-username": {
      const entry = [...active, ...held].find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      const singer = directory.find(({ id }) => id === entry.singerId);
      if (!singer) return reject({ code: "unknown-singer" });
      const username = normalizeUsername(command.username);
      if (username === undefined) return reject({ code: "invalid-username" });
      if (username === singer.username) return unchanged;
      const singerIds = usernameConflict(directory, singer, username);
      if (singerIds.length > 0) return reject({ code: "identity-conflict", singerIds });
      return {
        kind: "changed",
        state: {
          queue,
          directory: withUsername(directory, singer.id, username),
          history: remember(state, { singerId: singer.id, previousUsername: singer.username }),
        },
      };
    }
    case "undo": {
      const last = history.at(-1);
      if (!last) return unchanged;
      const { correction } = last;
      if (correction) {
        const singer = directory.find(({ id }) => id === correction.singerId);
        if (!singer) return reject({ code: "unknown-singer" });
        const singerIds = usernameConflict(directory, singer, correction.previousUsername);
        if (singerIds.length > 0) return reject({ code: "identity-conflict", singerIds });
      }
      return {
        kind: "changed",
        state: {
          queue: last.queue,
          directory: correction
            ? withUsername(directory, correction.singerId, correction.previousUsername)
            : directory,
          history: history.slice(0, -1),
        },
      };
    }
  }
}
