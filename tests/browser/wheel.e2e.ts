/**
 * The song wheel on the dashboard and on its public page: what is eligible, the exact length of a draw, Pick 3, reduced
 * motion, choosing a result, the turn's lifecycle, fullscreen, and the public wheel's independence.
 *
 * Time is controlled with Playwright's clock, so "3,000 ms" is checked exactly and no test waits on a real delay.
 */
import type { Page } from "@playwright/test";
import { clipboardAttempts, expect, expectMode, openSeededApp, savedRecord, test } from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Song wheel" });
const spinButton = (scope: Page | ReturnType<typeof dialog>) => scope.getByRole("button", { name: /^(Spin|Spinning…)$/ });
const pickButton = (scope: Page | ReturnType<typeof dialog>) => scope.getByRole("button", { name: /^(Pick 3(?!:)|Throwing…)/ });
const wheelImage = (scope: Page | ReturnType<typeof dialog>) => scope.getByRole("img", { name: /^Song wheel with / });

async function openWheel(page: Page) {
  await panel(page).getByRole("button", { name: /Song wheel/ }).first().click();
  await expect(dialog(page)).toBeVisible();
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

/** Freezes the clock, so the next draw advances only when the test says so. */
async function freezeClock(page: Page) {
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await settle(page);
}

async function advance(page: Page, ms: number) {
  await page.clock.runFor(ms);
  await settle(page);
}

/** Where the pointer is, as a fraction of the landed segment, counted from its leading edge. Inside it is between 0 and 1. */
const pointerWithinLanded = (page: Page) => page.evaluate(() => {
  const disc = document.querySelector(".wheel__disc");
  const outline = disc?.querySelector('path[stroke="#FFFFFF"]');
  if (!disc || !outline) return null;
  const rotation = Number(/rotate\(([^)]+)\)/.exec(disc.getAttribute("transform") ?? "")?.[1]);
  const wedges = [...disc.children].filter((element) => element.tagName === "path" && element.getAttribute("stroke-width") === "1").length;
  const start = /L(-?[\d.]+) (-?[\d.]+)/.exec(outline.getAttribute("d") ?? "");
  if (!start || !wedges) return null;
  const leading = ((Math.atan2(Number(start[1]), -Number(start[2])) * 180) / Math.PI + 360) % 360;
  const pointer = (((-rotation) % 360) + 360) % 360;
  return (((pointer - leading) % 360 + 360) % 360) / (360 / wedges);
});

const wheelRotation = (page: Page) => page.locator(".wheel__disc").getAttribute("transform");

/** A pool with exactly one song, so what the wheel draws is known without controlling randomness. */
async function onlySong(page: Page, search: string, title: string) {
  const wheel = dialog(page);
  await wheel.getByRole("button", { name: "Clear all" }).click();
  await wheel.getByRole("searchbox", { name: "Search filters" }).fill(search);
  await wheel.getByRole("button", { name: "Include shown" }).click();
  await expect(wheel.getByRole("checkbox", { name: title })).toBeChecked();
  await expect(wheel.getByText("1 song on the wheel")).toBeVisible();
}

test("the dashboard offers the wheel through a launcher that opens a modal and never spins or chooses", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  await expect(page.getByRole("button", { name: /^Spin/ })).toHaveCount(0);
  await expect(page.getByRole("img", { name: /^Song wheel with / })).toHaveCount(0);

  await openWheel(page);
  await expect(dialog(page).getByRole("button", { name: "Spin", exact: true })).toBeFocused();
  await expect(wheelImage(dialog(page))).toHaveAccessibleName("Song wheel with 40 songs");
  // Opening it drew nothing and chose nothing.
  await expect(dialog(page).getByText("40 songs on the wheel")).toBeVisible();
  expect(await savedRecord(page)).toEqual(before);

  await dialog(page).getByRole("button", { name: "Close wheel" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(panel(page).getByRole("button", { name: /Song wheel/ }).first()).toBeFocused();
  expect(await savedRecord(page)).toEqual(before);
});

test("the defaults are the 40 released songs, with Cut Song Saga available and unchecked, and every checkbox says all, some, or none", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("40 of 50 songs on the wheel");
  await expect(wheel.getByRole("checkbox", { name: "EPIC: The Musical" })).toHaveJSProperty("indeterminate", true);
  await expect(wheel.getByRole("checkbox", { name: "Troy Saga" })).toBeChecked();
  const cut = wheel.getByRole("checkbox", { name: "Cut Song Saga (unofficial)" });
  await expect(cut).not.toBeChecked();

  await cut.check();
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("50 of 50 songs on the wheel");
  await expect(wheel.getByRole("checkbox", { name: "EPIC: The Musical" })).toBeChecked();
  await expect(wheel.getByRole("checkbox", { name: "EPIC: The Musical" })).toHaveJSProperty("indeterminate", false);
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 50 songs");
});

