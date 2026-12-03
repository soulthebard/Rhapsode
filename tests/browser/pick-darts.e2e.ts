/**
 * Pick 3 as three darts thrown at a stationary wheel (Phase 7.1): the four speeds, the four motion preferences, where each
 * numbered marker lands, what clears the darts, and the sound. Selection itself is a domain concern with its own unit tests;
 * these check that the integrated page shows what was drawn, at the approved moments, and never moves or changes it.
 *
 * Time is the fake clock except in the audio tests, which run in real time and record when the page asked the audio engine
 * to start each sound. They cannot hear anything: they show what was queued and when, not what a speaker produced.
 */
import type { Locator, Page } from "@playwright/test";
import { expect, nowPlaying, openSeededApp, savedRecord, test } from "./support/app";

type Scope = Page | Locator;

const dialog = (page: Page) => page.getByRole("dialog", { name: "Song wheel" });
const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const spinButton = (scope: Scope) => scope.getByRole("button", { name: /^(Spin|Spinning…)$/ });
const pickButton = (scope: Scope) => scope.getByRole("button", { name: /^(Pick 3(?!:)|Throwing…)/ });
const wheelImage = (scope: Scope) => scope.getByRole("img", { name: /^Song wheel with / });
const results = (scope: Scope) => scope.getByRole("region", { name: "Latest: Pick 3" }).getByRole("radio");
const titles = (scope: Scope) => scope.getByRole("region", { name: "Latest: Pick 3" }).locator(".wheel-result__title").allTextContents();

/** The four profiles of the approved table. The flight time of a dart is also when it lands. */
const PROFILES = [
  { label: "Near simultaneous", speed: "near-simultaneous", starts: [0, 65, 130], flight: 320, total: 650 },
  { label: "Rapid", speed: "rapid", starts: [0, 200, 400], flight: 260, total: 850 },
  { label: "Staggered", speed: "staggered", starts: [0, 300, 600], flight: 350, total: 1200 },
  { label: "Deliberate", speed: "deliberate", starts: [0, 450, 900], flight: 450, total: 1650 },
] as const;

const SPEED_KEY = "rhapsode.wheel-pick-speed";
const MOTION_KEY = "rhapsode.wheel-pick-motion";

/** Starts a page with the given preferences already saved, as if chosen earlier. A later change in the page is kept. */
async function savedPreferences(page: Page, speed?: string, motion?: string) {
  await page.addInitScript(([speedKey, motionKey, chosenSpeed, chosenMotion]) => {
    if (chosenSpeed && localStorage.getItem(speedKey as string) === null) localStorage.setItem(speedKey as string, chosenSpeed);
    if (chosenMotion && localStorage.getItem(motionKey as string) === null) localStorage.setItem(motionKey as string, chosenMotion);
  }, [SPEED_KEY, MOTION_KEY, speed ?? "", motion ?? ""]);
}

/**
 * React schedules its work on message events, which the fake clock does not control. A few round trips let a pending
 * render and its effects finish, so a timer set by one is set before the clock moves again.
 */
async function settle(page: Page) {
  for (let hop = 0; hop < 4; hop += 1) {
    await page.evaluate(() => new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(0);
    }));
  }
}

async function freezeClock(page: Page) {
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await settle(page);
}

async function advance(page: Page, ms: number) {
  await page.clock.runFor(ms);
  await settle(page);
}

async function openDashboardWheel(page: Page) {
  await panel(page).getByRole("button", { name: /Song wheel/ }).first().click();
  await expect(dialog(page)).toBeVisible();
  return dialog(page);
}

/** Opens the public wheel on a fake clock. A selection link puts exactly its songs on the wheel. */
async function openPublicWheel(page: Page, hash = "") {
  await page.clock.install();
  await page.goto(`/wheel/${hash}`);
  await expect(wheelImage(page)).toBeVisible();
  await freezeClock(page);
}

async function pick(page: Page, scope: Scope) {
  await pickButton(scope).click();
  await settle(page);
}

interface Geometry {
  readonly rotation: number;
  /** The segments on the disc. */
  readonly count: number;
  readonly markers: readonly { readonly number: number; readonly x: number; readonly y: number }[];
  /** The text of each label, in segment order. A crowded wheel has none. */
  readonly labels: readonly string[];
  /** Segments outlined as landed. */
  readonly outlined: number;
  readonly darts: number;
}

/** What is drawn on the wheel right now, read from the page. */
const geometry = (page: Page): Promise<Geometry> => page.evaluate(() => {
  const disc = document.querySelector(".wheel__disc");
  const rotation = Number(/rotate\(([^)]+)\)/.exec(disc?.getAttribute("transform") ?? "")?.[1] ?? 0);
  const count = [...(disc?.children ?? [])].filter((element) => element.tagName === "path" && element.getAttribute("stroke-width") === "1").length;
  const markers = [...document.querySelectorAll("[data-marker]")].map((element) => {
    const at = /translate\((-?[\d.]+) (-?[\d.]+)\)/.exec(element.getAttribute("transform") ?? "");
    return { number: Number(element.getAttribute("data-marker")), x: Number(at?.[1]), y: Number(at?.[2]) };
  });
  return {
    rotation, count, markers,
    labels: [...document.querySelectorAll(".wheel__label")].map((element) => element.textContent ?? ""),
    outlined: disc?.querySelectorAll('path[stroke="#FFFFFF"]').length ?? 0,
    darts: document.querySelectorAll("[data-dart]").length,
  };
});

