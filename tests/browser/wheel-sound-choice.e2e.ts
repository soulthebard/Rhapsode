/**
 * The choice of tick sound: Knock by default, Ratchet and Classic as alternatives, remembered in this browser, and
 * auditioned from the wheel and from Settings. These record which sound sources the page asks the audio engine to start,
 * so they show which voice was queued, not what a speaker produced.
 */
import type { Page } from "@playwright/test";
import { expect, goToSettings, openSeededApp, test } from "./support/app";

const KEY = "rhapsode.wheel-tick";

interface Started { readonly kind: "tone" | "noise"; readonly type: string }

/** Records every oscillator and noise source started, by kind and waveform. */
async function recordSources(page: Page) {
  await page.addInitScript(() => {
    const started: unknown[] = [];
    Object.assign(window, { __sources: started });
    // Oscillators start through the shared base class, and a buffer source through its own method.
    const startTone = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (this: OscillatorNode, when?: number) {
      started.push({ kind: "tone", type: this.type });
      return startTone.call(this, when);
    };
    const startNoise = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, when?: number, offset?: number) {
      started.push({ kind: "noise", type: "buffer" });
      return startNoise.call(this, when, offset);
    };
  });
}

const sources = (page: Page) => page.evaluate(() => (window as unknown as { __sources: Started[] }).__sources);
const clearSources = (page: Page) => page.evaluate(() => { (window as unknown as { __sources: Started[] }).__sources.length = 0; });
const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), KEY);

/** Which voice a set of started sources is. Knock has a triangle and a sine; Ratchet a sine and noise; Classic one triangle. */
function voiceOf(started: readonly Started[]): "knock" | "ratchet" | "classic" | "none" | "mixed" {
  if (started.length === 0) return "none";
  const triangles = started.filter(({ type }) => type === "triangle").length;
  const sines = started.filter(({ type }) => type === "sine").length;
  const noises = started.filter(({ kind }) => kind === "noise").length;
  if (triangles > 0 && sines === 0 && noises === 0) return "classic";
  if (triangles > 0 && sines > 0 && noises > 0) return "knock";
  if (triangles === 0 && sines > 0 && noises > 0) return "ratchet";
  return "mixed";
}

const openWheel = async (page: Page) => {
  await page.getByRole("region", { name: "Song" }).getByRole("button", { name: /Song wheel/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "Song wheel" });
  await expect(dialog).toBeVisible();
  return dialog;
};

test("a wheel with no saved choice, including one from before the choice existed, offers Knock first and plays it", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  // An installation from before the choice existed has the mute setting and nothing else.
  await page.evaluate(() => localStorage.setItem("rhapsode.wheel-muted", "false"));
  expect(await stored(page)).toBeNull();
  const wheel = await openWheel(page);

  const menu = wheel.getByRole("button", { name: /^Tick: / });
  await expect(menu).toHaveText("Tick: Knock");
  await menu.click();
  const choice = page.getByRole("dialog", { name: "Tick sound" });
  const radios = choice.getByRole("radio");
  await expect(radios).toHaveCount(3);
  await expect(radios.nth(0)).toBeChecked();
  expect(await choice.locator("label").allTextContents()).toEqual([
    "KnockA wooden flapper against a peg. The default.", "RatchetA pawl clicking over a gear tooth.", "ClassicThe original single short tone.",
  ]);
  await expect(choice.getByText(/detent/i)).toHaveCount(0);
  // Nothing is saved until a choice is made, and a spin before then is a Knock.
  expect(await stored(page)).toBeNull();
  await page.keyboard.press("Escape");
  await expect(choice).toBeHidden();
  await expect(menu).toBeFocused();
  await clearSources(page);
  await wheel.getByRole("button", { name: /^Spin$/ }).click();
  await expect.poll(async () => (await sources(page)).length, { timeout: 4000 }).toBeGreaterThan(9);
  expect(voiceOf(await sources(page))).toBe("knock");
});

test("an unreadable or unknown saved value is treated as no choice, so the wheel plays Knock", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  for (const bad of ["detent", "baseline", "", "{\"tick\":\"ratchet\"}"]) {
    await page.evaluate(([key, value]) => localStorage.setItem(key as string, value as string), [KEY, bad]);
    await page.reload();
    await expect(page.getByRole("region", { name: "Now playing" })).toBeVisible();
    const wheel = await openWheel(page);
    await expect(wheel.getByRole("button", { name: /^Tick: / })).toHaveText("Tick: Knock");
    await page.keyboard.press("Escape");
  }
});

