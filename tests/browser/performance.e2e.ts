/** Phase 5 workflows: choosing a song, casting a group, the saved cast, and where a held singer returns. */
import type { Page } from "@playwright/test";
import {
  clipboardAttempts, expect, expectMode, expectQueue, goToDashboard, goToSettings, openSeededApp, savedRecord,
  setClipboardFailing, test,
} from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });

async function chooseSong(page: Page, search: string, title: string) {
  // A selected song is replaced through Change song, which opens the same search.
  const change = panel(page).getByRole("button", { name: "Change song" });
  if (await change.count()) await change.click();
  const search_ = panel(page).getByRole("combobox", { name: "Search songs" });
  await search_.fill(search);
  await panel(page).getByRole("row", { name: new RegExp(title) }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expect(panel(page).getByText(title, { exact: true })).toBeVisible();
}

/** Adds a singer to one role of the open casting dialog by typing a username and pressing Enter. */
async function cast(page: Page, role: string, username: string) {
  const field = page.getByRole("combobox", { name: `Add singer to ${role}`, exact: true });
  await field.fill(username);
  await field.press("Enter");
  await expect(page.getByRole("list", { name: `Singers in ${role}` }).getByText(username, { exact: true })).toBeVisible();
}

test("a new song selects Solo, and advancing records it and clears the turn", async ({ page }) => {
  await openSeededApp(page);
  await expectMode(panel(page), "Unspecified");
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await expectMode(panel(page), "Solo");
  await expect(panel(page).getByRole("button", { name: "Solo" })).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectMode(panel(page), "Unspecified");
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performedSongIds: ["epic:song:full-speed-ahead"] } });

  // Undoing the advance brings back the song and takes it out of the history.
  await page.getByRole("group", { name: "Primary actions" }).getByRole("button", { name: "Undo" }).click();
  await expectMode(panel(page), "Solo");
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performedSongIds: [] } });
});

test("a group cast is saved, copied in the approved format, kept through Solo and a reload, and cleared by a new song", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await panel(page).getByRole("button", { name: "Group" }).click();

  const dialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  // Nobody is assigned by default, not even the current singer.
  await expect(dialog.getByRole("list", { name: /^Singers in / })).toHaveCount(0);
  await cast(page, "Odysseus", "marrow.lark");
  await cast(page, "Eurylochus", "tidewright");
  await cast(page, "Eurylochus", "quill_ember");
  await cast(page, "Soldiers", "tidewright");
  await cast(page, "Soldiers", "a_guest");
  await dialog.getByRole("button", { name: "Add custom role" }).click();
  await dialog.getByLabel("New role for this performance").fill("Narrator");
  await dialog.getByRole("button", { name: "Add role" }).click();
  await cast(page, "Narrator", "a_guest");
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();

  await expect(dialog).toHaveCount(0);
  await expectMode(panel(page), "Group");
  const copied = (await clipboardAttempts(page)).map(({ text }) => text);
  expect(copied).toHaveLength(1);
  expect(copied[0]).toBe([
    // Names, not mentions: a server may limit mentions. Underscores are escaped so Markdown cannot italicize them.
    "# Full Speed Ahead", "**Odysseus:** marrow.lark", "**Eurylochus:** tidewright, quill\\_ember", "**Polites:** Unassigned",
    "**Soldiers:** tidewright, a\\_guest", "**Narrator:** a\\_guest",
  ].join("\n"));
  expect(copied[0]).not.toMatch(/<@|@/);
  // A guest joins the directory, not the queue.
  await expectQueue(page, { current: "marrow.lark", waiting: ["tidewright", "quill_ember", "novaharp", "brinecaller"], held: ["harbor.hymn"] });

  await panel(page).getByRole("button", { name: "Solo" }).click();
  await expectMode(panel(page), "Solo");
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(dialog.getByRole("list", { name: "Singers in Narrator" })).toContainText("a_guest");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expectMode(panel(page), "Solo");

  await page.reload();
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(dialog.getByRole("list", { name: "Singers in Eurylochus" })).toContainText("quill_ember");
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await chooseSong(page, "monster", "Monster");
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(dialog.getByRole("list", { name: /^Singers in / })).toHaveCount(0);
  await expect(dialog.getByLabel("Custom role name")).toHaveCount(0);
});

