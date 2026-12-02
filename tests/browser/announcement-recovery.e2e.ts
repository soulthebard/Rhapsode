/** What happens when the clipboard refuses an announcement. */
import {
  chooseAdaptiveTheme, clipboardAttempts, currentAnnouncement, expect, expectQueue, goToDashboard, openSeededApp, savedRecord,
  setClipboardFailing, test,
} from "./support/app";

const FAILED = "Queue advanced. Clipboard copy failed.";
const RETRIED = "Saved announcement copied. Queue unchanged.";
const RETIRED = "The saved session changed, so the earlier failed copy can no longer be retried.";

test("a failed Advance & Copy advances once, and Retry copy writes the same text without advancing again", async ({ page }) => {
  await openSeededApp(page);

  await test.step("retry from the dashboard", async () => {
    await setClipboardFailing(page, true);
    await page.getByRole("button", { name: "Advance & Copy" }).click();
    await expect(page.getByText(FAILED)).toBeVisible();
    const advancedOnce = {
      current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"],
    };
    await expectQueue(page, advancedOnce);
    const [failed] = await clipboardAttempts(page);
    expect(failed?.succeeded).toBe(false);
    expect(failed?.text).toContain("# Now: @tidewright");
    const saved = await savedRecord(page);

    await setClipboardFailing(page, false);
    await page.getByRole("button", { name: "Retry copy" }).click();
    await expect(page.getByText(RETRIED)).toBeVisible();

    expect((await clipboardAttempts(page))[1]).toEqual({ text: failed?.text, succeeded: true });
    await expectQueue(page, advancedOnce);
    expect(await savedRecord(page)).toEqual(saved);
  });

  await test.step("retry from the expanded preview", async () => {
    await setClipboardFailing(page, true);
    await page.getByRole("button", { name: "Advance & Copy" }).click();
    await expect(page.getByText(FAILED)).toBeVisible();
    const advancedTwice = {
      current: "quill_ember", waiting: ["novaharp", "brinecaller", "marrow.lark", "tidewright"], held: ["harbor.hymn"],
    };
    await expectQueue(page, advancedTwice);
    const failed = (await clipboardAttempts(page)).at(-1);
    const saved = await savedRecord(page);

    await page.getByRole("button", { name: "View announcement" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("Announcement that was not copied");
    await expect(dialog.getByRole("textbox", { name: "Complete announcement text" })).toHaveValue(failed?.text ?? "");

    await setClipboardFailing(page, false);
    await dialog.getByRole("button", { name: "Retry copy" }).click();
    await expect(dialog.getByText(RETRIED)).toBeVisible();

    expect((await clipboardAttempts(page)).at(-1)).toEqual({ text: failed?.text, succeeded: true });
    await dialog.getByRole("button", { name: "Close" }).click();
    await expectQueue(page, advancedTwice);
    expect(await savedRecord(page)).toEqual(saved);
  });
});

test("a later saved change cancels the earlier retry and says so", async ({ page }) => {
  await openSeededApp(page);
  const retry = page.getByRole("button", { name: "Retry copy" });
  const failACopy = async () => {
    await setClipboardFailing(page, true);
    await page.getByRole("button", { name: "Advance & Copy" }).click();
    await expect(retry).toBeVisible();
    await setClipboardFailing(page, false);
    return (await clipboardAttempts(page)).at(-1)?.text;
  };

  await test.step("after a queue change", async () => {
    const stale = await failACopy();
    const attempts = (await clipboardAttempts(page)).length;

    await page.getByRole("button", { name: "Actions for novaharp" }).click();
    await page.getByRole("menuitem", { name: "Hold" }).click();

    await expect(page.getByText(RETIRED)).toBeVisible();
    await expect(retry).toHaveCount(0);
    await expect(page.getByRole("button", { name: "View announcement" })).toHaveCount(0);
    // Retiring the retry must not copy anything by itself.
    expect(await clipboardAttempts(page)).toHaveLength(attempts);

    // Copy now writes the announcement as it stands after the change.
    const current = await currentAnnouncement(page);
    expect(current).not.toBe(stale);
    await page.getByRole("button", { name: "Copy", exact: true }).click();
    await expect(page.getByText("Announcement copied.")).toBeVisible();
    expect((await clipboardAttempts(page)).at(-1)).toEqual({ text: current, succeeded: true });
  });

  await test.step("after a settings change", async () => {
    await failACopy();

    await chooseAdaptiveTheme(page);
    await goToDashboard(page);

    await expect(page.getByText(RETIRED)).toBeVisible();
    await expect(retry).toHaveCount(0);
  });
});
