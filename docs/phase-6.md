# Phase 6: the desktop dashboard refinement, the song wheel, and the typography scale

Implemented 2026-12-02 on top of the Phase 5 early preview, under the Design Lab's Phase 6 approval and its typography and responsive-hierarchy refinement. **Approved 2026-12-02 and closed at a local checkpoint commit (see the [final report](phase-6-refinement/final/README.md#approval-and-checkpoint)). Not pushed or deployed.** The assignment asks for targeted Design Lab review before public deployment. The first implementation is the local checkpoint commit `c3063ac`, authorized as a recoverable checkpoint and not as final approval. The character filter, selection links, text-scale checks, the sound renders and the dialog focus fix that followed, and then the targeted refinement (geometry-driven ticks, alternative tick sounds, the saga color correction, supporting-text and long-name typography, and technical verification), are in the working tree on top of it. The refinement is reported in [phase-6-refinement/README.md](phase-6-refinement/README.md) and summarised under Refinement and closeout below. This record covers what was built, the decisions and deviations, what was verified and how, and what is still open. Evidence is labelled as in [AGENTS.md](../AGENTS.md#evidence).

## What was built

### Dashboard

- **Two workspaces.** On the pinned desktop layout (at least 52.5 em wide and 37.5 em tall), the left column holds Now Playing, the Waiting queue and Holding, at about 65% of the width. The right column is the Song workspace: the song browser or the committed song, the mode and cast, and the wheel launcher. It begins level with Now Playing and runs to the bottom of the queue workspace. Each workspace scrolls on its own. The full-width Discord preview and the global actions are unchanged beneath both. Narrower and shorter windows stack the workspaces in the same order as before, and the mobile composition is unchanged.
- **Now Playing in two parts.** Wide enough (a 36 rem container), the current singer and their actions sit beside the readiness timer. The standalone "Next in line" is hidden from the desktop panel and is still shown below the pinned breakpoint, where nothing else marks it. The first waiting row carries the next-in-line marker, and Discord announcements and template variables are untouched.
- **A committed song being changed** hides the mode buttons and the cast summary while the browser is open, so the browser has the room. The song title, the discard warning and the cancellation behavior are unchanged, and nothing is written until the new song is confirmed.
- **The wheel is a launcher, not an embedded wheel.** Two treatments were built and compared on the real dashboard (see Launcher comparison). The default is "thumbnail": a small static wheel and the words "Song wheel" in the panel header, plus a larger tile when the panel has spare room. The launcher never spins, draws or shows a result.

### Type scale

The scale is fluid and in `rem`, so it follows the reader's own font size and browser zoom. Each size is `clamp(rem, rem + vw, rem)`, scaling between 900 and 1700 px of window width. Nothing is shrunk to make room.

| Role | Token | At 1024 px | At 1440 px | At 1920 px and above | Old |
| --- | --- | --- | --- | --- | --- |
| Current singer | `--text-current-singer` | 28.6 | 30.7 | 32 | 24 |
| Queue names | `--text-queue-name` | 17.2 | 17.7 | 18 | 15 |
| Section headings | `--text-section-heading` | 18.3 | 19.3 | 20 | 15 |
| Committed song title | `--text-song-title` | 24.6 | 26.7 | 28 | 24 |
| Timer | `--text-timer` | 32.6 | 34.7 | 36 | 32 |
| Queue row height | `--row-height` | 38 | 39 | 40.8 (42 at 2560 × 1440) | 38 |

A supporting-text token, `--text-supporting` (`clamp(0.8125rem, …, 0.875rem)`, 13.1 px at 960 px wide and 14 px at 1920), replaced 12 px for hints, notes, the song list's meta lines and similar, added in the refinement. All sit inside the ranges the refinement named. The row height also follows the window's height, so a short window keeps the queue's capacity. The dashboard's maximum width moved from 1440 px to 105 rem (1680 px). Wider windows gain the larger type and the wider rows, not a longer line of empty space.

