/**
 * Phase 8A usability corrections: a nickname is the name the dashboard shows by default, falling back to the Discord username,
 * and nicknames and aliases keep the capitalization the manager typed while every comparison ignores capitalization.
 */
import { describe, expect, test } from "vitest";
import { changeDirectory, displayName } from "./directory";
import type { DirectoryCommand } from "./directory";
import { renderDiscordExport } from "./discord-export";
import { matchIdentity, normalizeAlias, normalizeUsername, searchDirectory } from "./identity";
import { emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";
import { addToSession } from "./session-actions";
import { parseSingerInput, planAdditions, toAddSinger } from "./singer-input";

type Edit = Extract<DirectoryCommand, { type: "edit" }>;
let counter = 0;
const newId = () => `id-${++counter}`;

/** Single entry as the form runs it: one username, an optional nickname and Discord ID. */
function add(snapshot: Snapshot, name: string, nickname = "", discordId = ""): Snapshot {
  const tokens = parseSingerInput(name, snapshot.durable.directory);
  const rows = planAdditions(snapshot, tokens.map((token) => ({
    token, ...(discordId ? { explicitId: discordId } : {}), ...(nickname ? { explicitAlias: nickname } : {}),
  })));
  const [row] = rows;
  if (row?.status !== "ready") throw new Error(`not ready: ${JSON.stringify(row)}`);
  const result = addToSession(snapshot, [], [toAddSinger(row.addition, newId)]);
  if (!result.change) throw new Error(result.message);
  return result.change.snapshot;
}

const edit = (id: string, change: Partial<Edit> = {}): Edit => ({
  type: "edit", id, username: id, discordUserId: "", nickname: "", aliases: [], ...change,
});

function apply(snapshot: Snapshot, command: DirectoryCommand): Snapshot {
  const result = changeDirectory(snapshot, [], command);
  if (result.kind !== "changed") throw new Error(result.message);
  return result.snapshot;
}

const find = (snapshot: Snapshot, username: string): Singer => {
  const found = snapshot.durable.directory.find((singer) => singer.username === username);
  if (!found) throw new Error(`no ${username}`);
  return found;
};

/** A record as every earlier build saved it: a singer with aliases, and no saved choice of dashboard name. */
const earlier = (): Snapshot => {
  const base = add(emptySnapshot(), "quill_ember");
  return { ...base, durable: { ...base.durable, directory: base.durable.directory.map((singer) => ({ ...singer, aliases: ["captain pancakes", "old.handle"] })) } };
};

describe("the default dashboard name", () => {
  test("a new singer's nickname is shown, with the username as the fallback and kept as the identity", () => {
    const snapshot = add(add(emptySnapshot(), "robert_hale", "Bobby H"), "plain_person");
    const robert = find(snapshot, "robert_hale");
    expect(robert).toMatchObject({ username: "robert_hale", aliases: ["Bobby H"], displayAlias: "Bobby H" });
    expect(displayName(robert)).toBe("Bobby H");
    // No nickname: the actual Discord username is shown.
    const plain = find(snapshot, "plain_person");
    expect(plain).not.toHaveProperty("displayAlias");
    expect(displayName(plain)).toBe("plain_person");
  });

  test("a nickname identical to the username adds nothing, so the username shows", () => {
    const snapshot = add(emptySnapshot(), "robert_hale", "robert_hale");
    expect(find(snapshot, "robert_hale")).not.toHaveProperty("aliases");
    expect(displayName(find(snapshot, "robert_hale"))).toBe("robert_hale");
  });

  test("the option to prefer the username stays, and a later edit that says nothing about it keeps it", () => {
    const shown = add(emptySnapshot(), "robert_hale", "Bobby H");
    const preferUsername = apply(shown, edit(find(shown, "robert_hale").id, { username: "robert_hale", aliases: ["Bobby H"], displayAlias: "" }));
    expect(displayName(find(preferUsername, "robert_hale"))).toBe("robert_hale");
    expect(find(preferUsername, "robert_hale").aliases).toEqual(["Bobby H"]);
    const later = apply(preferUsername, edit(find(preferUsername, "robert_hale").id, { username: "robert_hale", aliases: ["Bobby H", "Rob"] }));
    expect(displayName(find(later, "robert_hale"))).toBe("robert_hale");
  });

  test("saved preferences are never guessed at: a singer from an earlier build keeps showing what was saved", () => {
    const before = earlier();
    const quill = find(before, "quill_ember");
    expect(displayName(quill)).toBe("quill_ember");
    // An edit that does not mention the choice, and adding the same singer to a session again, change nothing about it.
    const edited = apply(before, edit(quill.id, { username: "quill_ember", aliases: ["captain pancakes", "old.handle", "Quill"] }));
    expect(displayName(find(edited, "quill_ember"))).toBe("quill_ember");
    const [again] = planAdditions(before, parseSingerInput("quill_ember", before.durable.directory).map((token) => ({ token })));
    expect(again).toMatchObject({ status: "duplicate", resolution: { kind: "known", singer: quill } });
    // A saved choice survives too.
    const chosen = apply(before, edit(quill.id, { username: "quill_ember", aliases: ["captain pancakes"], displayAlias: "captain pancakes" }));
    expect(displayName(find(apply(chosen, edit(quill.id, { username: "quill_ember", aliases: ["captain pancakes"] })), "quill_ember"))).toBe("captain pancakes");
  });

  test("an existing singer's nickname cannot be added through the new-singer field, so a saved record is not rewritten", () => {
    const before = add(emptySnapshot(), "quill_ember");
    const [row] = planAdditions(before, parseSingerInput("quill_ember", before.durable.directory).map((token) => ({ token, explicitAlias: "Quill" })));
    expect(row?.status).toBe("attention");
  });
});

describe("capitalization of nicknames and aliases", () => {
  test("is kept as typed, including a single word that looks like a username", () => {
    const snapshot = add(add(add(emptySnapshot(), "athena_fan", "Athena"), "mac_k", "McKenzie_K"), "jose_m", "José M");
    expect(find(snapshot, "athena_fan").aliases).toEqual(["Athena"]);
    expect(find(snapshot, "mac_k").aliases).toEqual(["McKenzie_K"]);
    expect(find(snapshot, "jose_m").aliases).toEqual(["José M"]);
    expect(displayName(find(snapshot, "athena_fan"))).toBe("Athena");
  });

  test("a nickname that is only the username in other capitalization is kept, and the username is still lower case", () => {
    const snapshot = add(emptySnapshot(), "@Athena", "Athena");
    expect(find(snapshot, "athena")).toMatchObject({ username: "athena", aliases: ["Athena"], displayAlias: "Athena" });
  });

  test("Discord usernames and IDs keep their own rules", () => {
    expect(normalizeUsername("  @Quill_Ember ")).toBe("quill_ember");
    expect(normalizeUsername("Has Space")).toBeUndefined();
    expect(normalizeUsername("a")).toBeUndefined();
    expect(normalizeAlias("Quill_Ember")).toBe("Quill_Ember");
    expect(normalizeAlias(" @Quill_Ember ")).toBe("Quill_Ember");
    expect(normalizeAlias("Old Name#1234")).toBe("Old Name#1234");
    expect(normalizeAlias("a,b")).toBeUndefined();
    expect(normalizeAlias("x")).toBeUndefined();
  });

  test("aliases already saved in lower case stay valid and unchanged", () => {
    expect(normalizeAlias("bobby.h")).toBe("bobby.h");
    expect(normalizeAlias(normalizeAlias("Bobby.H") as string)).toBe("Bobby.H");
  });

  test("a capitalization-only edit of a nickname is allowed and the shown name follows it", () => {
    const start = add(emptySnapshot(), "robert_hale", "bobby.h");
    const id = find(start, "robert_hale").id;
    const next = apply(start, edit(id, { username: "robert_hale", aliases: ["Bobby.H"], displayAlias: "Bobby.H" }));
    expect(find(next, "robert_hale")).toMatchObject({ aliases: ["Bobby.H"], displayAlias: "Bobby.H" });
    // The Directory's edit does not mention the shown name: it still follows its alias, in the alias's new capitalization.
    const viaDirectory = apply(start, edit(id, { username: "robert_hale", aliases: ["BOBBY.H"] }));
    expect(find(viaDirectory, "robert_hale")).toMatchObject({ aliases: ["BOBBY.H"], displayAlias: "BOBBY.H" });
  });

  test("a capitalization-only edit of the username is the same username, not a conflict", () => {
    const start = add(add(emptySnapshot(), "robert_hale"), "other_person");
    const id = find(start, "robert_hale").id;
    expect(find(apply(start, edit(id, { username: "Robert_Hale" })), "robert_hale").id).toBe(id);
  });

  test("a nickname in a different capitalization is one name: the first is kept", () => {
    const start = add(emptySnapshot(), "robert_hale");
    const next = apply(start, edit(find(start, "robert_hale").id, { username: "robert_hale", aliases: ["Captain Pancakes", "captain pancakes", "CAPTAIN PANCAKES"] }));
    expect(find(next, "robert_hale").aliases).toEqual(["Captain Pancakes"]);
  });

  test("a merge keeps each alias in the capitalization it was saved in", () => {
    let snapshot = add(add(emptySnapshot(), "kept_one", "Kept One"), "gone_one", "Gone One");
    snapshot = apply(snapshot, { type: "merge", sourceId: find(snapshot, "gone_one").id, targetId: find(snapshot, "kept_one").id });
    expect(find(snapshot, "kept_one").aliases).toEqual(expect.arrayContaining(["Kept One", "Gone One", "gone_one"]));
    expect(find(snapshot, "kept_one").displayAlias).toBe("Kept One");
  });
});

describe("comparisons ignore capitalization", () => {
  const directory = () => add(add(emptySnapshot(), "athena_fan", "Athena"), "captain_p", "Captain Pancakes").durable.directory;

  test("search and autocomplete find a nickname however it is typed", () => {
    for (const typed of ["athena", "ATHENA", "AtHeNa", "captain pan", "CAPTAIN   pan"]) {
      expect(searchDirectory(directory(), typed).length, typed).toBe(1);
    }
  });

  test("typing a nickname or username in any capitalization finds the same saved singer, never a second record", () => {
    const snapshot = add(emptySnapshot(), "athena_fan", "Athena");
    for (const typed of ["ATHENA", "athena", "Athena", "ATHENA_FAN", "@Athena_Fan"]) {
      const [row] = planAdditions(snapshot, parseSingerInput(typed, snapshot.durable.directory).map((token) => ({ token })));
      // The singer is already in the queue, so the form says so. It never offers to create a second record.
      expect(row, typed).toMatchObject({ status: "duplicate", resolution: { kind: "known", singer: { username: "athena_fan" } } });
    }
  });

  test("two singers whose nicknames differ only by capitalization are still ambiguous, not silently merged", () => {
    const a: Singer = { id: "a", username: "aaa", aliases: ["Sam"] };
    const b: Singer = { id: "b", username: "bbb", aliases: ["sam"] };
    expect(matchIdentity([a, b], "sam")).toEqual({ kind: "ambiguous", singerIds: ["a", "b"] });
    expect(matchIdentity([a], "sam")).toMatchObject({ kind: "match", singer: { id: "a" } });
  });

  test("an edit cannot take a username that another singer has, in any capitalization", () => {
    const start = add(add(emptySnapshot(), "robert_hale"), "other_person");
    const id = find(start, "robert_hale").id;
    expect(changeDirectory(start, [], edit(id, { username: "OTHER_PERSON" }))).toMatchObject({ kind: "rejected", message: expect.stringContaining("conflicts") });
    // Nor can a Discord ID that another singer has, which does not depend on capitalization.
    const withId = add(start, "id_person", "", "223456789012345678");
    expect(changeDirectory(withId, [], edit(id, { username: "robert_hale", discordUserId: "223456789012345678" }))).toMatchObject({ kind: "rejected" });
  });
});

describe("what a nickname does not touch", () => {
  test("the Discord announcement is the same with nicknames, capitalization and a default display name", () => {
    const plain = add(add(emptySnapshot(), "robert_hale", "", "223456789012345678"), "second_person");
    const named = add(add(emptySnapshot(), "robert_hale", "Bobby H", "223456789012345678"), "second_person", "Second Person");
    const text = renderDiscordExport(named).text;
    expect(text).toBe(renderDiscordExport(plain).text);
    expect(text).toContain("<@223456789012345678>");
    expect(text).toContain("@second_person");
    expect(text).not.toMatch(/Bobby|Second Person/);
  });

  test("a singer's identity is still the Discord ID and the lower-case username", () => {
    const snapshot = add(emptySnapshot(), "Robert_Hale", "Bobby H", "223456789012345678");
    expect(find(snapshot, "robert_hale")).toMatchObject({ username: "robert_hale", discordUserId: "223456789012345678" });
  });
});
