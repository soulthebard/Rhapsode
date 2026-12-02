/**
 * Which palette applies, and how it looks: the saved theme setting, the system appearance and the committed song
 * become one effective set of colors. Pure and free of browser APIs, so each rule is tested on its own.
 */
import type { CustomPalette, PaletteColors, ThemeSettings } from "./model";
import {
  PALETTES, SECTION_PALETTE, blendColors, contrast, deriveLight, isPaletteId, mix, paletteColors,
} from "./theme";
import type { Appearance, Intensity, ThemeColors } from "./theme";

export const CUSTOM_PREFIX = "custom:";
/** The most a saved theme may hold, so a damaged or hostile backup cannot grow without bound. */
export const THEME_LIMITS = { sectionPalettes: 200, customPalettes: 50, nameLength: 60, idLength: 80 } as const;

export interface ThemeContext {
  /** The section of the committed song. Absent when nothing is committed, and never set by a preview or a hover. */
  readonly sectionId?: string;
  /** Whether the system prefers dark, from prefers-color-scheme. */
  readonly systemDark: boolean;
  /** Fullscreen can use its own intensity. */
  readonly presentation?: "normal" | "fullscreen";
}

export interface EffectiveTheme {
  readonly appearance: Appearance;
  /** The palette in use: a built-in ID, or a custom one starting with custom:. */
  readonly paletteId: string;
  readonly intensity: Intensity;
  readonly colors: ThemeColors;
}

/**
 * The theme in another mode. Only Fixed has a palette, so choosing Adaptive or Neutral drops it, and choosing
 * Fixed takes the palette given. Every other choice is kept.
 */
export function withMode(theme: ThemeSettings, mode: ThemeSettings["mode"], fixedId: string): ThemeSettings {
  const { themeId: _dropped, mode: _previous, ...common } = theme as ThemeSettings & { themeId?: string };
  return mode === "fixed" ? { ...common, mode, themeId: fixedId } : { ...common, mode };
}

export function resolveAppearance(setting: ThemeSettings["appearance"], systemDark: boolean): Appearance {
  return setting === "system" ? (systemDark ? "dark" : "light") : setting;
}

export function resolveIntensity(theme: ThemeSettings, presentation: ThemeContext["presentation"]): Intensity {
  return presentation === "fullscreen" && theme.fullscreenIntensity !== "inherit" ? theme.fullscreenIntensity : theme.intensity;
}

function customPalette(theme: ThemeSettings, id: string): CustomPalette | undefined {
  return id.startsWith(CUSTOM_PREFIX) ? theme.customPalettes.find((palette) => palette.id === id) : undefined;
}

/** A palette the theme can use: built in, or one of the manager's. */
export function isKnownPalette(theme: ThemeSettings, id: string): boolean {
  return isPaletteId(id) || customPalette(theme, id) !== undefined;
}

function colorsOf(custom: PaletteColors): ThemeColors {
  const { canvas, surface, accent, foreground, secondary } = custom;
  return { canvas, surface, accent, foreground, ...(secondary ? { secondary } : {}) };
}

/** A palette's colors in one appearance. A custom palette without a light appearance gets a derived one. */
function paletteIn(theme: ThemeSettings, id: string, appearance: Appearance): { colors: ThemeColors; core: boolean } | undefined {
  if (isPaletteId(id)) return { colors: paletteColors(id, appearance), core: PALETTES[id].collection === "core" };
  const custom = customPalette(theme, id);
  if (!custom) return undefined;
  const dark = colorsOf(custom.dark);
  return { colors: appearance === "dark" ? dark : custom.light ? colorsOf(custom.light) : deriveLight(dark), core: false };
}

/**
 * The palette for a section: the manager's own assignment, then the approved pairing for EPIC's sagas. A section
 * with neither has none, so Adaptive uses the chosen base.
 */
export function sectionPaletteId(theme: ThemeSettings, sectionId: string): string | undefined {
  const assigned = Object.hasOwn(theme.sectionPalettes, sectionId) ? theme.sectionPalettes[sectionId] : undefined;
  if (assigned !== undefined && isKnownPalette(theme, assigned)) return assigned;
  return Object.hasOwn(SECTION_PALETTE, sectionId) ? SECTION_PALETTE[sectionId] : undefined;
}

/** Neutral is always Graphite. Fixed is the saved palette. Adaptive follows the committed song's section. */
export function chosenPaletteId(theme: ThemeSettings, sectionId: string | undefined): string {
  switch (theme.mode) {
    case "neutral":
      return "graphite";
    case "fixed":
      return isKnownPalette(theme, theme.themeId) ? theme.themeId : theme.base;
    case "adaptive":
      return (sectionId !== undefined ? sectionPaletteId(theme, sectionId) : undefined) ?? theme.base;
  }
}

export function resolveTheme(theme: ThemeSettings, context: ThemeContext): EffectiveTheme {
  const appearance = resolveAppearance(theme.appearance, context.systemDark);
  const intensity = resolveIntensity(theme, context.presentation);
  const paletteId = chosenPaletteId(theme, context.sectionId);
  const chosen = paletteIn(theme, paletteId, appearance) ?? paletteIn(theme, theme.base, appearance);
  const core = paletteIn(theme, theme.base, appearance);
  // Both lookups succeed for a built-in base, which the saved data is validated to hold.
  if (!chosen || !core) throw new Error("The theme's base palette is missing.");
  return { appearance, paletteId, intensity, colors: blendColors(chosen.colors, core.colors, chosen.core, intensity) };
}

/**
 * Whether colors can fade from one palette to another without a moment when text cannot be read. The text and
 * both surfaces move together, so this samples the way between. A change across appearances is never faded.
 */
export function transitionLegible(from: ThemeColors, to: ThemeColors): boolean {
  for (const amount of [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]) {
    const foreground = mix(from.foreground, to.foreground, amount);
    for (const surface of ["canvas", "surface"] as const) {
      if (contrast(foreground, mix(from[surface], to[surface], amount)) < 4.5) return false;
    }
  }
  return true;
}
