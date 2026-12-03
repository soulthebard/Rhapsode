# Rhapsode

Rhapsode is a lightweight, local-first dashboard for singing VC queue managers in the EPIC/ILIUM Discord community. It helps a manager distinguish singers by Discord username, operate one active queue, prepare performances and casting, choose songs, and copy a Discord-formatted queue announcement.

Participants continue to interact through Discord. Rhapsode is a manager-facing utility and does not automate a normal Discord user account.

## What it is

**To use Rhapsode, read the [user guide](docs/user-guide.md).** It covers the queue, singers, Discord announcements, song selection and casting, the song wheel, session sharing, backup and restore, where your data lives, browser support and how to report a problem.

- **Hosted application:** <https://soulthebard.github.io/Rhapsode/>
- **Public song wheel:** <https://soulthebard.github.io/Rhapsode/wheel/>
- **Public repository and issues:** <https://github.com/soulthebard/Rhapsode>

## Project status

The application is feature-complete for its first public release and is under a feature freeze (Phase 8, release verification and deployment). Phases 0 to 7.1 are approved and closed, and the roadmap's next step is [Phase 8](docs/roadmap.md#phase-8--release-verification-and-official-deployment). The current build has the queue dashboard, singer entry and directory, Discord announcement export and import, the readiness timer, session handoffs, the song catalog with solo and group casting, the song wheel (Spin and Pick 3) and a public wheel page, themes and palettes, and backup and restore. Approval of a design is not a WCAG conformance claim or a statement that every release check is done. [Outstanding checks](docs/backlog.md) and the [Phase 8A readiness report](docs/phase-8a.md) say what is verified and what is not.

The hosted application is an early preview until the formal release. The version deployed there can be older than the main branch, and the [Phase 8A report](docs/phase-8a.md#1-repository-and-remote-status) records which commit is live. It is not version 1.0.

Saved data belongs to one browser profile and one site address, so the hosted address starts empty and data from `localhost` does not appear there. To move it, use **Settings**, then **Export saved backup**, at the old address, and **Restore JSON backup** at the new one. The [user guide](docs/user-guide.md#where-your-data-lives) has the steps. Backups contain Discord usernames and IDs, so keep them private.

Rhapsode is an independent tool. It is not an official EPIC, ILIUM or Discord product, and it does not connect to Discord.

**Deployment.** Pushing to `main` runs [a workflow](.github/workflows/pages.yml) that lints, type-checks, tests, builds with the `/Rhapsode/` base path, and publishes to GitHub Pages. It can also be run by hand from the Actions tab. Pages must be enabled with GitHub Actions as its source. Local development and `npm run build` keep the root path. See the [Phase 4.5 record](docs/phase-4.5.md) and the [Phase 8A report](docs/phase-8a.md) for what was verified and what was not.

Start with the [development handoff](docs/handoff.md).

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

The production build is written to `dist/`. Use `npm run preview` to serve it locally. To build as the hosted site does, run `npm run build -- --base=/Rhapsode/`. The Vitest suite has 1,280 tests across 55 files (one more is a size report that only runs under `npm run bench:links`; the hosted workflow runs it with `--maxWorkers=4`), and 250 browser tests run separately. Several real-time tests are load-sensitive or machine-sensitive and can fail; the [Phase 8A report](docs/phase-8a.md#evidence-record) and the [backlog](docs/backlog.md) record them. `npm run bench:links` reproduces the [session link size measurements](docs/session-link-research.md). Fonts are bundled locally, and their licenses are in [public/licenses](public/licenses).

## Project documents

- [User guide](docs/user-guide.md)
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
- [Phase 5 song catalog and casting](docs/phase-5.md)
- [Phase 6 song wheel](docs/phase-6.md) and [Phase 6.1 Clear Queue](docs/phase-6.1.md)
- [Phase 7.1 Pick 3 darts](docs/phase-7.1.md)
- [Phase 8A release readiness](docs/phase-8a.md)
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
- React, React DOM and Scheduler are bundled in the application under the MIT License. Their notice is in [public/licenses/THIRD-PARTY-NOTICES.txt](public/licenses/THIRD-PARTY-NOTICES.txt), which is published with the app and linked from its Settings screen, beside the two font licenses.
- Every sound is synthesized in the browser by Rhapsode's own code. The tracked repository and the application contain no recorded audio from a third party. The few WAV files in `docs/` are renders of that synthesis.
- Other runtime and development dependencies, listed in [package.json](package.json), keep the licenses they were published under.

## Guiding principles

- Optimize the manager's live workflow for speed, clarity, and few clicks.
- Keep private data local by default.
- Prefer Discord usernames over server nicknames as visible identifiers.
- Preserve manager discretion; timers and helper actions do not impose automatic penalties.
- Do not use self-bots, personal Discord tokens, scraping, or unofficial Discord APIs.
- Keep approved requirements separate from proposed implementation decisions.
- Add a dependency only when it materially reduces complexity, implementation risk, accessibility risk, or maintenance burden for an approved requirement.
