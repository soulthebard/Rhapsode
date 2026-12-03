/**
 * The Singers section manages the directory on its own: a singer can be saved there without joining the queue, and the name
 * shown for a singer can be chosen, or set back to the Discord username, in the same place.
 */
import type { Page } from "@playwright/test";
import { expect, goToDashboard, openSeededApp, savedRecord, SEEDED_QUEUE, test, expectQueue } from "./support/app";

type Saved = { directory: { id: string; username: string; discordUserId?: string; aliases?: string[]; displayAlias?: string }[]; session: unknown };
const saved = async (page: Page): Promise<Saved> => {
  const { snapshot } = (await savedRecord(page)) as unknown as { snapshot: { durable: Pick<Saved, "directory">; session: unknown } };
  return { directory: snapshot.durable.directory, session: snapshot.session };
};

const openSingers = (page: Page) => page.getByRole("button", { name: "Singers", exact: true }).click();
const registerDialog = (page: Page) => page.getByRole("dialog", { name: "Add singer to the directory" });
const nameChoice = (page: Page) => page.getByRole("combobox", { name: /^Preferred name/ });

async function registerCarol(page: Page) {
  await openSingers(page);
  await page.getByRole("button", { name: "Add singer", exact: true }).click();
  const dialog = registerDialog(page);
  await dialog.getByRole("textbox", { name: "Discord username" }).fill("Carol_K");
  await dialog.getByRole("textbox", { name: /Discord ID/ }).fill("223456789012345678");
  const alias = dialog.getByRole("textbox", { name: "Add an alias" });
  await alias.fill("Captain Pancakes");
  await alias.press("Enter");
  await alias.fill("McKenzie_K");
  await dialog.getByRole("button", { name: "Add", exact: true }).click();
  return dialog;
}

test("a singer is saved in the directory without joining the queue, and nothing in the session changes", async ({ page }) => {
  await openSeededApp(page);
  const before = await saved(page);
  const dialog = await registerCarol(page);
  // The first nickname is the name shown, as it is for a singer added with one.
  await expect(dialog.getByRole("radio", { name: "Show Captain Pancakes on the dashboard" })).toBeChecked();
  await dialog.getByRole("button", { name: "Add singer", exact: true }).click();

  await expect(registerDialog(page)).toHaveCount(0);
  await expect(page.getByText("carol_k is saved in the directory. The queue is unchanged.")).toBeVisible();
  const row = page.locator("[data-singer]").filter({ has: page.getByRole("heading", { name: "carol_k" }) });
  await expect(row).toContainText("Preferred name: Captain Pancakes");
  await expect(row).toContainText("ID 223456789012345678");
  // Keyboard focus lands on the new record's Edit button, not on the top of the page.
  await expect(page.getByRole("button", { name: "Edit carol_k" })).toBeFocused();

  const after = await saved(page);
  expect(after.directory.find(({ username }) => username === "carol_k")).toMatchObject({
    discordUserId: "223456789012345678", aliases: ["Captain Pancakes", "McKenzie_K"], displayAlias: "Captain Pancakes",
  });
  expect(after.directory).toHaveLength(before.directory.length + 1);
  // The queue, Now Playing, Holding and the song are exactly as saved before.
  expect(after.session).toEqual(before.session);
  await goToDashboard(page);
  await expectQueue(page, SEEDED_QUEUE);
});

test("the directory's name choice picks an alias in the capitalization typed, goes back to the username, and shows in the queue", async ({ page }) => {
  await openSeededApp(page);
  const dialog = await registerCarol(page);
  await dialog.getByRole("button", { name: "Add singer", exact: true }).click();
  await expect(registerDialog(page)).toHaveCount(0);

  await page.getByRole("button", { name: "Edit carol_k" }).click();
  await expect(nameChoice(page)).toHaveValue("Captain Pancakes");
  await nameChoice(page).selectOption({ label: "McKenzie_K" });
  await page.getByRole("button", { name: "Save singer" }).click();
  await expect(page.getByText("Preferred name: McKenzie_K")).toBeVisible();
  expect((await saved(page)).directory.find(({ username }) => username === "carol_k")).toMatchObject({ displayAlias: "McKenzie_K" });

  // The chosen name is what the queue shows once the singer joins, with the username beside it.
  await goToDashboard(page);
  await page.getByRole("button", { name: "Add singer", exact: true }).click();
  const add = page.getByRole("dialog", { name: "Add singers" });
  await add.getByRole("combobox", { name: /Username/ }).fill("carol_k");
  await add.getByRole("button", { name: "Add singer", exact: true }).click();
  await add.getByRole("button", { name: "Close" }).click();
  const waiting = page.getByRole("list", { name: "Waiting singers" });
  await expect(waiting).toContainText("McKenzie_K");
  await expect(waiting).toContainText("@carol_k");

  // Back to the actual username, in the directory.
  await openSingers(page);
  await page.getByRole("button", { name: "Edit carol_k" }).click();
  await nameChoice(page).selectOption({ label: "Discord username (carol_k)" });
  await page.getByRole("button", { name: "Save singer" }).click();
  await expect(page.getByText(/Preferred name/)).toHaveCount(0);
  const carol = (await saved(page)).directory.find(({ username }) => username === "carol_k");
  expect(carol).not.toHaveProperty("displayAlias");
  // The aliases themselves are kept, so the choice can be made again.
  expect(carol?.aliases).toEqual(["Captain Pancakes", "McKenzie_K"]);
  await goToDashboard(page);
  await expect(waiting).toContainText("carol_k");
  await expect(waiting).not.toContainText("McKenzie_K");
});

