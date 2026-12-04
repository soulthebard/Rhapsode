/** The optional Alias field of single entry: saved as an alias, and found wherever aliases are. */
import type { Page } from "@playwright/test";
import { expect, openSeededApp, savedRecord, test } from "./support/app";

async function openAdd(page: Page) {
  await page.getByRole("button", { name: "Add singer" }).click();
  return page.getByRole("dialog", { name: "Add singers" });
}

test("the second row holds Alias on the left and Discord ID on the right, and stacks on a narrow screen", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openAdd(page);
  const box = async (name: string | RegExp) => (await dialog.getByRole("textbox", { name }).boundingBox())!;
  const username = (await dialog.getByRole("combobox", { name: "Username (the @)" }).boundingBox())!;
  const [nickname, id] = [await box(/Alias/), await box(/Discord ID/)];
  expect(nickname.y).toBeGreaterThan(username.y + username.height - 1);
  expect(Math.abs(nickname.y - id.y)).toBeLessThan(2);
  expect(nickname.x).toBeLessThan(id.x);
  expect(username.width).toBeGreaterThan(nickname.width * 1.8);

  await page.setViewportSize({ width: 360, height: 740 });
  const [narrowNickname, narrowId] = [await box(/Alias/), await box(/Discord ID/)];
  expect(narrowId.y).toBeGreaterThan(narrowNickname.y + narrowNickname.height - 1);
  expect(Math.abs(narrowId.x - narrowNickname.x)).toBeLessThan(2);
});

test("a nickname becomes an alias at once: autocomplete and casting find the singer by it", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openAdd(page);
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("robert_hale");
  await dialog.getByRole("textbox", { name: /Alias/ }).fill("bobby.h");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");
  await expect(dialog.getByRole("textbox", { name: /Alias/ })).toHaveValue("");
  const saved = (await savedRecord(page)).snapshot as unknown as { durable: { directory: { username: string; aliases?: string[] }[] } };
  expect(saved.durable.directory.find(({ username }) => username === "robert_hale")?.aliases).toEqual(["bobby.h"]);

  // Autocomplete matches the alias, and says so.
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("bobby");
  await expect(dialog.getByRole("option", { name: /robert_hale/ })).toContainText("Matched alias: bobby.h");
  await dialog.getByRole("button", { name: "Close" }).click();

  // Casting resolves the alias to the saved singer, with no duplicate directory record.
  const panel = page.getByRole("region", { name: "Song" });
  await panel.getByRole("combobox", { name: "Search songs" }).fill("charybdis");
  await panel.getByRole("row", { name: /^Charybdis/ }).getByRole("gridcell").first().click();
  await panel.getByRole("button", { name: /^Choose “/ }).click();
  await panel.getByRole("button", { name: "Group" }).click();
  const cast = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  const field = cast.getByRole("combobox", { name: "Add singer to Odysseus", exact: true });
  await field.fill("bobby.h");
  await field.press("Enter");
  await expect(cast.getByRole("list", { name: "Singers in Odysseus" })).toContainText("robert_hale");
  await cast.getByRole("button", { name: "Cancel" }).click();
});

test("Add singer keeps both secondary fields optional, refuses a nickname that is not a valid alias, and lists an accepted one in the announcement", async ({ page }) => {
  await openSeededApp(page);
  const before = await page.getByRole("button", { name: "Expand preview" }).click().then(async () => {
    const dialog = page.getByRole("dialog", { name: "Announcement preview" });
    const text = await dialog.getByRole("textbox", { name: "Complete announcement text", includeHidden: true }).inputValue();
    await dialog.getByRole("button", { name: "Close" }).click();
    return text;
  });
  const dialog = await openAdd(page);
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("plain_person");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");

  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("second_person");
  await dialog.getByRole("textbox", { name: /Alias/ }).fill("has, a comma");
  // Said while typing, before anything is submitted.
  await expect(dialog.getByText(/2–32 characters/)).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: /Alias/ })).toHaveAttribute("aria-invalid", "true");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByText(/2–32 characters/)).toBeVisible();
  await dialog.getByRole("textbox", { name: /Alias/ }).fill("Old Name#1234");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Expand preview" }).click();
  const preview = page.getByRole("dialog", { name: "Announcement preview" });
  const after = await preview.getByRole("textbox", { name: "Complete announcement text", includeHidden: true }).inputValue();
  // The waiting list writes the preferred name. Now Playing is unchanged.
  expect(after).toContain("- Old Name#1234");
  expect(after.split("\n")[0]).toBe(before.split("\n")[0]);
});

