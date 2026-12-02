/** Scheduled removal: marking, the Advance confirmation, Undo, and what is saved. */
import type { Page } from "@playwright/test";
import {
  clipboardAttempts, expect, expectQueue, nowPlaying, openSeededApp, savedRecord, setClipboardFailing, SEEDED_QUEUE, test,
  undoButton,
} from "./support/app";

const queueRegion = (page: Page) => page.getByRole("region", { name: "Queue" });
const dialog = (page: Page) => page.getByRole("dialog", { name: /is on their final turn$/ });

async function markCurrent(page: Page) {
  await nowPlaying(page).getByRole("button", { name: /^More actions for / }).click();
  await page.getByRole("menuitem", { name: "Remove after turn" }).click();
}

async function markWaiting(page: Page, name: string) {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Remove after turn" }).click();
}

test("several singers can be marked at once, each shows a compact indicator, and the mark is saved and cancellable", async ({ page }) => {
  await openSeededApp(page);
  await markCurrent(page);
  await markWaiting(page, "quill_ember");
  await markWaiting(page, "brinecaller");
  await expect(nowPlaying(page).getByText("Final turn")).toBeVisible();
  await expect(queueRegion(page).getByText("Final turn")).toHaveCount(2);
  // Marking changes nothing else.
  await expectQueue(page, SEEDED_QUEUE);

  await page.reload();
  await expect(nowPlaying(page).getByText("Final turn")).toBeVisible();
  await expect(queueRegion(page).getByText("Final turn")).toHaveCount(2);
  const record = (await savedRecord(page)).snapshot as unknown as { session: { queue: { active: { finalTurn?: boolean }[] } } };
  expect(record.session.queue.active.map((entry) => entry.finalTurn === true)).toEqual([true, false, true, false, true]);

  await page.getByRole("button", { name: "Actions for quill_ember" }).click();
  await page.getByRole("menuitem", { name: "Cancel removal after turn" }).click();
  await expect(queueRegion(page).getByText("Final turn")).toHaveCount(1);
  await undoButton(page).click();
  await expect(queueRegion(page).getByText("Final turn")).toHaveCount(2);
});

test("a held singer keeps their mark through Holding and back", async ({ page }) => {
  await openSeededApp(page);
  await markWaiting(page, "novaharp");
  await page.getByRole("button", { name: "Actions for novaharp" }).click();
  await page.getByRole("menuitem", { name: "Hold" }).click();
  await expect(page.getByRole("list", { name: "Held singers" }).getByText("Final turn")).toBeVisible();
  await page.getByRole("button", { name: "Return novaharp" }).click();
  await page.getByRole("dialog", { name: "Return novaharp from hold" }).getByRole("button", { name: "Return", exact: true }).click();
  await expect(page.getByRole("list", { name: "Waiting singers" }).getByText("Final turn")).toBeVisible();
});

