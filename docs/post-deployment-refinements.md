# Post-deployment refinements (2026-12-02 to 2026-12-03)

The owner used the deployed release candidate and approved a set of targeted refinements. Each is small, and together they change the persisted format once: the snapshot moves from **schema 7 to schema 8** to hold the choice to leave the wheel link out (§1.4). Earlier data migrates without loss. The owner reviewed the implementation and the review package and accepted all of it on 2026-12-03, and authorized **local commits only**. Nothing is pushed, deployed, tagged or released: the owner must first export a fresh full backup from the hosted schema 7 application, and deployment and the schema 7 to 8 live continuity check will be authorized separately. The V2 prototype is untouched and still Git-ignored.

Evidence labels follow [AGENTS.md](../AGENTS.md#evidence): **Executed**, **Inspected**, **Reported**, **Assumed**.

## 1. What changed

### 1.1 Inline result actions (both wheels, and the Song browser)

- **Wheel results.** The action is in the selected result's own row, for the latest batch and for earlier ones, and the bottom confirmation button is gone. It sits beside the title where there is room and wraps beneath it, inside the same row, in a narrow list (a container query on the results, not a window width). While nothing is selected, the batch heading says where the action will be ("Select a result to choose it." or "…to copy it."). A single Spin still selects its song and a Pick 3 selects nothing, and selecting never commits or copies. [wheel-results.tsx](../src/wheel/wheel-results.tsx), [wheel.css](../src/styles/wheel.css)
- **Dashboard wheel: Choose.** It commits through the existing path and closes the wheel. The cast-discard warning and the "already the selected song" message are in the row, with the action they concern.
- **Public wheel: Copy.** It copies the title directly, so the Select, then Copy title sequence and the separate Chosen section are gone. The button keeps its size and says **Copied** for 1,800 ms, announced through a polite status. A failed clipboard puts the existing message in the row (`The title could not be copied. Select it and copy it by hand.`) and leaves the title on screen. Nothing is copied by selecting.
- **One shared row.** Both wheels, and the standalone page, use the same `Result` component. The action is a *sibling* of the label that holds the radio, because a button inside that label would become part of the radio's accessible name. The button's accessible name stays `Choose “Title”` or `Copy “Title”`, and it is `Copied “Title”` while it says Copied, so the visible text is always in the name.
- **Song browser: Choose.** The bottom Confirm song button and the discard warning footer are replaced by **Choose** in the highlighted song's row, with the same look and wrapping. The row holds the warning. Highlighting, arrowing, searching and filtering commit nothing and do not change the adaptive theme. Enter marks the highlighted song and Enter again chooses it, as before. The panel gets the footer's space back. The results are an ARIA **grid**, not a listbox (§1.7). [performance-panel.tsx](../src/performance-panel.tsx)

### 1.2 One adaptive Song wheel launcher

A single `WheelLauncher` is the last item in the Song workspace, and the compact header button is removed. It is a static picture that opens the existing modal, and holds no wheel state. **Compact** (a bar) while browsing, changing a song, and on constrained or stacked layouts. **Roomy** when a song is committed on the pinned two-column layout: it takes the otherwise unused height, bounded at 22 rem with the picture at most 10 rem, under the mode buttons in Solo and under the cast in Group, and never compresses the cast. With no singer it is roomy. [wheel-launcher.tsx](../src/wheel/wheel-launcher.tsx)

**Handoff 02 conflict, reconciled.** [Handoff 02](handoff-02.md) approved a hybrid (compact header launcher while browsing, larger tile in committed space). The owner's authorization supersedes it. The hybrid's header button and its three-treatment experiment are removed, and the larger tile stays. Nothing else in Handoff 02 changes.

### 1.3 The results scroll into view when stacked

When a draw ends and the wheel and results are stacked, the latest batch is brought into view: after a Spin, and for Pick 3 after the whole sequence has ended (not at the last landing). Results is opened first. It aligns the latest batch, not the history or the bottom, scrolls smoothly unless motion is reduced (the system setting, or the wheel's own Reduced motion or No animation choice), and scrolls immediately otherwise. It does nothing if the batch is already in view or the results are beside the wheel. It never moves focus and never commits or copies, and a reset, a closed wheel or choosing a region cancels it. Stacked is read from the layout (is the results region below the wheel?), not from a width or device, so a narrow desktop window and enlarged text behave like a phone. [reveal-results.ts](../src/wheel/reveal-results.ts)

### 1.4 Rhapsode's wheel is the default for `{{wheel_link}}`, with three named states

The default is `https://soulthebard.github.io/Rhapsode/wheel/`. The link has three states, each saved and named in Edit template under **Song wheel link**, and they replace one another:

| State | What is saved | The link line |
| --- | --- | --- |
| **Rhapsode wheel** (default) | Nothing | The default address |
| **Custom address** | `externalWheelUrl`, used exactly as saved (GiraWheel's or any other) | That address |
| **No wheel link** | `wheelLinkOmitted: true`, and no address | Left out, with no warning and no advisory |

Saving the default address as a custom one stores nothing, and a custom address needs an address (blank is refused, not read as the default). An unusable saved address still warns. The `{{wheel_link}}` field, its wording, selection links and templates are unchanged, and a template without the field is unaffected by any choice. Leaving the link out no longer needs a template edit. [wheel-url.ts](../src/domain/wheel-url.ts), [discord-export.ts](../src/domain/discord-export.ts), [template-screen.tsx](../src/template-screen.tsx)

**Persisted format: schema 8.** The omitted state needs somewhere to live, so the snapshot moved from schema 7 to 8, following the pattern of earlier versions: an optional settings key gated by version, a decoder that accepts schemas 1 to 8 and always returns 8, and no loss. [snapshot.ts](../src/storage/snapshot.ts), [model.ts](../src/domain/model.ts)

- **Existing saved preferences are preserved.** A saved address stays a custom address, no address means the default (as approved in the first pass), and every template and the template in use are untouched. Nothing about an existing profile becomes "omitted".
- **Refused rather than guessed:** schema 7 or earlier data that carries the new key, `wheelLinkOmitted` with any value but `true`, and an address together with the omit choice. The session-sharing format (`rhapsode-session`) has its own versions and is unchanged. Settings are not part of a shared session.
- **Focused premortem.** *Failure: a person who saved "No wheel link" in a build that writes schema 8 opens an older build.* An older build refuses schema 8 as unsupported and shows its unreadable-data screen, the same as for any version bump, so the standing rule applies: never roll back by redeploying an older commit, fix forward ([phase-8a.md](phase-8a.md#11-decisions-and-what-remains-open)). Nothing is deployed, and the hosted site, at schema 7, reads no schema 8 data. *Failure: a restore of an old backup loses the choice.* Backups made before this change carry no choice to lose, and a backup made after it round-trips the choice (tested). *Failure: omit and an address both saved.* The decoder refuses it, and every command that sets one clears the other.

**What happens to a previously empty wheel address (decided, 2026-12-03).** In the deployed build, no saved address meant the link was left out and an advisory said so, because there was no bundled default. Data saved by that build holds no record of *why* an address is absent: a manager who never set one up and a manager who meant to leave the link out look identical. Rhapsode cannot tell them apart, and does not guess. On reading, **every profile with no saved address becomes the Rhapsode wheel**, as approved for the first pass, so its `{{wheel_link}}` line, which was blank, now writes the Rhapsode link. Consequences, stated plainly:

- A manager who had deliberately gone without the link, and did it by leaving the address empty, will see the Rhapsode link appear after the update. They can restore the omission in one step with **No wheel link** (§1.4), and it is then saved as an intentional choice that no later load changes.
- A template that does not contain `{{wheel_link}}` is unaffected, which is how a manager could omit the link before; so is any profile that saved an address. Nothing is rewritten in a template.
- Only data saved by the new build can carry an intentional omission. There is no intentional omission to preserve in data from an older build, so none can be lost, and none is created by the migration.
- The announcement preview and the copied text show the link as soon as the new build first loads, so a manager sees the change before posting.

**Recovery policy, unchanged: fix forward.** Never roll back by redeploying an older commit. The deployed schema 7 build cannot read schema 8 data. **Required for the next deployment (owner's instruction):** a fresh full backup exported from the live app before the push, and a schema 7 to 8 continuity check after it: open the owner's real data in the new build and confirm the singers, queue, directory, catalog, templates and settings are as they were, that a saved GiraWheel or other custom address is kept (the owner's exact legacy address now follows the default), and that the wheel link choice shows the expected state. Neither has been run, because nothing is deployed.

**The owner's exact GiraWheel address** is now the only entry in `RETIRED_DEFAULT_WHEEL_URLS`. A saved value equal to it, character for character, is dropped when data is read from storage or a backup, so it follows the default; the migration is in the decoder, not a template rewrite. It is not a domain-wide rule: another GiraWheel selection, `https://girawheel.com/` itself, the same address with a character added or removed, and every other address are kept. An intentional omission is a separate saved state and is untouched, as are customized and imported templates.

### 1.5 Navigation and data management

- **Session menu.** The Share session split button and Session options are one **Session** menu: Share session…, then Import session file…, Export session file, Import Discord announcement…, then New session…, with two separators. Same icons, menu component and handlers, and the sharing panel, import review and confirmations are unchanged. The toolbar has one control fewer.
- **Clear queue…** moved to the Queue header's **Queue options** (⋯) menu, using the existing menu. Its entry says "Removes Now Playing, everyone waiting and everyone on hold." It is unavailable, with the reason, when there is no one to clear, and available when only held singers remain. The confirmation, one-step Undo and data-retention rules are unchanged, and it is removed from the Session menu.
- **Data & storage.** Backup and restore are in Settings under **Data & storage** (the former Application data card), which now says a full backup differs from a session export. The Session menu no longer has Backup and restore. The Settings sidebar and category navigation are not implemented.

### 1.6 Default announcement wording

The bundled **Default queue format**'s HOW TO QUEUE section now uses literal Unicode reactions: `🎤` to join (replacing the "any emoji" instruction), `🚪` to be removed, `⏸️` to be put on hold and `▶️` to be taken off hold, each still a `###` line, with the join line ending `*(PINGING BY DEFAULT)*`. The Now Playing and Next in line headings, `{{queue}}`, the conditional Holding section, `{{wheel_link}}` and the mention rule are unchanged, and the footer still links to the Rhapsode wheel (§1.4). It is wording only; nothing reads Discord reactions. The default lives in code and is never copied into saved data, so saved and imported templates are not touched, and choosing **Default queue format** in Edit template (the way back to the default) shows the new text. Bundled text: [discord-export.ts](../src/domain/discord-export.ts); contract: [requirements.md](requirements.md) §5.

Two choices to confirm: the `###` heading marks and the italic around the pinging note are kept because the instruction was to preserve the existing structure and formatting, although the pasted text shows neither; and `⏸️`/`▶️` carry the emoji variation selector (U+FE0F) exactly as supplied, so Discord shows them as emoji.

### 1.7 The Song browser is a grid, so its Choose button is valid

The first version put a Choose button and a note inside a `listbox`, which may own only options, so the structure was not ARIA-valid. It is now the combobox-with-grid-popup pattern: the search field is the combobox (`aria-haspopup="grid"`, `aria-controls`, `aria-activedescendant`), the results are `role="grid"` named **Songs** with `aria-rowcount`, and each song is a `role="row"` with `aria-rowindex` and `aria-selected` on the highlighted one. The row's cells hold the title and context, the highlighted row's Choose button, and its note. The row is named by the song alone (for example "Full Speed Ahead, Troy Saga · track 3, picked" when picked), the button keeps `Choose “Title”`, and a note such as "already the selected song" or the discard warning is the row's accessible description. Where nothing matches, one row says **No songs match.** so the grid is never empty. Nothing visible changed: focus stays in the search field, the arrow keys, Enter then Enter, Escape and Tab (search, source button, then Choose) behave as before, and the layout and wrapping are the same. [performance-panel.tsx](../src/performance-panel.tsx)

Executed (browser tests that query by ARIA role, [result-actions.e2e.ts](../tests/browser/result-actions.e2e.ts)): no listbox or option remains in the Song panel, and no button is inside one; the combobox, grid, row numbering, active descendant, accessible names and the note's description are as described above. The accessibility tree itself was not dumped or run through an automated checker. Not established: how particular screen readers announce a combobox with a grid popup. The pattern is the one the ARIA Authoring Practices describe, but support is less uniform than for a listbox, and no screen reader was run. This is not a WCAG audit.

## 2. Verification

**Executed** (PowerShell, in the working tree, after the last edit; the browser suite runs against a production build on port 4319):

| Check | Result |
| --- | --- |
| `npm run typecheck` (app and browser tests) | Clean |
| `npm run lint` (`oxlint --deny-warnings`) | Clean |
| `npm test -- --maxWorkers=4` | 55 files, 1,280 passed, 1 skipped (the size report that runs only under `npm run bench:links`) |
| `npm run build` | Built |
| `npm run build -- --base=/Rhapsode/` (the hosted build) | Built |
| `npx playwright test --workers=4` | 250 passed, none failed |

No known intermittent failed in the last full run. Earlier full runs in this pass had failures that were mine, not the product's: `session-menu.e2e.ts` waited for a dialog when the announcement importer is a full view, `wheel-link-default.e2e.ts` read a saved record that a new profile does not have, and, in the correction round, one assertion found that saving the default address as a custom one left the form on **Custom address**, which was a real defect and is fixed (the form now shows the choice that is saved). Leftover throwaway screenshot specs were deleted before the last run.

**Correction round (the owner's four items).** Executed:

- **Three-state wheel link.** [wheel-url.test.ts](../src/domain/wheel-url.test.ts) (writes no link and no warning when omitted, only the link line goes, and default, custom and omitted replace one another), [wheel-link-choice.test.ts](../src/storage/wheel-link-choice.test.ts) (schema 7 data and the choice, each state round-tripping through a backup, an address with the omit choice refused, the new key refused at schema 7) and [wheel-link-default.e2e.ts](../tests/browser/wheel-link-default.e2e.ts) (the template screen, including a reload and the refusals). Existing saved preferences are preserved: an address stays custom, none means the default, and templates are untouched.
- **Song browser grid.** The `interface.test.tsx` markup assertions and an ARIA-role browser test (§1.7), with the existing Song-browser tests moved from option and listbox locators to row and grid ones, and the whole suite rerun.
- **GiraWheel address.** [legacy-girawheel.test.ts](../src/storage/legacy-girawheel.test.ts) uses the real retired list and the owner's exact string: read from the saved record, from a backup and from schema 7 data it follows the default and `{{wheel_link}}` renders the Rhapsode link; a second to fifth load and a save/restore settle on the same data; other GiraWheel selections, `https://girawheel.com/`, near misses and other addresses are kept; the intentional omission and both a customized and an imported template (and the template in use) are untouched. The browser version restores a backup holding the address ([fixture](../tests/browser/fixtures/legacy-girawheel.backup.json)), and writes it straight into the saved record, then reloads three times, saves, and reloads again, checking the announcement each time.
- **Review ZIP** outside the repository, below.

**Regression coverage from the first pass.**

- Unit: the default URL, saved and cleared addresses, and exact-match retirement ([wheel-url.test.ts](../src/domain/wheel-url.test.ts), [retired-wheel-url.test.ts](../src/storage/retired-wheel-url.test.ts)); the stacked, in-view and motion decisions ([reveal-results.test.ts](../src/wheel/reveal-results.test.ts)); the new default reaction wording and an unchanged saved template ([discord-export.test.ts](../src/domain/discord-export.test.ts)); and the interface tests for the Session menu and Data & storage.
- Browser: [result-actions.e2e.ts](../tests/browser/result-actions.e2e.ts) (inline Choose and Copy for latest and earlier results, long history, clipboard success and failure, keyboard, narrow rows, the single launcher in the Song workspace, stacked and reduced-motion scrolling for Spin and Pick 3 on both wheels, and the Song browser's Choose), [session-menu.e2e.ts](../tests/browser/session-menu.e2e.ts), and the updated `clear-queue`, `song-browser-layout`, `announcement-text` and `wheel` specs.

**Inspected.** The screenshots in [post-deployment-refinements/](post-deployment-refinements/) were captured from the production build on the seeded workspace and read one by one:

- Wheel results: `wheel-4-pick3-second-selected-desktop-…` (latest, selected, inline Choose), `wheel-6-historical-selected-desktop-…` (a historical result), `wheel-7-long-history-desktop-…` (long history), `wheel-5-keyboard-focus-mobile-…` (focus on the inline button, narrow row), `wheel-4-…-constrained-960x560`, and the standalone wheel at desktop and mobile size.
- Song workspace: no singer, browsing, search highlight on mobile, Solo, Group (also pinned-short), editing with the discard warning (860 px), and constrained height.
- Navigation: the Session menu at desktop and on mobile, Queue options with Clear queue…, and Data & storage.
- Correction round: the Song grid browsing at desktop, already-selected note at 860 px, keyboard focus on Choose on mobile; and the template screen's **Song wheel link** with Custom address (desktop), No wheel link (mobile) and Rhapsode wheel (desktop).

The folder keeps a chosen subset of a larger run: other sizes (960×640, 1280×560, 860×700, 390×844) were captured and read for every Song state and wheel view, but not all are kept. Smooth scrolling is checked in tests by what the page does, not by watching the animation.

**Reported / Assumed.** The default announcement wording (§1.6) was run through the unit tests and the browser announcement spec, not a real Discord client, so how Discord draws `⏸️` and `▶️` is assumed. Nothing here is a visual approval.

**Repository state.** Executed: the pass is committed locally on `main`, on top of `e6acf6d` (a local, unpushed docs commit), after the owner's acceptance and authorization on 2026-12-03. Nothing is pushed, deployed, tagged or released. The V2 prototype's SHA-256 is `76ac2492…db78aa`, as recorded, and it is still Git-ignored and not in any commit. No dependency was added. **One persisted schema version changed: 7 to 8** (§1.4), approved by the owner as a technical decision, with the limitations and the fix-forward recovery policy recorded in §1.4 and §3. The commit hashes are in the repository history and in the hand-off report, not in this file.

## 3. Observations and limits

1. **The GiraWheel address is migrated.** The owner supplied the exact address, and it is the one entry in the retired list (§1.4). It is matched character for character and nothing wider; the real string, not a stand-in, is exercised through the saved record, a backup, schema 7 data and the rendered `{{wheel_link}}`, with repeated loads settling on the same data (Executed, §2).
2. **The wheel-link advisory is dead code.** Leaving the link out is now an explicit choice, so the "link omitted" advisory, `WHEEL_URL_MISSING` and `splitExportNotes` are unreachable from the exporter and left in place (candidate for removal). Because the URL field is disabled unless **Custom address** is chosen, the advisory's "go to the field" action would have nothing to focus, which is another reason to remove it with the rest.
3. **A collapsed Song panel hides its launcher** until the panel is expanded, because the header button is gone. The launcher is the last item in the panel.
4. **A new Pick 3 leaves an older selection in place**, so the inline button can be in an earlier row than the latest batch. Selecting never commits, so nothing is lost, but the button is not always in the newest batch.
5. **The Song browser shows Choose beside the default-highlighted first row** from the start. It commits nothing until pressed. Enter marks the highlighted song and Enter again chooses it, as before.
6. **ARIA.** The Song browser is a combobox with a grid popup (§1.7), which removes the invalid button-in-listbox structure. Screen-reader support for that pattern is less uniform than for a listbox and none was run; this is not a WCAG audit, and automated checks do not establish conformance.
7. **Evidence limits.** The Playwright runs are Chromium against a production build on a fake clock. Real touch devices, a screen reader and real Discord clients were not exercised. Smooth scrolling was checked by behavior in tests, not by watching the animation.
8. **Known intermittents are unchanged and not claimed resolved:** `wheel.test.ts`, `wheel-ticks`, the `palettes.e2e` toggle and the `pick-darts` muting test. Where one failed in a full run it was rerun alone, as recorded in §2.
9. **Screenshots** are in [post-deployment-refinements/](post-deployment-refinements/) (25: the first 19 plus six for the template screen and Song grid). The 19 earlier Song and wheel images were captured before the grid change, which looked the same when compared by eye (no pixel diff was run); the six newest were captured after it. They are evidence of layout, not visual approval.
10. **Schema 8 is a one-way step for an older build** (§1.4 premortem): data saved by this build is unreadable to the deployed schema 7 build, so a rollback is a fix forward, not a redeploy of an older commit.
11. **An unconfigured address and an intentional omission cannot be told apart in data saved before schema 8** (§1.4). Both read as the Rhapsode wheel, so a profile that had gone without a link by leaving the address empty will start writing one until the manager chooses **No wheel link**. This is a recorded, accepted limit, not a defect to fix.
12. **Next deployment needs two things first:** a fresh full backup from the live app, and a schema 7 to 8 continuity check of the owner's real data afterwards. Recovery stays fix forward.
