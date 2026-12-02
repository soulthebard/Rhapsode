/**
 * Segment colors for the song wheel. A section keeps one color wherever it appears, and the color does not follow the
 * application theme, so the wheel looks the same under any palette. EPIC's nine sagas use the accents of its nine
 * approved saga palettes. A section without a palette, such as the Cut Song Saga or a manager's own, takes a
 * deterministic fallback, so the same section always has the same color. The pairing table is `SECTION_PALETTE` in theme.ts,
 * which the adaptive theme uses too, and the wheel always uses the palette's dark accent, whatever appearance is showing.
 */
import { PALETTES, SECTION_PALETTE, contrast, mix } from "./theme";

/** The nine saga colors in saga order, for a small picture of the wheel. */
export const SAGA_COLORS: readonly string[] = Object.values(SECTION_PALETTE).map((id) => PALETTES[id].accent);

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

/**
 * The base color of a section: the accent of a palette the manager assigned to it, else its built-in palette's accent. Bundled
 * sections that deliberately have no palette use the neutral.
 */
export function sectionColor(sectionId: string, official: boolean, assigned?: string): string {
  if (assigned) return assigned;
  const palette = Object.hasOwn(SECTION_PALETTE, sectionId) ? SECTION_PALETTE[sectionId] : undefined;
  if (palette) return PALETTES[palette].accent;
  return official ? fallbackColor(sectionId) : NEUTRAL;
}

export interface SegmentPaint {
  readonly fill: string;
  /** The label color that reads on the fill. */
  readonly text: string;
}

/** The two softer label colors fall to about 4.0:1 on a mid-tone fill, so a fill they cannot serve gets pure black or white. */
const LABEL_FLOOR = 4.5;
const BLACK = "#000000";
const WHITE = "#FFFFFF";

/**
 * Alternating songs of one section differ slightly in depth, so neighbors stay apart without another hue. The label takes
 * the softer dark or cream color with the higher contrast on the fill. A manager's own color can sit in the middle where
 * neither reaches 4.5:1, and there pure black or white is used, which reaches at least 4.58:1 on any fill. A label
 * therefore always meets the ordinary-text ratio, whatever color a section is given.
 */
export function segmentPaint(base: string, alternate: boolean): SegmentPaint {
  const fill = alternate ? mix(base, "#1B1D1F", 0.16) : base;
  const soft = contrast(DARK_TEXT, fill) >= contrast(LIGHT_TEXT, fill) ? DARK_TEXT : LIGHT_TEXT;
  if (contrast(soft, fill) >= LABEL_FLOOR) return { fill, text: soft };
  return { fill, text: contrast(BLACK, fill) >= contrast(WHITE, fill) ? BLACK : WHITE };
}
