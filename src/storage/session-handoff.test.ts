import "fake-indexeddb/auto";
import { describe, expect, test, vi } from "vitest";
import { copyText } from "../clipboard";
import { applyHandoff, createHandoff } from "../domain/handoff";
import type { SessionHandoff, SharedSinger } from "../domain/handoff";
import { emptyCatalog, emptySnapshot } from "../domain/model";
import { addToSession, updateQueue } from "../domain/session-actions";
import type { SessionResult } from "../domain/session-actions";
import { readSnapshot, StorageConflict, writeSnapshot } from "./indexed-db";
import {
  decodeHandoff, decodeSessionFile, decodeSessionFragment, encodeSessionFile, encodeSessionLink,
  LINK_VALUE_LIMIT, SESSION_BYTE_LIMIT, SESSION_SINGER_LIMIT, sessionFragment,
} from "./session-handoff";
import { ALTERED_LINK_VALUE, FULL_SESSION, LEGACY_LINK_VALUE } from "./session-link-fixtures";
import { decodeBackup, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace, readCommitted } from "./workspace";

const ID_A = "998800112233445566";
const ID_MAX = "18446744073709551615";
const CREATED = new Date("2026-11-30T20:15:00.000Z");
const PAGE = "https://manager.example/Rhapsode/?from=test#discord-preview";

function handoffOf(active: readonly SharedSinger[], held: readonly SharedSinger[] = []): SessionHandoff {
  return {
    format: "rhapsode-session", version: 2, createdAt: CREATED.toISOString(), queue: { active, held },
    guests: [], performedSongIds: [], catalog: emptyCatalog(),
  };
}

const SAMPLE = handoffOf(
  [{ username: "zeta", discordUserId: ID_MAX }, { username: "alpha" }, { username: "mid_.name", discordUserId: ID_A }],
  [{ username: "yankee" }, { username: "bravo" }],
);

function changed(result: SessionResult) {
  if (!result.change) throw new Error(result.message);
  return result.change;
}

function sender() {
  const added = changed(addToSession(emptySnapshot(), [], ["first", "second", "third", "fourth"].map(
    (username, index) => ({
      entryId: `e${index}`, newSingerId: `s${index}`, username,
      ...(index === 0 ? { discordUserId: ID_A } : {}),
    }),
  )));
  return changed(updateQueue(added.snapshot, added.history, { type: "hold", entryId: "e3" }));
}

async function linkValue(handoff: SessionHandoff) {
  const link = await encodeSessionLink(PAGE, handoff);
  const value = link ? sessionFragment(new URL(link).hash) : undefined;
  if (value === undefined) throw new Error("No link");
  return value;
}

