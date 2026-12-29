import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Catalog } from "./domain/catalog";
import { displayName } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import { DEFAULT_WHEEL_SKIP, type QueueEntry, type Singer, type Snapshot, type WheelSkip } from "./domain/model";
import type { QueueCommand } from "./domain/queue";
import { rotationNote, survivorAfterRemoval } from "./domain/queue-feedback";
import { sessionPlace } from "./domain/session-place";
import { placeBefore } from "./domain/session-actions";
import { NowPlaying } from "./now-playing";
import { committedSong, discardWarning, PerformancePanel } from "./performance-panel";
import type { CurrentAction } from "./now-playing";
import { carriesEntry, DRAG_TYPE, QueuePanel } from "./queue-panel";
import type { RowAction, SurfaceKind } from "./queue-panel";
import { EditSingerDialog, MovePopover, ReturnPopover, SingerDetails } from "./singer-surfaces";
import { useWheel } from "./wheel/use-wheel";
import { WheelModal } from "./wheel/wheel-modal";

/** Applies a queue command. Returns why it was refused, and otherwise saves it. */
export type RunQueue = (command: QueueCommand, focus?: readonly string[]) => string | undefined;

type Surface = { readonly entryId: string; readonly kind: SurfaceKind; readonly anchor: HTMLElement };

/** What the song panel can do. Each saves on its own and reports back through the notice area. */
export interface PerformanceActions {
  /** Saved data could not be read or updated, and the app is asking the manager what to do. */
  locked: boolean;
  saveWheelSkip: (skip: WheelSkip) => void;
  readonly catalog: Catalog;
  readonly disabled: boolean;
  readonly choose: (songId: string) => void;
  readonly clearSong: () => void;
  readonly selectSolo: () => void;
  readonly openCast: (trigger: HTMLElement) => void;
}

const displayNameOf = (singer: Singer | undefined) => singer ? displayName(singer) : "Unknown singer";

