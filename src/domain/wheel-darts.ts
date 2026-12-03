/**
 * Pick 3 as three darts thrown at a stationary wheel. Nothing here touches the browser or chooses a song: the three
 * winners are drawn before any of this runs (see `drawDistinct`), and this module only works out how they are shown. It
 * has four separate parts: the pacing profiles and the motion preference, the landing geometry, the direction search that
 * keeps three darts from lying on top of one another, and the pose of a dart at a moment in its flight. Each is a pure
 * function, so the geometry and the timing can be tested without a screen, a clock or a sound.
 *
 * The darts are a presentation. The impact point of every dart is the middle of its winner's segment, at one of three
 * distances from the hub, and no direction, scale or overlap decision moves it.
 */
import { segmentSize } from "./wheel";

/** The disc's radius and the hub's, in the units of the wheel's own drawing (a 500-unit view box). */
export const WHEEL_RADIUS = 222;
export const WHEEL_HUB = 46;
/** The view box reaches this far from the center on every side. */
const HALF_VIEW = 250;

/* -------------------------------------------------------------------- pacing profiles */

export type PickSpeed = "near-simultaneous" | "rapid" | "staggered" | "deliberate";

export interface PickProfile {
  readonly id: PickSpeed;
  readonly label: string;
  readonly note: string;
  /** When each of the three darts leaves, in milliseconds after the draw. */
  readonly startsMs: readonly [number, number, number];
  /** How long a dart is in the air. */
  readonly flightMs: number;
  /** When the sequence is over: the last dart has landed and settled, and the result cue sounds. */
  readonly totalMs: number;
}

/** The four approved profiles. Deliberate is the default. */
export const PICK_PROFILES: readonly PickProfile[] = [
  { id: "deliberate", label: "Deliberate", note: "1.65 seconds. The default.", startsMs: [0, 450, 900], flightMs: 450, totalMs: 1650 },
  { id: "staggered", label: "Staggered", note: "1.2 seconds.", startsMs: [0, 300, 600], flightMs: 350, totalMs: 1200 },
  { id: "rapid", label: "Rapid", note: "0.85 seconds.", startsMs: [0, 200, 400], flightMs: 260, totalMs: 850 },
  { id: "near-simultaneous", label: "Near simultaneous", note: "0.65 seconds. The three darts leave almost together.", startsMs: [0, 65, 130], flightMs: 320, totalMs: 650 },
];

export const DEFAULT_PICK_SPEED: PickSpeed = "deliberate";

/** A stored value that is missing or not one of the profiles means Deliberate. */
export function parsePickSpeed(value: unknown): PickSpeed {
  return PICK_PROFILES.some(({ id }) => id === value) ? (value as PickSpeed) : DEFAULT_PICK_SPEED;
}

export function pickProfile(speed: PickSpeed): PickProfile {
  return PICK_PROFILES.find(({ id }) => id === speed) as PickProfile;
}

/** One landing: the moment the dart of this place reaches its segment, which is also when its result is revealed. */
export interface PickMoment {
  readonly place: number;
  readonly startMs: number;
  readonly impactMs: number;
}

export function pickTimeline(profile: PickProfile): readonly PickMoment[] {
  return profile.startsMs.map((startMs, place) => ({ place, startMs, impactMs: startMs + profile.flightMs }));
}

/* ------------------------------------------------------------------------- motion */

export type PickMotionChoice = "system" | "full" | "reduced" | "none";
/** What a choice means once the system's preference is known. */
export type PickMotion = "full" | "reduced" | "none";

export const PICK_MOTIONS: readonly { readonly id: PickMotionChoice; readonly label: string; readonly note: string }[] = [
  { id: "system", label: "Follow system", note: "Uses the operating system's reduced-motion setting. The default." },
  { id: "full", label: "Full animation", note: "Darts fly, land and settle." },
  { id: "reduced", label: "Reduced motion", note: "Numbered markers appear at the chosen pace, with no flying darts." },
  { id: "none", label: "No animation", note: "All three results appear at once." },
];

export const DEFAULT_PICK_MOTION: PickMotionChoice = "system";

