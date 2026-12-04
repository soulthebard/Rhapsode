# Phase 9.1: group performance rotation correction

**Status (2026-12-03): Phase 9.1 is formally accepted by the owner ([section 13](#13-owner-acceptance-2026-12-03)), and the v0.1.1 candidate is committed locally on top of `7de75ea`. It is not pushed, deployed, tagged or released.** The assignment is a targeted functional correction, with additions made during it: preferred names in the announcement, a layout defect in the import reviews, and the investigation of a session link that failed to open. The owner then **provisionally accepted** the implementation and its reported verification, **accepted all three judgment calls** (the `@` left out before a preferred name, the current singer rotating when not cast, and the held singer's recorded position kept as a manual choice), approved the clearer message for an altered link, and deferred a `.rhapsode` extension.

Evidence labels follow [AGENTS.md](../AGENTS.md#evidence): **Executed**, **Inspected**, **Reported**, **Assumed**.

## 1. Why

**Reported by the owner.** The EPIC/ILIUM Karaoke VC rules include, as part of Rule 2:

> Each person may only sing ONE song before returning to the end of the list (rejoining the queue occurs after you have finished performing your song). If multiple members are singing one song together, all participating members must return to the end of the line. No one can "cast" singers to any characters for more than one song at a time.

A server administrator also answered the owner: "As long as the program is not breaking any of them, it's fine to use. A queue manager or wheel to select songs are totally fine, and if others see you use it and they want to, that is also totally fine."

That is permission to use the tool within the server's rules. It is **not** an endorsement, a sponsorship or an affiliation, and nothing in Rhapsode or its documentation should present it as one. Rhapsode does not enforce the server's rules. The manager decides.

The earlier behavior, "after a group performance, cycle only the singer whose turn it is" ([requirements §7](requirements.md#7-character-casting), built in [Phase 5](phase-5.md) and listed in the [roadmap](roadmap.md#phase-5--song-catalog-and-character-casting)), is **superseded as the default** and kept as a choice.

## 2. Rotation

**Setting.** Settings → Preferences → **Group performance rotation**:

- **Rotate all participating singers** (factory default, and what an installation with no saved preference gets).
- **Rotate only the current singer** (the earlier behavior).

It is saved in settings, so it is in full backups. It is not part of a shared session.

**Who participates.** The saved cast of a Group performance is the record of who sang, including performance-specific roles. Rotation happens only when Advance or Advance & Copy completes that performance.

| Case | What happens |
| --- | --- |
| Waiting cast singers | Move to the end behind the current singer, in the order they stood. Everyone else keeps their order. A singer in several roles moves once |
| Current singer not in the cast | Still moves to the end: it was their turn |
| Empty cast, or nobody else cast | Only the current singer moves |
| Cast singer who is not queued (guest) | Not added to the queue |
| Everyone waiting is in the cast | The first of them in the queue becomes Now Playing and the current singer goes last (owner decision) |
| Held cast singer | Stays on hold ([section 3](#3-holding-after-a-group-performance)) |
| Current singer marked Remove after turn | The same decision as before. The other participants move whichever is chosen, and the confirmation names them |
| Waiting cast singer marked Remove after turn | Moves to the end and keeps the mark (owner decision) |
| One singer queued, with a song | The song is finished as before, and held participants are marked in the same step |
| Solo, including with a group cast still saved, or no song | Only the current singer moves |
| Skip, Hold, Boot, changing or clearing the song, cancelling the casting dialog, switching to Solo | Nobody is rotated |

**One step.** The queue, Holding, the song, the cast and the completed-song history change together, are saved in one write, and one Undo restores them. Advance & Copy copies the saved, rotated order.

**Manager discretion.** If the cast differs from who actually sang, the manager corrects it before advancing, or uses Undo. Before advancing, the Song panel names who else Advance will move. Afterwards the confirmation names who moved.

**Observation, not changed.** "Next in line" is still the second singer in the queue. In a group song they may be a cast member who will move to the end instead of becoming Now Playing.

## 3. Holding after a group performance

The owner asked whether a held singer who has just performed can default to the end even when the Holding preference is Next in Line or Previous position. It can, and it needs one saved fact, which the owner approved ("Mark, shared too").

- A held cast singer is marked **return to the end**. They stay on hold.
- **Return** then selects Bottom, whatever the preference, and says why. Front, Bottom, Previous position and Choose position all remain.
- The recorded position (`heldFrom`) is kept, so Previous position stays available as an explicit choice.
- Returning, by any route, clears the mark. Merging directory records keeps it on the held entry that remains.

## 4. Preferred names in the announcement

The waiting queue and Holding in the announcement are now written by each singer's preferred name, as capitalized, and by username when none is chosen. This supersedes "List remaining singers by username". `{{current}}`, `{{next}}` and `{{cast_mentions}}` keep the ID-first mention, and `{{cast}}` is unchanged. Numbering, prefixes, suffixes, separators and order in custom and imported templates are unchanged. Preview, Copy, Advance & Copy and Retry copy use the same renderer.

A preferred name is free text, so:

- Outside code it is escaped, including a leading `#`, `-`, `+` or `1.` that would start a heading or list.
- Inside code, where a backslash would show, only a backtick could end the code, so it is replaced by the look-alike `ˋ`.
- An `@` (or `<@`) written by the template immediately before a preferred name is left out, or separated by a space when it cannot be removed, with a warning in the preview. A free-form name after `@` could name a person, a role or everyone. This is a judgment call that departs from "keep the prefix" for that one character; username rows are as before.

Rhapsode's own announcement, re-imported, recognizes the preferred names as the saved singers (**Executed**, domain test).

## 5. Import review layout defect

**Reported:** on a 4K desktop monitor, Review shared session wrapped waiting usernames every two or three characters.

**Cause (Executed, reproduced).** The production build splits the stylesheets differently from the source import order: those shared with the public wheel load first. The `.row--static` rules in `surfaces.css` were therefore overridden by `.row` in `dashboard.css`, which put each name in the 2rem number column. The name had about 11% of the row and took 4 to 11 lines.

**Correction.** The four static-row rules moved into `dashboard.css`, after the row rules they override, with a comment saying why they live there. `import-review-layout.e2e.ts` measures the name column for a session file, a session link and the Discord import preview at 960, 2560 and 360 px, with fictional names up to 32 characters. It failed before the correction and passes after it. No physical 4K monitor was available to those runs; the owner later [passed the review on one](#13-owner-acceptance-2026-12-03).

**Related, not fixed (Inspected).** The same ordering also overrides `.singer-hint--username` (`surfaces.css`) with `.singer-hint` (`dashboard.css`). It was not reproduced as a visible defect and is in the [backlog](backlog.md#phase-91-open-items).

## 6. Session link that failed to open

**Reported by the owner.** A recipient got "The link is damaged or incomplete." The owner first opened the link successfully in a desktop private window; later attempts with what was believed to be the same link failed in Chrome on Android (from Discord, pasted, and incognito), Quetta and desktop Floorp. A newly generated link worked.

The owner supplied the retained link privately. It holds real community information, so neither it nor anything decoded from it is recorded here or in any fixture. The temporary working copy was deleted.

**Established (Executed).**

- The retained link is 481 characters, encoding 2. Its data contains exactly one character outside the base64url alphabet: an inserted apostrophe (U+0027).
- It fails at the alphabet check in `unpackFragment` ([url-fragment.ts](../src/storage/url-fragment.ts)), before base64 decoding, decompression, UTF-8 decoding or session validation. 200 repeated attempts gave the same result, in the released v0.1.0 code and in the candidate.
- With the apostrophe removed, the data decompresses completely with its zlib checksum verified and no trailing bytes, decodes as strict UTF-8 and compact format 1, and passes every session check in both versions. Python's zlib, Node's zlib and Chromium 159's `DecompressionStream` give the same bytes.
- Compressing those bytes again, in Chromium and in Node, reproduces the data **character for character**. Replacing the apostrophe with any of the 64 alphabet characters instead of removing it gives nothing that decompresses.

**Conclusion.** The retained link is exactly what Rhapsode writes, plus one apostrophe inserted afterwards. Rhapsode cannot write an apostrophe (**Inspected**: the data is `btoa` output with two characters substituted and padding removed). No defect in link generation, compression or decoding was found, so none was changed.

**Not established.** What inserted it. The letters around it then read as a common English contraction between two hyphens, which suggests an autocorrect or spell checker somewhere between copying and sending (**Assumed**). The successful first opening implies the link was intact then (**Assumed**; that copy is not retained). Whether the posted Discord message contains the apostrophe was not checked. Firefox, Floorp and phones were not run here; the failing check is plain pattern matching that precedes anything browser-specific.

**Implemented after approval.** When a link's data holds a character outside the base64url alphabet, it now says: "This link contains a character that Rhapsode does not use in session links. It may have been altered by autocorrect or during copying. Ask for a fresh link or a session file." The review adds, as before, "Your saved data is unchanged." The message states a possibility, not a cause. Truncated and otherwise damaged links keep the earlier message. No format changed, and **nothing is stripped or repaired**: removing the apostrophe worked here, but it would accept input already known to be altered, and could not repair an autocorrect that changed letters or capitals.

The regression fixture is fictional: `ALTERED_LINK_VALUE` in [session-link-fixtures.ts](../src/storage/session-link-fixtures.ts), the fictional earlier-format link with one apostrophe inserted. Unit tests also cover a curly apostrophe, a space, a line break, padding, a full stop and a bracket at the start, middle and end of the data. A browser test checks the whole message and that the saved data is unchanged.

## 7. Session file handoff in Discord (usability concern)

**Reported by the owner.** JSON export and import worked for the owner. When the file was sent through Discord, the recipient saw an attachment presentation in which downloading was unclear. This is recorded as a **handoff usability concern**, not a confirmed exporter or importer defect.

**Question:** would a `.rhapsode` extension, with the same JSON contents and `.json` still accepted, help?

| Point | Finding |
| --- | --- |
| Current behavior | Downloads `rhapsode-session.json` as `application/json`. The session file input accepts `.json,application/json`. The importer judges a file by its contents (size, JSON, format, validation), not its name (**Inspected**) |
| Discord's presentation | Not verified. Discord's attachment FAQ refused automated reading. The expectation that `.json` gets a text preview and an unknown extension a plain file card is **Assumed** |
| iOS pickers | A 2021 comment on [WebKit bug 34442](https://bugs.webkit.org/show_bug.cgi?id=34442) (iOS 14.5) reports that `accept=".custom,.json"` offered only the `.json` files, while `.custom` alone offered any file (**Reported**, old, not reproduced) |
| Android pickers | Reported to filter by MIME type rather than extension, so an unregistered extension may not be selectable (**Reported** from search summaries, not confirmed for Chrome) |
| Download name | Firefox has been reported to append `.json` to downloads typed `application/json` ([bug 1768898](https://bugzilla.mozilla.org/show_bug.cgi?id=1768898)), so a `.rhapsode` download should use another type such as `application/octet-stream` (**Reported**) |
| Earlier releases | v0.1.0's file filter would hide a `.rhapsode` file on a desktop unless the dialog is switched to all files. Renaming it back to `.json` opens it, because the contents are the same |

**Recommendation.** Try it before building it: copy a fictional session file to a `.rhapsode` name, send it in a private channel, and look at it on a desktop and a phone. If Discord's plain file card is clearly better, the change would be: export `<name>.rhapsode` with a non-JSON type, keep accepting `.json`, and remove the `accept` filter from the session file input (relying on the existing content validation) unless real iOS and Android pickers are shown to handle a list. No new extension or archive format is implemented. **The owner deferred the extension** (2026-12-03) and may test Discord's attachment behavior independently before deciding.

## 8. Persistence and sharing

**Changes.** Snapshot and durable data **9** (from 8), session **3** (from 2). New: `settings.groupRotation` (`"all"` or `"current"`, absent means all) and `returnToEnd: true` on held entries only.

**Shared sessions** are written as the oldest version that can carry them: a session is version **3** (compact link format **2**) only when a held singer has the mark, and otherwise stays version 2 (compact format 1). The link encoding is still 2. The rotation preference is not shared.

**Premortem.**

| Risk | Decision |
| --- | --- |
| Existing installations change behavior on update | Intended: absent means rotate all. The earlier behavior is one setting away, and every Advance can be undone |
| v0.1.0 cannot open data saved by this build | **Recovery stays fix forward.** Export a fresh full backup from the hosted app before any deployment, check the data after it, and never redeploy an older build |
| A manager on v0.1.0 receives a session | Only marked sessions need the new version. v0.1.0 refuses those as unsupported and opens the rest |
| The mark appears where it has no meaning | Validators accept it only as `true`, only on held entries, only from the new versions |
| Migration loses or invents data | Versions 1 to 8 migrate without loss. No preference and no mark are written into older data |

## 9. Verification

**Executed** on the candidate working tree, Windows 11, 2026-12-03. Results are in [section 10](#10-gate-results).

- Domain: `group-rotation.test.ts` (both modes, defaults for new and migrated installations, ordering, shared and custom roles, solo and songless turns, empty casts, guests, everyone waiting, Holding, Remove after turn, one-step Undo, the copied announcement, backups, shared sessions by file and link) and `preferred-names-export.test.ts` (capitalization, Unicode, fallback, Markdown and mention safety inside and outside code, custom list formats, re-import).
- Browser: `group-rotation.e2e.ts` and `import-review-layout.e2e.ts`. Earlier tests that asserted superseded behavior (nicknames absent from the announcement, schema 8) were updated.

**Not verified by these runs:** the hosted application, the owner's real data, Discord, real devices, Firefox, Safari, screen readers and a physical 4K monitor. What the owner then checked is in [section 13](#13-owner-acceptance-2026-12-03).

## 10. Gate results

**Executed** on the final candidate tree, Windows 11, 2026-12-03.

Run again after the final changes (the altered-link message, version 0.1.1 and the records).

| Gate | Result |
| --- | --- |
| `npm run lint` | Passed, warnings denied |
| `npm run typecheck` (application and browser tests, strict) | Passed |
| `npm test -- --maxWorkers=4` | 1,360 passed and 1 skipped, in 57 files |
| `npm run test:browser` | 261 of 261 passed (6 workers) |
| `npm run build`, and with `--base=/Rhapsode/` | Both passed |
| Relative links in the documentation | The only problems reported are 2 known false positives in `phase-8e.md` |

An earlier full browser run during this work gave 256 passed and 5 failed: four assertions that no longer matched the new behavior or a wrong test assumption, since updated, and the `palettes.e2e.ts` header toggle, which passed on rerun.

**Run once more before the commit** (only documentation had changed since the table above): lint, type-check, unit tests (1,360 passed, 1 skipped) and both builds passed. The browser run gave **259 passed and 2 failed**: the `palettes.e2e.ts` header toggle and the sparse-wheel timing test in `wheel-ticks.e2e.ts`, both [already recorded as intermittent](backlog.md#release-verification-organized-in-phase-8a-2026-12-02). Both files then passed whole, 24 of 24, with one worker. The owner's review server was still open, so these browser runs bypassed Vite's preview lock through a temporary configuration. No assertion was changed.

## 11. Local review of the candidate

`review.local/` (ignored by Git through the `*.local` rule, and not part of the candidate) holds `start.ps1`, which builds the working tree for production, serves it at `http://127.0.0.1:4911/` and opens Edge with a new profile kept in that folder; `REVIEW.md` with the steps; and fictional data: a workspace with preferred names and a saved group cast, a session file with long names, a session link and the same link altered. That address and profile have storage of their own, apart from the hosted application.

**Executed:** the script (without opening Edge), then its steps in a throwaway headless Chromium context at 2560 CSS px and 150% scale: the rotation note, Advance & Copy and the copied announcement, Bottom selected for the held singer, Undo, the session file review (15 rows, the name at least 92% of its row, one line each), the fictional link, and the altered link's message, with no console error and no request to another origin. The review server was stopped afterwards. The owner's own review followed ([section 13](#13-owner-acceptance-2026-12-03)).

## 12. Owner-reported field records

The owner's reports of 2026-12-03 (public presentation tasks, Floorp 12.21.4, Chrome Mobile and Quetta, wheel labels on a phone, tablets, and the deferred Settings density refinement) are [consolidated in the backlog](backlog.md#owner-reported-verification-consolidated-2026-12-03). They are evidence about the released application, not about this candidate.

## 13. Owner acceptance (2026-12-03)

**Reported by the owner:** the documentation corrections are accepted, the local owner review of the candidate is complete, **Phase 9.1 is formally accepted**, and the local v0.1.1 candidate commit is authorized. Nothing else is: no push, deployment, tag or release.

| Owner review | Result |
| --- | --- |
| Group rotation, all participants | Pass |
| Group rotation, current singer only | Pass |
| Holding | Pass |
| Undo | Pass |
| Preferred names | Pass |
| Import review layout, on a physical 4K monitor | Pass |
| Altered-link diagnostic | Not tested by hand. The automated verification is accepted |

The browser used was not recorded. Discord, the hosted application and the owner's real data were not part of this review.

## 14. Proposed publication procedure (not authorized)

`package.json` and `package-lock.json` say 0.1.1, and the [release notes](release-notes-v0.1.1.md) are drafted. Each step needs the owner's authorization.

**Recovery is fix forward.** v0.1.0 cannot open schema 9 data, and an older build is never redeployed over it.

Unlike [0.1.0](phase-8e.md#19-v010-release-procedure), this release changes the application and the saved data, so it is proposed in two stages: **deploy and verify first, tag and release afterwards.** A tag then never names a build that failed on the hosted site, and the README never names a release that does not exist yet. The cost is a second workflow run for the same application.

### Stage A: deploy and verify

1. **The owner exports a fresh full backup of the schema 8 data from the hosted application** (Settings → Data & storage → Export saved backup) and keeps it. Not during a live session.
2. Before the push, prepare an isolated profile on the hosted v0.1.0 application with fictional data: singers with preferred names, a queue, Holding, a saved group cast and an export of its backup. It is the "before" of the continuity check.
3. Confirm the working tree is clean and `origin/main` is still `70af0f8`.
4. `git push origin main`: one fast-forward carrying `7de75ea` and the candidate. **This deploys the hosted application.** The workflow runs lint, type-check, unit tests and the build, not the browser tests.
5. Verify: the workflow run succeeds for the pushed commit; the hosted bundle matches a local `--base=/Rhapsode/` build; the prepared profile opens with nothing lost (schema 8 to 9); group rotation, Undo, the announcement and a session link work there; a v0.1.0 backup restores; no console error and no request to another origin.
6. The owner reloads any open Rhapsode tab and checks their own data against the backup. A pasted announcement with preferred names in Discord can be checked here.

If something is wrong, fix forward with a new commit and repeat stage A. Nothing is tagged yet.

### Stage B: tag and release

7. One documentation commit: replace the draft paragraph of the notes and pin their repository links from `blob/main/` to `blob/v0.1.1/`; point the README status at v0.1.1; relabel the notes in the documentation index; record stage A in this file, the handoff, the roadmap and the backlog. Configured author, no AI attribution, and the full message read back.
8. Create the annotated tag `v0.1.1` on that commit, and `git push --atomic origin main v0.1.1`.
9. `gh release create v0.1.1 --verify-tag --prerelease --title "Rhapsode v0.1.1 — Public Preview" --notes-file <body>`, the body being the notes from their first paragraph of text, without the draft header and title.
10. Verify: the workflow run succeeds and the hosted bundle is unchanged from stage A; the tag and `main` name the same commit; the release is marked pre-release and its links and the README's resolve.
11. Record the publication locally, and push that record only with the next real change.

No force push, and a published tag is never moved or reused.
