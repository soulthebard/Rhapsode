import type { ReactNode } from "react";
import { Icon } from "./icons";
import type { IconName } from "./icons";

export type Tone = "info" | "success" | "warning" | "error";

const TONE_ICON: Record<Tone, IconName> = { info: "info", success: "check", warning: "warning", error: "danger" };

/** Tone is carried by the icon and the wording as well as by color. */
export function Note({ tone, children, role }: { tone: Tone; children: ReactNode; role?: "alert" | "status" }) {
  return <div className={`note note--${tone}`} role={role}>
    <Icon name={TONE_ICON[tone]} />
    <div className="note__body">{children}</div>
  </div>;
}

/** A native radio group styled as a segmented switch, so arrow keys work as usual. */
export function Segmented<Value extends string>({ legend, name, value, options, onChange }: {
  legend: string;
  name: string;
  value: Value;
  options: readonly { readonly value: Value; readonly label: string }[];
  onChange: (value: Value) => void;
}) {
  return <fieldset className="segmented">
    <legend className="visually-hidden">{legend}</legend>
    {options.map((option) => <label key={option.value} className="segmented__option">
      <input type="radio" name={name} value={option.value} checked={value === option.value}
        onChange={() => onChange(option.value)} />
      <span data-label={option.label}>{option.label}</span>
    </label>)}
  </fieldset>;
}
