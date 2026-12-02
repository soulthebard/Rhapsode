/** Edit singer: username, Discord ID, nicknames and aliases, and the name shown on the dashboard. */
import type { Page } from "@playwright/test";
import { currentAnnouncement, expect, nowPlaying, openSeededApp, savedRecord, SEEDED_QUEUE, test } from "./support/app";

async function openEditor(page: Page, name: string) {
  await page.getByRole("button", { name: `Actions for ${name}` }).click();
  await page.getByRole("menuitem", { name: "Edit singer…" }).click();
  return page.getByRole("dialog", { name: /^Edit / });
}

const rowHeight = (page: Page, name: string) => page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem")
  .filter({ hasText: name }).first().evaluate((el) => Math.round(el.getBoundingClientRect().height));

type Directory = { username: string; discordUserId?: string; aliases?: string[]; displayAlias?: string }[];
const directory = async (page: Page) => ((await savedRecord(page)).snapshot as unknown as { durable: { directory: Directory } }).durable.directory;

test("Edit singer replaces Correct username in every menu", async ({ page }) => {
  await openSeededApp(page);
  await nowPlaying(page).getByRole("button", { name: /^More actions for / }).click();
  await expect(page.getByRole("menuitem", { name: "Edit singer…" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Correct username/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Actions for tidewright" }).click();
  await expect(page.getByRole("menuitem", { name: "Edit singer…" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /Correct username/ })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Actions for held singer harbor.hymn" }).click();
  await expect(page.getByRole("menuitem", { name: "Edit singer…" })).toBeVisible();
});

test("a singer's username, ID, aliases and dashboard name are edited together, without moving anything", async ({ page }) => {
  await openSeededApp(page);
  // A removal mark and a place in Holding must survive the edit.
  await page.getByRole("button", { name: "Actions for quill_ember" }).click();
  await page.getByRole("menuitem", { name: "Remove after turn" }).click();
  const heightBefore = await rowHeight(page, "tidewright");

  const dialog = await openEditor(page, "tidewright");
  await expect(dialog.getByRole("radio", { name: /^Show the username/ })).toBeChecked();
  await dialog.getByRole("textbox", { name: /Discord ID/ }).fill("323456789012345678");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).fill("Captain Pancakes");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).press("Enter");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).fill("✨ Tide ✨");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  await dialog.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Singer updated.")).toBeVisible();

  // The chosen name is shown with the username beside it, and the row is as tall as before.
  const row = page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem").first();
  await expect(row).toContainText("Captain Pancakes");
  await expect(row).toContainText("@tidewright");
  expect(await rowHeight(page, "Captain Pancakes")).toBe(heightBefore);
  expect(await rowHeight(page, "Captain Pancakes")).toBe(await rowHeight(page, "novaharp"));
  // The desktop Now Playing panel no longer repeats who is next. The first waiting row carries that marker, with the chosen name.
  await expect(nowPlaying(page).getByText("Next in line")).toBeHidden();
  await expect(row).toHaveClass(/row--next/);
  // Order, the removal mark and Holding are untouched.
  // Same order as before, with the chosen name in the first row.
  await expect(page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem")).toContainText(["Captain Pancakes", "quill_ember", "novaharp", "brinecaller"]);
  await expect(page.getByRole("list", { name: "Held singers" })).toContainText(SEEDED_QUEUE.held[0] as string);
  await expect(page.getByRole("list", { name: "Waiting singers" }).getByText("Final turn")).toHaveCount(1);
  const saved = (await directory(page)).find(({ username }) => username === "tidewright");
  expect(saved).toMatchObject({ discordUserId: "323456789012345678", aliases: ["TideWright#0042", "Captain Pancakes", "✨ Tide ✨"], displayAlias: "Captain Pancakes" });

  // It is kept through a refresh, and shown in Holding and in the directory too.
  await page.reload();
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("Captain Pancakes");
  await page.getByRole("button", { name: "Actions for Captain Pancakes (@tidewright)" }).click();
  await page.getByRole("menuitem", { name: "Hold" }).click();
  await expect(page.getByRole("list", { name: "Held singers" })).toContainText("Captain Pancakes");
  await expect(page.getByRole("list", { name: "Held singers" })).toContainText("@tidewright");
  await page.getByRole("button", { name: "Singers", exact: true }).click();
  await expect(page.getByText("Shown on the dashboard: Captain Pancakes")).toBeVisible();
});

test("announcements keep mentioning the ID, or the username without one, whatever name is shown", async ({ page }) => {
  await openSeededApp(page);
  const before = await currentAnnouncement(page);
  // The current singer has an ID. Give both the current and the next singer a dashboard name.
  const current = await (async () => {
    await nowPlaying(page).getByRole("button", { name: /^More actions for / }).click();
    await page.getByRole("menuitem", { name: "Edit singer…" }).click();
    return page.getByRole("dialog", { name: /^Edit / });
  })();
  await current.getByRole("textbox", { name: "Add a nickname or alias" }).fill("The Boss");
  await current.getByRole("textbox", { name: "Add a nickname or alias" }).press("Enter");
  await current.getByRole("radio", { name: "Show The Boss on the dashboard" }).check();
  await current.getByRole("button", { name: "Save" }).click();
  const next = await openEditor(page, "tidewright");
  await next.getByRole("textbox", { name: "Add a nickname or alias" }).fill("Captain Pancakes");
  await next.getByRole("textbox", { name: "Add a nickname or alias" }).press("Enter");
  await next.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" }).check();
  await next.getByRole("button", { name: "Save" }).click();
  await expect(nowPlaying(page)).toContainText("The Boss");
  expect(await currentAnnouncement(page)).toBe(before);
});

test("casting finds a singer by an alias and shows the chosen name, with the username beside it", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openEditor(page, "tidewright");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).fill("Captain Pancakes");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).press("Enter");
  await dialog.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" }).check();
  await dialog.getByRole("button", { name: "Save" }).click();

  const panel = page.getByRole("region", { name: "Song" });
  await panel.getByRole("combobox", { name: "Search songs" }).fill("charybdis");
  await panel.getByRole("option", { name: /^Charybdis/ }).click();
  await panel.getByRole("button", { name: "Confirm song" }).click();
  await panel.getByRole("button", { name: "Group" }).click();
  const cast = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  const field = cast.getByRole("combobox", { name: "Add singer to Odysseus", exact: true });
  await field.fill("captain pan");
  // The suggestion shows the alias match, and choosing it adds the saved singer.
  await expect(cast.getByRole("option", { name: /tidewright/ })).toContainText("Matched alias");
  await field.press("ArrowDown");
  await field.press("Enter");
  const chips = cast.getByRole("list", { name: "Singers in Odysseus" });
  await expect(chips).toContainText("Captain Pancakes");
  await expect(chips).toContainText("@tidewright");
  await cast.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(panel.getByLabel("Cast")).toContainText("Captain Pancakes");
  // The announcement still names the account.
  const copied = await page.evaluate(() => window.__clipboard.attempts.at(-1)?.text);
  expect(copied).toBe("# Charybdis\n**Odysseus:** @tidewright");
});

