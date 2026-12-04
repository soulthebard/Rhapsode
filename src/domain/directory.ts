import { identityKey, isDiscordUserId, matchIdentity, normalizeAlias, normalizeUsername } from "./identity";
import type { Queue, Singer, Snapshot } from "./model";
import { abandonPerformance, replaceCastSinger } from "./performance";
import { usernameConflict } from "./queue";
import type { UndoEntry } from "./queue";

export type DirectoryCommand =
  /**
   * Saves a new singer in the directory without adding them to the session. `id` is the new record's internal ID. The
   * fields are the edit command's, and `displayAlias` follows the same rule: empty shows the username, an alias shows
   * that alias, and absent shows the first alias when there is one, as for a singer added with a nickname.
   */
  | {
      type: "register"; id: string; username: string; discordUserId: string; aliases: readonly string[]; displayAlias?: string;
    }
  | {
      type: "edit"; id: string; username: string; discordUserId: string; nickname: string; aliases: readonly string[];
      /** One of the aliases, shown on the dashboard. Empty shows the username, and absent leaves it as it is. */
      displayAlias?: string;
      /** The caller has already asked the manager about changing a saved Discord ID. */
      confirmed?: boolean;
    }
  | { type: "merge"; sourceId: string; targetId: string }
  | { type: "delete"; id: string };

export type DirectoryResult =
  | { kind: "rejected"; message: string }
  | { kind: "changed"; snapshot: Snapshot; history: readonly UndoEntry[] };

/** What the dashboard shows for a singer: the chosen alias, or the username. */
export function displayName(singer: Singer): string {
  return singer.displayAlias ?? singer.username;
}

/** A name for controls: the shown name, and the username too when it is not what is shown. */
export function accessibleName(singer: Singer): string {
  return singer.displayAlias ? `${singer.displayAlias} (@${singer.username})` : singer.username;
}

export function singerLabel(singer: Singer) {
  return [singer.username, singer.nickname && `“${singer.nickname}”`, singer.discordUserId && `ID ${singer.discordUserId}`]
    .filter(Boolean).join(" · ");
}

/**
 * The aliases to save, each as the manager wrote it. A name that repeats another in different capitalization is one
 * name, and the first is kept. An alias identical to the username adds nothing and is left out, but one that differs
 * only by capitalization is kept, because it is how the manager wants the name shown.
 */
function aliasesFor(aliases: readonly string[], username: string) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const input of aliases) {
    if (!input.trim()) continue;
    const alias = normalizeAlias(input);
    if (!alias) return undefined;
    if (alias === username) continue;
    const key = identityKey(alias) as string;
    if (!seen.has(key)) {
      result.push(alias);
      seen.add(key);
    }
  }
  return result;
}

/** The saved alias that is the same name as `text`, ignoring capitalization. */
function aliasNamed(aliases: readonly string[], text: string | undefined) {
  const key = text === undefined ? undefined : identityKey(text);
  return key === undefined ? undefined : aliases.find((alias) => identityKey(alias) === key);
}

// Retain the earlier active entry, or the earlier held entry when both are held. A removal mark on either entry
// is kept on the one that remains, because the merged singer is still the person the manager marked. So is the
// mark to return to the end, when the entry that remains is held.
function replaceSinger(queue: Queue, sourceId: string, targetId?: string): Queue {
  let retained = false;
  const marked = targetId !== undefined &&
    [...queue.active, ...queue.held].some((entry) => entry.finalTurn === true && (entry.singerId === sourceId || entry.singerId === targetId));
  const performed = targetId !== undefined &&
    queue.held.some((entry) => entry.returnToEnd === true && (entry.singerId === sourceId || entry.singerId === targetId));
  const rewrite = (entries: Queue["active"], held: boolean) => entries.flatMap((entry) => {
    if (entry.singerId !== sourceId && (targetId === undefined || entry.singerId !== targetId)) return [entry];
    if (targetId === undefined || retained) return [];
    retained = true;
    let kept: Queue["active"][number] = entry.singerId === targetId ? entry : { ...entry, singerId: targetId };
    if (marked && !kept.finalTurn) kept = { ...kept, finalTurn: true as const };
    if (held && performed && !kept.returnToEnd) kept = { ...kept, returnToEnd: true as const };
    return [kept];
  });
  return { active: rewrite(queue.active, false), held: rewrite(queue.held, true) };
}

