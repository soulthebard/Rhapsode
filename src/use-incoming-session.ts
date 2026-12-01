import { useCallback, useEffect, useRef, useState } from "react";
import type { HandoffChoices, SessionHandoffV1 } from "./domain/handoff";
import { decodeSessionFile, decodeSessionFragment, SESSION_BYTE_LIMIT, sessionFragment } from "./storage/session-handoff";

/** A session awaiting the manager's decision. It lives in memory until an import is committed. */
export type Incoming = { readonly key: number; readonly hash?: string } & (
  | { readonly kind: "reading" }
  | { readonly kind: "failed"; readonly message: string }
  | { readonly kind: "review"; readonly handoff: SessionHandoffV1; readonly choices: HandoffChoices }
);

/** Removes a session link from the address bar, leaving other fragments alone. */
function clearAddress(hash: string) {
  if (location.hash === hash) history.replaceState(history.state, "", location.pathname + location.search);
}

export function useIncomingSession() {
  const [incoming, setIncoming] = useState<Incoming | null>(null);
  const latest = useRef(0);

  const open = useCallback((read: () => Promise<SessionHandoffV1>, hash?: string) => {
    const key = ++latest.current;
    const source = hash === undefined ? { key } : { key, hash };
    if (hash === undefined && sessionFragment(location.hash) !== undefined) clearAddress(location.hash);
    setIncoming({ ...source, kind: "reading" });
    const finish = (result: Incoming) => { if (latest.current === key) setIncoming(result); };
    void read().then(
      (handoff) => finish({ ...source, kind: "review", handoff, choices: {} }),
      (error: unknown) => finish({ ...source, kind: "failed", message: error instanceof Error ? error.message : String(error) }),
    );
  }, []);

  // A link pasted into a tab that already has Rhapsode open changes the fragment without reloading.
  useEffect(() => {
    const check = () => {
      const value = sessionFragment(location.hash);
      if (value !== undefined) open(() => decodeSessionFragment(value), location.hash);
    };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [open]);

  const openFile = useCallback((file: File) => open(async () => {
    if (file.size > SESSION_BYTE_LIMIT) throw new Error("Choose a session file no larger than 128 KiB.");
    return decodeSessionFile(await file.text());
  }), [open]);

  /** Ends the review identified by `key`. A newer link or file is left in place. */
  const close = useCallback((item: Incoming) => {
    if (item.hash !== undefined) clearAddress(item.hash);
    setIncoming((current) => current?.key === item.key ? null : current);
  }, []);

  const choose = useCallback((index: number, singerId: string) => {
    setIncoming((current) => current?.kind === "review" ?
      { ...current, choices: { ...current.choices, [index]: singerId } } : current);
  }, []);

  return { incoming, openFile, close, choose };
}
