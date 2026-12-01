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

export function parseReadinessDuration(seconds: number): number | undefined {
  return Number.isInteger(seconds) && seconds >= 1 && seconds <= 3600 ? seconds * 1000 : undefined;
}

export function readinessOwner(entry?: { id: string; singerId: string }): string {
  return entry ? JSON.stringify([entry.id, entry.singerId]) : "";
}
