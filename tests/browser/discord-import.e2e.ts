/**
 * Importing a Discord announcement: entry points, what each mode may change,
 * replacement and failure safety, and correcting a review. Recognition and
 * conversion rules are tested with Vitest under `src/`.
 */
import type { Page } from "@playwright/test";
import {
  expect, expectQueue, goToDashboard, openApp, openSeededApp, savedRecord, test, undoButton,
} from "./support/app";
import type { SavedSnapshot } from "./support/app";

const ADVANCED = {
  current: "tidewright", waiting: ["quill_ember", "novaharp", "brinecaller", "marrow.lark"], held: ["harbor.hymn"],
};

/** One new singer, `lumen.fall`; everyone else is already saved. */
const ANNOUNCEMENT = [
  "🎙️ **NOW SINGING:** @novaharp",
  "⭐ **UP NEXT:** @lumen.fall",
  "",
  "─── WAITING ───",
  "• glass_trireme",
  "• brinecaller",
  "",
  "**ON HOLD**",
  "↳ harbor.hymn",
  "",
  "React with 🎵 to join the queue!",
].join("\n");
const IMPORTED = { current: "novaharp", waiting: ["lumen.fall", "glass_trireme", "brinecaller"], held: ["harbor.hymn"] };

const importer = (page: Page) => page.getByRole("heading", { name: "Import Discord announcement", level: 1 });
const source = (page: Page) => page.getByRole("textbox", { name: "Announcement text" });
const mode = (page: Page, name: "Template only" | "Queue only" | "Both") => page.getByRole("radio", { name, exact: true });
const sections = (page: Page) => page.getByRole("list", { name: "Sections of the announcement" });
const timer = (page: Page) => page.getByRole("group", { name: "Readiness timer" });

async function openFromMenu(page: Page) {
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await page.getByRole("menuitem", { name: "Import Discord announcement…" }).click();
  await expect(importer(page)).toBeVisible();
}

async function openTemplateEditor(page: Page) {
  await page.getByRole("button", { name: "Edit template" }).click();
  await expect(page.getByRole("heading", { name: "Announcement template", level: 1 })).toBeVisible();
}

async function recognize(page: Page, text: string) {
  await source(page).fill(text);
  await page.getByRole("button", { name: "Recognize announcement" }).click();
  await expect(page.getByRole("heading", { name: "Review the mapping" })).toBeFocused();
}

/** A seeded workspace with one Undo step and a running timer, to show whether an import leaves them alone. */
async function openBusySession(page: Page) {
  await openSeededApp(page);
  await page.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(page, ADVANCED);
  await page.getByRole("button", { name: "Start timer" }).click();
  await expect(timer(page)).toContainText("Running");
}

const named = (snapshot: SavedSnapshot, list: "active" | "held") => snapshot.session.queue[list]
  .map(({ singerId }) => snapshot.durable.directory.find(({ id }) => id === singerId)?.username);
const templates = (snapshot: SavedSnapshot) =>
  snapshot.durable.templates as unknown as readonly { id: string; name: string; markdown: string; lists?: object }[];
const selectedTemplate = (snapshot: SavedSnapshot) =>
  (snapshot.durable.settings as { discordExport: { templateId?: string } }).discordExport.templateId;

