# Phase 6 final refinements: report (2026-12-02)

**Approved 2026-12-02** (see [Approval](#approval-and-checkpoint) below). Written before the local Phase 6 checkpoint commit; nothing is pushed or deployed, and Phase 7 has not begun. This follows the [refinement report](../README.md) and the [supplement](../supplement.md), and it closes the final refinement authorization.

Evidence labels: **Executed** (a command, test or behavior I ran), **Inspected** (read in source or a document), **Assumed** (not run).

## Approval and checkpoint

The project owner approved this report and the completed Phase 6 implementation on 2026-12-02, with no further refinement cycle, and decided the open items:

- **Tick preference.** The device-local persistence (`rhapsode.wheel-tick` beside the mute preference) is approved. No backup schema change. The tick preference stays independent of manager-session data, session handoffs and selection-specific wheel URLs. Knock stays the default, with Ratchet and Classic as alternatives.
- **Vengeance palette.** The wheel implementation is preserved. For Phase 7, the light primary is **adjusted from `#237B68` to `#217461`** (4.74:1 on the canvas, 5.36:1 on the surface), and the light Crimson Current `#A63A48` is **accepted**. The dark Crimson Current `#C85660` is kept as an **expressive, decorative token only**: not for essential text, meaningful graphical indicators or interaction states. If Phase 7 needs the crimson for those, it adds a separate accessible derivative. These are specification updates only, recorded in [ui-ux.md §2.4.1](../../ui-ux.md); the theme architecture is not built.
- **Deferred verification stays in the [backlog](../../backlog.md):** headed native fullscreen and the browser's own Escape, Firefox and Safari, screen reader and touch, physical-speaker audio, the combined 300% text and 400% zoom limit, and the live GitHub Pages standalone wheel and selection links. None blocks the checkpoint. **The GiraWheel export fallback stays** until its replacement is verified on the deployed site.
- **About the intermittent tests.** The retained-cast fix and the Escape fix were checked against finite stress runs (0 of 60 and 96 of 96 after the fixes). That is evidence, not proof, and says nothing that a race cannot recur.

## Summary

| Item | Result |
| --- | --- |
| 1. Configurable tick sounds | Done. Knock (default), Ratchet, Classic. Audition in the wheel and in Settings. Saved on this device. |
| 2. Revised Vengeance palette | Done. Poseidon's Trident is now viridian, with the dark values you gave. The light values (primary adjusted to `#217461`) and both secondary accents are approved specification for Phase 7, not implemented. |
| 3. Fullscreen | Approved behavior unchanged, **but regression testing found one defect, fixed** (see section 3). |
| 4. Extreme scaling | Done in real Microsoft Edge with genuine settings. 300% text and 400% zoom pass. Both together, which is beyond WCAG, does not. |
| 5. Retained-cast flake | Cause established: a race in the test helper, not a product defect. One test line fixed, no assertion changed. |
| 6. Gates | All pass: **856 unit tests (1 skipped), 109 browser tests**. |

## 1. Tick sounds

**What you get.** Three choices, in this order: **Knock** (the default), **Ratchet**, **Classic** (the original single tone). Detent is not offered. Each has a "Hear" button, and choosing one also plays it, so the choice and the audition are one click. An audition is a short run of 13 slowing ticks (about 2 s with its tail) that goes through the same player, rate limiter and voice cap as a real spin. A new audition replaces the old one, and a spin starting, muting, closing or resetting stops it.

**Where.** In the wheel, a **Tick: Knock** button beside Mute opens a small "Tick sound" popover. In **Settings**, a "Wheel sound" card has the same choice. Both are the same component. In the wheel, the Hear buttons are disabled while sound is muted (with the reason shown) and while a spin is running, so an audition never talks over a spin. In Settings, pressing Hear while muted plays nothing and says why.

**Unchanged, and tested as unchanged.** The result cue, the geometry-driven tick schedule, the rate limit, the voice cap, cancellation, and the exact 3,000 ms spin.

**A decision to confirm: where the choice is saved.** It is stored in this browser's localStorage under `rhapsode.wheel-tick`, next to the existing mute setting, not in the durable snapshot. I chose that because the standalone wheel must not read the manager's session data, and it needs the same preference. It also needs no schema bump and no migration. **The trade-off: the choice is per device and is not in backups or restores.** If you want it in the backup, that is a snapshot schema change and needs your approval. A missing, unreadable or unrecognized stored value means Knock, so every existing installation gets Knock with nothing to migrate. If the browser cannot save, the choice holds for the visit and the wheel says "This browser could not remember the tick sound."

| Verification | Evidence |
| --- | --- |
| Default is Knock with no stored value, with only the old mute key stored, and with a bad stored value | **Executed**, unit and browser tests |
| Choosing persists across reload, and the next spin uses the chosen voice (voices told apart by their audio layers) | **Executed**, browser test |
| The public wheel shows and uses the same choice and stores nothing but the `rhapsode.wheel-tick` and mute keys, opens no database | **Executed**, browser test |
| Muted: auditions refuse. Busy: auditions refuse. Closing mid-audition stops it | **Executed** |
| Settings audition and persistence, and the choice is absent from a downloaded backup | **Executed** |
| Storage failure: the choice holds for the visit and the note appears | **Executed** |

Screenshots (all **Executed** renders from the production build): [default Knock](sound/wheel-tick-choice-default-knock.png), [Ratchet chosen](sound/wheel-tick-choice-ratchet-chosen.png), [muted](sound/wheel-tick-choice-muted.png), [Settings](sound/settings-wheel-sound.png), [public wheel](sound/standalone-tick-choice.png).

**Not verified:** nobody has listened to these through the live scheduler on speakers beyond the Design Lab's evaluation, and audible output cannot be tested headless. The tests show which voices the page asked the audio engine to start, and when.

## 2. Vengeance palette

"Poseidon's Trident" keeps its name. The wheel segment, the saga's filter and result cards, and the palette reference are viridian now, and no other saga changed.

| | Canvas | Surface | Primary accent | Foreground | Secondary accent |
| --- | --- | --- | --- | --- | --- |
| Dark (implemented) | `#142923` | `#203D35` | `#45BFA5` | `#E8F4EF` | `#C85660` (not a token yet) |
| Light (approved specification, not implemented) | `#E1EFE8` | `#F5FBF8` | `#217461` (was `#237B68`) | `#203C33` | `#A63A48` |

The canonical table in [ui-ux.md](../../ui-ux.md) carries the dark values; the new section 2.4.1 there carries the light values, the secondary accent and the measurements below. The secondary accent is **not one of the four base tokens** and is left for Phase 7. The regression tests pin all nine sagas' accents and the Vengeance values, check that the old color is gone from the wheel, and check that the spec documents the light values and the secondary as non-tokens.

Contrast, computed from the hex values (**Executed**, WCAG relative luminance):

| Pair | Ratio | Reading |
| --- | --- | --- |
| Dark primary on canvas | 6.75 | Text-safe |
| Dark primary on surface | 5.19 | Text-safe |
| Dark secondary `#C85660` on canvas | 3.61 | Large text and graphics only |
| Dark secondary on surface | **2.78** | **Below 3:1.** Decorative use only, never alone |
| Light primary `#237B68` on canvas (superseded) | 4.32 | Below 4.5:1, which is why it was adjusted |
| **Light primary `#217461`** on canvas / surface | **4.74 / 5.36** | Text-safe on both. The approved value |
| Light secondary `#A63A48` on canvas / surface | 5.34 / 6.03 | Passes. Approved |

Both open contrast questions were decided by the owner: the light primary was adjusted to `#217461`, and the dark crimson stays decorative. Screenshots: [palette reference with the Vengeance dark and light identity card](palette/saga-palette-reference.png), [standalone wheel, all 50 songs](palette/standalone-wheel-all-50-songs.png), [Vengeance result](palette/standalone-result-vengeance.png), [Ithaca result, unchanged](palette/standalone-result-ithaca.png), [dashboard wheel](palette/embedded-wheel-dashboard.png).

## 3. Fullscreen: one defect found by regression testing, fixed

The approved behavior is unchanged. While running the full suite after the sound work, the close-during-spin test for native fullscreen failed in parallel runs. I traced it instead of retrying it:

- **Test fault.** It waited for a button named "Fullscreen", and Playwright's name match is a case-insensitive substring, so the in-screen "Exit fullscreen" button satisfied the wait while fullscreen was still open. The second Escape therefore arrived early. I made the wait exact.
- **Product defect, exposed by that early Escape.** A second Escape within about 100 ms of the first, while the browser is still leaving fullscreen, makes the browser close the dialog itself. The modal's handler asked "is there anything to leave?", saw fullscreen still set, and answered "leave it" instead of closing the wheel. The dialog was gone but the app still believed the wheel was open, so **the launcher then did nothing until the page was reloaded**. A held Escape key can produce this. I measured it (**Executed**): 8 of 24 loaded runs left the wheel unreachable.
- **Fix** ([wheel-modal.tsx](../../../src/wheel/wheel-modal.tsx)): if the dialog is already closed, closing the wheel wins over leaving fullscreen. Normal Escape handling, the fallback and the other dialogs are unchanged.
- **New regression test** in `wheel.e2e.ts`: two Escapes with no pause close the wheel and it opens again. It failed 13 of 24 loaded runs on the old code and passes 24 of 24 on the new (**Executed**). The close-during-spin tests pass 72 of 72 loaded runs.

## 4. Extreme accessibility scaling

**Genuine settings, not viewport approximations.** I drove real Microsoft Edge 158 (Playwright `channel: "msedge"`, headless, an isolated temporary profile) and set the browser's own preferences in that profile: **default font size 48 px** for "300% text" (the root font computes to 48 px, and the `em` media queries respond), and **page zoom 400%** (the CSS viewport drops to about 312×226 in a 1280-wide window and 472×246 in a 1920-wide one, at a device pixel ratio of 4). The headless Chromium shell ignores both preferences, so it is not used for this. Screenshots of a zoomed page are taken through the DevTools protocol, because Playwright's own crop them. The profile was seeded once at default settings, because storage persists in a profile.

The full table is in [scaling/results.json](scaling/results.json), with screenshots in each condition's folder. Every scenario below is the dashboard, the wheel modal, the tick popover, a completed spin and Choose, fullscreen (the fallback; Edge headless would not grant native fullscreen), Settings, the add-singers dialog, and the public wheel before and after a spin.

| Condition | Horizontal overflow | Controls off screen or obscured | Clipped by hidden overflow | A spin completes and Choose is reachable |
| --- | --- | --- | --- | --- |
| 100% (baseline) | 0 | 0 | 0 | Yes |
| **300% text**, 1280 and 1920 windows | 0 | 0 | 0 | Yes |
| **400% zoom**, 1280 and 1920 windows | 0 | 0 | 0 | Yes |
| 300% text **and** 400% zoom, 1920 window (exploratory) | 54 to 237 px | 1 in two scenes | 2 to 3 in four scenes | Yes |

**Two real defects found and fixed at 400%.** Text was cut off with an ellipsis in the wheel's collapsed region summary and in the song picker's source name. Both now wrap ([wheel.css](../../../src/styles/wheel.css), [performance.css](../../../src/styles/performance.css)). After the fix, the only "cut" text left is two labels in the export panel that are collapsed on purpose ("Collapsed to fit", "Edit template"); they stay available to assistive technology.

**Limits, stated plainly.**

- **The wheel modal at 400% leaves about 70 CSS px of body height** between its fixed header and footer, in a 1280-wide window. Everything is reachable by scrolling, but it is cramped. I did not redesign it.
- **The combined condition** (300% text on top of 400% zoom, about a 192 px root at 472 px wide) still overflows sideways; the Search filters input is the widest offender. WCAG's reflow criterion asks for 400% zoom and a text-size increase separately, not both together, so this is beyond the requirement. I report it and did not chase it, because fixing it would mean reworking the approved layout.
- The approved type scale is untouched.
- This is automated measurement plus screenshots. **No one walked it with a screen magnifier or a screen reader.**

## 5. Retained-cast test: cause established

**Cause: a race in the test helper.** It is not a product defect and not general instability.

Evidence:

1. **Reproduced under load.** `performance.e2e.ts "retained cast"` with `--repeat-each=60 --workers=12` failed 3 of 60 times, and a second run of 48 failed 3 times. Every failure was a 30 s timeout. The call log of each read "waiting for Change song button", at the `chooseSong` helper.
2. **The page snapshots at the timeout** (`error-context.md`) are identical in all three: the Song panel shows the open song search with no "Change song" button, which is the correct state after "Clear song". So the app was right and the test was waiting for a button that was never going to come back.
3. **The mechanism, by inspection.** "Clear song" saves to storage first and the panel updates when the save returns ([app.tsx](../../../src/app.tsx) `runSession`). The helper decided whether to press "Change song" from a one-time `count()`, which does not retry. If it ran in the gap between the click and the save, it counted the old button, then waited for it after it had gone.
4. **The mechanism, measured.** A throwaway probe cleared a song and counted "Change song" buttons at once, 120 times under the same load: **1 run still saw the stale button right after the click returned**, and it was gone once the picker appeared. That is the race, observed directly. (The probe was deleted, not committed.)
5. **Confirmed by the fix.** After the change below, the same load gave **0 failures in 60**, against 3 in 60 before.

**The change** ([performance.e2e.ts](../../../tests/browser/performance.e2e.ts), one added line before the call that follows "Clear song"): wait for the cleared state, the open song search, before the helper decides. No assertion was weakened, removed or loosened, and the product code is unchanged by this item. **Remaining uncertainty:** 0 of 60 is evidence, not proof, since the original rate was about 5%; I did not find another call site with the same pattern (the other callers start from a fresh page or after a dialog closes), but I read them rather than ran them under load.

**A related fix.** With Knock as the default voice, the three tick-timing tests in `wheel-ticks.e2e.ts` failed on every run, not intermittently. They counted every started sound source as a tick, and Knock starts several layers per tick. They now group the layers of one tick (started within 10 ms of each other) before measuring. All of their assertions are unchanged, and the spacing check still requires ticks to be at least 27 ms apart.

## 6. Gates

All **Executed** after the last code change (Windows, Node 26.9.0):

| Check | Result |
| --- | --- |
| `npm run typecheck` (app and browser tests) | pass |
| `npm run lint` (`--deny-warnings`) | no findings |
| `npx vitest run` | **856 passed, 1 skipped**, 35 files |
| `npx playwright test` (full suite, production build) | **109 passed** |
| `npm run build` and the `--base=/Rhapsode/` build | pass |

Test counts moved from the last report: unit 846 → 856 (one palette test was added at the approval), browser 99 → 109 (nine new tests in `wheel-sound-choice.e2e.ts` and the Escape regression test in `wheel.e2e.ts`).

## Remaining limitations

- **Not tested:** a headed or OS-level fullscreen window and the browser's own Escape handling (headless only), Firefox, Safari, a screen reader, a screen magnifier, and physical touch on the wheel. Native fullscreen returned nothing in headless Edge, so the scaling run used the window-filling fallback.
- **Sound** was not heard through the live scheduler by me or the tests. The timing tests measure when a sound is requested, not what a speaker produces.
- **The live site.** `/wheel/` returned 404 on GitHub Pages on 2026-12-02. The `/Rhapsode/` build was verified locally only. Selection-specific links and the standalone wheel have not been opened from the deployed site, so **the GiraWheel export fallback stays**, and `{{wheel_link}}` is unchanged.
- **Tick preference** is per device and not in backups (section 1).
- **Palette:** the light values and the secondary accent are documented, not implemented, and two contrast pairs need a decision (section 2).
- **Combined 300% text and 400% zoom** still overflows sideways (section 4).
