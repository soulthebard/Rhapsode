export type Readiness =
  | { kind: "inactive" }
  | { kind: "running"; deadlineMs: number }
  | { kind: "paused"; remainingMs: number }
  | { kind: "expired" };

export type TimerCommand = "start" | "tick" | "pause" | "resume" | "stop" | "reset";

export function remainingTime(timer: Readiness, nowMs: number, durationMs: number): number {
  switch (timer.kind) {
    case "running": return Math.max(0, timer.deadlineMs - nowMs);
    case "paused": return timer.remainingMs;
    case "inactive": return durationMs;
    case "expired": return 0;
  }
}

export function transitionTimer(timer: Readiness, command: TimerCommand, nowMs: number, durationMs: number): Readiness {
  const remaining = remainingTime(timer, nowMs, durationMs);
  switch (command) {
    case "start":
      return timer.kind === "inactive" || timer.kind === "expired" ?
        { kind: "running", deadlineMs: nowMs + durationMs } : timer;
    case "tick":
      return timer.kind === "running" && remaining === 0 ? { kind: "expired" } : timer;
    case "pause":
      return timer.kind === "running" ? (remaining ? { kind: "paused", remainingMs: remaining } : { kind: "expired" }) : timer;
    case "resume":
      return timer.kind === "paused" ? { kind: "running", deadlineMs: nowMs + remaining } : timer;
    case "stop":
      return { kind: "inactive" };
    case "reset":
      if (timer.kind === "running") return { kind: "running", deadlineMs: nowMs + durationMs };
      if (timer.kind === "paused") return { kind: "paused", remainingMs: durationMs };
      return { kind: "inactive" };
  }
}

/** The running countdown shows its warning for this long before it expires. */
export const WARNING_MS = 15_000;

export type ReadinessPhase = "unavailable" | "inactive" | "running" | "warning" | "paused" | "expired";

const PHASE_LABEL: Record<ReadinessPhase, string> = {
  // Now Playing already says there is no current singer, so the timer says only what that means for it.
  unavailable: "Unavailable",
  inactive: "Inactive",
  running: "Running",
  warning: "Time nearly up",
  paused: "Paused",
  expired: "Readiness expired",
};

export function formatCountdown(milliseconds: number): string {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

/**
 * What the timer shows and which controls apply. It reads the timer and never
 * changes it. `countdownMs` is the length the present countdown started with,
 * which differs from `durationMs` when the saved duration changed mid-countdown.
 */
export function readinessView(
  timer: Readiness, nowMs: number, durationMs: number, hasCurrent: boolean, countdownMs = durationMs,
) {
  const remaining = remainingTime(timer, nowMs, durationMs);
  const phase: ReadinessPhase = !hasCurrent ? "unavailable" :
    timer.kind === "running" && remaining <= WARNING_MS ? "warning" : timer.kind;
  const main: { label: string; command: TimerCommand } =
    phase === "running" || phase === "warning" ? { label: "Pause", command: "pause" } :
    phase === "paused" ? { label: "Resume", command: "resume" } : { label: "Start timer", command: "start" };
  const counting = phase === "running" || phase === "warning" || phase === "paused";
  return {
    phase,
    label: PHASE_LABEL[phase],
    display: formatCountdown(remaining),
    /** Share of this countdown still left. The bar is empty unless counting down. */
    fraction: counting ? Math.min(1, remaining / countdownMs) : 0,
    main: { ...main, enabled: hasCurrent },
    canStop: counting || phase === "expired",
    canReset: counting || phase === "expired",
  };
}

export type ReadinessView = ReturnType<typeof readinessView>;

export function parseReadinessDuration(seconds: number): number | undefined {
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600 ? seconds * 1000 : undefined;
}

export function readinessOwner(entry?: { id: string; singerId: string }): string {
  return entry ? JSON.stringify([entry.id, entry.singerId]) : "";
}