test("searching the filters changes what is listed and never what is eligible, and the empty and small pools say why", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await wheel.getByRole("searchbox", { name: "Search filters" }).fill("monster");
  await expect(wheel.getByText(/1 song matches/)).toBeVisible();
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("40 of 50 songs on the wheel");
  await wheel.getByRole("searchbox", { name: "Search filters" }).fill("");

  await wheel.getByRole("button", { name: "Clear all" }).click();
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("0 of 50 songs on the wheel");
  await expect(wheel.getByText("No songs are eligible, so there is nothing to spin.")).toBeVisible();
  await expect(spinButton(wheel)).toBeDisabled();
  await expect(pickButton(wheel)).toBeDisabled();
  await wheel.getByRole("button", { name: "Restore the default songs" }).click();
  await expect(wheel.getByText("40 songs on the wheel")).toBeVisible();

  // Two songs can be spun, and three are needed for Pick 3.
  await wheel.getByRole("button", { name: "Clear all" }).click();
  // Songs are listed under their sections, which a search opens.
  const search = wheel.getByRole("searchbox", { name: "Search filters" });
  const include = async (title: string) => {
    await search.fill(title);
    await wheel.getByRole("checkbox", { name: new RegExp(`^${title}( track \\d+)?$`) }).check();
  };
  await include("Monster");
  await include("Scylla");
  await expect(spinButton(wheel)).toBeEnabled();
  await expect(pickButton(wheel)).toBeDisabled();
  await expect(wheel.getByText("Pick 3 needs at least 3 songs on the wheel.")).toBeVisible();
  await include("Mutiny");
  await expect(pickButton(wheel)).toBeEnabled();
});

test("a spin lasts exactly 3,000 ms, lands under the pointer, and commits nothing until a song is chosen", async ({ page }) => {
  await page.clock.install();
  await openSeededApp(page);
  const before = await savedRecord(page);
  await openWheel(page);
  const wheel = dialog(page);
  const start = await wheelRotation(page);
  await freezeClock(page);

  await spinButton(wheel).click();
  await settle(page);
  await expect(spinButton(wheel)).toHaveText("Spinning…");
  await expect(spinButton(wheel)).toBeDisabled();
  // Filters cannot change while the wheel is turning.
  await expect(wheel.getByRole("button", { name: "Clear all" })).toBeDisabled();
  await advance(page, 1500);
  expect(await wheelRotation(page)).not.toBe(start);
  await advance(page, 1499);
  await expect(spinButton(wheel)).toHaveText("Spinning…");
  await expect(spinButton(wheel)).toBeDisabled();

  await advance(page, 1);
  await expect(spinButton(wheel)).toBeEnabled();
  await expect(wheel.getByRole("region", { name: "Latest: Spin" }).getByRole("radio")).toHaveCount(1);
  const fraction = await pointerWithinLanded(page);
  expect(fraction).not.toBeNull();
  expect(fraction as number).toBeGreaterThan(0.05);
  expect(fraction as number).toBeLessThan(0.95);
  // A result is shown and chosen in the list, but nothing was written.
  expect(await savedRecord(page)).toEqual(before);
  await expectMode(panel(page), "Unspecified");
});

