/**
 * Singers can be saved in the directory without joining the queue, and their preferred display name can be chosen or
 * reverted there. Identity rules are the ones adding a singer to the queue already uses.
 */
import { describe, expect, test } from "vitest";
import { effectiveCatalog } from "./catalog";
import { changeDirectory, displayName } from "./directory";
import type { DirectoryCommand } from "./directory";
import { chosenAlias, editValues, sameValues, typedAliases } from "./directory-view";
import { renderCastAnnouncement } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";
import { addToSession, chooseSong, commitCast } from "./session-actions";

type Register = Extract<DirectoryCommand, { type: "register" }>;
const register = (id: string, username: string, rest: Partial<Register> = {}): Register =>
  ({ type: "register", id, username, discordUserId: "", aliases: [], ...rest });

/** alpha (Now Playing) and beta are queued and alpha is cast in a song, so there is a session to leave alone. */
function session() {
  const added = addToSession(emptySnapshot(), [], [
    { entryId: "e-alpha", newSingerId: "alpha", username: "alpha", discordUserId: "998800112233445566" },
    { entryId: "e-beta", newSingerId: "beta", username: "beta" },
  ]);
  if (!added.change) throw new Error(added.message);
  const chosen = chooseSong(added.change.snapshot, added.change.history, "epic:song:full-speed-ahead");
  if (!chosen.change) throw new Error(chosen.message);
  return chosen.change;
}

function apply(snapshot: Snapshot, history: ReturnType<typeof session>["history"], command: DirectoryCommand) {
  const result = changeDirectory(snapshot, history, command);
  if (result.kind !== "changed") throw new Error(result.message);
  return result;
}
const find = (snapshot: Snapshot, username: string): Singer => {
  const found = snapshot.durable.directory.find((singer) => singer.username === username);
  if (!found) throw new Error(`no ${username}`);
  return found;
};

