/**
 * The tick choice as state any part of the page can read and change. The choice lives in this browser's storage, shared
 * with the public wheel and with other tabs; this store keeps every reader of it in step, including when the browser
 * refuses to save it, in which case the choice holds for as long as the page is open.
 */
import { useEffect, useRef, useSyncExternalStore } from "react";
import { createWheelSound, DEFAULT_TICK, readTick, rememberTick, WHEEL_TICK_KEY } from "./wheel-sound";
import type { WheelSound, WheelTick } from "./wheel-sound";

const listeners = new Set<() => void>();
/** The choice when it could not be saved. Cleared as soon as a save works, so storage stays the truth. */
let unsaved: WheelTick | undefined;

function current(): WheelTick {
  return unsaved ?? readTick();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === WHEEL_TICK_KEY) listener(); };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** Saves the choice for every reader. Returns false when the browser could not remember it. */
export function chooseTick(tick: WheelTick): boolean {
  const saved = rememberTick(tick);
  unsaved = saved ? undefined : tick;
  listeners.forEach((listener) => listener());
  return saved;
}

export function useTick(): { readonly tick: WheelTick; readonly choose: (tick: WheelTick) => boolean } {
  const tick = useSyncExternalStore(subscribe, current, () => DEFAULT_TICK);
  return { tick, choose: chooseTick };
}

/** A sound engine of its own for auditioning from a page that has no wheel, such as Settings. It is closed with the page. */
export function useAudition(onFailure: () => void): (tick: WheelTick) => void {
  const sound = useRef<WheelSound | null>(null);
  const failure = useRef(onFailure);
  failure.current = onFailure;
  useEffect(() => () => {
    sound.current?.dispose();
    sound.current = null;
  }, []);
  return (tick) => {
    sound.current ??= createWheelSound(() => failure.current());
    sound.current.audition(tick);
  };
}
