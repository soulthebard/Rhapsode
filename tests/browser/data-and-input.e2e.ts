/** Keeping saved data intact: reloads, backups, template drafts, and bulk entry. */
import {
  chooseAdaptiveTheme, clipboardAttempts, currentAnnouncement, expect, expectQueue, goToDashboard, goToSettings,
  openSeededApp, restoreBackup, savedRecord, SEEDED_QUEUE, test, undoButton,
} from "./support/app";

test("a reload restores the saved queue and holding order", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Hold marrow.lark" }).click();
  await expect(page.getByRole("button", { name: "Return marrow.lark" })).toBeVisible();
  await page.getByRole("button", { name: "Actions for brinecaller" }).click();
  await page.getByRole("menuitem", { name: "Move to front" }).click();
  const changed = {
    current: "tidewright", waiting: ["brinecaller", "quill_ember", "novaharp"], held: ["harbor.hymn", "marrow.lark"],
  };
  await expectQueue(page, changed);
  const saved = await savedRecord(page);

  await page.reload();

  await expectQueue(page, changed);
  expect(await savedRecord(page)).toEqual(saved);
});

test("an exported backup restores the same data", async ({ page }) => {
  await openSeededApp(page);
  const { snapshot: original } = await savedRecord(page);

  await goToSettings(page);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Export saved backup" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("rhapsode-backup.json");
  const file = await download.path();

  // Change both session and durable data, so that restoring has something to undo.
  await chooseAdaptiveTheme(page);
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await page.getByRole("menuitem", { name: "New session…" }).click();
  await page.getByRole("button", { name: "Start new session" }).click();
  await expectQueue(page, { current: null, waiting: [], held: [] });
  expect((await savedRecord(page)).snapshot).not.toEqual(original);

  await restoreBackup(page, file);

  expect((await savedRecord(page)).snapshot).toEqual(original);
  await goToDashboard(page);
  await expectQueue(page, SEEDED_QUEUE);
});

const HOSTILE_DRAFT = [
  '# <img src="https://tracker.example.test/pixel.png" onerror="window.__ran = true">',
  '<script src="https://tracker.example.test/run.js"></script>',
  '<iframe src="https://tracker.example.test/frame"></iframe>',
  '<a href="javascript:window.__ran = true">a script link</a>',
  "[a masked link](https://tracker.example.test/click)",
  "![an image](https://tracker.example.test/image.png)",
  "{{current}}",
].join("\n");

test("an unsaved, hostile template draft is never saved, creates no elements, and requests nothing remote", async ({ page }) => {
  await openSeededApp(page);
  const savedAnnouncement = await currentAnnouncement(page);
  const before = await savedRecord(page);

  await page.getByRole("button", { name: "Edit template" }).click();
  const markdown = page.getByRole("textbox", { name: "Template Markdown" });
  const savedMarkdown = await markdown.inputValue();
  await markdown.fill(HOSTILE_DRAFT);
  await page.getByRole("button", { name: "Preview draft" }).click();
  const preview = page.getByRole("dialog", { name: "Unsaved draft preview" });
  // The markup is shown as text.
  await expect(preview.getByRole("region", { name: "Rendered announcement" })).toContainText("<script src=");
  // Nothing in the draft became an element, anywhere on the page. Remote requests fail the test through the guard.
  await expect(preview.locator("img, script, iframe, object, embed, a[href]")).toHaveCount(0);
  await expect(page.locator('[src*="tracker.example.test"], [href*="tracker.example.test"], [href^="javascript:"], iframe'))
    .toHaveCount(0);
  expect(await page.evaluate(() => "__ran" in window)).toBe(false);
  await preview.getByRole("button", { name: "Close" }).click();

  // Copy still uses the saved template.
  await goToDashboard(page);
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Announcement copied.")).toBeVisible();
  expect((await clipboardAttempts(page)).at(-1)?.text).toBe(savedAnnouncement);
  expect(await savedRecord(page)).toEqual(before);

  await page.reload();
  await page.getByRole("button", { name: "Edit template" }).click();
  await expect(markdown).toHaveValue(savedMarkdown);
});

test("a partial bulk add keeps what it could not add, and one Undo reverses it", async ({ page }) => {
  await openSeededApp(page);
  const { snapshot: before } = await savedRecord(page);

  await page.getByRole("button", { name: "Add singer", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Add singers" });
  await dialog.getByRole("radio", { name: "Several" }).check();
  const list = dialog.getByRole("textbox", { name: "Usernames or Discord IDs" });
  // Two that can be added, an invalid name, an unknown ID, and a singer already waiting.
  await list.fill("saffron.sails\node_newcomer\nnot a name\n100000000000000777\ntidewright");
  await expect(dialog.getByText("2 ready · 2 need attention · 1 skipped")).toBeVisible();
  await dialog.getByRole("button", { name: "Add 2 singers" }).click();

  const unresolved = "not a name\n100000000000000777\ntidewright";
  await expect(list).toHaveValue(unresolved);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expectQueue(page, {
    ...SEEDED_QUEUE, waiting: [...SEEDED_QUEUE.waiting, "saffron.sails", "ode_newcomer"],
  });

  await undoButton(page).click();

  await expectQueue(page, SEEDED_QUEUE);
  expect((await savedRecord(page)).snapshot.session).toEqual(before.session);
  // The unfinished entries are still there to resolve.
  await page.getByRole("button", { name: /^Add singer/ }).click();
  await expect(list).toHaveValue(unresolved);
});
