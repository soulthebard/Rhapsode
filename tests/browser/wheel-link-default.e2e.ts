/**
 * The song wheel link in the Discord announcement has three states, each named in the template screen: Rhapsode's own hosted
 * wheel (nothing saved), a custom address the manager saved (kept exactly), and no link at all. The owner's old GiraWheel
 * address is read as the default, and nothing else is. Saved templates are never touched.
 */
import type { Page } from "@playwright/test";
import legacyBackup from "./fixtures/legacy-girawheel.backup.json" with { type: "json" };
import { currentAnnouncement, expect, fixture, goToDashboard, openApp, openSeededApp, restoreBackup, savedRecord, test } from "./support/app";

const DEFAULT_URL = "https://soulthebard.github.io/Rhapsode/wheel/";
const DEFAULT_LINK = `](<${DEFAULT_URL}>)`;
const LEGACY_BACKUP = fixture("legacy-girawheel.backup.json");
const GIRAWHEEL = "https://girawheel.com/#w=";
/** The owner's address, exactly as the fixture backup holds it. */
const LEGACY_URL = legacyBackup.snapshot.durable.settings.externalWheelUrl;
type Settings = { externalWheelUrl?: string; wheelLinkOmitted?: true; discordExport: { templateId?: string } };
type Durable = { durable: { settings: Settings; templates: unknown[] } };
/** A profile that has never saved anything has no record, which also holds no address. */
const durable = async (page: Page): Promise<Durable> => {
  const record = await savedRecord(page).catch(() => undefined);
  return (record?.snapshot as unknown as Durable | undefined) ?? { durable: { settings: { discordExport: {} }, templates: [] } };
};
const field = (page: Page) => page.getByLabel("External song wheel URL");
const choice = (page: Page, name: RegExp) => page.getByRole("radio", { name });
const RHAPSODE = /^Rhapsode wheel/;
const CUSTOM = /^Custom address/;
const NONE = /^No wheel link/;
const save = (page: Page) => page.getByRole("button", { name: "Save wheel link" }).click();

async function openTemplate(page: Page) {
  await page.getByRole("button", { name: "Edit template" }).click();
  await expect(page.getByRole("heading", { name: "Announcement template", level: 1 })).toBeVisible();
}

/** Puts a wheel address straight into the saved record, as an earlier build would have left it. */
async function storeAddress(page: Page, url: string) {
  await page.evaluate((address) => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open("rhapsode");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const store = database.transaction("snapshots", "readwrite").objectStore("snapshots");
      const read = store.get("current");
      read.onsuccess = () => {
        const record = read.result as { snapshot: { durable: { settings: Record<string, unknown> } } };
        record.snapshot.durable.settings.externalWheelUrl = address;
        const write = store.put(record, "current");
        write.onerror = () => reject(write.error);
        write.onsuccess = () => { database.close(); resolve(); };
      };
      read.onerror = () => reject(read.error);
    };
  }), url);
}

test("a new profile's announcement links to the Rhapsode wheel, with no advisory and nothing saved for it", async ({ page }) => {
  await openApp(page);
  expect(await currentAnnouncement(page)).toContain(DEFAULT_LINK);
  await expect(page.getByRole("button", { name: "Wheel link omitted" })).toHaveCount(0);
  await openTemplate(page);
  await expect(choice(page, RHAPSODE)).toBeChecked();
  await expect(field(page)).toBeDisabled();
  expect((await durable(page)).durable.settings).not.toHaveProperty("externalWheelUrl");
  expect((await durable(page)).durable.settings).not.toHaveProperty("wheelLinkOmitted");
});

test("a saved external address is kept exactly and shown as the custom choice, with the saved templates", async ({ page }) => {
  // The seeded workspace saves its own address, https://wheel.example.test/, as a manager would have.
  await openSeededApp(page);
  const before = await durable(page);
  expect(before.durable.settings.externalWheelUrl).toBe("https://wheel.example.test/");
  expect(await currentAnnouncement(page)).toContain("](<https://wheel.example.test/>)");
  expect(await currentAnnouncement(page)).not.toContain("soulthebard.github.io");
  await openTemplate(page);
  await expect(choice(page, CUSTOM)).toBeChecked();
  await expect(field(page)).toHaveValue("https://wheel.example.test/");
});

