/** Clear Queue (Phase 6.1): one confirmed, undoable change that empties the rotation and nothing else. */
import type { Page } from "@playwright/test";
import {
  currentAnnouncement, expect, expectMode, expectQueue, goToDashboard, nowPlaying, openApp, openSeededApp, savedRecord,
  SEEDED_QUEUE, test, undoButton,
} from "./support/app";

const EMPTY = { current: null, waiting: [], held: [] } as const;
const ADVANCED = { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"] };

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const confirmation = (page: Page) => page.getByRole("dialog", { name: "Clear the queue?" });
const timer = (page: Page) => page.getByRole("group", { name: "Readiness timer" });

async function openClear(page: Page) {
  await page.getByRole("button", { name: "Queue options" }).click();
  await page.getByRole("menuitem", { name: /^Clear queue/ }).click();
  await expect(confirmation(page)).toBeVisible();
}

async function clearQueue(page: Page) {
  await openClear(page);
  await confirmation(page).getByRole("button", { name: "Clear queue", exact: true }).click();
  await expect(confirmation(page)).toBeHidden();
}

async function chooseSong(page: Page, search: string, title: string) {
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill(search);
  await panel(page).getByRole("row", { name: new RegExp(title) }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expect(panel(page).getByText(title, { exact: true })).toBeVisible();
}

/** A group cast of two assigned roles and one performance-specific role, saved. */
async function castGroup(page: Page) {
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: /^Cast / });
  for (const [role, username] of [["Odysseus", "tidewright"], ["Soldiers", "novaharp"]] as const) {
    const field = page.getByRole("combobox", { name: `Add singer to ${role}`, exact: true });
    await field.fill(username);
    await field.press("Enter");
    await expect(page.getByRole("list", { name: `Singers in ${role}` }).getByText(username, { exact: true })).toBeVisible();
  }
  await dialog.getByRole("button", { name: "Add custom role" }).click();
  await dialog.getByLabel("New role for this performance").fill("Narrator");
  await dialog.getByRole("button", { name: "Add role" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
}

type Saved = { session: { performedSongIds: string[]; performance: { mode: string; songId?: string; customRoles?: { name: string }[] } } };
const saved = async (page: Page) => (await savedRecord(page)).snapshot as unknown as Saved;

test("clears Now Playing, the waiting list and Holding together, keeps every record, and Undo and a reload agree", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);

  await openClear(page);
  // The confirmation counts everyone affected and says what stays.
  const dialog = confirmation(page);
  await expect(dialog).toContainText("This removes 6 singers from this session (Now Playing, 4 waiting, 1 on hold).");
  await expect(dialog).toContainText("singer directory, with its aliases and Discord IDs");
  await expect(dialog).toContainText("You can undo this until the page is reloaded or closed, under the usual Undo rules.");
  await expect(dialog).toContainText("completed-song history");
  await expect(dialog.getByRole("button", { name: "Clear queue", exact: true })).toHaveClass(/button--danger/);
  // Nothing is changed by asking.
  expect(await savedRecord(page)).toEqual(before);
  await expectQueue(page, SEEDED_QUEUE);

  await dialog.getByRole("button", { name: "Clear queue", exact: true }).click();
  await expectQueue(page, EMPTY);
  await expect(page.getByText("Queue cleared. 6 singers were removed from this session. The singer directory is kept.").first()).toBeVisible();

  // One write, with the directory, templates, catalog and settings exactly as they were.
  const after = await savedRecord(page);
  expect(after.revision).not.toBe(before.revision);
  expect(after.snapshot.session.queue).toEqual({ active: [], held: [] });
  expect(after.snapshot.durable).toEqual(before.snapshot.durable);

  // Undo is one step and puts everything back, in order, including the held singer.
  await expect(undoButton(page)).toBeEnabled();
  await undoButton(page).click();
  await expectQueue(page, SEEDED_QUEUE);
  expect((await savedRecord(page)).snapshot.session).toEqual(before.snapshot.session);
  await page.reload();
  await expectQueue(page, SEEDED_QUEUE);
  expect((await savedRecord(page)).snapshot.durable).toEqual(before.snapshot.durable);

  // The cleared state survives a reload too. Undo history is kept in memory only, so it is gone after one.
  await clearQueue(page);
  await page.reload();
  await expectQueue(page, EMPTY);
  expect((await savedRecord(page)).snapshot.session.queue).toEqual({ active: [], held: [] });
  expect((await savedRecord(page)).snapshot.durable).toEqual(before.snapshot.durable);
  await expect(undoButton(page)).toBeDisabled();
});