test("nicknames with spaces, accents and emoji are accepted, and work in autocomplete, bulk entry and casting", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openAdd(page);
  const nicknames: [string, string][] = [["soul_the_bard", "Soul the Bard"], ["captain_p", "Captain Pancakes"], ["athena_fan", "✨ Athena ✨"], ["jose_m", "José"], ["real_od", "The Real Odysseus"]];
  for (const [username, nickname] of nicknames) {
    await dialog.getByRole("combobox", { name: "Username (the @)" }).fill(username);
    await dialog.getByRole("textbox", { name: /Alias/ }).fill(nickname);
    await dialog.getByRole("button", { name: "Add singer" }).click();
    await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");
  }
  const saved = (await savedRecord(page)).snapshot as unknown as { durable: { directory: { username: string; aliases?: string[] }[] } };
  expect(nicknames.map(([username]) => saved.durable.directory.find((s) => s.username === username)?.aliases?.[0]))
    .toEqual(nicknames.map(([, nickname]) => nickname));

  // Autocomplete, with an accent typed loosely.
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("captain pan");
  await expect(dialog.getByRole("option", { name: /captain_p/ })).toContainText("Matched alias: Captain Pancakes");
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("josé");
  await expect(dialog.getByRole("option", { name: /jose_m/ })).toContainText("Matched alias: José");

  // Bulk entry: free-form aliases with spaces and an emoji, mixed with one that is not saved. They are removed from
  // the session first (their directory records stay), so that adding them again is a real addition.
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("");
  await dialog.getByRole("button", { name: "Close" }).click();
  for (const name of ["soul_the_bard", "athena_fan", "real_od"]) {
    // A new singer's nickname is the name shown, so the menu is named for it, with the username in parentheses.
    await page.getByRole("button", { name: new RegExp(`^Actions for .+ \\(@${name}\\)$`) }).click();
    await page.getByRole("menuitem", { name: "Boot from session" }).click();
  }
  const again = await openAdd(page);
  await again.getByRole("radio", { name: "Several" }).check();
  const list = again.getByRole("textbox", { name: "Usernames or Discord IDs" });
  await list.fill("Soul the Bard, ✨ Athena ✨\nThe Real Odysseus\nnobody known");
  await expect(again.getByText(/3 ready · 1 needs attention/)).toBeVisible();
  await list.fill("Soul the Bard, ✨ Athena ✨\nThe Real Odysseus");
  // Nothing is left to review, so the dialog closes itself.
  await again.getByRole("button", { name: /^Add 3 singers$/ }).click();
  await expect(again).toHaveCount(0);
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("soul_the_bard");
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("athena_fan");
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("real_od");
  const afterBulk = (await savedRecord(page)).snapshot as unknown as { durable: { directory: unknown[] } };
  expect(afterBulk.durable.directory.length).toBe(saved.durable.directory.length);

  // Casting finds the same aliases and resolves them to the saved singers, with no new directory record.
  const panel = page.getByRole("region", { name: "Song" });
  await panel.getByRole("combobox", { name: "Search songs" }).fill("charybdis");
  await panel.getByRole("row", { name: /^Charybdis/ }).getByRole("gridcell").first().click();
  await panel.getByRole("button", { name: /^Choose “/ }).click();
  await panel.getByRole("button", { name: "Group" }).click();
  const cast = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  const field = cast.getByRole("combobox", { name: "Add singer to Odysseus", exact: true });
  await field.fill("captain pancakes");
  await field.press("Enter");
  await expect(cast.getByRole("list", { name: "Singers in Odysseus" })).toContainText("captain_p");
  await field.fill("José");
  await field.press("Enter");
  await expect(cast.getByRole("list", { name: "Singers in Odysseus" })).toContainText("jose_m");
  await cast.getByRole("button", { name: "Cancel" }).click();
  const after = (await savedRecord(page)).snapshot as unknown as { durable: { directory: unknown[] } };
  expect(after.durable.directory.length).toBe(saved.durable.directory.length);
});

