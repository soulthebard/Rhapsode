/**
 * Schema 8 added the choice to leave the wheel link out. Saved data from schema 7 and earlier keeps what it had: a custom
 * address stays custom, and no address means the Rhapsode wheel. A backup round-trips each of the three states.
 */
import { describe, expect, test } from "vitest";
import { emptySnapshot } from "../domain/model";
import type { Snapshot } from "../domain/model";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";

const template = { id: "t1", name: "Announcements", markdown: "Up: {{current}}\n{{wheel_link}}" };
const withSettings = (settings: Record<string, unknown>): Snapshot => {
  const base = emptySnapshot();
  const { externalWheelUrl: _unused, ...rest } = base.durable.settings;
  return { ...base, durable: { ...base.durable, templates: [template],
    settings: { ...rest, discordExport: { templateId: "t1" }, ...settings } } };
};
/** What schema 7 wrote: the same data, at the older version, and without the new key. */
const asVersion7 = (snapshot: Snapshot) => {
  const copy = JSON.parse(JSON.stringify(snapshot));
  copy.version = 7;
  copy.durable.version = 7;
  copy.session.version = 2;
  delete copy.session.earlierPerformedSongIds;
  delete copy.durable.settings.wheelLinkOmitted;
  return copy;
};

describe("saved data from before the choice existed", () => {
  test("a custom address stays custom, and the saved template is exactly as it was", () => {
    const read = decodeSnapshot(asVersion7(withSettings({ externalWheelUrl: "https://wheel.example.test/mine" })));
    expect(read.version).toBe(10);
    expect(read.durable.version).toBe(10);
    expect(read.durable.settings.externalWheelUrl).toBe("https://wheel.example.test/mine");
    expect(read.durable.settings).not.toHaveProperty("wheelLinkOmitted");
    expect(read.durable.templates).toEqual([template]);
    expect(read.durable.settings.discordExport).toEqual({ templateId: "t1" });
  });

  test("no saved address means the Rhapsode wheel, with the link not omitted", () => {
    const read = decodeSnapshot(asVersion7(withSettings({})));
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(read.durable.settings).not.toHaveProperty("wheelLinkOmitted");
  });

  test("an older version cannot carry the new key, so it is refused rather than guessed at", () => {
    const old = asVersion7(withSettings({}));
    old.durable.settings.wheelLinkOmitted = true;
    expect(() => decodeSnapshot(old)).toThrow();
  });
});

describe("the three states in schema 8", () => {
  test("each round-trips through a backup, unchanged", () => {
    for (const settings of [{}, { externalWheelUrl: "https://wheel.example.test/mine" }, { wheelLinkOmitted: true }]) {
      const snapshot = withSettings(settings);
      expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    }
  });

  test("leaving the link out is kept as a choice, and is not read as a missing address", () => {
    const read = decodeBackup(encodeBackup(withSettings({ wheelLinkOmitted: true })));
    expect(read.durable.settings.wheelLinkOmitted).toBe(true);
    expect(read.durable.settings).not.toHaveProperty("externalWheelUrl");
  });

  test("an address and the choice to omit the link together are refused, as is any value but true", () => {
    expect(() => decodeBackup(encodeBackup(withSettings({ wheelLinkOmitted: true, externalWheelUrl: "https://wheel.example.test/" })))).toThrow();
    expect(() => decodeBackup(encodeBackup(withSettings({ wheelLinkOmitted: false })))).toThrow();
    expect(() => decodeBackup(encodeBackup(withSettings({ wheelLinkOmitted: "yes" })))).toThrow();
  });
});