test("Cancel, Escape and the empty-queue state change nothing", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);

  await openClear(page);
  await confirmation(page).getByRole("button", { name: "Cancel" }).click();
  await expect(confirmation(page)).toBeHidden();
  await expect(page.getByText("Change canceled.")).toBeVisible();
  await expectQueue(page, SEEDED_QUEUE);
  expect(await savedRecord(page)).toEqual(before);

  await openClear(page);
  await page.keyboard.press("Escape");
  await expect(confirmation(page)).toBeHidden();
  await expectQueue(page, SEEDED_QUEUE);
  expect(await savedRecord(page)).toEqual(before);

  // With nobody queued the action stays listed, says why it does not apply, and opens nothing.
  await clearQueue(page);
  await expectQueue(page, EMPTY);
  const cleared = await savedRecord(page);
  await page.getByRole("button", { name: "Queue options" }).click();
  const item = page.getByRole("menuitem", { name: /^Clear queue/ });
  await expect(item).toHaveAttribute("aria-disabled", "true");
  await expect(item).toContainText("There are no singers to clear.");
  // It is marked unavailable rather than disabled, so a click is forced through to show it does nothing.
  await item.click({ force: true });
  await expect(confirmation(page)).toHaveCount(0);
  expect(await savedRecord(page)).toEqual(cleared);
});

test("a queue of only held singers can be cleared, and the confirmation counts them", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Actions for tidewright" }).click();
  await page.getByRole("menuitem", { name: "Hold" }).click();
  for (const name of ["quill_ember", "novaharp", "brinecaller"]) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Hold" }).click();
  }
  // Now Playing is the only active singer, and then they are held too.
  await page.getByRole("button", { name: "Hold marrow.lark" }).click();
  await expect(nowPlaying(page)).toContainText("No current singer");

  await openClear(page);
  await expect(confirmation(page)).toContainText("This removes 6 singers from this session (6 on hold).");
  await confirmation(page).getByRole("button", { name: "Clear queue", exact: true }).click();
  await expectQueue(page, EMPTY);
  expect((await savedRecord(page)).snapshot.session.queue).toEqual({ active: [], held: [] });
});

test("a running readiness timer stops, and the clear does not start one", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(timer(page)).toContainText("Running");

  await clearQueue(page);
  await expectQueue(page, EMPTY);
  await expect(timer(page)).not.toContainText("Running");
  await expect(timer(page)).toContainText("Unavailable: starts once someone is Now Playing");

  // Undo brings the singers back with the timer waiting to be started again, not carrying on.
  await undoButton(page).click();
  await expectQueue(page, SEEDED_QUEUE);
  await expect(timer(page)).toContainText("Inactive");
});

