# Phase 6.1: Clear Queue

Implemented 2026-12-02 on top of the Phase 6 checkpoint (`5c8257d`). **Approved 2026-12-02 and committed as a local checkpoint. Not pushed or deployed.** It is a narrowly scoped functional addition. Phase 7 has not begun, and no schema changed.

Evidence labels: **Executed** (a command, test or behavior I ran), **Inspected** (read in source), **Assumed** (not run).

## What was built

Session options has a new **Clear queue…** item. It removes every singer from the active session's rotation in one operation:

- Now Playing, the waiting queue and Holding, together.
- The current performance and its cast: the song, the group cast and any performance-specific roles.
- The readiness timer, which stops and resets (it belongs to Now Playing, and nobody is Now Playing afterwards).

It keeps the whole singer directory (aliases, Discord IDs, nicknames), the session itself, the completed-song history, the song and musical catalogs, the Discord export templates and the application preferences. It is not New Session, which also clears the completed-song history and the Undo history, and it is not a directory deletion.

The requirement is in [requirements.md](requirements.md#clear-queue) and the sequencing in the [roadmap](roadmap.md#phase-61--clear-queue).

## How it works

| Concern | Decision | Where |
| --- | --- | --- |
| Domain | One new queue command, `clear-queue`, in the same pure function as the other queue commands. It is not built from repeated removals, and a singer marked for removal needs no decision. An empty queue returns "unchanged", so nothing is saved and no undo step is made. | [queue.ts](../src/domain/queue.ts) |
| Performance | The existing session-update step clears the song and cast for a clear, even when only held singers remain, and records what it replaced on the undo step, so Undo brings the song, group cast and custom roles back. `performedSongIds` is never touched. | [session-actions.ts](../src/domain/session-actions.ts) |
| Persistence | The change is built first and saved through the same `save` and `commitWorkspace` path as every other change, with its revision check. A failed write leaves the displayed queue and the saved record as they were, and the existing Retry save and Discard unsaved change controls apply. Another tab's save is refused with the existing conflict message. | [app.tsx](../src/app.tsx) |
| Undo | One entry on the existing 50-step history. Undo restores the queue exactly. The directory's own rules apply: a singer deleted or merged after the clear is dropped from the remembered queue and cast, as for any earlier undo step. Undo history is in memory only, as before, so it is gone after a reload. | [queue.ts](../src/domain/queue.ts), [directory.ts](../src/domain/directory.ts) |
| Confirmation | The existing confirmation dialog and its danger button. It counts the singers and the Now Playing, waiting and held split, says that the directory with its aliases and Discord IDs, the completed-song history, templates, catalog and settings stay, says the selected song and cast are cleared when there are some, and says it can be undone. Cancel and Escape change nothing. | [app.tsx](../src/app.tsx) |
| Menu | Listed with the existing danger treatment. With nobody queued it stays listed, unavailable, and says "There are no singers to clear." | [app.tsx](../src/app.tsx), [menu.tsx](../src/ui/menu.tsx) |
| Feedback | The notice reads "Queue cleared. N singers were removed from this session. The singer directory is kept." and offers the existing Undo. The Discord preview is derived from the saved session, so it shows the result as soon as the save returns. | [queue-feedback.ts](../src/domain/queue-feedback.ts) |

No new component or visual style was introduced.

## Verification

All **Executed** on Windows, Node 26.9.0.

- **Unit tests** ([clear-queue.test.ts](../src/domain/clear-queue.test.ts), 16): all three groups cleared together as one change and one undo step; a queue of only held singers and a single singer; marked singers need no decision; an empty queue changes nothing and adds no undo step; the directory, aliases, Discord IDs and every durable record are unchanged and a rejoining singer matches the same record; the performed songs and the earlier undo steps stay (not New Session); a solo song and a group cast with a performance-specific role clear and Undo restores the session exactly; a song kept while only held singers remain clears; Undo restores order, held positions and removal marks, and is one step; a singer deleted after the clear is not brought back, nor their cast place; the 50-step limit holds; the message wording; and no one is left for the timer to count for.
- **Browser tests** ([clear-queue.e2e.ts](../tests/browser/clear-queue.e2e.ts), 11): the confirmation text and the danger button, one write that leaves the directory, templates, catalog and settings unchanged, Undo, and persistence of the cleared state across a reload; Cancel, Escape and the unavailable item on an empty queue; a queue of only held singers; a running timer and a paused timer (the clear resets it, and Undo does not bring the paused countdown back); an active group performance with its cast, the completed song kept, and Undo; the wheel's turn rule; the announcement preview before, after and after Undo; a failed write (the displayed queue stays whole and nothing is saved, then Retry clears it, or Discard keeps it); and a save from another tab (the clear is refused, nothing is cleared, and repeating it after loading the latest data works).
- **Screenshots**, taken from the production build: [the menu](../docs/phase-6.1-screenshots/session-options-menu.png), [the confirmation](../docs/phase-6.1-screenshots/confirmation.png), [the result with Undo and the empty preview](../docs/phase-6.1-screenshots/after-clear-with-undo.png), and [the unavailable item on an empty queue](../docs/phase-6.1-screenshots/menu-with-empty-queue.png).
- **Gates:** typecheck, lint (`--deny-warnings`), `npx vitest run` (**872 passed, 1 skipped**, 36 files), `npx playwright test` (**120 passed**, full suite on the production build), `npm run build` and the `--base=/Rhapsode/` build all pass. The Phase 6 checkpoint had 856 unit and 109 browser tests.
- **One unexplained failure.** In the first parallel run of the new file (6 workers, 3 repeats) one test failed with `toBeVisible` finding no element. I did not capture which test, and could not reproduce it in 250 later runs (30, 80 and 100 of the file, and 40 of the wheel test, at up to 12 workers). Its cause is not established, and it should not be read as shown to be a race or to be fixed. If a Clear Queue test fails intermittently, investigate it.
- **One slow unit test, unrelated to this change.** In the last full gate run, `wheel.test.ts` ("the pointer ends in the middle of the winning segment…") hit the 5 s default timeout at 5042 ms, once. It takes about 1.3 s normally and passed in the immediate full re-run (872 passed, 1 skipped) and in 4 further runs of the file. That file and the code it tests are unchanged by Phase 6.1. The cause is not established (**Assumed**: a transient machine slowdown).

## Limits and decisions to confirm

- **Undo does not survive a reload.** That is the established in-memory behavior for every queue change, and it means a clear that was not undone before the page is reloaded or closed is final. The owner kept that architecture (2026-12-02) and asked for the confirmation to say so: it ends "You can undo this until the page is reloaded or closed, under the usual Undo rules."
- **The wheel starts over with the turn (decided 2026-12-02: keep the restart).** The earlier brief asked to preserve the wheel's result history; the owner withdrew that requirement. The dashboard wheel's results, song pool and shuffled order live in memory only, belong to the turn by the approved Phase 6 design (a result is cleared when the wheel closes, and everything restarts whenever Now Playing changes or a song is completed), and are not in the saved session at all. A clear leaves nobody Now Playing, so it ends the turn and the wheel restarts, exactly as removing the last singer already does. Nothing was lost that was ever saved, and nothing of the wheel can be restored by Undo. A [browser test](../tests/browser/clear-queue.e2e.ts) records this. Clear Queue ends the turn, so resetting the wheel's temporary pool, order and results is correct and consistent with removing the last singer. The turn lifecycle is unchanged and Clear Queue has no special case.
- **A timer that is paused rather than running** is handled the same way: nobody is Now Playing afterwards, so the timer is reset and shows it is unavailable. A browser test starts the timer, pauses it, clears, and checks that it is unavailable with no Resume control, then that Undo leaves it inactive rather than paused.
- **A screen reader and keyboard walk** of the new item and dialog were not done beyond the role-based tests, and the dialog and menu are the existing components.
