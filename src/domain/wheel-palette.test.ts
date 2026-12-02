import { describe, expect, test } from "vitest";
import { EPIC_CATALOG } from "../catalog/epic";
import approvedPalettes from "../../docs/ui-ux.md?raw";
import { contrast, PALETTES } from "./theme";
import { fallbackColor, SAGA_COLORS, sectionColor, segmentPaint } from "./wheel-palette";

describe("wheel section colors", () => {
  test("every released EPIC saga has its own palette color", () => {
    const official = EPIC_CATALOG.sagas.filter(({ official: released }) => released);
    expect(official).toHaveLength(9);
    const colors = official.map(({ id }) => sectionColor(id, true));
    expect(new Set(colors).size).toBe(9);
  });

  test("every saga takes the accent of the palette the approved design table names for it", () => {
    // Read from the approved table itself, so a pairing cannot drift from it unnoticed.
    const rows = [...approvedPalettes.matchAll(/^\| EPIC \/ (\w+) \| ([^|]+?) \| `#[0-9A-F]{6}` \| `#[0-9A-F]{6}` \| `(#[0-9A-F]{6})` \| `#[0-9A-F]{6}` \|$/gm)];
    expect(rows.map((row) => row[1])).toEqual(["Troy", "Cyclops", "Ocean", "Circe", "Underworld", "Thunder", "Wisdom", "Vengeance", "Ithaca"]);
    for (const [, saga, name, accent] of rows) {
      const palette = Object.values(PALETTES).find((candidate) => candidate.name === name);
      expect(palette?.accent, `${name} in the palette table`).toBe(accent);
      expect(sectionColor(`epic:saga:${(saga as string).toLowerCase()}`, true), `${saga} Saga`).toBe(accent);
    }
  });

  test("Vengeance is Viridian and Crimson Current under its old name, and no other saga's color moved", () => {
    expect(PALETTES["poseidons-trident"]).toEqual({
      collection: "epic", name: "Poseidon's Trident", canvas: "#142923", surface: "#203D35", accent: "#45BFA5", foreground: "#E8F4EF",
    });
    // The wheel, its mini picture and every other place the saga is shown take the viridian accent.
    expect(sectionColor("epic:saga:vengeance", true)).toBe("#45BFA5");
    expect(SAGA_COLORS).toContain("#45BFA5");
    expect(SAGA_COLORS).not.toContain("#D5C18A");
    expect(Object.fromEntries(EPIC_CATALOG.sagas.filter(({ official }) => official).map(({ id }) => [id, sectionColor(id, true)]))).toEqual({
      "epic:saga:troy": "#F2A16B", "epic:saga:cyclops": "#E57A68", "epic:saga:ocean": "#83CBD2", "epic:saga:circe": "#E0A8C8",
      "epic:saga:underworld": "#BDD9D0", "epic:saga:thunder": "#E9D178", "epic:saga:wisdom": "#A5B9F0",
      "epic:saga:vengeance": "#45BFA5", "epic:saga:ithaca": "#E594A0",
    });
    // The dark palette reads: its accent and foreground on both backgrounds.
    const { canvas, surface, accent, foreground } = PALETTES["poseidons-trident"];
    for (const background of [canvas, surface]) {
      expect(contrast(accent, background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(foreground, background)).toBeGreaterThanOrEqual(7);
    }
  });

  test("the specification records the light appearance and the optional secondary accent, as approved and implemented in the theme architecture", () => {
    const section = approvedPalettes.slice(approvedPalettes.indexOf("#### 2.4.1"), approvedPalettes.indexOf("### 2.5"));
    for (const value of ["`#E1EFE8`", "`#F5FBF8`", "`#217461`", "`#203C33`", "`#C85660`", "`#A63A48`", "`#142923`", "`#203D35`", "`#45BFA5`", "`#E8F4EF`"]) {
      expect(section, value).toContain(value);
    }
    expect(section).not.toMatch(/pending/i);
    // The light row carries the adjusted primary, and the earlier value appears only as what it replaced.
    expect(section).toMatch(/\| Light \| `#E1EFE8` \| `#F5FBF8` \| `#217461` \| `#203C33` \| `#A63A48` \|/);
    expect(section.replace(/from `#237B68`|\(The superseded `#237B68`[^)]*\)/g, "")).not.toContain("#237B68");
    // Approved for Phase 7 and implemented in its theme architecture, and the dark crimson stays decorative.
    expect(section).toMatch(/implemented in the theme architecture in Phase 7/);
    expect(section).toMatch(/decorative token only/);
    expect(section).toMatch(/not\*\* one of the four base tokens/);
    // The base palette table stays four colors. The light and secondary values live in the theme module's own tables.
    expect(Object.keys(PALETTES["poseidons-trident"]).sort()).toEqual(["accent", "canvas", "collection", "foreground", "name", "surface"]);
  });

  test("the approved light Vengeance values meet their contrast floors, and the dark crimson stays below text contrast", () => {
    const canvas = "#E1EFE8";
    const surface = "#F5FBF8";
    for (const background of [canvas, surface]) {
      expect(contrast("#217461", background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#A63A48", background)).toBeGreaterThanOrEqual(4.5);
      expect(contrast("#203C33", background)).toBeGreaterThanOrEqual(7);
    }
    // The earlier light primary missed on the canvas, which is why it was adjusted.
    expect(contrast("#237B68", canvas)).toBeLessThan(4.5);
    // The dark crimson is decorative only: under 4.5:1 on both dark backgrounds and under 3:1 on the surface.
    expect(contrast("#C85660", "#142923")).toBeLessThan(4.5);
    expect(contrast("#C85660", "#203D35")).toBeLessThan(3);
  });

  test("a section with no palette gets a stable color, and the unofficial one stays neutral", () => {
    expect(sectionColor("mine", true)).toBe(sectionColor("mine", true));
    expect(fallbackColor("mine")).toMatch(/^#[0-9A-F]{6}$/);
    expect(fallbackColor("mine")).not.toBe(fallbackColor("yours"));
    expect(sectionColor("epic:saga:cut-song", false)).toBe(sectionColor("any-other-unofficial", false));
  });

  test("labels read on every segment: both depths of every section meet 4.5 to 1", () => {
    const bases = [...EPIC_CATALOG.sagas.map(({ id, official }) => sectionColor(id, official)), fallbackColor("a"), fallbackColor("b"), fallbackColor("zz")];
    for (const base of bases) {
      for (const alternate of [false, true]) {
        const { fill, text } = segmentPaint(base, alternate);
        expect(contrast(text, fill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("a manager's own color of any lightness is read at 4.5 to 1 or better, at both depths", () => {
    const step = 15;
    let worst = Infinity;
    for (let r = 0; r <= 255; r += step) for (let g = 0; g <= 255; g += step) for (let b = 0; b <= 255; b += step) {
      const base = `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
      for (const alternate of [false, true]) {
        const { fill, text } = segmentPaint(base, alternate);
        worst = Math.min(worst, contrast(text, fill));
      }
    }
    expect(worst).toBeGreaterThanOrEqual(4.5);
    // The mid-tone gray where the softer colors are weakest, and saturated colors that failed in the rendered audit.
    for (const base of ["#787878", "#E53935", "#DB05DB", "#6F7A36", "#7F7F7F"]) {
      expect(contrast(segmentPaint(base, false).text, segmentPaint(base, false).fill)).toBeGreaterThanOrEqual(4.5);
    }
  });

  test("the built-in section colors keep the softer label colors", () => {
    for (const { id, official } of EPIC_CATALOG.sagas) {
      for (const alternate of [false, true]) expect(["#171A1C", "#F5F3EC"]).toContain(segmentPaint(sectionColor(id, official), alternate).text);
    }
  });

  test("alternating songs of a section differ", () => {
    const base = sectionColor("epic:saga:troy", true);
    expect(segmentPaint(base, false).fill).not.toBe(segmentPaint(base, true).fill);
  });
});
