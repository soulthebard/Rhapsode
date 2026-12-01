# Technical plan and stack evaluation

Phase 0 approved the core technical foundation and SVG wheel. See [Phase 1 decisions](phase-1.md) for the results of the state and storage spikes. Later-phase implementation choices in this plan remain proposals.

## Recommended architecture

Use a static single-page application with no required backend. Separate four concerns without introducing a framework-heavy architecture:

1. **Domain:** pure TypeScript operations for queue rotation, hold/return, boot, identity matching, casting, and export rendering.
2. **Application state:** a small store that invokes domain operations and records undoable session changes.
3. **Persistence:** a versioned IndexedDB adapter plus explicit JSON import/export validation.
4. **UI:** React components that render state and dispatch manager actions.

A useful proposed session representation is one ordered list of active singer entry IDs: index `0` is Now Playing, index `1` is Next, and the remainder is the visible queue. The holding list is separately ordered. This keeps Advance and Skip deterministic, but it should be validated with UI prototypes before it is treated as settled.

Singer directory records and session queue entries should have separate internal IDs. A session entry references a directory record so editing a username does not alter position. When a Discord user ID exists, it is the identity key. Otherwise, duplicate detection should use a documented normalized username rule and surface potential collisions for manager review rather than silently merging people.

## Proposed stack evaluation

| Item | Decision | Rationale and timing |
| --- | --- | --- |
| React | Adopt | The dashboard has many coordinated interactive regions. React is justified, familiar, and deploys as static assets. Avoid adding a UI component framework. |
| TypeScript | Adopt with strict mode | Queue and persistence invariants benefit from explicit types and discriminated operations. |
| Vite | Adopt | Provides a small React/TypeScript build and integrates directly with Vitest. Configure the GitHub Pages base path only when a remote/deployment target is known. |
| Zustand | Defer | React `useReducer` handles the Phase 1 state flow. Revisit Zustand if later subsystems need independent subscriptions or coordination outside the React tree. |
| IndexedDB | Adopt as platform storage | The Phase 1 spike commits and reloads an atomic snapshot through the native API. Revisit `idb` if later migrations or multi-store transactions justify it. |
| dnd-kit | Adopt when reordering begins | Keyboard-aware sortable primitives save substantial accessibility and pointer-work. Add only `@dnd-kit/core` and `@dnd-kit/sortable` in the queue phase. Always provide button/shortcut alternatives. |
| Lucide icons | Adopt | A consistent, tree-shakeable icon set is cheaper than maintaining many one-off controls. Every icon-only action still needs an accessible name and tooltip. |
| CSS with theme variables | Adopt | Native CSS variables cover Adaptive, Fixed, and Neutral modes without a styling runtime. Use component-level CSS organization and a compact token set. |
| Custom SVG or Canvas wheel | Prefer SVG | SVG offers accessible labels, responsive geometry, and straightforward pointer/rotation animation for catalog-sized slice counts. Use CSS/Web Animations for motion; consider Canvas only if measured performance fails with unusually large catalogs. |
| Vitest | Adopt from Phase 1 | Queue transformations, template rendering, migration, backup validation, filter logic, and winner selection need fast deterministic tests. Use fake timers only for control logic; test elapsed-time calculations directly. |
| Playwright | Adopt after core flows exist | It is justified for persistence across reloads, clipboard behavior within the web app, drag-and-drop alternatives, fullscreen, and GitHub Pages smoke tests. It cannot establish Discord client paste behavior. |
| GitHub Pages | Adopt for deployment | It suits a static local-first application and provides the secure context required by the Clipboard API. No secrets or privileged Discord credentials may be shipped in the bundle. |

### Package manager

The approved package manager is npm. The repository records the dependency graph in `package-lock.json` and supported tool versions in `package.json`.

### Additional dependencies

