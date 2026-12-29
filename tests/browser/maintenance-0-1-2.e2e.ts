/**
 * Version 0.1.2: a song the manager adds stays off the wheel until it is checked, the songs-performed count can be
 * reset without touching the queue or deleting the completed songs, the wheel's rule for performed songs is a saved
 * choice, and what is off the wheel can be listed with the reasons.
 */
import type { Page } from "@playwright/test";
import {
  expect, expectMode, expectQueue, goToDashboard, openSeededApp, savedRecord, SEEDED_QUEUE, test, undoButton,
} from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const wheel = (page: Page) => page.getByRole("dialog", { name: "Song wheel" });
const confirmation = (page: Page) => page.getByRole("dialog", { name: "Reset performance counts?" });
const resetItem = (page: Page) => page.getByRole("menuitem", { name: /^Reset performance counts/ });

const FIRST = "epic:song:full-speed-ahead";
const SECOND = "epic:song:monster";

type Saved = { session: { queue: unknown; performedSongIds: string[]; earlierPerformedSongIds: string[] }; durable: unknown };
const saved = async (page: Page) => (await savedRecord(page)).snapshot as unknown as Saved;

async function perform(page: Page, search: string, title: string) {
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill(search);
  await panel(page).getByRole("row", { name: new RegExp(title) }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expectMode(panel(page), "Solo");
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectMode(panel(page), "Unspecified");
}

async function openWheel(page: Page) {
  await panel(page).getByRole("button", { name: /Song wheel/ }).first().click();
  await expect(wheel(page)).toBeVisible();
}

const queueOptions = (page: Page) => page.getByRole("button", { name: "Queue options" });

async function reset(page: Page) {
  await queueOptions(page).click();
  await resetItem(page).click();
  await confirmation(page).getByRole("button", { name: "Reset counts", exact: true }).click();
  await expect(confirmation(page)).toBeHidden();
  await expect(page.getByText("Performance counts reset to zero. The queue is unchanged.").first()).toBeVisible();
}

test("a song the manager adds stays off the wheel until it is checked, for that turn", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await page.getByRole("button", { name: "Add a song" }).click();
  const editor = page.getByRole("region", { name: "Add a song" });
  await editor.getByLabel("Title").fill("My Fan Song");
  await editor.getByLabel("New role name").fill("Hero");
  await editor.getByRole("button", { name: "Add role" }).click();
  await editor.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByText("My Fan Song added.")).toBeVisible();
  await page.reload();
  await goToDashboard(page);
  const before = await savedRecord(page);

  await openWheel(page);
  await expect(wheel(page).getByText("40 songs on the wheel")).toBeVisible();
  await expect(wheel(page).getByText("Songs you added start unchecked. Checking one lasts until the turn changes.")).toBeVisible();
  await wheel(page).getByRole("searchbox", { name: "Search filters" }).fill("fan song");
  const box = wheel(page).getByRole("checkbox", { name: "My Fan Song" });
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(wheel(page).getByText("41 songs on the wheel")).toBeVisible();
  await box.uncheck();
  await expect(wheel(page).getByText("40 songs on the wheel")).toBeVisible();
  await box.check();
  // Checking a song is not saved, and closing the wheel keeps it for this turn.
  await page.keyboard.press("Escape");
  await openWheel(page);
  await expect(wheel(page).getByText("41 songs on the wheel")).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await savedRecord(page)).toEqual(before);

  // It can still be chosen by hand whether or not it is on the wheel.
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await openWheel(page);
  await expect(wheel(page).getByText("40 songs on the wheel")).toBeVisible();
  await page.keyboard.press("Escape");
  await perform(page, "fan song", "My Fan Song");
});

