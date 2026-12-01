import { useState } from "react";
import type { DragEvent, FormEvent, ReactNode } from "react";
import { singerLabel } from "./domain/directory";
import { searchDirectory } from "./domain/identity";
import type { QueueEntry, Singer, SnapshotV3 } from "./domain/model";
import type { AddSinger, QueueCommand } from "./domain/queue";
import { placeBefore } from "./domain/session-actions";

const DRAG_TYPE = "application/x-rhapsode-queue-entry";

type Props = {
  snapshot: SnapshotV3;
  canUndo: boolean;
  add: (inputs: readonly AddSinger[], onSaved?: () => void) => void;
  apply: (command: QueueCommand) => void;
  copy: () => void;
  advanceAndCopy: () => void;
  clipboardNotice: string;
  retryCopy: (() => void) | undefined;
  preview: ReactNode;
  readiness: ReactNode;
};

function fields(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  return new FormData(event.currentTarget);
}

function manualAdd(username: string, discordUserId?: string): AddSinger {
  return { entryId: crypto.randomUUID(), newSingerId: crypto.randomUUID(), username, ...(discordUserId ? { discordUserId } : {}) };
}

function DragHandle({ entry, singer }: { entry: QueueEntry; singer: Singer }) {
  return <span className="drag-handle" draggable title={`Drag ${singer.username} to an active position`}
    onDragStart={(event) => {
      event.dataTransfer.setData(DRAG_TYPE, entry.id);
      event.dataTransfer.effectAllowed = "move";
    }}>Drag</span>;
}

function Placement({ label, lastIndex, selected, place }: {
  label: string; lastIndex: number; selected: number; place: (index: number) => void;
}) {
  return <label>{label}{" "}
    <select value={selected} onChange={(event) => place(Number(event.currentTarget.value))}>
      <option value={-1} disabled>Choose a position</option>
      {Array.from({ length: lastIndex + 1 }, (_, index) => (
        <option key={index} value={index}>{index === 0 ? "1 · Now Playing" : index === 1 ? "2 · Next in Line" : index + 1}</option>
      ))}
    </select>
  </label>;
}

function Correction({ entry, singer, apply }: { entry: QueueEntry; singer: Singer; apply: Props["apply"] }) {
  return <details>
    <summary>Correct username</summary>
    <form onSubmit={(event) => apply({
      type: "correct-username", entryId: entry.id, username: String(fields(event).get("corrected") ?? ""),
    })}>
      <label>Username for {singer.username} <input key={singer.username} name="corrected" defaultValue={singer.username} required /></label>
      <button type="submit">Save correction</button>
    </form>
  </details>;
}

