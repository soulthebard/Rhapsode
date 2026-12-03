/**
 * What the wheel has drawn. The latest spin or Pick 3 has the most room, and earlier ones stay selectable below it.
 * Choosing a song is a separate, explicit step: spinning, filtering, shuffling and picking a result commit nothing.
 * The action to choose is in the selected result's own row, beside its title where there is room and beneath it where
 * there is not, so it is never far from the song it acts on, however long the history is.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Catalog } from "../domain/catalog";
import type { Batch, WheelHistory } from "../domain/wheel";
import { isOpenBatch } from "../domain/wheel";
import { useSectionColor } from "./section-colors";

/** How long the row says an action worked. */
const DONE_MS = 1800;

/**
 * What the action in a result's row does: the dashboard's Choose commits the song and closes the wheel, and the public
 * wheel's Copy copies the title and stays, so it says briefly that it worked, or why it did not.
 */
export interface ChooseAction {
  readonly verb: string;
  /** An action that stays on screen returns whether it worked, so the row can say so. Choosing returns nothing. */
  readonly run: (songId: string) => void | Promise<boolean>;
  /** Said by the button for a moment after the action worked, for one that stays on screen. */
  readonly done?: string | undefined;
  /** Said under the song when the action did not work. It stays until the selection or the next attempt changes it. */
  readonly failed?: string | undefined;
  /** The song that is already chosen. Choosing it again is not offered. */
  readonly currentSongId?: string | undefined;
  /** Why nothing can be chosen at the moment. */
  readonly unavailable?: string | undefined;
  /** What choosing a different song would discard. */
  readonly warning?: ReactNode | undefined;
}

export interface ResultPick { readonly batchId: number; readonly songId: string }

function Result({ catalog, batch, songId, place, latest, selected, select, action, busy }: {
  catalog: Catalog;
  batch: Batch;
  songId: string;
  /** The number of the dart that landed on this song, while its numbered marker is on the wheel. */
  place?: number | undefined;
  latest: boolean;
  selected: ResultPick | undefined;
  select: (pick: ResultPick) => void;
  action: ChooseAction;
  busy: boolean;
}) {
  const colorOf = useSectionColor();
  const song = catalog.song(songId);
  const section = song ? catalog.saga(song.sagaId) : undefined;
  const checked = selected?.batchId === batch.id && selected.songId === songId;
  const same = song !== undefined && song.id === action.currentSongId;
  const blocked = busy || !song || same || action.unavailable !== undefined;
  // What a choice would do, or why it cannot be made, sits with the action it concerns.
  const [outcome, setOutcome] = useState<"done" | "failed" | undefined>(undefined);
  const stillChecked = useRef(checked);
  stillChecked.current = checked;
  // What an earlier attempt said does not follow the selection to another song, and "done" is brief.
  useEffect(() => { if (!checked) setOutcome(undefined); }, [checked]);
  useEffect(() => {
    if (outcome !== "done") return undefined;
    const timer = window.setTimeout(() => setOutcome(undefined), DONE_MS);
    return () => window.clearTimeout(timer);
  }, [outcome]);
  async function run(id: string) {
    const result = action.run(id);
    if (result === undefined) return;
    const worked = await result;
    if (stillChecked.current) setOutcome(worked ? "done" : "failed");
  }
  const done = outcome === "done" && action.done !== undefined;
  const notes = checked && song !== undefined &&
    (Boolean(action.warning && !same) || same || action.unavailable !== undefined || (outcome === "failed" && action.failed !== undefined));
  // The label holds the radio and the text. The action is its sibling, because a button inside a label would become part of
  // the radio's name.
  return <div className={`wheel-result${latest ? " wheel-result--latest" : ""}`} data-checked={checked ? "true" : undefined}>
    <label className="wheel-result__pick">
      <input type="radio" name="wheel-result" checked={checked} disabled={!song} onChange={() => select({ batchId: batch.id, songId })} />
      <span className="wheel-result__heading">
        {place !== undefined && <span className="wheel-result__number"><span className="visually-hidden">Dart </span>{place}<span className="visually-hidden">: </span></span>}
        <span className="wheel-result__title">{song ? song.title : "A song that is no longer in the catalog"}</span>
      </span>
      {song && <span className="wheel-result__meta">
        {section && <span className="wheel-swatch" style={{ background: colorOf(section.id, section.official) }} aria-hidden="true" />}
        {section ? `${section.title}${section.official ? "" : " (unofficial)"}` : ""}{song.track !== undefined && ` · track ${song.track}`}
      </span>}
    </label>
    {checked && song && <div className="wheel-result__action">
      {/* Both words are laid in one cell, so the button keeps its width and the row does not move when it says Copied. */}
      <button type="button" className="button button--primary button--compact wheel-result__button" disabled={blocked}
        aria-label={`${done ? action.done : action.verb} “${song.title}”`} onClick={() => void run(song.id)}>
        <span aria-hidden="true" className={done ? "wheel-result__word--off" : undefined}>{action.verb}</span>
        {action.done !== undefined && <span aria-hidden="true" className={done ? undefined : "wheel-result__word--off"}>{action.done}</span>}
      </button>
      <span className="visually-hidden" role="status">{done ? `${action.done}: ${song.title}` : ""}</span>
    </div>}
    {notes && <div className="wheel-result__notes">
      {outcome === "failed" && action.failed && <p role="alert">{action.failed}</p>}
      {action.warning && !same && action.warning}
      {same && <p className="muted" role="status">{song.title} is already the selected song.</p>}
      {action.unavailable && <p className="muted">{action.unavailable}</p>}
    </div>}
  </div>;
}

