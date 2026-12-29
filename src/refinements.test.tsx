/**
 * Markup checks for the Handoff 01.1 refinements. Layout, scrolling, focus, and
 * clipboard behavior were checked in a browser; see docs/phase-4.md.
 */
import { effectiveCatalog } from "./domain/catalog";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { AddSingersDialog, EMPTY_DRAFT } from "./add-singers";
import { AnnouncementDialog } from "./announcement-preview";
import { Dashboard } from "./dashboard";
import { DirectoryPanel } from "./directory-panel";
import { WHEEL_URL_MISSING } from "./domain/discord-export";
import { emptySnapshot } from "./domain/model";
import type { Snapshot } from "./domain/model";
import { readinessView } from "./domain/readiness";
import { addToSession, updateQueue } from "./domain/session-actions";
import { ExportPanel } from "./export-panel";
import { ImportReview } from "./handoff-panel";
import { ReadinessPanel } from "./readiness-panel";
import { SettingsScreen } from "./settings-screen";
import { FIELD_HELP, TemplateScreen } from "./template-screen";

const nothing = () => undefined;
const render = (markup: Parameters<typeof renderToStaticMarkup>[0]) => {
  const html = renderToStaticMarkup(markup);
  return { html, text: html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ") };
};

function session(active: string[], held: string[] = []): Snapshot {
  const names = [...active, ...held];
  if (!names.length) return emptySnapshot();
  let change = addToSession(emptySnapshot(), [], names.map((username) => ({
    entryId: `entry-${username}`, newSingerId: `singer-${username}`, username,
  }))).change!;
  for (const username of held) {
    change = updateQueue(change.snapshot, change.history, { type: "hold", entryId: `entry-${username}` }).change!;
  }
  return change.snapshot;
}

const dashboard = (snapshot: Snapshot) => {
  const view = readinessView({ kind: "inactive" }, 0, 120_000, snapshot.session.queue.active.length > 0);
  return render(<Dashboard snapshot={snapshot} run={() => undefined} feedback={null} openAdd={nothing} addDraftCount={0}
    readiness={<ReadinessPanel control={{ view, run: nothing, soundFailed: false, announcement: "" }} />}
    openDirectory={nothing} suppressSurfaces={false} holdingOpen setHoldingOpen={nothing} importQueue={nothing} clearQueue={nothing} clearUnavailable={false} resetCounts={nothing} resetUnavailable={false}
    editSinger={() => undefined} performance={{ catalog: effectiveCatalog(), disabled: false, locked: false, saveWheelSkip: nothing, choose: nothing, clearSong: nothing, selectSolo: nothing, openCast: nothing }} />);
};

describe("dashboard geometry", () => {
  test("keeps the queue's live region inside its heading instead of a reserved row (R-01, R-05)", () => {
    const { html } = dashboard(session(["alpha", "bravo"]));
    expect(html).toContain('<div class="queue__status" role="status"></div>');
    expect(html).not.toContain("queue__feedback");
    expect(html.indexOf("queue__status")).toBeLessThan(html.indexOf("queue__scroll"));
  });

  test("groups the current singer's actions with them, then Next in line, then the timer (R-02)", () => {
    const { text } = dashboard(session(["alpha", "bravo"]));
    expect(text).toMatch(/Now playing alpha .*Skip .*Hold .*Boot .*Next in line bravo .*Inactive .*Start timer/);
  });

  test("says there is no current singer once, and gives the timer its own status (R-09)", () => {
    const { text } = dashboard(emptySnapshot());
    expect(text.match(/No current singer/g)).toHaveLength(1);
    expect(text).toContain("Unavailable : starts once someone is Now Playing");
  });

  test("marks Boot with danger wording, not a destructive outline (R-10)", () => {
    expect(dashboard(session(["alpha"])).html).toContain('class="button button--danger-text" data-focus="current-boot"');
  });

  test("offers the Holding shortcut only when someone is on hold (R-12, R-13)", () => {
    expect(dashboard(session(["alpha"], ["bravo"])).text).toContain("Holding (1)");
    expect(dashboard(session(["alpha", "bravo"])).html).not.toContain("queue__jump");
  });
});

const operations = (overrides: Partial<Parameters<typeof ExportPanel>[0]> = {}) => render(<ExportPanel
  message={{ text: "# Now Playing: @alpha", warnings: [] }} previewMode="rendered"
  setPreviewMode={nothing} notice={null} canRetry={false} dismissNotice={nothing} canAdvance undoDescription={undefined}
  advance={nothing} copy={nothing} advanceAndCopy={nothing} retry={nothing} viewFailed={nothing} undo={nothing}
  editTemplate={nothing} expand={nothing} {...overrides} />);

describe("compact and collapsed preview", () => {
  test("mounts both announcement regions without any visible content when idle (R-01)", () => {
    const { html } = operations();
    expect(html).toContain('<div class="export__live" role="status"></div>');
    expect(html).toContain('<div class="export__alert" role="status" data-passing="true"></div>');
    expect(html).not.toContain("export__status");
  });

  test("keeps routine copy results in the header (R-03)", () => {
    const { html } = operations({ notice: { tone: "success", text: "Announcement copied." } });
    expect(html).toMatch(/export__live" role="status"><span class="inline-note">.*Announcement copied\./);
    expect(html).toContain('<div class="export__alert" role="status" data-passing="true"></div>');
  });

  test("presents a missing wheel link as information, and other omissions as warnings (R-04)", () => {
    const optional = operations({ message: { text: "x", warnings: [WHEEL_URL_MISSING] } });
    expect(optional.text).toContain("Wheel link omitted");
    expect(optional.html).not.toContain("export__warning");
    const broken = operations({ message: { text: "x", warnings: ["The saved wheel URL is invalid. The link is omitted."] } });
    expect(broken.html).toContain("export__warning");
    expect(broken.text).not.toContain("Wheel link omitted");
  });

  test("hides only the body when collapsed, keeping recovery, template access, and expansion (R-07)", () => {
    const view = operations({
      previewCollapsed: true, canRetry: true, notice: { tone: "error", text: "Queue advanced. Clipboard copy failed." },
    });
    expect(view.html).toMatch(/id="preview-body"[^>]*hidden=""/);
    expect(view.html).toContain('aria-label="Show preview"');
    expect(view.html).not.toContain("Preview mode");
    for (const label of ["Retry copy", "View announcement", "Edit template", "Full preview", "Advance &amp; Copy"]) {
      expect(view.html).toContain(label);
    }
    expect(operations().html).toContain('aria-label="Hide preview"');
  });

  test("has no mention format label, because mentions no longer have a setting", () => {
    expect(operations().html).not.toMatch(/Plain usernames|ID mentions|experimental/i);
  });
});

const preview = (overrides: Partial<Parameters<typeof AnnouncementDialog>[0]> = {}) => render(<AnnouncementDialog
  title="Announcement preview" explanation="" text={"# Title\n- a\\_b  \n\nend"} warnings={[WHEEL_URL_MISSING]} mode="rendered"
  setMode={nothing} onClose={nothing} configureWheel={nothing} copy={{ label: "Copy announcement", run: nothing }}
  {...overrides} />);

describe("expanded preview", () => {
  test("mounts both views in one stage in either mode (R-21)", () => {
    for (const mode of ["rendered", "exact"] as const) {
      const { html } = preview({ mode });
      expect(html.match(/data-shown="true"/g)).toHaveLength(1);
      expect(html).toContain("preview-stage__sizer");
      expect(html).toContain("<textarea");
    }
  });

  test("holds the exact payload, character for character, in both modes (R-22)", () => {
    for (const mode of ["rendered", "exact"] as const) {
      const field = preview({ mode }).html.match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)?.[1];
      expect(field).toBe("# Title\n- a\\_b  \n\nend");
    }
  });

  test("offers a primary Copy announcement and a secondary Close (R-22)", () => {
    const { html, text } = preview();
    expect(text).toMatch(/Select all text .*Close .*Copy announcement/);
    expect(html).toMatch(/class="button">Close/);
    // Select all keeps its place in Rendered, so the footer does not move between views.
    expect(html).toContain('class="button is-reserved"');
    expect(preview({ mode: "exact" }).html).not.toContain("is-reserved");
  });

  test("offers no copy for an unsaved draft (R-26)", () => {
    const { text } = render(<AnnouncementDialog title="Unsaved draft preview" explanation="" text="draft" warnings={[]} mode="exact"
      setMode={nothing} onClose={nothing} configureWheel={nothing} />);
    expect(text).not.toContain("Copy announcement");
    expect(text).toContain("Select all text");
  });

  test("shows a failed copy with a manual route", () => {
    const { text } = preview({ notice: { tone: "error", text: "Clipboard copy failed. Queue unchanged." } });
    expect(text).toContain("To copy it yourself, use Exact text and Select all text.");
  });
});

describe("template editor (R-23, R-25)", () => {
  const editor = () => render(<TemplateScreen snapshot={session(["alpha", "bravo"])}
    message={{ text: "x", warnings: [WHEEL_URL_MISSING] }} previewMode="rendered" setPreviewMode={nothing}
    apply={() => undefined} importDesign={nothing} />);

  test("describes every insertable field and links each button to its description", () => {
    const { html, text } = editor();
    for (const [token, help] of Object.entries(FIELD_HELP)) {
      expect(html).toContain(`aria-describedby="field-help-${token}"`);
      expect(text).toContain(help);
    }
  });

  test("offers a draft preview only for unsaved edits, and treats the wheel link as information", () => {
    const { html, text } = editor();
    expect(html).toMatch(/disabled=""[^>]*>Preview draft/);
    expect(text).toContain("Wheel link omitted");
    expect(html).not.toContain("note--warning");
    expect(html).toContain('class="card__heading"');
  });
});

describe("bulk entry totals (R-17)", () => {
  test("sit once, in the dialog footer", () => {
    const { html } = render(<AddSingersDialog snapshot={session(["alpha"])} setDraft={nothing} add={nothing}
      onClose={nothing} goToHeld={nothing} result=""
      draft={{ ...EMPTY_DRAFT, mode: "several", text: "bravo, alpha\ntwo words" }} />);
    expect(html.match(/1 ready · 1 needs attention · 1 skipped/g)).toHaveLength(1);
    expect(html.indexOf("1 ready")).toBeGreaterThan(html.indexOf('class="dialog__footer"'));
  });

  test("does not offer to add someone already in the session as a plain addition (R-16)", () => {
    const { html, text } = render(<AddSingersDialog snapshot={session(["alpha"])} setDraft={nothing} add={nothing}
      onClose={nothing} goToHeld={nothing} result="" draft={{ ...EMPTY_DRAFT, name: "alpha" }} />);
    expect(text).toContain("alpha is already in this session (Now Playing).");
    expect(html).toMatch(/type="submit"[^>]*aria-disabled="true"/);
  });
});

describe("import review and replacement", () => {
  const review = (snapshot: Snapshot, active: string[], held: string[] = []) => render(<ImportReview revision="r1"
    snapshot={snapshot} incoming={{ key: 1, kind: "review", choices: {}, handoff: {
      format: "rhapsode-session", version: 2, createdAt: "2026-12-01T10:00:00.000Z",
      guests: [], performedSongIds: [], catalog: { musicals: [], sagas: [], characters: [], songs: [] },
      queue: { active: active.map((username) => ({ username })), held: held.map((username) => ({ username })) },
    } }} disabled={false} cancelDisabled={false} problem={null} choose={nothing} confirm={nothing} cancel={nothing}
    exportCurrent={nothing} editSingers={nothing} exportNotice={null} />);

  test("summarizes the directory impact before the waiting list, with a way to the details (R-28, R-29)", () => {
    const { html, text } = review(session(["alpha"]), ["alpha", "newcomer"]);
    expect(text).toContain("1 matched · 1 new singer");
    expect(text).toContain("needs a separate confirmation");
    expect(html.indexOf("impact-heading")).toBeLessThan(html.indexOf(">Waiting "));
    expect(text).toContain("Review details");
    expect(html).toContain('id="changes-heading" tabindex="-1"');
  });

  test("sends conflicts to the identity review and blocks the import (R-28, R-29)", () => {
    const base = session(["alpha"]);
    const twins: Snapshot = { ...base, durable: { ...base.durable, directory: [
      ...base.durable.directory,
      { id: "t1", username: "twin", discordUserId: "111111111111111111" },
      { id: "t2", username: "twin", discordUserId: "222222222222222222" },
    ] } };
    const { html, text } = review(twins, ["twin", "newcomer"]);
    expect(text).toContain("0 matched · 1 new singer · 1 needs review");
    expect(text).toContain("Review conflicts");
    expect(text).toContain("Needs review");
    expect(html).toContain('id="identity-review-heading" tabindex="-1"');
    expect(html).toMatch(/disabled=""[^>]*>Continue to replace/);
  });
});

describe("directory and settings", () => {
  const records = [
    { id: "a", username: "marrow.lark", aliases: ["Lark"], discordUserId: "100000000000000101" },
    { id: "b", username: "tidewright", aliases: ["TideWright#0042"] },
  ];

  test("lists identities username first with Edit and a menu, not open forms (R-35 to R-37, R-39)", () => {
    const { html, text } = render(<DirectoryPanel singers={records} apply={() => undefined} reveal={null} />);
    expect(text).toMatch(/2 singers .*marrow\.lark Alias: Lark · ID 100000000000000101 .*tidewright Alias: TideWright#0042/);
    expect(html).toContain('aria-label="Edit marrow.lark"');
    expect(html).toContain('aria-label="More actions for tidewright"');
    expect(html).not.toContain("<form");
    expect(text).not.toContain("Delete");
  });

  test("tells an empty directory apart", () => {
    const { text, html } = render(<DirectoryPanel singers={[]} apply={() => undefined} reveal={null} />);
    expect(text).toContain("No singers are saved yet. Use Add singer to register one, or add singers to the queue.");
    // The directory can be filled without the queue: Add singer is there even when it is empty.
    expect(html).toContain("Add singer</button>");
  });

  test("sizes the duration field to its number with a unit, and states local-first accurately (R-40, R-41)", () => {
    const { html, text } = render(<SettingsScreen settings={emptySnapshot().durable.settings} sections={[]} saveDuration={nothing}
      saveTheme={nothing} saveHoldReturn={nothing} saveGroupRotation={nothing} exportBackup={nothing} restoreBackup={nothing} />);
    expect(html).toContain('class="duration-form"');
    expect(text).toContain("seconds");
    expect(html).toContain('value="120"');
    expect(text).toContain("does not automatically upload your saved session data or post announcements to Discord");
    expect(text).toContain("transfers the included information to its recipient");
    expect(text).not.toContain("Nothing is sent to a server");
  });
});
