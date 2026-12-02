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

  test("follows the alias rules: a username or a legacy handle, and a repeat of the username adds nothing", () => {
    expect(withSinger("robert_h", "Old Name#1234").durable.directory[0]?.aliases).toEqual(["Old Name#1234"]);
    expect(withSinger("robert_h", "@Robert_H").durable.directory[0]).not.toHaveProperty("aliases");
    const bad = addOne(emptySnapshot(), "robert_h", "has spaces");
    expect(bad).toMatchObject({ status: "attention", resolution: { kind: "invalid", message: expect.stringContaining("legacy Name#1234") } });
  });

  test("is found at once by autocomplete, by bulk entry, and by casting's identity resolution", () => {
    const snapshot = withSinger("robert_h", "bobby.h");
    const { directory } = snapshot.durable;
    expect(suggestSingers(directory, "bobby")).toMatchObject([{ singer: { username: "robert_h" }, matched: { by: "alias", value: "bobby.h" } }]);
    const [token] = parseSingerInput("bobby.h", directory);
    expect(resolveSinger(directory, token!)).toMatchObject({ kind: "known", basis: "alias", singer: { username: "robert_h" } });
    const bulk = planAdditions({ ...snapshot, session: { ...snapshot.session, queue: { active: [], held: [] } } },
      parseSingerInput("bobby.h, newcomer", directory).map((token) => ({ token })));
    expect(bulk.map((row) => row.status)).toEqual(["ready", "ready"]);
    expect(bulk[0]).toMatchObject({ addition: { singerId: directory[0]?.id } });
  });

  test("a saved singer cannot be given a nickname here, so nothing is silently dropped or rewritten", () => {
    const snapshot = withSinger("robert_h");
    const row = addOne(snapshot, "robert_h", "bobby.h");
    expect(row).toMatchObject({ status: "attention", resolution: { kind: "invalid", message: expect.stringContaining("add it as an alias in Singers") } });
  });

  test("an alias shared with another singer is the same ambiguity the directory already resolves by choice", () => {
    const first = withSinger("alpha_one", "shared.name");
    const second = addOne(first, "beta_two", "shared.name");
    expect(second).toMatchObject({ status: "ready" });
    const added = addToSession(first, [], [toAddSinger((second as { addition: Parameters<typeof toAddSinger>[0] }).addition, newId)]);
    const directory = added.change?.snapshot.durable.directory ?? [];
    const [token] = parseSingerInput("shared.name", directory);
    expect(resolveSinger(directory, token!)).toMatchObject({ kind: "needs-record" });
  });

  test("does not change the Discord announcement", () => {
    const plain = withSinger("robert_h");
    const nicknamed = withSinger("robert_h", "bobby.h");
    expect(renderDiscordExport(nicknamed).text).toBe(renderDiscordExport(plain).text);
    expect(renderDiscordExport(nicknamed).text).not.toContain("bobby.h");
  });
});
