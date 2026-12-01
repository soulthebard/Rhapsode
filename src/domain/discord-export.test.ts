import { expect, test } from "vitest";
import { changeExport, renderDiscordExport, safeWheelUrl } from "./discord-export";
import type { ExportCommand } from "./discord-export";
import { emptySnapshot } from "./model";
import type { SnapshotV3 } from "./model";

function setup(): SnapshotV3 {
  const snapshot = emptySnapshot();
  return {
    ...snapshot,
    session: { ...snapshot.session, queue: {
      active: ["alpha", "beta", "gamma"].map((id) => ({ id: `entry-${id}`, singerId: id })),
      held: [{ id: "entry-hold", singerId: "held" }],
    } },
    durable: { ...snapshot.durable, directory: [
      { id: "alpha", username: "alpha_singer", nickname: "ignored", discordUserId: "11111111111111111" },
      { id: "beta", username: "beta" }, { id: "gamma", username: "gamma_queue", discordUserId: "22222" },
      { id: "held", username: "hold_name", discordUserId: "33333" },
    ] },
  };
}

function changed(snapshot: SnapshotV3, command: ExportCommand) {
  const result = changeExport(snapshot, command);
  if (result.kind === "rejected") throw new Error(result.message);
  return result.snapshot;
}

test("default uses the original queue layout and plain current and next labels", () => {
  const snapshot = changed(setup(), { type: "wheel-url", url: " https://example.test/wheel?q=a&song=b " });
  const { text, warnings } = renderDiscordExport(snapshot);
  expect(text.split("\n").slice(0, 9)).toEqual([
    "# Now Playing: @alpha\\_singer", "## Next in line: @beta", "- gamma\\_queue", "",
    "hold:", "```", "- hold_name", "```", "# HOW TO QUEUE",
  ]);
  expect(text).toContain(":broken_heart:");
  expect(text).toContain(":clown:");
  expect(text).toContain(":nail_care:");
  expect(text).toContain("](<https://example.test/wheel?q=a&song=b>)");
  expect(text).not.toContain("ignored");
  expect(warnings).toEqual([]);
});

test("experimental ID output uses markup only for current and next and warns about missing IDs", () => {
  const { text, warnings } = renderDiscordExport(changed(setup(), { type: "mode", mode: "id" }));
  expect(text).toContain("# Now Playing: <@11111111111111111>");
  expect(text).toContain("## Next in line: @beta");
  expect(text).not.toContain("<@22222>");
  expect(text).not.toContain("<@33333>");
  expect(warnings).toContain("Next in Line has no usable Discord ID. The export uses a plain username.");
});

test("empty and missing singers are explicit and a missing link leaves no placeholder", () => {
  const empty = renderDiscordExport(emptySnapshot());
  expect(empty.text).toContain("# Now Playing: (none)\n## Next in line: (none)");
  expect(empty.text).not.toContain("{{wheel_link}}");
  expect(empty.warnings).toContain("Add the external song wheel URL to include the link.");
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
  expect(renderDiscordExport(snapshot).text).toBe("@alpha\\_singer\n@beta");
});
