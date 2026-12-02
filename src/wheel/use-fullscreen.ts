/**
 * Fullscreen for one element: the browser's own when it allows it, and otherwise a view that fills the window. Either way
 * the element stays mounted, so nothing about the wheel inside it is rebuilt, redrawn, or drawn again.
 */
import { useEffect, useState } from "react";
import type { RefObject } from "react";

export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [native, setNative] = useState(false);
  const [filled, setFilled] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    const sync = () => setNative(document.fullscreenElement !== null && document.fullscreenElement === target.current);
    document.addEventListener("fullscreenchange", sync);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      // Leaving the wheel leaves fullscreen too.
      if (document.fullscreenElement && document.fullscreenElement === target.current) void document.exitFullscreen().catch(() => undefined);
    };
  }, [target]);

  async function toggle() {
    setNote("");
    if (native) {
      await document.exitFullscreen().catch(() => undefined);
      return;
    }
    if (filled) {
      setFilled(false);
      return;
    }
    try {
      if (!target.current?.requestFullscreen) throw new Error("Fullscreen is not available.");
      await target.current.requestFullscreen();
    } catch {
      // The browser declined, so the view fills the window instead. The wheel and its state are the same.
      setFilled(true);
      setNote("This browser did not allow fullscreen, so the wheel fills the window instead.");
    }
  }

  return { full: native || filled, filled, setFilled, toggle, note };
}
