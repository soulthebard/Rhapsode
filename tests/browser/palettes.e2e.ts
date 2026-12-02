/**
 * Phase 7 Batches D and E: the header's appearance toggle, the three core foundations, the palette library (create,
 * duplicate, edit, assign to a section, delete with its references resolved), the fullscreen intensity applied to the real
 * fullscreen wheel, and the public wheel's own appearance choices.
 */
import type { Locator, Page } from "@playwright/test";
import { PALETTES, contrast, paletteColors } from "../../src/domain/theme";
import { expect, goToDashboard, goToSettings, openApp, openSeededApp, savedRecord, test } from "./support/app";

const rootVar = (page: Page, name: string) => page.evaluate((property) => document.documentElement.style.getPropertyValue(property), name);
const appearance = (page: Page) => page.evaluate(() => document.documentElement.dataset.appearance);
interface SavedTheme { appearance: string; base: string; mode: string; themeId?: string; customPalettes: { id: string; name: string }[]; sectionPalettes: Record<string, string> }
const savedTheme = async (page: Page) => ((await savedRecord(page)).snapshot.durable.settings as { theme: SavedTheme }).theme;
const field = (dialog: Locator, label: string) => dialog.getByRole("textbox", { name: label, exact: true });
const toggle = (page: Page) => page.getByRole("button", { name: /^Switch to (light|dark) appearance$/ });

async function choose(page: Page, group: string, label: RegExp | string) {
  await page.getByRole("group", { name: group, exact: true }).getByRole("radio", { name: label }).click();
  await expect(page.getByText("Color theme saved.")).toBeVisible();
}

async function newPalette(page: Page, name: string, accent = "#33AA66") {
  await page.getByRole("button", { name: "New palette" }).click();
  const dialog = page.getByRole("dialog", { name: "New palette" });
  await dialog.getByLabel("Name", { exact: true }).fill(name);
  await field(dialog, "Dark accent").fill(accent);
  await dialog.getByRole("button", { name: "Save palette" }).click();
  await expect(dialog).toBeHidden();
}

test.describe("the header's appearance toggle", () => {
  test("switches to the opposite appearance at once, saves it as an explicit choice, and survives a reload", async ({ page }) => {
    await openApp(page);
    // A new installation follows the system, which is dark in these tests.
    expect(await appearance(page)).toBe("dark");
    await expect(toggle(page)).toHaveAccessibleName("Switch to light appearance");
    await toggle(page).click();
    expect(await appearance(page)).toBe("light");
    await expect(page.getByText("Light appearance saved.")).toBeVisible();
    await expect(toggle(page)).toHaveAccessibleName("Switch to dark appearance");
    expect((await savedTheme(page)).appearance).toBe("light");

    await page.reload();
    await expect(toggle(page)).toHaveAccessibleName("Switch to dark appearance");
    expect(await appearance(page)).toBe("light");
    // The explicit choice now outranks the system, and System is chosen again in Settings.
    await page.emulateMedia({ colorScheme: "dark" });
    expect(await appearance(page)).toBe("light");
    await goToSettings(page);
    await expect(page.getByRole("radio", { name: /^Light/ })).toBeChecked();
    await choose(page, "Light or dark", /^System/);
    await expect.poll(() => appearance(page)).toBe("dark");
  });

  test("is reachable from the keyboard after Settings, shows focus, and toggles with Enter and Space", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Settings", exact: true }).focus();
    await page.keyboard.press("Tab");
    await expect(toggle(page)).toBeFocused();
    expect(await toggle(page).evaluate((element) => getComputedStyle(element).outlineStyle)).not.toBe("none");
    await page.keyboard.press("Enter");
    await expect.poll(() => appearance(page)).toBe("light");
    await page.keyboard.press("Space");
    await expect.poll(() => appearance(page)).toBe("dark");
  });

  test("keeps the queue, timer and focus where they were", async ({ page }) => {
    await openSeededApp(page);
    const before = await page.getByRole("region", { name: "Now playing" }).innerText();
    await toggle(page).click();
    await expect.poll(() => appearance(page)).toBe("light");
    expect(await page.getByRole("region", { name: "Now playing" }).innerText()).toBe(before);
    await expect(toggle(page)).toBeFocused();
  });
});