Phase 4 added the two font packages recorded in its [dependency table](phase-4.md#dependencies). It uses native dialog, popover, and drag-and-drop APIs and its own icons, so dnd-kit and Lucide have not been added.

Add a router if secondary screens need URL navigation. Readiness timing should use timestamps and the browser's monotonic clock where appropriate. Revisit a component testing library when there are UI flows that warrant it.

## State, timer, and undo boundaries

- Persist session state after successful domain operations, with debouncing only if measurements justify it.
- Store an explicit schema version and test each migration.
- Model session data separately from persistent directory/catalog/settings data so New Session cannot erase durable records.
- Keep an in-memory, session-scoped undo stack of queue-operation snapshots or reversible commands. Do not undo clipboard writes, timer ticks, or directory merges by implication.
- When a running timer starts or resumes, record a target expiration timestamp. Derive remaining time from the current time instead of decrementing a counter, so background-tab throttling does not introduce drift.
- Treat audible expiration as best-effort browser behavior. Load/unlock audio after the manager's explicit timer action and retain a visual indicator if audio is blocked.

## Export approach

Use a small explicit template language rather than executing JavaScript or accepting arbitrary HTML. At minimum, it must support current, next, queued, held, optional casting, and the external wheel URL. Preview the exact copied text and warn before copying content that exceeds Discord's current message limit.

Identity formatting policy should be explicit per singer:

- If a verified Discord user ID is available and client testing confirms the paste path, render the tested ID-based mention form for current/next.
- Otherwise render a clearly non-pinging `@username` label and surface that it is plain text.
- Never fabricate a user ID or infer that a matching display name is the same account.

See [discord-feasibility.md](discord-feasibility.md) for the evidence and unresolved client behavior.

## Working decisions for upcoming phases

The project owner set these working decisions on 2026-11-30. The singer input decisions are implemented in [Phase 4](phase-4.md#singer-entry), and the others are not yet implemented. The [requirements](requirements.md) hold the product rules. For unimplemented work, any approach suggested below remains a proposal.

### Singer input (Phase 4)

- **Probable Discord IDs.** An unmatched probable ID never silently becomes a numeric username, and the manager can choose how to read ambiguous input. Phase 4 defines a probable ID as 17–20 digits without a leading zero. The username and ID format checks overlap, so neither classifies input alone. IDs stay strings throughout.
- **Partial additions.** Entries added together keep their relative input order. Entries resolved later join the bottom as a separate undoable addition, so no original-position bookkeeping is needed.
- **Commas.** Historical `Name#1234` aliases can contain commas. Quoting preserves them. Parsing is the pure `parseSingerInput` function in `src/domain/singer-input.ts`, which Phase 4.1 can reuse.

### Importer formatting (Phase 4.1)

- The template format may gain customizable repeatable queue and holding-list rows. Today `{{queue}}` renders fixed `- name` rows with underscores escaped, and `{{held}}` renders `- name` rows, or `(none)`, in a code fence.
- A saved template currently holds only an ID, name, and Markdown, and validation rejects other fields. A new stored field therefore needs a new snapshot version and a validated migration covering saved data and backups. Existing templates should render as they do now, with regression tests. The extension stays within the explicit template language described above.

### Wheel links (Phase 6 onward)

- Phase 6 completes the wheel functionality. The temporary GiraWheel link stays until the corresponding Rhapsode wheel is publicly accessible.
- A link derived from the manager's current page address can point to localhost. Proposal: build exported wheel links from an explicitly configured public wheel address that has been verified, and keep the fallback when none applies. How accessibility is established is to be designed in Phase 6.

### Reduced motion (Phase 6)

- Every spin lasts exactly 3,000 milliseconds. Reduced-motion mode simplifies or eliminates substantial rotation and keeps the same selection interval and immediate result.
- Duration and winner selection should not depend on the visual treatment, so both modes share the same tests. The Design Lab can refine the reduced-motion presentation before Phase 6.

## Security and privacy

- No bot token, user token, OAuth client secret, or other credential may appear in source, build output, IndexedDB, backups, or GitHub Pages configuration.
- Do not call undocumented Discord endpoints or scrape Discord's UI.
- Treat JSON restore as untrusted input: validate schema, sizes, unique IDs, references, and supported versions before replacing data.
- Keep backups readable and versioned, but document that they may contain Discord usernames, IDs, and nicknames.
- Avoid analytics and remote error reporting by default.

## Accessibility and compact-layout baseline

- All operations must work without drag-and-drop.
- Keep visible focus, logical tab order, semantic labels, and adequate contrast across themes.
- Respect reduced-motion preferences. The wheel simplifies or eliminates substantial rotation while every spin keeps its fixed 3,000-millisecond duration and presents the selected result immediately at the end.
- Target a useful half-monitor layout before optimizing for narrow mobile screens.
- Do not encode saga identity only by color.

## Proposed open decisions

Resolve these through discussion or a focused spike before the affected feature is finalized:

- Exact normalization for username-only duplicate detection and how to handle two unknown IDs with the same entered username.
- Undo history size and whether a refresh intentionally clears undo history.
- Default return-from-hold shortcuts in addition to drag placement.
- Behavior when an export exceeds Discord's message length limit.
- Source, review process, spelling, and any attribution requirements for the built-in EPIC and ILIUM catalogs.
- The external full-wheel URL.
- Default saga palettes and the Fixed theme choices.
- Whether an optional Discord user-installed app is valuable enough to justify a separately hosted integration in a future phase.
