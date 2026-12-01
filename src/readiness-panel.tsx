import type { ReadinessPhase } from "./domain/readiness";
import type { ReadinessControl } from "./use-readiness";
import { Icon } from "./ui/icons";
import type { IconName } from "./ui/icons";

const PHASE_ICON: Partial<Record<ReadinessPhase, IconName>> = { paused: "pause", warning: "warning", expired: "danger" };

/** The timer inside Now Playing. State is announced separately, never each second. */
export function ReadinessPanel({ control }: { control: ReadinessControl }) {
  const { view, run, soundFailed } = control;
  const icon = PHASE_ICON[view.phase];
  return <div className={`readiness readiness--${view.phase}`} role="group" aria-label="Readiness timer">
    <div className="readiness__reading">
      <span className="readiness__time" role="timer" aria-label="Readiness time remaining">{view.display}</span>
      <span className="readiness__status">
        <span className="readiness__state">
          {icon && <Icon name={icon} />}{view.label}
          {view.phase === "unavailable" && <span className="visually-hidden">: starts once someone is Now Playing</span>}
        </span>
        {view.phase === "expired" && soundFailed && <span className="readiness__note">Sound did not play</span>}
      </span>
    </div>
    <div className="readiness__bar" aria-hidden="true">
      <div className="readiness__fill" style={{ width: `${view.fraction * 100}%` }} />
    </div>
    <div className="readiness__controls">
      <button type="button" className="button readiness__main" data-focus="timer-main" disabled={!view.main.enabled}
        onClick={() => run(view.main.command)}>
        <Icon name={view.main.command === "pause" ? "pause" : "play"} />{view.main.label}
      </button>
      <button type="button" className="button button--icon button--square" aria-label="Stop timer" title="Stop timer"
        disabled={!view.canStop} onClick={() => run("stop")}><Icon name="stop" /></button>
      <button type="button" className="button button--icon button--square" aria-label="Reset to full duration"
        title="Reset to full duration" disabled={!view.canReset} onClick={() => run("reset")}><Icon name="reset" /></button>
    </div>
  </div>;
}

/** Spoken timer changes. This stays mounted on every screen. */
export function ReadinessAnnouncer({ control }: { control: ReadinessControl }) {
  return <div className="visually-hidden">
    <p role="status">{control.announcement}</p>
    <p role="alert">{control.view.phase === "expired" ? "Readiness time expired." : ""}</p>
  </div>;
}