test("choosing a tick plays it, remembers it, and a spin then plays that voice, on the dashboard and the public wheel", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  const wheel = await openWheel(page);
  await wheel.getByRole("button", { name: /^Tick: / }).click();
  const choice = page.getByRole("dialog", { name: "Tick sound" });

  // Choosing plays a sample of what was chosen.
  await clearSources(page);
  await choice.getByRole("radio", { name: /Ratchet/ }).check();
  await expect.poll(async () => (await sources(page)).length, { timeout: 4000 }).toBeGreaterThan(10);
  expect(voiceOf(await sources(page))).toBe("ratchet");
  expect(await stored(page)).toBe("ratchet");
  await expect(wheel.getByRole("button", { name: /^Tick: / })).toHaveText("Tick: Ratchet");

  // Hear plays any of them without changing the choice.
  await page.waitForTimeout(2200);
  await clearSources(page);
  await choice.getByRole("button", { name: "Hear Classic" }).click();
  await expect.poll(async () => (await sources(page)).length, { timeout: 4000 }).toBeGreaterThan(5);
  expect(voiceOf(await sources(page))).toBe("classic");
  expect(await stored(page)).toBe("ratchet");
  await expect(choice.getByRole("radio", { name: /Ratchet/ })).toBeChecked();

  // The sample ends by itself: nothing more is started after it.
  await page.waitForTimeout(2300);
  const settled = (await sources(page)).length;
  await page.waitForTimeout(800);
  expect((await sources(page)).length).toBe(settled);

  // A spin plays the remembered voice, for the exact three seconds the wheel has always had.
  await page.keyboard.press("Escape");
  await clearSources(page);
  await wheel.getByRole("button", { name: /^Spin$/ }).click();
  await expect(wheel.locator(".wheel-result--latest").first()).toBeVisible({ timeout: 8000 });
  const spun = await sources(page);
  expect(voiceOf(spun.slice(0, -2))).toBe("ratchet");
  await page.keyboard.press("Escape");

  // It is remembered across a reload, and the public wheel, which has no session, plays it too.
  await page.reload();
  expect(await stored(page)).toBe("ratchet");
  await page.goto("/wheel/#sel=1.__8DAAAAAA");
  await expect(page.getByRole("img", { name: "Song wheel with 18 songs" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Tick: / })).toHaveText("Tick: Ratchet");
  await clearSources(page);
  await page.getByRole("button", { name: /^Spin$/ }).click();
  await expect.poll(async () => (await sources(page)).length, { timeout: 4000 }).toBeGreaterThan(9);
  expect(voiceOf((await sources(page)).slice(0, 12))).toBe("ratchet");
});

test("the public wheel works on its own: a choice there is remembered and nothing of a manager's is read or written", async ({ page }) => {
  await recordSources(page);
  await page.goto("/wheel/");
  await expect(page.getByRole("img", { name: /^Song wheel with / })).toBeVisible();
  await page.getByRole("button", { name: /^Tick: / }).click();
  await page.getByRole("dialog", { name: "Tick sound" }).getByRole("radio", { name: /Classic/ }).check();
  expect(await stored(page)).toBe("classic");
  await page.reload();
  await expect(page.getByRole("button", { name: /^Tick: / })).toHaveText("Tick: Classic");
  const used = await page.evaluate(async () => ({
    local: Object.keys(localStorage), session: Object.keys(sessionStorage), databases: (await indexedDB.databases()).map((database) => database.name),
  }));
  expect(used).toEqual({ local: ["rhapsode.wheel-tick"], session: [], databases: [] });
});

