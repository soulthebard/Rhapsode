import { useState } from "react";
import type { ReactNode } from "react";
import type { QueueEntry, Snapshot } from "./domain/model";
import type { QueueCommand } from "./domain/queue";
import { survivorAfterRemoval } from "./domain/queue-feedback";
import { sessionPlace } from "./domain/session-place";
import { placeBefore } from "./domain/session-actions";
import { NowPlaying } from "./now-playing";
import type { CurrentAction } from "./now-playing";
import { carriesEntry, DRAG_TYPE, QueuePanel } from "./queue-panel";
import type { RowAction, SurfaceKind } from "./queue-panel";
import { CorrectUsernameDialog, MovePopover, ReturnPopover, SingerDetails } from "./singer-surfaces";

/** Applies a queue command. Returns why it was refused, and otherwise saves it. */
export type RunQueue = (command: QueueCommand, focus?: readonly string[]) => string | undefined;

type Surface = { readonly entryId: string; readonly kind: SurfaceKind; readonly anchor: HTMLElement };

export function Dashboard({ snapshot, run, readiness, feedback, openAdd, addDraftCount, openDirectory, suppressSurfaces,
  holdingOpen, setHoldingOpen, importQueue }: {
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

  function actOnCurrent(command: CurrentAction, from: CurrentAction) {
    if (current) run({ type: command, entryId: current.id }, [`current-${from}`, "current-more", "add-singer"]);
  }

  function actOnRow(entry: QueueEntry, action: RowAction) {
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
    .filter(({ id }) => id !== without).map((entry) => singer(entry)?.username ?? "Unknown singer");

  function close(restore: boolean) {
    const anchor = surface?.anchor;
    setSurface(null);
    if (restore) anchor?.focus();
  }

  return <>
    <NowPlaying directory={directory} current={singer(current)} next={singer(next)} canSkipToBottom={active.length > 1}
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
      openAdd={openAdd} addDraftCount={addDraftCount} act={actOnRow} drop={drop} importQueue={importQueue}
      openSurface={(entry, kind, anchor) => setSurface({ entryId: entry.id, kind, anchor })} />

    {!suppressSurfaces && surface && target && targetSinger && <>
      {surface.kind === "details" && <SingerDetails key={target.id} anchor={surface.anchor} singer={targetSinger}
        place={place} onClose={close} openDirectory={() => { setSurface(null); openDirectory(targetSinger.id); }} />}
      {surface.kind === "move" && <MovePopover key={target.id} anchor={surface.anchor} username={targetSinger.username}
        // Moving the current singer promotes the next one, so positions describe the list after that.
        others={target === current ? waitingNames(next?.id) : waitingNames(target.id)}
        note={target === current ? `${singer(next)?.username ?? "The next singer"} becomes the current singer.` : undefined}
        current={place?.where === "waiting" ? place.position : undefined} onClose={close}
        onMove={(index) => {
          setSurface(null);
          run({ type: "reorder", entryId: target.id, index }, [`row:${target.id}`, "current-more"]);
        }} />}
      {surface.kind === "return" && <ReturnPopover key={target.id} anchor={surface.anchor} username={targetSinger.username}
        waiting={waitingNames()} hasCurrent={current !== undefined} onClose={close}
        onReturn={(index) => {
          setSurface(null);
          run({ type: "return", entryId: target.id, index }, [`row:${target.id}`, "current-more", "add-singer"]);
        }} />}
      {surface.kind === "correct" && <CorrectUsernameDialog key={target.id} singer={targetSinger} onClose={() => setSurface(null)}
        apply={(username) => run({ type: "correct-username", entryId: target.id, username })} />}
    </>}
  </>;
}
