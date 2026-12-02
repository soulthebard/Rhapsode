/**
 * When the wheel ticks. A tick is the moment a slice boundary passes the stationary pointer, so its time follows from
 * the wheel itself: how many slices there are, where the disc starts, how far it turns, and how it slows. Nothing here
 * has a rhythm of its own, and nothing touches the browser, so every rule is testable without audio or a clock.
 */
import type { SpinPlan } from "./wheel";
import { segmentSize, spinTimeAt } from "./wheel";

/**
 * Closest two audible ticks may be. On a full wheel at top speed, boundaries pass about every 2 to 3 ms, which is a
 * buzz rather than a tick, so the ticks nearest each other are thinned to this spacing. Ticks near the end of the spin
 * are far further apart and are all kept.
 */
export const MIN_TICK_GAP_MS = 30;
/** A boundary that follows the one before it by this long or more is struck at full strength. */
const FULL_STRENGTH_GAP_MS = 80;
/** Boundaries that crowd together are struck more quietly, never below this share of full strength. */
const QUIETEST_STRENGTH = 0.5;

export interface SpinTick {
  /** Milliseconds from the start of the spin to the moment the boundary passes the pointer. */
  readonly atMs: number;
  /** Which boundary passed, counted in segments from the top of the disc at rotation zero. */
  readonly boundary: number;
  /** 0.5 to 1. Boundaries passing in quick succession are quieter, and the last, slowest ones are full. */
  readonly strength: number;
}

export interface TickSchedule {
  /** Every boundary that passes the pointer during the spin, including those too close together to be sounded. */
  readonly boundaries: number;
  /** The ticks to sound, in time order. */
  readonly ticks: readonly SpinTick[];
}

/**
 * Every boundary the pointer meets between the spin's start and its rest, with the time it does so. The disc turns by
 * `to - from` degrees along the plan's own speed curve, so each boundary's time is that curve read backwards at the
 * boundary's angle.
 */
export function boundaryPasses(plan: SpinPlan, count: number): readonly { readonly boundary: number; readonly atMs: number }[] {
  if (count < 1) return [];
  const size = segmentSize(count);
  const span = plan.to - plan.from;
  if (span <= 0) return [];
  const passes: { boundary: number; atMs: number }[] = [];
  // A disc that starts exactly on a boundary leaves it at once, so that boundary passes at the moment the spin begins.
  for (let boundary = Math.ceil(plan.from / size); boundary * size <= plan.to; boundary += 1) {
    passes.push({ boundary, atMs: spinTimeAt((boundary * size - plan.from) / span) * plan.durationMs });
  }
  return passes;
}

/** The ticks of one spin: the real boundary passes, with the closest ones thinned so they never pile into a buzz. */
export function scheduleTicks(plan: SpinPlan, count: number, minGapMs: number = MIN_TICK_GAP_MS): TickSchedule {
  const passes = boundaryPasses(plan, count);
  const ticks: SpinTick[] = [];
  let lastSounded = -Infinity;
  passes.forEach(({ boundary, atMs }, index) => {
    if (atMs - lastSounded < minGapMs) return;
    lastSounded = atMs;
    const gap = index > 0 ? atMs - (passes[index - 1] as { atMs: number }).atMs : ((passes[1]?.atMs ?? atMs + FULL_STRENGTH_GAP_MS) - atMs);
    ticks.push({ atMs, boundary, strength: Math.min(1, Math.max(QUIETEST_STRENGTH, gap / FULL_STRENGTH_GAP_MS)) });
  });
  return { boundaries: passes.length, ticks };
}
