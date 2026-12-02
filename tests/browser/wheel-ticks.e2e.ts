/**
 * The wheel's ticks follow the wheel itself. These tests spin in real time, not on the fake clock the other wheel tests
 * use, because what is measured is the sound's timing against the disc as it is drawn. They record the moment the wheel
 * applies each rotation and the moment each sound is queued, and compare the two. They cannot hear anything: they show
 * when the browser was asked to start each tick, not what a speaker produced.
 */
import type { Page } from "@playwright/test";
import { expect, openSeededApp, test } from "./support/app";

interface Capture {
  /** Each sound the page asked the audio engine to start: when it asked, the audio clock then, and when the sound begins. */
  readonly starts: readonly { readonly perf: number; readonly ctx: number; readonly when: number }[];
  /** Each rotation the wheel applied to the disc, with the time it did so. */
  readonly rotations: readonly (readonly [number, number])[];
}

/** Records audio starts and disc rotations from before the page's own scripts run. */
async function recordAudioAndRotation(page: Page) {
  await page.addInitScript(() => {
    const captured: { starts: unknown[]; rotations: unknown[]; spinning: boolean } = { starts: [], rotations: [], spinning: false };
    Object.assign(window, { __capture: captured });
    const start = AudioScheduledSourceNode.prototype.start;
    AudioScheduledSourceNode.prototype.start = function (this: AudioScheduledSourceNode, when?: number, ...rest: [number?, number?]) {
      const now = this.context.currentTime;
      captured.starts.push({ perf: performance.now(), ctx: now, when: when ?? now });
      return (start as (...args: unknown[]) => void).apply(this, [when, ...rest]);
    };
    const setAttribute = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (this: Element, name: string, value: string) {
      if (captured.spinning && name === "transform" && this.classList.contains("wheel__disc")) {
        const found = /rotate\((-?[\d.eE+-]+)\)/.exec(value);
        if (found) captured.rotations.push([performance.now(), Number(found[1])]);
      }
      return setAttribute.call(this, name, value);
    };
  });
}

const capture = (page: Page) => page.evaluate(() => (window as unknown as { __capture: Capture }).__capture);
const beginRecording = (page: Page) => page.evaluate(() => { (window as unknown as { __capture: { spinning: boolean } }).__capture.spinning = true; });

/** The disc's angle at `time`, by straight lines between the rotations the wheel applied. */
function angleAt(rotations: Capture["rotations"], time: number): number | null {
  const after = rotations.findIndex(([at]) => at >= time);
  if (after <= 0) return null;
  const [t0, a0] = rotations[after - 1] as readonly [number, number];
  const [t1, a1] = rotations[after] as readonly [number, number];
  return a0 + ((a1 - a0) * (time - t0)) / (t1 - t0);
}

/** The time the disc was at `angle`, by the same lines. */
function timeAtAngle(rotations: Capture["rotations"], angle: number): number | null {
  for (let index = 1; index < rotations.length; index += 1) {
    const [t0, a0] = rotations[index - 1] as readonly [number, number];
    const [t1, a1] = rotations[index] as readonly [number, number];
    if (a0 <= angle && angle <= a1) return t0 + ((t1 - t0) * (angle - a0)) / (a1 - a0 || 1);
  }
  return null;
}

/** A selection link over the frozen version 1 song list, and how many songs it puts on the wheel. */
const WHEELS = [
  { name: "sparse", hash: "#sel=1.BwAAAAAAAA", songs: 3 },
  { name: "moderately populated", hash: "#sel=1.__8DAAAAAA", songs: 18 },
  { name: "fully populated", hash: "#sel=1.________Aw", songs: 50 },
] as const;

