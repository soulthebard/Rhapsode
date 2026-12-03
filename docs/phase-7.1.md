# Phase 7.1: Wheel presentation enhancements (Pick 3 darts)

**Status (2026-12-02): finally approved and closed, with a local checkpoint commit. Not pushed or deployed.** The Design Lab gave final visual and motion approval and the owner auditioned and accepted the production sound; the owner accepted the technical verification ([section below](#final-approval-and-the-local-checkpoint-2026-12-02)). The [implementation record](#implementation-record-2026-12-02) says what was built, how it was verified, what could not be, and where it departs from the V2 reference. The specification that follows this note is unchanged, as supplied by the owner. Phases 6, 6.1, 7 and 7.1 are closed and their approved decisions are not reopened. The GiraWheel export fallback stays. The V2 prototype is preserved locally, unmodified, Git-ignored and excluded from both builds and from any publication, its embedded WAV is never extracted or redistributed, and production uses its own synthesized impact sounds and the established result cue.

This page records the approved specification as supplied by the owner, so that it is in the repository before the work starts. Evidence labels in the eventual implementation report follow [AGENTS.md](../AGENTS.md#evidence): Executed, Inspected, Reported, Assumed.

## Approved reference

`rhapsode-pick3-lab-v2.html` (the Design Lab's "Pick 3 Motion Lab", V2) is the approved **visual, motion and sound reference**. It is a behavioral and visual reference, not production code: integrate the approved presentation into the existing architecture rather than copying the laboratory implementation. It is a single 112 KB file that the owner supplied outside the repository, with an embedded result-cue WAV of unrecorded authorship and licensing. **It is kept locally, unmodified, at [docs/design-references/pick3/rhapsode-pick3-lab-v2.html](design-references/pick3/rhapsode-pick3-lab-v2.html), and is excluded from Git by `.gitignore` (`docs/design-references/pick3/*.html`)**, so it is in no commit and is not published. It is also outside both production builds. Only [its README](design-references/pick3/README.md), which records its provenance review and the publication boundary, is tracked. The production application does not use the WAV, and the open point about its terms is recorded there rather than blocking anything. The prototype's dart-length target (about 50 CSS px minimum) and enlarged silhouette are starting references, not rigid dimensions.

## What it supersedes

Phase 6 made Pick 3 three consecutive 3,000 ms spins with no gap, nine seconds in all ([phase-6.md](phase-6.md), decision 5). Phase 7.1 **supersedes that presentation contract**. It **preserves the selection semantics**: three distinct eligible songs, uniformly at random, without replacement, none selected for the current performance until the manager commits one. Standard Spin is unchanged, including its exact 3,000 ms duration, animation and audio.

## 1. Functional contract

Replace the three consecutive spins for Pick 3 with three physical darts thrown at a stationary wheel.

- Pick 3 selects three distinct eligible songs uniformly at random, without replacement.
- All three outcomes are determined before the animation begins. Animation communicates the outcome and never determines it.
- The wheel stays stationary and keeps its full eligible pool throughout the sequence.
- Each dart lands accurately inside its selected segment.
- Pick 3 stays unavailable when fewer than three songs are eligible.
- Explicit song commitment and the existing result-history behavior are preserved.

## 2. Visual presentation

**Projectiles.** Conventional physical darts, with prominent metallic barrels, textured grips and restrained dark flights. Neutral materials that stay recognizable across light, dark and custom palettes. Large, clear silhouettes in flight and after impact, with no substantial shrinking after landing, and a brief, convincing shaft wobble and settling. No whole-wheel shaking, no mythological projectiles, no perspective alternatives and no projectile-style selector. Visibility stays proportional across mobile, desktop, constrained windows and fullscreen.

**Landing and identification.** Each selected song gets a numbered landing marker that matches its position in the result batch. Collision-aware radial landing positions and projectile orientation minimize overlap between adjacent winning segments, embedded darts, numbered markers, the central lyre, song labels and the stationary pointer. The impact point must be inside the assigned segment; the whole dart need not fit. A landing point never leaves its segment and a selected song is never changed to improve the composition. Prominent darts and unambiguous identification take priority over keeping every radial label unobstructed, because complete titles stay in the result list. Segment emphasis is restrained, marker outlines contrast, and color alone never identifies the selected songs.

## 3. Speed preferences

Pick 3 sequencing is configurable independently of standard Spin. **Deliberate is the default.** The timings reflect the approved prototype, so keep their perceptual character and add no pauses or artificial suspense.

| Profile | Dart start times | Flight duration | Total duration |
| --- | --- | --- | --- |
| Near simultaneous | 0, 65, 130 ms | 320 ms | 650 ms |
| Rapid | 0, 200, 400 ms | 260 ms | 850 ms |
| Staggered | 0, 300, 600 ms | 350 ms | 1,200 ms |
| Deliberate | 0, 450, 900 ms | 450 ms | 1,650 ms |

The preferences go through the established Settings architecture and are persisted without a competing preference store. The standalone wheel provides access to its presentation preferences without depending on manager-session data.

## 4. Motion accessibility

| Preference | Behavior |
| --- | --- |
| Follow system (default) | Respects the operating system's reduced-motion preference. |
| Full animation | Physical flight, impact and settling. |
| Reduced motion | Stationary numbered reveals at the selected sequencing intervals, with no projectile travel, scaling, wobble or impact rings. |
| No animation | Reveals all three results immediately. |

Speed and motion are independent. Reduced motion and No animation keep the same selection semantics, result identification and keyboard-accessible commitment controls. Changing the motion preference does not change unrelated application animations, unless the existing shared accessibility architecture explicitly calls for it.

## 5. Sound

The approved wood or cork thock impact sound of the V2 prototype is the reference.

- One short, textured impact sound per landing, with subtle natural variation between impacts. No flight sound.
- The existing approved result cue plays after the final impact.
- Existing mute behavior and audio preferences are preserved. The Knock, Ratchet and Classic standard-spin voices do not change.
- Reduced motion may keep the timed impact sounds. No animation plays only the final cue.
- Pending and active Pick 3 sounds are cancelled when the sequence is cancelled.
- Reuse the existing audio architecture where practical, with no parallel sound engine. The production result cue reuses the established cue implementation and is not duplicated as another asset.

## 6. Result history and lifecycle

The result batch presentation and explicit song selection are preserved.

| Event | Behavior |
| --- | --- |
| Pick 3 starts | Clear previous darts and reveal a new batch. |
| Standard Spin starts | Clear darts before rotating the wheel. |
| Eligibility or ordering changes | Clear stale landing markers and preserve valid history. |
| Result committed | Follow existing song commitment and cast-change behavior. |
| Wheel dismissed | Cancel the sequence and pending sounds, and follow the existing history lifecycle. |
| Active singer changes | Apply the existing turn-reset behavior. |
| Standalone Reset wheel | Restore the default pool and clear results and darts. |
| Fullscreen or resize | Preserve the active sequence and its outcomes. |

Darts from earlier result batches do not accumulate. Historical results stay selectable whether or not their landing markers are still displayed. Concurrent draws and eligibility changes are prevented during an active sequence. Resizing and presentation changes never cause another random selection.

## 7. Technical approach

Prefer the existing SVG wheel. A dedicated projectile overlay of procedural SVG groups and simple transforms, positioned from the existing wheel geometry, should be enough. No Canvas, Lottie, animation framework or 3D engine without a demonstrated requirement. Keep random selection, animation timing, landing geometry, collision avoidance, sound scheduling and result commitment separate. Phase 7's adaptive themes, palette extensibility, branding and appearance preferences are preserved.

## 8. Verification

Verified against the production integration, with actual browser evidence and deterministic geometry tests where they fit, and with Executed, Inspected, Reported and Assumed kept apart. No claim of subjective audio approval, cross-browser behavior or accessibility conformance without supporting evidence.

- **Selection and timing:** uniform selection without replacement; three distinct songs per batch; zero, one, two and exactly three eligible songs; accurate landing points for every winner; all four profiles; no animation-dependent outcomes; no regression to the three-second Spin.
- **Visual presentation:** sparse, ordinary and dense wheels; three adjacent winners; large recognizable darts; markers that match result cards; light, dark, adaptive and custom palettes; desktop modal, mobile, constrained window and fullscreen; resizing during flight and after impact.
- **Accessibility and continuity:** System, Full, Reduced and None motion; keyboard navigation and explicit selection; screen-reader access to complete titles; cancellation at every stage; no stray sound after cancellation; mute; native fullscreen and the viewport-filling fallback; independent standalone operation; the existing performance, casting, history and turn-reset contracts.

## 9. Return for review

The report to the Design Lab contains a concise implementation account, screenshots or short motion recordings of the integrated presentation, sparse and dense examples including adjacent winners, the presentation preference controls, verification results and limitations, and any meaningful departure from the V2 reference. The review is targeted, not another conceptual exploration. Formal deployment remains a separate decision.

## Implementation sequence

After Phase 7 is reviewed, approved and committed locally:

1. Review this specification and the V2 prototype.
2. Inspect the production wheel and identify reusable infrastructure.
3. Implement the stationary-wheel dart presentation.
4. Integrate the sequencing and motion preferences.
5. Implement collision-aware landing geometry and numbered markers.
6. Integrate the impact sound through the existing audio architecture.
7. Verify lifecycle, cancellation, fullscreen, resizing, accessibility and standalone behavior.
8. Run all established verification gates.
9. Return with production motion recordings and evidence for the targeted review.

## Awareness during Phase 7

Phase 7 does not build any of this. It keeps these needs open, without speculative abstractions or dependencies: independent Pick 3 speed and motion preferences; persistent device-level presentation settings (the wheel's tick choice is already device-local, see [Phase 6](phase-6-refinement/final/README.md#1-tick-sounds)); preference access in the standalone wheel; system reduced-motion detection with explicit overrides; theme-independent projectile materials; SVG overlays on the existing wheel geometry; and the existing audio scheduling, mute and cancellation. Phase 7's theme settings live in the durable settings and the public wheel never reads them, so where Phase 7.1 keeps the standalone wheel's presentation preferences is a decision for that phase (the tick choice, for one, is device-local), and nothing is built for it now.

## Implementation record (2026-12-02)

Authorized by the owner's "Phase 7.1 Implementation Authorization" the same day, after the Phase 7 checkpoint. This record is the canonical account of what was built. Evidence is labeled as [AGENTS.md](../AGENTS.md#evidence) defines: **Executed** (run or observed by me), **Inspected** (established by reading), **Assumed** (not verified). The captures are indexed in [phase-7.1-screenshots/README.md](phase-7.1-screenshots/README.md).

### What was built

| Concern | Where | Notes |
| --- | --- | --- |
| Selection | `drawDistinct` in `src/domain/wheel.ts`, called from `beginPick` in `src/wheel/use-wheel.ts` | The existing draw: three distinct eligible songs, uniformly, without replacement, all decided in one place before anything is shown. It is the only place Pick 3 is drawn, and nothing in the presentation can change it. `withoutDrawn`, which shrank the pool between Phase 6's three spins, is gone, so the full pool stays on the wheel |
| Profiles, motion, timeline | `src/domain/wheel-darts.ts` | The four profiles of the approved table, Deliberate the default, as data. `resolvePickMotion` turns the choice and the system setting into Full, Reduced or None. Pure functions, with no DOM |
| Landing geometry | `planLandings` in `wheel-darts.ts` | Deterministic. Each impact point is the middle of the winner's segment at one of three radii (the lab's 86, 128 and 170, scaled from its 234-unit wheel to this one's 222), the radii shared out among the three winners by trying all six assignments. For each dart it tries 24 directions of the shaft and scores them for crowding other impact points, the hub, the pointer and the edge of the view. It never moves an impact out of its segment (`pointInSegment` checks that) and never changes a winner |
| Flight | `dartPose` in `wheel-darts.ts` | A dart's position, direction, trail and impact ring from the time since its throw, a short curved approach from outside the view, a 250 ms wobble after impact. Pure |
| Presentation | `src/wheel/dart-layer.tsx`, `wheel-disc.tsx` | A procedural SVG layer inside the wheel's own 500-unit view box, so resizing and fullscreen follow without any transform of their own. Darts are updated once per animation frame by writing attributes, not by rendering React 60 times a second. Markers are rendered by React from the number landed. Materials are fixed neutral colors in every theme and palette. No Canvas, animation library or dependency |
| Sequencing | `use-wheel.ts` | Timers are counted from a `performance.now()` taken at the draw, so a result, a marker and an impact sound all come at the dart's landing and the cue and the end of the busy state at the profile's total. Cleanup cancels what is pending. The effect is idempotent, because the app runs under StrictMode |
| Sound | `src/wheel/wheel-sound.ts` | `impact(variant)`, `stopImpacts()` and `stopCue()` on the existing sound object, `IMPACT_LAYERS` (a falling triangle body and a band-passed noise crack, about 0.1 s) with a deterministic 6% variation, played through one shared limiter. The cue is the established synthesized cue. The tick voices are untouched |
| Preferences | `src/wheel/device-choice.ts`, `pick-prefs.ts`, `pick-choice.tsx` | `createDeviceChoice` generalizes the tick choice's pattern (browser storage read through `useSyncExternalStore`, other tabs followed, held for the visit when the browser will not save). Two keys, `rhapsode.wheel-pick-speed` and `rhapsode.wheel-pick-motion`. The control is a popover in the wheel itself, so the standalone wheel has it, and a card in Settings. They are in no backup and no session, and Reset wheel and a new turn leave them alone |
| Results | `wheel-results.tsx` | A result carries its dart's number while its markers are on the wheel, and a pending "Dart N of 3 has not landed yet" line. The number is its own element, outside the title, so a title's accessible name and the existing locators are unchanged, and a visually hidden "Dart" and colon make it read as "Dart 2: title" |

### Decisions

1. **The Standard Spin is untouched.** Its exact 3,000 ms, rotation, ticks, cue and reduced-motion countdown are unchanged and re-tested, including with Pick 3 set to No animation.
2. **Follow system reads `prefers-reduced-motion` when a Pick 3 starts**, not for the whole page, so changing the system setting applies from the next draw. A choice made in the control applies from the next Pick 3 and never alters one in progress.
3. **Reduced motion keeps the impact sounds and the cadence**, as the specification allows. No animation plays only the cue, at once. The status line for assistive technology announces each landing and the completion in every mode.
4. **The result cue follows the prototype's timing**, at the profile's total, which is 200 to 300 ms after the last impact (Deliberate: last impact at 1,350 ms, cue and end at 1,650 ms; Near simultaneous: last impact at 450 ms, cue at 650 ms).
5. **Mute is checked when each sound is due**, and muting during a sequence stops the impacts already queued.
6. **The numbered markers are also in the result list**, so the correspondence does not rest on a marker alone, and a result's full title stays in the list even where a label on the disc is clipped or covered.
7. **Marker type uses weight 600.** The first build used 700 for the number, which the existing branding test caught: the approved type set has no 700.
8. **The preference control sits beside the tick control and uses the same popover**, to keep one pattern. There is no Cancel button for a sequence: it is short, the specification asks only that dismissal cancels it, and a mid-sequence Cancel was in the prototype's laboratory chrome rather than in the approved presentation.

### Departures from the V2 prototype

- **Scale.** The prototype draws a 234-unit wheel in a 600-unit box; this wheel is 222 units in 500. Its ring radii, dart size limits and spacings were scaled by 222/234, and the dart is sized from the rendered wheel, with a floor of 50 CSS px.
- **Shared limiter.** Impacts go through the one limiter the ticks use, so three close impacts cannot clip. The prototype played them straight out.
- **Cue.** The established synthesized cue, never the embedded WAV, at the prototype's timing.
- **Controls.** The prototype's laboratory panel is a popover and a Settings card here, and it has no Cancel button (decision 8).
- **Markers and results.** A pending line and a number beside each title in the list, which the prototype did not need.

### Lifecycle

| Event | Behavior as built | Checked by |
| --- | --- | --- |
| Pick 3 starts | The previous darts and markers go at once and a new batch opens | `pick-darts.e2e.ts` |
| Standard Spin starts | The darts go before the wheel turns | `pick-darts.e2e.ts` |
| Eligibility or ordering changes | The markers go, the results stay and stay selectable. Changes are held back during a sequence | `pick-darts.e2e.ts` |
| Result chosen | The existing commitment and cast-change behavior, unchanged | `wheel.e2e.ts` |
| Wheel dismissed | The timers and queued impacts are cancelled and the history is cleared as before | `pick-darts.e2e.ts`, real-time audio test |
| Active singer changes | The existing turn reset (`wheel.reset()` in `dashboard.tsx`), which also ends a sequence in progress, silences its sounds and clears the darts, and closes the modal. **A turn cannot change while a sequence is active**: the wheel is a modal dialog, the page behind it is covered, Undo's shortcut is disabled while a dialog is open, and nothing advances a turn on a timer | `pick-darts.e2e.ts` (a new turn leaves no darts, order or results and the next Pick 3 works; and with a sequence running a click cannot reach the queue and Ctrl+Z changes nothing). The in-sequence cancellation itself is the tested `reset()` path of Reset wheel |
| Standalone Reset wheel | Default pool, results and darts cleared, preferences kept, also mid-flight | `pick-darts.e2e.ts` |
| Fullscreen or resize | The sequence continues and the outcomes are unchanged. Positions are in the wheel's view units | `pick-darts.e2e.ts` (window-filling and native fullscreen, resizes during and after) |

### Verification (2026-12-02)

| Check | Result | Evidence |
| --- | --- | --- |
| Type check (`npm run typecheck`, both projects) | Pass | Executed |
| Lint (`npm run lint`, `--deny-warnings`) | Pass | Executed |
| Unit tests (`npm test`) | 43 files, **1,176 passed**, 1 skipped (the baseline was 1,148 and 1) | Executed |
| Browser tests (`npm run test:browser`) | **189 passed**, none failed (the baseline was 154; 35 are new, in `pick-darts.e2e.ts`) | Executed |
| Default build (`npm run build`) and the GitHub Pages build (`vite build --base=/Rhapsode/` to a temporary folder) | Both succeed. Neither contains a `.wav`, a Pick 3 file or an embedded audio data URL. I searched file names in both outputs and the scripts for `data:audio` | Executed |
| Pick 3 prototype | Unmodified, SHA-256 `76ac2492…db78aa`, still Git-ignored | Executed |
| Selection | Uniform without replacement and distinct, from the existing domain tests, and the wheel never loses a song during a Pick 3 (the disc keeps its full count and its rotation across a sequence, on 3, 40 and 50 songs) | Executed |
| Timing | Each of the four profiles reveals result 1, 2 and 3 at the landing time of its dart (one millisecond earlier shows none) and ends at its total, on the fake clock | Executed |
| Landing accuracy | Marker n is inside the segment of result n (clear of both edges), inside the view, each dart on a different song, on 3, 40 and 50 songs, read from the page's DOM and checked against each segment's title label. The domain tests check the planner on wheels of 3, 4, 11, 40, 50 and 120 songs, at five rotations of the disc, with three neighbors, winners at the top seam and spread winners | Executed |
| Three adjacent winners | A three-song wheel (all adjacent), and forced draws of three neighbors on 40 and 50 songs, including across the pointer, shown in the evidence set | Executed (tests), Inspected (stills) |
| Motion preferences | Follow system under a reduced-motion setting, Reduced motion, No animation and Full animation (which overrides a system reduction) each behave as specified, and a Spin is unchanged | Executed |
| Preferences | Both controls, persistence across a reload, bad stored values, a browser that cannot save, Settings and the standalone wheel, and the only keys stored on the public page. That they are in no backup is Inspected (the keys live in browser storage and the backup serializes the snapshot); no downloaded-backup test was written for them, as one exists for the tick choice | Executed, except as stated |
| Sound | In real time the page starts a triangle and a noise burst at about 450, 900 and 1,350 ms (within 250 ms) and the cue at about 1,650 ms, nothing before the first landing; Reduced motion keeps the impacts; No animation plays only the cue; mute and closing stop what is left. Unit tests cover the layers, the variation, the stop and the waking engine | Executed. These show what was queued and when, not what a speaker produced |
| Cancellation | Closing the dashboard wheel and Reset wheel between the first and second landing (the fake clock then runs on and nothing arrives late), muting mid-sequence, and a real-time close after the first sound with no later sound started. Cancelling before the first landing or after the last was not tested separately | Executed |
| Rendered inspection | Stills at moments of each profile, the motion modes, sparse, ordinary and dense wheels, adjacent winners, dark and light on the public wheel, dark, light and a custom palette in the manager's modal, 390 × 844, 1024 × 600, native fullscreen and the fallback, and a resize during flight. **The first manager-modal "light" still and recording were dark** and were corrected at closeout (see the evidence README) | Inspected (I looked at the files named in the index) |

### Limits

- **Sound.** I did not listen to the renders or to a live device, and the recorded sound tests prove timing and cancellation only. The owner auditioned the production samples and accepted them (**reported**, [below](#final-approval-and-the-local-checkpoint-2026-12-02)). Nothing here claims how it sounds on other devices.
- **Videos.** I did not play the WebM files back and confirmed only their container header. The Design Lab reviewed them and approved the motion (**reported**). The stills and filmstrips show the same frames.
- **One engine.** Only headless Chromium on one Windows 11 computer. Firefox, Safari, desktop Chrome and Edge, and touch on a real device, were not tested. A phone-sized window with touch emulation was used.
- **No screen-reader pass.** The status text, the visually hidden "Dart N:" in the list and the full titles are inspected in the accessibility tree through role queries. No screen reader ran and nothing here establishes WCAG conformance.
- **The first full browser run had one failure in `palettes.e2e.ts`** (the appearance toggle test) alongside the branding failure the marker's weight caused. It passed alone and in the next three full runs. Its output was not kept, its cause is unknown, and it is recorded with the other intermittent failures in the [backlog](backlog.md#phase-61-clear-queue-checks). Nothing in the theme system was changed for it.
- **Not done, by instruction:** no commit, push or deployment, and the GiraWheel fallback stays. Phases 6, 6.1 and 7 were not reopened, and randomized casting, Discord roster import, karaoke playback, celebration effects and artwork-derived palettes were not touched.

### Follow-up checks after provisional technical acceptance (2026-12-02)

The owner provisionally accepted the implementation and asked for two narrow checks. No other implementation or verification cycle was run, and the implementation otherwise stands as it was submitted to the Design Lab.

**1. Manager turn reset.** The wheel's state belongs to the turn, and `dashboard.tsx` calls `wheel.reset()` when the turn changes. Two tests in `pick-darts.e2e.ts` now cover it. *A new turn starts the wheel over* shuffles, picks, closes and reopens (the order is kept, the darts and results are not), advances the singer, and shows the wheel with its default pool, no results, no darts or outlines, the disc at rest, and a next Pick 3 that works with correct markers. **A turn change is not reachable while a sequence is active**, so there is no in-sequence cancellation by turn change to test: a sequence exists only while the modal is open (closing clears it), the modal covers the page behind it, the Undo shortcut is disabled while a dialog is open, no other path changes the singer or the performed songs, and nothing does so on a timer. The second test, *a turn cannot change while a sequence is active*, proves that: with an Undo available and a sequence running, a click at the Advance button lands on the backdrop, Ctrl+Z changes nothing in the saved record, and the sequence finishes with its three markers. Cancellation mid-sequence is the same `reset()` path that Reset wheel uses, tested mid-flight on the public page. **Executed.**

**2. Cancelling and muting stop pending and active sounds.** The check found that this held for the impacts and the pending cue, and **did not hold for a cue that was already sounding**: a mute or a dismissal in the 0.4 s after the cue began let it ring out. That is a gap in "pending and active Pick 3 sounds are cancelled", so it was fixed narrowly:

- `createWheelSound` now remembers the cue it plays, and `stopCue()` cuts it off and calls off a cue that is still waiting for a waking engine. `dispose()` calls it too.
- `use-wheel.ts` calls it, only while a Pick 3 is present, when the wheel is dismissed or reset (`endDraws`) and when the wheel is muted. A Standard Spin's cue is left exactly as it was.
- Already covered before: a pending impact timer is cleared when the sequence's effect ends, `stopImpacts()` cuts off every queued or sounding impact and releases the limiter, and each impact and the cue check the mute when they are due.

Evidence, all **Executed**: unit tests in `wheel-sound.test.ts` that an impact already sounding and one still waiting are both cut off by `stopImpacts()`, that `stopCue()` cuts a sounding cue and calls off a waking one without touching impacts, and that `dispose()` ends them; and two real-time browser tests that record the page's on-the-spot stops, one muting while the cue rings (both cue notes are cut) and one muting between two landings (an impact is cut, and nothing starts afterwards), beside the existing real-time close and mute tests. What these show is what the page asked the audio engine to do, not what a speaker produced.

**Count after the follow-up:** 1,176 unit tests (1 skipped) and 189 browser tests passing, typecheck and lint clean.

**Intermittent failures.** The `palettes.e2e.ts` failure is in the [backlog](backlog.md#phase-61-clear-queue-checks) with the little output that was kept (none of its error text), and so is one real-time timing miss of the new sound tests under load, after which those tests were made serial within their file.

## Final approval and the local checkpoint (2026-12-02)

**Reported (the owner's authorization):** Phase 7.1 received the Design Lab's final visual, motion and audio approval, and the owner auditioned and accepted the production sound samples. No approval-blocking defect remains, the technical verification above is accepted, and the phase is approved for closure and a local checkpoint commit. The checkpoint is local only. Nothing is pushed, deployed or published, and the GiraWheel fallback is unchanged. Phases 6, 6.1, 7 and 7.1 are closed.

**Closing corrections made before the commit**

- **The prototype's Git status** is stated once, consistently: kept locally, unmodified (SHA-256 `76ac2492…db78aa`, **Executed**: rechecked before the commit), Git-ignored, excluded from both builds and from publication. This page had said both that it was not in the repository and that it now was; that is corrected above.
- **Evidence labeled light that was dark.** `manager-modal-light.png` and `motion-deliberate-manager-modal-light.webm` were dark, because the test workspace's backup saves the Dark appearance and a browser color-scheme setting does not override a saved choice. The still was recaptured in the light appearance (**Inspected**) and the recording was renamed `…-dark.webm`; there is no light recording of the manager's modal. The public wheel's light stills were light and are unchanged. Details are at the end of the [evidence README](phase-7.1-screenshots/README.md#correction-made-at-closeout-2026-12-02).

**Verification status at the checkpoint (Executed).** The two targeted checks the owner asked for after provisional acceptance **were completed** and are recorded above: the manager turn reset (a turn change is unreachable while a sequence runs, shown by test, and a new turn leaves the wheel clean) and cancellation and muting of active sounds, which found and fixed a cue that rang on after a mute. They add two unit tests and four browser tests to the accepted figures, so the counts at the commit are **1,176 unit tests passing (one skipped) and 189 browser tests passing**, against the 1,174 and 185 in the first report; typecheck, lint and the default and Pages builds are clean. The intermittent `palettes.e2e.ts` failure stays in the [backlog](backlog.md#phase-61-clear-queue-checks) with its output unretained and its cause unknown. No further implementation or regression cycle was run for the documentation and evidence corrections, beyond checking that the tracked files and the evidence set are consistent.

**Limits that remain (release verification, not blocking).** Cross-browser behavior (only headless Chromium on one Windows 11 computer was run), a screen-reader pass, physical-device and touch verification (a phone-sized window with touch emulation was used), the browser's own fullscreen Escape handling (headless Chromium does not exercise it) and any conformance claim are not established. They stay with [Phase 8](roadmap.md#phase-8--release-verification-and-official-deployment).

**Preliminary field trial (reported by the owner, informal).** Rhapsode was used during an actual singing session. Participants responded positively to the queue flow, and other experienced queue managers expressed enthusiasm after inspecting the application. This is encouraging early feedback from real use. It is not formal Phase 9 verification: it has no recorded method, sessions, browsers or issues, and it did not test the Pick 3 darts, the wheel or deployment.
