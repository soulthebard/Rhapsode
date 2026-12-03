import { useEffect, useRef, useState } from "react";
import type { FocusEvent, ReactNode } from "react";
import { Icon } from "./icons";
import { Note } from "./feedback";
import type { Tone } from "./feedback";

/** How long a toast stays when nobody is hovering over it or using the keyboard in it. */
export const TOAST_MS = 5000;

export type ToastMessage = {
  /** Identifies the notice. A new token is a new toast, which announces again and starts a fresh countdown. */
  readonly token: object;
  readonly tone: Tone;
  readonly children: ReactNode;
};

const keys = new WeakMap<object, number>();
let issued = 0;
function keyFor(token: object) {
  const known = keys.get(token);
  if (known !== undefined) return known;
  issued += 1;
  keys.set(token, issued);
  return issued;
}

/**
 * A compact confirmation, fixed at the corner of the window, so it takes no room from the dashboard and moves nothing.
 * The live region is always mounted, so a message that arrives is announced. Nothing here takes focus.
 * Only transient confirmations belong here. A failure or a warning that needs action stays where the manager must see it.
 */
export function ToastRegion({ message, onDismiss, clearOfActions = false }: {
  message: ToastMessage | null;
  onDismiss: () => void;
  /** Sits above the dashboard's bottom action bar, so a toast never covers Advance, Copy or Undo. */
  clearOfActions?: boolean;
}) {
  return <div className={`toast-region${clearOfActions ? " toast-region--above-actions" : ""}`} role="status">
    {message && <Toast key={keyFor(message.token)} message={message} onDismiss={onDismiss} />}
  </div>;
}

function Toast({ message, onDismiss }: { message: ToastMessage; onDismiss: () => void }) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const left = useRef(TOAST_MS);
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  /** Where focus was before it moved into the toast, so a dismissal by keyboard does not lose the manager's place. */
  const returnTo = useRef<HTMLElement | null>(null);

  // The countdown stops while the toast is hovered or has keyboard focus, and resumes with what was left.
  useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = window.setTimeout(() => dismiss.current(), left.current);
    return () => {
      window.clearTimeout(timer);
      left.current = Math.max(0, left.current - (Date.now() - started));
    };
  }, [paused]);

  function enter(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget) && event.relatedTarget instanceof HTMLElement) returnTo.current = event.relatedTarget;
    setFocused(true);
  }

  function leave(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }

  function close() {
    if (returnTo.current?.isConnected) returnTo.current.focus({ preventScroll: true });
    onDismiss();
  }

  return <div className="toast" onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocus={enter} onBlur={leave}>
    <Note tone={message.tone}>{message.children}</Note>
    <button type="button" className="toast__dismiss" aria-label="Dismiss notification" onClick={close}>
      <Icon name="close" />
    </button>
  </div>;
}
