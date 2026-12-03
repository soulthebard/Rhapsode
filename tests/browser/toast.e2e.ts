/**
 * Toast notifications: a queue action is confirmed by a compact toast at the corner of the window, not by a message in the
 * queue header. It dismisses itself after about five seconds, pauses while hovered or focused, can be dismissed by hand, and
 * never touches Undo. A failure or a warning stays where it is. Timing runs on Playwright's fake clock.
 */
import type { Page } from "@playwright/test";
import { expect, goToSettings, nowPlaying, openSeededApp, SEEDED_QUEUE, test, undoButton, expectQueue } from "./support/app";

const toast = (page: Page) => page.locator(".toast");
const HELD = { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller"], held: ["harbor.hymn", "marrow.lark"] };

/** The app on a fake clock that stands still until the test moves it. */
async function openOnFakeClock(page: Page) {
  await page.clock.install();
  await openSeededApp(page);
  await page.clock.pauseAt(new Date(Date.now() + 1000));
}

const hold = (page: Page) => nowPlaying(page).getByRole("button", { name: "Hold" }).click();
const advance = (page: Page, ms: number) => page.clock.runFor(ms);

test("a queue action is confirmed by a toast in the action bar's free middle, and the queue header shows nothing", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openOnFakeClock(page);
  const queue = page.locator("#queue");
  const before = await queue.boundingBox();
  const header = page.locator("#queue .queue__status");

  await hold(page);
  await expect(toast(page)).toContainText("marrow.lark is on hold.");
  await expect(toast(page).getByRole("button", { name: "Undo" })).toBeVisible();
  // Not in the queue header, and the queue did not change size or place.
  await expect(header).toHaveText("");
  expect(await queue.boundingBox()).toEqual(before);

  // Fixed in the window, in the empty middle of the action bar, so nothing it could cover is there: Undo, Advance, Copy and
  // Advance & Copy are all beside it, and the preview strip above keeps its controls.
  expect(await toast(page).evaluate((element) => getComputedStyle(element.closest(".toast-region") as Element).position)).toBe("fixed");
  const box = (await toast(page).boundingBox())!;
  const bar = (await page.getByRole("group", { name: "Primary actions" }).boundingBox())!;
  const undo = (await page.getByRole("button", { name: "Undo", exact: true }).first().boundingBox())!;
  const advance = (await page.getByRole("button", { name: "Advance", exact: true }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(undo.x + undo.width);
  expect(box.x + box.width).toBeLessThanOrEqual(advance.x);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height);
  expect(box.y).toBeGreaterThanOrEqual(bar.y);
  expect(box.width).toBeLessThanOrEqual(26 * 16 + 1);

  // It announces without taking focus, from a live region that was already on the page.
  await expect(page.locator(".toast-region")).toHaveAttribute("role", "status");
  expect(await page.evaluate(() => document.activeElement?.closest(".toast-region") ?? null)).toBeNull();
});

test("it dismisses itself after about five seconds, and a new message replaces it", async ({ page }) => {
  await openOnFakeClock(page);
  await hold(page);
  await expect(toast(page)).toBeVisible();
  await advance(page, 4900);
  await expect(toast(page)).toBeVisible();
  await advance(page, 200);
  await expect(toast(page)).toBeHidden();
  await expectQueue(page, { ...HELD, held: ["harbor.hymn", "marrow.lark"] });

  // A second action shows its own message, with a fresh countdown from that moment.
  await nowPlaying(page).getByRole("button", { name: "Hold" }).click();
  await expect(toast(page)).toContainText("tidewright is on hold.");
  await advance(page, 3000);
  await undoButton(page).click();
  await expect(toast(page)).toContainText("Last queue change undone.");
  await advance(page, 4900);
  await expect(toast(page)).toBeVisible();
  await advance(page, 200);
  await expect(toast(page)).toBeHidden();
});

test("hovering or keyboard focus pauses the countdown, and it resumes with the time that was left", async ({ page }) => {
  await openOnFakeClock(page);
  await hold(page);
  await expect(toast(page)).toBeVisible();
  await advance(page, 2000);

  // Hover: nothing happens however long the pointer stays. Leaving resumes with the remaining 3 seconds.
  const box = (await toast(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await advance(page, 20_000);
  await expect(toast(page)).toBeVisible();
  await page.mouse.move(4, 4);
  await advance(page, 2900);
  await expect(toast(page)).toBeVisible();

  // Keyboard focus pauses it the same way, and it is not lost when focus leaves the toast again.
  await toast(page).getByRole("button", { name: "Dismiss notification" }).focus();
  await advance(page, 20_000);
  await expect(toast(page)).toBeVisible();
  await page.getByRole("button", { name: "Add singer" }).focus();
  await advance(page, 50);
  await expect(toast(page)).toBeVisible();
  await advance(page, 100);
  await expect(toast(page)).toBeHidden();
});

test("dismissing by hand leaves Undo and the queue as they were, and the toast's own Undo works", async ({ page }) => {
  await openOnFakeClock(page);
  await hold(page);
  await expect(toast(page)).toBeVisible();
  const add = page.getByRole("button", { name: "Add singer" });
  await add.focus();
  await toast(page).getByRole("button", { name: "Dismiss notification" }).focus();
  await page.keyboard.press("Enter");
  await expect(toast(page)).toBeHidden();
  // Keyboard focus goes back to where it was, not to the top of the page.
  await expect(add).toBeFocused();

  // The Undo history is untouched: the persistent Undo button still undoes the hold.
  await expectQueue(page, HELD);
  await expect(undoButton(page)).toBeEnabled();
  await undoButton(page).click();
  await expectQueue(page, SEEDED_QUEUE);

  // And the Undo link inside a toast does the same.
  await hold(page);
  await toast(page).getByRole("button", { name: "Undo" }).click();
  await expectQueue(page, SEEDED_QUEUE);
  await expect(toast(page)).toContainText("Last queue change undone.");
});

test("a failure stays on screen and is not a toast, while a confirmation on the same screen is", async ({ page }) => {
  await openOnFakeClock(page);
  await goToSettings(page);
  const seconds = page.getByRole("spinbutton", { name: /Readiness timer duration/ });
  await seconds.fill("0");
  await page.getByRole("button", { name: "Save duration" }).click();
  const problem = page.locator(".screen-notice");
  await expect(problem).toContainText("Choose a whole timer duration between 1 and 3,600 seconds.");
  await expect(toast(page)).toHaveCount(0);
  // It does not time out.
  await advance(page, 120_000);
  await expect(problem).toContainText("Choose a whole timer duration");

  // A valid value is a confirmation, so it is a toast, and it replaces the failure.
  await seconds.fill("90");
  await page.getByRole("button", { name: "Save duration" }).click();
  await expect(toast(page)).toContainText("Readiness duration saved.");
  await expect(problem).toHaveText("");
  await advance(page, 5100);
  await expect(toast(page)).toBeHidden();
});

test("on a phone the toast spans the bottom of the window and still clears the action bar", async ({ page }) => {
  await openOnFakeClock(page);
  // The seeding helper uses the desktop header, so the window is narrowed once the app is open.
  await page.setViewportSize({ width: 390, height: 844 });
  await hold(page);
  await expect(toast(page)).toBeVisible();
  const box = (await toast(page).boundingBox())!;
  const bar = (await page.getByRole("group", { name: "Primary actions" }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  expect(box.width).toBeGreaterThan(390 - 40);
  expect(box.y + box.height).toBeLessThanOrEqual(844);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("it follows the theme, and it does not animate under reduced motion", async ({ page }) => {
  await openOnFakeClock(page);
  const surface = (name: string) => page.evaluate((token) => {
    const probe = document.createElement("div");
    probe.style.background = `var(${token})`;
    document.body.append(probe);
    const color = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return color;
  }, name);
  for (const scheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await hold(page);
    await expect(toast(page)).toBeVisible();
    expect(await toast(page).evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(await surface("--color-raised-surface"));
    await undoButton(page).click();
    await expectQueue(page, SEEDED_QUEUE);
    await advance(page, 5100);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await hold(page);
  await expect(toast(page)).toBeVisible();
  expect(await toast(page).evaluate((element) => getComputedStyle(element).animationName)).toBe("none");
});

test("at a half-monitor window the toast covers no button, link or field, including the preview toggle", async ({ page }) => {
  for (const [width, height] of [[960, 600], [960, 800], [1280, 600], [860, 700]] as const) {
    await page.setViewportSize({ width, height });
    await openOnFakeClock(page);
    await hold(page);
    await expect(toast(page)).toBeVisible();
    const covered = await page.evaluate(() => {
      const shown = document.querySelector(".toast")!.getBoundingClientRect();
      const hidden: string[] = [];
      for (const element of document.querySelectorAll<HTMLElement>("button, a[href], input, select, textarea, summary, [role=radio], [role=switch]")) {
        if (element.closest(".toast-region")) continue;
        const box = element.getBoundingClientRect();
        if (box.width === 0 || box.height === 0 || getComputedStyle(element).visibility === "hidden") continue;
        const across = Math.min(box.right, shown.right) - Math.max(box.left, shown.left);
        const down = Math.min(box.bottom, shown.bottom) - Math.max(box.top, shown.top);
        if (across > 1 && down > 1) hidden.push(element.getAttribute("aria-label") ?? element.textContent?.trim().slice(0, 40) ?? element.tagName);
      }
      return hidden;
    });
    expect(covered, `${width}x${height}`).toEqual([]);
    // The preview strip's own toggle is reachable by pointer: nothing sits on top of it.
    const toggle = page.getByRole("radio", { name: "Rendered" });
    const point = (await toggle.boundingBox())!;
    expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest(".toast") ?? null, { x: point.x + point.width / 2, y: point.y + point.height / 2 })).toBeNull();
  }
});
