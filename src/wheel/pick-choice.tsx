/**
 * The choice of how Pick 3 is shown: its speed and its motion. The same control sits in the wheel, as a popover beside the
 * other sound and presentation buttons, and in Settings. A choice applies from the next Pick 3. It never changes which
 * songs are drawn, and it does not touch Standard Spin.
 */
import { useId, useRef, useState } from "react";
import { PICK_MOTIONS, PICK_PROFILES, pickProfile } from "../domain/wheel-darts";
import type { PickMotionChoice, PickSpeed } from "../domain/wheel-darts";
import { Icon } from "../ui/icons";
import { Popover } from "../ui/popover";
import { pickMotionChoice, pickSpeedChoice } from "./pick-prefs";

export function PickChoice({ speed, motion, chooseSpeed, chooseMotion }: {
  speed: PickSpeed;
  motion: PickMotionChoice;
  chooseSpeed: (speed: PickSpeed) => void;
  chooseMotion: (motion: PickMotionChoice) => void;
}) {
  const speedName = useId();
  const motionName = useId();
  return <div className="pick-choice">
    <fieldset className="tick-choice">
      <legend>Pick 3 speed</legend>
      {PICK_PROFILES.map(({ id, label, note }) => <div key={id} className="tick-choice__row">
        <label>
          <input type="radio" name={speedName} checked={speed === id} onChange={() => chooseSpeed(id)} />
          <span>{label}<small>{note}</small></span>
        </label>
      </div>)}
    </fieldset>
    <fieldset className="tick-choice">
      <legend>Pick 3 motion</legend>
      {PICK_MOTIONS.map(({ id, label, note }) => <div key={id} className="tick-choice__row">
        <label>
          <input type="radio" name={motionName} checked={motion === id} onChange={() => chooseMotion(id)} />
          <span>{label}<small>{note}</small></span>
        </label>
      </div>)}
    </fieldset>
  </div>;
}

/** The wheel's own control: a button that opens the choice. A change applies from the next Pick 3. */
export function PickMenu({ speed, motion, chooseSpeed, chooseMotion }: {
  speed: PickSpeed;
  motion: PickMotionChoice;
  chooseSpeed: (speed: PickSpeed) => void;
  chooseMotion: (motion: PickMotionChoice) => void;
}) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" ref={trigger} className="button button--compact" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen((was) => !was)}>
      <Icon name="wheel" />Pick 3: {pickProfile(speed).label}
    </button>
    {open && <Popover anchor={trigger.current} label="Pick 3 presentation" className="popover--tick popover--pick"
      onDismiss={(restore) => { setOpen(false); if (restore) trigger.current?.focus(); }}>
      <PickChoice speed={speed} motion={motion} chooseSpeed={chooseSpeed} chooseMotion={chooseMotion} />
      <p className="muted tick-choice__reason">A change applies from the next Pick 3.</p>
    </Popover>}
  </>;
}

/** The same choice in Settings. */
export function PickSettings() {
  const speed = pickSpeedChoice.use();
  const motion = pickMotionChoice.use();
  const [note, setNote] = useState("");
  const remembered = (saved: boolean) => setNote(saved ? "" : "This browser could not remember the choice. It holds until this page is closed.");
  return <section className="card" aria-labelledby="wheel-pick-heading">
    <h2 id="wheel-pick-heading">Pick 3 presentation</h2>
    <PickChoice speed={speed.value} motion={motion.value}
      chooseSpeed={(next) => remembered(speed.choose(next))} chooseMotion={(next) => remembered(motion.choose(next))} />
    {note && <p className="muted" role="status">{note}</p>}
    <p className="muted">Pick 3 throws three darts at a stationary wheel. Speed sets how quickly they land, and motion sets whether they
      fly, appear as numbered markers, or are revealed at once. Follow system uses the operating system's reduced-motion setting. These only
      change how the three songs are shown, never which songs are drawn, and Standard Spin is not affected. They are kept in this browser,
      not in backups or shared sessions, and apply from the next Pick 3.</p>
  </section>;
}
