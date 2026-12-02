/**
 * The Phase 6 dashboard: two workspaces, and a type scale that follows the window and the reader's own font size.
 * Sizes are checked as ranges and as relationships, never as exact pixels, because the scale is fluid by design.
 */
import type { Locator, Page } from "@playwright/test";
import { expect, fixture, goToDashboard, nowPlaying, openApp, openSeededApp, restoreBackup, test } from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const queue = (page: Page) => page.getByRole("region", { name: /^Queue/ });
const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error("Not rendered");
  return found;
};
const fontSize = (locator: Locator) => locator.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
const pageScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);

test("the performance workspace is level with Now Playing and runs to the bottom of the queue workspace", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeededApp(page);
  const now = await box(nowPlaying(page));
  const song = await box(panel(page));
  const waiting = await box(queue(page));
  const left = await box(page.locator(".stage__queue"));
  expect(Math.abs(song.y - now.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(song.y + song.height - (left.y + left.height))).toBeLessThanOrEqual(1);
  // The queue workspace is the wider one, at roughly two thirds.
  const share = left.width / (left.width + song.width);
  expect(share).toBeGreaterThan(0.6);
  expect(share).toBeLessThan(0.7);
  expect(waiting.y).toBeGreaterThanOrEqual(now.y + now.height - 1);
  expect(await pageScroll(page)).toBeLessThanOrEqual(0);
});

test("Now Playing is the current singer and the timer, and who is next is marked in the queue instead", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeededApp(page);
  const now = nowPlaying(page);
  await expect(now.getByText("Next in line")).toBeHidden();
  await expect(page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem").first()).toHaveClass(/row--next/);
  // The two parts sit side by side: the singer and its actions, and the readiness timer.
  const singer = await box(now.getByRole("group", { name: "Current singer actions" }));
  const timer = await box(now.getByRole("group", { name: /readiness|timer/i }).or(now.locator(".readiness")).first());
  expect(timer.x).toBeGreaterThan(singer.x + singer.width - 1);
  expect(Math.abs(timer.y - singer.y)).toBeLessThan(60);
});

test("the type scale starts inside the approved ranges at a laptop size and grows with the window", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSeededApp(page);
  const current = nowPlaying(page).locator(".now-playing__name");
  const name = page.getByRole("list", { name: "Waiting singers" }).locator(".row__name").first();
  const heading = queue(page).getByRole("heading", { level: 2 });
  const row = page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem").first();

  const small = { current: await fontSize(current), name: await fontSize(name), heading: await fontSize(heading), row: (await box(row)).height };
  expect(small.current).toBeGreaterThanOrEqual(28);
  expect(small.current).toBeLessThanOrEqual(32);
  expect(small.name).toBeGreaterThanOrEqual(17);
  expect(small.name).toBeLessThanOrEqual(18);
  expect(small.heading).toBeGreaterThanOrEqual(18);
  expect(small.heading).toBeLessThanOrEqual(20);
  expect(small.row).toBeGreaterThanOrEqual(37);
  expect(small.row).toBeLessThanOrEqual(42);

  await page.setViewportSize({ width: 1920, height: 1080 });
  expect(await fontSize(current)).toBeGreaterThanOrEqual(small.current);
  expect(await fontSize(name)).toBeGreaterThanOrEqual(small.name);
  expect((await box(row)).height).toBeGreaterThanOrEqual(small.row);
  // The dashboard is wider than the old 1440 px cap, and no longer than its new one.
  const width = (await box(page.locator(".stage"))).width;
  expect(width).toBeGreaterThan(1440);
  expect(width).toBeLessThanOrEqual(1680);
  expect(await pageScroll(page)).toBeLessThanOrEqual(0);
});

test("a larger browser font size makes the text larger and never smaller, and nothing overflows sideways", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeededApp(page);
  const current = nowPlaying(page).locator(".now-playing__name");
  const name = page.getByRole("list", { name: "Waiting singers" }).locator(".row__name").first();
  const before = { current: await fontSize(current), name: await fontSize(name) };

  // A reader who sets a larger default font size, applied the way the browser does, on the root element. The fluid part of
  // each size follows the window rather than the root, so the text grows by a little less than the 25% asked for.
  await page.addStyleTag({ content: "html { font-size: 125%; }" });
  expect(await fontSize(current)).toBeGreaterThanOrEqual(before.current * 1.15);
  expect(await fontSize(name)).toBeGreaterThanOrEqual(before.name * 1.15);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // The waiting list still scrolls on its own, rather than the page growing past the window.
  expect(await pageScroll(page)).toBeLessThanOrEqual(0);
  await expect(page.getByRole("button", { name: "Advance", exact: true })).toBeVisible();
});

