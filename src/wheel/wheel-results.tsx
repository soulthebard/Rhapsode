/**
 * What the wheel has drawn. The latest spin or Pick 3 has the most room, and earlier ones stay selectable below it.
 * Choosing a song is a separate, explicit step: spinning, filtering, shuffling and picking a result commit nothing.
 */
import type { ReactNode } from "react";
import type { Catalog } from "../domain/catalog";
import type { Batch, WheelHistory } from "../domain/wheel";
import { isOpenBatch } from "../domain/wheel";
import { useSectionColor } from "./section-colors";

/** What choosing a result does here: the dashboard commits the song, the public wheel only keeps it. */
export interface ChooseAction {
  readonly verb: string;
  readonly run: (songId: string) => void;
  /** The song that is already chosen. Choosing it again is not offered. */
  readonly currentSongId?: string | undefined;
  /** Why nothing can be chosen at the moment. */
  readonly unavailable?: string | undefined;
  /** What choosing a different song would discard. */
  readonly warning?: ReactNode | undefined;
}

export interface ResultPick { readonly batchId: number; readonly songId: string }

function Result({ catalog, batch, songId, place, latest, selected, select }: {
  catalog: Catalog;
  batch: Batch;
  songId: string;
  /** The number of the dart that landed on this song, while its numbered marker is on the wheel. */
  place?: number | undefined;
  latest: boolean;
  selected: ResultPick | undefined;
  select: (pick: ResultPick) => void;
}) {
  const colorOf = useSectionColor();
  const song = catalog.song(songId);
  const section = song ? catalog.saga(song.sagaId) : undefined;
  const checked = selected?.batchId === batch.id && selected.songId === songId;
  return <label className={`wheel-result${latest ? " wheel-result--latest" : ""}`} data-checked={checked ? "true" : undefined}>
    <input type="radio" name="wheel-result" checked={checked} disabled={!song} onChange={() => select({ batchId: batch.id, songId })} />
    <span className="wheel-result__heading">
      {place !== undefined && <span className="wheel-result__number"><span className="visually-hidden">Dart </span>{place}<span className="visually-hidden">: </span></span>}
      <span className="wheel-result__title">{song ? song.title : "A song that is no longer in the catalog"}</span>
    </span>
    {song && <span className="wheel-result__meta">
      {section && <span className="wheel-swatch" style={{ background: colorOf(section.id, section.official) }} aria-hidden="true" />}
      {section ? `${section.title}${section.official ? "" : " (unofficial)"}` : ""}{song.track !== undefined && ` · track ${song.track}`}
    </span>}
  </label>;
}

function BatchView({ catalog, batch, latest, numbered, selected, select, headingRef }: {
  catalog: Catalog;
  batch: Batch;
  latest: boolean;
  /** Whether this batch's darts are on the wheel, so each result carries its marker's number. */
  numbered: boolean;
  selected: ResultPick | undefined;
  select: (pick: ResultPick) => void;
  headingRef?: (element: HTMLHeadingElement | null) => void;
}) {
  const open = isOpenBatch(batch);
  const name = batch.kind === "pick" ? "Pick 3" : "Spin";
  const title = latest ? `Latest: ${name}` : name;
  return <section className={`wheel-batch${latest ? " wheel-batch--latest" : ""}`} aria-label={title}>
    <h4 className="wheel-batch__title" tabIndex={-1} ref={headingRef}>
      {title}{batch.size > 1 && <span className="count">{batch.songIds.length} of {batch.size}</span>}
    </h4>
    <div className={`wheel-batch__results${batch.size > 1 ? " wheel-batch__results--three" : ""}`}>
      {batch.songIds.map((songId, index) => <Result key={songId} catalog={catalog} batch={batch} songId={songId}
        place={numbered && batch.kind === "pick" ? index + 1 : undefined} latest={latest} selected={selected} select={select} />)}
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
  const same = chosenSong !== undefined && chosenSong.id === action.currentSongId;
  const blocked = busy || !chosenSong || same || action.unavailable !== undefined;
  const [latest, ...earlier] = batches;

  return <div className="wheel-results">
    <div className="wheel-results__list">
      {!latest && <p className="muted">No results yet. Spin the wheel for a song, or Pick 3 for three to choose from.</p>}
      {latest && <BatchView catalog={catalog} batch={latest} latest numbered={numbered} selected={selected} select={select} headingRef={latestHeading} />}
      {earlier.length > 0 && <h4 className="wheel-results__earlier">Earlier results</h4>}
      {earlier.map((batch) => <BatchView key={batch.id} catalog={catalog} batch={batch} latest={false} numbered={false} selected={selected} select={select} />)}
    </div>
    <div className="wheel-results__choose">
      {action.warning && chosenSong && !same && action.warning}
      {same && <p className="muted" role="status">{chosenSong.title} is already the selected song.</p>}
      {action.unavailable && <p className="muted">{action.unavailable}</p>}
      <button type="button" className="button button--primary" disabled={blocked}
        onClick={() => { if (chosenSong) action.run(chosenSong.id); }}>
        {chosenSong ? `${action.verb} “${chosenSong.title}”` : action.verb}
      </button>
    </div>
  </div>;
}
