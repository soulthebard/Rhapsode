import { useRef, useState } from "react";
import type { DragEvent, ReactNode } from "react";
import { accessibleName } from "./domain/directory";
import type { QueueEntry, Singer, Snapshot } from "./domain/model";
import { FinalTurnBadge } from "./now-playing";
import { SingerName } from "./singer-surfaces";
import { useHoldingNavigation } from "./use-holding-navigation";
import { useHoldingFit } from "./use-layout-fit";
import { Icon } from "./ui/icons";
import { Menu } from "./ui/menu";
import type { MenuItem } from "./ui/menu";

export const DRAG_TYPE = "application/x-rhapsode-queue-entry";
const EDGE = 32;

export type RowAction =
  | { type: "reorder"; index: number }
  | { type: "hold" | "boot" | "mark-final" | "clear-final" };
export type SurfaceKind = "move" | "details" | "edit" | "return";

export function carriesEntry(event: DragEvent) {
  return event.dataTransfer.types.includes(DRAG_TYPE);
}

/** Pointer reordering. Keyboard and single-pointer users have the row menu instead. */
function Grip({ entry, singer, onEnd }: { entry: QueueEntry; singer: Singer; onEnd: () => void }) {
  return <span className="grip" draggable aria-hidden="true" title={`Drag ${accessibleName(singer)} to a queue position`}
    onDragStart={(event) => {
      event.dataTransfer.setData(DRAG_TYPE, entry.id);
      event.dataTransfer.effectAllowed = "move";
      const row = event.currentTarget.closest("li");
      if (row) event.dataTransfer.setDragImage(row, 16, 16);
    }}
    onDragEnd={onEnd}>
    <Icon name="grip" />
  </span>;
}

