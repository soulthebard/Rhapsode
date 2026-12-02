/**
 * Segment colors for the song wheel. A section keeps one color wherever it appears, and the color does not follow the
 * application theme, so the wheel looks the same under any palette. EPIC's nine sagas use the accents of its nine
 * approved saga palettes. A section without a palette, such as the Cut Song Saga or a manager's own, takes a
 * deterministic fallback, so the same section always has the same color.
 */
import { PALETTES, contrast, mix } from "./theme";
import type { PaletteId } from "./theme";

/**
 * Which approved palette belongs to which EPIC saga. This is the pairing in the approved canonical palette table
 * (docs/ui-ux.md section 2.4, "EPIC / Troy" and so on), kept in one table so the theme work in Phase 7 uses the same
 * one. A test reads that table and compares it with this one.
 */
const SAGA_PALETTE: Readonly<Record<string, PaletteId>> = {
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

/** The nine saga colors in saga order, for a small picture of the wheel. */
export const SAGA_COLORS: readonly string[] = Object.values(SAGA_PALETTE).map((id) => PALETTES[id].accent);

const DARK_TEXT = "#171A1C";
const LIGHT_TEXT = "#F5F3EC";
/** Sections with no palette sit at a quiet neutral, so they never compete with a named saga. */
const NEUTRAL = "#A7ABA3";

function hash(text: string): number {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.codePointAt(0)!, 16777619) >>> 0;
  return value;
}

/** A soft, mid-light color whose hue comes from the section's ID. */
export function fallbackColor(sectionId: string): string {
  const hue = hash(sectionId) % 360;
  const saturation = 0.34;
  const lightness = 0.7;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lightness - chroma / 2;
  const [r, g, b] = hue < 60 ? [chroma, x, 0] : hue < 120 ? [x, chroma, 0] : hue < 180 ? [0, chroma, x]
    : hue < 240 ? [0, x, chroma] : hue < 300 ? [x, 0, chroma] : [chroma, 0, x];
  return `#${[r, g, b].map((channel) => Math.round((channel + m) * 255).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** The base color of a section. Bundled sections that deliberately have no palette use the neutral. */
export function sectionColor(sectionId: string, official: boolean): string {
  const palette = SAGA_PALETTE[sectionId];
  if (palette) return PALETTES[palette].accent;
  return official ? fallbackColor(sectionId) : NEUTRAL;
}

export interface SegmentPaint {
  readonly fill: string;
  /** The label color that reads on the fill. */
  readonly text: string;
}

/**
 * Alternating songs of one section differ slightly in depth, so neighbors stay apart without another hue. Whichever
 * text color has the higher contrast on the fill is used, and the lower of the two depths is never darker than the
 * text can read on.
 */
export function segmentPaint(base: string, alternate: boolean): SegmentPaint {
  const fill = alternate ? mix(base, "#1B1D1F", 0.16) : base;
  const text = contrast(DARK_TEXT, fill) >= contrast(LIGHT_TEXT, fill) ? DARK_TEXT : LIGHT_TEXT;
  return { fill, text };
}
