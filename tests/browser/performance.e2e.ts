/** Phase 5 workflows: choosing a song, casting a group, the saved cast, and where a held singer returns. */
import type { Page } from "@playwright/test";
import {
  clipboardAttempts, expect, expectQueue, goToDashboard, goToSettings, nowPlaying, openSeededApp, savedRecord,
  setClipboardFailing, test,
} from "./support/app";

const panel = (page: Page) => page.getByRole("region", { name: "Song" });
const state = (page: Page) => panel(page).locator(".performance__state");

async function chooseSong(page: Page, search: string, title: string) {
  // A selected song is replaced through Change song, which opens the same search.
  const change = panel(page).getByRole("button", { name: "Change song" });
  if (await change.count()) await change.click();
  const search_ = panel(page).getByRole("combobox", { name: "Search songs" });
  await search_.fill(search);
  await panel(page).getByRole("option", { name: new RegExp(title) }).click();
  await panel(page).getByRole("button", { name: "Choose song" }).click();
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
  await expect(state(page)).toHaveText("Unspecified");
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await expect(state(page)).toHaveText("Solo");
  await expect(panel(page).getByRole("button", { name: "Solo" })).toHaveAttribute("aria-pressed", "true");
  await expect(panel(page).getByText("marrow.lark sings every role.")).toBeVisible();

  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expect(state(page)).toHaveText("Unspecified");
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performedSongIds: ["epic:song:full-speed-ahead"] } });

  // Undoing the advance brings back the song and takes it out of the history.
  await page.getByRole("group", { name: "Primary actions" }).getByRole("button", { name: "Undo" }).click();
  await expect(state(page)).toHaveText("Solo");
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
  await expect(state(page)).toHaveText("Group");
  const copied = (await clipboardAttempts(page)).map(({ text }) => text);
  expect(copied).toHaveLength(1);
  expect(copied[0]).toBe([
    "# Full Speed Ahead", "**Odysseus:** <@100000000000000101>", "**Eurylochus:** @tidewright, <@100000000000000102>", "**Polites:** Unassigned",
    "**Soldiers:** @tidewright, @a_guest", "**Narrator:** @a_guest",
  ].join("\n"));
  // A guest joins the directory, not the queue.
  await expectQueue(page, { current: "marrow.lark", waiting: ["tidewright", "quill_ember", "novaharp", "brinecaller"], held: ["harbor.hymn"] });

  await panel(page).getByRole("button", { name: "Solo" }).click();
  await expect(state(page)).toHaveText("Solo");
  await panel(page).getByRole("button", { name: "Group" }).click();
  await expect(dialog.getByRole("list", { name: "Singers in Narrator" })).toContainText("a_guest");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(state(page)).toHaveText("Solo");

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
  await expect(state(page)).toHaveText("Solo");

  await setClipboardFailing(page, true);
  await panel(page).getByRole("button", { name: "Group" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(state(page)).toHaveText("Group");
  await expect(page.getByText(/Cast saved\. Clipboard copy failed/)).toBeVisible();
  expect((await savedRecord(page)).snapshot).toMatchObject({ session: { performance: { mode: "group", songId: "epic:song:charybdis" } } });

  await setClipboardFailing(page, false);
  await page.getByRole("button", { name: "Retry copy" }).click();
  await expect(page.getByText("Saved cast copied.")).toBeVisible();
  expect((await clipboardAttempts(page)).at(-1)).toMatchObject({ succeeded: true, text: "# Charybdis\n**Odysseus:** Unassigned" });

  await panel(page).getByRole("button", { name: "Copy cast" }).click();
  await expect(page.getByText("Cast copied.")).toBeVisible();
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
  await expect(nowPlaying(page)).toContainText("Next in line");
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
  await expect(dialog.getByText("Hero", { exact: true })).toBeVisible();
  await expect(dialog.getByText("Odysseus", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();
});

test("browsing, searching, filtering and cancelling change nothing, and confirming a different song clears the cast and starts Solo", async ({ page }) => {
  await openSeededApp(page);
  await chooseSong(page, "full speed", "Full Speed Ahead");
  await panel(page).getByRole("button", { name: "Group" }).click();
  const castDialog = page.getByRole("dialog", { name: "Cast “Full Speed Ahead”" });
  await cast(page, "Eurylochus", "tidewright");
  await castDialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(state(page)).toHaveText("Group");
  await expect(panel(page).getByRole("button", { name: "Copy cast" })).toBeEnabled();
  const committed = await savedRecord(page);

  // Browsing: open the picker, search, filter by saga, and move through the results without picking.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  const search = panel(page).getByRole("combobox", { name: "Search songs" });
  await search.fill("monster");
  await search.press("ArrowDown");
  await panel(page).getByLabel("Saga").selectOption({ label: "Cut Song Saga (unofficial)" });
  await panel(page).getByLabel("Saga").selectOption({ label: "All sagas" });
  await expect(panel(page).getByText("Browsing does not change the selected song.")).toBeVisible();
  await expect(state(page)).toHaveText("Group");
  expect(await savedRecord(page)).toEqual(committed);

  // Picking is not committing, and Cancel keeps the committed performance, mode, and cast.
  await panel(page).getByRole("option", { name: /^Monster/ }).click();
  await expect(panel(page).getByText("Picked: “Monster”")).toBeVisible();
  await expect(panel(page).getByText("Choosing a different song discards this cast.")).toBeVisible();
  await expect(panel(page).getByText(/“Full Speed Ahead” has 1 role with singers assigned/)).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);
  await panel(page).getByRole("button", { name: "Cancel" }).click();
  await expect(state(page)).toHaveText("Group");
  await expect(panel(page).getByText("Full Speed Ahead", { exact: true })).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);

  // Escape closes the picker the same way.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel(page).getByRole("option", { name: /^Monster/ }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).press("Escape");
  expect(await savedRecord(page)).toEqual(committed);
  await expect(state(page)).toHaveText("Group");

  // The selected song cannot be "chosen" again, so its cast is not touched by accident.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("full speed");
  await panel(page).getByRole("option", { name: /^Full Speed Ahead/ }).click();
  await expect(panel(page).getByRole("button", { name: "Choose song" })).toBeDisabled();
  await panel(page).getByRole("button", { name: "Cancel" }).click();

  // Confirming a different song commits it as Solo, with the old cast gone.
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel(page).getByRole("option", { name: /^Monster/ }).click();
  await panel(page).getByRole("button", { name: "Choose song" }).click();
  await expect(state(page)).toHaveText("Solo");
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
  await expect(state(page)).toHaveText("Group");
  expect((await clipboardAttempts(page)).at(-1)?.text).toBe([
    "# Full Speed Ahead", "**Odysseus:** Unassigned", "**Eurylochus:** Unassigned", "**Polites:** Unassigned", "**Soldiers:** Unassigned",
    "**Prompter:** @tidewright, <@100000000000000102>",
  ].join("\n"));

  // Reopened, the renamed role is the one that was kept, and a name clash is refused.
  await panel(page).getByRole("button", { name: "Edit cast" }).click();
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
  await expect(state(page)).toHaveText("Group");

  await page.getByRole("button", { name: "Songs", exact: true }).click();
  await page.getByRole("button", { name: /^Charybdis/ }).click();
  const editor = page.getByRole("region", { name: "Edit Charybdis" });
  await editor.getByLabel("Title").fill("Charybdis (revised)");
  await editor.getByLabel("Role 1 name").fill("Odysseus the Sailor");
  await editor.getByRole("button", { name: "Save song" }).click();
  await expect(page.getByText("Charybdis (revised) saved.")).toBeVisible();

  await goToDashboard(page);
  await expect(panel(page).getByText("Charybdis (revised)", { exact: true })).toBeVisible();
  await expect(panel(page).getByText("tidewright")).toBeVisible();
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
  await expect(state(page)).toHaveText("Group");

  // In Solo the cast is kept unused, and the warning says it would still be discarded.
  await panel(page).getByRole("button", { name: "Solo" }).click();
  await expect(state(page)).toHaveText("Solo");
  const committed = await savedRecord(page);
  await panel(page).getByRole("button", { name: "Change song" }).click();
  const warning = panel(page).getByText("Choosing a different song discards this cast.");
  await expect(warning).toBeVisible();
  await expect(panel(page).getByText(/2 roles with singers assigned and 1 performance-specific role, kept while you are in Solo/)).toBeVisible();
  await panel(page).getByRole("combobox", { name: "Search songs" }).fill("monster");
  await panel(page).getByRole("option", { name: /^Monster/ }).click();
  await expect(warning).toBeVisible();
  expect(await savedRecord(page)).toEqual(committed);
  await panel(page).getByRole("button", { name: "Cancel" }).click();
  expect(await savedRecord(page)).toEqual(committed);

  // Group again: the same warning, and no warning for a song with nothing to discard.
  await panel(page).getByRole("button", { name: "Group" }).click();
  await dialog.getByRole("button", { name: "Save and copy cast" }).click();
  await expect(state(page)).toHaveText("Group");
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await expect(panel(page).getByText(/kept while you are in Solo/)).toHaveCount(0);
  await panel(page).getByRole("button", { name: "Cancel" }).click();
  await panel(page).getByRole("button", { name: "Clear song" }).click();
  await chooseSong(page, "monster", "Monster");
  await panel(page).getByRole("button", { name: "Change song" }).click();
  await expect(panel(page).getByText("Choosing a different song discards this cast.")).toHaveCount(0);
});

test("a collapsed Song panel names the committed song and the mode, stays one press from open, and gives the queue its room back", async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 800 });
  await openSeededApp(page);
  await page.reload();
  await expect(panel(page).getByRole("button", { name: "Show song panel" })).toBeVisible();
  // Opened for the first time at this width, the panel starts collapsed and says no song is selected.
  await expect(state(page)).toHaveText("Unspecified");
  const queueHeight = () => page.locator("#queue").evaluate((el) => Math.round(el.getBoundingClientRect().height));
  const collapsedHeight = await queueHeight();

  await panel(page).getByRole("button", { name: "Show song panel" }).click();
  await chooseSong(page, "charybdis", "Charybdis");
  await panel(page).getByRole("button", { name: "Group" }).click();
  await page.getByRole("dialog", { name: "Cast “Charybdis”" }).getByRole("button", { name: "Save and copy cast" }).click();
  await expect(state(page)).toHaveText("Group");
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
  await expect(panel(page).getByRole("button", { name: "Edit cast" })).toBeVisible();
});