test("a duplicate is explained and nothing is saved; the form stays so it can be corrected", async ({ page }) => {
  await openSeededApp(page);
  const before = await saved(page);
  await openSingers(page);
  await page.getByRole("button", { name: "Add singer", exact: true }).click();
  const dialog = registerDialog(page);
  await dialog.getByRole("textbox", { name: "Discord username" }).fill("TideWright");
  await dialog.getByRole("button", { name: "Add singer", exact: true }).click();
  await expect(dialog.getByText(/tidewright.*already saved/)).toBeVisible();
  await dialog.getByRole("textbox", { name: "Discord username" }).fill("not a name");
  await dialog.getByRole("button", { name: "Add singer", exact: true }).click();
  await expect(dialog.getByText(/Enter a current Discord username/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(registerDialog(page)).toHaveCount(0);
  expect(await saved(page)).toEqual(before);
});

test("aliases are one collection: the first becomes the preferred name, later ones do not change it, and removing it falls back to the username", async ({ page }) => {
  await openSeededApp(page);
  await openSingers(page);
  const aliases = () => page.getByLabel("Aliases, one per line");
  const record = async () => (await saved(page)).directory.find(({ username }) => username === "brinecaller");

  await page.getByRole("button", { name: "Edit brinecaller" }).click();
  await expect(nameChoice(page)).toHaveValue("");
  await aliases().fill("Brine");
  await expect(nameChoice(page)).toHaveValue("Brine");
  await aliases().fill("Brine\nCALLER");
  await expect(nameChoice(page)).toHaveValue("Brine");
  await page.getByRole("button", { name: "Save singer" }).click();
  await expect(page.getByText("Preferred name: Brine")).toBeVisible();
  expect(await record()).toMatchObject({ aliases: ["Brine", "CALLER"], displayAlias: "Brine" });

  // Every alias still finds the singer, preferred or not, and the search keeps the capitalization it was typed in.
  await page.getByLabel("Search usernames, aliases, or IDs").fill("caller");
  await expect(page.getByRole("heading", { name: "brinecaller" })).toBeVisible();
  await page.getByLabel("Search usernames, aliases, or IDs").fill("");

  // Removing the preferred alias: the actual username is shown again, and the other alias is kept.
  await page.getByRole("button", { name: "Edit brinecaller" }).click();
  await aliases().fill("CALLER");
  await expect(nameChoice(page)).toHaveValue("");
  await page.getByRole("button", { name: "Save singer" }).click();
  await expect(page.getByText(/Preferred name: Brine/)).toHaveCount(0);
  const after = await record();
  expect(after).toMatchObject({ aliases: ["CALLER"] });
  expect(after).not.toHaveProperty("displayAlias");
});

test("a nickname from the old backup format is an alias now, and the queue, ordering and Holding are exactly as restored", async ({ page }) => {
  // The seeded backup is a version 3 file whose singer marrow.lark has a separate nickname, Lark.
  await openSeededApp(page);
  await expectQueue(page, SEEDED_QUEUE);
  const record = (await saved(page)).directory.find(({ username }) => username === "marrow.lark") as Record<string, unknown>;
  expect(record).toMatchObject({ aliases: ["Lark"] });
  expect(record).not.toHaveProperty("nickname");
  expect(record).not.toHaveProperty("displayAlias");
  await openSingers(page);
  await expect(page.getByText("Alias: Lark")).toBeVisible();
  await expect(page.getByText(/Nickname to review/)).toHaveCount(0);
});
