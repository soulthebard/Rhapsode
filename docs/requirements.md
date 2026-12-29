# Rhapsode approved requirements

Approved product baseline from the initial specification and subsequent product decisions.

This document records product requirements. It does not approve a particular component structure, storage schema, package, or Discord integration. Proposed implementation decisions belong in [technical-plan.md](technical-plan.md).

## Product boundary

Rhapsode is a lightweight, local-first web application for singing VC queue managers in the EPIC/ILIUM Discord community. Its purpose is to remove ambiguity when Discord users have identical server nicknames and to streamline queue management, character casting, song selection, and Discord-formatted queue announcements.

The queue application is manager-facing. Participants interact with the singing session through Discord and may use the standalone public song wheel.

## Development principles

- Prioritize operational efficiency and minimal clicks.
- Keep the application lightweight and straightforward.
- Use Discord usernames rather than server nicknames as primary visible identifiers.
- Do not introduce unnecessary backend infrastructure.
- Preserve manager discretion over queue operations.
- Never use self-bots, personal Discord tokens, unauthorized scraping, or unofficial Discord APIs.
- Distinguish approved requirements from proposed implementation details.
- Build incrementally and test each major subsystem.

## 1. Singing queue

- Support one active singing session per application instance.
- Show the current singer, next singer, active queue, and holding list.
- After performing, cycle the current singer to the bottom automatically. A completed group song also moves the other singers cast in it, unless the manager chooses otherwise ([section 7](#7-character-casting)).
- Add new singers at the bottom.
- Allow manual queue reordering.
- Allow manual and bulk username entry.
- Prevent duplicates.
- Allow any singer to be removed at any time.
- Allow usernames to be corrected without losing queue position.
- Allow queue operations to be undone.

### Singer input

The Add Singer interface accepts:

- Individual usernames.
- Comma-separated entries.
- Newline-separated entries.
- Mixed comma and newline separators.
- Usernames with or without an `@` prefix.
- Raw Discord user IDs.
- Discord ID-based mention markup.
- Mixed usernames and IDs.

Singer input follows these rules:

- Resolve known identities against the persistent singer directory, prioritizing exact Discord IDs.
- Recognize likely Discord snowflake IDs and prioritize exact directory matches. Do not silently create a numeric username from an unmatched probable Discord ID.
- Where input is ambiguous, let the manager explicitly interpret it as either a username or a Discord ID.
- Require the manager to associate a username with an unknown ID until an authorized automatic lookup mechanism becomes available.
- Preserve input order among entries resolved and added in the same operation. When unresolved entries are resolved and added later, append them to the bottom of the current queue without retroactively inserting them at their original positions. Manual reordering remains available.
- Support quoted entries where necessary to preserve literal commas, such as in a legacy handle. Prefer exact known aliases where interpretation is unambiguous, and surface ambiguous input for manager correction. Do not significantly complicate ordinary bulk entry to accommodate uncommon legacy handles.
- Detect duplicates across all session states.
- Give actionable feedback for unresolved or invalid entries.
- Allow valid entries to be added without discarding unresolved input.
- Make each completed bulk addition a single undoable operation.
- Preserve the efficiency of ordinary single-singer entry.

## 2. Skip, Hold, and Boot

- Skip moves a singer to the bottom of the active queue. The current singer's Skip control also offers Hold and Boot as destinations, as [Handoff 01](ui-ux.md#46-advance-skip-hold-boot-and-undo) specifies.
- Hold moves a singer into a separate holding list.
- Boot removes a singer from the active session, not the persistent directory.
- The manager determines where a returning held singer is placed.
- Support drag-and-drop placement and convenient positioning shortcuts.

### Clear Queue

Added in Phase 6.1. Session options offers **Clear queue…**, which removes every singer from the active session's rotation in one operation.

- It removes Now Playing, the waiting queue and Holding together, clears the current performance and its cast (the song, the group cast and any performance-specific roles), and stops and resets the readiness timer.
- It is one domain operation and one atomic save, not a series of single removals. It follows the same revision and stale-tab protection as every other save, and a failed save leaves the displayed queue and the saved data as they were.
- It is one Undo step, subject to the established restoration rules (for example, a singer deleted from the directory afterwards is not brought back). Undo history is in memory only, as for other queue changes, so Undo is available until the page is reloaded or closed. The confirmation says so.
- It requires explicit confirmation, in the existing destructive-action style. The confirmation shows how many singers are affected (and how many are Now Playing, waiting and on hold) and states that the singer directory, with its aliases and Discord IDs, the completed-song history, templates, catalog and settings stay saved.
- It is listed but unavailable, and says why, when nobody is queued.
- It preserves the entire persistent singer directory, the session itself, the completed-song history, the song and musical catalogs, the Discord export templates and the application preferences. It is **not** New Session, which also clears the completed-song history and Undo history, and it does not delete or edit directory records.
- The dashboard wheel belongs to the turn and its results are never saved, so Clear Queue, which ends the turn, starts its song order and results over exactly as any change of Now Playing does (decided 2026-12-02; the wheel's temporary state is not preserved) (see [section 9](#9-randomized-song-wheel)). Nothing of the wheel is stored for Undo to restore.
- The Discord export preview reflects the committed result at once.

## 3. Readiness timer

- Associate the timer with the current singer (Now Playing), not Next in Line.
- Keep it inactive by default and activate it manually.
- Count down from two minutes by default.
- Allow the duration to be configured.
- Provide pause, stop, and reset controls.
- Provide visual and audible expiration indicators.
- Apply no automatic penalty when it expires.
- Deactivate it on Skip, Hold, Boot, Advance, and Clear Queue.
- Keep the countdown accurate while the browser tab is inactive.

## 4. Persistent singer directory

- Retain previously encountered singers automatically.
- Provide username autocomplete.
- Use the Discord username as the primary visible identifier.
- Store an optional Discord user ID.
- Store zero or more aliases and one preferred name (an alias, or the username). There is no separate nickname field. Aliases keep their capitalization and are all searchable. A nickname saved by an earlier build is read as an alias.
- Allow a singer to be registered in the directory without joining the queue (Add singer in the Singers section), using the same identity and duplicate rules.
- Allow directory entries to be edited, merged, and deleted.
- Treat Discord user IDs as authoritative account identifiers when available.
- Keep directory data private and local to each manager.

## 5. Discord export

Provide three prominent controls:

- Advance
- Copy
- Advance & Copy

Advance & Copy rotates the queue and copies the resulting queue in one action.

- Support editable, persistent Markdown export templates.
- Ping the current and next singers by default.
- List waiting and held singers by their preferred name, as capitalized, when one is chosen, and by username otherwise (Phase 9.1, 2026-12-03; this supersedes listing by username). A preferred name never mentions anyone, formats the message or ends a code block. Now Playing, Next in Line and `{{cast_mentions}}` keep the ID-first mention ([record](phase-9.1.md#4-preferred-names-in-the-announcement)).
- Link to the standalone Rhapsode wheel matching the selected musical or configured song selection. The Rhapsode wheel, <https://soulthebard.github.io/Rhapsode/wheel/>, is the default link (owner authorization, 2026-12-02). The link has three named states: the Rhapsode wheel (nothing saved), a custom address (kept exactly, such as an external wheel), and no link, which the manager can choose without editing a template. The owner's former GiraWheel address is read as the default, matched exactly; every other address is kept. See [wheel link replacement](#wheel-link-replacement) and the [refinement record](post-deployment-refinements.md#14-rhapsodes-wheel-is-the-default-for-wheel_link-with-three-named-states).
- Do not assume that a plain `@username` string creates a functional Discord mention.
- Investigate actual Discord mention behavior before finalizing the exporter.

Initial export format:

````markdown
# Now Playing: @current_singer
## Next in line: @next_singer
- queued_singer_1
- queued_singer_2

hold:
```
- held_singer_1
```
# HOW TO QUEUE
### React with 🎤 to join queue! You will see your name the next time the queue is posted. *(PINGING BY DEFAULT)*
### React with 🚪 to be removed!
### React with ⏸️ to be put on hold!
### React with ▶️ to be taken off hold!
-# [Open the song wheel for this selection.](<WHEEL_URL>)
````

The reaction instructions use literal Unicode emoji that every server can use without Nitro: 🎤 joins, 🚪 removes, ⏸️ puts on hold, ▶️ takes off hold. This is wording only; Rhapsode does not read or react to Discord reactions. The bundled default is never copied into saved data, so customized and imported templates are untouched, and the template editor's "Default queue format" and its reset follow the current wording.

## 6. Performance management

Song selection is optional. Support three performance modes:

- Unspecified
- Solo
- Group

Solo means the current singer performs all parts. Group enables character casting.

## 7. Character casting

- Populate available characters from the selected song.
- Allow multiple characters to be assigned to one singer.
- Offer the current singer's parts first (version 0.1.2, [record](maintenance-0.1.2.md#the-current-singers-parts)): the casting dialog opens with one checkbox for each role of this performance, any number of which may be checked, without searching for the singer. It is optional, assigns nothing by itself, and edits the same cast as the role list below, which keeps everything it could do before.
- Allow characters to remain unassigned.
- Allow guest performers who are not currently queued.
- Support custom characters, both permanent ones added in the catalog editor and roles added for a single performance, which are cleared with the cast and never change the catalog.
- Edit a singer from the queue: the Discord username, the Discord ID, and aliases, one of which is the preferred name the dashboard shows beside the username. The choice changes how the announcement lists waiting and held singers and the cast ([section 5](#5-discord-export)), and never mentions, queue position, scheduled removal or casting.
- Allow a singer to be marked "Remove after turn": a compact indicator, cancellable at any time, kept through reordering, Holding, refresh, backup and sharing, and confirmed with Remove & Advance, Keep & Advance or Cancel when their turn is completed. Scheduled removal never deletes a directory record, and Skip and Hold do not trigger it.
- Advance with one singer and a selected song completes the song and keeps the singer.
- Copy casting assignments independently.
- Optionally include casting in queue exports.
- Group performance rotation (Phase 9.1, 2026-12-03, [record](phase-9.1.md)). This supersedes cycling only the singer whose turn it is, which remains a choice. Settings offers:
  - **Rotate all participating singers**, the default for new and existing installations: completing a group song moves the current singer and every waiting singer in the saved cast to the end, participants in the order they stood and everyone else in theirs. If everyone waiting is in the cast, the first of them becomes Now Playing and the current singer goes last.
  - **Rotate only the current singer**: the other cast singers keep their places.
- Rotation happens only when Advance or Advance & Copy completes a group performance, as one atomic and undoable change. Solo songs and turns without a song move only the current singer. Skip, Hold, Boot, song changes and cast cancellation rotate nobody. Cast singers who are not queued are never added to the queue.
- A held cast singer stays on hold, and Return then selects the end of the queue by default whatever the Holding preference, until they return. Every other placement stays available.
- A waiting cast singer marked Remove after turn moves with the others and keeps the mark.
- The saved cast is the record of who sang. The manager corrects it before advancing, or uses Undo.

## 8. Song catalog

- Include built-in song catalogs. EPIC: The Musical ships first, with an unofficial, provisional Cut Song Saga that never alters the official track order. ILIUM follows when its catalog is approved.
- Organize data by musical, section, song, and character. A section is whatever a musical groups its songs into: acts, sagas, or a manager's own grouping. The interface says Section and shows each section's own name, such as EPIC's named sagas or the Cut Song Saga. Stored records and IDs keep their existing names, so terminology needs no migration.
- Make the catalog editable.
- Support custom songs and additional musicals.
- Keep catalog data independent from application logic.
- Track performed songs only for the active session.
- **Reset performance counts** (version 0.1.2, [record](maintenance-0.1.2.md)) sets the songs-performed count of the active session back to zero, after a confirmation. It is one atomic, undoable change. The queue, Holding, the selected song and cast, the directory, catalog, templates and settings are unchanged. The completed songs are set aside and not deleted. Later completions count from zero, and the wheel's skip of performed songs uses the same count. Clear Queue does not reset it.

## 9. Randomized song wheel

Provide an animated spinning wheel in the dashboard and a standalone public Rhapsode wheel that replaces GiraWheel. Both views must use the same wheel component, selection logic, and song catalog. The public wheel must operate independently of the manager workspace, without accessing, exposing, or changing the queue or private session data.

- Animate rotation with gradual deceleration, except where reduced-motion mode simplifies it.
- Use a fixed duration of exactly 3,000 milliseconds for every spin, including in reduced-motion mode, and present the result immediately when it ends.
- In reduced-motion mode, simplify or eliminate substantial rotational movement while keeping the three-second selection interval and immediate result presentation. The exact presentation can be refined in the Design Lab before Phase 6.
- Show a visible selection pointer.
- Color-code song slices by section.
- Let users shuffle the physical order of wheel entries and restore the original order.
- Filter by musical, section, and character.
- Optionally exclude performed songs (version 0.1.2 made this three choices): **Off**, the default; **Entire session**, every song performed and still counted this session; or **Recent performances**, the songs of the last N counted performances, with N from 1 to 999 set by the manager. N counts performances, not different songs. The choice is saved with the manager's settings and applies to every turn until changed. A song outside the window returns by itself unless something else excludes it. No exclusion is lifted to fill an empty wheel, and choosing a song by hand is never restricted. The public wheel has no session and does not offer it.
- On the dashboard wheel, list what is off the wheel and why, on request (version 0.1.2): performed, unchecked, its whole section or musical unchecked, or unchecked by default because it was added or is unofficial, with every reason that applies. The list comes from the same rules as the wheel and works by keyboard and touch.
- Support inclusion and exclusion of custom songs. A song the manager adds is excluded from the wheel until they include it (version 0.1.2); a bundled song they edit keeps its default. The choice lasts for the turn, like every wheel filter, and choosing a song by hand does not depend on it.
- Support optional sound effects.
- Provide expanded or fullscreen display for screen sharing.
- Require explicit confirmation before assigning the winning song to the current performance.
- Pick 3 selects three distinct eligible songs uniformly at random, without replacement, and none is selected for the performance until the manager commits one. Phase 7.1 presents it as three darts thrown at a stationary wheel (implemented and finally approved), which supersedes the earlier nine-second presentation of three consecutive spins and keeps these selection semantics. See [Phase 7.1](phase-7.1.md).

### Wheel link replacement

- Phase 6 completes the embedded and standalone wheel functionality.
- The temporary GiraWheel link was retained until the corresponding Rhapsode wheel was publicly accessible. The hosted standalone wheel and selection links passed live verification ([Phase 8C](phase-8a.md#16-phase-8b-deployment-and-phase-8c-live-verification-2026-12-02-evening-local-time)), and the owner then authorized the replacement: with no address saved, `{{wheel_link}}` links to the Rhapsode wheel. Any other saved address is kept exactly, and GiraWheel can still be saved on purpose ([record](post-deployment-refinements.md#14-rhapsodes-wheel-is-the-default-for-wheel_link-with-three-named-states)).
- Never replace a functional public wheel link with a localhost or otherwise inaccessible URL.
- The wheel can make a link to the public wheel for the bundled songs it has selected (Phase 6, [record](phase-6.md)). The Discord export uses the saved external URL when there is one, and otherwise the Rhapsode wheel.

## 10. Persistence

- Save the active session automatically.
- Restore state after refresh or reopening.
- Persist the singer directory, catalogs, templates, and settings.
- Support JSON backup and restore.
- Starting a new session clears session-specific data only after confirmation.
- Do not maintain historical session archives or singer analytics.

## 11. Session handoff

- Let a manager copy a link containing a snapshot of the current session so another manager can continue it in their own browser. Provide a session-only JSON export and import fallback.
- Keep handoffs static-hosting compatible, with no backend, accounts, external URL shortener, or live synchronization.
- Share only what session continuity needs: Now Playing, exact active and holding order, relevant usernames and known Discord IDs, creation time, and necessary session metadata. Exclude unrelated directory entries, settings, themes, templates, undo history, and the readiness countdown.
- Explain that anyone with the link can read and import its contents. Treat incoming data as untrusted and limit its size.
- Preview before importing, explain that the active local session will be replaced, and require confirmation. Apply the directory identity rules, preserve unrelated durable data, and commit atomically. An imported readiness timer is inactive.
- Session snapshot version 2 (Phase 5) carries Holding return positions, the selected song and mode, the cast and performance-specific roles, completed songs, and only the custom or edited catalog records the session uses. It excludes settings, including the Holding return preference. Version 1 snapshots still import.
- Session snapshot version 3 (Phase 9.1) adds the mark on held singers who are to return to the end. It is written only when a held singer has that mark, so other sessions stay version 2. The group rotation preference is not shared.
- After a performance count reset, a snapshot carries only the completed songs still counted (version 0.1.2). The format is unchanged.

## 12. Discord template and queue importer

Let managers paste existing Discord queue announcements and import them in one of three modes:

- Import as template.
- Import as active queue.
- Import both template and queue.

The importer meets these requirements:

- Preserve existing Markdown, headings, emojis, decorative elements, instructions, links, and list formatting wherever possible.
- Automatically suggest mappings for the current singer, next singer, active queue, and holding sections.
- Provide manual mapping and correction for unconventional or ambiguous designs. Assisted interpretation with manager correction is the intended behavior, and perfect automatic recognition is not required.
- Convert dynamic content into reusable Rhapsode template variables.
- Preserve repeatable queue-entry formatting. The existing template format may be extended to support customizable repeatable queue and holding-list rows.
- Keep existing saved templates backward compatible. If the stored format changes, provide a validated migration. Never silently discard or rewrite existing template designs.
- Recognize usernames and Discord mention syntax.
- Never silently interpret ambiguous nicknames as verified identities.
- Preview the result before applying it.
- Require confirmation before replacing existing session data or templates.
- Reuse existing parsing, identity-resolution, validation, and atomic persistence mechanisms.
- Preserve unrelated durable data.
- Remain local-first and backend-free, with no external AI service required.
- Treat all imported content as untrusted data.

## UI and UX direction

Create a compact, desktop-first dashboard that works well on half a monitor beside Discord.

### Design handoffs

Terminology supplement (2026-12-01): where the design documents below say saga for a catalog grouping, read section. A saga is one kind of section, and EPIC's section names (Troy Saga and the rest, and the unofficial Cut Song Saga) are unchanged. Unofficial status is shown with the section it belongs to, not in general introductory text.

- Handoff 01 occurs before Phase 4 and establishes the structural UI/UX specification. [Handoff 01.1](handoff-01.1.md), approved on 2026-12-01, supplements it with Phase 4 refinements.
- **Holding allocation supplement**, approved on 2026-12-01. It adds to [Handoff 01.1 section 2.5](handoff-01.1.md#25-queue-heading-and-holding-r-05-r-06): the approximate 35% Holding allocation is a soft maximum.
  - When the waiting list is short, Holding may borrow otherwise unused space without reducing the number of fully visible waiting singers.
  - The waiting list keeps priority when both lists compete for space.
  - At most three held rows ordinarily show at rest, as whole rows where practical, and Holding never takes space for rows it does not have.
  - Scrolling, collapse, and responsive navigation are unchanged.
  - See the [measured result](phase-4.md#holding-allocation-decision).
- **Phase 6 design approval and typography refinement**, 2026-12-02. It supersedes the permanently embedded wheel with a launcher and a modal wheel, makes the desktop dashboard two workspaces, removes the standalone "Next in line" from the desktop Now Playing panel, and replaces the earlier fixed type sizes and the 1440 px maximum width with a fluid scale. Built and recorded in [phase-6.md](phase-6.md), pending review.
- **Discord announcement import design**, approved before Phase 4.1: [discord-announcement-import-design.md](discord-announcement-import-design.md). It supplements Handoff 01, Handoff 01.1, and the Holding supplement for the [importer](#12-discord-template-and-queue-importer), and its acceptance checks I-01 to I-20 are the Phase 4.1 contract. The [Phase 4.1 record](phase-4.1.md) lists their status, and the implementation received formal visual approval on 2026-12-01.
- **Branding supplement: the full lyre**, approved 2026-12-01. It supplements the mark direction in [Handoff 01 section 2.1](ui-ux.md#21-brand-assets), which names two approved refinements of the geometric lyre: the balanced canonical Refinement A and the narrower compact Refinement B. Rhapsode uses **Refinement A** throughout from now on, in place of B.
  - The approved artwork is used as it is, with the canonical path, stroke width, and round caps and joins from Handoff 01. No new mark was drawn.
  - The header keeps its horizontal lockup of emblem and Marcellus wordmark, the existing colors from the theme tokens, and the dashboard navigation. Handoff 01 and its approved wording are unchanged.
  - Only the emblem's box and spacing were adjusted. The drawing is cropped to its own extent so that it fills the same 2 rem box, and the gap to the wordmark is 0.625 rem. The header's height is unchanged at every size measured.
  - Refinement B is retired from the interface. A favicon and application icons, fixed in Laurel and drawn from Refinement A, were produced in Phase 7 Batch C and await review ([record](phase-7.md#9-batch-c-typography-branding-and-iconography)).
  - See the [measured result](branding-supplement.md).
- **Phase 7.1 wheel presentation enhancements**, approved 2026-12-02, implemented and finally approved (closed at a local checkpoint): the Pick 3 dart presentation, its speed and motion preferences, numbered landing markers and the impact sound. The Design Lab's `rhapsode-pick3-lab-v2.html` prototype is the approved visual, motion and sound reference (kept locally, unmodified and Git-ignored, so it is not in the repository). It supersedes the nine-second Pick 3 presentation and keeps the selection semantics. See the [specification](phase-7.1.md).
- **Handoff 02** ([handoff-02.md](handoff-02.md)), approved 2026-12-02, consolidates the Design Lab's decisions for Phases 5 to 7.1: the theme resolution rules, the canonical 26-appearance palette table, palette management, branding, accessibility and the Phase 7.1 specification. Later explicitly approved requirements supersede conflicting earlier ones, and unrelated earlier operational contracts stay in force. It authorizes no push, deployment, GiraWheel retirement or new feature.
- **Handoff 02.1** ([handoff-02.1.md](handoff-02.1.md)), 2026-12-02, records the Design Lab's **final visual approval of Phase 7**, its accepted as-built discrepancies (the committed song title renders in IBM Plex Sans rather than Marcellus, and Crimson Current is used with restraint), four narrow non-blocking refinements, and the release-verification limits. It adds no implementation gate. See [the Phase 7 record](phase-7.md#16-final-approval-handoff-02-and-021-and-the-local-checkpoint).
- **Post-deployment refinements** ([post-deployment-refinements.md](post-deployment-refinements.md)), owner-authorized 2026-12-02 after hands-on use of the release candidate: the result action inside the selected row of both wheels (Choose, and Copy on the public wheel) and of the Song browser, one adaptive Song wheel launcher at the bottom of the Song workspace, results scrolled into view when stacked, the Session menu, Clear queue in the Queue header and Data & storage in Settings. **They supersede Handoff 02's hybrid launcher** (a compact header button while browsing and a larger tile in committed space) and the bottom Confirm and Choose buttons. Nothing else in the design handoffs changes.
- Both coding agents follow approved design decisions and do not independently redesign the application.

### Main dashboard

[Handoff 01](ui-ux.md#3-dashboard-architecture-and-responsive-composition), approved on 2026-12-01, is the structural design. It places the Discord message preview full width above the persistent primary controls. Under [Handoff 01.1](handoff-01.1.md#26-compact-collapsed-and-expanded-preview-r-07-r-08), the preview can be collapsed, and collapses by itself when height is short, while the full announcement stays reachable. With a future performance column, the queue stays on the left and performance and wheel features sit on the right. The regions below list what belongs on each side.

Left region:

- Now Playing
- Readiness timer
- Skip, Hold, Boot
- Next in Line
- Active queue
- Add singer
- Holding list
- Performance and casting controls

Right region:

- Animated song wheel
- Wheel filters

Persistent primary controls:

- Undo
- Advance
- Copy
- Advance & Copy

Secondary interfaces:

- Singer directory
- Song catalog editor
- Settings

### Visual identity

- Application name: Rhapsode.
- Use a modern utility aesthetic with restrained ancient Greek and EPIC/ILIUM influence.
- Provide Adaptive, Fixed, and Neutral theme modes.
- In Adaptive mode, colors follow the selected song's section. EPIC's palettes belong to its named sagas, and a section without a palette uses the chosen fallback.
- In Fixed mode, the manager chooses a permanent theme.
- In Neutral mode, use a simple Discord-inspired appearance. Neutral is always Graphite. A separate Discord-inspired foundation (not Discord's branding) is one of three core foundations with Laurel and Graphite, and does not change Neutral.
- Provide Light, Dark and System appearances (System by default), a header toggle between Light and Dark, thirteen palettes with designed light and dark appearances, and manager-made palettes that can be assigned to sections. The song wheel's fullscreen has its own intensity (Immersive by default), and the public wheel has its own device-local appearance and palette. See [Phase 7](phase-7.md).
- Maintain consistent typography, spacing, control placement, and readability across themes.
- Avoid excessive ornamentation, generic SaaS styling, and unnecessary visual clutter.

## Discord integration constraints

- Determine whether copied Discord mention syntax reliably becomes an actual mention when pasted into the Discord composer. A first manual result was reported on 2026-12-01, and the [feasibility note](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01) records what it does and does not show.
- Determine whether an authorized mechanism can retrieve a username from a user ID without requiring server-wide bot installation.
- Treat an official user-installed Discord application as an optional future extension, not a standalone-app requirement.
- Never embed authentication secrets in the frontend.
- Always support manual username and user-ID entry.

## Explicitly out of scope

- Participant-facing dashboards
- Multiple simultaneous VC workspaces
- Shared real-time sessions
- Mandatory accounts or authentication
- Historical performance archives
- Singer statistics
- Audio streaming or voice processing
- Unauthorized Discord automation