test("the three states: default, a custom address and no link replace one another, and nothing else changes", async ({ page }) => {
  await openSeededApp(page);
  const before = await durable(page);
  await openTemplate(page);

  await test.step("no wheel link: the link line goes, with no warning, and the choice is saved as its own state", async () => {
    await choice(page, NONE).check();
    await save(page);
    await expect(choice(page, NONE)).toBeChecked();
    const saved = await durable(page);
    expect(saved.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(saved.durable.settings.wheelLinkOmitted).toBe(true);
    expect(saved.durable.templates).toEqual(before.durable.templates);
    expect(saved.durable.settings.discordExport).toEqual(before.durable.settings.discordExport);
    await goToDashboard(page);
    const text = await currentAnnouncement(page);
    expect(text).not.toContain("](<");
    expect(text).not.toContain("wheel containing every song");
    await expect(page.getByRole("button", { name: "Wheel link omitted" })).toHaveCount(0);
  });

  await test.step("the choice survives a reload, and is not read as a missing address", async () => {
    await page.reload();
    await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
    expect(await currentAnnouncement(page)).not.toContain("](<");
    await openTemplate(page);
    await expect(choice(page, NONE)).toBeChecked();
    expect((await durable(page)).durable.settings.wheelLinkOmitted).toBe(true);
  });

  await test.step("a custom address needs an address, and an unusable one is refused, saving nothing", async () => {
    await choice(page, CUSTOM).check();
    await expect(field(page)).toBeEnabled();
    await field(page).fill("");
    await save(page);
    await expect(page.getByText("Enter the song wheel address, or choose the Rhapsode wheel.")).toBeVisible();
    await field(page).fill("javascript:alert(1)");
    await save(page);
    await expect(page.getByText("Enter a valid HTTP or HTTPS song wheel URL.")).toBeVisible();
    expect((await durable(page)).durable.settings.wheelLinkOmitted).toBe(true);
  });

  await test.step("a custom address is used exactly as saved, and it replaces the omission", async () => {
    await field(page).fill("https://girawheel.example.test/wheel");
    await save(page);
    const saved = await durable(page);
    expect(saved.durable.settings.externalWheelUrl).toBe("https://girawheel.example.test/wheel");
    expect(saved.durable.settings).not.toHaveProperty("wheelLinkOmitted");
    await goToDashboard(page);
    expect(await currentAnnouncement(page)).toContain("](<https://girawheel.example.test/wheel>)");
  });

  await test.step("the Rhapsode wheel stores nothing, and the link follows the default", async () => {
    await openTemplate(page);
    await choice(page, RHAPSODE).check();
    await save(page);
    const saved = await durable(page);
    expect(saved.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(saved.durable.settings).not.toHaveProperty("wheelLinkOmitted");
    expect(saved.durable.templates).toEqual(before.durable.templates);
    await goToDashboard(page);
    expect(await currentAnnouncement(page)).toContain(DEFAULT_LINK);
  });
});

test("saving the default address as a custom one stores nothing, so the link keeps following the default", async ({ page }) => {
  await openApp(page);
  await openTemplate(page);
  await choice(page, CUSTOM).check();
  await field(page).fill(DEFAULT_URL);
  await save(page);
  expect((await durable(page)).durable.settings).not.toHaveProperty("externalWheelUrl");
  await expect(choice(page, RHAPSODE)).toBeChecked();
});

test.describe("the owner's old GiraWheel address", () => {
  test("restoring a backup that holds it uses the Rhapsode wheel, and keeps the templates", async ({ page }) => {
    await openApp(page);
    await restoreBackup(page, LEGACY_BACKUP);
    await goToDashboard(page);
    const saved = await durable(page);
    expect(saved.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(saved.durable.templates).toHaveLength(1);
    const text = await currentAnnouncement(page);
    expect(text).toContain(DEFAULT_LINK);
    expect(text).not.toContain("girawheel");
  });

  test("a saved record that holds it is read as the default, and later loads change nothing more", async ({ page }) => {
    await openSeededApp(page);
    await storeAddress(page, LEGACY_URL);
    const templates = (await durable(page)).durable.templates;
    for (let load = 0; load < 3; load += 1) {
      await page.reload();
      await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
      const text = await currentAnnouncement(page);
      expect(text, `load ${load + 1}`).toContain(DEFAULT_LINK);
      expect(text).not.toContain("girawheel");
    }
    await openTemplate(page);
    await expect(choice(page, RHAPSODE)).toBeChecked();
    await goToDashboard(page);
    // The first change that saves writes the migrated settings, and the templates are as they were.
    await page.getByRole("button", { name: "Hold marrow.lark" }).click();
    const saved = await durable(page);
    expect(saved.durable.settings).not.toHaveProperty("externalWheelUrl");
    expect(saved.durable.templates).toEqual(templates);
    // And loading again changes nothing further.
    const settled = await durable(page);
    await page.reload();
    await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
    expect((await durable(page)).durable).toEqual(settled.durable);
  });

  test("another GiraWheel selection, and any other address, is a custom choice and stays", async ({ page }) => {
    await openSeededApp(page);
    for (const url of [`${GIRAWHEEL}another-selection`, "https://girawheel.com/", "https://wheel.example.test/mine"]) {
      await storeAddress(page, url);
      await page.reload();
      await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
      expect(await currentAnnouncement(page), url).toContain(`](<${url}>)`);
    }
  });
});