/** Builds a link value around arbitrary bytes, the way a hostile sender could. */
async function forged(contents: string | Uint8Array<ArrayBuffer>) {
  const stream = new Blob([contents]).stream().pipeThrough(new CompressionStream("deflate"));
  let binary = "";
  for (const byte of new Uint8Array(await new Response(stream).arrayBuffer())) binary += String.fromCharCode(byte);
  return `1.${btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

describe("session links", () => {
  test("round-trip exact order and string Discord IDs", async () => {
    expect(await decodeSessionFragment(await linkValue(SAMPLE))).toEqual(SAMPLE);
  });

  test("round-trip an empty session", async () => {
    expect(await decodeSessionFragment(await linkValue(handoffOf([])))).toEqual(handoffOf([]));
  });

  test("keep the page path, drop its query and old fragment, and use fragment-safe characters", async () => {
    const link = await encodeSessionLink(PAGE, SAMPLE);
    expect(link).toMatch(/^https:\/\/manager\.example\/Rhapsode\/#session=2\.[A-Za-z0-9_-]+$/);
    expect(link).not.toContain("zeta");
  });

  test("remove credentials embedded in the page address", async () => {
    const link = await encodeSessionLink("https://user:pass@manager.example/", SAMPLE);
    expect(link?.startsWith("https://manager.example/#session=")).toBe(true);
  });

  test("a typical session fits in a standard Discord message", async () => {
    const singers = Array.from({ length: 30 }, (_, index) => ({
      username: `singer_number_${index}`, discordUserId: String(998800112233440000n + BigInt(index) * 7919193n),
    }));
    const link = await encodeSessionLink(PAGE, handoffOf(singers));
    expect(link?.length).toBeLessThan(2000);
  });

  test("a session too long for a link still fits in a file", async () => {
    // Pseudorandom names and IDs defeat compression without nondeterminism.
    let seed = 7;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
    const letters = "abcdefghijklmnopqrstuvwxyz0123456789_";
    const singers = Array.from({ length: SESSION_SINGER_LIMIT }, (_, index) => ({
      username: Array.from({ length: 28 }, () => letters[(random() >> 16) % letters.length]).join("") + index,
      discordUserId: `9${String(random()).padStart(10, "0")}${String(random()).padStart(10, "0")}`.slice(0, 19),
    }));
    const handoff = handoffOf(singers);
    expect(await encodeSessionLink(PAGE, handoff)).toBeUndefined();
    expect(decodeSessionFile(encodeSessionFile(handoff))).toEqual(handoff);
  });

  test("only a session fragment is recognized", () => {
    expect(sessionFragment("#session=1.abc")).toBe("1.abc");
    for (const hash of ["", "#discord-preview", "#clipboard-recovery", "#wheel=1.abc", "#sessions=1.abc"]) {
      expect(sessionFragment(hash)).toBeUndefined();
    }
  });

  test.each([
    ["empty", ""],
    ["missing encoding", "abcdef"],
    ["no data", "2."],
    ["impossible base64 length", "1.abcde"],
    ["not compressed", "1.aGVsbG8gd29ybGQ"],
  ])("rejects a damaged link: %s", async (_name, value) => {
    await expect(decodeSessionFragment(value)).rejects.toThrow(/damaged or incomplete/);
  });

  const ALTERED = "This link contains a character that Rhapsode does not use in session links. " +
    "It may have been altered by autocorrect or during copying. Ask for a fresh link or a session file.";

  test("the altered fixture is a good fictional link but for one apostrophe, and is refused, not repaired", async () => {
    expect(ALTERED_LINK_VALUE.replace("'", "")).toBe(LEGACY_LINK_VALUE);
    expect(await decodeSessionFragment(LEGACY_LINK_VALUE)).toEqual(FULL_SESSION);
    await expect(decodeSessionFragment(ALTERED_LINK_VALUE)).rejects.toHaveProperty("message", ALTERED);
  });

  test.each([
    ["an apostrophe", "'"],
    ["a curly apostrophe, as an address bar writes it", "%E2%80%99"],
    ["a space, as an address bar writes it", "%20"],
    ["a line break", "\n"],
    ["base64 padding", "="],
    ["a sentence's full stop", "."],
    ["a closing bracket", ")"],
  ])("says a link was changed when it holds %s, wherever it is", async (_name, added) => {
    const value = await linkValue(SAMPLE);
    const data = value.indexOf(".") + 1;
    for (const at of [data, Math.floor(value.length / 2), value.length]) {
      await expect(decodeSessionFragment(value.slice(0, at) + added + value.slice(at)))
        .rejects.toHaveProperty("message", ALTERED);
    }
  });

  test("rejects a truncated link and one with altered data", async () => {
    const value = await linkValue(SAMPLE);
    await expect(decodeSessionFragment(value.slice(0, -12))).rejects.toThrow(/damaged or incomplete/);
    const middle = Math.floor(value.length / 2);
    const altered = value.slice(0, middle) + (value[middle] === "A" ? "B" : "A") + value.slice(middle + 1);
    await expect(decodeSessionFragment(altered)).rejects.toThrow(/damaged|JSON|session/i);
  });

  test("rejects an unknown link encoding", async () => {
    const value = await linkValue(SAMPLE);
    await expect(decodeSessionFragment(`9${value.slice(1)}`)).rejects.toThrow(/encoding is unsupported/);
  });

  test("rejects an oversized value before decompressing it", async () => {
    await expect(decodeSessionFragment(`1.${"A".repeat(LINK_VALUE_LIMIT)}`)).rejects.toThrow(/longer than/);
  });

  test("stops a small link that expands past the decoded limit", async () => {
    const bomb = await forged(" ".repeat(8 * 1024 * 1024));
    expect(bomb.length).toBeLessThan(LINK_VALUE_LIMIT);
    await expect(decodeSessionFragment(bomb)).rejects.toThrow(/expands beyond/);
  });

  test("accepts contents up to the decoded limit and rejects one byte more", async () => {
    const source = encodeSessionFile(SAMPLE);
    const padded = source + " ".repeat(SESSION_BYTE_LIMIT - source.length);
    expect(await decodeSessionFragment(await forged(padded))).toEqual(SAMPLE);
    await expect(decodeSessionFragment(await forged(`${padded} `))).rejects.toThrow(/expands beyond/);
  });

  test("rejects invalid UTF-8, invalid JSON, and unrelated JSON", async () => {
    await expect(decodeSessionFragment(await forged(new Uint8Array([0xff, 0xfe, 0x00])))).rejects.toThrow(/damaged/);
    await expect(decodeSessionFragment(await forged("{"))).rejects.toThrow(/valid JSON/);
    await expect(decodeSessionFragment(await forged("{\"hello\":1}"))).rejects.toThrow(/not a Rhapsode session/);
  });
});

describe("session validation", () => {
  const raw = () => structuredClone(SAMPLE) as unknown as Record<string, unknown>;

  test("reports an unsupported version before checking unfamiliar fields", () => {
    expect(() => decodeHandoff({ ...raw(), version: 4, songs: [] })).toThrow(/version is unsupported/);
  });

  test.each([
    ["not an object", null],
    ["an array", []],
    ["a different payload type", { ...raw(), format: "rhapsode-wheel" }],
    ["extra top-level data", { ...raw(), settings: {} }],
    ["a timer", { ...raw(), readiness: { kind: "running" } }],
    ["a missing timestamp", { ...raw(), createdAt: undefined }],
    ["a loose timestamp", { ...raw(), createdAt: "2026-11-30" }],
    ["an impossible date", { ...raw(), createdAt: "2026-02-31T00:00:00.000Z" }],
    ["a missing list", { ...raw(), queue: { active: [] } }],
    ["a non-list", { ...raw(), queue: { active: {}, held: [] } }],
  ])("rejects %s", (_name, value) => {
    expect(() => decodeHandoff(value)).toThrow();
  });

  test.each([
    ["markup", { username: "<img src=x>" }],
    ["an unnormalized username", { username: "@Alpha" }],
    ["a numeric ID", { username: "alpha", discordUserId: Number(ID_A) }],
    ["a malformed ID", { username: "alpha", discordUserId: "12ab" }],
    ["private fields", { username: "alpha", nickname: "Nick" }],
    ["a bare string", "alpha"],
  ])("rejects a singer with %s", (_name, singer) => {
    expect(() => decodeHandoff({ ...raw(), queue: { active: [singer], held: [] } })).toThrow(/invalid username or Discord ID/);
  });

  test("rejects a __proto__ field", () => {
    const source = encodeSessionFile(handoffOf([])).replace("{", "{\"__proto__\":{\"polluted\":true},");
    expect(() => decodeSessionFile(source)).toThrow(/invalid structure/);
  });

  test.each([
    ["a repeated ID", [{ username: "one", discordUserId: ID_A }], [{ username: "two", discordUserId: ID_A }]],
    ["a repeated name", [{ username: "one" }, { username: "one" }], []],
    ["a name-only entry before an ID entry", [{ username: "one" }], [{ username: "one", discordUserId: ID_A }]],
    ["a name-only entry after an ID entry", [{ username: "one", discordUserId: ID_A }], [{ username: "one" }]],
  ])("rejects %s", (_name, active, held) => {
    expect(() => decodeHandoff(handoffOf(active, held))).toThrow(/more than once/);
  });

  test("accepts a shared username when both Discord IDs differ", () => {
    const handoff = handoffOf([{ username: "twin", discordUserId: ID_A }, { username: "twin", discordUserId: ID_MAX }]);
    expect(decodeHandoff(handoff)).toEqual(handoff);
  });

  test("limits the number of singers across both lists", () => {
    const singers = Array.from({ length: SESSION_SINGER_LIMIT + 1 }, (_, index) => ({ username: `s_${index}` }));
    expect(() => decodeHandoff(handoffOf(singers.slice(2), singers.slice(1, 2)))).not.toThrow();
    expect(() => decodeHandoff(handoffOf(singers.slice(1), singers.slice(0, 1)))).toThrow(/up to 500/);
    expect(() => decodeHandoff(handoffOf(singers))).toThrow(/up to 500/);
  });
});

describe("session file fallback", () => {
  test("round-trips the same snapshot as a link", () => {
    expect(decodeSessionFile(encodeSessionFile(SAMPLE))).toEqual(SAMPLE);
  });

  test("rejects broken and oversized files", () => {
    expect(() => decodeSessionFile("{")).toThrow(/valid JSON/);
    expect(() => decodeSessionFile(" ".repeat(SESSION_BYTE_LIMIT + 1))).toThrow(/128 KiB/);
  });

  test("backups and session files direct the manager to the right control", () => {
    expect(() => decodeSessionFile(encodeBackup(emptySnapshot()))).toThrow(/Restore JSON backup/);
    expect(() => decodeBackup(encodeSessionFile(SAMPLE))).toThrow(/Import session file/);
  });
});

describe("handoff between independent workspaces", () => {
  async function workspaces() {
    const from = crypto.randomUUID();
    const to = crypto.randomUUID();
    const source = await commitWorkspace(from, undefined, sender());
    const existing = changed(addToSession(emptySnapshot(), [], [
      { entryId: "local", newSingerId: "local", username: "local_only" },
    ]));
    const recipient = await commitWorkspace(to, undefined, existing);
    const handoff = createHandoff(await readCommitted(from, source.revision), CREATED);
    const decoded = await decodeSessionFragment(await linkValue(handoff));
    return { from, to, source, recipient, decoded };
  }

  function importChange(snapshot: ReturnType<typeof emptySnapshot>, handoff: SessionHandoff) {
    const result = applyHandoff(snapshot, handoff, {}, () => crypto.randomUUID());
    if (result.kind !== "ready") throw new Error("Import was blocked");
    return result.change;
  }

  test("the recipient restores the shared order after a reload and the sender is untouched", async () => {
    const { from, to, source, recipient, decoded } = await workspaces();
    await commitWorkspace(to, recipient.revision, importChange(recipient.snapshot, decoded));
    const reloaded = await loadWorkspace(to);
    if (reloaded.kind !== "ready") throw new Error("Unreadable");
    expect(createHandoff(reloaded.snapshot, CREATED)).toEqual(createHandoff(source.snapshot, CREATED));
    expect(reloaded.snapshot.durable.directory.map(({ username }) => username)).toContain("local_only");
    expect((await loadWorkspace(from)).revision).toBe(source.revision);
  });

  test("opening and previewing a link writes nothing, so cancel leaves data intact", async () => {
    const { to, recipient } = await workspaces();
    expect(await loadWorkspace(to)).toEqual({ ...recipient, history: [] });
  });

  test("an import prepared from stale data is rejected without changing the newer save", async () => {
    const { to, recipient, decoded } = await workspaces();
    const prepared = importChange(recipient.snapshot, decoded);
    const otherTab = await commitWorkspace(to, recipient.revision, changed(addToSession(recipient.snapshot, [], [
      { entryId: "late", newSingerId: "late", username: "late_arrival" },
    ])));
    await expect(commitWorkspace(to, recipient.revision, prepared)).rejects.toBeInstanceOf(StorageConflict);
    expect((await readSnapshot(to)).revision).toBe(otherTab.revision);
    expect((await loadWorkspace(to)).kind).toBe("ready");
  });

  test("a failed write leaves the whole previous workspace, including the directory", async () => {
    const { to, recipient, decoded } = await workspaces();
    const prepared = importChange(recipient.snapshot, decoded);
    const uncloneable = { ...prepared.snapshot, extra: () => {} };
    await expect(writeSnapshot(to, recipient.revision, uncloneable)).rejects.toMatchObject({ name: "DataCloneError" });
    expect(await readSnapshot(to)).toEqual({ revision: recipient.revision, raw: recipient.snapshot });
  });

  test("sharing reads saved state and refuses when another tab has saved since", async () => {
    const { from, source } = await workspaces();
    expect(await readCommitted(from, source.revision)).toEqual(source.snapshot);
    await commitWorkspace(from, source.revision, changed(updateQueue(source.snapshot, source.history, { type: "advance" })));
    await expect(readCommitted(from, source.revision)).rejects.toBeInstanceOf(StorageConflict);
  });

  test("a never-saved workspace can share its empty session", async () => {
    expect(await readCommitted(crypto.randomUUID(), undefined)).toEqual(emptySnapshot());
  });

  test("a rejected clipboard keeps the exact link for another attempt", async () => {
    const link = await encodeSessionLink(PAGE, SAMPLE);
    if (!link) throw new Error("No link");
    const deny = vi.fn().mockRejectedValue(new DOMException("Blocked", "NotAllowedError"));
    expect(await copyText(link, deny)).toMatchObject({ kind: "failed", text: link });
    const allow = vi.fn().mockResolvedValue(undefined);
    expect(await copyText(link, allow)).toEqual({ kind: "copied" });
    expect(allow).toHaveBeenCalledWith(link);
  });
});
