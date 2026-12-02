# Rhapsode

Rhapsode is a lightweight, local-first dashboard for singing VC queue managers in the EPIC/ILIUM Discord community. It helps a manager distinguish singers by Discord username, operate one active queue, prepare performances and casting, choose songs, and copy a Discord-formatted queue announcement.

Participants continue to interact through Discord. Rhapsode is a manager-facing utility and does not automate a normal Discord user account.

## Project status

Phases 0–4.1 are approved. Phase 4.1 is the Discord announcement importer, described below. Phase 4, the dashboard from [design Handoff 01](docs/ui-ux.md) with the [Handoff 01.1 refinements](docs/handoff-01.1.md), received [formal visual approval](docs/phase-4.md#formal-approval) on 2026-12-01. That approval is not a WCAG conformance claim or a statement of release readiness. An [early preview](#early-preview) is live, and it is not version 1.0. [Outstanding checks](docs/backlog.md) remain. The current build includes the queue dashboard, single and bulk singer entry, singer directory, local persistence, JSON backup and restore, Discord Markdown export, readiness timer, and session handoffs. Saved data belongs to the current browser profile and site address. Export a backup before switching browsers or site addresses.

To hand a session to another manager, use **Share session** in the header, then **Copy session link** or **Export session file**. The recipient reviews the snapshot before it replaces their session. **Session options**, beside Share session, imports a session file. Anyone with the link or file can read the shared usernames and Discord IDs. A link opens at the sender's app address, so send a file if the other manager cannot use that address.

To bring over an announcement you already post in Discord, use **Import Discord announcement…** in Session options, **Import Existing Design** in the template editor, or **Import an existing Discord queue** in an empty queue. Review the mapping and the preview first. Nothing is saved until you apply it, and replacing a session asks for confirmation. See the [Phase 4.1 record](docs/phase-4.1.md), which was formally approved on 2026-12-01.

Start with the [development handoff](docs/handoff.md).

## Early preview

- **Live application:** <https://soulthebard.github.io/Rhapsode/>
- **Public repository:** <https://github.com/soulthebard/Rhapsode>

This is an early preview for trying the app and giving feedback. It is **not version 1.0**, and it is not the official release. It has the queue dashboard, singer entry and directory, Discord announcement export and import, the readiness timer, session handoffs, and backup and restore. The song catalog, casting, Holding return positions and scheduled removal are in the preview, and song wheels are not built yet. Nothing has been tested in Discord itself, so how a copied announcement behaves in the Discord composer is not verified.

Everything stays in your browser. Saved data belongs to one browser profile and one site address, so the live address starts empty, and data from `localhost` does not appear there. To move it, use **Settings**, then **Export saved backup**, at the old address, and **Restore JSON backup** at the new one. The [Phase 4.5 record](docs/phase-4.5.md#moving-data-from-localhost) has the steps and cautions. Backups contain Discord usernames and IDs, so keep them private.

**Deployment.** Pushing to `main` runs [a workflow](.github/workflows/pages.yml) that lints, type-checks, tests, builds with the `/Rhapsode/` base path, and publishes to GitHub Pages. It can also be run by hand from the Actions tab. Pages must be enabled with GitHub Actions as its source. Local development and `npm run build` keep the root path. See the [Phase 4.5 record](docs/phase-4.5.md) for what was verified on the live site and what was not.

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

For changes to app behavior or its screens, also run the [browser regression tests](tests/browser/README.md). Download their browser once, then run them:

```sh
npx playwright install --only-shell chromium
npm run test:browser
```

The production build is written to `dist/`. Use `npm run preview` to serve it locally. The Vitest suite has 810 tests across 32 files (one more is a size report that only runs under `npm run bench:links`), and 87 browser tests run separately. `npm run bench:links` reproduces the [session link size measurements](docs/session-link-research.md). Fonts are bundled locally, and their licenses are in [public/licenses](public/licenses).

## Project documents

- [Approved requirements](docs/requirements.md)
- [Technical plan and stack evaluation](docs/technical-plan.md)
- [Phase 1 implementation decisions](docs/phase-1.md)
- [Phase 2 implementation and recovery](docs/phase-2.md)
- [Phase 3 export and readiness decisions](docs/phase-3.md)
- [Phase 3.5 session handoff decisions](docs/phase-3.5.md)
- [UI/UX specification, Handoff 01](docs/ui-ux.md)
- [Handoff 01.1: Phase 4 refinements](docs/handoff-01.1.md)
- [Handoff 02: consolidated design decisions](docs/handoff-02.md)
- [Handoff 02.1: Phase 7 final visual approval](docs/handoff-02.1.md)
- [Phase 7 visual identity and adaptive themes](docs/phase-7.md)
- [Phase 4 dashboard decisions and verification](docs/phase-4.md)
- [Discord announcement import design](docs/discord-announcement-import-design.md)
- [Phase 4.1 importer decisions and verification](docs/phase-4.1.md)
- [Phase 4.5 early preview deployment](docs/phase-4.5.md)
- [Branding supplement: the full lyre](docs/branding-supplement.md)
- [Discord identity and mention feasibility](docs/discord-feasibility.md)
- [Incremental roadmap and acceptance criteria](docs/roadmap.md)
- [Deferred refinements and verification](docs/backlog.md)
- [Repository conventions](AGENTS.md)
- [Design review and premortem guide](docs/quality-guide.md)
- [Browser regression tests](tests/browser/README.md)

## License

Rhapsode's own source code and documentation are released under the [BSD Zero Clause License (0BSD)](LICENSE), Copyright (c) 2026 soulthebard. It permits use, copying, modification, and distribution, with or without fee, and with no attribution requirement.

The license covers only the original work in this repository. It does not grant any right to third-party intellectual property, including the names, characters, music, lyrics, artwork, and other material of EPIC, ILIUM, or any other work or community that Rhapsode is used alongside. Rhapsode is an independent tool and is not affiliated with or endorsed by their owners.

Third-party components keep their own licenses and notices, and 0BSD does not replace them:

- The IBM Plex Sans and Marcellus fonts are bundled locally under the SIL Open Font License 1.1. Their copyright notices and license text are in [public/licenses](public/licenses), are published with the app, and are linked from its Settings screen. Keep them with any copy of the font files.
- Runtime and development dependencies, listed in [package.json](package.json), keep the licenses they were published under.

## Guiding principles

- Optimize the manager's live workflow for speed, clarity, and few clicks.
- Keep private data local by default.
- Prefer Discord usernames over server nicknames as visible identifiers.
- Preserve manager discretion; timers and helper actions do not impose automatic penalties.
- Do not use self-bots, personal Discord tokens, scraping, or unofficial Discord APIs.
- Keep approved requirements separate from proposed implementation decisions.
- Add a dependency only when it materially reduces complexity, implementation risk, accessibility risk, or maintenance burden for an approved requirement.