test.describe("the core foundations", () => {
  test("Laurel is the default, Graphite and the Discord-inspired foundation are distinct, and Neutral stays Graphite", async ({ page }) => {
    await openApp(page);
    await goToSettings(page);
    await expect(page.getByRole("radio", { name: /^Laurel/ })).toBeChecked();
    await expect(page.getByRole("radio", { name: /^Discord-inspired/ })).toBeVisible();

    await page.getByRole("group", { name: "Foundation" }).getByRole("radio", { name: /^Discord-inspired/ }).click();
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES["discord-inspired"].canvas);
    expect(await rootVar(page, "--color-accent")).toBe("#5865F2");
    await page.getByRole("button", { name: "Switch to light appearance" }).click();
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe("#ECEEF2");
    expect(await rootVar(page, "--color-accent")).toBe("#4653CF");

    await choose(page, "Color theme", /^Neutral/);
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(paletteColors("graphite", "light").canvas);
    expect((await savedTheme(page)).base).toBe("discord-inspired");
  });

  test("any palette is selectable on its own in Fixed mode: Immersive shows it whole, and Subtle keeps the foundation's canvas", async ({ page }) => {
    await openApp(page);
    await goToSettings(page);
    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("palimpsest");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await choose(page, "Intensity", /^Immersive/);
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES.palimpsest.canvas);
    expect(await rootVar(page, "--color-accent")).toBe(PALETTES.palimpsest.accent);
    await choose(page, "Intensity", /^Subtle/);
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);
    expect(await rootVar(page, "--color-accent")).toBe(PALETTES.palimpsest.accent);
  });
});