test("resetting performance counts changes only the count, can be undone, and persists", async ({ page }) => {
  await openSeededApp(page);
  await perform(page, "full speed", "Full Speed Ahead");
  const before = await savedRecord(page);
  const state = before.snapshot as unknown as Saved;
  expect(state.session.performedSongIds).toEqual([FIRST]);

  await queueOptions(page).click();
  await expect(page.getByRole("menuitem", { name: /^Clear queue/ })).toContainText("Performance counts are kept.");
  await expect(resetItem(page)).toContainText("1 song performed this session.");
  await resetItem(page).click();
  await expect(confirmation(page)).toContainText("from 1 back to 0");
  await confirmation(page).getByRole("button", { name: "Cancel" }).click();
  expect(await savedRecord(page)).toEqual(before);

  await reset(page);
  await expect(queueOptions(page)).toBeFocused();
  let after = await saved(page);
  expect(after.session.performedSongIds).toEqual([]);
  expect(after.session.earlierPerformedSongIds).toEqual([FIRST]);
  expect(after.session.queue).toEqual(state.session.queue);
  expect(after.durable).toEqual(state.durable);
  await queueOptions(page).click();
  await expect(resetItem(page)).toContainText("No performances are counted yet.");
  await page.keyboard.press("Escape");
  await openWheel(page);
  await expect(wheel(page).getByText("0 this session")).toBeVisible();
  await page.keyboard.press("Escape");

  await undoButton(page).click();
  await expect(page.getByText("Performance count reset undone.").first()).toBeVisible();
  expect((await savedRecord(page)).snapshot).toEqual(before.snapshot);

  await reset(page);
  await page.reload();
  after = await saved(page);
  expect([after.session.performedSongIds, after.session.earlierPerformedSongIds]).toEqual([[], [FIRST]]);

  await perform(page, "monster", "Monster");
  await page.reload();
  after = await saved(page);
  expect([after.session.performedSongIds, after.session.earlierPerformedSongIds]).toEqual([[SECOND], [FIRST]]);
  await queueOptions(page).click();
  await expect(resetItem(page)).toContainText("1 song performed this session.");
});

