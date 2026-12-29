/**
 * One wheel: its pool, its history, and the draw that is playing. The dashboard's wheel and the public wheel are both
 * this hook, with their own state. All drawing happens in the handlers below, before any animation starts, and the
 * animation only plays out the decided result; nothing that redraws, resizes, or enters fullscreen can draw again.
 *
 * A Spin turns the disc for exactly three seconds. Pick 3 leaves the disc where it is, with every eligible song still on it,
 * and throws three darts at the segments of the three songs drawn. Both are kept apart here: the draw is made once, the
 * landing geometry comes from `wheel-darts`, and the timeline below only reveals what was decided.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Catalog } from "../domain/catalog";
import { DEFAULT_WHEEL_SKIP, type Song, type WheelSkip } from "../domain/model";
import type { ExcludedSong, RandomInt, SpinPlan, WheelHistory, WheelPool } from "../domain/wheel";
import {
  addResult, DEFAULT_POOL, drawDistinct, drawIndex, eligibleSongs, EMPTY_HISTORY, excludedSongs, openBatch, PICK_COUNT,
  planSpin, platformRandom, restoreOrder, rotationAt, shuffle,
} from "../domain/wheel";
import type { Landing, PickMotion, PickMotionChoice, PickProfile, PickSpeed } from "../domain/wheel-darts";
import { pickProfile, planLandings, resolvePickMotion } from "../domain/wheel-darts";
import { scheduleTicks } from "../domain/wheel-ticks";
import { pickMotionChoice, pickSpeedChoice } from "./pick-prefs";
import { useTick } from "./use-tick";
import { createWheelSound, readMuted, rememberMuted } from "./wheel-sound";
import type { WheelSound, WheelTick } from "./wheel-sound";

/** The Spin that is playing now. */
interface Run {
  readonly key: number;
  /** The entries when the spin began. */
  readonly all: readonly Song[];
  /** The song this spin will produce, decided before it starts. */
  readonly winner: Song;
  readonly plan: SpinPlan;
  readonly reduced: boolean;
}

/**
 * The darts of the latest Pick 3: what was drawn, where each lands, and how far the sequence has got. It stays after the
 * sequence ends, so the darts and markers stay on the wheel until something makes them stale.
 */
export interface DartScene {
  readonly key: number;
  readonly winners: readonly Song[];
  readonly landings: readonly Landing[];
  readonly profile: PickProfile;
  readonly motion: PickMotion;
  /** `performance.now()` when the draw was made. Every moment of the sequence is counted from it. */
  readonly startedAt: number;
  readonly playing: boolean;
  /** How many darts have landed, and so how many results and numbered markers are shown. */
  readonly landed: number;
}

const prefersReducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface Wheel {
  readonly pool: WheelPool;
  /** Every eligible song, in the wheel's order. The disc always shows all of them. */
  readonly entries: readonly Song[];
  /** Every song that is not on the wheel, with the reasons. */
  readonly excluded: readonly ExcludedSong[];
  readonly history: WheelHistory;
  readonly busy: boolean;
  /** Which draw is playing, and for Pick 3 how many darts have landed. */
  readonly progress: { readonly kind: "spin" | "pick"; readonly landed: number; readonly of: number } | null;
  /** The songs whose segments are outlined: the last spin's winner, or the darts that have landed. */
  readonly landedIds: readonly string[];
  /** The darts of the latest Pick 3, while they are on the wheel. */
  readonly darts: DartScene | null;
  /** Counts landings, so a view can react to each one. */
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
  /** How fast and how far Pick 3 moves, and how to change it. A change applies from the next Pick 3. */
  readonly pickSpeed: PickSpeed;
  readonly setPickSpeed: (speed: PickSpeed) => void;
  readonly pickMotion: PickMotionChoice;
  readonly setPickMotion: (motion: PickMotionChoice) => void;
  /** Plays a short run of the given tick. It does nothing while a spin is playing or the wheel is muted. */
  readonly audition: (tick: WheelTick) => void;
  /** Back to the default songs, the original order, and no results. The sound and presentation settings stay. */
  readonly reset: () => void;
  /** Ends any draw and forgets the results. The pool and the order stay. */
  readonly close: () => void;
}