for (const { name, hash, songs } of WHEELS) {
  test(`on a ${name} wheel of ${songs} songs, each tick is queued for the moment its boundary passes the pointer`, async ({ page }) => {
    await recordAudioAndRotation(page);
    await page.goto(`/wheel/${hash}`);
    await expect(page.getByRole("img", { name: `Song wheel with ${songs} songs` })).toBeVisible();
    await beginRecording(page);
    await page.getByRole("button", { name: /^Spin$/ }).click();
    await expect(page.locator(".wheel-result--latest")).toBeVisible({ timeout: 8000 });

    const { starts, rotations } = await capture(page);
    const heardAt = (entry: Capture["starts"][number]) => entry.perf + (entry.when - entry.ctx) * 1000;
    const spinStart = (rotations[0] as readonly [number, number])[0];
    const spinEnd = (rotations.at(-1) as readonly [number, number])[0];
    // The result cue is the last thing queued, at the end of the spin. Everything before it is a tick.
    // A tick is a voice's layers started together (the default, Knock, has three), so layers within 10 ms of the first
    // one's start are the same tick. Ticks are never that close: the pump holds them at least 27 ms apart (checked below).
    const tickStarts = starts.filter((entry) => heardAt(entry) < spinEnd - 50).reduce<Capture["starts"][number][]>((ticks, entry) => {
      const last = ticks.at(-1);
      if (!last || entry.when - last.when >= 0.01) ticks.push(entry);
      return ticks;
    }, []);
    const ticks = tickStarts.map(heardAt);
    const size = 360 / songs;
    const from = (rotations[0] as readonly [number, number])[1];
    const to = (rotations.at(-1) as readonly [number, number])[1];
    const passes = Math.floor(to / size) - Math.ceil(from / size) + 1;

    // The count follows the geometry: a crowded wheel is thinned. A sparse wheel schedules every boundary (the unit tests
    // check that), but the pump drops a tick that would start more than 25 ms late rather than bunch it, so on a machine
    // busy enough to stall the page the count here can fall short of every boundary. It can never exceed them.
    if (songs !== 3) expect(ticks.length).toBeLessThan(passes);
    expect(ticks.length).toBeGreaterThan(5);
    expect(ticks.length).toBeLessThanOrEqual(passes);

    // Each tick sits where the disc was on a boundary, within a few milliseconds.
    const deviations: number[] = [];
    for (const time of ticks) {
      if (time - spinStart < 30) continue;
      const angle = angleAt(rotations, time);
      if (angle === null) continue;
      const crossing = timeAtAngle(rotations, Math.round(angle / size) * size);
      if (crossing !== null) deviations.push(Math.abs(time - crossing));
    }
    expect(deviations.length).toBeGreaterThan(5);
    deviations.sort((a, b) => a - b);
    expect(deviations[Math.floor(deviations.length / 2)]).toBeLessThanOrEqual(10);
    expect(deviations[Math.floor(deviations.length * 0.9)]).toBeLessThanOrEqual(30);

    // Ticks never crowd and never come after the result is shown. That they slow with the disc is a property of the
    // schedule, which the unit tests check; a tick dropped on a stalled page would make a measured gap meaningless.
    // Crowding is judged on the audio clock's own start times, which a busy machine cannot jitter; the page's timers can.
    const spacing = tickStarts.slice(1).map((entry, index) => (entry.when - (tickStarts[index] as Capture["starts"][number]).when) * 1000);
    expect(Math.min(...spacing)).toBeGreaterThanOrEqual(27);
    expect(ticks.at(-1) as number).toBeLessThan(spinEnd);
  });
}

/** Closing a wheel mid-spin ends the spin: no tick or cue follows. `view` is what the wheel is showing when it closes. */
for (const view of ["in its dialog", "filling the window", "in the browser's fullscreen"] as const) {
  test(`ending a spin early ${view} stops its ticks, and nothing sounds afterwards`, async ({ page }) => {
    await recordAudioAndRotation(page);
    // Filling the window is the fallback, so this browser is made to refuse fullscreen.
    if (view === "filling the window") await page.addInitScript(() => { HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error("Not allowed.")); });
    await openSeededApp(page);
    await page.getByRole("region", { name: "Song" }).getByRole("button", { name: /Song wheel/ }).first().click();
    const dialog = page.getByRole("dialog", { name: "Song wheel" });
    await expect(dialog).toBeVisible();
    if (view !== "in its dialog") {
      await dialog.getByRole("button", { name: "Fullscreen" }).click();
      if (view === "filling the window") await expect(dialog).toHaveAttribute("data-expanded", "true");
      else await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className)).toBe("wheel-screen");
    }
    await page.getByRole("button", { name: /^Spin$/ }).click();
    await expect.poll(async () => (await capture(page)).starts.length, { timeout: 4000 }).toBeGreaterThan(5);

    // Escape leaves a larger view first and then closes the wheel; a wheel in its dialog closes at once.
    if (view !== "in its dialog") {
      await page.keyboard.press("Escape");
      // Exact, because "Exit fullscreen" also contains the word and is showing until fullscreen has really closed.
      await expect(page.getByRole("button", { name: "Fullscreen", exact: true })).toBeVisible();
      await expect(dialog).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // A tick queued a moment before the close may already be counted. After a short settle, the count must hold still.
    await page.waitForTimeout(250);
    const atClose = (await capture(page)).starts.length;
    await page.waitForTimeout(3600);
    const later = (await capture(page)).starts.length;
    expect(later, "sounds started after the wheel was closed").toBe(atClose);
  });
}