test("Pick 3 throws three darts at a stationary wheel that keeps every song, and reveals three different songs", async ({ page }) => {
  await page.clock.install();
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await freezeClock(page);
  const before = await wheelRotation(page);
  const results = wheel.getByRole("region", { name: "Latest: Pick 3" }).getByRole("radio");

  await pickButton(wheel).click();
  await settle(page);
  await expect(wheel.getByRole("button", { name: "Throwing…" })).toBeDisabled();
  // Songs are not taken off the wheel, and it does not turn: Pick 3 only throws darts at it.
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 40 songs");
  await advance(page, 449);
  await expect(results).toHaveCount(0);
  await advance(page, 1);
  await expect(results).toHaveCount(1);
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 40 songs");
  await advance(page, 450);
  await expect(results).toHaveCount(2);
  await advance(page, 450);
  await expect(results).toHaveCount(3);
  // The last dart has landed, but the sequence runs on until it has settled, and nothing else can start until then.
  await expect(wheel.getByRole("button", { name: "Throwing…" })).toBeDisabled();
  await advance(page, 299);
  await expect(wheel.getByRole("button", { name: "Throwing…" })).toBeDisabled();
  await advance(page, 1);

  await expect(pickButton(wheel)).toHaveText("Pick 3");
  await expect(pickButton(wheel)).toBeEnabled();
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 40 songs");
  expect(await wheelRotation(page)).toBe(before);
  const titles = await wheel.getByRole("region", { name: "Latest: Pick 3" }).locator(".wheel-result__title").allTextContents();
  expect(titles).toHaveLength(3);
  expect(new Set(titles).size).toBe(3);
  // All three are equally selectable, and none is chosen for the manager.
  for (let index = 0; index < 3; index += 1) await expect(results.nth(index)).not.toBeChecked();
  // The action is in a selected row, so with nothing selected there is none, and the heading says where it will be.
  await expect(wheel.getByRole("button", { name: /^Choose/ })).toHaveCount(0);
  await expect(wheel.getByText("Select a result to choose it.")).toBeVisible();
  await expect(wheel.getByRole("button", { name: "Go to the three results" })).toBeVisible();

  // A later spin makes a batch of its own, clears the darts, and the earlier results stay selectable.
  await spinButton(wheel).click();
  await settle(page);
  await expect(wheel.locator(".wheel__darts")).toHaveCount(0);
  await advance(page, 3000);
  await expect(wheel.getByRole("heading", { name: "Earlier results" })).toBeVisible();
});

test("with reduced motion the wheel holds still, counts down, and still takes exactly 3,000 ms", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  const start = await wheelRotation(page);
  await freezeClock(page);

  await spinButton(wheel).click();
  await settle(page);
  await expect(wheel.getByText("Choosing. The result appears in 3 s.")).toBeVisible();
  await advance(page, 1500);
  expect(await wheelRotation(page)).toBe(start);
  await advance(page, 1499);
  await expect(spinButton(wheel)).toHaveText("Spinning…");
  await expect(spinButton(wheel)).toBeDisabled();
  expect(await wheelRotation(page)).toBe(start);
  await advance(page, 1);
  await expect(spinButton(wheel)).toBeEnabled();
  await expect(wheel.getByRole("region", { name: "Latest: Spin" })).toBeVisible();
  expect(await wheelRotation(page)).not.toBe(start);
});

test("choosing a result commits it and returns to the dashboard, while spinning and filtering commit nothing", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await onlySong(page, "monster", "Monster");
  const before = await savedRecord(page);
  await spinButton(wheel).click();
  await expect(wheel.getByRole("button", { name: "Choose “Monster”" })).toBeEnabled({ timeout: 8000 });
  expect(await savedRecord(page)).toEqual(before);

  await wheel.getByRole("button", { name: "Choose “Monster”" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(panel(page).getByText("Monster", { exact: true })).toBeVisible();
  await expectMode(panel(page), "Solo");
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performance: { songId: "epic:song:monster" } } });
});

test("choosing a different song over a saved cast warns first, and the same song is not offered again", async ({ page }) => {
  await openSeededApp(page);
  const search = panel(page).getByRole("combobox", { name: "Search songs" });
  await search.fill("full speed");
  await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await panel(page).getByRole("button", { name: "Group" }).click();
  const cast = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  const field = page.getByRole("combobox", { name: "Add singer to Eurylochus", exact: true });
  await field.fill("tidewright");
  await field.press("Enter");
  await cast.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(cast).toHaveCount(0);
  const committed = await savedRecord(page);

  await openWheel(page);
  const wheel = dialog(page);
  await onlySong(page, "monster", "Monster");
  await spinButton(wheel).click();
  await expect(wheel.getByRole("button", { name: "Choose “Monster”" })).toBeEnabled({ timeout: 8000 });
  await expect(wheel.getByText(/discards this cast/)).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);

  // The same song that is already committed has nothing to choose.
  await wheel.getByRole("button", { name: /^Filters/ }).click();
  await wheel.getByRole("button", { name: "Clear all" }).click();
  await wheel.getByRole("searchbox", { name: "Search filters" }).fill("full speed");
  await wheel.getByRole("button", { name: "Include shown" }).click();
  await spinButton(wheel).click();
  await expect(wheel.getByText("Full Speed Ahead is already the selected song.")).toBeVisible({ timeout: 8000 });
  await expect(wheel.getByRole("button", { name: /^Choose / })).toBeDisabled();
  expect(await savedRecord(page)).toEqual(committed);
});

