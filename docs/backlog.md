# Backlog

These checks and refinements can be scheduled independently of phase work. The [roadmap](roadmap.md) tracks approved phase scope.

## Outstanding verification and inputs

The project owner approved Phase 3.5 on 2026-11-30 and moved its real-browser, clipboard, file-picker, Discord, and cross-browser verification to later testing. These checks are non-blocking.

- [ ] **Manual Discord mention feasibility.** Follow the existing [manual paste matrix](discord-feasibility.md) with consenting test accounts. Record the client, version, platform, date, rendered mention, and notification behavior. Keep the existing username default and experimental ID mode pending the result.
- [ ] **Actual background-tab readiness test.** Start the timer in a desktop browser, put the tab in the background, and return before and after the deadline in separate runs. Verify elapsed time and expiration. Phase 3 tested delayed callbacks in the embedded browser, which continued to report the document as visible.
- [ ] **Physical speaker verification.** Manually start the timer in a browser with sound enabled and confirm the expiration tone is audible on the target device. Record the browser and device and whether the visual cue appears.
- [ ] **Temporary GiraWheel fallback URL.** Obtain the original link from the project owner and verify it in the preview and copied Markdown. Keep it available until Phase 6 is complete.
- [ ] **Session links in Discord.** In a private test channel with invented singer data, paste a short session link and one near 2,000 characters. Confirm each stays whole, is clickable, and opens the same review. Record how a longer paste behaves with the manager's account. Record client, version, platform, and date.
- [ ] **Real-browser handoff.** In the managers' desktop browsers, confirm that Copy Session Link reaches the system clipboard on the first click (or through Copy link again), that Download session file writes a file, and that the file picker imports it.
- [ ] **Cross-browser handoff.** Create a link and a session file in one browser and import each in another, covering Chromium, Firefox, and Safari where available. Record browser, version, platform, and date.

## Phase 6 wheel release checks

- [ ] Verify the dashboard and public wheel use the same component, selection logic, and catalog. Check the exact 3,000-millisecond spin, immediate result, shuffle, and original-order restore in both views.
- [ ] Open exported Rhapsode wheel links for different musicals and configured song selections. Verify the public wheel works in a clean browser profile and leaves manager data inaccessible and unchanged in a browser profile with a saved session.
- [ ] Resolve the external wheel link and wording discrepancy. [Requirements section 5](requirements.md#5-discord-export) shows "Open the song wheel for this selection." The default export still uses the earlier full-Epic-wheel wording for the temporary external link.
- [ ] Retire the GiraWheel fallback at Phase 6 completion after the public wheel and export links pass release checks. See the [approved wheel requirements](requirements.md#9-randomized-song-wheel) and [Phase 6 roadmap](roadmap.md#phase-6--themes-hardening-and-github-pages-release).

## Approved non-blocking refinements

Approved for the backlog on 2026-11-30 and not yet implemented. Neither identity update may happen automatically.

- [ ] **Adopt an incoming username.** When a shared Discord ID matches an existing directory record, let the recipient explicitly adopt the incoming username. Without that action, the stored username stays.
- [ ] **Save a shared Discord ID.** When a manager associates a shared singer with an existing name-only record, let them explicitly save the shared ID to it. Without that action, the record stays unchanged.
- [ ] **Extend session snapshots with later features.** As performance, casting, performance history, and catalog features are implemented, include the relevant data and referenced custom catalog entries in a new snapshot version. See the [version guidance](handoff.md#architecture-and-conventions).

## Deployment

- [ ] **Optional early GitHub Pages preview after Phase 4.** It would allow practical testing of session handoffs and queue management before the official release. It needs the repository remote, the final base path, and the owner's authorization to push and deploy. Until managers share an app address, use session files between setups.
- [ ] **Handoff check on a deployed site.** On the first deployment, preview or release, create a link and import it in a second browser profile.
- [ ] **Confirm the release milestone.** On 2026-11-30 the owner described Phase 8 as the formal release and deployment verification milestone. The [roadmap](roadmap.md) places the GitHub Pages release in Phase 6, lists Phase 8 as unassigned, and has Phase 9 follow the Phase 6 deployment. Confirm what belongs to Phase 8 before changing those phases or the timing of the Phase 6 wheel cutover.

## Deferred refinements and product questions

- **Pasting a link into Rhapsode.** A field that accepts a pasted link would let a recipient import a link made at another address. Session files cover this today.
- **Session file name.** Downloads are always `rhapsode-session.json`. Consider adding the creation time if managers keep several.
- **Browser automation.** Handoff browser checks were run by hand and with page scripts. Include a two-profile handoff in the focused Playwright coverage planned for Phase 6.
- Consider whether to signal stale tabs proactively. The current revision check already rejects stale writes and asks the manager to load the latest saved data.
- During Phase 9, observe whether managers need changes to queue placement, keyboard focus after mutations, copy feedback, or half-monitor scrolling. Prioritize what affects a live session.
- Review long announcements in the intended Discord workflow. Phase 3 warns at the standard message limit and leaves the copy decision to the manager. Automatic splitting remains an open product choice.
