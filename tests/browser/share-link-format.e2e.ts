/** Session links: the compact format, earlier links, damaged links, and what stays local to a manager. */
import type { Page } from "@playwright/test";
import { ALTERED_LINK_VALUE, LEGACY_LINK_VALUE } from "../../src/storage/session-link-fixtures";
import {
  openShare,
  expect, expectQueue, goToSettings, openApp, openSeededApp, restoreBackup, savedRecord, SEEDED_QUEUE, test,
} from "./support/app";

type Directory = { username: string; aliases?: string[]; displayAlias?: string }[];
const directory = async (page: Page) => ((await savedRecord(page)).snapshot as unknown as { durable: { directory: Directory } }).durable.directory;
const review = (page: Page) => page.getByRole("dialog", { name: "Review shared session" });

async function chooseAlias(page: Page) {
  await page.getByRole("button", { name: "Actions for tidewright" }).click();
  await page.getByRole("menuitem", { name: "Edit singer…" }).click();
  const dialog = page.getByRole("dialog", { name: /^Edit / });
  await dialog.getByRole("textbox", { name: "Add an alias" }).fill("Captain Pancakes");
  await dialog.getByRole("textbox", { name: "Add an alias" }).press("Enter");
  await dialog.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Singer updated.")).toBeVisible();
}

test("a new link is compact, opens for a recipient, and carries no preferred display name", async ({ page, browser }) => {
  await openSeededApp(page);
  await chooseAlias(page);

  await openShare(page);
  const link = await page.getByRole("textbox", { name: "Session link" }).inputValue();
  expect(link).toContain("#session=2.");
  // The panel reports the whole link's length, the same number the benchmark reports as a URL length.
  await expect(page.getByText(`${link.length.toLocaleString()} characters`)).toBeVisible();

  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export session file" }).click();
  let file = "";
  for await (const chunk of await (await download).createReadStream()) file += String(chunk);
  expect(file).toContain("tidewright");
  expect(file).not.toContain("Captain Pancakes");
  expect(file).not.toContain("displayAlias");

  // A recipient with an empty profile opens the link from a fresh page load.
  const recipient = await browser.newContext();
  try {
    const other = await recipient.newPage();
    await other.goto(link);
    const dialog = review(other);
    await expect(dialog).toContainText("tidewright");
    await expect(dialog).not.toContainText("Captain Pancakes");
    await dialog.getByRole("button", { name: "Import session" }).click();
    await expect(dialog).toBeHidden();
    await expectQueue(other, SEEDED_QUEUE);
    const received = (await directory(other)).find(({ username }) => username === "tidewright");
    expect(received?.displayAlias).toBeUndefined();
    expect(received?.aliases).toBeUndefined();
  } finally {
    await recipient.close();
  }
});

test("the preferred display name survives a refresh and a full backup and restore, and stays in the directory", async ({ page }) => {
  await openSeededApp(page);
  await chooseAlias(page);
  const saved = (await directory(page)).find(({ username }) => username === "tidewright");
  expect(saved).toMatchObject({ displayAlias: "Captain Pancakes" });

  await page.reload();
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("Captain Pancakes");
  expect((await directory(page)).find(({ username }) => username === "tidewright")).toEqual(saved);

  await goToSettings(page);
  const exported = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export saved backup" }).click();
  const file = await (await exported).path();
  expect(await (async () => {
    let text = "";
    for await (const chunk of await (await exported).createReadStream()) text += String(chunk);
    return text;
  })()).toContain("\"displayAlias\":\"Captain Pancakes\"");

  // Remove the alias, then restore: the backup brings back the choice.
  await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
  await page.getByRole("button", { name: "Actions for Captain Pancakes (@tidewright)" }).click();
  await page.getByRole("menuitem", { name: "Edit singer…" }).click();
  const dialog = page.getByRole("dialog", { name: /^Edit / });
  await dialog.getByRole("radio", { name: /^Show the username/ }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  expect((await directory(page)).find(({ username }) => username === "tidewright")?.displayAlias).toBeUndefined();

  await restoreBackup(page, file);
  expect((await directory(page)).find(({ username }) => username === "tidewright")).toEqual(saved);
  await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("Captain Pancakes");
});

test("a link made before the compact format opens, and damaged or unknown links change nothing", async ({ page }) => {
  await openApp(page);

  await test.step("an encoding 1 link made by the earlier version", async () => {
    await page.goto(`/#session=${LEGACY_LINK_VALUE}`);
    await expect(review(page)).toContainText("ember.harp");
    await expect(review(page)).toContainText("visiting.bard");
    await review(page).getByRole("button", { name: "Cancel import" }).click();
    await expect(review(page)).toBeHidden();
  });

  const compact = await (async () => {
    await openSeededApp(page);
    await openShare(page);
    const link = await page.getByRole("textbox", { name: "Session link" }).inputValue();
    await page.getByRole("button", { name: "Close" }).click();
    return link;
  })();
  const seeded = await savedRecord(page);

  const origin = compact.slice(0, compact.indexOf("#"));
  const altered = "This link contains a character that Rhapsode does not use in session links. " +
    "It may have been altered by autocorrect or during copying. Ask for a fresh link or a session file. Your saved data is unchanged.";

  for (const [name, link, message] of [
    ["a link with an apostrophe added", `${origin}#session=${ALTERED_LINK_VALUE}`, altered],
    ["a compact link with a curly apostrophe added", `${compact.slice(0, -20)}’${compact.slice(-20)}`, altered],
    ["a truncated compact link", compact.slice(0, compact.length - 8), /damaged|incomplete|not valid/],
    ["a link of an unknown encoding", compact.replace("#session=2.", "#session=9."), /encoding is unsupported/],
    ["a compact link labelled as the earlier encoding", compact.replace("#session=2.", "#session=1."), /not a Rhapsode session|JSON/],
  ] as const) {
    await test.step(name, async () => {
      await page.goto("about:blank");
      await page.goto(link);
      await expect(review(page).getByRole("alert")).toContainText(message);
      await review(page).getByRole("button", { name: "Dismiss" }).click();
      await expect(review(page)).toBeHidden();
      expect(await savedRecord(page)).toEqual(seeded);
    });
  }
});
