import type { DragEvent, ReactNode } from "react";
import { accessibleName } from "./domain/directory";
import type { Singer } from "./domain/model";
import { SingerName } from "./singer-surfaces";
import { Icon } from "./ui/icons";
import { Menu } from "./ui/menu";

export type CurrentAction = "skip" | "hold" | "boot" | "mark-final" | "clear-final";

/** A compact marker that the singer leaves the session after their turn. It has text, so color is not the only cue. */
export function FinalTurnBadge() {
  return <span className="badge badge--final" title="Removed from the session after this turn">Final turn</span>;
}

/** The current turn: identity, the actions that apply to it, readiness, and who is next. */
export function NowPlaying({ directory, current, next, finalTurn, canSkipToBottom, act, openSurface, readiness, dropProps }: {
  finalTurn: boolean;
  directory: readonly Singer[];
  current: Singer | undefined;
  next: Singer | undefined;
  canSkipToBottom: boolean;
  /** `choice` says where a skipped singer goes; Skip itself means the bottom of the queue. */
  act: (command: CurrentAction, from: CurrentAction | "more") => void;
  openSurface: (kind: "move" | "details" | "edit", anchor: HTMLElement) => void;
  readiness: ReactNode;
  dropProps: { onDragOver: (event: DragEvent) => void; onDrop: (event: DragEvent) => void };
}) {
  return <section id="now-playing" className="now-playing" aria-labelledby="now-playing-heading" tabIndex={-1}
    data-focus="now-playing" {...dropProps}>
    <div className="now-playing__layout">
    <div className="now-playing__singer">
      <h2 id="now-playing-heading" className="eyebrow">Now playing</h2>
      <p className={current ? "now-playing__name" : "now-playing__name now-playing__name--empty"}>
        {current ? <SingerName singer={current} directory={directory} /> : "No current singer"}
        {current && finalTurn && <FinalTurnBadge />}
      </p>
      <div className="now-playing__actions" role="group" aria-label="Current singer actions">
        <Menu label={current ? `Skip ${accessibleName(current)}` : "Skip"} className="button" focusId="current-skip" disabled={!current}
          items={[
            { label: "Move to bottom", icon: "skip-forward", onSelect: () => act("skip", "skip"),
              unavailable: !canSkipToBottom && "No one else is waiting." },
            { label: "Move to holding", icon: "pause-circle", onSelect: () => act("hold", "skip") },
            "separator",
            { label: "Remove from session", icon: "user-x", danger: true, onSelect: () => act("boot", "skip") },
          ]}>
          <Icon name="skip-forward" />Skip<Icon name="chevron-down" />
        </Menu>
        <button type="button" className="button" data-focus="current-hold" disabled={!current}
          aria-label={current ? `Hold ${accessibleName(current)}` : undefined} onClick={() => act("hold", "hold")}>
          <Icon name="pause-circle" />Hold
        </button>
        <button type="button" className="button button--danger-text" data-focus="current-boot" disabled={!current}
          aria-label={current ? `Boot ${accessibleName(current)} from this session` : undefined} onClick={() => act("boot", "boot")}>
          <Icon name="user-x" />Boot
        </button>
        <Menu label={current ? `More actions for ${accessibleName(current)}` : "More actions"} focusId="current-more" disabled={!current}
          items={[
            { label: "Move into the waiting list…", onSelect: (trigger) => openSurface("move", trigger),
              unavailable: !canSkipToBottom && "No one else is waiting." },
            { label: finalTurn ? "Cancel removal after turn" : "Remove after turn", icon: "user-x",
              onSelect: () => act(finalTurn ? "clear-final" : "mark-final", "more") },
            { label: "View singer details", onSelect: (trigger) => openSurface("details", trigger) },
            { label: "Edit singer…", icon: "pencil", onSelect: (trigger) => openSurface("edit", trigger) },
          ]}>
          <Icon name="ellipsis" />
        </Menu>
      </div>
    </div>
    <p className="now-playing__next">
      <span className="eyebrow">Next in line</span>{" "}
      {next ? <span className="now-playing__next-name"><SingerName singer={next} directory={directory} /></span> :
        <span className="muted">No waiting singer</span>}
    </p>
    {readiness}
    </div>
  </section>;
}
