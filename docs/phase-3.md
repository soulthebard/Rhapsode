# Phase 3 implementation

## Discord announcement

- The default Markdown preserves the original headings, queue, fenced holding list, reaction instructions, and optional external wheel link. The join instructions say that current and next are marked for mention. Actual mentions depend on what the manager inserts in Discord.
- Plain usernames are the working default. The default template marks Now Playing and Next in Line with an `@` label. The experimental mode emits `<@USER_ID>` only for those slots, falling back to a plain label when an ID is absent. Select the accounts in the Discord composer when an actual mention is needed. The [manual paste matrix](discord-feasibility.md) remains separate. **Superseded on 2026-12-01:** the setting was removed. Now Playing and Next in Line are always an ID mention when the singer has an ID, and an unescaped `@username` otherwise. See the [manual test record](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01) and the [supplements below](#supplements-2026-12-01). This phase's wording is kept as it was.
- Saved templates are editable and selectable. To customize the built-in format, save a named copy. Fields are `{{current}}`, `{{next}}`, `{{queue}}`, `{{held}}`, and `{{wheel_link}}`. The holding field includes the code fence. The wheel field includes the whole link line when an HTTP(S) URL is configured. The external wheel URL is still needed from the project owner.
- The preview shows the exact copy-ready Markdown with ordinary browser textarea line endings. It omits missing wheel links and warns when a message exceeds Discord's standard 2,000-character allowance. Copy remains available for longer exports. [Discord message limits](https://support.discord.com/hc/en-us/articles/360034632292-Sending-Messages)

## Clipboard and persistence

- Copy uses the preview text. Advance & Copy waits for IndexedDB, updates the dashboard to the saved queue, and copies the announcement rendered from that committed snapshot. If the save fails, the clipboard remains untouched. If the clipboard rejects the write, the saved rotation stands, and Retry Copy or the selectable text can recover the same announcement.
- Advance and Advance & Copy require at least two active singers. Copy also works with an empty queue. Some browsers require a fresh user gesture for clipboard access. Retry Copy supplies that gesture without another queue mutation. [Clipboard security considerations](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API#security_considerations)
- Snapshot and durable data version 3 add persistent template selection and mention format. Version 5 later removed the mention format. Version 1 and 2 snapshots migrate to plain username output. Session schema version 1 and backup envelope version 1 still describe their existing shapes.

## Readiness timer

- The timer starts inactive and defaults to 120 seconds. Managers can save a whole-second duration between 1 and 3,600 seconds. Changes apply on the next Start or Reset. Pause preserves remaining time, Stop returns to inactive, and Reset restores the configured duration while keeping a running or paused timer in that state.
- The timer belongs to the committed Now Playing entry and stops whenever that entry changes. Changes affecting only other singers leave it running. Refresh, backup restore, and a new session start with an inactive timer. The duration persists independently.
- Elapsed time comes from a deadline. A missed background callback can delay the cue until the browser runs the page again, while the remaining time still reflects the deadline. Expiration shows a message and attempts a short local Web Audio tone. The visual indicator remains available if the browser prevents sound. Queue membership and order are unaffected. [Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)

## Supplements (2026-12-01)

Two later decisions change what the exporter writes. The rest of this record is kept as it was.

### Mentions

Now Playing and Next in Line are always written as `<@USER_ID>` when the singer has a valid saved Discord ID, and otherwise as the username after an `@`, exactly as saved and not escaped. This holds for every use of the current and next fields, in the default, saved, and imported templates. Names in the waiting and held lists keep ordinary Markdown escaping, and nobody but those two singers is pinged. Discord IDs stay optional, and a missing one raises no warning. The mention format setting was removed. The reasoning, the risk of an unescaped name, and what is not verified are in the [feasibility note](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01).

Snapshot and durable data version 5 has no mention format. Versions 3 and 4 saved one, and it is read, checked, and dropped on migration. A manager who had saved plain usernames will now see ID mentions for singers who have an ID.

### An empty Holding section

While nobody is held, the Holding section is left out of the announcement. It is removed from the template text before the fields are filled, so the rendered preview, the Exact text, and the copied text agree, and it returns by itself when a singer is held. The rule is fixed and applies to the held field only. It is not a template language.

The section is the line with the held field and the lines that belong to it:

- an enclosing code fence, when the field is alone between two fence lines
- one short heading line directly above it that is not a sentence, and that starts a paragraph or looks like a label (it ends with a colon, is a Markdown heading or bold, or names Holding)
- one blank line of the section's own spacing, the one before it if there is one, and otherwise the one after

Static text on either side, including the queue instructions, is left as it is. A held field that shares its line with another field is left alone. A line ending in `.`, `!`, or `?` is an instruction and not a heading.

In the default template, the three lines `hold:`, the blank line before it, and the field with its code block go together, and the queue instructions follow the waiting list directly. The rule works on saved templates written before it, and on imported ones, with no migration.

**Override.** A template whose Holding row format sets what an empty list reads, such as `(none)`, keeps its section and shows that text. An importer conversion sets it only when the source announcement itself wrote an empty marker. In the template editor, a blank *Text when the list is empty* field hides the section. A template with no row format cannot opt out, so the default template and plain-Markdown templates always hide an empty Holding. This adds no persisted field.

### Upgrade check: a saved version 4 profile opened by version 5

The unit tests prove that version 1 to 4 snapshots and backups migrate, that reading does not rewrite saved data, and that a saved mention format is checked and dropped ([storage tests](../src/storage/announcement-import.test.ts) and [workspace tests](../src/storage/workspace.test.ts)). Before this was deployed, one targeted check was also run in a real browser profile.

**Method, executed on 2026-12-01.** Throwaway scripts, which are not in the repository, drove Playwright's headless Chromium with fictional data and a persistent profile folder. The previously deployed build, commit `0dfe3d5`, which writes version 4, built the profile through its own screens: five singers, some with Discord IDs and names Markdown would change, four active and one held, an Advance, a template made by the importer with its own row formats, a plain custom template, an external wheel link, a 75-second timer, the Graphite theme, and a saved plain-username mention format. The new build then opened that same profile at the same address.

**Result: 8 of 8 checks passed.**

1. The stored version 4 record was read and left as it was, with the same revision.
2. The session loaded exactly as saved, with the same order of Now Playing, waiting, and Holding.
3. The timer duration, theme, wheel link, template in use, and both templates were intact, with the imported template's row formats still editable and no mention format control.
4. The announcement followed the new rules: Next in Line by ID, Now Playing as the plain \`@username\` of a singer with no ID, the imported row formats and Holding section, and the copied text equal to the Exact text.
5. The first save wrote version 5, and a comparison of the **whole stored snapshot** against the version 4 original found one difference: the version numbers, and the dropped mention format. Nothing else changed.
6. A queue change saved, and a refresh restored it, with the directory and templates unchanged.
7. The plain custom template kept working, its Holding section appeared while someone was held and vanished when they were returned, and that survived a refresh.
8. Nothing was logged as an error, and no request left the app's address.

**Limits.** One browser engine, on Windows, against a local build of the old and new versions, so it did not exercise the hosting. The profile held a few records, not a large one. Two tabs open across the upgrade, and going back to an older build after the upgrade, were not tried. A build from before this change cannot read version 5 data. Profiles that began as version 1, 2, or 3 data are covered by the unit tests only, not by a browser run.

**Live check, after deployment (commit `128c677`).** The same day, a version 4 profile was first built on the real deployed site while it still ran the old build, and the real new build then opened it. The same eight checks passed (8 of 8), including the whole-snapshot comparison after the first save and the refresh. Seven further checks of the announcement on a fresh profile passed: Now Playing by ID, Next in Line as the unescaped \`@username\`, no other mention and no warning, the Holding section absent, present, and absent again with Copy and both views agreeing, persistence after a refresh, the version 5 record on disk, no mention format control, and no request or console error. The 14 live checks from the [Phase 4.5 record](phase-4.5.md#verification) were rerun, with backups now expected to be version 5, and all passed.

**A caching observation.** The first live upgrade run did not test the new build. GitHub Pages lets a browser keep a page for 10 minutes, and that profile had loaded the site minutes earlier, so it ran its cached old page, which saved version 4 again. That is harmless, because the next load after the cache expires upgrades the data. A returning visitor can briefly run the previous build after any deployment. To get a clean result, the original version 4 record, which the old build had written and which had been captured beforehand, was written back into the profile through a plain text file on the same origin, and the page was reloaded with the browser cache disabled.

**Limits of the live check.** The ten minutes of cache expiry were simulated by disabling the cache, not waited out. The record was restored by writing it directly, though it is the exact record the old deployed build wrote. Only Chromium on Windows was used, with a small profile, and the clipboard was the browser's own. The scripts are not in the repository. Discord was not involved, so the risk that Discord reads an unescaped fallback \`@username\` as Markdown is still untested.
