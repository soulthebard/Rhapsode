/**
 * Component checks on server-rendered markup: names, states, and what is left
 * out. Focus, keyboard, layout, and clipboard behavior need a real browser and
 * are recorded in docs/phase-4.md.
 */
import { effectiveCatalog } from "./domain/catalog";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { AddSingersDialog, EMPTY_DRAFT, unfinishedEntries } from "./add-singers";
import { AnnouncementView } from "./announcement-preview";
import { AppHeader } from "./app-header";
import { Dashboard } from "./dashboard";
import { emptySnapshot } from "./domain/model";
import type { Snapshot } from "./domain/model";
import { readinessView } from "./domain/readiness";
import { addToSession, chooseSong, updateQueue } from "./domain/session-actions";
import { ExportPanel } from "./export-panel";
import { SettingsScreen } from "./settings-screen";
import { ImportReview, PREPARING, ShareSurface } from "./handoff-panel";
import type { SessionShare } from "./handoff-panel";
import { menuIndex } from "./ui/menu";

const nothing = () => undefined;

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

const render = (markup: Parameters<typeof renderToStaticMarkup>[0]) => {
  const html = renderToStaticMarkup(markup);
  return {
    html,
    text: html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " "),
    /** The opening tag of the first button whose data-focus or accessible name matches. */
    tag: (marker: string) => html.match(new RegExp(`<button[^>]*(?:data-focus|aria-label)="${marker}"[^>]*>`))?.[0] ?? "",
  };
};

const dashboard = (snapshot: Snapshot) => render(<Dashboard snapshot={snapshot} run={() => undefined} readiness={null}
  feedback={null} openAdd={nothing} addDraftCount={0} openDirectory={nothing} suppressSurfaces={false}
  holdingOpen setHoldingOpen={nothing} importQueue={nothing} clearQueue={nothing} clearUnavailable={false} resetCounts={nothing} resetUnavailable={false}
  editSinger={() => undefined} performance={{ catalog: effectiveCatalog(), disabled: false, locked: false, saveWheelSkip: nothing, choose: nothing, clearSong: nothing, selectSolo: nothing, openCast: nothing }} />);

