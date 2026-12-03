/**
 * Themes (Phase 7, Batches A and B): the appearance follows the system until the manager chooses, a saved choice
 * survives a reload and the migration of an earlier backup, Adaptive follows only the committed song, a palette change
 * fades for 300 ms except under reduced motion, and the public wheel never reads the saved theme.
 */
import type { Page } from "@playwright/test";
import { defaultTheme } from "../../src/domain/model";
import { PALETTES, paletteColors } from "../../src/domain/theme";
import { resolveTheme } from "../../src/domain/theme-settings";
import { expect, goToDashboard, goToSettings, openApp, openSeededApp, savedRecord, test } from "./support/app";

const songPanel = (page: Page) => page.getByRole("region", { name: "Song" });
const rootVar = (page: Page, name: string) => page.evaluate((property) => document.documentElement.style.getPropertyValue(property), name);
const appearance = (page: Page) => page.evaluate(() => document.documentElement.dataset.appearance);
const themeOf = async (page: Page) => (await savedRecord(page)).snapshot.durable.settings as { theme: Record<string, unknown> };
const laurel = (mode: "dark" | "light") => paletteColors("laurel", mode);

/** Records every color transition the root starts, so a fade is observed rather than guessed from timing. */
const watchFades = (page: Page) => page.evaluate(() => {
  const log: string[] = [];
  (window as unknown as { __fades: string[] }).__fades = log;
  document.documentElement.addEventListener("transitionstart", (event) => {
    if (event.propertyName.startsWith("--color-")) log.push(event.propertyName);
  });
});
const fades = (page: Page) => page.evaluate(() => (window as unknown as { __fades: string[] }).__fades.length);

async function chooseSong(page: Page, search: string, title: string) {
  await songPanel(page).getByRole("combobox", { name: "Search songs" }).fill(search);
  await songPanel(page).getByRole("row", { name: new RegExp(title) }).getByRole("gridcell").first().click();
  await songPanel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expect(songPanel(page).getByText(title, { exact: true })).toBeVisible();
}

/** The seeded workspace was saved with Neutral, so a test about the song starts by choosing Adaptive. */
async function adaptive(page: Page) {
  await goToSettings(page);
  await choose(page, "Color theme", /^Adaptive/);
  await goToDashboard(page);
}

async function choose(page: Page, group: string, label: RegExp | string) {
  await page.getByRole("group", { name: group }).getByRole("radio", { name: label }).click();
  await expect(page.getByText("Color theme saved.")).toBeVisible();
}

test("a new installation follows the system appearance at once, and a saved choice overrides it", async ({ page }) => {
  await openApp(page);
  expect(await appearance(page)).toBe("dark");
  expect(await rootVar(page, "--color-canvas")).toBe(laurel("dark").canvas);

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => appearance(page)).toBe("light");
  expect(await rootVar(page, "--color-canvas")).toBe(resolveTheme(defaultTheme(), { systemDark: false }).colors.canvas);
  expect(await page.evaluate(() => document.documentElement.hasAttribute("data-theme-instant"))).toBe(false);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe("light");

  await goToSettings(page);
  await choose(page, "Light or dark", "Dark");
  expect(await appearance(page)).toBe("dark");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  expect(await appearance(page)).toBe("dark");
  expect((await themeOf(page)).theme).toMatchObject({ appearance: "dark", mode: "adaptive" });

  await page.reload();
  await goToSettings(page);
  expect(await appearance(page)).toBe("dark");
  await choose(page, "Light or dark", "System");
  await expect.poll(() => appearance(page)).toBe("light");
});

test("a change of appearance is immediate and never fades", async ({ page }) => {
  await openApp(page);
  await watchFades(page);
  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => appearance(page)).toBe("light");
  await goToSettings(page);
  await choose(page, "Light or dark", "Dark");
  expect(await appearance(page)).toBe("dark");
  expect(await fades(page)).toBe(0);
});

test("a saved Fixed palette, intensity and foundation survive a reload and appear in the saved record", async ({ page }) => {
  await openApp(page);
  await goToSettings(page);
  await choose(page, "Color theme", /^Fixed/);
  await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("obsidian");
  await expect(page.getByText("Color theme saved.")).toBeVisible();
  await choose(page, "Intensity", /^Immersive/);
  await choose(page, "Foundation", /^Graphite/);

  const expected = PALETTES.obsidian;
  await expect.poll(() => rootVar(page, "--color-canvas")).toBe(expected.canvas);
  expect(await rootVar(page, "--color-accent")).toBe(expected.accent);
  expect((await themeOf(page)).theme).toMatchObject({
    mode: "fixed", themeId: "obsidian", intensity: "immersive", base: "graphite", appearance: "system", fullscreenIntensity: "immersive",
  });

  await page.reload();
  await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
  await expect.poll(() => rootVar(page, "--color-canvas")).toBe(expected.canvas);
});

test("every change of mode saves, including Fixed back to Adaptive and Neutral", async ({ page }) => {
  await openApp(page);
  await goToSettings(page);
  for (const mode of [/^Fixed/, /^Adaptive/, /^Fixed/, /^Neutral/, /^Fixed/, /^Adaptive/]) {
    await choose(page, "Color theme", mode);
    await expect(page.getByText("Change was not saved")).toHaveCount(0);
  }
  await expect.poll(async () => (await themeOf(page)).theme.mode).toBe("adaptive");
  expect((await themeOf(page)).theme).not.toHaveProperty("themeId");
});