test("a paused readiness timer is reset by the clear, and Undo does not bring the paused countdown back", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Start timer" }).click();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(timer(page)).toContainText("Paused");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toBeVisible();

  await clearQueue(page);
  await expectQueue(page, EMPTY);
  await expect(timer(page)).not.toContainText("Paused");
  await expect(timer(page)).toContainText("Unavailable: starts once someone is Now Playing");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toHaveCount(0);

  await undoButton(page).click();
  await expectQueue(page, SEEDED_QUEUE);
  await expect(timer(page)).toContainText("Inactive");
  await expect(page.getByRole("button", { name: "Resume", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Start timer" })).toBeVisible();
});

test("an active group performance and its cast clear with the queue, the completed songs stay, and Undo restores them", async ({ page }) => {
  await openSeededApp(page);
  // A completed song, then a new song with a group cast for the next singer.
  await chooseSong(page, "monster", "Monster");
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, ADVANCED);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await castGroup(page);
  const before = await saved(page);
  expect(before.session.performedSongIds).toEqual(["epic:song:monster"]);
  expect(before.session.performance).toMatchObject({ mode: "group", songId: "epic:song:full-speed-ahead", customRoles: [{ name: "Narrator" }] });

  await openClear(page);
  await expect(confirmation(page)).toContainText("The selected song and its cast are cleared, and the readiness timer stops.");
  await confirmation(page).getByRole("button", { name: "Clear queue", exact: true }).click();
  await expectQueue(page, EMPTY);
  await expect(panel(page)).toContainText("Add a singer to choose a song.");
  const cleared = await saved(page);
  expect(cleared.session.performance).toEqual({ mode: "unspecified" });
  expect(cleared.session.performedSongIds).toEqual(["epic:song:monster"]);

  await undoButton(page).click();
  await expectQueue(page, ADVANCED);
  await expectMode(panel(page), "Group");
  await expect(panel(page).getByText("Full Speed Ahead", { exact: true })).toBeVisible();
  expect(await saved(page)).toEqual(before);

  // The cleared performance is what is saved, so it is what a reload shows.
  await clearQueue(page);
  await page.reload();
  await expect(panel(page)).toContainText("Add a singer to choose a song.");
  expect((await saved(page)).session.performance).toEqual({ mode: "unspecified" });
  expect((await saved(page)).session.performedSongIds).toEqual(["epic:song:monster"]);
});

test("the wheel belongs to the turn, so a clear starts its order over, and no wheel result is saved or restored", async ({ page }) => {
  await openSeededApp(page);
  const wheel = page.getByRole("dialog", { name: "Song wheel" });
  const openWheel = () => panel(page).getByRole("button", { name: /Song wheel/ }).first().click();

  // A shuffled order is kept for the turn while the wheel is closed, as before.
  await openWheel();
  await wheel.getByRole("button", { name: "Shuffle" }).click();
  await expect(wheel.getByText("40 songs on the wheel, shuffled")).toBeVisible();
  await wheel.getByRole("button", { name: "Close wheel" }).click();
  await openWheel();
  await expect(wheel.getByText("40 songs on the wheel, shuffled")).toBeVisible();
  await wheel.getByRole("button", { name: "Close wheel" }).click();

  // Clearing ends the turn, like removing the last singer does, so the wheel starts over.
  await clearQueue(page);
  await openWheel();
  await expect(wheel.getByText("40 songs on the wheel")).toBeVisible();
  await expect(wheel.getByText("shuffled")).toHaveCount(0);
  await expect(wheel.getByRole("region", { name: /^Latest/ })).toHaveCount(0);
  await wheel.getByRole("button", { name: "Close wheel" }).click();

  // The wheel's order and results are not in the saved record, so there is nothing of them for Undo to restore.
  expect(JSON.stringify((await savedRecord(page)).snapshot)).not.toMatch(/shuffl|batches|landed|"order"/i);
});

test("the announcement preview follows the committed clear and the Undo", async ({ page }) => {
  await openSeededApp(page);
  const full = await currentAnnouncement(page);
  // Now Playing is a mention (marrow.lark has a Discord ID), and everyone else is named.
  for (const name of ["tidewright", "novaharp", "brinecaller", "harbor.hymn"]) expect(full, name).toContain(name);

  await clearQueue(page);
  await expectQueue(page, EMPTY);
  const empty = await currentAnnouncement(page);
  expect(empty).not.toBe(full);
  for (const name of ["marrow.lark", "tidewright", "novaharp", "brinecaller", "harbor.hymn"]) {
    expect(empty, name).not.toContain(name);
  }

  await undoButton(page).click();
  await expectQueue(page, SEEDED_QUEUE);
  expect(await currentAnnouncement(page)).toBe(full);
});

test("a write that fails leaves the displayed queue whole and saves nothing, and a retry then clears it", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("No space for this test.", "QuotaExceededError");
    };
  });

  await clearQueue(page);
  await expect(page.getByRole("alert").filter({ hasText: "Change was not saved." })).toBeVisible();
  // Not partly cleared: every singer is still shown, and the saved record is untouched.
  await expectQueue(page, SEEDED_QUEUE);
  expect(await savedRecord(page)).toEqual(before);

  await page.getByRole("button", { name: "Retry save" }).click();
  await expectQueue(page, EMPTY);
  expect((await savedRecord(page)).snapshot.session.queue).toEqual({ active: [], held: [] });
  expect((await savedRecord(page)).snapshot.durable).toEqual(before.snapshot.durable);
});

