/** The optional Nickname field of single entry: saved as an alias, and found wherever aliases are. */
import type { Page } from "@playwright/test";
import { expect, openSeededApp, savedRecord, test } from "./support/app";

async function openAdd(page: Page) {
  await page.getByRole("button", { name: "Add singer" }).click();
  return page.getByRole("dialog", { name: "Add singers" });
}

test("the second row holds Nickname on the left and Discord ID on the right, and stacks on a narrow screen", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openAdd(page);
  const box = async (name: string | RegExp) => (await dialog.getByRole("textbox", { name }).boundingBox())!;
  const username = (await dialog.getByRole("combobox", { name: "Username (the @)" }).boundingBox())!;
  const [nickname, id] = [await box(/Nickname/), await box(/Discord ID/)];
  expect(nickname.y).toBeGreaterThan(username.y + username.height - 1);
  expect(Math.abs(nickname.y - id.y)).toBeLessThan(2);
  expect(nickname.x).toBeLessThan(id.x);
  expect(username.width).toBeGreaterThan(nickname.width * 1.8);

  await page.setViewportSize({ width: 360, height: 740 });
  const [narrowNickname, narrowId] = [await box(/Nickname/), await box(/Discord ID/)];
  expect(narrowId.y).toBeGreaterThan(narrowNickname.y + narrowNickname.height - 1);
  expect(Math.abs(narrowId.x - narrowNickname.x)).toBeLessThan(2);
});

test("a nickname becomes an alias at once: autocomplete and casting find the singer by it", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await openAdd(page);
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("robert_hale");
  await dialog.getByRole("textbox", { name: /Nickname/ }).fill("bobby.h");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");
  await expect(dialog.getByRole("textbox", { name: /Nickname/ })).toHaveValue("");
  const saved = (await savedRecord(page)).snapshot as unknown as { durable: { directory: { username: string; aliases?: string[] }[] } };
  expect(saved.durable.directory.find(({ username }) => username === "robert_hale")?.aliases).toEqual(["bobby.h"]);

  // Autocomplete matches the alias, and says so.
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill("bobby");
  await expect(dialog.getByRole("option", { name: /robert_hale/ })).toContainText("Matched alias: bobby.h");
  await dialog.getByRole("button", { name: "Close" }).click();

  // Casting resolves the alias to the saved singer, with no duplicate directory record.
  const panel = page.getByRole("region", { name: "Song" });
  await panel.getByRole("combobox", { name: "Search songs" }).fill("charybdis");
  await panel.getByRole("option", { name: /^Charybdis/ }).click();
  await panel.getByRole("button", { name: "Choose song" }).click();
  await panel.getByRole("button", { name: "Group" }).click();
  const cast = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  const field = cast.getByRole("combobox", { name: "Add singer to Odysseus", exact: true });
  await field.fill("bobby.h");
  await field.press("Enter");
  await expect(cast.getByRole("list", { name: "Singers in Odysseus" })).toContainText("robert_hale");
  await cast.getByRole("button", { name: "Cancel" }).click();
});

test("Add singer keeps both secondary fields optional, refuses a nickname that is not a valid alias, and does not change the announcement", async ({ page }) => {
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
  await dialog.getByRole("textbox", { name: /Nickname/ }).fill("has spaces");
  // Said while typing, before anything is submitted.
  await expect(dialog.getByText(/legacy Name#1234/)).toBeVisible();
  await expect(dialog.getByRole("textbox", { name: /Nickname/ })).toHaveAttribute("aria-invalid", "true");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByText(/legacy Name#1234/)).toBeVisible();
  await dialog.getByRole("textbox", { name: /Nickname/ }).fill("Old Name#1234");
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");
  await dialog.getByRole("button", { name: "Close" }).click();

  await page.getByRole("button", { name: "Expand preview" }).click();
  const preview = page.getByRole("dialog", { name: "Announcement preview" });
  const after = await preview.getByRole("textbox", { name: "Complete announcement text", includeHidden: true }).inputValue();
  expect(after).not.toContain("Old Name#1234");
  expect(after.split("\n")[0]).toBe(before.split("\n")[0]);
});
