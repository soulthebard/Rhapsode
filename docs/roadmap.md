# Incremental implementation roadmap

This is the canonical development roadmap, adopted by the project owner on 2026-11-30. Completed phases keep their scope and acceptance criteria as a record. Later phases describe planned scope.

| Phase | Name | Status |
| --- | --- | --- |
| 0 | Initialization and feasibility | Complete |
| 1 | Domain foundations and queue engine | Complete |
| 2 | Directory and persistence | Complete |
| 3 | Discord export and readiness timer | Complete |
| 3.5 | Session portability and manager handoffs | Complete |
| 4 | Dashboard implementation | Complete |
| 4.1 | Discord template and queue importer | Complete |
| 4.5 | Optional early preview deployment | Complete. Live at [soulthebard.github.io/Rhapsode](https://soulthebard.github.io/Rhapsode/) |
| 5 | Song catalog and character casting | Complete. In the live early preview ([record](phase-5.md)) |
| 6 | Embedded and standalone song wheels | Complete and approved (with Phase 6.1, Clear Queue), closed at a local checkpoint. Not yet on the live site ([record](phase-6.md)) |
| 7 | Visual identity and adaptive themes | Complete and finally approved (2026-12-02): technical acceptance and the Design Lab's final visual approval ([Handoff 02](handoff-02.md), [02.1](handoff-02.1.md)). Local checkpoint only, not pushed or deployed |
| 7.1 | Wheel presentation enhancements | Complete and finally approved (2026-12-02), closed at the local checkpoint `167e4e2`. Phase 7.2 is **not** planned: randomized casting moved to the post-release backlog. See [the record](phase-7.1.md) |
| 8 | Release verification and official deployment | **Complete (2026-12-03).** Feature freeze since 2026-12-02, released as [v0.1.0 (Public Preview)](https://github.com/soulthebard/Rhapsode/releases/tag/v0.1.0), a pre-release, from `70af0f8`. 8A (release readiness), 8B and 8C (deployment and live verification) are in [phase-8a.md](phase-8a.md), and 8E (public presentation, the release procedure and the publication record) is in [phase-8e.md](phase-8e.md#19-v010-release-procedure) |
| 9 | Real-world testing and refinement | Planned |

## Design handoffs

- **Handoff 01**, before Phase 4, establishes the structural UI/UX specification.
- **Handoff 02** ([handoff-02.md](handoff-02.md)), before Phase 7, consolidates the final visual specification, and [Handoff 02.1](handoff-02.1.md) records the Phase 7 final visual approval and its non-blocking refinements.

Both coding agents follow approved design decisions and do not independently redesign the application. See the [approved requirement](requirements.md#design-handoffs).

## Phase 0 — Initialization and feasibility

Deliverables:

- Approved requirements captured separately from proposed decisions.
- Stack evaluation and architecture recommendation.
- Discord feasibility findings and manual test plan.
- Repository-wide agent and contributor constraints.
- Roadmap with verifiable acceptance criteria.

Acceptance criteria:

- Every approved requirement and explicit exclusion from the initial specification is represented in project documentation.
- Discord conclusions cite official sources and label undocumented composer behavior as requiring manual testing.
- No application framework or feature implementation has been added.
- The project owner reviews open decisions and authorizes Phase 1.

## Phase 1 — Domain foundations and queue engine

Scope:

- Scaffold React, strict TypeScript, Vite, Vitest, basic CSS tokens, lint/type-check/build scripts, and a neutral compact shell.
- Define versioned types for directory records, session entries, active/held order, performance, catalog, templates, and settings.
- Implement pure queue operations and identity matching with unit tests.
- Spike Zustand versus a minimal React store and native IndexedDB versus a small `idb` wrapper; record the decision.

Acceptance criteria:

- A clean checkout installs and runs with the documented supported Node version.
- Type-check, unit test, and production build commands pass.
- Tests cover empty, one-person, and multi-person Advance; Skip; Hold; return placement; Boot; add; reorder; duplicate prevention; and username correction without position loss.
- Session and persistent data have explicit versioned boundaries.
- No Discord credentials or network dependency exist.

## Phase 2 — Directory and persistence

Scope:

- Build Now Playing, Next, queue, add/bulk-add, holding list, and persistent primary controls.
- Add drag-and-drop and equivalent placement buttons/keyboard paths.
- Add session-scoped undo for queue operations.
- Persist and restore the active session.
- Confirm before New Session clears session-only state.
- Add directory autocomplete, aliases, edit, merge, delete, optional ID (the separate nickname was later folded into the aliases; see Phase 8A section 14), and collision handling.
- Add versioned JSON backup and restore, storage recovery, and protection against competing tab writes.

Acceptance criteria:

- The manager can complete every queue, skip/hold/boot, correction, reorder, and return workflow in the requirements.
- New singers join at the bottom and performed singers rotate correctly.
- Duplicate attempts identify the conflicting singer and do not corrupt order.
- Each supported queue mutation can be undone without changing directory identity.
- Reload restores the same queue and holding order.
- New Session leaves durable directory/catalog/settings data intact.
- All reordering workflows work without a pointer.
- ID matches take precedence, ambiguous aliases require selection or correction, and merges require confirmation.
- A backup round trip preserves supported data. Invalid inputs, failed writes, and stale tabs leave the last committed state intact.

## Phase 3 — Discord export and readiness timer

Scope:

- Add persistent export templates, exact preview, Copy, Advance, and atomic Advance & Copy behavior.
- Add readiness timer using deadline-based elapsed time and expiration cues.
- Provide both export modes while the separate manual Discord paste matrix is pending. Keep plain usernames as the working default and label ID markup experimental.

Acceptance criteria:

- Copy matches the preview exactly.
- Advance & Copy rotates once and copies the post-rotation state; clipboard failure is reported without silently applying an ambiguous second action.
- Current and next are designated for mentions. The preview distinguishes plain usernames from unverified ID markup and warns when an ID is missing.
- Starting, pausing, resuming, stopping, resetting, advancing, skipping, holding, and booting have the specified timer effects.
- A backgrounded-tab test demonstrates deadline-based countdown accuracy.

Phase 3 is approved with the checks in [the backlog](backlog.md#outstanding-verification-and-inputs) carried forward.

## Phase 3.5 — Session portability and manager handoffs

A manager can copy a shareable URL containing a snapshot of the active singing queue. Another manager can open the link in their own browser and continue managing the received session locally. Rhapsode remains local-first and backend-free.

The recipient continues from a point-in-time snapshot using their own browser storage. This is a handoff between managers.

Scope:

- Add a compressed, versioned session snapshot in a URL fragment, with no backend, account, URL shortener, or live synchronization.
- Add a session-only JSON export and import fallback, long-link detection, and clipboard feedback.
- Add an import preview, explicit confirmation, identity review, and atomic replacement of the active session.

Acceptance criteria:

- A snapshot carries Now Playing, exact active and held order, usernames, known Discord IDs, and its creation time. It excludes unrelated directory entries, settings, themes, templates, undo history, and the timer.
- Links are generated from the latest committed state. Stale-tab safeguards apply to sharing and importing.
- The preview shows Now Playing, queue length, holding count, and creation time, and states that the local session will be replaced.
- Cancellation, invalid or oversized input, unresolved identity conflicts, and failed writes change nothing. Unrelated directory entries and durable preferences survive an import.
- A successful import leaves the timer inactive and removes the snapshot from the address bar.
- Handoffs work between independent application instances in a browser.

Phase 3.5 is approved. See the [Phase 3.5 decision record](phase-3.5.md).

## Phase 4 — Dashboard implementation

Prerequisite, met on 2026-12-01: the structural UI/UX specification from [design Handoff 01](ui-ux.md). The first visual review produced [Handoff 01.1](handoff-01.1.md), whose refinements are implemented, followed by the [Holding allocation supplement](requirements.md#design-handoffs).

Scope:

- Implement the dashboard according to the Handoff 01 specification, within the [UI and UX direction](requirements.md#ui-and-ux-direction). The specification supplies the detailed layout scope and any further acceptance criteria.
- Expand singer entry to meet the [singer input requirements](requirements.md#singer-input), reviewing and extending the existing bulk add.
- Apply the visual foundations in Handoff 01. The owner's Phase 4 assignment on 2026-12-01 replaced the earlier instruction to keep the neutral prototype appearance. Adaptive section theming, customization, and final branding belong to Phase 7.

Acceptance criteria:

- The dashboard follows the approved structural specification.
- Existing queue, directory, readiness, export, backup, and session handoff workflows keep working, with their regression coverage preserved.
- The dashboard is usable at half-monitor width, and pointer actions have keyboard or button alternatives.
- Singer entry accepts one username; comma-separated, newline-separated, and mixed-separator lists; usernames with or without `@`; raw Discord IDs; ID-based mention markup; and mixtures of usernames and IDs.
- Exact Discord ID matches take precedence. An unknown ID waits for the manager to associate a username.
- An unmatched probable Discord ID never silently becomes a numeric username. The manager can choose whether ambiguous input is a username or an ID.
- Entries resolved and added in the same operation keep their input order. Entries resolved and added later join the bottom of the current queue, and manual reordering remains available.
- Quoted entries preserve literal commas where needed. Unambiguous exact known aliases are preferred, ambiguous input is shown for correction, and ordinary bulk entry is not significantly complicated.
- Duplicates are detected across Now Playing, the active queue, and the holding list, and within the input.
- Unresolved and invalid entries get actionable feedback and stay available while valid entries are added.
- Each completed bulk addition is one undo step. Adding a single singer takes no more steps than before.

See the [singer input working decisions](technical-plan.md#singer-input-phase-4).

Phase 4 received formal visual approval on 2026-12-01. See the [Phase 4 record](phase-4.md#formal-approval). Visual approval does not establish accessibility conformance or release readiness, and the [outstanding checks](backlog.md#phase-4-outstanding-verification) stay open.

## Phase 4.1 — Discord template and queue importer

**Status:** complete. Implemented on 2026-12-01, and formally approved the same day. The approved contract is the [Discord announcement import design](discord-announcement-import-design.md), and the [Phase 4.1 record](phase-4.1.md) holds its acceptance check results, decisions, limits, and [formal approval](phase-4.1.md#formal-approval). The scope below was the plan before that design. Visual approval does not establish accessibility conformance or release readiness, and the [non-blocking visual concerns](backlog.md#approved-non-blocking-refinements) and the record's limits stay open.

Before this phase, on 2026-12-01, a small [browser regression suite](../tests/browser/README.md) was added with ten scenarios for copy recovery, session import review, saved data, template drafts, and bulk entry. Playwright coverage was previously planned only for Phase 8. This phase kept those scenarios passing and added nine for the importer.

Scope:

- Let a manager paste an existing Discord queue announcement and import it as a template, as the active queue, or both, as set out in the [importer requirements](requirements.md#12-discord-template-and-queue-importer).
- Suggest mappings for the current singer, next singer, active queue, and holding sections, with manual mapping and correction.
- Convert dynamic content into Rhapsode template variables while keeping the surrounding formatting.
- Extend the template format, where needed, to support customizable repeatable queue and holding-list rows.
- Reuse the existing parsing, identity-resolution, validation, and atomic persistence mechanisms, including singer parsing from Phase 4.

Acceptance criteria:

- All three import modes work, and a template-only import leaves the session unchanged. A queue-only import leaves templates unchanged.
- Markdown, headings, emojis, decorative elements, instructions, links, list formatting, and repeatable queue-entry formatting are preserved wherever possible.
- The manager can correct every suggested mapping, including for unconventional or ambiguous announcements. Perfect automatic recognition is not required.
- Usernames and Discord mention syntax are recognized. An ambiguous nickname is never silently treated as a verified identity.
- The result is previewed before it is applied. Replacing existing session data or templates requires confirmation.
- Cancellation, invalid content, unresolved identity review, and failed writes change nothing. Unrelated durable data is preserved.
- Imported content is handled as untrusted data. The importer works locally with no backend or external AI service.
- Existing saved templates remain compatible and are never silently discarded or rewritten. Any stored format change has a validated, tested migration.

See the [importer formatting working decision](technical-plan.md#importer-formatting-phase-41).

## Phase 4.5 — Optional early preview deployment

An optional GitHub Pages preview may be deployed after Phases 4 and 4.1, so managers can test session handoffs and queue management in practice before the official release. Skipping it does not block later phases. It is not the official release and does not replace Phase 8 verification.

**Status:** complete. Deployed on 2026-12-01 as an early preview, not version 1.0, at <https://soulthebard.github.io/Rhapsode/> from the public repository <https://github.com/soulthebard/Rhapsode>, under the [0BSD license](../LICENSE). The [Phase 4.5 record](phase-4.5.md) has the pre-publication audit, the workflow, the checks run on the live site, the limits, and the steps for moving data from `localhost`. It was not a release, and Phase 8 verification and the official deployment are unchanged.

It needed the repository remote, the final base path, and the owner's authorization to push and deploy, which were given.

Acceptance criteria, if deployed, and how the [record](phase-4.5.md#verification) shows each was met:

- Met: the build under the subpath loads, reloads, persists locally, and uses the Clipboard API from HTTPS.
- Met: a session link made on the preview imports in a second browser profile, on the same computer.
- Met: the bundle has no secrets and makes no Discord request.
- Met in the README, not inside the app: testers are told it is a preview, that data stays in their browser profile, and how to back up and restore. The app itself does not say it is a preview.

The criteria as first written:

- The production build under the repository subpath loads, reloads, persists locally, and uses the Clipboard API from HTTPS.
- A session link created on the preview imports in a second browser profile.
- The shipped bundle contains no authentication secrets and makes no unauthorized Discord request.
- Testers are told that it is a preview, that data stays in their browser profile, and how to back up and restore it.

## Phase 5 — Song catalog and character casting

Implemented and deployed to the early preview on 2026-12-01, with the [record](phase-5.md). It was built to the approved Phase 5 assignment, which narrowed the catalog to EPIC and the Cut Song Saga (ILIUM later), and added Holding return positions with a manager preference (End of queue by default), and performance-specific custom roles. The scope below is the original plan.

Scope:

- Add Unspecified, Solo, and Group performance modes.
- Seed reviewed EPIC and ILIUM catalog data independently from application logic.
- Add catalog/custom musical/song/character editing.
- Add casting for queued singers, guests, multiple roles, unassigned roles, and custom characters.
- Add independent casting copy and optional queue-export inclusion.
- Extend session snapshots with the relevant performance, casting, performance history, and referenced custom catalog data as a new snapshot version.

Acceptance criteria:

- Selecting a song offers exactly its catalog characters plus intentional custom entries.
- One performer can hold multiple roles and guests need not join the queue.
- After a group performance, only the turn owner rotates; every guest retains queue position. (Superseded as the default by [Phase 9.1](phase-9.1.md), 2026-12-03.)
- Casting can be copied independently and conditionally included in the main preview.
- Catalog edits persist and survive backup/restore.
- Performed-song tracking resets with New Session and is not retained as historical analytics.
- A handoff carries the new session data and referenced custom catalog entries without overwriting unrelated durable data. Version 1 snapshots still import.

## Phase 6 — Embedded and standalone song wheels

**Status (2026-12-02): complete and approved, local checkpoint commit, not pushed or deployed.** Under the Phase 6 design approval the permanently embedded wheel became a launcher that opens the wheel in a modal, with fullscreen, and the desktop dashboard became two workspaces. What was built and the open items are in the [Phase 6 record](phase-6.md). Character filtering and selection links were added after the first checkpoint. A targeted refinement (geometry-driven ticks, a saga color correction, supporting-text and long-name typography, native fullscreen for the dashboard wheel, and technical verification) is reported in [phase-6-refinement](phase-6-refinement/README.md). The final refinements (configurable tick sound with Knock as the default, a viridian Vengeance palette, 300% text and 400% zoom checks, and the retained-cast test finding) are in the [final report](phase-6-refinement/final/README.md). **Phase 6 is approved and closed at its checkpoint.** The owner's decisions are in the [final report](phase-6-refinement/final/README.md#approval-and-checkpoint): the tick preference stays device-local, and the Vengeance light values and secondary accents are specification for Phase 7. Deferred verification is in the [backlog](backlog.md#phase-6-wheel-checks), and the GiraWheel fallback stays until the live wheel is verified. Phase 7 has not begun and needs separate authorization.

This phase completes the embedded and standalone wheel functionality, and with it the major features. Replacing the temporary GiraWheel link also requires the corresponding Rhapsode wheel to be publicly accessible, so it can happen after the phase is complete. The [wheel requirements](requirements.md#9-randomized-song-wheel) apply to both views.

Scope:

- Build an SVG wheel with section colors, pointer, seeded/testable winner selection, animated rotation, and gradual deceleration.
- Add musical, section, and character filters; performed-song exclusion; custom include/exclude; optional sounds; and expanded/fullscreen mode.
- Add entry shuffle and restore-original-order controls.
- Add an explicit confirmation step before assigning a winning song.
- Embed the wheel in the dashboard and build the standalone public wheel from the same component, selection logic, and catalog.
- Support Discord export links to the Rhapsode wheel for the selected musical or configured song selection. Keep the temporary GiraWheel link until the corresponding Rhapsode wheel is [publicly accessible](requirements.md#wheel-link-replacement).
- Provide a reduced-motion presentation, which the Design Lab can refine before this phase.
- Resolve the external wheel link and wording discrepancy.

Acceptance criteria:

- Every eligible song occupies one visible slice and ineligible songs occupy none.
- The pointer's final slice and the announced winner always agree under deterministic tests.
- Filters compose correctly, including performed and custom-song rules; an empty result has a clear recovery path.
- Canceling assignment leaves the current performance unchanged.
- Reduced-motion mode simplifies or eliminates substantial rotation, remains understandable, and yields the same selected winner.
- Fullscreen/expanded mode is usable for screen sharing and returns cleanly to the dashboard.
- Sound failures do not block or change selection.
- Every spin on the dashboard and public wheels lasts exactly 3,000 milliseconds, including in reduced-motion mode, and presents the result immediately at the end. Both wheels support shuffling the physical entry order and restoring the original order.
- The public wheel opens directly without a manager workspace. Opening or using it leaves the manager's queue and private session data inaccessible and unchanged.
- Rhapsode wheel links open the intended wheel and song selection in a production build served under a subpath.
- Exports keep the GiraWheel link until the corresponding Rhapsode wheel is publicly accessible. A functional public wheel link is never replaced with a localhost or otherwise inaccessible URL.

Phase 8 verifies the links on the official deployment. See the [wheel link](technical-plan.md#wheel-links-phase-6-onward) and [reduced-motion](technical-plan.md#reduced-motion-phase-6) working decisions.

## Phase 6.1 — Clear Queue

**Status (2026-12-02): approved and committed as a local checkpoint. Not pushed or deployed.** A narrowly scoped functional addition after the Phase 6 checkpoint: a Clear Queue operation in Session options that removes Now Playing, the waiting queue and Holding together, clears the current performance and cast, and resets the readiness timer, while keeping the directory, the completed-song history and every durable record. It is one queue command, one atomic save and one Undo step, behind an explicit confirmation that shows how many singers are affected. The dashboard wheel, which belongs to the turn, starts over with it (decided 2026-12-02; its temporary state is not preserved). See the [requirement](requirements.md#clear-queue) and the [Phase 6.1 record](phase-6.1.md). No schema changed, and Phase 7 has not begun.

## Phase 7 — Visual identity and adaptive themes

**Status (2026-12-02): finally approved.** Batches A to E are implemented. The owner accepted the technical results, and the Design Lab gave final visual approval ([Handoff 02.1](handoff-02.1.md)). Phase 7 is closed for review and has a **local** checkpoint commit. Nothing is pushed or deployed. See the [Phase 7 record](phase-7.md) for the reconciliation of the specifications, the findings and the evidence, and [section 16](phase-7.md#16-final-approval-handoff-02-and-021-and-the-local-checkpoint) for the final approval, the accepted as-built discrepancies and the remaining release-verification items. Six narrow, non-blocking refinements are future considerations in the [backlog](backlog.md#future-considerations-from-the-phase-7-final-approval-handoff-021), not Phase 7 work. Phase 7.1 follows it.

Prerequisite (met): the final visual specification in [Handoff 02](handoff-02.md) and [Handoff 02.1](handoff-02.1.md), which agree with the consolidation recorded in [the Phase 7 record](phase-7.md).

Scope:

- Complete the approved visual identity, building on the Handoff 01 foundations from Phase 4.
- Complete Adaptive, Fixed, and Neutral themes.

Acceptance criteria:

- The application follows the approved visual specification, within the [visual identity requirements](requirements.md#visual-identity).
- Text, focus, and status cues remain readable in every theme; section meaning is not color-only.
- Adaptive colors follow the selected song's section, a Fixed theme stays as chosen, and Neutral stays available.
- Typography, spacing, control placement, and half-monitor operation stay consistent across themes.

## Phase 7.1 — Wheel presentation enhancements

**Status (2026-12-02): complete and finally approved (visual, motion and owner-auditioned audio), closed at a local checkpoint; not pushed or deployed** ([record](phase-7.1.md#final-approval-and-the-local-checkpoint-2026-12-02)). Pick 3 is three physical darts thrown at a stationary wheel, replacing the three consecutive spins of Phase 6 (the nine-second presentation contract is superseded; the selection semantics are not). It adds independent Pick 3 speed profiles (Deliberate by default) and motion preferences (Follow system by default), numbered landing markers with collision-aware geometry, and a wood or cork impact sound, all on the existing SVG wheel and audio. Standard Spin is unchanged. The implementation was authorized after the Phase 7 local checkpoint. The approved `rhapsode-pick3-lab-v2.html` prototype is the visual, motion and sound reference, kept locally and excluded from Git because its embedded WAV's redistribution terms are unresolved. See the [specification](phase-7.1.md) and [Handoff 02 section 10](handoff-02.md#10-phase-71--approved-not-implemented). Nothing is pushed or deployed, and the GiraWheel fallback stays.

## Phase 8 — Release verification and official deployment

This is the formal release.

**Status (2026-12-03): complete. Version 0.1.0 (Public Preview) is tagged `v0.1.0` and published as a GitHub pre-release from `70af0f8` ([record](phase-8e.md#19-v010-release-procedure)); the owner later reported the social preview upload, the Discord embeds and profile link, and some browser and phone use ([record](backlog.md#owner-reported-verification-consolidated-2026-12-03)); other device, Discord and accessibility checks remain, and Phase 9 is separate.** Earlier status: the release candidate `6f2d089` is deployed (Phase 8B) and verified on the hosted site in isolated profiles (Phase 8C, [phase-8a.md section 16](phase-8a.md#16-phase-8b-deployment-and-phase-8c-live-verification-2026-12-02-evening-local-time)); the owner's own checks, the formal release designation and GiraWheel's retirement remain.** Earlier status: feature freeze, Phase 8A complete (with six owner-approved pre-release corrections recorded in [phase-8a.md, section 14](phase-8a.md#14-pre-release-corrections-after-the-checkpoint-2026-12-02)), Phase 8B not begun.** The owner confirmed the Phase 7.1 checkpoint and sent the project directly from Phase 7.1 to Phase 8. The application is frozen for its initial public release: only concrete release-readiness defects within the approved scope may be fixed. Randomized casting is deferred to the post-release backlog, and there is no Phase 7.2. Discord roster import, embedded karaoke playback, celebration effects, artwork-derived palettes and the optional Phase 7 typography and Settings refinements stay unauthorized. The informal singing-session trial the owner ran is preliminary field feedback and not Phase 9.

- **8A, release readiness (local, done):** repository and publication audit, deployment architecture, persistence and upgrade check, release documentation, and the organized verification backlog. See the [report](phase-8a.md) and the new [user guide](user-guide.md). No blocker was found. The owner then accepted the audit in principle and decided the points listed in the report's [section 11](phase-8a.md#11-decisions-and-what-remains-open). The final corrections made two usability changes inside the freeze (the default dashboard name and case-preserving nicknames), added a Settings link to the third-party notices, and recorded the rollback and recovery procedure. They are committed locally as `chore: prepare initial public release`. Nothing is pushed or deployed.
- **8B, deployment and live verification (not begun):** the owner authorizes the push, and the [live checklist](phase-8a.md#10-recommended-live-verification-checklist) is run on the deployed site. The owner exports a full backup from the live app first. A bad deployment is fixed forward and never rolled back to an older build ([phase-8a.md section 6](phase-8a.md#6-persistence-upgrade-safety-and-recovery)). **GiraWheel retirement is not a prerequisite for the initial deployment.** It stays until the live `/wheel/` and a selection link are verified and the owner separately authorizes its retirement.

Scope:

- Extend the [browser regression suite](../tests/browser/README.md) begun before Phase 4.1 into focused coverage of the manager's critical path, including a handoff between two browser profiles. The early suite drives one engine against a local build and does not replace this phase's cross-browser, accessibility, or deployed-site verification.
- Audit accessibility, half-monitor layout, failure states, migrations, backup compatibility, and performance.
- Complete the verification still [open in the backlog](backlog.md#outstanding-verification-and-inputs), including real-browser, clipboard, file-picker, Discord, and cross-browser checks. Record any check that cannot be completed for the owner's decision.
- Configure the official GitHub Pages deployment only after the repository remote and final base path are known. Deployment needs the owner's authorization.
- The temporary GiraWheel link is replaced as the default by the Rhapsode wheel (done, accepted by the owner and deployed on 2026-12-03, and verified live in isolated profiles; see [the refinement record](post-deployment-refinements.md#14-rhapsodes-wheel-is-the-default-for-wheel_link-with-three-named-states)). A saved external address is preserved.

Acceptance criteria:

- Critical flows pass in supported browsers: restore/add/reorder/hold/return/advance/copy/timer/import/casting/wheel/handoff/backup.
- Text, focus, and status cues remain readable in every theme.
- The dashboard remains operational at the agreed half-monitor viewport.
- The deployed dashboard and public wheels meet the Phase 6 timing, ordering, and isolation criteria.
- Discord exports resolve to the intended Rhapsode wheel and song selection in the deployed build. The release does not depend on GiraWheel.
- A production build deployed under the repository subpath loads, reloads, persists locally, and uses the Clipboard API from HTTPS.
- A session link created on the deployed site imports in a second browser profile.
- Data saved by earlier builds, including any preview, still opens or has a documented backup and restore path.
- The shipped bundle contains no authentication secrets and makes no unauthorized Discord request.
- Release notes disclose that data is local to the current browser profile and explain backup/restore.

## Phase 9 — Real-world testing and refinement

This phase follows the official deployment in Phase 8. Its first item, [Phase 9.1](phase-9.1.md), corrects group performance rotation (formally accepted on 2026-12-03, deployed and verified, checked by the owner on their own data on 2026-12-04, and released as version 0.1.1, Public Preview, on 2026-12-04; [closed](phase-9.1.md#17-publication-record-and-closeout-2026-12-04)).

- [Version 0.1.2](maintenance-0.1.2.md), a maintenance release for concerns from live sessions (added songs off the wheel by default, and a performance count reset), was authorized on 2026-12-28. The owner accepted those on 2026-12-29 and authorized two additions: a saved choice of which performed songs the wheel skips, and a list of what is off the wheel. The owner accepted the additions too, and they are committed locally. A small further addition, the current singer's parts first in the casting dialog, was requested, accepted and committed locally the same day. It was deployed and verified on 2026-12-29, checked by the owner on their own data, and released as version 0.1.2, Public Preview.
- An informal community trial is already reported (2026-12-02): the owner used Rhapsode in an actual singing session and participants and other queue managers responded positively. It is encouraging and not formal verification; it recorded no method or issues ([record](phase-7.1.md#final-approval-and-the-local-checkpoint-2026-12-02)).
- Run representative singing VC sessions with managers using the deployed app. Include live queue changes, manager handoffs, Discord announcements, and timer use.
- Record reproducible issues with browser, device, and workflow context. Prioritize regressions, data integrity, and friction in time-sensitive actions.
- Review deferred items in [the backlog](backlog.md) against what managers encounter. Verify agreed refinements with targeted tests and repeat the affected live workflows.

## Cross-phase quality gate

For every phase:

- Add tests at the domain boundary first for new state transitions.
- Verify accessible alternatives for pointer-only interactions.
- Run the [browser regression tests](../tests/browser/README.md) when app behavior or screens change. Grow them only with workflows that need a browser.
- Test persistence/migration changes against existing fixtures.
- Update requirements or decision documentation when discussion changes scope.
- Follow approved design decisions. Raise gaps or conflicts with the owner before departing from them.
- In the Phase 4.1 and Phase 5 records, add [trial observations](quality-guide.md#trial-in-phases-41-and-5) on the working method.
- Do not begin a later high-complexity subsystem merely to make an earlier demo look complete.
