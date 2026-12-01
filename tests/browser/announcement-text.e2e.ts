/**
 * The text of the announcement: how Now Playing and Next in Line are mentioned, and when the Holding
 * section appears. The Rendered view, the Exact text, and the copied text must always agree.
 * Whether a pasted mention works in Discord itself is not something these tests can show.
 */
import type { Page } from "@playwright/test";
import {
  clipboardAttempts, expect, openApp, openSeededApp, savedRecord, test,
} from "./support/app";

const ID = "123456789012345678";
const OTHER_ID = "223456789012345678";

async function addOne(page: Page, username: string, discordId?: string) {
  const dialog = page.getByRole("dialog", { name: "Add singers" });
  await dialog.getByRole("combobox", { name: "Username (the @)" }).fill(username);
  if (discordId) await dialog.getByRole("textbox", { name: "Discord ID (optional)" }).fill(discordId);
  await dialog.getByRole("button", { name: "Add singer" }).click();
  await expect(dialog.getByRole("combobox", { name: "Username (the @)" })).toHaveValue("");
}

async function addSingers(page: Page, singers: readonly (readonly [string, string?])[]) {
  await page.getByRole("button", { name: "Add singer" }).click();
  for (const [name, id] of singers) await addOne(page, name, id);
  await page.getByRole("dialog", { name: "Add singers" }).getByRole("button", { name: "Close" }).click();
}

/** Both views of the announcement from the expanded preview, which also holds the text that Copy writes. */
async function views(page: Page) {
  await page.getByRole("button", { name: "Expand preview" }).click();
  const dialog = page.getByRole("dialog", { name: "Announcement preview" });
  const exact = await dialog.getByRole("textbox", { name: "Complete announcement text", includeHidden: true }).inputValue();
  const rendered = await dialog.getByRole("region", { name: "Rendered announcement" }).innerText();
  await dialog.getByRole("button", { name: "Close" }).click();
  return { exact, rendered };
}

async function copied(page: Page) {
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect(page.getByText("Announcement copied.")).toBeVisible();
  const attempts = await clipboardAttempts(page);
  const last = attempts.at(-1);
  expect(last?.succeeded).toBe(true);
  return last?.text;
}

test("Now Playing and Next in Line are mentioned by ID, or written as the plain @username exactly as saved, and nobody else is pinged", async ({ page }) => {
  await openApp(page);
  // The first has an ID. The second has none, and a name that Markdown would otherwise change. The third is
  // only waiting. The fourth is on hold. Both of those have IDs.
  await addSingers(page, [["alpha_one", ID], ["next_up.two"], ["charlie_3", OTHER_ID], ["held_four", "323456789012345678"]]);
  await page.getByRole("button", { name: "Actions for held_four" }).click();
  await page.getByRole("menuitem", { name: "Hold" }).click();
  await expect(page.getByRole("list", { name: "Held singers" })).toContainText("held_four");

  const { exact, rendered } = await views(page);
  expect(exact.split("\n").slice(0, 3)).toEqual([`# Now Playing: <@${ID}>`, "## Next in line: @next_up.two", "- charlie\\_3"]);
  // Ordinary escaping stays for a name in the list, and a held name sits in a code block.
  expect(exact).toContain("```\n- held_four\n```");
  // Only the two mentions are markup, so the singers with IDs who are waiting or held are not pinged.
  expect(exact.match(/<@/g)).toHaveLength(1);
  expect(exact).not.toContain(OTHER_ID);
  expect(exact).not.toContain("323456789012345678");
  expect(exact).not.toContain("\\_up");

  await test.step("the rendered view and the copied text agree with the exact text", async () => {
    expect(rendered).toContain("@next_up.two");
    expect(rendered).toContain(ID);
    expect(await copied(page)).toBe(exact);
  });

  await test.step("a singer without an ID raises no warning, and there is no mention setting", async () => {
    await expect(page.locator("#operations .export__warning")).toHaveCount(0);
    await page.getByRole("button", { name: "Edit template" }).click();
    await expect(page.getByRole("heading", { name: "Announcement template", level: 1 })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Mention format" })).toHaveCount(0);
    await expect(page.getByText("written as Discord mentions when the singer has a saved Discord ID")).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(/experimental|Plain usernames/i);
  });
});

test("saved data from before this rule restores and migrates without the mention format, and is mentioned by ID", async ({ page }) => {
  // The fixture backup is version 3 and saved the plain-username format as its own setting.
  await openSeededApp(page);
  const { snapshot, revision } = await savedRecord(page);
  expect(revision).toEqual(expect.any(String));
  const saved = snapshot as unknown as { version: number; durable: { version: number; settings: { discordExport: object } } };
  expect(saved.version).toBe(5);
  expect(saved.durable.version).toBe(5);
  // The saved format is dropped, and the template in use is kept.
  expect(saved.durable.settings.discordExport).toEqual({ templateId: "template-house" });

  const { exact } = await views(page);
  // The House format template, with marrow.lark (who has an ID) mentioned by it, and tidewright (who has none) by name.
  expect(exact.split("\n").slice(0, 2)).toEqual(["# Now: <@100000000000000101>", "## Next: @tidewright"]);
  await page.reload();
  expect((await views(page)).exact).toBe(exact);
});

test("the Holding section appears only while someone is held, in every view and in the copied text", async ({ page }) => {
  await openApp(page);
  await addSingers(page, [["alpha_one"], ["bravo.two"], ["charlie"], ["delta"]]);

  const section = /hold:|```/;
  await test.step("nobody is held, so there is no heading, code block, placeholder, or spare blank line", async () => {
    const { exact, rendered } = await views(page);
    expect(exact).not.toMatch(section);
    expect(exact).not.toContain("(none)");
    expect(rendered).not.toMatch(/hold:/);
    // The queue instructions are untouched, and follow the waiting list directly.
    expect(exact).toContain("- delta\n# HOW TO QUEUE\n### React with any emoji to join queue!");
    expect(exact).toContain("### React with :clown: to be put on hold!");
    expect(await copied(page)).toBe(exact);
  });

  await test.step("holding a singer brings the whole section back", async () => {
    await page.getByRole("button", { name: "Actions for charlie" }).click();
    await page.getByRole("menuitem", { name: "Hold" }).click();
    await expect(page.getByRole("list", { name: "Held singers" })).toContainText("charlie");
    const { exact, rendered } = await views(page);
    expect(exact).toContain("- delta\n\nhold:\n```\n- charlie\n```\n# HOW TO QUEUE");
    expect(rendered).toContain("hold:");
    expect(rendered).toContain("charlie");
    expect(await copied(page)).toBe(exact);
  });

  await test.step("returning the last held singer hides it again", async () => {
    await page.getByRole("button", { name: "Return charlie" }).click();
    // Returning asks where to put the singer, and the default is a sensible place.
    await page.getByRole("dialog", { name: "Return charlie from hold" }).getByRole("button", { name: "Return", exact: true }).click();
    await expect(page.getByRole("button", { name: "Return charlie" })).toHaveCount(0);
    await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("charlie");
    const { exact, rendered } = await views(page);
    expect(exact).not.toMatch(section);
    expect(rendered).not.toMatch(/hold:/);
    expect(await copied(page)).toBe(exact);
  });
});
