/**
 * The choice of tick sound, with a way to hear each one. The same control sits in the wheel, as a popover from its sound
 * buttons, and in Settings. Choosing a tick plays a short sample of it, and Hear plays it again without changing anything.
 */
import { useId, useRef, useState } from "react";
import { Icon } from "../ui/icons";
import { Popover } from "../ui/popover";
import { useAudition, useTick } from "./use-tick";
import { readMuted, WHEEL_TICKS } from "./wheel-sound";
import type { WheelTick } from "./wheel-sound";

export function TickChoice({ tick, choose, hear, hearable, reason }: {
  tick: WheelTick;
  choose: (tick: WheelTick) => void;
  /** Plays a sample. Choosing a tick plays it too. */
  hear: (tick: WheelTick) => void;
  /** False while a spin is playing or the sound is off. */
  hearable: boolean;
  /** Why there is nothing to hear, when there is not. */
  reason?: string | undefined;
}) {
  const name = useId();
  return <fieldset className="tick-choice">
    <legend>Tick sound</legend>
    {WHEEL_TICKS.map(({ id, label, note }) => <div key={id} className="tick-choice__row">
      <label>
        <input type="radio" name={name} checked={tick === id} onChange={() => { choose(id); hear(id); }} />
        <span>{label}<small>{note}</small></span>
      </label>
      <button type="button" className="button button--compact" disabled={!hearable} aria-label={`Hear ${label}`} onClick={() => hear(id)}>
        <Icon name="play" />Hear
      </button>
    </div>)}
    {reason && <p className="muted tick-choice__reason" role="status">{reason}</p>}
  </fieldset>;
}

/** The wheel's own control: a button that opens the choice beside the sound button. */
export function TickMenu({ tick, choose, hear, muted, busy }: {
  tick: WheelTick;
  choose: (tick: WheelTick) => void;
  hear: (tick: WheelTick) => void;
  muted: boolean;
  busy: boolean;
}) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const label = WHEEL_TICKS.find(({ id }) => id === tick)?.label ?? "Knock";
  return <>
    <button type="button" ref={trigger} className="button button--compact" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen((was) => !was)}>
      <Icon name="sound" />Tick: {label}
    </button>
    {open && <Popover anchor={trigger.current} label="Tick sound" className="popover--tick"
      onDismiss={(restore) => { setOpen(false); if (restore) trigger.current?.focus(); }}>
      <TickChoice tick={tick} choose={choose} hear={hear} hearable={!muted && !busy}
        reason={muted ? "Wheel sounds are muted. Turn them on to hear a tick." : undefined} />
    </Popover>}
  </>;
}

/** The same choice in Settings, which has no wheel and so plays its samples through an engine of its own. */
export function WheelSoundSettings() {
  const { tick, choose } = useTick();
  const [note, setNote] = useState("");
  const play = useAudition(() => setNote("Sound is not available in this browser."));
  return <section className="card" aria-labelledby="wheel-sound-heading">
    <h2 id="wheel-sound-heading">Wheel sound</h2>
    <TickChoice tick={tick} hearable
      choose={(next) => setNote(choose(next) ? "" : "This browser could not remember the choice. It holds until this page is closed.")}
      hear={(next) => {
        if (readMuted()) { setNote("Wheel sounds are muted. Turn them on in the wheel to hear a tick."); return; }
        setNote("");
        play(next);
      }} />
    {note && <p className="muted" role="status">{note}</p>}
    <p className="muted">This tick sounds as each slice passes the pointer, on the dashboard's wheel and on the public wheel.
      It is kept in this browser, not in backups or shared sessions, and it applies from the next spin.</p>
  </section>;
}