describe("dashboard", () => {
  test("shows the current singer, the next singer, and numbers the waiting list without repeating Now Playing", () => {
    const view = dashboard(session(["alpha", "bravo", "charlie"], ["delta"]));
    expect(view.text).toContain("Now playing alpha");
    expect(view.text).toContain("Next in line bravo");
    expect(view.text).toContain("Queue 2 waiting");
    const waiting = view.html.match(/aria-label="Waiting singers">(.*?)<\/ol>/)?.[1] ?? "";
    expect(waiting).toContain("bravo");
    expect(waiting).not.toContain(">alpha<");
    expect(view.text).toContain("Holding 1");
    expect(view.html).toContain('aria-label="Return delta"');
    for (const name of ["alpha", "bravo", "charlie"]) expect(view.html).not.toContain(`@${name}`);
  });

  test("keeps Add singer in the queue header and gives each icon-only control a name", () => {
    const view = dashboard(session(["alpha", "bravo"]));
    expect(view.html).toContain('data-focus="add-singer"');
    expect(view.html).toContain('aria-label="Actions for bravo"');
    expect(view.html).toContain('aria-label="More actions for alpha"');
    // Drag handles are for pointers only; the row menu is the accessible route.
    expect(view.html).toMatch(/<span class="grip" draggable="true" aria-hidden="true"/);
    // The queue has no fields of its own. The only one on the dashboard is the song search.
    expect(view.html.match(/<input/g)).toHaveLength(1);
    expect(view.html).toContain('type="search"');
  });

  test.each([
    ["empty", session([]), "The queue is empty. Add a singer to begin."],
    ["single singer", session(["alpha"]), "No one is waiting after the current singer."],
    ["holding only", session([], ["alpha"]), "No one is in the rotation. Return a held singer or add one."],
  ])("explains the %s state and keeps Add singer available", (_name, snapshot, message) => {
    const view = dashboard(snapshot);
    expect(view.text).toContain(message);
    expect(view.tag("add-singer")).not.toContain("disabled");
    if (!snapshot.session.queue.active.length) {
      expect(view.text).toContain("No current singer");
      for (const id of ["current-hold", "current-boot", "current-skip"]) expect(view.tag(id)).toContain("disabled");
    }
  });

  test("tells apart two accounts that share a username", () => {
    const base = session([]);
    const snapshot: Snapshot = {
      ...base,
      durable: { ...base.durable, directory: [
        { id: "a", username: "twin", discordUserId: "111111111111111111" },
        { id: "b", username: "twin", discordUserId: "222222222222229999" },
      ] },
      session: { ...base.session, queue: { active: [{ id: "1", singerId: "a" }, { id: "2", singerId: "b" }], held: [] } },
    };
    expect(dashboard(snapshot).text).toContain("ID …9999");
    expect(dashboard(session(["alpha", "bravo"])).html).not.toContain("singer-hint");
  });

  test("an uncommitted song browser holds a search, one source button, and the results with Choose in the highlighted row, and nothing else", () => {
    const markup = dashboard(session(["alpha", "bravo"], ["charlie"])).html;
    expect(markup).toContain('aria-label="Search songs"');
    expect(markup).toContain('aria-label="Song source: EPIC: The Musical"');
    // Choose is in the highlighted row, not in a footer, and the old footer button is gone.
    expect(markup).toMatch(/<div[^>]*role="row"[^>]*data-current="true"[\s\S]*?<button[^>]*aria-label="Choose “[^”]+”"[^>]*>Choose</);
    expect(markup.match(/>Choose</g)).toHaveLength(1);
    // The results are a grid, because a listbox may own only options and the highlighted row holds a button. The search field
    // says what it controls, and no part of the list claims to be an option or a listbox.
    expect(markup).toMatch(/role="combobox"[^>]*aria-haspopup="grid"[^>]*aria-controls="([^"]+)"/);
    expect(markup).toMatch(/role="grid" aria-label="Songs"/);
    expect(markup).not.toMatch(/role="listbox"[^>]*aria-label="Songs"/);
    expect(markup).not.toMatch(/<li[^>]*picker__/);
    expect(markup).not.toContain("Confirm song");
    // No filter selects, no Cancel button, no instructional prose, no Unspecified badge.
    expect(markup).not.toContain("<select");
    expect(markup).not.toMatch(/>Cancel</);
    expect(markup).not.toMatch(/Unspecified|Browsing does not change|Pick a song|they sing it solo/);
    expect(markup).not.toMatch(/fullscreen|import existing/i);
    // The wheel is only a launcher here. The working wheel opens in a modal, so no Spin control is on the dashboard.
    expect(markup).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>[\s\S]*?Song wheel/);
    expect(markup).not.toMatch(/>Spin|>Pick 3</);
  });

  test("a committed song has icon buttons beside its title, the mode buttons, and no Edit cast or Copy cast", () => {
    const base = session(["alpha", "bravo"]);
    const chosen = chooseSong(base, [], "epic:song:full-speed-ahead").change;
    if (!chosen) throw new Error("no change");
    const markup = dashboard(chosen.snapshot).html;
    expect(markup).toContain('aria-label="Change song"');
    expect(markup).toContain('title="Change song"');
    expect(markup).toContain('aria-label="Clear song"');
    expect(markup).toContain('title="Clear song"');
    expect(markup).not.toMatch(/>Change song<|>Clear song<|Edit cast|Copy cast/);
    expect(markup).toMatch(/aria-pressed="true"[^>]*>Solo</);
    expect(markup).not.toContain("Performance: ");
    expect(markup).not.toMatch(/sings every role/);
    expect(markup).not.toContain('placeholder="Search songs"');
  });
});

