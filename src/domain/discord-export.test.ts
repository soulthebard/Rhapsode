import { expect, test } from "vitest";
import { changeExport, renderDiscordExport, renderDraftExport, safeWheelUrl } from "./discord-export";
import type { ExportCommand } from "./discord-export";
import { emptySnapshot } from "./model";
import { DEFAULT_WHEEL_URL } from "./wheel-url";
import type { Singer, Snapshot } from "./model";

const ID = "11111111111111111";

function snapshotWith(directory: readonly Singer[], active: readonly string[], held: readonly string[] = []): Snapshot {
  const base = emptySnapshot();
  const entry = (id: string) => ({ id: `entry-${id}`, singerId: id });
  return {
    ...base,
    session: { ...base.session, queue: { active: active.map(entry), held: held.map(entry) } },
    durable: { ...base.durable, directory },
  };
}

function setup(): Snapshot {
  return snapshotWith([
    { id: "alpha", username: "alpha_singer", nickname: "ignored", discordUserId: ID },
    { id: "beta", username: "beta" }, { id: "gamma", username: "gamma_queue", discordUserId: "22222" },
    { id: "held", username: "hold_name", discordUserId: "33333" },
  ], ["alpha", "beta", "gamma"], ["held"]);
}

function changed(snapshot: Snapshot, command: ExportCommand) {
  const result = changeExport(snapshot, command);
  if (result.kind === "rejected") throw new Error(result.message);
  return result.snapshot;
}

test("default uses the original queue layout, with Now Playing mentioned by ID and Next in line by username", () => {
  const snapshot = changed(setup(), { type: "wheel-url", url: " https://example.test/wheel?q=a&song=b " });
  const { text, warnings } = renderDiscordExport(snapshot);
  expect(text.split("\n").slice(0, 9)).toEqual([
    "# Now Playing: <@" + ID + ">", "## Next in line: @beta", "- gamma\\_queue", "",
    "hold:", "```", "- hold_name", "```", "# HOW TO QUEUE",
  ]);
  expect(text).toContain("](<https://example.test/wheel?q=a&song=b>)");
  expect(text).not.toContain("ignored");
  // A singer without an ID is expected, so it raises no warning.
  expect(warnings).toEqual([]);
});

test("the default's HOW TO QUEUE section uses literal Unicode reactions, with no shortcodes, around the unchanged structure", () => {
  const { text } = renderDiscordExport(setup());
  const lines = text.split("\n");
  const start = lines.indexOf("# HOW TO QUEUE");
  expect(lines.slice(start, start + 5)).toEqual([
    "# HOW TO QUEUE",
    "### React with 🎤 to join queue! You will see your name the next time the queue is posted. *(PINGING BY DEFAULT)*",
    "### React with 🚪 to be removed!",
    "### React with ⏸️ to be put on hold!",
    "### React with ▶️ to be taken off hold!",
  ]);
  expect(text).not.toMatch(/:[a-z_]+:/);
  expect(text).not.toContain("any emoji");
  // The headings, the Holding section and the wheel link around it are as before, and the link is the Rhapsode wheel.
  expect(lines.slice(0, 2)).toEqual(["# Now Playing: <@" + ID + ">", "## Next in line: @beta"]);
  expect(lines).toContain("hold:");
  expect(lines[lines.length - 1]).toBe(`-# [Click here to access a randomized wheel containing every song in Epic for your convenience.](<${DEFAULT_WHEEL_URL}>)`);
});

test("a saved template keeps its own reaction wording, because the default is never copied into saved data", () => {
  const custom = "Up: {{current}}\nReact with a heart to join!\n{{wheel_link}}";
  const snapshot = changed(setup(), { type: "save-template", create: true, template: { id: "t", name: "Mine", markdown: custom } });
  const { text } = renderDiscordExport(snapshot);
  expect(text).toContain("React with a heart to join!");
  expect(text).not.toContain("🎤");
});

