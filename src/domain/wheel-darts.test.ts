import { describe, expect, test } from "vitest";
import {
  dartPose, dartScale, DEFAULT_PICK_MOTION, DEFAULT_PICK_SPEED, markerScale, parsePickMotion, parsePickSpeed, PICK_MOTIONS,
  PICK_PROFILES, pickProfile, pickTimeline, planLandings, pointInSegment, resolvePickMotion, SETTLE_MS, WHEEL_HUB, WHEEL_RADIUS,
} from "./wheel-darts";
import type { Landing } from "./wheel-darts";

describe("the four pacing profiles", () => {
  test("are exactly the approved ones, and Deliberate is the default", () => {
    expect(PICK_PROFILES.map(({ id, startsMs, flightMs, totalMs }) => [id, [...startsMs], flightMs, totalMs])).toEqual([
      ["deliberate", [0, 450, 900], 450, 1650],
      ["staggered", [0, 300, 600], 350, 1200],
      ["rapid", [0, 200, 400], 260, 850],
      ["near-simultaneous", [0, 65, 130], 320, 650],
    ]);
    expect(DEFAULT_PICK_SPEED).toBe("deliberate");
  });

  test("land each dart one flight after it leaves, and finish after the last has settled", () => {
    for (const profile of PICK_PROFILES) {
      const moments = pickTimeline(profile);
      expect(moments.map(({ place }) => place)).toEqual([0, 1, 2]);
      expect(moments.map(({ impactMs, startMs }) => impactMs - startMs)).toEqual([profile.flightMs, profile.flightMs, profile.flightMs]);
      // The last dart lands, and the sequence is not over until it has stopped shivering.
      expect(profile.totalMs - (moments[2]?.impactMs ?? 0)).toBeGreaterThan(0);
      expect(profile.totalMs - (moments[2]?.impactMs ?? 0)).toBeLessThanOrEqual(SETTLE_MS + 50);
    }
    expect(pickTimeline(pickProfile("deliberate")).map(({ impactMs }) => impactMs)).toEqual([450, 900, 1350]);
  });

  test("a stored value that is not a profile means the default", () => {
    expect(parsePickSpeed("rapid")).toBe("rapid");
    for (const bad of [undefined, null, "", "fast", 3, "RAPID"]) expect(parsePickSpeed(bad)).toBe("deliberate");
  });
});

describe("the motion preference", () => {
  test("follows the system by default, and an explicit choice overrides it", () => {
    expect(DEFAULT_PICK_MOTION).toBe("system");
    expect(PICK_MOTIONS.map(({ id }) => id)).toEqual(["system", "full", "reduced", "none"]);
    expect(resolvePickMotion("system", false)).toBe("full");
    expect(resolvePickMotion("system", true)).toBe("reduced");
    for (const systemReduces of [false, true]) {
      expect(resolvePickMotion("full", systemReduces)).toBe("full");
      expect(resolvePickMotion("reduced", systemReduces)).toBe("reduced");
      expect(resolvePickMotion("none", systemReduces)).toBe("none");
    }
  });

  test("a stored value that is not a choice means Follow system", () => {
    expect(parsePickMotion("none")).toBe("none");
    for (const bad of [undefined, null, "", "off", 0]) expect(parsePickMotion(bad)).toBe("system");
  });
});

/** Every run of three neighboring entries, the hardest case for crowding, and the places they start from. */
const neighbors = (count: number, every = 1) => Array.from({ length: Math.ceil(count / every) }, (_, step) => step * every)
  .map((start) => [start, (start + 1) % count, (start + 2) % count]);

