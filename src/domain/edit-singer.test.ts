import { describe, expect, test } from "vitest";
import { changeDirectory } from "./directory";
import type { DirectoryCommand } from "./directory";
import { renderDiscordExport } from "./discord-export";
import { createHandoff } from "./handoff";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import { addToSession, chooseSong, commitCast, updateQueue } from "./session-actions";
import type { SessionResult } from "./session-actions";

const ID = "223456789012345678";
type Edit = Extract<DirectoryCommand, { type: "edit" }>;

function step(result: SessionResult): { snapshot: Snapshot; history: readonly never[] | readonly unknown[] } {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

/** ann (with an ID) is Now Playing, then bob, cat and dan. */
function start(): Snapshot {
  const base = emptySnapshot();
  return step(addToSession(base, [], ["ann", "bob", "cat", "dan"].map((username, index) => ({
    entryId: `e-${username}`, newSingerId: username, username, ...(index === 0 ? { discordUserId: ID } : {}),
  })))).snapshot;
}

const edit = (id: string, change: Partial<Edit> = {}): Edit => ({
  type: "edit", id, username: id, discordUserId: "", nickname: "", aliases: [], ...change,
});

function apply(snapshot: Snapshot, command: DirectoryCommand): Snapshot {
  const result = changeDirectory(snapshot, [], command);
  if (result.kind !== "changed") throw new Error(result.message);
  return result.snapshot;
}

const singer = (snapshot: Snapshot, id: string) => snapshot.durable.directory.find((record) => record.id === id);

describe("choosing a name for the dashboard", () => {
  test("any alias can be chosen, including a free-form one, and the username is kept as it was", () => {
    const next = apply(start(), edit("bob", { aliases: ["Captain Pancakes", "✨ Bob ✨"], displayAlias: "Captain Pancakes" }));
    expect(singer(next, "bob")).toMatchObject({ username: "bob", aliases: ["Captain Pancakes", "✨ Bob ✨"], displayAlias: "Captain Pancakes" });
  });

  test("an empty choice goes back to the username and keeps every alias", () => {
    const chosen = apply(start(), edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" }));
    const reverted = apply(chosen, edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "" }));
    expect(singer(reverted, "bob")).not.toHaveProperty("displayAlias");
    expect(singer(reverted, "bob")?.aliases).toEqual(["Captain Pancakes"]);
  });

  test("a choice that is not one of the aliases is refused, and nothing changes", () => {
    const result = changeDirectory(start(), [], edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "Somebody Else" }));
    expect(result).toMatchObject({ kind: "rejected", message: expect.stringContaining("aliases") });
  });

  test("renaming the chosen alias keeps it chosen, and removing it goes back to the username", () => {
    const chosen = apply(start(), edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" }));
    const renamed = apply(chosen, edit("bob", { aliases: ["Captain Waffles"], displayAlias: "Captain Waffles" }));
    expect(singer(renamed, "bob")).toMatchObject({ aliases: ["Captain Waffles"], displayAlias: "Captain Waffles" });
    const removed = apply(renamed, edit("bob", { aliases: [], displayAlias: "" }));
    expect(singer(removed, "bob")).not.toHaveProperty("displayAlias");
    expect(singer(removed, "bob")?.aliases ?? []).toEqual([]);
  });

  test("an edit that does not mention the choice keeps it while its alias remains, and drops it when the alias goes", () => {
    const chosen = apply(start(), edit("bob", { aliases: ["Captain Pancakes", "bobby"], displayAlias: "Captain Pancakes" }));
    const kept = apply(chosen, edit("bob", { aliases: ["Captain Pancakes"] }));
    expect(singer(kept, "bob")?.displayAlias).toBe("Captain Pancakes");
    const dropped = apply(chosen, edit("bob", { aliases: ["bobby"] }));
    expect(singer(dropped, "bob")).not.toHaveProperty("displayAlias");
  });

  test("a merge keeps the record that stays, with its own choice only while that alias remains", () => {
    const base = apply(apply(start(), edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" })),
      edit("cat", { aliases: ["Kitty Cat"], displayAlias: "Kitty Cat" }));
    const merged = apply(base, { type: "merge", sourceId: "bob", targetId: "cat" });
    expect(singer(merged, "cat")).toMatchObject({ displayAlias: "Kitty Cat" });
    expect(singer(merged, "cat")?.aliases).toEqual(expect.arrayContaining(["Kitty Cat", "bob", "Captain Pancakes"]));
  });
});

describe("editing the Discord username and ID", () => {
  test("changes the username and adds an ID, with the same conflict rules as the directory", () => {
    const next = apply(start(), edit("bob", { username: "robert", discordUserId: "323456789012345678" }));
    expect(singer(next, "bob")).toMatchObject({ username: "robert", discordUserId: "323456789012345678" });
    expect(changeDirectory(start(), [], edit("bob", { username: "cat" }))).toMatchObject({ kind: "rejected", message: expect.stringContaining("conflicts") });
    expect(changeDirectory(start(), [], edit("bob", { discordUserId: ID }))).toMatchObject({ kind: "rejected" });
    expect(changeDirectory(start(), [], edit("bob", { discordUserId: "12x" }))).toMatchObject({ kind: "rejected" });
    expect(changeDirectory(start(), [], edit("bob", { username: "has spaces" }))).toMatchObject({ kind: "rejected" });
  });

  test("never changes the queue, a removal mark, the song, or the cast", () => {
    let state = start();
    state = step(updateQueue(state, [], { type: "mark-final", entryId: "e-bob" })).snapshot;
    state = step(updateQueue(state, [], { type: "hold", entryId: "e-dan" })).snapshot;
    state = step(chooseSong(state, [], "epic:song:full-speed-ahead")).snapshot;
    state = step(commitCast(state, [], { roles: [{ characterId: "epic:char:polites", singerIds: ["bob", "dan"] }], customRoles: [{ id: "x", name: "Extra", singerIds: ["bob"] }] }, [])).snapshot;
    const next = apply(state, edit("bob", { username: "robert", discordUserId: "323456789012345678", aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" }));
    expect(next.session).toBe(state.session);
    expect(next.session.queue.active[1]).toEqual({ id: "e-bob", singerId: "bob", finalTurn: true });
  });
});

describe("what the dashboard name does not touch", () => {
  test("announcements stay ID-first, and use the username without an ID, whatever name is shown", () => {
    const plain = start();
    const named = apply(apply(plain, edit("ann", { discordUserId: ID, aliases: ["The Boss"], displayAlias: "The Boss" })),
      edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" }));
    expect(renderDiscordExport(named).text).toBe(renderDiscordExport(plain).text);
    expect(renderDiscordExport(named).text).toContain(`<@${ID}>`);
    expect(renderDiscordExport(named).text).toContain("@bob");
    expect(renderDiscordExport(named).text).not.toMatch(/Boss|Pancakes/);
  });

  test("is local: a shared session carries usernames and IDs only", () => {
    const named = apply(start(), edit("bob", { aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" }));
    expect(JSON.stringify(createHandoff(named, new Date(0)))).not.toMatch(/Pancakes|displayAlias/);
  });
});