test("closing and reopening keeps the songs and the order and clears the results, and a new turn starts over", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  let wheel = dialog(page);
  await wheel.getByRole("checkbox", { name: "Cut Song Saga (unofficial)" }).check();
  await wheel.getByRole("button", { name: "Shuffle" }).click();
  await expect(wheel.getByText("50 songs on the wheel, shuffled")).toBeVisible();
  await spinButton(wheel).click();
  await expect(wheel.getByRole("region", { name: "Latest: Spin" })).toBeVisible({ timeout: 8000 });
  await wheel.getByRole("button", { name: "Close wheel" }).click();

  await openWheel(page);
  wheel = dialog(page);
  await expect(wheel.getByText("50 songs on the wheel, shuffled")).toBeVisible();
  await expect(wheel.getByRole("button", { name: "Restore original order" })).toBeEnabled();
  await wheel.getByRole("button", { name: /^Results/ }).click();
  await expect(wheel.getByText("No results yet.", { exact: false })).toBeVisible();

  // Advancing to the next singer restores the defaults, the original order, and empty results.
  await wheel.getByRole("button", { name: "Close wheel" }).click();
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await openWheel(page);
  wheel = dialog(page);
  await expect(wheel.getByText("40 songs on the wheel")).toBeVisible();
  await expect(wheel.getByText("shuffled")).toHaveCount(0);
  await expect(wheel.getByRole("button", { name: "Restore original order" })).toBeDisabled();
  await expect(wheel.getByRole("checkbox", { name: "Cut Song Saga (unofficial)" })).not.toBeChecked();
});

test("fullscreen enlarges the same wheel, keeps its state, and a resize or a rotation draws nothing", async ({ page }) => {
  // This browser is made to refuse fullscreen, which is the case the fallback is for.
  await page.addInitScript(() => { HTMLElement.prototype.requestFullscreen = () => Promise.reject(new Error("Not allowed.")); });
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await onlySong(page, "monster", "Monster");
  await spinButton(wheel).click();
  await expect(wheel.getByRole("button", { name: "Choose “Monster”" })).toBeEnabled({ timeout: 8000 });
  const rotation = await wheelRotation(page);

  await wheel.getByRole("button", { name: "Fullscreen" }).click();
  await expect(wheel).toHaveAttribute("data-expanded", "true");
  await expect(wheel.getByText(/did not allow fullscreen/)).toBeVisible();
  // The same wheel: the result and the rotation are as they were.
  await expect(wheel.getByRole("button", { name: "Choose “Monster”" })).toBeEnabled();
  expect(await wheelRotation(page)).toBe(rotation);

  await page.setViewportSize({ width: 800, height: 1000 });
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await wheelRotation(page)).toBe(rotation);
  await expect(wheel.getByRole("region", { name: "Latest: Spin" })).toHaveCount(1);
  await expect(spinButton(wheel)).toBeEnabled();

  // Escape leaves the larger view first, and only then closes the wheel.
  await page.keyboard.press("Escape");
  await expect(wheel).not.toHaveAttribute("data-expanded", "true");
  await expect(wheel).toBeVisible();
  await wheel.getByRole("button", { name: "Fullscreen" }).click();
  await wheel.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect(wheel).not.toHaveAttribute("data-expanded", "true");
  expect(await wheelRotation(page)).toBe(rotation);
});

/** What is on screen and where focus is, for the fullscreen tests. */
const screenState = (page: Page) => page.evaluate(() => ({
  fullscreen: document.fullscreenElement?.className ?? null,
  focusIn: document.activeElement?.closest(".wheel-screen") ? "screen" : (document.activeElement?.closest("dialog") ? "dialog" : "outside"),
  focusName: document.activeElement?.textContent?.trim() ?? "",
}));

