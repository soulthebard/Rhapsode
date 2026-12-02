/**
 * One wheel: its pool, its history, and the spin that is playing. The dashboard's wheel and the public wheel are both
 * this hook, with their own state. All drawing happens in the handlers below, before any animation starts, and the
 * animation only plays out the decided result; nothing that redraws, resizes, or enters fullscreen can draw again.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Catalog } from "../domain/catalog";
import type { Song } from "../domain/model";
import type { RandomInt, SpinPlan, WheelHistory, WheelPool } from "../domain/wheel";
import {
  addResult, DEFAULT_POOL, drawDistinct, drawIndex, eligibleSongs, EMPTY_HISTORY, openBatch, PICK_COUNT,
  planSpin, platformRandom, restingRotation, restoreOrder, rotationAt, shuffle, withoutDrawn,
} from "../domain/wheel";
import { scheduleTicks } from "../domain/wheel-ticks";
import { useTick } from "./use-tick";
import { createWheelSound, readMuted, rememberMuted } from "./wheel-sound";
import type { WheelTick } from "./wheel-sound";
import type { WheelSound } from "./wheel-sound";

/** One spin of a draw that is playing now. */
interface Run {
  readonly key: number;
  readonly kind: "spin" | "pick";
  /** The entries when the draw began. */
  readonly all: readonly Song[];
  /** The songs this draw will produce, decided before the first spin starts. */
  readonly winners: readonly Song[];
  readonly step: number;
  /** What is on the wheel for this spin: during Pick 3, the songs already drawn have left it. */
  readonly shown: readonly Song[];
  readonly plan: SpinPlan;
  readonly reduced: boolean;
}

const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Wheel {
  readonly pool: WheelPool;
  /** Every eligible song, in the wheel's order. */
  readonly entries: readonly Song[];
  /** The songs on the disc right now. */
  readonly shown: readonly Song[];
  readonly history: WheelHistory;
  readonly busy: boolean;
  /** Which spin of a Pick 3 is playing, from 1, and how many there are. */
  readonly progress: { readonly kind: "spin" | "pick"; readonly index: number; readonly of: number } | null;
  /** The song the pointer rests on after the last draw, until the next one begins. */
  readonly landedId: string | undefined;
  /** Counts completed spins, so a view can react to each one. */
  readonly landings: number;
  readonly status: string;
  /** Whole seconds left in a reduced-motion spin, which shows no rotation. */
  readonly secondsLeft: number | null;
  readonly muted: boolean;
  readonly soundNote: string;
  readonly canSpin: boolean;
  readonly canPick: boolean;
  readonly attachDisc: (element: SVGGElement | null) => void;
  readonly spin: () => void;
  readonly pick: () => void;
  readonly shuffle: () => void;
  readonly restoreOrder: () => void;
  /** Applies a change to the pool. It is ignored while a draw is playing. */
  readonly change: (update: (pool: WheelPool) => WheelPool) => void;
  readonly setMuted: (muted: boolean) => void;
  /** Which tick sounds, and how to change it. A change applies from the next spin. */
  readonly tick: WheelTick;
  readonly setTick: (tick: WheelTick) => void;
  /** Plays a short run of the given tick. It does nothing while a spin is playing or the wheel is muted. */
  readonly audition: (tick: WheelTick) => void;
  /** Back to the default songs, the original order, and no results. The sound setting stays. */
  readonly reset: () => void;
  /** Ends any draw and forgets the results. The pool and the order stay. */
  readonly close: () => void;
}

