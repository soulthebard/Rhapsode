import { useEffect, useReducer, useRef, useState } from "react";
import { readinessView, transitionTimer } from "./domain/readiness";
import type { Readiness, TimerCommand } from "./domain/readiness";

function beep(context: AudioContext) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const start = context.currentTime;
  oscillator.frequency.value = 680;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
  oscillator.connect(gain);
  gain.connect(context.destination);
  oscillator.start(start);
  oscillator.stop(start + 0.4);
  oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
}

type Reading = {
  owner: string;
  timer: Readiness;
  now: number;
  /** The length the present countdown started or last reset with. */
  countdown: number;
};
type ClockAction =
  | { type: "owner"; owner: string }
  | { type: "command"; command: TimerCommand; now: number; duration: number };

function readClock(reading: Reading, action: ClockAction): Reading {
  if (action.type === "owner") return { owner: action.owner, timer: { kind: "inactive" }, now: 0, countdown: 0 };
  return {
    ...reading,
    timer: transitionTimer(reading.timer, action.command, action.now, action.duration),
    now: action.now,
    countdown: action.command === "start" || action.command === "reset" ? action.duration : reading.countdown,
  };
}

const COMMAND_ANNOUNCEMENT: Partial<Record<TimerCommand, string>> = {
  start: "Readiness timer started.",
  pause: "Readiness timer paused.",
  resume: "Readiness timer resumed.",
  stop: "Readiness timer stopped.",
  reset: "Readiness timer reset.",
};

/**
 * The readiness countdown for one turn. It lives above the screens, so navigation
 * leaves it running. A new `owner` (another Now Playing entry, or a replaced
 * session) always starts inactive.
 */
export function useReadiness(owner: string, duration: number, hasCurrent: boolean) {
  const [reading, dispatch] = useReducer(readClock, { owner, timer: { kind: "inactive" }, now: 0, countdown: 0 });
  // Resetting during render means a stale countdown is never shown, even after Undo restores an earlier singer.
  if (reading.owner !== owner) dispatch({ type: "owner", owner });
  const timer: Readiness = reading.owner === owner ? reading.timer : { kind: "inactive" };
  const view = readinessView(timer, reading.now, duration, hasCurrent, reading.countdown || duration);

  const audio = useRef<AudioContext | null>(null);
  const alerted = useRef(false);
  const warned = useRef(false);
  const [soundFailed, setSoundFailed] = useState(false);
  const [announcement, setAnnouncement] = useState("");

  function unlockAudio() {
    try {
      audio.current ??= new AudioContext();
      void audio.current.resume().catch(() => setSoundFailed(true));
    } catch {
      setSoundFailed(true);
    }
  }

  function run(command: TimerCommand) {
    if (command === "start" || command === "resume") {
      setSoundFailed(false);
      unlockAudio();
    }
    if (command !== "pause" && command !== "resume") warned.current = false;
    setAnnouncement(COMMAND_ANNOUNCEMENT[command] ?? "");
    dispatch({ type: "command", command, now: Date.now(), duration });
  }

  useEffect(() => () => {
    if (audio.current) void audio.current.close().catch(() => undefined);
    audio.current = null;
  }, []);

  useEffect(() => {
    if (timer.kind !== "running") return;
    const refresh = () => dispatch({ type: "command", command: "tick", now: Date.now(), duration });
    const deadline = window.setTimeout(refresh, Math.max(0, timer.deadlineMs - Date.now()));
    const frame = window.setInterval(refresh, 250);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(deadline);
      window.clearInterval(frame);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, [timer, duration]);

  // A new turn starts quietly; the queue change that caused it has its own announcement.
  useEffect(() => {
    warned.current = false;
    setAnnouncement("");
  }, [owner]);

  useEffect(() => {
    if (view.phase === "warning" && !warned.current) {
      warned.current = true;
      setAnnouncement("Readiness time is nearly up.");
    }
    if (view.phase === "inactive" || view.phase === "unavailable") warned.current = false;
  }, [view.phase]);

  useEffect(() => {
    if (timer.kind !== "expired") {
      alerted.current = false;
      return;
    }
    if (alerted.current) return;
    alerted.current = true;
    setAnnouncement("");
    try {
      if (audio.current?.state === "running") beep(audio.current);
      else setSoundFailed(true);
    } catch {
      setSoundFailed(true);
    }
  }, [timer.kind]);

  return { view, run, soundFailed, announcement };
}

export type ReadinessControl = ReturnType<typeof useReadiness>;
