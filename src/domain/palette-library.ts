/**
 * The palette library: the bundled palettes, the manager's own, and the pure operations on them (create, duplicate, assign
 * to a section, delete with its references resolved). Pure and free of the browser, so each rule is tested on its own.
 * Settings hold the result, in the same `customPalettes` and `sectionPalettes` that resolution already reads.
 */
import type { CustomPalette, PaletteColors, ThemeSettings } from "./model";
import { CORE_PALETTE_IDS, PALETTES, contrast, deriveLight, paletteColors } from "./theme";
import type { PaletteId } from "./theme";
import { CUSTOM_PREFIX, THEME_LIMITS, isKnownPalette } from "./theme-settings";

export interface LibraryEntry {
  readonly id: string;
  readonly name: string;
  readonly group: "core" | "bundled" | "custom";
}

/** Core foundations first, then the bundled musical palettes in table order, then the manager's own. */
export function paletteLibrary(theme: ThemeSettings): readonly LibraryEntry[] {
  const bundled = (Object.keys(PALETTES) as PaletteId[]).filter((id) => PALETTES[id].collection !== "core")
    .map((id): LibraryEntry => ({ id, name: PALETTES[id].name, group: "bundled" }));
  return [
    ...CORE_PALETTE_IDS.map((id): LibraryEntry => ({ id, name: PALETTES[id].name, group: "core" })),
    ...bundled,
    ...theme.customPalettes.map((palette): LibraryEntry => ({ id: palette.id, name: palette.name, group: "custom" })),
  ];
}

export function paletteName(theme: ThemeSettings, id: string): string | undefined {
  return paletteLibrary(theme).find((entry) => entry.id === id)?.name;
}

// ---------------------------------------------------------------------------------------------------------------------
// Creating and checking a palette

const HEX = /^#[0-9A-Fa-f]{6}$/;
export const isHex = (value: string): boolean => HEX.test(value);

/** What the manager is typing: the four colors of each appearance as text, so half-typed values can be shown and checked. */
export interface PaletteDraft {
  readonly name: string;
  readonly dark: { readonly canvas: string; readonly surface: string; readonly accent: string; readonly foreground: string; readonly secondary: string };
  /** False derives the light appearance from the dark one. */
  readonly explicitLight: boolean;
  readonly light: { readonly canvas: string; readonly surface: string; readonly accent: string; readonly foreground: string; readonly secondary: string };
}

export const EMPTY_DRAFT: PaletteDraft = {
  name: "",
  dark: { canvas: "#202220", surface: "#2B2E2A", accent: "#D5BF96", foreground: "#EEECE5", secondary: "" },
  explicitLight: false,
  light: { canvas: "#F4F1E9", surface: "#FFFCF5", accent: "#80643B", foreground: "#302D27", secondary: "" },
};

type Colors = PaletteDraft["dark"];

function toColors(colors: Colors): PaletteColors {
  const { canvas, surface, accent, foreground, secondary } = colors;
  return { canvas: canvas.toUpperCase(), surface: surface.toUpperCase(), accent: accent.toUpperCase(), foreground: foreground.toUpperCase(),
    ...(secondary ? { secondary: secondary.toUpperCase() } : {}) };
}

function fromColors(colors: PaletteColors): Colors {
  return { canvas: colors.canvas, surface: colors.surface, accent: colors.accent, foreground: colors.foreground, secondary: colors.secondary ?? "" };
}

/** A draft that starts from a palette's colors: a bundled palette to copy, or one of the manager's to edit. */
export function draftFrom(theme: ThemeSettings, id: string): PaletteDraft | undefined {
  if (id.startsWith(CUSTOM_PREFIX)) {
    const custom = theme.customPalettes.find((palette) => palette.id === id);
    if (!custom) return undefined;
    return { name: custom.name, dark: fromColors(custom.dark), explicitLight: custom.light !== undefined,
      light: fromColors(custom.light ?? deriveLight(custom.dark)) };
  }
  if (!Object.hasOwn(PALETTES, id)) return undefined;
  const builtIn = id as PaletteId;
  return { name: "", dark: fromColors(paletteColors(builtIn, "dark")), explicitLight: true, light: fromColors(paletteColors(builtIn, "light")) };
}

export type Check = { readonly level: "error" | "warning" | "ok"; readonly message: string };

const ROLE_LABELS: Record<keyof Colors, string> = { canvas: "Canvas", surface: "Surface", accent: "Accent", foreground: "Text", secondary: "Secondary accent" };