test("Cancel leaves everything unchanged, Keep & Advance clears the mark and rotates, and Remove & Advance can be undone", async ({ page }) => {
  await openSeededApp(page);
  await markCurrent(page);
  const before = await savedRecord(page);

  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  await expect(dialog(page)).toHaveCount(0);
  await expectQueue(page, SEEDED_QUEUE);
  expect(await savedRecord(page)).toEqual(before);

  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Keep & Advance" }).click();
  await expectQueue(page, { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"] });
  await expect(page.getByText("Final turn")).toHaveCount(0);

  // Remove: marrow.lark is not current now, so mark tidewright and remove them.
  await markCurrent(page);
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Remove & Advance" }).click();
  await expectQueue(page, { current: "quill_ember", waiting: ["novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"] });
  // Removed from the session, not from the directory.
  const saved = (await savedRecord(page)).snapshot;
  expect(saved.durable.directory.map(({ username }) => username)).toContain("tidewright");

  await undoButton(page).click();
  await expectQueue(page, { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"] });
  await expect(nowPlaying(page).getByText("Final turn")).toBeVisible();
});

test("Skip and Hold do not remove a marked singer", async ({ page }) => {
  await openSeededApp(page);
  await markCurrent(page);
  await page.getByRole("button", { name: /^Skip / }).click();
  await page.getByRole("menuitem", { name: "Move to bottom" }).click();
  await expectQueue(page, { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"] });
  await expect(queueRegion(page).getByText("Final turn")).toBeVisible();
});

test("Advance & Copy copies only after the confirmed change is saved, and a failed copy keeps it and can be retried", async ({ page }) => {
  await openSeededApp(page);
  await markCurrent(page);

  await page.getByRole("button", { name: "Advance & Copy" }).click();
  await dialog(page).getByRole("button", { name: "Cancel" }).click();
  expect(await clipboardAttempts(page)).toEqual([]);
  await expectQueue(page, SEEDED_QUEUE);

  await setClipboardFailing(page, true);
  await page.getByRole("button", { name: "Advance & Copy" }).click();
  await dialog(page).getByRole("button", { name: "Remove & Advance" }).click();
  await expectQueue(page, { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller"], held: ["harbor.hymn"] });
  await expect(page.getByText(/Queue advanced\. Clipboard copy failed/)).toBeVisible();
  const failed = (await clipboardAttempts(page)).at(-1);
  expect(failed?.succeeded).toBe(false);

  await setClipboardFailing(page, false);
  await page.getByRole("button", { name: "Retry copy" }).click();
  await expect(page.getByText("Saved announcement copied. Queue unchanged.")).toBeVisible();
  expect((await clipboardAttempts(page)).at(-1)).toMatchObject({ succeeded: true, text: failed?.text });
  await expectQueue(page, { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller"], held: ["harbor.hymn"] });
});

test("with one singer left, removal empties the queue, and Undo brings them back with their mark and song", async ({ page }) => {
  await openSeededApp(page);
  for (const name of ["tidewright", "quill_ember", "novaharp", "brinecaller"]) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Hold" }).click();
  }
  await expectQueue(page, { current: "marrow.lark", waiting: [], held: ["harbor.hymn", "tidewright", "quill_ember", "novaharp", "brinecaller"] });
  // An unmarked single singer without a song cannot advance, as before.
  await expect(page.getByRole("button", { name: "Advance", exact: true })).toBeDisabled();

  await markCurrent(page);
  await expect(page.getByRole("button", { name: "Advance", exact: true })).toBeEnabled();
  const panel = page.getByRole("region", { name: "Song" });
  await panel.getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel.getByRole("option", { name: /^Monster/ }).click();
  await panel.getByRole("button", { name: "Choose song" }).click();
  await expect(panel.locator(".performance__state")).toHaveText("Solo");

  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await dialog(page).getByRole("button", { name: "Remove & Advance" }).click();
  await expect(nowPlaying(page)).toContainText("No current singer");
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { queue: { active: [] }, performedSongIds: ["epic:song:monster"] } });
  await expect(page.getByRole("button", { name: "Advance", exact: true })).toBeDisabled();

  await undoButton(page).click();
  await expect(nowPlaying(page).getByRole("button", { name: "More actions for marrow.lark" })).toBeVisible();
  await expect(nowPlaying(page).getByText("Final turn")).toBeVisible();
  await expect(panel.locator(".performance__state")).toHaveText("Solo");
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performedSongIds: [] } });
});

test("with one singer and a song, Advance finishes the song, keeps the singer, and does not ask when nobody is marked", async ({ page }) => {
  await openSeededApp(page);
  for (const name of ["tidewright", "quill_ember", "novaharp", "brinecaller"]) {
    await page.getByRole("button", { name: `Actions for ${name}` }).click();
    await page.getByRole("menuitem", { name: "Hold" }).click();
  }
  const panel = page.getByRole("region", { name: "Song" });
  await panel.getByRole("combobox", { name: "Search songs" }).fill("charybdis");
  await panel.getByRole("option", { name: /^Charybdis/ }).click();
  await panel.getByRole("button", { name: "Choose song" }).click();
  await expect(panel.locator(".performance__state")).toHaveText("Solo");
  // The singer stays, so the timer is reset explicitly rather than by a new Now Playing.
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(nowPlaying(page).getByText("Running")).toBeVisible();
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expect(panel.locator(".performance__state")).toHaveText("Unspecified");
  await expect(nowPlaying(page).getByText("Inactive")).toBeVisible();
  await expect(nowPlaying(page).getByRole("button", { name: "More actions for marrow.lark" })).toBeVisible();
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performedSongIds: ["epic:song:charybdis"] } });
  await undoButton(page).click();
  await expect(panel.locator(".performance__state")).toHaveText("Solo");
  await setClipboardFailing(page, false);
});
