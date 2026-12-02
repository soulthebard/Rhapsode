import { describe, expect, test } from "vitest";
import { defaultTheme } from "./model";
import type { ThemeSettings } from "./model";
import {
  EMPTY_DRAFT, assignSectionPalette, checkDraft, deletePalette, describeDelete, draftFrom, hasErrors, newPaletteId, paletteLibrary,
  paletteReferences, savePalette,
} from "./palette-library";
import { chosenPaletteId, resolveTheme, sectionPaletteId } from "./theme-settings";
import { PALETTES, paletteColors } from "./theme";

const draft = (name: string) => ({ ...EMPTY_DRAFT, name });
function withPalette(theme: ThemeSettings, name: string) {
  const saved = savePalette(theme, undefined, draft(name));
  if (!saved) throw new Error("The draft should be valid.");
  return saved;
}

describe("the library", () => {
  test("lists the three core foundations, then the ten bundled musical palettes, then the manager's own", () => {
    const { theme } = withPalette(defaultTheme(), "Stage left");
    const library = paletteLibrary(theme);
    expect(library.filter((entry) => entry.group === "core").map((entry) => entry.id)).toEqual(["laurel", "graphite", "discord-inspired"]);
    expect(library.filter((entry) => entry.group === "bundled")).toHaveLength(10);
    expect(library.filter((entry) => entry.group === "bundled").map((entry) => entry.id)).toContain("palimpsest");
    expect(library.filter((entry) => entry.group === "custom")).toEqual([{ id: "custom:stage-left", name: "Stage left", group: "custom" }]);
    expect(library).toHaveLength(Object.keys(PALETTES).length + 1);
  });
});

describe("creating a palette", () => {
  test("a valid draft is saved with an unused ID, upper-case colors, and a derived light appearance by default", () => {
    const { theme, id } = withPalette(defaultTheme(), "Stage left");
    expect(id).toBe("custom:stage-left");
    expect(theme.customPalettes[0]).toEqual({ id, name: "Stage left", dark: { canvas: "#202220", surface: "#2B2E2A", accent: "#D5BF96", foreground: "#EEECE5" } });
  });

  test("two palettes with the same slug get different IDs, and equal names are refused", () => {
    const first = withPalette(defaultTheme(), "Stage left").theme;
    expect(newPaletteId(first, "Stage-left")).toBe("custom:stage-left-2");
    expect(hasErrors(checkDraft(first, draft("stage LEFT")))).toBe(true);
    expect(hasErrors(checkDraft(first, draft("Graphite")))).toBe(true);
    expect(newPaletteId(defaultTheme(), "!!!")).toBe("custom:palette");
  });

  test("explicit light colors and a secondary accent are kept, and an invalid color, name or count stops the save", () => {
    const explicit = { ...draft("Both"), explicitLight: true, dark: { ...EMPTY_DRAFT.dark, secondary: "#c85660" }, light: { ...EMPTY_DRAFT.light, secondary: "#a63a48" } };
    const saved = savePalette(defaultTheme(), undefined, explicit);
    expect(saved?.theme.customPalettes[0]).toMatchObject({ dark: { secondary: "#C85660" }, light: { secondary: "#A63A48", canvas: "#F4F1E9" } });
    expect(savePalette(defaultTheme(), undefined, { ...draft("Bad"), dark: { ...EMPTY_DRAFT.dark, accent: "red" } })).toBeUndefined();
    expect(savePalette(defaultTheme(), undefined, { ...draft("Bad"), explicitLight: true, light: { ...EMPTY_DRAFT.light, canvas: "#12345" } })).toBeUndefined();
    expect(savePalette(defaultTheme(), undefined, draft("   "))).toBeUndefined();
    expect(savePalette(defaultTheme(), undefined, draft("x".repeat(61)))).toBeUndefined();
    const full = { ...defaultTheme(), customPalettes: Array.from({ length: 50 }, (_, n) => ({ id: `custom:p${n}`, name: `P${n}`, dark: EMPTY_DRAFT.dark as never })) };
    expect(savePalette(full, undefined, draft("One more"))).toBeUndefined();
  });

  test("editing replaces the palette in place, keeps its ID and its references, and may keep its own name", () => {
    const { theme, id } = withPalette(defaultTheme(), "Stage left");
    const assigned = assignSectionPalette(theme, "epic:saga:troy", id);
    const edited = savePalette(assigned, id, { ...draft("Stage left"), dark: { ...EMPTY_DRAFT.dark, accent: "#112233" } });
    expect(edited?.id).toBe(id);
    expect(edited?.theme.customPalettes).toHaveLength(1);
    expect(edited?.theme.customPalettes[0]?.dark.accent).toBe("#112233");
    expect(edited?.theme.sectionPalettes).toEqual({ "epic:saga:troy": id });
  });

  test("feedback reports contrast without blocking: a low-contrast palette warns and still saves", () => {
    const poor = { ...draft("Murky"), dark: { canvas: "#202220", surface: "#2B2E2A", accent: "#2E3430", foreground: "#3A3F3B", secondary: "" } };
    const checks = checkDraft(defaultTheme(), poor);
    expect(hasErrors(checks)).toBe(false);
    expect(checks.filter((check) => check.level === "warning").length).toBeGreaterThanOrEqual(2);
    expect(savePalette(defaultTheme(), undefined, poor)).toBeDefined();
    expect(checkDraft(defaultTheme(), draft("Fine")).every((check) => check.level === "ok")).toBe(true);
  });
});