/** Checks one appearance's colors: valid hex, then the contrast of the text and accent on both backgrounds. */
function checkColors(label: string, colors: Colors): Check[] {
  const checks: Check[] = [];
  for (const role of ["canvas", "surface", "accent", "foreground"] as const) {
    if (!isHex(colors[role])) checks.push({ level: "error", message: `${label} ${ROLE_LABELS[role].toLowerCase()} must be a color like #1A2B3C.` });
  }
  if (colors.secondary && !isHex(colors.secondary)) checks.push({ level: "error", message: `${label} secondary accent must be a color like #1A2B3C, or empty.` });
  if (checks.length > 0) return checks;
  const text = [contrast(colors.foreground, colors.canvas), contrast(colors.foreground, colors.surface)];
  const accent = [contrast(colors.accent, colors.canvas), contrast(colors.accent, colors.surface)];
  const lowest = (values: number[]) => Math.min(...values).toFixed(1);
  checks.push(Math.min(...text) >= 7 ?
    { level: "ok", message: `${label} text reads at ${lowest(text)}:1 on the canvas and surface.` } :
    Math.min(...text) >= 4.5 ?
      { level: "warning", message: `${label} text is ${lowest(text)}:1 on the canvas or surface. It meets 4.5:1 but not the 7:1 the bundled palettes use.` } :
      { level: "warning", message: `${label} text is only ${lowest(text)}:1. The app lightens or darkens it until it reads, so your color will not be used as written.` });
  checks.push(Math.min(...accent) >= 4.5 ?
    { level: "ok", message: `${label} accent reads at ${lowest(accent)}:1 as text and 3:1 or better as a mark.` } :
    { level: "warning", message: `${label} accent is ${lowest(accent)}:1 on the canvas or surface, below 4.5:1. It stays as a fill and mark, and the app uses a readable derivative for accent text.` });
  if (colors.secondary) {
    const secondary = [contrast(colors.secondary, colors.canvas), contrast(colors.secondary, colors.surface)];
    checks.push(Math.min(...secondary) >= 4.5 ?
      { level: "ok", message: `${label} secondary accent reads at ${lowest(secondary)}:1.` } :
      { level: "warning", message: `${label} secondary accent is ${lowest(secondary)}:1. It is decorative only, and the app uses a readable derivative where it must be text.` });
  }
  return checks;
}

/** Everything wrong with or worth knowing about a draft. Any error stops a save, and a warning does not. */
export function checkDraft(theme: ThemeSettings, draft: PaletteDraft, editingId?: string): readonly Check[] {
  const checks: Check[] = [];
  const name = draft.name.trim();
  if (name === "") checks.push({ level: "error", message: "Give the palette a name." });
  else if (name.length > THEME_LIMITS.nameLength) checks.push({ level: "error", message: `The name can be at most ${THEME_LIMITS.nameLength} characters.` });
  else if (paletteLibrary(theme).some((entry) => entry.id !== editingId && entry.name.toLowerCase() === name.toLowerCase())) {
    checks.push({ level: "error", message: "Another palette already has that name." });
  }
  if (editingId === undefined && theme.customPalettes.length >= THEME_LIMITS.customPalettes) {
    checks.push({ level: "error", message: `You can keep at most ${THEME_LIMITS.customPalettes} palettes of your own.` });
  }
  checks.push(...checkColors("Dark", draft.dark));
  if (draft.explicitLight) checks.push(...checkColors("Light", draft.light));
  return checks;
}

export const hasErrors = (checks: readonly Check[]): boolean => checks.some((check) => check.level === "error");

function slug(name: string): string {
  const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return base || "palette";
}

/** A new ID that is not used: `custom:` and the name, with a number added when needed. */
export function newPaletteId(theme: ThemeSettings, name: string): string {
  const used = new Set(theme.customPalettes.map((palette) => palette.id));
  const base = `${CUSTOM_PREFIX}${slug(name)}`;
  if (!used.has(base)) return base;
  for (let n = 2; ; n += 1) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}

/** The palette a valid draft describes. A draft with an error is not valid and must not be built. */
export function paletteFromDraft(id: string, draft: PaletteDraft): CustomPalette {
  return {
    id, name: draft.name.trim(), dark: toColors(draft.dark),
    ...(draft.explicitLight ? { light: toColors(draft.light) } : {}),
  };
}

