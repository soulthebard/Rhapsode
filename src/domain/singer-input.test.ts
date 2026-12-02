import { describe, expect, test } from "vitest";
import { emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";
import { addToSession, updateQueue } from "./session-actions";
import { isProbableSnowflake, parseSingerInput, planAdditions, resolveSinger, suggestSingers, toAddSinger } from "./singer-input";
import type { PlanEntry, PlanRow, SingerChoice } from "./singer-input";

const ID = "123456789012345678";
const OTHER_ID = "223456789012345678";

const directory: readonly Singer[] = [
  { id: "ody", username: "odysseus", discordUserId: ID, aliases: ["King, Of Ithaca#0001", "Nobody#1234"], nickname: "The Captain" },
  { id: "pen", username: "penelope" },
  { id: "tel", username: "telemachus", aliases: ["shared_alias"] },
  { id: "arg", username: "argos", aliases: ["shared_alias"] },
];

function snapshotWith(records: readonly Singer[] = directory): Snapshot {
  const empty = emptySnapshot();
  return { ...empty, durable: { ...empty.durable, directory: records } };
}

const parse = (input: string, records = directory) => parseSingerInput(input, records);
const raws = (input: string) => parse(input).map(({ raw }) => raw);
const only = (input: string, choice?: SingerChoice, explicitId?: string, records = directory) => {
  const [token, ...rest] = parse(input, records);
  if (!token || rest.length) throw new Error(`Expected one entry for ${input}`);
  return resolveSinger(records, token, choice, explicitId);
};
const plan = (input: string, snapshot = snapshotWith(), choices: Record<string, SingerChoice> = {}) =>
  planAdditions(snapshot, parseSingerInput(input, snapshot.durable.directory).map((token): PlanEntry => {
    const choice = choices[token.raw];
    return choice ? { token, choice } : { token };
  }));
const statuses = (rows: readonly PlanRow[]) => rows.map(({ status }) => status);

describe("splitting input", () => {
  test("accepts commas, new lines, mixtures, and blank entries in input order", () => {
    expect(raws("alpha,beta\n gamma ,\r\n\r\ndelta,, epsilon,")).toEqual(["alpha", "beta", "gamma", "delta", "epsilon"]);
    expect(parse("  \n , ")).toEqual([]);
  });

  test("keeps literal commas inside straight or curly quotes", () => {
    expect(parse('"Hero, The#4321", solo\n“Nine, Lives#9999”')).toMatchObject([
      { kind: "name", text: "Hero, The#4321" }, { kind: "name", text: "solo" }, { kind: "name", text: "Nine, Lives#9999" },
    ]);
    expect(parse('@"Hero, The#4321"')).toMatchObject([{ kind: "name", text: "Hero, The#4321" }]);
  });

  test("reports unfinished quotes without swallowing the following lines", () => {
    expect(parse('"broken, text\nfine')).toMatchObject([
      { kind: "invalid", message: "Add the closing quote." }, { kind: "name", text: "fine" },
    ]);
    expect(parse('"one" two, three')).toMatchObject([{ kind: "invalid" }, { kind: "name", text: "three" }]);
  });

  test("reads Discord mentions, including several without separators", () => {
    expect(parse(`<@${ID}> <@!${OTHER_ID}>, penelope`)).toMatchObject([
      { kind: "mention", discordUserId: ID }, { kind: "mention", discordUserId: OTHER_ID }, { kind: "name" },
    ]);
    expect(parse("<@&123>, <#456>, <@0>")).toMatchObject([{ kind: "invalid" }, { kind: "invalid" }, { kind: "invalid" }]);
  });

  test("prefers a saved handle that contains a comma over splitting it", () => {
    expect(parse("King, Of Ithaca#0001, penelope")).toMatchObject([
      { kind: "name", text: "King, Of Ithaca#0001" }, { kind: "name", text: "penelope" },
    ]);
    expect(only("King, Of Ithaca#0001")).toMatchObject({ kind: "known", basis: "alias", singer: { id: "ody" } });
  });

  test("asks when a comma handle also reads as separate known singers", () => {
    const records: Singer[] = [
      { id: "a", username: "alpha" }, { id: "b", username: "beta", aliases: ["Beta#1111"] },
      { id: "c", username: "combined", aliases: ["alpha, Beta#1111"] },
    ];
    expect(only("alpha, Beta#1111", undefined, undefined, records))
      .toEqual({ kind: "needs-reading", whole: "alpha, Beta#1111", parts: ["alpha", "Beta#1111"] });
    expect(only("alpha, Beta#1111", { as: "whole" }, undefined, records))
      .toMatchObject({ kind: "known", singer: { id: "c" } });
  });
});

describe("identity decisions", () => {
  test("strips one @, lowercases, and matches saved usernames and aliases", () => {
    expect(only("@Penelope")).toMatchObject({ kind: "known", basis: "username", singer: { id: "pen" } });
    expect(only("Nobody#1234")).toMatchObject({ kind: "known", basis: "alias", singer: { id: "ody" } });
    expect(only("new_voice")).toEqual({ kind: "new", username: "new_voice" });
  });

  test("an exact Discord ID takes precedence in digits and mention form", () => {
    expect(only(ID)).toMatchObject({ kind: "known", basis: "discord-id", singer: { id: "ody" } });
    expect(only(`<@!${ID}>`)).toMatchObject({ kind: "known", basis: "discord-id", singer: { id: "ody" } });
    const records = [...directory, { id: "num", username: ID }];
    expect(only(ID, undefined, undefined, records)).toMatchObject({ kind: "known", singer: { id: "ody" } });
  });

  test("defines a probable Discord ID as 17 to 20 digits without a leading zero", () => {
    expect(["1".repeat(16), "1".repeat(17), "1".repeat(20), "1".repeat(21), `0${"1".repeat(17)}`].map(isProbableSnowflake))
      .toEqual([false, true, true, false, false]);
  });

  test("an unmatched probable ID never becomes a numeric username by itself", () => {
    expect(only(OTHER_ID)).toEqual({ kind: "needs-username", discordUserId: OTHER_ID, probable: true, usernameMatches: [] });
    expect(only(`@${OTHER_ID}`)).toMatchObject({ kind: "needs-username" });
    expect(only(OTHER_ID, { username: "Eumaeus" })).toEqual({ kind: "new", username: "eumaeus", discordUserId: OTHER_ID });
    expect(only(OTHER_ID, { as: "username" })).toEqual({ kind: "new", username: OTHER_ID });
  });

  test("a saved numeric username that looks like an ID is still confirmed by the manager", () => {
    const records = [{ id: "num", username: OTHER_ID }];
    const resolution = only(OTHER_ID, undefined, undefined, records);
    expect(resolution).toMatchObject({ kind: "needs-username", usernameMatches: [{ id: "num" }] });
    expect(only(OTHER_ID, { singerId: "num" }, undefined, records)).toMatchObject({ kind: "known", basis: "chosen" });
    expect(only(OTHER_ID, { as: "username" }, undefined, records)).toMatchObject({ kind: "known", basis: "username" });
  });

  test("shorter numbers read as usernames, and numbers that fit neither are invalid", () => {
    expect(only("2468")).toEqual({ kind: "new", username: "2468" });
    expect(only("7")).toMatchObject({ kind: "invalid" });
    expect(only("9".repeat(40))).toMatchObject({ kind: "invalid" });
    expect(only("2468", { as: "id" })).toMatchObject({ kind: "needs-username", discordUserId: "2468" });
  });

  test("an unknown mention waits for a username and cannot be read as one", () => {
    expect(only(`<@${OTHER_ID}>`)).toMatchObject({ kind: "needs-username", probable: false });
    expect(only(`<@${OTHER_ID}>`, { as: "username" })).toMatchObject({ kind: "needs-username" });
    expect(only(`<@${OTHER_ID}>`, { username: "not a name" })).toMatchObject({ kind: "needs-username", problem: expect.any(String) });
    expect(only(`<@${OTHER_ID}>`, { username: "3".repeat(18) })).toMatchObject({ kind: "needs-username", problem: expect.any(String) });
  });

  test("a new ID for a name-only record needs the manager to pick that record", () => {
    expect(only(`<@${OTHER_ID}>`, { username: "penelope" }))
      .toMatchObject({ kind: "needs-record", candidates: [{ id: "pen" }], discordUserId: OTHER_ID });
    expect(only(`<@${OTHER_ID}>`, { username: "penelope", singerId: "pen" }))
      .toMatchObject({ kind: "known", basis: "chosen", singer: { id: "pen" } });
    expect(only(`<@${OTHER_ID}>`, { username: "penelope", singerId: "ody" })).toMatchObject({ kind: "needs-record" });
  });

  test("a shared alias lists every candidate and never guesses", () => {
    expect(only("shared_alias")).toMatchObject({ kind: "needs-record", candidates: [{ id: "tel" }, { id: "arg" }] });
    expect(only("shared_alias", { singerId: "arg" })).toMatchObject({ kind: "known", singer: { id: "arg" } });
  });

  test("explains invalid names and unknown legacy handles", () => {
    expect(only("two words")).toMatchObject({ kind: "invalid" });
    expect(only("Stranger#0042")).toMatchObject({ kind: "invalid", message: expect.stringContaining("current Discord username") });
  });

  test("honours the separate Discord ID field of single entry", () => {
    expect(only("eumaeus", undefined, OTHER_ID)).toEqual({ kind: "new", username: "eumaeus", discordUserId: OTHER_ID });
    expect(only("2468", undefined, OTHER_ID)).toEqual({ kind: "new", username: "2468", discordUserId: OTHER_ID });
    expect(only("eumaeus", undefined, "12x")).toMatchObject({ kind: "invalid" });
    expect(only(`<@${ID}>`, undefined, OTHER_ID)).toMatchObject({ kind: "invalid" });
    expect(only(ID, undefined, OTHER_ID)).toMatchObject({ kind: "invalid" });
  });
});

describe("planning one addition", () => {
  test("marks session duplicates across all three places and repeats within the input", () => {
    let snapshot = snapshotWith();
    snapshot = addToSession(snapshot, [], ["ody", "pen", "tel"].map((singerId) => ({ entryId: `entry-${singerId}`, singerId }))).change!.snapshot;
    snapshot = updateQueue(snapshot, [], { type: "hold", entryId: "entry-tel" }).change!.snapshot;
    const rows = plan(`${ID}, penelope, telemachus, argos, @ARGOS, fresh, fresh`, snapshot);
    expect(statuses(rows)).toEqual(["duplicate", "duplicate", "duplicate", "ready", "duplicate", "ready", "duplicate"]);
    expect(rows.flatMap((row) => row.status === "duplicate" ? [row.reason] : []))
      .toEqual(["Now Playing", "In queue", "On hold", "Repeats an earlier entry", "Repeats an earlier entry"]);
  });

  test("detects one account named twice by ID and by username", () => {
    expect(statuses(plan(`<@${ID}>, odysseus, Nobody#1234`))).toEqual(["ready", "duplicate", "duplicate"]);
  });

  test("keeps distinct accounts that share a username and blocks an unclear second spelling", () => {
    const rows = plan(`<@${ID}>, <@${OTHER_ID}>`, snapshotWith([]),
      { [`<@${ID}>`]: { username: "twin" }, [`<@${OTHER_ID}>`]: { username: "twin" } });
    expect(statuses(rows)).toEqual(["ready", "ready"]);
    const unclear = plan(`twin, <@${OTHER_ID}>`, snapshotWith([]), { [`<@${OTHER_ID}>`]: { username: "twin" } });
    expect(unclear.map((row) => row.status === "duplicate" ? row.reason : row.status))
      .toEqual(["ready", "Conflicts with an earlier entry"]);
  });

  test("planning changes nothing, and ready entries commit in order as one undo step", () => {
    const snapshot = snapshotWith();
    const before = JSON.stringify(snapshot);
    const rows = plan(`zeta, <@${OTHER_ID}>, odysseus, bad name, alpha`, snapshot);
    expect(JSON.stringify(snapshot)).toBe(before);
    expect(statuses(rows)).toEqual(["ready", "attention", "ready", "attention", "ready"]);

    let count = 0;
    const inputs = rows.flatMap((row) => row.status === "ready" ? [toAddSinger(row.addition, () => `real-${count += 1}`)] : []);
    const added = addToSession(snapshot, [], inputs).change!;
    const names = (current: Snapshot) => current.session.queue.active.map(({ singerId }) =>
      current.durable.directory.find(({ id }) => id === singerId)?.username);
    expect(names(added.snapshot)).toEqual(["zeta", "odysseus", "alpha"]);
    expect(added.history).toHaveLength(1);
    expect(updateQueue(added.snapshot, added.history, { type: "undo" }).change?.snapshot.session.queue.active).toEqual([]);

    // The entry resolved later joins the bottom without returning to its original place.
    const later = plan(`<@${OTHER_ID}>`, added.snapshot, { [`<@${OTHER_ID}>`]: { username: "eumaeus" } });
    const [row] = later;
    if (row?.status !== "ready") throw new Error("The resolved entry was not ready");
    const appended = addToSession(added.snapshot, added.history, [toAddSinger(row.addition, () => `later-${count += 1}`)]).change!;
    expect(names(appended.snapshot)).toEqual(["zeta", "odysseus", "alpha", "eumaeus"]);
  });

  test("remaining entries re-read the same way after ready ones leave the input", () => {
    const input = `"King, Of Ithaca#0001", <@${OTHER_ID}>, "broken\nbad name\nStranger#0042`;
    const first = parse(input);
    expect(parse(first.map(({ raw }) => raw).join("\n"))).toEqual(first);
  });
});

describe("suggestions", () => {
  test("ranks the exact ID, then usernames, and explains other matches", () => {
    expect(suggestSingers(directory, ID)).toMatchObject([{ singer: { id: "ody" }, matched: { by: "id" } }]);
    expect(suggestSingers(directory, "@PEN")).toEqual([{ singer: directory[1] }]);
    expect(suggestSingers(directory, "nobo")).toMatchObject([{ singer: { id: "ody" }, matched: { by: "alias", value: "Nobody#1234" } }]);
    expect(suggestSingers(directory, "the cap")).toMatchObject([{ singer: { id: "ody" }, matched: { by: "nickname" } }]);
    expect(suggestSingers(directory, "shared")).toHaveLength(2);
  });

  test("stays quiet for empty or multiple entries and respects the limit", () => {
    expect(suggestSingers(directory, " ")).toEqual([]);
    expect(suggestSingers(directory, "pen, tel")).toEqual([]);
    const many = Array.from({ length: 20 }, (_, index) => ({ id: `${index}`, username: `voice_${index}` }));
    expect(suggestSingers(many, "voice")).toHaveLength(8);
  });

  test("a nickname alone never resolves an entry", () => {
    expect(only("captain")).toEqual({ kind: "new", username: "captain" });
  });
});
