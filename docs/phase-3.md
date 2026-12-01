# Phase 3 implementation

## Discord announcement

- The default Markdown preserves the original headings, queue, fenced holding list, reaction instructions, and optional external wheel link. The join instructions say that current and next are marked for mention. Actual mentions depend on what the manager inserts in Discord.
- Plain usernames are the working default. The default template marks Now Playing and Next in Line with an `@` label. The experimental mode emits `<@USER_ID>` only for those slots, falling back to a plain label when an ID is absent. Select the accounts in the Discord composer when an actual mention is needed. The [manual paste matrix](discord-feasibility.md) remains separate.
- Saved templates are editable and selectable. To customize the built-in format, save a named copy. Fields are `{{current}}`, `{{next}}`, `{{queue}}`, `{{held}}`, and `{{wheel_link}}`. The holding field includes the code fence. The wheel field includes the whole link line when an HTTP(S) URL is configured. The external wheel URL is still needed from the project owner.
- The preview shows the exact copy-ready Markdown with ordinary browser textarea line endings. It omits missing wheel links and warns when a message exceeds Discord's standard 2,000-character allowance. Copy remains available for longer exports. [Discord message limits](https://support.discord.com/hc/en-us/articles/360034632292-Sending-Messages)

## Clipboard and persistence

- Copy uses the preview text. Advance & Copy waits for IndexedDB, updates the dashboard to the saved queue, and copies the announcement rendered from that committed snapshot. If the save fails, the clipboard remains untouched. If the clipboard rejects the write, the saved rotation stands, and Retry Copy or the selectable text can recover the same announcement.
- Advance and Advance & Copy require at least two active singers. Copy also works with an empty queue. Some browsers require a fresh user gesture for clipboard access. Retry Copy supplies that gesture without another queue mutation. [Clipboard security considerations](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API#security_considerations)
- Snapshot and durable data version 3 add persistent template selection and mention format. Version 1 and 2 snapshots migrate to plain username output. Session schema version 1 and backup envelope version 1 still describe their existing shapes.

## Readiness timer

- The timer starts inactive and defaults to 120 seconds. Managers can save a whole-second duration between 1 and 3,600 seconds. Changes apply on the next Start or Reset. Pause preserves remaining time, Stop returns to inactive, and Reset restores the configured duration while keeping a running or paused timer in that state.
- The timer belongs to the committed Now Playing entry and stops whenever that entry changes. Changes affecting only other singers leave it running. Refresh, backup restore, and a new session start with an inactive timer. The duration persists independently.
- Elapsed time comes from a deadline. A missed background callback can delay the cue until the browser runs the page again, while the remaining time still reflects the deadline. Expiration shows a message and attempts a short local Web Audio tone. The visual indicator remains available if the browser prevents sound. Queue membership and order are unaffected. [Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
