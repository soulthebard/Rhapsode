# Phase 6 refinement: supplemental report (2026-12-02)

This follows the [refinement report](README.md) after the owner's direction to fix native fullscreen for the dashboard's wheel. Nothing is committed, pushed or deployed, and Phase 7 has not begun. The tick audition and the visual approval are still open.

Evidence labels: **Executed** (a command, test or behavior I ran), **Inspected** (read in source or a document), **Assumed** (not run).

## 1. Native fullscreen for the dashboard's wheel

**Cause.** Chromium refuses `requestFullscreen()` on a `<dialog>` ("Dialog elements are invalid"). The modal asked the dialog itself, so it always used the window-filling fallback.

**Fix, with the shared `Dialog` left alone in behavior.** The modal now wraps the wheel in its own container, `.wheel-screen`, inside the dialog body, and that container is what goes fullscreen ([wheel-modal.tsx](../../src/wheel/wheel-modal.tsx)). The dialog stays open around it. The one change to the shared component is that its existing Tab-containment function is exported and takes an optional root, so the modal can keep Tab inside the fullscreen container; with no root it behaves exactly as before ([dialog.tsx](../../src/ui/dialog.tsx)).

| Behavior | How it works | Evidence |
| --- | --- | --- |
| Native fullscreen, dashboard wheel | The screen container becomes `document.fullscreenElement`, fills the window, and has its own Exit fullscreen control in a reserved top row. | **Executed** in headless Chromium, no stubs. [Screenshot](technical/modal-native-fullscreen.png), [data](technical/modal-fullscreen.json). |
| Native fullscreen, public wheel | Unchanged (`.wheel-page`). | **Executed**, now also a regression test. |
| Fallback when fullscreen is unavailable | The dialog fills the window as before. | **Executed** by two tests: a browser that rejects the request, and one with no fullscreen support at all. |
| Fallback messages | Two true messages. Rejected: "This browser did not allow fullscreen, so the wheel fills the window instead." No support: "Fullscreen is not available in this browser, so the wheel fills the window instead." The note is cleared when the larger view is left. | **Executed.** |
| Selection, results, filters and animation | The wheel stays mounted, so the pool, the Monster-only filter, the result, the rotation and the Choose control are as they were on entry and exit. | **Executed:** rotation string and text compared before, during and after. |
| Focus | Entering moves focus to Exit fullscreen. Leaving, by the button or Escape, returns it to the Fullscreen control. Closing returns it to the Song wheel launcher. | **Executed.** |
| Keyboard | Thirty Tab presses and one Shift+Tab stay inside the fullscreen container. The dialog's hidden header toggle is inert and hidden from assistive technology while fullscreen, so there is one Exit control, not two. | **Executed.** |
| Escape | The first Escape leaves fullscreen (or the window-filling view) and does not close the wheel. The second closes it. | **Executed** with a key event that reaches the page. A real browser consumes the first Escape itself and exits fullscreen, which I could not exercise headless. **Not verified** in a headed window. |
| Close during a spin | Closing in the dialog, in the window-filling view and in native fullscreen each stop the ticks; the sound count holds still for the rest of the original spin. | **Executed** by three tests. |
| Other dialog consumers | The full browser suite and unit suite pass with the exported Tab helper. | **Executed**, see the gates below. |

One timing note: a second Escape that arrives before the browser has finished leaving fullscreen is absorbed rather than closing the wheel. That fails safe (a third press closes it), and I saw it once in a script that pressed Escape twice with no pause. A person does not press that fast.

Changed files: `src/wheel/use-fullscreen.ts`, `src/wheel/wheel-modal.tsx`, `src/ui/dialog.tsx`, `src/styles/wheel.css`, `tests/browser/wheel.e2e.ts`, `tests/browser/wheel-ticks.e2e.ts`.

## 2. Did the typography refinement increase headings and names?

**No.** The refinement raised supporting text only. The CSS diff touches the `--text-supporting` token and the places that used 12 px or 13 px text. It does not touch the current-singer, queue-name or section-heading tokens (**Inspected**: `git diff src/styles`). Those were already enlarged in the Phase 6 checkpoint (commit `c3063ac`), and so were identical at the start of this assignment. Computed sizes in the current build, by window width (**Executed**, [data](typography/heading-and-name-sizes.json)):