export function parsePickMotion(value: unknown): PickMotionChoice {
  return PICK_MOTIONS.some(({ id }) => id === value) ? (value as PickMotionChoice) : DEFAULT_PICK_MOTION;
}

export function resolvePickMotion(choice: PickMotionChoice, systemReduces: boolean): PickMotion {
  return choice === "system" ? (systemReduces ? "reduced" : "full") : choice;
}

/* ------------------------------------------------------------------ landing geometry */

interface Point { readonly x: number; readonly y: number }

/** A point `radius` from the center, `degrees` clockwise from the top of the screen. */
export const screenPoint = (degrees: number, radius: number): Point => {
  const radians = (degrees * Math.PI) / 180;
  return { x: radius * Math.sin(radians), y: -radius * Math.cos(radians) };
};

/** The approved lab drew a 234-unit wheel in a 600-unit box. Its measurements are scaled to this wheel. */
const LAB = WHEEL_RADIUS / 234;
/** The three distances from the hub at which darts land, shared out among the three winners. */
const RINGS: readonly number[] = [86 * LAB, 128 * LAB, 170 * LAB];
/** Every permutation of the three rings, the identity first so that a tie keeps the simplest assignment. */
const RING_ORDERS: readonly (readonly [number, number, number])[] = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

export interface Landing {
  /** Which dart of the batch: 0, 1, 2. The marker shows this plus one. */
  readonly place: number;
  /** The winner's place among the wheel's entries. */
  readonly index: number;
  /** The middle of the winner's segment, in degrees clockwise from the top of the screen. */
  readonly angle: number;
  /** Distance from the hub. Always between the hub's edge and the rim. */
  readonly radius: number;
  /** The impact point, in the wheel's view box. */
  readonly x: number;
  readonly y: number;
  /** The direction from the impact point back along the dart's shaft, in radians from the screen's x axis (y points down). */
  readonly tail: number;
}

/** The pointer's own extent at the top of the wheel, which a dart's shaft should not lie across. */
const POINTER: readonly [Point, Point] = [{ x: 0, y: -204 }, { x: 0, y: -250 }];
const TAIL_DIRECTIONS = 24;
/** Where the shaft's visible part begins and ends along its tail direction, in wheel units at the largest dart. */
const SHAFT_NEAR = 16 * LAB;
const SHAFT_FAR = 122 * LAB;

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const along = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(p.x - a.x - along * dx, p.y - a.y - along * dy);
}

interface Direction { readonly angle: number; readonly start: Point; readonly end: Point; readonly score: number }

/** How badly a dart lying along `angle` from `tip` crowds the other tips, the hub, the pointer and the edge of the view. */
function directionsFor(tip: Point, radialAngle: number, others: readonly Point[]): readonly Direction[] {
  return Array.from({ length: TAIL_DIRECTIONS }, (_, step) => {
    const angle = (step * Math.PI * 2) / TAIL_DIRECTIONS;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const end = { x: tip.x + SHAFT_FAR * dx, y: tip.y + SHAFT_FAR * dy };
    const start = { x: tip.x + SHAFT_NEAR * dx, y: tip.y + SHAFT_NEAR * dy };
    let score = 0;
    for (const other of others) score += Math.max(0, 34 * LAB - distanceToSegment(other, start, end)) ** 2 * 4;
    score += Math.max(0, 58 * LAB - distanceToSegment({ x: 0, y: 0 }, start, end)) ** 2 * 0.5;
    score += Math.max(0, 24 * LAB - Math.min(distanceToSegment(POINTER[0], start, end), distanceToSegment(POINTER[1], start, end))) ** 2 * 3;
    score += Math.max(0, 20 * LAB - (HALF_VIEW - Math.max(Math.abs(end.x), Math.abs(end.y)))) ** 2 * 6;
    score += Math.max(0, Math.hypot(end.x, end.y) - WHEEL_RADIUS) * 0.45;
    // A shaft along the radius lies over its own song's label and the neighbors', so a crosswise one is preferred.
    score += Math.abs(Math.cos(angle - radialAngle)) * 12;
    return { angle, start, end, score };
  });
}

