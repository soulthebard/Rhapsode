import { describe, expect, test } from "vitest";
import { blendPalette, contrast, deriveLight, deriveTokens, mix, paletteColors, PALETTES, readable, SECTION_PALETTE } from "./theme";
import type { Appearance, CorePaletteId, Intensity, PaletteId, Tokens } from "./theme";

const ids = Object.keys(PALETTES) as PaletteId[];
const intensities: Intensity[] = ["subtle", "tinted", "immersive"];
const bases: CorePaletteId[] = ["laurel", "graphite", "discord-inspired"];
const appearances: Appearance[] = ["dark", "light"];
const combinations = appearances.flatMap((appearance) => ids.flatMap((id) => intensities.flatMap((intensity) =>
  bases.map((base) => ({ id, intensity, base, appearance })))));

const textTokens = ["foreground", "secondary-foreground", "accent-text", "expressive-text"] as const;
const statusTokens = ["success", "warning", "danger", "info"] as const;
const textSurfaces = ["canvas", "surface", "raised-surface", "hover-surface", "selection-surface"] as const;

function failures(tokens: Tokens) {
  const pairs: [keyof Tokens, keyof Tokens, number][] = [
    ...[...textTokens, ...statusTokens].flatMap((text) =>
      textSurfaces.map((surface): [keyof Tokens, keyof Tokens, number] => [text, surface, 4.5])),
    ...[...textTokens, ...statusTokens].map((text): [keyof Tokens, keyof Tokens, number] => [text, "pressed-surface", 4.5]),
    ...(["accent", "accent-hover", "accent-pressed"] as const)
      .map((fill): [keyof Tokens, keyof Tokens, number] => ["on-accent", fill, 4.5]),
    ...textSurfaces.flatMap((surface): [keyof Tokens, keyof Tokens, number][] =>
      [["control-outline", surface, 3], ["focus", surface, 3]]),
    ["control-outline", "pressed-surface", 3], ["focus", "pressed-surface", 3],
  ];
  return pairs.filter(([first, second, minimum]) => contrast(tokens[first], tokens[second]) < minimum)
    .map(([first, second, minimum]) => `${first} on ${second} < ${minimum}`);
}