describe("registering a singer in the directory", () => {
  test("saves the singer and nothing else: queue, Now Playing, holding, song, timer inputs and undo history are the very same", () => {
    const { snapshot, history } = session();
    const next = apply(snapshot, history, register("new-1", "carol"));
    expect(find(next.snapshot, "carol")).toEqual({ id: "new-1", username: "carol" });
    expect(next.snapshot.durable.directory).toHaveLength(snapshot.durable.directory.length + 1);
    // Not one session object was rebuilt, so membership, order, Now Playing, Holding and performance are untouched.
    expect(next.snapshot.session).toBe(snapshot.session);
    expect(next.history).toBe(history);
    expect(next.snapshot.durable.settings).toBe(snapshot.durable.settings);
    expect(next.snapshot.session.queue.active.map(({ singerId }) => singerId)).toEqual(["alpha", "beta"]);
  });

  test("keeps the optional ID and aliases as typed, with the first alias shown by default", () => {
    const { snapshot, history } = session();
    const next = apply(snapshot, history, register("new-1", "@Carol_K", {
      discordUserId: " 223456789012345678 ", aliases: ["Captain Pancakes", "McKenzie_K", "  ", "captain pancakes"],
    }));
    expect(find(next.snapshot, "carol_k")).toEqual({
      id: "new-1", username: "carol_k", discordUserId: "223456789012345678",
      aliases: ["Captain Pancakes", "McKenzie_K"], displayAlias: "Captain Pancakes",
    });
  });

  test("the shown name can be an alias, in its capitalization, or the Discord username", () => {
    const { snapshot, history } = session();
    const aliases = ["Captain Pancakes", "McKenzie_K"];
    const chosen = apply(snapshot, history, register("n1", "carol", { aliases, displayAlias: "mckenzie_k" }));
    expect(displayName(find(chosen.snapshot, "carol"))).toBe("McKenzie_K");
    const username = apply(snapshot, history, register("n2", "dave", { aliases, displayAlias: "" }));
    expect(find(username.snapshot, "dave")).not.toHaveProperty("displayAlias");
    expect(displayName(find(username.snapshot, "dave"))).toBe("dave");
    expect(find(username.snapshot, "dave").aliases).toEqual(aliases);
    expect(changeDirectory(snapshot, history, register("n3", "erin", { aliases, displayAlias: "Somebody Else" })))
      .toMatchObject({ kind: "rejected", message: expect.stringContaining("Choose one of this singer") });
  });

  test("duplicates are caught the way adding to the queue catches them, in any capitalization", () => {
    const { snapshot, history } = session();
    const refused = (command: Register) => {
      const result = changeDirectory(snapshot, history, command);
      expect(result.kind, JSON.stringify(command)).toBe("rejected");
      return result.kind === "rejected" ? result.message : "";
    };
    expect(refused(register("n1", "BETA"))).toMatch(/already saved/);
    expect(refused(register("n2", "@Alpha"))).toMatch(/already saved/);
    // The same Discord ID is the same account, whatever name is typed.
    expect(refused(register("n3", "someone_new", { discordUserId: "998800112233445566" }))).toMatch(/already saved/);
    // A saved singer with no ID that this username names could be this account: review it, do not guess.
    expect(refused(register("n4", "beta", { discordUserId: "223456789012345678" }))).toMatch(/Identity conflicts/);
    // An internal ID that is taken, or empty, is refused, so a record is never overwritten.
    expect(refused(register("alpha", "newcomer"))).toMatch(/again/);
    expect(refused(register(" ", "newcomer"))).toMatch(/again/);
  });

  test("a username that another singer has as an alias names that singer, so it is a duplicate", () => {
    const { snapshot, history } = session();
    const withAlias = apply(snapshot, history, register("n1", "carol", { aliases: ["Old.Handle"] }));
    const again = changeDirectory(withAlias.snapshot, withAlias.history, register("n2", "old.handle"));
    expect(again).toMatchObject({ kind: "rejected", message: expect.stringContaining("carol") });
  });

  test("invalid input is refused, and nothing is saved", () => {
    const { snapshot, history } = session();
    for (const command of [
      register("n1", "Has Space"), register("n2", "x"), register("n3", "carol", { discordUserId: "12ab" }),
      register("n4", "carol", { aliases: ["a,b"] }), register("n5", "carol", { aliases: ["<@123>"] }),
    ]) {
      expect(changeDirectory(snapshot, history, command).kind, JSON.stringify(command)).toBe("rejected");
    }
    expect(snapshot.durable.directory.map(({ username }) => username)).toEqual(["alpha", "beta"]);
  });

  test("a registered singer can be added to the queue later, as the same record, and is not a duplicate there", () => {
    const { snapshot, history } = session();
    const saved = apply(snapshot, history, register("n1", "carol", { aliases: ["Carol C"] }));
    const queued = addToSession(saved.snapshot, saved.history, [{ entryId: "e-carol", singerId: "n1" }]);
    expect(queued.change?.snapshot.session.queue.active.map(({ singerId }) => singerId)).toEqual(["alpha", "beta", "n1"]);
    expect(queued.change?.snapshot.durable.directory).toHaveLength(3);
  });
});