/** Where a marker sits among the segments, as a position on the disc: which segment, and how far across it. */
function placeOf(marker: { x: number; y: number }, { rotation, count }: Geometry) {
  const view = (Math.atan2(marker.x, -marker.y) * 180) / Math.PI;
  const onDisc = (((view - rotation) % 360) + 360) % 360;
  const size = 360 / count;
  return { segment: Math.floor(onDisc / size), across: (onDisc % size) / size, radius: Math.hypot(marker.x, marker.y) };
}

/** Checks that marker n sits inside the segment of result n, and that nothing was moved off the view. */
async function expectMarkersOnTheirSongs(page: Page, scope: Scope, expected: number) {
  const drawn = await geometry(page);
  const names = await titles(scope);
  expect(drawn.markers.map(({ number }) => number)).toEqual(Array.from({ length: expected }, (_, index) => index + 1));
  expect(names).toHaveLength(expected);
  const segments = new Set<number>();
  drawn.markers.forEach((marker, index) => {
    const where = placeOf(marker, drawn);
    // Inside its own segment, clear of both edges, on the wheel's face and inside the view.
    expect(where.across, `marker ${marker.number} is across its segment`).toBeGreaterThan(0.05);
    expect(where.across).toBeLessThan(0.95);
    expect(where.radius).toBeLessThan(240);
    expect(Math.abs(marker.x)).toBeLessThanOrEqual(250);
    expect(Math.abs(marker.y)).toBeLessThanOrEqual(250);
    segments.add(where.segment);
    if (drawn.labels.length) {
      const label = (drawn.labels[where.segment] ?? "").replace(/…$/, "");
      expect(names[index]?.startsWith(label), `marker ${marker.number} is on “${label}”, result ${marker.number} is “${names[index]}”`).toBe(true);
    }
  });
  expect(segments.size, "each dart is on a different song").toBe(expected);
  expect(drawn.outlined).toBe(expected);
}

for (const profile of PROFILES) {
  test(`the ${profile.label} speed reveals each result as its dart lands and ends at ${profile.total} ms`, async ({ page }) => {
    await savedPreferences(page, profile.speed);
    await openPublicWheel(page);
    const before = await geometry(page);
    await pick(page, page);
    await expect(pickButton(page)).toBeDisabled();
    // Three darts are in the air and none has landed.
    expect((await geometry(page)).darts).toBe(3);
    await expect(results(page)).toHaveCount(0);

    let elapsed = 0;
    for (let place = 0; place < 3; place += 1) {
      const lands = (profile.starts[place] as number) + profile.flight;
      await advance(page, lands - 1 - elapsed);
      await expect(results(page), `before dart ${place + 1} lands`).toHaveCount(place);
      await advance(page, 1);
      await expect(results(page), `as dart ${place + 1} lands`).toHaveCount(place + 1);
      elapsed = lands;
    }
    // The last dart has landed, but the sequence runs to its total, and nothing else can start until then.
    expect(elapsed).toBeLessThanOrEqual(profile.total);
    if (elapsed < profile.total) {
      await advance(page, profile.total - 1 - elapsed);
      await expect(wheelImage(page)).toBeVisible();
      await expect(page.getByRole("button", { name: "Throwing…" })).toBeDisabled();
      await advance(page, 1);
    }
    await expect(pickButton(page)).toBeEnabled();
    await expect(pickButton(page)).toHaveText("Pick 3");

    // The wheel did not turn, and all of its songs stayed on it.
    const after = await geometry(page);
    expect(after.rotation).toBe(before.rotation);
    expect(after.count).toBe(before.count);
    await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 40 songs");
    expect(new Set(await titles(page)).size).toBe(3);
  });
}

for (const { name, hash, songs } of [
  { name: "sparse", hash: "#sel=1.BwAAAAAAAA", songs: 3 },
  { name: "ordinary", hash: "", songs: 40 },
  { name: "dense", hash: "#sel=1.________Aw", songs: 50 },
] as const) {
  test(`on a ${name} wheel of ${songs} songs, each numbered marker is inside the segment of its result`, async ({ page }) => {
    await openPublicWheel(page, hash);
    await expect(wheelImage(page)).toHaveAccessibleName(`Song wheel with ${songs} songs`);
    await pick(page, page);
    await advance(page, 1650);
    await expect(pickButton(page)).toBeEnabled();
    await expectMarkersOnTheirSongs(page, page, 3);
    // A result's number is what its marker says.
    await expect(page.getByRole("region", { name: "Latest: Pick 3" }).locator(".wheel-result__number")).toHaveText(["Dart 1:", "Dart 2:", "Dart 3:"]);
    // Still all of its songs, and every result stays selectable.
    await expect(wheelImage(page)).toHaveAccessibleName(`Song wheel with ${songs} songs`);
    await expect(results(page).first()).toBeEnabled();
  });
}