test("each entry point chooses a starting mode, and entered work is never dropped without asking", async ({ page }) => {
  await openApp(page);
  const before = await page.getByRole("region", { name: "Now playing" }).textContent();

  await test.step("the empty queue starts in Queue only", async () => {
    await page.getByRole("button", { name: "Import an existing Discord queue" }).click();
    await expect(mode(page, "Queue only")).toBeChecked();
    await expect(mode(page, "Template only")).toBeEnabled();
    await expect(mode(page, "Both")).toBeEnabled();
    await expect(page.getByRole("button", { name: "Recognize announcement" })).toBeDisabled();
    await source(page).fill("   \n  ");
    await expect(page.getByRole("button", { name: "Recognize announcement" })).toBeDisabled();
    await source(page).fill("x".repeat(32_001));
    await expect(page.getByRole("alert").filter({ hasText: "1 characters over the 32,000 limit" })).toBeVisible();
    await expect(source(page)).toHaveValue("x".repeat(32_001));
    await page.getByRole("button", { name: "Clear text" }).click();
    // Nothing is entered, so Cancel needs no confirmation.
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByRole("region", { name: "Now playing" })).toHaveText(before ?? "");
  });

  await test.step("The Session menu starts in Queue only", async () => {
    await openFromMenu(page);
    await expect(mode(page, "Queue only")).toBeChecked();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
  });

  await test.step("the template editor starts in Template only and keeps its unsaved edit", async () => {
    await openTemplateEditor(page);
    await page.getByRole("textbox", { name: "Template name" }).fill("Half finished");
    await page.getByRole("button", { name: "Import Existing Design" }).click();
    await expect(mode(page, "Template only")).toBeChecked();
    await source(page).fill("Now: @sample");

    await goToDashboard(page);
    await expect(page.getByText("A Discord announcement import is unfinished.")).toBeVisible();
    await openFromMenu(page);
    // Resuming keeps the entered text and the mode it was left in.
    await expect(source(page)).toHaveValue("Now: @sample");
    await expect(mode(page, "Template only")).toBeChecked();

    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    const discard = page.getByRole("dialog", { name: "Discard this import?" });
    await expect(discard.getByRole("button", { name: "Keep import" })).toBeFocused();
    await discard.getByRole("button", { name: "Keep import" }).click();
    await expect(source(page)).toHaveValue("Now: @sample");

    await recognize(page, "Now: @sample");
    await page.getByRole("button", { name: "Save and use template" }).click();
    const unsaved = page.getByRole("dialog", { name: "Discard unsaved template changes?" });
    await unsaved.getByRole("button", { name: "Back" }).click();
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await discard.getByRole("button", { name: "Discard import" }).click();
    // Cancel returns to where the importer was first opened.
    await expect(page.getByRole("textbox", { name: "Template name" })).toHaveValue("Half finished");
    await expect(page.getByText("A Discord announcement import is unfinished.")).toHaveCount(0);
  });
});

test("Template only saves and uses a new template, and changes nothing else", async ({ page }) => {
  await openBusySession(page);
  const before = await savedRecord(page);
  await openTemplateEditor(page);
  await page.getByRole("button", { name: "Import Existing Design" }).click();

  // Example identities that no one has saved, and markup that must stay text.
  await recognize(page, [
    "**Now:** <@999999999999999999>",
    "Next: example_two",
    "• example_three",
    "• example_four",
    "<img src=\"https://tracker.example/pixel.png\" onerror=\"window.__ran = true\">",
    "[join](javascript:window.__ran=true) ![art](https://tracker.example/art.png)",
    "{{wheel_link}} ${window.__ran = true}",
  ].join("\n"));

  const apply = page.getByRole("button", { name: "Save and use template" });
  await expect(apply).toBeDisabled();
  // Sample identities are never looked up, so nothing is waiting on one.
  await expect(page.getByText(/^To resolve:.*identit/)).toHaveCount(0);
  // The ID mention cannot be reproduced under the saved mention format, so it must be accepted.
  const accept = page.getByRole("button", { name: "Accept this change" });
  await expect(accept.first()).toBeVisible();
  while (await accept.count() > 0) await accept.first().click();
  await expect(apply).toBeEnabled();

  const preview = page.getByRole("region", { name: "Imported announcement preview" });
  await expect(preview).toContainText("@sample.current");
  await expect(preview).not.toContainText("example_three");
  await expect(preview.locator("img, a, script")).toHaveCount(0);
  await page.getByRole("radio", { name: "Exact text" }).check();
  const exact = await preview.innerText();
  await page.getByRole("button", { name: "Expand preview" }).click();
  const expanded = page.getByRole("dialog", { name: "Import preview, not saved" });
  await expect(expanded.getByRole("textbox", { name: "Complete announcement text" })).toHaveValue(exact);
  await expect(expanded.getByRole("button", { name: /Copy/ })).toHaveCount(0);
  await expanded.getByRole("button", { name: "Close" }).click();
  await page.getByText("Reusable template source").click();
  await expect(page.getByLabel("Template source")).toContainText("{{current}}");
  await expect(page.getByLabel("Template source")).toContainText("{ {wheel_link}}");
  expect(await savedRecord(page)).toEqual(before);

  await page.getByRole("textbox", { name: "New template name" }).fill("house FORMAT");
  await expect(apply).toBeDisabled();
  await expect(page.getByRole("alert").filter({ hasText: "Choose a different template name." })).toBeVisible();
  await page.getByRole("textbox", { name: "New template name" }).fill("Lantern format");
  await apply.click();

  await expect(page.getByText("Template “Lantern format” saved and now in use.")).toBeVisible();
  const { snapshot: after } = await savedRecord(page);
  expect(after.session).toEqual(before.snapshot.session);
  expect(after.durable.directory).toEqual(before.snapshot.durable.directory);
  expect(templates(after).slice(0, 1)).toEqual(templates(before.snapshot));
  expect(templates(after).map(({ name }) => name)).toEqual(["House format", "Lantern format"]);
  expect(selectedTemplate(after)).toBe(templates(after)[1]?.id);
  await goToDashboard(page);
  await expect(undoButton(page)).toBeEnabled();
  await expect(timer(page)).toContainText("Running");
  expect(await page.evaluate(() => (window as { __ran?: boolean }).__ran)).toBeUndefined();
});

