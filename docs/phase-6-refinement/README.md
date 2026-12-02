# Phase 6 refinement and closeout report

Written 2026-12-02 for the targeted review the assignment asks for. **Nothing is committed beyond the earlier checkpoints, pushed or deployed**, and Phase 6 is not formally closed. Evidence is labelled as in [AGENTS.md](../../AGENTS.md#evidence): **Executed**, **Inspected**, **Reported**, **Assumed**. The Phase 6 record is [phase-6.md](../phase-6.md); this report covers only the refinement.

## Summary

| Item | Result | Needs from the reviewer |
| --- | --- | --- |
| 1. Alternative ticks | Three alternatives and the baseline are rendered as single ticks and as full 3-second spins. The approved cue is unchanged. **The selection is still the baseline.** | Listen, and choose (or reject all). Nobody has heard these; I tuned them by measurement. |
| 2. Geometry-driven ticks | Done. Ticks are scheduled from the slice boundaries and the spin curve. Verified by unit tests, by a fake audio engine, and in a real browser on 3, 18 and 50 slice wheels. | None, apart from the listening check above. |
| 3. Saga colors | **One real mismatch found and corrected: Vengeance and Ithaca were swapped.** A test now reads the approved table and compares. | Confirm the correction on the labelled reference. |
| 4. Typography and zoom | Supporting text raised from 12 px to 13–14 px. Long usernames now wrap instead of being cut off. Matrix run at 50–200% zoom and on phone, tablet and desktop sizes. | Look at the comparison screenshots. Limitations below. |
| 5. Technical verification | Native fullscreen works on the public wheel. **The dashboard's wheel could not go native, because Chromium refuses `requestFullscreen()` on a `<dialog>`. That is fixed (see the [supplemental report](supplement.md)): a container inside the dialog goes fullscreen, and the fallback and its messages are accurate.** Selection links verified in a separate browser context and on the `/Rhapsode/` subpath. **The live site has no `/wheel/` yet (404).** | Deployment is not authorized. |
| 6. Closeout | Lint, type-check, 846 unit tests, 99 browser tests (93 at this report, six added with the fullscreen fix) and the build pass. Docs and backlog updated. | Targeted review. |

## 1. Alternative mechanical ticks

**Files** (all in [audio/](audio/)):

- [ticks/](audio/ticks/): one tick each, `baseline`, `ratchet`, `knock`, `detent`.
- [result-cue.wav](audio/result-cue.wav): the approved cue, unchanged.
- [spins/](audio/spins/): a full 3-second spin and the cue for each voice, on a sparse (6 songs), moderate (20) and full (50) wheel, 12 files. Each is 4 s long with the cue at 3.05 s.

All are rendered by the app's own sound code into an offline audio context, so they are what the browser would produce from the same schedule. The baseline and the cue are sample-identical to the files sent earlier (**Executed**: 0 differing samples over the compared length).

**Measured, single tick** (**Executed**, from the rendered samples):

| Voice | Character | Peak | RMS | Spectral centroid | Energy below 500 Hz |
| --- | --- | --- | --- | --- | --- |
| `baseline` | The current 1150 Hz triangle blip. Kept as the comparison. | −26.6 dB | −51.2 dB | 1190 Hz | 0% |
| `ratchet` | A dull plastic click: bandpassed and lowpassed noise over a short low sine. Reads as a ratchet pawl. | −24.7 dB | −44.5 dB | 353 Hz | 91% |
| `knock` | A wooden tap: a falling triangle, a noise burst and a low body at 95 Hz. | −24.5 dB | −46.1 dB | 335 Hz | 94% |
| `detent` | The heaviest: two noise bands and a falling low sine, like a detent clicking into a notch. | −23.2 dB | −41.8 dB | 214 Hz | 97% |

Each alternative has a small, deterministic pitch jitter per tick so a run does not sound machine-gunned. They are level-matched to the baseline to within about 3 dB of single-tick peak. In the 3-second demos the loudest event is the cue (−18.5 dB), and the highest overlap was three voices at the 30 ms spacing, with no clipped sample.

**Not established:** how any of these sound. The lower, more textured character is inferred from the spectrum, not from listening (**Assumed**). A speaker was not used.

**Selecting one:** `SELECTED_TICK` in [wheel-sound.ts](../../src/wheel/wheel-sound.ts) is `"baseline"`. Changing it to `"ratchet"`, `"knock"` or `"detent"` is the whole change. I did not change it, as asked. *(Superseded: `SELECTED_TICK` no longer exists. The tick is a saved choice, Knock by default; see the [final report](final/README.md).)*

## 2. Geometry-driven tick scheduling

Ticks used to be fired by a per-frame check of which slice was under the pointer. They are now planned ahead from the geometry, in [wheel-ticks.ts](../../src/domain/wheel-ticks.ts):

- `boundaryPasses(plan, count)` finds every moment a slice boundary reaches the stationary pointer, for the actual number of slices, the filtered and shuffled order, the starting angle of this spin, and the 3,000 ms ramp and deceleration. It uses `spinTimeAt`, the exact inverse of the spin curve, so no time stepping is involved. A disc that starts exactly on a boundary leaves it at once, so that boundary sounds at 0 ms.
- `scheduleTicks` thins boundaries closer than 30 ms (a fast, full wheel), and gives each tick a strength from the gap to the one before it.
- A look-ahead pump hands ticks to the audio clock slightly ahead of time. It anchors the audio clock to the spin clock with the median of nine readings, and drops a tick that would start more than 25 ms late rather than bunching it. A player caps simultaneous voices at four and enforces a minimum spacing.
- The spin is still 3,000 ms, with no added delay. Reduced motion schedules no ticks.
- Cancelling (the wheel closes, the turn changes, or a new spin starts) stops every pending and playing tick and fades the bus. Nothing starts afterwards.

**Evidence.** [audio/tick-schedule-evidence.png](audio/tick-schedule-evidence.png) plots one planned spin from 100° for each size (**Executed**, from the app's own functions):

| Wheel | Boundaries that pass | Sounded | Too close to sound | Closest sounded pair | Final gap |
| --- | --- | --- | --- | --- | --- |
| 3 slices (sparse) | 22 | 22 | 0 | 49 ms | – |
| 20 slices | 144 | 58 | 86 | 30 ms | 169 ms |
| 50 slices (full) | 361 | 72 | 289 | 30 ms | 125 ms |

- **Unit tests** ([wheel-ticks.test.ts](../../src/domain/wheel-ticks.test.ts), [wheel-sound.test.ts](../../src/wheel/wheel-sound.test.ts)): the inverse of the curve; agreement with a brute-force millisecond stepping for wheels of 3, 6, 20, 40 and 50 songs and many start angles; thinning; the disc slowing so the last gaps widen; the pump (look-ahead, late drop, mute, end, start-up drift); and a fake audio context for cancel, dispose, a stalled page, the voice cap, and failure reporting.
- **Real browser** ([wheel-ticks.e2e.ts](../../tests/browser/wheel-ticks.e2e.ts), real time, not the fake clock): on 3, 18 and 50 song wheels, each tick's queued start time is compared with the moment the wheel applied the boundary rotation (median within 10 ms, 90th percentile within 30 ms), ticks are at least 27 ms apart on the audio clock, and none follows the result. A fourth test closes the wheel mid-spin and checks that nothing starts afterwards.
- **Live alignment** (**Executed**, headless Chromium, three runs of the final code, outside the test suite): deviations were −4 to +7 ms with a median of 0.4–2.2 ms, including the first audio context of a browser process.

**What this does not show.** It measures when the browser was asked to start each tick, not what a speaker produced. Output latency, Bluetooth delay and other browsers were not measured.

**A behavior worth knowing.** On a machine too busy to run the page, the pump drops a late tick instead of bunching it. Under eight parallel test workers the sparse wheel sounded 10 of its 21 boundaries on one run. Dropping is deliberate (a stray late tick sounds worse than a missing one), and the schedule itself, which the unit tests check, is complete. Because of it, two of my first e2e assertions were load-sensitive and failed in stress runs. They were reworked to check the audio clock's own start times, and the properties that depend on every tick arriving are left to the unit tests. The tick tests then passed 32 of 32 under 8 workers, and the full suite passed on its final run.

## 3. Saga color associations

**Audit.** The approved table is the canonical palette table in [ui-ux.md §2.4](../ui-ux.md). I compared each saga with the accent that table names for it.

| Saga | Approved palette | Approved accent | Before | After |
| --- | --- | --- | --- | --- |
| Troy | Burning Troy | `#F2A16B` | matched | matched |
| Cyclops | Obsidian | `#E57A68` | matched | matched |
| Ocean | Abyssal Tide | `#83CBD2` | matched | matched |
| Circe | Enchanted Orchid | `#E0A8C8` | matched | matched |
| Underworld | Stygian Mist | `#BDD9D0` | matched | matched |
| Thunder | Olympian Gold | `#E9D178` | matched | matched |
| Wisdom | Athenian Azure | `#A5B9F0` | matched | matched |
| **Vengeance** | Poseidon's Trident | `#D5C18A` | **had Crimson Bow's `#E594A0`** | matched |
| **Ithaca** | Crimson Bow | `#E594A0` | **had Poseidon's `#D5C18A`** | matched |

The pairing in [wheel-palette.ts](../../src/domain/wheel-palette.ts) had been recorded as my own assumption, and for these two sagas the assumption was wrong. No palette was redesigned: only the two pairings were swapped back to the approved ones. The unofficial Cut Song Saga stays neutral, as before.

**One table everywhere.** The disc, the filter swatches, the result cards and the launcher thumbnail all read `SAGA_PALETTE`, so the embedded and standalone wheels agree.

**Evidence.**

- [palette/saga-palette-reference.png](palette/saga-palette-reference.png): a labelled table of every saga, its approved palette and accent, the color the app uses (read from the app's own `sectionColor()`), a match marker, both segment depths with text on them, and the label contrast. It is generated from the app's modules, not drawn by hand.
- [standalone wheel, all 50 songs](palette/standalone-wheel-all-50-songs.png), [a Vengeance result](palette/standalone-result-vengeance.png), [an Ithaca result](palette/standalone-result-ithaca.png) and [the embedded wheel](palette/embedded-wheel-dashboard.png).
- A unit test parses the approved table in `ui-ux.md` and compares every row with the app (it fails against the old pairing, which I confirmed). A browser test checks the accent of every saga on the disc, in the filters and on result cards, in both wheels.

## 4. Typography and responsive scaling

**Changes.**

1. **Supporting text.** About 52 elements were 12 px: the song list's "Saga · track" lines, hints, readiness text, queue status notes, the empty Holding line, the export format and the song picker's context. They now use `--text-supporting`, `clamp(0.8125rem, …, 0.875rem)`, which is 13.1 px at 960 px wide and 14 px at 1920. Two 12 px items remain. This is the supporting-hierarchy readability change; no heading, singer-name or row size moved.
2. **Long usernames.** Queue names used to be cut with an ellipsis. Two different 32-character names that share a start looked identical (`abcdefghijklmnopqrstuvwx…`, `thirty_two_character_usern…`), which is an identity problem in a queue. Names now wrap, and break after `_`, `.` and `-` where a break is needed (a `<wbr>` is added for names of 14 characters or more). Now Playing's name used to break in the middle of a word (`ov/er_1`); it now breaks after a separator. No username is shortened anywhere.

**Unchanged:** the current singer (28.3–32 px), queue names (17.1–18), section headings (18.1–20), row height (38–42) and the Phase 6 type scale.

**Matrix** (**Executed**, headless Chromium; zoom is emulated, see limitations). Each row is the dashboard seeded with the stated queue, probed for text size, sideways overflow, controls outside the window and text under 12 px. All sizes below showed **no horizontal overflow, no control off-screen and no text under 12 px**.

| Window and zoom (CSS px) | Layout | Current | Queue | Row | Notes |
| --- | --- | --- | --- | --- | --- |
| 1920×1080, 100% | side by side | 32 | 18 | 41 | |
| 960×1080 (half monitor), 100% | side by side | 28.3 | 17.1 | 38 | |
| 1920×1080 at 50% (3840×2160) | side by side | 32 | 18 | 42 | content capped at 1680 CSS px |
| 1920×1080 at 75% | side by side | 32 | 18 | 42 | |
| 1920×1080 at 125% (1536×864) | side by side | 31.2 | 17.8 | 39 | |
| 1920×1080 at 150% (1280×720) | side by side | 29.9 | 17.5 | 38 | |
| 1920×1080 at 200% (960×540) | side by side | 28.3 | 17.1 | 38 | page scrolls vertically |
| 960×1080 at 50% / 75% | side by side | 32 / 29.9 | 18 / 17.5 | 42 / 40 | |
| 960×1080 at 125% (768×864) | stacked | 28 | 17 | 38 | queue first |
| 960×1080 at 150% (640×720) | stacked | 28 | 17 | 38 | |
| 960×1080 at 200% (480×540) | stacked | 28 | 17 | 38 | |
| 720×900 | stacked | 28 | 17 | 38 | |
| 390×844 phone portrait | stacked | 28 | 17 | 49 | row height is the touch target |
| 844×390 phone landscape | side by side | 28 | 17 | 49 | page scrolls, see below |
| 2560×1440 | side by side | 32 | 18 | 42 | |

Several of these were also captured with long usernames, with a heavy queue (60 waiting, 14 held) or with an empty queue (see the file names). The raw numbers are in `probe.json` beside each set of screenshots.

**Screenshots.** [typography/before/](typography/before/) and [typography/after/](typography/after/) hold the same states at the default, mobile and narrow sizes. Their `zoom/` folders hold 50, 75, 125, 150 and 200% at 1920 and 960 px wide, long names at several zooms, heavy queues, and empty queues. Start with the pairs `long-390x844-mobile.png` (before and after, long names wrapping on a phone), `default-960x1080.png`, `zoom/default-1920x1080-z150.png` and `zoom/long-960x1080-z200.png`.

**Reading the before probe.** The "before" `probe.json` files came from an earlier version of my probe that counted visually hidden text as clipped, so their clipped-text counts are not comparable and I do not claim a before-and-after on that number. The after probes exclude those, and the long-name change is shown by the screenshots and by a browser test that fails when the CSS is removed.

**Limitations, not defects:**

- **Narrow windows stack the workspaces with the queue first.** That is the approved behavior. With a heavy queue the Song panel is then far down the page (about 2,550 px of scroll at 640 px wide, 150% zoom).
- **Phone landscape** is 390 px high, so the page scrolls and the queue is mostly below the fold.
- **At 50% zoom** the content is capped at 1680 CSS px, so type is about 9 physical pixels. That is what zoom does.
- **Zoom is emulated** by a smaller viewport at a higher pixel ratio. The browser's own zoom control and OS-level text scaling were not used (backlog A-19).
- A few labels, "Edit template" and "Collapsed to fit", become visually hidden in narrow containers by design.
- A fluid size does not grow exactly in proportion to a root font-size change ([phase-6.md decision 9](../phase-6.md)).

## 5. Technical verification

**Environment.** Headless Chromium 1255 under Playwright, on Windows. Playwright's older full Chromium would not launch a headed window here, and no Firefox or WebKit is installed. So nothing below was run in a headed browser, Firefox or Safari.

### Native fullscreen

| Check | Result |
| --- | --- |
| Public wheel, real `requestFullscreen()` with no stub | **Executed, works.** `document.fullscreenElement` is the wheel page, no fallback note appears, a spin completes inside fullscreen, and Exit fullscreen leaves it. [Screenshot](technical/fullscreen-headless-standalone.png), [data](technical/fullscreen-headless.json). |
| Dashboard's wheel (the modal), real `requestFullscreen()` | **Executed, did not work as first written, now fixed.** `fullscreenElement` stayed empty and the window-filling fallback was used. After the fix it is the wheel's container, with no fallback note. See the [supplemental report](supplement.md). |
| Browser-level Escape from native fullscreen | **Not verified.** A synthesized key press does not reach the browser's own handler in headless mode. The Exit control was used. |
| A real window, a second monitor, or OS-level fullscreen | **Not verified.** |

**Defect found.** The modal wheel asks the `<dialog>` element itself to go fullscreen. Chromium refuses that: `dialog.requestFullscreen()` rejects with `TypeError: Dialog elements are invalid`, while the same call on a `<div>` inside the dialog succeeds (**Executed**). The code and CSS (`.dialog--wheel:fullscreen`) assumed the dialog could be the fullscreen element, and the existing test stubs the request to fail, so it only ever exercised the fallback. The effect for a manager is that Fullscreen on the dashboard's wheel fills the browser window but keeps the browser's own chrome, and says "This browser did not allow fullscreen" when it was the app that asked for something invalid. I expect other browsers to refuse a dialog too, because that comes from the Fullscreen specification, but that is **Assumed**.

**Fix (made after this report, on the owner's direction).** The modal wraps the wheel in its own container inside the dialog and asks that container for fullscreen, with its own Exit control. The shared `Dialog` changed only by exporting its Tab-containment helper with an optional root. Details, tests and evidence are in the [supplemental report](supplement.md).

### Standalone wheel deployment

- **Not deployed.** `https://soulthebard.github.io/Rhapsode/` returned 200 and `https://soulthebard.github.io/Rhapsode/wheel/` returned **404** on 2026-12-02 (**Executed**, `curl`). The live site predates Phase 6, so `/wheel/` is not verified on Pages.
- **Simulated:** the exact Pages command, `vite build --base=/Rhapsode/`, was built and served locally under `/Rhapsode/` with `vite preview` (**Executed**). The manager app at `/Rhapsode/` and the page at `/Rhapsode/wheel/` both returned 200, every request stayed on that one origin, and no request failed or returned an error status. The wheel page's scripts and stylesheet load from `/Rhapsode/assets/…`. This does not prove GitHub Pages serves it the same way. [data](technical/pages-base-link-check.json), [screenshot](technical/standalone-wheel-pages-base.png).

### Selection links

On that `/Rhapsode/` build (**Executed**, headless Chromium):

| Check | Result |
| --- | --- |
| Link generated by the wheel's "Link to this selection" row | `…/Rhapsode/wheel/#sel=1.AAAAAAEAAA`, using the Pages subpath |
| Copy link, then read the real clipboard | The clipboard equals the text shown |
| Opened by pasting it into a **separate browser context** with no shared storage | Opens the public wheel with 1 song and says "Opened from a link with 1 song on the wheel." |
| Refresh | The same wheel, the same message, the fragment unchanged |
| Direct navigation (typed URL), on the dev server and the subpath build | Opens with the selection |
| Independence from private data | The public page contacted one origin, wrote nothing to `localStorage`, `sessionStorage` or IndexedDB, showed none of the manager's singers or any manager control, and spun to a result. Opened in the manager's own browser, it showed none of the manager's data either. |

The fragment is never sent to a server and carries only song places in the frozen version 1 list. Two earlier browser tests ([wheel.e2e.ts](../../tests/browser/wheel.e2e.ts)) cover the copy and open flow and unreadable links on the production build, and they still pass.

**Not verified:** another browser engine (Firefox, Safari), another device, and a link opened from Discord. Those need the deployment.

## 6. Closeout checks

**Executed** on 2026-12-02, in this working tree:

| Check | Result |
| --- | --- |
| `npm run lint` | no findings (`--deny-warnings`) |
| `npm run typecheck` (app and browser tests) | pass |
| `npx vitest run` | **846 passed, 1 skipped, 35 files** (was 810, 32 files) |
| `npx playwright test` (full suite, production build) | **93 passed** (was 87) when this report was written, run three times in all; **99 passed** after the fullscreen fix, in one full run (see the [supplemental report](supplement.md)). |
| `npm run build` | pass; the `--base=/Rhapsode/` build also passes |

**One flaky failure, disclosed.** In the first full run, `performance.e2e.ts › a retained cast … Cancel keeps them` failed together with a tick test. It passed alone and in both later full runs, and it is a file I did not change. I did not investigate it further and treat it as a load-sensitive flake (**Assumed**). It is not fixed. The tick tests failed the same way under load, for the reasons given in section 2, and were corrected.

**Regression coverage added:** the tick geometry and sound tests; the palette-against-the-approved-table test and the saga-color browser test; the long-name wrapping test (390×844 and 480×540); the soft-break unit tests; and the four tick browser tests. Details are in [tests/browser/README.md](../../tests/browser/README.md).

## Remaining limitations

- No one has listened to the alternative ticks or to the geometry-scheduled baseline on speakers. The choice is open.
- Tick timing is the scheduled start, not speaker output. Chromium only.
- Real-window fullscreen and the browser's own Escape are not verified (headless only).
- No headed browser, Firefox, Safari, touch device, screen reader or OS-level text scaling. Zoom is emulated.
- `/wheel/` is not on the live site, and Pages itself was not tested.
- One unexplained flaky e2e (`performance.e2e.ts`).
- The older backlog checks (long session, 500 singers, physical drag) were not repeated.

## Where things are

| | |
| --- | --- |
| Ticks | [audio/ticks/](audio/ticks/), [audio/spins/](audio/spins/), [audio/result-cue.wav](audio/result-cue.wav), [audio/tick-schedule-evidence.png](audio/tick-schedule-evidence.png) |
| Palette | [palette/](palette/) |
| Typography | [typography/before/](typography/before/), [typography/after/](typography/after/) |
| Technical | [technical/](technical/) |
| Code | [wheel-ticks.ts](../../src/domain/wheel-ticks.ts), [wheel-sound.ts](../../src/wheel/wheel-sound.ts), [use-wheel.ts](../../src/wheel/use-wheel.ts), [wheel-palette.ts](../../src/domain/wheel-palette.ts), [singer-surfaces.tsx](../../src/singer-surfaces.tsx), `src/styles/` |
