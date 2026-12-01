import { describe, expect, test } from "vitest";
import { allocateHolding, previewNeedsCollapse, wholeLineCut } from "./layout-fit";

const held = (count: number, height = 38) => Array.from({ length: count }, () => height);
/** A waiting list too long to leave any space unused, unless a test says otherwise. */
const LONG = 10_000;
const allocate = (space: number, count: number, height = 38, heading = 33, waitingRow = height) =>
  allocateHolding({ space, heading, rows: held(count, height), waitingRow, waitingNeeds: LONG });
const beside = (space: number, waitingNeeds: number, count = 3) =>
  allocateHolding({ space, heading: 33, rows: held(count), waitingRow: 38, waitingNeeds });

describe("holding allocation", () => {
  test("takes no row space when nobody is held", () => {
    expect(allocate(413, 0)).toEqual({ kind: "bounded", rows: 0, bodyHeight: 0 });
  });

  test("gives only the rows that exist, never blank space up to the maximum", () => {
    expect(allocate(900, 1)).toEqual({ kind: "bounded", rows: 1, bodyHeight: 38 });
    expect(allocate(900, 2)).toEqual({ kind: "bounded", rows: 2, bodyHeight: 76 });
  });

  test("shows whole rows within about 35% of the shared space, heading included", () => {
    // 35% of 413 is 144.55: the heading and two rows fit, three would not.
    expect(allocate(413, 3)).toEqual({ kind: "bounded", rows: 2, bodyHeight: 76 });
    expect(allocate(420, 3)).toEqual({ kind: "bounded", rows: 3, bodyHeight: 114 });
    expect(allocate(250, 3)).toEqual({ kind: "bounded", rows: 1, bodyHeight: 38 });
  });

  test("never shows more than three rows at rest, however many are held", () => {
    expect(allocate(2000, 40)).toEqual({ kind: "bounded", rows: 3, bodyHeight: 114 });
  });

  test("keeps one held row past the share while two waiting rows remain", () => {
    expect(allocate(160, 3)).toEqual({ kind: "bounded", rows: 1, bodyHeight: 38 });
  });

  test("shares one scroller when not even one row fits beside two waiting rows", () => {
    expect(allocate(140, 3)).toEqual({ kind: "shared" });
  });

  test("uses measured row heights, such as touch sizing", () => {
    expect(allocate(500, 3, 49, 45)).toEqual({ kind: "bounded", rows: 2, bodyHeight: 98 });
  });
});

describe("holding beside a short or empty waiting list", () => {
  // At 413 the ordinary share allows two held rows. Three need 147 with the heading.
  test("borrows unused space for a third row", () => {
    expect(beside(413, 104)).toEqual({ kind: "bounded", rows: 3, bodyHeight: 114 });
    expect(beside(413, 76)).toEqual({ kind: "bounded", rows: 3, bodyHeight: 114 });
  });

  test("borrows only a whole row that the waiting list can spare completely", () => {
    expect(beside(413, 413 - 147)).toEqual({ kind: "bounded", rows: 3, bodyHeight: 114 });
    expect(beside(413, 413 - 146)).toEqual({ kind: "bounded", rows: 2, bodyHeight: 76 });
  });

  test("keeps the ordinary allocation once the waiting list needs the space", () => {
    expect(beside(413, 600)).toEqual({ kind: "bounded", rows: 2, bodyHeight: 76 });
  });

  test("still stops at three rows, however much space is unused", () => {
    expect(beside(2000, 76, 40)).toEqual({ kind: "bounded", rows: 3, bodyHeight: 114 });
  });

  test("never gives more rows than are held", () => {
    expect(beside(900, 76, 1)).toEqual({ kind: "bounded", rows: 1, bodyHeight: 38 });
    expect(beside(900, 76, 0)).toEqual({ kind: "bounded", rows: 0, bodyHeight: 0 });
  });

  test("keeps two scrollers in a low workspace that the waiting list barely uses", () => {
    expect(beside(150, 76)).toEqual({ kind: "bounded", rows: 1, bodyHeight: 38 });
    expect(beside(186, 76)).toEqual({ kind: "bounded", rows: 2, bodyHeight: 76 });
  });
});

describe("compact preview", () => {
  const fits = (space: number, waitingRow = 38, holdingHeading = 33) =>
    previewNeedsCollapse({ space, waitingRow, holdingHeading });

  test("collapses only when four waiting rows and the holding heading would not fit", () => {
    expect(fits(185)).toBe(false);
    expect(fits(184)).toBe(true);
    expect(fits(413)).toBe(false);
  });

  test("needs more room with touch-sized rows", () => {
    expect(fits(228, 49, 45)).toBe(true);
    expect(fits(241, 49, 45)).toBe(false);
  });
});

describe("whole-line truncation", () => {
  const lines = [{ top: 0, bottom: 24 }, { top: 24, bottom: 46 }, { top: 46, bottom: 66 }];

  test("ends below the last complete line", () => {
    expect(wholeLineCut(lines, 50)).toBe(46);
    expect(wholeLineCut(lines, 44)).toBe(24);
  });

  test("keeps the whole limit when it falls between lines", () => {
    expect(wholeLineCut(lines, 66)).toBe(66);
    expect(wholeLineCut([], 40)).toBe(40);
  });

  test("steps above overlapping fragments on one line", () => {
    // An inline code box sits taller than the text around it.
    expect(wholeLineCut([{ top: 20, bottom: 42 }, { top: 24, bottom: 40 }], 41)).toBe(20);
  });

  test("reports nothing when the first line is already too tall", () => {
    expect(wholeLineCut(lines, 20)).toBe(0);
  });
});
