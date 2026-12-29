# Backlog

**Observation-first maintenance (owner, 2026-12-04):** after version 0.1.1, the outstanding items here are deferred until field feedback supports them or the owner explicitly authorizes them. Being listed is not authorization.

**Version 0.1.2 (owner, 2026-12-28):** concerns from live sessions were authorized and implemented as a [maintenance candidate](maintenance-0.1.2.md). The owner accepted the first two changes and two further additions, configurable skipping of performed songs and a list of what is off the wheel, on 2026-12-29, and then the current singer's parts in the casting dialog, the same day. Everything else in this file stays deferred. Nothing else in this file was authorized with them; the status of the version 0.1.1 items is in [that record](maintenance-0.1.2.md#backlog-status).

These checks and refinements can be scheduled independently of phase work. The [roadmap](roadmap.md) tracks approved phase scope.

## Release verification (organized in Phase 8A, 2026-12-02)

The application is under a feature freeze. The open checks below are grouped by what is needed to close them. The full reasoning, and what was **Executed** in Phase 8A, is in the [Phase 8A report](phase-8a.md#8-release-verification-organized). No release blocker was found. The detail of each check stays in the older sections that follow.

- **Waiting for the hosted deployment (needs the owner's push):** `/wheel/` and a selection link on the live site (**gates GiraWheel retirement**); the manifest, favicons and notices on the live site; a session link made on the live site opening in a second profile; the first workflow run on Node 22 with the seven unpushed commits; the owner's data opening after the deploy (the refinements are deployed and the schema 7 to 8 continuity check passed on fictional isolated profiles, [§2.1](post-deployment-refinements.md#21-publication-and-hosted-verification-2026-12-03); the same check on the owner's real data remains, from the backup they exported first; recovery stays fix forward); the real clipboard on HTTPS.
- **Needs the owner or hardware and software that were not available** (partly answered by the [owner's reports of 2026-12-03](#owner-reported-verification-consolidated-2026-12-03): Floorp, and two mobile browsers on physical devices)**:** Firefox and Safari; a physical phone or tablet and touch; a screen reader; headed native fullscreen and the browser's own Escape; Discord itself; real favicon tabs and device icon masks; speakers; real drag and drop and the system file picker; the background-tab timer; a session near 500 singers.
- **Intermittent test findings (accepted by the owner as documented and non-blocking):** the `wheel-ticks.e2e.ts` sparse-wheel timing test, which reproduces under parallel load and also on the commit before Phase 7.1 (found in 8A; its cause and any change in its frequency are not established); the `wheel.test.ts` pointer test, which timed out at its 5 s limit in 4 of 4 default full unit runs on 2026-12-02, and in 2 of 2 on the unmodified Phase 7.1 checkpoint, yet passes alone in 2.2 s and passes the whole suite with 4 workers; and three that were not reproduced: the `palettes.e2e.ts` header toggle (output not retained), the real-time Pick 3 sound timing under load and the `clear-queue.e2e.ts` one-off. No assertion was weakened. See [Phase 6.1 checks](#phase-61-clear-queue-checks).
- **Done in 8A:** a same-origin upgrade from the live commit, backup export and restore, a transfer between origins, Pages-base paths, fragments and the wheel's independence against a local stand-in, a reproducible build, a clean audit, and no request that leaves the app's origin.
- **Feature freeze, deferred after release:** randomized casting (no Phase 7.2), Discord voice-channel roster import, embedded karaoke playback, celebration effects, artwork-derived palettes, and the optional Phase 7 refinements. See [the candidates](#feature-candidates-and-decisions-recorded-2026-12-02-separate-from-phase-7).
- **Owner decisions:** decided (trailers kept, evidence kept, EPIC titles kept, Settings link, review ZIP moved, GiraWheel not a prerequisite) and still open (author email, release naming and tagging, the reading of "nickname", existing singers keeping the username, the prototype cue finding, the possible `wheel.test.ts` timeout in the workflow, and Phase 8B itself) are in [section 11](phase-8a.md#11-decisions-and-what-remains-open).

## Version 0.1.2 open items

From the [version 0.1.2 record](maintenance-0.1.2.md). Deferred; none is authorized. The open items of Phase 9.1, below, are unchanged.

- [ ] **A setting changed while another save is still running is dropped without a message.** Observed once in a browser test on 2026-12-29. Saves are brief, so a manager is unlikely to meet it, and the control shows the saved value. It may also explain the intermittent palette tests (not established). A correction would keep the last change and save it next, or disable the settings controls while saving.
- [x] **The owner's checks on real data (2026-12-29):** eleven checks passed on the hosted app ([record](maintenance-0.1.2.md#owner-verified-continuity-on-real-data)). Recovery stays fix forward.
- [ ] **Two README pictures predate 0.1.2:** the Cast dialog has no section for the current singer's parts, and the wheel has no button for what is off it. Retake them with the next real change.

## Phase 9.1 open items

From the [Phase 9.1 record](phase-9.1.md) (closed on 2026-12-04; version 0.1.1 is [published](phase-9.1.md#17-publication-record-and-closeout-2026-12-04)). What stays unchecked below is open.

- [x] **Owner's local review (2026-12-03):** group rotation in both settings, Holding, Undo, preferred names, and the import review on the physical 4K monitor passed. The altered-link message was not tested by hand, and its automated verification is accepted ([record](phase-9.1.md#13-owner-acceptance-2026-12-03)).
- [x] **Backup before deployment (owner, 2026-12-03)** and the **hosted schema 8 to 9 continuity check on fictional data** ([Stage A record](phase-9.1.md#15-stage-a-record-deployment-and-hosted-verification)).
- [x] **Continuity on the owner's real data (2026-12-04):** nine checks passed on the hosted app, and a fresh schema 9 backup was exported ([record](phase-9.1.md#16-owner-verified-continuity-on-real-data-2026-12-04)). Recovery stays fix forward.
- [ ] **A pasted announcement with preferred names in Discord.**
- [x] **Clearer message for an altered session link (approved and implemented, 2026-12-03).** A retained link that failed was the application's own output plus one inserted apostrophe ([findings](phase-9.1.md#6-session-link-that-failed-to-open)). What inserted it is not established. A link holding a character Rhapsode never writes now says so. Nothing is repaired, and no format changed.
- [ ] **File handoff in Discord (usability concern, not a confirmed defect). `.rhapsode` deferred by the owner (2026-12-03).** A recipient found downloading a JSON session attachment unclear. The owner may try Discord's attachment behavior independently before deciding whether an extension is worthwhile. Mobile file pickers would need checking before any change ([investigation](phase-9.1.md#7-session-file-handoff-in-discord-usability-concern)).
- [ ] **`.singer-hint--username` is overridden in the production build** by `.singer-hint` in `dashboard.css`, from the same stylesheet order that broke the import review rows (Inspected, not reproduced as a visible defect). A check that production order matches source order would cover the class of fault.
- [ ] **`palettes.e2e.ts` header toggle** failed again in two full runs under load during Phase 9.1 and passed on rerun each time. Cause not established.

## Owner-reported verification (consolidated 2026-12-03)

All of this is **Reported** by the project owner: field verification, not automated test results, and none of it was reproduced here. The owner confirms that it applies to the released **v0.1.0**, so it is **not** verification of v0.1.1. Older sections below stay as written where the reports do not say enough to close them.

| Subject | Report | What it does not settle |
| --- | --- | --- |
| Public presentation | The four tasks are completed: the GitHub repository social preview image is uploaded; the manager application's Discord embed is verified; the standalone wheel's Discord embed is verified; the Discord developer profile link is verified from another account | The Discord client and platform were not recorded. The optional README origin section remains unwritten |
| Floorp 12.21.4 | All [thirteen workflows](#floorp-field-verification-2026-12-03) used successfully, confirmed 2026-12-03 | Firefox itself and Safari are not covered |
| Chrome Mobile and Quetta | Successful testing on physical devices | Devices, versions and workflows were not recorded. The wheel label observation below was found on a phone |
| Wheel labels on a phone | With 40 songs the dense labels disappear; with a single saga they reappear; turning the phone to landscape does not restore them | Consistent with the `MIN_LABEL_PIXELS` threshold (**Inspected**). Not changed: deferred, not part of v0.1.1 |
| Tablets | Unverified | |
| Settings and secondary menus | A density refinement is deferred pending community feedback | Not designed or scheduled |

### Floorp field verification (2026-12-03)

**Environment (Reported):** Floorp 12.21.4, Firefox base 161.0, build ID 20261124142337, release channel, on Windows 11 build 26300, x86-64. Application: v0.1.0.

**Workflows the owner confirmed using successfully:**

1. Queue management during actual singing sessions.
2. Singer registration and identity editing.
3. Song selection and group casting.
4. Standard Spin.
5. Pick 3 dart animations.
6. Wheel audio and mute controls.
7. Native fullscreen and Escape.
8. Discord announcement copying.
9. Session link export and import.
10. Full backup export and restore.
11. Persistence across reloads and application updates.
12. Theme switching and custom palettes.
13. Readiness timer.

In this environment they partly answer the older open checks below on native fullscreen, the announcement clipboard, handoff between real browsers and backup files. Those stay open for other browsers and for the specifics each asks to have recorded.

## Outstanding verification and inputs

The project owner approved Phase 3.5 on 2026-11-30 and moved its real-browser, clipboard, file-picker, Discord, and cross-browser verification to later testing. These checks are non-blocking. [Phase 8](roadmap.md#phase-8--release-verification-and-official-deployment) release verification takes up any still open.

- [ ] **Manual Discord mention feasibility.** Follow the existing [manual paste matrix](discord-feasibility.md) with consenting test accounts. Record the client, version, platform, date, rendered mention, and notification behavior. The owner's first reported result, on 2026-12-01, was that pasted ID mention markup sends successfully. It is recorded, with what it leaves unverified, in the [feasibility note](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01), and Rhapsode now always writes Now Playing and Next in Line as an ID mention when an ID is saved, and as an unescaped `@username` when not. Still to record: the client, version, platform, rendering, clickability, and notification results, and the browser and mobile clients. The single-entry Add singer form labels its fields "Username (the @)" and "Discord ID (optional)" (2026-12-01). Keep the Discord ID optional until this testing shows whether it should be more strongly encouraged.
- [ ] **Actual background-tab readiness test.** Start the timer in a desktop browser, put the tab in the background, and return before and after the deadline in separate runs. Verify elapsed time and expiration. Phase 3 tested delayed callbacks in the embedded browser, which continued to report the document as visible.
- [ ] **Standalone wheel on a physical phone: song titles absent with the 40-song selection (owner's field observation, 2026-12-03; deferred to Phase 9).** The colored slices, pointer and central lyre render and the wheel works, but no titles are drawn. Not classified as a confirmed browser-rendering defect, and not fixed in Phase 8E. Lead, not a finding: the wheel hides labels below `MIN_LABEL_PIXELS` (8.5), which at 40 songs needs a disc of about 443 px, and a phone's disc is narrower (Executed in an emulated desktop Chromium viewport: a 480 px disc draws 40 labels, and 416, 358 and 328 px draw none). Phase 9 should look at the label visibility threshold and responsive label typography against the 12 px text floor, and test on real devices ([record](phase-8e.md#9-deferred-field-observation-the-standalone-wheel-on-a-physical-phone)). **Further report (2026-12-03):** the labels reappear with a single saga selected, and landscape orientation does not restore them with 40 songs ([consolidated reports](#owner-reported-verification-consolidated-2026-12-03)). Tablets are unverified.
- [ ] **Physical speaker verification.** Manually start the timer in a browser with sound enabled and confirm the expiration tone is audible on the target device. Record the browser and device and whether the visual cue appears.
- [x] **Temporary GiraWheel fallback URL.** Replaced as the default by the Rhapsode wheel in the post-deployment refinements, accepted by the owner, deployed on 2026-12-03 and verified live in isolated profiles (the exact legacy address migrated to the default; other addresses kept). The owner supplied the exact legacy address, which is now the one entry in `RETIRED_DEFAULT_WHEEL_URLS` and is read as the default; every other address, including other GiraWheel selections, is kept, and leaving the link out is a saved choice of its own ([record](post-deployment-refinements.md#14-rhapsodes-wheel-is-the-default-for-wheel_link-with-three-named-states)).
- [ ] **Session links in Discord.** In a private test channel with invented singer data, paste a short session link and one near 2,000 characters. Confirm each stays whole, is clickable, and opens the same review. Record how a longer paste behaves with the manager's account. Record client, version, platform, and date. New links are the compact encoding 2, whose payload has the same characters as before; the [research](session-link-research.md) lists how many singers fit in 2,000 characters.
- [ ] **Real-browser handoff.** In the managers' desktop browsers, confirm that Copy Session Link reaches the system clipboard on the first click (or through Copy link again), that Download session file writes a file, and that the file picker imports it.
- [ ] **Cross-browser handoff.** Create a link and a session file in one browser and import each in another, covering Chromium, Firefox, and Safari where available. Record browser, version, platform, and date.

## Phase 4 outstanding verification

Phase 4 received [formal visual approval](phase-4.md#formal-approval) on 2026-12-01. These checks stay open and do not block that approval. Visual approval does not establish WCAG conformance or production release readiness, and no conformance is claimed.

### Browser behavior

- [ ] **Physical drag-and-drop (Q-08).** A drag that headless Edge started from a grip showed the insertion line and dropped in place, with the drop sent through its debugging protocol. Drag with a real mouse onto rows, the bottom area, and Now Playing, in the managers' browsers. Check scrolling near the list edges.
- [ ] **Announcement clipboard.** The clipboard was stubbed. In the managers' browsers, confirm Copy, Advance & Copy, Retry copy, and manual selection with the real clipboard.
- [ ] **File picker (S-09).** Real downloads of session and backup files were captured, but files were handed to the file input by script. Import both through the system file picker.
- [ ] **Dashboard across browsers.** Operate the dashboard in current desktop Chrome, Edge, Firefox, and Safari where available. Only Chromium engines were used, mostly headless Edge.
- [ ] **Physical touch device.** Check scrolling over drag grips, tap targets, and the Holding shortcut on a touch screen. Touch was emulated.
- [ ] **Shared link from a deployed address.** Confirm a link opens on another device once the app has a shared address. Local links point at `localhost`.
- [ ] **Large session.** Import and operate a session near 500 singers. Only sharing and exporting one was checked.
- [ ] **Rapid repeated activation (A-14).** Press actions repeatedly during saves and copies and confirm nothing runs twice.

### Accessibility

- [ ] **Screen reader (T-15, A-04, A-17).** Walk through adding, placement, timer, export, and import, listening for names, states, and announcements.
- [ ] **Accessibility scanner (A-04).** Run one. The browser's accessibility tree was checked only for missing names.
- [ ] **Browser page zoom (A-19).** Check real 200% and 400% zoom. A 32 px default font size was checked, and 400% was represented by a 320 × 256 viewport.
- [ ] **Operating system preferences (A-18).** Check reduced motion and forced colors with the system settings on. Both were emulated.
- [ ] **Keyboard-only tasks (A-02, S-22).** Complete directory edit, merge and delete, Settings, restore, and an import from the keyboard alone. Tab reach, focus placement, and several key activations were checked.
- [ ] **Focus and non-text contrast (A-05, A-10).** The focus ring measured at least 3:1 on 30 dashboard stops in Laurel and Graphite. Inspect the other screens and control borders. Tokens have tests.
- [ ] **Other palettes (T-13).** The nine section palettes (EPIC's sagas) have token tests only. Check them on screen once a feature can select them.
- [ ] **Future surfaces (D-09, N-17).** Confirm the performance and wheel regions fit the shell when Phases 5 and 6 add them.

The timer's [background-tab run and speaker check](#outstanding-verification-and-inputs) and the [manual Discord checks](#outstanding-verification-and-inputs) remain open.

## Phase 6.1 Clear Queue checks

- [x] **Clear Queue restarts the wheel with the turn (decided 2026-12-02).** The wheel's temporary pool, order and results reset, as when the last singer is removed. No special case, and the turn lifecycle is unchanged.
- [ ] **One unexplained intermittent failure** in the first parallel run of `clear-queue.e2e.ts` (a `toBeVisible` that found no element), not reproduced in 250 later runs. Investigate if it recurs.
- [ ] **One unexplained failure of `palettes.e2e.ts`** "the header's appearance toggle › switches to the opposite appearance at once, saves it as an explicit choice, and survives a reload" (6.1 s), in the first full parallel run of Phase 7.1 (2026-12-02; the same run also failed `branding.e2e.ts` for a real reason, a 700 font weight in the new marker, since fixed). It passed run alone and in the next three full runs. **The failure output was not retained:** only the reporter's line naming the test was kept, and the later runs overwrote `test-results/`, so there is no error message, trace or screenshot. The test reads the appearance right after a click and a reload without waiting, which is a plausible race, but that is a guess, not a finding. Nothing in the theme system was changed. Capture the output with `npm run test:browser -- palettes` repeated, or keep `test-results/` from a failing full run, if it recurs.
- [ ] **A real-time Pick 3 sound timing assertion failed once under load** (`pick-darts.e2e.ts`, "thocks once at each landing": the first impact 537 ms from its planned 450 ms, against a 250 ms tolerance) when seven real-time sound tests ran at once alongside the rest of the suite. It passed alone in three runs, and in the full run after the sound tests were made serial within their file. Watch it, like the tick tests, when the machine is busy.
- [ ] **`wheel-ticks.e2e.ts` "on a sparse wheel of 3 songs, each tick is queued for the moment its boundary passes the pointer" fails intermittently under parallel load** (found in Phase 8A, 2026-12-02). Its 90th-percentile scheduling deviation was 38.0 ms against a 30 ms bound in a full run. Run alone with default workers it failed in 1 of 3 runs, and on the commit before Phase 7.1 (`d5e9861`) in 2 of 5. With one worker it passed 10 of 10. The file is unchanged since before Phase 7.1. It is a timing-sensitivity of a real-time test, not a found product defect. If it is made robust, change the test's load handling or run the tick tests serially, and do not loosen the product's timing. Until then, a single failure here in a full run should be rerun alone, one worker, before it is treated as a regression.
- [x] **`pick-darts.e2e.ts` "muting between two landings…" failed deterministically on 2026-12-02. Resolved: a test synchronization problem, not an application defect.** Its poll never sampled the 442 ms between the first and second impact; the test now mutes from inside the page at the first impact and asserts that exactly one impact started, the ringing one was cut off and nothing else ever starts. Passed 35 of 35 over five repeats with one worker, and a mutation of the app's mute guard makes it fail. See [phase-8a.md §15.1](phase-8a.md#151-the-pick-3-muting-between-two-landings-failure).
- [ ] **`palettes.e2e.ts` "switches to the opposite appearance at once…" failed once in a full run** (2026-12-02) and passed on rerun and in the final full run (206 of 206). Not reproduced, cause not established.
- [ ] **One timeout of `wheel.test.ts` "the pointer ends in the middle of the winning segment…"** (5042 ms against the 5 s limit; about 1.3 s normally) in one full-gate run, not reproduced in 5 later runs. The file is unchanged by Phase 6.1. Consider whether that test's cost or timeout needs attention if it recurs.
- [ ] Walk the Clear queue item and its confirmation with a screen reader and the keyboard. Only role-based browser tests cover them, on the existing menu and dialog components.
- [x] Undo stays in memory for Clear Queue as for every queue change (decided 2026-12-02). The confirmation says it is available until the page is reloaded or closed.

## Phase 7 theme checks (finally approved; release verification open)

Full context in the [Phase 7 record](phase-7.md#14-limits-unresolved-defects-and-deferred-verification) and its [closeout](phase-7.md#15-final-closeout-verification-2026-12-02).

- [x] **Light appearances designed (2026-12-02).** All thirteen palettes have designed light values. The derivation stays only as the custom-palette fallback.
- [x] **Discord-inspired is a third core foundation (2026-12-02).** Neutral is still always Graphite.
- [x] **Migration defaults approved (2026-12-02):** saved data moves to Dark for visual continuity, new installations start on System, and explicit choices are kept.
- [x] **Fullscreen intensity applied (Batch D).** Immersive is the default, and Inherit is kept.
- [x] **Standalone wheel appearance controls (Batch D).** Light, Dark and System and the 13 bundled palettes, device-local, preserved by Reset wheel, never in links.
- [x] **Rendered contrast audit of the themed components (Batch E).** 0 failures in active text across 78 dashboard and Settings states, 24 wheel modal states and 26 public wheel states. Disabled controls are exempt.
- [x] **Closeout checks done (2026-12-02).** Wedge-label contrast on manager-assigned colors, keyboard and focus in the palette workflows, genuine 300% text and 400% zoom each alone, and rendered contrast of hover, pressed, selected and focus states. Four defects were fixed and one gap in the on-accent rule closed ([section 15](phase-7.md#15-final-closeout-verification-2026-12-02)).
- [x] **On-accent derivation approved as a general semantic-token rule (2026-12-02),** and made general in fact (a third scheme for accents the first two do not serve).
- [x] **Handoff 02 and 02.1 issued and reconciled (2026-12-02).** Phase 7 has the Design Lab's final visual approval, and the records were reconciled against both ([section 16](phase-7.md#16-final-approval-handoff-02-and-021-and-the-local-checkpoint)). Nothing in them changes a built value.
- [ ] **A screen reader walk** of the header toggle, the palette library and editor (now with Saved and Deleted status messages), and the public wheel's Appearance popover. Release verification. Focus order and visibility were checked by keyboard in Chromium.
- [ ] **Firefox, Safari and real devices:** the `@property` color fade, native fullscreen with the new intensity, the SVG favicon, genuine 300% text and 400% zoom (only genuine Edge was driven), and touch. Release verification, not blocking.
- [x] **Batch C icons visually approved (2026-12-02).** The derived Laurel application icons, the optically adjusted favicon, the renderer and the minimal browser-display manifest are approved as rendered and are **not to be regenerated or redesigned**. Still open as release verification: the favicon in real tabs (including Safari) and the apple-touch icon and masks on a device ([record](phase-7.md#9-batch-c-typography-branding-and-iconography)).
- [x] **The Discord-inspired foundation's saturated-accent text scheme** was approved as rendered with the foundation (Handoff 02.1) and as part of the general on-accent rule ([record](phase-7.md#the-on-accent-scheme-approved-2026-12-02-as-a-general-rule)).
- [ ] **Pick 3 prototype's WAV cue has no recorded authorship or license.** The prototype is at `docs/design-references/pick3/` with a README, outside the build. The HTML file is excluded from Git by `.gitignore` until the terms are recorded, so it cannot be committed or pushed by accident. Record the WAV's terms in the README, and then decide whether to add the file ([README](design-references/pick3/README.md#open-point-on-the-wav-and-the-publication-boundary)).
- [ ] **Release verification that Handoff 02.1 keeps open:** no screen reader was run; OS-level fullscreen, the browser's own Escape and other engines are not established; the combined 300% text and 400% zoom case is a known Phase 6 limit and is not claimed; no live GitHub Pages deployment was verified, so the GiraWheel fallback stays until `/wheel/` and a selection link are verified and the export change is separately authorized. No claim of WCAG conformance or comprehensive cross-browser support is made.

## Future considerations from the Phase 7 final approval (Handoff 02.1)

Accepted by the Design Lab as **narrow, non-blocking refinements** on 2026-12-02. None is a Phase 7 requirement, batch or gate, and none is scheduled or authorized. Each needs its own authorization before work starts. They do not reopen the type scale, the wheel, the launcher, the wheel geometry, the palette identities or the dashboard composition.

- [ ] **Marcellus expressive typography** for committed song titles and prominent wheel result titles. The committed title renders in IBM Plex Sans in Phase 7, and that was accepted. A future pass would also check the real result-title rendering, which the Design Lab did not review.
- [ ] **Decorative use of Crimson Current** (Poseidon's secondary accent) where it is visually justified. Not to be forced, and never mixed with semantic danger.
- [ ] **Compact internal Settings navigation** (jump links), only if live use shows the long Settings page needs it.
- [ ] **A more discoverable palette-validation adjustment summary** near the preview or save control, without enlarging the dialog and without making valid corrected palettes unsavable.
- [ ] **A stacked or monochrome brand lockup**, as an asset-only addition when needed (for example an About surface or an external export). No new screen is required. Real-world icon mask tuning only if devices show a problem.
- [ ] **Keep checking against the stricter 4.5:1 text baseline.** The audits allowed 3:1 for qualifying large text, so "0 failures" is not proof of 4.5:1 everywhere. Future audits should retain the stricter baseline.


## Feature candidates and decisions (recorded 2026-12-02, separate from Phase 7)

None of these is implemented, and none is authorized for Phase 7 or Phase 7.1. Each needs its own authorization, detailed interaction design and review before work starts.

- [ ] **Randomized casting** (exploratory; **deferred to the post-release backlog on 2026-12-02**, with no Phase 7.2). Let a manager randomly assign roles using the eligible singers in the current queue. Not authorized for implementation. The detailed interaction design and scope are open and subject to review, including how it fits the casting rules, what "eligible" means for held, boot and already-cast singers, how a manager overrides or reshuffles it, and how it keeps the manager's discretion (nothing is assigned irreversibly or automatically).
- [ ] **Discord voice-channel roster import** (long-term wishlist, priority: highly desirable, status: **externally blocked**). Let a manager retrieve the participants of their current Discord voice channel and import them selectively through the existing bulk-add and identity-resolution workflow (so a Discord ID is authoritative, a username is not guessed, and the manager reviews every singer before anything is added).
  - **Blocked by permission, not by design.** An authorized, minimally privileged Discord bot or an approved RPC integration might be possible if permissions become available. A bot integration needs the cooperation of the server's staff, which the project owner cannot currently provide.
  - **Boundaries.** Rhapsode must keep working fully without it (local-first, manual username and optional ID entry stay supported). No personal-token automation, no self-bot, no Discord client scraping or automated client control, and no unauthorized API use. No credential belongs in frontend code, tests, fixtures, storage, backups, logs or the repository ([Discord safety boundary](../AGENTS.md#discord-safety-boundary), [feasibility record](discord-feasibility.md)).
  - **Revisit** after deployment and community adoption, when the staff relationship and the platform's available permissions are clearer.
- [ ] **Standalone casting planner** (wishlist, priority: **extremely low, speculative**; recorded 2026-12-28, not designed, not prototyped, no release target). A page beside the manager and the public wheel where singers plan a group performance on their own: choose a song, enter or pick singers, assign them to roles, and copy the proposed cast to share in Discord; possibly submit it to a queue manager, who reviews and explicitly accepts it. The aim is to take work off the manager during a live session.
  - **Boundaries.** It never changes a live queue on its own, grants no priority and reserves no performance. It must not get around the EPIC/ILIUM karaoke rules, in particular the restriction on casting a singer for more than one song at a time. A proposed cast is not a queue assignment. No Discord authentication, server or synchronization is introduced for it.
- **Decided, not scheduled:**
  - **Embedded karaoke playback:** deferred indefinitely.
  - **Celebration effects:** excluded.
  - **Artwork-derived palette generation:** deferred. Palettes stay hand-authored or manually made ([palette library](phase-7.md#11-batch-d-component-integration)).
  - **Pick 3 darts:** Phase 7.1, finally approved and closed at a local checkpoint ([record](phase-7.1.md#final-approval-and-the-local-checkpoint-2026-12-02)). Its remaining checks are release verification: other browsers, a screen reader, a physical device and the browser's native fullscreen Escape handling.

## Phase 9 design direction (recorded 2026-12-03, not implemented)

Recorded with the v0.1.0 release authorization. None of this is built, and it needs its own authorization, interaction design and review before work starts. It builds on the multiple-musicals work that is not yet supported.

- [ ] **The dashboard wheel follows the musical chosen in the Song workspace.** Once more than one musical is supported, the wheel opened from the dashboard should start from the musical selected in the Song workspace and not from a separate choice.
- [ ] **Simplify the Song workspace dropdown to choose a musical.** Consider making it a musical selector only, instead of one control that combines musicals and sections. Section-level filtering stays where it is, inside the wheel.
- [ ] **Keep section-level filtering in the wheel.** Choosing a musical sets the starting pool. The wheel's filters still include and exclude sections, characters and songs already performed.
- [ ] **Musical-specific standalone wheel links.** Investigate whether the existing selection-link infrastructure ([Phase 6](phase-6.md)) can carry a musical, so that a link opens the public wheel for that musical. Check how it affects link size, the default selection, and what a link made before musicals existed opens.

## Phase 6 wheel checks

Phase 6 is approved and closed at its local checkpoint (2026-12-02; see [its record](phase-6.md#open-items) and the [final report](phase-6-refinement/final/README.md#approval-and-checkpoint)). These deferred checks do not block the checkpoint, and each stays open until done:

- [x] Design Lab review of the dashboard, the launcher treatment, the wheel and the type scale. Approved with the Phase 6 final refinements (2026-12-02).
- [ ] Check `/wheel/` on the live Pages site after deployment, and decide whether the Discord export links to it.
- [ ] Move the Discord export from the GiraWheel fallback to a Rhapsode wheel link only after `/wheel/` and a selection link are deployed and opened from outside the manager's setup. Selection links from the wheel are built, and `{{wheel_link}}` is unchanged.
- [x] **Tick sounds chosen and made configurable.** After the Design Lab's evaluation the wheel offers Knock (default), Ratchet and Classic (the original), with audition in the wheel and Settings. Detent stays out of the app (it is kept for the audition renders). See the [final report](phase-6-refinement/final/README.md#1-tick-sounds).
- [ ] Decide whether the unused legacy `wheelSound` setting should be removed or drive the mute button; the mute button and the tick choice are device-local and do not use it.
- [x] **Dashboard wheel fullscreen.** Fixed in the refinement supplement: a container inside the dialog goes fullscreen, the fallback remains, and its notes are accurate. See the [supplemental report](phase-6-refinement/supplement.md).
- [ ] **Hear the tick timing on speakers and in other browsers.** The geometry-driven schedule was verified as scheduled start times in headless Chromium, not as audible output. Check it by ear on a desktop browser and a phone, and under load, where a late tick is dropped by design.
- [ ] **Check `/wheel/` on the live site.** It returned 404 on 2026-12-02. A `/Rhapsode/` subpath build was verified locally; Pages was not.
- [x] **The flaky browser test: cause found and fixed.** `performance.e2e.ts` "a retained cast … Cancel keeps them" was a race in the test, not a product defect: "Clear song" saves before the panel updates, and the `chooseSong` helper decided from a one-time `count()` whether to press the old "Change song" button. Reproduced at 3 failures in 60 loaded runs, probed directly (a stale button seen in 1 of 120), and 0 in 60 after the test waits for the cleared state. No assertion changed. Finite stress runs are evidence, not proof: this and the double-Escape fix (96 of 96 loaded runs) do not show that a race cannot recur, so a new intermittent failure should be investigated, not assumed fixed. See the [final report](phase-6-refinement/final/README.md#5-retained-cast-test-cause-established).
- [x] **Vengeance light theme and secondary accents: decided (2026-12-02), for Phase 7.** Light primary `#217461` (adjusted from `#237B68`, 4.74:1 and 5.36:1), light Crimson Current `#A63A48` accepted, dark `#C85660` kept as an expressive, decorative token only (a separate accessible derivative if essential use is needed). Recorded in [ui-ux.md §2.4.1](ui-ux.md); not implemented until Phase 7.
- [x] **Tick sound choice stays device-local (decided 2026-12-02).** `rhapsode.wheel-tick`, beside the mute setting. No backup schema change, and it stays independent of session data, handoffs and selection links.
- [ ] **Combined 300% text and 400% zoom** (about a 192 px root at 472 px wide) still overflows sideways by 54 to 237 px. Each setting alone reflows with no overflow; the combination is beyond WCAG's reflow criterion. See the [scaling results](phase-6-refinement/final/scaling/results.json). The wheel modal at 400% zoom leaves about 70 CSS px of body height, reachable by scrolling.
- [ ] **Headed native fullscreen and the browser's own Escape.** Both wheels' native fullscreen is exercised only in headless Chromium, where a key event reaches the page. Check a headed window, including the browser-managed Escape and the quick double-Escape that the regression test covers.
- [ ] **Firefox and Safari.** Only Chromium was driven, so audio, fullscreen, clipboard and `em` media-query behavior are unchecked in other engines and on mobile browsers.
- [ ] **Screen reader and touch.** Walk the wheel, the tick choice and fullscreen with a screen reader, and test physical touch on the wheel. Automated role queries are not an audit.
- [ ] Measure contrast of the result cards, the launcher and the Characters group, and walk the wheel with a screen reader. Keyboard-only Pick 3, the tree and Choose are covered by a browser test.

The older items below remain as written:

- [ ] Verify the dashboard and public wheel use the same component, selection logic, and catalog. Check the exact 3,000-millisecond spin, immediate result, shuffle, and original-order restore in both views.
- [ ] Open exported Rhapsode wheel links for different musicals and configured song selections. Verify the public wheel works in a clean browser profile and leaves manager data inaccessible and unchanged in a browser profile with a saved session.
- [ ] Resolve the external wheel link and wording discrepancy. [Requirements section 5](requirements.md#5-discord-export) shows "Open the song wheel for this selection." The default export still uses the earlier full-Epic-wheel wording for the temporary external link.
- [ ] Refine the reduced-motion wheel presentation in the Design Lab before Phase 6.
- [ ] Check that reduced-motion spins in both views keep the 3,000-millisecond duration and immediate result without substantial rotation.
- [ ] Replace the GiraWheel fallback only when the corresponding Rhapsode wheel is publicly accessible, which may be after Phase 6 is complete. Open each exported link from outside the manager's own setup before switching, and keep the working public link otherwise. See the [wheel link rules](requirements.md#wheel-link-replacement) and [Phase 6 roadmap](roadmap.md#phase-6--embedded-and-standalone-song-wheels).

## Approved non-blocking refinements

Approved for the backlog and not yet implemented. Items without their own date were approved on 2026-11-30. Neither of the two identity updates may happen automatically.

- [ ] **Adopt an incoming username.** When a shared Discord ID matches an existing directory record, let the recipient explicitly adopt the incoming username. Without that action, the stored username stays.
- [ ] **Save a shared Discord ID.** When a manager associates a shared singer with an existing name-only record, let them explicitly save the shared ID to it. Without that action, the record stays unchanged.
- [ ] **Warn about unsaved edits.** Approved 2026-12-01. Warn before leaving with consequential unsaved template or directory edits. An unfinished [announcement import](phase-4.1.md) draft is in memory too, and a reload discards it with only the banner's notice, so include it when this is done. Show no warning when nothing is unsaved, or for session changes that have already saved automatically. Today, template drafts survive navigation inside the app, switching templates asks first, and reloading or closing the page discards drafts without a prompt.
- [ ] **Directory maintenance for numeric usernames.** Recorded 2026-12-01. Help a manager find stored all-number usernames that may really be Discord IDs. Builds before Phase 4 saved an unmatched raw ID this way. Never rename, delete, merge, or reinterpret these records automatically. The [singer input rules](requirements.md#singer-input) already make new input ask. Managers can correct records in the Directory.
- [ ] **Narrow-screen preview navigation alignment.** Recorded 2026-12-01 from the Phase 4.1 visual review, as non-blocking. In the announcement importer's single-column review, the **Go to preview** button wraps onto its own line under the mode switch and Edit source, so its left edge and spacing do not line up with them. Align it with that row, or place it where the review's other controls sit, without changing what it does. See the [Phase 4.1 record](phase-4.1.md#formal-approval).
- [ ] **Wrapping of long Discord IDs and adjacent issue labels.** Recorded 2026-12-01 from the Phase 4.1 visual review, as non-blocking. In the importer, a line such as "Line 1 · New singer · ID 123456789012345678 · written <@123456789012345678>" wraps in the middle of a long ID, beside the **Change** button and the role selector. The status labels beside a section's name wrap the same way at narrow widths. Keep an ID on one line where it fits, break it only when it cannot, and keep each label and its action clearly apart. The text stays readable, and nothing overflows horizontally.
- [ ] **Say when a correction removes a recognized template field.** Recorded 2026-12-01 from the Phase 4.1 closeout, as a non-blocking improvement. In the announcement importer, excluding or re-mapping the only entry behind a field removes that field from the staged template, because the excluded text and its field go together. In Both mode, if the manager excludes the only Current mention, the session still promotes the next singer and says so, but the template quietly loses `{{current}}` and the preview reads `On the mic:` with nothing after it. When a correction removes a field the importer had recognized, tell the manager, naming the field and what it affected, so that the loss is not found only by reading the preview. Do not restore the field automatically, and do not require every template to show the current singer. A template may leave a field out on purpose. No implementation change is needed now. See the [Phase 4.1 closeout](phase-4.1.md#closeout-verification).
- [x] **Extend session snapshots with later features.** Done for Phase 5 in session snapshot version 2 ([record](phase-5.md)). Original note: As performance, casting, performance history, and catalog features are implemented, include the relevant data and referenced custom catalog entries in a new snapshot version. This is part of [Phase 5](roadmap.md#phase-5--song-catalog-and-character-casting). See the [version guidance](handoff.md#architecture-and-conventions).

## Deployment

- [x] **Optional early preview, Phase 4.5.** Deployed on 2026-12-01 at <https://soulthebard.github.io/Rhapsode/>. See the [record](phase-4.5.md). Managers can now share that address, so session links work between setups, and session files remain the fallback.
- [ ] **Official deployment, Phase 8.** Complete [release verification](roadmap.md#phase-8--release-verification-and-official-deployment), including a handoff on the deployed site.


## Phase 5 outstanding verification

Phase 5 is implemented and awaiting visual review. Nothing here was checked, and none of it is a defect found.

- [ ] **Visual review and approval** of the Song panel, casting dialog, Songs screen, and the Holding settings, from the prepared screenshots, then a deployment decision.
- [ ] **Catalog accuracy.** Verify every title, section, track order and role against an authoritative source, and the provisional Cut Song Saga entries. See [catalog discrepancies](phase-5.md#catalog-discrepancies).
- [ ] **Cast and mention behavior in a real Discord client.** Paste a cast announcement with ID mentions, plain @usernames and a role with several singers, and record the client, platform and date in the [feasibility record](discord-feasibility.md).
- [ ] **Screen reader and keyboard pass** on the casting dialog, the song search combobox, and the Return preference. Focus after Save and copy goes to the Group button and was not checked with assistive technology.
- [ ] **Physical touch and other engines** for the stacked Song panel, the picker, and the casting dialog at 390 px.
- [ ] **A large cast** (20 or more roles, many singers each) and a catalog with many custom songs.

## Deferred refinements and product questions

- **Pasting a link into Rhapsode.** A field that accepts a pasted link would let a recipient import a link made at another address. Session files cover this today.
- **Session file name.** Downloads are always `rhapsode-session.json`. Consider adding the creation time if managers keep several.
- **Browser automation.** Sixty-three [browser regression scenarios](../tests/browser/README.md) are in the repository, ten from before Phase 4.1, nine for the importer, and three for the announcement text. Four more of the earlier ones were deferred on 2026-12-01 until later work needs them: keyboard reach to the primary actions at 1280 × 800 and 640 × 600; focus placement for dialogs, row menus, and the Holding shortcut; complete-row capacity at those two sizes; and a short waiting list where Holding borrows space. Include a two-profile handoff, focus restoration, and drag-and-drop in the focused Playwright coverage planned for Phase 8.
- **Draft preview copy.** The unsaved-draft preview has no copy button. Select all text remains.
- Consider whether to signal stale tabs proactively. The current revision check already rejects stale writes and asks the manager to load the latest saved data.
- During Phase 9, observe whether managers need changes to queue placement, keyboard focus after mutations, copy feedback, or half-monitor scrolling. Prioritize what affects a live session.
- Review long announcements in the intended Discord workflow. Phase 3 warns at the standard message limit and leaves the copy decision to the manager. Automatic splitting remains an open product choice.
