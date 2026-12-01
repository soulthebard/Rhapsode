# Phase 1 implementation decisions

## Queue and identity

- The active list starts with Now Playing, followed by Next in Line. Held singers have a separate ordered list. An empty active list may still have held singers.
- Each session entry references a stable directory ID. Skip moves an active entry to the bottom. Hold appends it to the held list. Boot removes an entry from either list and retains the directory record.
- Reorder and Return use the entry's final zero-based active position. Index zero permits explicitly placing a singer in Now Playing. Placement shortcuts and the treatment of an in-progress performance when Now Playing changes are later UI decisions.
- Add appends to the active list. Bulk add reports each row separately, appends accepted rows in order, and creates one undo step for those rows.
- Manual usernames accept 2–32 ASCII letters, digits, underscores, and periods, except consecutive periods. Input is trimmed, one leading `@` is removed, and letters are lowercased. Support for legacy Discord handles remains open.
- Discord IDs are opaque decimal strings. The domain performs a format check locally. An exact ID match reuses the directory entry, preserving its stored username until the manager corrects it.
- Different known IDs represent different identities, even when stored usernames match. A single username-only match provisionally reuses the directory entry. Multiple matches, or a new ID matching only a name-only record, require a manager decision. The explicit directory-ID add path supports selecting a particular record.

## Undo

The runtime remembers up to 50 changed actions per session. Failed actions and operations that leave the queue unchanged use no history slot. An empty or one-person Advance leaves queue ordering unchanged. Later readiness and performance logic will need to handle the Advance action independently of whether its ordering changes.

Undo restores the prior order and, for a username correction, just the prior username. Undoing Add or Boot preserves durable singer records. If another directory record has claimed a prior username, undo returns an identity conflict while retaining the pending history step. History lives in memory and starts empty when a saved session is loaded. The limit, reload behavior, and directory-conflict resolution are working choices for the Phase 2 and Phase 3 interfaces.

## State-model spike

The neutral shell exercises the pure domain functions through one React `useReducer` hook. The browser smoke test added singers, rejected a duplicate, advanced the queue, and restored the order with Undo. A single React owner is sufficient for Phase 1 and keeps the runtime dependency list to React and React DOM. Zustand's independent selectors and external store API can be reevaluated once the dashboard has multiple subsystems sharing state. [React useReducer](https://react.dev/reference/react/useReducer) · [Zustand](https://github.com/pmndrs/zustand)

## Storage spike

The native IndexedDB adapter stores the versioned session and durable data together under one key. This commits queue entries and their directory references in the same transaction, while the separate data types define what New Session may replace. Writes resolve at transaction completion. Reads return unknown data at the storage boundary so Phase 2 can validate it before hydration. The database version and payload schema versions are explicit.

The browser spike verified an empty read, an exact round trip after reopening the connection, preservation of the original snapshot on a rejected write, session replacement with durable data intact, and connection teardown. To repeat it, run `npm run dev` and open `/tests/manual/indexed-db.html` on the development server. It uses a fresh test database and cleans it up after a successful run.

Native IndexedDB covers that workload with one adapter. The `idb` wrapper would simplify request and transaction Promises if more complex storage operations make the adapter cumbersome. Automatic saving and loading belong to Phase 2. [IndexedDB transaction completion](https://developer.mozilla.org/en-US/docs/Web/API/IDBTransaction/complete_event) · [idb](https://github.com/jakearchibald/idb)

## Tooling

Vite builds the React shell with the TypeScript automatic JSX runtime. Vitest runs the framework-independent model tests. Oxlint provides the roadmap's JavaScript and TypeScript lint check as one development tool with current TypeScript support and zero browser bundle cost. TypeScript enforces strict types and unused-code checks separately. [Vite](https://vite.dev/guide/) · [Vitest](https://vitest.dev/guide/) · [Oxlint](https://oxc.rs/docs/guide/usage/linter.html)

Discord mention behavior remains a manual test for the export phase. Automatic identity resolution remains a possible future integration. The Design Lab supplies the eventual visual direction.
