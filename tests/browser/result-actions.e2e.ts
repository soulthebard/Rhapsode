/**
 * The action in a selected wheel result's own row (Choose on the dashboard, Copy on the public wheel), the one launcher in
 * the Song workspace, and the scroll that brings a finished draw's results into view when the wheel and results are stacked.
 *
 * Time is the fake clock, as in wheel.e2e.ts, so a draw ends when the test says so. Layout is read from where elements are,
 * and no test asserts a pixel size beyond what a comparison between two boxes shows.
 */
import type { Locator, Page } from "@playwright/test";
import { clipboardAttempts, expect, expectMode, openSeededApp, savedRecord, setClipboardFailing, test } from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const dialog = (page: Page) => page.getByRole("dialog", { name: "Song wheel" });
const spinButton = (scope: Page | Locator) => scope.getByRole("button", { name: /^(Spin|Spinning…)$/ });
const pickButton = (scope: Page | Locator) => scope.getByRole("button", { name: /^(Pick 3(?!:)|Throwing…)/ });

async function settle(page: Page) {
  for (let hop = 0; hop < 4; hop += 1) {
    await page.evaluate(() => new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(0);
    }));
  }
}
const advance = async (page: Page, ms: number) => { await page.clock.runFor(ms); await settle(page); };
async function freezeClock(page: Page) {
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await settle(page);
}

/** A spin and a Pick 3 take their exact times on the fake clock. */
async function spin(page: Page, scope: Page | Locator) {
  await spinButton(scope).click();
  await settle(page);
  await advance(page, 3000);
  await expect(spinButton(scope)).toHaveText("Spin");
}
async function pick3(page: Page, scope: Page | Locator) {
  await pickButton(scope).click();
  await settle(page);
  await advance(page, 2500);
  await expect(pickButton(scope)).toHaveText("Pick 3");
}

async function openWheel(page: Page) {
  await panel(page).getByRole("button", { name: /Song wheel/ }).click();
  await expect(dialog(page)).toBeVisible();
}

/** Opens the dashboard's wheel on the fake clock, ready to draw. */
async function dashboardWheel(page: Page, size?: { width: number; height: number }) {
  await page.clock.install();
  await openSeededApp(page);
  if (size) await page.setViewportSize(size);
  await openWheel(page);
  await freezeClock(page);
  return dialog(page);
}

const checkedRow = (scope: Page | Locator) => scope.locator(".wheel-result[data-checked='true']");
const titleOf = async (row: Locator) => (await row.locator(".wheel-result__title").textContent()) ?? "";
const box = async (locator: Locator) => {
  const found = await locator.boundingBox();
  if (!found) throw new Error("The element has no box.");
  return found;
};

