/**
 * Approved palettes and semantic token derivation from Handoff 01, section 2, with the light appearance and the
 * secondary accent of Phase 7. Components read the derived tokens and never a palette value directly.
 * Which palette applies, and in which appearance, is decided in theme-settings.ts.
 */

export interface Palette {
  readonly name: string;
  readonly collection: "core" | "epic" | "bundled";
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
  // A Discord-inspired interpretation, not an exact reproduction of Discord's branding (Phase 7).
  "discord-inspired": palette("core", "Discord-inspired", "#1E1F22", "#2B2D31", "#5865F2", "#F2F3F5"),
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
  // Rewritten manuscripts and marginalia. Optional and never assigned to a section automatically.
  palimpsest: palette("bundled", "Palimpsest", "#24212B", "#352E40", "#C8B3DF", "#F0EAF6"),
} as const;

export type PaletteId = keyof typeof PALETTES;
export type CorePaletteId = "laurel" | "graphite" | "discord-inspired";
/** The core foundations, in the order the library lists them. */
export const CORE_PALETTE_IDS: readonly CorePaletteId[] = ["laurel", "graphite", "discord-inspired"];
export type Intensity = "subtle" | "tinted" | "immersive";
export type Appearance = "light" | "dark";
export type BaseColors = Pick<Palette, "canvas" | "surface" | "accent" | "foreground">;
/** The four base colors and an optional secondary accent, which is expressive and never one of the four. */
export type ThemeColors = BaseColors & { readonly secondary?: string };

/**
 * The EPIC sagas and the approved palette that belongs to each (docs/ui-ux.md section 2.4). One table serves the
 * wheel's segment colors and the adaptive theme. A test compares it with the design table.
 */
export const SECTION_PALETTE: Readonly<Record<string, PaletteId>> = {
  "epic:saga:troy": "burning-troy",
  "epic:saga:cyclops": "obsidian",
  "epic:saga:ocean": "abyssal-tide",
  "epic:saga:circe": "enchanted-orchid",
  "epic:saga:underworld": "stygian-mist",
  "epic:saga:thunder": "olympian-gold",
  "epic:saga:wisdom": "athenian-azure",
  "epic:saga:vengeance": "poseidons-trident",
  "epic:saga:ithaca": "crimson-bow",
};

/**
 * The individually designed light appearance of every bundled palette (Phase 7 authorization, section 2). Poseidon's
 * Trident carries its light Crimson Current. Derivation (`deriveLight`) remains only for a custom palette that gives
 * no light colors of its own.
 */
const LIGHT: Record<PaletteId, ThemeColors> = {
  laurel: { canvas: "#F4F1E9", surface: "#FFFCF5", accent: "#80643B", foreground: "#302D27" },
  graphite: { canvas: "#ECEEF2", surface: "#FFFFFF", accent: "#4B596D", foreground: "#252A32" },
  "discord-inspired": { canvas: "#ECEEF2", surface: "#FFFFFF", accent: "#4653CF", foreground: "#25262B" },
  "burning-troy": { canvas: "#F2E9E0", surface: "#FFFAF4", accent: "#9C4C21", foreground: "#392B24" },
  obsidian: { canvas: "#EFE5E2", surface: "#FFF8F5", accent: "#A23E35", foreground: "#392829" },
  "abyssal-tide": { canvas: "#E2EFF1", surface: "#F4FAFB", accent: "#256B78", foreground: "#193B43" },
  "enchanted-orchid": { canvas: "#F3E5EE", surface: "#FFF7FC", accent: "#884D75", foreground: "#452D3E" },
  "stygian-mist": { canvas: "#E6EEEA", surface: "#F7FBF8", accent: "#416B5E", foreground: "#273C36" },
  "olympian-gold": { canvas: "#F1ECDB", surface: "#FFFCF2", accent: "#806515", foreground: "#34313B" },
  "athenian-azure": { canvas: "#E5EAF7", surface: "#F8FAFF", accent: "#445FA3", foreground: "#293650" },
  "poseidons-trident": { canvas: "#E1EFE8", surface: "#F5FBF8", accent: "#217461", foreground: "#203C33", secondary: "#A63A48" },
  "crimson-bow": { canvas: "#F4E6E8", surface: "#FFF7F7", accent: "#963D54", foreground: "#492830" },
  palimpsest: { canvas: "#ECE6F1", surface: "#FCF9FF", accent: "#70558C", foreground: "#382D47" },
};
/** Crimson Current in dark appearance. Decorative only: it is below 4.5:1 for text and 3:1 on the surface. */
const APPROVED_DARK_SECONDARY: Partial<Record<PaletteId, string>> = { "poseidons-trident": "#C85660" };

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
 * Keeps the color when it already meets the ratio on every background. Otherwise moves it in small steps
 * away from the backgrounds: toward white on dark ones and toward black on light ones.
 */
