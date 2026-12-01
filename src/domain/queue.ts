import { identityKey, isDiscordUserId, matchIdentity, normalizeUsername } from "./identity";
import type { Queue, QueueEntry, Singer } from "./model";

export interface UndoEntry {
  readonly queue: Queue;
  readonly correction?: { readonly singerId: string; readonly previousUsername: string };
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

export type QueueCommand =
  | { readonly type: "advance" | "undo" }
  | { readonly type: "skip" | "hold" | "boot"; readonly entryId: string }
  | { readonly type: "reorder" | "return"; readonly entryId: string; readonly index: number }
  | { readonly type: "correct-username"; readonly entryId: string; readonly username: string };

export type AddSinger = { readonly entryId: string } & (
  | { readonly singerId: string }
  | { readonly newSingerId: string; readonly username: string; readonly discordUserId?: string }
);

export type QueueIssue =
  | { readonly code: "unknown-entry" | "unknown-singer" | "invalid-position" }
  | { readonly code: "invalid-username" | "invalid-discord-id" | "invalid-internal-id" }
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

function remember(state: QueueState, correction?: UndoEntry["correction"]): readonly UndoEntry[] {
  const entry = correction ? { queue: state.queue, correction } : { queue: state.queue };
  return [...state.history.slice(1 - UNDO_LIMIT), entry];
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
      newSinger = { id: input.newSingerId, username, ...(discordUserId ? { discordUserId } : {}) };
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
    case "advance": {
      const [current, ...upcoming] = active;
      if (!current || upcoming.length === 0) return unchanged;
      return change({ active: [...upcoming, current], held });
    }
    case "skip": {
      const entry = active.find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      if (active.at(-1) === entry) return unchanged;
      return change({ active: [...without(active, entry.id), entry], held });
    }
    case "hold": {
      const entry = active.find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      return change({ active: without(active, entry.id), held: [...held, entry] });
    }
    case "return": {
      const entry = held.find(({ id }) => id === command.entryId);
      if (!entry) return reject({ code: "unknown-entry" });
      if (!isPosition(command.index, active.length)) return reject({ code: "invalid-position" });
      return change({ active: insert(active, command.index, entry), held: without(held, entry.id) });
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