test("muted, the choice can still be made but nothing can be heard, and a spin is silent", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  await page.evaluate(() => localStorage.setItem("rhapsode.wheel-muted", "true"));
  await page.reload();
  const wheel = await openWheel(page);
  await expect(wheel.getByRole("button", { name: /Wheel sounds are muted/ })).toBeVisible();
  await wheel.getByRole("button", { name: /^Tick: / }).click();
  const choice = page.getByRole("dialog", { name: "Tick sound" });
  await expect(choice.getByRole("button", { name: "Hear Knock" })).toBeDisabled();
  await expect(choice.getByText(/muted/)).toBeVisible();
  await clearSources(page);
  await choice.getByRole("radio", { name: /Classic/ }).check();
  expect(await stored(page)).toBe("classic");
  await page.waitForTimeout(500);
  expect(await sources(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await wheel.getByRole("button", { name: /^Spin$/ }).click();
  await expect(wheel.locator(".wheel-result--latest").first()).toBeVisible({ timeout: 8000 });
  expect(await sources(page)).toEqual([]);
});

test("while the wheel is spinning nothing can be auditioned, and an audition in progress stops when a spin begins", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  const wheel = await openWheel(page);
  await wheel.getByRole("button", { name: /^Tick: / }).click();
  const choice = page.getByRole("dialog", { name: "Tick sound" });
  await choice.getByRole("button", { name: "Hear Knock" }).click();
  await page.keyboard.press("Escape");
  await clearSources(page);
  // Starting a spin ends the audition, so the spin's sounds are only a Knock spin's.
  await wheel.getByRole("button", { name: /^Spin$/ }).click();
  await wheel.getByRole("button", { name: /^Tick: / }).click();
  await expect(choice.getByRole("button", { name: "Hear Knock" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(wheel.locator(".wheel-result--latest").first()).toBeVisible({ timeout: 8000 });
  expect(voiceOf((await sources(page)).slice(0, -2))).toBe("knock");
});

test("Settings offers the same choice with audition, remembers it for the wheel, and keeps it out of backups", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  await goToSettings(page);
  const section = page.getByRole("region", { name: "Wheel sound" });
  await expect(section.getByRole("radio", { name: /Knock/ })).toBeChecked();

  await clearSources(page);
  await section.getByRole("radio", { name: /Classic/ }).check();
  await expect.poll(async () => (await sources(page)).length, { timeout: 4000 }).toBeGreaterThan(5);
  expect(voiceOf(await sources(page))).toBe("classic");
  expect(await stored(page)).toBe("classic");

  await page.waitForTimeout(2200);
  await clearSources(page);
  await section.getByRole("button", { name: "Hear Ratchet" }).click();
  await expect.poll(async () => (await sources(page)).length, { timeout: 4000 }).toBeGreaterThan(10);
  expect(voiceOf(await sources(page))).toBe("ratchet");
  await expect(section.getByRole("radio", { name: /Classic/ })).toBeChecked();

  // The wheel, opened afterwards, has the choice.
  await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
  const wheel = await openWheel(page);
  await expect(wheel.getByRole("button", { name: /^Tick: / })).toHaveText("Tick: Classic");
  await page.keyboard.press("Escape");

  // A backup is of the session and its settings. This choice is a device preference, like the mute setting.
  await goToSettings(page);
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export saved backup" }).click()]);
  const stream = await download.createReadStream();
  let text = "";
  for await (const chunk of stream) text += String(chunk);
  expect(text).toContain("rhapsode-backup");
  expect(text).not.toMatch(/tick|classic|ratchet|knock/i);
});

test("Settings says so when sounds are muted, and nothing plays", async ({ page }) => {
  await recordSources(page);
  await openSeededApp(page);
  await page.evaluate(() => localStorage.setItem("rhapsode.wheel-muted", "true"));
  await goToSettings(page);
  const section = page.getByRole("region", { name: "Wheel sound" });
  await clearSources(page);
  await section.getByRole("button", { name: "Hear Knock" }).click();
  await expect(section.getByText(/muted/).first()).toBeVisible();
  await page.waitForTimeout(400);
  expect(await sources(page)).toEqual([]);
});

test("a browser that will not save the choice says so, and the choice holds until the page closes", async ({ page }) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (this: Storage, key: string, value: string) {
      if (key === "rhapsode.wheel-tick") throw new DOMException("Full.", "QuotaExceededError");
      return set.call(this, key, value);
    };
  });
  await openSeededApp(page);
  const wheel = await openWheel(page);
  await wheel.getByRole("button", { name: /^Tick: / }).click();
  await page.getByRole("dialog", { name: "Tick sound" }).getByRole("radio", { name: /Ratchet/ }).check();
  await expect(wheel.getByText("This browser could not remember the tick sound.")).toBeVisible();
  await expect(wheel.getByRole("button", { name: /^Tick: / })).toHaveText("Tick: Ratchet");
  expect(await stored(page)).toBeNull();
});
