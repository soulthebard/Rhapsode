# Rhapsode documentation

The [project README](../README.md) is the front door. This is the index to everything behind it. Records are kept as they were written, with the date of each decision, so some describe a state the application has since moved past. The [development handoff](handoff.md) and the [backlog](backlog.md) say where things stand now.

## Using Rhapsode

- [User guide](user-guide.md): the queue, singers, announcements, songs and casting, the song wheel, sharing a session, backups, where data lives, browser support and how to report a problem.

## Requirements and plans

- [Approved requirements](requirements.md): the product baseline.
- [Roadmap and acceptance criteria](roadmap.md): the incremental plan by phase.
- [Technical plan and stack evaluation](technical-plan.md): proposals, provisional until the owner approves them.
- [Discord identity and mention feasibility](discord-feasibility.md): what was and was not established about Discord clients, and the manual test record.
- [Discord announcement import design](discord-announcement-import-design.md).
- [Session link research](session-link-research.md): link sizes and encodings.

## Design

- [UI/UX specification, Handoff 01](ui-ux.md): identity, layout, interaction and accessibility.
- [Handoff 01.1: Phase 4 refinements](handoff-01.1.md).
- [Handoff 02: consolidated design decisions](handoff-02.md): palettes, theme resolution and branding.
- [Handoff 02.1: Phase 7 final visual approval](handoff-02.1.md) and its accepted discrepancies.
- [Phase 7 visual identity and adaptive themes](phase-7.md).
- [Branding supplement: the full lyre](branding-supplement.md).
- [Design review and premortem guide](quality-guide.md): the resources the project applies to design and writing, and how.
- [Phase 6 refinement material](phase-6-refinement/README.md): audio, palette, typography and technical studies.

## Phase records

- [Phase 1 implementation decisions](phase-1.md)
- [Phase 2 implementation and recovery](phase-2.md)
- [Phase 3 export and readiness decisions](phase-3.md)
- [Phase 3.5 session handoff decisions](phase-3.5.md)
- [Phase 4 dashboard decisions and verification](phase-4.md)
- [Phase 4.1 importer decisions and verification](phase-4.1.md)
- [Phase 4.5 early preview deployment](phase-4.5.md)
- [Phase 5 song catalog and casting](phase-5.md)
- [Phase 6 song wheel](phase-6.md) and [Phase 6.1 Clear Queue](phase-6.1.md)
- [Phase 7.1 Pick 3 darts](phase-7.1.md)
- [Phase 8A release readiness](phase-8a.md): the evidence record for the first public release candidate.
- [Post-deployment refinements](post-deployment-refinements.md): the schema 8 changes and their hosted verification.
- [Phase 8E public presentation](phase-8e.md): this README, its pictures, page metadata and the release notes.
- [Phase 9.1 group performance rotation](phase-9.1.md): rotation after group songs, schema 9, preferred names in announcements, and the session link and file handoff findings.
- [Version 0.1.2 maintenance](maintenance-0.1.2.md): added songs and the wheel, the performance count reset and schema 10.

## Status and conventions

- [Development handoff](handoff.md): current status and the next assignment.
- [Deferred refinements and verification](backlog.md): what is open, and what was not checked.
- [Repository conventions](../AGENTS.md): the canonical development instructions.
- [Development guide](development.md): running, testing, building and deploying.
- [Browser regression tests](../tests/browser/README.md).
- [v0.1.0 release notes](release-notes-v0.1.0.md): the text of the release page.
- [v0.1.1 release notes](release-notes-v0.1.1.md): the text of the release page.
- [v0.1.2 release notes](release-notes-v0.1.2.md): the text of the release page.

## Guiding principles

- Optimize the manager's live workflow for speed, clarity, and few clicks.
- Keep private data local by default.
- Prefer Discord usernames over server nicknames as visible identifiers.
- Preserve manager discretion; timers and helper actions do not impose automatic penalties.
- Do not use self-bots, personal Discord tokens, scraping, or unofficial Discord APIs.
- Keep approved requirements separate from proposed implementation decisions.
- Add a dependency only when it materially reduces complexity, implementation risk, accessibility risk, or maintenance burden for an approved requirement.
