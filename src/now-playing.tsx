import type { DragEvent, ReactNode } from "react";
import type { Singer } from "./domain/model";
import { SingerName } from "./singer-surfaces";
import { Icon } from "./ui/icons";
import { Menu } from "./ui/menu";

export type CurrentAction = "skip" | "hold" | "boot";

/** The current turn: identity, the actions that apply to it, readiness, and who is next. */
export function NowPlaying({ directory, current, next, canSkipToBottom, act, openSurface, readiness, dropProps }: {
  directory: readonly Singer[];
  current: Singer | undefined;
  next: Singer | undefined;
  canSkipToBottom: boolean;
  /** `choice` says where a skipped singer goes; Skip itself means the bottom of the queue. */
  act: (command: CurrentAction, from: CurrentAction) => void;
  openSurface: (kind: "move" | "details" | "correct", anchor: HTMLElement) => void;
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
      </p>
      <div className="now-playing__actions" role="group" aria-label="Current singer actions">
        <Menu label={current ? `Skip ${current.username}` : "Skip"} className="button" focusId="current-skip" disabled={!current}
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
          aria-label={current ? `Hold ${current.username}` : undefined} onClick={() => act("hold", "hold")}>
          <Icon name="pause-circle" />Hold
        </button>
        <button type="button" className="button button--danger-text" data-focus="current-boot" disabled={!current}
          aria-label={current ? `Boot ${current.username} from this session` : undefined} onClick={() => act("boot", "boot")}>
          <Icon name="user-x" />Boot
        </button>
        <Menu label={current ? `More actions for ${current.username}` : "More actions"} focusId="current-more" disabled={!current}
          items={[
            { label: "Move into the waiting list…", onSelect: (trigger) => openSurface("move", trigger),
              unavailable: !canSkipToBottom && "No one else is waiting." },
            { label: "View singer details", onSelect: (trigger) => openSurface("details", trigger) },
            { label: "Correct username…", icon: "pencil", onSelect: (trigger) => openSurface("correct", trigger) },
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
