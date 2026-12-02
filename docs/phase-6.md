# Phase 6: the desktop dashboard refinement, the song wheel, and the typography scale

Implemented 2026-12-02 on top of the Phase 5 early preview, under the Design Lab's Phase 6 approval and its typography and responsive-hierarchy refinement. **Not committed, pushed or deployed.** The assignment asks for targeted Design Lab review before public deployment, so the work is in the working tree only. This record covers what was built, the decisions and deviations, what was verified and how, and what is still open. Evidence is labelled as in [AGENTS.md](../AGENTS.md#evidence).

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

All sit inside the ranges the refinement named. The row height also follows the window's height, so a short window keeps the queue's capacity. The dashboard's maximum width moved from 1440 px to 105 rem (1680 px). Wider windows gain the larger type and the wider rows, not a longer line of empty space.

### The wheel

- **Domain** ([wheel.ts](../src/domain/wheel.ts), [wheel-palette.ts](../src/domain/wheel-palette.ts)). All pure TypeScript, with a random-integer seam. The pool stores only overrides of the defaults (the 40 released songs on, the Cut Song Saga available and off), so a changed catalog does not strand a stored selection. A draw is decided at the click and the animation plays it out, so selection never depends on the animation. Equal probability comes from rejection sampling over `crypto.getRandomValues`. Pick 3 draws three distinct songs without replacement, takes each drawn song off the wheel for the rest of the batch, and then restores the full wheel with the last winner under the pointer.
- **Animation.** Every spin lasts exactly 3,000 ms, driven by a `setTimeout` for the end and `requestAnimationFrame` for the motion. Speed ramps up in the first 8% and then slows with a cubic ease to a stop. The landing offset is uniform inside the winning segment but never closer than 0.15 of a segment to an edge, so there is no near-miss. With reduced motion the disc holds still, a seconds countdown shows, and the same 3,000 ms timer applies.
- **Look.** Equal segments colored by section. Radial labels in IBM Plex Sans, sized to the segment, truncated and then omitted below about 8.5 px. A stationary pointer and a stationary hub with the canonical balanced lyre. The hub is a second Spin control, and a labelled Spin button is the first. Result titles are Marcellus.
- **Filters** ([wheel-filters.tsx](../src/wheel/wheel-filters.tsx)). Musical, then section, then song, with every checkbox showing all, some or none of its songs, in words as well as in the box. A search changes only what is listed. A change applies at once and is disabled during a draw. Select all and Clear all, and Include shown and Exclude shown while searching, apply to the songs a search lists. The dashboard's wheel has "Skip songs already performed", which the public wheel does not (it has no session).
- **Filters and Results** are mutually expanding regions. The other shrinks to a one-line summary, and a landing opens Results. The disc keeps its size.
- **Results** ([wheel-results.tsx](../src/wheel/wheel-results.tsx)). Grouped in batches, the latest first and larger, with earlier batches below and still selectable. All three Pick 3 results are equally selectable and none is selected for the manager. A single spin's result is already selected, which commits nothing. Choosing is a separate, explicit button.
- **Modal and fullscreen.** The dashboard's wheel opens in a large modal. Fullscreen enlarges the same wheel instance with the browser's fullscreen, or a view that fills the window when the browser refuses (with a note), and returns to the modal. Escape leaves the larger view first and then closes the wheel. Resizing, rotating or going fullscreen never starts a draw.
- **Sound.** On by default, with a mute button that has an accessible name and `aria-pressed`. Ticks and a short result cue are synthesised with the Web Audio API, so there are no asset files. Failure to start audio shows a note and changes nothing else.
- **Lifecycle.** Closing the wheel keeps the songs and the order for that turn and clears the results. Completing a performance or changing the active turn (Advance, Skip, Hold, Boot, Undo, anything that changes who is current or what has been performed) restores the defaults, the original order and empty results. A customised pool is never persisted. Choosing a song returns to the dashboard and uses the same selection operation as the manual browser. A different song over a saved cast shows the established discard warning, and the same song is not offered again.
- **Public wheel.** [wheel/index.html](../wheel/index.html) is a second entry point built with the app, so it is served at `/Rhapsode/wheel/` under the Pages base. It renders the same wheel with its own state and the bundled EPIC catalog only. It imports nothing from the session, directory or storage code, and its bundle has no IndexedDB access. Selecting a result keeps that song on screen with a Copy title button. Reset wheel restores the defaults, the original order and empty results, and keeps the sound setting. There is no remote synchronisation, no sharing and no audience-only view.

## Decisions, deviations and judgement calls