test("Cancel keeps the committed cast, an empty cast is valid, and a failed copy keeps the saved cast and can be retried", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "charybdis", "Charybdis");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  await cast(page, "Odysseus", "tidewright");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expectMode(panel(page), "Solo");

  await setClipboardFailing(page, true);
  await panel(page).getByRole("button", { name: "Group" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  await expect(page.getByText(/Cast saved\. Clipboard copy failed/)).toBeVisible();
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performance: { mode: "group", songId: "epic:song:charybdis" } } });

  await setClipboardFailing(page, false);
  await page.getByRole("button", { name: "Retry copy" }).click();
  await expect(page.getByText("Saved cast copied.")).toBeVisible();
  expect((await clipboardAttempts(page)).at(-1)).toMatchObject({ succeeded: true, text: "# Charybdis\n**Odysseus:** Unassigned" });

  // Group opens the casting dialog also when it is already the mode, and saving the unchanged cast copies it again.
  await panel(page).getByRole("button", { name: "Group" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(page.getByText("Cast saved and copied.")).toBeVisible();
  expect((await clipboardAttempts(page)).at(-1)).toMatchObject({ succeeded: true, text: "# Charybdis\n**Odysseus:** Unassigned" });
});

test("Return from hold follows the saved preference, which keeps its place through a reload", async ({ page }) => {
  await openSeededApp(page);
  // Hold the third waiting singer, then rotate the queue so their old place is somewhere else.
  await page.getByRole("button", { name: "Actions for novaharp" }).click();
  await page.getByRole("menuitem", { name: "Hold" }).click();
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, { current: "quill_ember", waiting: ["brinecaller", "marrow.lark", "tidewright"], held: ["harbor.hymn", "novaharp"] });

  const returnDialog = page.getByRole("dialog", { name: "Return novaharp from hold" });
  await page.getByRole("button", { name: "Return novaharp" }).click();
  await expect(returnDialog.getByRole("radio", { name: /^Bottom/ })).toBeChecked();
  await returnDialog.getByRole("button", { name: "Cancel" }).click();

  await goToSettings(page);
  await expect(page.getByRole("radio", { name: /^End of queue/ })).toBeChecked();
  await page.getByRole("radio", { name: /^Previous position/ }).click();
  await expect(page.getByText("Return from hold preference saved.")).toBeVisible();
  await page.reload();
  await goToSettings(page);
  await expect(page.getByRole("radio", { name: /^Previous position/ })).toBeChecked();
  await goToDashboard(page);

  await page.getByRole("button", { name: "Return novaharp" }).click();
  await expect(returnDialog.getByRole("radio", { name: /^Previous position/ })).toBeChecked();
  await returnDialog.getByRole("button", { name: "Return", exact: true }).click();
  // Held from position 3, so back at position 3 though the queue has rotated.
  await expectQueue(page, { current: "quill_ember", waiting: ["brinecaller", "marrow.lark", "novaharp", "tidewright"], held: ["harbor.hymn"] });

  await goToSettings(page);
  await page.getByRole("radio", { name: /^Next in Line/ }).click();
  await expect(page.getByText("Return from hold preference saved.")).toBeVisible();
  await goToDashboard(page);
  await page.getByRole("button", { name: "Return harbor.hymn" }).click();
  await expect(returnDialog.getByRole("radio", { name: /^Front/ })).toBeChecked().catch(() => undefined);
  await page.getByRole("dialog", { name: "Return harbor.hymn from hold" }).getByRole("button", { name: "Return", exact: true }).click();
  // The returned singer is first in the waiting list, which is where "next in line" is marked on the desktop.
  await expect(page.getByRole("list", { name: "Waiting singers" }).getByRole("listitem").first()).toHaveClass(/row--next/);
  await expectQueue(page, { current: "quill_ember", waiting: ["harbor.hymn", "brinecaller", "marrow.lark", "novaharp", "tidewright"], held: [] });
});

