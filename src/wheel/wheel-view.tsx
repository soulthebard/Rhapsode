/**
 * The wheel's whole interface: the disc and its controls on one side, and on the other Filters and Results, which share
 * their column. The region that is open takes the room and the other shrinks to a one-line summary, and neither
 * loses anything by it. The disc keeps its size while they change. The dashboard's modal, its fullscreen view, and the
 * public wheel all render this, each with its own wheel state.
 */
import { useEffect, useId, useRef, useState } from "react";
import type { Catalog } from "../domain/catalog";
import { isOpenBatch, PICK_COUNT, restoreDefaultSongs } from "../domain/wheel";
import { resolvePickMotion } from "../domain/wheel-darts";
import { Icon } from "../ui/icons";
import { Note } from "../ui/feedback";
import type { Wheel } from "./use-wheel";
import { WheelExcluded } from "./wheel-excluded";
import { eligibilitySummary, WheelFilters } from "./wheel-filters";
import type { PerformedRule } from "./wheel-skip";
import { WheelDisc } from "./wheel-disc";
import { PickMenu } from "./pick-choice";
import { TickMenu } from "./tick-choice";
import { revealLatestBatch } from "./reveal-results";
import { resultsSummary, WheelResults } from "./wheel-results";
import type { ChooseAction, ResultPick } from "./wheel-results";

type Region = "filters" | "results";

function RegionHeading({ id, bodyId, name, summary, open, toggle }: {
  id: string;
  bodyId: string;
  name: string;
  summary: string;
  open: boolean;
  toggle: () => void;
}) {
  return <h3 className="wheel-region__heading">
    <button type="button" id={id} className="wheel-region__toggle" aria-expanded={open} aria-controls={bodyId} onClick={toggle}>
      <Icon name={open ? "chevron-down" : "chevron-right"} />
      <span className="wheel-region__name">{name}</span>
      <span className="wheel-region__summary">{summary}</span>
    </button>
  </h3>;
}

