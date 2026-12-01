import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { singerLabel } from "./domain/directory";
import { STANDARD_LIMIT } from "./domain/discord-export";
import { hasLocalSession, hasUnsharedSessionData, resolveHandoff } from "./domain/handoff";
import type { HandoffRow } from "./domain/handoff";
import type { SnapshotV3 } from "./domain/model";
import { sessionSummary } from "./domain/session-place";
import type { ExportNotice } from "./export-panel";
import type { Revision } from "./storage/indexed-db";
import type { Incoming } from "./use-incoming-session";
import { Dialog } from "./ui/dialog";
import { Note } from "./ui/feedback";
import type { Tone } from "./ui/feedback";
import { Popover } from "./ui/popover";

/** One generated snapshot. It stays as it was generated until the manager refreshes it. */
export type SessionShare = {
  readonly revision: Revision;
  /** `null` when the session is too long for a link. */
  readonly link: string | null;
  readonly createdAt: string;
  readonly current: string | undefined;
  readonly waiting: number;
  readonly held: number;
};

export type ShareState = {
  readonly data: SessionShare | null;
  readonly problem: string;
  readonly notice: { readonly tone: Tone; readonly text: string } | null;
};

export const PREPARING: ShareState = { data: null, problem: "", notice: null };

export const DISCLOSURE = "Anyone you share this link or file with can import the included singer information. " +
  "Your session is shared as a snapshot, not a live connection.";

