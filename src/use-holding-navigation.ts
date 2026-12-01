/**
 * Moves between the waiting list and Holding when both share one scroller, or the
 * page does. It only scrolls and moves focus: nothing in the session changes.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { flushSync } from "react-dom";
import { returnTarget } from "./domain/queue-feedback";

const ROWS = "[aria-label='Waiting singers'] > .row";

type Place = {
  /** The waiting row that was at the top, where it sat, and its index at that time. */
  readonly entryId: string | undefined;
  readonly index: number;
  readonly offset: number;
};

/** The queue's own scroller when it has one, and otherwise the page. */
function workspace(section: HTMLElement) {
  const scroll = section.querySelector<HTMLElement>(".queue__scroll") as HTMLElement;
  const own = getComputedStyle(scroll).overflowY === "auto";
  if (own) {
    const box = scroll.getBoundingClientRect();
    return {
      top: box.top, bottom: box.bottom, by: (delta: number) => { scroll.scrollTop += delta; },
      atEnd: () => scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2,
    };
  }
  // On a scrolling page, the pinned queue heading and action bar cover the edges.
  const header = section.querySelector<HTMLElement>(".queue__header");
  const bar = section.closest(".dashboard")?.querySelector<HTMLElement>(".action-bar");
  const pinned = (element: HTMLElement | null | undefined) =>
    element && getComputedStyle(element).position === "sticky" ? element.offsetHeight : 0;
  return {
    top: pinned(header), bottom: window.innerHeight - pinned(bar),
    by: (delta: number) => window.scrollBy(0, delta),
    atEnd: () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
  };
}

export function useHoldingNavigation(
  section: RefObject<HTMLElement | null>, holding: RefObject<HTMLElement | null>, openHolding: () => void,
) {
  const [atHolding, setAtHolding] = useState(false);
  const left = useRef<Place | null>(null);

  const check = () => {
    const queue = section.current;
    const target = holding.current;
    const list = queue?.querySelector<HTMLElement>(".queue__waiting");
    if (!queue || !target || !list || !queue.offsetHeight) return;
    const view = workspace(queue);
    const box = target.getBoundingClientRect();
    // "At Holding" means the waiting list has been left behind and Holding is near the top,
    // or as far up as the content allows.
    setAtHolding(list.getBoundingClientRect().top < view.top - 1 && box.top < view.bottom - 8 &&
      (box.top <= view.top + (view.bottom - view.top) / 3 || view.atEnd()));
  };
  const latest = useRef(check);
  latest.current = check;
  useLayoutEffect(() => latest.current());
  useEffect(() => {
    const run = () => latest.current();
    // Capture catches the queue's own scroller as well as the page.
    window.addEventListener("scroll", run, true);
    window.addEventListener("resize", run);
    return () => {
      window.removeEventListener("scroll", run, true);
      window.removeEventListener("resize", run);
    };
  }, []);

  function goToHolding() {
    const queue = section.current;
    const target = holding.current;
    if (!queue || !target) return;
    const before = workspace(queue);
    const rows = [...queue.querySelectorAll<HTMLElement>(ROWS)];
    const index = rows.findIndex((row) => row.getBoundingClientRect().bottom > before.top + 4);
    const row = rows[index];
    left.current = {
      entryId: row?.dataset.entry, index: Math.max(0, index),
      offset: row ? row.getBoundingClientRect().top - before.top : 0,
    };
    // Holding has to be open before its place can be measured.
    flushSync(openHolding);
    target.querySelector<HTMLElement>(".holding__toggle")?.focus({ preventScroll: true });
    const view = workspace(queue);
    view.by(target.getBoundingClientRect().top - view.top);
    latest.current();
  }

  function backToQueue() {
    const queue = section.current;
    if (!queue) return;
    const rows = [...queue.querySelectorAll<HTMLElement>(ROWS)];
    const saved = left.current;
    const found = returnTarget(rows.map((row) => row.dataset.entry ?? ""), saved?.entryId, saved?.index ?? 0);
    const row = found === undefined ? undefined : rows[found];
    const view = workspace(queue);
    if (row) {
      // A row that was partly out of view comes back whole, so the focused control is not clipped.
      view.by(row.getBoundingClientRect().top - view.top - Math.max(0, saved?.offset ?? 0));
      row.querySelector<HTMLElement>("[aria-haspopup='menu']")?.focus({ preventScroll: true });
    } else {
      const list = queue.querySelector<HTMLElement>(".queue__waiting");
      if (list) view.by(list.getBoundingClientRect().top - view.top);
      queue.focus({ preventScroll: true });
    }
    latest.current();
  }

  return { atHolding, goToHolding, backToQueue };
}
