# Phase 3.5 implementation

Session portability and manager handoffs. Implemented against the project owner's specification of 2026-11-30 and approved by the owner the same day.

## Approval

The owner accepted the implementation decisions, payload limits, identity conflict handling, session import behavior, and dependency choices recorded here. These [backlog items](backlog.md#approved-non-blocking-refinements) are non-blocking and not implemented:

- Recipients can explicitly adopt an incoming username when the Discord ID matches an existing record.
- Managers can explicitly save a shared Discord ID when associating it with an existing name-only record.
- Neither identity update happens automatically.
- Session snapshots gain relevant performance, casting, and catalog data as those features are implemented.

The external wheel link and wording discrepancy is to be resolved during Phase 6. Outstanding real-browser, clipboard, file-picker, Discord, and cross-browser checks move to later testing. An [early GitHub Pages preview](backlog.md#deployment) is optional. The [roadmap](roadmap.md) adopted after this approval places it in Phase 4.5, after Phases 4 and 4.1, and the formal release in Phase 8. Nothing was deployed.

## Snapshot format

- Schema `rhapsode-session` version 1 holds `createdAt` (UTC, millisecond ISO 8601) and `queue.active` and `queue.held` in exact order. Active index 0 is Now Playing. Each singer has a `username` and, when known, a string `discordUserId`.
- Internal record and entry IDs, aliases, nicknames, other directory entries, templates, settings, undo history, and the timer are left out. Recipients create their own entry IDs.
- Version 1 omits performance, casting, and performed songs. The current interface cannot create them, but a restored backup can contain them, so the share section says when they will be left out. Adding songs, casting, history, or referenced custom catalog entries needs a new schema version. Unknown versions and fields are rejected.
- The schema version is separate from the session, durable data, and backup versions. No persisted schema changed in this phase.

## Link and file

- A link is the current page address, without its query or old fragment, plus `#session=<encoding>.<data>`. The data is always base64url over zlib-wrapped deflate, and the zlib checksum catches damaged data. Encoding `1` carries a session file's JSON and is what this phase shipped. Since the [compact encoding](session-link-research.md), new links use encoding `2`, which carries a positional form of the same session, and encoding `1` links keep opening. Browsers do not send fragments to the web server.
- [url-fragment.ts](../src/storage/url-fragment.ts) handles `#<kind>=<encoding>.<text>` and knows nothing about sessions. A later wheel configuration would use its own kind and validator. No wheel code was added.
- Compression uses the built-in `CompressionStream` and `DecompressionStream`, so no dependency was added. A browser without them is told to use a session file. [Compression Streams](https://developer.mozilla.org/en-US/docs/Web/API/Compression_Streams_API)
- A session file (`rhapsode-session.json`) contains the same JSON and passes the same validator. It is separate from the full backup. Choosing either one with the other's control names the correct control.

| Limit | Value | Behavior |
| --- | --- | --- |
| Singers, active and held combined | 500 | Larger sessions cannot be shared or imported |
| Session file and decompressed link contents | 128 KiB | Rejected. Decompression stops once output passes the limit |
| Characters after `#session=` | 16,000 | No link is created. The manager is directed to a session file. Longer incoming values are rejected before decoding |
| Whole link | 2,000 | The link is copied with a warning that it exceeds Discord's standard message limit |

A test session of 30 singers with Discord IDs and similar usernames stays under 2,000 characters. A browser run of 120 singers with random 28-character usernames and IDs produced 5,016 characters. The decompression cap is enforced as output chunks arrive. The browser may buffer more than 128 KiB internally before the reader stops it, bounded by the 16,000-character input limit.

## Sharing

- Copy Session Link and Download session file first read IndexedDB and require the revision this tab is showing. If another tab has saved since, nothing is shared and the manager is asked to load the latest data.
- Copy Session Link creates and copies in one click. The link stays selectable with Copy link again, which writes within a fresh click for browsers that reject the first attempt. The shown link is hidden after the next saved change.
- The share section states that anyone with the link or file can read and import the usernames and IDs. Compression is not encryption, and there is no expiry or revocation.

## Import

- A link is read on page load and when the fragment changes in an open tab. Other fragments, such as the message preview anchor, are ignored.
- Opening writes nothing. The review shows Now Playing, active count including Now Playing, holding count, creation time, the full order, new singers, notable matches, and what will be replaced. **Replace my session** is the explicit confirmation.
- The review is recalculated from the latest saved directory, so correcting a record in the Directory tab updates it. The workspace stays usable while the review is open.
- Confirmation uses the existing revision-checked, single-record IndexedDB write. A stale tab is rejected and keeps the review. A failed write offers the existing retry or discard.
- Success replaces the session, clears undo, performance, and performed songs, resets the readiness timer to inactive, and removes the fragment with `history.replaceState`.
- **Cancel import** and **Dismiss** also remove the fragment, so a refresh does not repeat the prompt. Reopen the original link to review it again. Until a decision is made, a refresh reopens a link review. A file review is held in memory and does not survive a refresh.
- If saved data is in recovery or cannot be loaded, the import waits until that is resolved.

## Identity resolution

Each shared singer is matched against the recipient's saved directory with the existing `matchIdentity` rules, so shared order cannot change the result.

- A Discord ID match reuses the record and keeps the recipient's stored username. The review reports a different shared name.
- Without an ID match, a single username or alias match reuses the record. A shared ID that differs from a record's known ID identifies a different account.
- An ambiguous match, including a new ID against a name-only record, blocks the import until the manager picks one of the candidates or corrects the directory. Picking a record follows the existing add-by-record behavior: the record is unchanged and a shared ID is not saved to it.
- Two shared singers that resolve to one record block the import until the directory or the choices make them distinct.
- Import never edits, merges, or deletes an existing record. It appends only singers with no match.

The per-singer picker covers a case that directory editing alone handles poorly: two legitimate records share a username under different IDs, and the shared singer has no ID.

## Verification

Run on Windows 11 with Node 26.9.0 and npm 11.19.1. Lint, strict type-check, and production build pass. There are 154 tests across eight files: the 84 baseline tests unchanged and 70 new ones in [handoff.test.ts](../src/domain/handoff.test.ts) and [session-handoff.test.ts](../src/storage/session-handoff.test.ts). Storage tests use `fake-indexeddb`. The failed-write test exercises the storage adapter with an uncloneable value.

Browser checks on 2026-11-30 used the desktop app's built-in Chromium pane with native IndexedDB and compression. A dev server and production previews on separate ports gave independent origins and storage. Because the origins differ, the sender's fragment was applied to each recipient's address.

- Same-tab fragment navigation and a reload with the fragment both opened the review without writing.
- Cancel left stored data identical, cleared the fragment, and left a running timer counting.
- A save in a second tab caused the pending import to be rejected, preserving the newer data. After loading the latest data, the import succeeded.
- Import kept the shared order and existing records and settings, cleared undo, reset a running timer, cleared the fragment without adding a history entry, and survived a reload.
- A clean origin kept the shared Discord ID. A truncated link and an unsupported file version showed errors, and dismissing the truncated link wrote nothing.
- The session file round trip and wrong-control messages worked, as did the 2,000-character warning and the too-long path. The review was readable at 720 px wide. The console showed no errors.

How the checks were driven:

- Many interactions were scripted in the page.
- The pane blocked clipboard access, which exercised the real failure message. Clipboard success used a stubbed writer.
- The session file download was captured in memory and not written to disk. File import assigned a generated file to the app's file input without using the system file picker.
- A failed IndexedDB write was not forced in the browser. It is covered at the storage layer, and the interface uses the existing retry and discard flow.

Real clipboard, download, and file picker behavior, Firefox and Safari, and Discord handling of session links remain in the [backlog](backlog.md).

## Limitations

- A link opens Rhapsode at the sender's address. Until the app is hosted at an address both managers use, through the optional preview or the release, a localhost link works only if the recipient runs Rhapsode at that same address. Send a session file between other setups.
- A snapshot does not update. Both managers can keep editing separate copies, and nothing merges them.
- If the manager follows a page anchor while a link review is open, browser history keeps the earlier session address. Going back can reopen the review, which still requires confirmation.