/** Whether the top of an element is inside what its nearest scrolling ancestor, or the window, shows. */
const topIsShown = (locator: Locator) => locator.evaluate((element) => {
  let parent = element.parentElement;
  while (parent && !(["auto", "scroll"].includes(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight)) {
    parent = parent.parentElement;
  }
  const view = parent ? parent.getBoundingClientRect() : { top: 0, bottom: innerHeight };
  const { top } = element.getBoundingClientRect();
  return top >= Math.max(view.top, 0) - 1 && top < Math.min(view.bottom, innerHeight);
});

const scrollOffset = (locator: Locator) => locator.evaluate((element) => {
  let parent = element.parentElement;
  while (parent && !(["auto", "scroll"].includes(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight)) {
    parent = parent.parentElement;
  }
  return parent ? parent.scrollTop : scrollY;
});

test.describe("Choose, in the selected result's row on the dashboard", () => {
  test("a spin selects its song, only that row has the action, nothing is committed until it is pressed, and the bottom button is gone", async ({ page }) => {
    const wheel = await dashboardWheel(page);
    const before = await savedRecord(page);
    await spin(page, wheel);

    await expect(checkedRow(wheel)).toHaveCount(1);
    const title = await titleOf(checkedRow(wheel));
    await expect(wheel.getByRole("button", { name: /^Choose / })).toHaveCount(1);
    await expect(checkedRow(wheel).getByRole("button", { name: `Choose “${title}”` })).toBeEnabled();
    // Nothing sits at the bottom of the results any more.
    await expect(wheel.locator(".wheel-results__choose")).toHaveCount(0);
    expect(await savedRecord(page)).toEqual(before);

    await checkedRow(wheel).getByRole("button", { name: `Choose “${title}”` }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(panel(page).getByText(title, { exact: true })).toBeVisible();
    await expectMode(panel(page), "Solo");
  });

  test("Pick 3 shows no action until a row is selected, and selecting alone commits nothing", async ({ page }) => {
    const wheel = await dashboardWheel(page);
    const before = await savedRecord(page);
    await pick3(page, wheel);
    await expect(wheel.getByRole("button", { name: /^Choose / })).toHaveCount(0);
    await expect(wheel.getByText("Select a result to choose it.")).toBeVisible();
    // The numbered markers and the history of the draw are untouched.
    await expect(wheel.locator(".wheel-result__number")).toHaveCount(3);

    const batch = wheel.getByRole("region", { name: "Latest: Pick 3" });
    await batch.getByRole("radio").nth(2).check();
    const title = await titleOf(checkedRow(batch));
    await expect(batch.getByRole("button", { name: `Choose “${title}”` })).toBeVisible();
    await expect(wheel.getByText("Select a result to choose it.")).toHaveCount(0);
    await expect(wheel.locator(".wheel-result__number")).toHaveCount(3);
    expect(await savedRecord(page)).toEqual(before);
  });

  test("a historical result is chosen from its own row, and the earlier selection leaves its row", async ({ page }) => {
    const wheel = await dashboardWheel(page);
    await pick3(page, wheel);
    await spin(page, wheel);
    const earlier = wheel.getByRole("region", { name: "Pick 3", exact: true });
    await earlier.getByRole("radio").nth(1).check();
    const title = await titleOf(checkedRow(earlier));
    await expect(wheel.getByRole("region", { name: "Latest: Spin" }).getByRole("button", { name: /^Choose / })).toHaveCount(0);
    await expect(earlier.getByRole("button", { name: `Choose “${title}”` })).toBeVisible();
    await expect(wheel.getByRole("button", { name: /^Choose / })).toHaveCount(1);

    await earlier.getByRole("button", { name: `Choose “${title}”` }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(panel(page).getByText(title, { exact: true })).toBeVisible();
  });

  test("a long history keeps the one action in the selected row, wherever it is, with full titles", async ({ page }) => {
    const wheel = await dashboardWheel(page);
    for (let round = 0; round < 6; round += 1) await spin(page, wheel);
    await pick3(page, wheel);
    await pick3(page, wheel);
    const rows = wheel.getByRole("radio");
    expect(await rows.count()).toBeGreaterThanOrEqual(12);
    const oldest = rows.last();
    await oldest.scrollIntoViewIfNeeded();
    await oldest.check();
    await expect(wheel.getByRole("button", { name: /^Choose / })).toHaveCount(1);
    const row = checkedRow(wheel);
    const title = await titleOf(row);
    await expect(row.getByRole("button", { name: `Choose “${title}”` })).toBeVisible();
    // The title is whole: nothing is cut off or hidden by an ellipsis.
    expect(await row.locator(".wheel-result__title").evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    // Using the keyboard on the oldest row commits it.
    await oldest.focus();
    await page.keyboard.press("Tab");
    await expect(row.getByRole("button", { name: `Choose “${title}”` })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toHaveCount(0);
    await expect(panel(page).getByText(title, { exact: true })).toBeVisible();
  });

  test("the action is beside the title where there is room and beneath it, in the same row, where there is not; the row does not move", async ({ page }) => {
    const wheel = await dashboardWheel(page);
    await pick3(page, wheel);
    const batch = wheel.getByRole("region", { name: "Latest: Pick 3" });
    const results = batch.locator(".wheel-batch__results");

    const heightBefore = (await box(results)).height;
    await batch.getByRole("radio").nth(0).check();
    const action = batch.getByRole("button", { name: /^Choose / });
    const title = batch.locator(".wheel-result[data-checked='true'] .wheel-result__title");
    const wide = { action: await box(action), title: await box(title) };
    // Beside: to the right, and on the title's line.
    expect(wide.action.x).toBeGreaterThan(wide.title.x + wide.title.width - 1);
    expect(wide.action.y).toBeLessThan(wide.title.y + wide.title.height);
    // Selecting a row, and then another, leaves the list the same height.
    expect(Math.abs((await box(results)).height - heightBefore)).toBeLessThanOrEqual(2);
    await batch.getByRole("radio").nth(1).check();
    expect(Math.abs((await box(results)).height - heightBefore)).toBeLessThanOrEqual(2);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(action).toBeVisible();
    const narrowAction = await box(batch.getByRole("button", { name: /^Choose / }));
    const narrowTitle = await box(batch.locator(".wheel-result[data-checked='true'] .wheel-result__title"));
    const narrowRow = await box(batch.locator(".wheel-result[data-checked='true']"));
    // Beneath the title, inside the row, and the title is still whole.
    expect(narrowAction.y).toBeGreaterThanOrEqual(narrowTitle.y + narrowTitle.height - 1);
    expect(narrowAction.y + narrowAction.height).toBeLessThanOrEqual(narrowRow.y + narrowRow.height + 1);
    expect(await batch.locator(".wheel-result__title").first().evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
  });

  test("the keyboard reaches the action from the arrow keys, and Enter chooses; Space on a row only selects", async ({ page }) => {
    const wheel = await dashboardWheel(page);
    const before = await savedRecord(page);
    await pick3(page, wheel);
    const batch = wheel.getByRole("region", { name: "Latest: Pick 3" });
    await batch.getByRole("radio").first().focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");
    expect(await savedRecord(page)).toEqual(before);
    const title = await titleOf(checkedRow(batch));
    await page.keyboard.press("Tab");
    await expect(batch.getByRole("button", { name: `Choose “${title}”` })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog(page)).toHaveCount(0);
    await expect(panel(page).getByText(title, { exact: true })).toBeVisible();
  });

  test("over a saved cast the warning is in the selected row, nothing is committed, and the same song is offered no action", async ({ page }) => {
    await page.clock.install();
    await openSeededApp(page);
    await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
    await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
    await panel(page).getByRole("button", { name: /^Choose “/ }).click();
    await panel(page).getByRole("button", { name: "Group" }).click();
    const field = page.getByRole("combobox", { name: "Add singer to Eurylochus", exact: true });
    await field.fill("tidewright");
    await field.press("Enter");
    await page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" }).getByRole("button", { name: "Save and copy cast" }).click();
    const committed = await savedRecord(page);

    await openWheel(page);
    const wheel = dialog(page);
    await freezeClock(page);
    await wheel.getByRole("button", { name: "Clear all" }).click();
    await wheel.getByRole("searchbox", { name: "Search filters" }).fill("monster");
    await wheel.getByRole("button", { name: "Include shown" }).click();
    await spin(page, wheel);
    await expect(checkedRow(wheel).getByText(/discards this cast/)).toBeVisible();
    await expect(checkedRow(wheel).getByRole("button", { name: "Choose “Monster”" })).toBeEnabled();
    expect(await savedRecord(page)).toEqual(committed);

    await wheel.getByRole("button", { name: /^Filters/ }).click();
    await wheel.getByRole("button", { name: "Clear all" }).click();
    await wheel.getByRole("searchbox", { name: "Search filters" }).fill("full speed");
    await wheel.getByRole("button", { name: "Include shown" }).click();
    await spin(page, wheel);
    await expect(checkedRow(wheel).getByText("Full Speed Ahead is already the selected song.")).toBeVisible();
    await expect(checkedRow(wheel).getByRole("button", { name: /^Choose / })).toBeDisabled();
    await expect(checkedRow(wheel).getByText(/discards this cast/)).toHaveCount(0);
    expect(await savedRecord(page)).toEqual(committed);
  });
});

test.describe("Copy, in the selected result's row on the public wheel", () => {
  async function publicWheel(page: Page, size?: { width: number; height: number }) {
    await page.clock.install();
    if (size) await page.setViewportSize(size);
    await page.goto("/wheel/");
    await expect(page.getByRole("img", { name: /^Song wheel with / })).toBeVisible();
    await freezeClock(page);
    return page.locator(".wheel-page");
  }

  test("selecting a result copies nothing, Copy copies the title once and says so briefly, and the row keeps its place", async ({ page }) => {
    const wheel = await publicWheel(page);
    await pick3(page, wheel);
    const batch = wheel.getByRole("region", { name: "Latest: Pick 3" });
    await expect(wheel.getByRole("button", { name: /^Copy / })).toHaveCount(0);
    await expect(wheel.getByText("Select a result to copy it.")).toBeVisible();
    await batch.getByRole("radio").nth(1).check();
    expect(await clipboardAttempts(page)).toEqual([]);

    const title = await titleOf(checkedRow(batch));
    const copy = batch.getByRole("button", { name: `Copy “${title}”` });
    const widthBefore = (await box(copy)).width;
    await copy.click();
    expect((await clipboardAttempts(page)).map(({ text }) => text)).toEqual([title]);
    // "Copied" is the button's own word for a moment, announced politely, and the button does not change size.
    const copied = batch.getByRole("button", { name: `Copied “${title}”` });
    await expect(copied).toBeVisible();
    await expect(copied).toContainText("Copied");
    await expect(checkedRow(batch).getByRole("status")).toHaveText(`Copied: ${title}`);
    expect(Math.abs((await box(copied)).width - widthBefore)).toBeLessThanOrEqual(1);
    await advance(page, 1799);
    await expect(copied).toBeVisible();
    await advance(page, 1);
    await expect(batch.getByRole("button", { name: `Copy “${title}”` })).toBeVisible();
    await expect(batch.getByRole("button", { name: /^Copied/ })).toHaveCount(0);
    expect(await clipboardAttempts(page)).toHaveLength(1);
    // The numbered markers are still in the list.
    await expect(wheel.locator(".wheel-result__number")).toHaveCount(3);
    // Nothing else is shown under the wheel: the separate Chosen section and Copy title are gone.
    await expect(page.getByRole("region", { name: "Chosen song" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Copy title" })).toHaveCount(0);
  });

  test("a historical result is copied from its own row, and a failed copy says so and keeps the row", async ({ page }) => {
    const wheel = await publicWheel(page);
    await pick3(page, wheel);
    await spin(page, wheel);
    const earlier = wheel.getByRole("region", { name: "Pick 3", exact: true });
    await earlier.getByRole("radio").nth(2).check();
    const title = await titleOf(checkedRow(earlier));
    await setClipboardFailing(page, true);
    await earlier.getByRole("button", { name: `Copy “${title}”` }).click();
    await expect(checkedRow(earlier).getByRole("alert")).toHaveText("The title could not be copied. Select it and copy it by hand.");
    await expect(earlier.getByRole("button", { name: /^Copied/ })).toHaveCount(0);
    // The title is still on screen to be copied by hand, and the history and selection are as they were.
    await expect(checkedRow(earlier).locator(".wheel-result__title")).toHaveText(title);
    await expect(wheel.getByRole("button", { name: /^Copy / })).toHaveCount(1);

    await setClipboardFailing(page, false);
    await earlier.getByRole("button", { name: `Copy “${title}”` }).click();
    await expect(earlier.getByRole("button", { name: `Copied “${title}”` })).toBeVisible();
    await expect(checkedRow(earlier).getByRole("alert")).toHaveCount(0);
    // Both presses were attempts, and the second is the one that worked.
    expect((await clipboardAttempts(page)).map(({ text }) => text)).toEqual([title, title]);
  });

  test("Copy is reached and used from the keyboard", async ({ page }) => {
    const wheel = await publicWheel(page);
    await pick3(page, wheel);
    const batch = wheel.getByRole("region", { name: "Latest: Pick 3" });
    await batch.getByRole("radio").first().focus();
    await page.keyboard.press("ArrowDown");
    const title = await titleOf(checkedRow(batch));
    await page.keyboard.press("Tab");
    await expect(batch.getByRole("button", { name: `Copy “${title}”` })).toBeFocused();
    await page.keyboard.press("Enter");
    expect((await clipboardAttempts(page)).map(({ text }) => text)).toEqual([title]);
  });
});

test.describe("one launcher in the Song workspace", () => {
  const launcher = (page: Page) => panel(page).getByRole("button", { name: /Song wheel/ });
  const cast = async (page: Page, role: string, username: string) => {
    const field = page.getByRole("combobox", { name: `Add singer to ${role}`, exact: true });
    await field.fill(username);
    await field.press("Enter");
    await page.getByRole("list", { name: `Singers in ${role}` }).getByText(username, { exact: true }).waitFor();
  };

  test("there is exactly one, never in the header, below the catalog and its Choose row, and beneath the song in Solo and Group", async ({ page }) => {
    await openSeededApp(page);
    await expect(launcher(page)).toHaveCount(1);
    await expect(panel(page).locator("header").getByRole("button", { name: /Song wheel/ })).toHaveCount(0);
    // Uncommitted: compact, below the catalog and its Choose row.
    await expect(launcher(page)).toHaveClass(/wheel-launcher--compact/);
    const confirm = await box(panel(page).getByRole("button", { name: /^Choose “/ }));
    const compact = await box(launcher(page));
    expect(compact.y).toBeGreaterThanOrEqual(confirm.y + confirm.height - 1);

    await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
    await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
    await panel(page).getByRole("button", { name: /^Choose “/ }).click();
    await expectMode(panel(page), "Solo");
    await expect(launcher(page)).toHaveCount(1);
    await expect(launcher(page)).toHaveClass(/wheel-launcher--roomy/);
    const solo = await box(launcher(page));
    const modes = await box(panel(page).getByRole("group", { name: "Performance mode" }));
    expect(solo.y).toBeGreaterThanOrEqual(modes.y + modes.height - 1);
    // It uses the room the panel has, and stays bounded and inside the panel.
    expect(solo.height).toBeGreaterThan(compact.height * 2);
    const panelBox = await box(panel(page));
    expect(solo.y + solo.height).toBeLessThanOrEqual(panelBox.y + panelBox.height + 1);
    expect(solo.height).toBeLessThanOrEqual(22 * 16 + 2);
    const mini = await box(launcher(page).locator(".mini-wheel"));
    expect(mini.width).toBeLessThanOrEqual(10 * 16 + 1);
    expect(Math.abs(mini.width - mini.height)).toBeLessThanOrEqual(1);

    await panel(page).getByRole("button", { name: "Group" }).click();
    await cast(page, "Eurylochus", "tidewright");
    await cast(page, "Soldiers", "quill_ember");
    await page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" }).getByRole("button", { name: "Save and copy cast" }).click();
    await expectMode(panel(page), "Group");
    await expect(launcher(page)).toHaveCount(1);
    await expect(launcher(page)).toHaveClass(/wheel-launcher--roomy/);
    const summary = await box(panel(page).getByRole("list", { name: "Cast" }).or(panel(page).locator(".cast-summary")));
    const group = await box(launcher(page));
    expect(group.y).toBeGreaterThanOrEqual(summary.y + summary.height - 1);
    // The cast is not compressed by it: every role still shows its row.
    await expect(panel(page).locator(".cast-summary > div")).toHaveCount(4);
    expect(group.y + group.height).toBeLessThanOrEqual(panelBox.y + panelBox.height + 1);

    // Editing the song: compact again, below the catalog and its Choose row, and the cast stays saved.
    await panel(page).getByRole("button", { name: "Change song" }).click();
    await expect(launcher(page)).toHaveCount(1);
    await expect(launcher(page)).toHaveClass(/wheel-launcher--compact/);
    const edit = await box(launcher(page));
    const confirmEdit = await box(panel(page).getByRole("button", { name: /^Choose “/ }));
    expect(edit.y).toBeGreaterThanOrEqual(confirmEdit.y + confirmEdit.height - 1);
    expect(edit.height).toBeLessThanOrEqual(compact.height + 2);
    // The cast is still saved while the song is being changed.
    await panel(page).getByRole("button", { name: "Cancel changing song" }).click();
    await expectMode(panel(page), "Group");
  });

  test("it is only an entry point: opening it changes nothing saved, draws nothing, and focus returns to it", async ({ page }) => {
    await openSeededApp(page);
    const before = await savedRecord(page);
    await launcher(page).click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByRole("img", { name: /^Song wheel with / })).toBeVisible();
    await expect(panel(page).getByRole("img", { name: /^Song wheel with / })).toHaveCount(0);
    await expect(launcher(page)).toHaveAttribute("aria-haspopup", "dialog");
    expect(await savedRecord(page)).toEqual(before);
    await dialog(page).getByRole("button", { name: "Close wheel" }).click();
    await expect(launcher(page)).toBeFocused();
  });

  for (const [label, width, height] of [["a constrained height", 1280, 560], ["a stacked window", 700, 800], ["a phone", 390, 844]] as const) {
    test(`on ${label} it is a compact, reachable bar in every state, and the catalog keeps its room`, async ({ page }) => {
      await openSeededApp(page);
      await page.setViewportSize({ width, height });
      // A narrow window can start with the panel collapsed. Open it, which is the manager's own choice.
      const show = page.getByRole("button", { name: "Show song panel" });
      if (await show.count()) await show.click();
      await expect(launcher(page)).toBeVisible();
      await launcher(page).scrollIntoViewIfNeeded();
      const browsing = await box(launcher(page));
      const confirm = await box(panel(page).getByRole("button", { name: /^Choose “/ }));
      expect(browsing.y).toBeGreaterThanOrEqual(confirm.y + confirm.height - 1);
      const list = await box(panel(page).getByRole("grid", { name: "Songs" }));
      expect(list.height).toBeGreaterThanOrEqual(100);

      await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
      await panel(page).getByRole("row", { name: /Full Speed Ahead/ }).getByRole("gridcell").first().click();
      await panel(page).getByRole("button", { name: /^Choose “/ }).click();
      await expectMode(panel(page), "Solo");
      await expect(launcher(page)).toHaveCount(1);
      await launcher(page).scrollIntoViewIfNeeded();
      await expect(launcher(page)).toBeVisible();
      // Where the room is limited the bar stays a bar: no taller than a button row and a half.
      expect((await box(launcher(page))).height).toBeLessThanOrEqual(browsing.height * 1.5 + 2);

      await panel(page).getByRole("button", { name: "Change song" }).click();
      await launcher(page).scrollIntoViewIfNeeded();
      await expect(launcher(page)).toBeVisible();
      await launcher(page).click();
      await expect(dialog(page)).toBeVisible();
    });
  }
});

test.describe("the results come into view when the wheel and results are stacked", () => {
  const STACKED = { width: 700, height: 700 };

  test("a spin scrolls to the latest batch at once under reduced motion, and takes nothing: no focus, no commit, no copy", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const wheel = await dashboardWheel(page, STACKED);
    const before = await savedRecord(page);
    await spinButton(wheel).focus();
    const heading = wheel.getByRole("button", { name: /^Results/ });
    await expect(heading).toHaveAttribute("aria-expanded", "false");

    await spinButton(wheel).click();
    await settle(page);
    await advance(page, 2999);
    expect(await scrollOffset(wheel.locator(".wheel__side"))).toBe(0);
    await advance(page, 1);
    // Results opened by themselves, and the batch is shown straight away: reduced motion does not animate it.
    await expect(heading).toHaveAttribute("aria-expanded", "true");
    const latest = wheel.getByRole("region", { name: "Latest: Spin" });
    await expect(latest).toBeVisible();
    await advance(page, 50);
    expect(await topIsShown(latest)).toBe(true);
    expect(await scrollOffset(latest)).toBeGreaterThan(0);
    // Focus stayed where it was, and nothing was chosen, committed or copied.
    // Focus was not moved into the results: it is not on a result, its action, or the Results heading.
    expect(await page.evaluate(() => Boolean(document.activeElement?.closest(".wheel-results, .wheel-region__heading")))).toBe(false);
    expect(await savedRecord(page)).toEqual(before);
    expect(await clipboardAttempts(page)).toEqual([]);
  });

  test("with full motion it scrolls smoothly, and the latest batch, not the history or the bottom, is aligned", async ({ page }) => {
    const wheel = await dashboardWheel(page, STACKED);
    await spin(page, wheel);
    await spin(page, wheel);
    await pick3(page, wheel);
    const latest = wheel.getByRole("region", { name: "Latest: Pick 3" });
    // Smooth scrolling runs on the browser's own clock, so wait for it to settle. The batch's top is then at the top of what
    // shows, or the scroll has reached the end of the content, which is as far as it can go.
    const placement = () => latest.evaluate((element) => {
      let parent = element.parentElement;
      while (parent && !(["auto", "scroll"].includes(getComputedStyle(parent).overflowY) && parent.scrollHeight > parent.clientHeight)) parent = parent.parentElement;
      const top = element.getBoundingClientRect().top - (parent ? parent.getBoundingClientRect().top : 0);
      const atEnd = parent ? parent.scrollTop + parent.clientHeight >= parent.scrollHeight - 1 : false;
      return { top, atEnd, scrolled: (parent ? parent.scrollTop : scrollY) > 0 };
    });
    await expect.poll(async () => { const { top, atEnd } = await placement(); return top <= 24 || atEnd; }, { timeout: 8000 }).toBe(true);
    const settled = await placement();
    expect(settled.scrolled).toBe(true);
    expect(settled.top).toBeGreaterThanOrEqual(-1);
    await expect(wheel.getByRole("heading", { name: "Earlier results" })).toBeAttached();
  });

  test("Pick 3 waits for the whole sequence, and Results is opened first when Filters was open", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const wheel = await dashboardWheel(page, STACKED);
    await expect(wheel.getByRole("button", { name: /^Filters/ })).toHaveAttribute("aria-expanded", "true");
    await pickButton(wheel).click();
    await settle(page);
    // Every dart has landed, and the sequence has not finished.
    await advance(page, 1400);
    await expect(wheel.getByRole("region", { name: "Latest: Pick 3" }).getByRole("radio")).toHaveCount(3);
    await expect(pickButton(wheel)).toHaveText("Throwing…");
    expect(await scrollOffset(wheel.locator(".wheel__side"))).toBe(0);
    await advance(page, 250);
    await expect(pickButton(wheel)).toHaveText("Pick 3");
    const latest = wheel.getByRole("region", { name: "Latest: Pick 3" });
    await expect(wheel.getByRole("button", { name: /^Results/ })).toHaveAttribute("aria-expanded", "true");
    await advance(page, 50);
    expect(await topIsShown(latest)).toBe(true);
    expect(await scrollOffset(latest)).toBeGreaterThan(0);
    await expect(wheel.getByRole("radio", { checked: true })).toHaveCount(0);
  });

  test("it does not scroll when the latest results are already visible, or when the results are beside the wheel", async ({ page }) => {
    // Tall and stacked: the results are on screen as soon as they are drawn.
    const tall = await dashboardWheel(page, { width: 700, height: 1500 });
    await spin(page, tall);
    await advance(page, 50);
    expect(await scrollOffset(tall.getByRole("region", { name: "Latest: Spin" }))).toBe(0);
  });

  test("beside the wheel there is nothing to scroll to", async ({ page }) => {
    const wheel = await dashboardWheel(page, { width: 1280, height: 800 });
    await spin(page, wheel);
    await advance(page, 50);
    expect(await scrollOffset(wheel.getByRole("region", { name: "Latest: Spin" }))).toBe(0);
  });

  test("text enlarged until the layout stacks scrolls the same way, because the layout is what is read", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await openSeededApp(page);
    await page.setViewportSize({ width: 1100, height: 700 });
    await page.addStyleTag({ content: "html { font-size: 200%; }" });
    await openWheel(page);
    await freezeClock(page);
    const wheel = dialog(page);
    await spin(page, wheel);
    await advance(page, 50);
    const latest = wheel.getByRole("region", { name: "Latest: Spin" });
    expect(await topIsShown(latest)).toBe(true);
  });

  test("closing the wheel before the sequence ends cancels the scroll, and nothing breaks or is saved", async ({ page }) => {
    const wheel = await dashboardWheel(page, STACKED);
    const before = await savedRecord(page);
    await pickButton(wheel).click();
    await settle(page);
    await advance(page, 1500);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await advance(page, 3000);
    await openWheel(page);
    await expect(dialog(page).getByText("No results yet.", { exact: false })).toBeAttached();
    expect(await savedRecord(page)).toEqual(before);
  });

  test("the public wheel scrolls the page to the latest batch for a spin and for Pick 3", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.clock.install();
    await page.setViewportSize(STACKED);
    await page.goto("/wheel/");
    await expect(page.getByRole("img", { name: /^Song wheel with / })).toBeVisible();
    await freezeClock(page);
    const wheel = page.locator(".wheel-page");

    await spin(page, wheel);
    await advance(page, 50);
    const spun = wheel.getByRole("region", { name: "Latest: Spin" });
    expect(await topIsShown(spun)).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);

    await page.evaluate(() => scrollTo(0, 0));
    await pickButton(wheel).click();
    await settle(page);
    await advance(page, 1400);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    await advance(page, 250);
    await advance(page, 50);
    expect(await topIsShown(wheel.getByRole("region", { name: "Latest: Pick 3" }))).toBe(true);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
    expect(await clipboardAttempts(page)).toEqual([]);
  });
});

test.describe("Choose, in the highlighted song's row in the Song browser", () => {
  const search = (page: Page) => panel(page).getByRole("combobox", { name: "Search songs" });
  const current = (page: Page) => panel(page).locator('[role="row"][data-current="true"]');
  const chooseButton = (scope: Page | Locator) => scope.getByRole("button", { name: /^Choose “/ });
  const documentStyle = (page: Page) => page.evaluate(() => document.documentElement.getAttribute("style") ?? "");

  test("Choose is beside the highlighted song only; highlighting, arrowing and searching commit nothing and leave the theme alone", async ({ page }) => {
    await openSeededApp(page);
    const before = await savedRecord(page);
    const style = await documentStyle(page);
    await expect(panel(page).getByRole("button", { name: "Confirm song" })).toHaveCount(0);
    await expect(chooseButton(panel(page))).toHaveCount(1);
    await expect(current(page).getByRole("button", { name: "Choose “The Horse and the Infant”" })).toBeVisible();

    await search(page).focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await expect(current(page).getByRole("button", { name: "Choose “Full Speed Ahead”" })).toBeVisible();
    await expect(chooseButton(panel(page))).toHaveCount(1);
    await panel(page).getByRole("row", { name: /Open Arms/ }).getByRole("gridcell").first().click();
    await expect(current(page).getByRole("button", { name: "Choose “Open Arms”" })).toBeVisible();
    await search(page).fill("monster");
    await expect(current(page).getByRole("button", { name: "Choose “Monster”" })).toBeVisible();
    expect(await savedRecord(page)).toEqual(before);
    expect(await documentStyle(page)).toBe(style);
    await expectMode(panel(page), "Unspecified");

    await current(page).getByRole("button", { name: "Choose “Monster”" }).click();
    await expect(panel(page).getByText("Monster", { exact: true })).toBeVisible();
    await expectMode(panel(page), "Solo");
  });

  test("the results are a grid, not a listbox: the button sits in a row, nothing claims to be an option, and focus stays in the search", async ({ page }) => {
    await openSeededApp(page);
    const grid = panel(page).getByRole("grid", { name: "Songs" });
    // No part of the browser is a listbox or an option, so no button is inside one.
    await expect(panel(page).getByRole("listbox")).toHaveCount(0);
    await expect(panel(page).getByRole("option")).toHaveCount(0);
    await expect(panel(page).locator('[role="listbox"] button, [role="option"] button')).toHaveCount(0);
    // The search field names what it controls and says what kind of popup that is.
    await expect(search(page)).toHaveAttribute("aria-haspopup", "grid");
    await expect(search(page)).toHaveAttribute("aria-controls", (await grid.getAttribute("id")) as string);
    // Rows are numbered, and the grid says how many there are.
    const rows = grid.getByRole("row");
    const count = await rows.count();
    expect(count).toBeGreaterThan(10);
    await expect(grid).toHaveAttribute("aria-rowcount", String(count));
    await expect(rows.nth(0)).toHaveAttribute("aria-rowindex", "1");
    await expect(rows.nth(count - 1)).toHaveAttribute("aria-rowindex", String(count));
    // The highlighted row is the active descendant and the one selected row, and holds the only button. Its name is the song.
    await expect(rows.nth(0)).toHaveAccessibleName("The Horse and the Infant, Troy Saga · track 1");
    await expect(rows.nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(search(page)).toHaveAttribute("aria-activedescendant", (await rows.nth(0).getAttribute("id")) as string);
    await expect(grid.locator('[aria-selected="true"]')).toHaveCount(1);
    await expect(grid.getByRole("button")).toHaveCount(1);
    await expect(rows.nth(0).getByRole("button")).toHaveCount(1);
    // Arrowing moves all three together, with focus still in the search field.
    await search(page).focus();
    await page.keyboard.press("ArrowDown");
    await expect(rows.nth(1)).toHaveAttribute("aria-selected", "true");
    await expect(rows.nth(0)).toHaveAttribute("aria-selected", "false");
    await expect(search(page)).toHaveAttribute("aria-activedescendant", (await rows.nth(1).getAttribute("id")) as string);
    await expect(rows.nth(1).getByRole("button", { name: "Choose “Just a Man”" })).toBeVisible();
    await expect(rows.nth(0).getByRole("button")).toHaveCount(0);
    await expect(search(page)).toBeFocused();
    // A search with no matches leaves a row that says so, so the grid is never empty.
    await search(page).fill("zzzz-no-such-song");
    await expect(grid.getByRole("row")).toHaveCount(1);
    await expect(grid).toContainText("No songs match.");
    await expect(grid.getByRole("button")).toHaveCount(0);
  });

  test("a note on the highlighted row, such as already being the selected song, describes that row", async ({ page }) => {
    await openSeededApp(page);
    await search(page).fill("full speed");
    await chooseButton(panel(page)).click();
    await panel(page).getByRole("button", { name: "Change song" }).click();
    await search(page).fill("full speed");
    const row = panel(page).getByRole("row", { name: /^Full Speed Ahead/ });
    await expect(row).toHaveAccessibleDescription(/Full Speed Ahead is already the selected song\./);
    await expect(row.getByRole("button", { name: "Choose “Full Speed Ahead”" })).toBeDisabled();
  });

  test("a song is chosen from the keyboard: Enter marks it, Enter chooses it, and Tab reaches the button in its row", async ({ page }) => {
    await openSeededApp(page);
    const before = await savedRecord(page);
    await search(page).fill("odysseus");
    // Search relevance is unchanged: the song of that name leads, and it holds the highlight and Choose.
    await expect(panel(page).getByRole("row").first()).toContainText("Odysseus");
    await expect(current(page)).toContainText("Odysseus");
    await search(page).press("Enter");
    await expect(panel(page).locator('[role="row"][data-candidate="true"]')).toHaveCount(1);
    expect(await savedRecord(page)).toEqual(before);
    // Tab leaves the search for the source button, and then reaches Choose in the highlighted row.
    await page.keyboard.press("Tab");
    await expect(panel(page).getByRole("button", { name: /^Song source/ })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(chooseButton(panel(page))).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(panel(page).getByRole("button", { name: "Change song" })).toBeVisible();
    await expectMode(panel(page), "Solo");
    expect(await savedRecord(page)).not.toEqual(before);

    await panel(page).getByRole("button", { name: "Change song" }).click();
    await search(page).fill("monster");
    await search(page).press("Enter");
    await search(page).press("Enter");
    await expect(panel(page).getByText("Monster", { exact: true })).toBeVisible();
  });

  test("changing a committed song: the warning is in the row, nothing changes until Choose, and the same song cannot be chosen again", async ({ page }) => {
    await openSeededApp(page);
    await search(page).fill("full speed");
    await chooseButton(panel(page)).click();
    await panel(page).getByRole("button", { name: "Group" }).click();
    const field = page.getByRole("combobox", { name: "Add singer to Eurylochus", exact: true });
    await field.fill("tidewright");
    await field.press("Enter");
    await page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" }).getByRole("button", { name: "Save and copy cast" }).click();
    await expectMode(panel(page), "Group");
    const committed = await savedRecord(page);

    await panel(page).getByRole("button", { name: "Change song" }).click();
    // The committed song is highlighted first, so there is nothing to choose and no warning for it.
    await search(page).fill("full speed");
    await expect(current(page).getByText("Full Speed Ahead is already the selected song.")).toBeVisible();
    await expect(chooseButton(current(page))).toBeDisabled();
    await expect(panel(page).getByText(/discards this cast/)).toHaveCount(0);

    await search(page).fill("monster");
    await expect(current(page).getByText(/Choosing a different song discards this cast/)).toBeVisible();
    await expect(chooseButton(current(page))).toBeEnabled();
    expect(await savedRecord(page)).toEqual(committed);

    await chooseButton(current(page)).click();
    await expectMode(panel(page), "Solo");
    await expect(panel(page).getByText("Monster", { exact: true })).toBeVisible();
    // Cancel keeps the song, as it did.
  });

  test("on a narrow list the button wraps beneath the title, in the same row, and the title is whole", async ({ page }) => {
    await openSeededApp(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(chooseButton(panel(page))).toBeVisible();
    const row = await box(current(page));
    const title = await box(current(page).locator(".picker__title"));
    const action = await box(chooseButton(panel(page)));
    expect(action.y).toBeGreaterThanOrEqual(title.y + title.height - 1);
    expect(action.y + action.height).toBeLessThanOrEqual(row.y + row.height + 1);
    // Every title is whole.
    expect(await panel(page).locator(".picker__title").evaluateAll((titles) => titles.every((element) => element.scrollWidth <= element.clientWidth + 1))).toBe(true);
    // On a wide panel it sits on the title's line.
    await page.setViewportSize({ width: 1280, height: 800 });
    const wideTitle = await box(current(page).locator(".picker__title"));
    const wideAction = await box(chooseButton(panel(page)));
    expect(wideAction.x).toBeGreaterThan(wideTitle.x + wideTitle.width - 1);
    expect(wideAction.y).toBeLessThan(wideTitle.y + wideTitle.height + 2);
  });

  test("the list keeps scrolling and the filters narrow it, with Choose following the highlight", async ({ page }) => {
    await openSeededApp(page);
    await search(page).focus();
    for (let step = 0; step < 14; step += 1) await page.keyboard.press("ArrowDown");
    const row = current(page);
    const button = chooseButton(row);
    await expect(button).toBeVisible();
    const list = await box(panel(page).getByRole("grid", { name: "Songs" }));
    const shown = await box(button);
    expect(shown.y).toBeGreaterThanOrEqual(list.y - 1);
    expect(shown.y + shown.height).toBeLessThanOrEqual(list.y + list.height + 1);
    await panel(page).getByRole("button", { name: /^Song source/ }).click();
    await page.getByRole("menuitem", { name: /Troy Saga/ }).click();
    await expect(panel(page).getByRole("row")).toHaveCount(5);
    await expect(chooseButton(current(page))).toHaveCount(1);
  });
});