### The wheel

- **Domain** ([wheel.ts](../src/domain/wheel.ts), [wheel-palette.ts](../src/domain/wheel-palette.ts)). All pure TypeScript, with a random-integer seam. The pool stores only overrides of the defaults (the 40 released songs on, the Cut Song Saga available and off), so a changed catalog does not strand a stored selection. A draw is decided at the click and the animation plays it out, so selection never depends on the animation. Equal probability comes from rejection sampling over `crypto.getRandomValues`. Pick 3 draws three distinct songs without replacement, takes each drawn song off the wheel for the rest of the batch, and then restores the full wheel with the last winner under the pointer.
- **Animation.** Every spin lasts exactly 3,000 ms, driven by a `setTimeout` for the end and `requestAnimationFrame` for the motion. Speed ramps up in the first 8% and then slows with a cubic ease to a stop. The landing offset is uniform inside the winning segment but never closer than 0.15 of a segment to an edge, so there is no near-miss. With reduced motion the disc holds still, a seconds countdown shows, and the same 3,000 ms timer applies.
- **Look.** Equal segments colored by section. Radial labels in IBM Plex Sans, sized to the segment, truncated and then omitted below about 8.5 px. A stationary pointer and a stationary hub with the canonical balanced lyre. The hub is a second Spin control, and a labelled Spin button is the first. Result titles are Marcellus.
- **Filters** ([wheel-filters.tsx](../src/wheel/wheel-filters.tsx)). Musical, then section, then song, with every checkbox showing all, some or none of its songs, in words as well as in the box. A search changes only what is listed. A change applies at once and is disabled during a draw. Select all and Clear all, and Include shown and Exclude shown while searching, apply to the songs a search lists. The dashboard's wheel has "Skip songs already performed", which the public wheel does not (it has no session).
- **Filters and Results** are mutually expanding regions. The other shrinks to a one-line summary, and a landing opens Results. The disc keeps its size.
- **Results** ([wheel-results.tsx](../src/wheel/wheel-results.tsx)). Grouped in batches, the latest first and larger, with earlier batches below and still selectable. All three Pick 3 results are equally selectable and none is selected for the manager. A single spin's result is already selected, which commits nothing. Choosing is a separate, explicit button.
- **Modal and fullscreen.** The dashboard's wheel opens in a large modal. Fullscreen enlarges the same wheel instance with the browser's fullscreen (a container inside the dialog, because a browser will not make a dialog fullscreen), or a view that fills the window when the browser refuses or has no fullscreen (with an accurate note), and returns to the modal. Escape leaves the larger view first and then closes the wheel. Resizing, rotating or going fullscreen never starts a draw.
- **Sound.** On by default, with a mute button that has an accessible name and `aria-pressed`. Ticks and a short result cue are synthesised with the Web Audio API, so there are no asset files. Failure to start audio shows a note and changes nothing else.
- **Lifecycle.** Closing the wheel keeps the songs and the order for that turn and clears the results. Completing a performance or changing the active turn (Advance, Skip, Hold, Boot, Undo, anything that changes who is current or what has been performed) restores the defaults, the original order and empty results. A customised pool is never persisted. Choosing a song returns to the dashboard and uses the same selection operation as the manual browser. A different song over a saved cast shows the established discard warning, and the same song is not offered again.
- **Public wheel.** [wheel/index.html](../wheel/index.html) is a second entry point built with the app, so it is served at `/Rhapsode/wheel/` under the Pages base. It renders the same wheel with its own state and the bundled EPIC catalog only. It imports nothing from the session, directory or storage code, and its bundle has no IndexedDB access. Selecting a result keeps that song on screen with a Copy title button. Reset wheel restores the defaults, the original order and empty results, and keeps the sound setting. There is no remote synchronisation, no sharing and no audience-only view.

## Decisions, deviations and judgement calls

