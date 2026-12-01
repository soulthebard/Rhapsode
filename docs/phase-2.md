# Phase 2 implementation

## Queue and directory

- React `useReducer` owns the application state. Pure TypeScript functions prepare changes to the queue and directory. The queue supports native drag-and-drop and keyboard-operable controls. Returning a held singer offers Move to Front, Move to Bottom, and any available final position.
- The directory searches by current username, historical alias, or Discord ID. A legacy handle such as `Name#1234` is an alias on a record with a current username. A shared alias can point to several records. Select a specific suggestion or provide a matching Discord ID to resolve the ambiguity. Discord IDs are manually supplied and checked for format.
- A merge keeps the selected record, adds the source name and aliases, and fills missing ID or nickname fields from the source. Different known Discord IDs block a merge. When both records are in the session, the earliest active position wins, then the earliest held position. Delete removes that singer's queue references and unassigns their cast roles. Merge redirects cast references. Both actions require confirmation.
- Undo stores up to 50 queue changes in memory. Undo of a username correction that now collides with another record preserves the queue, directory, and history and names the conflicting record. Directory merge and delete also update prior queue snapshots so undo cannot resurrect a removed identity. An explicit directory rename supersedes earlier queue username corrections for that record.

## Storage and recovery

- IndexedDB commits session version 1 and durable data version 2 in one snapshot. A Phase 1 version 1 snapshot is validated and migrated in memory. The first successful save writes it in the new format. The JSON backup has its own version and wraps both parts. Phase 1 raw snapshots are also accepted on import.
- Each successful transaction returns a new revision. The read of the previous revision and the write are in the same IndexedDB transaction. A stale tab must load the latest saved version before trying again. Reload clears in-memory undo history.
- Every mutation becomes visible after IndexedDB confirms the transaction. A failed save leaves the previous state visible and offers retry or discard. An unreadable or unsupported snapshot opens recovery with options to export raw data and explicitly replace it with a compatible backup or empty workspace. If the database cannot be opened, retry loading after resolving the browser storage error. Exported backups are local files that can contain singer names, IDs, and nicknames.
- Restore validates the full document and its cross-references before confirmation. Backup input is limited to 5 MiB. Starting a new session clears the queue, holding list, performance, performed song list, and undo history while keeping the directory, catalog, templates, and settings.

## Verification and scope

Run `npm run lint`, `npm run typecheck`, `npm test`, and `npm run build`. Vitest uses the development-only `fake-indexeddb` implementation because its Node environment has no native IndexedDB. It exercises the real application adapter's request and transaction flow, including concurrent writers, rollback, migration, and recovery. The package has active published releases and adds no browser bundle code. Run `npm run dev` and open `/tests/manual/indexed-db.html` for the corresponding native browser checks. [fake-indexeddb project](https://github.com/dumbmatter/fakeIndexedDB)

Directory management and backup/restore moved from Phase 3 into Phase 2. Phase 2 approval confirmed that a merge keeps the earliest active position, including Now Playing when applicable. Stale attempts continue to be rejected at write time. Proactive notifications are deferred to practical refinement.