test("Both replaces the session and uses the template together, and a failed save keeps neither", async ({ page }) => {
  await openBusySession(page);
  const before = await savedRecord(page);
  await openFromMenu(page);
  await mode(page, "Both").check();
  await recognize(page, ANNOUNCEMENT);
  await expect(sections(page).getByRole("listitem").filter({ has: page.getByRole("heading") })).toHaveCount(5);
  await page.getByRole("textbox", { name: "New template name" }).fill("Tonight");

  await page.getByRole("button", { name: "Continue to replace…" }).click();
  const confirm = page.getByRole("dialog", { name: "Replace your current session?" });
  await expect(confirm.getByRole("button", { name: "Back" })).toBeFocused();
  const row = (label: string) => confirm.getByRole("row").filter({ has: page.getByRole("rowheader", { name: label }) });
  await expect(row("Now Playing").getByRole("cell")).toHaveText(["tidewright", "novaharp"]);
  await expect(row("Waiting").getByRole("cell")).toHaveText(["4", "3"]);
  await expect(row("Holding").getByRole("cell")).toHaveText(["1", "1"]);
  await expect(row("Template in use").getByRole("cell")).toHaveText(["House format", "Tonight (new)"]);
  await expect(confirm).toContainText("The new template “Tonight” is saved and becomes the template in use.");
  await expect(confirm.getByRole("button", { name: "Replace session and use template" })).toBeVisible();
  await expect(confirm).toContainText("1 new singer will be added to your directory.");
  await expect(confirm).not.toContainText("performance");

  await test.step("the current session can be exported first, and Back keeps the review", async () => {
    const download = page.waitForEvent("download");
    await confirm.getByRole("button", { name: "Export current session file" }).click();
    const stream = await (await download).createReadStream();
    let file = "";
    for await (const chunk of stream) file += String(chunk);
    expect(file).toContain("tidewright");
    expect(file).not.toContain("lumen.fall");
    await confirm.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("textbox", { name: "New template name" })).toHaveValue("Tonight");
    expect(await savedRecord(page)).toEqual(before);
  });

  await test.step("a write that fails saves nothing and keeps the review", async () => {
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put = function () {
        IDBObjectStore.prototype.put = put;
        throw new DOMException("No space for this test.", "QuotaExceededError");
      };
    });
    await page.getByRole("button", { name: "Continue to replace…" }).click();
    await confirm.getByRole("button", { name: "Replace session and use template" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Change was not saved." })).toBeVisible();
    expect(await savedRecord(page)).toEqual(before);
    // Away from the dashboard, the header shows the countdown that is still running.
    await expect(page.getByRole("button", { name: /^Readiness Running/ })).toBeVisible();
    await page.getByRole("button", { name: "Discard unsaved change" }).click();
    await expect(page.getByRole("textbox", { name: "New template name" })).toHaveValue("Tonight");
  });

  await page.getByRole("button", { name: "Continue to replace…" }).click();
  await confirm.getByRole("button", { name: "Replace session and use template" }).click();
  await expectQueue(page, IMPORTED);
  await expect(undoButton(page)).toBeDisabled();
  await expect(timer(page)).toContainText("Inactive");

  const { snapshot: after } = await savedRecord(page);
  expect(named(after, "active")).toEqual([IMPORTED.current, ...IMPORTED.waiting]);
  expect(named(after, "held")).toEqual(IMPORTED.held);
  expect(after.durable.directory.slice(0, -1)).toEqual(before.snapshot.durable.directory);
  expect(after.durable.directory.at(-1)?.username).toBe("lumen.fall");
  expect(templates(after).map(({ name }) => name)).toEqual(["House format", "Tonight"]);
  expect(selectedTemplate(after)).toBe(templates(after)[1]?.id);

  await page.reload();
  await expectQueue(page, IMPORTED);
  // The saved template renders the new queue, and the editor keeps its row formats.
  await openTemplateEditor(page);
  const saved = page.getByRole("region", { name: "Saved announcement preview" });
  await expect(saved).toContainText("• glass_trireme");
  await expect(saved).toContainText("↳ harbor.hymn");
  await page.getByRole("textbox", { name: "Template name" }).fill("Tonight, renamed");
  await page.getByRole("button", { name: "Save template" }).click();
  await expect(page.getByText("Export settings saved.")).toBeVisible();
  const { snapshot: renamed } = await savedRecord(page);
  expect(templates(renamed)[1]?.lists).toEqual(templates(after)[1]?.lists);
  await expect(saved).toContainText("• glass_trireme");
});