const time = (value: string) => new Date(value).toLocaleString(undefined, {
  year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

export function ShareSurface({ anchor, share, stale, omitsData, busy, copy, refresh, downloadFile, onClose }: {
  anchor: HTMLElement;
  share: ShareState;
  /** The saved session has changed since this snapshot was generated. */
  stale: boolean;
  omitsData: boolean;
  busy: boolean;
  copy: (link: string) => void;
  refresh: () => void;
  downloadFile: () => void;
  onClose: (restore: boolean) => void;
}) {
  const { data, problem, notice } = share;
  const link = data?.link ?? null;
  const copyButton = useRef<HTMLButtonElement>(null);
  // The link arrives after the surface opens, so focus moves to Copy once there is something to copy.
  useEffect(() => {
    const surface = copyButton.current?.closest(".popover");
    if (surface && document.activeElement === surface) copyButton.current?.focus();
  }, [link]);
  return <Popover anchor={anchor} onDismiss={onClose} label="Share session" className="popover--share">
    <h2 className="popover__title">Share session</h2>
    <p>{DISCLOSURE}</p>
    {omitsData && <p className="muted">Performance, casting, and performed-song data are not included.</p>}
    {!data && !problem && <p role="status">Preparing the snapshot…</p>}
    {problem && <Note tone="error" role="alert">{problem}</Note>}
    {data && <>
      <p className="share__counts">
        {data.current ? <>Now playing <strong>{data.current}</strong></> : "No current singer"}
        {` · ${data.waiting} waiting · ${data.held} on hold`}
      </p>
      <p className="muted">Snapshot of your saved session from <time dateTime={data.createdAt}>{time(data.createdAt)}</time>.</p>
      {stale && <Note tone="warning" role="status">
        <span>Your session has changed since this snapshot.</span>
        <button type="button" className="button button--compact" disabled={busy} onClick={refresh}>Refresh snapshot</button>
      </Note>}
      {link !== null ? <>
        <label className="field">Session link
          <input readOnly value={link} onFocus={(event) => event.currentTarget.select()} />
        </label>
        <p className="muted">{link.length.toLocaleString()} characters</p>
        {link.length > STANDARD_LIMIT && <Note tone="warning">
          This link exceeds Discord’s standard 2,000-character message limit and may be cut off. Send a session file instead.
        </Note>}
      </> : <Note tone="warning">This session is too long for a link. Export a session file and send that instead.</Note>}
    </>}
    <div className="popover__actions">
      {link !== null && <button ref={copyButton} type="button" className="button button--primary" disabled={stale}
        onClick={() => copy(link)}>Copy session link</button>}
      {/* Marked rather than disabled while busy, so the pressed button keeps focus. Repeat presses are ignored. */}
      <button type="button" className={`button${data && link === null ? " button--primary" : ""}`}
        aria-disabled={busy ? true : undefined} onClick={downloadFile}>Export session file</button>
      {problem && <button type="button" className="button" disabled={busy} onClick={refresh}>Try again</button>}
      <button type="button" className="button button--quiet" onClick={() => onClose(true)}>Close</button>
    </div>
    <div role="status">{notice && <Note tone={notice.tone}>{notice.text}</Note>}</div>
  </Popover>;
}

function displayName(row: HandoffRow) {
  return row.status === "matched" ? row.singer.username : row.shared.username;
}

function sharedLabel({ shared }: HandoffRow) {
  return shared.discordUserId ? `${shared.username} (ID ${shared.discordUserId})` : shared.username;
}

/** Explains a match that would not be obvious from the queue afterward. */
function matchNote(row: HandoffRow) {
  if (row.status !== "matched") return undefined;
  const { shared, singer } = row;
  const notes: string[] = [];
  if (singer.username !== shared.username) {
    notes.push(`Shared as ${shared.username}. Your record ${singerLabel(singer)} keeps its username.`);
  }
  if (shared.discordUserId && !singer.discordUserId) {
    notes.push(`The shared ID ${shared.discordUserId} will not be saved to your record ${singer.username}.`);
  }
  if (!shared.discordUserId && singer.discordUserId) {
    notes.push(`${shared.username} was shared without an ID. It will use your record ${singerLabel(singer)}.`);
  }
  return notes.join(" ") || undefined;
}

function IdentityReview({ rows, choices, disabled, choose }: {
  rows: readonly HandoffRow[];
  choices: Readonly<Record<number, string>>;
  disabled: boolean;
  choose: (index: number, singerId: string) => void;
}) {
  const reviewed = rows.map((row, index) => ({ row, index }))
    .filter(({ row }) => row.candidates.length > 0 || row.status === "collision");
  if (reviewed.length === 0) return null;
  return <section aria-labelledby="identity-review-heading" className="review__section">
    <h3 id="identity-review-heading" tabIndex={-1}>Identity review</h3>
    <p>Choose a record only if it is the same account. To correct records, use Edit singers and then return to this review.
      To keep a shared Discord ID, add it to the record there first.</p>
    <ul className="records">
      {reviewed.map(({ row, index }) => <li key={index} className="card">
        {row.status === "collision" &&
          <Note tone="error"><strong>Conflict:</strong> {sharedLabel(row)} and another shared singer both resolve to your record {singerLabel(row.singer)}.</Note>}
        {row.candidates.length > 0 ?
          <label className="field">Your record for shared singer {sharedLabel(row)}
            <select value={row.candidates.some(({ id }) => id === choices[index]) ? choices[index] : ""} disabled={disabled}
              onChange={(event) => choose(index, event.currentTarget.value)}>
              <option value="" disabled>Choose a record</option>
              {row.candidates.map((singer) => <option key={singer.id} value={singer.id}>{singerLabel(singer)}</option>)}
            </select>
          </label> :
          <p>Correct that record’s username or aliases in Singers.</p>}
      </li>)}
    </ul>
  </section>;
}

const needsReview = (row: HandoffRow | undefined) => row?.status === "needs-choice" || row?.status === "collision";

const plural = (count: number, one: string) => `${count} ${count === 1 ? one : `${one}s`}`;

/** Moves to a later section of this dialog and focuses its heading. */
function showSection(id: string) {
  const heading = document.getElementById(id);
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView({ block: "start" });
}

/** The two sessions side by side, in the dashboard's own terms. */
function Comparison({ current, incoming }: {
  current: ReturnType<typeof sessionSummary>;
  incoming: ReturnType<typeof sessionSummary>;
}) {
  const rows = [
    ["Now Playing", current.current ?? "No current singer", incoming.current ?? "No current singer"],
    ["Waiting", String(current.waiting), String(incoming.waiting)],
    ["Holding", String(current.held), String(incoming.held)],
  ] as const;
  return <table className="comparison">
    <caption className="visually-hidden">The session being replaced and the one replacing it</caption>
    <thead><tr><td /><th scope="col">Current session</th><th scope="col">Incoming session</th></tr></thead>
    <tbody>{rows.map(([term, mine, theirs]) => <tr key={term}><th scope="row">{term}</th><td>{mine}</td><td>{theirs}</td></tr>)}</tbody>
  </table>;
}

function SharedList({ title, rows, start, empty }: {
  title: string; rows: readonly HandoffRow[]; start: number | null; empty: string;
}) {
  return <section className="review__section">
    <h3>{title} <span className="count">{rows.length}</span></h3>
    {rows.length === 0 ? <p className="muted">{empty}</p> :
      <ol className="rows rows--static" {...(start === null ? {} : { start })}>
        {rows.map((row, index) => <li key={row.position} className="row row--static">
          {start !== null && <span className="row__position" aria-hidden="true">{start + index}</span>}
          <span className="row__name">
            <span className="singer-name">{displayName(row)}</span>
            {needsReview(row) && <span className="badge badge--review">Needs review</span>}
          </span>
        </li>)}
      </ol>}
  </section>;
}

export function ImportReview({ incoming, snapshot, revision, disabled, cancelDisabled, problem, choose, confirm, cancel,
  exportCurrent, editSingers, exportNotice }: {
  incoming: Incoming;
  snapshot: SnapshotV3 | null;
  /** The saved revision on screen. Replacement is confirmed against one revision only. */
  revision: Revision;
  disabled: boolean;
  cancelDisabled: boolean;
  /** A save or stale-tab failure with its recovery actions. */
  problem: ReactNode;
  choose: (index: number, singerId: string) => void;
  confirm: () => void;
  cancel: () => void;
  exportCurrent: () => void;
  editSingers: () => void;
  /** The outcome of exporting the current session from this dialog. */
  exportNotice: ExportNotice | null;
}) {
  const [confirming, setConfirming] = useState<{ revision: Revision } | null>(null);
  const review = incoming.kind === "review" ? incoming : null;
  const resolution = review && snapshot ?
    resolveHandoff(snapshot.durable.directory, review.handoff, review.choices) : null;
  const rows = resolution?.rows ?? [];
  const ready = resolution?.ready === true;
  const replacing = snapshot !== null && hasLocalSession(snapshot);
  const step = confirming && confirming.revision === revision && ready && replacing ? "confirm" : "review";
  const renewed = confirming !== null && confirming.revision !== revision;

  const sharedActive = rows.filter(({ list }) => list === "active");
  const sharedHeld = rows.filter(({ list }) => list === "held");
  const [current, ...waiting] = sharedActive;
  const next = waiting[0];
  const added = rows.filter(({ status }) => status === "new");
  const conflicts = rows.filter(needsReview).length;
  const matched = rows.length - added.length - conflicts;
  const notes = rows.flatMap((row) => matchNote(row) ?? []);
  const incomingSummary = {
    current: current && displayName(current), waiting: waiting.length, held: sharedHeld.length,
  };

  const cancelButton = <button type="button" className="button" disabled={cancelDisabled} onClick={cancel}>
    {incoming.kind === "failed" ? "Dismiss" : "Cancel import"}
  </button>;

  return <Dialog size="review" focusKey={`${incoming.kind}:${step}`} onDismiss={cancel} dismissible={!cancelDisabled}
    title={step === "confirm" ? "Replace your current session?" : "Review shared session"}
    footer={step === "confirm" ? <>
      <button type="button" className="button" data-autofocus disabled={cancelDisabled} onClick={() => setConfirming(null)}>Back</button>
      {cancelButton}
      <button type="button" className="button button--danger" disabled={disabled || !ready} onClick={confirm}>Replace session</button>
    </> : <>
      {cancelButton}
      {review && <button type="button" className="button button--primary" disabled={disabled || !ready}
        aria-describedby={!ready && resolution ? "import-blocked" : undefined}
        onClick={() => { if (replacing) setConfirming({ revision }); else confirm(); }}>
        {replacing ? "Continue to replace…" : "Import session"}
      </button>}
    </>}>
    {problem}
    {incoming.kind === "reading" && <p role="status">Reading the shared session…</p>}
    {incoming.kind === "failed" && <Note tone="error" role="alert">
      The shared session could not be opened. {incoming.message} Your saved data is unchanged.
    </Note>}
    {review && !snapshot && <p>Your saved data has to load before this session can be imported.</p>}

    {step === "confirm" && review && snapshot && <>
      <Comparison current={sessionSummary(snapshot)} incoming={incomingSummary} />
      <p><strong>Your current Now Playing, waiting list, and Holding will be replaced.</strong> Undo history will be cleared,
        and the readiness timer will be inactive.
        {hasUnsharedSessionData(snapshot) && " Your current performance, casting, and performed-song data will be removed too."}</p>
      <p>Your existing directory records, catalog, templates, and settings stay saved.
        {added.length > 0 && ` ${plural(added.length, "new singer")} will be added to your directory.`}</p>
      <section className="safeguard" aria-labelledby="safeguard-heading">
        <h3 id="safeguard-heading">Keep a copy first (optional)</h3>
        <p className="muted">A session file holds only Now Playing, Waiting, and Holding, with usernames and known IDs.
          It does not preserve the timer, Undo history, or anything else.</p>
        <button type="button" className="button" aria-disabled={disabled ? true : undefined} onClick={exportCurrent}>
          Export current session file
        </button>
        <div role="status">{exportNotice && <Note tone={exportNotice.tone}>{exportNotice.text}</Note>}</div>
      </section>
    </>}

    {step === "review" && review && snapshot && resolution && <>
      {renewed && <Note tone="warning" role="status">Your saved session changed. Review this import again before replacing it.</Note>}
      <dl className="facts">
        <div><dt>Snapshot created</dt><dd><time dateTime={review.handoff.createdAt}>{time(review.handoff.createdAt)}</time></dd></div>
        <div><dt>Now Playing</dt><dd>{current ? displayName(current) : "No current singer"}
          {needsReview(current) && <span className="badge badge--review">Needs review</span>}</dd></div>
        <div><dt>Next in line</dt><dd>{next ? displayName(next) : "No waiting singer"}</dd></div>
      </dl>
      {/* What this import does to the directory, before a list that may be long. */}
      <section className="impact" aria-labelledby="impact-heading">
        <h3 id="impact-heading">Directory impact</h3>
        <p className="impact__counts">{matched} matched · {plural(added.length, "new singer")}
          {conflicts > 0 && ` · ${conflicts} ${conflicts === 1 ? "needs" : "need"} review`}</p>
        {!ready && <div id="import-blocked">
          <Note tone="error" role="status">
            <span>Resolve {conflicts} identity {conflicts === 1 ? "conflict" : "conflicts"} to import this session.</span>
          </Note>
        </div>}
        {replacing && <p className="muted">You have a current session, so replacing it needs a separate confirmation.</p>}
        <button type="button" className="button button--compact"
          onClick={() => showSection(ready ? "changes-heading" : "identity-review-heading")}>
          {ready ? "Review details" : "Review conflicts"}
        </button>
      </section>
      <SharedList title="Waiting" rows={waiting} start={1} empty="No one is waiting." />
      <SharedList title="Holding" rows={sharedHeld} start={null} empty="No one is on hold." />
      <IdentityReview rows={rows} choices={review.choices} disabled={disabled} choose={choose} />
      {(!ready || rows.some(({ candidates }) => candidates.length > 0)) &&
        <button type="button" className="button button--compact" disabled={cancelDisabled} onClick={editSingers}>Edit singers</button>}
      <section className="review__section" aria-labelledby="changes-heading">
        <h3 id="changes-heading" tabIndex={-1}>What changes</h3>
        <p>{matched} of {rows.length} shared singers match your directory.
          {added.length > 0 ? ` ${added.length} new ${added.length === 1 ? "singer" : "singers"} will be added to your directory: ${added.map(sharedLabel).join(", ")}.` :
            " No new directory records will be added."}</p>
        {notes.length > 0 && <ul>{notes.map((note, index) => <li key={index}>{note}</li>)}</ul>}
        <p>{replacing ? "Importing replaces your active session and clears Undo. " : "Undo history starts empty. "}
          The readiness timer will be inactive. Your existing directory records, catalog, templates, and settings stay saved.</p>
      </section>
    </>}
  </Dialog>;
}