test.describe("native fullscreen on the dashboard's wheel", () => {
  // A <dialog> cannot be made fullscreen, so the wheel's own screen inside it is. These run the browser's real fullscreen.
  test("the same wheel goes fullscreen with its songs, result and rotation, and Escape leaves it before closing the wheel", async ({ page }) => {
    await openSeededApp(page);
    await openWheel(page);
    const wheel = dialog(page);
    await onlySong(page, "monster", "Monster");
    await spinButton(wheel).click();
    await expect(wheel.getByRole("button", { name: "Choose “Monster”" })).toBeEnabled({ timeout: 8000 });
    const rotation = await wheelRotation(page);

    await wheel.getByRole("button", { name: "Fullscreen" }).click();
    await expect.poll(() => screenState(page)).toMatchObject({ fullscreen: "wheel-screen", focusIn: "screen", focusName: "Exit fullscreen" });
    // No fallback was needed, so there is no note about one; the same wheel is showing.
    await expect(page.getByText(/fills the window instead/)).toHaveCount(0);
    await expect(wheel).not.toHaveAttribute("data-expanded", "true");
    await expect(wheel.getByText("1 song on the wheel")).toBeVisible();
    await expect(wheel.getByRole("button", { name: "Choose “Monster”" })).toBeEnabled();
    expect(await wheelRotation(page)).toBe(rotation);
    await expect(page.getByRole("button", { name: "Exit fullscreen" })).toHaveCount(1);

    // Tab stays inside what is on screen, in both directions.
    for (let press = 0; press < 30; press += 1) {
      await page.keyboard.press("Tab");
      expect((await screenState(page)).focusIn).toBe("screen");
    }
    await page.keyboard.press("Shift+Tab");
    expect((await screenState(page)).focusIn).toBe("screen");

    // Escape leaves fullscreen first; the wheel is still open, with focus back on the control that went in.
    await page.keyboard.press("Escape");
    await expect.poll(() => screenState(page)).toMatchObject({ fullscreen: null, focusIn: "dialog", focusName: "Fullscreen" });
    await expect(wheel).toBeVisible();
    await expect(wheel.getByText("1 song on the wheel")).toBeVisible();
    expect(await wheelRotation(page)).toBe(rotation);
    await expect(wheel.getByRole("region", { name: "Latest: Spin" })).toHaveCount(1);

    // The second Escape closes it, and focus returns to what opened it.
    await page.keyboard.press("Escape");
    await expect(wheel).toBeHidden();
    await expect(panel(page).getByRole("button", { name: /Song wheel/ }).first()).toBeFocused();
  });

  test("Escape pressed again before fullscreen has finished closing still closes the wheel, and it opens again", async ({ page }) => {
    // The browser closes the dialog itself on the second Escape, while fullscreen is still on its way out. The wheel
    // must follow, or the app believes it is open while nothing is showing and its launcher does nothing.
    await openSeededApp(page);
    await openWheel(page);
    const wheel = dialog(page);
    await wheel.getByRole("button", { name: "Fullscreen", exact: true }).click();
    await expect.poll(() => screenState(page)).toMatchObject({ fullscreen: "wheel-screen" });
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(wheel).toBeHidden();
    await expect.poll(() => screenState(page)).toMatchObject({ fullscreen: null });

    await openWheel(page);
    await expect(wheel).toBeVisible();
    await expect(wheel.getByRole("button", { name: /^Spin$/ })).toBeEnabled();
  });

  test("the Exit fullscreen button leaves fullscreen and a wheel with nothing to scroll fits it", async ({ page }) => {
    await openSeededApp(page);
    await openWheel(page);
    const wheel = dialog(page);
    await wheel.getByRole("button", { name: "Fullscreen" }).click();
    await expect.poll(() => screenState(page)).toMatchObject({ fullscreen: "wheel-screen" });
    const fits = await page.evaluate(() => {
      const screen = document.querySelector(".wheel-screen") as HTMLElement;
      return { width: screen.getBoundingClientRect().width === innerWidth, height: screen.getBoundingClientRect().height === innerHeight };
    });
    expect(fits).toEqual({ width: true, height: true });
    await page.getByRole("button", { name: "Exit fullscreen" }).click();
    await expect.poll(() => screenState(page)).toMatchObject({ fullscreen: null, focusIn: "dialog", focusName: "Fullscreen" });
    await expect(wheel).toBeVisible();
    await expect(spinButton(wheel)).toBeEnabled();
  });

  test("a browser that cannot do fullscreen at all is told so, and the window-filling view keeps the wheel working", async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(HTMLElement.prototype, "requestFullscreen", { value: undefined, configurable: true }); });
    await openSeededApp(page);
    await openWheel(page);
    const wheel = dialog(page);
    await wheel.getByRole("button", { name: "Fullscreen" }).click();
    await expect(wheel).toHaveAttribute("data-expanded", "true");
    await expect(wheel.getByText("Fullscreen is not available in this browser, so the wheel fills the window instead.")).toBeVisible();
    await expect(wheel.getByText(/did not allow/)).toHaveCount(0);
    await spinButton(wheel).click();
    await expect(wheel.getByRole("region", { name: "Latest: Spin" })).toBeVisible({ timeout: 8000 });
    // Escape leaves the larger view and clears its note, then closes the wheel.
    await page.keyboard.press("Escape");
    await expect(wheel).not.toHaveAttribute("data-expanded", "true");
    await expect(wheel.getByText(/fills the window instead/)).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(wheel).toBeHidden();
  });
});

