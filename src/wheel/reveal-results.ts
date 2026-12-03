/**
 * Bringing a finished draw's results into view when the wheel and its results are stacked. These are decisions about
 * geometry and motion, kept apart from the component so each can be tested on its own. Nothing here moves focus.
 */
import type { PickMotion } from "../domain/wheel-darts";

/** The vertical extent of a box on screen. */
export interface Edge { readonly top: number; readonly bottom: number }

/**
 * Stacked is read from where the two parts are, not from a window width or a device: the results are below the wheel when
 * their top is at or past the wheel's bottom. A narrow desktop window and enlarged text stack the same way a phone does.
 */
export function isStacked(wheel: Edge, results: Edge): boolean {
  return results.top >= wheel.bottom - 1;
}

/**
 * Whether the batch has to be scrolled to. Not when its top is on screen and it is either all on screen or too tall to be,
 * because moving it would only hide what the manager can already see.
 */
export function batchNeedsScroll(batch: Edge, view: Edge): boolean {
  if (batch.top < view.top || batch.top >= view.bottom) return true;
  return batch.bottom > view.bottom && batch.bottom - batch.top <= view.bottom - view.top;
}

/** Smooth only where the wheel's own motion is full. Reduced motion, in the system or in the wheel's choice, scrolls at once. */
export function scrollBehaviorFor(motion: PickMotion): ScrollBehavior {
  return motion === "full" ? "smooth" : "auto";
}

const edge = (element: Element): Edge => {
  const { top, bottom } = element.getBoundingClientRect();
  return { top, bottom };
};

/** The nearest ancestor that scrolls vertically, or none when the page itself does. */
function scrollParent(element: Element): Element | null {
  for (let parent = element.parentElement; parent; parent = parent.parentElement) {
    const { overflowY } = getComputedStyle(parent);
    if ((overflowY === "auto" || overflowY === "scroll") && parent.scrollHeight > parent.clientHeight) return parent;
  }
  return null;
}

/** What the scrolling parent shows of the screen: its box inside the window. */
function visibleEdge(parent: Element | null): Edge {
  const window_ = { top: 0, bottom: window.innerHeight };
  if (!parent) return window_;
  const box = edge(parent);
  return { top: Math.max(box.top, window_.top), bottom: Math.min(box.bottom, window_.bottom) };
}

export type Reveal = "scrolled" | "visible" | "side-by-side";

/** Aligns the top of the latest batch with the top of what is shown, if stacked and not already in view. */
export function revealLatestBatch({ wheel, results, batch, motion }: {
  wheel: Element;
  results: Element;
  batch: Element;
  motion: PickMotion;
}): Reveal {
  if (!isStacked(edge(wheel), edge(results))) return "side-by-side";
  if (!batchNeedsScroll(edge(batch), visibleEdge(scrollParent(batch)))) return "visible";
  batch.scrollIntoView({ block: "start", behavior: scrollBehaviorFor(motion) });
  return "scrolled";
}
