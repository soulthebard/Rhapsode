/** Version 7 storage: the widened theme setting, its validation, and the migration of every earlier record. */
import "fake-indexeddb/auto";
import { describe, expect, test } from "vitest";
import { createHandoff } from "../domain/handoff";
import { defaultTheme, emptySnapshot } from "../domain/model";
import type { CustomPalette, Snapshot, ThemeSettings } from "../domain/model";
import { THEME_LIMITS, chosenPaletteId, withMode } from "../domain/theme-settings";
import { legacySession, legacySettings, migratedTheme } from "./legacy-fixtures";
import { decodeBackup, decodeSnapshot, encodeBackup } from "./snapshot";
import { commitWorkspace, loadWorkspace } from "./workspace";

const ORCHARD: CustomPalette = {
  id: "custom:orchard", name: "Orchard",
  dark: { canvas: "#1A2218", surface: "#27331F", accent: "#B6D86A", foreground: "#EEF3E4", secondary: "#D9805A" },
  light: { canvas: "#F2F5EA", surface: "#FBFCF6", accent: "#4F6B14", foreground: "#1F2A10" },
};

function withTheme(theme: unknown): unknown {
  const snapshot = emptySnapshot();
  return { ...snapshot, durable: { ...snapshot.durable, settings: { ...snapshot.durable.settings, theme } } };
}

/** An empty record as version 6 wrote it. */
function version6(theme: unknown) {
  const { durable, session } = emptySnapshot();
  return { version: 6, session: { ...legacySession(session), version: 2 }, durable: { ...durable, version: 6, settings: { ...legacySettings(durable.settings), theme } } };
}

const theme = (changes: Record<string, unknown>) => ({ ...defaultTheme(), ...changes });

describe("migrating a version 6 theme", () => {
  test.each([
    [{ mode: "adaptive" }, migratedTheme("adaptive")],
    [{ mode: "neutral" }, migratedTheme("neutral")],
    [{ mode: "fixed", themeId: "obsidian" }, migratedTheme("fixed", "obsidian")],
  ])("%j keeps its mode, shows the dark appearance it always had, and takes every other default", (saved, expected) => {
    const migrated = decodeSnapshot(version6(saved));
    expect(migrated.version).toBe(10);
    expect(migrated.durable.version).toBe(10);
    expect(migrated.durable.settings.theme).toEqual(expected);
    expect(migrated.durable.settings.theme.appearance).toBe("dark");
  });

  test("a saved fixed palette that no build knows is kept, as the earlier schema kept it", () => {
    const migrated = decodeSnapshot(version6({ mode: "fixed", themeId: "future-palette" }));
    expect(migrated.durable.settings.theme).toMatchObject({ mode: "fixed", themeId: "future-palette" });
  });

  test("version 6 data may not carry a version 7 theme field, and a malformed theme is refused", () => {
    expect(() => decodeSnapshot(version6({ mode: "adaptive", appearance: "light" }))).toThrow(/invalid values/);
    expect(() => decodeSnapshot(version6({ mode: "fixed" }))).toThrow(/invalid values/);
    expect(() => decodeSnapshot(version6({ mode: "adaptive", themeId: "obsidian" }))).toThrow(/invalid values/);
    expect(() => decodeSnapshot(version6({ mode: "loud" }))).toThrow(/invalid values/);
  });

  test("a version 6 backup file opens and is not changed by reading", () => {
    const file = JSON.stringify({ format: "rhapsode-backup", version: 1, snapshot: version6({ mode: "neutral" }) });
    const before = file;
    expect(decodeBackup(file).durable.settings.theme).toEqual(migratedTheme("neutral"));
    expect(file).toBe(before);
  });
});

