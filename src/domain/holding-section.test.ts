/**
 * The Holding section of an announcement is left out when nobody is held, and comes back by itself.
 * The rule is fixed and applies to the held field only. These tests cover the default template, custom
 * and imported ones, and the places where the rule must stay out of the way.
 */
import { describe, expect, test } from "vitest";
import { DEFAULT_TEMPLATE, renderDiscordExport, withoutHoldingSection } from "./discord-export";
import { emptySnapshot } from "./model";
import { DEFAULT_WHEEL_URL } from "./wheel-url";
import type { ListStyle, Snapshot, TemplateLists } from "./model";

const NAMES = ["alpha", "beta", "gamma", "delta"];
const HELD = ["holda", "holdb"];

function snapshotWith(markdown: string | undefined, held: number, lists?: TemplateLists): Snapshot {
  const base = emptySnapshot();
  const directory = [...NAMES, ...HELD].map((username) => ({ id: username, username }));
  const entry = (id: string) => ({ id: `e-${id}`, singerId: id });
  return {
    ...base,
    session: { ...base.session, queue: {
      active: NAMES.slice(0, 3).map(entry), held: HELD.slice(0, held).map(entry),
    } },
    durable: {
      ...base.durable, directory,
      templates: markdown === undefined ? [] : [{ id: "t", name: "T", markdown, ...(lists ? { lists } : {}) }],
      settings: { ...base.durable.settings, discordExport: markdown === undefined ? {} : { templateId: "t" } },
    },
  };
}

const text = (markdown: string | undefined, held: number, lists?: TemplateLists) =>
  renderDiscordExport(snapshotWith(markdown, held, lists)).text;

/** What follows the Next in line line, which does not depend on how mentions are written. */
const afterNext = (full: string) => full.split("\n").slice(2).join("\n");

const rows: ListStyle = { prefix: "↳ ", suffix: "", separator: "\n" };

describe("the default template", () => {
  const instructions = DEFAULT_TEMPLATE.markdown.split("\n").slice(DEFAULT_TEMPLATE.markdown.split("\n").indexOf("# HOW TO QUEUE"))
    .filter((line) => !line.includes("{{")).join("\n");
  // With no address saved, the link is to the Rhapsode wheel, on the template's last line.
  const link = `-# [Click here to access a randomized wheel containing every song in Epic for your convenience.](<${DEFAULT_WHEEL_URL}>)`;

  test("has no Holding section at all while nobody is held, and the queue instructions are unchanged", () => {
    const empty = text(undefined, 0);
    expect(empty).not.toMatch(/hold:|```|\(none\)\n```/);
    // The heading, the code fences, the placeholder, and the blank line of spacing are all gone.
    expect(afterNext(empty)).toBe(`- gamma\n${instructions}\n${link}`);
    expect(empty).toContain("### React with ⏸️ to be put on hold!");
  });

  test("brings the section back, with its heading, fences, and spacing, when a singer is held", () => {
    const filled = text(undefined, 1);
    expect(afterNext(filled)).toBe(`- gamma\n\nhold:\n\`\`\`\n- holda\n\`\`\`\n${instructions}\n${link}`);
    expect(text(undefined, 2)).toContain("```\n- holda\n- holdb\n```");
  });

  test("is hidden again when the last singer leaves Holding, with nothing left over", () => {
    expect(text(undefined, 0)).toBe(text(undefined, 0));
    expect(text(undefined, 0)).not.toBe(text(undefined, 1));
    expect(afterNext(text(undefined, 0))).not.toContain("holda");
  });

  test("leaves a trimmed message and the same warnings as before", () => {
    const { text: empty, warnings } = renderDiscordExport(snapshotWith(undefined, 0));
    expect(empty.endsWith("\n")).toBe(false);
    expect(warnings).toEqual([]);
  });
});