test("in Both, resolving a provisional identity updates the queue and the announcement previews together", async ({ page }) => {
  await openSeededApp(page);
  await openFromMenu(page);
  await mode(page, "Both").check();
  await recognize(page, [
    "On the mic: <@123456789012345678>",
    "Up next: tidewright",
    "Waiting:",
    "- novaharp",
  ].join("\n"));

  const preview = page.getByRole("region", { name: "Preview", exact: true });
  const queue = preview.locator("dl");
  const announcement = page.getByRole("region", { name: "Imported announcement preview" });
  const showing = async (current: string, announced: string) => {
    await expect(queue).toContainText(`Now Playing${current}`);
    await expect(announcement).toContainText(`On the mic: ${announced}`);
  };

  await test.step("until it is decided, both previews say so and the result is not final", async () => {
    await expect(preview).toContainText("Not final.");
    await expect(queue).toContainText("Needs a decision");
    await showing("<@123456789012345678>Needs a decision", "@unresolved_singer_1");
  });

  await test.step("a username changes both at once, and nothing else is left to decide", async () => {
    await page.getByRole("textbox", { name: "Username for Discord ID 123456789012345678" }).fill("ember.glow");
    await expect(queue).not.toContainText("Needs a decision");
    // The ID in the source is saved with the new singer, so the announcement mentions them by ID.
    await showing("ember.glow", "@ID 123456789012345678");
    await expect(preview).toContainText("2 matched · 1 new singer");
    // Every singer is mentioned the same way, so an ID mention in the source needs no acceptance.
    await expect(preview.getByText("Not final.")).toHaveCount(0);
    // The Exact view is the same text.
    await page.getByRole("radio", { name: "Exact text" }).check();
    await expect(announcement).toContainText("On the mic: <@123456789012345678>");
    await page.getByRole("radio", { name: "Rendered" }).check();
  });

  await test.step("excluding it changes both, and says that the next singer is promoted", async () => {
    await page.getByRole("button", { name: /^Change the decision for / }).click();
    await page.getByRole("button", { name: /^Exclude/ }).first().click();
    await expect(queue).toContainText("Now Playingtidewright");
    await expect(queue).toContainText("Next in linenovaharp");
    await expect(page.getByText("No current singer is mapped.")).toBeVisible();
    // The announcement follows the same session: Next in line moves to novaharp, and nothing of the
    // excluded singer remains. Its template has no Current field left, because that was the one excluded.
    await expect(announcement).toContainText("Up next: @novaharp");
    await expect(announcement).not.toContainText("ember.glow");
    await expect(announcement).not.toContainText("unresolved");
  });
});