export function readable(color: string, backgrounds: readonly string[], ratio: number): string {
  const passes = (candidate: string) => backgrounds.every((background) => contrast(candidate, background) >= ratio);
  const lightBackgrounds = backgrounds.reduce((sum, background) => sum + luminance(background), 0) / backgrounds.length > 0.18;
  const toward = lightBackgrounds ? "#000000" : "#FFFFFF";
  for (let step = 0; step <= 50; step += 1) {
    const candidate = step === 0 ? color : mix(color, toward, step / 50);
    if (passes(candidate)) return candidate;
  }
  return toward;
}

/** A light appearance for a custom palette that supplies none: a fixed rule over its dark colors. */
export function deriveLight(dark: ThemeColors): ThemeColors {
  const canvas = mix(dark.foreground, dark.canvas, 0.03);
  const surface = mix(dark.foreground, "#FFFFFF", 0.57);
  const foreground = readable(mix(dark.surface, dark.canvas, 0.06), [canvas, surface], 7);
  const accent = readable(dark.accent, [canvas, surface], 4.5);
  return { canvas, surface, accent, foreground, ...(dark.secondary ? { secondary: readable(dark.secondary, [canvas, surface], 4.5) } : {}) };
}

/** A built-in palette in one appearance. Use `hasApprovedLight` to tell an approved light appearance from a derived one. */
export function paletteColors(id: PaletteId, appearance: Appearance): ThemeColors {
  const { canvas, surface, accent, foreground } = PALETTES[id];
  const secondary = APPROVED_DARK_SECONDARY[id];
  const dark: ThemeColors = { canvas, surface, accent, foreground, ...(secondary ? { secondary } : {}) };
  if (appearance === "dark") return dark;
  return LIGHT[id];
}

/**
 * Subtle keeps the core base, Tinted blends half way, and Immersive uses the whole palette. The colors are
 * those of `appearance`. The secondary accent is carried through unblended at every intensity.
 */
export function blendColors(chosen: ThemeColors, core: ThemeColors, isCore: boolean, intensity: Intensity): ThemeColors {
  const secondary = chosen.secondary ? { secondary: chosen.secondary } : {};
  if (isCore || intensity === "immersive") {
    const { canvas, surface, accent, foreground } = chosen;
    return { canvas, surface, accent, foreground, ...secondary };
  }
  const amount = intensity === "tinted" ? 0.5 : 0;
  return {
    canvas: mix(core.canvas, chosen.canvas, amount),
    surface: mix(core.surface, chosen.surface, amount),
    foreground: mix(core.foreground, chosen.foreground, amount),
    accent: chosen.accent,
    ...secondary,
  };
}

export function blendPalette(id: PaletteId, intensity: Intensity, base: CorePaletteId, appearance: Appearance = "dark"): ThemeColors {
  return blendColors(paletteColors(id, appearance), paletteColors(base, appearance), PALETTES[id].collection === "core", intensity);
}

