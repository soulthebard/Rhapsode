/**
 * The group cast announcement names its singers and mentions nobody by default, because a server may limit mentions.
 * A template can ask for mentions with the cast_mentions field. Now Playing and Next in Line are unchanged.
 */
import { describe, expect, test } from "vitest";
import { effectiveCatalog } from "./catalog";
import { changeExport, renderCastAnnouncement, renderDiscordExport, selectedTemplate } from "./discord-export";
import { emptySnapshot } from "./model";
import type { Snapshot } from "./model";
import type { UndoEntry } from "./queue";
import { addToSession, chooseSong, commitCast } from "./session-actions";
import type { SessionResult } from "./session-actions";

const ID_ALPHA = "998800112233445566";
const ID_BETA = "998800112233445577";
const SONG = "epic:song:full-speed-ahead";

type State = { snapshot: Snapshot; history: readonly UndoEntry[] };
const step = (result: SessionResult): State => {
  if (!result.change) throw new Error(result.message);
  return result.change;
};

/**
 * alpha (Discord ID, chosen name "Captain Pancakes") is Now Playing, beta (ID, no chosen name) is Next in Line, then gamma
 * (a nickname saved but the username preferred) and delta (chosen name with underscores and capitals).
 */
function casted(): Snapshot {
  const added = step(addToSession(emptySnapshot(), [], [
    { entryId: "e-alpha", newSingerId: "alpha", username: "alpha", discordUserId: ID_ALPHA },
    { entryId: "e-beta", newSingerId: "beta", username: "beta", discordUserId: ID_BETA },
    { entryId: "e-gamma", newSingerId: "gamma", username: "gamma" },
    { entryId: "e-delta", newSingerId: "delta", username: "delta" },
  ]));
  const shown: Record<string, Partial<Snapshot["durable"]["directory"][number]>> = {
    alpha: { aliases: ["Captain Pancakes"], displayAlias: "Captain Pancakes" },
    gamma: { aliases: ["Gamma Ray"] },
    delta: { aliases: ["McKenzie_K"], displayAlias: "McKenzie_K" },
  };
  const named: Snapshot = { ...added.snapshot, durable: { ...added.snapshot.durable,
    directory: added.snapshot.durable.directory.map((singer) => ({ ...singer, ...shown[singer.id] })) } };
  const chosen = step(chooseSong(named, added.history, SONG));
  return step(commitCast(chosen.snapshot, chosen.history, {
    roles: [
      { characterId: "epic:char:odysseus", singerIds: ["alpha"] },
      { characterId: "epic:char:eurylochus", singerIds: ["beta", "gamma"] },
      { characterId: "epic:char:soldiers", singerIds: ["delta", "alpha"] },
    ],
    customRoles: [{ id: "c1", name: "Narrator", singerIds: ["gamma"] }],
  }, [])).snapshot;
}

const withTemplate = (snapshot: Snapshot, markdown: string): Snapshot => ({ ...snapshot, durable: { ...snapshot.durable,
  templates: [{ id: "t", name: "Saved", markdown }], settings: { ...snapshot.durable.settings, discordExport: { templateId: "t" } } } });
const castOf = (snapshot: Snapshot, mentions?: boolean) =>
  renderCastAnnouncement(snapshot.session.performance, effectiveCatalog(), snapshot.durable.directory, mentions ? { mentions } : {});

describe("the default cast announcement", () => {
  test("writes each singer by the name chosen for them, in the capitalization it was saved in, and by username when none is chosen", () => {
    const { text } = castOf(casted());
    expect(text).toBe([
      "# Full Speed Ahead",
      "**Odysseus:** Captain Pancakes",
      "**Eurylochus:** beta, gamma",
      "**Polites:** Unassigned",
      // Underscores are escaped so Markdown cannot turn them into italics, the same as in the queue lists.
      "**Soldiers:** McKenzie\\_K, Captain Pancakes",
      "**Narrator:** gamma",
    ].join("\n"));
  });

  test("mentions nobody: no ID markup, no @, and no Discord ID appears, even for a singer who has one", () => {
    const { text } = castOf(casted());
    expect(text).not.toMatch(/<@|@/);
    expect(text).not.toContain(ID_ALPHA);
    expect(text).not.toContain(ID_BETA);
  });

  test("a saved name that holds mention markup or a mass mention is written literally and cannot ping anyone", () => {
    const snapshot = casted();
    const hostile: Snapshot = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer) =>
      singer.id === "alpha" ? { ...singer, aliases: ["<@123456789012345678> @everyone @here"], displayAlias: "<@123456789012345678> @everyone @here" } : singer) } };
    const { text } = castOf(hostile);
    expect(text).toContain("**Odysseus:** \\<\\@123456789012345678\\> \\@everyone \\@here");
    // Every @ and < in the line is escaped, so Discord reads them as text.
    expect(text.replace(/\\[<@>]/g, "")).not.toMatch(/[<@>]/);
  });

  test("a singer without a usable username is still reported, not silently dropped", () => {
    const snapshot = casted();
    const broken: Snapshot = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer) =>
      singer.id === "gamma" ? { ...singer, username: "Bad Name" } : singer) } };
    const { text, warnings } = castOf(broken);
    expect(text).toContain("**Eurylochus:** beta, (Unknown singer)");
    expect(warnings.join(" ")).toMatch(/no usable username/);
  });

  test("changes nobody's identity or the casting: the same singers fill the same roles, and the saved data is not touched", () => {
    const snapshot = casted();
    const before = JSON.stringify(snapshot);
    castOf(snapshot);
    renderDiscordExport(withTemplate(snapshot, "{{cast}}"));
    expect(JSON.stringify(snapshot)).toBe(before);
    expect(snapshot.session.performance).toMatchObject({ mode: "group", cast: expect.arrayContaining([
      { characterId: "epic:char:odysseus", singerIds: ["alpha"] },
      { characterId: "epic:char:eurylochus", singerIds: ["beta", "gamma"] },
      { characterId: "epic:char:soldiers", singerIds: ["delta", "alpha"] },
    ]) });
    expect(snapshot.durable.directory.find(({ id }) => id === "alpha")).toMatchObject({ username: "alpha", discordUserId: ID_ALPHA });
  });
});

