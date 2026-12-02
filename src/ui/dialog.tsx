import { useEffect, useId, useRef } from "react";
import type { KeyboardEvent, ReactNode } from "react";

const FOCUSABLE = "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), " +
  "a[href], summary, [tabindex]:not([tabindex='-1'])";

/** Keeps Tab inside the dialog, or inside `root` when something within it, such as a fullscreen view, has taken over the screen. */
export function containTab(event: KeyboardEvent<HTMLElement>, root: HTMLElement = event.currentTarget) {
  if (event.key !== "Tab") return;
  const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)]
    .filter((item) => item.getClientRects().length > 0);
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) return;
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/**
 * A modal dialog with a fixed title and footer around a scrolling body. It never
 * closes from a backdrop click. Focus starts on `data-autofocus` when present and
 * returns to the previous element on close.
 */
export function Dialog({ title, size, onDismiss, dismissible = true, children, footer, focusKey, className = "", headerActions, elementRef, ...data }: {
  title: string;
  size: "small" | "add" | "review" | "wheel";
  className?: string;
  /** Controls beside the title, such as a fullscreen toggle. */
  headerActions?: ReactNode;
  /** Gives the caller the dialog element, for what only the element can do, such as going fullscreen. */
  elementRef?: (element: HTMLDialogElement | null) => void;
  "data-expanded"?: string | undefined;
  onDismiss: () => void;
  dismissible?: boolean;
  children: ReactNode;
  footer?: ReactNode;
  /** Changing this moves focus again, for the next step of the same dialog. */
  focusKey?: string;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    element.showModal();
    return () => {
      element.close();
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  useEffect(() => {
    const element = dialog.current;
    // A wheel is the first thing a dialog shows, so the control that takes focus must not scroll it out of view.
    (element?.querySelector<HTMLElement>("[data-autofocus]") ?? element)?.focus({ preventScroll: element?.classList.contains("dialog--wheel") === true });
  }, [focusKey]);

  return <dialog ref={(element) => { dialog.current = element; elementRef?.(element); }} className={`dialog dialog--${size} ${className}`}
    aria-labelledby={titleId} tabIndex={-1} {...data} onKeyDown={containTab}
    onCancel={(event) => {
      event.preventDefault();
      if (dismissible) onDismiss();
    }}
    onClose={() => {
      // Ignore the event left over from a close that was followed by reopening.
      if (dialog.current && !dialog.current.open) onDismiss();
    }}>
    {headerActions ?
      <div className="dialog__header"><h2 id={titleId} className="dialog__title">{title}</h2>{headerActions}</div> :
      <h2 id={titleId} className="dialog__title">{title}</h2>}
    <div className="dialog__body">{children}</div>
    {footer && <div className="dialog__footer">{footer}</div>}
  </dialog>;
}
