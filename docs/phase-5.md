# Phase 5: song catalog and character casting

Implemented 2026-12-01 on top of the approved Phase 4.5 preview. This record covers what was built, the decisions behind it, what was verified and how, and what is still open. After the Design Lab's targeted verification, it was committed as `b2d6c2a`, pushed, and deployed to the early preview (see Deployment).

**Superseded in part (2026-12-03).** Phase 5 rotated only the singer whose turn it was after a group song. [Phase 9.1](phase-9.1.md) makes rotating every participating singer the default and keeps this behavior as a choice. The record below is as written.

## What was built

- **Holding return positions.** Placing a singer on hold records their numerical position (`heldFrom`, counted from Now Playing, so the first waiting singer is 1). A singer held from Now Playing records 1, so they return as Next in Line. Positions are recorded whatever the preference, and survive persistence, backups, sharing and Undo.
- **Return preference (supersedes "Previous position as the universal default").** Settings has a Holding section with End of queue (the factory default), Previous position, and Next in Line. It only chooses which option Return selects first; Front, Bottom and Choose position stay. Previous position restores the numeric position however the queue rotated, joins the end when the queue is shorter, and joins the end when no position was recorded (for example a singer held before this version). The preference is saved in settings, so it is in full backups, and it is not in shared sessions. Existing installations have no value, which reads as End of queue.
- **Song catalog.** `src/catalog/epic.ts` bundles the 40 released EPIC songs in official track order across eight sagas, plus the unofficial Cut Song Saga, exactly as in the approved working catalog. ILIUM is not bundled. Records are normalised (musical, saga, character, song) with stable IDs (`epic:song:full-speed-ahead`, `epic:char:odysseus`). A role has one ID across songs, so songs can be filtered by character later. Saga and track order are data, so the Cut Song Saga sorts last, has no track numbers, and is filtered separately without touching the official order.
- **Catalog editing.** The Songs screen adds custom musicals, sagas and songs (with roles), edits a bundled song's title and roles, restores an edited bundled song, renames custom musicals and sagas, and deletes custom entries. A bundled song stays in its saga so the official order cannot change. Roles are reused by name within a musical.
- **Song selection.** The Song panel beside the queue has a searchable list (title, saga, musical or role), a saga filter and a musical filter that appears once there is more than one musical. Choosing a song selects Solo. Choosing the song that is already selected changes nothing. One operation (`selectSong`) is behind the manual choice, and the future wheel result must call the same one.
- **Group casting.** Group opens a dialog that lists the song's roles, all unassigned the first time. Many-to-many, empty roles, and participants outside the queue are allowed. A new participant follows the same identity rules as adding a singer and joins the directory, never the queue. Save commits the cast, selects Group, closes the dialog and copies the cast announcement. Cancel keeps what was committed. Solo keeps the cast unused, and Group restores it. A new song or the end of the turn clears it.
- **Performance-specific custom roles.** The dialog has Add custom role. These roles take singers like the song's roles, appear in the announcement after the song's roles, are kept when reopening Group, switching to Solo, refreshing, Undo and sharing, and are cleared with the cast. They can be renamed or removed in the dialog and are never written to the catalog. Permanent custom roles are added in the catalog editor. No joke roles are bundled.
- **Cast announcement.** `# Song`, then `**Role:** mention, mention` per role, with `Unassigned` for an empty role. Mentions follow the existing rule (valid ID as `<@id>`, otherwise `@username` unescaped, reserved names without the `@`). Role and song text is escaped. Copy cast is in the Song panel, and the template field `{{cast}}` includes the committed cast in a queue announcement. The field is empty, and a line holding only the field disappears, unless the song is cast as Group. No existing template contains it, so none changes.
- **Performance history.** `performedSongIds` in the session lists songs completed this session, oldest first. Only Advance past a singer who has a song records it. Skipping, holding, booting, reordering someone into Now Playing, returning someone into Now Playing, merging or deleting the current singer clears the song unrecorded. Choosing, casting and clearing never record. There is no archive or statistic.
- **Undo.** A queue change that changes Now Playing remembers the song state it replaced, so undoing an Advance brings back the song, its cast and removes the history entry. Undo does not cover choosing or casting, which have their own controls.
- **Sharing.** Session snapshot version 2 adds return positions, the song and mode, the cast and custom roles (singers by position in the shared lists, with cast-only singers as guests), the history, and only those catalog records the session uses that a receiver cannot have (custom or edited). A receiver never has a record replaced. Version 1 files and links still import. A song that cannot be reconciled with the receiver's catalog blocks the import with a message.
- **Persistence.** Snapshot, durable data and settings are version 6, and the session is version 2. Versions 1 to 5 migrate without loss (see below).