test("Now Playing and Next in Line are always mentioned by ID when a valid ID is saved, and nobody else is", () => {
  const withIds = snapshotWith([
    { id: "a", username: "alpha_one", discordUserId: ID }, { id: "b", username: "bravo.two", discordUserId: "44444444444444444" },
    { id: "c", username: "charlie_3", discordUserId: "55555555555555555" }, { id: "h", username: "hold_me", discordUserId: "66666666666666666" },
  ], ["a", "b", "c"], ["h"]);
  const { text, warnings } = renderDiscordExport(withIds);
  expect(text.split("\n").slice(0, 3)).toEqual([
    "# Now Playing: <@" + ID + ">", "## Next in line: <@44444444444444444>", "- charlie\\_3",
  ]);
  expect(text).toContain("- hold_me");
  expect(text.match(/<@/g)).toHaveLength(2);
  expect(text).not.toContain("55555555555555555");
  expect(text).not.toContain("66666666666666666");
  expect(warnings).not.toContain(expect.stringContaining("Discord ID"));
});

test.each([
  ["underscores", "under_score", "next_in_line"],
  ["periods", "dot.name", "a.b.c"],
  ["both, and a double underscore", "mixed_a.b__c", "x__y_z.w"],
])("without an ID the username is written after an @ exactly as saved: %s", (_, current, next) => {
  const snapshot = snapshotWith([{ id: "a", username: current }, { id: "b", username: next }], ["a", "b"]);
  const { text, warnings } = renderDiscordExport(snapshot);
  expect(text.split("\n").slice(0, 2)).toEqual([`# Now Playing: @${current}`, `## Next in line: @${next}`]);
  expect(text).not.toContain("\\");
  expect(warnings).not.toContain(expect.stringContaining("Discord ID"));
});

test("a stored ID that is not a valid Discord ID is not used, and the plain username follows instead", () => {
  const snapshot = snapshotWith([{ id: "a", username: "ann_one", discordUserId: "not-an-id" }], ["a"]);
  expect(renderDiscordExport(snapshot).text.split("\n")[0]).toBe("# Now Playing: @ann_one");
});

test("ordinary Markdown escaping stays for names that are not mentions", () => {
  const snapshot = snapshotWith([
    { id: "a", username: "ann_one" }, { id: "b", username: "bob_two" }, { id: "c", username: "cat_three" },
    { id: "d", username: "dan_four" }, { id: "h", username: "hold_five" },
  ], ["a", "b", "c", "d"], ["h"]);
  const { text } = renderDiscordExport(snapshot);
  expect(text).toContain("- cat\\_three\n- dan\\_four");
  // A fenced list is code, where nothing is escaped, as before.
  expect(text).toContain("- hold_five");
  expect(text).toContain("# Now Playing: @ann_one");
});

test("every use of the current and next fields in a custom template is written the same way", () => {
  const base = snapshotWith([
    { id: "a", username: "ann_one", discordUserId: ID }, { id: "b", username: "bob_two" },
  ], ["a", "b"]);
  const markdown = "Up: {{current}} then {{next}}.\n{{ current }} again, and {{next}}";
  const withTemplate = changed(base, { type: "save-template", create: true, template: { id: "t", name: "Mine", markdown } });
  expect(renderDiscordExport(withTemplate).text).toBe("Up: <@" + ID + "> then @bob_two.\n<@" + ID + "> again, and @bob_two");
});

test("the preview of an unsaved draft, the saved text, and the copy text are the same string", () => {
  const base = changed(setup(), { type: "wheel-url", url: "https://example.test/wheel" });
  const markdown = "{{current}} / {{next}}\n{{queue}}\n{{held}}";
  const saved = changed(base, { type: "save-template", create: true, template: { id: "t", name: "Mine", markdown } });
  expect(renderDraftExport(base, markdown)).toEqual(renderDiscordExport(saved));
});