export function deriveTokens({ canvas, surface, accent, foreground, secondary }: ThemeColors, appearance: Appearance = "dark") {
  const raised = mix(surface, foreground, 0.04);
  const hover = mix(surface, foreground, 0.06);
  const pressed = mix(surface, foreground, 0.12);
  const selection = mix(surface, accent, 0.12);
  const resting = [canvas, surface, raised];
  const textSurfaces = [...resting, hover, selection];
  const everySurface = [...textSurfaces, pressed];
  const dark = appearance === "dark";
  // The text on a filled accent and its hover and pressed fills are derived together, so that every state reads at 4.5:1,
  // for any accent, bundled or a manager's own. Dark appearance lightens on hover and darkens on press, with dark text on
  // the fill. Light appearance darkens on both, further when pressed, with white text. An accent that scheme cannot read in
  // every state, such as a saturated blue-violet, falls back to white text and darkens on both. The last scheme is not
  // fixed: it takes whichever of pure black and white reads better on the accent (at least 4.58:1 on any color), and moves
  // hover and pressed away from the text, which can only raise the contrast. The accent itself is never changed.
  type Scheme = { hover: readonly [string, number]; pressed: readonly [string, number]; text: readonly string[] };
  const schemes: Scheme[] = dark ?
    [{ hover: ["#FFFFFF", 0.08], pressed: ["#000000", 0.07], text: ["#171A1C", "#000000"] },
      { hover: ["#000000", 0.06], pressed: ["#000000", 0.14], text: ["#FFFFFF"] }] :
    [{ hover: ["#000000", 0.08], pressed: ["#000000", 0.16], text: ["#FFFFFF", "#171A1C", "#000000"] }];
  const fills = (scheme: Scheme) => [accent, mix(accent, scheme.hover[0], scheme.hover[1]), mix(accent, scheme.pressed[0], scheme.pressed[1])] as const;
  const readableScheme = (scheme: Scheme) => scheme.text.find((candidate) => fills(scheme).every((fill) => contrast(candidate, fill) >= 4.5));
  const awayText = contrast("#000000", accent) >= contrast("#FFFFFF", accent) ? "#000000" : "#FFFFFF";
  const awayFrom = awayText === "#000000" ? "#FFFFFF" : "#000000";
  const scheme = schemes.find((candidate) => readableScheme(candidate) !== undefined) ??
    { hover: [awayFrom, 0.08], pressed: [awayFrom, 0.14], text: [awayText] } satisfies Scheme;
  const [, accentHover, accentPressed] = fills(scheme);
  const onAccent = readableScheme(scheme) ?? scheme.text[scheme.text.length - 1]!;
  const expressive = secondary ?? accent;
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
    "control-outline": readable(mix(surface, foreground, 0.46), everySurface, 3),
    "accent-hover": accentHover,
    "accent-pressed": accentPressed,
    "on-accent": onAccent,
    "accent-text": readable(accent, everySurface, 4.5),
    /** Decorative: the secondary accent as approved, or the accent when the palette has none. Never text. */
    expressive,
    /** The accessible derivative of the expressive accent, for any use as text or a meaningful mark. */
    "expressive-text": readable(expressive, everySurface, 4.5),
    "disabled-foreground": readable(mix(foreground, surface, 0.5), resting, 3),
    "disabled-surface": mix(surface, canvas, 0.5),
    success: readable(SEMANTIC.success, everySurface, 4.5),
    warning: readable(SEMANTIC.warning, everySurface, 4.5),
    danger: readable(SEMANTIC.danger, everySurface, 4.5),
    info: readable(SEMANTIC.info, everySurface, 4.5),
    focus: readable(SEMANTIC.focus, everySurface, 3),
  };
}

export type Tokens = ReturnType<typeof deriveTokens>;

export const isPaletteId = (id: string): id is PaletteId => Object.hasOwn(PALETTES, id);