1. **Saga-to-palette pairing is mine (Assumed).** Each of the nine sections takes the accent of one of the existing EPIC palettes. The pairing is a single table in [wheel-palette.ts](../src/domain/wheel-palette.ts) so Phase 7 can replace it. Unofficial and custom sections get a hashed fallback hue. Alternating tints inside a section keep neighbours apart without colour alone carrying the meaning, since every segment has a label or a result card.
2. **Sounds are synthesised placeholders.** They have not been heard on a speaker by anyone. The legacy `settings.wheelSound` (default off) is left unused and untouched. The mute preference is `localStorage["rhapsode.wheel-muted"]`, outside the persisted schema, so no schema or backup version changed.
3. **A character filter was not built as its own control.** Searching matches roles, and Include shown applies the match. This is a gap against "character filters" in the roadmap scope and is listed under refinements.
4. **"Skip songs already performed"** stays a checkbox on the dashboard wheel's filters.
5. **Pick 3 has no gap between spins**, and runs 9,000 ms in total.
6. **A single spin selects its result. Pick 3 does not.**
7. **"Next in line" is hidden by CSS at 52.5 em and wider**, and kept below that.
8. **Maximum width 1440 → 1680 px**, and **row height follows the window's height** as well as its width. These follow from the typography refinement and are visible in the capacity table below.
9. **A fluid size grows by a little less than a root font-size change.** At a 125% root, the current singer grows by about 19%, not 25%, because the window-relative part of the clamp does not follow the root. It still grows and never shrinks. The alternative, a pure `rem` scale, loses the growth with window width.
10. **Discord export is unchanged.** The `{{wheel_link}}` field and the GiraWheel fallback keep their current behavior, because the public wheel is not yet deployed. The [rule](requirements.md#wheel-link-replacement) is to keep GiraWheel until the Rhapsode wheel is publicly accessible. Linking to `/wheel/` is a separate change once it is. The wheel does not read a selection from a link, so "Rhapsode wheel links open the intended selection" is **not met** and stays open.
11. **Two new test files** and a new `vite.config.ts`. The config exists only to add the second page. It adds no dependency.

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

Text scale and zoom (1440 × 900 unless stated), measuring horizontal overflow and the current singer's computed size:

| Case | Page overflow sideways | Current singer |
| --- | --- | --- |
| Root font size 125% | none | 36.6 px |
| Root font size 150% | none | 42.5 px |
| Zoom 150% (960 × 600 CSS px) | none | 28.3 px |
| Zoom 200% (720 × 450, stacked layout) | none, and the page scrolls vertically | 28 px |
| Zoom 300% (480 × 300) | none, and the page scrolls vertically | 28 px |

Zoom is emulated by the equivalent smaller viewport at a higher device pixel ratio, not by a browser's zoom control (**Assumed** to match). At 200% and above, the stacked layout takes over by design and the page scrolls.

## Verification

**Executed:**

- `npm run lint`, `npm run typecheck` (the app and the browser tests) and the production build pass. The build output has two pages, and the wheel page's JavaScript contains no `indexedDB` reference.
- `npm test`: **794 tests passed and one skipped, across 31 files** (768 across 29 before this phase). The new files are the wheel domain tests (landing geometry for 1 to 60 segments, progress monotonicity, tri-state, shuffle and restore, uniformity against a seeded generator, distinct Pick 3, history) and the palette tests.
- `npm run test:browser`: **81 passed** (63 existing plus 13 in [wheel.e2e.ts](../tests/browser/wheel.e2e.ts) and five in [dashboard-layout.e2e.ts](../tests/browser/dashboard-layout.e2e.ts)). Five existing assertions changed for design reasons, and no behavior test was loosened: the song browser's button list now includes the launcher, the mode buttons are asserted hidden while a song is being changed, and two "Next in line" assertions that passed against hidden text now check the visible marker on the first waiting row and that Now Playing no longer shows it.
- **Exact timing.** With Playwright's clock paused, a spin is still running at 2,999 ms and finished at 3,000 ms, and Pick 3 runs three of them with a smaller wheel for each (40, 39, 38 songs) and returns to 40. Reduced motion holds the disc still and has the same boundaries. Changing the constant to 3,100 ms makes both tests fail, and it was restored.
- **Landing.** After a spin and after Pick 3, the pointer is inside the winning segment, between 5% and 95% of its width.
- **Safety.** Spinning, shuffling and filtering leave the saved record byte-identical, and so does opening and closing the wheel. Choosing writes the song and starts Solo. A different song over a saved cast warns first and writes nothing until chosen.
- **Lifecycle.** Close and reopen keeps the songs and the shuffled order and clears the results. Advance restores everything.
- **Public wheel.** It opens no database and writes only the sound preference. The manager's saved record is identical after using it.
- **Keyboard, focus and contrast (a short scripted pass, not an audit).** From the launcher, Enter opens the modal with focus on Spin. Tab then visits Spin, Pick 3, Shuffle, the sound button, the Filters toggle, the search box, Select all, Clear all and then the checkbox tree in order, and 80 further Tabs never left the dialog. Space on Spin runs a draw and opens the result, and Escape closes the modal and returns focus to the launcher. The hub button is deliberately outside the tab order, since Spin is the keyboard path. The text on all 40 default segments has a WCAG contrast ratio of at least 4.69:1 against its segment (computed from the drawn colors, no segment below 4.5:1), which is for the default neutral theme only.
- Screenshots of the dashboard, the launcher states, the modal (open, after Pick 3, fullscreen fallback, stacked), the standalone page and the zoomed and mobile layouts were taken and looked at.

**Inspected, not executed:** the accessible names and `aria` states of the wheel controls, in the source and through the role-based locators the tests use.

**Not verified, and not claimed:**

- Real sound on a real speaker, and the Web Audio path in any browser other than Chromium.
- The browser's own fullscreen. The tests force the fallback, and the real path was not exercised in the headless browser.
- Firefox, Safari, physical touch and a screen reader. Keyboard use was a short pass (above): operating Pick 3, the checkbox tree's partial states, the result radios and Choose by keyboard alone, and focus after a spin, were not walked through. Contrast of the Pick 3 and result cards, the launcher and the other themes was not measured.
- Real browser zoom and OS-level text scaling. Both were emulated as above.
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
2. The `/wheel/` page needs a check on the live Pages site, and the Discord export link then needs its own decision (see item 10 above).

**Meaningful refinements:**

- A character filter as its own control.
- Wheel links that open a chosen selection, which the roadmap lists and this phase did not build.
- Fonts and colors for the wheel in the Phase 7 themes. Nothing here hard-codes a theme, and the segment palette is one table.
- A real-speaker check of the sounds, and a decision on whether the old `wheelSound` setting should now be wired to the mute button.
- Proportional growth under a root font-size change (decision 9).

**Optional polish:** a launcher that turns slowly on hover, a thumbnail that mirrors the current filters, and a keyboard shortcut to open the wheel.
