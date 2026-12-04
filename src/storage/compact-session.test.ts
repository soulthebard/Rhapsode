import { describe, expect, test } from "vitest";
import { applyHandoff, createHandoff } from "../domain/handoff";
import type { SessionHandoff } from "../domain/handoff";
import { defaultTheme, emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { COMPACT_FORMAT, fromCompact, toCompact } from "./compact-session";
import {
  decodeHandoff, decodeSessionFile, decodeSessionFragment, encodeSessionFile, encodeSessionLink,
  LINK_VALUE_LIMIT, SESSION_BYTE_LIMIT, SESSION_SINGER_LIMIT, sessionFragment,
} from "./session-handoff";
import { FULL_SESSION, LEGACY_FILE_TEXT, LEGACY_LINK_VALUE } from "./session-link-fixtures";
import { BENCHMARK_SAMPLES, sampleSession, seededRandom } from "./session-link-samples";
import { packFragment } from "./url-fragment";

const PAGE = "https://manager.example/Rhapsode/";

const valueOf = (link: string | undefined): string => {
  const value = sessionFragment(new URL(link ?? "https://x.example/").hash);
  if (value === undefined) throw new Error("Not a session link");
  return value;
};
const roundTrip = async (handoff: SessionHandoff, encoding: "1" | "2" = "2") =>
  decodeSessionFragment(valueOf(await encodeSessionLink(PAGE, handoff, encoding)));
const compactRoundTrip = (handoff: SessionHandoff) => decodeHandoff(fromCompact(toCompact(handoff)));

describe("compact session format", () => {
  test("holds every field of a full session: marks, return positions, IDs, guests, a Group cast, history and the catalog", () => {
    expect(compactRoundTrip(FULL_SESSION)).toEqual(FULL_SESSION);
  });

  test("is positional JSON with no key names, led by its format number", () => {
    const text = toCompact(FULL_SESSION);
    const data: unknown = JSON.parse(text);
    expect(Array.isArray(data) && data[0]).toBe(COMPACT_FORMAT);
    for (const key of ["username", "discordUserId", "finalTurn", "heldFrom", "singers", "characterId", "performedSongIds"]) {
      expect(text).not.toContain(key);
    }
    expect(text.length).toBeLessThan(JSON.stringify(FULL_SESSION).length / 2);
  });

  test("a default row is written as its username alone and an absent ID, mark and position are not spelled out", () => {
    const rows = (JSON.parse(toCompact(FULL_SESSION)) as unknown[][])[2];
    expect(rows).toEqual([["ember.harp", "812345678901234567", 1], ["quill_9"], ["tide.wright", "723456789012345678"]]);
  });

  test("an empty session and a queue-only session round-trip", () => {
    const empty = sampleSession({ seed: 1, singers: 0 });
    expect(compactRoundTrip(empty)).toEqual(empty);
    const queued = sampleSession({ seed: 2, singers: 3, held: 0, withId: 0 });
    expect(compactRoundTrip(queued)).toEqual(queued);
  });

  test("a Solo performance with no cast round-trips as Solo", () => {
    const solo: SessionHandoff = {
      ...FULL_SESSION,
      performance: { mode: "solo", songId: "epic:song:monster", cast: [], customRoles: [] },
    };
    expect(compactRoundTrip(solo)).toEqual(solo);
  });
});

describe("links in each encoding", () => {
  test("a new link uses encoding 2, and it opens to exactly the session that was shared", async () => {
    const link = await encodeSessionLink(PAGE, FULL_SESSION);
    expect(valueOf(link).startsWith("2.")).toBe(true);
    expect(await decodeSessionFragment(valueOf(link))).toEqual(FULL_SESSION);
  });

  test("encoding 1 can still be made and opens to the same session", async () => {
    const link = await encodeSessionLink(PAGE, FULL_SESSION, "1");
    expect(valueOf(link).startsWith("1.")).toBe(true);
    expect(await decodeSessionFragment(valueOf(link))).toEqual(FULL_SESSION);
  });

  test("a link made by the version before this change, kept as a fixed value, opens to the same session", async () => {
    expect(await decodeSessionFragment(LEGACY_LINK_VALUE)).toEqual(FULL_SESSION);
  });

  test("a session file made by the version before this change opens to the same session, and a new file is unchanged", () => {
    expect(decodeSessionFile(LEGACY_FILE_TEXT)).toEqual(FULL_SESSION);
    expect(encodeSessionFile(FULL_SESSION)).toBe(LEGACY_FILE_TEXT);
  });

  test("a version 1 session file still opens", () => {
    const version1 = JSON.stringify({ format: "rhapsode-session", version: 1, createdAt: FULL_SESSION.createdAt, queue: { active: [{ username: "old_one" }], held: [] } });
    expect(decodeSessionFile(version1).queue.active).toEqual([{ username: "old_one" }]);
  });

  test("the compact link is shorter than the encoding 1 link of the same session", async () => {
    const compact = valueOf(await encodeSessionLink(PAGE, FULL_SESSION)).length;
    const earlier = valueOf(await encodeSessionLink(PAGE, FULL_SESSION, "1")).length;
    expect(compact).toBeLessThan(earlier);
  });
});

describe("varied fictional sessions", () => {
  const cases = Array.from({ length: 36 }, (_, index) => ({
    name: `seed ${index}`,
    options: {
      seed: 1000 + index * 7919, singers: 1 + ((index * 13) % 70), held: (index * 5) % 9,
      guests: index % 4, withId: [0, 0.3, 0.8, 1][index % 4] ?? 0.8, group: index % 3 !== 0, performed: (index * 3) % 15, custom: index % 2 === 0,
    },
  }));

  test.each(cases)("$name round-trips through both encodings to the same session", async ({ options }) => {
    const handoff = sampleSession(options);
    expect(decodeHandoff(handoff)).toEqual(handoff);
    expect(compactRoundTrip(handoff)).toEqual(handoff);
    expect(await roundTrip(handoff, "2")).toEqual(handoff);
    expect(await roundTrip(handoff, "1")).toEqual(handoff);
  });

  test("the generated usernames and IDs are varied, valid and reproducible", () => {
    const first = sampleSession({ seed: 77, singers: 40 });
    expect(sampleSession({ seed: 77, singers: 40 })).toEqual(first);
    expect(sampleSession({ seed: 78, singers: 40 })).not.toEqual(first);
    const names = [...first.queue.active, ...first.queue.held].map(({ username }) => username);
    expect(new Set(names).size).toBe(40);
    expect(new Set(names.map((name) => name.length)).size).toBeGreaterThan(5);
    expect(names.every((name) => /^[a-z0-9_.]{2,32}$/.test(name) && !name.includes(".."))).toBe(true);
  });

  test("the benchmark sessions are valid, and each link of them that fits opens to the same session", async () => {
    for (const { options } of BENCHMARK_SAMPLES) {
      const handoff = sampleSession(options);
      expect(decodeHandoff(handoff)).toEqual(handoff);
      const link = await encodeSessionLink(PAGE, handoff);
      if (link) expect(await decodeSessionFragment(valueOf(link))).toEqual(handoff);
    }
  });

  test("500 singers is the limit: the compact text round-trips at 500 and 501 is refused", () => {
    const limit = sampleSession({ seed: 5, singers: SESSION_SINGER_LIMIT, held: 100 });
    expect(compactRoundTrip(limit)).toEqual(limit);
    const over = sampleSession({ seed: 5, singers: SESSION_SINGER_LIMIT + 1, held: 100 });
    expect(() => decodeHandoff(fromCompact(toCompact({ ...limit, guests: [{ username: "one_more" }] })))).toThrow(/up to 500/);
    expect(() => decodeHandoff(over)).toThrow(/up to 500/);
  });

  test("a session too long for a link gets no link, and the session file still carries it", async () => {
    // 2,500 unpredictable song IDs do not compress below the 16,000 character link limit, and are within 128 KiB.
    const random = seededRandom(9);
    const history = Array.from({ length: 2500 }, () => `song-${random().toString(36).slice(2)}${random().toString(36).slice(2)}`);
    const big: SessionHandoff = { ...sampleSession({ seed: 9, singers: SESSION_SINGER_LIMIT, withId: 1 }), performedSongIds: history };
    expect(await encodeSessionLink(PAGE, big)).toBeUndefined();
    expect(await encodeSessionLink(PAGE, big, "1")).toBeUndefined();
    expect(decodeSessionFile(encodeSessionFile(big))).toEqual(big);
  });

  test("a 500-singer session whose link is within the limit round-trips in the compact encoding", async () => {
    const full = sampleSession({ seed: 9, singers: SESSION_SINGER_LIMIT, withId: 1 });
    const link = await encodeSessionLink(PAGE, full);
    expect(link).toBeDefined();
    expect(valueOf(link).length).toBeLessThanOrEqual(LINK_VALUE_LIMIT);
    expect(await decodeSessionFragment(valueOf(link))).toEqual(full);
  });
});

/** Parsed compact text, changed by `edit`, and written again. */
function mutated(edit: (data: any[]) => void): string {
  const data = JSON.parse(toCompact(FULL_SESSION)) as any[];
  edit(data);
  return JSON.stringify(data);
}
const read = (text: string) => decodeHandoff(fromCompact(text));

describe("malformed compact payloads", () => {
  const SHAPE = /not valid|invalid|unsupported|newer|more than once|up to 500|JSON/;

  const broken: readonly (readonly [string, string])[] = [
    ["text that is not JSON", "{"],
    ["an empty string", ""],
    ["a JSON object", "{}"],
    ["null", "null"],
    ["a number", "7"],
    ["an empty array", "[]"],
    ["an array that is too short", mutated((d) => { d.length = 7; })],
    ["an array with an extra element", mutated((d) => { d.push(0); })],
    ["a string format number", mutated((d) => { d[0] = "1"; })],
    ["a creation time with a fraction", mutated((d) => { d[1] = 1.5; })],
    ["a creation time that is text", mutated((d) => { d[1] = "now"; })],
    ["a creation time outside the date range", mutated((d) => { d[1] = 9e15; })],
    ["a null creation time", mutated((d) => { d[1] = null; })],
    ["an active list that is an object", mutated((d) => { d[2] = {}; })],
    ["an empty active row", mutated((d) => { d[2][0] = []; })],
    ["a row that is not an array", mutated((d) => { d[2][0] = "ember.harp"; })],
    ["a numeric username", mutated((d) => { d[2][1] = [5]; })],
    ["a numeric Discord ID", mutated((d) => { d[2][2] = ["tide.wright", 7234567890123]; })],
    ["a removal mark of 2", mutated((d) => { d[2][0][2] = 2; })],
    ["a boolean removal mark", mutated((d) => { d[2][0][2] = true; })],
    ["an active row with a return position", mutated((d) => { d[2][0] = ["ember.harp", 0, 0, 3]; })],
    ["a held row with five entries", mutated((d) => { d[3][0] = ["moss_fox", 0, 0, 2, 9]; })],
    ["a return position of zero or less in a held row with an ID", mutated((d) => { d[3][1][3] = -1; })],
    ["a fractional return position", mutated((d) => { d[3][0][3] = 1.5; })],
    ["a guest with a removal mark", mutated((d) => { d[4][0] = ["visiting.bard", 0, 1]; })],
    ["an upper-case username", mutated((d) => { d[2][1] = ["Quill_9"]; })],
    ["a username with a space", mutated((d) => { d[2][1] = ["quill 9"]; })],
    ["a username with two dots", mutated((d) => { d[2][1] = ["quill..9"]; })],
    ["a username that is too short", mutated((d) => { d[2][1] = ["q"]; })],
    ["a Discord ID with letters", mutated((d) => { d[2][0][1] = "81234567890123456x"; })],
    ["a Discord ID with a leading zero", mutated((d) => { d[2][0][1] = "0812345678901234"; })],
    ["a Discord ID that is too long", mutated((d) => { d[2][0][1] = "1".repeat(21); })],
    ["two rows with one username", mutated((d) => { d[2][1] = ["ember.harp"]; })],
    ["two rows with one Discord ID", mutated((d) => { d[2][2][1] = "812345678901234567"; })],
    ["a performance that is not an array", mutated((d) => { d[5] = {}; })],
    ["a performance with three parts", mutated((d) => { d[5] = [1, "custom-song-1", []]; })],
    ["a performance mode of 3", mutated((d) => { d[5][0] = 3; })],
    ["a performance mode that is text", mutated((d) => { d[5][0] = "group"; })],
    ["an empty song ID", mutated((d) => { d[5][1] = ""; })],
    ["a cast singer beyond the rows", mutated((d) => { d[5][2][0][1] = [0, 99]; })],
    ["a negative cast singer", mutated((d) => { d[5][2][0][1] = [-1]; })],
    ["a fractional cast singer", mutated((d) => { d[5][2][0][1] = [0.5]; })],
    ["a singer assigned to one role twice", mutated((d) => { d[5][2][0][1] = [0, 0]; })],
    ["a role listed twice", mutated((d) => { d[5][2][1][0] = "role-hero"; })],
    ["a cast role with one part", mutated((d) => { d[5][2][0] = ["role-hero"]; })],
    ["a performance-specific role with a long name", mutated((d) => { d[5][3][0][1] = "x".repeat(61); })],
    ["a history entry that is a number", mutated((d) => { d[6][0] = 5; })],
    ["a history that is not an array", mutated((d) => { d[6] = "monster"; })],
    ["a catalog of 1", mutated((d) => { d[7] = 1; })],
    ["a catalog with three lists", mutated((d) => { d[7].length = 3; })],
    ["a section with an official flag of 2", mutated((d) => { d[7][1][0][4] = 2; })],
    ["a song record with too few parts", mutated((d) => { d[7][3][0].length = 5; })],
    ["a song whose role list is not an array", mutated((d) => { d[7][3][0][6] = "role-hero"; })],
    ["a song with a fractional track", mutated((d) => { d[7][3][0][5] = 1.5; })],
  ];

  test.each(broken)("%s is refused with a message, and nothing is returned", (_name, text) => {
    expect(() => read(text)).toThrow(SHAPE);
  });

  test("a newer compact format number is refused with a message that names the version problem", () => {
    expect(() => fromCompact(mutated((d) => { d[0] = 3; }))).toThrow(/newer sharing format/);
    expect(() => fromCompact(mutated((d) => { d[0] = 0; }))).toThrow(/newer sharing format/);
  });

  test("a failure never repeats the payload it was given", () => {
    for (const [, text] of broken) {
      try {
        read(text);
      } catch (error) {
        expect(String(error)).not.toContain("812345678901234567");
      }
    }
  });

  test("more rows than the list limit are refused before the singer rules run", () => {
    const rows = Array.from({ length: 1001 }, (_, index) => [`user_${index}`]);
    expect(() => fromCompact(mutated((d) => { d[2] = rows; }))).toThrow(/not valid/);
    expect(() => read(mutated((d) => { d[2] = rows.slice(0, 501); d[3] = []; d[4] = []; d[5] = 0; }))).toThrow(/up to 500/);
  });

  test("a catalog with more records than the limit is refused", () => {
    const songs = Array.from({ length: 10_001 }, (_, index) => [`s${index}`, "epic", "saga-fan", "t", 0, 0, []]);
    expect(() => fromCompact(mutated((d) => { d[7][3] = songs; }))).toThrow(/not valid/);
  });

  test("a catalog whose song points at a section or a role that does not exist is refused", () => {
    expect(() => read(mutated((d) => { d[7][1] = []; }))).toThrow(/catalog is invalid/);
    expect(() => read(mutated((d) => { d[7][2] = []; }))).toThrow(/catalog is invalid/);
  });
});

describe("malformed and hostile links", () => {
  const good = async () => valueOf(await encodeSessionLink(PAGE, FULL_SESSION));

  test("a truncated link is refused as damaged", async () => {
    const value = await good();
    await expect(decodeSessionFragment(value.slice(0, value.length - 6))).rejects.toThrow(/damaged|incomplete/);
    await expect(decodeSessionFragment(value.slice(0, 12))).rejects.toThrow();
  });

  test("a link with one changed character inside the data is refused by the compression checksum", async () => {
    const value = await good();
    const at = Math.floor(value.length / 2);
    const swapped = value[at] === "A" ? "B" : "A";
    await expect(decodeSessionFragment(value.slice(0, at) + swapped + value.slice(at + 1))).rejects.toThrow();
  });

  test("characters outside base64url, an empty payload and a missing separator are refused", async () => {
    for (const value of ["2.", "2", "2.abc+def", "2.ab cd", "2.abc/def=", "", ".", "2.A"]) await expect(decodeSessionFragment(value)).rejects.toThrow();
  });

  test("unknown encodings are refused with the compatibility message, including a future one", async () => {
    const value = await good();
    for (const encoding of ["0", "3", "9", "22", "02", "x"]) {
      await expect(decodeSessionFragment(`${encoding}${value.slice(1)}`)).rejects.toThrow(/encoding is unsupported/);
    }
  });

  test("an encoding label that does not match the text is refused, in both directions", async () => {
    const compactText = toCompact(FULL_SESSION);
    const fileText = encodeSessionFile(FULL_SESSION);
    const asTwo = (await packFragment("session", fileText, "2")).slice("#session=".length);
    const asOne = (await packFragment("session", compactText, "1")).slice("#session=".length);
    await expect(decodeSessionFragment(asTwo)).rejects.toThrow(/not valid/);
    await expect(decodeSessionFragment(asOne)).rejects.toThrow(/not a Rhapsode session/);
  });

  test("a link whose payload is longer than the link limit is refused before it is decoded", async () => {
    await expect(decodeSessionFragment(`2.${"A".repeat(LINK_VALUE_LIMIT)}`)).rejects.toThrow(/longer than Rhapsode accepts/);
  });

  test("a small link that expands beyond 128 KiB is refused while it expands, not afterwards", async () => {
    const bomb = (await packFragment("session", `[1,${"0,".repeat(SESSION_BYTE_LIMIT)}0]`, "2")).slice("#session=".length);
    expect(bomb.length).toBeLessThan(LINK_VALUE_LIMIT);
    await expect(decodeSessionFragment(bomb)).rejects.toThrow(/beyond the supported size/);
  });

  test("a payload that inflates to invalid UTF-8 is refused", async () => {
    const value = (await packFragment("session", "�", "2")).slice("#session=".length);
    await expect(decodeSessionFragment(value)).rejects.toThrow(/not valid/);
  });
});

describe("saved data and local preferences", () => {
  const receiver = (): Snapshot => {
    const snapshot = emptySnapshot();
    return {
      ...snapshot,
      durable: {
        ...snapshot.durable,
        directory: [
          { id: "local-ember", username: "ember.harp", discordUserId: "812345678901234567", aliases: ["Ember the Bard", "Em"], displayAlias: "Ember the Bard", nickname: "Em" },
          { id: "local-other", username: "unrelated_one", discordUserId: "111111111111111111" },
        ],
        settings: { ...snapshot.durable.settings, wheelSound: true, theme: defaultTheme() },
      },
    };
  };
  const counter = () => { let n = 0; return () => `new-${n++}`; };
  const imported = (handoff: SessionHandoff) => {
    const result = applyHandoff(receiver(), handoff, {}, counter());
    if (result.kind !== "ready") throw new Error(`Blocked: ${result.kind}`);
    return result.change.snapshot;
  };

  test("importing a compact link gives the same workspace as importing the session file", async () => {
    const fromLink = imported(await roundTrip(FULL_SESSION, "2"));
    expect(fromLink).toEqual(imported(decodeSessionFile(encodeSessionFile(FULL_SESSION))));
    expect(fromLink).toEqual(imported(await decodeSessionFragment(LEGACY_LINK_VALUE)));
  });

  test("importing keeps the receiver's directory records, aliases, preferred name, templates and settings", async () => {
    const before = receiver();
    const after = imported(await roundTrip(FULL_SESSION, "2"));
    expect(after.durable.directory.find(({ id }) => id === "local-ember")).toEqual(before.durable.directory[0]);
    expect(after.durable.directory.find(({ id }) => id === "local-other")).toEqual(before.durable.directory[1]);
    expect(after.durable.settings).toEqual(before.durable.settings);
    expect(after.durable.templates).toEqual(before.durable.templates);
    expect(after.durable.directory.length).toBe(before.durable.directory.length + 6);
  });

  test("a shared session carries no alias or preferred name: they stay local directory preferences", () => {
    const base = receiver();
    const snapshot: Snapshot = {
      ...base,
      session: { ...base.session, queue: { active: [{ id: "q1", singerId: "local-ember" }, { id: "q2", singerId: "local-other" }], held: [] } },
    };
    const handoff = createHandoff(snapshot, new Date("2026-12-01T10:00:00.000Z"));
    for (const text of [JSON.stringify(handoff), toCompact(handoff), encodeSessionFile(handoff)]) {
      expect(text).not.toContain("Ember the Bard");
      expect(text).not.toContain("displayAlias");
      expect(text).not.toContain("aliases");
      expect(text).toContain("ember.harp");
    }
    expect(handoff.queue.active).toEqual([{ username: "ember.harp", discordUserId: "812345678901234567" }, { username: "unrelated_one", discordUserId: "111111111111111111" }]);
  });

  test("a shared row that matches a singer with a preferred name leaves that preference as it was, and a new singer gets none", async () => {
    const after = imported(await roundTrip(FULL_SESSION, "2"));
    const matched = after.durable.directory.find(({ username }) => username === "ember.harp");
    expect(matched?.displayAlias).toBe("Ember the Bard");
    const added = after.durable.directory.filter(({ id }) => id.startsWith("new-"));
    expect(added.length).toBe(6);
    expect(added.every((singer) => singer.displayAlias === undefined && singer.aliases === undefined)).toBe(true);
  });
});