describe("choosing the preferred name in the directory", () => {
  const edit = (id: string, change: Partial<Extract<DirectoryCommand, { type: "edit" }>> = {}): DirectoryCommand =>
    ({ type: "edit", id, username: id, discordUserId: "", nickname: "", aliases: [], ...change });

  test("selecting an alias, then going back to the username, changes the directory only", () => {
    const { snapshot, history } = session();
    const saved = apply(snapshot, history, register("carol", "carol", { aliases: ["Carol C", "Cee"], displayAlias: "" }));
    const chosen = apply(saved.snapshot, saved.history, edit("carol", { aliases: ["Carol C", "Cee"], displayAlias: "Cee" }));
    expect(displayName(find(chosen.snapshot, "carol"))).toBe("Cee");
    const back = apply(chosen.snapshot, chosen.history, edit("carol", { aliases: ["Carol C", "Cee"], displayAlias: "" }));
    expect(displayName(find(back.snapshot, "carol"))).toBe("carol");
    expect(find(back.snapshot, "carol").aliases).toEqual(["Carol C", "Cee"]);
    expect(back.snapshot.session).toBe(snapshot.session);
    expect(back.history).toBe(history);
  });

  test("an edit that does not mention the choice keeps a saved preference, including the username", () => {
    const { snapshot, history } = session();
    const showing = apply(snapshot, history, register("carol", "carol", { aliases: ["Carol C"] }));
    const kept = apply(showing.snapshot, showing.history, edit("carol", { aliases: ["Carol C", "Cee"] }));
    expect(displayName(find(kept.snapshot, "carol"))).toBe("Carol C");
    const preferUsername = apply(kept.snapshot, kept.history, edit("carol", { aliases: ["Carol C", "Cee"], displayAlias: "" }));
    const later = apply(preferUsername.snapshot, preferUsername.history, edit("carol", { aliases: ["Carol C", "Cee", "CC"] }));
    expect(displayName(find(later.snapshot, "carol"))).toBe("carol");
  });

  test("an alias is the only thing that can be chosen, and it keeps the capitalization it was typed in", () => {
    const { snapshot, history } = session();
    const saved = apply(snapshot, history, register("carol", "carol", { aliases: ["Carol C"] }));
    expect(changeDirectory(saved.snapshot, saved.history, edit("carol", { aliases: ["Carol C"], displayAlias: "Nobody" })))
      .toMatchObject({ kind: "rejected" });
    const recased = apply(saved.snapshot, saved.history, edit("carol", { aliases: ["CAROL c"], displayAlias: "carol c" }));
    expect(find(recased.snapshot, "carol")).toMatchObject({ aliases: ["CAROL c"], displayAlias: "CAROL c" });
  });

  test("a singer from before keeps what was saved: the preference is neither inferred nor reset by registering others", () => {
    const { snapshot, history } = session();
    const before: Snapshot = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer) =>
      singer.id === "alpha" ? { ...singer, aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" } :
      singer.id === "beta" ? { ...singer, aliases: ["Bee"] } : singer) } };
    const next = apply(before, history, register("carol", "carol", { aliases: ["Carol C"] }));
    expect(find(next.snapshot, "alpha")).toBe(before.durable.directory[0]);
    expect(displayName(find(next.snapshot, "alpha"))).toBe("Captain Pancakes");
    // beta has an alias and the username preferred, as an earlier build saved it.
    expect(displayName(find(next.snapshot, "beta"))).toBe("beta");
  });

  test("the chosen name is what the group cast announcement says, and reverting restores the username", () => {
    const { snapshot, history } = session();
    const saved = apply(snapshot, history, register("carol", "carol", { aliases: ["Carol C"] }));
    const cast = commitCast(saved.snapshot, saved.history, {
      roles: [{ characterId: "epic:char:odysseus", singerIds: ["carol", "alpha"] }], customRoles: [],
    }, []);
    if (!cast.change) throw new Error(cast.message);
    const announce = (state: Snapshot) => renderCastAnnouncement(state.session.performance, effectiveCatalog(), state.durable.directory).text;
    expect(announce(cast.change.snapshot)).toContain("**Odysseus:** Carol C, alpha");
    const reverted = apply(cast.change.snapshot, cast.change.history, edit("carol", { aliases: ["Carol C"], displayAlias: "" }));
    expect(announce(reverted.snapshot)).toContain("**Odysseus:** carol, alpha");
    // Casting itself is not touched by a change of name.
    expect(reverted.snapshot.session.performance).toBe(cast.change.snapshot.session.performance);
  });
});

describe("the directory form's name choice", () => {
  const singer: Singer = { id: "s", username: "carol", aliases: ["Carol C", "Cee"], displayAlias: "Cee" };

  test("lists the typed aliases once each and follows the one chosen through a change of capitalization", () => {
    const values = { ...editValues(singer), aliases: "Carol C\n\n  CEE  \ncee\nCarol c" };
    expect(typedAliases(values.aliases)).toEqual(["Carol C", "CEE"]);
    expect(chosenAlias(values)).toBe("CEE");
  });

  test("falls back to the username when the chosen alias was removed or renamed, and counts the choice as an edit", () => {
    const values = editValues(singer);
    expect(chosenAlias(values)).toBe("Cee");
    expect(chosenAlias({ ...values, aliases: "Carol C" })).toBe("");
    expect(chosenAlias({ ...values, displayAlias: "" })).toBe("");
    expect(sameValues(values, { ...values, displayAlias: "" })).toBe(false);
    expect(sameValues(values, editValues(singer))).toBe(true);
  });
});
