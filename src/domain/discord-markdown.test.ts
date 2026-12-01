import { expect, test } from "vitest";
import { parseAnnouncement, parseInline } from "./discord-markdown";
import { renderDiscordExport } from "./discord-export";
import { emptySnapshot } from "./model";
import { addToSession, updateQueue } from "./session-actions";

const text = (value: string) => ({ kind: "text", text: value });

test("parses the blocks of the default announcement", () => {
  const added = addToSession(emptySnapshot(), [], ["a_1", "b_2", "c_3", "d_4"].map((username) => ({
    entryId: `e-${username}`, newSingerId: `s-${username}`, username,
  }))).change!;
  const snapshot = updateQueue(added.snapshot, added.history, { type: "hold", entryId: "e-d_4" }).change!.snapshot;
  const blocks = parseAnnouncement(renderDiscordExport(snapshot).text);
  expect(blocks.slice(0, 3)).toEqual([
    { kind: "heading", level: 1, content: [text("Now Playing: @a_1")] },
    { kind: "heading", level: 2, content: [text("Next in line: @b_2")] },
    { kind: "list", ordered: false, items: [[text("c_3")]] },
  ]);
  expect(blocks).toContainEqual({ kind: "code", text: "- d_4" });
});

test("reads inline styles, escapes, code, and mentions", () => {
  expect(parseInline("**bold** *it* _also_ __under__ ~~gone~~ ||hidden||").filter(({ kind }) => kind !== "text")
    .map(({ kind }) => kind)).toEqual(["bold", "italic", "italic", "underline", "strike", "spoiler"]);
  expect(parseInline("\\*literal\\* `**code**`")).toEqual([text("*literal* "), { kind: "code", text: "**code**" }]);
  expect(parseInline("<@123> <@!456> <@&7> <#8>").filter(({ kind }) => kind === "mention")).toEqual([
    { kind: "mention", sigil: "@", id: "123" }, { kind: "mention", sigil: "@", id: "456" },
    { kind: "mention", sigil: "@&", id: "7" }, { kind: "mention", sigil: "#", id: "8" },
  ]);
});

test("keeps underscores inside usernames and unmatched delimiters", () => {
  expect(parseInline("voice_one_two and 2 * 3 * 4")).toEqual([text("voice_one_two and 2 * 3 * 4")]);
  expect(parseInline("**open")).toEqual([text("**open")]);
});

test("accepts only web links and leaves other markup as visible text", () => {
  expect(parseInline("[wheel](<https://example.test/w>)"))
    .toEqual([{ kind: "link", url: "https://example.test/w", content: [text("wheel")] }]);
  for (const hostile of ["[x](javascript:alert(1))", "<img src=x onerror=alert(1)>", "![i](data:text/html,1)"]) {
    const nodes = parseInline(hostile);
    expect(nodes.every(({ kind }) => kind === "text")).toBe(true);
    expect(nodes.map((node) => node.kind === "text" ? node.text : "").join("")).toBe(hostile);
  }
});

test("handles subtext, quotes, ordered lists, blank lines, and an unclosed fence", () => {
  expect(parseAnnouncement("-# small\n> said\n\n1. one\n2. two\n```\nopen").map(({ kind }) => kind))
    .toEqual(["subtext", "quote", "blank", "list", "line", "line"]);
});

test("stays quick on long runs of unmatched delimiters", () => {
  const hostile = `${"*_|~[<`".repeat(20_000)}\n${"**".repeat(1900)}`;
  const started = performance.now();
  expect(parseAnnouncement(hostile)).toHaveLength(2);
  expect(performance.now() - started).toBeLessThan(2000);
});