const operations = (overrides: Partial<Parameters<typeof ExportPanel>[0]> = {}) => render(<ExportPanel
  message={{ text: "# Now Playing: @alpha", warnings: [] }} previewMode="rendered"
  setPreviewMode={nothing} notice={null} canRetry={false} dismissNotice={nothing} canAdvance undoDescription={undefined}
  advance={nothing} copy={nothing} advanceAndCopy={nothing} retry={nothing} viewFailed={nothing} undo={nothing}
  editTemplate={nothing} expand={nothing} {...overrides} />);

describe("export surface", () => {
  test("keeps Advance, Copy, and Advance & Copy distinct and in order after Undo", () => {
    const { text } = operations();
    expect(text).toMatch(/Undo.*Advance.*Copy.*Advance &(amp;)? Copy/);
  });

  test("disables advancing and Undo when they do not apply, while Copy stays available", () => {
    const view = operations({ canAdvance: false });
    for (const id of ["action-advance", "action-advance-copy", "action-undo"]) expect(view.tag(id)).toContain("disabled");
    expect(view.tag("action-copy")).not.toContain("disabled");
    expect(operations({ undoDescription: "bravo is on hold." }).html).toContain("Reverses: bravo is on hold.");
  });

  test("offers recovery with a failed copy and a dismissal for other warnings", () => {
    const failed = operations({ notice: { tone: "error", text: "Queue advanced. Clipboard copy failed." }, canRetry: true });
    expect(failed.text).toContain("Retry copy");
    expect(failed.text).toContain("View announcement");
    const retired = operations({ notice: { tone: "warning", text: "The earlier failed copy can no longer be retried." } });
    expect(retired.text).not.toContain("Retry copy");
    expect(retired.text).toContain("Dismiss");
  });

  test("Exact text shows the payload as generated and Rendered never creates live markup from it", () => {
    const hostile = '# Title\n<img src="x" onerror="y">\n[web](https://example.test) <@123456789012345678>';
    const exact = render(<AnnouncementView text={hostile} mode="exact" />).html;
    expect(exact).toContain("# Title\n&lt;img src=&quot;x&quot; onerror=&quot;y&quot;&gt;");
    const rendered = render(<AnnouncementView text={hostile} mode="rendered" />).html;
    expect(rendered).not.toMatch(/<(img|a|script|iframe)\b/);
    expect(rendered).toContain("&lt;img");
    expect(rendered).toContain("@ID 123456789012345678");
  });
});

