/**
 * The choice of which performed songs the wheel leaves off. Unlike the checkboxes around it, it is a saved setting, so
 * it holds from turn to turn and across reloads.
 */
import { useEffect, useId, useRef, useState } from "react";
import { WHEEL_SKIP_LIMIT, type WheelSkip } from "../domain/model";

export interface PerformedRule {
  /** Performances counted this session. */
  readonly count: number;
  readonly skip: WheelSkip;
  readonly save: (skip: WheelSkip) => void;
}

const MODES: readonly { readonly value: WheelSkip["mode"]; readonly label: string }[] = [
  { value: "off", label: "Off" },
  { value: "session", label: "Entire session" },
  { value: "recent", label: "Recent performances" },
];

function RecentCount({ recent, disabled, commit }: { recent: number; disabled: boolean; commit: (recent: number) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [invalid, setInvalid] = useState(false);
  const noteId = useId();
  const apply = () => {
    const box = input.current;
    if (!box) return;
    const next = Number(box.value);
    const valid = Number.isInteger(next) && next >= 1 && next <= WHEEL_SKIP_LIMIT;
    setInvalid(!valid);
    if (!valid) box.value = String(recent);
    else if (next !== recent) commit(next);
  };
  const applyNow = useRef(apply);
  applyNow.current = apply;
  useEffect(() => { if (input.current) input.current.value = String(recent); }, [recent]);
  // The browser's own change event: a step of the arrows, or typing that is finished. React's fires on every keystroke.
  useEffect(() => {
    const box = input.current;
    const changed = () => applyNow.current();
    box?.addEventListener("change", changed);
    return () => box?.removeEventListener("change", changed);
  }, []);

  return <>
    <label className="wheel-skip__recent">
      <span>Last</span>
      <input ref={input} type="number" inputMode="numeric" min={1} max={WHEEL_SKIP_LIMIT} step={1} defaultValue={recent}
        disabled={disabled} aria-label="Number of recent performances" aria-describedby={invalid ? noteId : undefined}
        aria-invalid={invalid || undefined}
        onKeyDown={(event) => { if (event.key === "Enter") apply(); }} />
      <span>{recent === 1 ? "performance" : "performances"}</span>
    </label>
    {invalid && <p id={noteId} className="wheel-skip__note" role="alert">Enter a whole number from 1 to {WHEEL_SKIP_LIMIT}.</p>}
  </>;
}

export function WheelSkipControl({ rule, disabled }: { rule: PerformedRule; disabled: boolean }) {
  const { count, skip, save } = rule;
  const id = useId();
  return <div className="wheel-skip">
    <div className="wheel-skip__row">
      <label htmlFor={id}>Skip performed songs</label>
      <select id={id} value={skip.mode} disabled={disabled}
        onChange={(event) => save({ ...skip, mode: event.target.value as WheelSkip["mode"] })}>
        {MODES.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
      </select>
      <span className="wheel-check__detail">{count} this session</span>
    </div>
    {skip.mode === "recent" && <RecentCount recent={skip.recent} disabled={disabled}
      commit={(recent) => save({ ...skip, recent })} />}
    <p className="wheel-skip__note muted">This choice is saved and applies to every turn.</p>
  </div>;
}