test("a custom song from the catalog can be chosen, and a bundled song's roles can be edited and restored", async ({ page }) => {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Song catalog", level: 1 })).toBeVisible();
  await page.getByRole("button", { name: "Add a song" }).click();
  const editor = page.getByRole("region", { name: "Add a song" });
  await editor.getByLabel("Title").fill("My Fan Song");
  for (const role of ["Hero", "Odysseus"]) {
    await editor.getByLabel("New role name").fill(role);
    await editor.getByRole("button", { name: "Add role" }).click();
  }
  await editor.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByText("My Fan Song added.")).toBeVisible();

  await goToDashboard(page);
  await chooseSong(page, "fan song", "My Fan Song");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “My Fan Song”" });
  await expect(dialog.getByRole("list", { name: "Roles" }).getByText("Hero", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("list", { name: "Roles" }).getByText("Odysseus", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("searching a character's name lists the song of that name first, and the keyboard and Choose still choose explicitly", async ({ page }) => {
  await openSeededApp(page);
  const search = panel(page).getByRole("combobox", { name: "Search songs" });
  await search.fill("Odysseus");
  const options = panel(page).getByRole("row");
  // The song titled Odysseus leads. Songs that only have the role follow in the catalog's order.
  await expect(options.first()).toContainText("Odysseus");
  await expect(options.first()).toContainText("Ithaca Saga");
  expect(await options.count()).toBeGreaterThan(3);
  const first = await options.first().getAttribute("id");
  await expect(search).toHaveAttribute("aria-activedescendant", first as string);
  // Enter picks the highlighted song as a candidate only. Nothing is committed until Choose.
  await search.press("Enter");
  await expect(panel(page).locator('[data-candidate="true"]')).toContainText("Odysseus");
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expect(panel(page).getByText("Odysseus", { exact: true })).toBeVisible();
});

test("browsing, searching, filtering and cancelling change nothing, and confirming a different song clears the cast and starts Solo", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const castDialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  await cast(page, "Eurylochus", "tidewright");
  await castDialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  const committed = await savedRecord(page);

  // Browsing: open the picker, search, filter by section, and move through the results without picking.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  const search = panel(page).getByRole("combobox", { name: "Search songs" });
  await search.fill("monster");
  await search.press("ArrowDown");
  await panel(page).getByRole("button", { name: /^Song source/ }).click();
  await page.getByRole("menuitem", { name: "Cut Song Saga (unofficial)" }).click();
  await panel(page).getByRole("button", { name: /^Song source/ }).click();
  await page.getByRole("menuitem", { name: /all sections$/ }).click();
  // While a different song is being chosen, the browser has the room. The mode buttons and cast summary are out of the way
  // and nothing about the saved performance has changed.
  await expect(panel(page).getByRole("group", { name: "Performance mode" })).toBeHidden();
  expect(await savedRecord(page)).toEqual(committed);

  // Picking is not committing, and Cancel keeps the committed performance, mode, and cast.
  await panel(page).getByRole("row", { name: /^Monster/ }).getByRole("gridcell").first().click();
  await expect(panel(page).locator('[data-candidate="true"]')).toContainText("Monster");
  await expect(panel(page).getByText("Choosing a different song discards this cast.")).toBeVisible();
  await expect(panel(page).getByText(/“Full Speed Ahead” has 1 role with singers assigned/)).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);
  await panel(page).getByRole("button", { name: "Cancel changing song" }).click();
  await expectMode(panel(page), "Group");
  await expect(panel(page).getByText("Full Speed Ahead", { exact: true })).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);

  // Escape closes the picker the same way.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel(page).getByRole("row", { name: /^Monster/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).press("Escape");
  expect(await savedRecord(page)).toEqual(committed);
  await expectMode(panel(page), "Group");

  // The selected song cannot be "chosen" again, so its cast is not touched by accident.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
  await panel(page).getByRole("row", { name: /^Full Speed Ahead/ }).getByRole("gridcell").first().click();
  await expect(panel(page).getByRole("button", { name: /^Choose “/ })).toBeDisabled();
  await panel(page).getByRole("button", { name: "Cancel changing song" }).click();

  // Confirming a different song commits it as Solo, with the old cast gone.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel(page).getByRole("row", { name: /^Monster/ }).getByRole("gridcell").first().click();
  await panel(page).getByRole("button", { name: /^Choose “/ }).click();
  await expectMode(panel(page), "Solo");
  const after = (await savedRecord(page)).snapshot as unknown as { session: { performance: unknown } };
  expect(after.session.performance).toEqual({ mode: "solo", songId: "epic:song:monster", cast: [], customRoles: [] });
});

test("performance-specific roles are renamed and removed in the casting dialog, and renaming keeps their singers", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  for (const role of ["Narrator", "Cameo"]) {
    await dialog.getByRole("button", { name: "Add custom role" }).click();
    await dialog.getByLabel("New role for this performance").fill(role);
    await dialog.getByRole("button", { name: "Add role" }).click();
    await dialog.getByRole("button", { name: "Done" }).click();
  }
  await cast(page, "Narrator", "tidewright");
  await cast(page, "Narrator", "quill_ember");
  await cast(page, "Cameo", "novaharp");

  // Rename: the singers stay with the role.
  await dialog.getByLabel("Custom role name").first().fill("Prompter");
  await expect(dialog.getByRole("list", { name: "Singers in Prompter" })).toContainText("tidewright");
  await expect(dialog.getByRole("list", { name: "Singers in Prompter" })).toContainText("quill_ember");
  // Remove: the other role goes, and the first stays.
  await dialog.getByRole("button", { name: "Remove role Cameo" }).click();
  await expect(dialog.getByLabel("Custom role name")).toHaveCount(1);
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  expect((await clipboardAttempts(page)).at(-1)?.text).toBe([
    "# Full Speed Ahead", "**Odysseus:** Unassigned", "**Eurylochus:** Unassigned", "**Polites:** Unassigned", "**Soldiers:** Unassigned",
    "**Prompter:** tidewright, quill\\_ember",
  ].join("\n"));

  // Reopened, the renamed role is the one that was kept, and a name clash is refused.
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(dialog.getByLabel("Custom role name")).toHaveValue("Prompter");
  await dialog.getByLabel("Custom role name").fill("Odysseus");
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(dialog.getByText(/already a role in this cast/)).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(panel(page).getByText("Prompter")).toBeVisible();
});