export function Dashboard({ snapshot, run, readiness, feedback, openAdd, addDraftCount, openDirectory, suppressSurfaces,
  holdingOpen, setHoldingOpen, importQueue, clearQueue, clearUnavailable, resetCounts, resetUnavailable, performance, editSinger }: {
  /** Saves edits to a singer's directory record. Returns why they were refused. */
  editSinger: (command: DirectoryCommand) => string | undefined;
  performance: PerformanceActions;
  /** Opens the Discord announcement importer from the empty queue. */
  importQueue: () => void;
  /** Clears the whole queue, after a confirmation, and why it cannot be now. */
  clearQueue: () => void;
  clearUnavailable: string | false;
  resetCounts: () => void;
  resetUnavailable: string | false;
  snapshot: Snapshot;
  run: RunQueue;
  readiness: ReactNode;
  feedback: ReactNode;
  openAdd: () => void;
  addDraftCount: number;
  openDirectory: (singerId: string) => void;
  /** True while the dashboard is hidden or another modal surface is open. */
  suppressSurfaces: boolean;
  holdingOpen: boolean;
  setHoldingOpen: (open: boolean) => void;
}) {
  const [surface, setSurface] = useState<Surface | null>(null);
  const { active, held } = snapshot.session.queue;
  const { directory } = snapshot.durable;
  const singer = (entry: QueueEntry | undefined) => entry && directory.find(({ id }) => id === entry.singerId);
  const [current, next] = active;

  // The wheel belongs to the turn. Its songs, order and results start over whenever the turn changes or a performance completes.
  const skip = snapshot.durable.settings.wheelSkip ?? DEFAULT_WHEEL_SKIP;
  const wheel = useWheel({ catalog: performance.catalog, performed: snapshot.session.performedSongIds, skip });
  const [wheelOpen, setWheelOpen] = useState(false);
  // Every completed song, counted or not, so that resetting the count does not look like a turn change.
  const turn = `${current?.id ?? ""}:${snapshot.session.earlierPerformedSongIds.length + snapshot.session.performedSongIds.length}`;
  const lastTurn = useRef(turn);
  useEffect(() => {
    if (lastTurn.current === turn) return;
    lastTurn.current = turn;
    wheel.reset();
    setWheelOpen(false);
  }, [turn, wheel]);
  /** Closing keeps the songs and the order for this turn, and clears the results. */
  function closeWheel() {
    wheel.close();
    setWheelOpen(false);
  }
  const committed = committedSong(performance.catalog, snapshot.session.performance);

  function actOnCurrent(command: CurrentAction, from: CurrentAction | "more") {
    if (current) run({ type: command, entryId: current.id }, [`current-${from}`, "current-more", "add-singer"]);
  }

  function actOnRow(entry: QueueEntry, action: RowAction) {
    if (action.type === "mark-final" || action.type === "clear-final") {
      // Nothing moves, so focus stays on the row's own menu.
      const isHeld = held.some(({ id }) => id === entry.id);
      run({ type: action.type, entryId: entry.id }, [isHeld ? `held:${entry.id}` : `row:${entry.id}`, "current-more"]);
      return;
    }
    if (action.type === "reorder") {
      run({ type: "reorder", entryId: entry.id, index: action.index }, [`row:${entry.id}`, "current-more"]);
      return;
    }
    // The row leaves this list, so focus follows to the neighbouring singer's equivalent control.
    const isHeld = held.some(({ id }) => id === entry.id);
    const ids = (isHeld ? held : active.slice(1)).map(({ id }) => id);
    const survivor = survivorAfterRemoval(ids, entry.id);
    run({ type: action.type, entryId: entry.id },
      [...(survivor ? [`${isHeld ? "held" : "row"}:${survivor}`] : []), "add-singer"]);
  }

  function drop(entryId: string, beforeId?: string) {
    const command = placeBefore(snapshot, entryId, beforeId);
    if (command) run(command);
  }

  const target = surface && [...active, ...held].find(({ id }) => id === surface.entryId);
  const targetSinger = singer(target ?? undefined);
  const place = targetSinger && sessionPlace(snapshot.session.queue, targetSinger.id);
  const waitingNames = (without?: string) => active.slice(1)
    .filter(({ id }) => id !== without).map((entry) => displayNameOf(singer(entry)));

  function close(restore: boolean) {
    const anchor = surface?.anchor;
    setSurface(null);
    if (restore) anchor?.focus();
  }

  /*
   * Two workspaces. Queue management (Now Playing, the waiting list, Holding) is the left column, and performance
   * management (the song, its cast, and the wheel) is the right one, level with Now Playing and as tall as the queue.
   * Narrower windows stack them in that order.
   */
  return <>
    <div className="stage">
      <div className="stage__queue">
        <NowPlaying directory={directory} current={singer(current)} next={singer(next)} finalTurn={current?.finalTurn === true} canSkipToBottom={active.length > 1}
          act={actOnCurrent} readiness={readiness}
          openSurface={(kind, anchor) => { if (current) setSurface({ entryId: current.id, kind, anchor }); }}
          dropProps={{
            onDragOver: (event) => {
              if (!carriesEntry(event)) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
            },
            onDrop: (event) => {
              const id = event.dataTransfer.getData(DRAG_TYPE);
              if (!id) return;
              event.preventDefault();
              drop(id, current?.id);
            },
          }} />
        <QueuePanel snapshot={snapshot} feedback={feedback} holdingOpen={holdingOpen} setHoldingOpen={setHoldingOpen}
          openAdd={openAdd} addDraftCount={addDraftCount} act={actOnRow} drop={drop} importQueue={importQueue} clearQueue={clearQueue} clearUnavailable={clearUnavailable}
          resetCounts={resetCounts} resetUnavailable={resetUnavailable}
          openSurface={(entry, kind, anchor) => setSurface({ entryId: entry.id, kind, anchor })} />
      </div>
      <PerformancePanel catalog={performance.catalog} performance={snapshot.session.performance} directory={directory}
        current={singer(current)} rotationNote={rotationNote(snapshot)} disabled={performance.disabled} choose={performance.choose}
        openWheel={() => setWheelOpen(true)}
        clearSong={performance.clearSong} selectSolo={performance.selectSolo} openCast={performance.openCast} />
    </div>

    {/* A change that could not be saved is reported behind the wheel, so the wheel steps aside until it is dealt with. */}
    {wheelOpen && !suppressSurfaces && !performance.locked && <WheelModal wheel={wheel} catalog={performance.catalog}
      performed={{ count: snapshot.session.performedSongIds.length, skip, save: performance.saveWheelSkip }} onClose={closeWheel}
      action={{
        verb: "Choose", currentSongId: committed?.songId,
        run: (songId) => { performance.choose(songId); closeWheel(); },
        ...(!current ? { unavailable: "Add a singer to choose a song." } :
          performance.disabled ? { unavailable: "Wait for the current change to finish." } : {}),
        warning: discardWarning(committed),
      }} />}

    {!suppressSurfaces && surface && target && targetSinger && <>
      {surface.kind === "details" && <SingerDetails key={target.id} anchor={surface.anchor} singer={targetSinger}
        place={place} onClose={close} openDirectory={() => { setSurface(null); openDirectory(targetSinger.id); }} />}
      {surface.kind === "move" && <MovePopover key={target.id} anchor={surface.anchor} username={displayName(targetSinger)}
        // Moving the current singer promotes the next one, so positions describe the list after that.
        others={target === current ? waitingNames(next?.id) : waitingNames(target.id)}
        note={target === current ? `${next ? displayNameOf(singer(next)) : "The next singer"} becomes the current singer.` : undefined}
        current={place?.where === "waiting" ? place.position : undefined} onClose={close}
        onMove={(index) => {
          setSurface(null);
          run({ type: "reorder", entryId: target.id, index }, [`row:${target.id}`, "current-more"]);
        }} />}
      {surface.kind === "return" && <ReturnPopover key={target.id} anchor={surface.anchor} username={displayName(targetSinger)}
        waiting={waitingNames()} hasCurrent={current !== undefined} entry={target} preference={snapshot.durable.settings.holdReturn} onClose={close}
        onReturn={(index) => {
          setSurface(null);
          run({ type: "return", entryId: target.id, index }, [`row:${target.id}`, "current-more", "add-singer"]);
        }} />}
      {surface.kind === "edit" && <EditSingerDialog key={target.id} singer={targetSinger} onClose={() => setSurface(null)}
        apply={editSinger} />}
    </>}
  </>;
}
