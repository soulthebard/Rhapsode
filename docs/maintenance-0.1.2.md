# Version 0.1.2 maintenance (2026-12-28 to 2026-12-29)

A small release for concerns the owner met in live karaoke sessions after version 0.1.1. **Status: deployed, verified on the hosted application ([stage A](#stage-a-record-deployment-and-hosted-verification)), [checked by the owner on their own data](#owner-verified-continuity-on-real-data) and authorized for release.** Version 0.1.2 (Public Preview) is released from this documentation commit once its own deployment is verified ([stage B](#publication-procedure), [release notes](release-notes-v0.1.2.md)).

**Owner acceptance (2026-12-29).** The owner accepted all items on the first local acceptance checklist: added songs off the wheel, checking them per turn, existing wheel preferences, the count reset with the queue and records untouched, the next performance counting, Undo, and persistence across reloads. The owner then authorized two additions, below ([performed songs](#skipping-performed-songs) and [what is off the wheel](#what-is-off-the-wheel)).

**Final acceptance (2026-12-29, Reported by the owner).** The owner accepted the supplementary checklist and all four functional improvements in the candidate, and authorized a local commit, without pushing, deploying, tagging or publishing. The [judgment calls](#judgment-calls) were reported to the owner with that checklist.

**Acceptance of the casting addition (2026-12-29, Reported by the owner).** The owner accepted [the current singer's parts](#the-current-singers-parts) as implemented, recorded that all five functional improvements are accepted with no further implementation requested, and authorized a local commit and the preparation of stage A, without pushing, deploying, tagging or publishing.

## Added songs and the wheel

**Cause (Inspected).** Wheel eligibility had no saved state. A song was eligible by default unless it sat in a bundled unofficial section, so every song the manager added was on the wheel at once.

**Change.** A song that is not part of the bundled catalog is off by default. A bundled song the manager edited keeps its ID and its default. The rule is one function, `isDefaultEligible` in [wheel.ts](../src/domain/wheel.ts), which Spin, Pick 3 and the filters already share. No data changed. The public wheel holds only the bundled catalog, so it is unaffected. The filters say that added songs start unchecked, once the catalog has one.

**Decided by the owner (2026-12-28).** Wheel choices stay per turn: checking an added song lasts until the turn changes, as every wheel filter does ([Phase 6](phase-6.md)). Songs added before this version also start unchecked, because no choice about them was ever saved.

**Import and restore.** No backup, session file or link carries a wheel choice, so restored and imported songs arrive unchecked. A link to a wheel selection carries bundled songs only.

## Reset performance counts

**Finding (Inspected).** There was one record: the session's `performedSongIds`, the completed songs in order. The only count shown ("N this session" beside **Skip songs already performed** on the dashboard wheel) was the length of that list. There are no per-singer counts, lifetime statistics or other history. A count could not return to zero without deleting the list, unless something new was saved.

**Change (approved by the owner as schema 10, 2026-12-28).** The session gained `earlierPerformedSongIds`. A reset moves the counted songs to the end of it, so nothing is deleted. Everything that used the count keeps using `performedSongIds`: the label, the wheel's skip rule and what is shared. The action is **Queue options (⋯) → Reset performance counts…**, beside Clear queue, with a confirmation and one Undo step that restores only the two lists, so a song or cast chosen after the reset stays.

**Alternatives rejected.** A marker kept in browser storage outside the snapshot would not be in backups and would be wrong after a restore. A marker written into the song list would be a hidden format change that version 0.1.1 would count as a song.

## Skipping performed songs

**Before.** A checkbox, **Skip songs already performed**, off at the start of every turn.

**Change (authorized 2026-12-29).** **Skip performed songs**: Off (default), Entire session, or Recent performances with a number from 1 to 999, 5 until changed. It reads `performedSongIds`, the ordered record that already existed, so there is no second tracking system: a count reset empties it and Undo restores it with nothing else to update. The last N entries are the window, repeats included. The rule is in [wheel.ts](../src/domain/wheel.ts) with the rest of eligibility, so the disc, Spin, Pick 3 and the filters agree.

**Saved.** The choice is `wheelSkip` in the settings, part of schema 10, so backups carry it and no further schema step was needed. Absent means Off, which is what every migrated installation gets. Session files and links never carry settings, so each manager keeps their own choice. The checkboxes and the shuffle remain per turn.

**Public wheel.** It has no session and no record of performances, so it offers neither the rule nor the list. Nothing is shared between the pages to give it one.

## What is off the wheel

A button beside the dashboard wheel's song count, shown when anything is off, opens a popover: how many songs are on the wheel, how many are off because of performances, and each excluded song with every reason that applies. It takes no room until opened. The list is derived by `excludedSongs` from the same conditions as `eligibleSongs`, and a unit test holds that the two always divide the catalog between them.

The wheel has no separate musical or saga selection: those are checkboxes over songs. "Outside the current selection" is therefore shown as *Its whole section is unchecked* or *Its whole musical is unchecked*.

## The current singer's parts

**Request (2026-12-29).** A convenient way to say which characters the current singer performs before casting the others: none, one or several, optional, editable, and changing no casting rule. To be built only if it was a small interface change.

**Finding (Inspected).** The casting dialog holds one draft, a list of singer IDs for each role, and saves it as one cast. Any singer could already take several roles, but only by typing their name in each.

**Change.** The dialog now begins with **Parts for** the singer in Now Playing: one checkbox for each of the song's roles and each role added for this performance. A box is checked when that singer is in that role, and checking or unchecking it adds or removes only them. It is a second view of the same draft, so it follows the role list and the role list follows it. Cancel discards it and Save commits it as before. The change is in [cast-dialog.tsx](../src/cast-dialog.tsx) and its stylesheet. Saved data, formats, casting rules, eligibility, rotation, Holding and Undo are unchanged, and no domain code changed.

**Verification.** A browser test in [performance.e2e.ts](../tests/browser/performance.e2e.ts) covers several boxes by keyboard, agreement in both directions, others sharing a role, a role added for the performance, Cancel, a saved part removed later, rotation and Undo, and another checks the touch target. Two older assertions there now look inside the role list, because a role's name appears twice in the dialog.

## Judgment calls

- The performed-song choice now holds across turns and reloads. The old checkbox lasted one turn. This follows the requirement to save the preference.
- A performance is a completed turn that had a song selected. A turn without one, a Skip or a Hold is not counted, so it does not move the window.
- Deleting a song you added also removes it from the record of performances, so the window then reaches one performance further back.
- The recent number is kept while another choice is selected, so switching back does not lose it.
- **Restore the default songs**, offered on an empty wheel, now appears only when a checkbox was changed, because it cannot help when the performed-song rule is the cause. The wheel says how many songs that rule alone is holding back.
- If the choice cannot be saved, the wheel steps aside so the failure and **Retry save** are visible, and returns afterwards.
- The current singer's parts are a section of the casting dialog, not a separate step: nothing extra to close, and a manager who does not need it scrolls or tabs past.
- When it is shown, the dialog's keyboard focus starts on its first box and no longer on the first role's name field.
- Enter on one of its boxes does nothing, so that it cannot save and copy a cast still being made. Space checks a box.

## Compatibility

| | |
| --- | --- |
| Saved data and backups | **Schema 10, session version 4.** Schemas 1 to 9 migrate with every completed song still counted. Version 0.1.1 cannot open data saved by 0.1.2, with or without a reset |
| Session files and links | Format unchanged (versions 2 and 3, encoding 2). After a reset only the counted songs are shared, so the receiving manager sees the same count and does not receive the earlier ones |
| Settings | One new optional entry, `wheelSkip`. Absent means Off |
| Device preferences, catalog, directory, templates | Unchanged |
| Recovery | **Fix forward.** An older build is never deployed over newer data. Export a schema 9 backup before the update |

## Premortem: schema 10

| Failure | Cheapest check or guard | Accepted |
| --- | --- | --- |
| An older build is served over data already saved as schema 10, and the manager chooses to replace the "unreadable" data | The recovery screen keeps the data and offers a raw export; the [user guide](user-guide.md#if-an-update-ever-misbehaves) says not to reset | Yes, as for schema 9 |
| A stale 0.1.1 tab writes over newer data | The revision check refuses a stale write, and the old tab cannot read schema 10 | Yes |
| A handoff after a reset loses the earlier songs for the receiving manager | They stay in the sender's saved data and backups | Yes. Carrying them would change the link format |

## Backlog status

The version 0.1.1 open items, and one observed here, none implemented or changed:

| Item | Status | Possible inexpensive correction |
| --- | --- | --- |
| Username hint overridden by stylesheet order | Open (Inspected): `.singer-hint` sets `flex: none` over `.singer-hint--username`, so a long username there may not be shortened | Yes: a more specific selector, with a browser check at a narrow width. Unrelated to this release's changes |
| Intermittent palette-toggle and wheel-audio timing tests | Open, cause not established. This candidate's runs are recorded below | Investigate the two tests together; no assertion should be loosened |
| Wheel labels on a phone with many songs | Deferred (`MIN_LABEL_PIXELS` threshold) | Added songs no longer enlarge the default wheel. The bundled 40 are unaffected |
| Settings layout compaction | Deferred until live use shows a need (jump links) | None recommended now |
| Discord announcement with preferred names, verified in Discord | Open, owner-side | A manual check in a private channel; no code |
| `.rhapsode` file extension | Deferred by the owner (2026-12-03) | None |
| A setting changed while another save is still running is dropped without a message | Observed in a browser test on 2026-12-29. Saves are brief, so a manager is unlikely to meet it, and the control shows the saved value. It may also explain the palette-toggle test (not established) | Yes: keep the last change and save it next, or disable settings controls while saving |

## Verification

With the [casting addition](#the-current-singers-parts), 2026-12-29 (Windows, Chromium): lint, strict type-check, unit tests (1,391 passed, 1 skipped), both builds and documentation links clean, and 268 of 268 browser tests in one full run. Its review checklist, apart from how it looks, was walked by script against the built candidate.

Earlier run on the candidate with both additions, before the casting addition:

- Lint and strict type-check clean; unit tests 1,391 passed and 1 skipped; default and GitHub Pages builds succeeded; documentation links had no problems.
- Browser tests: the first full run had **266 passed and 1 failed**, a palette test (*a manager's mid-tone accent keeps readable text on the filled button*). The page at failure showed the **Fixed** choice clicked but not taken, while the palette save before it was still running. The test then passed 20 times out of 20 by itself, and a second full run passed 267 of 267. No assertion was changed for it. It is an existing behaviour, not part of this release ([below](#backlog-status)).
- The first candidate, without the additions, passed 264 of 264 in one full run on 2026-12-28, including the palette-toggle and wheel-audio timing tests that had failed intermittently before. Passing runs do not show that the intermittent failures are gone.

Automated coverage: [wheel.test.ts](../src/domain/wheel.test.ts) (added songs), [performance-counts.test.ts](../src/domain/performance-counts.test.ts) (reset, Undo, migration, backup, file and link), [wheel-skip.test.ts](../src/domain/wheel-skip.test.ts) (the performed-song choices, the list of what is off, the saved setting) and [maintenance-0-1-2.e2e.ts](../tests/browser/maintenance-0-1-2.e2e.ts). Both review checklists were also walked by script against the built candidate, except the device preferences in the first, which this release does not change. The owner accepted both.

## Publication procedure

The staged procedure used for [0.1.1](phase-9.1.md#14-publication-procedure): **deploy and verify first, tag and release afterwards.** Each stage needs the owner's authorization. `package.json` and `package-lock.json` say 0.1.2.

**Recovery is fix forward.** Version 0.1.1 cannot open schema 10 data, and an older build is never deployed over newer data. Data moves to schema 10 at the first change 0.1.2 saves, not when the page is opened.

### Stage A: deploy and verify (authorized and run)

1. **The owner exports a fresh full backup of the schema 9 data from the hosted application** (Settings → Data & storage → Export saved backup) and keeps it. Not during a live session. The owner also notes the "N this session" count shown in the wheel's filters.
2. Before the push, prepare an isolated profile on the hosted v0.1.1 with fictional data: singers with preferred names, a queue, Holding, a saved group cast, completed performances, a song added in the catalog, changed preferences, and an exported backup, session link and session file. It is the "before" of the continuity check. **Prepared 2026-12-29 (Executed):** a new profile on the hosted 0.1.1 (`main-vttdIK6K.js`) restored a fictional schema 9 workspace, saved two preferences, one completed group performance and a new group cast itself, and exported a backup, a session link and a session file. It holds 7 queued and 2 held singers, 4 performed songs and an added song, with no error or request to another origin. The profile and exports are kept in `review.local/v0.1.2/stage-a/`, outside the repository. If 0.1.1 is no longer what is hosted when stage A runs, this step is done.
3. Confirm the working tree is clean and `origin/main` is still `8597ddc`.
4. `git push origin main`: one fast-forward carrying `c3fd388` (the v0.1.1 closing record, documentation only), `f3af914` (the first four improvements) and the commit after it, which adds the current singer's parts, records the acceptance and is the candidate. **This deploys the hosted application.** The workflow runs lint, type-check, unit tests and the build, not the browser tests, on Node 22.
5. Verify:
   - The workflow run succeeds for the pushed commit, and every hosted file matches a local `--base=/Rhapsode/` build of it by SHA-256.
   - The prepared profile opens with nothing rewritten, and the queue reads as before.
   - The first saved change stores snapshot 10 and session 4, with the earlier-performances list empty, every completed song still counted, and the directory, catalog, templates and settings unchanged.
   - The added song is off the wheel and **Skip performed songs** reads Off.
   - The three skip choices, the off-the-wheel list, a count reset and its Undo work, and survive a reload.
   - The current singer's parts can be checked in the casting dialog, saved and removed.
   - The v0.1.1 backup restores, and the v0.1.1 link and file open a review. A new link and file import, and a schema 10 backup restores.
   - With the `v0.1.1` source run locally, the schema 10 backup is refused as unsupported and a 0.1.2 session file opens.
   - No console error and no request to another origin.
6. The owner reloads any open Rhapsode tab and checks their own data against the backup: directory, queue and Holding, templates, catalog, the same "N this session" count, preferences, **Skip performed songs** at Off, added songs unchecked on the wheel, a small saved change that survives a reload, and a fresh schema 10 backup exported.

If something is wrong, fix forward with a new commit and repeat stage A. Nothing is tagged yet. Do not choose a reset on the recovery screen.

### Stage B: tag and release (authorized 2026-12-29)

7. One documentation commit, **R**, on top of the candidate: remove the draft paragraph of the notes (their repository links are already pinned to `v0.1.2`), record what was checked, point the README status at v0.1.2, relabel the notes in the documentation index and include the stage A record. Configured author, no AI attribution, and the full message read back.
8. Before pushing: only Markdown files differ between the candidate and R, and a `--base=/Rhapsode/` build of R matches the verified build file for file.
9. `git push origin main`, **without the tag.** This rebuilds and redeploys.
10. Verify that run: it succeeds for R; all hosted files match the verified build; the stage A profile and a new profile open with no console error or request to another origin. **If any file differs, nothing is tagged** until the difference is examined.
11. Create the annotated tag `v0.1.2` on R and `git push origin v0.1.2`. The tag starts no workflow run.
12. `gh release create v0.1.2 --verify-tag --prerelease --title "Rhapsode v0.1.2 — Public Preview" --notes-file <body>`, the body being the notes from their first paragraph of text.
13. Verify: the tag and `main` name R; R's run is the latest Pages deployment; the release is marked pre-release and its links and the README's resolve.
14. Record the publication locally and **do not push it by itself**. It goes with the next real change.

Between steps 9 and 12 the README on `main` names a release that does not exist yet. No force push, and a published tag is never moved or reused.

## Stage A record: deployment and hosted verification

**Authorized by the owner**, who had exported and kept a fresh schema 9 backup and noted the current session's performance count (**Reported**). The owner's browser storage was not accessed. Every profile below was new and held fictional data. Run on 2026-12-29 from about 01:10 local time (06:10 UTC).

| Step | Result (**Executed**) |
| --- | --- |
| Before the push | Clean tree, `origin/main` at `8597ddc`, no `v0.1.2` tag. The [prepared profile](#stage-a-deploy-and-verify-authorized-and-run) held 0.1.1 data |
| Push | `git push origin main`: `8597ddc..4f1fe5f`, a fast-forward carrying `c3fd388`, `f3af914` and `4f1fe5f`. No tag |
| Workflow | [Run 52462399121](https://github.com/soulthebard/Rhapsode/actions/runs/52462399121), "Deploy Rhapsode", success, every step of build and deploy. The only run for the commit |
| **Verified build** | All **27 files** of a local `--base=/Rhapsode/` build of `4f1fe5f` match the hosted files by SHA-256, among them `main-DO6UW1mF.js`, `main-DW8dZIta.css`, `wheel-CFBYSK_5.js`, `wheel-DN4QBNv5.js` and `wheel-J2r-ym-Z.css`. Digest of the sorted `hash  path` list: `ee50400c13d86d19` |
| Upgrade of the prepared profile | Opening 0.1.2 rewrote nothing over two loads, and the queue, song and cast read as before. The first Advance stored snapshot 10 and session 4, with the earlier-performances list empty, every completed song still counted, and directory, catalog, templates and settings unchanged. One Undo restored the performance |
| Wheel | The added song was off and **Skip performed songs** read Off (40 songs). Entire session 37, last 1 39, last 3 38. The list of 13 songs off the wheel gave reasons, and the choice survived a reload |
| Count reset | The queue was unchanged, one Undo restored the count, a second reset survived a reload, and the next performance counted from zero |
| Current singer's parts | Two parts saved, shown again after a reload, and one removed |
| Backups and sharing | The 0.1.1 backup restored with the same queue, cast, completed songs and durable data, and the 0.1.1 link and file imported. A new link and file imported with the counted songs only, and a schema 10 backup restored with identical data |
| 0.1.1 against 0.1.2 files | With the source of the `v0.1.1` tag, built and run locally: the schema 10 backup is refused as an unsupported schema version and nothing is saved, and a 0.1.2 session file (version 2) and link open and import |
| Public wheel | Opened and spun |
| Errors and requests | No page error, console error or request to another origin |

The first run of the upgrade checks gave 7 of 12. The failures were mistakes in the check script: it expected a username where the control names the singer by preferred name, and it expected different wording for one reason, which left a popover open over the following checks. The profile was restored from a copy taken before 0.1.2 first opened it, and all 12 checks then passed. No application change was made.

**Not verified:** the owner's real data (the owner's check, below), the system clipboard (a stand-in received what was copied), Discord, physical devices, other browsers and screen readers. GitHub Pages caches pages for ten minutes, so a tab opened just before the deployment may need a reload.

## Owner-verified continuity on real data

**Reported by the owner (2026-12-29),** on the hosted 0.1.2 with their own saved data: all eleven hosted real-data verification checks passed, and both the schema 9 and the schema 10 backups are kept. Nothing here was observed by the project.

The owner then authorized stage B: the release documentation commit, the push and its deployment verification, the annotated `v0.1.2` tag and the GitHub pre-release, with the closing record kept local so that it starts no deployment, and every deferred [backlog](backlog.md#version-012-open-items) item left open.