test("a three-song wheel throws at all three of its songs, three adjacent winners, each in its own segment", async ({ page }) => {
  await openPublicWheel(page, "#sel=1.BwAAAAAAAA");
  await pick(page, page);
  await advance(page, 1650);
  const drawn = await geometry(page);
  expect(drawn.count).toBe(3);
  expect(new Set(drawn.markers.map((marker) => placeOf(marker, drawn).segment))).toEqual(new Set([0, 1, 2]));
  expect(new Set(await titles(page)).size).toBe(3);
});

test("a new Pick 3 clears the last one's darts, and darts never pile up", async ({ page }) => {
  await openPublicWheel(page);
  await pick(page, page);
  await advance(page, 1650);
  expect((await geometry(page)).markers).toHaveLength(3);
  await pick(page, page);
  // The draw is made and the old markers are gone at once; only the three new darts are in the air.
  let drawn = await geometry(page);
  expect(drawn.markers).toHaveLength(0);
  expect(drawn.darts).toBe(3);
  await advance(page, 1650);
  drawn = await geometry(page);
  expect(drawn.markers).toHaveLength(3);
  expect(drawn.darts).toBe(3);
  await expect(page.getByRole("heading", { name: "Earlier results" })).toBeVisible();
});

test("a Spin clears the darts and turns the wheel for exactly 3,000 ms, whatever Pick 3 is set to", async ({ page }) => {
  await savedPreferences(page, "near-simultaneous", "none");
  await openPublicWheel(page);
  await pick(page, page);
  expect((await geometry(page)).markers).toHaveLength(3);
  const rotation = (await geometry(page)).rotation;
  await spinButton(page).click();
  await settle(page);
  expect((await geometry(page)).markers).toHaveLength(0);
  await expect(spinButton(page)).toHaveText("Spinning…");
  await advance(page, 1500);
  expect((await geometry(page)).rotation).not.toBe(rotation);
  await advance(page, 1499);
  await expect(spinButton(page)).toHaveText("Spinning…");
  await advance(page, 1);
  await expect(spinButton(page)).toBeEnabled();
  expect((await geometry(page)).outlined).toBe(1);
});

test.describe("motion preferences", () => {
  test("Follow system under a reduced-motion setting shows numbered markers at the chosen pace and no flying dart", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPublicWheel(page);
    const before = await geometry(page);
    await pick(page, page);
    expect((await geometry(page)).darts).toBe(0);
    await advance(page, 449);
    await expect(results(page)).toHaveCount(0);
    await advance(page, 1);
    await expect(results(page)).toHaveCount(1);
    expect((await geometry(page)).markers).toHaveLength(1);
    await advance(page, 450);
    expect((await geometry(page)).markers).toHaveLength(2);
    await advance(page, 450);
    expect((await geometry(page)).markers).toHaveLength(3);
    await expect(pickButton(page)).toBeDisabled();
    await advance(page, 300);
    await expect(pickButton(page)).toBeEnabled();
    const after = await geometry(page);
    expect(after.darts).toBe(0);
    expect(after.rotation).toBe(before.rotation);
    await expectMarkersOnTheirSongs(page, page, 3);
  });

  test("Full animation flies the darts even when the system asks for reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await savedPreferences(page, undefined, "full");
    await openPublicWheel(page);
    await pick(page, page);
    expect((await geometry(page)).darts).toBe(3);
    await advance(page, 1650);
    await expect(pickButton(page)).toBeEnabled();
    expect((await geometry(page)).markers).toHaveLength(3);
  });

  test("Reduced motion shows no flying dart even when the system allows motion, and keeps the cadence", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await savedPreferences(page, "rapid", "reduced");
    await openPublicWheel(page);
    await pick(page, page);
    expect((await geometry(page)).darts).toBe(0);
    await advance(page, 259);
    await expect(results(page)).toHaveCount(0);
    await advance(page, 1);
    await expect(results(page)).toHaveCount(1);
    await advance(page, 200);
    await expect(results(page)).toHaveCount(2);
    await advance(page, 200);
    await expect(results(page)).toHaveCount(3);
    await advance(page, 190);
    await expect(pickButton(page)).toBeEnabled();
  });

  test("No animation reveals all three results and markers at once, with the same draw rules", async ({ page }) => {
    await savedPreferences(page, undefined, "none");
    await openPublicWheel(page);
    const before = await geometry(page);
    await pickButton(page).click();
    await settle(page);
    // Nothing to wait for: no clock has moved.
    await expect(results(page)).toHaveCount(3);
    await expect(pickButton(page)).toBeEnabled();
    const after = await geometry(page);
    expect(after.darts).toBe(0);
    expect(after.rotation).toBe(before.rotation);
    expect(after.markers).toHaveLength(3);
    await expectMarkersOnTheirSongs(page, page, 3);
    expect(new Set(await titles(page)).size).toBe(3);
    // Nothing is committed: the results are only listed.
    await expect(page.getByRole("region", { name: "Chosen song" })).toHaveCount(0);
  });
});

