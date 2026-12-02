/**
 * Recognition, correction, template conversion, and the three import modes.
 * The announcements vary in headings, decoration, and conventions, including
 * ones the recognizer is expected not to understand.
 */
import { describe, expect, test } from "vitest";
import {
  applyCorrections, carryCorrections, interpret, isOpen, NO_CORRECTIONS, planImport, previewSnapshot,
  recognizeAnnouncement, reviewChanges, suggestTemplateName,
} from "./announcement-import";
import type { ImportCorrections, ImportMode, Interpretation, MappedLine } from "./announcement-import";
import {
  editStyle, joinLines, overridesOn, restoreLines, setAccepted, setChoice, setEntryRole, setRegionRole, setSingerText,
} from "./announcement-corrections";
import { changeExport, renderDiscordExport } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Singer, Snapshot } from "./model";
import { addToSession, updateQueue } from "./session-actions";

const SPEC_EXAMPLE = [
  "🎙️ **NOW SINGING:** @marrow.lark",
  "⭐ **UP NEXT:** @tidewright",
  "",
  "─── WAITING ───",
  "• quill_ember",
  "• novaharp",
  "• brinecaller",
  "",
  "**ON HOLD**",
  "↳ harbor.hymn",
  "↳ glass_trireme",
  "",
  "React with 🎵 to join the queue!",
].join("\n");

function snapshotWith(directory: readonly Singer[] = [], queue: { active?: string[]; held?: string[] } = {}): Snapshot {
  const entry = (singerId: string) => ({ id: `e-${singerId}`, singerId });
  const base = emptySnapshot();
  return {
    ...base,
    session: { ...base.session, queue: { active: (queue.active ?? []).map(entry), held: (queue.held ?? []).map(entry) } },
    durable: { ...base.durable, directory },
  };
}

function read(source: string, snapshot = emptySnapshot(), mode: ImportMode = "both", corrections: ImportCorrections = NO_CORRECTIONS) {
  return interpret(recognizeAnnouncement(source, snapshot.durable.directory), corrections, snapshot, mode);
}

const blockers = (result: Interpretation) => result.issues.filter(isOpen).map(({ key }) => key.split("␟")[0]);
const roles = (result: Interpretation) => result.regions.filter(({ role }) => role !== "static").map((region) =>
  `${region.role}:${region.entries.map((entry) => entry.span?.token.raw ?? "(empty)").join("+")}`);
const queueNames = (result: Interpretation) => ({
  active: result.queue?.rows.filter(({ list }) => list === "active").map(({ display }) => display),
  held: result.queue?.rows.filter(({ list }) => list === "held").map(({ display }) => display),
});

/** Accepts every formatting change and static name that is offered. */
function acceptAll(source: string, snapshot: Snapshot, mode: ImportMode, corrections = NO_CORRECTIONS): ImportCorrections {
  const result = read(source, snapshot, mode, corrections);
  return { ...corrections, accepted: result.issues.filter(({ acceptable }) => acceptable).map(({ key }) => key) };
}

let counter = 0;
const newId = () => `new-${counter += 1}`;

function apply(source: string, snapshot: Snapshot, mode: ImportMode, corrections = NO_CORRECTIONS, history = [] as never[]) {
  const result = read(source, snapshot, mode, corrections);
  const plan = planImport(snapshot, history, result, mode, "Imported format", newId);
  if (plan.kind === "blocked") throw new Error(`${plan.message} ${blockers(result).join(", ")}`);
  return plan.change;
}

const usernames = (snapshot: Snapshot, list: "active" | "held") => snapshot.session.queue[list]
  .map(({ singerId }) => snapshot.durable.directory.find(({ id }) => id === singerId)?.username);