test("a reserved name is never turned into a mass mention, with or without an ID", () => {
  const without = snapshotWith([{ id: "a", username: "everyone" }, { id: "b", username: "here" }], ["a", "b"]);
  const { text, warnings } = renderDiscordExport(without);
  expect(text.split("\n").slice(0, 2)).toEqual(["# Now Playing: everyone", "## Next in line: here"]);
  expect(warnings).toContain("The @ sign was omitted for the reserved name everyone.");
  const withId = snapshotWith([{ id: "a", username: "everyone", discordUserId: ID }], ["a"]);
  expect(renderDiscordExport(withId).text.split("\n")[0]).toBe("# Now Playing: <@" + ID + ">");
});

test("the export settings hold only the template in use, and mentions have no setting", () => {
  expect(emptySnapshot().durable.settings.discordExport).toEqual({});
  expect(Object.keys(changed(setup(), { type: "select", id: "" }).durable.settings.discordExport)).toEqual([]);
});

test("empty and missing singers are explicit, and a link no one saved is the Rhapsode wheel with no placeholder left", () => {
  const empty = renderDiscordExport(emptySnapshot());
  expect(empty.text).toContain("# Now Playing: (none)\n## Next in line: (none)");
  expect(empty.text).not.toContain("{{wheel_link}}");
  expect(empty.text).toContain(`](<${DEFAULT_WHEEL_URL}>)`);
  expect(empty.warnings).toEqual([]);
  const snapshot = setup();
  const broken = renderDiscordExport({ ...snapshot, durable: { ...snapshot.durable, directory: [] } });
  expect(broken.text).toContain("# Now Playing: (Unknown singer)");
  expect(broken.text).not.toContain("undefined");
  expect(broken.warnings.filter((warning) => warning.includes("no usable username"))).toHaveLength(1);
});

test("reserved username labels never generate an automatic @everyone or @here", () => {
  const snapshot = setup();
  const directory = [
    { id: "alpha", username: "everyone" }, { id: "beta", username: "here" },
    ...snapshot.durable.directory.slice(2),
  ];
  const { text } = renderDiscordExport({ ...snapshot, durable: { ...snapshot.durable, directory } });
  expect(text).not.toMatch(/@everyone|@here/);
});

test("template save, edit, selection, and delete preserve durable settings and formatting", () => {
  const snapshot = setup();
  const template = { id: "custom", name: "Another format", markdown: "Current {{current}}\n\n\nNext {{next}}" };
  const saved = changed(snapshot, { type: "save-template", template, create: true });
  expect(saved.durable.settings.discordExport.templateId).toBe("custom");
  expect(renderDiscordExport(saved).text).toContain("\n\n\n");
  const edited = changed(saved, { type: "save-template", template: { ...template, markdown: "{{queue}}" }, create: false });
  expect(renderDiscordExport(edited).text).toBe("- gamma\\_queue");
  const baseline = changed(edited, { type: "select", id: "" });
  expect(renderDiscordExport(baseline).text).toContain("Now Playing");
  const deleted = changed(edited, { type: "delete-template", id: "custom" });
  expect(deleted.durable.templates).toEqual([]);
  expect(deleted.durable.settings.discordExport.templateId).toBeUndefined();
  expect(deleted.session).toBe(snapshot.session);
});

test("rejects unknown fields and invalid links and warns when the export is too long", () => {
  const template = { id: "custom", name: "Long", markdown: "{{invalid}}" };
  expect(changeExport(setup(), { type: "save-template", template, create: true }).kind).toBe("rejected");
  expect(safeWheelUrl("javascript:alert(1)")).toBeUndefined();
  expect(safeWheelUrl("https://user:pass@example.test/wheel")).toBeUndefined();
  expect(safeWheelUrl("https://")).toBeUndefined();
  const snapshot = changed(setup(), { type: "save-template", template: { ...template, markdown: "x".repeat(2001) }, create: true });
  expect(renderDiscordExport(snapshot).warnings).toEqual([expect.stringContaining("2,000")]);
});

test("imported line endings match the clipboard and textarea representation", () => {
  const base = setup();
  const snapshot = changed(base, { type: "save-template", create: true,
    template: { id: "crlf", name: "Windows format", markdown: "{{current}}\r\n{{next}}\r\n" },
  });
  expect(renderDiscordExport(snapshot).text).toBe("<@" + ID + ">\n@beta");
});
