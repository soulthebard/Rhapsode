# Browser regression tests

A small set of end-to-end checks for whole-app behavior that the Node tests cannot reach: what a manager does, what gets saved, and what gets copied. Rules for queues, identity, parsing, export, and storage are tested with Vitest under `src/`. Add them there.

## Commands

Run these from the repository root. One-time setup after `npm ci` downloads Playwright's headless Chromium:

```powershell
npx playwright install --only-shell chromium
```

Run all browser tests:

```powershell
npm run test:browser
```

Run one file:

```powershell
npm run test:browser -- import-review
```

Look into a failure, using the path printed with it:

```powershell
npx playwright show-trace test-results/<folder>/trace.zip
```

Each run makes a production build, serves it on port 4319, and stops that server afterward. It will not reuse a server that is already on the port. To use another port, set `RHAPSODE_E2E_PORT`:

```powershell
$env:RHAPSODE_E2E_PORT = '4555'
```

Watching a run in a visible window (`--headed`) also needs the full browser, from `npx playwright install chromium`. The installer may remove cached browser builds that no installed copy of Playwright uses. Set `PLAYWRIGHT_SKIP_BROWSER_GC=1` to keep them.

`npm test` runs only Vitest. `npm run typecheck` and `npm run lint` cover this folder and `playwright.config.ts`.

## What is covered

