/** Reviewing a shared session before it replaces the manager's own. */
import {
  expect, expectQueue, fixture, importSessionFile, nowPlaying, openApp, openSeededApp, savedRecord, SEEDED_QUEUE, test,
  undoButton,
} from "./support/app";
import type { SavedSnapshot } from "./support/app";

/** `incoming.session.json` as the dashboard should show it after import. */
const IMPORTED = { current: "saffron.sails", waiting: ["novaharp", "ode_newcomer"], held: ["quill_ember"] };
const ADVANCED = {
  current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"],
};

const usernames = (snapshot: SavedSnapshot, entries: SavedSnapshot["session"]["queue"]["active"]) =>
  entries.map(({ singerId }) => snapshot.durable.directory.find(({ id }) => id === singerId)?.username);

test("canceling a shared link changes nothing and clears it from the address", async ({ page, baseURL }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Share session" }).click();
  const link = await page.getByRole("textbox", { name: "Session link" }).inputValue();
  expect(link).toContain("#session=");
  await page.getByRole("button", { name: "Close" }).click();

  // Move on, so that the shared snapshot differs from the saved session.
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, ADVANCED);
  const before = await savedRecord(page);

  // Leave first, so the link is opened by a fresh page load as a recipient would.
  await page.goto("about:blank");
  await page.goto(link);
  const dialog = page.getByRole("dialog", { name: "Review shared session" });
  await expect(dialog.getByRole("button", { name: "Continue to replace…" })).toBeEnabled();
  await dialog.getByRole("button", { name: "Cancel import" }).click();

  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(`${baseURL}/`);
  await expectQueue(page, ADVANCED);
  expect(await savedRecord(page)).toEqual(before);

  await page.reload();
  await expectQueue(page, ADVANCED);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a save from another tab blocks the replacement, which must then be reviewed again", async ({ context, page }) => {
  await openSeededApp(page);
  await importSessionFile(page, fixture("incoming.session.json"));
  await page.getByRole("button", { name: "Continue to replace…" }).click();
  await expect(page.getByRole("dialog", { name: "Replace your current session?" })).toBeVisible();

  const otherTab = await context.newPage();
  await openApp(otherTab);
  await otherTab.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(otherTab, ADVANCED);
  const savedByOtherTab = await savedRecord(otherTab);

  await page.bringToFront();
  await page.getByRole("button", { name: "Replace session" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Another tab changed the saved data." })).toBeVisible();
  expect(await savedRecord(page)).toEqual(savedByOtherTab);

  await page.getByRole("button", { name: "Load latest saved data" }).click();
  const dialog = page.getByRole("dialog", { name: "Review shared session" });
  await expect(dialog.getByText("Your saved session changed. Review this import again before replacing it.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Replace session" })).toHaveCount(0);
  expect(await savedRecord(page)).toEqual(savedByOtherTab);

  await dialog.getByRole("button", { name: "Continue to replace…" }).click();
  await page.getByRole("button", { name: "Replace session" }).click();
  await expectQueue(page, IMPORTED);
});

test("a confirmed replacement keeps order, directory, and settings, adds only new singers, and leaves the timer inactive", async ({ page }) => {
  await openSeededApp(page);
  // Give the replacement some Undo history and a running timer to clear.
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, ADVANCED);
  await page.getByRole("button", { name: "Start timer" }).click();
  const timer = page.getByRole("group", { name: "Readiness timer" });
  await expect(timer).toContainText("Running");
  const { snapshot: before } = await savedRecord(page);

  await importSessionFile(page, fixture("incoming.session.json"));
  await page.getByRole("button", { name: "Continue to replace…" }).click();
  await page.getByRole("button", { name: "Replace session" }).click();

  await expectQueue(page, IMPORTED);
  await expect(nowPlaying(page)).toBeFocused();
  await expect(timer).toContainText("Inactive");
  await expect(undoButton(page)).toBeDisabled();

  const { snapshot: after } = await savedRecord(page);
  expect(usernames(after, after.session.queue.active)).toEqual([IMPORTED.current, ...IMPORTED.waiting]);
  expect(usernames(after, after.session.queue.held)).toEqual(IMPORTED.held);
  expect(after.durable.settings).toEqual(before.durable.settings);
  expect(after.durable.templates).toEqual(before.durable.templates);
  expect(after.durable.catalog).toEqual(before.durable.catalog);
  // Every saved record is untouched, and only the unknown singer is added.
  expect(after.durable.directory.slice(0, before.durable.directory.length)).toEqual(before.durable.directory);
  expect(after.durable.directory.slice(before.durable.directory.length).map(({ username }) => username))
    .toEqual(["ode_newcomer"]);

  await page.reload();
  await expectQueue(page, IMPORTED);
});

test("a rejected file and an unresolved identity conflict change nothing", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  const dialog = page.getByRole("dialog", { name: "Review shared session" });
  const proceed = dialog.getByRole("button", { name: /^(Continue to replace…|Import session)$/ });

  await test.step("a file from an unsupported version", async () => {
    await importSessionFile(page, fixture("unsupported-version.session.json"));
    await expect(dialog.getByRole("alert")).toContainText("This session snapshot version is unsupported.");
    await expect(proceed).toHaveCount(0);
    await dialog.getByRole("button", { name: "Dismiss" }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step("a shared ID that needs the manager's decision", async () => {
    await importSessionFile(page, fixture("conflict.session.json"));
    await expect(dialog.getByText("Resolve 1 identity conflict to import this session.")).toBeVisible();
    await expect(proceed).toBeDisabled();
    await dialog.getByRole("button", { name: "Cancel import" }).click();
    await expect(dialog).toBeHidden();
  });

  await expectQueue(page, SEEDED_QUEUE);
  expect(await savedRecord(page)).toEqual(before);
});