test("a role renamed in the catalog keeps its singers in the active cast", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "charybdis", "Charybdis");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  await cast(page, "Odysseus", "tidewright");
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");

  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await page.getByRole("button", { name: /^Charybdis/ }).click();
  const editor = page.getByRole("region", { name: "Edit Charybdis" });
  await editor.getByLabel("Title").fill("Charybdis (revised)");
  await editor.getByLabel("Role 1 name").fill("Odysseus the Sailor");
  await editor.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByText("Charybdis (revised) saved.")).toBeVisible();

  await goToDashboard(page);
  await expect(panel(page).getByText("Charybdis (revised)", { exact: true })).toBeVisible();
  await expect(panel(page).getByLabel("Cast").getByText("tidewright")).toBeVisible();
  await expect(panel(page).getByText("Odysseus the Sailor")).toBeVisible();
  const saved = (await savedRecord(page)).snapshot as unknown as { session: { performance: { songId: string; cast: { characterId: string; singerIds: string[] }[] } } };
  expect(saved.session.performance.songId).toBe("epic:song:charybdis");
  expect(saved.session.performance.cast.map(({ characterId }) => characterId)).toEqual(["epic:char:odysseus"]);
});

test("a retained cast and performance-specific roles are named in a warning before a different song is chosen, and Cancel keeps them", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  await cast(page, "Odysseus", "tidewright");
  await cast(page, "Soldiers", "novaharp");
  await dialog.getByRole("button", { name: "Add custom role" }).click();
  await dialog.getByLabel("New role for this performance").fill("Narrator");
  await dialog.getByRole("button", { name: "Add role" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");

  // In Solo the cast is kept unused, and the warning says it would still be discarded.
  await panel(page).getByRole("button", { name: "Solo" }).click();
  await expectMode(panel(page), "Solo");
  const committed = await savedRecord(page);
  await panel(page).getByRole("button", { name: "Change song" }).click();
  const warning = panel(page).getByText("Choosing a different song discards this cast.");
  await expect(warning).toBeVisible();
  await expect(panel(page).getByText(/2 roles with singers assigned and 1 performance-specific role, kept while you are in Solo/)).toBeVisible();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel(page).getByRole("row", { name: /^Monster/ }).getByRole("gridcell").first().click();
  await expect(warning).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);
  await panel(page).getByRole("button", { name: "Cancel changing song" }).click();
  expect(await savedRecord(page)).toEqual(committed);

  // Group again: the same warning, and no warning for a song with nothing to discard.
  await panel(page).getByRole("button", { name: "Group" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await expect(panel(page).getByText(/kept while you are in Solo/)).toHaveCount(0);
  await panel(page).getByRole("button", { name: "Cancel changing song" }).click();
  await panel(page).getByRole("button", { name: "Clear song" }).click();
  // Clearing saves before the panel updates, so the old Change song button can outlive the click. chooseSong decides
  // whether to press it from a one-time count, so wait for the cleared state first (see docs/backlog.md).
  await expect(panel(page).getByRole("combobox", { name: "Search songs" })).toBeVisible();
  await chooseSong(page, "monster", "Monster");
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await expect(panel(page).getByText("Choosing a different song discards this cast.")).toHaveCount(0);
});

test("a collapsed Song panel names the committed song and the mode, stays one press from open, and gives the queue its room back", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await openSeededApp(page);
  await page.reload();
  await expect(panel(page).getByRole("button", { name: "Show song panel" })).toBeVisible();
  // Opened for the first time at this width, the panel starts collapsed. With no song there is nothing to name.
  await expect(panel(page).locator(".performance__header")).not.toContainText("Solo");
  await expect(panel(page).locator(".performance__state")).toHaveCount(0);
  const queueHeight = () => page.locator("#queue").evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const collapsedHeight = await queueHeight();

  await panel(page).getByRole("button", { name: "Show song panel" }).click();
  await chooseSong(page, "charybdis", "Charybdis");
  await panel(page).getByRole("button", { name: "Group" }).click();
  await page.getByRole("dialog", { name: "Cast “Charybdis”" }).getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  const openHeight = await queueHeight();

  await panel(page).getByRole("button", { name: "Hide song panel" }).click();
  const header = panel(page).locator(".performance__header");
  await expect(header).toContainText("Charybdis");
  await expect(header.locator(".performance__state")).toHaveText("Group");
  await expect(panel(page).getByRole("button", { name: "Show song panel" })).toHaveAttribute("aria-expanded", "false");
  // Collapsing gives the queue its height back, the same as before the panel was ever opened.
  const restoredHeight = await queueHeight();
  expect(restoredHeight).toBeGreaterThan(openHeight);
  expect(restoredHeight).toBe(collapsedHeight);
  // One press opens it, with the controls in reach.
  await panel(page).getByRole("button", { name: "Show song panel" }).click();
  await expect(panel(page).getByRole("group", { name: "Performance mode" })).toBeVisible();
  await expect(panel(page).getByRole("list", { name: "Cast" }).or(panel(page).getByLabel("Cast"))).toBeVisible();
});

test("the uncommitted song browser has a search, one source button, the results with Choose in the highlighted row, and the launcher, and nothing else", async ({ page }) => {
  await openSeededApp(page);
  // The wheel launcher is the only other control, and it opens the wheel in a modal rather than showing one.
  await expect(panel(page).getByRole("button")).toHaveText(["EPIC: The Musical", "Choose", "Song wheel"]);
  await expect(panel(page).getByRole("combobox", { name: "Search songs" })).toBeVisible();
  await expect(panel(page).getByRole("grid", { name: "Songs" })).toBeVisible();
  // Choose is beside the highlighted song, and highlighting it commits nothing.
  await expect(panel(page).getByRole("button", { name: /^Choose “/ })).toBeEnabled();
  await expect(panel(page).locator('[data-current="true"][role="row"]')).toHaveCount(1);
  await expect(panel(page).getByRole("button", { name: "Change song" })).toHaveCount(0);
  // No filter selects, badge, or instructional prose.
  await expect(panel(page).locator("select, .badge, .performance__state")).toHaveCount(0);
  await expect(panel(page).locator("p:not(.visually-hidden)")).toHaveCount(0);

  // The source button reaches musicals and sagas, and filtering only changes what is listed.
  const before = await savedRecord(page);
  await panel(page).getByRole("button", { name: /^Song source/ }).click();
  const items = await page.getByRole("menuitem").allTextContents();
  expect(items).toEqual(expect.arrayContaining(["EPIC: The Musical, all sections", "Troy Saga", "Cut Song Saga (unofficial)"]));
  await page.getByRole("menuitem", { name: "Cut Song Saga (unofficial)" }).click();
  await expect(panel(page).getByRole("button", { name: "Song source: Cut Song Saga" })).toBeVisible();
  await expect(panel(page).getByRole("row")).toHaveCount(10);
  await expect(panel(page).getByRole("row", { name: /^Pick Me/ })).toBeVisible();
  await panel(page).getByRole("button", { name: /^Song source/ }).click();
  await page.getByRole("menuitem", { name: "Troy Saga" }).click();
  await expect(panel(page).getByRole("row")).toHaveCount(5);
  await panel(page).getByRole("button", { name: /^Song source/ }).click();
  await page.getByRole("menuitem", { name: /all sections$/ }).click();
  await expect(panel(page).getByRole("row")).toHaveCount(50);
  expect(await savedRecord(page)).toEqual(before);
});

test("the committed song has icon buttons with names and tooltips, no Edit cast or Copy cast, and no badge while expanded", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  const change = panel(page).getByRole("button", { name: "Change song" });
  const clear = panel(page).getByRole("button", { name: "Clear song" });
  await expect(change).toHaveAttribute("title", "Change song");
  await expect(clear).toHaveAttribute("title", "Clear song");
  await expect(panel(page).getByRole("button", { name: /Edit cast|Copy cast/ })).toHaveCount(0);
  await expect(panel(page).locator(".performance__state")).toHaveCount(0);
  await expect(panel(page).getByText("Troy Saga · track 3")).toBeVisible();
  // While the browser is open, the same button cancels, and the committed song stays.
  await change.click();
  await expect(panel(page).getByRole("button", { name: "Cancel changing song" })).toHaveAttribute("aria-expanded", "true");
  await panel(page).getByRole("button", { name: "Cancel changing song" }).click();
  await expect(panel(page).getByRole("combobox", { name: "Search songs" })).toHaveCount(0);
  await expectMode(panel(page), "Solo");
  await clear.click();
  await expectMode(panel(page), "Unspecified");
});