1. **Saga-to-palette pairing follows the approved table.** Each of the nine sections takes the accent of the EPIC palette the canonical table in [ui-ux.md §2.4](ui-ux.md) names for it. The pairing is a single table in [wheel-palette.ts](../src/domain/wheel-palette.ts) so Phase 7 can replace it. It was first my own assumption, and for Vengeance and Ithaca the assumption was wrong (they were swapped). The refinement corrected it, and a test reads the approved table and compares. Unofficial and custom sections get a hashed fallback hue. Alternating tints inside a section keep neighbours apart without colour alone carrying the meaning, since every segment has a label or a result card.
2. **Sounds are synthesised, and the tick is now a choice.** Knock is the default, with Ratchet and Classic (the original) as alternatives, saved on the device (see the [final report](phase-6-refinement/final/README.md#1-tick-sounds)); the paragraph below is the original record and its `TICK` is the Classic voice. See the refinement for the geometry-driven schedule. The definitions are data in [wheel-sound.ts](../src/wheel/wheel-sound.ts) (`TICK`, `CUE`), and the same code plays them live or into an offline audio context. Three WAV files rendered from them were sent for listening: one tick, the cue, and a whole 3-second spin of 71 ticks and the cue. Their levels are measured (tick peak −26.6 dBFS, cue peak −18.5 dBFS), but **no one has judged how they sound**, and I cannot. The ticks are spaced 30 to 40 ms at the start and about 130 ms at the end because the 30 ms spacing rule drops ticks at high speed, which may sound like a buzz at first. The legacy `settings.wheelSound` (default off) is left unused and untouched. The mute preference is `localStorage["rhapsode.wheel-muted"]`, outside the persisted schema, so no schema or backup version changed.
3. **Character filtering is a control of its own (added after the checkpoint).** A Characters group in the filters lists every character who sings in at least one song, each with a box that shows all, some or none of their songs and a count. Checking one includes every song they sing, in any section, and unchecking removes them all. It composes with the other boxes through the same per-song choices, so Clear all followed by a character gives exactly that character's songs. A search lists the characters whose names match and changes nothing about eligibility. Checking a character is an include or exclude, not a "only songs with" restriction, and the hint under the group says so.
4. **"Skip songs already performed"** stays a checkbox on the dashboard wheel's filters.
5. **Pick 3 has no gap between spins**, and runs 9,000 ms in total. *The presentation is superseded by [Phase 7.1](phase-7.1.md) (darts at a stationary wheel, implemented and finally approved 2026-12-02). The selection semantics stay.*
6. **A single spin selects its result. Pick 3 does not.**
7. **"Next in line" is hidden by CSS at 52.5 em and wider**, and kept below that.
8. **Maximum width 1440 → 1680 px**, and **row height follows the window's height** as well as its width. These follow from the typography refinement and are visible in the capacity table below.
9. **A fluid size grows by a little less than a root font-size change.** At a 125% root, the current singer grows by about 19%, not 25%, because the window-relative part of the clamp does not follow the root. It still grows and never shrinks. The alternative, a pure `rem` scale, loses the growth with window width.
10. **Selection-specific wheel links (added after the checkpoint), with the Discord export still unchanged.** The filters show a link to the public wheel with exactly the bundled songs on the wheel, with its text visible before it is copied. The link is a fragment, `/wheel/#sel=1.<bits>`: one bit for each song in a **frozen, versioned list** (`SELECTION_SONGS_V1` in [wheel-link.ts](../src/domain/wheel-link.ts)), as base64url, so it is about ten characters and never reaches a server. It does not carry the order, any results, the performed-songs rule, or a custom song, and says so, including how many custom songs were left out. The public wheel opens with those songs, says it was opened from a link, and reads nothing else. A link it cannot read (bad version, bad characters, a bit for a song that does not exist, or nothing selected) opens the default songs and says so in an alert. Reset wheel returns to the default songs. The list is not the bundled catalog's order, so reordering or inserting songs in the catalog cannot change what a link means (an earlier version of this change used the catalog's order, which could, and was corrected before it was committed or shipped). It is append-only: a new bundled song takes the next place, and an older link reads it as off. A song later removed from the catalog is ignored when a link is opened. Changing, removing or reordering entries needs a new version number with its own list, while version 1 keeps being read. Tests hold a deliberate copy of the list and fail on any difference, fail if a bundled song has no place in the list, and check that reversing the catalog's order changes no bit. Because the copy button builds the link from the app's own address, on a localhost or `.local` address it says the link works only on this computer. **`{{wheel_link}}` and the saved external wheel URL are untouched**, so the GiraWheel fallback stays exactly as it was until the public wheel is deployed and verified, as you asked. Moving the export to this link is a separate change that needs the deployed address and, for a per-musical link, a decision on how the template chooses a selection.
11. **Two new test files** and a new `vite.config.ts`. The config exists only to add the second page. It adds no dependency.

## Refinement and closeout (2026-12-02)

The Design Lab conditionally approved Phase 6 and asked for a targeted refinement. The full account, with files and evidence, is [phase-6-refinement/README.md](phase-6-refinement/README.md). In short:

- **Ticks follow the wheel.** They are scheduled from slice boundaries and the spin curve (`boundaryPasses`, `scheduleTicks` in [wheel-ticks.ts](../src/domain/wheel-ticks.ts)) in place of a per-frame check, with a look-ahead pump, no overlap or clipping and a clean cancel. The 3,000 ms spin is unchanged. Three alternative tick voices (`ratchet`, `knock`, `detent`) and the baseline are rendered as single ticks and full spins. **`SELECTED_TICK` is still `baseline`, pending audition.** The cue is unchanged. *(Superseded: `SELECTED_TICK` no longer exists. The tick is a saved choice, Knock by default; see the [final report](phase-6-refinement/final/README.md).)*
- **Saga colors.** Vengeance and Ithaca were swapped against the approved table and are corrected.
- **Typography.** A new `--text-supporting` token (13–14 px) replaces 12 px supporting text, and long usernames wrap at their separators instead of being truncated, since truncation made different users look the same. Nothing else in the scale moved.
- **Technical verification.** The public wheel goes natively fullscreen. The dashboard wheel could not at first, because Chromium rejects `requestFullscreen()` on a `<dialog>`; it now goes fullscreen through a container inside the dialog ([supplemental report](phase-6-refinement/supplement.md)). Selection links were verified on a `/Rhapsode/` subpath build in a separate browser context. **`/wheel/` is not on the live site (404).**
- **Checks.** 856 unit tests (35 files, one skipped), 109 browser tests, lint, type-check and both builds pass. See the [final report](phase-6-refinement/final/README.md) for the tick choice, the Vengeance palette, the scaling checks and the retained-cast finding.

## Launcher comparison

Both are built, and `LAUNCHER` in [dashboard.tsx](../src/dashboard.tsx) switches them. Screenshots were taken at 1440 × 900 and 1280 × 720 in four states: no song with the browser open, a committed Solo, a Group with a four-role cast, and a committed song being changed.

| | Thumbnail (default) | Card |
| --- | --- | --- |
| Always reachable | A header button in every state | A card at the foot of the panel |
| Cost to browsing | None. The results list is 526 px tall at 1440 × 900 | The card takes about 73 px, and the list is 453 px (14% less) |
| When a song is committed | A larger tile fills the free space, 186 px tall | The same 66 px card |
| While a song is being changed | Only the header button, so the list keeps all its room | The card stays under Confirm song, and the list loses about 80 px at 1280 × 720 |
| Recognisable | Yes, but small in the header | More prominent, with a slowly turning picture |

The thumbnail was chosen because the launcher must not constrain manual browsing, and it did not. The card is more visible and costs room. The choice is the Design Lab's, and either is a one-line change.

## Measurements

**Executed**, in headless Chromium against the Vite dev server, with 24 waiting and 6 held singers. Waiting rows fully visible, old (the committed Phase 5 build in a separate worktree) to new:

| Window | Old | New |
| --- | --- | --- |
| 1024 × 768 | 7 | 7 |
| 1280 × 720 | 6 | 6 |
| 1366 × 768 | 7 | 7 |
| 1440 × 900 | 9 | 9 |
| 1600 × 900 | 9 | 9 |
| 1920 × 1080 | 14 | 13 |
| 2560 × 1440 | 23 | 21 |

The loss at the two largest sizes is the larger rows (38 px to 40.8 and 42), which the refinement asked for. The page itself does not scroll at any size. Now Playing is 108 to 114 px tall (it was 102 to 106).

Larger default font sizes, **Executed** with Chromium's own default-font-size setting (`Page.setFontSizes`, which also changes what `em` media queries match, as a reader's browser setting does; a font size set on the root element does not, and the earlier root-element emulation understated the reflow, so it is replaced). Window 1440 × 900 and 1920 × 1080, with 24 waiting singers:

