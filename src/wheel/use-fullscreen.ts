/**
 * Fullscreen for one element: the browser's own when it allows it, and otherwise a view that fills the window. Either way
 * the element stays mounted, so nothing about the wheel inside it is rebuilt, redrawn, or drawn again.
 *
 * The element must be one the browser can make fullscreen. A `<dialog>` is not: Chromium refuses it outright ("Dialog
 * elements are invalid"), so the dashboard's wheel goes fullscreen through a container inside its dialog instead.
 */
import { useEffect, useState } from "react";
import type { RefObject } from "react";

/** Why the view fills the window instead of going fullscreen, in words the manager can act on. */
export const FILL_NOTE = {
  unavailable: "Fullscreen is not available in this browser, so the wheel fills the window instead.",
  declined: "This browser did not allow fullscreen, so the wheel fills the window instead.",
} as const;

export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false);
  const [filled, setFilled] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    // Held now, because React clears the ref before this cleanup runs.
    const element = target.current;
    const sync = () => setNative(document.fullscreenElement !== null && document.fullscreenElement === element);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      // Leaving the wheel leaves fullscreen too.
      if (document.fullscreenElement && document.fullscreenElement === element) void document.exitFullscreen().catch(() => undefined);
    };
  }, [target]);

  /** Leaves fullscreen or the window-filling view, whichever is showing. False when neither was, so Escape can go on to close. */
  function leave(): boolean {
    if (target.current && document.fullscreenElement === target.current) {
      void document.exitFullscreen().catch(() => undefined);
      return true;
    }
    if (filled) {
      setFilled(false);
      setNote("");
      return true;
    }
    return false;
  }

  async function toggle() {
    setNote("");
    if (leave()) return;
    const element = target.current;
    if (!element?.requestFullscreen || document.fullscreenEnabled === false) {
      setFilled(true);
      setNote(FILL_NOTE.unavailable);
      return;
    }
    try {
      await element.requestFullscreen();
    } catch {
      // The browser declined, so the view fills the window instead. The wheel and its state are the same.
      setFilled(true);
      setNote(FILL_NOTE.declined);
    }
  }

  return { full: native || filled, native, filled, leave, toggle, note };
}
