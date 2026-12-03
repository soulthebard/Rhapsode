import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, FocusEvent, ReactNode } from "react";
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

/** Narrower than this and the gap in the action bar is not used: the corner is. */
const MIN_GAP_PX = 224;
/** The room kept between the toast and the buttons beside it. */
const GAP_MARGIN_PX = 8;
/** The most the toast ever takes, the same as its width in the corner. */
const MAX_WIDTH_PX = 416;

/**
 * The empty stretch of the dashboard's action bar, between Undo at its start and Advance, Copy and Advance & Copy at its
 * end, when the bar is on one row and wholly in view. Nothing there can be covered, so a toast placed in it never hides
 * a control, and the preview strip above keeps all of its own. It is measured from the buttons themselves, so it follows
 * the window, the text size and the theme. Anywhere else (another screen, a stacked or scrolling bar) it is null, and the
 * toast stays in the corner of the window.
 */
function actionBarGap(): CSSProperties | null {
  const bar = document.querySelector<HTMLElement>(".action-bar");
  const start = bar?.querySelector<HTMLElement>(".action-bar__undo");
  const end = bar?.querySelector<HTMLElement>(".action-bar__main");
  if (!bar || !start || !end) return null;
  const frame = bar.getBoundingClientRect();
  const first = start.getBoundingClientRect();
  const last = end.getBoundingClientRect();
  const inView = frame.height > 0 && frame.top >= 0 && frame.bottom <= window.innerHeight;
  const oneRow = first.height > 0 && last.top < first.bottom && last.bottom > first.top;
  if (!inView || !oneRow) return null;
  const left = first.right + GAP_MARGIN_PX;
  const width = Math.min(MAX_WIDTH_PX, last.left - GAP_MARGIN_PX - left);
  if (width < MIN_GAP_PX) return null;
  return { left, right: "auto", width, bottom: window.innerHeight - frame.bottom + 4 };
}

/**
 * A compact confirmation, fixed in the window, so it takes no room from the dashboard and moves nothing. On the dashboard
 * it sits in the empty middle of the action bar when there is room for it, and otherwise in the bottom corner, above the
 * action bar. The live region is always mounted, so a message that arrives is announced. Nothing here takes focus.
 * Only transient confirmations belong here. A failure or a warning that needs action stays where the manager must see it.
 */
export function ToastRegion({ message, onDismiss, clearOfActions = false }: {
  message: ToastMessage | null;
  onDismiss: () => void;
  /** Sits above the dashboard's bottom action bar, so a toast never covers Advance, Copy or Undo. */
  clearOfActions?: boolean;
}) {
  const [gap, setGap] = useState<CSSProperties | null>(null);
  const token = message?.token;
  // Placed when a toast arrives, and again if the window changes while it is up.
  useLayoutEffect(() => {
    if (!token || !clearOfActions) { setGap(null); return; }
    const place = () => setGap((current) => {
      const next = actionBarGap();
      return JSON.stringify(next) === JSON.stringify(current) ? current : next;
    });
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [token, clearOfActions]);
  const inBar = gap !== null && message !== null;
  return <div className={`toast-region${clearOfActions && !inBar ? " toast-region--above-actions" : ""}`}
    style={inBar ? gap : undefined} role="status">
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