function BatchView({ catalog, batch, latest, numbered, selected, select, headingRef, action, busy, hint }: {
  catalog: Catalog;
  batch: Batch;
  latest: boolean;
  /** Whether this batch's darts are on the wheel, so each result carries its marker's number. */
  numbered: boolean;
  selected: ResultPick | undefined;
  select: (pick: ResultPick) => void;
  headingRef?: (element: HTMLHeadingElement | null) => void;
  action: ChooseAction;
  busy: boolean;
  /** Said beside the heading while nothing is selected, in the space the selected result's action will take. */
  hint?: string | undefined;
}) {
  const open = isOpenBatch(batch);
  const name = batch.kind === "pick" ? "Pick 3" : "Spin";
  const title = latest ? `Latest: ${name}` : name;
  return <section className={`wheel-batch${latest ? " wheel-batch--latest" : ""}`} aria-label={title}>
    <div className="wheel-batch__head">
      <h4 className="wheel-batch__title" tabIndex={-1} ref={headingRef}>
        {title}{batch.size > 1 && <span className="count">{batch.songIds.length} of {batch.size}</span>}
      </h4>
      {hint && <span className="wheel-batch__hint muted">{hint}</span>}
    </div>
    <div className={`wheel-batch__results${batch.size > 1 ? " wheel-batch__results--three" : ""}`}>
      {batch.songIds.map((songId, index) => <Result key={songId} catalog={catalog} batch={batch} songId={songId}
        place={numbered && batch.kind === "pick" ? index + 1 : undefined} latest={latest} selected={selected} select={select}
        action={action} busy={busy} />)}
      {open && <p className="wheel-result wheel-result--pending muted">
        {batch.kind === "pick" ? `Dart ${batch.songIds.length + 1} of ${batch.size} has not landed yet.` : "The wheel is spinning."}
      </p>}
    </div>
  </section>;
}

/** The sentence a collapsed Results region shows. */
export function resultsSummary(catalog: Catalog, history: WheelHistory): string {
  const last = history.batches.at(-1);
  if (!last) return "No results yet";
  const titles = last.songIds.map((id) => catalog.song(id)?.title ?? "A removed song");
  if (isOpenBatch(last)) return titles.length ? `${last.kind === "pick" ? "Pick 3" : "Spin"}: ${titles.join(", ")} …` : "Spinning…";
  return last.kind === "pick" ? `Pick 3: ${titles.join(", ")}` : titles.join(", ");
}

export function WheelResults({ catalog, history, selected, select, action, busy, numbered, latestHeading }: {
  catalog: Catalog;
  history: WheelHistory;
  selected: ResultPick | undefined;
  select: (pick: ResultPick | undefined) => void;
  action: ChooseAction;
  busy: boolean;
  /** True while the latest Pick 3's numbered markers are on the wheel. */
  numbered: boolean;
  /** Lets the page move focus to the newest batch. */
  latestHeading: (element: HTMLHeadingElement | null) => void;
}) {
  const batches = [...history.batches].reverse();
  const chosenSong = selected ? catalog.song(selected.songId) : undefined;
  const [latest, ...earlier] = batches;
  // Nothing is selected after a Pick 3 until one is picked. The hint is where the action will appear, and says why it cannot.
  const hint = chosenSong || busy ? undefined : action.unavailable ?? `Select a result to ${action.verb.toLowerCase()} it.`;

  return <div className="wheel-results">
    <div className="wheel-results__list">
      {!latest && <p className="muted">No results yet. Spin the wheel for a song, or Pick 3 for three to choose from.</p>}
      {latest && <BatchView catalog={catalog} batch={latest} latest numbered={numbered} selected={selected} select={select}
        headingRef={latestHeading} action={action} busy={busy} hint={hint} />}
      {earlier.length > 0 && <h4 className="wheel-results__earlier">Earlier results</h4>}
      {earlier.map((batch) => <BatchView key={batch.id} catalog={catalog} batch={batch} latest={false} numbered={false}
        selected={selected} select={select} action={action} busy={busy} />)}
    </div>
  </div>;
}
