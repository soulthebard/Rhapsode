import { useEffect, useRef } from "react";
import { singerLabel } from "./domain/directory";
import { resolveHandoff } from "./domain/handoff";
import type { HandoffRow } from "./domain/handoff";
import type { SnapshotV3 } from "./domain/model";
import type { Incoming } from "./use-incoming-session";

export type SessionShare = { readonly link: string | null; readonly notice: string; readonly warning?: string };

export function SharePanel({ disabled, omitsData, share, copyLink, copyAgain, downloadFile, importFile }: {
  disabled: boolean;
  omitsData: boolean;
  share: SessionShare | null;
  copyLink: () => void;
  copyAgain: (link: string) => void;
  downloadFile: () => void;
  importFile: (file: File) => void;
}) {
  return <section aria-labelledby="handoff-heading">
    <h2 id="handoff-heading">Session handoff</h2>
    <p>A session link or file holds the usernames and known Discord IDs in your queue and holding list.
      Anyone who has it can read and import them. It shows the session as saved when you create it.</p>
    {omitsData && <p>Performance, casting, and performed-song data are not included.</p>}
    <div className="actions">
      <button type="button" disabled={disabled} onClick={copyLink}>Copy Session Link</button>
      <button type="button" disabled={disabled} onClick={downloadFile}>Download session file</button>
      <label>Import session file
        <input type="file" accept=".json,application/json" disabled={disabled}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) importFile(file);
          }} />
      </label>
    </div>
    {share && <>
      <p className="status">{share.notice}</p>
      {share.warning && <p>{share.warning}</p>}
      {share.link && <>
        <textarea className="export-text" aria-label="Session link" rows={3} readOnly value={share.link} />
        <p>{share.link.length.toLocaleString()} characters</p>
        <div><button type="button" disabled={disabled} onClick={() => copyAgain(share.link ?? "")}>Copy link again</button></div>
      </>}
    </>}
  </section>;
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
  return <div>
    <h3>Identity review</h3>
    <p>Choose a record only if it is the same account. You can also correct records in the Directory tab,
      and this review will update. To keep a shared Discord ID, add it to the record there first.</p>
    <ul className="entries">
      {reviewed.map(({ row, index }) => <li key={index}>
        {row.status === "collision" &&
          <p><strong>Conflict:</strong> {sharedLabel(row)} and another shared singer both resolve to your record {singerLabel(row.singer)}.</p>}
        {row.candidates.length > 0 ?
          <label>Your record for shared singer {sharedLabel(row)}{" "}
            <select value={row.candidates.some(({ id }) => id === choices[index]) ? choices[index] : ""} disabled={disabled}
              onChange={(event) => choose(index, event.currentTarget.value)}>
              <option value="" disabled>Choose a record</option>
              {row.candidates.map((singer) => <option key={singer.id} value={singer.id}>{singerLabel(singer)}</option>)}
            </select>
          </label> :
          <p>Correct that record’s username or aliases in the Directory tab.</p>}
      </li>)}
    </ul>
  </div>;
}

export function ImportReview({ incoming, snapshot, disabled, cancelDisabled, choose, confirm, cancel }: {
  incoming: Incoming;
  snapshot: SnapshotV3 | null;
  disabled: boolean;
  cancelDisabled: boolean;
  choose: (index: number, singerId: string) => void;
  confirm: () => void;
  cancel: () => void;
}) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    if (incoming.kind === "reading") return;
    section.current?.focus({ preventScroll: true });
    section.current?.scrollIntoView({ block: "start" });
  }, [incoming.key, incoming.kind]);

  const review = incoming.kind === "review" ? incoming : null;
  const resolution = review && snapshot ?
    resolveHandoff(snapshot.durable.directory, review.handoff, review.choices) : null;
  const rows = resolution?.rows ?? [];
  const [current] = rows;
  const added = rows.filter(({ status }) => status === "new");
  const notes = rows.flatMap((row) => matchNote(row) ?? []);

  return <section ref={section} tabIndex={-1} className="confirmation" aria-labelledby="import-heading">
    <h2 id="import-heading">Review shared session</h2>
    {incoming.kind === "reading" && <p role="status">Reading the shared session…</p>}
    {incoming.kind === "failed" &&
      <p role="alert">The shared session could not be opened. {incoming.message} Your saved data is unchanged.</p>}
    {review && !snapshot && <p>Your saved data has to load before this session can be imported.</p>}
    {review && snapshot && resolution && <>
      <dl className="summary">
        <dt>Now Playing</dt>
        <dd>{review.handoff.queue.active.length > 0 && current ? displayName(current) : "(none)"}</dd>
        <dt>Active queue, including Now Playing</dt>
        <dd>{review.handoff.queue.active.length}</dd>
        <dt>Holding list</dt>
        <dd>{review.handoff.queue.held.length}</dd>
        <dt>Snapshot created</dt>
        <dd><time dateTime={review.handoff.createdAt}>
          {new Date(review.handoff.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
        </time></dd>
      </dl>
      <details>
        <summary>Show shared order</summary>
        {(["active", "held"] as const).map((list) => {
          const names = rows.filter((row) => row.list === list);
          return <div key={list}>
            <h3>{list === "active" ? "Active queue" : "Holding list"}</h3>
            {names.length === 0 ? <p>Empty.</p> :
              <ol>{names.map((row) => <li key={row.position}>{displayName(row)}</li>)}</ol>}
          </div>;
        })}
      </details>
      {added.length > 0 &&
        <p>{added.length} new {added.length === 1 ? "singer" : "singers"} will be added to your directory: {added.map(sharedLabel).join(", ")}.</p>}
      {notes.length > 0 && <ul>{notes.map((note, index) => <li key={index}>{note}</li>)}</ul>}
      <IdentityReview rows={rows} choices={review.choices} disabled={disabled} choose={choose} />
      <p><strong>Importing replaces your active local session</strong> ({snapshot.session.queue.active.length} active,{" "}
        {snapshot.session.queue.held.length} held), including performance data. It clears Undo and stops the readiness timer.
        Your existing directory records, catalog, templates, and settings stay saved. To keep a copy of your current
        session, export a backup first.</p>
    </>}
    <div className="actions">
      <button type="button" disabled={cancelDisabled} onClick={cancel}>{incoming.kind === "failed" ? "Dismiss" : "Cancel import"}</button>
      {review && <button type="button" disabled={disabled || !resolution?.ready} onClick={confirm}>Replace my session</button>}
    </div>
    {review && resolution && !resolution.ready && <p role="status">Resolve the identity review to import this session.</p>}
  </section>;
}
