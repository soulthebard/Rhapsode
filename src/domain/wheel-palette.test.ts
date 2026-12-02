import { describe, expect, test } from "vitest";
import { EPIC_CATALOG } from "../catalog/epic";
import { contrast } from "./theme";
import { fallbackColor, sectionColor, segmentPaint } from "./wheel-palette";

describe("wheel section colors", () => {
  test("every released EPIC saga has its own palette color", () => {
    const official = EPIC_CATALOG.sagas.filter(({ official: released }) => released);
    expect(official).toHaveLength(9);
    const colors = official.map(({ id }) => sectionColor(id, true));
    expect(new Set(colors).size).toBe(9);
  });

  test("a section with no palette gets a stable color, and the unofficial one stays neutral", () => {
    expect(sectionColor("mine", true)).toBe(sectionColor("mine", true));
    expect(fallbackColor("mine")).toMatch(/^#[0-9A-F]{6}$/);
    expect(fallbackColor("mine")).not.toBe(fallbackColor("yours"));
    expect(sectionColor("epic:saga:cut-song", false)).toBe(sectionColor("any-other-unofficial", false));
  });

  test("labels read on every segment: both depths of every section meet 4.5 to 1", () => {
    const bases = [...EPIC_CATALOG.sagas.map(({ id, official }) => sectionColor(id, official)), fallbackColor("a"), fallbackColor("b"), fallbackColor("zz")];
    for (const base of bases) {
      for (const alternate of [false, true]) {
        const { fill, text } = segmentPaint(base, alternate);
        expect(contrast(text, fill)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("alternating songs of a section differ", () => {
    const base = sectionColor("epic:saga:troy", true);
    expect(segmentPaint(base, false).fill).not.toBe(segmentPaint(base, true).fill);
  });
});