describe("where the darts land", () => {
  test("every impact point is inside its winner's segment, at any wheel size and any rotation of the disc", () => {
    for (const count of [3, 4, 11, 40, 50, 120]) {
      for (const rotation of [0, 17.3, 200.5, -45, 1234.5]) {
        for (const picks of [...neighbors(count, Math.ceil(count / 8)), [count - 1, 0, Math.floor(count / 2)], [0, Math.floor(count / 3), count - 1]]) {
          const landings = planLandings(picks, count, rotation);
          landings.forEach((landing, place) => {
            expect(landing.place).toBe(place);
            expect(landing.index).toBe(picks[place]);
            expect(pointInSegment(landing.x, landing.y, landing.index, count, rotation)).toBe(true);
            // The middle of the segment, not near an edge, so no neighbor can claim the dart.
            const half = 180 / count;
            const clockwise = ((Math.atan2(landing.x, -landing.y) * 180) / Math.PI + 360) % 360;
            const offMiddle = Math.abs((((clockwise - landing.angle) % 360) + 540) % 360 - 180);
            expect(offMiddle).toBeLessThan(1e-6 + half * 0.001);
          });
        }
      }
    }
  }, 30_000);

  test("a dart lands between the hub and the rim, and the three take three different distances", () => {
    for (const count of [3, 40, 50]) {
      for (const picks of neighbors(count)) {
        const landings = planLandings(picks, count, 0);
        const radii = landings.map(({ radius }) => radius);
        expect(new Set(radii).size).toBe(3);
        for (const radius of radii) {
          expect(radius).toBeGreaterThan(WHEEL_HUB + 20);
          expect(radius).toBeLessThan(WHEEL_RADIUS - 40);
        }
        for (const { x, y, radius } of landings) expect(Math.hypot(x, y)).toBeCloseTo(radius, 9);
      }
    }
  });

  test("the plan is the same every time and does not depend on anything but the winners, the count and the rotation", () => {
    const a = planLandings([5, 6, 7], 40, 33);
    expect(planLandings([5, 6, 7], 40, 33)).toEqual(a);
    expect(planLandings([5, 6, 7], 40, 33.0001)).not.toEqual(a);
    // The throw order is the numbering: the same winners in another order are numbered another way.
    expect(planLandings([7, 5, 6], 40, 33).map(({ index }) => index)).toEqual([7, 5, 6]);
  });

  test("three neighbors on a crowded wheel are kept apart, so their markers and shafts do not lie on one another", () => {
    // A marker is 13 units in radius at its smallest size, and up to about 19 at its largest.
    const markerDiameter = 2 * 13 * 1.45 * (WHEEL_RADIUS / 234);
    for (const count of [3, 6, 20, 40, 50]) {
      let tips = Infinity;
      let shafts = Infinity;
      for (const picks of neighbors(count)) {
        const landings = planLandings(picks, count, 0);
        for (let a = 0; a < 3; a += 1) for (let b = a + 1; b < 3; b += 1) {
          const [one, two] = [landings[a] as Landing, landings[b] as Landing];
          tips = Math.min(tips, Math.hypot(one.x - two.x, one.y - two.y));
          for (let s = 20; s <= 80; s += 10) for (let u = 20; u <= 80; u += 10) {
            shafts = Math.min(shafts, Math.hypot(
              one.x + s * Math.cos(one.tail) - two.x - u * Math.cos(two.tail), one.y + s * Math.sin(one.tail) - two.y - u * Math.sin(two.tail)));
          }
        }
      }
      expect(tips).toBeGreaterThan(markerDiameter);
      expect(shafts).toBeGreaterThan(30);
    }
  }, 30_000);

  test("a shaft does not lie across the pointer or the hub, even when a winner is at the top", () => {
    const hubReach = WHEEL_HUB + 6;
    for (const count of [6, 40]) {
      for (const picks of [[0, 1, 2], [count - 1, 0, 1], [count - 2, count - 1, 0]]) {
        for (const landing of planLandings(picks, count, 0)) {
          for (let along = 20; along <= 70; along += 10) {
            const x = landing.x + along * Math.cos(landing.tail);
            const y = landing.y + along * Math.sin(landing.tail);
            expect(Math.hypot(x, y)).toBeGreaterThan(hubReach - 8);
          }
        }
      }
    }
  });

  test("refuses a draw that is not three winners that are on the wheel", () => {
    expect(() => planLandings([0, 1], 40, 0)).toThrow(RangeError);
    expect(() => planLandings([0, 1, 2, 3], 40, 0)).toThrow(RangeError);
    expect(() => planLandings([0, 1, 40], 40, 0)).toThrow(RangeError);
    expect(() => planLandings([0, -1, 2], 40, 0)).toThrow(RangeError);
    expect(() => planLandings([0, 1.5, 2], 40, 0)).toThrow(RangeError);
  });

  test("points that are not in a segment are told apart from those that are", () => {
    expect(pointInSegment(0, -100, 0, 4, 0)).toBe(true);
    expect(pointInSegment(-100, 0, 0, 4, 0)).toBe(false);
    expect(pointInSegment(0, -100, 0, 4, 90)).toBe(false);
    expect(pointInSegment(0, -10, 0, 4, 0)).toBe(false);
    expect(pointInSegment(0, -300, 0, 4, 0)).toBe(false);
  });
});

