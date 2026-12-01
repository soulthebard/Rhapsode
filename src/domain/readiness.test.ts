import { expect, test } from "vitest";
import { parseReadinessDuration, readinessOwner, readinessView, remainingTime, transitionTimer } from "./readiness";
import type { Readiness } from "./readiness";
import { emptySnapshot } from "./model";
import { addToSession, updateQueue } from "./session-actions";
import type { QueueCommand } from "./queue";

const duration = 120_000;
const inactive: Readiness = { kind: "inactive" };

test("starts only by command and calculates elapsed time across missed background ticks", () => {
  expect(transitionTimer(inactive, "tick", 0, duration)).toBe(inactive);
  expect(remainingTime(inactive, 0, duration)).toBe(duration);
  const running = transitionTimer(inactive, "start", 1000, duration);
  expect(remainingTime(running, 90_000, duration)).toBe(31_000);
  expect(transitionTimer(running, "tick", 120_999, duration)).toBe(running);
  const expired = transitionTimer(running, "tick", 125_000, duration);
  expect(remainingTime(expired, 125_000, duration)).toBe(0);
  expect(expired.kind).toBe("expired");
  expect(transitionTimer(expired, "tick", 180_000, duration)).toBe(expired);
});

test("pause freezes the remaining time and resume creates a deadline from that value", () => {
  const running = transitionTimer(inactive, "start", 0, duration);
  const paused = transitionTimer(running, "pause", 90_000, duration);
  expect(remainingTime(paused, 200_000, duration)).toBe(30_000);
  expect(transitionTimer(paused, "tick", 200_000, duration)).toBe(paused);
  expect(transitionTimer(paused, "resume", 200_000, duration)).toEqual({ kind: "running", deadlineMs: 230_000 });
  expect(transitionTimer(running, "pause", 121_000, duration)).toEqual({ kind: "expired" });
});

test("stop, reset, and duration changes have explicit effects", () => {
  const running = transitionTimer(inactive, "start", 0, duration);
  expect(remainingTime(running, 30_000, 1000)).toBe(90_000);
  expect(transitionTimer(running, "reset", 30_000, 1000)).toEqual({ kind: "running", deadlineMs: 31_000 });
  expect(transitionTimer({ kind: "paused", remainingMs: 500 }, "reset", 30_000, duration))
    .toEqual({ kind: "paused", remainingMs: duration });
  expect(transitionTimer(running, "stop", 30_000, duration)).toEqual(inactive);
  expect(transitionTimer({ kind: "expired" }, "reset", 30_000, duration)).toEqual(inactive);
  expect(parseReadinessDuration(120)).toBe(duration);
  expect([0, -1, NaN, 3601, 2.5].map(parseReadinessDuration)).toEqual(Array(5).fill(undefined));
});

test("timer ownership distinguishes both the queue slot and the durable singer", () => {
  const current = readinessOwner({ id: "entry-a", singerId: "a" });
  expect(readinessOwner({ id: "entry-a", singerId: "a" })).toBe(current);
  expect(readinessOwner({ id: "entry-a", singerId: "b" })).not.toBe(current);
  expect(readinessOwner({ id: "entry-b", singerId: "a" })).not.toBe(current);
  expect(readinessOwner()).not.toBe(current);
});

test.each<QueueCommand>([
  { type: "advance" }, { type: "skip", entryId: "entry-a" },
  { type: "hold", entryId: "entry-a" }, { type: "boot", entryId: "entry-a" },
])("a committed $type for the current singer produces a new timer owner", (command) => {
  const initial = addToSession(emptySnapshot(), [], ["a", "b", "c"].map((id) => ({
    entryId: `entry-${id}`, newSingerId: `singer-${id}`, username: `voice_${id}`,
  }))).change;
  if (!initial) throw new Error("Test singers did not join");
  const current = readinessOwner(initial.snapshot.session.queue.active[0]);
  const updated = updateQueue(initial.snapshot, initial.history, command).change;
  expect(updated).toBeDefined();
  expect(readinessOwner(updated?.snapshot.session.queue.active[0])).not.toBe(current);
  const nextHeld = updateQueue(initial.snapshot, initial.history, { type: "hold", entryId: "entry-b" }).change;
  expect(readinessOwner(nextHeld?.snapshot.session.queue.active[0])).toBe(current);
});

test("the view shows the configured countdown, progress, and the final warning", () => {
  expect(readinessView(inactive, 0, duration, true))
    .toMatchObject({ phase: "inactive", display: "02:00", fraction: 0, canStop: false, canReset: false });
  expect(readinessView(inactive, 0, 3_600_000, true).display).toBe("60:00");
  const running = transitionTimer(inactive, "start", 0, duration);
  expect(readinessView(running, 30_000, duration, true))
    .toMatchObject({ phase: "running", display: "01:30", fraction: 0.75, main: { label: "Pause" } });
  expect(readinessView(running, 104_999, duration, true).phase).toBe("running");
  expect(readinessView(running, 105_000, duration, true))
    .toMatchObject({ phase: "warning", label: "Time nearly up", display: "00:15" });
});

test("paused, expired, and ownerless views keep the established controls", () => {
  const running = transitionTimer(inactive, "start", 0, duration);
  const paused = transitionTimer(running, "pause", 110_000, duration);
  expect(readinessView(paused, 500_000, duration, true))
    .toMatchObject({ phase: "paused", label: "Paused", display: "00:10", main: { label: "Resume", command: "resume" } });
  // Start stays available after expiry, matching the approved Phase 3 transitions.
  expect(readinessView({ kind: "expired" }, 0, duration, true)).toMatchObject({
    phase: "expired", display: "00:00", fraction: 0, canStop: true, canReset: true,
    main: { command: "start", enabled: true },
  });
  expect(readinessView(inactive, 0, duration, false))
    .toMatchObject({ phase: "unavailable", main: { enabled: false }, canStop: false, canReset: false });
  // The bar follows the length the countdown started with, even after the saved duration changes.
  expect(readinessView(running, 60_000, 17_000, true, duration)).toMatchObject({ fraction: 0.5, display: "01:00" });
  expect(readinessView(running, 0, 60_000, true).fraction).toBe(1);
});