## Changes after the first review

These were requested after the Design Lab and project owner first saw Phase 5.

- **A song finishes with one singer.** Advance with one singer in the queue and a song selected records the song, clears the song, cast and performance-specific roles, keeps the singer, and resets the readiness timer. It is in Undo and works as Advance & Copy. With no song it does nothing, as before. There is no separate control.
- **Stable identities.** Song, saga and role IDs are written out in `src/catalog/epic.ts` and are separate from titles and names, which can be corrected without touching an ID. A custom entry's ID is a generated UUID. Editing a title keeps the song's ID. A role in the song editor is a row that keeps its ID while its name is edited, so singers cast in it stay cast. Renaming a role renames that one role in every song of the musical that uses it, and the editor says so ("Also in N other songs"). A name that another role already has is refused. A test pins every ID, title, track number and role grouping of the approved catalog, so none can change by accident.
- **Custom role editing.** Performance-specific roles are renamed and removed in the casting dialog. A rename keeps the role's ID and singers. Covered by a browser test.
- **Scheduled removal ("Remove after turn").** Current, waiting and held singers can be marked, any number at once, with a compact "Final turn" indicator (text, not colour alone) and a menu action to cancel at any time. The mark does not change order, casting or participation, and survives reordering, Holding, refresh, backup and sharing. Advance or Advance & Copy past a marked current singer asks first: Remove & Advance completes their performance and removes them from the session (the directory is never touched, and one remaining singer leaves an empty queue), Keep & Advance completes it, rotates normally and clears the mark, and Cancel changes nothing. Advance & Copy copies only after the confirmed change is saved, and a failed copy keeps it and offers Retry copy. Skip, Hold and Boot never remove anyone. Marking, cancelling and both confirmed outcomes are Undo steps, and undoing a removal restores the singer, their mark, the song, cast and history. The domain refuses an Advance for a marked singer that carries no decision. The announcement format is unchanged. A merge keeps a mark that either entry had.
- **Nickname on Add singer.** An optional Nickname field sits left of the optional Discord ID on the second row (stacked at narrow widths). It is saved as the new singer's first alias, using the existing alias rules, so autocomplete, bulk entry and casting find the singer at once. The directory still says Aliases, no separate nickname model was added, and the announcement is unchanged. It applies to new singers only: with a saved singer the form says so instead of dropping it.
- **Explicit song commitment.** Browsing, searching and filtering only look. Picking a song marks a candidate, and nothing is committed until Choose song. Cancel and Escape keep the committed song, mode and cast. The selected song cannot be chosen again, and a different one starts as Solo and clears the previous cast, which the picker states beforehand. The confirmation sits beside the search so it stays in view.
- **Stacked layout.** From 640 to 839 px the queue keeps scrolling inside itself and the panel starts collapsed so that the queue keeps nine rows (ten before this phase), while an opened panel is capped at 42% of the height and scrolls inside. Found by measurement, not by the first screenshots (see Design verification).

## Decisions

Premortem of the consequential commitments (new persisted shape, shared format, clearing rules):

| Risk | Decision |
| --- | --- |
| Silently resetting existing installations | Migration is a pure validate-and-convert. Reading never rewrites the record, and the first save writes version 6. No position is invented for a singer already on hold. |
| A catalog that must stay editable but ships data | Only the manager's additions and changes are stored, as replacement records by ID. Bundled data lives in code, so a later correction to it reaches everyone, and "Restore" is deleting the replacement. |
| Dangling references (songs, roles, singers) | Every reference is validated on load and restore against the bundled catalog plus the stored records. Edits and deletes reconcile the current performance. Merge and delete rewrite casts and the remembered song state in Undo. |
| A performance outliving its turn | The song is tied to the current queue entry. Any change of Now Playing clears it, and only Advance records it. This was chosen over keeping it, which would credit a song to someone who did not sing it. |
| Stale cast text after a failed copy | Save and copy is commit first, then copy of the committed data. A clipboard failure leaves the cast saved, says so, and Retry copy writes the same text. |
| A shared session overwriting a receiver's catalog | Records already present are kept, the shared ones are only added, and a result that does not validate is refused. |
| Settings crossing between managers | The return preference is in settings and the handoff carries no settings. A test asserts it. |
| Custom roles leaking into the catalog | They live on the performance. A test asserts the catalog is the same object after casting. |