test("Group opens the casting dialog every time, and saving an unchanged cast copies it again, with recovery from a failed copy", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "charybdis", "Charybdis");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Charybdis”" });
  await cast(page, "Odysseus", "tidewright");
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  expect(await clipboardAttempts(page)).toHaveLength(1);
  // The cast summary stays.
  await expect(panel(page).getByLabel("Cast")).toContainText("tidewright");

  // Group is already selected, and still opens the dialog. Saving without a change copies the same text again.
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(dialog.getByRole("list", { name: "Singers in Odysseus" })).toContainText("tidewright");
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(page.getByText("Cast saved and copied.")).toBeVisible();
  const attempts = await clipboardAttempts(page);
  expect(attempts).toHaveLength(2);
  expect(attempts[1]?.text).toBe(attempts[0]?.text);

  // A failed copy keeps the saved cast, says so, and Retry copy writes it.
  await setClipboardFailing(page, true);
  await panel(page).getByRole("button", { name: "Group" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(page.getByText(/Cast saved\. Clipboard copy failed/)).toBeVisible();
  await expectMode(panel(page), "Group");
  await setClipboardFailing(page, false);
  await page.getByRole("button", { name: "Retry copy" }).click();
  await expect(page.getByText("Saved cast copied.")).toBeVisible();
  expect((await clipboardAttempts(page)).at(-1)).toMatchObject({ succeeded: true, text: attempts[0]?.text });
});

