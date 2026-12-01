# Phase 4 implementation: dashboard

**Status:** **formally approved on 2026-12-01.** Phase 4 was implemented, then refined under [Handoff 01.1](handoff-01.1.md) after the first visual review. See the [formal approval](#formal-approval), then the [refinement results](#refinement-pass-handoff-011). The sections between them record the first implementation as it stood then. The refinement results supersede them where they differ, notably for reserved message space, layout measurements, and observations.

## Formal approval

The project owner granted formal Phase 4 visual approval on 2026-12-01. The Rhapsode Design Lab had completed its final visual review of 12 representative screenshots of the refined implementation, with their measurements file, against [Handoff 01](ui-ux.md) and [Handoff 01.1](handoff-01.1.md).

- No visual defect blocks approval, and no further visual refinement cycle is required.
- Both exploratory dashboard capacity goals were achieved.
- The approved typography, branding, visual hierarchy, queue density, and touch sizing are preserved.
- The representative dashboard, singer addition, announcement preview, session replacement, and directory refinements were accepted.

The captures and measurements file supplied with the refinement report were produced before the [Holding allocation adjustment](#holding-allocation-decision), which the owner had already authorized. The adjustment changes the dashboard only where a short or empty waiting list leaves space free. It was verified separately, and a [repeat measurement](#closeout-verification) reproduced the recorded capacities.

**What approval does not cover.** This is visual approval. It does not establish WCAG conformance or readiness for a production release. Everything listed as [not verified](#refinement-verification) stays open, including browser, accessibility, audio, Discord, and deployment checks. The [backlog](backlog.md#phase-4-outstanding-verification) tracks them. Release verification remains [Phase 8](roadmap.md#phase-8--release-verification-and-official-deployment).

The approved wording in the two handoff documents is unchanged, including their status lines from before implementation.

**Design source:** [UI/UX Specification: Handoff 01](ui-ux.md). The file was not in the repository when work began. With the owner's confirmation, it was copied byte for byte from the owner's Downloads folder to `docs/ui-ux.md`.

**Baseline:** `main` at `9d3d2d1`, clean tree, Phase 3.5 commit `fac1d40` present, 154 tests in eight files, with lint, type-check, and build passing.

## What changed

- **Shell.** Header with the lyre mark and Marcellus wordmark, Share session with an adjacent Session options menu, and Singers and Settings screens. The template editor opens from Edit template. Catalog has no link because it does not exist yet.
- **Dashboard.** Now Playing with Skip, Hold, Boot, and the readiness timer, then Next in Line, the queue with a fixed Add singer button, collapsible holding, the compact Discord preview, and Undo, Advance, Copy, and Advance & Copy. The layout is centered and at most 1,440 px wide. With no performance column yet, the queue takes the full width.
- **Singer entry.** The on-demand workflow described [below](#singer-entry).
- **Timer, export, and sharing.** The Handoff 01 presentation over the existing timer, exporter, clipboard sequence, snapshot format, and import rules.
- **Foundations.** Eleven palettes, derived semantic tokens, locally bundled fonts, a small icon set, and native dialog, popover, and menu components in [src/ui](../src/ui).

Persisted schemas, the backup envelope, the session handoff format and its limits, queue and identity rules, timer transitions, and the commit-before-copy sequence are unchanged. The one data default that changed is the [theme of a new workspace](#theme).

## Reconciliation with established behavior

| Topic | Handoff 01 | Established behavior | Resolution |
| --- | --- | --- | --- |
| Timer Reset and expiry | Reset always restarts. Start is disabled after expiry. | Reset keeps running or paused. After expiry it returns to Inactive. Tested in Phase 3. | **Owner decision, 2026-12-01: keep Phase 3.** Start stays available after expiry, so restarting takes one action. T-05 is a recorded deviation. The Reset label reads "Reset to full duration", which also fits custom durations. |
| Skip | A destination menu: bottom, holding, remove. | Skip means move to the bottom. Hold and Boot are separate commands. | The menu runs the existing three commands. Skip keeps its domain meaning. Skipping to the bottom now takes two actions. |
| Return to Front | Next in line, without replacing the current singer. | "Move to Front" placed the singer in Now Playing. [Phase 1](phase-1.md) left shortcut meaning to later UI decisions. | Front now means next in line. Placing directly into Now Playing remains available under Choose position, through Make now playing, and by dragging onto Now Playing. |
| Failed-copy retry | Distinguish an earlier retry payload from the live preview. | Any saved change discards the retained payload. | The contract is unchanged, so an earlier payload can never coexist with a newer preview. When a save retires a failed copy, the export area says so. |
| Share timing | Generate on open, keep stable, offer refresh. | Each share button read the saved session and then copied. | The surface reads the saved revision once when it opens. Copy writes that exact link from its own click. If the revision on screen changes, Copy is disabled until Refresh snapshot. Export session file reads the saved session again at the time of export. |
| Correcting records during import | Review in a dialog. | Phase 3.5 let the manager edit the directory while the review stayed open, which some collisions require. | A modal dialog would block that, so **Edit singers** pauses the review, shows a banner with Return to review and Cancel import, and keeps the incoming session. |
| Nickname matching | §4.1 lists nicknames among recognized identities. | Identity matching never uses nicknames. | Matching is unchanged. Autocomplete may list a record by nickname, labeled as such, and only an explicit selection chooses it. |
| Preview placement | Above the action bar, full width. | The requirements listed it in a right-hand region. | Handoff 01 is the later approved design. The [requirements](requirements.md#main-dashboard) now say so. |
| Visual identity in Phase 4 | Laurel identity and typography. | The roadmap said to keep the neutral prototype appearance. | The owner's Handoff 01 assignment replaces that line. Adaptive saga behavior, customization, and final branding stay in Phase 7. |

Other limits were confirmed in source: Undo holds 50 actions in memory and clears on reload, restore, import, and New Session. A session link warns above 2,000 characters. The 16,000 limit applies to the encoded fragment value. A snapshot holds up to 500 singers, and the 128 KiB limit applies to a session file and to a decompressed link.

## Singer entry

The detailed workflow was delegated to implementation. **Add singer** opens a dialog with two modes that share one parser, [singer-input.ts](../src/domain/singer-input.ts).

- **One singer** is the default: one combobox and the optional Discord ID field. Enter adds. The dialog stays open with focus in the field for the next name. Compared with the old always-visible field, opening the dialog is one extra action, which the on-demand design requires.
- Suggestions show the canonical username, why another identifier matched, and whether the singer is Now Playing, waiting, or on hold. Choosing a held singer closes the dialog, expands holding, and focuses their Return button.
- **Several** reviews a list as it is typed. Pasting multiple lines into the single field switches to it. Every entry shows **ready**, **needs attention**, or **skipped** with its reason. Only ready entries are added, in input order, as one undo step. The others stay in the box. A finished list closes the dialog. Closing with unfinished entries keeps the draft, and the button shows how many remain.
- Decisions are made on the entry itself: type the username for an unknown ID, pick a record for an ambiguous name, say whether an unquoted comma handle is one singer or several, or remove it.
- Each addition is checked by a dry run of the same `addSingers` rules that commit it, so duplicate and conflict behavior is not reimplemented.

**Probable Discord ID:** 17 to 20 digits with no leading zero. An exact directory ID always matches first. An unmatched probable ID waits for a username, or for the manager to say that it is a username. This holds even when a saved numeric username equals it. Shorter numbers read as usernames. A mention is always read as an ID. Role and channel mentions are refused.

## Theme

Tokens are derived in [theme.ts](../src/domain/theme.ts) using the Handoff 01 formulas, then lightened only where a pairing misses its contrast target. The canonical canvas, surface, and accent values are never altered. The blend base is the configured core fallback, Laurel. No settings fields were added. Settings offers **Laurel** (stored as `adaptive`, which uses the Laurel fallback until songs exist) and **Neutral** (Graphite).

New workspaces now default to `adaptive`. **Data saved by earlier builds stores `neutral`**, a placeholder that no earlier screen let anyone choose. It is honored, so such a browser shows Graphite until Laurel is selected in Settings. It was not migrated, because the stored value cannot be told apart from a deliberate choice without a schema change.

The nine saga palettes and the intensity blends are covered by token tests only. No Phase 4 screen can select them. The 300 ms palette transition is left to Phase 7. In Phase 4 a palette changes only from Settings, and it changes immediately.

## Dependencies

| Package | Requirement served | Why needed | Cost and maintenance |
| --- | --- | --- | --- |
| `@fontsource/marcellus` 5.3.0 | Locally bundled brand typeface (§2.2) | Neither the platform nor the repository had the font, and a network font service is excluded. | OFL-1.1, no dependencies, last registry change 2026-07-19. |
| `@fontsource/ibm-plex-sans` 5.3.0 | Locally bundled interface typeface (§2.2) | Same. | OFL-1.1, no dependencies, last registry change 2026-07-19. |

The owner approved both installs. Versions are pinned. Only WOFF2 files for Latin and Latin Extended at the approved weights are referenced: eight files, about 143 kB, fetched as needed. Other scripts use the fallback fonts. The license texts ship from [public/licenses](../public/licenses) and are linked from Settings.

No icon library, component library, router, drag library, or component-testing library was added. The icons are drawn for this project. Dialogs use the native `<dialog>` element and menus use the browser's popover top layer. Native drag-and-drop continues from Phase 2.

The production script grew from 281.83 kB (87.21 kB gzip) to about 350 kB (108 kB gzip), and styles from 1.94 kB to about 27 kB (5.5 kB gzip).

## Implementation defaults

- Preview opens in **Rendered**. The choice lasts until reload and is not saved, so no schema field was added.
- Rendered supports headings, bold, italic, underline, strikethrough, spoilers, inline code, code fences, lists, quotes, subtext, links, mentions, and escapes. Links do not navigate. Mentions show as `@ID …`. No HTML is generated from announcement text.
- Export success messages clear after 2.5 seconds, as do other success messages without Undo. A queue message with Undo stays until the next change. Its Undo link appears only while it would reverse that change.
- Queue and export messages have reserved space, so rows and the preview do not move when one appears. An export message temporarily takes the warning line's place. Warnings stay in the expanded preview.
- The timer bar measures the countdown against the duration it started or last reset with.
- Template edits survive navigation. Switching templates with unsaved edits asks first.
- While a save is in progress, actions are ignored rather than disabled, which keeps focus on the pressed button. After a failure the workspace is disabled until it is resolved.
- Rows show the username alone. A short ID suffix appears when two records share a username.

## Deviations from Handoff 01

1. **T-05 and the §5.1 expired state:** Phase 3 Reset and Start behavior retained, by owner decision.
2. **E-12:** the situation cannot occur under the retained retry contract.
3. **Palette transition (§2.6):** deferred to Phase 7.
4. **Narrow action bar (§3.3):** below 640 px the actions stay pinned only when the window is also at least 736 px tall. Shorter narrow windows scroll them with the page.
5. **Compact two-column layout:** no second column is rendered. The 840 px breakpoint currently switches between an independently scrolling waiting list and a single queue scroller. The performance region can be added beside the queue in Phase 5.

## Review decisions

Given by the owner on 2026-12-01, after the implementation report.

| Topic | Decision | State |
| --- | --- | --- |
| Stored theme | Keep stored preferences. Existing Neutral (Graphite) data is not migrated to Laurel. | Matches the implementation |
| New workspaces | Continue to default to Laurel. | Matches the implementation |
| Unsaved edits | Warn about leaving with consequential unsaved template or directory edits. No warning when there are none, or for session changes that have already saved automatically. | Approved, **not implemented** ([backlog](backlog.md#approved-non-blocking-refinements)) |
| Numeric usernames | Record a non-blocking directory maintenance enhancement for stored numeric usernames that may be Discord IDs. Never automatically rename, delete, merge, or reinterpret those records. | Recorded, **not implemented** ([backlog](backlog.md#approved-non-blocking-refinements)) |
| Return to Front | Means Next in Line. | Approved as implemented |
| Skip | Opens a destination menu. | Approved as implemented |
| Failed-copy retry | The existing invalidation is acceptable. | Approved as implemented |
| Import review | Pausing it to resolve directory conflicts is acceptable. | Approved as implemented |

The visual layout is still under review. No adjustment is made before that review.

## Visual review layout measurements

Measured on 2026-12-01 with 15 waiting and 3 held invented singers, Holding expanded, in CSS pixels. Waiting-list height was raised as a concern. Nothing was changed.

| Region | 1280 × 800 | 960 × 900 | 640 × 600, mouse |
| --- | --- | --- | --- |
| Header | 56 | 56 | 48 |
| Now Playing and timer | 150 | 150 | 138 |
| Queue heading | 53 | 53 | 53 |
| Reserved queue message line | 40 | 40 | 40 |
| **Waiting rows** | **164** | **229** | **114** |
| Holding in view | 88 | 123 | Below the list |
| Queue borders | 2 | 2 | 2 |
| Preview: header, body, message line, gaps | 162 | 162 | 130 |
| Action bar | 57 | 57 | 53 |
| Gaps between regions | 28 | 28 | 22 |
| **Total** | **800** | **900** | **600** |

| Fully visible rows | Holding expanded | Holding collapsed |
| --- | --- | --- |
| 1280 × 800 | 4 waiting, 1 of 3 held | 5 waiting |
| 960 × 900 | 6 waiting, 2 of 3 held | 8 waiting |
| 640 × 600, mouse | 3 waiting. Held rows need scrolling. | 3 waiting |

With touch emulation at 640 × 600, rows are 49 px and one waiting row fits.

- Holding is capped at 35% of the list area below the queue heading and message line. Handoff 01 describes about three rows and no more than roughly 35% of the queue workspace. The smaller base is why only one of three held rows fits at 1280 × 800.
- The two reserved message lines total 80 px. Before they were added, the preview warning took one short line only when there was a warning, and queue messages took space only while shown.
- A browser window on a 1280 × 800 screen offers less than 800 px of page height.

Also seen while capturing, and not changed:

1. At 640 × 600, the Holding shortcut leaves the Holding heading clipped at the top of the scroll area.
2. The Preview mode switch in the template editor stretches across its card.
3. The shortened preview at 640 × 600 cuts its second line in half.
4. An empty dashboard shows "No current singer" both as the singer line and as the timer status.
5. The replacement step mentions performance data even when the session has none.

## Refinement pass: Handoff 01.1

**Specification:** [Handoff 01.1: Phase 4 Implementation Refinements](handoff-01.1.md). It was copied byte for byte from the owner's Downloads folder to `docs/handoff-01.1.md`, and the original is unchanged. It supplements [Handoff 01](ui-ux.md) and supersedes it only where it says so. The two documents stay separate.

**Status:** the six approved review batches and the R-01 to R-42 register are implemented as of 2026-12-01. The owner accepted the refinement report, including its conditional decisions and the draft preview, and made one [Holding allocation decision](#holding-allocation-decision), which is also implemented. Phase 4 then received [formal approval](#formal-approval).

**Baseline:** the uncommitted Phase 4 working tree on `9d3d2d1`, with 292 tests in 14 files and lint, type-check, and build passing, verified before any change.

Queue and placement rules, identity resolution, duplicate prevention, bulk partial completion and undo, persistence and stale-tab checks, the timer's transitions and Phase 3 Reset behavior, the commit-before-copy sequence, retry invalidation, and the snapshot, backup, and session formats are unchanged. No dependency was added. One new local value exists: the compact or collapsed preview choice, stored in `localStorage` as `rhapsode.preview-collapsed`. It is not session data and is not part of a backup.

### Disposition

| ID | Disposition | What was done |
| --- | --- | --- |
| R-01 | Implemented | Both reserved strips are gone. The live regions stay mounted and take no height when empty. |
| R-02 | Implemented | One row of current singer and actions, Next in line, and timer: **106 px** at standard mouse sizing. Narrower containers use two rows, then one column. |
| R-03 | Implemented | Copy progress and success sit in the preview header, success for 2.5 s. Failures and the retired-retry warning take their own space until resolved or dismissed. |
| R-04 | Implemented. Condition met | A missing wheel URL leaves out only the link line, and Copy is not blocked. It now reads **Wheel link omitted**, with an explanation and a route to the setting. A saved URL that is **invalid** stays a warning. |
| R-05 | Implemented | Queue heading **43 px** (51 px with touch). Routine messages and their Undo link share it. At narrow widths a message takes its own line. Refusals and failures take a full line. |
| R-06 | Implemented | Holding is sized from measured rows: whole rows, at most three. About 35% of the shared space, heading included, is a [soft maximum](#holding-allocation-decision): Holding may also use space the waiting list leaves unused. One row may exceed the limit while two waiting rows remain. Otherwise the two lists share one scroller. Held rows rest on row boundaries. |
| R-07 | Implemented | A manual toggle collapses the preview to **36 px** (44 px with touch), and the choice is remembered. It also collapses when four waiting rows and the Holding heading would not fit, without changing the saved choice. In page-scrolling layouts it collapses only in short windows. |
| R-08 | Implemented | The compact preview ends between lines and shows **More…**. It no longer scrolls, and the full preview holds the whole announcement. |
| R-09 | Implemented | "No current singer" appears once. The timer reads **Unavailable**. |
| R-10 | Implemented | Boot has danger-colored text and icon with the neutral outline. Behavior is unchanged. |
| R-11 | Verified | A temporary 65/35 column with 2,000 px of content, injected in the browser, scrolled by itself and left the queue height and action bar unchanged. No feature or placeholder was added. |
| R-12 | Implemented | The shortcut opens Holding, then scrolls the real scroller and fully exposes the heading, with focus on the Holding toggle. |
| R-13 | Implemented | The same button reads **Back to queue**, and returns to the row that was left, or the nearest surviving one. Its size and place stay the same. In page-scrolling layouts the queue heading stays pinned so the button stays reachable, except in very short windows, where pinning it would crowd the content. |
| R-14 | Preserved | Rows are still 38 px with a mouse and 49 px with touch. Holding's toggle, menu items, suggestions, view switches, and choice rows now also reach 44 px with touch. Menu items were 36 px before. |
| R-15 | Verified with limits | Emulated touch: swipes starting on a name or a drag grip scrolled without reordering. Placement, Return, dialogs, shortcuts, and retry worked by tap. No physical device. |
| R-16 | Corrected. Condition partly met | No duplicate could be added. The footer did offer **Add singer** while the target was already in the session, so it is now marked unavailable with the reason. A line says whether Enter uses the highlighted singer or the typed text. A highlighted held singer reads **Show in holding**. Duplicate rules are unchanged. |
| R-17 | Implemented | Totals appear once, in the footer. |
| R-18 | Implemented | Dialogs keep 16 px margins, and 8 px in windows up to 480 px wide or tall. |
| R-19 | Verified | Tab never left a control clipped in the add dialog. Dialogs fit at 640, 390, 320, and 960 × 400. |
| R-20 | Preserved and verified | Partial addition, kept list, unfinished count, close and reopen, mode switch, Clear list, one undo step, and focus. |
| R-21 | Implemented | Both views share one stage as tall as the taller one. Dialog, title, stage, footer, and Close have identical positions. The text box cannot be resized. |
| R-22 | Implemented | **Copy announcement** is the primary action and never advances. The dialog stays open, with success and persistent failure messages. In the failed-copy view the button is **Retry copy**, the view switch no longer leaves that view, and it uses the existing retry. **Select all text** keeps its place. |
| R-23 | Implemented | View switches are only as wide as their options. Selecting an option no longer changes their width. |
| R-24 | Implemented | The expanded preview and the editor use the same advisory. Other warnings are unchanged. |
| R-25 | Implemented | Every field button is linked to a description that matches the exporter, with a "What the fields insert" reference. Insertion replaces the selection and leaves the caret after the field. |
| R-26 | **Implemented.** Readily supported | The exporter is pure, so `renderDraftExport` renders unsaved Markdown without changing state. **Preview draft** is labeled as unsaved and has no copy button. |
| R-27 | Verified with limits | Both views copy the identical text. A failed Advance & Copy followed by Retry did not advance twice. A hostile draft created no elements and made no remote request. The clipboard was stubbed. |
| R-28 | Implemented | Directory impact follows Now Playing and Next, before the lists: matched, new, and needing review, plus the replacement notice. Affected singers are marked. |
| R-29 | Implemented | **Review details** or **Review conflicts** moves focus to that section. Identity review now follows the queue lists, so the review reads queue first. |
| R-30 | Implemented | Now Playing, Waiting, and Holding throughout, including the restore confirmation. |
| R-31 | Implemented | Performance data is mentioned only when present, here and in New Session. The delete confirmation names the singer's actual place, and casting only when assigned. |
| R-32 | Implemented | A current and incoming comparison table. |
| R-33 | Preserved and clarified | The export moved from the footer to an optional section above it that states what the file omits. Success and failure leave the session and review intact. |
| R-34 | Verified with limits | See [verification](#refinement-verification). Links point at `localhost`, so no other device can open them. A deployed origin is untested until Phase 4.5 or 8. |
| R-35 | Implemented | One divided list. Collapsed records are **56 px**, with 10 complete at 1280 × 800. |
| R-36 | Implemented | Username first, then nickname, aliases, and ID, wrapped in full. |
| R-37 | Implemented | **Edit** is direct. Merge and Delete are in a named menu, with Delete in danger color. Confirmations are unchanged apart from R-31 wording. |
| R-38 | Implemented | Editing stays inline, one record at a time. Leaving unsaved edits for another record asks first. A refused save is explained inside the form. Drafts survive navigation. |
| R-39 | Implemented | A match count, distinct no-match and empty states, and kept search, scroll, and focus after save, delete, and merge. The open record stays listed under any search. Search still covers usernames, aliases, and IDs. Nicknames were never part of it, so none was added. |
| R-40 | Implemented | A 112 px duration field with "seconds" and Save beside it. Limits and behavior are unchanged. |
| R-41 | Implemented | The About text now uses the suggested wording. Source has no network call for app data, and a full browser session requested only its own origin. |
| R-42 | Verified | Navigation kept the queue, running timer, Undo, retry, and drafts. The secondary timer indicator showed while running. Delete, merge, and restore asked first. |

Two defects found during verification, both older than this pass, were also fixed: exporting from the Share popover dropped keyboard focus and left Escape unable to close it, and an expired timer made Now Playing 16 px taller.

### Measurements

Comparable fixtures: 15 waiting and 3 held invented singers, Laurel, bundled fonts, headless Edge at one image pixel per CSS pixel. "Before" was measured on the unchanged Phase 4 build. Heights are CSS pixels.

| Region at 1280 × 800 | Before | After, compact preview | After, collapsed preview |
| --- | --- | --- | --- |
| Header | 56 | 56 | 56 |
| Now Playing and timer | 150 | 106 | 106 |
| Queue heading | 53 | 43 | 43 |
| Idle queue message line | 40 | 0 | 0 |
| **Waiting rows in view** | **164** | **305** | **329** |
| Holding in view | 88 | 109 | 147 |
| Queue borders | 2 | 2 | 2 |
| Discord preview | 122 | 98 | 36 |
| Idle export message line | 40 | 0 | 0 |
| Action bar | 57 | 57 | 57 |
| Gaps | 28 | 24 | 24 |
| **Total** | **800** | **800** | **800** |

Complete rows at the resting scroll position, as waiting / held of 3:

| Viewport | Before, Holding open | After, Holding open | After, Holding collapsed, waiting |
| --- | --- | --- | --- |
| 1920 × 1080 | 10 / 3 | 14 / 3 | 15 |
| **1280 × 800** | **4 / 1** | **8 / 2** | **10** |
| 1280 × 800, preview collapsed | none | 8 / 3 | 11 |
| 960 × 900 | 6 / 2 | 9 / 3 | 12 |
| 960 × 900, preview collapsed | none | 11 / 3 | not measured |
| 840 × 800 | 4 / 1 | 8 / 2 | 10 |
| 720 × 800 | 6 / 0 | 10 / 0 | 10 |
| **640 × 600, mouse** | 3 / 0 | **5 / 0** | 5 |
| 640 × 600, mouse, preview collapsed | none | 7 / 0 | not measured |
| **640 × 600, touch** (collapses to fit) | 1 / 0 | **4 / 0** | 4 |
| 390 × 844 (page scrolls) | 6 / 0 | 8 / 0 | 8 |
| 390 × 844, touch (page scrolls) | 3 / 0 | 5 / 0 | 5 |
| 320 × 640 (page scrolls) | 3 / 0 | 5 / 0 | 5 |
| 960 × 400 (page scrolls, collapses to fit) | 1 / 0 | 3 / 0 | 3 |

Where held shows 0, Holding follows the waiting list in one scroller. Both exploratory goals were met: eight waiting rows with Holding open at 1280 × 800, and three to four at 640 × 600 with touch. At 1280 × 800, two of three held rows show with the compact preview, which matches the working budget. All three show with it collapsed. The preview is 6 px taller than the 92 px estimate so that two rendered heading lines fit whole. Gaps are 6 px less than the estimate.

### Holding allocation decision

On 2026-12-01, after reviewing the refinement report, the owner decided that the approximate 35% Holding allocation is a **soft maximum**. The decision is part of the design baseline as the [Holding allocation supplement](requirements.md#design-handoffs). When the waiting list is short, Holding may borrow unused space without reducing the number of fully visible waiting singers. Priority stays with the waiting list when both compete. At most three held rows show at rest, as whole rows, and the rest are reached by scrolling. Collapse and narrow-window navigation are unchanged. The measurements above use 15 waiting singers, and the Holding checks found the compared capacities unchanged.

Holding borrows only what is left after the whole waiting list, including its bottom drop area, so borrowing never makes the waiting list scroll. It applies where the two lists have separate scrollers.

Complete rows at rest, as waiting / held of 3. "Former cap" applied the earlier hard limit to the same rendered page.

| Window | Waiting singers | Former cap | Soft maximum |
| --- | --- | --- | --- |
| 1280 × 800 | 0 | 0 / 2 | 0 / 3 |
| 1280 × 800 | 2 | 2 / 2 | 2 / 3 |
| 1280 × 800 | 7 | 7 / 2 | 7 / 2 |
| 1280 × 800 | 15 | 8 / 2 | 8 / 2 |
| 1280 × 800, touch | 2 | 2 / 1 | 2 / 3 |
| 1280 × 800, touch | 15 | 5 / 1 | 5 / 1 |
| 840 × 800 | 2 | 2 / 2 | 2 / 3 |
| 1280 × 600 | 2 | 2 / 1 | 2 / 2 |
| 1280 × 600 | 15 | 4 / 1 | 4 / 1 |
| 960 × 600, touch | 0 | 0 / 1 | 0 / 2 |
| 960 × 600, touch | 2 | 2 / 1 | 2 / 1 |

At 1280 × 800, up to six waiting singers leave room for a third held row. From seven, two show. At 960 × 900 and 1920 × 1080, all three already showed.

### Interpretations and deviations

1. **Holding with a short waiting list (R-06).** Resolved by the [allocation decision](#holding-allocation-decision).
2. **Narrow preview header.** In windows up to about 768 px wide, "Plain usernames", "Collapsed to fit", and the "Edit template" words are hidden visually to keep one row. Assistive technology still gets them. The experimental ID-mention label always shows.
3. **Narrow queue messages** take a second heading line while shown, which moves rows by that line. Handoff 01.1 permits this.
4. **Compact preview** truncates instead of scrolling (R-08), so it no longer takes keyboard focus.
5. **Not included.** The approved warning for leaving or reloading with unsaved edits stays in the [backlog](backlog.md#approved-non-blocking-refinements). R-38 covers moving within the app.
6. **No other material deviation.** The Phase 3 timer Reset deviation from Handoff 01 stands.

### Refinement verification

**Automated.** Lint, strict type-check, and production build pass. **345 tests in 17 files** pass. All 292 earlier tests are retained with their assertions; one import-review fixture changed with a prop type. The 53 new tests cover sizing decisions (13), pure refinement rules (16), and component markup (24).

**Browser.** Headless Microsoft Edge 158 with throwaway profiles, driven through its debugging protocol against the Vite dev server, using invented data. **226 scripted checks passed** on the final code with no page errors, covering V-01 to V-18, plus Holding navigation runs at five sizes and a 7-check production-build smoke test (V-19).

- Real: mouse clicks and key presses for most interactions, fine-pointer mouse sizing, file downloads into a scratch folder, the browser's default font size set to 32 px, and a drag that the browser itself started from a grip.
- Emulated: touch, the 400% size (a 320 × 256 viewport), reduced motion, and forced colors.
- Scripted or stubbed: the clipboard (stubbed, so the computer's clipboard was never touched), session and backup files (given to the file input, without the system picker), a save from another tab (committed from the page), a blocked download, and some activations by script, mainly in the contrast sweep and narrow-dialog checks. The drag's drop was dispatched through the protocol.
- **Contrast:** rendered text in 17 states in Laurel and in Graphite, 847 samples each, none below 4.5:1. Inactive controls were excluded. The focus ring measured at least 3:1 on the first 30 dashboard Tab stops in both.
- **Names:** the accessibility tree had no unnamed buttons, fields, menu items, dialogs, or regions in those states.
- **Keyboard:** Tab reached the primary actions with no control clipped or covered at 1920 × 1080, 960 × 900, 840 × 800, 720 × 800, 640 × 600 (mouse and touch), 390 × 844, 320 × 640, 960 × 400, 320 × 256, and with 32 px text. None scrolled sideways. At 1280 × 800 the order and skip links were checked.

**Not verified:** a screen reader; an accessibility scanner; control-border contrast on screen; a physical mouse drag and its edge scrolling; a physical touch device; the system clipboard and file picker; real page zoom; the operating system's own motion and contrast settings; keyboard-only completion of every directory, Settings, restore, and import task; Firefox, Safari, and desktop Chrome; operating an imported 500-singer session (only sharing and exporting one); the expiry sound, which headless Edge could not play; a deployed origin; and Discord. **No WCAG conformance is claimed.**

### Closeout verification

Run on 2026-12-01 after the [Holding allocation adjustment](#holding-allocation-decision), with Node 26.9.0 and npm 11.19.1. The limits above are unchanged.

- **Automated:** lint, strict type-check, and production build pass. **351 tests in 17 files** pass. The six added tests cover Holding beside short and empty waiting lists. The earlier Holding sizing tests keep their expected results and now state that the waiting list is long.
- **Holding:** **139 scripted checks passed** in headless Edge. They covered empty, short, and long waiting lists, every length from 0 to 15 at 1280 × 800, other window sizes with mouse and touch sizing, 0 to 6 held singers, and live changes, collapse, and resizing. The former cap was applied to the same rendered page for comparison, and no case showed fewer complete waiting rows.
- **Earlier browser checks:** all **226** pass. Two checks in the dashboard script first failed because they still required the former cap with two waiting singers. Their expected row count was updated for the approved decision, and the script then passed.
- **Capacities:** a repeat of the 11-window measurement reproduced the complete-row counts in the [table above](#measurements), with Holding open and collapsed.
- **Production build:** the 7-check smoke test passed.

The Holding navigation runs at five sizes were not repeated. The adjustment sizes nothing in the layouts where the lists share one scroller, which the Holding checks confirmed at four of those window settings.

## Verification of the first implementation

### Automated

`npm run lint`, `npm run typecheck`, `npm test`, and `npm run build` pass: **292 tests in 14 files**. All 154 baseline tests are retained. Existing assertions are unchanged, and the timer tests gained two cases. The 138 new tests cover singer entry (25), palettes and contrast (72, including all 66 palette, intensity, and base combinations), preview parsing (6), queue messages and focus targets (9), the Undo shortcut (3), the timer view (2), and component markup (21).

The component tests render with `react-dom/server`. They check names, states, content, and absent controls. They do not exercise focus, keyboard, layout, or clipboard behavior.

### Browser

Run on Windows 11 on 2026-12-01 in the Claude desktop app's built-in browser (Chromium 156), mainly on the Vite dev server, with a short smoke test of the production build. All data was invented and was deleted afterward.

How to read the results:

- Many steps were driven by scripts in the page. Row menu, Skip, placement, Return, skip links, single entry, dialog dismissal, Ctrl+Z, and timer Start, Pause, and Resume were also driven with real key presses.
- The **clipboard was stubbed** for success and failure. **Save failures were simulated**, and stale tabs by committing a new revision.
- **Session files were supplied to the file input by script.** The operating system picker and file downloads were not exercised in this run.
- **Drag-and-drop used synthetic drag events.** The automation's pointer drag does not start native dragging.
- Widths below 768 px emulate a touch device, which enlarges controls to 44 px. The 640 px mouse measurement removed that media rule in the page.
- 200% text was simulated by doubling the root font size, which does not move the `em` breakpoints as a browser text setting would. 400% zoom was represented by a 320 × 256 viewport.
- The background pane freezes CSS transitions partway, so contrast was measured with transitions turned off.

### Viewports

Session of 40 waiting and 5 held singers. No size had horizontal page overflow after the fixes listed below. Row counts are fully visible waiting rows with holding expanded. The final change, which reserves message space, was followed by new measurements from 1920 down to 640 wide. The 390, 320, and 960 × 400 results, including dialogs at 320, were measured before it.

| Viewport | Result | Waiting rows |
| --- | --- | --- |
| 1920 × 1080 | Pinned, 1,440 px maximum width | 9 |
| 1280 × 800 | Pinned, primary actions in view | 4 |
| 960 × 900 | Pinned, primary actions in view | 6 |
| 840 × 800 | Pinned | 4 |
| 720 × 800 | Stacked with one queue scroller and a Holding shortcut | 4 |
| 640 × 600 | Operable, compact header and preview | 3 with a mouse, 1 with touch sizing |
| 390 × 844 | Page scroll, actions stay pinned. No focused queue control was hidden behind them. | Page scroll |
| 320 × 640 | Reflows. Dialogs and screens fit. | Page scroll |
| 960 × 400 | Page scroll, only the action bar stays pinned. No tested focus target was hidden. | Page scroll |

**For visual review:** at 1280 × 800 and 640 × 600 the waiting list is the tightest region. Holding takes up to about 35% of the queue workspace, and the reserved message line takes one row. Collapsing holding returns its rows. The empty message line also shows as a blank band under the queue heading.

### Contrast and names

In Laurel and Graphite, a script compared rendered text with its background across 22 states, including menus, Share, Add singer, the preview dialog, a copy failure, the timer warning, and every screen: 3,936 text elements, none below 4.5:1. Inactive controls were excluded. Borders and focus outlines are checked by token tests, not on screen. An in-page check on the dashboard and Add singer found no unnamed controls or duplicate IDs. **No accessibility scanner was run, and no screen reader was used. This record makes no WCAG conformance claim.**

### Problems found during verification and fixed

Contrast and layout: ellipsis and grip icons were faint. A wrapping field label, a Delete button with a 32-character username (sideways overflow at 320 px), popovers following a trigger that was off screen, and queue and export messages shifting content (Q-20).

Behavior: the actions at 390 × 844 sat below 40 rows. The timer bar stayed full after the duration changed mid-countdown. An earlier success message stayed visible beside a failed save. Share did not move focus to Copy once the link was ready. A held suggestion could not focus Return while holding was collapsed. A new workspace opened in Graphite.

Wording: entries separated only by spaces now say to use a comma or new line. A damaged link no longer repeats a sentence, and a holding-only queue now mentions held singers.

## Acceptance results

**Pass** means checked in the browser run, by tests where noted. **Partial** and **Not verified** name what is missing.

### Dashboard

| ID | Result | Notes |
| --- | --- | --- |
| D-01 to D-04 | Pass | See the viewport table. No performance column exists yet. |
| D-05 | Pass for holding | Casting expansion cannot be checked until Phase 5. |
| D-06 | Pass | Laurel and Graphite kept geometry, queue scroll, and the running timer. |
| D-07, D-08 | Pass | |
| D-09 | By structure only | Cannot be tested before performance features exist. |

### Queue

| ID | Result | Notes |
| --- | --- | --- |
| Q-01 to Q-04 | Pass | |
| Q-05, Q-06 | Pass | Session and exact matches in the browser. Ambiguous input and duplicate rules mainly by tests. |
| Q-07 | Pass | |
| Q-08 | Partial | Insertion line, cancel, and drop verified with synthetic events. A physical drag is not verified. |
| Q-09 to Q-19 | Pass | Q-16 covers a refused correction and a refused Undo. |
| Q-20 | Pass | After reserving message space, measured positions did not move. |

### Timer

| ID | Result | Notes |
| --- | --- | --- |
| T-01 to T-04 | Pass | |
| T-05 | **Deviation** | Phase 3 behavior retained by owner decision. |
| T-06, T-08, T-09, T-11, T-12 | Pass | |
| T-07 | Partial | Visible expiry passes and the tone was attempted without error. Nobody listened for it. |
| T-10 | Partial | Elapsed-time tests pass. A real background-tab run is still open. |
| T-13 | Partial | Seen in Laurel and Graphite. Other palettes by token tests. |
| T-14, T-16 | Pass | |
| T-15 | Pass for text | Announcement text and frequency checked. Not heard through a screen reader. |

### Export

| ID | Result | Notes |
| --- | --- | --- |
| E-01 to E-11 | Pass | Clipboard stubbed. The copied text equaled the Exact preview. |
| E-12 | Not applicable | A saved change retires the retry, and the interface says so. |
| E-13 to E-20 | Pass | E-16 by existing tests. |

### Session portability

| ID | Result | Notes |
| --- | --- | --- |
| S-01 to S-05 | Pass | |
| S-06 to S-08 | Pass by tests | A damaged link was also checked in the browser. The long-link states were not. |
| S-09 | Partial | Both menu items present. Import used a scripted file input. Download not captured. |
| S-10 to S-14 | Pass | |
| S-15 | Partial | An ambiguous match was resolved in the browser. Collisions are covered by tests. |
| S-16 to S-21 | Pass | |
| S-22 | Partial | Share opens, focuses, and closes by keyboard. Review buttons were activated by script. |

### Navigation

| ID | Result | Notes |
| --- | --- | --- |
| N-01 to N-10 | Pass | |
| N-11 | Partial | Template edits survive navigation and switching asks first. Directory form drafts stay mounted but were not checked. Reloading the page still discards unsaved edits without a prompt. |
| N-12 to N-16 | Pass | |
| N-17 | By structure only | |

### Interaction and accessibility

| ID | Result | Notes |
| --- | --- | --- |
| A-01, A-03, A-06 to A-09 | Pass | |
| A-02 | Partial | Main queue workflows by keyboard. Directory, Settings, and import confirmation not walked end to end. |
| A-04 | Partial | In-page name and ID check only. No scanner or screen reader. |
| A-05 | Partial | Focus seen in Laurel and Graphite. Token contrast tested for all palettes. Not every control inspected. |
| A-10 to A-13 | Pass | A-10 for rendered text in Laurel and Graphite, plus token tests. A-13 excludes radio buttons, file inputs, and inline links. |
| A-14 | Partial | Guarded in code. Rapid repeated activation was not stress-tested. |
| A-15, A-16 | Pass | |
| A-17 | Partial | One live region per area. Not checked with a screen reader. |
| A-18 | Partial | The stylesheet removes transitions. The reduced-motion preference was not emulated. |
| A-19 | Partial | 320 px passes. Real browser zoom and text settings are not verified. |
| A-20 to A-22 | Pass | A hostile template produced no elements, script, or remote request in the preview. |

Also not verified: forced-colors mode, an import or queue near the 500-singer limit, Firefox, Safari, real Chrome or Edge, and Discord behavior. Open checks are in the [backlog](backlog.md).
