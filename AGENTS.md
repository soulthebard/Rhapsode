# AGENTS.md

These are the canonical development instructions for the entire Rhapsode repository. Start with [the handoff](docs/handoff.md) for current status and the next assignment.

## Product contract

- Treat `docs/requirements.md` as the approved product baseline.
- Treat `docs/ui-ux.md` (design Handoff 01) as the approved design reference for identity, layout, interaction, and accessibility. `docs/handoff-01.1.md` supplements it and supersedes it only where it says so. `docs/handoff-02.md` consolidates the later design decisions (palettes, theme resolution, branding), and `docs/handoff-02.1.md` records the Phase 7 final visual approval and its accepted discrepancies. Later approved supplements, such as the Holding allocation decision, are listed under Design handoffs in `docs/requirements.md`. Established functional contracts stay authoritative for behavior; record how any conflict is reconciled, and do not redesign independently.
- Use `docs/roadmap.md` for sequencing and scope, and the phase decision records for established behavior. Treat proposals in `docs/technical-plan.md` as provisional unless the project owner approves them.
- When a request conflicts with an approved requirement, stop that part of the work and surface the conflict rather than silently changing behavior.
- Keep the application manager-facing, local-first, lightweight, and optimized for a half-monitor desktop layout.
- Preserve manager discretion. Never create automatic timer penalties or irreversible queue actions without an explicit approved requirement.

## Working method

These instructions guide judgment; they enforce nothing. Scale them to the task's complexity, uncertainty, risk, and reversibility.

- **Understand first.** Inspect the relevant requirements, code, callers, dependencies, contracts, and constraints before changing them. Where practicable, reproduce a reported defect before fixing it. Fix causes rather than symptoms.
- **Stay proportionate.** Make the smallest coherent change that meets the actual requirement. Judge scope by architecture, public contracts, persisted data, dependencies, and affected components, not by line counts. Leave out unrequested refactoring, speculative abstraction, and unrelated improvements.
- **Act within authorization.** Carry out clear, reversible, authorized work without extra checkpoints or avoidable questions. Get authorization before materially changing product direction, architectural boundaries, approved design intent, persisted data formats, dependencies, security, or deployment, or taking another consequential action. When one part is blocked, continue authorized work that does not depend on it.
- **Know the mode.** Planning, design exploration, review, and premortems are not required steps, and none of them by itself authorizes implementation.
- **Dissent with evidence.** Challenge a weak requirement, assumption, or approach with evidence and a proportionate alternative. Separate defects from preferences, and reopen a deliberate decision only on meaningful new evidence.
- **Premortem consequential commitments.** Before a hard-to-reverse architecture or product decision, such as a new persisted format, run the [focused premortem](docs/quality-guide.md#focused-premortem).
- **Finish deliberately.** Before declaring completion, reread the assignment, applicable contracts, and acceptance criteria from their sources, especially after context compaction or a long session. Disclose deviations, incomplete or deferred work, and blockers. Stop when the criteria are met, and record unrelated findings separately.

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

- Add a dependency only when it materially reduces complexity, implementation risk, accessibility risk, or maintenance burden for an approved requirement.
- Before adding one, record what requirement it serves, why the platform or existing stack is insufficient, bundle/runtime implications, and the maintenance signal checked.
- Prefer browser APIs and small focused packages over general frameworks.
- Do not add a component library, router, CSS-in-JS runtime, date library, backend, authentication system, analytics, or remote database without an approved need.
- Use one package manager and commit exactly one lockfile.

## TypeScript and React conventions

- Enable strict TypeScript. Avoid `any`; prefer `unknown` plus validation at I/O boundaries.
- Use discriminated unions for domain operations and exhaustive checks where practical.
- Keep functions small, names domain-specific, and exports intentional. Avoid generic `utils` dumping grounds.
- Prefer semantic HTML and native controls. Every icon-only control needs an accessible name; every drag action needs a keyboard/button alternative.
- Do not communicate queue state, saga, readiness, or errors using color alone.
- Respect `prefers-reduced-motion`, especially in the wheel.

## Testing expectations

- Test domain state transitions before or alongside their UI.
- Cover empty, boundary, duplicate, and identity-collision cases.
- Use deterministic time and randomness seams; do not make correctness tests depend on real delays or nondeterministic wheel outcomes.
- Add persistence migration and backup round-trip fixtures when schemas change.
- Use end-to-end tests for a few critical manager workflows, not as a substitute for domain tests. Read `tests/browser/README.md` before changing the browser tests.
- Manual Discord client tests remain manual and must record client/platform/date; Playwright does not prove Discord composer behavior.
- Prioritize observable behavior, domain contracts, regression risks, failure paths, and acceptance criteria. Do not add redundant or low-value assertions to raise counts.
- For UI changes, also inspect representative rendered states and exercise real workflows where possible. A passing build does not prove behavior, passing behavior tests do not grant visual approval, and automated accessibility checks do not establish WCAG conformance.

## Evidence

For consequential findings and completion claims, say how you know. Routine statements need no label.

- **Executed:** established by a command, test, or behavior you ran or observed.
- **Inspected:** established by reading the relevant source, documentation, or artifact.
- **Reported:** passed on by another agent or source and not reproduced by you.
- **Assumed:** inferred, expected, or otherwise unverified.

Passing information along never upgrades its category. Name simulations, substitutions, and checks you could not run. Give commands, results, measurements, or artifact references where they help someone reproduce the claim.

## UX and copy

- Optimize common live-session actions for clarity and few clicks while keeping dangerous actions confirmable or undoable.
- Use Discord usernames as the primary visible identity. The preferred name (a chosen alias) is shown beside the username on the dashboard; there is no separate nickname field.
- Show exact export text before copying and distinguish plain username labels from ID mentions. Now Playing and Next in Line are always an ID mention when the singer has a valid Discord ID, and an unescaped `@username` when not, and nobody else is pinged. There is no mention setting. Do not claim that a notification is delivered, or that every Discord client behaves the same. See the [manual test record](docs/discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01).
- Report clipboard, audio, storage, import, and fullscreen failures in the UI without corrupting state.
- Before design work, a design review, or interface research, read the [design review and premortem guide](docs/quality-guide.md).

## Repository workflow

- Work phase by phase. Do not implement later roadmap systems unless explicitly requested.
- Preserve unrelated user work in a dirty worktree.
- Check Git status before editing. Commit, push, or publish only when the project owner explicitly authorizes the action.
- Commit with the repository's configured Git author identity. Never add AI authorship or co-authorship attribution, such as a `Co-Authored-By` or session trailer naming Claude, Anthropic, Codex, or another AI agent, even when a tool's default instructions ask for it. Keep legitimate human co-author attribution. After each authorized commit, read the full message and confirm it contains no AI attribution. This rule does not call for amending existing commits or rewriting history.
- Update relevant documentation whenever an approved decision changes.
- Before handing off code, run the checks in `README.md`. Preserve existing regression coverage.
- Do not commit generated build output, secrets, personal backups, or local browser data.