describe("custom and imported templates", () => {
  test.each([
    ["an imported template with its own row format",
      "Queue:\n{{queue}}\n\n**ON HOLD**\n{{held}}\n\nReact with 🎵 to join!", { held: rows },
      "Queue:\n- gamma\n\nReact with 🎵 to join!", "Queue:\n- gamma\n\n**ON HOLD**\n↳ holda\n\nReact with 🎵 to join!"],
    ["a heading that ends with a colon, at the end of the message",
      "{{queue}}\n\nholding:\n{{held}}", undefined,
      "- gamma", "- gamma\n\nholding:\n```\n- holda\n```"],
    ["a heading and its own code fence",
      "{{queue}}\n\nOn hold\n```\n{{held}}\n```\nThanks!", { held: { ...rows, prefix: "" } },
      "- gamma\nThanks!", "- gamma\n\nOn hold\n```\nholda\n```\nThanks!"],
    ["a tight template with no blank lines, whose heading names Holding",
      "Waiting\n{{queue}}\nHolding\n{{held}}\nThanks!", undefined,
      "Waiting\n- gamma\nThanks!", "Waiting\n- gamma\nHolding\n```\n- holda\n```\nThanks!"],
    ["a line with the field and its label together",
      "{{queue}}\nHolding: {{held}}\nThanks!", undefined,
      "- gamma\nThanks!", "- gamma\nHolding: ```\n- holda\n```\nThanks!"],
    ["no heading at all",
      "{{queue}}\n{{held}}\nThanks!", undefined,
      "- gamma\nThanks!", "- gamma\n```\n- holda\n```\nThanks!"],
    ["the section first, with spacing after it",
      "hold:\n{{held}}\n\nQueue:\n{{queue}}", undefined,
      "Queue:\n- gamma", "hold:\n```\n- holda\n```\n\nQueue:\n- gamma"],
  ] as const)("%s", (_, markdown, lists, empty, filled) => {
    expect(text(markdown, 0, lists as TemplateLists | undefined)).toBe(empty);
    expect(text(markdown, 1, lists as TemplateLists | undefined)).toBe(filled);
  });

  test("keeps a sentence above the field, because it is an instruction and not a heading", () => {
    const markdown = "{{queue}}\n\nReact with a clown to be put on hold!\n{{held}}\nThanks";
    expect(text(markdown, 0)).toBe("- gamma\n\nReact with a clown to be put on hold!\nThanks");
  });

  test("keeps a heading that belongs to the previous lines, which are not a paragraph of their own", () => {
    expect(text("{{queue}}\nNext up\n{{held}}\nEnd", 0)).toBe("- gamma\nNext up\nEnd");
  });

  test("leaves the field alone when it shares a line with another field", () => {
    const markdown = "{{queue}} and {{held}}";
    expect(text(markdown, 0)).toBe("- gamma and ```\n(none)\n```");
  });

  test("removes every Holding field in the message", () => {
    expect(text("A\n\nhold:\n{{held}}\n\nB\n\nstill holding:\n{{held}}\n\nC", 0)).toBe("A\n\nB\n\nC");
  });

  test("works with Windows line endings, which are normalized first", () => {
    expect(text("{{queue}}\r\n\r\nhold:\r\n{{held}}\r\nEnd", 0)).toBe("- gamma\nEnd");
  });

  test("changes nothing for a template that has no Holding field", () => {
    const markdown = "{{queue}}\n\nSee you!";
    expect(withoutHoldingSection(markdown)).toBe(markdown);
    expect(text(markdown, 0)).toBe(text(markdown, 2));
  });

  test("does not change the other warnings, and an unknown field is still reported", () => {
    const { warnings } = renderDiscordExport(snapshotWith("{{nope}}\nhold:\n{{held}}", 0));
    expect(warnings).toContain("Unknown template fields will be copied verbatim.");
  });
});

describe("the template-level choice to show an empty Holding", () => {
  test("a row format that says what an empty list reads keeps the section", () => {
    const markdown = "{{queue}}\n\n**ON HOLD**\n{{held}}\n\nEnd";
    const lists = { held: { ...rows, empty: "(nobody)" } };
    expect(text(markdown, 0, lists)).toBe("- gamma\n\n**ON HOLD**\n(nobody)\n\nEnd");
    expect(text(markdown, 1, lists)).toBe("- gamma\n\n**ON HOLD**\n↳ holda\n\nEnd");
  });

  test("an empty text means nothing to show, so the section is hidden", () => {
    const markdown = "{{queue}}\n\n**ON HOLD**\n{{held}}\n\nEnd";
    expect(text(markdown, 0, { held: { ...rows, empty: "" } })).toBe("- gamma\n\nEnd");
  });

  test("only the Holding list is affected, so an empty waiting list keeps its own behavior", () => {
    const markdown = "Waiting:\n{{queue}}\nEnd";
    const lists = { queue: { prefix: "", suffix: "", separator: "\n", includesNext: true, empty: "(none)" } };
    const base = snapshotWith(markdown, 0, lists);
    const none = { ...base, session: { ...base.session, queue: { active: [], held: [] } } };
    expect(renderDiscordExport(none).text).toBe("Waiting:\n(none)\nEnd");
  });
});

describe("the rule on its own", () => {
  test.each([
    ["a", "a"],
    ["{{held}}", ""],
    ["hold:\n{{held}}", ""],
    ["A\n\nhold:\n{{held}}\nB", "A\nB"],
    ["A\n\nhold:\n{{held}}\n\nB", "A\n\nB"],
    ["A\nhold:\n{{held}}\nB", "A\nB"],
    ["A\nGo!\n{{held}}\nB", "A\nGo!\nB"],
    ["A\n\n{{ held }}\n\nB", "A\n\nB"],
    ["A\n\n{{held}} {{queue}}\n\nB", "A\n\n{{held}} {{queue}}\n\nB"],
  ])("%j becomes %j", (input, expected) => {
    expect(withoutHoldingSection(input)).toBe(expected);
  });
});