describe("version 7 themes", () => {
  test("round-trip through a backup and through storage unchanged, custom palettes and assignments included", async () => {
    const saved: ThemeSettings = {
      ...defaultTheme(), mode: "fixed", themeId: ORCHARD.id, appearance: "light", intensity: "immersive", fullscreenIntensity: "inherit",
      base: "graphite", sectionPalettes: { "epic:saga:cut-song": "obsidian", "mine:saga:one": ORCHARD.id }, customPalettes: [ORCHARD],
    };
    const snapshot: Snapshot = { ...emptySnapshot(), durable: { ...emptySnapshot().durable,
      settings: { ...emptySnapshot().durable.settings, theme: saved } } };
    expect(decodeBackup(encodeBackup(snapshot))).toEqual(snapshot);
    const name = crypto.randomUUID();
    const initial = await loadWorkspace(name);
    if (initial.kind !== "ready") throw new Error("expected a ready workspace");
    await commitWorkspace(name, initial.revision, { snapshot, history: [] });
    const reopened = await loadWorkspace(name);
    expect(reopened).toMatchObject({ kind: "ready", snapshot });
  });

  test("a new installation saves the defaults", () => {
    expect(emptySnapshot().durable.settings.theme).toEqual(defaultTheme());
    expect(decodeSnapshot(emptySnapshot()).durable.settings.theme).toEqual(defaultTheme());
  });

  test.each([
    ["an unknown appearance", theme({ appearance: "auto" })],
    ["an unknown intensity", theme({ intensity: "loud" })],
    ["an unknown fullscreen intensity", theme({ fullscreenIntensity: "max" })],
    ["a base that is not a core palette", theme({ base: "obsidian" })],
    ["a missing field", (({ appearance: _appearance, ...rest }) => rest)(defaultTheme())],
    ["an extra field", theme({ accentColor: "#FFFFFF" })],
    ["Fixed without a palette", theme({ mode: "fixed" })],
    ["Adaptive with a palette", theme({ themeId: "obsidian" })],
    ["a section assigned a non-string", theme({ sectionPalettes: { "epic:saga:cut-song": 4 } })],
    ["a custom palette without the custom prefix", theme({ customPalettes: [{ ...ORCHARD, id: "obsidian" }] })],
    ["a custom palette with a color that is not hex", theme({ customPalettes: [{ ...ORCHARD, dark: { ...ORCHARD.dark, accent: "red" } }] })],
    ["a custom palette with a short hex", theme({ customPalettes: [{ ...ORCHARD, dark: { ...ORCHARD.dark, canvas: "#123" } }] })],
    ["a custom palette with a bad secondary", theme({ customPalettes: [{ ...ORCHARD, light: { ...ORCHARD.light, secondary: "#GG0000" } }] })],
    ["a custom palette with an extra key", theme({ customPalettes: [{ ...ORCHARD, extra: 1 }] })],
    ["a custom palette without a name", theme({ customPalettes: [{ ...ORCHARD, name: "  " }] })],
    ["a custom palette with an over-long name", theme({ customPalettes: [{ ...ORCHARD, name: "x".repeat(THEME_LIMITS.nameLength + 1) }] })],
    ["two custom palettes with one ID", theme({ customPalettes: [ORCHARD, ORCHARD] })],
    ["customPalettes that is not a list", theme({ customPalettes: {} })],
    ["too many custom palettes", theme({ customPalettes: Array.from({ length: THEME_LIMITS.customPalettes + 1 }, (_, index) => ({ ...ORCHARD, id: `custom:${index}` })) })],
    ["too many section assignments", theme({ sectionPalettes: Object.fromEntries(Array.from({ length: THEME_LIMITS.sectionPalettes + 1 }, (_, index) => [`s${index}`, "obsidian"])) })],
  ])("refuses %s", (_name, saved) => {
    expect(() => decodeSnapshot(withTheme(saved))).toThrow(/invalid values/);
  });

  test.each(["laurel", "graphite", "discord-inspired"])("accepts the core foundation %s and round-trips it through a backup", (base) => {
    const snapshot = decodeSnapshot(withTheme(theme({ base })));
    expect(snapshot.durable.settings.theme.base).toBe(base);
    expect(decodeBackup(encodeBackup(snapshot)).durable.settings.theme.base).toBe(base);
  });

  test("refuses a bundled musical palette as the foundation, and Neutral still resolves to Graphite with the Discord-inspired base", () => {
    expect(() => decodeSnapshot(withTheme(theme({ base: "palimpsest" })))).toThrow(/invalid values/);
    const saved = decodeSnapshot(withTheme(theme({ base: "discord-inspired", mode: "neutral" }))).durable.settings.theme;
    expect(chosenPaletteId(saved, "epic:saga:troy")).toBe("graphite");
  });

  test("accepts a section assignment to a palette that does not exist, which the theme then ignores", () => {
    const decoded = decodeSnapshot(withTheme(theme({ sectionPalettes: { "epic:saga:cut-song": "custom:gone" } })));
    expect(decoded.durable.settings.theme.sectionPalettes).toEqual({ "epic:saga:cut-song": "custom:gone" });
  });
});

describe("changing the mode", () => {
  const modes = ["adaptive", "fixed", "neutral"] as const;
  test.each(modes.flatMap((from) => modes.map((to) => [from, to] as const)))("%s to %s saves data that reads back", (from, to) => {
    const start = withMode({ ...defaultTheme(), customPalettes: [ORCHARD], sectionPalettes: { "epic:saga:cut-song": ORCHARD.id } }, from, "obsidian");
    const next = withMode(start, to, "graphite");
    expect(next.mode).toBe(to);
    expect("themeId" in next).toBe(to === "fixed");
    expect(next.customPalettes).toEqual([ORCHARD]);
    expect(next.sectionPalettes).toEqual({ "epic:saga:cut-song": ORCHARD.id });
    expect(decodeSnapshot(withTheme(next)).durable.settings.theme).toEqual(next);
  });
});

describe("what is shared", () => {
  test("a shared session carries no theme", () => {
    const snapshot: Snapshot = { ...emptySnapshot(), durable: { ...emptySnapshot().durable,
      settings: { ...emptySnapshot().durable.settings, theme: { ...defaultTheme(), customPalettes: [ORCHARD] } } } };
    const shared = JSON.stringify(createHandoff(snapshot, new Date("2026-12-02T10:00:00.000Z")));
    expect(shared).not.toMatch(/appearance|intensity|customPalettes|Orchard|fullscreenIntensity|sectionPalettes/);
  });
});
