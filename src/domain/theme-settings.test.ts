import { describe, expect, test } from "vitest";
import { defaultTheme } from "./model";
import { themeCss, THEME_FADE_MS } from "./theme-css";
import type { CustomPalette, ThemeSettings } from "./model";
import { PALETTES, deriveTokens, mix, paletteColors } from "./theme";
import type { Appearance, PaletteId } from "./theme";
import {
  chosenPaletteId, isKnownPalette, resolveAppearance, resolveIntensity, resolveTheme, sectionPaletteId, transitionLegible,
} from "./theme-settings";

const theme = (changes: Partial<ThemeSettings> = {}): ThemeSettings => ({ ...defaultTheme(), ...changes }) as ThemeSettings;
const CUT = "epic:saga:cut-song";
const TROY = "epic:saga:troy";
const VENGEANCE = "epic:saga:vengeance";
const ids = Object.keys(PALETTES) as PaletteId[];

const ORCHARD: CustomPalette = {
  id: "custom:orchard", name: "Orchard",
  dark: { canvas: "#1A2218", surface: "#27331F", accent: "#B6D86A", foreground: "#EEF3E4" },
};

describe("appearance", () => {
  test("System follows the device, and Light and Dark ignore it", () => {
    expect(resolveAppearance("system", true)).toBe("dark");
    expect(resolveAppearance("system", false)).toBe("light");
    expect(resolveAppearance("light", true)).toBe("light");
    expect(resolveAppearance("dark", false)).toBe("dark");
  });

  test("a new installation is System, Tinted, Laurel, with Immersive fullscreen", () => {
    expect(defaultTheme()).toEqual({
      mode: "adaptive", appearance: "system", intensity: "tinted", fullscreenIntensity: "immersive",
      base: "laurel", sectionPalettes: {}, customPalettes: [],
    });
  });

  test("a change of the system appearance changes the resolved colors without touching the saved theme", () => {
    const saved = theme();
    const before = JSON.stringify(saved);
    expect(resolveTheme(saved, { systemDark: true }).colors.canvas).toBe(PALETTES.laurel.canvas);
    expect(resolveTheme(saved, { systemDark: false }).colors.canvas).not.toBe(PALETTES.laurel.canvas);
    expect(JSON.stringify(saved)).toBe(before);
  });
});

describe("adaptive palettes follow the committed section", () => {
  test("EPIC's sagas use their approved palettes, and nothing committed uses the foundation", () => {
    expect(resolveTheme(theme(), { systemDark: true, sectionId: TROY }).paletteId).toBe("burning-troy");
    expect(resolveTheme(theme(), { systemDark: true, sectionId: VENGEANCE }).paletteId).toBe("poseidons-trident");
    expect(resolveTheme(theme(), { systemDark: true }).paletteId).toBe("laurel");
    expect(resolveTheme(theme({ base: "graphite" }), { systemDark: true }).paletteId).toBe("graphite");
  });

  test("the Cut Song Saga and a manager's own section use the foundation until the manager assigns a palette", () => {
    expect(resolveTheme(theme(), { systemDark: true, sectionId: CUT }).paletteId).toBe("laurel");
    expect(resolveTheme(theme(), { systemDark: true, sectionId: "mine:saga:one" }).paletteId).toBe("laurel");
    const assigned = theme({ sectionPalettes: { [CUT]: "obsidian" } });
    expect(resolveTheme(assigned, { systemDark: true, sectionId: CUT }).paletteId).toBe("obsidian");
    expect(resolveTheme(assigned, { systemDark: true, sectionId: TROY }).paletteId).toBe("burning-troy");
  });

  test("an assignment can use a custom palette, and one that no longer exists is ignored", () => {
    const withCustom = theme({ sectionPalettes: { [CUT]: ORCHARD.id }, customPalettes: [ORCHARD] });
    expect(resolveTheme(withCustom, { systemDark: true, sectionId: CUT }).paletteId).toBe(ORCHARD.id);
    const dangling = theme({ sectionPalettes: { [CUT]: "custom:gone", [TROY]: "unknown" } });
    expect(resolveTheme(dangling, { systemDark: true, sectionId: CUT }).paletteId).toBe("laurel");
    expect(resolveTheme(dangling, { systemDark: true, sectionId: TROY }).paletteId).toBe("burning-troy");
  });

  test("a section named like an object property does not reach the prototype", () => {
    for (const sectionId of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
      expect(sectionPaletteId(theme(), sectionId)).toBeUndefined();
      expect(resolveTheme(theme(), { systemDark: true, sectionId }).paletteId).toBe("laurel");
    }
  });
});