export function QueuePanel({ snapshot, canUndo, add, apply, copy, advanceAndCopy, clipboardNotice, retryCopy, preview, readiness }: Props) {
  const { active, held } = snapshot.session.queue;
  const { directory } = snapshot.durable;
  const singers = new Map(directory.map((singer) => [singer.id, singer]));
  const [query, setQuery] = useState("");
  const [id, setId] = useState("");
  const [bulk, setBulk] = useState("");
  const suggestions = searchDirectory(directory, query);
  const clearAdd = () => { setQuery(""); setId(""); };

  function allowDrop(event: DragEvent) {
    if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }

  function drop(event: DragEvent, beforeId?: string) {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    if (!id) return;
    event.preventDefault();
    const command = placeBefore(snapshot, id, beforeId);
    if (command) apply(command);
  }

  return <section aria-label="Singing queue">
    <div className="primary">
      <div className="actions">
        <button type="button" disabled={active.length < 2} onClick={() => apply({ type: "advance" })}>Advance</button>
        <button type="button" onClick={copy}>Copy</button>
        <button type="button" disabled={active.length < 2} onClick={advanceAndCopy}>Advance &amp; Copy</button>
        <button type="button" disabled={!canUndo} onClick={() => apply({ type: "undo" })}>Undo</button>
        <a href="#discord-preview">Message preview</a>
        {retryCopy && <>
          <button type="button" onClick={retryCopy}>Retry Copy</button>
          <a href="#clipboard-recovery">Copy manually</a>
        </>}
      </div>
      {clipboardNotice && <p className="status">{clipboardNotice}</p>}
    </div>
    {readiness}
    <section aria-labelledby="active-heading">
      <h2 id="active-heading">Active queue</h2>
      {active.length === 0 && <p>Now Playing and Next in Line are empty.</p>}
      <ol className="entries">
        {active.map((entry, index) => {
          const singer = singers.get(entry.singerId);
          if (!singer) return null;
          return <li key={entry.id} onDragOver={allowDrop} onDrop={(event) => drop(event, entry.id)}>
            <strong>{index === 0 ? "Now Playing · " : index === 1 ? "Next in Line · " : ""}{singerLabel(singer)}</strong>
            <div className="actions">
              <button type="button" aria-label={`Move ${singer.username} up`} disabled={index === 0}
                onClick={() => apply({ type: "reorder", entryId: entry.id, index: index - 1 })}>Up</button>
              <button type="button" aria-label={`Move ${singer.username} down`} disabled={index === active.length - 1}
                onClick={() => apply({ type: "reorder", entryId: entry.id, index: index + 1 })}>Down</button>
              <button type="button" aria-label={`Skip ${singer.username}`} disabled={index === active.length - 1}
                onClick={() => apply({ type: "skip", entryId: entry.id })}>Skip</button>
              <button type="button" aria-label={`Hold ${singer.username}`}
                onClick={() => apply({ type: "hold", entryId: entry.id })}>Hold</button>
              <button type="button" aria-label={`Boot ${singer.username}`}
                onClick={() => apply({ type: "boot", entryId: entry.id })}>Boot</button>
              <DragHandle entry={entry} singer={singer} />
            </div>
            <Correction entry={entry} singer={singer} apply={apply} />
          </li>;
        })}
      </ol>
      {(active.length > 0 || held.length > 0) &&
        <div className="drop-zone" onDragOver={allowDrop} onDrop={(event) => drop(event)}>Drop here to move to the bottom</div>}
    </section>
    <section aria-labelledby="add-heading">
      <h2 id="add-heading">Add singers</h2>
      <form onSubmit={(event) => { event.preventDefault(); add([manualAdd(query, id)], clearAdd); }}>
        <label>Discord username <input value={query} onChange={(event) => setQuery(event.target.value)} autoComplete="off" required /></label>
        <label>Discord ID (optional) <input value={id} onChange={(event) => setId(event.target.value)} inputMode="numeric" /></label>
        <div><button type="submit">Add singer</button></div>
      </form>
      {suggestions.length > 0 && <ul className="entries suggestions" aria-label="Directory suggestions">
        {suggestions.slice(0, 10).map((singer) => <li key={singer.id}>
          <button type="button" onClick={() => add([{ entryId: crypto.randomUUID(), singerId: singer.id }], clearAdd)}>
            Add {singerLabel(singer)}
          </button>
        </li>)}
      </ul>}
      <details>
        <summary>Bulk add</summary>
        <form onSubmit={(event) => {
          event.preventDefault();
          const rows = bulk.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
          if (rows.length) add(rows.map((line) => manualAdd(line)));
        }}>
          <label>One username per line <textarea value={bulk} onChange={(event) => setBulk(event.target.value)} rows={4} maxLength={32_000} required /></label>
          <div><button type="submit">Add list</button></div>
        </form>
      </details>
    </section>
    <section aria-labelledby="held-heading">
      <h2 id="held-heading">Holding list</h2>
      {held.length === 0 && <p>Holding list is empty.</p>}
      <ol className="entries">
        {held.map((entry) => {
          const singer = singers.get(entry.singerId);
          if (!singer) return null;
          const place = (index: number) => apply({ type: "return", entryId: entry.id, index });
          return <li key={entry.id}>
            <strong>{singerLabel(singer)}</strong>
            <div className="actions">
              <button type="button" onClick={() => place(0)}>Move to Front</button>
              <button type="button" onClick={() => place(active.length)}>Move to Bottom</button>
              <button type="button" aria-label={`Boot ${singer.username}`} onClick={() => apply({ type: "boot", entryId: entry.id })}>Boot</button>
              <DragHandle entry={entry} singer={singer} />
            </div>
            <Placement label={`Place ${singer.username} at position`} lastIndex={active.length} selected={-1} place={place} />
            <Correction entry={entry} singer={singer} apply={apply} />
          </li>;
        })}
      </ol>
    </section>
    {preview}
  </section>;
}