test("a Queue only review that goes stale is checked again before it can replace anything", async ({ context, page }) => {
  await openSeededApp(page);
  await openFromMenu(page);
  await recognize(page, ANNOUNCEMENT);
  await page.getByRole("button", { name: "Continue to replace…" }).click();
  const confirm = page.getByRole("dialog", { name: "Replace your current session?" });
  await expect(confirm).not.toContainText("Template in use");

  const otherTab = await context.newPage();
  await openApp(otherTab);
  await otherTab.getByRole("button", { name: "Advance", exact: true }).click();
  await expectQueue(otherTab, ADVANCED);
  const savedByOtherTab = await savedRecord(otherTab);

  await page.bringToFront();
  await confirm.getByRole("button", { name: "Replace session", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Another tab changed the saved data." })).toBeVisible();
  expect(await savedRecord(page)).toEqual(savedByOtherTab);

  await page.getByRole("button", { name: "Load latest saved data" }).click();
  await expect(page.getByText("Your saved data changed since you checked this review: the current session.")).toBeVisible();
  const proceed = page.getByRole("button", { name: "Continue to replace…" });
  await expect(proceed).toBeDisabled();
  await page.getByRole("button", { name: "I have checked the updated review" }).click();
  await proceed.click();
  await expect(confirm.getByRole("row").filter({ hasText: "Now Playing" }).getByRole("cell"))
    .toHaveText(["tidewright", "novaharp"]);
  await confirm.getByRole("button", { name: "Replace session", exact: true }).click();
  await expectQueue(page, IMPORTED);

  const { snapshot: after } = await savedRecord(page);
  expect(templates(after)).toEqual(templates(savedByOtherTab.snapshot));
  expect(selectedTemplate(after)).toBe("template-house");
});

test("problems block the import until corrected by keyboard, and corrections survive source edits", async ({ page }) => {
  await openSeededApp(page);
  const before = await savedRecord(page);
  await openFromMenu(page);
  const announcement = [
    "# Tonight at the Lantern",
    "On the mic: <@123456789012345678>",
    "Singers:",
    "1. novaharp",
    "2. Sea Shanty Sam",
    "3. quill_ember",
    "4. novaharp",
    "",
    "Resting:",
    "- harbor.hymn",
  ].join("\n");
  await recognize(page, announcement);

  const apply = page.getByRole("button", { name: "Continue to replace…" });
  await expect(apply).toBeDisabled();
  await expect(page.getByText("To resolve: 1 mapping question · 1 identity · 1 conflict")).toBeVisible();
  // The unfamiliar "Resting:" heading stays static, with a note that it names someone.
  await expect(page.getByText("Line 10 may name someone")).toBeVisible();

  await test.step("an unknown ID takes a username", async () => {
    await page.getByRole("button", { name: "Next item to resolve" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("textbox", { name: "Username for Discord ID 123456789012345678" }).focus();
    await page.keyboard.type("ember.glow");
    await expect(page.getByText("To resolve: 1 mapping question · 1 conflict")).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Username for Discord ID 123456789012345678" })).toBeFocused();
  });

  await test.step("a repeated singer is excluded by choice, and focus moves on", async () => {
    await page.getByRole("button", { name: "Exclude the mention on line 7", exact: true }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("To resolve: 1 mapping question")).toBeVisible();
    await expect(page.locator(":focus")).toHaveAttribute("data-issue", /^unreadable:/);
  });

  await test.step("a display name is picked out and given a username", async () => {
    const singerText = page.getByRole("textbox", { name: "Singer text on line 5" }).first();
    await singerText.fill("Sea Shanty Sam");
    await singerText.press("Enter");
    const replacement = page.getByRole("textbox", { name: "Username or Discord ID to use instead of Sea Shanty Sam" });
    await replacement.fill("shanty_sam");
    await expect(replacement).toBeVisible();
    await expect(page.getByText("Nothing here blocks the import.")).toBeVisible();
    await expect(apply).toBeEnabled();
  });

  await test.step("the unfamiliar section is given a role over a chosen range", async () => {
    const section = sections(page).getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name: "Static text Lines 8–10" }) });
    await section.getByRole("button", { name: /^Show details/ }).click();
    await section.getByText("Adjust section").click();
    await section.getByRole("combobox", { name: "From line" }).selectOption({ label: "9 · Resting:" });
    await section.getByRole("combobox", { name: "To line" }).selectOption({ label: "10 · - harbor.hymn" });
    await section.getByRole("combobox", { name: "Role for these lines" }).selectOption("held");
    await section.getByRole("button", { name: "Make lines 9–10 one section" }).click();
    await expect(page.getByRole("list", { name: "Incoming holding" })).toContainText("harbor.hymn");
    // The section's own heading is not mistaken for a singer, and the reading is disclosed.
    await expect(page.getByText("Line 9, “Resting:”, is read as this section’s heading")).toBeVisible();
    await expect(apply).toBeEnabled();
  });

  await test.step("editing the source and changing mode keep the corrections", async () => {
    await page.getByRole("button", { name: "Edit source" }).click();
    await expect(source(page)).toHaveValue(announcement);
    // A static line that names someone is only a note when the queue alone is imported, and blocks a template.
    await recognize(page, `${announcement}\n\nShout out to quill_ember!`);
    await expect(page.getByText("Nothing here blocks the import.")).toBeVisible();
    await mode(page, "Both").check();
    await expect(apply).toBeDisabled();
    await expect(page.getByText(/To resolve: 1 static name/)).toBeVisible();
    await mode(page, "Queue only").check();
    await expect(apply).toBeEnabled();
    await expect(page.getByRole("list", { name: "Incoming waiting" })).toContainText("shanty_sam");
  });

  expect(await savedRecord(page)).toEqual(before);
  await apply.click();
  await page.getByRole("button", { name: "Replace session", exact: true }).click();
  await expectQueue(page, { current: "ember.glow", waiting: ["novaharp", "shanty_sam", "quill_ember"], held: ["harbor.hymn"] });
});

