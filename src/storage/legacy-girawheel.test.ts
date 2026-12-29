/**
 * The owner's saved GiraWheel address was the wheel link before Rhapsode's own wheel became the default. Reading it, from the
 * saved record or a backup, follows the new default. This uses the real retired list, not a stand-in. Every other address,
 * including other GiraWheel selections, an intentional omission and every template, is kept exactly.
 */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { renderDiscordExport } from "../domain/discord-export";
import { emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { DEFAULT_WHEEL_URL, RETIRED_DEFAULT_WHEEL_URLS } from "../domain/wheel-url";
import { readSnapshot, writeSnapshot } from "./indexed-db";
import { LEGACY_GIRAWHEEL_URL } from "./legacy-fixtures";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";

const imported = { id: "imported", name: "From Discord", markdown: "## Next: {{next}}\n{{queue}}\nReact with a heart!\n{{wheel_link}}" };
const customized = { id: "mine", name: "Mine", markdown: "Up: {{current}}\n{{wheel_link}}" };
const withSettings = (settings: Record<string, unknown>, templateId = "mine"): Snapshot => {
  const base = emptySnapshot();
  const { externalWheelUrl: _unused, ...rest } = base.durable.settings;
  return { ...base, durable: { ...base.durable, templates: [customized, imported],
    settings: { ...rest, discordExport: { templateId }, ...settings } } };
};
const line = (snapshot: Snapshot) => renderDiscordExport(snapshot).text.split("\n").pop();
const link = (url: string) => `-# [Click here to access a randomized wheel containing every song in Epic for your convenience.](<${url}>)`;
/** What an earlier build left in storage: the saved record itself, not a decoded copy. */
const stored = (snapshot: Snapshot) => JSON.parse(JSON.stringify(snapshot));
// The same address with one character changed, standing in for another GiraWheel selection.
const OTHER_SELECTION = `${LEGACY_GIRAWHEEL_URL.slice(0, -1)}J`;

describe("the retired list", () => {
  test("holds exactly the owner's address, and never the new default", () => {
    expect(RETIRED_DEFAULT_WHEEL_URLS).toEqual([LEGACY_GIRAWHEEL_URL]);
    expect(RETIRED_DEFAULT_WHEEL_URLS).not.toContain(DEFAULT_WHEEL_URL);
    expect(DEFAULT_WHEEL_URL).toBe("https://soulthebard.github.io/Rhapsode/wheel/");
  });
});

describe("the owner's saved GiraWheel address", () => {
  test("is read as the default from the saved record, and the announcement links to the Rhapsode wheel", async () => {
    const name = `legacy-giraweel-${Math.random()}`;
    await writeSnapshot(name, undefined, withSettings({ externalWheelUrl: LEGACY_GIRAWHEEL_URL }));
    const read = decodeSnapshot((await readSnapshot(name)).raw);
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(read.durable.settings).not.toHaveProperty("wheelLinkOmitted");
    expect(line(read)).toBe(link(DEFAULT_WHEEL_URL));
  });

  test("is restored from a backup as the default, and a backup made afterwards round-trips unchanged", () => {
    const restored = decodeBackup(encodeBackup(withSettings({ externalWheelUrl: LEGACY_GIRAWHEEL_URL })));
    expect(restored.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(line(restored)).toBe(link(DEFAULT_WHEEL_URL));
    expect(decodeBackup(encodeBackup(restored))).toEqual(restored);
  });

  test("is also read from the schema 7 data it was saved in", () => {
    const old = stored(withSettings({ externalWheelUrl: LEGACY_GIRAWHEEL_URL }));
    old.version = 7;
    old.durable.version = 7;
    old.session.version = 2;
    delete old.session.earlierPerformedSongIds;
    const read = decodeSnapshot(old);
    expect(read.version).toBe(10);
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(line(read)).toBe(link(DEFAULT_WHEEL_URL));
  });

  test("changes nothing more on later loads: reading, saving and reading again settle on the same data", () => {
    const first = decodeSnapshot(stored(withSettings({ externalWheelUrl: LEGACY_GIRAWHEEL_URL })));
    let again = first;
    for (let load = 0; load < 4; load += 1) again = decodeSnapshot(stored(again));
    expect(again).toEqual(first);
    expect(decodeBackup(encodeBackup(again))).toEqual(first);
    expect(line(again)).toBe(link(DEFAULT_WHEEL_URL));
  });

  test("leaves customized and imported templates, and the template in use, exactly as saved", () => {
    for (const templateId of ["mine", "imported"]) {
      const read = decodeSnapshot(stored(withSettings({ externalWheelUrl: LEGACY_GIRAWHEEL_URL }, templateId)));
      expect(read.durable.templates).toEqual([customized, imported]);
      expect(read.durable.settings.discordExport).toEqual({ templateId });
      expect(line(read)).toBe(link(DEFAULT_WHEEL_URL));
    }
  });
});

describe("everything else is the manager's own choice", () => {
  test("another GiraWheel selection, and any other custom address, is kept exactly and still used", () => {
    for (const url of [OTHER_SELECTION, "https://girawheel.com/", "https://girawheel.com/#w=other", `${LEGACY_GIRAWHEEL_URL}x`,
      "https://wheel.example.test/mine"]) {
      const read = decodeSnapshot(stored(withSettings({ externalWheelUrl: url })));
      expect(read.durable.settings.externalWheelUrl, url).toBe(url);
      expect(line(read), url).toBe(link(url));
      expect(decodeBackup(encodeBackup(read)).durable.settings.externalWheelUrl, url).toBe(url);
    }
  });

  test("an intentional omission is kept, and writes no link", () => {
    const read = decodeSnapshot(stored(withSettings({ wheelLinkOmitted: true })));
    expect(read.durable.settings.wheelLinkOmitted).toBe(true);
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(line(read)).toBe("Up: (none)");
    expect(decodeBackup(encodeBackup(read))).toEqual(read);
  });

  test("no saved address is the default, and it stays the default", () => {
    const read = decodeSnapshot(stored(withSettings({})));
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(line(read)).toBe(link(DEFAULT_WHEEL_URL));
  });
});
