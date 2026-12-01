import { useEffect, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

const MARGIN = 8;

/**
 * A non-modal surface anchored to its trigger, placed in the browser's top layer
 * so scrolling lists cannot clip it. Escape, an outside press, and moving focus
 * elsewhere dismiss it. It does not trap focus.
 */
export function Popover({ anchor, onDismiss, role = "dialog", label, className = "", autoFocus = true, children }: {
  anchor: HTMLElement | null;
  /** `restore` is true when focus should go back to the trigger. */
  onDismiss: (restore: boolean) => void;
  role?: "dialog" | "menu";
  label: string;
  className?: string;
  autoFocus?: boolean;
  children: ReactNode;
}) {
  const surface = useRef<HTMLDivElement>(null);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;

  useLayoutEffect(() => {
    const element = surface.current;
    if (!element) return;
    if (typeof element.showPopover === "function") element.showPopover();
    const place = () => {
      if (!anchor?.isConnected) return;
      const target = anchor.getBoundingClientRect();
      const width = element.offsetWidth;
      const viewWidth = document.documentElement.clientWidth;
      const viewHeight = window.innerHeight;
      element.style.maxHeight = `${viewHeight - 2 * MARGIN}px`;
      const height = element.offsetHeight;
      const below = target.bottom + 4;
      const above = target.top - height - 4;
      const lowest = Math.max(MARGIN, viewHeight - height - MARGIN);
      const preferredTop = below + height <= viewHeight - MARGIN ? below : above >= MARGIN ? above : lowest;
      const preferred = target.left + width <= viewWidth - MARGIN ? target.left : target.right - width;
      element.style.left = `${Math.max(MARGIN, Math.min(preferred, viewWidth - width - MARGIN))}px`;
      // A trigger scrolled out of sight must not take the surface with it.
      element.style.top = `${Math.max(MARGIN, Math.min(preferredTop, lowest))}px`;
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(element);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [anchor]);

  useEffect(() => {
    if (autoFocus) {
      const element = surface.current;
      (element?.querySelector<HTMLElement>("[data-autofocus]") ?? element)?.focus({ preventScroll: true });
    }
    const outside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!surface.current?.contains(target) && !anchor?.contains(target)) dismiss.current(false);
    };
    document.addEventListener("pointerdown", outside, true);
    return () => document.removeEventListener("pointerdown", outside, true);
  }, [anchor, autoFocus]);

  return <div ref={surface} popover="manual" role={role} aria-label={label} tabIndex={-1} className={`popover ${className}`}
    onKeyDown={(event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      dismiss.current(true);
    }}
    onBlur={(event) => {
      const next = event.relatedTarget;
      if (next instanceof Node && !event.currentTarget.contains(next) && !anchor?.contains(next)) dismiss.current(false);
    }}>
    {children}
  </div>;
}
