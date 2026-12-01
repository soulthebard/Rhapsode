# Development handoff

Phases 0–3 are approved. The repository is the starting point for the next coding agent. Shared instructions live in [AGENTS.md](../AGENTS.md), the product baseline in [requirements.md](requirements.md), and phase order in [roadmap.md](roadmap.md). Read the phase decision records when changing behavior they cover.

## Current implementation

- **Queue and directory.** One active singing session, active and held order, bulk entry, drag and keyboard positioning, username correction, a 50-action in-memory undo history, and a persistent directory with autocomplete, aliases, optional Discord IDs and nicknames, merge, and delete. A merge preserves the earliest active position, including Now Playing when applicable. [Phase 1](phase-1.md) · [Phase 2](phase-2.md)
- **Persistence.** Local restore, confirmed New Session reset, validated JSON backup and restore, storage recovery, and rejection of stale writes from other tabs. New Session preserves durable records. [Phase 2](phase-2.md)
- **Announcements and readiness.** Saved Markdown templates, exact preview, and clipboard actions including commit-first Advance & Copy. The timer belongs to Now Playing, uses a deadline, and leaves the queue unchanged on expiration. [Phase 3](phase-3.md)

The app uses its neutral prototype appearance pending the Rhapsode Design Lab specification before Phase 4. Performance and casting interfaces, catalog content and editing, the song wheel, and GitHub Pages deployment are later work.

## Architecture and conventions

React with strict TypeScript and Vite builds a static, backend-free app. React `useReducer` manages application state. Browser APIs handle IndexedDB, clipboard, and audio. The npm lockfile is the dependency baseline.

| Area | Entry points and boundaries |
| --- | --- |
| UI and orchestration | [src/main.tsx](../src/main.tsx) owns the workspace, confirmation, and save flow. Queue, directory, export, and readiness panels render the UI and dispatch commands. |
| Domain | [src/domain](../src/domain) contains pure queue, identity, directory, export, and timer logic. `model.ts` defines session version 1 and snapshot/durable version 3. Queue entries have stable IDs and reference durable singers. Discord IDs remain strings. |
| Persistence | [src/storage](../src/storage) validates and migrates older snapshots, checks cross-references, and commits session and durable data together. Backup envelope version 1 wraps the snapshot. The IndexedDB transaction compares revisions before writing. Publish mutations to UI state after commit and keep failures visible. |
| Clipboard | [src/clipboard.ts](../src/clipboard.ts) runs the commit-before-copy sequence. If copying fails after a commit, retry uses the exact committed announcement without another rotation. |

Use the existing stable-ID and identity conflict rules, keep domain operations independent of browser APIs, and put schema validation at input boundaries. Add regression tests beside the affected domain or storage module. Keep private singer data local and follow the Discord boundaries in [AGENTS.md](../AGENTS.md).

## Verification baseline

Use Node.js 22.12+ and npm 10+. The approved baseline was verified on Windows with Node 26.9.0 and npm 11.19.1. Use the [README commands](../README.md#local-development) for install, development, lint, strict type-check, tests, and build. The baseline is **84 passing tests across six files**, with lint, type-check, and production build passing. Vitest uses `fake-indexeddb` for storage integration tests. A native IndexedDB smoke check is available at `/tests/manual/indexed-db.html` on the Vite dev server.

Phase 3 browser verification covered matching the preview to the clipboard, committed rotation, stale-write rejection, copy-only retry, template reload, and timer catch-up with simulated delayed callbacks. The actual background-tab run and physical speaker check are still outstanding. The manual Discord mention test and original external song-wheel URL also remain open. These items are non-blocking and tracked in [backlog.md](backlog.md). Plain username labels remain the default and ID markup remains experimental.

## Next assignment

Begin [Phase 3.5](roadmap.md#phase-35--session-portability-and-manager-handoffs) after the project owner supplies the detailed specification to the implementing agent. The approved goal is to copy a URL that carries a snapshot of the active singing queue so another manager can continue the session in their own browser. Keep the feature local-first and backend-free. `src/domain/model.ts`, `src/storage/snapshot.ts`, and `src/main.tsx` are useful starting points for understanding the existing data and import boundaries.

Before starting, inspect Git status. Review the approved source, tests, and docs and checkpoint that baseline separately from Phase 3.5 with the owner's authorization. A suitable commit message is `chore: checkpoint approved Phase 3 and development handoff`.