test("the public wheel goes fullscreen natively, keeps its state, and leaves it again", async ({ page }) => {
  await page.goto("/wheel/#sel=1.BwAAAAAAAA");
  await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 3 songs");
  await spinButton(page).click();
  await expect(page.locator(".wheel-result--latest")).toBeVisible({ timeout: 8000 });
  const rotation = await wheelRotation(page);

  await page.getByRole("button", { name: "Fullscreen" }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? null)).toBe("wheel-page");
  await expect(page.getByText(/fills the window instead/)).toHaveCount(0);
  await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 3 songs");
  expect(await wheelRotation(page)).toBe(rotation);
  await expect(page.locator(".wheel-result--latest")).toHaveCount(1);

  await page.getByRole("button", { name: "Exit fullscreen" }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? null)).toBe(null);
  expect(await wheelRotation(page)).toBe(rotation);
});

test("the wheel stacks above its filters in a narrow window and keeps working", async ({ page }) => {
  await openSeededApp(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await panel(page).getByRole("button", { name: /Song wheel/ }).first().click();
  const wheel = dialog(page);
  await expect(wheel).toBeVisible();
  const disc = await wheelImage(wheel).boundingBox();
  const filters = await wheel.getByRole("button", { name: /^Filters/ }).boundingBox();
  if (!disc || !filters) throw new Error("Not rendered");
  expect(filters.y).toBeGreaterThan(disc.y + disc.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(spinButton(wheel)).toBeVisible();
});

test.describe("the public wheel", () => {
  test("runs on its own, chooses only locally, copies a title, and resets without touching anything a manager saved", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    const saved = await savedRecord(page);

    await page.goto("/wheel/");
    await expect(page.getByRole("heading", { name: "Song wheel", level: 1 })).toBeVisible();
    // No queue, no session, no manager controls.
    await expect(page.getByRole("region", { name: "Now playing" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Advance", exact: true })).toHaveCount(0);
    await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 40 songs");

    await freezeClock(page);
    await spinButton(page).click();
    await settle(page);
    await advance(page, 3000);
    const title = (await page.locator(".wheel-result--latest .wheel-result__title").first().textContent()) ?? "";
    expect(title).not.toBe("");
    // A single spin selects its song, and Copy in its row copies the title directly, with nothing in between.
    expect(await clipboardAttempts(page)).toEqual([]);
    await page.getByRole("button", { name: `Copy “${title}”` }).click();
    expect((await clipboardAttempts(page)).map(({ text }) => text)).toEqual([title]);
    await expect(page.getByRole("button", { name: `Copied “${title}”` })).toBeVisible();

    await page.getByRole("button", { name: "Reset wheel" }).click();
    await expect(page.getByRole("button", { name: /^(Copy|Copied) “/ })).toHaveCount(0);
    await expect(page.getByText("40 songs on the wheel")).toBeVisible();
    await expect(page.getByRole("region", { name: /^(Latest: )?Spin$/ })).toHaveCount(0);

    // The manager's saved data is exactly as it was.
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
    expect(await savedRecord(page)).toEqual(saved);
  });

  test("opens no database and keeps nothing but the sound preference", async ({ page }) => {
    await page.addInitScript(() => {
      const open = indexedDB.open.bind(indexedDB);
      const opened: string[] = [];
      Object.assign(window, { __opened: opened });
      indexedDB.open = (...args: Parameters<IDBFactory["open"]>) => { opened.push(String(args[0])); return open(...args); };
    });
    await page.goto("/wheel/");
    await expect(wheelImage(page)).toBeVisible();
    await page.getByRole("button", { name: /^Wheel sounds are on/ }).click();
    await expect(page.getByRole("button", { name: /^Wheel sounds are muted/ })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __opened: string[] }).__opened)).toEqual([]);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(["rhapsode.wheel-muted"]);
  });
});

test("a character is a filter of its own: it includes or excludes every song they sing, with all, some and none shown", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await wheel.getByRole("button", { name: "Clear all" }).click();
  await wheel.getByRole("button", { name: "Show characters" }).click();
  const odysseus = wheel.getByRole("list", { name: "Characters" }).getByRole("checkbox", { name: /^Odysseus/ });
  await expect(odysseus).not.toBeChecked();
  await odysseus.check();
  // Every one of their songs is on the wheel, across sections, and nothing else is.
  const detail = (await wheel.getByRole("list", { name: "Characters" }).locator("label", { hasText: "Odysseus" }).locator(".wheel-check__detail").textContent()) ?? "";
  const total = /^(\d+) of \1 songs$/.exec(detail)?.[1];
  expect(total).toBeDefined();
  expect(Number(total)).toBeGreaterThan(3);
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText(`${total} of 50 songs on the wheel`);
  await expect(odysseus).toBeChecked();
  // The musical, which has songs without them, shows a partial state.
  await expect(wheel.getByRole("checkbox", { name: "EPIC: The Musical" })).toHaveJSProperty("indeterminate", true);

  await odysseus.uncheck();
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("0 of 50 songs on the wheel");
  // A search lists the characters whose name matches, and changes nothing about what is eligible.
  await wheel.getByRole("searchbox", { name: "Search filters" }).fill("odysseus");
  await expect(wheel.getByRole("list", { name: "Characters" }).getByRole("checkbox")).toHaveCount(1);
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("0 of 50 songs on the wheel");
});