test("the queue is untouched by a reset, and Clear queue leaves the count alone", async ({ page }) => {
  await openSeededApp(page);
  await perform(page, "full speed", "Full Speed Ahead");
  await queueOptions(page).click();
  await page.getByRole("menuitem", { name: /^Clear queue/ }).click();
  await page.getByRole("dialog", { name: "Clear the queue?" }).getByRole("button", { name: "Clear queue", exact: true }).click();
  await expectQueue(page, { current: null, waiting: [], held: [] });
  expect((await saved(page)).session.performedSongIds).toEqual([FIRST]);

  // The count can be reset with an empty queue.
  await reset(page);
  await expectQueue(page, { current: null, waiting: [], held: [] });
  await undoButton(page).click();
  await undoButton(page).click();
  await expect(panel(page)).toBeVisible();
  await expectQueue(page, { ...SEEDED_QUEUE, current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"] });
});

const skipRule = (page: Page) => wheel(page).getByRole("combobox", { name: "Skip performed songs" });
const recentBox = (page: Page) => wheel(page).getByRole("spinbutton", { name: "Number of recent performances" });
const onWheel = (page: Page, count: number) =>
  expect(wheel(page).getByText(`${count} ${count === 1 ? "song" : "songs"} on the wheel`, { exact: true })).toBeVisible();
const offButton = (page: Page) => wheel(page).getByRole("button", { name: /off the wheel/ });
const offList = (page: Page) => page.getByRole("dialog", { name: "Songs off the wheel" });
const row = (page: Page, title: string) => offList(page).getByRole("listitem").filter({ hasText: title });
const savedRule = async (page: Page) =>
  ((await savedRecord(page)).snapshot as unknown as { durable: { settings: { wheelSkip?: unknown } } }).durable.settings.wheelSkip;

test("the rule for performed songs is saved, counts recent performances, and brings songs back", async ({ page }) => {
  await openSeededApp(page);
  await perform(page, "full speed", "Full Speed Ahead");
  await perform(page, "monster", "Monster");
  await openWheel(page);
  await expect(skipRule(page)).toHaveValue("off");
  await onWheel(page, 40);

  await skipRule(page).selectOption({ label: "Entire session" });
  await onWheel(page, 38);
  await skipRule(page).selectOption({ label: "Recent performances" });
  await expect(recentBox(page)).toHaveValue("5");
  await onWheel(page, 38);
  await recentBox(page).fill("1");
  await recentBox(page).press("Enter");
  await onWheel(page, 39);
  await expect.poll(() => savedRule(page)).toEqual({ mode: "recent", recent: 1 });
  // A number that is not allowed is refused and the saved one stays.
  await recentBox(page).fill("0");
  await recentBox(page).press("Enter");
  await expect(wheel(page).getByRole("alert")).toHaveText("Enter a whole number from 1 to 999.");
  await expect(recentBox(page)).toHaveValue("1");
  await onWheel(page, 39);
  await recentBox(page).fill("2");
  await recentBox(page).press("Tab");
  await onWheel(page, 38);
  await page.keyboard.press("Escape");

  // A third performance pushes the first out of the last two, and the choice survives the turn and a reload.
  await perform(page, "open arms", "Open Arms");
  await page.reload();
  await goToDashboard(page);
  await openWheel(page);
  await expect(skipRule(page)).toHaveValue("recent");
  await expect(recentBox(page)).toHaveValue("2");
  await onWheel(page, 38);
  await offButton(page).click();
  await expect(row(page, "Full Speed Ahead")).toHaveCount(0);
  await expect(row(page, "Open Arms")).toContainText("Performed recently, skipped for 2 more performances");
  await expect(row(page, "Monster")).toContainText("Performed recently, skipped for 1 more performance");
  await offList(page).getByRole("button", { name: "Close" }).click();

  // Pick 3 draws from the same songs as the disc.
  await wheel(page).getByRole("searchbox", { name: "Search filters" }).fill("monster");
  await wheel(page).getByRole("button", { name: "Clear all" }).click();
  for (const title of ["Open Arms", "Monster", "Polyphemus", "Survive"]) {
    await wheel(page).getByRole("searchbox", { name: "Search filters" }).fill(title);
    await wheel(page).getByRole("checkbox", { name: new RegExp(`^${title} track`) }).check();
  }
  await onWheel(page, 2);
  await expect(wheel(page).getByRole("button", { name: "Pick 3", exact: true })).toBeDisabled();
  await expect(wheel(page).getByText("2 songs are off only because of earlier performances.", { exact: false })).toBeVisible();
});

test("what is off the wheel is listed with every reason, by keyboard, and nothing is let back to fill an empty wheel", async ({ page }) => {
  await openSeededApp(page);
  await perform(page, "full speed", "Full Speed Ahead");
  await openWheel(page);
  // Nothing but the Cut Song Saga is off to begin with.
  await expect(offButton(page)).toHaveText("10 songs off the wheel");
  await skipRule(page).selectOption({ label: "Entire session" });
  await expect(offButton(page)).toHaveText("11 songs off the wheel, 1 performed");

  await wheel(page).getByRole("searchbox", { name: "Search filters" }).fill("full speed");
  await wheel(page).getByRole("checkbox", { name: "Full Speed Ahead" }).uncheck();
  await offButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(offList(page)).toBeFocused();
  await expect(row(page, "Full Speed Ahead")).toContainText("Performed this session. Unchecked");
  await expect(offList(page).getByText("39 on the wheel. 1 is off because of performances.")).toBeVisible();
  // Escape closes the list and not the wheel.
  await page.keyboard.press("Escape");
  await expect(offList(page)).toBeHidden();
  await expect(wheel(page)).toBeVisible();
  await expect(offButton(page)).toBeFocused();

  await wheel(page).getByRole("button", { name: "Clear all" }).click();
  await wheel(page).getByRole("checkbox", { name: "Full Speed Ahead" }).check();
  await onWheel(page, 0);
  await expect(wheel(page).getByRole("button", { name: "Spin", exact: true })).toBeDisabled();
  await expect(wheel(page).getByText("No songs are eligible, so there is nothing to spin.")).toBeVisible();
  await expect(wheel(page).getByText("1 song is off only because of earlier performances.", { exact: false })).toBeVisible();
  await page.keyboard.press("Escape");

  // Resetting the count empties the rule's record, and Undo restores it.
  await reset(page);
  await openWheel(page);
  await expect(skipRule(page)).toHaveValue("session");
  await onWheel(page, 1);
  await page.keyboard.press("Escape");
  await undoButton(page).click();
  await expect(page.getByText("Performance count reset undone.").first()).toBeVisible();
  await openWheel(page);
  await onWheel(page, 0);
});

test("a choice that cannot be saved is reported in front of the manager, and the wheel comes back with it", async ({ page }) => {
  await openSeededApp(page);
  await openWheel(page);
  const before = await savedRecord(page);
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException("No space for this test.", "QuotaExceededError");
    };
  });
  await skipRule(page).selectOption({ label: "Entire session" });
  await expect(page.getByRole("alert").filter({ hasText: "Change was not saved." })).toBeVisible();
  await expect(wheel(page)).toBeHidden();
  expect(await savedRecord(page)).toEqual(before);
  await page.getByRole("button", { name: "Retry save" }).click();
  await expect(wheel(page)).toBeVisible();
  await expect(skipRule(page)).toHaveValue("session");
  expect(await savedRule(page)).toEqual({ mode: "session", recent: 5 });
});
