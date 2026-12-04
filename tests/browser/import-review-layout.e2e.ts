/**
 * The rows of the import reviews: names get the room that is there, instead of wrapping in a narrow column.
 * This is a check of the production build, where the order of the stylesheets differs from the development server's.
 */
import type { Locator, Page } from "@playwright/test";
import { expect, fixture, importSessionFile, openApp, openSeededApp, openShare, test } from "./support/app";

const NAMES = fixture("review-names.session.json");
/** Half a monitor, a large desktop monitor, and a phone. */
const WINDOWS = [{ width: 960, height: 1000 }, { width: 2560, height: 1300 }, { width: 360, height: 740 }] as const;

const review = (page: Page) => page.getByRole("dialog", { name: "Review shared session" });

/** How each row of a review list was laid out, relative to its own row. */
const rows = (list: Locator) => list.getByRole("listitem").evaluateAll((items) => items.map((item) => {
  const name = item.querySelector(".singer-name") as HTMLElement;
  const range = document.createRange();
  range.selectNodeContents(name);
  const row = item.getBoundingClientRect();
  const cell = (item.querySelector(".row__name") as HTMLElement).getBoundingClientRect();
  const index = item.querySelector(".row__position")?.getBoundingClientRect();
  return {
    name: name.textContent ?? "",
    lines: new Set([...range.getClientRects()].map((box) => Math.round(box.top))).size,
    share: cell.width / row.width,
    start: Math.round(cell.left - row.left),
    indexEnd: index ? Math.round(index.right - row.left) : undefined,
    overflows: item.scrollWidth > item.clientWidth,
  };
}));

async function checkRows(lists: readonly Locator[], width: number) {
  const all = (await Promise.all(lists.map(rows))).flat();
  expect(all.length).toBeGreaterThan(0);
  for (const row of all) {
    expect.soft(row.share, `${row.name} gets most of its row at ${width}`).toBeGreaterThan(0.7);
    // Only a very long name in a phone window needs a second line.
    expect.soft(row.lines, `${row.name} at ${width}`).toBeLessThanOrEqual(width < 640 && row.name.length > 20 ? 2 : 1);
    expect.soft(row.overflows, `${row.name} at ${width}`).toBe(false);
  }
  // Waiting and Holding names start at the same place, and the queue numbers end at the same place.
  expect(new Set(all.map(({ start }) => start)).size, `name column at ${width}`).toBe(1);
  expect(new Set(all.flatMap(({ indexEnd }) => indexEnd ?? [])).size, `numbers at ${width}`).toBeLessThanOrEqual(1);
}

async function checkSharedReview(page: Page) {
  const dialog = review(page);
  await expect(dialog).toContainText("bartholomew.featherstonehaugh.99");
  const section = (name: RegExp) => dialog.locator("section").filter({ has: page.getByRole("heading", { name }) }).getByRole("list");
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await checkRows([section(/^Waiting/), section(/^Holding/)], size.width);
  }
}

test("a session file review gives names the width of the list, in Waiting and in Holding", async ({ page }) => {
  await openSeededApp(page);
  await importSessionFile(page, NAMES);
  await checkSharedReview(page);
});

test("a session link review is laid out the same way", async ({ page, context }) => {
  await openSeededApp(page);
  await importSessionFile(page, NAMES);
  await review(page).getByRole("button", { name: "Continue to replace…" }).click();
  await page.getByRole("button", { name: "Replace session" }).click();
  await expect(review(page)).toBeHidden();
  await openShare(page);
  const link = await page.getByRole("textbox", { name: "Session link" }).inputValue();
  const recipient = await context.newPage();
  await openApp(recipient, link);
  await checkSharedReview(recipient);
});

test("the Discord announcement import lists its incoming singers the same way", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await page.getByRole("menuitem", { name: "Import Discord announcement…" }).click();
  await page.getByRole("radio", { name: "Queue only", exact: true }).check();
  await page.getByRole("textbox", { name: "Announcement text" }).fill([
    "Now Playing: @opening.lark", "Next in line: @second.voice", "", "Waiting:",
    "- @ivy", "- @bartholomew.featherstonehaugh.99", "- @marrow.lark", "", "Holding:", "- @wrenwood.of.the.far.meadows", "- @ox",
  ].join("\n"));
  await page.getByRole("button", { name: "Recognize announcement" }).click();
  await expect(page.getByRole("heading", { name: "Review the mapping" })).toBeFocused();
  const lists = [page.getByRole("list", { name: "Incoming waiting" }), page.getByRole("list", { name: "Incoming holding" })];
  for (const size of WINDOWS) {
    await page.setViewportSize(size);
    await checkRows(lists, size.width);
  }
});