test("discarding a failed clear keeps the queue and the saved data as they were", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("No space for this test.", "QuotaExceededError");
    };
  });
  await clearQueue(page);
  await expect(page.getByRole("alert").filter({ hasText: "Change was not saved." })).toBeVisible();
  await page.getByRole("button", { name: "Discard unsaved change" }).click();
  await expectQueue(page, SEEDED_QUEUE);
  expect(await savedRecord(page)).toEqual(before);
  await page.reload();
  await expectQueue(page, SEEDED_QUEUE);
});

test("a save from another tab blocks the clear, and nothing is cleared until the latest data is loaded and the action repeated", async ({ context, page }) => {
  await openSeededApp(page);
  await openClear(page);

  const otherTab = await context.newPage();
  await openApp(otherTab);
  await otherTab.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(otherTab, ADVANCED);
  const savedByOtherTab = await savedRecord(otherTab);

  await page.bringToFront();
  await confirmation(page).getByRole("button", { name: "Clear queue", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Another tab changed the saved data." })).toBeVisible();
  expect(await savedRecord(page)).toEqual(savedByOtherTab);

  await page.getByRole("button", { name: "Load latest saved data" }).click();
  await goToDashboard(page);
  await expectQueue(page, ADVANCED);
  expect(await savedRecord(page)).toEqual(savedByOtherTab);

  // Repeating the action now clears what is actually saved.
  await openClear(page);
  await expect(confirmation(page)).toContainText("This removes 6 singers");
  await confirmation(page).getByRole("button", { name: "Clear queue", exact: true }).click();
  await expectQueue(page, EMPTY);
});

test("Clear queue is in the Queue header's options and no longer in the Session menu, and it says what it covers", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: /Clear queue/ })).toHaveCount(0);
  await expect(page.getByRole("menuitem", { name: /New session/ })).toBeVisible();
  await page.keyboard.press("Escape");

  const header = page.locator(".queue__header");
  await expect(header.getByRole("button", { name: "Queue options" })).toBeVisible();
  await header.getByRole("button", { name: "Queue options" }).click();
  const item = page.getByRole("menuitem", { name: /^Clear queue/ });
  await expect(item).not.toHaveAttribute("aria-disabled", "true");
  await expect(item).toContainText("Removes Now Playing, everyone waiting and everyone on hold.");
  // The confirmation is the same one, and names every group it removes.
  await item.click();
  await expect(confirmation(page)).toBeVisible();
  await expect(confirmation(page)).toContainText("Now Playing, 4 waiting, 1 on hold");
  await page.keyboard.press("Escape");
  await expect(confirmation(page)).toBeHidden();
  expect(await savedRecord(page)).toEqual(before);
  // Focus returns to the menu button that opened it.
  await expect(header.getByRole("button", { name: "Queue options" })).toBeFocused();
});

test("the Queue options button keeps the header on one row where it did, and the queue is as dense", async ({ page }) => {
  await openSeededApp(page);
  const header = page.locator(".queue__header");
  const add = await header.getByRole("button", { name: /^Add singer/ }).boundingBox();
  const more = await header.getByRole("button", { name: "Queue options" }).boundingBox();
  const title = await header.getByRole("heading", { name: /^Queue/ }).boundingBox();
  if (!add || !more || !title) throw new Error("Not rendered");
  // Beside Add singer on the heading's row, to its right.
  expect(more.x).toBeGreaterThanOrEqual(add.x + add.width - 1);
  expect(Math.abs((more.y + more.height / 2) - (title.y + title.height / 2))).toBeLessThan(title.height);
  const rows = await page.getByRole("list", { name: "Waiting singers" }).locator("li").first().boundingBox();
  expect(rows?.height ?? 0).toBeLessThanOrEqual(44);
  for (const width of [390, 700]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(header.getByRole("button", { name: "Queue options" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