test("a new singer's nickname is the name shown by default and in the waiting list of the announcement, with the username as the fallback", async ({ page }) => {
  await openSeededApp(page);
  const announcement = async () => {
    await page.getByRole("button", { name: "Expand preview" }).click();
    const preview = page.getByRole("dialog", { name: "Announcement preview" });
    const text = await preview.getByRole("textbox", { name: "Complete announcement text", includeHidden: true }).inputValue();
    await preview.getByRole("button", { name: "Close" }).click();
    return text;
  };
  const before = await announcement();
  const dialog = await openAdd(page);
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("robert_hale");
  await dialog.getByRole("textbox", { name: /Alias/ }).fill("Bobby H");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("plain_person");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await dialog.getByRole("button", { name: "Close" }).click();

  const waiting = page.getByRole("list", { name: "Waiting singers" });
  const nicknamed = waiting.getByRole("listitem").filter({ hasText: "@robert_hale" });
  await expect(nicknamed).toContainText("Bobby H");
  await expect(waiting.getByRole("listitem").filter({ hasText: "plain_person" })).not.toContainText("@plain_person");
  const saved = (await savedRecord(page)).snapshot as unknown as { durable: { directory: { username: string; aliases?: string[]; displayAlias?: string }[] } };
  expect(saved.durable.directory.find(({ username }) => username === "robert_hale")).toMatchObject({ aliases: ["Bobby H"], displayAlias: "Bobby H" });
  expect(saved.durable.directory.find(({ username }) => username === "plain_person")).not.toHaveProperty("displayAlias");
  // The waiting list writes the preferred name, and the username where there is none. Now Playing is a Discord ID or
  // username, never the nickname; the domain tests cover a nicknamed singer who is Now Playing or Next.
  const after = await announcement();
  expect(after).toContain("- Bobby H\n- plain\\_person");
  expect(after.split("\n")[0]).toBe(before.split("\n")[0]);

  // The option to prefer the actual username is still there, and is kept.
  await page.getByRole("button", { name: /^Actions for Bobby H/ }).click();
  await page.getByRole("menuitem", { name: "Edit singer…" }).click();
  const edit = page.getByRole("dialog", { name: /^Edit Bobby H/ });
  await expect(edit.getByRole("radio", { name: "Show Bobby H on the dashboard" })).toBeChecked();
  await edit.getByRole("radio", { name: /Show the username/ }).check();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Singer updated.")).toBeVisible();
  await expect(waiting.getByRole("listitem").filter({ hasText: "robert_hale" })).not.toContainText("Bobby H");
  expect((await savedRecord(page)).snapshot.durable.directory.find(({ username }) => username === "robert_hale")).not.toHaveProperty("displayAlias");
  expect(await announcement()).toContain("- robert\\_hale\n- plain\\_person");
});

test("nicknames keep the capitalization typed, and a capitalization-only edit is allowed", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openAdd(page);
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("athena_fan");
  await dialog.getByRole("textbox", { name: /Alias/ }).fill("Athena");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await dialog.getByRole("button", { name: "Close" }).click();
  const directory = async () => ((await savedRecord(page)).snapshot as unknown as { durable: { directory: { username: string; aliases?: string[]; displayAlias?: string }[] } })
    .durable.directory.find(({ username }) => username === "athena_fan");
  expect(await directory()).toMatchObject({ aliases: ["Athena"], displayAlias: "Athena" });
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("Athena");

  // Typing it in other capitalizations finds the same singer in autocomplete, so there is never a second record.
  await page.getByRole("button", { name: "Add singer" }).click();
  const add = page.getByRole("dialog", { name: "Add singers" });
  await add.getByRole("combobox", { name: "Username (the @)" }).fill("ATHENA");
  await expect(add.getByRole("option", { name: /athena_fan/ })).toBeVisible();
  await expect(add.getByRole("option")).toHaveCount(1);
  await add.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: /^Actions for Athena/ }).click();
  await page.getByRole("menuitem", { name: "Edit singer…" }).click();
  const edit = page.getByRole("dialog", { name: /^Edit Athena/ });
  await edit.getByRole("textbox", { name: "Alias 1" }).fill("ATHENA");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Singer updated.")).toBeVisible();
  expect(await directory()).toMatchObject({ aliases: ["ATHENA"], displayAlias: "ATHENA" });
  await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("ATHENA");
});
