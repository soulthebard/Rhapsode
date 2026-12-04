/**
 * Phase 9.1: the waiting queue and Holding in the announcement are written by each singer's preferred name. A free-form
 * name must never mention anyone, format the message, or end a code block. Fictional singers throughout.
 */
import { describe, expect, test } from "vitest";
import { applyCorrections, interpret, NO_CORRECTIONS, recognizeAnnouncement } from "./announcement-import";
import { AT_SIGN_OMITTED, renderDiscordExport } from "./discord-export";
import { parseAnnouncement } from "./discord-markdown";
import type { Block, Inline } from "./discord-markdown";
import { emptySnapshot } from "./model";
import type { ListStyle, Singer, Snapshot, TemplateLists } from "./model";
import { addToSession, updateQueue } from "./session-actions";

const ID = "998800112233445566";

interface Person { readonly username: string; readonly name?: string; readonly discordUserId?: string }

/** The first two are Now Playing and Next in Line. `holding` are put on hold. */
function party(waiting: readonly Person[], holding: readonly Person[] = []): Snapshot {
  const people = [{ username: "lead", name: "Lead Voice", discordUserId: ID }, { username: "second", name: "Second Voice" }, ...waiting, ...holding];
  const added = addToSession(emptySnapshot(), [], people.map(({ username, discordUserId }) =>
    ({ entryId: `e-${username}`, newSingerId: username, username, ...(discordUserId ? { discordUserId } : {}) })));
  if (!added.change) throw new Error(added.message);
  let { snapshot, history } = added.change;
  for (const { username } of holding) {
    const held = updateQueue(snapshot, history, { type: "hold", entryId: `e-${username}` });
    if (!held.change) throw new Error(held.message);
    ({ snapshot, history } = held.change);
  }
  const named = new Map(people.flatMap((person) => person.name ? [[person.username, person.name] as const] : []));
  const directory: readonly Singer[] = snapshot.durable.directory.map((singer) => {
    const name = named.get(singer.id);
    return name ? { ...singer, aliases: [name], displayAlias: name } : singer;
  });
  return { ...snapshot, durable: { ...snapshot.durable, directory } };
}

function withTemplate(snapshot: Snapshot, markdown: string, lists?: TemplateLists): Snapshot {
  return { ...snapshot, durable: { ...snapshot.durable,
    templates: [{ id: "t", name: "Saved", markdown, ...(lists ? { lists } : {}) }],
    settings: { ...snapshot.durable.settings, discordExport: { templateId: "t" } } } };
}

const style = (change: Partial<ListStyle> = {}): ListStyle => ({ prefix: "- ", suffix: "", separator: "\n", ...change });

/** The characters Discord would show, ignoring formatting. */
const shown = (nodes: readonly Inline[]): string => nodes.map((node) =>
  "content" in node ? shown(node.content) : "text" in node ? node.text : `MENTION ${node.id}`).join("");
const kinds = (nodes: readonly Inline[]): string[] => nodes.flatMap((node) =>
  "content" in node ? [node.kind, ...kinds(node.content)] : node.kind === "text" ? [] : [node.kind]);
const listItems = (blocks: readonly Block[]) => blocks.flatMap((block) => block.kind === "list" ? block.items : []);

describe("the default queue and Holding", () => {
  const snapshot = party(
    [{ username: "marrow.lark", name: "Soul the Bard" }, { username: "tide_wright" }, { username: "ember", name: "Ātlas Ünal ✨ 歌" }],
    [{ username: "quill_9", name: "McKenzie O'Dell" }, { username: "moss_fox" }],
  );

  test("write the preferred name in its own capitalization, and the username when none is chosen", () => {
    const { text, warnings } = renderDiscordExport(snapshot);
    expect(text).toContain("- Soul the Bard\n- tide\\_wright\n- Ātlas Ünal ✨ 歌\n");
    expect(text).toContain("```\n- McKenzie O'Dell\n- moss_fox\n```");
    expect(warnings).toEqual([]);
  });

  test("leave Now Playing and Next in Line as they were: an ID mention, or the username", () => {
    expect(renderDiscordExport(snapshot).text.split("\n").slice(0, 2)).toEqual([`# Now Playing: <@${ID}>`, "## Next in line: @second"]);
  });

  test("show the username again once the preferred name is cleared", () => {
    const cleared = { ...snapshot, durable: { ...snapshot.durable,
      directory: snapshot.durable.directory.map(({ displayAlias: _shown, ...singer }) => singer) } };
    expect(renderDiscordExport(cleared).text).toContain("- marrow.lark\n- tide\\_wright\n- ember");
  });
});

describe("free-form names outside code", () => {
  const awkward = [
    "**Boss**", "_snake_ case", "~~gone~~", "||secret||", "`tick`", "[link](here)", "back\\slash", "# Heading", "-# small",
    "- dashed", "+ plus", "1. First", "everyone", "```fence",
  ];

  test.each(awkward)("%s is shown literally, with no formatting and no mention", (name) => {
    const { text } = renderDiscordExport(withTemplate(party([{ username: "target", name }]), "{{queue}}"));
    const [item, ...rest] = listItems(parseAnnouncement(text));
    expect(rest).toEqual([]);
    expect(shown(item ?? [])).toBe(name);
    expect(kinds(item ?? [])).toEqual([]);
    expect(text).not.toContain("@");
  });

  test("a name cannot start a heading or a list when the row has no prefix", () => {
    const snapshot = withTemplate(party([{ username: "a1", name: "# Big" }, { username: "a2", name: "- item" }, { username: "a3", name: "2. two" }]),
      "{{queue}}", { queue: { ...style({ prefix: "" }), includesNext: false } });
    const { text } = renderDiscordExport(snapshot);
    expect(text).toBe("\\# Big\n\\- item\n2\\. two");
    expect(parseAnnouncement(text).every((block) => block.kind === "line")).toBe(true);
  });
});