| Element | Handoff 01 / Phase 4 | Start of this refinement | After this refinement | 960 px | 1280 px | 1920 px |
| --- | --- | --- | --- | --- | --- | --- |
| Section headings (Queue, Song) | 16 | 18–20 | 18–20, unchanged | 18.1 | 18.9 | 20 |
| Now Playing singer name | 24 | 28–32 | 28–32, unchanged | 28.3 | 29.9 | 32 |
| Queue singer names | 15 | 17–18 | 17–18, unchanged | 17.1 | 17.5 | 18 |
| Supporting text (labels, counts, hints, states) | 12 | 12 | 13–14 | 14 | 14 | 14 |

The before-and-after probes in [typography/before/probe.json](typography/before/probe.json) and [typography/after/probe.json](typography/after/probe.json) agree: `current`, `queueName` and `heading` are identical at every probed size, while `nowLabel` rose from 13 to 13.1–14. The Handoff 01 column is **Inspected** from the original CSS in commit `e747031` and `docs/ui-ux.md`. If you want these larger still, that is a separate change to the type scale tokens in [base.css](../../src/styles/base.css); I have not made it.

## 3. Kept as asked

- **All four tick variants** are preserved, and `SELECTED_TICK` is still `baseline` in [wheel-sound.ts](../../src/wheel/wheel-sound.ts). *(Superseded: `SELECTED_TICK` no longer exists. The tick is a saved choice, Knock by default; see the [final report](final/README.md).)*
- **The corrected saga palette** (Vengeance and Ithaca) and the **geometry-driven tick scheduling** are untouched; their tests pass.
- **The flaky `performance.e2e.ts` test** stays in the [backlog](../backlog.md) with its assertions unchanged. It passed in the gates below.
- **Live GitHub Pages verification** stays outstanding until deployment: `/wheel/` returned 404 on the live site on 2026-12-02.

## 4. Files to review

**Audio** (all under [audio/](audio/)):

| What | Path |
| --- | --- |
| Single ticks: baseline, ratchet, knock, detent | `audio/ticks/baseline-tick.wav`, `ratchet-tick.wav`, `knock-tick.wav`, `detent-tick.wav` |
| Full 3-second spins, each variant on a 6, 20 and 50 song wheel | `audio/spins/spin-<variant>-<6|20|50>-songs.wav` (12 files) |
| The result cue, unchanged | `audio/result-cue.wav` |
| Schedule evidence | `audio/tick-schedule-evidence.png` |

These WAVs are rendered offline from the same voices the app uses. I tuned the three alternatives by measurement only. **No one has listened to them, including me.** Run the app to hear them with the real scheduler.

**Visual comparisons:**

| What | Path |
| --- | --- |
| Typography before and after (same states, same sizes) | `typography/before/` and `typography/after/`, with `zoom/` folders for 50 to 200% |
| Start with | `long-390x844-mobile.png`, `default-960x1080.png`, `zoom/default-1920x1080-z150.png`, `zoom/long-960x1080-z200.png` |
| Saga color reference and result screenshots | `palette/saga-palette-reference.png`, `palette/standalone-result-vengeance.png`, `palette/standalone-result-ithaca.png`, `palette/standalone-wheel-all-50-songs.png` |
| Dashboard wheel in native fullscreen (new) | `technical/modal-native-fullscreen.png` |
| Public wheel in native fullscreen | `technical/fullscreen-headless-standalone.png` |

## 5. Gates

Run after the fix and the documentation changes (**Executed**, Windows, Node 26.9.0):

| Check | Result |
| --- | --- |
| `npm run lint` | no findings (`--deny-warnings`) |
| `npm run typecheck` (app and browser tests) | pass |
| `npx vitest run` | 846 passed, 1 skipped, 35 files (unchanged) |
| `npx playwright test` (full suite, production build) | **99 passed** in one full run. The six new tests are three native-fullscreen tests for the dashboard wheel (state, focus, Tab and Escape; the Exit button; no fullscreen support at all), one for the public wheel, and two close-during-spin tests (window-filling view and native fullscreen) beside the existing one. The flaky `performance.e2e.ts` test passed in this run; it is still in the backlog. |
| `npm run build` and the `--base=/Rhapsode/` build | pass |

I did not run the new tests against the old code. They assert a `.wheel-screen` fullscreen element that the old code does not have, so they could not pass on it, but that is reasoning, not a run (**Assumed**).

Not verified: a headed or OS-level fullscreen window, the browser's own Escape handling, Firefox and Safari, screen readers, and touch.
