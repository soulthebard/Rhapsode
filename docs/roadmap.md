# Incremental implementation roadmap

Phases 0–3.5 are approved. Later phases describe planned scope. Phase 4 starts after the structural UI/UX specification is introduced.

## Phase 0 — Initialization and decisions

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

## Phase 1 — Application shell and domain foundation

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

## Phase 2 — Queue dashboard, directory, and local restoration

Scope:

- Build Now Playing, Next, queue, add/bulk-add, holding list, and persistent primary controls.
- Add drag-and-drop and equivalent placement buttons/keyboard paths.
- Add session-scoped undo for queue operations.
- Persist and restore the active session.
- Confirm before New Session clears session-only state.
- Add directory autocomplete, aliases, edit, merge, delete, optional nickname and ID, and collision handling.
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

## Phase 3 — Discord exporter and readiness timer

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

## Phase 3.5 — Session Portability and Manager Handoffs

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

## Phase 4 — Performance modes, catalog, and casting

Scope:

- Add Unspecified, Solo, and Group performance modes.
- Seed reviewed EPIC and ILIUM catalog data independently from application logic.
- Add catalog/custom musical/song/character editing.
- Add casting for queued singers, guests, multiple roles, unassigned roles, and custom characters.
- Add independent casting copy and optional queue-export inclusion.

Acceptance criteria:

- Selecting a song offers exactly its catalog characters plus intentional custom entries.
- One performer can hold multiple roles and guests need not join the queue.
- After a group performance, only the turn owner rotates; every guest retains queue position.
- Casting can be copied independently and conditionally included in the main preview.
- Catalog edits persist and survive backup/restore.
- Performed-song tracking resets with New Session and is not retained as historical analytics.

### Optional preview deployment after Phase 4

An early GitHub Pages preview may follow Phase 4 so that session handoffs and queue management can be tested in practice before the official release. It is optional, does not replace release verification, and needs the repository remote, the final base path, and the owner's authorization to push and deploy. The [backlog](backlog.md#deployment) records an open question about which phase holds the formal release milestone.

## Phase 5 — Animated song wheel

Scope:

- Build an SVG wheel with saga colors, pointer, seeded/testable winner selection, animated rotation, and gradual deceleration.
- Add musical, saga, and character filters; performed-song exclusion; custom include/exclude; optional sounds; and expanded/fullscreen mode.
- Add an explicit confirmation step before assigning a winning song.

Acceptance criteria:

- Every eligible song occupies one visible slice and ineligible songs occupy none.
- The pointer's final slice and the announced winner always agree under deterministic tests.
- Filters compose correctly, including performed and custom-song rules; an empty result has a clear recovery path.
- Canceling assignment leaves the current performance unchanged.
- Reduced-motion mode remains understandable and yields the same selected winner.
- Fullscreen/expanded mode is usable for screen sharing and returns cleanly to the dashboard.
- Sound failures do not block or change selection.

## Phase 6 — Themes, hardening, and GitHub Pages release

Scope:

- Complete Adaptive, Fixed, and Neutral themes.
- Publish the standalone public Rhapsode song wheel using the dashboard wheel's component, selection logic, and catalog.
- Point Discord exports to the Rhapsode wheel for the selected musical or configured song selection. Retain GiraWheel as a temporary fallback until Phase 6 is complete, then retire the fallback.
- Add focused Playwright coverage for the manager's critical path.
- Audit accessibility, half-monitor layout, failure states, migrations, backup compatibility, and performance.
- Configure GitHub Pages only after the repository remote and final base path are known.

Acceptance criteria:

- Critical flows pass in supported browsers: restore/add/reorder/hold/return/advance/copy/timer/casting/wheel/backup.
- Text, focus, and status cues remain readable in every theme; saga meaning is not color-only.
- The dashboard remains operational at the agreed half-monitor viewport.
- The dashboard and public wheels spin for exactly 3,000 milliseconds, present the result immediately at the end, and support shuffling the physical entry order and restoring the original order.
- The public wheel opens directly without a manager workspace. Opening or using it leaves the manager's queue and private session data inaccessible and unchanged.
- Discord exports resolve to the intended Rhapsode wheel and song selection in the deployed build. The Phase 6 release no longer depends on GiraWheel.
- A production build deployed under the repository subpath loads, reloads, persists locally, and uses the Clipboard API from HTTPS.
- The shipped bundle contains no authentication secrets and makes no unauthorized Discord request.
- Release notes disclose that data is local to the current browser profile and explain backup/restore.

## Phase 9 — Real-World Testing and Refinement

This phase follows the GitHub Pages deployment in Phase 6. Phases 7 and 8 are currently unassigned.

- Run representative singing VC sessions with managers using the deployed app. Include live queue changes, manager handoffs, Discord announcements, and timer use.
- Record reproducible issues with browser, device, and workflow context. Prioritize regressions, data integrity, and friction in time-sensitive actions.
- Review deferred items in [the backlog](backlog.md) against what managers encounter. Verify agreed refinements with targeted tests and repeat the affected live workflows.

## Cross-phase quality gate

For every phase:

- Add tests at the domain boundary first for new state transitions.
- Verify accessible alternatives for pointer-only interactions.
- Test persistence/migration changes against existing fixtures.
- Update requirements or decision documentation when discussion changes scope.
- Do not begin a later high-complexity subsystem merely to make an earlier demo look complete.
