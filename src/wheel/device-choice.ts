/**
 * A one-value preference kept in this browser, as state any part of the page can read and change. It is the pattern the
 * tick choice uses: the value lives in the browser's storage, outside the session and outside backups, so the public wheel
 * has it too; the store keeps every reader in step, including other tabs, and including when the browser refuses to save,
 * in which case the choice holds for as long as the page is open.
 */
import { useSyncExternalStore } from "react";

export interface DeviceChoice<T extends string> {
  /** The saved choice, or the default when nothing usable is saved. */
  readonly read: () => T;
  /** Saves the choice for every reader. Returns false when the browser could not remember it. */
  readonly choose: (value: T) => boolean;
  readonly use: () => { readonly value: T; readonly choose: (value: T) => boolean };
}

export function createDeviceChoice<T extends string>({ key, parse, fallback }: {
  key: string;
  /** Turns whatever was stored into a valid choice. A missing or unrecognized value must give the default. */
  parse: (stored: unknown) => T;
  fallback: T;
}): DeviceChoice<T> {
  const listeners = new Set<() => void>();
  /** The choice when it could not be saved. Cleared as soon as a save works, so storage stays the truth. */
  let unsaved: T | undefined;

  function read(): T {
    try {
      return parse(localStorage.getItem(key));
    } catch {
      return fallback;
    }
  }

  const current = () => unsaved ?? read();

  function subscribe(listener: () => void): () => void {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => { if (event.key === null || event.key === key) listener(); };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  function choose(value: T): boolean {
    let saved = true;
    try {
      localStorage.setItem(key, value);
    } catch {
      saved = false;
    }
    unsaved = saved ? undefined : value;
    listeners.forEach((listener) => listener());
    return saved;
  }

  return {
    read, choose,
    use: () => ({ value: useSyncExternalStore(subscribe, current, () => fallback), choose }),
  };
}