Other decisions: the song search lives in the Song panel, not a dialog, to keep a song change to one or two actions. The Song panel is a second column from 840 px (65/35, minimum widths 360 and 320 px) and stacks under the queue, collapsible, below that. Selection of Solo and Group is shown by a check, a bar and heavier text as well as colour.

## Migration and compatibility

Verified against a real version 4 record written by the previous production build (not a hand-made fixture): it opens unmodified, shows the same queue, settings, templates and announcement, and the first save writes version 6 whose only differences from the original are the version numbers, the session version, the empty catalog additions, and the removed mention format (see Verification). Unit tests cover version 3 to 5 records, backups, a nested legacy catalog, an unreachable legacy placeholder performance, and tampered version 5 data. Held entries from earlier versions have no position and return to the end.

## Verification

Executed on Windows, Node 26.9.0, 2026-12-01:

- `npm run lint`, `npm run typecheck` (both projects) and `npm run build` pass.
- `npm test`: **640 tests across 27 files** (768 across 29 after the compact link encoding, which is a separate change) (494 across 20 before this phase).
- `npm run test:browser`: **52 tests** (22 before), including five new workflows: Solo and Advance with Undo, a group cast saved and copied in the approved format and kept through Solo and a reload, Cancel, an empty cast, a failed copy with Retry copy, the return preference through a reload and a rotated queue, and a custom catalog song.
- Upgrade check from a real version 4 profile (a script kept outside the repository): the record is read without being rewritten, the queue, timer duration, theme, wheel link, three templates and announcement are unchanged, the first save leaves nothing else different, holding records position 2, a refresh keeps everything, and an earlier held singer still defaults to the end. No console error or outside request.
- Screenshots of the Song panel, picker, Cut Song Saga filter, cast dialog (empty, filled), committed Group, Return popover, Settings, Songs screen, and 900, 700 and 390 px widths were inspected by me. They are for the owner's review and are not an approval.

## Final targeted pass

Requested by the Design Lab after the first verification. Interaction and measurement results are listed apart from screenshot observations.

**Executed (measurements and tests):**

- **The 390 px screenshot.** The sticky queue heading and the "Skip to primary actions" link seen in the middle of the queue were artifacts of a full-page capture taken while the page was scrolled: in real viewport captures at 390 px the skip link is off screen (8, −68) and the sticky heading sits at the top only while the page is scrolled past it, as designed. Reproducing it did find one real defect, which the screenshot did not show: each song option held visually hidden text with no positioned parent, so it sat at the page edge and added about **1,900 px of blank scroll** at the end of the page when no song was selected (page height 3480 px against 1639 px after the fix). Fixed with one rule.
- **Reachability.** Trial clicks (the same checks as a real click, without clicking) succeeded for Advance, Advance & Copy, Copy, Add singer, Skip, Hold, the first Return and the song panel toggle at 700 × 800, 390 × 800 and 390 × 800 touch, in the browsing and Solo states. Primary actions are 40 px high (54 px at 390), and 44 px with touch.
- **Collapsed panel.** The header names the committed song and shows the mode badge (Solo or Group), the toggle is one press and reports `aria-expanded`, and collapsing returns the queue to exactly the height it had before the panel was opened. This was a gap: the collapsed header showed only the mode, so the song title is now shown there. A browser test covers it at 700 px.
- **Capacity with the Phase 4 fixture** (15 waiting and 3 held, Holding open, Laurel), complete waiting / held rows, previous build against this one in the same browser:

| Viewport | Previous | This: browsing, Solo, Group |
| --- | --- | --- |
| 1920 × 1080 | 15 / 3 | 15 / 3 |
| 1280 × 800 | 10 / 2 | 10 / 2 |
| 960 × 900 | 13 / 3 | 13 / 3 |
| 840 × 800 | 10 / 2 | 10 / 2 |
| 839 × 800 | 10 / 0 | 9 / 0 (panel collapsed) |
| 720 × 800 | 10 / 0 | 9 / 0 (panel collapsed) |
| 640 × 600, mouse | 5 / 0 | 5 / 0 |
| 640 × 600, touch | 4 / 0 | 3 / 0 |
| 390 × 844 | 11 / 0 | 11 / 0 |
| 390 × 844, touch | 7 / 0 | 7 / 0 |
| 320 × 640 | 5 / 0 | 5 / 0 |

  Typing in the catalog search changes nothing in the two-column layout. Row heights are 38 px with a mouse and 49 px with touch, primary actions 40 px and 44 px with touch, and row controls 28 px and 44 px with touch, all as before. Panel controls are 44 px with touch. There is no horizontal overflow at any size. The one cost is one row at 839 px down to 640 px with the panel collapsed (the 40 px header), and one at 640 × 600 touch (3, inside the Phase 4 goal of three to four). The Phase 4 record's own table lists 8 / 2 at 1280 × 800 from headless Edge, against 10 / 2 here for the unchanged build, so the comparison above is against the previous build measured in the same browser, not against that table.
- **Warning before a different song.** When the committed song has assigned roles, retained Solo assignments or performance-specific roles, the Choose song area shows a warning (icon and words) naming what would be discarded, before and after a song is picked, and says Cancel keeps everything. It is the existing confirmation, not a new dialog. A song with nothing to discard shows none. Browser tests cover Group, Solo with a retained cast, and a song with no cast, and the saved record is identical after Cancel.
- **Merge and nickname.** Merging two singers keeps a removal mark that either entry had on the entry that remains. A nickname is checked while it is typed, with the alias rule, as well as when Add is pressed.

**Screenshot observations:** the warning reads clearly beside the picked song; the collapsed header at 700 px reads "Song · Love in Paradise · Group" with the toggle at the right. In headless Chromium the clipboard is unavailable, so the screenshots show the copy-failed notice after a cast is saved.

## Deployment

Pushed to `main` on 2026-12-01. The workflow linted, type-checked, ran the 609 unit tests, built with the `/Rhapsode/` base and deployed. On the live site, with the HTTP cache disabled to stand in for a visit after GitHub Pages' ten-minute page cache, the same real version 5 record used above (written by the previously deployed build) passed all eight upgrade checks: unrewritten on load, queue, settings and templates intact, announcement unchanged, a first save that differs only by the version numbers and added catalog, Holding position recorded and kept through a refresh, and no console error or outside request. The 42 browser tests were run against the local build, not the live site. Features other than choosing a song and Holding were not exercised live.

## Production upgrade verification

Two real records written by the production builds, each loaded by this build, with the same eight checks: the record is read without being rewritten; the queue is shown as saved; timer duration, theme, wheel link, templates and the return preference (End of queue) are right; the announcement is what the previous build wrote; the first save writes version 6 and the whole snapshot differs from the original only in the version numbers, the session version and the added catalog; holding records position 2 and a refresh keeps the queue, directory, templates and settings; an earlier held singer without a position still returns to the end; and there is no console error or outside request.

