# Development handoff

Phases 0–3.5 are approved. Shared instructions live in [AGENTS.md](../AGENTS.md), the product baseline in [requirements.md](requirements.md), and phase order in [roadmap.md](roadmap.md). Read the phase decision records when changing behavior they cover.

## Current implementation

- **Queue and directory.** One active singing session, active and held order, bulk entry, drag and keyboard positioning, username correction, a 50-action in-memory undo history, and a persistent directory with autocomplete, aliases, optional Discord IDs and nicknames, merge, and delete. A merge preserves the earliest active position, including Now Playing when applicable. [Phase 1](phase-1.md) · [Phase 2](phase-2.md)
- **Persistence.** Local restore, confirmed New Session reset, validated JSON backup and restore, storage recovery, and rejection of stale writes from other tabs. New Session preserves durable records. [Phase 2](phase-2.md)
- **Announcements and readiness.** Saved Markdown templates, exact preview, and clipboard actions including commit-first Advance & Copy. The timer belongs to Now Playing, uses a deadline, and leaves the queue unchanged on expiration. [Phase 3](phase-3.md)
- **Session handoff.** A compressed, versioned queue snapshot in a URL fragment, with a session-only JSON file as fallback. Import previews the snapshot, applies the directory identity rules, and replaces the session in one revision-checked write. [Phase 3.5](phase-3.5.md)

The app uses its neutral prototype appearance pending the Rhapsode Design Lab specification before Phase 4. Performance and casting interfaces, catalog content and editing, the song wheel, and GitHub Pages deployment are later work.

## Architecture and conventions

React with strict TypeScript and Vite builds a static, backend-free app. React `useReducer` manages application state. Browser APIs handle IndexedDB, clipboard, compression, and audio. The npm lockfile is the dependency baseline.

| Area | Entry points and boundaries |
| --- | --- |
| UI and orchestration | [src/main.tsx](../src/main.tsx) owns the workspace, confirmation, save, and share flow. Queue, directory, export, readiness, and handoff panels render the UI and dispatch commands. [use-incoming-session.ts](../src/use-incoming-session.ts) holds a link or file awaiting review. |
| Domain | [src/domain](../src/domain) contains pure queue, identity, directory, export, handoff, and timer logic. `model.ts` defines session version 1 and snapshot/durable version 3. Queue entries have stable IDs and reference durable singers. Discord IDs remain strings. |
| Persistence and input boundaries | [src/storage](../src/storage) validates and migrates older snapshots, checks cross-references, and commits session and durable data together. Backup envelope version 1 wraps the snapshot. Session snapshot version 1 has its own validator and limits. The IndexedDB transaction compares revisions before writing. Publish mutations to UI state after commit and keep failures visible. |
| Clipboard | [src/clipboard.ts](../src/clipboard.ts) runs the commit-before-copy sequence. If copying fails after a commit, retry uses the exact committed announcement without another rotation. |

Use the existing stable-ID and identity conflict rules, keep domain operations independent of browser APIs, and put schema validation at input boundaries. Add regression tests beside the affected domain or storage module. Keep private singer data local and follow the Discord boundaries in [AGENTS.md](../AGENTS.md).

When a later phase adds songs, casting, history, or custom catalog entries to shared sessions, introduce a new session snapshot version and keep reading version 1. Other fragment payloads, such as a wheel configuration, need their own fragment kind and validator.

## Verification baseline

Use Node.js 22.12+ and npm 10+. Phase 3.5 was verified on Windows with Node 26.9.0 and npm 11.19.1. Use the [README commands](../README.md#local-development) for install, development, lint, strict type-check, tests, and build. There are **154 tests across eight files**, with lint, type-check, and production build passing. The approved Phase 3 baseline was 84 tests across six files at commit `cb30b54`. Vitest uses `fake-indexeddb` for storage integration tests. A native IndexedDB smoke check is available at `/tests/manual/indexed-db.html` on the Vite dev server.

[Phase 3.5 browser verification](phase-3.5.md#verification) covered handoffs between independent origins, cancellation, stale-tab rejection, and the file fallback, and records which steps were scripted or stubbed. Phase 3 browser verification covered matching the preview to the clipboard, committed rotation, stale-write rejection, copy-only retry, template reload, and timer catch-up with simulated delayed callbacks.

Outstanding checks, including the background-tab run, speaker check, manual Discord tests, real-browser handoff checks, and original external song-wheel URL, are tracked in [backlog.md](backlog.md). Plain username labels remain the default and ID markup remains experimental.

## Next assignment

Phase 4 waits for the structural UI/UX specification being prepared in the Rhapsode Design Lab. That specification must be introduced before dashboard implementation begins. Do not start Phase 4 before then.

The approved baseline is the local checkpoint `feat: add session links and files for manager handoffs (Phase 3.5)`. Pushing and deploying need the owner's authorization. An [optional GitHub Pages preview](backlog.md#deployment) may follow Phase 4, and the same backlog section records an open question about the formal release milestone.