describe("header and navigation", () => {
  const header = (screen: "dashboard" | "settings", running: boolean) => render(<AppHeader screen={screen} navigate={nothing} appearance="dark" toggleAppearance={nothing}
    ready sessionItems={[]} showTimer={screen !== "dashboard"}
    readiness={readinessView(running ? { kind: "running", deadlineMs: 90_000 } : { kind: "inactive" }, 0, 120_000, true)} />);

  test("offers one Session menu and only existing destinations, with no separate Share session button", () => {
    const view = header("dashboard", false);
    expect(view.tag("session-menu") || view.tag('aria-label="Session"')).toContain('aria-haspopup="menu"');
    expect(view.html).toContain('aria-label="Session"');
    expect(view.text).toContain("Session");
    expect(view.html).not.toContain("Session options");
    expect(view.html).not.toMatch(/>Share session</);
    expect(view.html).toContain('aria-label="Singers"');
    expect(view.html).toContain('aria-label="Settings"');
    expect(view.text).not.toContain("Catalog");
  });

  test("keeps the horizontal lockup with the full, balanced lyre (Refinement A), hidden from assistive technology", () => {
    const { html, text } = header("dashboard", false);
    // The canonical geometry from the branding specification, written out so that a change to it is deliberate.
    expect(html).toContain('d="M29 23 L23 48 Q23 77 60 95 Q97 77 97 48 L91 23 M26 40 H94 M46 41 V76 M60 41 V84 M74 41 V76"');
    // The narrow compact outline (Refinement B) is no longer used.
    expect(html).not.toContain("M40 21 L34 48");
    expect(html).toMatch(/<svg class="lyre"[^>]*aria-hidden="true"/);
    expect(text).toContain("Rhapsode");
    // The mark comes before the wordmark inside the one button that returns to the dashboard.
    expect(html).toMatch(/aria-label="Rhapsode, dashboard"[^>]*><svg class="lyre".*<\/svg><span class="brand__name">Rhapsode<\/span>/);
  });

  test("shows a read-only readiness status only away from the dashboard while active", () => {
    expect(header("settings", true).html).toContain("Readiness Running, 01:30 remaining. Return to Now Playing.");
    expect(header("settings", false).html).not.toContain("timer-chip");
    expect(header("dashboard", true).html).not.toContain("timer-chip");
    expect(header("settings", true).html).toContain('aria-current="page"');
  });

  test("keeps full backups under Data & storage in Settings, apart from session sharing and export", () => {
    const { text } = render(<SettingsScreen settings={emptySnapshot().durable.settings} sections={[]} saveDuration={nothing}
      saveTheme={nothing} saveHoldReturn={nothing} saveGroupRotation={nothing} exportBackup={nothing} restoreBackup={nothing} />);
    expect(text).toContain("Export saved backup");
    expect(text).toContain("Data & storage");
    expect(text).toContain("A full backup");
    expect(text).toContain("A session export");
    expect(text).toContain("Share session");
  });

  test("About & support links the repository, the issue tracker and the Discord profile, beside the license links", () => {
    const { html } = render(<SettingsScreen settings={emptySnapshot().durable.settings} sections={[]} saveDuration={nothing}
      saveTheme={nothing} saveHoldReturn={nothing} saveGroupRotation={nothing} exportBackup={nothing} restoreBackup={nothing} />);
    const about = html.match(/<section[^>]*aria-labelledby="about-heading">(.*?)<\/section>/)?.[1] ?? "";
    const links = [...about.matchAll(/<a href="([^"]+)"([^>]*)>([^<]*)<\/a>/g)]
      .map(([, href, attributes, text]) => ({ href, attributes, text }));
    expect(links.map(({ text, href }) => [text, href])).toEqual([
      ["GitHub repository", "https://github.com/soulthebard/Rhapsode"],
      ["Report an issue", "https://github.com/soulthebard/Rhapsode/issues"],
      ["soulbrother_a", "https://discord.com/users/281928630643326987"],
      ["Marcellus license", "licenses/Marcellus-OFL.txt"],
      ["IBM Plex Sans license", "licenses/IBM-Plex-Sans-OFL.txt"],
      ["Third-party notices", "licenses/THIRD-PARTY-NOTICES.txt"],
    ]);
    for (const { attributes } of links) {
      expect(attributes).toContain('target="_blank"');
      expect(attributes).toContain('rel="noreferrer"');
    }
    expect(about).toContain("About &amp; support");
  });
});