test("the thirteen bundled palettes keep their canonical dark values", () => {
  expect(ids).toHaveLength(13);
  expect(ids.filter((id) => PALETTES[id].collection === "core")).toEqual(["laurel", "graphite", "discord-inspired"]);
  expect(ids.filter((id) => PALETTES[id].collection === "epic")).toHaveLength(9);
  expect(PALETTES.palimpsest).toMatchObject({ collection: "bundled", canvas: "#24212B", surface: "#352E40", accent: "#C8B3DF", foreground: "#F0EAF6" });
  expect(PALETTES["discord-inspired"]).toMatchObject({ canvas: "#1E1F22", surface: "#2B2D31", accent: "#5865F2", foreground: "#F2F3F5" });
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

test.each(combinations)("$id at $intensity on $base in $appearance meets the contrast targets", ({ id, intensity, base, appearance }) => {
  expect(failures(deriveTokens(blendPalette(id, intensity, base, appearance), appearance))).toEqual([]);
});

describe("the on-accent rule is general: any accent reads in every state, in either appearance", () => {
  const neutral = { dark: { canvas: "#202226", surface: "#2B2E34", foreground: "#F0F1F3" }, light: { canvas: "#F2F3F5", surface: "#FFFFFF", foreground: "#1D1F23" } };
  const worst = (accent: string, appearance: Appearance) => {
    const tokens = deriveTokens({ ...neutral[appearance], accent }, appearance);
    return Math.min(...(["accent", "accent-hover", "accent-pressed"] as const).map((fill) => contrast(tokens["on-accent"], tokens[fill])));
  };

  test("a sweep of the whole color cube never falls below 4.5:1 for the text on the fill, its hover or its pressed fill", () => {
    let lowest = Infinity;
    for (const appearance of appearances) {
      for (let r = 0; r <= 255; r += 17) for (let g = 0; g <= 255; g += 17) for (let b = 0; b <= 255; b += 17) {
        const accent = `#${[r, g, b].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
        lowest = Math.min(lowest, worst(accent, appearance));
      }
    }
    expect(lowest).toBeGreaterThanOrEqual(4.5);
  }, 30_000);

  test("mid-tone accents that neither default scheme serves take pure black or white and move the states away from the text", () => {
    // #0078E1 failed both schemes at 4.4:1 before the last scheme existed.
    const tokens = deriveTokens({ ...neutral.dark, accent: "#0078E1" }, "dark");
    expect(tokens.accent).toBe("#0078E1");
    expect(["#000000", "#FFFFFF"]).toContain(tokens["on-accent"]);
    expect(worst("#0078E1", "dark")).toBeGreaterThanOrEqual(4.5);
    // A pale accent in the light appearance, which the default (darkening) scheme cannot read with dark text.
    expect(worst("#FFEB3B", "light")).toBeGreaterThanOrEqual(4.5);
  });

  test("the default and saturated-accent schemes are unchanged for the accents they already served", () => {
    expect(deriveTokens(paletteColors("laurel", "dark"), "dark")["on-accent"]).toBe("#171A1C");
    const blurple = deriveTokens(paletteColors("discord-inspired", "dark"), "dark");
    expect(blurple["on-accent"]).toBe("#FFFFFF");
    expect(contrast(blurple["accent-hover"], "#FFFFFF")).toBeGreaterThan(contrast("#5865F2", "#FFFFFF"));
  });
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

test("Vengeance keeps its approved dark and light values and its crimson secondary accent", () => {
  expect(paletteColors("poseidons-trident", "dark")).toEqual({
    canvas: "#142923", surface: "#203D35", accent: "#45BFA5", foreground: "#E8F4EF", secondary: "#C85660",
  });
  expect(paletteColors("poseidons-trident", "light")).toEqual({
    canvas: "#E1EFE8", surface: "#F5FBF8", accent: "#217461", foreground: "#203C33", secondary: "#A63A48",
  });
  // The light primary reads as text on both light backgrounds, as recorded in ui-ux.md section 2.4.1.
  const light = paletteColors("poseidons-trident", "light");
  expect(contrast(light.accent, light.canvas)).toBeGreaterThanOrEqual(4.5);
  expect(contrast(light.accent, light.surface)).toBeGreaterThanOrEqual(4.5);
});

test("dark Crimson Current stays a decorative token, and its text derivative is separate and readable", () => {
  const dark = paletteColors("poseidons-trident", "dark");
  const tokens = deriveTokens(dark, "dark");
  expect(tokens.expressive).toBe("#C85660");
  expect(contrast(tokens.expressive, tokens.canvas)).toBeLessThan(4.5);
  expect(tokens["expressive-text"]).not.toBe(tokens.expressive);
  expect(contrast(tokens["expressive-text"], tokens.surface)).toBeGreaterThanOrEqual(4.5);
  // Light Crimson Current already reads, so it needs no derivative.
  const light = deriveTokens(paletteColors("poseidons-trident", "light"), "light");
  expect(light.expressive).toBe("#A63A48");
  expect(light["expressive-text"]).toBe("#A63A48");
});

test("a palette without a secondary accent uses its accent as the expressive color", () => {
  const tokens = deriveTokens(paletteColors("laurel", "dark"), "dark");
  expect(tokens.expressive).toBe(PALETTES.laurel.accent);
});

test("the secondary accent is carried through every intensity, and no other palette has one", () => {
  for (const intensity of intensities) expect(blendPalette("poseidons-trident", intensity, "laurel").secondary).toBe("#C85660");
  for (const id of ids.filter((candidate) => candidate !== "poseidons-trident")) {
    expect(paletteColors(id, "dark").secondary).toBeUndefined();
    expect(paletteColors(id, "light").secondary).toBeUndefined();
  }
});

/** The light appearances exactly as the Phase 7 authorization lists them: canvas, surface, accent, foreground. */
const LIGHT_TABLE: Record<PaletteId, [string, string, string, string]> = {
  laurel: ["#F4F1E9", "#FFFCF5", "#80643B", "#302D27"],
  graphite: ["#ECEEF2", "#FFFFFF", "#4B596D", "#252A32"],
  "discord-inspired": ["#ECEEF2", "#FFFFFF", "#4653CF", "#25262B"],
  "burning-troy": ["#F2E9E0", "#FFFAF4", "#9C4C21", "#392B24"],
  obsidian: ["#EFE5E2", "#FFF8F5", "#A23E35", "#392829"],
  "abyssal-tide": ["#E2EFF1", "#F4FAFB", "#256B78", "#193B43"],
  "enchanted-orchid": ["#F3E5EE", "#FFF7FC", "#884D75", "#452D3E"],
  "stygian-mist": ["#E6EEEA", "#F7FBF8", "#416B5E", "#273C36"],
  "olympian-gold": ["#F1ECDB", "#FFFCF2", "#806515", "#34313B"],
  "athenian-azure": ["#E5EAF7", "#F8FAFF", "#445FA3", "#293650"],
  "poseidons-trident": ["#E1EFE8", "#F5FBF8", "#217461", "#203C33"],
  "crimson-bow": ["#F4E6E8", "#FFF7F7", "#963D54", "#492830"],
  palimpsest: ["#ECE6F1", "#FCF9FF", "#70558C", "#382D47"],
};

describe("the individually designed light appearances", () => {
  test.each(ids)("%s has exactly the approved light values and keeps its dark ones", (id) => {
    const [canvas, surface, accent, foreground] = LIGHT_TABLE[id];
    expect(paletteColors(id, "light")).toMatchObject({ canvas, surface, accent, foreground });
    const dark = PALETTES[id];
    expect(paletteColors(id, "dark")).toMatchObject({ canvas: dark.canvas, surface: dark.surface, accent: dark.accent, foreground: dark.foreground });
  });

  test("every light palette reads: foreground and accent on its canvas and surface", () => {
    for (const id of ids) {
      const light = paletteColors(id, "light");
      for (const background of [light.canvas, light.surface]) {
        expect(contrast(light.foreground, background), id + " foreground").toBeGreaterThanOrEqual(7);
        expect(contrast(light.accent, background), id + " accent").toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("a custom palette with no light colors still gets a deterministic derived counterpart, and the rule is unchanged", () => {
    const dark = paletteColors("poseidons-trident", "dark");
    expect(deriveLight(dark)).toEqual(deriveLight(dark));
    const derived = deriveLight(dark);
    expect(contrast(derived.foreground, derived.canvas)).toBeGreaterThanOrEqual(7);
    expect(contrast(derived.accent, derived.surface)).toBeGreaterThanOrEqual(4.5);
  });
});

test("the core foundations are selected directly without blending, in both appearances", () => {
  for (const appearance of appearances) for (const intensity of intensities) {
    expect(blendPalette("discord-inspired", intensity, "laurel", appearance)).toEqual(paletteColors("discord-inspired", appearance));
  }
});

test("the section table names the approved palette of every EPIC saga", () => {
  expect(Object.keys(SECTION_PALETTE)).toHaveLength(9);
  expect(Object.values(SECTION_PALETTE).every((id) => ids.includes(id))).toBe(true);
});
