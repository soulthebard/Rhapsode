/** Small surfaces opened from a singer: details, placement, return, and editing. */
import { Fragment, useState } from "react";
import type { ReactNode } from "react";
import { displayName } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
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

/** Names at least this long are given places to wrap. Shorter ones never need them, and are left as plain text. */
const SOFT_BREAK_LENGTH = 14;

/**
 * A long username is wrapped at its own separators, after an underscore, period or hyphen, where one exists, instead of
 * through the middle of a word. The text, what is copied from it and what a screen reader says are unchanged.
 */
export function softBreaks(name: string): ReactNode {
  if (name.length < SOFT_BREAK_LENGTH) return name;
  const parts = name.split(/([_.-])/).filter(Boolean);
  if (parts.length === 1) return name;
  return parts.map((part, index) => <Fragment key={index}>{part}{/^[_.-]$/.test(part) && index < parts.length - 1 && <wbr />}</Fragment>);
}

export function SingerName({ singer, directory }: { singer: Singer; directory: readonly Singer[] }) {
  const hint = sharedUsernameHint(directory, singer);
  const alias = singer.displayAlias;
  return <>
    <span className="singer-name" title={alias ? `${alias} (@${singer.username})` : singer.username}>{softBreaks(alias ?? singer.username)}</span>
    {/* The username stays in view beside a chosen alias, in small type, so the row does not grow. */}
    {alias && <span className="singer-hint singer-hint--username">@{singer.username}</span>}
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
    ["Preferred name", singer.displayAlias ?? `${singer.username} (the username)`],
    ["Aliases", singer.aliases?.join("; ") || "None saved"],
    ...(singer.nickname ? [["Nickname to review", singer.nickname] as [string, string]] : []),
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
      {hasCurrent && entry.returnToEnd && <p className="muted">Sang in a group song while on hold, so Bottom is selected.</p>}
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

type AliasRow = { readonly key: string; readonly text: string };

/**
 * Edits one singer's details in place: the Discord username, the Discord ID, and the nicknames and aliases, one of
 * which can be shown on the dashboard instead of the username. It changes the directory record only, so the singer's
 * place in the queue, a removal mark, and any cast assignments are untouched.
 */
export function EditSingerDialog({ singer, apply, onClose, adding = false }: {
  /** For `adding`, an empty record with the internal ID the new singer will have. */
  singer: Singer;
  /** Returns why the change was refused. */
  apply: (command: Extract<DirectoryCommand, { type: "edit" | "register" }>) => string | undefined;
  onClose: () => void;
  /** Registers a new singer in the directory instead of editing one. The queue is not touched. */
  adding?: boolean;
}) {
  const [username, setUsername] = useState(singer.username);
  const [discordId, setDiscordId] = useState(singer.discordUserId ?? "");
  const [rows, setRows] = useState<readonly AliasRow[]>((singer.aliases ?? []).map((text, index) => ({ key: `a${index}`, text })));
  const [shown, setShown] = useState<string>(() => (singer.aliases ?? []).findIndex((alias) => alias === singer.displayAlias) < 0 ? "" :
    `a${(singer.aliases ?? []).findIndex((alias) => alias === singer.displayAlias)}`);
  const [added, setAdded] = useState(0);
  const [newAlias, setNewAlias] = useState("");
  const [problem, setProblem] = useState("");
  const [choseUsername, setChoseUsername] = useState(false);
  const form = `edit-${singer.id}`;
  const replacingId = singer.discordUserId !== undefined && discordId.trim() !== singer.discordUserId;
  // The first nickname a singer gets is shown by default. That is only offered where there was nothing to choose from, so
  // a saved preference for the username is never overridden, and choosing the username here keeps it.
  const firstNicknameShows = (singer.aliases ?? []).length === 0 && !choseUsername && shown === "";

  const addRow = (text: string) => {
    setRows((previous) => [...previous, { key: `n${added}`, text }]);
    if (firstNicknameShows && rows.length === 0) setShown(`n${added}`);
    setAdded(added + 1);
    setNewAlias("");
    setProblem("");
  };

  function submit() {
    const pending = newAlias.trim() ? [...rows, { key: `n${added}`, text: newAlias }] : rows;
    const chosen = pending.find(({ key }) => key === shown) ?? (firstNicknameShows ? pending[0] : undefined);
    const aliases = pending.map(({ text }) => text);
    const refused = adding ?
      apply({ type: "register", id: singer.id, username, discordUserId: discordId, aliases, displayAlias: chosen?.text ?? "" }) :
      apply({
        type: "edit", id: singer.id, username, discordUserId: discordId, nickname: singer.nickname ?? "",
        aliases, displayAlias: chosen?.text ?? "", confirmed: true,
      });
    if (refused) setProblem(refused);
    else onClose();
  }

  return <Dialog title={adding ? "Add singer to the directory" : `Edit ${displayName(singer)}`} size="add" onDismiss={onClose} footer={<>
    <button type="button" className="button" onClick={onClose}>Cancel</button>
    <button type="submit" form={form} className="button button--primary">{adding ? "Add singer" : "Save"}</button>
  </>}>
    <form id={form} onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <label className="field">Discord username
        <input data-autofocus value={username} required autoComplete="off" spellCheck={false}
          aria-invalid={problem ? true : undefined} onChange={(event) => { setUsername(event.target.value); setProblem(""); }} />
      </label>
      <label className="field"><span>Discord ID <span className="muted">(optional)</span></span>
        <input value={discordId} inputMode="numeric" autoComplete="off" onChange={(event) => { setDiscordId(event.target.value); setProblem(""); }} />
      </label>
      {replacingId && <Note tone="warning">Changing the Discord ID changes which account this singer is. Check it before saving.</Note>}
      <fieldset className="alias-editor">
        <legend>Preferred name and aliases</legend>
        <label className="alias-row alias-row--username">
          <input type="radio" name={`${form}-shown`} checked={shown === ""} onChange={() => { setShown(""); setChoseUsername(true); }} />
          <span>Show the username <span className="muted">{(username.trim().replace(/^@/, "") || singer.username) && `@${username.trim().replace(/^@/, "") || singer.username}`}</span></span>
          {shown === "" && <span className="badge">Preferred</span>}
        </label>
        {rows.map((row, index) => <div key={row.key} className="alias-row">
          <input type="radio" name={`${form}-shown`} checked={shown === row.key} disabled={!row.text.trim()}
            aria-label={`Show ${row.text.trim() || "alias " + (index + 1)} on the dashboard`} onChange={() => setShown(row.key)} />
          <input value={row.text} maxLength={40} autoComplete="off" aria-label={`Alias ${index + 1}`}
            onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }}
            onChange={(event) => { const text = event.target.value; setRows((previous) => previous.map((r) => r.key === row.key ? { ...r, text } : r)); setProblem(""); }} />
          {shown === row.key && <span className="badge">Preferred</span>}
          <button type="button" className="button button--quiet button--compact" aria-label={`Remove ${row.text.trim() || "alias " + (index + 1)}`}
            onClick={() => { setRows((previous) => previous.filter((r) => r.key !== row.key)); if (shown === row.key) setShown(""); setProblem(""); }}>Remove</button>
        </div>)}
        <div className="alias-add">
          <input value={newAlias} maxLength={40} autoComplete="off" placeholder="Add an alias" aria-label="Add an alias"
            onChange={(event) => { setNewAlias(event.target.value); setProblem(""); }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (newAlias.trim()) addRow(newAlias);
            }} />
          <button type="button" className="button button--compact" disabled={!newAlias.trim()} onClick={() => addRow(newAlias)}>Add</button>
        </div>
      </fieldset>
    </form>
    {adding && <p className="muted">This saves the singer in the directory only. Nobody is added to the queue.</p>}
    <p className="muted">The dashboard and the group cast announcement show the chosen name. Now Playing and Next in Line still mention the Discord ID, or the username without one.</p>
    <div role="status">{problem && <Note tone="error">{problem}</Note>}</div>
  </Dialog>;
}
