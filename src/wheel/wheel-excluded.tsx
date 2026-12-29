/**
 * What is not on the wheel, and why. A button beside the song count opens the list, so it takes no room until asked
 * for, and it works by touch and keyboard as well as by pointer. Everything shown comes from the eligibility rules.
 */
import { useRef, useState } from "react";
import type { ExcludedSong, ExclusionReason } from "../domain/wheel";
import { Popover } from "../ui/popover";

const REASONS: Record<Exclude<ExclusionReason, "performed">, string> = {
  added: "Added song, unchecked until you check it",
  unofficial: "Unofficial section, unchecked until you check it",
  unchecked: "Unchecked",
  section: "Its whole section is unchecked",
  musical: "Its whole musical is unchecked",
};

function describe({ reasons, returnsAfter }: ExcludedSong): string {
  return reasons.map((reason) => reason !== "performed" ? REASONS[reason] :
    returnsAfter === undefined ? "Performed this session" :
    `Performed recently, skipped for ${returnsAfter} more ${returnsAfter === 1 ? "performance" : "performances"}`).join(". ");
}

export function WheelExcluded({ excluded, onWheel }: { excluded: readonly ExcludedSong[]; onWheel: number }) {
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  if (excluded.length === 0) return null;
  const performed = excluded.filter(({ reasons }) => reasons.includes("performed")).length;
  const off = `${excluded.length} ${excluded.length === 1 ? "song" : "songs"} off the wheel`;
  const dismiss = (restore: boolean) => { setOpen(false); if (restore) trigger.current?.focus(); };
  return <>
    <button type="button" ref={trigger} className="button button--compact" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen((was) => !was)}>
      {off}{performed > 0 ? `, ${performed} performed` : ""}
    </button>
    {open && <Popover anchor={trigger.current} label="Songs off the wheel" className="popover--excluded" onDismiss={dismiss}>
      <h3 className="popover__title">{off}</h3>
      <p className="muted">{onWheel} on the wheel. {performed === 0 ? "None are off because of performances." :
        `${performed} ${performed === 1 ? "is" : "are"} off because of performances.`}</p>
      <ul className="wheel-excluded">
        {excluded.map((item) => <li key={item.song.id}>
          <span>{item.song.title}</span>
          <small>{describe(item)}</small>
        </li>)}
      </ul>
      <div className="popover__actions">
        <button type="button" className="button button--compact" onClick={() => dismiss(true)}>Close</button>
      </div>
    </Popover>}
  </>;
}
