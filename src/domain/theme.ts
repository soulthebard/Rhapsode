/**
 * Approved palettes and semantic token derivation from Handoff 01, section 2.
 * Components read the derived tokens and never a palette value directly.
 */
import type { Settings } from "./model";

export interface Palette {
  readonly name: string;
  readonly collection: "core" | "epic";
  readonly canvas: string;
  readonly surface: string;
  readonly accent: string;
  readonly foreground: string;
}

function palette(
  collection: Palette["collection"], name: string,
  canvas: string, surface: string, accent: string, foreground: string,
): Palette {
  return { collection, name, canvas, surface, accent, foreground };
}

export const PALETTES = {
  laurel: palette("core", "Laurel", "#202220", "#2B2E2A", "#D5BF96", "#EEECE5"),
  graphite: palette("core", "Graphite", "#202226", "#2B2E34", "#B5C0CF", "#F0F1F3"),
  "burning-troy": palette("epic", "Burning Troy", "#191F27", "#292F39", "#F2A16B", "#F5EDE5"),
  obsidian: palette("epic", "Obsidian", "#1D1C1D", "#2F2B2C", "#E57A68", "#F1EBE9"),
  "abyssal-tide": palette("epic", "Abyssal Tide", "#15282F", "#203B43", "#83CBD2", "#E6F2F2"),
  "enchanted-orchid": palette("epic", "Enchanted Orchid", "#2C2029", "#412D3B", "#E0A8C8", "#F5E8F0"),
  "stygian-mist": palette("epic", "Stygian Mist", "#1B2524", "#293936", "#BDD9D0", "#EDF3F0"),
  "olympian-gold": palette("epic", "Olympian Gold", "#22252E", "#303642", "#E9D178", "#F4F1E6"),
  "athenian-azure": palette("epic", "Athenian Azure", "#20263A", "#2D3851", "#A5B9F0", "#ECF0FA"),
  // Viridian and Crimson Current. The name stays; the identity is viridian. Its optional secondary expressive accent,
  // #C85660 in dark appearance, belongs to the theme work in Phase 7 and is not a token yet (docs/ui-ux.md section 2.4.1).
  "poseidons-trident": palette("epic", "Poseidon's Trident", "#142923", "#203D35", "#45BFA5", "#E8F4EF"),
  "crimson-bow": palette("epic", "Crimson Bow", "#261B1E", "#3B272C", "#E594A0", "#F5E9EA"),
} as const;

export type PaletteId = keyof typeof PALETTES;
export type CorePaletteId = "laurel" | "graphite";
export type Intensity = "subtle" | "tinted" | "immersive";
export type BaseColors = Pick<Palette, "canvas" | "surface" | "accent" | "foreground">;

const SEMANTIC = {
  success: "#9CCDAA",
  warning: "#F3D18A",
  danger: "#FFAAA7",
  info: "#9AC7FF",
  focus: "#9AC7FF",
} as const;

type Rgb = readonly [number, number, number];

function rgb(hex: string): Rgb {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Component-wise sRGB interpolation from `from` toward `to`, rounded per channel. */
export function mix(from: string, to: string, amount: number): string {
  const end = rgb(to);
  const channels = rgb(from).map((channel, index) => Math.round(channel + ((end[index] ?? 0) - channel) * amount));
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((channel) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first: string, second: string): number {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

/**
 * Keeps the color when it already meets the ratio on every background. Otherwise
 * lightens it in small steps, which suits these dark-first palettes.
 */
export function readable(color: string, backgrounds: readonly string[], ratio: number): string {
  const passes = (candidate: string) => backgrounds.every((background) => contrast(candidate, background) >= ratio);
  for (let step = 0; step <= 50; step += 1) {
    const candidate = step === 0 ? color : mix(color, "#FFFFFF", step / 50);
    if (passes(candidate)) return candidate;
  }
  return "#FFFFFF";
}

/** Subtle keeps the core base, Tinted blends half way, and Immersive uses the whole palette. */
export function blendPalette(id: PaletteId, intensity: Intensity, base: CorePaletteId): BaseColors {
  const chosen = PALETTES[id];
  if (chosen.collection === "core" || intensity === "immersive") {
    const { canvas, surface, accent, foreground } = chosen;
    return { canvas, surface, accent, foreground };
  }
  const core = PALETTES[base];
  const amount = intensity === "tinted" ? 0.5 : 0;
  return {
    canvas: mix(core.canvas, chosen.canvas, amount),
    surface: mix(core.surface, chosen.surface, amount),
    foreground: mix(core.foreground, chosen.foreground, amount),
    accent: chosen.accent,
  };
}

export function deriveTokens({ canvas, surface, accent, foreground }: BaseColors) {
  const raised = mix(surface, foreground, 0.04);
  const hover = mix(surface, foreground, 0.06);
  const pressed = mix(surface, foreground, 0.12);
  const selection = mix(surface, accent, 0.12);
  const resting = [canvas, surface, raised];
  const textSurfaces = [...resting, hover, selection];
  const everySurface = [...textSurfaces, pressed];
  const accentHover = mix(accent, "#FFFFFF", 0.08);
  const accentPressed = mix(accent, "#000000", 0.07);
  const accentFills = [accent, accentHover, accentPressed];
  const onAccent = accentFills.every((fill) => contrast("#171A1C", fill) >= 4.5) ? "#171A1C" : "#000000";
  return {
    canvas,
    surface,
    accent,
    foreground: readable(foreground, everySurface, 4.5),
    "raised-surface": raised,
    "hover-surface": hover,
    "pressed-surface": pressed,
    "selection-surface": selection,
    "secondary-foreground": readable(mix(foreground, canvas, 0.27), everySurface, 4.5),
    divider: mix(surface, foreground, 0.13),
    "control-outline": readable(mix(surface, foreground, 0.46), textSurfaces, 3),
    "accent-hover": accentHover,
    "accent-pressed": accentPressed,
    "on-accent": onAccent,
    "accent-text": readable(accent, everySurface, 4.5),
    "disabled-foreground": readable(mix(foreground, surface, 0.5), resting, 3),
    "disabled-surface": mix(surface, canvas, 0.5),
    success: readable(SEMANTIC.success, textSurfaces, 4.5),
    warning: readable(SEMANTIC.warning, textSurfaces, 4.5),
    danger: readable(SEMANTIC.danger, textSurfaces, 4.5),
    info: readable(SEMANTIC.info, textSurfaces, 4.5),
    focus: readable(SEMANTIC.focus, everySurface, 3),
  };
}

export type Tokens = ReturnType<typeof deriveTokens>;

const isPaletteId = (id: string): id is PaletteId => Object.hasOwn(PALETTES, id);

/**
 * Applies the saved theme setting. `songPaletteId` is the committed song's palette.
 * Songs arrive in a later phase, so Adaptive currently uses the Laurel fallback.
 */
export function resolveTheme(
  theme: Settings["theme"],
  songPaletteId?: PaletteId,
  intensity: Intensity = "tinted",
  base: CorePaletteId = "laurel",
): BaseColors {
  switch (theme.mode) {
    case "neutral":
      return blendPalette("graphite", intensity, base);
    case "fixed":
      return blendPalette(isPaletteId(theme.themeId) ? theme.themeId : base, intensity, base);
    case "adaptive":
      return blendPalette(songPaletteId ?? base, intensity, base);
  }
}