| Default font size | 1440 × 900 layout | Current singer | Queue names | Sideways overflow | Clipped labels | Controls off screen |
| --- | --- | --- | --- | --- | --- | --- |
| 100% | side by side | 30.7 px | 17.7 px | none | none | none |
| 125% | side by side | 36.6 | 21.6 | none | none | none |
| 150% | side by side | 42.5 | 25.6 | none | none | none |
| 200% | stacked (45 em wide) | 56 | 34 | none | none | none |
| 250% | stacked | 70 | 42.5 | none | none | none |
| 300% | stacked | 84 | 51 | none | none | none |

At 1920 × 1080 the layout stays side by side through 200% and stacks from 250%, with the same sizes (32 → 38.98 → 44.9 → 56.6 → 70 → 84) and no overflow, clipping or off-screen control. The wheel modal opens at every size with Spin visible. Every step up makes the text larger than the step before, and never smaller than the original size scaled by 70% of the request. It is not strictly proportional, though: the window-relative part of each fluid size does not follow the setting, so at 200% the current singer is 56 px against the 61 px that exact doubling of 30.7 px would give, and 1.82 times its 100% size at 1440 × 900. That is the cost of a fluid scale. A pure `rem` scale would be exactly proportional and would lose the growth with window width. The stacked layout is the same reflow a narrow window gets, so the page scrolls, and the workspaces keep their order.