/** How much two darts' shafts overlap, sampled along the first. */
function crowding(a: Direction, b: Direction): number {
  let total = 0;
  for (let step = 0; step <= 4; step += 1) {
    const sample = { x: a.start.x + ((a.end.x - a.start.x) * step) / 4, y: a.start.y + ((a.end.y - a.start.y) * step) / 4 };
    total += Math.max(0, 24 * LAB - distanceToSegment(sample, b.start, b.end)) ** 2;
  }
  return total;
}

/**
 * Where each of the three darts lands and which way its shaft lies. `indices` are the winners' places among the wheel's
 * `count` entries, in the order the darts are thrown, and `rotation` is the disc's current angle, so the darts land on
 * the segments as they are drawn.
 *
 * The impact point is always the middle of the winner's segment. The only things chosen here are which of three
 * distances from the hub each dart takes, and the direction of its shaft, by trying them all and keeping the least
 * crowded arrangement. The search is deterministic and never sees how likely any song was.
 */
export function planLandings(indices: readonly number[], count: number, rotation: number): readonly Landing[] {
  if (indices.length !== 3) throw new RangeError("Three darts are thrown.");
  if (indices.some((index) => !Number.isInteger(index) || index < 0 || index >= count)) throw new RangeError("A winner is not on the wheel.");
  const angles = indices.map((index) => (index + 0.5) * segmentSize(count) + rotation);
  let best: { score: number; landings: Landing[] } | undefined;
  for (const order of RING_ORDERS) {
    const radii = order.map((ring) => RINGS[ring] as number);
    const tips = angles.map((angle, place) => screenPoint(angle, radii[place] as number));
    const choices = tips.map((tip, place) => directionsFor(tip, ((angles[place] as number) - 90) * (Math.PI / 180), tips.filter((_, other) => other !== place)));
    let pick: readonly [number, number, number] | undefined;
    let lowest = Infinity;
    const [first, second, third] = choices as [readonly Direction[], readonly Direction[], readonly Direction[]];
    for (let i = 0; i < first.length; i += 1) {
      for (let j = 0; j < second.length; j += 1) {
        const partial = (first[i] as Direction).score + (second[j] as Direction).score + crowding(first[i] as Direction, second[j] as Direction);
        if (partial >= lowest) continue;
        for (let k = 0; k < third.length; k += 1) {
          const score = partial + (third[k] as Direction).score + crowding(first[i] as Direction, third[k] as Direction) + crowding(second[j] as Direction, third[k] as Direction);
          if (score < lowest) { lowest = score; pick = [i, j, k]; }
        }
      }
    }
    if (pick && (!best || lowest < best.score)) {
      best = {
        score: lowest,
        landings: tips.map((tip, place) => ({
          place, index: indices[place] as number, angle: angles[place] as number, radius: radii[place] as number, x: tip.x, y: tip.y,
          tail: (choices[place] as readonly Direction[])[(pick as readonly number[])[place] as number]?.angle as number,
        })),
      };
    }
  }
  return (best as { landings: Landing[] }).landings;
}

/** Whether a point lies in the segment of entry `index` when the disc has turned by `rotation`. Used to check landings. */
export function pointInSegment(x: number, y: number, index: number, count: number, rotation: number): boolean {
  const radius = Math.hypot(x, y);
  if (radius > WHEEL_RADIUS || radius < WHEEL_HUB) return false;
  const clockwise = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360;
  const into = (((clockwise - rotation - index * segmentSize(count)) % 360) + 360) % 360;
  return count === 1 || into <= segmentSize(count);
}

/* -------------------------------------------------------------------------- scale */

/** The shortest a dart is drawn: about 50 CSS pixels where the wheel is large enough. A starting reference, not a fixed size. */
const MIN_DART_PIXELS = 50;
/** A dart is drawn 66 units long at scale 1, and a marker's radius is 13. */
const DART_UNITS = 66;
const MARKER_UNITS = 13;
/** Where the lab's sizes (set for a 234-unit wheel) are scaled to this wheel. Its dart ran from 1.03 to 1.85 of the drawing. */
const SMALLEST_DART = 1.03 * LAB;
const LARGEST_DART = 1.85 * LAB;

