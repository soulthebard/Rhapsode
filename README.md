# Rhapsode

Rhapsode is a lightweight, local-first dashboard for singing VC queue managers in the EPIC/ILIUM Discord community. It helps a manager distinguish singers by Discord username, operate one active queue, prepare performances and casting, choose songs, and copy a Discord-formatted queue announcement.

Participants continue to interact through Discord. Rhapsode is a manager-facing utility and does not automate a normal Discord user account.

## Project status

Phases 0–3 are approved. The current build includes the queue dashboard, singer directory, local persistence, JSON backup and restore, Discord Markdown export, and readiness timer. Saved data belongs to the current browser profile and site address. Export a backup before switching browsers or site addresses.

Start with the [development handoff](docs/handoff.md). The next assignment is [Phase 3.5 — Session Portability and Manager Handoffs](docs/roadmap.md#phase-35--session-portability-and-manager-handoffs). The project owner will provide its detailed specification separately.

## Local development

Use Node.js 22.12 or newer and npm 10 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Run the project checks with:

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The production build is written to `dist/`. Use `npm run preview` to serve it locally. The approved Phase 3 baseline is 84 passing tests across six files.

## Project documents

- [Approved requirements](docs/requirements.md)
- [Technical plan and stack evaluation](docs/technical-plan.md)
- [Phase 1 implementation decisions](docs/phase-1.md)
- [Phase 2 implementation and recovery](docs/phase-2.md)
- [Phase 3 export and readiness decisions](docs/phase-3.md)
- [Discord identity and mention feasibility](docs/discord-feasibility.md)
- [Incremental roadmap and acceptance criteria](docs/roadmap.md)
- [Deferred refinements and verification](docs/backlog.md)
- [Repository conventions](AGENTS.md)

## Guiding principles

- Optimize the manager's live workflow for speed, clarity, and few clicks.
- Keep private data local by default.
- Prefer Discord usernames over server nicknames as visible identifiers.
- Preserve manager discretion; timers and helper actions do not impose automatic penalties.
- Do not use self-bots, personal Discord tokens, scraping, or unofficial Discord APIs.
- Keep approved requirements separate from proposed implementation decisions.
- Add dependencies only when they materially simplify a requirement.