export function useWheel({ catalog, performed, skip = DEFAULT_WHEEL_SKIP, random = platformRandom, initialPool = DEFAULT_POOL }: {
  catalog: Catalog;
  performed?: readonly string[];
  /** Which of the performed songs to leave off. */
  skip?: WheelSkip;
  /** For tests. The default is the platform's cryptographic generator. */
  random?: RandomInt;
  /** The songs on the wheel when it first opens, such as the selection in a link. */
  initialPool?: WheelPool;
}): Wheel {
  const [pool, setPool] = useState<WheelPool>(initialPool);
  const [history, setHistory] = useState<WheelHistory>(EMPTY_HISTORY);
  const [run, setRun] = useState<Run | null>(null);
  const [scene, setScene] = useState<DartScene | null>(null);
  const [spinLandedId, setSpinLandedId] = useState<string | undefined>(undefined);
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
  const speed = pickSpeedChoice.use();
  const motion = pickMotionChoice.use();
  const speedNow = useRef(speed.value);
  speedNow.current = speed.value;
  const motionNow = useRef(motion.value);
  motionNow.current = motion.value;
  const finishRef = useRef<(finished: Run) => void>(() => undefined);

  const entries = useMemo(() => eligibleSongs(catalog, pool, performed, skip), [catalog, pool, performed, skip]);
  const excluded = useMemo(() => excludedSongs(catalog, pool, performed, skip), [catalog, pool, performed, skip]);
  const playing = scene?.playing === true;
  const busy = run !== null || playing;

  const apply = useCallback((degrees: number) => {
    rotation.current = degrees;
    disc.current?.setAttribute("transform", `rotate(${degrees})`);
  }, []);

  const attachDisc = useCallback((element: SVGGElement | null) => {
    disc.current = element;
    element?.setAttribute("transform", `rotate(${rotation.current})`);
  }, []);

  function ensureSound() {
    if (!sound.current) sound.current = createWheelSound(() => setSoundNote("Sound is not available, so the wheel is silent."));
    return sound.current;
  }

  /** What every draw does first: engine on, any audition off, the disc settled to one turn, and nothing left of the last draw's marks. */
  function prepare() {
    ensureSound().unlock();
    // A tick being auditioned never plays into a draw.
    sound.current?.stopAudition();
    apply(rotation.current % 360);
    setScene(null);
    setSpinLandedId(undefined);
  }

  function beginSpin() {
    if (busy || entries.length < 1) return;
    // The only place a spin is drawn. The animation plays out what is decided here.
    const winner = entries[drawIndex(entries.length, random)] as Song;
    prepare();
    setHistory((previous) => openBatch(previous, "spin"));
    setStatus("Spinning. The result is in 3 seconds.");
    const index = entries.findIndex(({ id }) => id === winner.id);
    setRun({
      key: (counter.current += 1), all: entries, winner,
      plan: planSpin(entries.length, rotation.current, index, random), reduced: prefersReducedMotion(),
    });
  }

  function beginPick() {
    if (busy || entries.length < PICK_COUNT) return;
    // The only place a Pick 3 is drawn. Which darts fly, where they land and how fast are all worked out from this draw,
    // and nothing about them can change it.
    const winners = drawDistinct(entries, PICK_COUNT, random);
    prepare();
    const resolved = resolvePickMotion(motionNow.current, prefersReducedMotion());
    const profile = pickProfile(speedNow.current);
    const planned = planLandings(winners.map(({ id }) => entries.findIndex((entry) => entry.id === id)), entries.length, rotation.current);
    const key = (counter.current += 1);
    setHistory((previous) => openBatch(previous, "pick"));
    const base = { key, winners, landings: planned, profile, motion: resolved, startedAt: performance.now() };
    if (resolved === "none") {
      // Nothing to wait for: all three results and their markers at once, and only the final cue.
      for (const winner of winners) setHistory((previous) => addResult(previous, winner.id));
      setLandings((count) => count + 1);
      setScene({ ...base, playing: false, landed: PICK_COUNT });
      setStatus(`Pick 3 complete: ${winners.map(({ title }) => title).join(", ")}.`);
      if (!mutedNow.current) sound.current?.cue();
      return;
    }
    setScene({ ...base, playing: true, landed: 0 });
    setStatus(`Three songs drawn. Throwing three darts, the first lands in ${(profile.flightMs / 1000).toFixed(2).replace(/0$/, "")} seconds.`);
  }

  finishRef.current = (finished) => {
    setHistory((previous) => addResult(previous, finished.winner.id));
    setLandings((count) => count + 1);
    if (!mutedNow.current) sound.current?.cue();
    setStatus(`Result: ${finished.winner.title}.`);
    setSpinLandedId(finished.winner.id);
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
      stopTicks = sound.current?.playSpin(scheduleTicks(plan, run.all.length).ticks, () => mutedNow.current, tickNow.current) ?? stopTicks;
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

  // Reveals one Pick 3: each dart's result when it lands, and the final cue when the last has settled. Everything is
  // counted from the draw, so the darts drawn on screen and these moments cannot drift apart. Ending the effect, by a
  // dismissal, a reset or leaving the page, cancels what is waiting and silences what is sounding.
  const sceneKey = scene?.key;
  const sceneNow = useRef(scene);
  sceneNow.current = scene;
  useEffect(() => {
    if (sceneKey === undefined || !playing) return;
    const live = sceneNow.current;
    if (!live) return;
    const { winners, profile, motion: shown, startedAt, key } = live;
    const timers: number[] = [];
    const at = (ms: number, act: () => void) => timers.push(window.setTimeout(act, Math.max(0, ms - (performance.now() - startedAt))));
    profile.startsMs.forEach((start, place) => at(start + profile.flightMs, () => {
      const winner = winners[place] as Song;
      setHistory((previous) => addResult(previous, winner.id));
      setLandings((count) => count + 1);
      setScene((current) => current && current.key === key ? { ...current, landed: place + 1 } : current);
      setStatus(`Dart ${place + 1} of ${PICK_COUNT} landed: ${winner.title}.`);
      // Reduced motion keeps the timed impacts. Only the final cue is left to No animation, which never gets here.
      if (shown !== "none" && !mutedNow.current) sound.current?.impact(key * PICK_COUNT + place);
    }));
    at(profile.totalMs, () => {
      if (!mutedNow.current) sound.current?.cue();
      setStatus(`Pick 3 complete: ${winners.map(({ title }) => title).join(", ")}.`);
      setScene((current) => current && current.key === key ? { ...current, playing: false } : current);
    });
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      sound.current?.stopImpacts();
    };
  }, [sceneKey, playing]);

  // The eligible songs or their order changed, so the markers no longer sit on the segments they were drawn for. They go;
  // the results stay, and each is still selectable.
  const entriesKey = useMemo(() => entries.map(({ id }) => id).join("\n"), [entries]);
  const seenEntries = useRef(entriesKey);
  useEffect(() => {
    if (seenEntries.current === entriesKey) return;
    seenEntries.current = entriesKey;
    setScene((current) => (current && !current.playing ? null : current));
    setSpinLandedId(undefined);
  }, [entriesKey]);

  useEffect(() => () => {
    sound.current?.dispose();
    sound.current = null;
  }, []);

  const landedIds = useMemo(
    () => scene ? scene.winners.slice(0, scene.landed).map(({ id }) => id) : spinLandedId ? [spinLandedId] : [],
    [scene, spinLandedId],
  );

  function endDraws() {
    sound.current?.stopAudition();
    sound.current?.stopImpacts();
    // A Pick 3's cue is part of its sequence, so ending the sequence ends it too. A Spin's is left as it always was.
    if (sceneNow.current) sound.current?.stopCue();
    setRun(null);
    setScene(null);
    setSpinLandedId(undefined);
    setStatus("");
  }

  const idle = !busy;
  return {
    pool, entries, excluded, history, busy, landedIds, darts: scene,
    progress: run ? { kind: "spin", landed: 0, of: 1 } : playing && scene ? { kind: "pick", landed: scene.landed, of: PICK_COUNT } : null,
    landings, status, secondsLeft, muted, soundNote,
    canSpin: idle && entries.length >= 1,
    canPick: idle && entries.length >= PICK_COUNT,
    attachDisc,
    spin: beginSpin,
    pick: beginPick,
    shuffle: () => { if (idle) setPool((previous) => shuffle(catalog, previous, random)); },
    restoreOrder: () => { if (idle) setPool((previous) => restoreOrder(previous)); },
    change: (update) => { if (idle) setPool((previous) => update(previous)); },
    tick,
    setTick: (next) => setSoundNote(choose(next) ? "" : "This browser could not remember the tick sound."),
    pickSpeed: speed.value,
    setPickSpeed: (next) => setSoundNote(speed.choose(next) ? "" : "This browser could not remember the Pick 3 speed."),
    pickMotion: motion.value,
    setPickMotion: (next) => setSoundNote(motion.choose(next) ? "" : "This browser could not remember the Pick 3 motion."),
    audition: (choice) => { if (idle && !mutedNow.current) ensureSound().audition(choice); },
    setMuted: (next) => {
      if (next) {
        sound.current?.stopAudition();
        sound.current?.stopImpacts();
        if (sceneNow.current) sound.current?.stopCue();
      }
      setMutedState(next);
      setSoundNote(rememberMuted(next) ? "" : "This browser could not remember the sound setting.");
    },
    reset: () => {
      endDraws();
      setPool(DEFAULT_POOL);
      setHistory(EMPTY_HISTORY);
      apply(0);
    },
    close: () => {
      endDraws();
      setHistory(EMPTY_HISTORY);
    },
  };
}