test("songs already performed can be left out, and are counted", async ({ page }) => {
  await openSeededApp(page);
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
  await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await openWheel(page);
  const wheel = dialog(page);
  const skip = wheel.getByRole("combobox", { name: "Skip performed songs" });
  await expect(wheel.getByText("1 this session")).toBeVisible();
  await expect(skip).toHaveValue("off");
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 40 songs");
  await skip.selectOption({ label: "Entire session" });
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 39 songs");
  // The filters count what is on the wheel, so they follow, and turning the rule off brings the song back.
  await expect(wheel.getByRole("button", { name: /^Filters/ })).toContainText("39 of 50 songs on the wheel");
  await expect(wheel.getByRole("checkbox", { name: "EPIC: The Musical" })).toHaveJSProperty("indeterminate", true);
  await skip.selectOption({ label: "Off" });
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 40 songs");
});

test("a link to a selection shows its exact text, copies it, and opens the public wheel with those songs", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  const wheel = dialog(page);
  await onlySong(page, "monster", "Monster");
  const link = wheel.getByRole("textbox", { name: "Link to this selection" });
  const text = await link.inputValue();
  expect(text).toMatch(/\/wheel\/#sel=1\.[A-Za-z0-9_-]+$/);
  // The test server is on localhost, so the link says that it cannot be opened elsewhere.
  await expect(wheel.getByText(/only works on this computer/)).toBeVisible();
  await wheel.getByRole("button", { name: "Copy link" }).click();
  await expect(wheel.getByText("Link copied.")).toBeVisible();
  expect((await clipboardAttempts(page)).map((attempt) => attempt.text)).toEqual([text]);

  await page.goto(text);
  await expect(page.getByText("Opened from a link with 1 song on the wheel.")).toBeVisible();
  await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 1 song");
  await expect(page.getByText("1 song on the wheel", { exact: true })).toBeVisible();
  // Reset goes back to the default songs.
  await page.getByRole("button", { name: "Reset wheel" }).click();
  await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 40 songs");
});

test("a link that cannot be read opens the default songs and says so, and a link with no selection opens quietly", async ({ page }) => {
  for (const bad of ["#sel=1.@@@@", "#sel=9.AQ", "#sel=1.", "#sel=1.AAAAAAAAAA"]) {
    await page.goto(`/wheel/${bad}`);
    await expect(page.getByRole("alert").filter({ hasText: "could not be read" })).toBeVisible();
    await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 40 songs");
  }
  await page.goto("/wheel/");
  await expect(page.getByRole("alert").filter({ hasText: "could not be read" })).toHaveCount(0);
  await expect(page.getByText(/Opened from a link/)).toHaveCount(0);
});

