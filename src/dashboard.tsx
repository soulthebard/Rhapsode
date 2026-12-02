import { useState } from "react";
import type { ReactNode } from "react";
import type { Catalog } from "./domain/catalog";
import { displayName } from "./domain/directory";
import type { DirectoryCommand } from "./domain/directory";
import type { QueueEntry, Singer, Snapshot } from "./domain/model";
import type { QueueCommand } from "./domain/queue";
import { survivorAfterRemoval } from "./domain/queue-feedback";
import { sessionPlace } from "./domain/session-place";
import { placeBefore } from "./domain/session-actions";
import { NowPlaying } from "./now-playing";
import { PerformancePanel } from "./performance-panel";
import type { CurrentAction } from "./now-playing";
import { carriesEntry, DRAG_TYPE, QueuePanel } from "./queue-panel";
import type { RowAction, SurfaceKind } from "./queue-panel";
import { EditSingerDialog, MovePopover, ReturnPopover, SingerDetails } from "./singer-surfaces";

/** Applies a queue command. Returns why it was refused, and otherwise saves it. */
export type RunQueue = (command: QueueCommand, focus?: readonly string[]) => string | undefined;

type Surface = { readonly entryId: string; readonly kind: SurfaceKind; readonly anchor: HTMLElement };

/** What the song panel can do. Each saves on its own and reports back through the notice area. */
export interface PerformanceActions {
  readonly catalog: Catalog;
  readonly disabled: boolean;
  readonly choose: (songId: string) => void;
  readonly clearSong: () => void;
  readonly selectSolo: () => void;
  readonly openCast: (trigger: HTMLElement) => void;
}

const displayNameOf = (singer: Singer | undefined) => singer ? displayName(singer) : "Unknown singer";

export function Dashboard({ snapshot, run, readiness, feedback, openAdd, addDraftCount, openDirectory, suppressSurfaces,
  holdingOpen, setHoldingOpen, importQueue, performance, editSinger }: {
  /** Saves edits to a singer's directory record. Returns why they were refused. */
  editSinger: (command: Extract<DirectoryCommand, { type: "edit" }>) => string | undefined;
  performance: PerformanceActions;
  /** Opens the Discord announcement importer from the empty queue. */
  importQueue: () => void;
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

  return <>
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
    <div className="stage">
      <QueuePanel snapshot={snapshot} feedback={feedback} holdingOpen={holdingOpen} setHoldingOpen={setHoldingOpen}
        openAdd={openAdd} addDraftCount={addDraftCount} act={actOnRow} drop={drop} importQueue={importQueue}
        openSurface={(entry, kind, anchor) => setSurface({ entryId: entry.id, kind, anchor })} />
      <PerformancePanel catalog={performance.catalog} performance={snapshot.session.performance} directory={directory}
        current={singer(current)} disabled={performance.disabled} choose={performance.choose}
        clearSong={performance.clearSong} selectSolo={performance.selectSolo} openCast={performance.openCast} />
    </div>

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
