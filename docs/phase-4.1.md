# Phase 4.1 implementation: Discord announcement importer

**Status:** **closed. Formally approved on 2026-12-01.** See the [formal approval](#formal-approval) and the [closeout verification](#closeout-verification). The implementation was committed as `caafa86`, and later published and deployed in [Phase 4.5](phase-4.5.md).

## Formal approval

The project owner accepted the implementation report and its five documented decisions, and the Rhapsode Design Lab granted formal visual approval on 2026-12-01 after inspecting all 31 implementation screenshots.

- No further design refinement cycle is required.
- The accepted decisions are the version 4 snapshot, the global mention format, the unfinished-import banner, the provisional preview names, and the touch field sizes. The [decisions](#deviations-and-decisions-to-confirm) below are unchanged.
- The global mention preference, the explicit acknowledgement of formatting losses, the snapshot migration, the provisional preview labeling, and the documented accessibility limits are preserved.
- This is visual approval of an implementation checkpoint. It is not a WCAG conformance claim or a statement of release readiness, and the [limits](#what-is-not-shown) stay open.

Two non-blocking visual concerns were recorded in the [backlog](backlog.md#approved-non-blocking-refinements): narrow-screen preview navigation alignment, and wrapping of long Discord IDs and the labels beside them.

## Closeout verification

Done after approval, with the existing test and screenshot infrastructure.

- **Resolving a provisional identity updates both previews together.** Executed, with one added browser test in Both mode. Before a decision, the queue preview shows the source text with **Needs a decision** and the announcement shows a placeholder, and the result is marked not final. Typing a username changes both to that username in the same step, with the directory impact updated. Accepting the formatting note on the ID mention clears the not-final label without changing the output. Excluding the mention changes both again. The queue preview promotes the next singer to Now Playing, says so, and the announcement shows the same shift.
- **The Both-mode confirmation names both templates and says the new one is activated.** Executed, with the existing test extended. The table shows **Template in use** as the current template name and the incoming name followed by "(new)". The text says the new template is saved and becomes the template in use, and the action is **Replace session and use template**.
- **Screenshots.** Actual Both-mode captures were taken for the source, the recognized review, the confirmation, and a review with a provisional identity before and after it is decided. They are named `B1` to `B6` in the review folder. **Correction:** three of the 31 captures sent for review, `02`, `02b`, and `03`, were named "both" but were taken in Queue only mode, so none of them showed the Both-mode confirmation. They are renamed `…queue-only…`. The other captures were taken in the mode their names give. The approval was given on that set, so the Both-mode confirmation was inspected through the new captures after it.
- **Observation, not changed.** If the manager excludes the only Current mention in Both mode, the staged template has no Current field left, because the excluded text and its field go together. The session still promotes the next singer, and the screen says so, but nothing says the template no longer shows Now Playing. The announcement preview then reads `On the mic:` with nothing after it. The manager can see it in the preview and the template source. No change was made, because this closeout is not a refinement cycle. The owner accepted it as a [non-blocking backlog item](backlog.md#approved-non-blocking-refinements): tell the manager when a correction removes a recognized field, without restoring it or requiring any template to show the current singer.

The standard suite was run again after the test additions, as listed in the [verification](#verification) table.

**Contract:** [Discord announcement import design](discord-announcement-import-design.md), the approved interaction design with acceptance checks I-01 to I-20. It supplements [Handoff 01](ui-ux.md), [Handoff 01.1](handoff-01.1.md), and the [Holding supplement](requirements.md#design-handoffs). The file was copied unchanged from the owner's Downloads folder, where it was named `discord-announcement-import-design.md`, without the "(1)" that the assignment used. No other copy was found.

**Baseline:** `4e66df0`, with 351 Vitest tests and 10 Playwright tests. The owner's pending changes to `AGENTS.md` and `.claude/settings.json` on AI commit attribution are preserved and untouched.

## What a manager can do

Paste an announcement they already post in Discord, then choose what to bring over:

| Mode | Saved template | Session | Directory | Readiness and Undo |
| --- | --- | --- | --- | --- |
| Template only | New named template, now in use | Unchanged | Unchanged, and the example names are never looked up | Unchanged |
| Queue only | Unchanged | Replaced | Only the new singers the manager reviewed are added | Inactive, and Undo is cleared |
| Both | New named template, now in use | Replaced | As Queue only | As Queue only |

Entry points: **Import Discord announcement…** in Session options (starts in Queue only), **Import Existing Design** in the template editor (starts in Template only), and **Import an existing Discord queue** in the empty queue (starts in Queue only). All three open one screen, and every mode stays available there. No other button or navigation item was added.

The screen has two steps:

1. **Paste.** A labeled text box, a character count, the mode with what each choice does, and **Recognize announcement**. Recognition runs only when chosen, in the browser, with no network. Text over 32,000 characters is refused with an explanation and is never cut. A line over 600 characters is kept as text and not read for singers.
2. **Review.** Two columns when 896 px or wider: the mapping, and the result it would produce. A single column below that, with **Go to preview** and a footer that stays in reach. The footer says what blocks the import, or that it is ready, and holds the one action for the mode.

### Review

- **Sections.** Each recognized part of the source is a card with its role, line range, singer count, a sample of the source, and **Details** for every source line and singer. A role can be changed from the card. Recognition suggests Current, Next in line, Waiting, and Held. Anything else is static text and is kept as written. Blank space between sections is not shown as a section.
- **Individual singers** can follow their section or take their own role, including static or excluded. A section change never replaces an individual choice, and **Restore suggestion** says how many own roles it resets.
- **Adjust section** makes any run of lines one section with one role, which splits or combines neighbors, and lets the manager pick the singer text out of a line. Every correction works from the keyboard, with no drag or hover.
- **Summary.** Counts are kept apart: mapping questions, identities, conflicts, formatting changes, and static names. These are not counts of singers. **Next item to resolve** moves focus to the next open item, and a filter shows only sections that still need something. When a correction removes the control that had focus, focus moves to the next open item.
- **Identity** uses the existing resolver and the Add singers controls: an unknown Discord ID asks for a username, ambiguous matches ask which record, and a saved nickname never verifies an identity. A repeated singer is never merged or dropped silently. The manager excludes the mention they choose.
- **Template output** shows detected row formats with compact controls, and every formatting loss must be accepted before the template can be saved.

### Preview and applying

- Queue modes show Now Playing, Next in line, the waiting order, Holding, and the directory impact. A row that still needs a decision says so.
- Template modes show Rendered and Exact text from the same generated output, an expanded view without Copy, and the reusable template source separately. Template only uses made-up sample singers. Both uses the incoming queue. A preview with open items is marked as not final.
- A new template name is required and checked by the existing template rules. An existing name, including the default's, is refused.
- **Replacing a session** uses the existing replacement confirmation, now shared with session link import. It compares the current and incoming sessions, adds a **Template in use** row in Both mode, and offers **Export current session file**. Focus starts on **Back**. There is no nested dialog. The confirmation is not shown when the session is empty.
- **Applying** saves one change in one write. A failed or stale write saves nothing, keeps the review, and leaves the timer and Undo history as they were.
- **Draft.** The unfinished import lives in memory. Leaving the screen keeps it, and every other screen shows a banner with **Return to import** and **Discard import…**. Cancel with entered text asks first. Reloading the page discards the draft, and the banner says so. No unsaved-edit warning for page unload was added, which is the existing [backlog item](backlog.md#approved-non-blocking-refinements).
- **Stale review.** If the session, directory, or relevant template settings change after the review, the screen says which, disables applying, and asks the manager to check it again. A change that this mode does not read, such as a theme, is ignored.
- **Template editor.** Applying a template while the editor holds unsaved edits asks first, or lists the loss in the replacement confirmation. Opening the importer never discards them.

## Architecture

| Area | Where |
| --- | --- |
| Recognition, deterministic and local, with bounded patterns | [announcement-recognition.ts](../src/domain/announcement-recognition.ts) |
| Mapping, identities, the Next convention, the three plans, previews, stale checks | [announcement-import.ts](../src/domain/announcement-import.ts) |
| Corrections as pure functions | [announcement-corrections.ts](../src/domain/announcement-corrections.ts) |
| Conversion to a template and its disclosures | [announcement-template.ts](../src/domain/announcement-template.ts) |
| Row formats: validation, rendering, editing | [list-style.ts](../src/domain/list-style.ts), used by [discord-export.ts](../src/domain/discord-export.ts) |
| Screen: source and review, mapping, preview, draft | [import-screen.tsx](../src/import-screen.tsx), [import-mapping.tsx](../src/import-mapping.tsx), [import-preview.tsx](../src/import-preview.tsx), [import-draft.ts](../src/import-draft.ts) |
| Shared replacement confirmation | [replace-session.tsx](../src/replace-session.tsx) |
| Row format controls, in the importer and the template editor | [row-style.tsx](../src/row-style.tsx) |

Decisions:

- **Reuse.** Identity matching is `resolveSinger`, `parseSingerInput`, and `addSingers`, run against an empty session because the import replaces it. The bulk add's skip rules and partial commits are not used. Saving is `changeExport` for the template and one `commitWorkspace` for the whole change.
- **Atomic Both.** Both builds one snapshot and saves it with the existing single-record, revision-checked write. Atomicity comes from that write, not from UI sequencing, and is tested below.
- **Section meaning is the manager's.** A suggestion never becomes a queue entry without being visible. A line that looks like part of a list but holds no readable singer, such as a display name, stays in the list as a blocking item. It is not silently dropped.
- **Next in line.** Both conventions are supported. A separately stated Next singer that the waiting list repeats as its first entry is one queue entry, and a template that repeats it keeps doing so. A different first entry is normally the singers after Next. It is a contradiction only when the manager says the list is the whole list, or when the heading suggests that and the entry differs, which asks the manager to decide. A Next singer repeated further down blocks until one mention is excluded.
- **Static text that names someone** is flagged in template modes, because the name would repeat in every announcement. The manager keeps it, excludes it, or re-maps it.
- **A section heading the manager gives a role** is read as the heading, not as a singer, when it ends like a label or sits above bulleted rows. The screen says so. A name-shaped line is never read as a heading. This was found by a browser test, not by the domain tests (see the trial observations).

## Template schema

Snapshot version 4 adds an optional `lists` field to saved templates:

```text
lists.queue: { prefix, suffix, separator, empty?, numbering?: { start, pad, after }, includesNext }
lists.held:  { prefix, suffix, separator, empty?, numbering?: { start, pad, after } }
```

Everything is literal text, not an expression, a field, or a loop. Each text is limited to 200 characters and one line, and a separator to 20. Unknown properties are rejected.

- **Rendering.** A template without `lists` renders exactly as before. An executed comparison against the Phase 4 renderer across templates, queue sizes, mention modes, and wheel links found identical output. With `lists`, `{{queue}}` writes its own rows from the waiting singers, after Next in line unless `includesNext` is set. `{{held}}` writes only its rows, so the template's own text decides any code block.
- **Migration.** Versions 1, 2, and 3 of saved data and backups are read and migrated in memory. Reading does not rewrite saved data. Backups keep envelope version 1.
- **Compatibility.** The app writes version 4 from the first save. A build from before this phase cannot read version 4 data or restore a new backup. **Inspected:** it treats an unknown version as unreadable and offers recovery without modifying the data. Nothing is deployed, so no manager is affected yet. Session link and file formats are unchanged.
- **The template editor** keeps `lists` when a template is edited and saved, shows its row formats with the same compact controls, and can return a list to the default rows.
- **Not changed.** The mention format, the wheel link, and every other setting. Current and Next followed the manager's saved mention format, and a source ID mention under plain usernames had to be accepted. That setting and the acceptance were removed on 2026-12-01: Current and Next are always an ID mention when the singer has an ID, and `@username` when not. A literal double brace in the source is written with a space between the braces and disclosed. Wheel-link lines in the source stay literal text. List rows are written as usernames, which is disclosed when the source used ID mentions in them.

## Acceptance checks

Evidence categories follow [AGENTS.md](../AGENTS.md). "Executed" means run in this phase. Browser runs used Playwright's headless Chromium on one Windows 11 computer with fictional data.

| ID | Status | Evidence |
| --- | --- | --- |
| I-01 | Met | **Executed.** The browser test starts from each entry point, checks the initial mode, and finds every mode available. Resuming keeps the mode the manager left. |
| I-02 | Met | **Executed.** Recognition is a pure function, tested for identical results from identical input, with hostile input finishing quickly. Every browser test fails on a request that leaves the app. **Inspected:** the importer code makes no network call. |
| I-03 | Met | **Executed.** A recognized announcement is applied from the review, in the browser and keyboard tests, without confirming any singer. |
| I-04 | Met | **Executed.** Domain tests cover role changes, joins and splits, individual choices, restore, singer text, and carry-over. Browser tests make the same corrections. |
| I-05 | Met | **Executed.** Unfamiliar headings and instructions stay static in the domain tests. The browser test gives the unfamiliar section a role by hand. |
| I-06 | Met | **Executed.** Both conventions, a differing first entry, a whole-list heading, and a repeat further down. No separate queue state exists. |
| I-07 | Met | **Executed.** Unknown example IDs are not looked up and block nothing, and nothing about them is saved. |
| I-08 | Met | **Executed.** Unresolved identities, duplicates, conflicts, several Current or Next, and an empty result block both queue modes. The Apply button stays disabled with the reason beside it. |
| I-09 | Met within limits | **Executed.** The default export format converts and re-renders identically, and the approved example, numbering, inline lists, and empty markers convert. Eight kinds of loss are disclosed and need acceptance. **Not shown:** that Discord renders the result the same way. See the limits. |
| I-10 | Met | **Executed.** A hostile announcement stays literal, creates no element, runs no script, and requests nothing. Template syntax in the source is neutralized. |
| I-11 | Met | **Executed.** The Exact view and the expanded view hold the same text. The reusable source is a separate, labeled section. **Inspected:** both views render from one generated string. |
| I-12 | Met | **Executed.** The browser tests compare saved data before and after each mode. New templates are new, named, and in use, and no existing template is overwritten. |
| I-13 | Met | **Executed.** One write holds the template, the session, and the directory. A stale write, and a write that fails inside the transaction, save none of them, at the storage layer and in the browser. |
| I-14 | Met | **Executed.** The confirmation shows both sessions, and in Both mode both template names and that the new one becomes active. It says nothing about performance data when there is none. |
| I-15 | Met | **Executed.** Exporting the current session from the confirmation downloads a file with the current session and not the incoming one. |
| I-16 | Met | **Executed.** Cancel, a failed write, and a stale write leave the saved record equal to what it was. |
| I-17 | Met | **Executed.** After a queue import Undo is disabled and the timer is inactive. After a failed write the timer is still running, and a Template only import leaves both alone. |
| I-18 | Met | **Executed.** Editing the source keeps valid corrections and says how many were reset. Mode changes revalidate. A change from another tab is reported, and applying is disabled until the manager checks the review again. |
| I-19 | Partly shown | **Executed.** A whole import is finished by keyboard, including reaching the footer by Tab. Another test taps through the review at 320 px. Screenshots cover 1920, 1280, 960, 840, and 720 px with a mouse, and 640, 390, and 320 px with touch emulated, with no horizontal overflow. **Not shown:** a screen reader, a real touch device, and a full tab-order audit. This is not a WCAG conformance claim. |
| I-20 | Met within limits | **Executed.** All 351 existing tests and all 10 existing browser tests pass, including the session import tests that now share the confirmation. **Inspected:** the dashboard after an import. **Not re-measured:** the Phase 4 capacity measurements. The only dashboard additions are a link in the empty queue and a banner shown while an import is unfinished. |

## Verification

All run on Windows 11, Node 26.9.0, npm 11.19.1, from this working tree:

| Command | Result |
| --- | --- |
| `npm run lint` | Passed with warnings denied |
| `npm run typecheck` | Passed, covering `src`, `tests/browser`, and `playwright.config.ts` |
| `npm test` | **446 tests in 19 files** passed, 95 more than the 351 before |
| `npm run build` | Passed |
| `npm run test:browser` | **19 tests** passed, 9 more than the 10 before |

The new tests:

- [announcement-import.test.ts](../src/domain/announcement-import.test.ts), 82 tests. Realistic announcements that vary in headings, bullets, numbering, emoji, separators, inline lists, mention syntax, aliases, nicknames, and raw IDs, including formats the recognizer is not expected to understand. Also the Next conventions, duplicates and conflicts, formatting disclosures, hostile input, mode isolation, and correction changes.
- [announcement-import.test.ts](../src/storage/announcement-import.test.ts) in storage, 13 tests. Version 3 data and backups migrate and render as before, version 4 round trips, invalid row formats are rejected, and each mode commits as one record that reloads exactly.
- [discord-import.e2e.ts](../tests/browser/discord-import.e2e.ts), 9 tests. Entry points and draft handling, each mode's effect on saved data, a failed write in Both, provisional identities in both previews, a stale review, corrections by keyboard, a keyboard-only import, a narrow touch screen, and a first queue.

Screenshots for review are kept outside the repository by the project owner.

### What is not shown

- **Discord.** Nothing here shows how Discord renders a converted announcement, or how a mention behaves in its composer. The manual matrix in [discord-feasibility.md](discord-feasibility.md) is still open. The local rendered preview is an approximation.
- **Other browsers and devices.** Only Playwright's Chromium ran. Touch was emulated. No real phone, Firefox, Safari, Chrome, or Edge ran.
- **Accessibility.** No screen reader, no scanner, and no complete tab-order or focus audit ran. Roles and names were exercised through locators, which is not an audit.
- **Language.** Recognition understands English headings and words such as "now singing", "up next", "waiting", and "on hold". Headings in other languages stay static text, with every singer line in them still shown for the manager to map. This follows the design's "perfect automatic recognition is not required", but a non-English announcement will need more manual mapping.
- **Recognition is heuristic.** It was developed against the approved example and the varied announcements in the tests, not a corpus of real ones. Real announcements will show cases it misses, and the review exists for those.
- **Size.** Source text is limited to 32,000 characters and 600 per line.
- **Phase 4 measurements** were not repeated.

## Deviations and decisions to confirm

1. **Snapshot version 4 is always written.** This follows the version 2 to 3 precedent and the [working decision](technical-plan.md#importer-formatting-phase-41). Its effect on older builds is described above.
2. **Mention format stays global.** The design asks to reconcile a per-template mention need without silently changing a global preference. Current and Next follow the saved format, and a source ID mention under plain usernames needs acceptance. There is no per-template mention setting. **Superseded on 2026-12-01:** the mention format was removed, so every singer is mentioned the same way and nothing about it needs acceptance. See the [mention rule](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01).
3. **An unfinished import shows a banner on other screens.** The design asks to protect unsaved work without a full navigation guard. The draft stays in memory when leaving the screen, so no confirmation is needed, and Cancel confirms. The banner copies the existing pattern for a paused session link import, but it takes a row of height on the dashboard while a draft exists.
4. **Preview names for unresolved singers.** Both mode's announcement preview shows a placeholder such as `@unresolved_singer_1` for a singer still needing a decision. It is marked not final.
5. **Touch size.** The importer's own fields are 44 px with touch. The template editor's row format fields keep the editor's existing 36 px.
6. **Export notice state is shared** with the session link import, and is cleared when the confirmation opens.

## Trial observations

For the [trial of the working method](quality-guide.md#trial-in-phases-41-and-5).

- **Requirements missed or preserved.** The product clarification on Next conventions changed the domain before any interface existed, and it is covered by tests of both conventions. Every item in the assignment's attention list has a test. One preserved requirement nearly slipped: template saving in the editor dropped `lists`. It was found while planning the reuse of that screen and fixed before it could lose a manager's formats.
- **Risks found before implementation.** A short premortem of the design found five that shaped the code: confident misreading (so static by default), accidental identity changes (so only reviewed new singers are appended and no record is edited), old templates changing (so the renderer was compared with the previous one), stale reviews, and a non-atomic Both.
- **Avoidable rework.** Three defects were found in my own earlier work and fixed. An unreadable row, such as a display name, ended its list and quietly dropped a singer. Editing a row format counted as accepting every loss, so a loss added later would have been accepted silently. A section heading that the manager gave a role was read as an unreadable singer, which blocked every hand-made section. The first two were found by reading my own code against the design, and the third by a browser test, after domain tests that had not covered a hand-made section. A duplicated warning and a stray empty file in the repository root, from a command that waited for input, were also removed.
- **Verification quality and reproducibility.** The browser tests drive the real screens with the existing guards for page errors and outside requests, and read the saved record directly. The most useful one was the keyboard test of corrections, which found the heading defect. Screenshots came from a throwaway script that is not in the repository.
- **Unnecessary interruptions.** None. No requirement conflict needed escalation.
- **Defects that escaped.** The heading defect escaped the domain tests and was caught by the browser test. No defect is known to remain, but the recognizer's coverage of real announcements is unproven.
- **Usability improvements.** A recognized announcement needs only a role check and one action. A problem announcement shows each issue beside the text that caused it and lets the manager fix it in place, with a count that separates the kinds of issue.