test.describe("preferences", () => {
  test("the public wheel's popover chooses speed and motion, they survive a reload, and the page keeps only its own keys", async ({ page }) => {
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await expect(page.getByRole("button", { name: "Pick 3: Deliberate" })).toBeVisible();
    await page.getByRole("button", { name: "Pick 3: Deliberate" }).click();
    const choice = page.getByRole("dialog", { name: "Pick 3 presentation" });
    await expect(choice.getByRole("radio", { name: /^Deliberate/ })).toBeChecked();
    await expect(choice.getByRole("radio", { name: /^Follow system/ })).toBeChecked();
    await choice.getByRole("radio", { name: /^Staggered/ }).check();
    await choice.getByRole("radio", { name: /^Reduced motion/ }).check();
    await page.keyboard.press("Escape");
    await expect(choice).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pick 3: Staggered" })).toBeFocused();
    expect(await page.evaluate(() => Object.keys(localStorage).sort())).toEqual([MOTION_KEY, SPEED_KEY]);
    expect(await page.evaluate(([speed, motion]) => [localStorage.getItem(speed as string), localStorage.getItem(motion as string)], [SPEED_KEY, MOTION_KEY])).toEqual(["staggered", "reduced"]);

    await page.reload();
    await expect(page.getByRole("button", { name: "Pick 3: Staggered" })).toBeVisible();
    await page.getByRole("button", { name: "Pick 3: Staggered" }).click();
    await expect(page.getByRole("dialog", { name: "Pick 3 presentation" }).getByRole("radio", { name: /^Reduced motion/ })).toBeChecked();
    // The public wheel opens no database, and Reset wheel leaves the choice alone.
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Reset wheel" }).click();
    await expect(page.getByRole("button", { name: "Pick 3: Staggered" })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), SPEED_KEY)).toBe("staggered");
  });

  test("a stored value that is not a choice falls back to the defaults", async ({ page }) => {
    await page.addInitScript(([speed, motion]) => {
      localStorage.setItem(speed as string, "ludicrous");
      localStorage.setItem(motion as string, "wobble");
    }, [SPEED_KEY, MOTION_KEY]);
    await page.goto("/wheel/");
    await expect(page.getByRole("button", { name: "Pick 3: Deliberate" })).toBeVisible();
    await page.getByRole("button", { name: "Pick 3: Deliberate" }).click();
    await expect(page.getByRole("dialog", { name: "Pick 3 presentation" }).getByRole("radio", { name: /^Follow system/ })).toBeChecked();
  });

  test("Settings offers the same choice, the wheel in the dashboard follows it, and it persists", async ({ page }) => {
    await openSeededApp(page);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const card = page.getByRole("region", { name: "Pick 3 presentation" });
    await expect(card.getByRole("radio", { name: /^Deliberate/ })).toBeChecked();
    await card.getByRole("radio", { name: /^Rapid/ }).check();
    await card.getByRole("radio", { name: /^No animation/ }).check();
    await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
    const wheel = await openDashboardWheel(page);
    await expect(wheel.getByRole("button", { name: "Pick 3: Rapid" })).toBeVisible();
    await pickButton(wheel).click();
    // No animation: the three results are there at once.
    await expect(results(wheel)).toHaveCount(3);
    await page.reload();
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await expect(page.getByRole("region", { name: "Pick 3 presentation" }).getByRole("radio", { name: /^Rapid/ })).toBeChecked();
    await expect(page.getByRole("region", { name: "Pick 3 presentation" }).getByRole("radio", { name: /^No animation/ })).toBeChecked();
  });

  test("a browser that cannot save a choice still uses it for the visit and says so", async ({ page }) => {
    await page.addInitScript(() => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
        if (key.startsWith("rhapsode.wheel-pick")) throw new DOMException("Full.", "QuotaExceededError");
        return set.call(this, key, value);
      };
    });
    await page.goto("/wheel/");
    await page.getByRole("button", { name: "Pick 3: Deliberate" }).click();
    await page.getByRole("dialog", { name: "Pick 3 presentation" }).getByRole("radio", { name: /^Rapid/ }).check();
    await expect(page.getByText("This browser could not remember the Pick 3 speed.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Pick 3: Rapid" })).toBeVisible();
    expect(await page.evaluate((key) => localStorage.getItem(key), SPEED_KEY)).toBeNull();
  });
});

