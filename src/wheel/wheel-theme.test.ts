import { describe, expect, it } from "vitest";
import { PALETTES } from "../domain/theme";
import { resolveTheme } from "../domain/theme-settings";
import { DEFAULT_WHEEL_THEME, WHEEL_PALETTE_CHOICES, parseWheelTheme, wheelThemeSettings } from "./wheel-theme";

describe("the public wheel's appearance preferences", () => {
  it("falls back to System and Laurel when nothing, or something unusable, is stored", () => {
    expect(parseWheelTheme(null, null)).toEqual(DEFAULT_WHEEL_THEME);
    expect(parseWheelTheme("sepia", "custom:stage-left")).toEqual(DEFAULT_WHEEL_THEME);
    expect(parseWheelTheme(42, {})).toEqual(DEFAULT_WHEEL_THEME);
  });

  it("repairs each preference on its own", () => {
    expect(parseWheelTheme("light", "nonsense")).toEqual({ appearance: "light", palette: "laurel" });
    expect(parseWheelTheme("junk", "obsidian")).toEqual({ appearance: "system", palette: "obsidian" });
  });

  it("offers exactly the bundled palettes, so the manager's own palettes can never appear", () => {
    expect(WHEEL_PALETTE_CHOICES.map((choice) => choice.id)).toEqual(Object.keys(PALETTES));
    expect(WHEEL_PALETTE_CHOICES).toHaveLength(13);
    expect(WHEEL_PALETTE_CHOICES.every((choice) => !choice.id.startsWith("custom:"))).toBe(true);
  });

  it("builds a Fixed, Immersive theme whose colors are the chosen palette's own", () => {
    const settings = wheelThemeSettings({ appearance: "dark", palette: "palimpsest" });
    expect(settings).toMatchObject({ mode: "fixed", themeId: "palimpsest", appearance: "dark", intensity: "immersive", sectionPalettes: {}, customPalettes: [] });
    expect(resolveTheme(settings, { systemDark: false }).colors.canvas).toBe(PALETTES.palimpsest.canvas);
  });
});
