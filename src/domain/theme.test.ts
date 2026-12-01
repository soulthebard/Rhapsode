import { expect, test } from "vitest";
import { blendPalette, contrast, deriveTokens, mix, PALETTES, readable, resolveTheme } from "./theme";
import type { CorePaletteId, Intensity, PaletteId, Tokens } from "./theme";

const ids = Object.keys(PALETTES) as PaletteId[];
const intensities: Intensity[] = ["subtle", "tinted", "immersive"];
const bases: CorePaletteId[] = ["laurel", "graphite"];
const combinations = ids.flatMap((id) => intensities.flatMap((intensity) =>
  bases.map((base) => ({ id, intensity, base }))));

const textTokens = ["foreground", "secondary-foreground", "accent-text"] as const;
const statusTokens = ["success", "warning", "danger", "info"] as const;
const textSurfaces = ["canvas", "surface", "raised-surface", "hover-surface", "selection-surface"] as const;

function failures(tokens: Tokens) {
  const pairs: [keyof Tokens, keyof Tokens, number][] = [
    ...[...textTokens, ...statusTokens].flatMap((text) =>
      textSurfaces.map((surface): [keyof Tokens, keyof Tokens, number] => [text, surface, 4.5])),
    ...textTokens.map((text): [keyof Tokens, keyof Tokens, number] => [text, "pressed-surface", 4.5]),
    ...(["accent", "accent-hover", "accent-pressed"] as const)
      .map((fill): [keyof Tokens, keyof Tokens, number] => ["on-accent", fill, 4.5]),
    ...textSurfaces.flatMap((surface): [keyof Tokens, keyof Tokens, number][] =>
      [["control-outline", surface, 3], ["focus", surface, 3]]),
  ];
  return pairs.filter(([first, second, minimum]) => contrast(tokens[first], tokens[second]) < minimum)
    .map(([first, second, minimum]) => `${first} on ${second} < ${minimum}`);
}

test("the eleven approved palettes keep their canonical values", () => {
  expect(ids).toHaveLength(11);
  expect(PALETTES.laurel).toMatchObject({ canvas: "#202220", surface: "#2B2E2A", accent: "#D5BF96", foreground: "#EEECE5" });
  expect(PALETTES.graphite).toMatchObject({ canvas: "#202226", surface: "#2B2E34", accent: "#B5C0CF", foreground: "#F0F1F3" });
  expect(PALETTES["crimson-bow"]).toMatchObject({ canvas: "#261B1E", surface: "#3B272C", accent: "#E594A0", foreground: "#F5E9EA" });
});

test("mix and contrast follow their definitions", () => {
  expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
  expect(mix("#102030", "#FFFFFF", 0)).toBe("#102030");
  expect(contrast("#000000", "#FFFFFF")).toBeCloseTo(21);
  expect(contrast("#777777", "#777777")).toBe(1);
});

test("readable keeps a passing color and lightens a failing one", () => {
  expect(readable("#FFFFFF", ["#000000"], 4.5)).toBe("#FFFFFF");
  const adjusted = readable("#444444", ["#222222"], 4.5);
  expect(adjusted).not.toBe("#444444");
  expect(contrast(adjusted, "#222222")).toBeGreaterThanOrEqual(4.5);
});

test.each(combinations)("$id at $intensity on $base meets the contrast targets", ({ id, intensity, base }) => {
  expect(failures(deriveTokens(blendPalette(id, intensity, base)))).toEqual([]);
});

test("derivation never alters the canonical base colors", () => {
  for (const id of ids) {
    const { canvas, surface, accent } = PALETTES[id];
    expect(deriveTokens(blendPalette(id, "immersive", "laurel"))).toMatchObject({ canvas, surface, accent });
  }
});

test("intensity blends only saga palettes", () => {
  expect(blendPalette("burning-troy", "subtle", "laurel"))
    .toEqual({ canvas: "#202220", surface: "#2B2E2A", foreground: "#EEECE5", accent: "#F2A16B" });
  expect(blendPalette("burning-troy", "tinted", "laurel").canvas).toBe(mix("#202220", "#191F27", 0.5));
  expect(blendPalette("burning-troy", "immersive", "laurel").canvas).toBe("#191F27");
  expect(blendPalette("graphite", "subtle", "laurel").canvas).toBe("#202226");
});

test("the saved theme setting chooses the palette", () => {
  expect(resolveTheme({ mode: "adaptive" }).accent).toBe(PALETTES.laurel.accent);
  expect(resolveTheme({ mode: "adaptive" }, "obsidian").accent).toBe(PALETTES.obsidian.accent);
  expect(resolveTheme({ mode: "neutral" }, "obsidian").accent).toBe(PALETTES.graphite.accent);
  expect(resolveTheme({ mode: "fixed", themeId: "obsidian" }, "crimson-bow").accent).toBe(PALETTES.obsidian.accent);
  expect(resolveTheme({ mode: "fixed", themeId: "unknown" }).accent).toBe(PALETTES.laurel.accent);
  expect(resolveTheme({ mode: "fixed", themeId: "toString" }).accent).toBe(PALETTES.laurel.accent);
});