describe("session sharing and import", () => {
  const data: SessionShare = {
    revision: "r1", link: "https://example.test/#session=1.abc", createdAt: "2026-12-01T10:00:00.000Z",
    current: "alpha", waiting: 2, held: 1,
  };
  const share = (changes: Partial<SessionShare>, stale = false) => render(<ShareSurface anchor={null as never}
    share={{ ...PREPARING, data: { ...data, ...changes } }} stale={stale} busy={false}
    copy={nothing} refresh={nothing} downloadFile={nothing} onClose={nothing} />);

  test("describes a snapshot and warns about long links", () => {
    const view = share({});
    expect(view.text).toContain("snapshot, not a live connection");
    expect(view.text).toContain("Now playing alpha · 2 waiting · 1 on hold");
    expect(view.text).not.toContain("may be cut off");
    expect(share({ link: `https://example.test/${"a".repeat(2000)}` }).text).toContain("may be cut off");
  });

  test("offers the file when no usable link exists, and requires a refresh for a stale snapshot", () => {
    const long = share({ link: null });
    expect(long.text).toContain("too long for a link");
    expect(long.text).not.toContain("Copy session link");
    expect(long.html).toMatch(/button--primary"[^>]*>Export session file/);
    const stale = share({}, true);
    expect(stale.text).toContain("Refresh snapshot");
    expect(stale.html).toMatch(/disabled=""[^>]*>Copy session link/);
  });

  const review = (snapshot: Snapshot, active: string[]) => render(<ImportReview revision="r1" snapshot={snapshot}
    incoming={{ key: 1, kind: "review", choices: {}, handoff: {
      format: "rhapsode-session", version: 2, createdAt: "2026-12-01T10:00:00.000Z",
      guests: [], performedSongIds: [], catalog: { musicals: [], sagas: [], characters: [], songs: [] },
      queue: { active: active.map((username) => ({ username })), held: [{ username: "held_one" }] },
    } }}
    disabled={false} cancelDisabled={false} problem={null} choose={nothing} confirm={nothing} cancel={nothing}
    exportCurrent={nothing} editSingers={nothing} exportNotice={null} />);

  test("previews every incoming singer without working queue controls", () => {
    const names = Array.from({ length: 60 }, (_, index) => `incoming_${index}`);
    const view = review(session([]), names);
    for (const name of [...names, "held_one"]) expect(view.text).toContain(name);
    expect(view.html).not.toContain("draggable");
    expect(view.html).not.toContain('aria-haspopup="menu"');
    expect(view.text).toContain("Import session");
    expect(view.text).not.toContain("Continue to replace");
  });

  test("asks for a separate replacement step when a local session exists", () => {
    expect(review(session(["alpha"]), ["bravo"]).text).toContain("Continue to replace");
  });
});

describe("singer entry", () => {
  const dialog = (draft: typeof EMPTY_DRAFT, snapshot = session(["alpha"])) => render(<AddSingersDialog snapshot={snapshot}
    draft={draft} setDraft={nothing} add={nothing} onClose={nothing} goToHeld={nothing} result="" />);

  test("opens on a single combobox with the optional Discord ID field", () => {
    const view = dialog(EMPTY_DRAFT);
    expect(view.html).toContain('role="combobox"');
    expect(view.text).toContain("Discord ID (optional)");
  });

  test("labels the two single-entry fields briefly, and keeps the Discord ID optional", () => {
    const view = dialog(EMPTY_DRAFT);
    expect(view.html).toMatch(/<label class="field">Username \(the @\)<input /);
    expect(view.html).toMatch(/<label class="field"><span>Discord ID <span class="muted">\(optional\)<\/span><\/span><input /);
    expect(view.text).not.toContain("Username or Discord ID");
    // Neither field is required, so the form never blocks on a missing Discord ID.
    expect(view.html).not.toMatch(/<input[^>]*\brequired\b/);
  });

  test("reviews a mixed list and counts only entries that can be added", () => {
    const draft = { ...EMPTY_DRAFT, mode: "several" as const, text: "bravo, alpha\n223456789012345678, two words" };
    const view = dialog(draft);
    expect(view.text).toContain("1 ready · 2 need attention · 1 skipped");
    expect(view.text).toContain("Add 1 singer");
    expect(view.text).toContain("Skipped · Now Playing");
    expect(view.html).toContain('aria-label="Username for Discord ID 223456789012345678"');
    expect(unfinishedEntries(session(["alpha"]), draft)).toBe(2);
  });
});

test("menu arrow keys wrap, and Home and End jump to the edges", () => {
  expect(["ArrowDown", "ArrowUp", "Home", "End", "a"].map((key) => menuIndex(key, 0, 3))).toEqual([1, 2, 0, 2, undefined]);
  expect(menuIndex("ArrowDown", 2, 3)).toBe(0);
  expect(menuIndex("ArrowDown", 0, 0)).toBeUndefined();
});