describe("mentions stay available where a template asks for them", () => {
  test("cast_mentions writes the earlier announcement: an ID mention when the singer has an ID, and @username when not", () => {
    const { text } = castOf(casted(), true);
    expect(text).toBe([
      "# Full Speed Ahead",
      `**Odysseus:** <@${ID_ALPHA}>`,
      `**Eurylochus:** <@${ID_BETA}>, @gamma`,
      "**Polites:** Unassigned",
      `**Soldiers:** @delta, <@${ID_ALPHA}>`,
      "**Narrator:** @gamma",
    ].join("\n"));
  });

  test("one template can use both fields, and a saved template is neither rewritten nor made to fail", () => {
    const snapshot = withTemplate(casted(), "Cast:\n{{cast}}\n\nPing the cast:\n{{cast_mentions}}");
    const shown = renderDiscordExport(snapshot);
    expect(shown.text).toBe(`Cast:\n${castOf(snapshot).text}\n\nPing the cast:\n${castOf(snapshot, true).text}`);
    expect(shown.warnings).toEqual([]);
    // The saved text is exactly what the manager saved. Nothing migrates it.
    expect(selectedTemplate(snapshot)?.markdown).toBe("Cast:\n{{cast}}\n\nPing the cast:\n{{cast_mentions}}");
  });

  test("an existing saved template with the cast field now names the cast and still renders without a warning", () => {
    const shown = renderDiscordExport(withTemplate(casted(), "{{current}}\n{{cast}}\nEnd"));
    expect(shown.text).toBe(`<@${ID_ALPHA}>\n${castOf(casted()).text}\nEnd`);
    expect(shown.warnings).toEqual([]);
  });

  test("the template editor accepts the cast_mentions field and lists it among the fields it knows", () => {
    const saved = changeExport(casted(), { type: "save-template", create: true,
      template: { id: "new", name: "Ping the cast", markdown: "{{cast_mentions}}" } });
    expect(saved.kind).toBe("changed");
    const refused = changeExport(casted(), { type: "save-template", create: true,
      template: { id: "new", name: "Typo", markdown: "{{cast_mention}}" } });
    expect(refused).toMatchObject({ kind: "rejected", message: expect.stringContaining("cast_mentions") });
  });

  test("without a group cast either cast field leaves nothing behind, not even a blank line", () => {
    const solo = { ...casted(), session: { ...casted().session, performance: { mode: "unspecified" as const } } };
    expect(renderDiscordExport(withTemplate(solo, "Now {{current}}\n{{cast}}\n{{cast_mentions}}\nEnd")).text).toBe(`Now <@${ID_ALPHA}>\nEnd`);
  });
});

describe("Now Playing and Next in Line are unchanged", () => {
  test("they are still written as an ID mention, or @username without an ID, whatever name is chosen", () => {
    const snapshot = withTemplate(casted(), "Now {{current}} Next {{next}}\n{{cast}}");
    const { text } = renderDiscordExport(snapshot);
    expect(text.split("\n")[0]).toBe(`Now <@${ID_ALPHA}> Next <@${ID_BETA}>`);
    // alpha has a chosen name, and it is not used where they are pinged.
    expect(text.split("\n")[0]).not.toContain("Captain Pancakes");

    const noId: Snapshot = { ...snapshot, durable: { ...snapshot.durable, directory: snapshot.durable.directory.map((singer) =>
      singer.id === "beta" ? { id: singer.id, username: singer.username } : singer) } };
    expect(renderDiscordExport(noId).text.split("\n")[0]).toBe(`Now <@${ID_ALPHA}> Next @beta`);
  });

  test("the default template, which has no cast field, announces exactly what it did", () => {
    const { text } = renderDiscordExport(casted());
    expect(text).toContain(`# Now Playing: <@${ID_ALPHA}>`);
    expect(text).toContain(`## Next in line: <@${ID_BETA}>`);
    expect(text).not.toContain("Full Speed Ahead");
  });
});