- **Version 4**, written by the old build: 8 of 8 on the first run. A later rerun with a stricter check that compares settings after a refresh differed only by the mention format, which version 5 removed on purpose.
- **Version 5**, written by the currently deployed site (<https://soulthebard.github.io/Rhapsode/>) with three active singers, two held, an imported and a custom template, a wheel link, a 75 second timer and the Neutral theme: **8 of 8**.

The scripts are outside the repository.

## Design verification

Measured in headless Chromium against the previous build, with 14 waiting and 6 held singers. These are interaction and measurement results, separate from the screenshots.

- **At and above 840 px**, the two-column layout shows 10 waiting and 2 held rows at 1280, 1024, 841 and 840 px, the same as before this phase. There is no horizontal overflow at any size from 320 to 1280 px, and no element extends past the viewport.
- **At 839 px and below**, the panel stacks and the layout changes at exactly 840 px (checked at 839, 840 and 841). The first version let the queue grow past the window in the pinned range, so the primary actions needed scrolling. That was a defect, and it is fixed as described above. The queue now scrolls inside itself, and at first load shows 9 waiting rows (10 before), 13 at 600 px (page scrolling, as before), and 10 at 390 px.
- **Collapsed and expanded.** The toggle hides the body (the header stays, with the state badge) and its label and `aria-expanded` change. At 840 px and above there is no toggle and the panel is always open. Opened at 839 px it takes 193 px and the queue shows 5 rows.
- **Reachability.** Advance, Advance & Copy, Add singer, Solo, Group, Edit cast, Copy cast, Change song and Return were reachable and not covered at every size, in the Group state. One automated check at 600 px reported the first Return as covered. A real click on it succeeded on the previous build and on this one, so I treat it as a limit of that check, not a defect.
- **Song commitment.** A browser test drives the picker with a Group cast committed: searching, filtering and arrowing leave the saved record identical, picking and Cancel or Escape leave it identical, the selected song cannot be chosen again, and confirming a different song saves Solo with an empty cast.
- **Screenshot observations** (not measurements): the panel scrolls inside itself when the picker is open in Group, so the first screenshot had the confirmation below the fold. That is why it moved next to the search. In neutral theme the primary buttons read pale, as elsewhere in the app.

## Live-use refinements

Requested after the preview was in use. Not yet committed or deployed.

- **Song panel.** The uncommitted browser holds only a Search songs box, one source button (a musical, or a section within it), the results and Confirm song. The Unspecified badge, the filter selects, the Cancel button and the instructional prose are gone. Explicit commitment is unchanged: browsing, searching and filtering change nothing, and the cast-discard warning still appears before Confirm song when it applies. A committed song shows its title and section with a pencil (Change song) and a close icon (Clear song) beside the title, each with a name, a tooltip and a 44 px touch target. While the browser is open the pencil becomes "Cancel changing song", and Escape cancels too. Edit cast and Copy cast are removed: Group opens the casting dialog every time, also when it is already the mode, Save commits and copies, and saving an unchanged cast copies it again (a failed copy keeps the cast and offers Retry copy as before). The expanded panel shows no mode badge, because the pressed Solo or Group button says it. The collapsed header still names the song and the mode. The check mark on the pressed button is decorative for assistive technology. In the expanded desktop panel (840 px and wider, 600 px and taller) the song results have no fixed maximum height: they fill what is left of the panel between the search row and Confirm song, and are the only part that scrolls. The panel keeps the height the row gives it, so the dashboard does not grow. Narrower or shorter windows keep the 13 rem results.
- **Section terminology.** The interface says Section wherever it said Saga, and shows each section's own name (Troy Saga, Cut Song Saga). A section can be an act, a saga or a manager's own grouping. The EPIC introduction is gone from the catalog screen. A section's unofficial status shows with that section: in the song picker, the section lists, and as a note in the song editor. Stored records and IDs keep their names (`sagas`, `sagaId`), so there is no migration and no change to saved data or session links. The specifications for wheel filtering and adaptive theming now say section ([requirements](requirements.md#8-song-catalog), [roadmap](roadmap.md)).
- **Edit singer.** It replaces Correct username in the Now Playing, waiting and Holding menus. One dialog edits the Discord username, the Discord ID, and the nicknames and aliases (add, rename, remove, with the free-form alias rule), and chooses what the dashboard shows: the username or one of the aliases. A chosen alias is shown with the username beside it in small type, in the same row height, in the queue, Holding, Now Playing, Next in Line, the casting chips and the cast summary. It reuses the directory's edit rules, so identity conflicts, ID checks and alias validation are the same, and the Discord ID change warning is shown inside the dialog. It never changes queue position, a removal mark or a cast assignment. Announcements keep the ID-first mention rule and never use the chosen name. The choice is stored as `displayAlias` on the singer, which must be one of that singer's aliases. It is an optional field of the current version, so no migration is needed, and it is not part of shared sessions. A merge keeps the surviving record's choice while that alias remains. The undoable `correct-username` queue command still exists in the domain but no screen uses it. Edits made here are saved to the directory and are not Undo steps, like other directory edits.

## Alias patch (public preview)

Requested after deployment. Aliases and nicknames now accept free-form names such as "Soul the Bard", "Captain Pancakes", "✨ Athena ✨", "José" and "The Real Odysseus". The change is in one place, `normalizeAlias`: a username and a legacy handle are read exactly as before, so every alias saved earlier is still valid and unchanged, and only text that was refused before can now be accepted. Usernames and Discord IDs keep their strict rules, and a free-form name never becomes a new singer. Matching, autocomplete, the directory search and bulk entry fold typed text the same way (case, runs of spaces, composed accents), so "  JOSÉ  the" finds "José the Bard". Casting reuses the same resolver. An alias shared by two singers stays an ambiguity the manager resolves by choice. Covered by unit tests (including backup round trips, earlier aliases, and refusals) and a browser test that adds the five example names, finds them by autocomplete, adds them in bulk, and casts them.

## Escaping inspection

My edit scripts lost backslashes three times (a timestamp pattern, a Markdown escape pattern and the cast-field pattern). All three were repaired the same session and are covered by tests. I then listed every added line containing a backslash in tracked files, and read every new file for the same, and found no other damage in code. The search found damage in a **committed** document: `docs/phase-3.md` had six stray backslashes before backticks, from an earlier session's edit script. They are removed in the working tree.

## Reported by the assignment, kept for Phase 6

Phase 6 (not built): the wheel offers Pick 1 and Pick 3. Its results are a temporary, selectable history. Selecting a result commits that song through `selectSong`, so Solo is selected and any previous cast is cleared. Leaving the wheel clears its result history, which is separate from `performedSongIds`. The existing wheel requirements otherwise apply, and the character, saga and musical filters can use `filterSongs`.

## Catalog discrepancies

The catalog is used exactly as approved, and nothing was changed to resolve a doubt. I could not verify it against an authoritative source. A web search found partial agreement (Troy, Cyclops, and Ithaca song order match listings I could reach, and the total of 40 matches the approved list), no reliable source for the other sagas, and one low-quality aggregator that names the final tracks differently from the approved list. Treat this as **unverified, not wrong**. The Cut Song Saga is provisional and not exhaustive, and "Man of the House" and "Man of the House (Eurylochus)" are kept as two separate entries as given. Role grouping follows the conventions in the assignment. If a title, order or role is wrong, change `src/catalog/epic.ts`: IDs are derived from titles, so renaming a song changes its ID, and a saved performance or history that used the old one would stop resolving. Prefer adding a new record and keeping the old ID unless the ID itself was wrong.

## Limitations

- A cast participant can be added by username, saved username or alias, or a saved Discord ID. An unsaved Discord ID needs the singer added in Singers first.
- A role rename applies to every song of the musical that uses the role. A bundled role's new name stays when its song is restored. A custom performance role whose name later matches a song role is dropped when the catalog changes.
- A nickname is added only for a new singer. An alias is a Discord username, a legacy Name#1234 handle, or a free-form name of 2 to 32 characters (spaces, accents, other scripts and emoji are fine, runs of spaces become one, and the text is stored in composed Unicode form). Commas, quotes, `@`, `<`, `>`, control characters and invisible or direction-changing marks are refused, so entry lists stay unambiguous. Two aliases that differ only by case or spacing are the same alias.
- Choosing or casting is not covered by Undo, deliberately.
- The cast announcement, mentions and the `{{cast}}` field have not been tried in a real Discord client. The [manual matrix](discord-feasibility.md) still applies.
- Focus after saving a cast moves to the Group button by design, and was not checked with a screen reader. Layout was checked in headless Chromium and emulated touch, not on a physical device or other engines. WCAG conformance is not established.
- The catalog screen is a first, plain editor. It is built from the same components as the rest of the app and has not had visual approval.
- Large casts (more than about 20 roles with many singers) were not exercised.

## Trial observations

For the [trial of the working method](quality-guide.md#trial-in-phases-41-and-5).

- **Requirements missed or preserved.** The approved catalog and the announcement format are tests, not prose. Two mid-phase changes, performance-specific custom roles and the return preference, arrived after the design was settled. The first was absorbed by one field on the performance and a few validators because the performance already had one place that owns casts. The second superseded a decision I had made, and was cheap because positions were already recorded independently of the default.
- **Risks found before implementation.** The premortem table above. The one with the most effect was tying the song to the queue entry, which decided the clearing, recording and Undo rules together.
- **Avoidable rework.** Several of my edit scripts lost backslashes and `$` sequences (a timestamp regular expression, an escape pattern, a cast field pattern). The tests found the timestamp one at once, and I rewrote the others by hand. A narrow-viewport screenshot step also needed to follow a different navigation path. Writing code through string-replacing scripts is a poor fit for regular expressions, and direct edits are safer.
- **Verification quality and reproducibility.** The upgrade check used the previous production build's own record, which is stronger than a fixture. The screenshot and upgrade scripts are outside the repository, so someone else cannot rerun them from it.
- **Unnecessary interruptions.** None. The two added requirements arrived as clarifications, not conflicts.
- **Defects that escaped.** None known in the code I wrote. The first browser run had two failures that were mistakes in my tests (an ID mention I had written as a username, and a reload that leaves Settings). Neither was a product defect.
- **Usability improvements.** Choosing a song and a cast takes few actions, a Group is a saved, copyable announcement, and Return follows a stated preference.