describe("free-form names inside code", () => {
  test("a name cannot end the Holding code block, and is otherwise written as it is", () => {
    const { text } = renderDiscordExport(party([], [{ username: "a1", name: "``` # out" }, { username: "a2", name: "x_*y*" }]));
    expect(text).toContain("```\n- ˋˋˋ # out\n- x_*y*\n```\n# HOW TO QUEUE");
    const code = parseAnnouncement(text).find((block) => block.kind === "code");
    expect(code).toMatchObject({ text: "- ˋˋˋ # out\n- x_*y*" });
  });

  test.each([
    ["a template's own code block", "```\n{{queue}}\n```", {}],
    ["inline code in the template", "`{{queue}}`", { prefix: "" }],
    ["inline code in the row's own prefix", "{{queue}}", { prefix: "`", suffix: "`" }],
  ] as const)("%s gets no backslashes, and a backtick cannot close it", (_name, markdown, change) => {
    const snapshot = withTemplate(party([{ username: "a1", name: "a`b_c" }]), markdown, { queue: { ...style(change), includesNext: false } });
    const { text } = renderDiscordExport(snapshot);
    expect(text).toContain("aˋb_c");
    expect(text).not.toContain("\\");
  });

  test("the default queue rows inside a template's code block are written the same way", () => {
    expect(renderDiscordExport(withTemplate(party([{ username: "a1", name: "a`b_c" }]), "```\n{{queue}}\n```")).text)
      .toBe("```\n- aˋb_c\n```");
  });
});

describe("a template's own list formatting", () => {
  const snapshot = party([{ username: "marrow.lark", name: "Soul the Bard" }, { username: "tide_wright" }], [{ username: "quill", name: "Quill" }]);

  test("keeps numbering, prefixes, suffixes, separators and order, including Next in Line when the list repeats it", () => {
    const lists: TemplateLists = {
      queue: { ...style({ prefix: "> ", suffix: " 🎶", separator: "\n", numbering: { start: 1, pad: 2, after: ") " } }), includesNext: true },
      held: style({ prefix: "• ", separator: " | " }),
    };
    expect(renderDiscordExport(withTemplate(snapshot, "{{queue}}\nHolding: {{held}}", lists)).text)
      .toBe("> 01) Second Voice 🎶\n> 02) Soul the Bard 🎶\n> 03) tide\\_wright 🎶\nHolding: • Quill");
  });

  test("an @ written before the name stays for usernames and is left out for preferred names", () => {
    const { text, warnings } = renderDiscordExport(withTemplate(snapshot, "{{queue}}", { queue: { ...style({ prefix: "- @" }), includesNext: false } }));
    expect(text).toBe("- Soul the Bard\n- @tide\\_wright");
    expect(warnings).toEqual([AT_SIGN_OMITTED]);
  });

  test.each(["everyone", "here", "Everyone", "here we go", "Moderators"])("a preferred name of %s cannot become a mention", (name) => {
    const base = party([{ username: "a1", name }, { username: "a2", name }]);
    for (const [markdown, change] of [
      ["{{queue}}", { prefix: "@" }],
      ["{{queue}}", { prefix: "", numbering: { start: 1, pad: 0, after: " @" } }],
      ["{{queue}}", { prefix: "<@", suffix: ">" }],
      ["@{{queue}}", { prefix: "", separator: " @" }],
    ] as const) {
      const { text, warnings } = renderDiscordExport(withTemplate(base, markdown, { queue: { ...style(change), includesNext: false } }));
      expect(text.toLowerCase(), JSON.stringify(change)).not.toContain(`@${name.toLowerCase()}`);
      expect(text.split(name).length - 1).toBe(2);
      expect(warnings).toContain(AT_SIGN_OMITTED);
    }
  });
});

describe("importing Rhapsode's own announcement again", () => {
  test("the preferred names are recognized as the saved singers", () => {
    const snapshot = party([{ username: "marrow.lark", name: "Soul the Bard" }, { username: "tide_wright", name: "Tide" }],
      [{ username: "quill", name: "Quill Ember" }]);
    const { text } = renderDiscordExport(snapshot);
    const recognition = recognizeAnnouncement(text, snapshot.durable.directory);
    const { entries } = applyCorrections(recognition, NO_CORRECTIONS, snapshot.durable.directory);
    const names = entries.filter(({ role }) => role === "waiting" || role === "held").map(({ span }) => span?.token.raw);
    expect(names).toEqual(["Soul the Bard", "Tide", "Quill Ember"]);
    const result = interpret(recognition, NO_CORRECTIONS, snapshot, "queue");
    expect(result.queue?.rows.map(({ resolution }) => resolution.kind === "known" ? resolution.singer.username : resolution.kind))
      .toEqual(["lead", "second", "marrow.lark", "tide_wright", "quill"]);
  });
});