export function useWheel({ catalog, performed, random = platformRandom, initialPool = DEFAULT_POOL }: {
  catalog: Catalog;
  performed?: readonly string[];
  /** For tests. The default is the platform's cryptographic generator. */
  random?: RandomInt;
  /** The songs on the wheel when it first opens, such as the selection in a link. */
  initialPool?: WheelPool;
}): Wheel {
  const [pool, setPool] = useState<WheelPool>(initialPool);
  const [history, setHistory] = useState<WheelHistory>(EMPTY_HISTORY);
  const [run, setRun] = useState<Run | null>(null);
  const [landedId, setLandedId] = useState<string | undefined>(undefined);
  const [landings, setLandings] = useState(0);
  const [status, setStatus] = useState("");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [muted, setMutedState] = useState(readMuted);
  const [soundNote, setSoundNote] = useState("");

  const rotation = useRef(0);
  const disc = useRef<SVGGElement | null>(null);
  const sound = useRef<WheelSound | null>(null);
  const counter = useRef(0);
  const mutedNow = useRef(muted);
  mutedNow.current = muted;
  const { tick, choose } = useTick();
  const tickNow = useRef(tick);
  tickNow.current = tick;
  const finishRef = useRef<(finished: Run) => void>(() => undefined);

  const entries = useMemo(() => eligibleSongs(catalog, pool, performed), [catalog, pool, performed]);
  const shown = run ? run.shown : entries;

  const apply = useCallback((degrees: number) => {
    rotation.current = degrees;
    disc.current?.setAttribute("transform", `rotate(${degrees})`);
  }, []);

  const attachDisc = useCallback((element: SVGGElement | null) => {
    disc.current = element;
    element?.setAttribute("transform", `rotate(${rotation.current})`);
  }, []);

  const makeRun = (kind: Run["kind"], all: readonly Song[], winners: readonly Song[], step: number, from: number): Run => {
    const shownNow = withoutDrawn(all, winners.slice(0, step).map(({ id }) => id));
    const winnerId = (winners[step] as Song).id;
    const index = shownNow.findIndex(({ id }) => id === winnerId);
    return {
      key: (counter.current += 1), kind, all, winners, step, shown: shownNow,
      plan: planSpin(shownNow.length, from, index, random), reduced: prefersReducedMotion(),
    };
  };

  function ensureSound() {
    if (!sound.current) sound.current = createWheelSound(() => setSoundNote("Sound is not available, so the wheel is silent."));
    return sound.current;
  }

  function begin(kind: Run["kind"]) {
    if (run || entries.length < (kind === "pick" ? PICK_COUNT : 1)) return;
    // The only place a draw is made. The animation plays out what is decided here.
    const winners = kind === "pick" ? drawDistinct(entries, PICK_COUNT, random) : [entries[drawIndex(entries.length, random)] as Song];
    ensureSound().unlock();
    // A tick being auditioned never plays into a spin.
    sound.current?.stopAudition();
    apply(rotation.current % 360);
    setHistory((previous) => openBatch(previous, kind));
    setLandedId(undefined);
    setStatus(kind === "pick" ? "Spinning for three songs. The first result is in 3 seconds." : "Spinning. The result is in 3 seconds.");
    setRun(makeRun(kind, entries, winners, 0, rotation.current));
  }

  finishRef.current = (finished) => {
    const winner = finished.winners[finished.step] as Song;
    setHistory((previous) => addResult(previous, winner.id));
    setLandings((count) => count + 1);
    if (!mutedNow.current) sound.current?.cue();
    if (finished.step + 1 < finished.winners.length) {
      setStatus(`Spin ${finished.step + 1} of ${finished.winners.length}: ${winner.title}. Spinning again.`);
      setRun(makeRun(finished.kind, finished.all, finished.winners, finished.step + 1, finished.plan.to));
      return;
    }
    if (finished.kind === "pick") {
      // The full wheel comes back, with the last song still under the pointer.
      const index = finished.all.findIndex(({ id }) => id === winner.id);
      apply(restingRotation(finished.all.length, index, finished.plan.offset));
      setStatus(`Pick 3 complete: ${finished.winners.map(({ title }) => title).join(", ")}.`);
    } else {
      setStatus(`Result: ${winner.title}.`);
    }
    setLandedId(winner.id);
    setRun(null);
  };

  // Plays one spin. A spin always ends at the same moment, whatever is drawn on screen.
  useEffect(() => {
    if (!run) return;
    const { plan, reduced } = run;
    const started = performance.now();
    let frame = 0;
    let ticker = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.cancelAnimationFrame(frame);
      apply(plan.to);
      finishRef.current(run);
    };

    const timer = window.setTimeout(finish, plan.durationMs);
    let stopTicks: () => void = () => undefined;
    if (reduced) {
      // No rotation: the wheel holds still and the seconds count down, then the result appears.
      setSecondsLeft(Math.round(plan.durationMs / 1000));
      ticker = window.setInterval(() => setSecondsLeft((left) => Math.max(1, (left ?? 1) - 1)), 1000);
    } else {
      // The ticks are the boundaries the disc will pass, worked out from this spin's own plan and handed to the audio clock.
      stopTicks = sound.current?.playSpin(scheduleTicks(plan, run.shown.length).ticks, () => mutedNow.current, tickNow.current) ?? stopTicks;
      const tick = () => {
        apply(rotationAt(plan, Math.min(performance.now() - started, plan.durationMs)));
        frame = window.requestAnimationFrame(tick);
      };
      tick();
    }
    return () => {
      done = true;
      stopTicks();
      window.clearTimeout(timer);
      window.clearInterval(ticker);
      window.cancelAnimationFrame(frame);
      setSecondsLeft(null);
    };
  }, [run, apply]);

  useEffect(() => () => {
    sound.current?.dispose();
    sound.current = null;
  }, []);

  const idle = run === null;
  return {
    pool, entries, shown, history, busy: !idle,
    progress: run ? { kind: run.kind, index: run.step + 1, of: run.winners.length } : null,
    landedId, landings, status, secondsLeft, muted, soundNote,
    canSpin: idle && entries.length >= 1,
    canPick: idle && entries.length >= PICK_COUNT,
    attachDisc,
    spin: () => begin("spin"),
    pick: () => begin("pick"),
    shuffle: () => { if (idle) setPool((previous) => shuffle(catalog, previous, random)); },
    restoreOrder: () => { if (idle) setPool((previous) => restoreOrder(previous)); },
    change: (update) => { if (idle) setPool((previous) => update(previous)); },
    tick,
    setTick: (next) => setSoundNote(choose(next) ? "" : "This browser could not remember the tick sound."),
    audition: (choice) => { if (idle && !mutedNow.current) ensureSound().audition(choice); },
    setMuted: (next) => {
      if (next) sound.current?.stopAudition();
      setMutedState(next);
      setSoundNote(rememberMuted(next) ? "" : "This browser could not remember the sound setting.");
    },
    reset: () => {
      sound.current?.stopAudition();
      setRun(null);
      setPool(DEFAULT_POOL);
      setHistory(EMPTY_HISTORY);
      setLandedId(undefined);
      setStatus("");
      apply(0);
    },
    close: () => {
      sound.current?.stopAudition();
      setRun(null);
      setHistory(EMPTY_HISTORY);
      setLandedId(undefined);
      setStatus("");
    },
  };
}
