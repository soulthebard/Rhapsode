/**
 * Phase 9.1: completing a group song moves its cast to the end of the queue unless the manager chooses otherwise,
 * and the announcement lists waiting and held singers by their preferred names.
 */
import type { Page } from "@playwright/test";
import {
  clipboardAttempts, expect, expectMode, expectQueue, goToDashboard, goToSettings, openSeededApp, savedRecord, SEEDED_QUEUE,
  test, undoButton,
} from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const NOVA = "Nova Bright (@novaharp)";

/** Gives novaharp a preferred name, then casts Full Speed Ahead for these singers, one role each. */
async function castGroup(page: Page, singers: readonly (readonly [role: string, username: string])[]) {
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
  await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  for (const [role, username] of singers) {
    const field = dialog.getByRole("combobox", { name: `Add singer to ${role}`, exact: true });
    await field.fill(username);
    await field.press("Enter");
    await expect(dialog.getByRole("list", { name: `Singers in ${role}` }).getByRole("listitem")).toHaveCount(1);
  }
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(dialog).toHaveCount(0);
  await expectMode(panel(page), "Group");
}

async function preferName(page: Page, username: string, alias: string) {
  await page.getByRole("button", { name: `Actions for ${username}` }).click();
  await page.getByRole("menuitem", { name: "Edit singer…" }).click();
  const dialog = page.getByRole("dialog", { name: /^Edit / });
  await dialog.getByRole("textbox", { name: "Add an alias" }).fill(alias);
  await dialog.getByRole("textbox", { name: "Add an alias" }).press("Enter");
  await dialog.getByRole("radio", { name: `Show ${alias} on the dashboard` }).check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Singer updated.")).toBeVisible();
}

async function choose(page: Page, name: RegExp, saved: string) {
  const radio = page.getByRole("radio", { name });
  await radio.click();
  await expect(page.getByText(saved)).toBeVisible();
  await expect(radio).toBeChecked();
}

test("a group song moves its cast to the end, Advance & Copy copies that order, and one Undo restores everything", async ({ page }) => {
  await openSeededApp(page);
  await goToSettings(page);
  await expect(page.getByRole("radio", { name: /^Rotate all participating singers/ })).toBeChecked();
  await choose(page, /^Next in Line/, "Return from hold preference saved.");
  await goToDashboard(page);
  await preferName(page, "novaharp", "Nova Bright");
  // Held from the queue here, so that there is a previous position to offer afterwards.
  await page.getByRole("button", { name: "Actions for brinecaller" }).click();
  await page.getByRole("menuitem", { name: "Hold" }).click();
  await castGroup(page, [["Odysseus", "marrow.lark"], ["Eurylochus", "quill_ember"], ["Soldiers", "brinecaller"]]);
  await expect(panel(page)).toContainText("Advance also moves quill_ember to the end. brinecaller is on hold and will return to the end by default.");
  const before = (await savedRecord(page)).snapshot;

  await page.getByRole("button", { name: "Advance & Copy" }).click();
  await expectQueue(page, { current: "tidewright", waiting: [NOVA, "marrow.lark", "quill_ember"], held: ["harbor.hymn", "brinecaller"] });
  // The message on screen. Undo's hidden description repeats it.
  await expect(page.getByText(/quill_ember also moved to the end after the group song\./).last()).toBeVisible();
  const copied = (await clipboardAttempts(page)).at(-1)?.text ?? "";
  expect(copied).toContain("- marrow.lark\n- quill\\_ember\n");
  // Next in line is still a mention by username, and the waiting list uses preferred names.
  expect(copied).toContain("## Next: @novaharp");
  expect(copied).toContain("holding:\n```\n- harbor.hymn\n- brinecaller\n```");

  // The held singer sang, so the end is selected although the preference is Next in Line. Every choice stays.
  await page.getByRole("button", { name: "Return brinecaller" }).click();
  const returning = page.getByRole("dialog", { name: "Return brinecaller from hold" });
  await expect(returning.getByRole("radio", { name: /^Bottom/ })).toBeChecked();
  await expect(returning).toContainText("Sang in a group song while on hold");
  await expect(returning.getByRole("radio", { name: /^Front/ })).toBeEnabled();
  await expect(returning.getByRole("radio", { name: /^Previous position/ })).toBeEnabled();
  await returning.getByRole("button", { name: "Cancel" }).click();

  await undoButton(page).click();
  await expectQueue(page, { ...SEEDED_QUEUE, waiting: ["tidewright", "quill_ember", NOVA], held: ["harbor.hymn", "brinecaller"] });
  await expectMode(panel(page), "Group");
  await expect.poll(async () => (await savedRecord(page)).snapshot.session).toEqual(before.session);
});

test("rotating only the current singer is saved, survives a reload, and leaves the cast in place", async ({ page }) => {
  await openSeededApp(page);
  await goToSettings(page);
  await choose(page, /^Rotate only the current singer/, "Group performance rotation saved.");
  await page.reload();
  await goToSettings(page);
  await expect(page.getByRole("radio", { name: /^Rotate only the current singer/ })).toBeChecked();
  await goToDashboard(page);
  await castGroup(page, [["Odysseus", "marrow.lark"], ["Eurylochus", "quill_ember"]]);
  await expect(panel(page)).not.toContainText("Advance also moves");
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, { current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"] });
});

test("a waiting singer's preferred name is what the announcement lists", async ({ page }) => {
  await openSeededApp(page);
  await preferName(page, "novaharp", "Nova Bright");
  await page.getByRole("button", { name: "Copy", exact: true }).click();
  await expect.poll(async () => (await clipboardAttempts(page)).at(-1)?.text ?? "").toContain("- Nova Bright\n");
});
