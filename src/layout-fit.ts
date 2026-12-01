/**
 * Sizing decisions for the dashboard, kept apart from the DOM so they can be
 * tested. All numbers are CSS pixels measured from the rendered components, so
 * they follow touch sizing and enlarged text.
 */

/** Holding's soft maximum share of the waiting and holding space, heading included. */
export const HOLDING_SHARE = 0.35;
/** Held rows shown at rest under the ordinary allocation. More are reached by scrolling. */
export const HOLDING_ROWS = 3;
/** Waiting rows the workspace should keep before the compact preview gives way. */
export const PREVIEW_KEEPS_ROWS = 4;

export type HoldingAllocation =
  /** Holding has its own scroller, sized to whole rows. */
  | { readonly kind: "bounded"; readonly rows: number; readonly bodyHeight: number }
  /** Not even one held row fits beside a useful waiting list, so both share one scroller. */
  | { readonly kind: "shared" };

/**
 * `space` is the height the waiting list and holding share. `rows` are the held
 * row heights in order, `waitingRow` is the height of one waiting row, and
 * `waitingNeeds` is the height at which the waiting list shows all it contains.
 */
export function allocateHolding({ space, heading, rows, waitingRow, waitingNeeds }: {
  space: number;
  heading: number;
  rows: readonly number[];
  waitingRow: number;
  waitingNeeds: number;
}): HoldingAllocation {
  const [first] = rows;
  if (first === undefined) return { kind: "bounded", rows: 0, bodyHeight: 0 };
  // Holding may borrow past its share only from space the waiting list leaves unused.
  const limit = Math.max(space * HOLDING_SHARE, space - waitingNeeds);
  let count = 0;
  let height = 0;
  for (const row of rows.slice(0, HOLDING_ROWS)) {
    if (heading + height + row > limit + 0.5) break;
    height += row;
    count += 1;
  }
  if (count > 0) return { kind: "bounded", rows: count, bodyHeight: height };
  // The share is a usability limit: one row may exceed it while two waiting rows remain.
  return space - heading - first >= 2 * waitingRow ? { kind: "bounded", rows: 1, bodyHeight: first } : { kind: "shared" };
}

/**
 * Whether the compact preview should collapse to protect the queue. `space` is
 * what the waiting list and holding would have with the compact preview shown.
 */
export function previewNeedsCollapse({ space, waitingRow, holdingHeading }: {
  space: number;
  waitingRow: number;
  holdingHeading: number;
}): boolean {
  return space < PREVIEW_KEEPS_ROWS * waitingRow + holdingHeading - 0.5;
}

export type LineBox = { readonly top: number; readonly bottom: number };

/**
 * The tallest height, up to `limit`, whose lower edge does not pass through a
 * line of text. Zero means not even the first line fits.
 */
export function wholeLineCut(lines: readonly LineBox[], limit: number): number {
  let cut = limit;
  for (;;) {
    const crossed = lines.filter(({ top, bottom }) => top < cut - 0.5 && bottom > cut + 0.5);
    if (!crossed.length) return Math.max(0, cut);
    cut = Math.min(...crossed.map(({ top }) => top));
  }
}
