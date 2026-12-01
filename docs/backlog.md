# Backlog

These checks and refinements can be scheduled independently of the Phase 3.5 handoff. The [roadmap](roadmap.md) tracks approved phase scope.

## Outstanding verification and inputs

- [ ] **Manual Discord mention feasibility.** Follow the existing [manual paste matrix](discord-feasibility.md) with consenting test accounts. Record the client, version, platform, date, rendered mention, and notification behavior. Keep the existing username default and experimental ID mode pending the result.
- [ ] **Actual background-tab readiness test.** Start the timer in a desktop browser, put the tab in the background, and return before and after the deadline in separate runs. Verify elapsed time and expiration. Phase 3 tested delayed callbacks in the embedded browser, which continued to report the document as visible.
- [ ] **Physical speaker verification.** Manually start the timer in a browser with sound enabled and confirm the expiration tone is audible on the target device. Record the browser and device and whether the visual cue appears.
- [ ] **Temporary GiraWheel fallback URL.** Obtain the original link from the project owner and verify it in the preview and copied Markdown. Keep it available until Phase 6 is complete.

## Phase 6 wheel release checks

- [ ] Verify the dashboard and public wheel use the same component, selection logic, and catalog. Check the exact 3,000-millisecond spin, immediate result, shuffle, and original-order restore in both views.
- [ ] Open exported Rhapsode wheel links for different musicals and configured song selections. Verify the public wheel works in a clean browser profile and leaves manager data inaccessible and unchanged in a browser profile with a saved session.
- [ ] Retire the GiraWheel fallback at Phase 6 completion after the public wheel and export links pass release checks. See the [approved wheel requirements](requirements.md#9-randomized-song-wheel) and [Phase 6 roadmap](roadmap.md#phase-6--themes-hardening-and-github-pages-release).

## Deferred refinements and product questions

- Consider whether to signal stale tabs proactively. The current revision check already rejects stale writes and asks the manager to load the latest saved data.
- During Phase 9, observe whether managers need changes to queue placement, keyboard focus after mutations, copy feedback, or half-monitor scrolling. Prioritize what affects a live session.
- Review long announcements in the intended Discord workflow. Phase 3 warns at the standard message limit and leaves the copy decision to the manager. Automatic splitting remains an open product choice.