test("going back to the username, renaming and removing aliases, and a username that is taken", async ({ page }) => {
  await openSeededApp(page);
  let dialog = await openEditor(page, "tidewright");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).fill("Captain Pancakes");
  await dialog.getByRole("textbox", { name: "Add a nickname or alias" }).press("Enter");
  await dialog.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" }).check();
  await dialog.getByRole("button", { name: "Save" }).click();

  // Rename the chosen alias: it stays chosen.
  dialog = await openEditor(page, "Captain Pancakes (@tidewright)");
  await expect(dialog.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" })).toBeChecked();
  await dialog.getByRole("textbox", { name: "Alias 2" }).fill("Captain Waffles");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("Captain Waffles");

  // A username that another singer has is refused with the directory's message, and nothing changes.
  dialog = await openEditor(page, "Captain Waffles (@tidewright)");
  await dialog.getByRole("textbox", { name: "Discord username" }).fill("quill_ember");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText(/conflicts with/)).toBeVisible();
  // An invalid alias is refused with the alias rule.
  await dialog.getByRole("textbox", { name: "Discord username" }).fill("tidewright");
  await dialog.getByRole("textbox", { name: "Alias 2" }).fill("Soul, the Bard");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText(/2–32 characters/)).toBeVisible();

  // Back to the username: the alias stays, and the row shows the username alone.
  await dialog.getByRole("textbox", { name: "Alias 2" }).fill("Captain Waffles");
  await dialog.getByRole("radio", { name: /^Show the username/ }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  const row = page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem").first();
  await expect(row).toContainText("tidewright");
  await expect(row).not.toContainText("Captain");
  expect((await directory(page)).find(({ username }) => username === "tidewright")).toMatchObject({ aliases: ["TideWright#0042", "Captain Waffles"] });
  expect((await directory(page)).find(({ username }) => username === "tidewright")).not.toHaveProperty("displayAlias");

  // Remove the alias.
  dialog = await openEditor(page, "tidewright");
  await dialog.getByRole("button", { name: "Remove Captain Waffles" }).click();
  await dialog.getByRole("button", { name: "Save" }).click();
  expect((await directory(page)).find(({ username }) => username === "tidewright")?.aliases).toEqual(["TideWright#0042"]);
  await dialog.waitFor({ state: "detached" });
});