describe("duplicating", () => {
  test("a bundled palette starts a draft with both appearances written out, and saving it leaves the original untouched", () => {
    const start = draftFrom(defaultTheme(), "poseidons-trident");
    expect(start).toMatchObject({ explicitLight: true, dark: { canvas: "#142923", secondary: "#C85660" }, light: { canvas: "#E1EFE8", secondary: "#A63A48" } });
    const saved = savePalette(defaultTheme(), undefined, { ...start!, name: "My Trident" });
    expect(saved?.theme.customPalettes[0]).toMatchObject({ name: "My Trident", light: { accent: "#217461" } });
    expect(paletteColors("poseidons-trident", "dark").accent).toBe("#45BFA5");
    expect(draftFrom(defaultTheme(), "custom:missing")).toBeUndefined();
    expect(draftFrom(defaultTheme(), "nope")).toBeUndefined();
  });

  test("a custom palette with no light colors starts with its derived light colors and says they are derived", () => {
    const { theme, id } = withPalette(defaultTheme(), "Stage left");
    expect(draftFrom(theme, id)?.explicitLight).toBe(false);
  });
});

describe("section assignment", () => {
  test("an assignment wins over the built-in pairing and is removed by choosing none", () => {
    const { theme, id } = withPalette(defaultTheme(), "Stage left");
    const assigned = assignSectionPalette(theme, "epic:saga:troy", id);
    expect(sectionPaletteId(assigned, "epic:saga:troy")).toBe(id);
    expect(sectionPaletteId(assignSectionPalette(assigned, "epic:saga:troy", undefined), "epic:saga:troy")).toBe("burning-troy");
  });

  test("Palimpsest can be given to the Cut Song Saga, is never assigned by itself, and stays selectable when nothing uses it", () => {
    const theme = defaultTheme();
    expect(sectionPaletteId(theme, "epic:cut-song")).toBeUndefined();
    const assigned = assignSectionPalette(theme, "epic:cut-song", "palimpsest");
    expect(sectionPaletteId(assigned, "epic:cut-song")).toBe("palimpsest");
    expect(resolveTheme(assigned, { systemDark: true, sectionId: "epic:cut-song" }).paletteId).toBe("palimpsest");
    expect(chosenPaletteId({ ...theme, mode: "fixed", themeId: "palimpsest" }, undefined)).toBe("palimpsest");
  });

  test("one palette may serve several sections, and an unknown palette is not assigned", () => {
    const { theme, id } = withPalette(defaultTheme(), "Stage left");
    const two = assignSectionPalette(assignSectionPalette(theme, "a", id), "b", id);
    expect(paletteReferences(two, id).sections).toEqual(["a", "b"]);
    expect(assignSectionPalette(theme, "a", "custom:nope").sectionPalettes).toEqual({});
  });
});

describe("deleting a palette of the manager's", () => {
  test("names every reference, removes the assignments, and leaves a Fixed theme on the foundation", () => {
    const { theme, id } = withPalette({ ...defaultTheme(), base: "graphite" }, "Stage left");
    const used = { ...assignSectionPalette(assignSectionPalette(theme, "a", id), "b", "obsidian"), mode: "fixed" as const, themeId: id };
    expect(paletteReferences(used, id)).toEqual({ sections: ["a"], fixed: true });
    const lines = describeDelete(used, id, (section) => section.toUpperCase());
    expect(lines.join(" ")).toMatch(/This section uses it: A\./);
    expect(lines.join(" ")).toMatch(/Graphite/);
    expect(lines.join(" ")).toMatch(/Fixed color theme/);
    const after = deletePalette(used, id);
    expect(after.customPalettes).toEqual([]);
    expect(after.sectionPalettes).toEqual({ b: "obsidian" });
    expect(after).toMatchObject({ mode: "fixed", themeId: "graphite" });
    expect(paletteReferences(after, id)).toEqual({ sections: [], fixed: false });
  });

  test("an unused palette changes nothing else, built-in palettes cannot be deleted, and a Fixed theme on another palette is kept", () => {
    const { theme, id } = withPalette({ ...defaultTheme(), mode: "fixed", themeId: "obsidian" } as ThemeSettings, "Stage left");
    expect(describeDelete(theme, id, String)).toEqual(["Nothing uses it, so no section or setting changes."]);
    expect(deletePalette(theme, id)).toEqual({ ...theme, customPalettes: [] });
    expect(deletePalette(theme, "obsidian")).toBe(theme);
  });
});
