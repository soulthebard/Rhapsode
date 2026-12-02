import { describe, expect, test } from "vitest";
import type { RandomInt, SpinPlan } from "./wheel";
import { planSpin, rotationAt, segmentSize, SPIN_DURATION_MS, spinProgress, spinTimeAt } from "./wheel";
import { boundaryPasses, MIN_TICK_GAP_MS, scheduleTicks } from "./wheel-ticks";

function seeded(seed: number): RandomInt {
  let state = seed >>> 0;
  return (limit) => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * limit);
  };
}

/** The boundaries found the slow way: stepping the animation every millisecond and noting each time the slice under the pointer changes. */
function bruteForce(plan: SpinPlan, count: number): number[] {
  const size = segmentSize(count);
  const times: number[] = [];
  let last = Math.floor(-plan.from / size);
  for (let t = 1; t <= SPIN_DURATION_MS; t += 1) {
    const slice = Math.floor(-rotationAt(plan, t) / size);
    for (let crossed = last; crossed !== slice; crossed -= 1) times.push(t);
    last = slice;
  }
  return times;
}

const WHEELS = [
  ["sparse", 3], ["a handful", 6], ["moderately populated", 20], ["the default 40", 40], ["fully populated", 50],
] as const;

describe("spinTimeAt", () => {
  test("is the exact inverse of spinProgress, from rest to rest", () => {
    expect(spinTimeAt(0)).toBe(0);
    expect(spinTimeAt(1)).toBeCloseTo(1, 12);
    for (let step = 0; step <= 1000; step += 1) {
      const share = step / 1000;
      expect(spinProgress(spinTimeAt(share))).toBeCloseTo(share, 10);
    }
    for (let step = 0; step <= 1000; step += 1) expect(spinTimeAt(spinProgress(step / 1000))).toBeCloseTo(step / 1000, 8);
  });
});

describe("boundary passes follow the wheel", () => {
  test.each(WHEELS)("%s wheel (%i slices): each boundary is found where the animation actually crosses it", (_name, count) => {
    for (const [seed, from] of [[1, 0], [2, 37.3], [3, -211.9], [4, 5000.5]] as const) {
      const plan = planSpin(count, from, seed % count, seeded(seed));
      const passes = boundaryPasses(plan, count);
      const slow = bruteForce(plan, count);
      expect(passes).toHaveLength(slow.length);
      passes.forEach(({ boundary, atMs }, index) => {
        // The disc is exactly on the boundary at that moment, and the stepped search found the same millisecond.
        expect(rotationAt(plan, atMs)).toBeCloseTo(boundary * segmentSize(count), 6);
        expect(Math.max(1, Math.ceil(atMs))).toBe(slow[index]);
      });
    }
  });

  test("the count follows the slices and the distance turned, not a rate", () => {
    // Both start at rest on the first boundary, so that boundary counts as well as every one the disc then turns past.
    const sparse = planSpin(3, 0, 1, seeded(9));
    const full = planSpin(50, 0, 1, seeded(9));
    expect(boundaryPasses(sparse, 3)).toHaveLength(Math.floor(sparse.to / 120) + 1);
    expect(boundaryPasses(full, 50)).toHaveLength(Math.floor(full.to / 7.2) + 1);
    expect(boundaryPasses(full, 50).length).toBeGreaterThan(10 * boundaryPasses(sparse, 3).length);
  });

  test("the starting orientation decides whether the first boundary is at once or later", () => {
    const size = segmentSize(10);
    // Resting exactly on a boundary, the disc leaves it the moment it starts. Resting just past one, the next is a whole slice away.
    const onEdge = planSpin(10, 4 * size, 3, seeded(1));
    expect(boundaryPasses(onEdge, 10)[0]).toMatchObject({ boundary: 4, atMs: 0 });
    const justPast = planSpin(10, 4 * size + 0.01, 3, seeded(1));
    expect(boundaryPasses(justPast, 10)[0]?.boundary).toBe(5);
    expect(boundaryPasses(justPast, 10)[0]?.atMs).toBeGreaterThan(boundaryPasses(planSpin(10, 5 * size - 0.01, 3, seeded(1)), 10)[0]?.atMs as number);
    // Just before a boundary, the first tick comes within a few milliseconds of the start.
    expect(boundaryPasses(planSpin(10, 5 * size - 0.01, 3, seeded(1)), 10)[0]?.atMs).toBeLessThan(5);
  });

  test("the disc slows down: the last boundaries come further and further apart, and the final one is well before the result", () => {
    for (const [, count] of WHEELS) {
      const passes = boundaryPasses(planSpin(count, 123, 0, seeded(count)), count);
      const gaps = passes.slice(-8).map(({ atMs }, index, last) => atMs - (last[index - 1]?.atMs ?? passes.at(-9)?.atMs ?? 0));
      gaps.forEach((gap, index) => { if (index > 0) expect(gap).toBeGreaterThan(gaps[index - 1] as number); });
      expect(passes.at(-1)?.atMs).toBeLessThan(SPIN_DURATION_MS);
    }
  });

  test("nothing is scheduled for a wheel with nothing to pass", () => {
    expect(boundaryPasses(planSpin(1, 0, 0, seeded(1)), 0)).toEqual([]);
  });
});