/**
 * Registers a singer the same way adding one to the queue would, by the same rules: the username and ID are checked,
 * a saved singer or an alias that already names this account is a duplicate, and aliases keep the manager's capitalization.
 * Only the directory changes. The session, queue, timer, performance and undo history are the very same objects.
 */
function registerSinger(
  snapshot: Snapshot, history: readonly UndoEntry[], command: Extract<DirectoryCommand, { type: "register" }>,
): DirectoryResult {
  const { directory } = snapshot.durable;
  const reject = (message: string): DirectoryResult => ({ kind: "rejected", message });
  const username = normalizeUsername(command.username);
  if (!username) return reject("Enter a current Discord username. Put historical handles in Aliases.");
  const discordUserId = command.discordUserId.trim();
  if (discordUserId && !isDiscordUserId(discordUserId)) return reject("Enter a Discord ID using decimal digits.");
  const aliases = aliasesFor(command.aliases, username);
  if (!aliases) return reject("Enter one alias per line: 2–32 characters, without commas, quotes, @, < or >.");
  if (!command.id.trim() || directory.some(({ id }) => id === command.id)) return reject("Try adding the singer again.");

  const match = matchIdentity(directory, username, discordUserId || undefined);
  if (match.kind === "match") {
    return reject(`${singerLabel(match.singer)} is already saved. Edit that record instead of adding it again.`);
  }
  if (match.kind === "ambiguous") {
    const names = directory.filter(({ id }) => match.singerIds.includes(id)).map(singerLabel);
    return reject(`Identity conflicts with ${names.join("; ")}. Review those records before adding this singer.`);
  }

  const wanted = command.displayAlias === undefined ? aliases[0] : command.displayAlias.trim();
  const shown = wanted ? aliasNamed(aliases, wanted) : undefined;
  if (wanted && shown === undefined) return reject("Choose one of this singer’s aliases to show on the dashboard.");
  const singer: Singer = {
    id: command.id, username, ...(discordUserId ? { discordUserId } : {}),
    ...(aliases.length ? { aliases } : {}), ...(shown !== undefined ? { displayAlias: shown } : {}),
  };
  return {
    kind: "changed", history,
    snapshot: { ...snapshot, durable: { ...snapshot.durable, directory: [...directory, singer] } },
  };
}

