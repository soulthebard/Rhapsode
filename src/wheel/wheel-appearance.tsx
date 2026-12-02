/**
 * The public wheel's appearance control: a popover from a button in the page's bar, in the same place and manner as the
 * tick choice. It changes only this device's wheel page.
 */
import { useId, useRef, useState } from "react";
import { Icon } from "../ui/icons";
import { Popover } from "../ui/popover";
import { WHEEL_PALETTE_CHOICES } from "./wheel-theme";
import type { WheelAppearance, WheelThemePrefs } from "./wheel-theme";

const CHOICES: readonly { value: WheelAppearance; label: string; note: string; icon: "monitor" | "sun" | "moon" }[] = [
  { value: "system", label: "System", note: "Follows this device. The default", icon: "monitor" },
  { value: "light", label: "Light", note: "", icon: "sun" },
  { value: "dark", label: "Dark", note: "", icon: "moon" },
];
const GROUPS = [{ collection: "core", title: "Core foundations" }, { collection: "epic", title: "EPIC sagas" }, { collection: "bundled", title: "Other" }] as const;

export function WheelAppearance({ prefs, choose, note }: { prefs: WheelThemePrefs; choose: (prefs: WheelThemePrefs) => void; note: string }) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const name = useId();
  return <>
    <button type="button" ref={trigger} className="button button--compact" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((was) => !was)}>
      <Icon name="settings" />Appearance
    </button>
    {open && <Popover anchor={trigger.current} label="Appearance" className="popover--appearance"
      onDismiss={(restore) => { setOpen(false); if (restore) trigger.current?.focus(); }}>
      <fieldset className="tick-choice">
        <legend>Light or dark</legend>
        {CHOICES.map(({ value, label, note: detail, icon }) => <label key={value} className="wheel-appearance__row">
          <input type="radio" name={name} data-autofocus={prefs.appearance === value ? true : undefined} checked={prefs.appearance === value}
            onChange={() => choose({ ...prefs, appearance: value })} />
          <span><Icon name={icon} />{label}{detail && <small>{detail}</small>}</span>
        </label>)}
      </fieldset>
      <label className="field">Palette
        <select value={prefs.palette} onChange={(event) => choose({ ...prefs, palette: event.target.value as WheelThemePrefs["palette"] })}>
          {GROUPS.map(({ collection, title }) => <optgroup key={collection} label={title}>
            {WHEEL_PALETTE_CHOICES.filter((choice) => choice.collection === collection).map((choice) => <option key={choice.id} value={choice.id}>{choice.name}</option>)}
          </optgroup>)}
        </select>
      </label>
      <p className="muted">Kept in this browser only. It does not change the wheel's section colors, and it is not part of a selection link.</p>
      {note && <p className="muted" role="status">{note}</p>}
    </Popover>}
  </>;
}