describe("ticks", () => {
  test.each(WHEELS)("%s wheel (%i slices): sounded ticks are real passes, never closer than the minimum, always inside the three seconds", (_name, count) => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const plan = planSpin(count, seed * 91.7, seed % count, seeded(seed));
      const { boundaries, ticks } = scheduleTicks(plan, count);
      const real = new Map(boundaryPasses(plan, count).map(({ boundary, atMs }) => [boundary, atMs]));
      expect(boundaries).toBe(real.size);
      expect(ticks.length).toBeGreaterThan(0);
      ticks.forEach((tick, index) => {
        expect(real.get(tick.boundary)).toBe(tick.atMs);
        expect(tick.atMs).toBeGreaterThanOrEqual(0);
        expect(tick.atMs).toBeLessThan(SPIN_DURATION_MS);
        expect(tick.strength).toBeGreaterThanOrEqual(0.5);
        expect(tick.strength).toBeLessThanOrEqual(1);
        if (index > 0) expect(tick.atMs - (ticks[index - 1]?.atMs as number)).toBeGreaterThanOrEqual(MIN_TICK_GAP_MS);
      });
    }
  });

  test("a sparse wheel sounds every boundary, and a full one thins only where they crowd together", () => {
    const sparsePlan = planSpin(3, 0, 1, seeded(5));
    const sparse = scheduleTicks(sparsePlan, 3);
    expect(sparse.ticks).toHaveLength(sparse.boundaries);

    const fullPlan = planSpin(50, 0, 1, seeded(5));
    const full = scheduleTicks(fullPlan, 50);
    expect(full.ticks.length).toBeLessThan(full.boundaries);
    // Past the point where boundaries are the minimum apart, every real boundary sounds.
    const crowded = boundaryPasses(fullPlan, 50).filter((pass, index, all) => index > 0 && pass.atMs - (all[index - 1] as { atMs: number }).atMs < MIN_TICK_GAP_MS);
    const lastCrowded = crowded.at(-1)?.atMs ?? 0;
    const after = boundaryPasses(fullPlan, 50).filter(({ atMs }) => atMs > lastCrowded + MIN_TICK_GAP_MS);
    expect(after.length).toBeGreaterThan(5);
    expect(full.ticks.filter(({ atMs }) => atMs > lastCrowded + MIN_TICK_GAP_MS).map(({ boundary }) => boundary)).toEqual(after.map(({ boundary }) => boundary));
  });

  test("the last tick is the last boundary the pointer meets, so the wheel never goes quiet early or ticks past its rest", () => {
    for (const [, count] of WHEELS) {
      const plan = planSpin(count, 17, 2 % count, seeded(count));
      const passes = boundaryPasses(plan, count);
      expect(scheduleTicks(plan, count).ticks.at(-1)?.boundary).toBe(passes.at(-1)?.boundary);
    }
  });

  test("crowded boundaries are struck more quietly and the slow ones at full strength", () => {
    const { ticks } = scheduleTicks(planSpin(50, 0, 4, seeded(3)), 50);
    expect(Math.min(...ticks.map(({ strength }) => strength))).toBe(0.5);
    expect(ticks.at(-1)?.strength).toBe(1);
  });

  test("ticks at the same moment in two spins are the same: nothing depends on a clock or on chance", () => {
    const plan = planSpin(40, 55, 7, seeded(8));
    expect(scheduleTicks(plan, 40)).toEqual(scheduleTicks(plan, 40));
  });
});
