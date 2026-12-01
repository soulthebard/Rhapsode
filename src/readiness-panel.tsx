import { useEffect, useReducer, useRef, useState } from "react";
import { remainingTime, transitionTimer } from "./domain/readiness";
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

type Reading = { timer: Readiness; now: number };
type ClockAction = { command: TimerCommand; now: number; duration: number };

function readClock({ timer }: Reading, { command, now, duration }: ClockAction): Reading {
  return { timer: transitionTimer(timer, command, now, duration), now };
}

export function ReadinessPanel({ current, duration, saveDuration }: {
  current: string | undefined; duration: number; saveDuration: (seconds: number) => void;
}) {
  const [{ timer, now }, dispatch] = useReducer(readClock, {
    timer: { kind: "inactive" }, now: 0,
  });
  const audio = useRef<AudioContext | null>(null);
  const alerted = useRef(false);
  const [soundFailed, setSoundFailed] = useState(false);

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
    dispatch({ command, now: Date.now(), duration });
  }

  useEffect(() => () => {
    if (audio.current) void audio.current.close().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (timer.kind !== "running") return;
    const refresh = () => dispatch({ command: "tick", now: Date.now(), duration });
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

  useEffect(() => {
    if (timer.kind !== "expired") {
      alerted.current = false;
      return;
    }
    if (alerted.current) return;
    alerted.current = true;
    try {
      if (audio.current?.state === "running") beep(audio.current);
      else setSoundFailed(true);
    } catch {
      setSoundFailed(true);
    }
  }, [timer.kind]);

  const seconds = Math.ceil(remainingTime(timer, now, duration) / 1000);
  const display = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return <section aria-labelledby="readiness-heading" className="readiness">
    <h2 id="readiness-heading">Readiness timer</h2>
    <p>{current ? `Now Playing · ${current}` : "Add a current singer to start the timer."}</p>
    <div className="actions timer-controls">
      <strong role="timer" aria-label="Time remaining">{display}</strong>
      <button type="button" disabled={!current || timer.kind === "running" || timer.kind === "paused"}
        onClick={() => run("start")}>Start</button>
      {timer.kind === "paused" ?
        <button type="button" onClick={() => run("resume")}>Resume</button> :
        <button type="button" disabled={timer.kind !== "running"} onClick={() => run("pause")}>Pause</button>}
      <button type="button" disabled={timer.kind === "inactive"} onClick={() => run("stop")}>Stop</button>
      <button type="button" disabled={timer.kind === "inactive"} onClick={() => run("reset")}>Reset</button>
    </div>
    <p role="status">{timer.kind === "expired" ?
      `Time expired.${soundFailed ? " The sound alert could not play." : ""}` :
      timer.kind === "paused" ? "Paused." : ""}</p>
    <details>
      <summary>Timer settings</summary>
      <form onSubmit={(event) => {
        event.preventDefault();
        saveDuration(Number(new FormData(event.currentTarget).get("seconds")));
      }}>
        <label>Duration in seconds <input key={duration} name="seconds" type="number" min="1" max="3600" step="1" required defaultValue={duration / 1000} /></label>
        <div><button type="submit">Save duration</button></div>
      </form>
    </details>
  </section>;
}
