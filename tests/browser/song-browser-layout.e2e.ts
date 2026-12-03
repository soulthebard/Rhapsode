/** The song browser in the expanded desktop panel: the results take the room that is left, and only they scroll. */
import type { Locator, Page } from "@playwright/test";
import { expect, openSeededApp, test } from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error("Not rendered");
  return found;
};
const stageHeight = (page: Page) => page.locator(".stage").evaluate((el) => Math.round(el.getBoundingClientRect().height));

async function layout(page: Page) {
  const results = panel(page).getByRole("grid", { name: "Songs" });
  const section = await box(panel(page));
  const search = await box(panel(page).getByRole("combobox", { name: "Search songs" }));
  const list = await box(results);
  // Choose is in the highlighted row, so the only thing under the results is the launcher.
  const confirm = await box(panel(page).getByRole("button", { name: /Song wheel/ }));
  const scrolls = await panel(page).evaluate((el) => el.scrollHeight - el.clientHeight);
  const listScrolls = await results.evaluate((el) => el.scrollHeight > el.clientHeight);
  return { section, search, list, confirm, scrolls, listScrolls };
}

for (const size of [{ width: 1280, height: 800 }, { width: 1280, height: 640 }, { width: 1600, height: 1000 }]) {
  test(`the results fill the panel at ${size.width} × ${size.height}, anchored between the search and the launcher, with no confirmation footer`, async ({ page }) => {
    await page.setViewportSize(size);
    await openSeededApp(page);
    const found = await layout(page);

    // Search at the top, the launcher at the bottom, the results between, and nothing else scrolls.
    expect(found.search.y).toBeLessThan(found.list.y);
    expect(found.list.y + found.list.height).toBeLessThanOrEqual(found.confirm.y);
    expect(found.confirm.y + found.confirm.height).toBeLessThanOrEqual(found.section.y + found.section.height + 1);
    expect(found.scrolls).toBeLessThanOrEqual(1);
    expect(found.listScrolls).toBe(true);
    // The results are not held to the old 13 rem (208 px) when the panel has more room.
    if (size.height >= 800) expect(found.list.height).toBeGreaterThan(208);
    // The room left under the results is only the launcher bar and the panel's padding: the confirmation footer is gone.
    expect(found.section.y + found.section.height - (found.confirm.y + found.confirm.height)).toBeLessThan(24);
    await expect(panel(page).getByRole("button", { name: "Confirm song" })).toHaveCount(0);
  });
}

test("the results follow the window as it is resized, and the dashboard does not get taller", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openSeededApp(page);
  const list = panel(page).getByRole("grid", { name: "Songs" });
  const tall = await box(list);
  const stage = await stageHeight(page);

  await page.setViewportSize({ width: 1280, height: 680 });
  const shorter = await box(list);
  expect(shorter.height).toBeLessThan(tall.height);
  expect(await stageHeight(page)).toBeLessThan(stage);

  await page.setViewportSize({ width: 1280, height: 1000 });
  expect((await box(list)).height).toBeGreaterThan(tall.height);

  // The browser itself adds no height: with a song chosen, the stage is as tall as with the browser open.
  await page.setViewportSize({ width: 1280, height: 800 });
  const withBrowser = await stageHeight(page);
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
  await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expect(panel(page).getByRole("button", { name: "Change song" })).toBeVisible();
  expect(await stageHeight(page)).toBe(withBrowser);
});

test("changing a committed song keeps the search at the top, with Choose and the cast warning in the highlighted row", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await openSeededApp(page);
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
  await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  // A cast with a performance-specific role, so that changing the song shows the discard warning.
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  const field = page.getByRole("combobox", { name: "Add singer to Odysseus", exact: true });
  await field.fill("tidewright");
  await field.press("Enter");
  await dialog.getByRole("button", { name: "Add custom role" }).click();
  await dialog.getByLabel("New role for this performance").fill("Narrator");
  await dialog.getByRole("button", { name: "Add role" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await panel(page).getByRole("button", { name: "Change song" }).click();
  const warning = panel(page).getByText("Choosing a different song discards this cast.");
  await expect(warning).toBeVisible();
  const found = await layout(page);
  // The warning is in the highlighted row, with the action it concerns, inside the results.
  const row = panel(page).locator('[data-current="true"]');
  await expect(row.getByText("Choosing a different song discards this cast.")).toBeVisible();
  await expect(row.getByRole("button", { name: /^Choose “/ })).toBeEnabled();
  const warned = await box(warning);
  expect(warned.y).toBeGreaterThanOrEqual(found.list.y - 1);
  expect(warned.y + warned.height).toBeLessThanOrEqual(found.list.y + found.list.height + 1);
  // Nothing is under the results but the launcher, and nothing outside the results scrolls.
  expect(found.list.y + found.list.height).toBeLessThanOrEqual(found.confirm.y);
  expect(found.confirm.y + found.confirm.height).toBeLessThanOrEqual(found.section.y + found.section.height + 1);
  expect(found.scrolls).toBeLessThanOrEqual(1);
});

for (const size of [{ width: 700, height: 800 }, { width: 1280, height: 560 }, { width: 835, height: 800 }]) {
  test(`a window of ${size.width} × ${size.height} keeps the results at their fixed maximum height`, async ({ page }) => {
    await page.setViewportSize(size);
    await openSeededApp(page);
    const show = panel(page).getByRole("button", { name: "Show song panel" });
    if (await show.count()) await show.click();
    const list = panel(page).getByRole("grid", { name: "Songs" });
    await list.scrollIntoViewIfNeeded();
    await expect(list).toBeVisible();
    expect((await box(list)).height).toBeLessThanOrEqual(208 + 1);
  });
}