describe("a dart's flight", () => {
  const [landing] = planLandings([4, 5, 6], 40, 12) as readonly Landing[];
  const flight = 450;

  test("is not shown before it leaves, and arrives exactly on its impact point", () => {
    expect(dartPose(landing as Landing, -1, flight).visible).toBe(false);
    const arrived = dartPose(landing as Landing, flight, flight);
    expect(arrived).toMatchObject({ visible: true, trail: null });
    expect(arrived.x).toBeCloseTo((landing as Landing).x, 9);
    expect(arrived.y).toBeCloseTo((landing as Landing).y, 9);
    expect((((arrived.degrees - ((landing as Landing).tail * 180) / Math.PI - 180) % 360) + 540) % 360 - 180).toBeCloseTo(0, 6);
  });

  test("starts outside the wheel and comes steadily nearer", () => {
    const l = landing as Landing;
    let previous = Infinity;
    const start = dartPose(l, 0, flight);
    expect(Math.hypot(start.x, start.y)).toBeGreaterThan(WHEEL_RADIUS + 40);
    for (let at = 0; at < flight; at += 30) {
      const pose = dartPose(l, at, flight);
      const left = Math.hypot(pose.x - l.x, pose.y - l.y);
      expect(left).toBeLessThan(previous);
      previous = left;
      expect(pose.trail).not.toBeNull();
      expect(pose.ring).toBeNull();
    }
  });

  test("shivers for a quarter of a second after landing, then holds still without moving or changing size", () => {
    const l = landing as Landing;
    const rest = (l.tail * 180) / Math.PI + 180;
    const early = dartPose(l, flight + 30, flight);
    expect(early.degrees).not.toBeCloseTo(rest, 3);
    expect(Math.abs(early.degrees - rest)).toBeLessThan(7);
    for (const since of [0, 30, 100, 249]) {
      const pose = dartPose(l, flight + since, flight);
      expect([pose.x, pose.y]).toEqual([l.x, l.y]);
    }
    for (const since of [SETTLE_MS, SETTLE_MS + 1, 1000, 60_000]) {
      const pose = dartPose(l, flight + since, flight);
      expect(pose.degrees).toBe(rest);
      expect([pose.x, pose.y]).toEqual([l.x, l.y]);
      expect(pose.ring).toBeNull();
      expect(pose.trail).toBeNull();
    }
  });

  test("makes an impact ring that grows and fades within about a seventh of a second", () => {
    const l = landing as Landing;
    const first = dartPose(l, flight, flight).ring;
    const later = dartPose(l, flight + 100, flight).ring;
    expect(first?.opacity).toBeGreaterThan(0.5);
    expect((later?.radius ?? 0)).toBeGreaterThan(first?.radius ?? 99);
    expect((later?.opacity ?? 1)).toBeLessThan(first?.opacity ?? 0);
    expect(dartPose(l, flight + 150, flight).ring).toBeNull();
  });
});

describe("the size of darts and markers", () => {
  const lab = WHEEL_RADIUS / 234;

  test("a dart is about 50 pixels long on a small wheel and is not drawn smaller on a large one", () => {
    for (const pixels of [240, 300, 360, 420]) expect((66 * dartScale(pixels) * pixels) / 500).toBeGreaterThanOrEqual(49.9);
    expect(dartScale(900)).toBeCloseTo(1.03 * lab, 9);
    expect(dartScale(2000)).toBeCloseTo(1.03 * lab, 9);
    // It grows as the wheel shrinks, but is capped, so a tiny wheel is not buried in dart.
    expect(dartScale(300)).toBeGreaterThan(dartScale(500));
    expect(dartScale(50)).toBeCloseTo(1.85 * lab, 9);
    expect(dartScale(0)).toBeCloseTo(1.03 * lab, 9);
  });

  test("a numbered marker is at least about 10 pixels in radius and never grows past a modest size", () => {
    for (const pixels of [300, 400, 500]) expect((13 * markerScale(pixels) * pixels) / 500).toBeGreaterThanOrEqual(9.9);
    expect(markerScale(2000)).toBeCloseTo(lab, 9);
    expect(markerScale(50)).toBeCloseTo(1.45 * lab, 9);
  });
});
