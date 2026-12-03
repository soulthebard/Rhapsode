import { describe, expect, test } from "vitest";
import { renderDiscordExport } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import { addToSession } from "./session-actions";
import { parseSingerInput, planAdditions, resolveSinger, suggestSingers, toAddSinger } from "./singer-input";

let counter = 0;
const newId = () => `id-${++counter}`;

/** Runs single entry the way the form does: one username, an optional nickname and Discord ID. */
function addOne(snapshot: Snapshot, name: string, nickname = "", discordId = "") {
  const tokens = parseSingerInput(name, snapshot.durable.directory);
  const [row] = planAdditions(snapshot, tokens.map((token) => ({
    token, ...(discordId ? { explicitId: discordId } : {}), ...(nickname ? { explicitAlias: nickname } : {}),
  })));
  return row;
}

function withSinger(name: string, nickname = ""): Snapshot {
  const base = emptySnapshot();
  const row = addOne(base, name, nickname);
  if (row?.status !== "ready") throw new Error("not ready");
  const result = addToSession(base, [], [toAddSinger(row.addition, newId)]);
  if (!result.change) throw new Error(result.message);
  return result.change.snapshot;
}

const SPACES = /\s+/g;

describe("a nickname entered with a new singer", () => {
  test("is saved as their alias, and nothing else about the singer changes", () => {
    const snapshot = withSinger("robert_h", "bobby.h");
    expect(snapshot.durable.directory[0]).toMatchObject({ username: "robert_h", aliases: ["bobby.h"] });
    expect(snapshot.durable.directory[0]).not.toHaveProperty("nickname");
  });

  test("both secondary fields are optional", () => {
    expect(withSinger("plain_name").durable.directory[0]).not.toHaveProperty("aliases");
    const row = addOne(emptySnapshot(), "with_id", "", "223456789012345678");
    expect(row).toMatchObject({ status: "ready", addition: { username: "with_id", discordUserId: "223456789012345678" } });
    expect(row).toMatchObject({ addition: expect.not.objectContaining({ alias: expect.anything() }) });
  });

  test("accepts a username, a legacy handle, or a free-form name, and a repeat of the username adds nothing", () => {
    expect(withSinger("robert_h", "Old Name#1234").durable.directory[0]?.aliases).toEqual(["Old Name#1234"]);
    expect(withSinger("robert_h", "@robert_h").durable.directory[0]).not.toHaveProperty("aliases");
    expect(withSinger("robert_h", "robert_h").durable.directory[0]).not.toHaveProperty("aliases");
    // A nickname that differs from the username only by capitalization is a nickname: it is kept as written.
    expect(withSinger("robert_h", "@Robert_H").durable.directory[0]?.aliases).toEqual(["Robert_H"]);
    const names = ["Soul the Bard", "Captain Pancakes", "✨ Athena ✨", "José", "The Real Odysseus", "Σωκράτης", "山田 太郎", "Bob  the   Builder", "👨‍👩‍👧 Family"];
    for (const nickname of names) {
      expect(withSinger("robert_h", nickname).durable.directory[0]?.aliases).toEqual([nickname.normalize("NFC").replace(SPACES, " ")]);
    }
  });

  test.each([
    ["a comma, which splits entry lists", "Soul, the Bard"],
    ["quotes", "The \"Bard\""],
    ["an @ inside", "bard@home"],
    ["angle brackets", "<Bard>"],
    ["a single character", "x"],
    ["more than 32 characters", `${"n".repeat(33)} nickname`],
    ["a zero-width space", `Bard${String.fromCharCode(0x200b)}man`],
    ["a direction override", `Bard${String.fromCharCode(0x202e)}man`],
    ["a control character", `Bard${String.fromCharCode(9)}man`],
  ])("refuses a nickname with %s, and says what an alias can be", (_name, nickname) => {
    expect(addOne(emptySnapshot(), "robert_h", nickname)).toMatchObject({
      status: "attention", resolution: { kind: "invalid", message: expect.stringContaining("2–32 characters") },
    });
  });

  test("a nickname of only spaces is no nickname", () => {
    expect(addOne(emptySnapshot(), "robert_h", "     ")).toMatchObject({ status: "ready" });
  });

  test("a free-form alias is found by autocomplete, bulk entry and casting, however it is typed", () => {
    const snapshot = withSinger("robert_h", "José the Bard");
    const { directory } = snapshot.durable;
    expect(suggestSingers(directory, "  JOSÉ  the")).toMatchObject([{ singer: { username: "robert_h" }, matched: { by: "alias", value: "José the Bard" } }]);
    expect(suggestSingers(directory, "jos")).toHaveLength(1);
    // The accent typed as a base letter plus a combining mark is the same name.
    const decomposed = `jose${String.fromCharCode(0x301)} THE bard`;
    const [token] = parseSingerInput(decomposed, directory);
    expect(resolveSinger(directory, token!)).toMatchObject({ kind: "known", basis: "alias", singer: { username: "robert_h" } });
    // Bulk entry: a name with spaces beside an ordinary username, separated by a comma, and one that is not saved.
    const bulk = planAdditions({ ...snapshot, session: { ...snapshot.session, queue: { active: [], held: [] } } },
      parseSingerInput("José the Bard, newcomer\nunknown person", directory).map((one) => ({ token: one })));
    expect(bulk.map((row) => row.status)).toEqual(["ready", "ready", "attention"]);
    expect(bulk[0]).toMatchObject({ addition: { singerId: directory[0]?.id } });
    expect(bulk[2]).toMatchObject({ resolution: { kind: "invalid", message: expect.stringContaining("name or alias") } });
  });

  test("usernames and Discord IDs stay strict: a free-form name never becomes a new singer", () => {
    expect(addOne(emptySnapshot(), "Captain Pancakes")).toMatchObject({ status: "attention", resolution: { kind: "invalid" } });
    expect(addOne(emptySnapshot(), "x", "Captain Pancakes")).toMatchObject({ status: "attention" });
    expect(addOne(emptySnapshot(), "valid_name", "", "12x")).toMatchObject({ status: "attention" });
  });

  test("is found at once by autocomplete, by bulk entry, and by casting's identity resolution", () => {
    const snapshot = withSinger("robert_h", "bobby.h");
    const { directory } = snapshot.durable;
    expect(suggestSingers(directory, "bobby")).toMatchObject([{ singer: { username: "robert_h" }, matched: { by: "alias", value: "bobby.h" } }]);
    const [token] = parseSingerInput("bobby.h", directory);
    expect(resolveSinger(directory, token!)).toMatchObject({ kind: "known", basis: "alias", singer: { username: "robert_h" } });
    const bulk = planAdditions({ ...snapshot, session: { ...snapshot.session, queue: { active: [], held: [] } } },
      parseSingerInput("bobby.h, newcomer", directory).map((one) => ({ token: one })));
    expect(bulk.map((row) => row.status)).toEqual(["ready", "ready"]);
    expect(bulk[0]).toMatchObject({ addition: { singerId: directory[0]?.id } });
  });

  test("a saved singer cannot be given a nickname here, so nothing is silently dropped or rewritten", () => {
    const snapshot = withSinger("robert_h");
    const row = addOne(snapshot, "robert_h", "bobby.h");
    expect(row).toMatchObject({ status: "attention", resolution: { kind: "invalid", message: expect.stringContaining("add it to this singer in Singers") } });
  });

  test("an alias shared with another singer is the same ambiguity the directory already resolves by choice", () => {
    for (const shared of ["shared.name", "Captain Pancakes"]) {
      const first = withSinger("alpha_one", shared);
      const second = addOne(first, "beta_two", shared);
      expect(second).toMatchObject({ status: "ready" });
      const added = addToSession(first, [], [toAddSinger((second as { addition: Parameters<typeof toAddSinger>[0] }).addition, newId)]);
      const directory = added.change?.snapshot.durable.directory ?? [];
      const [token] = parseSingerInput(shared, directory);
      expect(resolveSinger(directory, token!)).toMatchObject({ kind: "needs-record" });
    }
  });

  test("does not change the Discord announcement", () => {
    const plain = withSinger("robert_h");
    const nicknamed = withSinger("robert_h", "✨ Bobby ✨");
    expect(renderDiscordExport(nicknamed).text).toBe(renderDiscordExport(plain).text);
    expect(renderDiscordExport(nicknamed).text).not.toContain("Bobby");
  });
});

describe("aliases edited in the directory", () => {
  test("take the same free-form names, folded the same way, and refuse the same ones", async () => {
    const { changeDirectory } = await import("./directory");
    const snapshot = withSinger("robert_h");
    const id = snapshot.durable.directory[0]?.id as string;
    const edit = (aliases: string[]) => changeDirectory(snapshot, [], { type: "edit", id, username: "robert_h", discordUserId: "", nickname: "", aliases });
    const ok = edit(["Captain  Pancakes", "captain pancakes", "✨ Athena ✨", "", "José"]);
    if (ok.kind !== "changed") throw new Error(ok.message);
    expect(ok.snapshot.durable.directory[0]?.aliases).toEqual(["Captain Pancakes", "✨ Athena ✨", "José"]);
    expect(edit(["Soul, the Bard"])).toMatchObject({ kind: "rejected", message: expect.stringContaining("2–32 characters") });
  });
});