| File | Scenarios |
| --- | --- |
| `announcement-recovery.e2e.ts` | A failed Advance & Copy advances once, and Retry copy, on the dashboard and in the expanded preview, writes the same text without advancing again. A later queue or settings change cancels the retry and says so |
| `song-browser-layout.e2e.ts` | In the expanded desktop panel the song results take all the room the panel has, with the search and source button above and Confirm song and the cast-discard warning below, and only the results scroll. They follow the window as it is resized, and the browser adds no height to the dashboard. A window narrower than 840 px or shorter than 600 px keeps the results at 13 rem |
| `share-link-format.e2e.ts` | A new link is the compact encoding 2, and opens for a recipient with an empty profile without the sender's preferred display name, which the session file does not contain either. The preferred display name survives a refresh and a full backup and restore. An encoding 1 link made by the earlier version opens, and a truncated link, an unknown encoding and a mislabelled one are refused with the saved data unchanged |
| `import-review.e2e.ts` | Cancel changes nothing and clears a shared link. A save from another tab blocks replacement until it is reviewed again. Replacement keeps order, directory, and settings, adds only new singers, and leaves the timer inactive. A rejected file and an identity conflict change nothing |
| `discord-import.e2e.ts` | The three entry points start the importer in their modes, and entered work is kept until the manager discards it. Template only saves one new template and changes nothing else, and hostile announcement text stays text. Both saves the session, directory, and template together and shows both in the confirmation, and a write that fails saves none of it. A review made stale by another tab must be checked again. Corrections are made by keyboard, survive a source edit, and a whole import is finished from the keyboard. Resolving a provisional identity in Both updates the queue and announcement previews together. At 320 px with touch, the review fits and can be tapped through |
| `announcement-text.e2e.ts` | Now Playing and Next in Line are mentioned by ID where a singer has one and written as the unescaped `@username` where not, with no warning, and nobody else is pinged. The Rendered view, the Exact text, and the copied text agree. An older backup that saved a mention format restores, migrates to version 6 without it, and is mentioned by ID. The Holding section appears only while someone is held, in every view and in the copied text |
| `performance.e2e.ts` | A new song selects Solo, Advance records it, and Undo brings it back. A group cast is saved and copied in the approved format with an ID mention, kept through Solo and a reload, and cleared by a new song. Cancel keeps the committed cast, an empty cast is valid, and a failed copy keeps the saved cast and Retry copy writes it. Return from hold follows the saved preference through a reload and a rotated queue. A custom catalog song can be cast. Browsing, searching, filtering, picking and Cancel never change the committed song, mode or cast, and confirming a different song starts Solo with an empty cast. Custom performance roles are renamed and removed in the casting dialog with their singers kept, and a role renamed in the catalog keeps its singers |
| `final-turn.e2e.ts` | Several singers marked for removal show a compact indicator that is saved and cancellable, and a held singer keeps the mark. Cancel on the Advance confirmation changes nothing, Keep & Advance clears the mark and rotates, and Remove & Advance removes the singer from the session and keeps the directory, and Undo restores them. Skip and Hold never remove. Advance & Copy copies only after the confirmed change is saved, and a failed copy keeps it and can be retried. With one singer left, removal empties the queue and Undo restores them with their mark and song, and one singer with a song finishes it, stays, and resets the timer |
| `edit-singer.e2e.ts` | Edit singer replaces Correct username in every menu. Username, Discord ID, aliases and the dashboard name are edited together without moving anyone, keeping a removal mark and Holding, with the chosen name beside the username at the same row height, kept through a refresh and shown in Holding, the directory and casting. Announcements keep the ID-first mention. Going back to the username, renaming and removing aliases, a taken username and an invalid alias are handled |
| `add-singer-nickname.e2e.ts` | Nickname and Discord ID share the second row and stack when narrow. A nickname is saved as an alias that autocomplete and casting find at once, refused when it is not a valid alias, and does not change the announcement |
| `wheel.e2e.ts` | The dashboard wheel is a launcher that opens a modal and never draws or chooses on its own. Defaults are the 40 released songs with the Cut Song Saga available and off, with all, some and none shown. Searching changes only what is listed. Empty and small pools say why. A spin is still running at 2,999 ms and finished at exactly 3,000 ms, and lands under the pointer. Pick 3 is three 3-second spins of three different songs, with the full wheel back afterward. Reduced motion holds the disc still and keeps the same timing. Choosing commits, and spinning and filtering write nothing. A different song over a cast warns first, and the same song is not offered. Close and reopen keeps songs and order and clears results, and Advance restores the defaults. Native fullscreen, with the browser's real request and no stub, works for the dashboard's wheel container and the public page: state, focus, Tab containment and Escape (leave first, then close) are checked. A refused or unsupported request falls back to a window-filling view with an accurate note and state kept. The wheel stacks in a narrow window. A character includes or excludes every song they sing. Songs already performed can be left out. A selection link shows its text, copies it, and opens the public wheel with those songs, and unreadable links say so. Pick 3, the filter tree and choosing a result work from the keyboard alone. The public wheel works alone, copies a title, resets, and opens no database or manager data. A second Escape that arrives while fullscreen is still closing makes the browser close the dialog itself, and the wheel must follow and open again. Every saga has the color of its approved palette on the disc, in the filters and on result cards, in both wheels |
| `clear-queue.e2e.ts` | Session options → Clear queue… asks first, counting the singers (Now Playing, waiting, on hold) and saying the directory, history and settings stay. Confirming empties the queue in one write with the directory, templates, catalog and settings unchanged, and Undo restores the order, the held singer and the session exactly. The cleared state survives a reload, and Undo history does not (it is in memory). Cancel and Escape change nothing, and with nobody queued the item is listed, unavailable and says why. A queue of only held singers clears. A running timer stops, and a paused timer is reset, with Undo leaving it inactive. A group performance with its cast and a performance-specific role clears with the queue, the completed songs stay, and Undo restores them. The wheel, which belongs to the turn, starts its order over after a clear, and none of its state is saved. The announcement preview follows the clear and the Undo. A failed write leaves every singer displayed and nothing saved, and Retry then clears it, or Discard keeps the queue. A save from another tab blocks the clear until the latest data is loaded and the action repeated |
| `branding.e2e.ts` | Both pages link the favicon, the apple-touch icon and the manifest, which are served as images and JSON, and each PNG is the size its name says. The built stylesheets ask for no weight above 600, no all-caps text and no network font. Every visible face on the dashboard, Settings and the public wheel is Marcellus 400 (the wordmark only) or IBM Plex Sans 400, 500 or 600. The mark and the icon links are the same in light and dark |
| `theme.e2e.ts` | A new installation follows the system and a saved choice overrides it, an appearance change is immediate and never fades, a saved Fixed palette, intensity and foundation survive a reload, every mode change saves, an earlier backup keeps its theme and Dark appearance, Adaptive follows only a committed song (not browsing, filtering or an unconfirmed pick), a section assignment applies and persists, a wheel result that is not chosen changes nothing, a committed palette change fades its colors for 300 ms and not under reduced motion, the public wheel never reads the saved theme, and the queue works in a light, immersive palette. |
| `palettes.e2e.ts` | The header sun/moon toggle (immediate, explicit, persisted, keyboard, queue untouched). The three core foundations with Neutral staying Graphite and Palimpsest in Fixed at Immersive and Subtle. The palette library: the three groups, create, validation that blocks or only warns, the color picker staying a small square, duplicate and edit, section assignment from Songs and Settings, and delete naming what depends on it and resolving it, a mid-tone custom accent keeping readable text on the filled button at rest, hover and pressed, and keyboard-only use of the editor and the delete confirmation (focus entering, trapped, returning, and landing on New palette after a delete). The fullscreen intensity in native fullscreen and the window-filling fallback, Inherit, and returning on leaving. The public wheel's Appearance popover: defaults, focus opening on the chosen radio, device-local persistence, no manager palettes, Reset wheel keeping it, nothing in links, and fullscreen keeping the page's palette. |
| `wheel-sound-choice.e2e.ts` | The tick sound is Knock by default, also with only the old mute key stored or a bad stored value. Choosing Ratchet or Classic persists across a reload, plays the chosen voice (told apart by the audio layers started) and carries to the public wheel, which stores only `rhapsode.wheel-tick` and the mute key and opens no database. Hear plays an audition, is refused while muted or spinning, and is stopped by a spin or by closing. The Settings card auditions and persists the choice, and the choice is not in a downloaded backup. A browser that cannot save the choice still uses it for the visit and says so. It tells the voices apart by patching `OscillatorNode.start` and `AudioBufferSourceNode.start` separately, because the buffer source has its own `start` |
| `wheel-ticks.e2e.ts` | In **real time**, not on the fake clock, a spin on a 3, 18 and 50 song wheel queues each tick for the moment its slice boundary passes the pointer (median within 10 ms, 90th percentile within 30 ms), ticks are at least 27 ms apart on the audio clock and none follows the result, and closing the wheel mid-spin, in its dialog, in the window-filling view or in native fullscreen, stops every tick. It records `AudioScheduledSourceNode.start` and the disc's rotation from before the page runs, so it shows when a sound was queued, not what a speaker produced. A page too busy to run is allowed to drop a late tick, so these tests do not assert how many ticks arrive; the unit tests do |
| `dashboard-layout.e2e.ts` | The Song workspace is level with Now Playing and as tall as the queue, at about two thirds and one third. Now Playing has no visible Next in line on the desktop and the queue marks it, and the two parts sit side by side. Type sizes start inside the approved ranges and grow with the window, a larger root font size makes text larger and never smaller, and nothing overflows sideways. Narrow windows stack the workspaces. At default font sizes from 125% to 300% the text only grows, the layout reflows, and nothing is clipped or runs off the side. Long usernames (`fixtures/long-names.backup.json`, 32 characters) wrap at their separators and are never cut off, in a phone window and at 200% zoom on half a monitor |
| `data-and-input.e2e.ts` | A reload restores the queue. An exported backup restores the same data. An unsaved, hostile template draft is not saved, creates no elements, and requests nothing remote. A partial bulk add keeps what it could not add and undoes in one step |