test("Pick 3, the filter tree and choosing a result can all be done from the keyboard", async ({ page }) => {
  await page.clock.install();
  await openSeededApp(page);
  await panel(page).getByRole("button", { name: /Song wheel/ }).first().focus();
  await page.keyboard.press("Enter");
  const wheel = dialog(page);
  await expect(spinButton(wheel)).toBeFocused();

  // The tree: a section's box with Space, its songs opened with Enter, and a song's box with Space.
  await wheel.getByRole("button", { name: "Clear all" }).focus();
  await page.keyboard.press("Enter");
  const troy = wheel.getByRole("checkbox", { name: /^Troy Saga/ });
  await troy.focus();
  await page.keyboard.press("Space");
  await expect(troy).toBeChecked();
  await wheel.getByRole("button", { name: "Show songs in Troy Saga" }).focus();
  await page.keyboard.press("Enter");
  const first = wheel.getByRole("checkbox", { name: /^The Horse and the Infant/ });
  await first.focus();
  await page.keyboard.press("Space");
  await expect(first).not.toBeChecked();
  await expect(troy).toHaveJSProperty("indeterminate", true);
  await expect(wheelImage(wheel)).toHaveAccessibleName("Song wheel with 4 songs");
  await page.keyboard.press("Space");
  await expect(first).toBeChecked();
  await expect(troy).toBeChecked();

  // Pick 3: Tab from Spin to Pick 3 and press Enter.
  await spinButton(wheel).focus();
  await page.keyboard.press("Tab");
  await expect(wheel.getByRole("button", { name: "Pick 3", exact: true })).toBeFocused();
  await freezeClock(page);
  await page.keyboard.press("Enter");
  await settle(page);
  await advance(page, 1650);
  const batch = wheel.getByRole("region", { name: "Latest: Pick 3" });
  await expect(batch.getByRole("radio")).toHaveCount(3);

  // From the link to the three results, Tab reaches the first of them, and the arrow keys move through them.
  await wheel.getByRole("button", { name: "Go to the three results" }).focus();
  await page.keyboard.press("Enter");
  await advance(page, 50);
  await expect(batch.getByRole("heading")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(batch.getByRole("radio").first()).toBeFocused();
  await expect(batch.getByRole("radio").first()).not.toBeChecked();
  await page.keyboard.press("ArrowDown");
  const titles = await batch.locator(".wheel-result__title").allTextContents();
  await expect(batch.getByRole("radio").nth(1)).toBeChecked();
  await page.keyboard.press("Tab");
  const choose = wheel.getByRole("button", { name: `Choose “${titles[1]}”` });
  await expect(choose).toBeFocused();
  await page.keyboard.press("Enter");

  // Choosing commits the song and returns to the dashboard.
  await expect(dialog(page)).toHaveCount(0);
  await expect(panel(page).getByText(titles[1] as string, { exact: true })).toBeVisible();
  await expectMode(panel(page), "Solo");
});

/** The accents in the approved palette table (docs/ui-ux.md section 2.4), as the colors a browser reports. */
const APPROVED_SAGA_ACCENTS: readonly (readonly [string, string])[] = [
  ["Troy Saga", "rgb(242, 161, 107)"], ["Cyclops Saga", "rgb(229, 122, 104)"], ["Ocean Saga", "rgb(131, 203, 210)"],
  ["Circe Saga", "rgb(224, 168, 200)"], ["Underworld Saga", "rgb(189, 217, 208)"], ["Thunder Saga", "rgb(233, 209, 120)"],
  ["Wisdom Saga", "rgb(165, 185, 240)"], ["Vengeance Saga", "rgb(69, 191, 165)"], ["Ithaca Saga", "rgb(229, 148, 160)"],
];

test("every saga has the color of its approved palette on the disc, in the filters and on its result cards, in both wheels", async ({ page }) => {
  const discFills = (scope: Page | ReturnType<typeof dialog>) => scope.locator(".wheel__disc path[stroke-width='1']")
    .evaluateAll((paths) => paths.map((path) => getComputedStyle(path).fill));

  async function check(scope: Page | ReturnType<typeof dialog>) {
    // Filters: the swatch beside each saga's name.
    const rows = await scope.locator(".wheel-tree__row").evaluateAll((elements) => elements.flatMap((row) => {
      const swatch = row.querySelector(".wheel-swatch");
      return swatch ? [[row.textContent ?? "", getComputedStyle(swatch).backgroundColor] as const] : [];
    }));
    for (const [saga, accent] of APPROVED_SAGA_ACCENTS) expect(rows.find(([text]) => text.includes(saga))?.[1], `${saga} in the filters`).toBe(accent);
    // The disc: every saga's accent is the fill of at least one segment, since a section's songs alternate in depth.
    const fills = await discFills(scope);
    for (const [saga, accent] of APPROVED_SAGA_ACCENTS) expect(fills, `${saga} on the disc`).toContain(accent);
  }

  // The public wheel, with every bundled song on it.
  await page.goto("/wheel/#sel=1.________Aw");
  await expect(wheelImage(page)).toHaveAccessibleName("Song wheel with 50 songs");
  await check(page);

  // A result card carries its saga's swatch: one song from each of the two sagas that were once swapped.
  for (const [search, accent] of [["Charybdis", "rgb(69, 191, 165)"], ["Would You Fall", "rgb(229, 148, 160)"]] as const) {
    await page.goto("/wheel/");
    await page.getByRole("button", { name: "Clear all" }).click();
    await page.getByRole("searchbox", { name: "Search filters" }).fill(search);
    await page.getByRole("button", { name: "Include shown" }).click();
    await spinButton(page).click();
    await expect(page.locator(".wheel-result--latest")).toBeVisible({ timeout: 8000 });
    expect(await page.locator(".wheel-result--latest .wheel-swatch").evaluate((swatch) => getComputedStyle(swatch).backgroundColor)).toBe(accent);
  }

  // The same wheel inside the dashboard.
  await openSeededApp(page);
  await openWheel(page);
  const embedded = dialog(page);
  await embedded.getByRole("button", { name: "Select all" }).click();
  await check(embedded);
});