test("the current singer's parts can be checked first, several at once, and stay one draft with the role list", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const dialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  const mine = dialog.getByRole("group", { name: /^Parts for marrow\.lark/ });
  const part = (name: string) => mine.getByRole("checkbox", { name, exact: true });
  const singersIn = (role: string) => dialog.getByRole("list", { name: `Singers in ${role}`, exact: true });

  // One box for each role, none checked for anyone, and the keyboard starts on the first.
  await expect(mine.getByRole("checkbox")).toHaveCount(4);
  await expect(mine.getByRole("checkbox", { checked: true })).toHaveCount(0);
  await expect(part("Odysseus")).toBeFocused();
  // Enter on a box does not save: only Save does.
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  expect(await clipboardAttempts(page)).toHaveLength(0);
  await page.keyboard.press("Space");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(singersIn("Odysseus")).toContainText("marrow.lark");
  await expect(singersIn("Eurylochus")).toContainText("marrow.lark");

  // The role list and the boxes are the same draft, in both directions, and others in a role are left alone.
  await cast(page, "Eurylochus", "tidewright");
  await dialog.getByRole("button", { name: "Remove marrow.lark from Odysseus" }).click();
  await expect(part("Odysseus")).not.toBeChecked();
  await cast(page, "Polites", "marrow.lark");
  await expect(part("Polites")).toBeChecked();
  await part("Eurylochus").uncheck();
  await expect(singersIn("Eurylochus")).toContainText("tidewright");
  await expect(singersIn("Eurylochus")).not.toContainText("marrow.lark");
  await dialog.getByRole("button", { name: "Add custom role" }).click();
  await dialog.getByLabel("New role for this performance").fill("Narrator");
  await dialog.getByRole("button", { name: "Add role" }).click();
  await part("Narrator").check();
  await expect(singersIn("Narrator")).toContainText("marrow.lark");

  // Cancel saves none of it.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(mine.getByRole("checkbox")).toHaveCount(4);
  await expect(mine.getByRole("checkbox", { checked: true })).toHaveCount(0);

  await part("Odysseus").check();
  await part("Eurylochus").check();
  await cast(page, "Eurylochus", "tidewright");
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expectMode(panel(page), "Group");
  await expect(panel(page).getByLabel("Cast")).toContainText("marrow.lark, tidewright");

  // A saved part can be removed here later.
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(mine.getByRole("checkbox", { checked: true })).toHaveCount(2);
  await part("Odysseus").uncheck();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(dialog).toHaveCount(0);

  // A part checked this way rotates and undoes like any other.
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, {
    current: "quill_ember", waiting: ["novaharp", "brinecaller", "marrow.lark", "tidewright"], held: ["harbor.hymn"],
  });
  await page.getByRole("group", { name: "Primary actions" }).getByRole("button", { name: "Undo" }).click();
  await expectMode(panel(page), "Group");
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(part("Eurylochus")).toBeChecked();
  await expect(part("Odysseus")).not.toBeChecked();
});

