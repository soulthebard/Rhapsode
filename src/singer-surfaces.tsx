/** Small surfaces opened from a singer: details, placement, return, and username correction. */
import { useState } from "react";
import type { HoldReturn, Singer } from "./domain/model";
import { defaultReturnChoice } from "./domain/queue";
import type { QueueEntry } from "./domain/model";
import { describePlace } from "./domain/session-place";
import type { SessionPlace } from "./domain/session-place";
import { Dialog } from "./ui/dialog";
import { Note } from "./ui/feedback";
import { Popover } from "./ui/popover";

/** Usernames are the primary label. A short ID is added only when two records share one. */
export function sharedUsernameHint(directory: readonly Singer[], singer: Singer): string | undefined {
  if (!directory.some((other) => other.id !== singer.id && other.username === singer.username)) return undefined;
  return singer.discordUserId ? `ID …${singer.discordUserId.slice(-4)}` : "No ID";
}

export function SingerName({ singer, directory }: { singer: Singer; directory: readonly Singer[] }) {
  const hint = sharedUsernameHint(directory, singer);
  return <>
    <span className="singer-name" title={singer.username}>{singer.username}</span>
    {hint && <span className="singer-hint">{hint}</span>}
  </>;
}

export function SingerDetails({ anchor, singer, place, onClose, openDirectory }: {
  anchor: HTMLElement;
  singer: Singer;
  place: SessionPlace | undefined;
  onClose: (restore: boolean) => void;
  openDirectory: () => void;
}) {
  const rows: [string, string][] = [
    ["Username", singer.username],
    ["Nickname", singer.nickname ?? "None saved"],
    ["Aliases", singer.aliases?.join("; ") || "None saved"],
    ["Discord ID", singer.discordUserId ?? "None saved"],
    ["Status", place ? describePlace(place) : "Not in this session"],
  ];
  return <Popover anchor={anchor} onDismiss={onClose} label={`Details for ${singer.username}`}>
    <h3 className="popover__title">Singer details</h3>
    <dl className="facts">
      {rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}
    </dl>
    <div className="popover__actions">
      <button type="button" className="button" onClick={() => onClose(true)}>Close</button>
      <button type="button" className="button" onClick={openDirectory}>Open in directory</button>
    </div>
  </Popover>;
}

/** Describes a final waiting-list position by the singer it would sit in front of. */
function positionLabel(position: number, others: readonly string[]) {
  const before = others[position - 1];
  const after = others[position - 2];
  const note = position === 1 ? "next in line" : after && !before ? `after ${after}` : before ? `before ${before}` : "";
  return note ? `${position} · ${note}` : String(position);
}

/**
 * Positions count within the waiting list. `others` are the waiting usernames
 * without the singer being placed, so position N is also active index N.
 */
export function MovePopover({ anchor, username, others, note, current, onMove, onClose }: {
  anchor: HTMLElement;
  username: string;
  others: readonly string[];
  note: string | undefined;
  /** The singer's present waiting position, when they are already waiting. */
  current: number | undefined;
  onMove: (index: number) => void;
  onClose: (restore: boolean) => void;
}) {
  const [position, setPosition] = useState(current ?? 1);
  return <Popover anchor={anchor} onDismiss={onClose} label={`Move ${username} to a position`}>
    <form onSubmit={(event) => { event.preventDefault(); onMove(position); }}>
      <label className="field">Waiting position for {username}
        <select data-autofocus value={position} onChange={(event) => setPosition(Number(event.currentTarget.value))}>
          {Array.from({ length: others.length + 1 }, (_, index) =>
            <option key={index} value={index + 1}>{positionLabel(index + 1, others)}</option>)}
        </select>
      </label>
      {note && <p className="muted">{note}</p>}
      <div className="popover__actions">
        <button type="button" className="button" onClick={() => onClose(true)}>Cancel</button>
        <button type="submit" className="button button--primary">Move</button>
      </div>
    </form>
  </Popover>;
}

type Destination = "previous" | "front" | "bottom" | "choose";

/**
 * Return from hold. Previous position is the default when one was recorded, and counts from Now Playing however
 * the queue has moved since. It is the end of the queue when the queue is now shorter. Front means next in line
 * and never displaces the current singer. Choosing a position can still place someone directly into Now Playing.
 */