describe("recognition", () => {
  test("reads the approved example into five regions and the expected queue", () => {
    const result = read(SPEC_EXAMPLE);
    expect(roles(result)).toEqual([
      "current:@marrow.lark", "next:@tidewright",
      "waiting:quill_ember+novaharp+brinecaller", "held:harbor.hymn+glass_trireme",
    ]);
    expect(result.lines.filter(({ role }) => role === "static").map(({ text }) => text).filter(Boolean))
      .toEqual(["React with 🎵 to join the queue!"]);
    expect(queueNames(result)).toEqual({
      active: ["marrow.lark", "tidewright", "quill_ember", "novaharp", "brinecaller"],
      held: ["harbor.hymn", "glass_trireme"],
    });
    // A recognized section needs no per-singer confirmation.
    expect(blockers(read(SPEC_EXAMPLE, emptySnapshot(), "queue"))).toEqual([]);
  });

  test("is deterministic and changes no input", () => {
    const snapshot = snapshotWith([{ id: "a", username: "marrow.lark" }]);
    const before = structuredClone(snapshot);
    expect(read(SPEC_EXAMPLE, snapshot)).toEqual(read(SPEC_EXAMPLE, snapshot));
    expect(snapshot).toEqual(before);
  });

  test.each([
    ["custom emoji, mention syntax, numbering, notes, and a written empty list", [
      "<a:mic:1234567890123> Now Singing - <@100000000000000101>", "On Deck: <@!100000000000000102>", "",
      "Queue (full line up):", "1. <@100000000000000102>", "2. quill_ember (alto)", "3. 100000000000000999", "",
      "AFK / Holding: nobody",
    ], ["current:<@100000000000000101>", "next:<@!100000000000000102>",
      "waiting:<@100000000000000102>+quill_ember+100000000000000999", "held:(empty)"]],
    ["inline lists", [
      "Currently singing: bob_one", "Next: carol.two", "Then after that: dee3, eve_4, fay.5", ":pause_button: Paused: gus6",
    ], ["current:bob_one", "next:carol.two", "waiting:dee3+eve_4+fay.5", "held:gus6"]],
    ["bold, italics, and code numbering", [
      "**__Now__:** **marrow.lark**", "**Next up:** _tidewright_", "**The queue**", "`1.` **tidewright**", "`2.` **novaharp**",
    ], ["current:marrow.lark", "next:tidewright", "waiting:tidewright+novaharp"]],
    ["a heading on its own line above its singer", [
      "NOW SINGING", "@marrow.lark", "", "On hold", "- harbor.hymn",
    ], ["current:@marrow.lark", "held:harbor.hymn"]],
    ["names containing heading words stay singers", [
      "Waiting:", "- queue_king", "- on.hold.hero", "- now_and_next",
    ], ["waiting:queue_king+on.hold.hero+now_and_next"]],
  ])("reads %s", (_, lines, expected) => {
    expect(roles(read(lines.join("\n")))).toEqual(expected);
  });

  test("leaves unfamiliar headings and instructions static", () => {
    const source = [
      "🔥 Tonight at the Olive Tree 🔥", "Spotlight: @marrow.lark", "Warming up: @tidewright",
      "Thanks for coming! Ping @mods with questions.", "### React with :clown: to be put on hold!", "# HOW TO QUEUE",
      "• be respectful", "• no spam",
    ].join("\n");
    const result = read(source, emptySnapshot(), "queue");
    expect(roles(result)).toEqual([]);
    expect(blockers(result)).toEqual(["queue:empty"]);
    // Names in static text are pointed out, never assigned.
    expect(result.issues.filter(({ key }) => key.startsWith("static")).map(({ message }) => message).join(" "))
      .toContain("@marrow.lark");
  });

  test("flags a clearly intended singer line it cannot read instead of dropping it", () => {
    const result = read("Now Playing: Sea Shanty Sam\nWaiting:\n- novaharp", emptySnapshot(), "queue");
    expect(blockers(result)).toEqual(["unreadable:Now Playing: Sea Shanty Sam"]);
  });

  test("keeps long and hostile input quick", () => {
    const hostile = [`Queue:`, ...Array.from({ length: 400 }, () => `- ${"*_~|[<(:".repeat(8)}`), "x".repeat(20_000),
      `Now: ${"a,".repeat(290)}`].join("\n");
    const started = performance.now();
    read(hostile);
    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe("corrections", () => {
  const source = "Spotlight: @marrow.lark\nWarming up: @tidewright\n\nThe rest\nquill_ember\nnovaharp";
  const keys = (text: string) => `${text}␟0`;

  test("giving a line a role finds its singer and updates the result", () => {
    const corrections: ImportCorrections = { ...NO_CORRECTIONS, lines: {
      [keys("Spotlight: @marrow.lark")]: { role: "current" },
      [keys("Warming up: @tidewright")]: { role: "next" },
      [keys("The rest")]: { role: "waiting", group: "mine" },
      [keys("quill_ember")]: { role: "waiting", group: "mine" },
      [keys("novaharp")]: { role: "waiting", group: "mine" },
    } };
    const result = read(source, emptySnapshot(), "queue", corrections);
    expect(queueNames(result).active).toEqual(["marrow.lark", "tidewright", "quill_ember", "novaharp"]);
    // The heading line holds no singer, and a range given one role shows as one region.
    expect(blockers(result)).toEqual(["unreadable:The rest"]);
    expect(result.regions.at(-1)).toMatchObject({ from: 3, to: 5, role: "waiting", changed: true });
  });

  test("picks the singer part of an inline label", () => {
    const line = "Singer of the hour is novaharp tonight";
    const corrections = { ...NO_CORRECTIONS, lines: { [keys(line)]: { role: "current" as const, singer: "novaharp" } } };
    const result = read(line, emptySnapshot(), "both", corrections);
    expect(queueNames(result).active).toEqual(["novaharp"]);
    expect(result.template?.markdown).toBe("Singer of the hour is {{current}} tonight");
  });

  test("entry overrides survive a section change, and stay visible", () => {
    const base = read(SPEC_EXAMPLE);
    const entry = base.entries.find(({ span }) => span?.token.raw === "novaharp")!;
    const section = Object.fromEntries(base.lines.slice(3, 7).map((line) => [line.key, { role: "held" as const, group: line.group }]));
    const corrections = { ...NO_CORRECTIONS, lines: section, entries: { [entry.key]: "waiting" as const } };
    const result = read(SPEC_EXAMPLE, emptySnapshot(), "queue", corrections);
    expect(result.entries.find(({ key }) => key === entry.key)).toMatchObject({ role: "waiting", inherited: "held", overridden: true });
    expect(queueNames(result)).toEqual({
      active: ["marrow.lark", "tidewright", "novaharp"], held: ["quill_ember", "brinecaller", "harbor.hymn", "glass_trireme"],
    });
    // Restoring the suggestion is removing the corrections.
    expect(roles(read(SPEC_EXAMPLE, emptySnapshot(), "queue", NO_CORRECTIONS))).toEqual(roles(base));
  });

  test("an excluded entry is left out of the queue and the template", () => {
    const entry = read(SPEC_EXAMPLE).entries.find(({ span }) => span?.token.raw === "novaharp")!;
    const result = read(SPEC_EXAMPLE, emptySnapshot(), "both", { ...NO_CORRECTIONS, entries: { [entry.key]: "exclude" } });
    expect(queueNames(result).active).not.toContain("novaharp");
    expect(result.template?.markdown).not.toContain("novaharp");
  });

  test("carries corrections to an edited source only while their lines are unchanged", () => {
    const before = recognizeAnnouncement(source, []);
    const corrections: ImportCorrections = { ...NO_CORRECTIONS,
      lines: { [keys("Spotlight: @marrow.lark")]: { role: "current" }, [keys("Warming up: @tidewright")]: { role: "next" } },
      choices: { "@marrow.lark": { as: "username" }, "@tidewright": { as: "username" } },
    };
    const edited = source.replace("Warming up: @tidewright", "Warming up: @someone_else");
    const carried = carryCorrections(before, recognizeAnnouncement(edited, []), corrections, []);
    expect(Object.keys(carried.corrections.lines)).toEqual([keys("Spotlight: @marrow.lark")]);
    expect(Object.keys(carried.corrections.choices)).toEqual(["@marrow.lark"]);
    expect(carried.dropped).toBe(2);
    // A line that now appears twice is ambiguous, so its correction is dropped rather than guessed.
    const doubled = `${source}\nSpotlight: @marrow.lark`;
    expect(carryCorrections(before, recognizeAnnouncement(doubled, []), corrections, []).corrections.lines)
      .not.toHaveProperty(keys("Spotlight: @marrow.lark"));
  });
});

describe("Next in line", () => {
  const announcement = (heading: string, waiting: string[]) =>
    ["Now: ann_one", "Next: ben_two", "", heading, ...waiting.map((name) => `- ${name}`)].join("\n");
  const settled = (source: string, listMeaning?: "after-next" | "whole") =>
    read(source, emptySnapshot(), "queue", { ...NO_CORRECTIONS, ...(listMeaning ? { listMeaning } : {}) });

  test("a list of the singers after Next follows it, without a separate queue state", () => {
    const result = settled(announcement("Waiting:", ["cat_three", "dan_four"]));
    expect(result.queue?.relation.kind).toBe("after-next");
    expect(queueNames(result).active).toEqual(["ann_one", "ben_two", "cat_three", "dan_four"]);
    expect(blockers(result)).toEqual([]);
    const saved = apply(announcement("Waiting:", ["cat_three"]), emptySnapshot(), "queue");
    expect(saved.snapshot.session.queue).toEqual({ active: expect.any(Array), held: [] });
    expect(usernames(saved.snapshot, "active")).toEqual(["ann_one", "ben_two", "cat_three"]);
  });

  test("a whole waiting list that repeats Next becomes one entry, visibly", () => {
    const result = settled(announcement("Full queue:", ["@ben_two", "cat_three"]));
    expect(result.queue?.relation.kind).toBe("repeat");
    expect(queueNames(result).active).toEqual(["ann_one", "ben_two", "cat_three"]);
    expect(result.issues.find(({ key }) => key === "next:repeat")?.message).toContain("one queue entry");
    expect(blockers(result)).toEqual([]);
  });

  test("a different first entry is uncertain only when the heading reads as the whole list", () => {
    const source = announcement("Full line up:", ["cat_three", "dan_four"]);
    expect(settled(source).queue?.relation.kind).toBe("unsure");
    expect(blockers(settled(source))).toEqual(["next:unsure"]);
    expect(blockers(settled(source, "after-next"))).toEqual([]);
    expect(blockers(settled(source, "whole"))).toEqual(["next:whole-mismatch"]);
    // "After Next" wording settles it.
    expect(settled(announcement("Rest of the queue:", ["cat_three"])).queue?.relation.kind).toBe("after-next");
  });

  test("Next repeated lower down is a conflict, never silently removed", () => {
    const result = settled(announcement("Waiting:", ["cat_three", "ben_two"]));
    expect(blockers(result)).toContain("next:later");
    expect(queueNames(result).active).toEqual(["ann_one", "ben_two", "cat_three", "ben_two"]);
    expect(result.queue?.rows.filter(({ status }) => status === "duplicate")).toHaveLength(1);
  });

  test("the same singer under two spellings of one saved record also counts", () => {
    const snapshot = snapshotWith([{ id: "ben", username: "ben_two", aliases: ["BigBen#0001"] }]);
    const result = read(announcement("Waiting:", ["BigBen#0001"]), snapshot, "queue");
    expect(result.queue?.relation.kind).toBe("repeat");
  });

  test("a missing current singer is explained, and holding alone is a valid session", () => {
    const result = read("Up next: ben_two\nWaiting:\n- cat_three", emptySnapshot(), "queue");
    expect(result.issues.find(({ key }) => key === "queue:no-current")?.message).toContain("ben_two, becomes Now Playing");
    const held = apply("On hold:\n- cat_three", emptySnapshot(), "queue");
    expect(held.snapshot.session.queue.active).toEqual([]);
    expect(usernames(held.snapshot, "held")).toEqual(["cat_three"]);
  });
});

describe("identity in queue modes", () => {
  const ID = "100000000000000555";
  const directory: Singer[] = [
    { id: "lark", username: "marrow.lark", discordUserId: "100000000000000101", nickname: "Lark" },
    { id: "tide", username: "tidewright", aliases: ["Tide, The#0042"] },
    { id: "nova", username: "novaharp" },
    { id: "twin", username: "twin", discordUserId: "100000000000000201" },
    { id: "twin2", username: "twin", discordUserId: "100000000000000202" },
  ];
  const snapshot = snapshotWith(directory);
  const queue = (rows: string[], corrections = NO_CORRECTIONS) =>
    read(["Waiting:", ...rows.map((row) => `- ${row}`)].join("\n"), snapshot, "queue", corrections);

  test("matches IDs, mentions, usernames, and legacy aliases through the existing rules", () => {
    const result = queue(["<@100000000000000101>", "Tide, The#0042", "@novaharp"]);
    expect(queueNames(result).active).toEqual(["marrow.lark", "tidewright", "novaharp"]);
    expect(result.queue?.matched.map(({ id }) => id)).toEqual(["lark", "tide", "nova"]);
    expect(result.queue?.added).toEqual([]);
  });

  test("an unknown ID waits for a username, and the chosen account is staged, not saved", () => {
    const waiting = queue([`<@${ID}>`]);
    expect(waiting.queue?.rows[0]?.resolution.kind).toBe("needs-username");
    expect(blockers(waiting)).toContain(`identity:- <@${ID}>`);
    const resolved = queue([`<@${ID}>`], { ...NO_CORRECTIONS, choices: { [`<@${ID}>`]: { username: "fresh_voice" } } });
    expect(resolved.queue?.added).toEqual([{ username: "fresh_voice", discordUserId: ID }]);
    expect(snapshot.durable.directory).toEqual(directory);
  });

  test("a nickname never matches or creates anyone without a decision", () => {
    const waiting = queue(["Lark"]);
    expect(waiting.queue?.rows[0]).toMatchObject({ status: "attention", resolution: { kind: "needs-nickname" } });
    expect(queue(["Lark"], { ...NO_CORRECTIONS, choices: { Lark: { singerId: "lark" } } }).queue?.rows[0])
      .toMatchObject({ status: "ready", display: "marrow.lark" });
    expect(queue(["Lark"], { ...NO_CORRECTIONS, choices: { Lark: { as: "username" } } }).queue?.added)
      .toEqual([{ username: "lark" }]);
  });

  test("ambiguous accounts need an explicit choice, and a saved record can be assigned by hand", () => {
    expect(queue(["twin"]).queue?.rows[0]?.resolution.kind).toBe("needs-record");
    const chosen = queue(["twin"], { ...NO_CORRECTIONS, choices: { twin: { singerId: "twin2" } } });
    expect(chosen.queue?.matched.map(({ id }) => id)).toEqual(["twin2"]);
    const assigned = queue(["Sam_I_am"], { ...NO_CORRECTIONS, choices: { Sam_I_am: { assignId: "nova" } } });
    expect(queueNames(assigned).active).toEqual(["novaharp"]);
  });

  test.each([
    ["a bulleted list", "Waiting:\n- novaharp\n- Sea Shanty Sam\n- tidewright", "- Sea Shanty Sam"],
    ["a plain list", "Waiting:\nnovaharp\nSea Shanty Sam\ntidewright", "Sea Shanty Sam"],
  ])("a display name inside %s blocks the import instead of silently dropping the singer", (_, source, line) => {
    const result = read(source, snapshot, "queue");
    expect(blockers(result)).toEqual([`unreadable:${line}`]);
    // The manager can type who it is, which keeps their place in the list.
    const key = `${line}␟0`;
    const picked = read(source, snapshot, "queue", { ...NO_CORRECTIONS,
      lines: { [key]: { singer: "Sea Shanty Sam" } }, choices: { "Sea Shanty Sam": { replacement: "sea_sam" } } });
    expect(blockers(picked)).toEqual([]);
    expect(queueNames(picked).active).toEqual(["novaharp", "sea_sam", "tidewright"]);
  });

  test("prose after a list stays outside it", () => {
    const result = read("Waiting:\n- novaharp\nReact with a heart to join the queue!", snapshot, "queue");
    expect(roles(result)).toEqual(["waiting:novaharp"]);
  });

  test("duplicate membership across lists and spellings blocks until one is excluded", () => {
    const source = "Now: novaharp\nWaiting:\n- tidewright\nHolding:\n- @NovaHarp";
    const result = read(source, snapshot, "queue");
    expect(blockers(result)).toEqual(["duplicate:- @NovaHarp"]);
    expect(result.issues.find(({ key }) => key.startsWith("duplicate"))?.message).toContain("listed twice");
    const entry = result.entries.at(-1)!;
    expect(blockers(read(source, snapshot, "queue", { ...NO_CORRECTIONS, entries: { [entry.key]: "exclude" } }))).toEqual([]);
  });

  test("a new name and a new ID with the same name cannot both be committed", () => {
    const result = queue(["fresh_voice", `<@${ID}>`], { ...NO_CORRECTIONS, choices: { [`<@${ID}>`]: { username: "fresh_voice" } } });
    expect(result.queue?.rows.map(({ status }) => status)).toEqual(["ready", "conflict"]);
    expect(planImport(snapshot, [], result, "queue", "x", newId).kind).toBe("blocked");
  });

  test("more than one current singer needs correction", () => {
    expect(blockers(read("Now: ann_one\nNow playing: ben_two", emptySnapshot(), "queue"))).toContain("several:current");
  });

  test("membership of the current session is not an incoming duplicate", () => {
    const busy = snapshotWith(directory, { active: ["nova"], held: ["tide"] });
    expect(blockers(read("Now: novaharp\nWaiting:\n- tidewright", busy, "queue"))).toEqual([]);
  });

  test("an ID is not added to a record chosen without one, and records are never edited", () => {
    const result = queue([`<@${ID}>`], { ...NO_CORRECTIONS, choices: { [`<@${ID}>`]: { assignId: "nova" } } });
    expect(result.issues.map(({ message }) => message).join(" ")).toContain("will not be saved");
    const saved = apply(`Waiting:\n- <@${ID}>`, snapshot, "queue", { ...NO_CORRECTIONS, choices: { [`<@${ID}>`]: { assignId: "nova" } } });
    expect(saved.snapshot.durable.directory).toEqual(directory);
  });
});

describe("template conversion", () => {
  /** Saves the imported template against the same singers and renders it. */
  function roundTrip(source: string, snapshot: Snapshot, corrections = acceptAll(source, snapshot, "both")) {
    const saved = apply(source, snapshot, "both", corrections);
    return { saved, text: renderDiscordExport(saved.snapshot).text };
  }

  test("reproduces Rhapsode's own default announcement exactly", () => {
    const added = addToSession(emptySnapshot(), [], ["alpha_one", "beta", "gamma_three", "delta", "echo_held"]
      .map((username) => ({ entryId: `e-${username}`, newSingerId: `s-${username}`, username }))).change!;
    let snapshot = updateQueue(added.snapshot, added.history, { type: "hold", entryId: "e-echo_held" }).change!.snapshot;
    const wheel = changeExport(snapshot, { type: "wheel-url", url: "https://example.test/wheel" });
    if (wheel.kind !== "changed") throw new Error(wheel.message);
    snapshot = wheel.snapshot;
    const original = renderDiscordExport(snapshot).text;
    expect(roundTrip(original, snapshot).text).toBe(original);
  });

  test("keeps the approved example's row styles, with underscores escaped as Discord needs", () => {
    const { saved, text } = roundTrip(SPEC_EXAMPLE, emptySnapshot());
    const [template] = saved.snapshot.durable.templates;
    expect(template?.markdown).toBe([
      "🎙️ **NOW SINGING:** {{current}}", "⭐ **UP NEXT:** {{next}}", "", "─── WAITING ───", "{{queue}}", "",
      "**ON HOLD**", "{{held}}", "", "React with 🎵 to join the queue!",
    ].join("\n"));
    expect(template?.lists).toEqual({
      queue: { prefix: "• ", suffix: "", separator: "\n", includesNext: false },
      held: { prefix: "↳ ", suffix: "", separator: "\n" },
    });
    expect(text).toBe(SPEC_EXAMPLE.replace("quill_ember", "quill\\_ember").replace("glass_trireme", "glass\\_trireme"));
  });

  test.each([
    ["Next shown once, list after it", "Now: @ann\nNext: @ben\nUp after:\n- cat\n- dan", false],
    ["Next repeated as the first row", "Now: @ann\nNext: @ben\nQueue:\n- ben\n- cat\n- dan", true],
  ])("keeps the convention: %s", (_, source, includesNext) => {
    const { saved, text } = roundTrip(source, emptySnapshot());
    expect(saved.snapshot.durable.templates[0]?.lists?.queue?.includesNext).toBe(includesNext);
    expect(text).toBe(source);
  });

  test("regenerates numbering and keeps wrappers, inline separators, and empty text", () => {
    const source = "Now: @ann\nNext: @ben\n**Waiting**\n2) **cat**\n3) **dan**\nHolding: nobody";
    const { saved, text } = roundTrip(source, emptySnapshot());
    expect(saved.snapshot.durable.templates[0]?.lists).toEqual({
      queue: { prefix: "", suffix: "**", separator: "\n", includesNext: false, numbering: { start: 2, pad: 0, after: ") **" } },
      held: { prefix: "", suffix: "", separator: ", ", empty: "nobody" },
    });
    expect(text).toBe(source);
    const longer = apply("Waiting:\n- x_1", emptySnapshot(), "queue");
    expect(renderDiscordExport({ ...saved.snapshot, session: longer.snapshot.session, durable: {
      ...saved.snapshot.durable, directory: longer.snapshot.durable.directory,
    } }).text).toContain("Holding: nobody");
    expect(roundTrip("Now: @ann\nLine up after: ben, cat, dan", emptySnapshot()).text)
      .toBe("Now: @ann\nLine up after: ben, cat, dan");
  });

  test.each([
    ["notes after one singer", "Waiting:\n- cat\n- dan (alto)\n- eve", /notes after individual singers are not repeated/],
    ["the same note on every row", "Waiting:\n- cat (open)\n- dan (open)", /every row will end with/],
    ["mixed decorations", "Waiting:\n- cat\n- dan\n> eve", /decorated differently/],
    ["irregular numbers", "Waiting:\n1. cat\n4. dan", /not consecutive/],
    ["ID mention rows", "Waiting:\n- <@100000000000000101>", /ID mentions in your source are not reproduced/],
    ["literal double braces", "Now: ann\nUse {{current}} in chat", /double braces/],
    ["no singer fields", "Welcome to the show", /never change with your queue/],
  ])("discloses %s and waits for acceptance", (_, source, message) => {
    const result = read(source, emptySnapshot(), "template");
    const issue = result.issues.find((entry) => message.test(entry.message));
    expect(issue).toMatchObject({ blocking: true, acceptable: true, accepted: false });
    expect(planImport(emptySnapshot(), [], result, "template", "T", newId).kind).toBe("blocked");
    const accepted = read(source, emptySnapshot(), "template", { ...NO_CORRECTIONS, accepted: [issue!.key] });
    expect(accepted.issues.find(({ key }) => key === issue!.key)).toMatchObject({ accepted: true });
  });

  test("current and next in a source, whether written as an ID mention, @username, or a bare name, become fields", () => {
    for (const [source, notes] of [
      ["Now: <@100000000000000101>\nNext: <@100000000000000102>", 0],
      ["Now: @ann_one\nNext: @bob.two", 0],
      ["Now: ann_one\nNext: bob.two", 2],
    ] as const) {
      const result = read(source, emptySnapshot(), "template");
      expect(result.template?.markdown).toBe("Now: {{current}}\nNext: {{next}}");
      // Nothing about the mention format needs accepting, because every singer is mentioned the same way.
      expect(blockers(result)).toEqual([]);
      expect(result.issues.filter(({ key }) => key.endsWith(":adds-at"))).toHaveLength(notes);
      expect(result.issues.some(({ key }) => key.includes("id-mention") || key.includes("uses-id"))).toBe(false);
    }
  });

  test("an imported template mentions by ID, or writes @username when the singer has no ID", () => {
    const base = emptySnapshot();
    const directory = [{ id: "a", username: "ann_one", discordUserId: "100000000000000101" }, { id: "b", username: "bob_two" }];
    const snapshot = { ...base, durable: { ...base.durable, directory },
      session: { ...base.session, queue: { active: [{ id: "ea", singerId: "a" }, { id: "eb", singerId: "b" }], held: [] } } };
    const saved = apply("Now: @someone\nNext: @other", snapshot, "template").snapshot;
    expect(renderDiscordExport(saved).text).toBe("Now: <@100000000000000101>\nNext: @bob_two");
  });

  test("rows split by other text are gathered, and that is disclosed", () => {
    const corrections: ImportCorrections = { ...NO_CORRECTIONS, lines: {
      "- cat␟0": { role: "waiting", group: "g" }, "- dan␟0": { role: "waiting", group: "g" },
    } };
    const result = read("Waiting:\n- cat\n---\n- dan", emptySnapshot(), "template", corrections);
    expect(result.issues.some(({ message }) => /separated by other text/.test(message))).toBe(true);
    expect(result.template?.markdown).toBe("Waiting:\n{{queue}}\n---");
  });

  test("never lets literal braces become a field", () => {
    const source = "Now: ann\n{{held}} {{{queue}}} {{ evil() }}";
    const saved = apply(source, emptySnapshot(), "both", acceptAll(source, emptySnapshot(), "both"));
    const text = renderDiscordExport(saved.snapshot).text;
    expect(text).toContain("{ {held}}");
    expect(text).toContain("{ { evil() }}");
    expect(saved.snapshot.durable.templates[0]?.markdown.match(/\{\{[^{}]+\}\}/g)).toEqual(["{{current}}"]);
  });

  test("keeps hostile markup as literal text", () => {
    const source = "Now: ann\n<script>alert(1)</script>\n[click](javascript:alert(1))\n![x](https://tracker.example.test/p.png)";
    const result = read(source, emptySnapshot(), "template");
    expect(result.template?.markdown).toBe(source.replace("Now: ann", "Now: {{current}}"));
  });

  test("template-only neither resolves nor saves example identities", () => {
    const snapshot = snapshotWith([{ id: "x", username: "existing_one" }], { active: ["x"] });
    const source = "Now: <@100000000000000999>\nNext: twin\nWaiting:\n- Sea_Shanty_Sam\n- unknown_name";
    const result = read(source, snapshot, "template", acceptAll(source, snapshot, "template"));
    expect(result.queue).toBeUndefined();
    expect(blockers(result)).toEqual([]);
    const saved = apply(source, snapshot, "template", acceptAll(source, snapshot, "template"));
    expect(saved.snapshot.durable.directory).toEqual(snapshot.durable.directory);
    expect(saved.snapshot.session).toEqual(snapshot.session);
    expect(saved.snapshot.durable.templates[0]?.markdown).not.toMatch(/100000000000000999|twin|Sea|unknown/);
  });

  test("points out static text that would keep a sample singer", () => {
    const source = "Now: @ann_one\nGreat job ann_one!\nPing <@100000000000000101> for help\nRoles: <@&123> in <#456> @everyone";
    const result = read(source, emptySnapshot(), "template");
    expect(result.issues.filter(({ key }) => key.startsWith("static")).map(({ line }) => line)).toEqual([1, 2]);
    expect(blockers(result)).toHaveLength(2);
    // Keeping them is the manager's call, and they stay literal.
    const kept = read(source, emptySnapshot(), "template", acceptAll(source, emptySnapshot(), "template"));
    expect(blockers(kept)).toEqual([]);
    expect(kept.template?.markdown).toContain("Great job ann_one!");
  });

  test("a row style edit changes the rows but never accepts a loss by itself", () => {
    const source = "Waiting:\n- cat\n- dan (alto)";
    const corrections = { ...NO_CORRECTIONS, styles: { queue: { prefix: "♪ " } } };
    const result = read(source, emptySnapshot(), "template", corrections);
    expect(result.template?.lists?.queue).toMatchObject({ prefix: "♪ ", suffix: "" });
    expect(blockers(result)).toEqual(["waiting:notes:(alto)"]);
    // Accepting the loss survives a later style change, but a new loss is asked about again.
    const accepted = acceptAll(source, emptySnapshot(), "template", corrections);
    const restyled = { ...accepted, styles: { queue: { prefix: "♫ " } } };
    expect(blockers(read(source, emptySnapshot(), "template", restyled))).toEqual([]);
    expect(blockers(read(source + "\n- eve (late)", emptySnapshot(), "template", restyled)))
      .toEqual(["waiting:notes:(alto)|(late)"]);
  });

  test("a warning about a shared note describes the edited row format", () => {
    const source = "Waiting:\n- cat (alto)\n- dan (alto)";
    const message = (corrections: ImportCorrections) => read(source, emptySnapshot(), "template", corrections)
      .issues.find(({ key }) => key.startsWith("waiting:repeated-note"))?.message;
    expect(message(NO_CORRECTIONS)).toContain("every row will end with");
    const removed = { ...NO_CORRECTIONS, styles: { queue: { suffix: "" } } };
    expect(message(removed)).toContain("no longer ends each row");
    // Accepting one reading does not accept the other.
    const accepted = acceptAll(source, emptySnapshot(), "template");
    expect(blockers(read(source, emptySnapshot(), "template", { ...removed, accepted: accepted.accepted }))).toHaveLength(1);
  });

  test("a styled list never turns reserved names into mass mentions", () => {
    const saved = apply("Waiting:\n- @cat", emptySnapshot(), "both", acceptAll("Waiting:\n- @cat", emptySnapshot(), "both"));
    const queue = apply("Waiting:\n- here\n- everyone", emptySnapshot(), "queue").snapshot;
    const text = renderDiscordExport({ ...saved.snapshot, session: queue.session,
      durable: { ...saved.snapshot.durable, directory: queue.durable.directory } }).text;
    expect(text).not.toMatch(/@here|@everyone/);
  });

  test("the Template only sample never contains a Discord ID", () => {
    const snapshot = emptySnapshot();
    const sample = previewSnapshot(snapshot, read(SPEC_EXAMPLE, snapshot, "template"), "template");
    const text = renderDiscordExport(sample);
    expect(text.text).toContain("@sample.current");
    expect(text.text).not.toContain("<@");
    expect(sample.durable.directory.some(({ discordUserId }) => discordUserId !== undefined)).toBe(false);
  });

  test("shows a template with fictional singers and Both with the incoming queue", () => {
    const sample = previewSnapshot(emptySnapshot(), read(SPEC_EXAMPLE, emptySnapshot(), "template"), "template");
    expect(renderDiscordExport(sample).text).toContain("@sample.current");
    expect(renderDiscordExport(sample).text).not.toContain("marrow");
    const incoming = previewSnapshot(emptySnapshot(), read(SPEC_EXAMPLE), "both");
    expect(renderDiscordExport(incoming).text).toContain("@marrow.lark");
  });
});

describe("applying each mode", () => {
  const base = () => {
    const snapshot = snapshotWith([{ id: "old", username: "old_singer" }], { active: ["old"] });
    return { ...snapshot, session: { ...snapshot.session, performance: { mode: "solo" as const, songId: "epic:song:monster", cast: [], customRoles: [] }, performedSongIds: [] },
      durable: { ...snapshot.durable, templates: [{ id: "keep", name: "My format", markdown: "{{current}}" }],
        settings: { ...snapshot.durable.settings, readinessDurationMs: 45_000, discordExport: { mode: "username" as const, templateId: "keep" } } } };
  };
  const history = [{ queue: { active: [], held: [] } }] as never[];

  test("template only changes templates and the active template, and keeps Undo", () => {
    const snapshot = base();
    const change = apply(SPEC_EXAMPLE, snapshot, "template", acceptAll(SPEC_EXAMPLE, snapshot, "template"), history);
    expect(change.history).toBe(history);
    expect(change.snapshot.session).toBe(snapshot.session);
    expect(change.snapshot.durable.directory).toBe(snapshot.durable.directory);
    expect(change.snapshot.durable.templates[0]).toBe(snapshot.durable.templates[0]);
    expect(change.snapshot.durable.templates).toHaveLength(2);
    expect(change.snapshot.durable.settings.discordExport.templateId).toBe(change.snapshot.durable.templates[1]?.id);
    expect(change.snapshot.durable.settings.readinessDurationMs).toBe(45_000);
  });

  test("queue only replaces the session and appends singers, leaving templates and preferences", () => {
    const snapshot = base();
    const change = apply(SPEC_EXAMPLE, snapshot, "queue", NO_CORRECTIONS, history);
    expect(change.history).toEqual([]);
    expect(change.snapshot.session.performance).toEqual({ mode: "unspecified" });
    expect(change.snapshot.durable.templates).toBe(snapshot.durable.templates);
    expect(change.snapshot.durable.settings).toBe(snapshot.durable.settings);
    expect(change.snapshot.durable.directory[0]).toBe(snapshot.durable.directory[0]);
    expect(change.snapshot.durable.directory).toHaveLength(8);
    expect(usernames(change.snapshot, "held")).toEqual(["harbor.hymn", "glass_trireme"]);
  });

  test("Both produces one change with the queue, the template, and the new records", () => {
    const snapshot = base();
    const change = apply(SPEC_EXAMPLE, snapshot, "both", acceptAll(SPEC_EXAMPLE, snapshot, "both"), history);
    expect(change.history).toEqual([]);
    expect(change.snapshot.durable.templates.map(({ name }) => name)).toEqual(["My format", "Imported format"]);
    expect(change.snapshot.durable.directory).toHaveLength(8);
    expect(usernames(change.snapshot, "active")).toHaveLength(5);
  });

  test("an imported template keeps a new name and never overwrites a saved one", () => {
    const snapshot = base();
    const result = read(SPEC_EXAMPLE, snapshot, "template", acceptAll(SPEC_EXAMPLE, snapshot, "template"));
    for (const name of ["My format", "default queue format", " ", "x".repeat(81)]) {
      expect(planImport(snapshot, [], result, "template", name, newId).kind).toBe("blocked");
    }
    expect(suggestTemplateName(snapshot)).toBe("Imported format");
    const taken = { ...snapshot, durable: { ...snapshot.durable, templates: [{ id: "a", name: "imported format", markdown: "x" }] } };
    expect(suggestTemplateName(taken)).toBe("Imported format 2");
  });

  test.each(["template", "queue", "both"] as const)("a blocked %s import produces no change", (mode) => {
    const result = read("Now: ann_one\nNow playing: ben_two\nShout out ann_one", emptySnapshot(), mode);
    expect(planImport(emptySnapshot(), [], result, mode, "T", newId).kind).toBe("blocked");
  });

  test("queue modes require at least one valid singer", () => {
    for (const mode of ["queue", "both"] as const) {
      expect(blockers(read("Welcome all", emptySnapshot(), mode))).toContain("queue:empty");
    }
    expect(blockers(read("Welcome all", emptySnapshot(), "template"))).not.toContain("queue:empty");
  });

  test("mapped lines expose their source so every suggestion can be checked", () => {
    const { lines, regions } = applyCorrections(recognizeAnnouncement(SPEC_EXAMPLE, []), NO_CORRECTIONS, []);
    expect(lines).toHaveLength(SPEC_EXAMPLE.split("\n").length);
    expect(regions.map(({ from, to }) => to - from + 1).reduce((a, b) => a + b)).toBe(lines.length);
  });
});

describe("correction changes", () => {
  const source = "Singing tonight\n- ann_one\n- ben_two\n\nSee you soon";
  const recognition = recognizeAnnouncement(source, []);
  const mapped = (corrections: ImportCorrections) => applyCorrections(recognition, corrections, []);

  test("joins a range into one region, splits it again, and restores the suggestion", () => {
    const lines = mapped(NO_CORRECTIONS).lines;
    const joined = joinLines(NO_CORRECTIONS, lines.slice(0, 3), recognition.suggestions, "waiting");
    expect(mapped(joined).regions[0]).toMatchObject({ from: 0, to: 2, role: "waiting", changed: true });
    const split = joinLines(joined, mapped(joined).lines.slice(2, 3), recognition.suggestions, "held");
    expect(mapped(split).regions.slice(0, 2).map(({ from, to, role }) => [from, to, role].join(" ")))
      .toEqual(["0 1 waiting", "2 2 held"]);
    expect(restoreLines(split, mapped(split).lines).lines).toEqual({});
  });

  test("a region role keeps individual choices, and a set-aside choice is disclosed", () => {
    const waiting = joinLines(NO_CORRECTIONS, mapped(NO_CORRECTIONS).lines.slice(0, 3), recognition.suggestions, "waiting");
    const key = mapped(waiting).entries[1]?.key as string;
    const overridden = setEntryRole(waiting, key, "held");
    const region = mapped(overridden).lines.slice(0, 3);
    const moved = setRegionRole(overridden, region, recognition.suggestions, "current");
    expect(mapped(moved).entries.map(({ role, overridden: own }) => [role, own])).toEqual([["current", false], ["held", true]]);
    const asStatic = setRegionRole(overridden, region, recognition.suggestions, "static");
    expect(asStatic.entries).toEqual(overridden.entries);
    expect(overridesOn(asStatic, region)).toEqual([key]);
    const result = interpret(recognition, asStatic, emptySnapshot(), "queue");
    expect(result.issues.find((issue) => issue.key.startsWith("set-aside:"))).toMatchObject({ line: 2, blocking: false });
    expect(restoreLines(overridden, region).entries).toEqual({});
    expect(setEntryRole(overridden, key, undefined).entries).toEqual({});
  });

  test("clearing a decision, picked text, acceptance, or style removes it entirely", () => {
    const line = mapped(NO_CORRECTIONS).lines[0] as MappedLine;
    let corrections = setChoice(NO_CORRECTIONS, "ann_one", { as: "username" });
    corrections = setSingerText(corrections, line, recognition.suggestions, "tonight");
    corrections = setAccepted(setAccepted(corrections, "a", true), "a", true);
    corrections = editStyle(editStyle(corrections, "queue", { prefix: "> " }), "queue", { suffix: "!" });
    expect(corrections.styles.queue).toEqual({ prefix: "> ", suffix: "!" });
    expect(corrections.accepted).toEqual(["a"]);
    corrections = setChoice(corrections, "ann_one", {});
    corrections = setSingerText(corrections, line, recognition.suggestions, " ");
    corrections = editStyle(setAccepted(corrections, "a", false), "queue", undefined);
    expect(corrections).toEqual(NO_CORRECTIONS);
  });

  test("a style edit is reset only when the list it belongs to changes", () => {
    const before = recognizeAnnouncement("Waiting:\n- cat\n- dan", []);
    const corrections = { ...NO_CORRECTIONS, styles: { queue: { prefix: "♪ " } } };
    const same = carryCorrections(before, recognizeAnnouncement("Hello\nWaiting:\n- cat\n- dan", []), corrections, []);
    expect(same).toEqual({ corrections, dropped: 0 });
    const changed = carryCorrections(before, recognizeAnnouncement("Waiting:\n- cat\n- dan (alto)", []), corrections, []);
    expect(changed.corrections.styles).toEqual({});
    expect(changed.dropped).toBe(1);
  });
});

describe("sections the manager makes", () => {
  /** Gives every line from the first to the last one role, as Adjust section does. */
  function hand(source: string, role: "held" | "waiting", from = 0, to = source.split("\n").length - 1) {
    const recognition = recognizeAnnouncement(source, []);
    const lines = applyCorrections(recognition, NO_CORRECTIONS, []).lines.slice(from, to + 1);
    return joinLines(NO_CORRECTIONS, lines, recognition.suggestions, role);
  }
  const held = (result: Interpretation) => result.queue?.rows.filter(({ list }) => list === "held").map(({ display }) => display);

  test.each([
    ["a label ending in a colon", "Resting:\n- ann_one\n- ben_two"],
    ["a Markdown heading", "## Taking a breather\nann_one\nben_two"],
    ["a bold word above bulleted rows", "**Backstage**\n- ann_one\n- ben_two"],
  ])("reads %s as the heading of its section, and says so", (_, source) => {
    const result = read(source, emptySnapshot(), "queue", hand(source, "held"));
    expect(held(result)).toEqual(["ann_one", "ben_two"]);
    expect(blockers(result)).toEqual([]);
    expect(result.issues.find(({ key }) => key.startsWith("label:"))).toMatchObject({ line: 0, blocking: false });
  });

  test("keeps that heading literal in the template", () => {
    const source = "Resting:\n- ann_one\n- ben_two";
    const result = read(source, emptySnapshot(), "template", hand(source, "held"));
    expect(result.template?.markdown).toBe("Resting:\n{{held}}");
    expect(blockers(result)).toEqual([]);
  });

  test.each([
    ["a display name opening an unbulleted list", "Sea Shanty Sam\nann_one", "unreadable:Sea Shanty Sam"],
    ["a display name opening a bulleted list", "- Sea Shanty Sam\n- ann_one", "unreadable:- Sea Shanty Sam"],
  ])("never treats %s as a heading", (_, source, blocker) => {
    expect(blockers(read(source, emptySnapshot(), "queue", hand(source, "held")))).toEqual([blocker]);
  });

  test("never treats a username-shaped first line as a heading", () => {
    const source = "cat_three\n- ann_one";
    expect(held(read(source, emptySnapshot(), "queue", hand(source, "held")))).toEqual(["cat_three", "ann_one"]);
  });

  test("singer text picked from a heading line is read", () => {
    const source = "Backing: mel\n- ann_one";
    const recognition = recognizeAnnouncement(source, []);
    const corrections = hand(source, "held");
    const [first] = applyCorrections(recognition, corrections, []).lines;
    const picked = setSingerText(corrections, first as MappedLine, recognition.suggestions, "mel");
    expect(held(read(source, emptySnapshot(), "queue", picked))).toEqual(["mel", "ann_one"]);
  });

  test("a hand-made waiting section's heading still shows whether it lists everyone", () => {
    const source = "Next: ann_one\n\nFull running order:\n- ben_two\n- cat_three";
    expect(blockers(read(source, emptySnapshot(), "queue", hand(source, "waiting", 2, 4)))).toContain("next:unsure");
  });
});

describe("rows that were apart", () => {
  test("an unreadable row inside a list is not also reported as separating it", () => {
    const result = read("Waiting:\n- ann_one\n- Sea Shanty Sam\n- ben_two\n- cat_three", emptySnapshot(), "template");
    expect(result.issues.filter(({ key }) => key.includes(":apart:"))).toEqual([]);
  });

  test("rows separated by static text are reported once", () => {
    const source = "Waiting:\n- ann_one\n\nbreak time\n\n- ben_two\n- cat_three";
    const recognition = recognizeAnnouncement(source, []);
    const lines = applyCorrections(recognition, NO_CORRECTIONS, []).lines;
    const corrections = joinLines(NO_CORRECTIONS, lines.slice(5), recognition.suggestions, "waiting");
    const result = interpret(recognition, corrections, emptySnapshot(), "template");
    expect(result.issues.filter(({ key }) => key.includes(":apart:"))).toHaveLength(1);
  });
});

describe("review freshness", () => {
  const reviewed = snapshotWith([{ id: "a", username: "ann_one" }], { active: ["a"] });
  const performed = { ...reviewed, session: { ...reviewed.session, queue: { active: [], held: [] } } };
  const renamed = { ...reviewed, durable: { ...reviewed.durable, directory: [{ id: "a", username: "ann_new" }] } };
  const templated = { ...reviewed, durable: { ...reviewed.durable, templates: [{ id: "t", name: "T", markdown: "x" }] } };
  const themed = { ...reviewed, durable: { ...reviewed.durable,
    settings: { ...reviewed.durable.settings, readinessDurationMs: 60_000 } } };

  test.each([
    ["queue", ["the current session"], []],
    ["template", [], ["your saved templates"]],
    ["both", ["the current session"], ["your saved templates"]],
  ] as const)("%s mode reports only changes that can affect it", (mode, session, templates) => {
    expect(reviewChanges(reviewed, performed, mode)).toEqual(session);
    expect(reviewChanges(reviewed, renamed, mode)).toEqual(["your singer directory"]);
    expect(reviewChanges(reviewed, templated, mode)).toEqual(templates);
    expect(reviewChanges(reviewed, themed, mode)).toEqual([]);
  });
});
