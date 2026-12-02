/**
 * The public wheel's appearance: Light, Dark or System, and one of the bundled palettes. It is a device preference kept in
 * this browser beside the mute and tick choices. It is not session data, not part of a backup, and never put in a selection
 * link, and the public wheel reads nothing of the manager's (not their saved theme, and not their own palettes). It feeds the
 * same pure theme resolver the dashboard uses, with a theme it builds here, so there is no second theme engine.
 */
import { defaultTheme } from "../domain/model";
import type { ThemeSettings } from "../domain/model";
import { PALETTES, isPaletteId } from "../domain/theme";
import type { PaletteId } from "../domain/theme";

export const WHEEL_APPEARANCE_KEY = "rhapsode.wheel-appearance";
export const WHEEL_PALETTE_KEY = "rhapsode.wheel-palette";

export type WheelAppearance = "system" | "light" | "dark";
export const WHEEL_APPEARANCES: readonly WheelAppearance[] = ["system", "light", "dark"];

export interface WheelThemePrefs {
  readonly appearance: WheelAppearance;
  readonly palette: PaletteId;
}

export const DEFAULT_WHEEL_THEME: WheelThemePrefs = { appearance: "system", palette: "laurel" };

/** A value that is missing, unreadable or not one of the choices falls back to its default, independently of the other. */
export function parseWheelTheme(appearance: unknown, palette: unknown): WheelThemePrefs {
  return {
    appearance: WHEEL_APPEARANCES.includes(appearance as WheelAppearance) ? (appearance as WheelAppearance) : DEFAULT_WHEEL_THEME.appearance,
    palette: typeof palette === "string" && isPaletteId(palette) ? palette : DEFAULT_WHEEL_THEME.palette,
  };
}

export function readWheelTheme(): WheelThemePrefs {
  try {
    return parseWheelTheme(localStorage.getItem(WHEEL_APPEARANCE_KEY), localStorage.getItem(WHEEL_PALETTE_KEY));
  } catch {
    return DEFAULT_WHEEL_THEME;
  }
}

/** Returns false when the choice could not be remembered. */
export function rememberWheelTheme(prefs: WheelThemePrefs): boolean {
  try {
    localStorage.setItem(WHEEL_APPEARANCE_KEY, prefs.appearance);
    localStorage.setItem(WHEEL_PALETTE_KEY, prefs.palette);
    return true;
  } catch {
    return false;
  }
}

/**
 * The theme the page resolves. A chosen palette is shown whole (Immersive, in fullscreen too), because the choice is the
 * palette itself. Laurel, the default, is a core palette and is shown as it is at any intensity.
 */
export function wheelThemeSettings(prefs: WheelThemePrefs): ThemeSettings {
  return { ...defaultTheme(), mode: "fixed", themeId: prefs.palette, appearance: prefs.appearance, intensity: "immersive", fullscreenIntensity: "inherit" };
}

export const WHEEL_PALETTE_CHOICES = Object.entries(PALETTES).map(([id, palette]) => ({ id: id as PaletteId, name: palette.name, collection: palette.collection }));