test.describe("lifecycle", () => {
  test("a change to what is eligible clears the markers and keeps the results selectable", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    const wheel = await openDashboardWheel(page);
    await freezeClock(page);
    await pick(page, wheel);
    await advance(page, 1650);
    await expect(pickButton(wheel)).toBeEnabled();
    expect((await geometry(page)).markers).toHaveLength(3);
    const names = await titles(wheel);

    await wheel.getByRole("button", { name: "Shuffle" }).click();
    await settle(page);
    const shuffled = await geometry(page);
    expect(shuffled.markers).toHaveLength(0);
    expect(shuffled.outlined).toBe(0);
    expect(await titles(wheel)).toEqual(names);
    await expect(results(wheel).first()).toBeEnabled();
    // The wheel can be used again at once, and the earlier results stay.
    await pick(page, wheel);
    await advance(page, 1650);
    await expect(wheel.getByRole("heading", { name: "Earlier results" })).toBeVisible();
    expect((await geometry(page)).markers).toHaveLength(3);
  });

  test("filters and shuffling are held back while the darts are in the air", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    const wheel = await openDashboardWheel(page);
    await freezeClock(page);
    await pick(page, wheel);
    // The first dart is still in the air, and the filters are still open.
    await advance(page, 200);
    await expect(wheel.getByRole("button", { name: "Clear all" })).toBeDisabled();
    await expect(wheel.getByRole("button", { name: "Shuffle" })).toBeDisabled();
    await expect(spinButton(wheel)).toBeDisabled();
    await expect(pickButton(wheel)).toBeDisabled();
    // Even after the last dart has landed, nothing can change until the sequence ends.
    await advance(page, 1400);
    await expect(wheel.getByRole("button", { name: "Shuffle" })).toBeDisabled();
    await advance(page, 50);
    await expect(wheel.getByRole("button", { name: "Shuffle" })).toBeEnabled();
    await expect(spinButton(wheel)).toBeEnabled();
  });

  test("closing the wheel mid-flight ends the sequence, and reopening shows a clean wheel with nothing arriving late", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    const wheel = await openDashboardWheel(page);
    await freezeClock(page);
    await pick(page, wheel);
    await advance(page, 600);
    await expect(results(wheel)).toHaveCount(1);
    await wheel.getByRole("button", { name: "Close wheel" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await advance(page, 3000);
    const reopened = await openDashboardWheel(page);
    expect((await geometry(page)).markers).toHaveLength(0);
    expect((await geometry(page)).darts).toBe(0);
    await expect(reopened.getByRole("region", { name: "Latest: Pick 3" })).toHaveCount(0);
    await expect(pickButton(reopened)).toBeEnabled();
    await pick(page, reopened);
    await advance(page, 1650);
    await expect(results(reopened)).toHaveCount(3);
  });

  test("a new turn starts the wheel over: the darts, the temporary order and the results are gone, and the next Pick 3 works", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    const wheel = await openDashboardWheel(page);
    await freezeClock(page);
    await wheel.getByRole("button", { name: "Shuffle" }).click();
    await pick(page, wheel);
    await advance(page, 1650);
    expect((await geometry(page)).markers).toHaveLength(3);
    await expect(results(wheel)).toHaveCount(3);
    // Closing keeps the order for the turn and clears the darts and results, as before.
    await wheel.getByRole("button", { name: "Close wheel" }).click();
    await openDashboardWheel(page);
    await expect(wheel.getByText("40 songs on the wheel, shuffled")).toBeVisible();
    expect((await geometry(page)).markers).toHaveLength(0);
    await pick(page, wheel);
    await advance(page, 1650);
    expect((await geometry(page)).markers).toHaveLength(3);
    await wheel.getByRole("button", { name: "Close wheel" }).click();

    // The turn changes: the manager advances to the next singer.
    await page.getByRole("button", { name: "Advance", exact: true }).click();
    await expect(nowPlaying(page).getByRole("button", { name: "More actions for tidewright" })).toBeVisible();
    await openDashboardWheel(page);
    await expect(wheel.getByText("40 songs on the wheel")).toBeVisible();
    await expect(wheel.getByText("shuffled")).toHaveCount(0);
    await expect(wheel.getByRole("region", { name: /^Latest/ })).toHaveCount(0);
    const fresh = await geometry(page);
    expect(fresh.markers).toHaveLength(0);
    expect(fresh.darts).toBe(0);
    expect(fresh.outlined).toBe(0);
    expect(fresh.rotation).toBe(0);
    await expect(pickButton(wheel)).toBeEnabled();
    await pick(page, wheel);
    await advance(page, 1650);
    await expectMarkersOnTheirSongs(page, wheel, 3);
  });

  test("a turn cannot change while a sequence is active: the page behind the wheel is inert and Undo is disabled", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    // Something to undo, so that Ctrl+Z would act if the page allowed it.
    await page.getByRole("button", { name: "Advance", exact: true }).click();
    await expect(nowPlaying(page).getByRole("button", { name: "More actions for tidewright" })).toBeVisible();
    const wheel = await openDashboardWheel(page);
    await freezeClock(page);
    const saved = await savedRecord(page);
    await pick(page, wheel);
    await advance(page, 500);
    await expect(results(wheel)).toHaveCount(1);
    // Neither the queue's controls nor the keyboard shortcut can reach the turn.
    // A click at the Advance button lands on the modal's backdrop, not on the button.
    const covered = await page.getByRole("button", { name: "Advance", exact: true }).evaluate((element) => {
      const box = element.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return hit !== null && hit !== element && !element.contains(hit);
    });
    expect(covered).toBe(true);
    await page.keyboard.press("Control+z");
    await settle(page);
    expect(await savedRecord(page)).toEqual(saved);
    await expect(dialog(page)).toBeVisible();
    await advance(page, 1150);
    await expect(results(wheel)).toHaveCount(3);
    expect((await geometry(page)).markers).toHaveLength(3);
    expect(await savedRecord(page)).toEqual(saved);
  });

  test("Reset wheel on the public page clears the results and darts and keeps the preferences", async ({ page }) => {
    await savedPreferences(page, "rapid", "full");
    await openPublicWheel(page);
    await pick(page, page);
    await advance(page, 850);
    expect((await geometry(page)).markers).toHaveLength(3);
    await page.getByRole("button", { name: "Reset wheel" }).click();
    await settle(page);
    const drawn = await geometry(page);
    expect(drawn.markers).toHaveLength(0);
    expect(drawn.rotation).toBe(0);
    await expect(page.getByRole("region", { name: "Latest: Pick 3" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pick 3: Rapid" })).toBeVisible();
    // Resetting in mid-flight stops the sequence as well.
    await pick(page, page);
    await advance(page, 300);
    await expect(pickButton(page)).toBeDisabled();
    await expect(page.getByRole("button", { name: "Reset wheel" })).toBeEnabled();
    await page.getByRole("button", { name: "Reset wheel" }).click();
    await advance(page, 3000);
    expect((await geometry(page)).markers).toHaveLength(0);
    await expect(results(page)).toHaveCount(0);
  });

  test("resizing during flight and after impact never redraws, and the markers stay on their songs", async ({ page }) => {
    await openPublicWheel(page);
    await pick(page, page);
    await advance(page, 500);
    const first = (await titles(page))[0];
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    await advance(page, 400);
    await expect(results(page)).toHaveCount(2);
    await page.setViewportSize({ width: 1280, height: 800 });
    await settle(page);
    await advance(page, 750);
    await expect(pickButton(page)).toBeEnabled();
    await expect(results(page)).toHaveCount(3);
    expect((await titles(page))[0]).toBe(first);
    const settled = await geometry(page);
    await expectMarkersOnTheirSongs(page, page, 3);
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    const narrow = await geometry(page);
    expect(narrow.markers.map(({ x, y }) => [x, y])).toEqual(settled.markers.map(({ x, y }) => [x, y]));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });

  test("fullscreen in the window-filling view keeps the sequence and its outcome", async ({ page }) => {
    await page.addInitScript(() => { HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error("Not allowed.")); });
    await openPublicWheel(page);
    await pick(page, page);
    await advance(page, 500);
    const first = (await titles(page))[0];
    await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
    await settle(page);
    await advance(page, 1150);
    await expect(pickButton(page)).toBeEnabled();
    await expect(results(page)).toHaveCount(3);
    expect((await titles(page))[0]).toBe(first);
    await expectMarkersOnTheirSongs(page, page, 3);
    await page.getByRole("button", { name: "Exit fullscreen" }).click();
    await expectMarkersOnTheirSongs(page, page, 3);
  });

  test("native fullscreen keeps the markers, and a result is still chosen from the list by its radio", async ({ page }) => {
    await openPublicWheel(page);
    await pick(page, page);
    await advance(page, 1650);
    await page.getByRole("button", { name: "Fullscreen", exact: true }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? null)).toBe("wheel-page");
    await expectMarkersOnTheirSongs(page, page, 3);
    await page.getByRole("button", { name: "Exit fullscreen" }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? null)).toBe(null);
    // A result is chosen from the list by its radio, and it is still named in full.
    const names = await titles(page);
    await page.getByRole("radio", { name: new RegExp(`${names[1]?.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) }).check();
    await expect(page.getByRole("button", { name: `Select “${names[1]}”` })).toBeEnabled();
  });

  test("Pick 3 is unavailable below three songs and available at exactly three", async ({ page }) => {
    await openPublicWheel(page, "#sel=1.BwAAAAAAAA");
    await expect(pickButton(page)).toBeEnabled();
    await page.getByRole("button", { name: "Clear all" }).click();
    await expect(pickButton(page)).toBeDisabled();
    await expect(page.getByText("No songs are eligible, so there is nothing to spin.")).toBeVisible();
  });
});

interface Started { readonly kind: string; readonly at: number }
interface Recording {
  readonly starts: Started[];
  /** Sounds the page ended on the spot, which is how it cuts one off. A stop at a planned time is not recorded. */
  readonly cutOffs: Started[];
  clicked: number;
  /** Set by `muteAtFirstImpact`: how many sounds had started, and been cut off, at the instant the page was muted. */
  mutedAt?: { readonly starts: number; readonly cutOffsBefore: number };
}

interface RecordOptions {
  /** Mutes the wheel from inside the page, the moment the first impact starts, so the test never races its own polling. */
  readonly muteAtFirstImpact?: boolean;
}

/** Records every sound the page starts, and the moment of the last click, from before the page's scripts run. */
async function recordSounds(page: Page, options: RecordOptions = {}) {
  await page.addInitScript(({ muteAtFirstImpact }) => {
    const recording: { starts: { kind: string; at: number }[]; cutOffs: { kind: string; at: number }[]; clicked: number;
      mutedAt?: { starts: number; cutOffsBefore: number } } = { starts: [], cutOffs: [], clicked: 0 };
    Object.assign(window, { __recording: recording });
    document.addEventListener("click", () => { recording.clicked = performance.now(); }, true);
    const stopTone = OscillatorNode.prototype.stop;
    OscillatorNode.prototype.stop = function (this: OscillatorNode, when?: number) {
      if (when === undefined) recording.cutOffs.push({ kind: this.type, at: performance.now() });
      return stopTone.call(this, when);
    };
    const stopNoise = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (this: AudioBufferSourceNode, when?: number) {
      if (when === undefined) recording.cutOffs.push({ kind: "noise", at: performance.now() });
      return stopNoise.call(this, when);
    };
    // Oscillators start through the shared base class, and a buffer source through its own method.
    const startTone = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      const now = this.context.currentTime;
      recording.starts.push({ kind: this.type, at: performance.now() + ((when ?? now) - now) * 1000 });
      const started = startTone.call(this, when);
      // The first impact has just started. Muting in the next microtask lets the rest of that impact's sounds (its crack)
      // start first, as they do for a real click, and is before the page's next timer, so it is between two landings.
      if (muteAtFirstImpact && this.type === "triangle" && !recording.mutedAt) {
        recording.mutedAt = { starts: -1, cutOffsBefore: -1 };
        queueMicrotask(() => {
          const mute = [...document.querySelectorAll("button")].find((button) => (button.getAttribute("aria-label") ?? "").startsWith("Wheel sounds are on"));
          recording.mutedAt = { starts: recording.starts.length, cutOffsBefore: recording.cutOffs.length };
          mute?.click();
        });
      }
      return started;
    };
    const startNoise = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, when?: number, offset?: number) {
      const now = this.context.currentTime;
      recording.starts.push({ kind: "noise", at: performance.now() + ((when ?? now) - now) * 1000 });
      return startNoise.call(this, when, offset);
    };
  }, { muteAtFirstImpact: options.muteAtFirstImpact === true });
}

const recording = (page: Page) => page.evaluate(() => (window as unknown as { __recording: Recording }).__recording);

/** The sounds of the last click, as milliseconds after it. */
async function soundsAfterClick(page: Page) {
  const { starts, clicked } = await recording(page);
  return starts.map(({ kind, at }) => ({ kind, at: at - clicked }));
}

test.describe("sound, in real time", () => {
  // These measure real delays, so they do not compete with one another for the machine.
  test.describe.configure({ mode: "serial" });

  test("a Deliberate Pick 3 thocks once at each landing, with no flight sound, then plays the result cue after the last", async ({ page }) => {
    await recordSounds(page);
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await pickButton(page).click();
    await expect(pickButton(page)).toBeEnabled({ timeout: 5000 });
    const sounds = await soundsAfterClick(page);
    const impacts = sounds.filter(({ kind }) => kind === "triangle").map(({ at }) => at);
    const cue = sounds.filter(({ kind }) => kind === "sine").map(({ at }) => at);
    expect(impacts).toHaveLength(3);
    [450, 900, 1350].forEach((planned, index) => expect(Math.abs((impacts[index] as number) - planned), `impact ${index + 1}`).toBeLessThan(250));
    // The crack of each impact is a noise burst with it, and nothing sounds before the first landing: no flight sound.
    expect(sounds.filter(({ kind }) => kind === "noise")).toHaveLength(3);
    expect(Math.min(...sounds.map(({ at }) => at))).toBeGreaterThan(200);
    // The established cue comes at the end of the sequence, after the last impact.
    expect(cue.length).toBeGreaterThan(0);
    expect(Math.abs(Math.min(...cue) - 1650)).toBeLessThan(250);
    expect(Math.min(...cue)).toBeGreaterThan(impacts[2] as number);
    expect(sounds.filter(({ kind }) => kind !== "triangle" && kind !== "sine" && kind !== "noise")).toEqual([]);
  });

  test("Reduced motion keeps the impacts, and No animation plays only the cue, at once", async ({ page }) => {
    await savedPreferences(page, "rapid", "reduced");
    await recordSounds(page);
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await pickButton(page).click();
    await expect(pickButton(page)).toBeEnabled({ timeout: 5000 });
    let sounds = await soundsAfterClick(page);
    expect(sounds.filter(({ kind }) => kind === "triangle")).toHaveLength(3);
    expect(sounds.filter(({ kind }) => kind === "sine").length).toBeGreaterThan(0);

    await page.getByRole("button", { name: "Pick 3: Rapid" }).click();
    await page.getByRole("dialog", { name: "Pick 3 presentation" }).getByRole("radio", { name: /^No animation/ }).check();
    await page.keyboard.press("Escape");
    await page.evaluate(() => { (window as unknown as { __recording: Recording }).__recording.starts.length = 0; });
    await pickButton(page).click();
    await expect(results(page)).toHaveCount(3);
    await page.waitForTimeout(600);
    sounds = await soundsAfterClick(page);
    expect(sounds.filter(({ kind }) => kind === "triangle" || kind === "noise")).toEqual([]);
    expect(sounds.filter(({ kind }) => kind === "sine").length).toBeGreaterThan(0);
    expect(Math.min(...sounds.map(({ at }) => at))).toBeLessThan(300);
  });

  test("a muted wheel starts no sound for Pick 3", async ({ page }) => {
    await recordSounds(page);
    await page.goto("/wheel/");
    await page.getByRole("button", { name: /^Wheel sounds are on/ }).click();
    await expect(page.getByRole("button", { name: /^Wheel sounds are muted/ })).toBeVisible();
    await pickButton(page).click();
    await expect(pickButton(page)).toBeEnabled({ timeout: 5000 });
    expect((await recording(page)).starts).toEqual([]);
    await expect(results(page)).toHaveCount(3);
  });

  test("muting during the sequence silences the rest of it", async ({ page }) => {
    await recordSounds(page);
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await pickButton(page).click();
    await expect.poll(async () => (await recording(page)).starts.length).toBeGreaterThan(0);
    await page.getByRole("button", { name: /^Wheel sounds are on/ }).click();
    const atMute = (await recording(page)).starts.length;
    await expect(pickButton(page)).toBeEnabled({ timeout: 5000 });
    expect((await recording(page)).starts.length).toBe(atMute);
  });

  test("muting while the result cue is sounding cuts it off", async ({ page }) => {
    await recordSounds(page);
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await pickButton(page).click();
    // The cue's first note has started: it rings for about 0.4 s, and the page is muted inside that.
    await expect.poll(async () => (await recording(page)).starts.filter(({ kind }) => kind === "sine").length, { timeout: 5000 }).toBeGreaterThan(0);
    await page.getByRole("button", { name: /^Wheel sounds are on/ }).click();
    const { cutOffs } = await recording(page);
    expect(cutOffs.filter(({ kind }) => kind === "sine").length).toBeGreaterThanOrEqual(2);
    // The impacts had finished by themselves, so nothing else was cut.
    expect(cutOffs.filter(({ kind }) => kind === "triangle").length).toBeLessThanOrEqual(3);
  });

  test("muting between two landings cuts off the impact that is queued or ringing, and the two that follow never start", async ({ page }) => {
    // The page mutes itself the instant the first impact starts, so the test does not poll for a moment that lasts under
    // half a second, which a slow sample can miss.
    await recordSounds(page, { muteAtFirstImpact: true });
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await pickButton(page).click();
    await expect(page.getByRole("button", { name: /^Wheel sounds are muted/ })).toBeVisible({ timeout: 5000 });
    const { mutedAt, starts, cutOffs } = await recording(page);
    // It was muted with exactly one impact started (and its crack), before the second landing.
    expect(mutedAt?.starts).toBeGreaterThan(0);
    expect(starts.slice(0, mutedAt?.starts).filter(({ kind }) => kind === "triangle")).toHaveLength(1);
    // The impact that was ringing or queued was ended on the spot.
    expect(cutOffs.length).toBeGreaterThan(mutedAt?.cutOffsBefore ?? Infinity);
    // The sequence runs to its end, and nothing more starts: not the two impacts that follow, and not the result cue.
    await expect(pickButton(page)).toBeEnabled({ timeout: 5000 });
    await expect(results(page)).toHaveCount(3);
    await page.waitForTimeout(600);
    const after = await recording(page);
    expect(after.starts.length).toBe(mutedAt?.starts);
    expect(after.starts.filter(({ kind }) => kind === "triangle")).toHaveLength(1);
    expect(after.starts.filter(({ kind }) => kind === "sine")).toHaveLength(0);
  });

  test("closing the dashboard wheel mid-sequence cancels the sounds still waiting", async ({ page }) => {
    await recordSounds(page);
    await openSeededApp(page);
    const wheel = await openDashboardWheel(page);
    await pickButton(wheel).click();
    await expect.poll(async () => (await recording(page)).starts.length).toBeGreaterThan(0);
    await wheel.getByRole("button", { name: "Close wheel" }).click();
    await expect(dialog(page)).toHaveCount(0);
    await page.waitForTimeout(250);
    const atClose = (await recording(page)).starts.length;
    await page.waitForTimeout(2200);
    expect((await recording(page)).starts.length, "sounds started after the wheel was closed").toBe(atClose);
  });
});