test("an earlier backup keeps its theme and the dark appearance it was saved with, whatever the system prefers", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await openSeededApp(page);
  // The fixture is a version 6 backup whose theme is Neutral.
  const { theme } = await themeOf(page);
  expect(theme).toMatchObject({ mode: "neutral", appearance: "dark", intensity: "tinted", base: "laurel", sectionPalettes: {}, customPalettes: [] });
  expect(await appearance(page)).toBe("dark");
  expect(await rootVar(page, "--color-accent")).toBe(PALETTES.graphite.accent);
});

test("Adaptive follows the committed song only: browsing, filtering and an unconfirmed pick change nothing", async ({ page }) => {
  await openSeededApp(page);
  await adaptive(page);
  expect(await rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);

  // Monster is in the Underworld saga, whose palette is Stygian Mist.
  const search = songPanel(page).getByRole("combobox", { name: "Search songs" });
  await search.fill("monster");
  await songPanel(page).getByRole("row", { name: /Monster/ }).hover();
  await songPanel(page).getByRole("row", { name: /Monster/ }).getByRole("gridcell").first().click();
  await page.waitForTimeout(500);
  expect(await rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);

  await songPanel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expect.poll(() => rootVar(page, "--color-accent")).toBe(PALETTES["stygian-mist"].accent);
  const rendered = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--color-accent").trim());
  await expect.poll(rendered).toBe("rgb(189, 217, 208)");

  // Advancing ends the performance, so the theme returns to the foundation.
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expect.poll(() => rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);
});

test("the Cut Song Saga has no palette of its own, and the manager's assignment applies and survives a reload", async ({ page }) => {
  await openSeededApp(page);
  await goToSettings(page);
  await choose(page, "Color theme", /^Adaptive/);
  await goToDashboard(page);
  await chooseSong(page, "pick me", "Pick Me");
  await page.waitForTimeout(500);
  expect(await rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);

  await goToSettings(page);
  await page.getByRole("combobox", { name: "Cut Song Saga palette" }).selectOption("olympian-gold");
  await expect(page.getByText("Color theme saved.")).toBeVisible();
  await expect.poll(() => rootVar(page, "--color-accent")).toBe(PALETTES["olympian-gold"].accent);
  expect((await themeOf(page)).theme.sectionPalettes).toEqual({ "epic:saga:cut-song": "olympian-gold" });

  await page.getByRole("combobox", { name: "Cut Song Saga palette" }).selectOption("");
  await expect(page.getByText("Color theme saved.").first()).toBeVisible();
  await expect.poll(() => rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);
  expect((await themeOf(page)).theme.sectionPalettes).toEqual({});
});

test("a wheel result that is not chosen does not change the theme", async ({ page }) => {
  await openSeededApp(page);
  await adaptive(page);
  await page.getByRole("region", { name: "Song" }).getByRole("button", { name: /Song wheel/ }).first().click();
  const dialog = page.getByRole("dialog", { name: "Song wheel" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Spin", exact: true }).click();
  await expect(dialog.getByRole("button", { name: /^Spin$/ })).toBeVisible({ timeout: 8000 });
  expect(await rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);
  expect(await rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);
});

test("a committed palette change fades its colors for 300 ms, and not at all under reduced motion", async ({ page }) => {
  await openSeededApp(page);
  await adaptive(page);
  await watchFades(page);
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).transitionDuration.split(",").every((time) => time.trim() === "0.3s"))).toBe(true);
  await chooseSong(page, "monster", "Monster");
  await expect.poll(() => fades(page)).toBeGreaterThan(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).transitionDuration)).toBe("0s");
  const before = await fades(page);
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expect.poll(() => rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);
  await page.waitForTimeout(500);
  expect(await fades(page)).toBe(before);
});

test("the public wheel never reads the saved theme, and follows only the system appearance", async ({ page }) => {
  await openApp(page);
  await goToSettings(page);
  await choose(page, "Color theme", /^Fixed/);
  await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("obsidian");
  await expect(page.getByText("Color theme saved.")).toBeVisible();
  await choose(page, "Light or dark", "Light");

  await page.goto("/wheel/");
  await expect(page.getByRole("img", { name: /^Song wheel with / })).toBeVisible();
  // The manager chose Fixed Obsidian in the light appearance, but this page is Laurel, in the system's dark.
  expect(await appearance(page)).toBe("dark");
  expect(await rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);
  expect(await rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => appearance(page)).toBe("light");
  expect(await rootVar(page, "--color-accent")).toBe(laurel("light").accent);
});

test("the queue still works in a light, immersive Poseidon's Trident", async ({ page }) => {
  await openSeededApp(page);
  await goToSettings(page);
  await choose(page, "Light or dark", "Light");
  await choose(page, "Color theme", /^Fixed/);
  await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("poseidons-trident");
  await expect(page.getByText("Color theme saved.")).toBeVisible();
  await choose(page, "Intensity", /^Immersive/);
  await expect.poll(() => rootVar(page, "--color-canvas")).toBe("#E1EFE8");
  expect(await rootVar(page, "--color-accent")).toBe("#217461");
  expect(await rootVar(page, "--color-expressive")).toBe("#A63A48");

  await goToDashboard(page);
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expect(page.getByRole("region", { name: "Now playing" }).getByRole("button", { name: "More actions for tidewright" })).toBeVisible();
  await page.getByRole("group", { name: "Primary actions" }).getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("region", { name: "Now playing" }).getByRole("button", { name: "More actions for marrow.lark" })).toBeVisible();
});