describe("fixed and neutral", () => {
  test("Fixed keeps its palette whatever the song", () => {
    const fixed = theme({ mode: "fixed", themeId: "obsidian" });
    for (const sectionId of [undefined, TROY, CUT]) {
      expect(resolveTheme(fixed, { systemDark: true, ...(sectionId ? { sectionId } : {}) }).paletteId).toBe("obsidian");
    }
  });

  test("Fixed falls back to the foundation for a palette that is unknown, including property names", () => {
    for (const themeId of ["unknown", "toString", "custom:missing", ""]) {
      expect(chosenPaletteId(theme({ mode: "fixed", themeId }), TROY)).toBe("laurel");
    }
    expect(chosenPaletteId(theme({ mode: "fixed", themeId: "gone", base: "graphite" }), TROY)).toBe("graphite");
  });

  test("Fixed can use a custom palette", () => {
    const fixed = theme({ mode: "fixed", themeId: ORCHARD.id, customPalettes: [ORCHARD] });
    expect(isKnownPalette(fixed, ORCHARD.id)).toBe(true);
    expect(resolveTheme(fixed, { systemDark: true }).paletteId).toBe(ORCHARD.id);
  });

  test("Neutral is always Graphite, ignoring the song and the foundation", () => {
    for (const base of ["laurel", "graphite"] as const) {
      for (const sectionId of [undefined, TROY, VENGEANCE]) {
        const effective = resolveTheme(theme({ mode: "neutral", base }), { systemDark: true, ...(sectionId ? { sectionId } : {}) });
        expect(effective.paletteId).toBe("graphite");
        expect(effective.colors.accent).toBe(PALETTES.graphite.accent);
      }
    }
  });
});

describe("intensity", () => {
  test("Subtle, Tinted and Immersive blend the saga toward the foundation, in either appearance", () => {
    for (const appearance of ["dark", "light"] as const) {
      const colorsAt = (intensity: ThemeSettings["intensity"]) =>
        resolveTheme(theme({ appearance, intensity }), { systemDark: true, sectionId: TROY }).colors;
      const laurel = paletteColors("laurel", appearance);
      const troy = paletteColors("burning-troy", appearance);
      expect(colorsAt("subtle").canvas).toBe(laurel.canvas);
      expect(colorsAt("tinted").canvas).toBe(mix(laurel.canvas, troy.canvas, 0.5));
      expect(colorsAt("immersive").canvas).toBe(troy.canvas);
      for (const intensity of ["subtle", "tinted", "immersive"] as const) expect(colorsAt(intensity).accent).toBe(troy.accent);
    }
  });

  test("a custom palette blends like a saga palette, and its missing light appearance is derived", () => {
    const custom = theme({ mode: "fixed", themeId: ORCHARD.id, customPalettes: [ORCHARD], appearance: "light", intensity: "immersive" });
    const effective = resolveTheme(custom, { systemDark: true });
    expect(effective.appearance).toBe("light");
    expect(effective.colors).not.toEqual(ORCHARD.dark);
    expect(deriveTokens(effective.colors, "light").foreground).toBeTruthy();
    const tinted = resolveTheme({ ...custom, intensity: "tinted" }, { systemDark: true });
    expect(tinted.colors.canvas).toBe(mix(paletteColors("laurel", "light").canvas, effective.colors.canvas, 0.5));
  });

  test("a custom palette's own light appearance is used as saved", () => {
    const light = { canvas: "#F2F5EA", surface: "#FBFCF6", accent: "#4F6B14", foreground: "#1F2A10" };
    const custom = theme({ mode: "fixed", themeId: ORCHARD.id, customPalettes: [{ ...ORCHARD, light }], appearance: "light", intensity: "immersive" });
    expect(resolveTheme(custom, { systemDark: false }).colors).toEqual(light);
  });

  test("fullscreen uses its own intensity, and Inherit follows the normal one", () => {
    const own = theme({ intensity: "subtle", fullscreenIntensity: "immersive" });
    expect(resolveIntensity(own, "normal")).toBe("subtle");
    expect(resolveIntensity(own, "fullscreen")).toBe("immersive");
    expect(resolveIntensity(theme({ intensity: "subtle", fullscreenIntensity: "inherit" }), "fullscreen")).toBe("subtle");
    expect(resolveIntensity(own, undefined)).toBe("subtle");
    const colors = (presentation: "normal" | "fullscreen") =>
      resolveTheme(own, { systemDark: true, sectionId: TROY, presentation }).colors.canvas;
    expect(colors("normal")).toBe(PALETTES.laurel.canvas);
    expect(colors("fullscreen")).toBe(PALETTES["burning-troy"].canvas);
  });
});

