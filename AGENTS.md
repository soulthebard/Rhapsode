# AGENTS.md

These are the canonical development instructions for the entire Rhapsode repository. Start with [the handoff](docs/handoff.md) for current status and the next assignment.

## Product contract

- Treat `docs/requirements.md` as the approved product baseline.
- Treat `docs/ui-ux.md` (design Handoff 01) as the approved design reference for identity, layout, interaction, and accessibility. `docs/handoff-01.1.md` supplements it and supersedes it only where it says so. Later approved supplements, such as the Holding allocation decision, are listed under Design handoffs in `docs/requirements.md`. Established functional contracts stay authoritative for behavior; record how any conflict is reconciled, and do not redesign independently.
- Use `docs/roadmap.md` for sequencing and scope, and the phase decision records for established behavior. Treat proposals in `docs/technical-plan.md` as provisional unless the project owner approves them.
- When a request conflicts with an approved requirement, stop and surface the conflict rather than silently changing behavior.
- Keep the application manager-facing, local-first, lightweight, and optimized for a half-monitor desktop layout.
- Preserve manager discretion. Never create automatic timer penalties or irreversible queue actions without an explicit approved requirement.

## Discord safety boundary

- Never use a self-bot, normal-user token, unofficial Discord API, Discord client scraping, or automated client control.
- Never place a bot token, OAuth client secret, access token, refresh token, or other credential in frontend code, tests, fixtures, browser storage, backups, logs, or repository files.
- Do not claim that plain `@username` text pings a user.
- Treat clipboard-to-composer mention behavior as client-dependent until the manual matrix in `docs/discord-feasibility.md` has been recorded.
- Manual username and optional ID entry must remain supported even if an official integration is added later.

## Architecture and state rules

- Keep queue, identity, casting, filtering, and export transformations in pure TypeScript domain functions.
- Keep React components focused on rendering and user interaction; do not hide domain transitions in event handlers.
- Separate session-scoped data from durable directory, catalog, template, and settings data.
- Use stable internal IDs and references. Do not use a mutable username or array position as the persistent primary key.
- Treat a Discord user ID as authoritative when present. Never invent, truncate, coerce to `number`, or compare Discord snowflakes numerically; store them as strings.
- Version every persisted schema and backup format. Validate restore data before modifying existing state.
- Base active countdowns on timestamps/deadlines so background-tab throttling cannot create drift.
- Make compound actions such as Advance & Copy explicit and test their ordering and failure behavior.

## Dependency policy

- Add a dependency only when it materially reduces implementation or accessibility risk for an approved requirement.
- Before adding one, record what requirement it serves, why the platform or existing stack is insufficient, bundle/runtime implications, and the maintenance signal checked.
- Prefer browser APIs and small focused packages over general frameworks.
- Do not add a component library, router, CSS-in-JS runtime, date library, backend, authentication system, analytics, or remote database without an approved need.
- Use one package manager and commit exactly one lockfile.

## TypeScript and React conventions

- Enable strict TypeScript. Avoid `any`; prefer `unknown` plus validation at I/O boundaries.
- Use discriminated unions for domain operations and exhaustive checks where practical.
- Keep functions small, names domain-specific, and exports intentional. Avoid speculative abstraction and generic `utils` dumping grounds.
- Prefer semantic HTML and native controls. Every icon-only control needs an accessible name; every drag action needs a keyboard/button alternative.
- Do not communicate queue state, saga, readiness, or errors using color alone.
- Respect `prefers-reduced-motion`, especially in the wheel.

## Testing expectations

- Test domain state transitions before or alongside their UI.
- Cover empty, boundary, duplicate, and identity-collision cases.
- Use deterministic time and randomness seams; do not make correctness tests depend on real delays or nondeterministic wheel outcomes.
- Add persistence migration and backup round-trip fixtures when schemas change.
- Use end-to-end tests for a few critical manager workflows, not as a substitute for domain tests.
- Manual Discord client tests remain manual and must record client/platform/date; Playwright does not prove Discord composer behavior.

## UX and copy

- Optimize common live-session actions for clarity and few clicks while keeping dangerous actions confirmable or undoable.
- Use Discord usernames as the primary visible identity. Nicknames are secondary context only.
- Show exact export text before copying and distinguish plain username labels from experimental ID markup until the manual Discord test is recorded.
- Report clipboard, audio, storage, import, and fullscreen failures in the UI without corrupting state.

## Repository workflow

- Work phase by phase. Do not implement later roadmap systems unless explicitly requested.
- Keep changes scoped and preserve unrelated user work in a dirty worktree.
- Check Git status before editing. Commit, push, or publish only when the project owner explicitly authorizes the action.
- Update relevant documentation whenever an approved decision changes.
- Before handing off code, run the checks in `README.md` and report any that could not be run. Preserve the approved Phase 3 regression coverage.
- Do not commit generated build output, secrets, personal backups, or local browser data.