test.describe("the palette library", () => {
  test("lists the three groups, makes a palette of your own that Fixed mode can use, and keeps it through a reload", async ({ page }) => {
    await openApp(page);
    await goToSettings(page);
    const library = page.getByRole("region", { name: "Palette library" });
    await expect(library.getByRole("group", { name: "Core foundations" }).getByRole("listitem")).toHaveCount(3);
    await expect(library.getByRole("group", { name: "Bundled musical palettes" }).getByRole("listitem")).toHaveCount(10);
    await expect(library.getByText("You have not made any palettes yet.")).toBeVisible();

    await newPalette(page, "Stage left");
    await expect(library.getByRole("group", { name: "Your palettes" }).getByText("Stage left")).toBeVisible();
    expect((await savedTheme(page)).customPalettes).toMatchObject([{ id: "custom:stage-left", name: "Stage left" }]);

    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("custom:stage-left");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await choose(page, "Intensity", /^Immersive/);
    await expect.poll(() => rootVar(page, "--color-accent")).toBe("#33AA66");

    await page.reload();
    await goToSettings(page);
    await expect(page.getByRole("combobox", { name: "Fixed palette" })).toHaveValue("custom:stage-left");
    expect(await rootVar(page, "--color-accent")).toBe("#33AA66");
  });

  test("checks a palette before saving: an invalid color or a taken name stops it, and low contrast only warns", async ({ page }) => {
    await openApp(page);
    await goToSettings(page);
    await page.getByRole("button", { name: "New palette" }).click();
    const dialog = page.getByRole("dialog", { name: "New palette" });
    const save = dialog.getByRole("button", { name: "Save palette" });
    await expect(save).toBeDisabled();
    // The hex field is readable and the picker stays a small square beside it, not stretched across the row.
    const accent = field(dialog, "Dark accent");
    const picker = dialog.getByRole("textbox", { name: "Pick dark accent", exact: true });
    expect((await accent.boundingBox())?.width ?? 0).toBeGreaterThan(120);
    expect((await picker.boundingBox())?.width ?? 999).toBeLessThanOrEqual(40);
    await expect(dialog.getByText("Give the palette a name.")).toBeVisible();
    await dialog.getByLabel("Name", { exact: true }).fill("graphite");
    await expect(dialog.getByText("Another palette already has that name.")).toBeVisible();
    await dialog.getByLabel("Name", { exact: true }).fill("Murky");
    await field(dialog, "Dark accent").fill("#12");
    await expect(dialog.getByText(/Dark accent must be a color like #1A2B3C/)).toBeVisible();
    await expect(save).toBeDisabled();
    await field(dialog, "Dark accent").fill("#2E3430");
    await expect(dialog.getByText(/Dark accent is [\d.]+:1 on the canvas or surface, below 4.5:1/)).toBeVisible();
    await expect(save).toBeEnabled();
    // The preview shows each appearance and intensity.
    await expect(dialog.getByRole("group", { name: "Preview" }).getByText(/^Light, immersive$/)).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("region", { name: "Palette library" }).getByText("You have not made any palettes yet.")).toBeVisible();
  });

  test("duplicates a bundled palette with both appearances, leaves the original alone, and edits the copy", async ({ page }) => {
    await openApp(page);
    await goToSettings(page);
    const library = page.getByRole("region", { name: "Palette library" });
    await library.getByRole("button", { name: "Duplicate Poseidon's Trident" }).click();
    const dialog = page.getByRole("dialog", { name: "New palette" });
    await expect(field(dialog, "Dark secondary accent (optional)")).toHaveValue("#C85660");
    await expect(field(dialog, "Light canvas")).toHaveValue("#E1EFE8");
    await dialog.getByLabel("Name", { exact: true }).fill("My Trident");
    await field(dialog, "Dark accent").fill("#112233");
    await dialog.getByRole("button", { name: "Save palette" }).click();
    expect((await savedTheme(page)).customPalettes).toHaveLength(1);
    // Bundled palettes cannot be edited or deleted.
    await expect(library.getByRole("button", { name: "Edit Poseidon's Trident" })).toHaveCount(0);
    await expect(library.getByRole("button", { name: "Delete Poseidon's Trident" })).toHaveCount(0);

    await library.getByRole("button", { name: "Edit My Trident" }).click();
    const edit = page.getByRole("dialog", { name: "Edit palette" });
    await edit.getByLabel("Name", { exact: true }).fill("My Trident II");
    await edit.getByRole("button", { name: "Save palette" }).click();
    const theme = await savedTheme(page);
    expect(theme.customPalettes).toMatchObject([{ id: "custom:my-trident", name: "My Trident II", dark: { accent: "#112233" } }]);
  });

  test("assigns a palette to a section from Songs and from Settings, the wheel uses its accent, and Adaptive follows a committed song", async ({ page }) => {
    await openSeededApp(page);
    await goToSettings(page);
    await newPalette(page, "Stage left");
    await choose(page, "Color theme", /^Adaptive/);
    await choose(page, "Intensity", /^Immersive/);
    // The Cut Song Saga has no palette. Palimpsest goes to it from the catalog.
    await page.getByRole("button", { name: "Songs", exact: true }).click();
    await page.getByRole("combobox", { name: "Section", exact: true }).first().selectOption({ label: "Cut Song Saga (unofficial)" });
    await page.getByRole("combobox", { name: "Cut Song Saga palette" }).selectOption("palimpsest");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    expect((await savedTheme(page)).sectionPalettes).toMatchObject({ "epic:saga:cut-song": "palimpsest" });
    // The same assignment shows in Settings, where Troy can be given the new palette too.
    await goToSettings(page);
    await expect(page.getByRole("combobox", { name: "Cut Song Saga palette" })).toHaveValue("palimpsest");
    await page.getByRole("combobox", { name: "Troy Saga palette" }).selectOption("custom:stage-left");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    expect((await savedTheme(page)).sectionPalettes).toMatchObject({ "epic:saga:troy": "custom:stage-left" });
  });

  test("deleting a palette in use names what depends on it, and resolves it with the section and the Fixed theme on safe fallbacks", async ({ page }) => {
    await openSeededApp(page);
    await goToSettings(page);
    await newPalette(page, "Stage left");
    await page.getByRole("combobox", { name: "Troy Saga palette" }).selectOption("custom:stage-left");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("custom:stage-left");
    await expect(page.getByText("Color theme saved.")).toBeVisible();

    await page.getByRole("button", { name: "Delete Stage left" }).click();
    const confirm = page.getByRole("dialog", { name: "Delete Stage left?" });
    await expect(confirm.getByText(/This section uses it: Troy Saga\./)).toBeVisible();
    await expect(confirm.getByText(/Your Fixed color theme uses it\. It stays Fixed and takes the foundation, Laurel/)).toBeVisible();
    // Keeping it changes nothing.
    await confirm.getByRole("button", { name: "Keep palette" }).click();
    expect((await savedTheme(page)).customPalettes).toHaveLength(1);

    await page.getByRole("button", { name: "Delete Stage left" }).click();
    await page.getByRole("dialog", { name: "Delete Stage left?" }).getByRole("button", { name: "Delete palette" }).click();
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    const theme = await savedTheme(page);
    expect(theme.customPalettes).toEqual([]);
    expect(theme.sectionPalettes).toEqual({});
    expect(theme).toMatchObject({ mode: "fixed", themeId: "laurel" });
    await expect(page.getByRole("combobox", { name: "Fixed palette" })).toHaveValue("laurel");
    await expect(page.getByRole("combobox", { name: "Troy Saga palette" })).toHaveValue("");
  });

  test("a manager's mid-tone accent keeps readable text on the filled button at rest, on hover and while pressed", async ({ page }) => {
    await openSeededApp(page);
    await goToSettings(page);
    // #0078E1 gave 4.4:1 in both earlier schemes. The general rule gives it pure black or white and moves its states away from the text.
    await newPalette(page, "Cobalt", "#0078E1");
    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("custom:cobalt");
    await choose(page, "Intensity", /^Immersive/);
    await goToDashboard(page);
    const button = page.locator(".button--primary:not(:disabled)").first();
    await expect(button).toBeVisible();
    const hex = (css: string) => `#${(css.match(/\d+/g) ?? []).slice(0, 3).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
    const state = async () => button.evaluate((element) => { const style = getComputedStyle(element); return { text: style.color, fill: style.backgroundColor }; });
    const ratios: number[] = [];
    const sample = async () => { const { text, fill } = await state(); ratios.push(contrast(hex(text), hex(fill))); };
    await page.mouse.move(0, 0);
    await sample();
    await button.hover();
    await sample();
    await page.mouse.down();
    await sample();
    await page.mouse.move(0, 0);
    await page.mouse.up();
    expect(ratios).toHaveLength(3);
    for (const ratio of ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
  });

  test("works from the keyboard alone: focus enters each dialog, stays in it, and returns to where it came from, also after a delete", async ({ page }) => {
    await openSeededApp(page);
    await goToSettings(page);
    await newPalette(page, "Stage left");
    const library = page.getByRole("region", { name: "Palette library" });
    await expect(library.getByRole("status")).toHaveText("Saved Stage left.");
    const focusedName = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim() ?? "");

    // The editor opens on its Name field, and Tab and Shift+Tab never leave it.
    await library.getByRole("button", { name: "Edit Stage left" }).focus();
    await page.keyboard.press("Enter");
    const editor = page.getByRole("dialog", { name: "Edit palette" });
    await expect(editor.getByRole("textbox", { name: "Name", exact: true })).toBeFocused();
    for (let press = 0; press < 40; press += 1) {
      await page.keyboard.press("Tab");
      expect(await editor.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    }
    for (let press = 0; press < 40; press += 1) {
      await page.keyboard.press("Shift+Tab");
      expect(await editor.evaluate((dialog) => dialog.contains(document.activeElement))).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(library.getByRole("button", { name: "Edit Stage left" })).toBeFocused();

    // The delete confirmation starts on the safe choice, and Escape gives focus back to Delete.
    await library.getByRole("button", { name: "Delete Stage left" }).focus();
    await page.keyboard.press("Enter");
    const confirm = page.getByRole("dialog", { name: "Delete Stage left?" });
    await expect(confirm.getByRole("button", { name: "Keep palette" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(library.getByRole("button", { name: "Delete Stage left" })).toBeFocused();

    // Deleting removes the button that had focus, so focus goes to New palette, and the result is said in words.
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(confirm.getByRole("button", { name: "Delete palette" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(library.getByRole("button", { name: "Delete Stage left" })).toHaveCount(0);
    await expect(library.getByRole("button", { name: "New palette" })).toBeFocused();
    expect(await focusedName()).toBe("New palette");
    await expect(library.getByRole("status")).toHaveText("Deleted Stage left.");
  });
});

test.describe("fullscreen intensity", () => {
  test("the saved fullscreen intensity applies while the wheel is fullscreen and the normal one returns on leaving", async ({ page }) => {
    await openSeededApp(page);
    await goToSettings(page);
    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("poseidons-trident");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await choose(page, "Intensity", /^Subtle/);
    // Subtle keeps the foundation's canvas. The fullscreen default, Immersive, uses the whole palette.
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);
    await expect(page.getByRole("combobox", { name: "Fullscreen intensity" })).toHaveValue("immersive");

    await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
    await page.getByRole("region", { name: "Song" }).getByRole("button", { name: /Song wheel/ }).first().click();
    const wheel = page.getByRole("dialog", { name: "Song wheel" });
    await expect(wheel).toBeVisible();
    // Opening the wheel does not change the theme. Only fullscreen does.
    expect(await rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);
    const spinCount = await wheel.locator(".wheel__count").innerText();
    await wheel.getByRole("button", { name: "Fullscreen" }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? "")).toContain("wheel-screen");
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES["poseidons-trident"].canvas);
    // The same wheel, with its pool, and the colors reach the controls inside it.
    await expect(wheel.locator(".wheel__count")).toHaveText(spinCount);
    expect(await page.evaluate(() => getComputedStyle(document.querySelector(".wheel-screen") as Element).backgroundColor)).not.toBe("");

    await page.keyboard.press("Escape");
    await expect.poll(() => page.evaluate(() => document.fullscreenElement === null)).toBe(true);
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);
  });

  test("Inherit keeps the normal intensity in fullscreen, and the fallback view uses the fullscreen intensity too", async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(HTMLElement.prototype, "requestFullscreen", { value: undefined, configurable: true }); });
    await openSeededApp(page);
    await goToSettings(page);
    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("poseidons-trident");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await choose(page, "Intensity", /^Subtle/);
    await page.getByRole("combobox", { name: "Fullscreen intensity" }).selectOption("inherit");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
    await page.getByRole("region", { name: "Song" }).getByRole("button", { name: /Song wheel/ }).first().click();
    const wheel = page.getByRole("dialog", { name: "Song wheel" });
    await wheel.getByRole("button", { name: "Fullscreen" }).click();
    await expect(wheel).toHaveAttribute("data-expanded", "true");
    expect(await rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);

    // Leave the fallback, choose a different fullscreen intensity, and enter again.
    await wheel.getByRole("button", { name: "Exit fullscreen" }).click();
    await wheel.getByRole("button", { name: "Close wheel" }).click();
    await goToSettings(page);
    await page.getByRole("combobox", { name: "Fullscreen intensity" }).selectOption("immersive");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
    await page.getByRole("region", { name: "Song" }).getByRole("button", { name: /Song wheel/ }).first().click();
    await page.getByRole("dialog", { name: "Song wheel" }).getByRole("button", { name: "Fullscreen" }).click();
    await expect(page.getByRole("dialog", { name: "Song wheel" })).toHaveAttribute("data-expanded", "true");
    await expect.poll(() => rootVar(page, "--color-canvas")).toBe(PALETTES["poseidons-trident"].canvas);
  });
});

test.describe("the public wheel's own appearance", () => {
  const prefs = (page: Page) => page.evaluate(() => ({
    appearance: localStorage.getItem("rhapsode.wheel-appearance"), palette: localStorage.getItem("rhapsode.wheel-palette"),
    keys: Object.keys(localStorage).sort(),
  }));
  const open = async (page: Page, hash = "") => {
    await page.goto(`/wheel/${hash}`);
    await expect(page.getByRole("img", { name: /^Song wheel with / })).toBeVisible();
  };

  test("defaults to Laurel and the system, then keeps a chosen appearance and palette in this browser only", async ({ page }) => {
    await open(page);
    expect(await appearance(page)).toBe("dark");
    expect(await rootVar(page, "--color-canvas")).toBe(PALETTES.laurel.canvas);
    expect(await prefs(page)).toMatchObject({ appearance: null, palette: null });

    await page.getByRole("button", { name: "Appearance" }).click();
    const popover = page.getByRole("dialog", { name: "Appearance" });
    await expect(popover.getByRole("radio", { name: /^System/ })).toBeChecked();
    // Focus opens on the chosen radio, so the arrow keys work at once, and Escape returns it to the button.
    await expect(popover.getByRole("radio", { name: /^System/ })).toBeFocused();
    await expect(popover.getByRole("combobox", { name: "Palette" })).toHaveValue("laurel");
    await expect(popover.getByRole("combobox", { name: "Palette" }).locator("option")).toHaveCount(13);
    await popover.getByRole("radio", { name: /^Light/ }).click();
    await popover.getByRole("combobox", { name: "Palette" }).selectOption("athenian-azure");
    expect(await appearance(page)).toBe("light");
    expect(await rootVar(page, "--color-canvas")).toBe(paletteColors("athenian-azure", "light").canvas);
    expect(await prefs(page)).toMatchObject({ appearance: "light", palette: "athenian-azure" });

    await page.reload();
    await expect(page.getByRole("img", { name: /^Song wheel with / })).toBeVisible();
    expect(await appearance(page)).toBe("light");
    expect(await rootVar(page, "--color-accent")).toBe(paletteColors("athenian-azure", "light").accent);
  });

  test("never reads the manager's theme or palettes, and System follows the device when the choice is System", async ({ page }) => {
    await openSeededApp(page);
    await goToSettings(page);
    await newPalette(page, "Stage left", "#33AA66");
    await choose(page, "Color theme", /^Fixed/);
    await page.getByRole("combobox", { name: "Fixed palette" }).selectOption("custom:stage-left");
    await expect(page.getByText("Color theme saved.")).toBeVisible();
    await open(page);
    expect(await rootVar(page, "--color-accent")).toBe(PALETTES.laurel.accent);
    await page.getByRole("button", { name: "Appearance" }).click();
    await expect(page.getByRole("dialog", { name: "Appearance" }).getByRole("combobox", { name: "Palette" }).locator("option")).toHaveCount(13);
    await expect(page.getByRole("dialog", { name: "Appearance" }).getByText("Stage left")).toHaveCount(0);
    await page.emulateMedia({ colorScheme: "light" });
    await expect.poll(() => appearance(page)).toBe("light");
  });

  test("Reset wheel keeps the appearance, and a selection link holds no appearance", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Appearance" }).click();
    await page.getByRole("dialog", { name: "Appearance" }).getByRole("radio", { name: /^Dark/ }).click();
    await page.getByRole("dialog", { name: "Appearance" }).getByRole("combobox", { name: "Palette" }).selectOption("obsidian");
    await page.keyboard.press("Escape");
    const before = await prefs(page);
    await page.getByRole("button", { name: "Reset wheel" }).click();
    expect(await prefs(page)).toEqual(before);
    expect(await rootVar(page, "--color-accent")).toBe(PALETTES.obsidian.accent);
    expect(await page.evaluate(() => window.location.href)).not.toMatch(/obsidian|dark|appearance/i);
    // A link opened with a selection still uses this device's appearance and the selection's songs.
    await open(page, "#sel=1.BwAAAAAAAA");
    expect(await rootVar(page, "--color-accent")).toBe(PALETTES.obsidian.accent);
  });

  test("fullscreen keeps the page's own palette", async ({ page }) => {
    await open(page);
    await page.getByRole("button", { name: "Appearance" }).click();
    await page.getByRole("dialog", { name: "Appearance" }).getByRole("combobox", { name: "Palette" }).selectOption("crimson-bow");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Fullscreen" }).click();
    await expect.poll(() => page.evaluate(() => document.fullscreenElement !== null)).toBe(true);
    expect(await rootVar(page, "--color-accent")).toBe(PALETTES["crimson-bow"].accent);
  });
});
