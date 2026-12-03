import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { Icon } from "./icons";
import type { IconName } from "./icons";
import { Popover } from "./popover";

export type MenuItem =
  | "separator"
  | {
      readonly label: string;
      readonly icon?: IconName;
      /** Receives the menu button, so a follow-up surface can anchor to it. */
      readonly onSelect: (trigger: HTMLButtonElement) => void;
      /** Why the action does not apply. The item stays listed and says so. */
      readonly unavailable?: string | false;
      /** What the action covers, shown under the label while it is available. */
      readonly note?: string;
      readonly danger?: boolean;
    };

/** Next focused item for the arrow, Home, and End keys, wrapping at both ends. */
export function menuIndex(key: string, current: number, count: number): number | undefined {
  if (count === 0) return undefined;
  switch (key) {
    case "ArrowDown": return (current + 1) % count;
    case "ArrowUp": return (current - 1 + count) % count;
    case "Home": return 0;
    case "End": return count - 1;
    default: return undefined;
  }
}

export function Menu({ label, items, children, className = "button button--icon", focusId, disabled = false }: {
  /** Accessible name of the button and its menu. */
  label: string;
  items: readonly MenuItem[];
  children: ReactNode;
  className?: string;
  focusId?: string;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState<{ last: boolean } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const entries = () => [...(list.current?.querySelectorAll<HTMLElement>("[role='menuitem']") ?? [])];

  useEffect(() => {
    if (!open) return;
    const items = entries();
    (open.last ? items.at(-1) : items[0])?.focus({ preventScroll: true });
  }, [open]);

  function close(restore: boolean) {
    setOpen(null);
    if (restore) trigger.current?.focus();
  }

  function navigate(event: KeyboardEvent) {
    if (event.key === "Tab") {
      // Return to the button first, so Tab continues from where the menu was opened.
      close(true);
      return;
    }
    const items = entries();
    const next = menuIndex(event.key, items.indexOf(document.activeElement as HTMLElement), items.length);
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  }

  return <>
    <button ref={trigger} type="button" className={className} aria-haspopup="menu" aria-expanded={open !== null}
      aria-label={label} title={label} data-focus={focusId} disabled={disabled}
      onClick={() => open ? close(false) : setOpen({ last: false })}
      onKeyDown={(event) => {
        if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
        event.preventDefault();
        setOpen({ last: event.key === "ArrowUp" });
      }}>
      {children}
    </button>
    {open && <Popover anchor={trigger.current} onDismiss={close} role="menu" label={label} className="popover--menu" autoFocus={false}>
      <ul ref={list} role="none" className="menu" onKeyDown={navigate}>
        {items.map((item, index) => item === "separator" ?
          <li key={index} role="separator" className="menu__separator" /> :
          <li key={index} role="none">
            <button type="button" role="menuitem" tabIndex={-1} aria-disabled={item.unavailable ? true : undefined}
              className={`menu__item${item.danger ? " menu__item--danger" : ""}`}
              onClick={() => {
                if (item.unavailable) return;
                const button = trigger.current;
                close(true);
                if (button) item.onSelect(button);
              }}>
              {item.icon && <Icon name={item.icon} />}
              <span>{item.label}{(item.unavailable || item.note) && <small>{item.unavailable || item.note}</small>}</span>
            </button>
          </li>)}
      </ul>
    </Popover>}
  </>;
}