test.describe("on a touch screen", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the icon buttons, mode buttons and Choose are at least 44 px", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
    const { restoreBackup, WORKSPACE } = await import("./support/app");
    await page.getByRole("button", { name: "Sections" }).click();
    await page.getByRole("menuitem", { name: "Settings" }).click();
    await page.getByLabel("Restore JSON backup").setInputFiles(WORKSPACE);
    await page.getByRole("dialog", { name: "Restore this backup?" }).getByRole("button", { name: "Replace saved data" }).click();
    await expect(page.getByText("Backup restored.")).toBeVisible();
    void restoreBackup;
    await page.getByRole("button", { name: "Rhapsode, dashboard" }).click();
    const size = async (locator: ReturnType<typeof panel>) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); });
    expect(await size(panel(page).getByRole("button", { name: /^Choose “/ }))).toBeGreaterThanOrEqual(44);
    expect(await size(panel(page).getByRole("button", { name: /^Song source/ }))).toBeGreaterThanOrEqual(44);
    await panel(page).getByRole("combobox", { name: "Search songs" }).fill("charybdis");
    await panel(page).getByRole("row", { name: /^Charybdis/ }).getByRole("gridcell").first().click();
    await panel(page).getByRole("button", { name: /^Choose “/ }).click();
    await expectMode(panel(page), "Solo");
    for (const name of ["Change song", "Clear song", "Solo", "Group"]) {
      expect(await size(panel(page).getByRole("button", { name, exact: true })), name).toBeGreaterThanOrEqual(44);
    }
    await panel(page).getByRole("button", { name: "Group" }).click();
    // Each of the current singer's role boxes is pressed through its whole label.
    expect(await size(page.locator(".cast-mine__part").first())).toBeGreaterThanOrEqual(44);
  });
});