export function changeDirectory(
  snapshot: Snapshot,
  history: readonly UndoEntry[],
  command: DirectoryCommand,
): DirectoryResult {
  if (command.type === "register") return registerSinger(snapshot, history, command);
  const { directory } = snapshot.durable;
  const sourceId = command.type === "merge" ? command.sourceId : command.id;
  const source = directory.find((singer) => singer.id === sourceId);
  const reject = (message: string): DirectoryResult => ({ kind: "rejected", message });
  if (!source) return reject("This singer is no longer in the directory.");

  const update = (
    nextDirectory: readonly Singer[],
    nextHistory = history,
    session = snapshot.session,
  ): DirectoryResult => ({
    kind: "changed",
    snapshot: { ...snapshot, session, durable: { ...snapshot.durable, directory: nextDirectory } },
    history: nextHistory,
  });

  if (command.type === "edit") {
    const username = normalizeUsername(command.username);
    if (!username) return reject("Enter a current Discord username. Put historical handles in Aliases.");
    const discordUserId = command.discordUserId.trim();
    if (discordUserId && !isDiscordUserId(discordUserId)) return reject("Enter a Discord ID using decimal digits.");
    const nickname = command.nickname.trim();
    if (nickname.length > 32 || /\p{C}/u.test(nickname)) return reject("Use up to 32 printable characters for the nickname.");
    const aliases = aliasesFor(command.aliases, username);
    if (!aliases) return reject("Enter one alias per line: 2–32 characters, without commas, quotes, @, < or >.");
    // The alias chosen for the dashboard must be one of the aliases that remain. It follows its alias through a change
    // of capitalization, and is saved in the capitalization of that alias.
    const wanted = command.displayAlias === undefined ? source.displayAlias : command.displayAlias.trim();
    const shown = wanted ? aliasNamed(aliases, wanted) : undefined;
    if (wanted && shown === undefined && command.displayAlias !== undefined) {
      return reject("Choose one of this singer’s aliases to show on the dashboard.");
    }
    const edited: Singer = {
      id: sourceId, username, aliases,
      ...(discordUserId ? { discordUserId } : {}), ...(nickname ? { nickname } : {}),
      ...(shown !== undefined ? { displayAlias: shown } : {}),
    };
    if (username !== source.username || discordUserId !== (source.discordUserId ?? "")) {
      const exact = discordUserId && directory.find((record) =>
        record.id !== sourceId && record.discordUserId === discordUserId);
      const conflicts = exact ? [exact.id] : usernameConflict(directory, edited, username);
      if (conflicts.length) {
        const names = directory.filter((record) => conflicts.includes(record.id)).map(singerLabel);
        return reject(`Identity conflicts with ${names.join("; ")}. Review those records and merge only if they represent the same account.`);
      }
    }
    const nextHistory = username === source.username ? history :
      history.filter(({ correction }) => correction?.singerId !== sourceId);
    return update(directory.map((record) => record.id === sourceId ? edited : record), nextHistory);
  }

  const target = command.type === "merge" ? directory.find((singer) => singer.id === command.targetId) : undefined;
  if (command.type === "merge" && (!target || target.id === sourceId)) return reject("Choose a different record to keep.");
  if (target?.discordUserId && source.discordUserId && target.discordUserId !== source.discordUserId) {
    return reject("These records have different Discord IDs. Verify both IDs before merging.");
  }

  let nextDirectory = directory.filter(({ id }) => id !== sourceId);
  if (target) {
    const discordUserId = target.discordUserId ?? source.discordUserId;
    const nickname = target.nickname ?? source.nickname;
    const aliases = aliasesFor([...(target.aliases ?? []), source.username, ...(source.aliases ?? [])], target.username);
    if (!aliases) return reject("Review the aliases on these records before merging.");
    const { displayAlias: shown, ...rest } = target;
    const merged: Singer = {
      ...rest, aliases,
      ...(discordUserId ? { discordUserId } : {}), ...(nickname ? { nickname } : {}),
      // The kept record's own choice stays, if that alias is still there.
      ...(shown !== undefined && aliases.includes(shown) ? { displayAlias: shown } : {}),
    };
    const primaryConflict = nextDirectory.find((singer) =>
      singer.id !== merged.id && singer.username === identityKey(merged.username) &&
      (!singer.discordUserId || !merged.discordUserId || singer.discordUserId === merged.discordUserId));
    if (primaryConflict) return reject(`Resolve the username collision with ${singerLabel(primaryConflict)} before merging.`);
    nextDirectory = nextDirectory.map((record) => record.id === merged.id ? merged : record);
  }

  const queue = replaceSinger(snapshot.session.queue, sourceId, target?.id);
  const performance = replaceCastSinger(snapshot.session.performance, sourceId, target?.id);
  const nextHistory = history.flatMap((entry) => {
    if (entry.correction?.singerId === sourceId) return [];
    const remembered = entry.performance && {
      ...entry.performance, performance: replaceCastSinger(entry.performance.performance, sourceId, target?.id),
    };
    return [{ ...entry, queue: replaceSinger(entry.queue, sourceId, target?.id), ...(remembered ? { performance: remembered } : {}) }];
  });
  // A merge or deletion can end the current singer's turn. Their song is then cleared, and nothing is recorded.
  const next = { ...snapshot.session, queue, performance };
  const session = queue.active[0]?.id === snapshot.session.queue.active[0]?.id ? next : abandonPerformance(next);
  return update(nextDirectory, nextHistory, session);
}
