/**
 * When a finished draw's results are brought into view, and how: only when the results are stacked below the wheel, only
 * when the latest batch is not already shown, smoothly unless motion is reduced.
 */
import { describe, expect, test } from "vitest";
import { batchNeedsScroll, isStacked, scrollBehaviorFor } from "./reveal-results";

describe("whether the results are stacked below the wheel", () => {
  test("is read from where they are: below the wheel is stacked, beside it is not", () => {
    expect(isStacked({ top: 0, bottom: 600 }, { top: 612, bottom: 900 })).toBe(true);
    expect(isStacked({ top: 0, bottom: 600 }, { top: 600, bottom: 900 })).toBe(true);
    expect(isStacked({ top: 0, bottom: 600 }, { top: 8, bottom: 600 })).toBe(false);
    // A pixel of rounding does not flip it.
    expect(isStacked({ top: 0, bottom: 600.4 }, { top: 600, bottom: 900 })).toBe(true);
  });
});

describe("whether the latest batch has to be scrolled to", () => {
  const view = { top: 100, bottom: 700 };
  test("not when it is already shown, or when its top is shown and it is too tall to be shown whole", () => {
    expect(batchNeedsScroll({ top: 150, bottom: 400 }, view)).toBe(false);
    expect(batchNeedsScroll({ top: 100, bottom: 700 }, view)).toBe(false);
    expect(batchNeedsScroll({ top: 300, bottom: 1500 }, view)).toBe(false);
  });

  test("when it is below the view, above it, or cut off at the bottom although it would fit", () => {
    expect(batchNeedsScroll({ top: 720, bottom: 900 }, view)).toBe(true);
    expect(batchNeedsScroll({ top: 700, bottom: 900 }, view)).toBe(true);
    expect(batchNeedsScroll({ top: 40, bottom: 300 }, view)).toBe(true);
    expect(batchNeedsScroll({ top: 500, bottom: 760 }, view)).toBe(true);
  });
});

describe("how it scrolls", () => {
  test("smoothly only with full motion; reduced motion and no animation scroll at once", () => {
    expect(scrollBehaviorFor("full")).toBe("smooth");
    expect(scrollBehaviorFor("reduced")).toBe("auto");
    expect(scrollBehaviorFor("none")).toBe("auto");
  });
});