describe("fading between palettes", () => {
  const appearancesToCheck: Appearance[] = ["dark", "light"];

  test("every pair of built-in palettes stays legible in both appearances at every intensity", () => {
    const illegible: string[] = [];
    for (const appearance of appearancesToCheck) {
      for (const intensity of ["subtle", "tinted", "immersive"] as const) {
        for (const from of ids) {
          for (const to of ids) {
            const colors = (id: PaletteId) =>
              resolveTheme(theme({ mode: "fixed", themeId: id, appearance, intensity }), { systemDark: true }).colors;
            if (!transitionLegible(colors(from), colors(to))) illegible.push(`${appearance}/${intensity}: ${from} to ${to}`);
          }
        }
      }
    }
    expect(illegible).toEqual([]);
  });

  test("a pair that would pass through unreadable text is not faded", () => {
    const lightOnDark = { canvas: "#101010", surface: "#202020", accent: "#FFD060", foreground: "#F0F0F0" };
    const darkOnLight = { canvas: "#F0F0F0", surface: "#E0E0E0", accent: "#805000", foreground: "#101010" };
    expect(transitionLegible(lightOnDark, darkOnLight)).toBe(false);
    expect(transitionLegible(lightOnDark, lightOnDark)).toBe(true);
  });
});

describe("the stylesheet that fades the theme", () => {
  const roles = Object.keys(deriveTokens(paletteColors("laurel", "dark")));
  const css = themeCss(roles);

  test("registers and transitions exactly the tokens the theme derives, over the approved 300 ms", () => {
    expect(THEME_FADE_MS).toBe(300);
    const registered = [...css.matchAll(/@property --color-([\w-]+)/g)].map((match) => match[1]);
    const transitioned = [...css.matchAll(/--color-([\w-]+) 300ms/g)].map((match) => match[1]);
    expect(registered).toEqual(roles);
    expect(transitioned).toEqual(roles);
  });

  test("fades only colors, is off for reduced motion and for an immediate change, and follows the appearance", () => {
    expect(css).toContain("@media (prefers-reduced-motion: reduce) { :root { transition: none; } }");
    expect(css).toContain(":root[data-theme-instant] { transition: none; }");
    expect(css).toContain(':root[data-appearance="light"] { color-scheme: light; }');
    expect(css).not.toMatch(/transition:[^;]*\b(width|height|transform|top|left|margin|padding|opacity)\b/);
  });
});
