/**
 * Shared setup for the browser tests: isolation guards, a stand-in clipboard,
 * seeding through the app's own restore flow, and a few readers.
 */
import { expect, test as base } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";

export { expect };

/** Paths are relative to the repository root, where the npm scripts run. */
export const fixture = (name: string) => `tests/browser/fixtures/${name}`;
export const WORKSPACE = fixture("workspace.backup.json");

/** What the stand-in clipboard was asked to write, in order. */
export interface ClipboardAttempt { readonly text: string; readonly succeeded: boolean }

declare global {
  interface Window { __clipboard: { failing: boolean; attempts: ClipboardAttempt[] } }
}

export const test = base.extend<{ guards: void }>({
  // Every test also fails on a page error, a console error, or a request that leaves the app.
  guards: [async ({ context, baseURL }, use) => {
    const origin = new URL(baseURL as string).origin;
    const problems: string[] = [];

    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin || url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      // Blocked, so a failing test never reaches the other address.
      problems.push(`Request left the app: ${url.href}`);
      return route.abort();
    });
    const watch = (page: Page) => {
      page.on("pageerror", (error) => problems.push(`Page error: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(`Console error: ${message.text()}`);
      });
    };
    context.on("page", watch);

    // Replaces the clipboard inside the page. The system clipboard is never read or written.
    await context.addInitScript(() => {
      window.__clipboard = { failing: false, attempts: [] };
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text: string) => {
            const succeeded = !window.__clipboard.failing;
            window.__clipboard.attempts.push({ text, succeeded });
            if (!succeeded) throw new DOMException("Blocked for this test.", "NotAllowedError");
          },
        },
      });
    });

    await use();
    expect(problems, "page errors, console errors, and requests that left the app").toEqual([]);
  }, { auto: true }],
});

export async function openApp(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.getByRole("region", { name: "Now playing" })).toBeAttached();
}

/** Opens the sharing panel from the Session menu, which is where Share session is. */
export async function openShare(page: Page) {
  await page.getByRole("button", { name: "Session", exact: true }).click();
  await page.getByRole("menuitem", { name: "Share session…" }).click();
}

export const goToDashboard = (page: Page) => page.getByRole("button", { name: "Rhapsode, dashboard" }).click();

export async function goToSettings(page: Page) {
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Settings", level: 1 })).toBeVisible();
}

/** Restores a backup file the way a manager would, including the confirmation. */
export async function restoreBackup(page: Page, file: string) {
  await goToSettings(page);
  await page.getByLabel("Restore JSON backup").setInputFiles(file);
  const dialog = page.getByRole("dialog", { name: "Restore this backup?" });
  await dialog.getByRole("button", { name: "Replace saved data" }).click();
  await expect(page.getByText("Backup restored.")).toBeVisible();
}

/** A new, isolated browser profile holding the fictional workspace. */
export async function openSeededApp(page: Page) {
  await openApp(page);
  await restoreBackup(page, WORKSPACE);
  await goToDashboard(page);
  await expectQueue(page, SEEDED_QUEUE);
}

export const importSessionFile = (page: Page, file: string) =>
  page.getByLabel("Import session file").setInputFiles(file);

export interface VisibleQueue {
  readonly current: string | null;
  readonly waiting: readonly string[];
  readonly held: readonly string[];
}

export const SEEDED_QUEUE: VisibleQueue = {
  current: "marrow.lark",
  waiting: ["tidewright", "quill_ember", "novaharp", "brinecaller"],
  held: ["harbor.hymn"],
};

export const nowPlaying = (page: Page) => page.getByRole("region", { name: "Now playing" });

/** The persistent Undo button. A queue message can offer a second Undo link. */
export const undoButton = (page: Page) =>
  page.getByRole("group", { name: "Primary actions" }).getByRole("button", { name: "Undo" });

/**
 * A theme choice is saved before the radio shows it, so this clicks and then
 * waits, where `check()` would expect the change at once.
 */
export async function chooseAdaptiveTheme(page: Page) {
  await goToSettings(page);
  const adaptive = page.getByRole("radio", { name: /^Adaptive/ });
  await adaptive.click();
  await expect(page.getByText("Color theme saved.")).toBeVisible();
  await expect(adaptive).toBeChecked();
}

/** Matches each list's controls to the queue order, by their accessible names. */
export async function expectQueue(page: Page, queue: VisibleQueue) {
  const current = nowPlaying(page);
  if (queue.current === null) await expect(current).toContainText("No current singer");
  else await expect(current.getByRole("button", { name: `More actions for ${queue.current}` })).toBeVisible();

  const names = async (controls: Locator, prefix: string, expected: readonly string[]) => {
    await expect(controls).toHaveCount(expected.length);
    for (const [index, name] of expected.entries()) {
      await expect(controls.nth(index)).toHaveAccessibleName(`${prefix}${name}`);
    }
  };
  await names(page.getByRole("list", { name: "Waiting singers" }).getByRole("button", { name: /^Actions for / }),
    "Actions for ", queue.waiting);
  await names(page.getByRole("list", { name: "Held singers" }).getByRole("button", { name: /^Return / }),
    "Return ", queue.held);
}

/** The announcement preview's text view is the same text that Copy writes. */
export async function currentAnnouncement(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Expand preview" }).click();
  const dialog = page.getByRole("dialog", { name: "Announcement preview" });
  const text = await dialog.getByRole("textbox", { name: "Complete announcement text", includeHidden: true }).inputValue();
  await dialog.getByRole("button", { name: "Close" }).click();
  return text;
}

export const clipboardAttempts = (page: Page) => page.evaluate(() => window.__clipboard.attempts);

export const setClipboardFailing = (page: Page, failing: boolean) =>
  page.evaluate((value) => { window.__clipboard.failing = value; }, failing);

/**
 * The saved record, read directly so that "nothing changed" means nothing was
 * written: every write gives the record a new revision. This is the only place
 * that depends on the storage layout. Call it after the app has loaded.
 */
export async function savedRecord(page: Page): Promise<{ revision: string; snapshot: SavedSnapshot }> {
  return page.evaluate(() => new Promise<{ revision: string; snapshot: SavedSnapshot }>((resolve, reject) => {
    const open = indexedDB.open("rhapsode");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const database = open.result;
      const read = database.transaction("snapshots", "readonly").objectStore("snapshots").get("current");
      read.onerror = () => reject(read.error);
      read.onsuccess = () => {
        database.close();
        resolve(read.result as { revision: string; snapshot: SavedSnapshot });
      };
    };
  }));
}

export interface SavedSnapshot {
  readonly session: {
    readonly queue: {
      readonly active: readonly { readonly singerId: string }[];
      readonly held: readonly { readonly singerId: string }[];
    };
  };
  readonly durable: {
    readonly directory: readonly { readonly id: string; readonly username: string }[];
    readonly catalog: readonly unknown[];
    readonly templates: readonly { readonly id: string; readonly markdown: string }[];
    readonly settings: object;
  };
}

/** The Song panel's mode, read from its controls: Solo or Group is the pressed button, and Unspecified has no mode buttons. */
export async function expectMode(panel: Locator, mode: "Unspecified" | "Solo" | "Group") {
  if (mode === "Unspecified") {
    await expect(panel.getByRole("group", { name: "Performance mode" })).toHaveCount(0);
    await expect(panel.getByRole("combobox", { name: "Search songs" })).toBeVisible();
    return;
  }
  await expect(panel.getByRole("button", { name: mode, exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(panel.getByRole("button", { name: mode === "Solo" ? "Group" : "Solo", exact: true })).toHaveAttribute("aria-pressed", "false");
}
