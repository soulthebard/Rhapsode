/** Where a key press happened, reduced to what the Undo shortcut needs to know. */
export interface ShortcutTarget {
  readonly tagName: string;
  readonly type?: string;
  readonly isContentEditable: boolean;
}

export interface ShortcutEvent {
  readonly key: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
  readonly repeat: boolean;
  readonly isComposing: boolean;
  readonly defaultPrevented: boolean;
}

const NOT_TEXT = new Set(["button", "checkbox", "radio", "range", "file", "submit", "reset", "color"]);

/** Fields with their own native Undo keep it. */
function hasNativeUndo({ tagName, type, isContentEditable }: ShortcutTarget): boolean {
  const tag = tagName.toLowerCase();
  return isContentEditable || tag === "textarea" || tag === "select" || (tag === "input" && !NOT_TEXT.has(type ?? "text"));
}

/**
 * Whether Ctrl+Z or Cmd+Z should undo the last queue change. `operational` is
 * false away from the dashboard and while a dialog, menu, or popover is open.
 */
export function isQueueUndo(event: ShortcutEvent, target: ShortcutTarget | null, operational: boolean): boolean {
  return operational && event.key.toLowerCase() === "z" && (event.ctrlKey || event.metaKey) &&
    !event.shiftKey && !event.altKey && !event.repeat && !event.isComposing && !event.defaultPrevented &&
    !(target && hasNativeUndo(target));
}
