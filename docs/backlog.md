# Backlog

These checks and refinements can be scheduled independently of phase work. The [roadmap](roadmap.md) tracks approved phase scope.

## Outstanding verification and inputs

The project owner approved Phase 3.5 on 2026-11-30 and moved its real-browser, clipboard, file-picker, Discord, and cross-browser verification to later testing. These checks are non-blocking. [Phase 8](roadmap.md#phase-8--release-verification-and-official-deployment) release verification takes up any still open.

- [ ] **Manual Discord mention feasibility.** Follow the existing [manual paste matrix](discord-feasibility.md) with consenting test accounts. Record the client, version, platform, date, rendered mention, and notification behavior. Keep the existing username default and experimental ID mode pending the result.
- [ ] **Actual background-tab readiness test.** Start the timer in a desktop browser, put the tab in the background, and return before and after the deadline in separate runs. Verify elapsed time and expiration. Phase 3 tested delayed callbacks in the embedded browser, which continued to report the document as visible.
- [ ] **Physical speaker verification.** Manually start the timer in a browser with sound enabled and confirm the expiration tone is audible on the target device. Record the browser and device and whether the visual cue appears.
- [ ] **Temporary GiraWheel fallback URL.** Obtain the original link from the project owner and verify it in the preview and copied Markdown. Keep it available until the corresponding Rhapsode wheel is publicly accessible.
- [ ] **Session links in Discord.** In a private test channel with invented singer data, paste a short session link and one near 2,000 characters. Confirm each stays whole, is clickable, and opens the same review. Record how a longer paste behaves with the manager's account. Record client, version, platform, and date.
- [ ] **Real-browser handoff.** In the managers' desktop browsers, confirm that Copy Session Link reaches the system clipboard on the first click (or through Copy link again), that Download session file writes a file, and that the file picker imports it.
- [ ] **Cross-browser handoff.** Create a link and a session file in one browser and import each in another, covering Chromium, Firefox, and Safari where available. Record browser, version, platform, and date.

## Phase 6 wheel checks

- [ ] Verify the dashboard and public wheel use the same component, selection logic, and catalog. Check the exact 3,000-millisecond spin, immediate result, shuffle, and original-order restore in both views.
- [ ] Open exported Rhapsode wheel links for different musicals and configured song selections. Verify the public wheel works in a clean browser profile and leaves manager data inaccessible and unchanged in a browser profile with a saved session.
- [ ] Resolve the external wheel link and wording discrepancy. [Requirements section 5](requirements.md#5-discord-export) shows "Open the song wheel for this selection." The default export still uses the earlier full-Epic-wheel wording for the temporary external link.
- [ ] Refine the reduced-motion wheel presentation in the Design Lab before Phase 6.
- [ ] Check that reduced-motion spins in both views keep the 3,000-millisecond duration and immediate result without substantial rotation.
- [ ] Replace the GiraWheel fallback only when the corresponding Rhapsode wheel is publicly accessible, which may be after Phase 6 is complete. Open each exported link from outside the manager's own setup before switching, and keep the working public link otherwise. See the [wheel link rules](requirements.md#wheel-link-replacement) and [Phase 6 roadmap](roadmap.md#phase-6--embedded-and-standalone-song-wheels).

## Approved non-blocking refinements

Approved for the backlog on 2026-11-30 and not yet implemented. Neither identity update may happen automatically.

- [ ] **Adopt an incoming username.** When a shared Discord ID matches an existing directory record, let the recipient explicitly adopt the incoming username. Without that action, the stored username stays.
- [ ] **Save a shared Discord ID.** When a manager associates a shared singer with an existing name-only record, let them explicitly save the shared ID to it. Without that action, the record stays unchanged.
- [ ] **Extend session snapshots with later features.** As performance, casting, performance history, and catalog features are implemented, include the relevant data and referenced custom catalog entries in a new snapshot version. This is part of [Phase 5](roadmap.md#phase-5--song-catalog-and-character-casting). See the [version guidance](handoff.md#architecture-and-conventions).

## Deployment

- [ ] **Optional early preview, Phase 4.5.** A GitHub Pages preview may be deployed after Phases 4 and 4.1. See its [prerequisites and checks](roadmap.md#phase-45--optional-early-preview-deployment). Until managers share an app address, use session files between setups.
- [ ] **Official deployment, Phase 8.** Complete [release verification](roadmap.md#phase-8--release-verification-and-official-deployment), including a handoff on the deployed site.

## Deferred refinements and product questions

- **Existing numeric usernames.** The current input saves an unmatched raw Discord ID as a numeric username, until the [Phase 4 singer input rules](requirements.md#singer-input) are implemented. Those rules cover new input. Decide whether Phase 4 should also point out such records already saved. Managers can correct them in the Directory.
- **Pasting a link into Rhapsode.** A field that accepts a pasted link would let a recipient import a link made at another address. Session files cover this today.
- **Session file name.** Downloads are always `rhapsode-session.json`. Consider adding the creation time if managers keep several.
- **Browser automation.** Handoff browser checks were run by hand and with page scripts. Include a two-profile handoff in the focused Playwright coverage planned for Phase 8.
- Consider whether to signal stale tabs proactively. The current revision check already rejects stale writes and asks the manager to load the latest saved data.
- During Phase 9, observe whether managers need changes to queue placement, keyboard focus after mutations, copy feedback, or half-monitor scrolling. Prioritize what affects a live session.
- Review long announcements in the intended Discord workflow. Phase 3 warns at the standard message limit and leaves the copy decision to the manager. Automatic splitting remains an open product choice.