A problem this found and fixed: at 200% the wheel modal opened with the disc scrolled half out of view, because the focus on Spin scrolled it into place. The dialog now focuses Spin without scrolling, and a test checks the disc is in view.

Zoom (browser zoom, which scales pixels as well), measuring horizontal overflow and the current singer's computed size:

| Case | Page overflow sideways | Current singer |
| --- | --- | --- |
| Zoom 150% (960 × 600 CSS px) | none | 28.3 px |
| Zoom 200% (720 × 450, stacked layout) | none, and the page scrolls vertically | 28 px |
| Zoom 300% (480 × 300) | none, and the page scrolls vertically | 28 px |

Zoom is emulated by the equivalent smaller viewport at a higher device pixel ratio, not by a browser's zoom control (**Assumed** to match). At 200% and above, the stacked layout takes over by design and the page scrolls.

## Verification

**Executed:**

- `npm run lint`, `npm run typecheck` (the app and the browser tests) and the production build pass. The build output has two pages, and the wheel page's JavaScript contains no `indexedDB` reference.
- `npm test`: **856 tests passed and one skipped, across 35 files** (846 before the final refinements) (810 across 32 at the checkpoint, 768 across 29 before this phase). The new files are the wheel domain tests (landing geometry for 1 to 60 segments, progress monotonicity, tri-state, shuffle and restore, uniformity against a seeded generator, distinct Pick 3, history, character selection), the palette tests, and the selection link tests (the frozen version 1 song list, payload pinned, every selection round-trips, malformed payloads refused).
- `npm run test:browser`: **109 passed** (99 before the final refinements, which added nine in [wheel-sound-choice.e2e.ts](../tests/browser/wheel-sound-choice.e2e.ts) and one Escape regression test; the three tick-timing tests in wheel-ticks.e2e.ts now group a voice's layers into one tick, with every assertion unchanged). Before those: 63 existing plus 23 in [wheel.e2e.ts](../tests/browser/wheel.e2e.ts), seven in [dashboard-layout.e2e.ts](../tests/browser/dashboard-layout.e2e.ts) and six in [wheel-ticks.e2e.ts](../tests/browser/wheel-ticks.e2e.ts). One test in `performance.e2e.ts` failed once under load; its cause was later found to be a race in the test and is fixed. The additions after the checkpoint cover the Characters filter, the performed-songs option, a link's text, copy and the public wheel opening with its songs, unreadable links, a keyboard-only Pick 3 with the filter tree and choosing a result, and larger default font sizes. Five existing assertions changed for design reasons, and no behavior test was loosened: the song browser's button list now includes the launcher, the mode buttons are asserted hidden while a song is being changed, and two "Next in line" assertions that passed against hidden text now check the visible marker on the first waiting row and that Now Playing no longer shows it.
- **Exact timing.** With Playwright's clock paused, a spin is still running at 2,999 ms and finished at 3,000 ms, and Pick 3 runs three of them with a smaller wheel for each (40, 39, 38 songs) and returns to 40. Reduced motion holds the disc still and has the same boundaries. Changing the constant to 3,100 ms makes both tests fail, and it was restored.
- **Landing.** After a spin and after Pick 3, the pointer is inside the winning segment, between 5% and 95% of its width.
- **Safety.** Spinning, shuffling and filtering leave the saved record byte-identical, and so does opening and closing the wheel. Choosing writes the song and starts Solo. A different song over a saved cast warns first and writes nothing until chosen.
- **Lifecycle.** Close and reopen keeps the songs and the shuffled order and clears the results. Advance restores everything.
- **Public wheel.** It opens no database and writes only the sound preference. The manager's saved record is identical after using it.
- **Keyboard (executed, in `wheel.e2e.ts`).** Starting from the launcher, Enter opens the wheel with focus on Spin. In the filter tree, Space on a section's box includes it, Enter opens its songs, and Space on one song's box leaves the section partial and the wheel at 4 songs, and Space again restores it. Tab from Spin reaches Pick 3, and Enter runs three spins and shows three unchosen results. Enter on "Go to the three results" moves focus to the newest batch, Tab reaches the first radio, the arrow keys move the choice, Tab reaches Choose and Enter commits, returning to the dashboard with the song in Solo.
- **Focus and contrast (a short scripted pass, not an audit).** From the launcher, Enter opens the modal with focus on Spin. Tab then visits Spin, Pick 3, Shuffle, the sound button, the Filters toggle, the search box, Select all, Clear all and then the checkbox tree in order, and 80 further Tabs never left the dialog. Space on Spin runs a draw and opens the result, and Escape closes the modal and returns focus to the launcher. The hub button is deliberately outside the tab order, since Spin is the keyboard path. The text on all 40 default segments has a WCAG contrast ratio of at least 4.69:1 against its segment (computed from the drawn colors, no segment below 4.5:1), which is for the default neutral theme only.
- Screenshots of the dashboard, the launcher states, the modal (open, after Pick 3, fullscreen fallback, stacked), the standalone page and the zoomed and mobile layouts were taken and looked at.

**Inspected, not executed:** the accessible names and `aria` states of the wheel controls, in the source and through the role-based locators the tests use.

**Not verified, and not claimed:** (consolidated limitations, recorded and not to be expanded without being asked)

- Real sound on a real speaker, and the Web Audio path in any browser other than Chromium.
- The browser's own fullscreen in a headed or OS-level window. The real request was exercised in headless Chromium for both wheels and is covered by browser tests; the fallback tests still force a refusal. The browser's own Escape from fullscreen is not verified.
- Firefox, Safari, physical touch and a screen reader. Keyboard use is covered by the scripted pass above and the keyboard test (Pick 3, the filter tree's partial states, the result radios and Choose, all by keys), which is not a screen-reader or full tab-order audit. Contrast of the result cards, the launcher, the Characters group and the other themes was not measured.
- Browser zoom was emulated with a smaller window at a higher pixel ratio. The browser's default font size was set through Chromium's own setting, which is not the same as an operating-system text-size setting, and no OS-level scaling was tried.
- **Contrast.** Only the text on the 40 default wheel segments was computed (at least 4.69:1, default neutral theme). The result cards, the launcher, the Characters group, the focus ring on the wheel, the muted and disabled text, and every other theme were not measured.
- **Accessibility.** No screen reader, no automated scanner and no full tab-order audit was run, and no WCAG conformance is claimed. Controls have accessible names and states in the source, and the tests rely on them.
- **Cross-browser.** Only Chromium (headless) was driven. Firefox, Safari and mobile browsers were not, including their audio, fullscreen, clipboard and `em` media-query behavior.
- Visual approval. A passing test run is not approval, and no WCAG conformance is claimed.
- The 63 older tests were run against the changed layout, but the long-session and 500-singer checks in the backlog were not repeated.
- The live site. Nothing was deployed.

## Focused premortem

Assume this change was shipped and later reverted.

- **The wheel feels rigged or broken.** Mitigated by separating the draw from the animation, by equal-probability sampling that is tested for uniformity, and by landing with a margin from the segment edge. Still unverified by eye.
- **A manager loses a cast by tapping a result.** Mitigated: choosing is an explicit button, a different song over a cast shows the established warning, and nothing is written before it.
- **A shared screen shows a different wheel from the one used.** Fullscreen enlarges the same instance and a resize cannot draw.
- **The public wheel leaks or modifies manager data.** It is a separate bundle with no storage code, checked in the build and in a browser test.
- **The larger type costs queue capacity.** Measured, and traded for deliberately at the two largest sizes only. The row height follows the window height to hold the smaller sizes.
- **The deployment does not serve `/wheel/`.** The page builds and loads under a subpath in a local preview, which is not the same as Pages. It needs a check on the live site after deployment.

## Open items

**Blockers for the public deployment** (the project owner's to decide):

1. Design Lab review of the dashboard, the launcher choice, the wheel's look and the type scale, which this record only measures.
2. The `/wheel/` page and a selection link need a check on the live Pages site (with the `/Rhapsode/` base), and only then should the Discord export move off the GiraWheel fallback (decision 10).
3. The wheel's sounds have been evaluated by the Design Lab and the choice is configurable (Knock default); a listen through the live scheduler on real speakers is still open.
4. Fullscreen in a real, headed window, including the browser's own Escape, and in Firefox and Safari.

**Meaningful refinements:**

- Wheel links that open a per-musical selection chosen by the export template, once the public wheel is deployed. Selection links from the wheel itself are built (decision 10).
- Fonts and colors for the wheel in the Phase 7 themes. Nothing here hard-codes a theme, and the segment palette is one table.
- A real-speaker check of the sounds, and a decision on whether the old `wheelSound` setting should be removed or wired to the mute button. The tick choice is done: Knock, Ratchet or Classic, saved on the device in `rhapsode.wheel-tick`, not in backups ([final report](phase-6-refinement/final/README.md#1-tick-sounds)).
- The Vengeance light theme and both crimson secondary accents for Phase 7. **Decided 2026-12-02**: light primary `#217461`, light secondary `#A63A48`, dark `#C85660` decorative only ([ui-ux.md §2.4.1](ui-ux.md)). Not implemented until Phase 7.
- Proportional growth under a root font-size change (decision 9).

**Optional polish:** a launcher that turns slowly on hover, a thumbnail that mirrors the current filters, and a keyboard shortcut to open the wheel.