test.describe("on a narrow touch screen", () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

  test("the review fits the width, and its actions can be reached by tapping", async ({ page }) => {
    await openApp(page);
    await page.getByRole("button", { name: "Import an existing Discord queue" }).tap();
    await recognize(page, `${ANNOUNCEMENT}\n${"an_unbroken_stretch_of_text".repeat(8)}`);
    const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(await sideways()).toBeLessThanOrEqual(0);

    await sections(page).getByRole("button", { name: /^Show details/ }).first().tap();
    await expect(page.getByRole("combobox", { name: "Role for @novaharp on line 1" })).toBeVisible();
    await page.getByRole("button", { name: "Go to preview" }).tap();
    await expect(page.getByRole("heading", { name: "Preview", exact: true })).toBeFocused();
    expect(await sideways()).toBeLessThanOrEqual(0);

    const apply = page.getByRole("button", { name: "Import session", exact: true });
    await expect(apply).toBeInViewport();
    await apply.tap();
    await expect(page.getByRole("button", { name: "More actions for novaharp" })).toBeVisible();
    await expect(page.getByText("Queue imported.")).toBeVisible();
    await expect(page.getByRole("list", { name: "Waiting singers" })).toContainText("lumen.fall");
  });
});

test("a whole import can be finished from the keyboard", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Import an existing Discord queue" }).focus();
  await page.keyboard.press("Enter");
  await expect(importer(page)).toBeVisible();

  // Typed as keys, including the line breaks.
  await source(page).focus();
  await page.keyboard.type(ANNOUNCEMENT);
  await page.getByRole("button", { name: "Recognize announcement" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "Review the mapping" })).toBeFocused();

  // Tab order alone reaches the section controls, and then the footer action.
  const apply = page.getByRole("button", { name: "Import session", exact: true });
  const reached = new Set<string>();
  for (let presses = 0; presses < 120 && !(await apply.evaluate((button) => button === document.activeElement)); presses += 1) {
    await page.keyboard.press("Tab");
    reached.add(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent ?? ""));
  }
  await expect(apply).toBeFocused();
  expect([...reached]).toEqual(expect.arrayContaining(["Role for line 1", "Role for lines 4–6", "Cancel"]));
  await page.keyboard.press("Enter");
  await expectQueue(page, IMPORTED);
});

test("a first queue needs no replacement confirmation", async ({ page }) => {
  await openApp(page);
  await page.getByRole("button", { name: "Import an existing Discord queue" }).click();
  await recognize(page, "Welcome, everyone!");
  const apply = page.getByRole("button", { name: "Import session", exact: true });
  await expect(apply).toBeDisabled();
  await expect(page.getByText("No singers were found. Give at least one section a singer role.")).toBeVisible();
  await page.getByRole("button", { name: "Edit source" }).click();
  await recognize(page, ANNOUNCEMENT);
  await apply.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expectQueue(page, IMPORTED);
  expect(named((await savedRecord(page)).snapshot, "active")).toEqual([IMPORTED.current, ...IMPORTED.waiting]);
});