test("the workspaces stack, queue first, in a narrow window", async ({ page }) => {
  await openSeededApp(page);
  await page.setViewportSize({ width: 700, height: 900 });
  const left = await box(page.locator(".stage__queue"));
  const song = await box(panel(page));
  expect(song.y).toBeGreaterThanOrEqual(left.y + left.height - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  // Narrow windows keep the Next in line line, since the queue is no longer beside it.
  await expect(nowPlaying(page).getByText("Next in line")).toBeVisible();
});

/**
 * A reader's own default font size, set the way the browser's setting does. It also changes what the `em` media queries
 * match, which a font size on the root element does not, so the layout reflows as it would for that reader.
 */
async function setDefaultFontSize(page: Page, pixels: number) {
  const session = await page.context().newCDPSession(page);
  await session.send("Page.enable");
  await session.send("Page.setFontSizes", { fontSizes: { standard: pixels, fixed: Math.round(pixels * 0.8) } });
  await page.reload();
  await expect(nowPlaying(page)).toBeAttached();
}

test("at larger default font sizes the text only gets larger, the layout reflows, and nothing is clipped or runs off the side", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openSeededApp(page);
  const current = nowPlaying(page).locator(".now-playing__name");
  const name = page.getByRole("list", { name: "Waiting singers" }).locator(".row__name").first();
  const sizes: { current: number; name: number }[] = [{ current: await fontSize(current), name: await fontSize(name) }];

  for (const pixels of [20, 24, 32, 48]) {
    await setDefaultFontSize(page, pixels);
    const now = { current: await fontSize(current), name: await fontSize(name) };
    const before = sizes.at(-1) as { current: number; name: number };
    // Each step up makes the text larger than the step before, and never smaller than the 100% size scaled by half the request.
    expect(now.current).toBeGreaterThan(before.current);
    expect(now.name).toBeGreaterThan(before.name);
    expect(now.name).toBeGreaterThanOrEqual((sizes[0] as { name: number }).name * (1 + (pixels / 16 - 1) * 0.7));
    sizes.push(now);

    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    // Every control is within the width of the window, and no label is cut off by its box.
    expect(await page.evaluate(() => [...document.querySelectorAll("button, input")]
      .filter((element) => { const box = element.getBoundingClientRect(); return box.width > 0 && box.right > innerWidth + 1; }).length)).toBe(0);
    expect(await page.evaluate(() => [...document.querySelectorAll("button, h2")].filter((element) => {
      const style = getComputedStyle(element);
      return element.getBoundingClientRect().width > 0 && style.overflow !== "visible" && style.textOverflow !== "ellipsis" && element.scrollWidth > element.clientWidth + 1;
    }).length)).toBe(0);
  }

  // At twice the default size, a 1440 px window is 45 em wide, so the workspaces stack as they do in a narrow window.
  await setDefaultFontSize(page, 32);
  const left = await box(page.locator(".stage__queue"));
  const song = await box(panel(page));
  expect(song.y).toBeGreaterThanOrEqual(left.y + left.height - 1);
  await expect(page.getByRole("button", { name: "Advance", exact: true })).toBeAttached();

  // The wheel opens with its disc in view, rather than scrolled away by the focus on Spin.
  await panel(page).getByRole("button", { name: /Song wheel/ }).first().click();
  const disc = await box(page.getByRole("dialog", { name: "Song wheel" }).getByRole("img", { name: /^Song wheel with / }));
  expect(disc.y).toBeGreaterThanOrEqual(0);
  await expect(page.getByRole("dialog", { name: "Song wheel" }).getByRole("button", { name: "Spin", exact: true })).toBeVisible();
});

const LONG_NAMES = fixture("long-names.backup.json");

/** The disc of typography the lines of an element break into, as the text on each line. */
const renderedLines = (locator: Locator) => locator.evaluate((element) => {
  const text = element.firstChild ? element : null;
  if (!text) return [];
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const lines: { top: number; text: string }[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const range = document.createRange();
    for (let index = 0; index < (node.textContent ?? "").length; index += 1) {
      range.setStart(node, index);
      range.setEnd(node, index + 1);
      const top = Math.round(range.getBoundingClientRect().top);
      const last = lines.at(-1);
      if (last && Math.abs(last.top - top) < 4) last.text += (node.textContent as string)[index];
      else lines.push({ top, text: (node.textContent as string)[index] as string });
    }
  }
  return lines.map(({ text: line }) => line);
});

test("long usernames wrap at their separators and are never cut off, in a phone window and at 200% zoom on half a monitor", async ({ page }) => {
  await openApp(page);
  await restoreBackup(page, LONG_NAMES);
  await goToDashboard(page);
  const names = [
    "thirty_two_character_username_01", "thirty_two_character_username_02", "abcdefghijklmnopqrstuvwxyzabcdef", "marrowlark.tidewright.quill.nova",
  ];
  // 390 px is a phone in portrait. 480 px is half of a 960 px window at 200% zoom.
  for (const [width, height] of [[390, 844], [480, 540]] as const) {
    await page.setViewportSize({ width, height });
    const waiting = page.getByRole("list", { name: "Waiting singers" }).locator(".row__name .singer-name");
    await expect(waiting).toHaveCount(4);
    // Every name is there in full, none is ellipsized or clipped, and it stays inside its row.
    expect(await waiting.allTextContents()).toEqual(names);
    expect(await waiting.evaluateAll((elements) => elements.map((element) => {
      const style = getComputedStyle(element);
      const row = element.closest(".row")?.getBoundingClientRect();
      const box = element.getBoundingClientRect();
      return { clipped: style.overflow !== "visible" || style.textOverflow === "ellipsis" || element.scrollWidth > element.clientWidth + 1, outside: !row || box.right > row.right + 1 || box.left < row.left - 1 };
    }))).toEqual(names.map(() => ({ clipped: false, outside: false })));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);

    // The current singer's name breaks only after a separator, never through the middle of a word.
    const lines = await renderedLines(nowPlaying(page).locator(".now-playing__name .singer-name"));
    expect(lines.join("")).toBe("the_quick_brown_fox_jumps_over_1");
    for (const line of lines.slice(0, -1)) expect(line, `a line of the current singer's name at ${width} px`).toMatch(/[_.-]$/);
  }
});