export function ReturnPopover({ anchor, username, waiting, hasCurrent, entry, preference, onReturn, onClose }: {
  anchor: HTMLElement;
  username: string;
  waiting: readonly string[];
  hasCurrent: boolean;
  /** Carries the position this singer held when placed on hold, when it was recorded. */
  entry: QueueEntry;
  /** The manager's chosen default destination. */
  preference: HoldReturn | undefined;
  onReturn: (index: number) => void;
  onClose: (restore: boolean) => void;
}) {
  const bottom = hasCurrent ? waiting.length + 1 : 0;
  const { heldFrom } = entry;
  const previous = hasCurrent && heldFrom !== undefined ? Math.min(heldFrom, bottom) : undefined;
  const preferred = defaultReturnChoice(preference, entry);
  const [destination, setDestination] = useState<Destination>(preferred === "previous" && previous === undefined ? "bottom" : preferred);
  const [chosen, setChosen] = useState(1);
  const index = destination === "previous" ? (previous ?? bottom) : destination === "front" ? (hasCurrent ? 1 : 0) :
    destination === "bottom" ? bottom : chosen;
  const previousNote = previous === undefined || heldFrom === undefined ? "" :
    heldFrom > bottom ? `Was position ${heldFrom}. The queue is shorter now, so the end` :
    positionLabel(previous, waiting);
  const options = [
    ...(previous !== undefined ? [["previous", "Previous position", previousNote] as const] : []),
    ["front", "Front", "Next in line"] as const, ["bottom", "Bottom", "End of the queue"] as const,
    ["choose", "Choose position", ""] as const,
  ];
  return <Popover anchor={anchor} onDismiss={onClose} label={`Return ${username} from hold`}>
    <form onSubmit={(event) => { event.preventDefault(); onReturn(index); }}>
      <h3 className="popover__title">Return {username}</h3>
      {hasCurrent ? <fieldset className="choices">
        <legend className="visually-hidden">Where to return</legend>
        {options.map(([value, label, note]) =>
          <label key={value}>
            <input type="radio" name="destination" value={value} checked={destination === value}
              data-autofocus={value === destination ? true : undefined}
              onChange={() => setDestination(value)} />
            <span>{label}{note && <small>{note}</small>}</span>
          </label>)}
      </fieldset> : <p>No one is Now Playing, so {username} becomes the current singer.</p>}
      {hasCurrent && destination === "choose" && <label className="field">Position
        <select value={chosen} onChange={(event) => setChosen(Number(event.currentTarget.value))}>
          {Array.from({ length: waiting.length + 1 }, (_, at) =>
            <option key={at} value={at + 1}>{positionLabel(at + 1, waiting)}</option>)}
          <option value={0}>Now Playing · replaces the current turn</option>
        </select>
      </label>}
      <div className="popover__actions">
        <button type="button" className="button" onClick={() => onClose(true)}>Cancel</button>
        <button type="submit" className="button button--primary">Return</button>
      </div>
    </form>
  </Popover>;
}

export function CorrectUsernameDialog({ singer, apply, onClose }: {
  singer: Singer;
  /** Returns why the correction was refused. */
  apply: (username: string) => string | undefined;
  onClose: () => void;
}) {
  const [username, setUsername] = useState(singer.username);
  const [problem, setProblem] = useState("");
  const form = `correct-${singer.id}`;
  return <Dialog title={`Correct ${singer.username}`} size="small" onDismiss={onClose} footer={<>
    <button type="button" className="button" onClick={onClose}>Cancel</button>
    <button type="submit" form={form} className="button button--primary">Save correction</button>
  </>}>
    <p>The queue position stays the same.</p>
    <form id={form} onSubmit={(event) => {
      event.preventDefault();
      const refused = apply(username);
      if (refused) setProblem(refused);
      else onClose();
    }}>
      <label className="field">Username
        <input data-autofocus value={username} required autoComplete="off" spellCheck={false}
          aria-invalid={problem ? true : undefined}
          onChange={(event) => { setUsername(event.target.value); setProblem(""); }} />
      </label>
    </form>
    <div role="status">{problem && <Note tone="error">{problem}</Note>}</div>
  </Dialog>;
}
