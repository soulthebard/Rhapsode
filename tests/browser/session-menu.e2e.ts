/**
 * The header's one Session menu, and where the data actions went: Clear queue is in the Queue header, and full backups are in
 * Settings under Data & storage, apart from the session export.
 */
import { expect, goToSettings, openSeededApp, savedRecord, test } from "./support/app";

const sessionButton = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Session", exact: true });

test("one Session menu holds sharing, import and export, and starting over, in that order, and the toolbar has one control fewer", async ({ page }) => {
  await openSeededApp(page);
  // No separate Share session button and no Session options button: one control replaces the two.
  await expect(page.getByRole("button", { name: "Share session" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Session options" })).toHaveCount(0);
  const header = page.locator("header.app-header");
  const names = await header.getByRole("button").evaluateAll((buttons) => buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent?.trim() ?? ""));
  expect(names).toEqual(["Rhapsode, dashboard", "Session", "Singers", "Songs", "Settings", expect.stringMatching(/appearance/)]);

  await sessionButton(page).click();
  const menu = page.getByRole("menu");
  await expect(menu.getByRole("menuitem")).toHaveText([
    "Share session…", "Import session file…", "Export session file", "Import Discord announcement…", "New session…",
  ]);
  expect(await menu.getByRole("separator").count()).toBe(2);
  // The separators fall between the groups: sharing | file and announcement import, export | starting over.
  const order = await menu.locator("[role=menuitem], [role=separator]").evaluateAll((items) => items.map((item) => item.getAttribute("role") === "separator" ? "---" : (item.textContent ?? "").trim()));
  expect(order).toEqual(["Share session…", "---", "Import session file…", "Export session file", "Import Discord announcement…", "---", "New session…"]);
  // What moved is not here any more.
  await expect(menu.getByRole("menuitem", { name: /Clear queue/ })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: /Backup and restore/ })).toHaveCount(0);
});

test("Share session opens the same sharing panel from the menu, by keyboard too, and focus returns to the Session button", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  await sessionButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menuitem", { name: "Share session…" })).toBeFocused();
  await page.keyboard.press("Enter");
  const panel = page.getByRole("dialog", { name: "Share session" });
  await expect(panel).toBeVisible();
  await expect(panel.getByRole("textbox", { name: "Session link" })).toHaveValue(/#session=/);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(sessionButton(page)).toBeFocused();
  expect(await savedRecord(page)).toEqual(before);
});

test("the menu items keep their handlers: import and export a session file, import an announcement, and start over", async ({ page }) => {
  await openSeededApp(page);
  await sessionButton(page).click();
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Export session file" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);

  await sessionButton(page).click();
  await page.getByRole("menuitem", { name: "Import Discord announcement…" }).click();
  await expect(page.getByRole("heading", { name: "Import Discord announcement", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();

  await sessionButton(page).click();
  await page.getByRole("menuitem", { name: "New session…" }).click();
  await expect(page.getByRole("button", { name: "Start new session" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("full backups are under Data & storage in Settings, said apart from a session export, and keep their controls", async ({ page }) => {
  await openSeededApp(page);
  await goToSettings(page);
  const section = page.getByRole("region", { name: "Data & storage" });
  await expect(section).toBeVisible();
  await expect(section).toContainText("A full backup");
  await expect(section).toContainText("A session export");
  await expect(section).toContainText("none of your directory, templates, or settings");
  await expect(section.getByRole("button", { name: "Export saved backup" })).toBeVisible();
  await expect(section.getByText("Restore JSON backup")).toBeVisible();
  // The old name is gone, and the Session menu does not reach it.
  await expect(page.getByRole("heading", { name: "Application data" })).toHaveCount(0);
});

test("the Session menu stays reachable on a phone and does not widen the page", async ({ page }) => {
  await openSeededApp(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(sessionButton(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await sessionButton(page).click();
  const menu = page.getByRole("menu");
  const box = await menu.boundingBox();
  expect(box && box.x >= 0 && box.x + box.width <= 390).toBe(true);
});