/** Adds a palette, or replaces the one with its ID. The theme is returned unchanged when the draft has an error. */
export function savePalette(theme: ThemeSettings, id: string | undefined, draft: PaletteDraft): { theme: ThemeSettings; id: string } | undefined {
  if (hasErrors(checkDraft(theme, draft, id))) return undefined;
  const paletteId = id ?? newPaletteId(theme, draft.name);
  const palette = paletteFromDraft(paletteId, draft);
  const customPalettes = id === undefined ? [...theme.customPalettes, palette] : theme.customPalettes.map((existing) => existing.id === id ? palette : existing);
  return { theme: { ...theme, customPalettes }, id: paletteId };
}

// ---------------------------------------------------------------------------------------------------------------------
// Assigning a palette to a section

/** Gives a section a palette, or with no palette removes the assignment so the built-in pairing or the foundation applies. */
export function assignSectionPalette(theme: ThemeSettings, sectionId: string, paletteId: string | undefined): ThemeSettings {
  const { [sectionId]: _removed, ...rest } = theme.sectionPalettes;
  if (paletteId === undefined || !isKnownPalette(theme, paletteId)) return { ...theme, sectionPalettes: rest };
  if (!Object.hasOwn(theme.sectionPalettes, sectionId) && Object.keys(theme.sectionPalettes).length >= THEME_LIMITS.sectionPalettes) return theme;
  return { ...theme, sectionPalettes: { ...rest, [sectionId]: paletteId } };
}

// ---------------------------------------------------------------------------------------------------------------------
// Deleting a palette of the manager's, with its references resolved

export interface References {
  /** Sections that were given this palette. */
  readonly sections: readonly string[];
  /** The saved theme is Fixed on this palette. */
  readonly fixed: boolean;
}

export function paletteReferences(theme: ThemeSettings, id: string): References {
  return {
    sections: Object.entries(theme.sectionPalettes).filter(([, assigned]) => assigned === id).map(([section]) => section).sort(),
    fixed: theme.mode === "fixed" && theme.themeId === id,
  };
}

/**
 * The theme without the palette. Its section assignments are removed, so those sections return to their built-in pairing or
 * the foundation. A Fixed theme on it stays Fixed and takes the foundation, so the look is the same as before the delete
 * resolved it, and nothing is left pointing at a palette that is gone.
 */
export function deletePalette(theme: ThemeSettings, id: string): ThemeSettings {
  if (!id.startsWith(CUSTOM_PREFIX)) return theme;
  const sectionPalettes = Object.fromEntries(Object.entries(theme.sectionPalettes).filter(([, assigned]) => assigned !== id));
  const customPalettes = theme.customPalettes.filter((palette) => palette.id !== id);
  if (theme.mode === "fixed" && theme.themeId === id) return { ...theme, sectionPalettes, customPalettes, themeId: theme.base };
  return { ...theme, sectionPalettes, customPalettes };
}

/** The consequences in words, for the confirmation. `titles` maps a section ID to its title. */
export function describeDelete(theme: ThemeSettings, id: string, titles: (sectionId: string) => string): readonly string[] {
  const { sections, fixed } = paletteReferences(theme, id);
  const lines: string[] = [];
  if (sections.length > 0) {
    lines.push(`${sections.length === 1 ? "This section uses" : "These sections use"} it: ${sections.map(titles).join(", ")}. ${sections.length === 1 ? "It goes" : "They go"} back to the built-in palette or the foundation, ${paletteName(theme, theme.base)}.`);
  }
  if (fixed) lines.push(`Your Fixed color theme uses it. It stays Fixed and takes the foundation, ${paletteName(theme, theme.base)}, so the look changes now.`);
  if (lines.length === 0) lines.push("Nothing uses it, so no section or setting changes.");
  return lines;
}

/** The dark accent of the palette the manager gave a section, for its color on the wheel. Nothing when none is assigned. */
export function assignedAccent(theme: ThemeSettings, sectionId: string): string | undefined {
  if (!Object.hasOwn(theme.sectionPalettes, sectionId)) return undefined;
  const id = theme.sectionPalettes[sectionId];
  if (id === undefined || !isKnownPalette(theme, id)) return undefined;
  if (Object.hasOwn(PALETTES, id)) return PALETTES[id as PaletteId].accent;
  return theme.customPalettes.find((palette) => palette.id === id)?.dark.accent;
}
