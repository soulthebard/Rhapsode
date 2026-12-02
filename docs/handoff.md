# Development handoff

Phases 0–4.1 are complete and approved. Phase 5 is implemented and deployed to the early preview (see below). **Phase 6 is implemented in the working tree and awaiting targeted Design Lab review. It is not committed, pushed or deployed.** See its [record](phase-6.md). Phase 4.1, the Discord announcement importer, received [formal visual approval](phase-4.1.md#formal-approval) on 2026-12-01. Phase 4, including the [Handoff 01.1](handoff-01.1.md) refinements, received [formal visual approval](phase-4.md#formal-approval) on 2026-12-01. That approval does not establish WCAG conformance or release readiness. Shared instructions live in [AGENTS.md](../AGENTS.md), the product baseline in [requirements.md](requirements.md), the approved design in [ui-ux.md](ui-ux.md), and phase order in [roadmap.md](roadmap.md). Read the phase decision records when changing behavior they cover.

## Current implementation

- **Dashboard.** The Handoff 01 shell and dashboard with the Handoff 01.1 refinements, Laurel and Graphite themes, and single and bulk singer entry that resolves IDs, mentions, and quoted handles. [Phase 4](phase-4.md#refinement-pass-handoff-011)
- **Queue and directory.** One active singing session, active and held order, drag and keyboard positioning, username correction, a 50-action in-memory undo history, and a persistent directory with autocomplete, aliases, optional Discord IDs and nicknames, merge, and delete. A merge preserves the earliest active position, including Now Playing when applicable. [Phase 1](phase-1.md) · [Phase 2](phase-2.md)
- **Persistence.** Local restore, confirmed New Session reset, validated JSON backup and restore, storage recovery, and rejection of stale writes from other tabs. New Session preserves durable records. [Phase 2](phase-2.md)
- **Announcements and readiness.** Saved Markdown templates, exact preview, and clipboard actions including commit-first Advance & Copy. The timer belongs to Now Playing, uses a deadline, and leaves the queue unchanged on expiration. [Phase 3](phase-3.md)
- **Session handoff.** A compressed, versioned session snapshot in a URL fragment (new links use the compact encoding 2, and encoding 1 links keep opening; see [the link research](session-link-research.md)), with a session-only JSON file as fallback. Import previews the snapshot, applies the directory identity rules, and replaces the session in one revision-checked write. [Phase 3.5](phase-3.5.md)

- **Announcement importer.** Paste an existing Discord queue announcement, review a section-first mapping and a staged preview, and apply it as a new template, a replacement queue, or both in one write. Templates gained optional literal row formats, stored in snapshot version 4. Complete and formally approved on 2026-12-01. [Phase 4.1](phase-4.1.md)
- **Early preview.** The app is live at <https://soulthebard.github.io/Rhapsode/> from the public repository <https://github.com/soulthebard/Rhapsode>, under the 0BSD license. It is an early preview, not version 1.0. GitHub Actions deploys it on every push to `main`. [Phase 4.5](phase-4.5.md)

- **Song catalog and casting (Phase 5).** The bundled EPIC catalog and an unofficial Cut Song Saga, a song panel beside the queue, Solo and Group performances with a casting dialog, performance-specific custom roles, a copyable cast announcement and a `{{cast}}` template field, completed-song history, a Songs screen for editing, Holding return positions with a manager preference, and session snapshot version 2. Snapshot version 6. Implemented, reviewed and deployed to the early preview on 2026-12-01 (commit `b2d6c2a`). [Phase 5](phase-5.md)

- **Dashboard refinement, song wheel and type scale (Phase 6, awaiting review).** Two desktop workspaces, with the Song workspace level with Now Playing and as tall as the queue, a two-part Now Playing, and a fluid `rem` type scale with a 1680 px maximum width. The wheel opens from a launcher in a large modal with fullscreen, in place of an embedded wheel, and a public wheel is a second page at `/wheel/` that shares the implementation and has no access to manager data. Every spin lasts 3,000 ms and Pick 3 draws three distinct songs. Filters include characters, and a selection can be shared as a link to the public wheel (`/wheel/#sel=1.…`). The Discord export and the GiraWheel fallback are unchanged. No schema changed. [Phase 6](phase-6.md)

ILIUM catalog data and adaptive section theming and customization are later work.

## Roadmap and design handoffs

[roadmap.md](roadmap.md) is the canonical phase order:

| Phase | Work |
| --- | --- |
| 4 | Complete. Dashboard implementation, including [expanded singer input](requirements.md#singer-input), refined under Handoff 01.1 |
| 4.1 | Complete. [Discord template and queue importer](requirements.md#12-discord-template-and-queue-importer), under the [approved import design](discord-announcement-import-design.md) |
| 4.5 | Complete. Early preview deployed on 2026-12-01 ([record](phase-4.5.md)) |
| 5 | Complete and in the early preview ([record](phase-5.md)). Song catalog and character casting, including performance modes and the session snapshot extension |
| 6 | Implemented, awaiting Design Lab review before deployment ([record](phase-6.md)). Song wheel in a modal from a dashboard launcher, a standalone public wheel, the two-workspace desktop dashboard, and the typography refinement |
| 7 | Visual identity and adaptive themes |
| 8 | Release verification and official deployment, the formal release |
| 9 | Real-world testing and refinement |

Design comes from the Rhapsode Design Lab in two [handoffs](requirements.md#design-handoffs). Handoff 01, before Phase 4, establishes the structural UI/UX specification. Handoff 02, before Phase 7, consolidates the final visual specification. Both coding agents follow approved design decisions and do not independently redesign the application.

The temporary GiraWheel link stays until the corresponding Rhapsode wheel is [publicly accessible](requirements.md#wheel-link-replacement), even if Phase 6 is already complete.

Before working on a phase, read the [working decisions](technical-plan.md#working-decisions-for-upcoming-phases) for singer input, importer formatting, wheel links, and reduced motion. Singer input and importer formatting are implemented.

## Architecture and conventions

React with strict TypeScript and Vite builds a static, backend-free app. React `useReducer` manages application state. Browser APIs handle IndexedDB, clipboard, compression, and audio. The npm lockfile is the dependency baseline.

| Area | Entry points and boundaries |
| --- | --- |
| UI and orchestration | [src/app.tsx](../src/app.tsx) owns the workspace, confirmation, save, share, navigation, and focus flow, and holds the unfinished announcement import. [import-screen.tsx](../src/import-screen.tsx) with its mapping and preview parts renders the importer, and [replace-session.tsx](../src/replace-session.tsx) is the one replacement confirmation. [dashboard.tsx](../src/dashboard.tsx) and the other panels render and dispatch commands. [use-readiness.ts](../src/use-readiness.ts) holds the timer above the screens, and [use-incoming-session.ts](../src/use-incoming-session.ts) holds a link or file awaiting review. |
| Layout fitting | [layout-fit.ts](../src/layout-fit.ts) holds the tested decisions for Holding size, preview collapse, and line truncation. [use-layout-fit.ts](../src/use-layout-fit.ts) measures the dashboard, and [use-holding-navigation.ts](../src/use-holding-navigation.ts) moves between the two lists. Their media queries match [dashboard.css](../src/styles/dashboard.css). |
| Components and styles | [src/ui](../src/ui) has the dialog, popover, menu, icon, and feedback pieces. [src/styles](../src/styles) takes every color from the `--color-*` tokens derived in [theme.ts](../src/domain/theme.ts), apart from the dialog backdrop and shadow. Follow [ui-ux.md](ui-ux.md) and [handoff-01.1.md](handoff-01.1.md) for design changes. |
| Domain | [src/domain](../src/domain) contains pure queue, identity, singer entry, directory, export, preview parsing, handoff, timer, and theme logic. `model.ts` defines session version 2 and snapshot/durable version 6. `catalog.ts`, `performance.ts` and `session-actions.ts` hold catalog edits, song and cast rules, and their effect on the queue. The bundled songs are in [src/catalog/epic.ts](../src/catalog/epic.ts). Announcement recognition, import planning, and template conversion are in the `announcement-*.ts` modules, and `list-style.ts` holds the template row formats. Queue entries have stable IDs and reference durable singers. Discord IDs remain strings. |
| Persistence and input boundaries | [src/storage](../src/storage) validates and migrates older snapshots, checks cross-references, and commits session and durable data together. Backup envelope version 1 wraps the snapshot. Session snapshot version 1 has its own validator and limits. The IndexedDB transaction compares revisions before writing. Publish mutations to UI state after commit and keep failures visible. |
| Clipboard | [src/clipboard.ts](../src/clipboard.ts) runs the commit-before-copy sequence. If copying fails after a commit, retry uses the exact committed announcement without another rotation. |

Use the existing stable-ID and identity conflict rules, keep domain operations independent of browser APIs, and put schema validation at input boundaries. Add regression tests beside the affected domain or storage module. Keep private singer data local and follow the Discord boundaries in [AGENTS.md](../AGENTS.md).

Phase 5 added the song, cast, history and custom catalog records as session snapshot version 2, and still reads version 1. Other fragment payloads, such as a wheel configuration, need their own fragment kind and validator.

## Verification baseline

Use Node.js 22.12+ and npm 10+. Phase 4 was verified on Windows with Node 26.9.0 and npm 11.19.1. Use the [README commands](../README.md#local-development) for install, development, lint, strict type-check, tests, and build. There are **810 tests across 32 files** (one more is skipped) and 87 browser tests, with lint, type-check, and production build passing. Before Phase 6 there were 768 across 29 files and 63 browser tests. The Phase 4 baseline was 351 tests across 17 files, and the approved Phase 3.5 baseline was 154 tests across eight files. Vitest uses `fake-indexeddb` for storage integration tests. A native IndexedDB smoke check is available at `/tests/manual/indexed-db.html` on the Vite dev server.

Only the type-checker, the linter, the unit tests, the [browser tests](../tests/browser/README.md), and the build fail mechanically. Type-checking and lint cover `src`, `tests/browser`, and `playwright.config.ts`. The one workflow, [pages.yml](../.github/workflows/pages.yml), runs lint, type-check, the unit tests, and the build on every push to `main`, and deploys only if they pass. The browser tests are not in it, so they run only when someone runs them. The repository has no other CI, Git hooks, or agent hooks.

Twenty-two Playwright scenarios, ten added after Phase 4, nine for the Phase 4.1 importer, and three for the announcement text, run with `npm run test:browser` and can be reproduced from a checkout. Their [README](../tests/browser/README.md#what-these-tests-do-not-show) states their limits.

The scripted Phase 4 browser checks reported in the phase record used temporary scripts that are not in the repository. The owner keeps an archived copy outside it, which is a historical record rather than a portable suite. A checkout cannot rerun those checks, so treat their results as reported until reproduced. The new scenarios do not reproduce all of them.

[Refinement verification](phase-4.md#refinement-verification) covers the current dashboard and screens, and states what was scripted, emulated, stubbed, or left unverified. [Closeout verification](phase-4.md#closeout-verification) records the final run after the Holding adjustment. The [first Phase 4 run](phase-4.md#verification-of-the-first-implementation) is kept for history. [Phase 3.5 browser verification](phase-3.5.md#verification) covered handoffs between independent origins, cancellation, stale-tab rejection, and the file fallback, and records which steps were scripted or stubbed. Phase 3 browser verification covered matching the preview to the clipboard, committed rotation, stale-write rejection, copy-only retry, template reload, and timer catch-up with simulated delayed callbacks.

Outstanding checks, including the background-tab run, speaker check, manual Discord tests, real-browser handoff checks, and original external song-wheel URL, are tracked in [backlog.md](backlog.md). Now Playing and Next in Line are always an ID mention when the singer has an ID, and an unescaped `@username` otherwise. That follows the owner's reported manual test, which is recorded with its gaps in [discord-feasibility.md](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01). Notification delivery and other clients are not verified. The Holding section is left out of an announcement while nobody is held.

## Next assignment

**Phase 6 review.** The Design Lab reviews the dashboard, the launcher choice (`LAUNCHER` in [dashboard.tsx](../src/dashboard.tsx), the thumbnail by default), the wheel and the type scale, using the [Phase 6 record](phase-6.md), its measurements and its open items. Commit, push and deployment wait for that review and the owner's authorization. After deployment, check `/wheel/` on the live site, and decide separately whether the Discord export should link to it.

[Phase 4](roadmap.md#phase-4--dashboard-implementation) is approved and closed. [Phase 4.1](roadmap.md#phase-41--discord-template-and-queue-importer) is complete and was formally approved on 2026-12-01. See its [record](phase-4.1.md). [Phase 4.5](roadmap.md#phase-45--optional-early-preview-deployment), the early preview deployment, is complete. See its [record](phase-4.5.md), including the [remaining manual checks](phase-4.5.md#limits-and-remaining-manual-checks) and how to [move data from localhost](phase-4.5.md#moving-data-from-localhost). The next phase is Phase 5, and it needs the owner's authorization. Keep the approved dashboard design, and do not implement the [approved refinements](backlog.md#approved-non-blocking-refinements), including the two importer visual concerns, without being asked.

The Phase 4.1 checkpoint is the local commit `caafa86`, `feat: import Discord queue announcements and templates (Phase 4.1)`, on top of `4e66df0`, the Playwright regression suite, and the Phase 4 checkpoint `e747031`. It includes the owner's rule and setting on AI commit attribution. A later commit, `a7efa55` `test: verify combined import previews and record Phase 4.1 approval`, holds the closeout verification, the added test, and the approval record. The deployment commit is `b9eff47`, `chore: add 0BSD license and GitHub Pages early preview deployment (Phase 4.5)`. The branch `main` is pushed to the public repository, and every push to it deploys the live preview. Pushing, deploying, tagging a release, and changing the repository's visibility or Pages settings need the owner's authorization. There is no tag or release.