export function QueuePanel({
  snapshot, feedback, holdingOpen, setHoldingOpen, openAdd, addDraftCount, act, openSurface, drop, importQueue, clearQueue, clearUnavailable, resetCounts, resetUnavailable,
}: {
  snapshot: Snapshot;
  /** Offered only while the whole queue is empty. */
  importQueue: () => void;
  /** Asks to remove everyone from this session. The confirmation, and Undo, are the app's. */
  clearQueue: () => void;
  /** Why the queue cannot be cleared now, or false. */
  clearUnavailable: string | false;
  /** Asks to set the songs-performed count back to zero. The confirmation, and Undo, are the app's. */
  resetCounts: () => void;
  resetUnavailable: string | false;
  feedback: ReactNode;
  holdingOpen: boolean;
  setHoldingOpen: (open: boolean) => void;
  openAdd: () => void;
  addDraftCount: number;
  act: (entry: QueueEntry, action: RowAction) => void;
  openSurface: (entry: QueueEntry, kind: SurfaceKind, anchor: HTMLElement) => void;
  /** Places the dragged entry before `beforeId`, or at the end of the queue. */
  drop: (entryId: string, beforeId?: string) => void;
}) {
  const { active, held } = snapshot.session.queue;
  const { directory } = snapshot.durable;
  const singers = new Map(directory.map((singer) => [singer.id, singer]));
  const waiting = active.slice(1);
  const counted = snapshot.session.performedSongIds.length;
  /** `null` while nothing is over the list; otherwise the insertion point, where "" means the end. */
  const [insertion, setInsertion] = useState<string | null>(null);
  const queue = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const holding = useRef<HTMLElement>(null);
  const fit = useHoldingFit(scroll, holding);
  const navigation = useHoldingNavigation(queue, holding, () => setHoldingOpen(true));
  const clear = () => setInsertion(null);

  function insertionAt(event: DragEvent, index: number): string {
    const box = event.currentTarget.getBoundingClientRect();
    const after = event.clientY > box.top + box.height / 2;
    return (after ? waiting[index + 1] : waiting[index])?.id ?? "";
  }

  function hover(event: DragEvent, before: string) {
    if (!carriesEntry(event)) return;
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = "move";
    setInsertion(before);
  }

  function release(event: DragEvent, before: string) {
    const id = event.dataTransfer.getData(DRAG_TYPE);
    clear();
    if (!id) return;
    event.preventDefault();
    event.stopPropagation();
    drop(id, before || undefined);
  }

  /** Keeps moving the list while a drag rests near its top or bottom edge. */
  function autoScroll(event: DragEvent<HTMLElement>) {
    if (!carriesEntry(event)) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (event.clientY < box.top + EDGE) event.currentTarget.scrollTop -= 12;
    else if (event.clientY > box.bottom - EDGE) event.currentTarget.scrollTop += 12;
  }

  const common = (entry: QueueEntry): MenuItem[] => [
    { label: entry.finalTurn ? "Cancel removal after turn" : "Remove after turn", icon: "user-x",
      onSelect: () => act(entry, { type: entry.finalTurn ? "clear-final" : "mark-final" }) },
    { label: "View singer details", onSelect: (trigger) => openSurface(entry, "details", trigger) },
    { label: "Edit singer…", icon: "pencil", onSelect: (trigger) => openSurface(entry, "edit", trigger) },
    "separator",
    { label: "Boot from session", icon: "user-x", danger: true, onSelect: () => act(entry, { type: "boot" }) },
  ];

  return <section ref={queue} id="queue" className={`queue${fit.shared ? " queue--shared" : ""}`}
    aria-labelledby="queue-heading" tabIndex={-1}>
    <div className="queue__header">
      <div className="queue__bar">
        <h2 id="queue-heading">Queue <span className="count">{waiting.length} waiting</span></h2>
        {/* Always mounted, so changes are announced. An empty message takes no height. */}
        <div className="queue__status" role="status">{feedback}</div>
        {(held.length > 0 || navigation.atHolding) && <button type="button" className="button button--quiet queue__jump"
          title={navigation.atHolding ? "Return to the waiting list" : `Go to Holding, ${held.length} on hold`}
          onClick={navigation.atHolding ? navigation.backToQueue : navigation.goToHolding}>
          {navigation.atHolding ? "Back to queue" : `Holding (${held.length})`}
        </button>}
        <button type="button" className="button queue__add" data-focus="add-singer" onClick={openAdd}>
          <Icon name="user-plus" />Add singer{addDraftCount > 0 && <span className="count">{addDraftCount} unfinished</span>}
        </button>
        <Menu label="Queue options" className="button button--quiet button--icon queue__more" focusId="queue-options" items={[
          { label: "Clear queue…", danger: true, onSelect: clearQueue, unavailable: clearUnavailable,
            note: "Removes Now Playing, everyone waiting and everyone on hold. Performance counts are kept." },
          { label: "Reset performance counts…", onSelect: resetCounts, unavailable: resetUnavailable,
            note: `${counted} ${counted === 1 ? "song" : "songs"} performed this session. Sets the count to zero and leaves the queue as it is.` },
        ]}><Icon name="ellipsis" /></Menu>
      </div>
    </div>
    <div ref={scroll} className="queue__scroll">
      <div className="queue__waiting" onDragOver={autoScroll}
        onDragLeave={(event) => {
          if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) clear();
        }}>
        {waiting.length === 0 && <p className="queue__empty">
          {active.length > 0 ? "No one is waiting after the current singer." :
            held.length > 0 ? "No one is in the rotation. Return a held singer or add one." :
            "The queue is empty. Add a singer to begin."}
          {active.length === 0 && held.length === 0 && <button type="button" className="link-button queue__import"
            data-focus="import-queue" onClick={importQueue}>Import an existing Discord queue</button>}
        </p>}
        <ol className="rows" aria-label="Waiting singers">
          {waiting.map((entry, index) => {
            const singer = singers.get(entry.singerId);
            if (!singer) return null;
            const position = index + 1;
            return <li key={entry.id} data-entry={entry.id} className={[
              "row", index === 0 ? "row--next" : "", insertion === entry.id ? "row--insert-before" : "",
            ].join(" ")}
              onDragOver={(event) => hover(event, insertionAt(event, index))}
              onDrop={(event) => release(event, insertionAt(event, index))}>
              <Grip entry={entry} singer={singer} onEnd={clear} />
              <span className="row__position">{position}<span className="visually-hidden">{position === 1 ? ", next in line" : ""}</span></span>
              <span className="row__name"><SingerName singer={singer} directory={directory} />{entry.finalTurn && <FinalTurnBadge />}</span>
              <Menu label={`Actions for ${accessibleName(singer)}`} focusId={`row:${entry.id}`} items={[
                { label: "Move to front", onSelect: () => act(entry, { type: "reorder", index: 1 }),
                  unavailable: position === 1 && "Already next in line." },
                { label: "Move to bottom", onSelect: () => act(entry, { type: "reorder", index: active.length - 1 }),
                  unavailable: position === waiting.length && "Already at the bottom." },
                { label: "Move to position…", onSelect: (trigger) => openSurface(entry, "move", trigger),
                  unavailable: waiting.length < 2 && "This is the only waiting singer." },
                { label: "Make now playing", onSelect: () => act(entry, { type: "reorder", index: 0 }) },
                "separator",
                { label: "Hold", icon: "pause-circle", onSelect: () => act(entry, { type: "hold" }) },
                ...common(entry),
              ]}>
                <Icon name="ellipsis" />
              </Menu>
            </li>;
          })}
        </ol>
        {(active.length > 0 || held.length > 0) &&
          <div className={`queue__end${insertion === "" ? " queue__end--insert" : ""}`}
            onDragOver={(event) => hover(event, "")} onDrop={(event) => release(event, "")}>
            <span>Drop here for the bottom of the queue</span>
          </div>}
      </div>

      <section ref={holding} id="holding" className="holding" aria-labelledby="holding-heading" tabIndex={-1}>
        <h3 id="holding-heading" className="holding__heading">
          <button type="button" className="holding__toggle" aria-expanded={holdingOpen} aria-controls="holding-body"
            onClick={() => setHoldingOpen(!holdingOpen)}>
            <Icon name={holdingOpen ? "chevron-down" : "chevron-right"} />Holding <span className="count">{held.length}</span>
          </button>
        </h3>
        <div id="holding-body" className="holding__body" hidden={!holdingOpen}
          style={fit.bodyHeight === undefined ? undefined : { maxHeight: fit.bodyHeight }}>
          {held.length === 0 ? <p className="holding__empty">No one is on hold.</p> :
            <ul className="rows" aria-label="Held singers">
              {held.map((entry) => {
                const singer = singers.get(entry.singerId);
                if (!singer) return null;
                return <li key={entry.id} className="row row--held">
                  <Grip entry={entry} singer={singer} onEnd={clear} />
                  <span className="row__name"><SingerName singer={singer} directory={directory} />{entry.finalTurn && <FinalTurnBadge />}</span>
                  <button type="button" className="button button--compact" data-focus={`held:${entry.id}`}
                    aria-haspopup="dialog" aria-label={`Return ${accessibleName(singer)}`}
                    onClick={(event) => openSurface(entry, "return", event.currentTarget)}>Return</button>
                  <Menu label={`Actions for held singer ${accessibleName(singer)}`} items={common(entry)}>
                    <Icon name="ellipsis" />
                  </Menu>
                </li>;
              })}
            </ul>}
        </div>
      </section>
    </div>
  </section>;
}
