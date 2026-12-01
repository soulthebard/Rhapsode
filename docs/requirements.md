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
- After performing, cycle the current singer to the bottom automatically.
- Add new singers at the bottom.
- Allow manual queue reordering.
- Allow manual and bulk username entry.
- Prevent duplicates.
- Allow any singer to be removed at any time.
- Allow usernames to be corrected without losing queue position.
- Allow queue operations to be undone.

## 2. Skip, Hold, and Boot

- Skip moves a singer to the bottom of the active queue.
- Hold moves a singer into a separate holding list.
- Boot removes a singer from the active session, not the persistent directory.
- The manager determines where a returning held singer is placed.
- Support drag-and-drop placement and convenient positioning shortcuts.

## 3. Readiness timer

- Associate the timer with the current singer (Now Playing), not Next in Line.
- Keep it inactive by default and activate it manually.
- Count down from two minutes by default.
- Allow the duration to be configured.
- Provide pause, stop, and reset controls.
- Provide visual and audible expiration indicators.
- Apply no automatic penalty when it expires.
- Deactivate it on Skip, Hold, Boot, and Advance.
- Keep the countdown accurate while the browser tab is inactive.

## 4. Persistent singer directory

- Retain previously encountered singers automatically.
- Provide username autocomplete.
- Use the Discord username as the primary visible identifier.
- Store an optional Discord user ID.
- Store an optional nickname.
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
- List remaining singers by username.
- Link to the standalone Rhapsode wheel matching the selected musical or configured song selection. Until Phase 6 is complete, keep the existing external GiraWheel link as a temporary fallback.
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
### React with any emoji to join queue! You will see your name the next time the queue is posted. *(PINGING BY DEFAULT)*
### React with :broken_heart: to be removed!
### React with :clown: to be put on hold!
### React with :nail_care: to be taken off hold!
-# [Open the song wheel for this selection.](<WHEEL_URL>)
````

## 6. Performance management

Song selection is optional. Support three performance modes:

- Unspecified
- Solo
- Group

Solo means the current singer performs all parts. Group enables character casting.

## 7. Character casting

- Populate available characters from the selected song.
- Allow multiple characters to be assigned to one singer.
- Allow characters to remain unassigned.
- Allow guest performers who are not currently queued.
- Support custom characters.
- Copy casting assignments independently.
- Optionally include casting in queue exports.
- After a group performance, cycle only the singer whose turn it is. Guest performers keep their queue positions.

## 8. Song catalog

- Include built-in EPIC and ILIUM song catalogs.
- Organize data by musical, saga, song, and character.
- Make the catalog editable.
- Support custom songs and additional musicals.
- Keep catalog data independent from application logic.
- Track performed songs only for the active session.

## 9. Randomized song wheel

Provide an animated spinning wheel in the dashboard and a standalone public Rhapsode wheel that replaces GiraWheel. Both views must use the same wheel component, selection logic, and song catalog. The public wheel must operate independently of the manager workspace, without accessing, exposing, or changing the queue or private session data.

- Animate rotation with gradual deceleration.
- Use a fixed animation duration of exactly 3,000 milliseconds for every spin and present the result immediately when the animation ends.
- Show a visible selection pointer.
- Color-code song slices by saga.
- Let users shuffle the physical order of wheel entries and restore the original order.
- Filter by musical, saga, and character.
- Optionally exclude songs already performed in the current session.
- Support inclusion and exclusion of custom songs.
- Support optional sound effects.
- Provide expanded or fullscreen display for screen sharing.
- Require explicit confirmation before assigning the winning song to the current performance.
- Keep GiraWheel as a temporary export fallback until the standalone Rhapsode wheel takes over in Phase 6.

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
- Later phases extend the snapshot with selected songs, performance modes, casting, performance history, and referenced custom catalog entries.

## UI and UX direction

Create a compact, desktop-first dashboard that works well on half a monitor beside Discord.

### Main dashboard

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
- Discord message preview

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
- In Adaptive mode, colors follow the selected song's saga.
- In Fixed mode, the manager chooses a permanent theme.
- In Neutral mode, use a simple Discord-inspired appearance.
- Maintain consistent typography, spacing, control placement, and readability across themes.
- Avoid excessive ornamentation, generic SaaS styling, and unnecessary visual clutter.

## Discord integration constraints

- Determine whether copied Discord mention syntax reliably becomes an actual mention when pasted into the Discord composer.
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