## Conventions

- **Isolation.** Each test gets a new browser context with its own IndexedDB and local storage. No persistent context or personal browser profile is used.
- **Fictional data only.** Fixtures are in `fixtures/`. Tests seed the app by restoring `workspace.backup.json` through Settings, as a manager would, so seeding uses the app's own validation.
- **Guards.** Every test also fails on a page error, a console error, or a request outside the app's address. Such requests are blocked before they leave.
- **Clipboard.** `writeText` is replaced inside the page, can be made to fail, and records what it was given. The system clipboard is never read or written.
- **Assertions.** Check behavior through roles, accessible names, visible messages, copied text, and saved data. Do not assert pixel sizes. Wait with Playwright's assertions rather than fixed delays. Retries are off, so a flaky test shows up.
- **Saved data.** `savedRecord` reads IndexedDB directly, so "nothing changed" means nothing was written. It is the one place that depends on the storage layout.
- **Names.** Use `*.e2e.ts`. Vitest would also run `*.test.ts` or `*.spec.ts`.
- **No Node types.** The project does not install `@types/node`. Fixture paths are relative to the repository root. Add the dependency only with the owner's approval.

## What these tests do not show

- Only Playwright's headless Chromium is driven. Firefox, Safari, desktop Chrome, and Edge are not.
- The clipboard is simulated, so these tests cannot show that a real browser allows a copy.
- Files are given to the file input, so the system file picker is not exercised. Downloads are captured by Playwright.
- The app is a local production build. A deployed address, the repository subpath, and a handoff between two browser profiles are not covered.
- Keyboard reach, focus order, drag and drop, touch, timer expiry, and sound are not covered, and layout capacity only through the ranges in `dashboard-layout.e2e.ts`, except that the wheel tests use the clock rather than real time (apart from `wheel-ticks.e2e.ts`), use the browser's real fullscreen only in the native-fullscreen tests (headless Chromium, so the browser's own Escape handling is not exercised: a key event reaches the page instead, see the [supplemental report](../../docs/phase-6-refinement/supplement.md)), and never play audio, and that the importer is finished once by keyboard, and its review is tapped through at one narrow size with emulated touch. Neither is an audit of focus order or touch targets.
- The write failure in the importer tests is made by replacing `IDBObjectStore.put` once inside the page. It shows that nothing is saved when the write fails, not how a real disk or quota failure behaves.
- Role and name locators are not an accessibility audit. No scanner or screen reader runs, and nothing here establishes WCAG conformance.
- Discord is not involved.
- A tick is a voice's layers started together, and Knock, the default, starts several, so `wheel-ticks.e2e.ts` groups starts within 10 ms before it counts ticks. Name `Fullscreen` buttons with `exact: true`: the in-screen "Exit fullscreen" also contains the word, and a wait on the substring is satisfied while fullscreen is still open.
- Do not decide what to press from a one-time `count()` or `isVisible()` right after a click that saves: the panel updates when the save returns. Wait for the new state first (the retained-cast test was flaky for this reason, see the [final report](../../docs/phase-6-refinement/final/README.md#5-retained-cast-test-cause-established)).
- `wheel-ticks.e2e.ts` is the one file that waits in real time (about 4 s a test), so it is the most sensitive to a busy machine. If one fails only under many workers, check it alone before changing it.
- Tests depend on visible wording and accessible names. An intended wording change needs a matching test change.
- These tests are not in CI. The deployment workflow runs lint, type-check, the unit tests, and the build, but not these. They run only when someone runs them.

When added, they had been run on one Windows 11 computer, including a clean copy of the repository on that computer. They had not been run on another computer or operating system.

Keyboard and focus checks and dashboard capacity checks were deferred until later work needs them. See the [backlog](../../docs/backlog.md#deferred-refinements-and-product-questions). Broader release verification remains [Phase 8](../../docs/roadmap.md#phase-8--release-verification-and-official-deployment).
