/** Pure decisions added by the Handoff 01.1 refinements. */
import { describe, expect, test } from "vitest";
import { editValues, matchSummary, sameValues, visibleRecords } from "./directory-view";
import { DEFAULT_TEMPLATE, renderDiscordExport, renderDraftExport, splitExportNotes, WHEEL_URL_MISSING } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";
import { returnTarget } from "./queue-feedback";
import { sessionSummary } from "./session-place";
import { parseSingerInput, planAdditions, singleTarget } from "./singer-input";

const directory: readonly Singer[] = [
  { id: "a", username: "alpha", nickname: "Ace", aliases: ["Alpha#0001"] },
  { id: "b", username: "bravo", discordUserId: "223456789012345678" },
  { id: "c", username: "charlie" },
  { id: "d", username: "brisket" },
];

/** alpha is Now Playing, bravo is waiting, charlie is on hold. */
function session(): Snapshot {
  const base = emptySnapshot();
  return {
    ...base,
    durable: { ...base.durable, directory },
    session: { ...base.session, queue: {
      active: [{ id: "ea", singerId: "a" }, { id: "eb", singerId: "b" }], held: [{ id: "ec", singerId: "c" }],
    } },
  };
}

describe("wheel link advisory (R-04, R-24)", () => {
  test("is the only note treated as information", () => {
    const notes = splitExportNotes([WHEEL_URL_MISSING, "The saved wheel URL is invalid. The link is omitted."]);
    expect(notes).toEqual({ wheelLinkOmitted: true, warnings: ["The saved wheel URL is invalid. The link is omitted."] });
  });

  test("is no longer raised: with nothing saved the link is the Rhapsode wheel, and a saved address that cannot be a link still warns", () => {
    const message = renderDiscordExport(session());
    expect(message.warnings).toEqual([]);
    expect(message.text).toContain("# Now Playing: @alpha");
    expect(message.text).toContain("](<https://soulthebard.github.io/Rhapsode/wheel/>)");
    const base = session();
    const broken = renderDiscordExport({ ...base, durable: { ...base.durable, settings: { ...base.durable.settings, externalWheelUrl: "ftp://x" } } });
    expect(broken.warnings).toEqual(["The saved wheel URL is invalid. The link is omitted."]);
    expect(broken.text).not.toContain("randomized wheel");
  });
});

describe("draft preview (R-26)", () => {
  test("renders unsaved Markdown with the current queue without changing anything", () => {
    const saved = session();
    const before = JSON.stringify(saved);
    const draft = renderDraftExport(saved, "Turn: {{current}}\nAfter: {{next}}");
    // Bravo has a Discord ID, so Next in Line is a mention, and Alpha has none, so it is a plain username.
    expect(draft.text).toBe("Turn: @alpha\nAfter: <@223456789012345678>");
    expect(JSON.stringify(saved)).toBe(before);
    expect(renderDiscordExport(saved).text).toBe(renderDiscordExport(session()).text);
  });

  test("matches the saved announcement when nothing was edited, and reports unknown fields", () => {
    expect(renderDraftExport(session(), DEFAULT_TEMPLATE.markdown)).toEqual(renderDiscordExport(session()));
    expect(renderDraftExport(session(), "{{nope}}").warnings).toContain("Unknown template fields will be copied verbatim.");
  });
});

describe("single entry target (R-16)", () => {
  const literal = (text: string) => planAdditions(session(), parseSingerInput(text, directory).map((token) => ({ token })))[0];
  const aim = (text: string, highlighted?: Singer) => singleTarget(session(), highlighted, literal(text));

  test("with nothing highlighted, a partial name is the literal new identity, not a suggestion", () => {
    expect(aim("br")).toEqual({ kind: "open", highlighted: undefined });
    expect(literal("br")?.status).toBe("ready");
  });

  test("a highlighted queued singer has nothing to add, whatever was typed", () => {
    expect(aim("br", directory[1])).toMatchObject({ kind: "present", name: "bravo", highlighted: true,
      place: { where: "waiting", position: 1 } });
  });

  test("typing the exact name of someone in the session has nothing to add", () => {
    expect(aim("alpha")).toMatchObject({ kind: "present", name: "alpha", highlighted: false, place: { where: "current" } });
    expect(aim("223456789012345678")).toMatchObject({ kind: "present", name: "bravo" });
  });

  test("a held singer leads to the return path", () => {
    expect(aim("ch", directory[2])).toMatchObject({ kind: "held", entryId: "ec", highlighted: true });
    expect(aim("charlie")).toMatchObject({ kind: "held", entryId: "ec", highlighted: false });
  });

  test("a saved singer outside the session can be added", () => {
    expect(aim("bri", directory[3])).toEqual({ kind: "open", highlighted: "brisket" });
    expect(aim("brisket")).toEqual({ kind: "open", highlighted: undefined });
  });
});

describe("returning to the waiting list (R-13)", () => {
  test("goes back to the row that was left", () => {
    expect(returnTarget(["a", "b", "c"], "b", 1)).toBe(1);
    expect(returnTarget(["x", "a", "b"], "b", 1)).toBe(2);
  });

  test("picks the surviving position when that singer is no longer waiting", () => {
    expect(returnTarget(["a", "c"], "b", 1)).toBe(1);
    expect(returnTarget(["a"], "b", 5)).toBe(0);
    expect(returnTarget([], "b", 1)).toBeUndefined();
  });
});

describe("session summaries (R-30)", () => {
  test("counts Now Playing apart from the waiting list", () => {
    expect(sessionSummary(session())).toEqual({ current: "alpha", waiting: 1, held: 1 });
    expect(sessionSummary(emptySnapshot())).toEqual({ current: undefined, waiting: 0, held: 0 });
  });
});

describe("directory list (R-38, R-39)", () => {
  test("keeps the existing username, alias, and ID search, which does not include nicknames", () => {
    const ids = (query: string) => visibleRecords(directory, query, undefined).shown.map(({ id }) => id);
    expect(ids("br")).toEqual(["b", "d"]);
    expect(ids("Alpha#0001")).toEqual(["a"]);
    expect(ids("2234")).toEqual(["b"]);
    expect(ids("Ace")).toEqual([]);
    expect(ids("  ")).toEqual(["a", "b", "c", "d"]);
  });

  test("keeps the open record listed without counting it as a match", () => {
    expect(visibleRecords(directory, "br", "a")).toMatchObject({ matches: 2, shown: [directory[0], directory[1], directory[3]] });
  });

  test("states how many records are listed", () => {
    expect(matchSummary(4, 4, "")).toBe("4 singers");
    expect(matchSummary(1, 4, "al")).toBe("1 of 4 singers matches");
    expect(matchSummary(0, 4, "zz")).toBe("0 of 4 singers match");
    expect(matchSummary(1, 1, "")).toBe("1 singer");
    expect(matchSummary(0, 0, "")).toBe("");
  });

  test("detects unsaved edits field by field", () => {
    const base = editValues(directory[0] as Singer);
    // The chosen display name is part of the form now. This singer shows the username, so it starts empty.
    expect(base).toEqual({ username: "alpha", discordId: "", nickname: "Ace", aliases: "Alpha#0001", displayAlias: "" });
    expect(sameValues(base, { ...base })).toBe(true);
    for (const field of ["username", "discordId", "nickname", "aliases", "displayAlias"] as const) {
      expect(sameValues(base, { ...base, [field]: `${base[field]}x` })).toBe(false);
    }
  });
});
