/** Measures the rendered dashboard and applies the decisions in layout-fit.ts. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { allocateHolding, previewNeedsCollapse, wholeLineCut } from "./layout-fit";
import type { LineBox } from "./layout-fit";

/** These match the layout breakpoints in styles/dashboard.css. */
export const PINNED_SHELL = "(min-width: 40em) and (min-height: 37.5em)";
export const SPLIT_LISTS = "(min-width: 52.5em) and (min-height: 37.5em)";
const SHORT_WINDOW = "(max-height: 37.49em)";

const WAITING_LIST = "[aria-label='Waiting singers']";
const WAITING_ROWS = "[aria-label='Waiting singers'] > .row";
const HELD_ROWS = "[aria-label='Held singers'] > .row";

/** One waiting row, or its standard height for the current sizing when the list is empty. */
function waitingRowHeight(scope: Element): number {
  const row = scope.querySelector<HTMLElement>(WAITING_ROWS);
  if (row?.offsetHeight) return row.offsetHeight;
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize);
  if (matchMedia("(pointer: coarse)").matches) return root * 3.0625;
  // The standard row height is a fluid size, so it is read from the stylesheet rather than repeated here.
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;visibility:hidden;height:var(--row-height)";
  scope.append(probe);
  const height = probe.offsetHeight;
  probe.remove();
  return height || root * 2.375;
}

/**
 * The height at which the waiting list shows all it contains. It is read from the
 * contents, because the list itself stretches to fill whatever Holding leaves.
 */
function waitingListNeeds(scope: Element): number {
  const list = scope.querySelector<HTMLElement>(".queue__waiting");
  const first = list?.firstElementChild;
  const last = list?.lastElementChild;
  if (!list || !first || !last) return 0;
  const content = last.getBoundingClientRect().bottom - first.getBoundingClientRect().top;
  return Math.max(content, parseFloat(getComputedStyle(list).minHeight) || 0);
}

/** Runs `measure` after every render, and again when a watched element or the window changes size. */
function useMeasure(measure: () => void, watch: () => readonly (Element | null | undefined)[]) {
  const latest = useRef(measure);
  latest.current = measure;
  useLayoutEffect(() => latest.current());
  useEffect(() => {
    const run = () => latest.current();
    const observer = new ResizeObserver(run);
    for (const element of watch()) if (element) observer.observe(element);
    window.addEventListener("resize", run);
    // Row and line heights change once the bundled fonts arrive.
    void document.fonts?.ready.then(run);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", run);
    };
  }, []);
}

export type HoldingFit = {
  /** Height of the held rows at rest. `undefined` leaves holding unbounded. */
  readonly bodyHeight: number | undefined;
  /** True when the two lists must share one scroller even in a wide window. */
  readonly shared: boolean;
};

const UNBOUNDED: HoldingFit = { bodyHeight: undefined, shared: false };

export function useHoldingFit(scroll: RefObject<HTMLElement | null>, holding: RefObject<HTMLElement | null>): HoldingFit {
  const [fit, setFit] = useState<HoldingFit>(UNBOUNDED);
  const apply = (next: HoldingFit) => setFit((previous) =>
    previous.bodyHeight === next.bodyHeight && previous.shared === next.shared ? previous : next);

  useMeasure(() => {
    const space = scroll.current?.clientHeight;
    const section = holding.current;
    if (!matchMedia(SPLIT_LISTS).matches) {
      apply(UNBOUNDED);
      return;
    }
    // A hidden dashboard measures as zero, so the last allocation stands.
    if (!space || !section) return;
    const body = section.querySelector<HTMLElement>(".holding__body");
    if (!body || body.hidden) return;
    const rows = [...section.querySelectorAll<HTMLElement>(HELD_ROWS)].map((row) => row.offsetHeight);
    const result = allocateHolding({
      space, rows, heading: section.offsetHeight - body.offsetHeight,
      waitingRow: waitingRowHeight(scroll.current as HTMLElement),
      waitingNeeds: waitingListNeeds(scroll.current as HTMLElement),
    });
    apply(result.kind === "shared" ? { bodyHeight: undefined, shared: true } :
      { bodyHeight: result.rows ? result.bodyHeight : undefined, shared: false });
  }, () => [scroll.current, holding.current, scroll.current?.querySelector(WAITING_LIST)]);

  return fit;
}

/**
 * True when the window is too short for the compact preview. This never touches
 * the manager's saved preference, so the preview returns when space does.
 */
export function usePreviewAutoCollapse(panel: RefObject<HTMLElement | null>): boolean {
  const [collapse, setCollapse] = useState(false);

  useMeasure(() => {
    if (!matchMedia(PINNED_SHELL).matches) {
      // The page scrolls here, so only a very short window needs the room.
      setCollapse(matchMedia(SHORT_WINDOW).matches);
      return;
    }
    const dashboard = panel.current?.closest(".dashboard");
    const scroll = dashboard?.querySelector<HTMLElement>(".queue__scroll");
    const body = panel.current?.querySelector<HTMLElement>(".export__body");
    if (!dashboard || !scroll?.clientHeight || !body) return;
    // Judged as if the compact preview were shown, and without passing messages, so it cannot flip back and forth.
    const compact = parseFloat(getComputedStyle(body).height) + parseFloat(getComputedStyle(body).marginTop);
    const passing = [...dashboard.querySelectorAll<HTMLElement>("[data-passing]")]
      .reduce((total, element) => total + element.offsetHeight, 0);
    const heading = scroll.querySelector<HTMLElement>(".holding__heading");
    setCollapse(previewNeedsCollapse({
      space: scroll.clientHeight + passing - (body.hidden ? compact : 0),
      waitingRow: waitingRowHeight(scroll),
      holdingHeading: (heading?.offsetHeight ?? 32) + 1,
    }));
  }, () => {
    const dashboard = panel.current?.closest(".dashboard");
    return [dashboard, dashboard?.querySelector(".queue__scroll")];
  });

  return collapse;
}

function lineBoxes(content: Element): LineBox[] {
  const origin = content.getBoundingClientRect().top;
  const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const lines: LineBox[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const box of range.getClientRects()) {
      // Widen each glyph box to its line, which is what must stay whole.
      const lineHeight = parseFloat(getComputedStyle(node.parentElement as Element).lineHeight) || box.height;
      const extra = Math.max(0, lineHeight - box.height) / 2;
      lines.push({ top: box.top - origin - extra, bottom: box.bottom - origin + extra });
    }
  }
  return lines;
}

/**
 * Ends the compact preview between lines. `frame` has a fixed height, so the
 * layout around it stays put. Returns whether anything is left out.
 */
export function useWholeLines(frame: RefObject<HTMLElement | null>, clip: RefObject<HTMLElement | null>): boolean {
  const [truncated, setTruncated] = useState(false);

  useMeasure(() => {
    const outer = frame.current;
    const inner = clip.current;
    const content = inner?.firstElementChild;
    if (!outer?.clientHeight || !inner || !content) return;
    const style = getComputedStyle(outer);
    const room = outer.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const full = content.scrollHeight;
    const next = full > room + 0.5;
    inner.style.maxHeight = next ? `${wholeLineCut(lineBoxes(content), room)}px` : "";
    setTruncated(next);
  }, () => [frame.current]);

  return truncated;
}