/** The factor a dart is drawn at, for a wheel whose view box is drawn `pixels` wide. Unmeasured is the smallest. */
export function dartScale(pixels: number): number {
  if (!(pixels > 0)) return SMALLEST_DART;
  return Math.max(SMALLEST_DART, Math.min(LARGEST_DART, (MIN_DART_PIXELS * 2 * HALF_VIEW) / (DART_UNITS * pixels)));
}

/** The factor the numbered marker is drawn at: never under about 10 CSS pixels of radius, and never a great deal larger. */
export function markerScale(pixels: number): number {
  if (!(pixels > 0)) return LAB;
  return Math.max(LAB, Math.min(1.45 * LAB, (10 * 2 * HALF_VIEW) / (MARKER_UNITS * pixels)));
}

/* -------------------------------------------------------------------------- flight */

/** The darts enter from this far outside the view box, along their shaft's line. */
const ENTRY = HALF_VIEW + 50;
/** How far a dart bows to one side on its way. */
const CURVE = 30 * LAB;
/** After the impact the shaft shivers for this long, in milliseconds. */
export const SETTLE_MS = 250;
/** The impact ring grows for this long. */
const RING_MS = 145;

export interface DartPose {
  readonly visible: boolean;
  /** Where the tip is, in the wheel's view box. */
  readonly x: number;
  readonly y: number;
  /** The direction the tip points, in degrees. */
  readonly degrees: number;
  /** A short line behind a dart in the air, or null. */
  readonly trail: { readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number } | null;
  /** The ring that spreads from the impact point, or null once it has faded or before the dart lands. */
  readonly ring: { readonly radius: number; readonly opacity: number } | null;
}

function flightAt(landing: Landing, progress: number): { x: number; y: number; degrees: number } {
  const dx = Math.cos(landing.tail);
  const dy = Math.sin(landing.tail);
  const reach = (from: number, along: number) => (along > 0 ? (ENTRY - from) / along : along < 0 ? (-ENTRY - from) / along : Infinity);
  const distance = Math.min(reach(landing.x, dx), reach(landing.y, dy));
  // Faster at the end than the start: the dart arrives with some weight behind it.
  const e = 0.62 * progress + 0.38 * progress * progress;
  const bow = CURVE * Math.sin(Math.PI * e) ** 2;
  const slope = CURVE * Math.PI * Math.sin(2 * Math.PI * e);
  return {
    x: landing.x + dx * distance * (1 - e) - dy * bow,
    y: landing.y + dy * distance * (1 - e) + dx * bow,
    degrees: (Math.atan2(-dy * distance + dx * slope, -dx * distance - dy * slope) * 180) / Math.PI,
  };
}

/**
 * The dart of `landing` `localMs` after it left, for a flight of `flightMs`. Before it leaves it is not shown. In the air it
 * follows a short curve to the impact point. After it, it stays exactly there at its resting angle, shivering for a
 * quarter of a second, and never changes size.
 */
export function dartPose(landing: Landing, localMs: number, flightMs: number): DartPose {
  if (localMs < 0) return { visible: false, x: landing.x, y: landing.y, degrees: 0, trail: null, ring: null };
  const progress = Math.min(1, localMs / flightMs);
  if (progress < 1) {
    const here = flightAt(landing, progress);
    const behind = flightAt(landing, Math.max(0, progress - 0.095));
    return { visible: true, x: here.x, y: here.y, degrees: here.degrees, trail: { x1: behind.x, y1: behind.y, x2: here.x, y2: here.y }, ring: null };
  }
  const since = localMs - flightMs;
  const shiver = since >= SETTLE_MS ? 0 : Math.sin(since * 0.07) * Math.exp(-since / 60) * 6;
  const grown = Math.min(1, since / RING_MS);
  return {
    visible: true, x: landing.x, y: landing.y, degrees: (landing.tail * 180) / Math.PI + 180 + shiver, trail: null,
    ring: grown < 1 ? { radius: 5 + 18 * grown, opacity: 0.55 * (1 - grown) } : null,
  };
}