export function WheelView({ wheel, catalog, action, performed, onReset, spinFirst = false }: {
  wheel: Wheel;
  catalog: Catalog;
  action: ChooseAction;
  /** The rule for performed songs. Only the dashboard's wheel has a session, and only it lists what is off the wheel. */
  performed?: PerformedRule | undefined;
  /** Offered only by the public wheel, which has no turn to end. */
  onReset?: () => void;
  /** Starts with focus on Spin. The dashboard's modal does; a page that has just loaded does not. */
  spinFirst?: boolean;
}) {
  const [open, setOpen] = useState<Region>("filters");
  const [selected, setSelected] = useState<ResultPick | undefined>(undefined);
  const ids = { filters: useId(), results: useId(), filtersBody: useId(), resultsBody: useId() };
  const newest = useRef<HTMLHeadingElement | null>(null);
  const { history, landings, busy, entries } = wheel;
  const latest = history.batches.at(-1);

  // Each completed spin opens Results. A single spin's song is already picked, which commits nothing.
  const seen = useRef(landings);
  // A finished draw asks for its results to be brought into view. It waits for the whole sequence, for Results to be open,
  // and for the layout to settle, and any of a reset, a closed wheel or the manager's own choice of region cancels it.
  const wheelPart = useRef<HTMLDivElement | null>(null);
  const sidePart = useRef<HTMLDivElement | null>(null);
  const revealPending = useRef(false);
  const [revealRequest, setRevealRequest] = useState(0);
  useEffect(() => {
    if (landings === seen.current) return;
    seen.current = landings;
    revealPending.current = true;
    setRevealRequest((count) => count + 1);
    setOpen("results");
    if (latest && latest.kind === "spin" && latest.songIds[0]) setSelected({ batchId: latest.id, songId: latest.songIds[0] });
  }, [landings, latest]);

  // A reset or a closed wheel leaves no results to pick from.
  useEffect(() => {
    if (history.batches.length === 0) { setSelected(undefined); revealPending.current = false; }
  }, [history.batches.length]);

  useEffect(() => {
    if (revealRequest === 0 || !revealPending.current || busy || open !== "results") return undefined;
    const frame = requestAnimationFrame(() => {
      if (!revealPending.current) return;
      revealPending.current = false;
      const batch = newest.current?.closest(".wheel-batch");
      if (!wheelPart.current || !sidePart.current || !batch) return;
      const systemReduces = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
      revealLatestBatch({ wheel: wheelPart.current, results: sidePart.current, batch, motion: resolvePickMotion(wheel.pickMotion, systemReduces) });
    });
    return () => cancelAnimationFrame(frame);
  }, [revealRequest, busy, open, wheel.pickMotion]);
  // Dismissing the wheel ends the view, and with it anything waiting to scroll.
  useEffect(() => () => { revealPending.current = false; }, []);

  const noSongs = entries.length === 0;
  const finishedPick = !busy && latest?.kind === "pick" && !isOpenBatch(latest);
  const reason = noSongs ? "No songs are eligible, so there is nothing to spin." :
    entries.length < PICK_COUNT ? `Pick ${PICK_COUNT} needs at least ${PICK_COUNT} songs on the wheel.` : "";
  // When the wheel is short of songs, say which of them only the performed-song rule is holding back. Nothing is let back in.
  const heldBack = reason ? wheel.excluded.filter(({ reasons }) => reasons.length === 1 && reasons[0] === "performed").length : 0;

  return <div className="wheel" data-busy={busy ? "true" : undefined}>
    <div className="wheel__main" ref={wheelPart}>
      <WheelDisc catalog={catalog} songs={entries} attachDisc={wheel.attachDisc} landedIds={wheel.landedIds} darts={wheel.darts}
        canSpin={wheel.canSpin} onSpin={wheel.spin}
        label={`Song wheel with ${entries.length} ${entries.length === 1 ? "song" : "songs"}`} />
      <div className="wheel__controls">
        <div className="wheel__primary">
          <button type="button" className="button button--primary button--large" disabled={!wheel.canSpin} onClick={wheel.spin}
            data-autofocus={spinFirst ? true : undefined}>
            <Icon name="wheel" />{busy && wheel.progress?.kind === "spin" ? "Spinning…" : "Spin"}
          </button>
          <button type="button" className="button button--large" disabled={!wheel.canPick} onClick={wheel.pick}>
            {busy && wheel.progress?.kind === "pick" ? "Throwing…" : `Pick ${PICK_COUNT}`}
          </button>
        </div>
        <div className="wheel__secondary">
          <button type="button" className="button button--compact" disabled={busy || entries.length < 2} onClick={wheel.shuffle}>
            <Icon name="shuffle" />Shuffle
          </button>
          <button type="button" className="button button--compact" disabled={busy || wheel.pool.order === null} onClick={wheel.restoreOrder}>
            Restore original order
          </button>
          <button type="button" className="button button--compact" aria-pressed={wheel.muted}
            aria-label={wheel.muted ? "Wheel sounds are muted. Turn them on" : "Wheel sounds are on. Mute them"}
            onClick={() => wheel.setMuted(!wheel.muted)}>
            <Icon name={wheel.muted ? "sound-off" : "sound"} />{wheel.muted ? "Muted" : "Sound"}
          </button>
          <TickMenu tick={wheel.tick} choose={wheel.setTick} hear={wheel.audition} muted={wheel.muted} busy={busy} />
          <PickMenu speed={wheel.pickSpeed} motion={wheel.pickMotion} chooseSpeed={wheel.setPickSpeed} chooseMotion={wheel.setPickMotion} />
          {onReset && <button type="button" className="button button--compact" onClick={onReset}>Reset wheel</button>}
        </div>
        <div className="wheel__tally">
          <p className="wheel__count" aria-hidden={busy ? "true" : undefined}>
            {busy ? (wheel.progress?.kind === "pick" ? "Throwing darts…" : wheel.secondsLeft !== null ? `Choosing. The result appears in ${wheel.secondsLeft} s.` : "Spinning…") :
              `${entries.length} ${entries.length === 1 ? "song" : "songs"} on the wheel${wheel.pool.order ? ", shuffled" : ""}`}
          </p>
          {performed && <WheelExcluded excluded={wheel.excluded} onWheel={entries.length} />}
        </div>
        {reason && <p className="muted wheel__reason">{reason}</p>}
        {heldBack > 0 && <p className="muted wheel__reason">
          {heldBack} {heldBack === 1 ? "song is" : "songs are"} off only because of earlier performances. To bring {heldBack === 1 ? "it" : "them"} back, change Skip performed songs under Filters.
        </p>}
        {noSongs && Object.keys(wheel.pool.overrides).length > 0 && <button type="button" className="button button--compact" onClick={() => wheel.change(restoreDefaultSongs)}>
          Restore the default songs
        </button>}
        {finishedPick && <button type="button" className="link-button wheel__go" onClick={() => {
          setOpen("results");
          // Opening the region first, so there is something to move to once it has rendered.
          requestAnimationFrame(() => { newest.current?.focus(); newest.current?.scrollIntoView({ block: "nearest" }); });
        }}>Go to the three results</button>}
        {wheel.soundNote && <Note tone="warning">{wheel.soundNote}</Note>}
      </div>
    </div>

    <div className="wheel__side" ref={sidePart}>
      <section className="wheel-region" data-open={open === "filters"} aria-labelledby={ids.filters}>
        <RegionHeading id={ids.filters} bodyId={ids.filtersBody} name="Filters" open={open === "filters"}
          summary={eligibilitySummary(catalog, entries)} toggle={() => { revealPending.current = false; setOpen(open === "filters" ? "results" : "filters"); }} />
        <div id={ids.filtersBody} className="wheel-region__body" hidden={open !== "filters"}>
          <WheelFilters catalog={catalog} pool={wheel.pool} disabled={busy} change={wheel.change} performed={performed} />
        </div>
      </section>
      <section className="wheel-region" data-open={open === "results"} aria-labelledby={ids.results}>
        <RegionHeading id={ids.results} bodyId={ids.resultsBody} name="Results" open={open === "results"}
          summary={resultsSummary(catalog, history)} toggle={() => { revealPending.current = false; setOpen(open === "results" ? "filters" : "results"); }} />
        <div id={ids.resultsBody} className="wheel-region__body" hidden={open !== "results"}>
          <WheelResults catalog={catalog} history={history} selected={selected} select={setSelected} action={action} busy={busy} numbered={wheel.darts !== null}
            latestHeading={(element) => { newest.current = element; }} />
        </div>
      </section>
    </div>
    <p className="visually-hidden" role="status">{wheel.status}</p>
  </div>;
}
