# Rhapsode — Handoff 01.1: Phase 4 Implementation Refinements

**Status:** Design refinements approved; implementation and verification pending.  
**Authority:** Supplements Rhapsode — UI/UX Specification: Handoff 01 (`docs/ui-ux.md`).  
**Audience:** Claude Code, Codex, project maintainers and design reviewers.  
**Basis:** Phase 4 implementation review of 24 supplied screenshots, reported measurements, and six explicitly approved review batches.  
**Purpose:** Resolve the identified usability, responsive layout, consistency and content issues before formal Phase 4 visual approval.

## 0. How to use this handoff

This document is a change specification, not a replacement product specification or a new design project. Handoff 01 and the existing functional contracts remain authoritative except where a specific design refinement below supersedes them. Preserve the working behavior of the application. Do not interpret an illustrative layout, estimated dimension, or proposed visual treatment as permission to change queue semantics, persistence, identity resolution, or export contracts.

The correction register contains 42 stable identifiers, R-01 through R-42. The detailed sections explain their intended behavior; the register provides a traceable index. Several items intentionally overlap (for example, the advisory treatment in R-04 and R-24); implement the shared behavior consistently rather than creating separate fixes. Verification items are not requests to invent missing functionality. Conditional items require inspection of the existing implementation before determining whether a change is necessary or readily feasible.

### Requirement status

- **Correction:** observed defect, misleading content, or deviation from an approved design requirement. Correct before visual approval.
- **Refinement:** explicitly approved design change to implement in this pass. Estimated dimensions are starting budgets, not rigid heights or universal breakpoints.
- **Protection:** preserve existing functional or design contracts while making changes.
- **Conditional:** inspect the implementation; correct only if the stated condition applies. R-26 may be deferred if substantial architectural work is required.
- **Verification:** demonstrate the expected behavior with appropriate tests and browser review; report failures and limitations.

A correction may also involve verification. Minor aesthetic refinements are approved within the scope of this handoff, but should not trigger disproportionate architectural work. Any exception should be documented for the maintainer rather than silently omitted.

## 1. Review basis and unchanged design baseline

The Phase 4 report states that lint, strict TypeScript checking, production build and 292 tests pass, including the original 154 regression tests. These are reported results, not independently rerun by the Design Lab. All 24 supplied screenshots were visually reviewed in six batches. Static screenshots do not establish runtime correctness, accessibility conformance, clipboard fidelity, focus behavior, or persistence. No repository was inspected or modified in the Design Lab review.

The implementation captures the visual identity successfully. Preserve:

- Marcellus Regular wordmark and IBM Plex Sans operational typography, geometric lyre branding, approved Laurel and Graphite core themes and nine approved EPIC saga palettes. Do not redesign or substitute fonts or palette values.
- Restrained dark surfaces, flat queue rows, subtle dividers, gold highlighting for Next in Line, and stable visual hierarchy across themes.
- Standard waiting row height of 38 CSS px, standard queue username size of 15 px, current-singer size of 24 px and readiness countdown size of 32 px. Preserve existing mouse and touch sizing modes, including the larger touch targets. Do not make a compact row-density mode a prerequisite for reaching the capacity goal.
- The existing header, dedicated Share Session access, adjacent Session Options control, responsive labeled/icon navigation and clickable brand return path.
- On-demand single/bulk singer addition, existing directory and identity-resolution logic, active queue and Holding semantics, placement actions, Undo and all established safeguards.
- Readiness timer ownership by the current singer, inactive default, configured duration defaulting to 120 seconds, full display, linear progress and 15-second warning. Retain existing Start/Pause/Resume/Stop/Reset behavior and state transitions.
- Advance, Copy and Advance & Copy as separately accessible actions; Advance & Copy remains the dominant recurring operation. Preserve 40 px standard minimum primary action height and larger touch targets. Keep clipboard failure recovery and retained-payload retry semantics.
- Switchable Rendered / Exact Text preview with identical exported content, accessible expanded preview, template editing and local-first data handling.
- Snapshot-based sharing, session-only JSON fallback, read-only queue-first review, separate replacement confirmation, recipient directory/settings preservation according to existing contracts, and optional export of the existing session.
- Handoff 01 accessibility requirements, including keyboard region skip links, context-sensitive Ctrl+Z/Cmd+Z, focus restoration, non-drag alternatives, WCAG 2.2 AA target, 320 CSS px reflow target and reduced motion. Maintain 640 CSS px as the minimum comfortable operational desktop width, not a hard accessibility cutoff.

The dashboard remains the primary manager workspace. Do not introduce permanent sidebars, misleading placeholders, or additional decorative panels. Continue the existing visual language rather than rebranding the application.

## 2. Dashboard vertical capacity and revised budget

### 2.1 Observed baseline

At 1280 × 800, with 15 waiting and three held singers, the reported layout shows four complete waiting rows and one complete held row. The supplied annotated screenshot and the ordinary populated screenshot corroborate the central space problem. At 960 × 900, six waiting and two held rows are fully visible. At 640 × 600, mouse sizing shows three complete waiting rows; touch sizing shows one complete waiting row. Holding is reached through the shortcut at the narrow size.

| Region | Reported height (CSS px) |
|---|---:|
| Header | 56 |
| Now Playing and timer | 150 |
| Queue heading | 53 |
| Reserved queue feedback (empty in baseline) | 40 |
| Waiting list viewport | 164 |
| Holding including heading | 88 |
| Queue borders | 2 |
| Discord preview including feedback/advisory | 162 |
| Action bar | 57 |
| Gaps | 28 |
| Total | 800 |

The waiting list occupies 20.5% of the viewport. The two feedback allocations together consume 80 px, but the screenshot evidence shows that the export region is **not empty**: a persistent external-wheel-URL advisory occupies its feedback strip. Remove idle space, and change the advisory's information hierarchy when it is genuinely optional; do not simply discard its meaning.

### 2.2 Working height budgets

The following model reconciles the approved compact composition, complete Holding rows and adaptive preview collapse. It is an arithmetic estimate, not a measured post-refinement result. All dimensions in CSS pixels.

| Region | Current | Compact preview | Collapsed preview |
|---|---:|---:|---:|
| Header | 56 | 56 | 56 |
| Now Playing | 150 | 108 | 108 |
| Queue heading | 53 | 44 | 44 |
| Idle queue feedback | 40 | 0 | 0 |
| Waiting viewport | 164 | 305 | 319 |
| Holding | 88 | 108 | 146 |
| Discord preview excluding feedback/advisory strip | 122 | 92 | 40 |
| Reserved export feedback strip | 40 | 0 | 0 |
| Action bar | 57 | 57 | 57 |
| Borders and gaps | 30 | 30 | 30 |
| Total | 800 | 800 | 800 |
| Complete waiting rows at 38 px | 4 | 8 | 8 |
| Complete held rows at 38 px | 1 | 2 | 3 |

The compact example has only 1 px of spare waiting-row height beyond eight rows (304 px). Real rendering can change the result. A result of seven waiting rows with all three held rows visible is also reasonable. Eight waiting singers with Holding expanded is an exploratory usability goal, not an inflexible release threshold. Report actual capacity and reasons for meaningful shortfalls. Do not force the target at the cost of readability, focus visibility, accessibility, clipping, or functional controls.

At 640 × 600 touch sizing, aim for roughly three to four complete waiting rows in ordinary operation if achievable through these reductions alone; this is also an exploratory goal. Do not shrink touch targets. The exact height of an existing touch row must be verified in the browser; approximately 48 px was inferred from the screenshot.

### 2.3 Now Playing (R-02, R-09, R-10)

Approved Option B: compact horizontal composition on desktop. The current singer and current-singer actions form the first group, Next in Line forms the adjacent group, and the readiness timer forms the third group. Preserve the action association already present in the implementation: Skip, Hold, Boot and the additional contextual control belong directly to the current singer, not the next singer. Do not remove any supported action.

Illustrative structure (not a pixel-exact wireframe):

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Now playing                 Next in line            02:00       Inactive │
│ marrow.lark                 tidewright              ━━━━━━━━━━━━━━━━━━━ │
│ [Skip ▾] [Hold] [Boot] […]                           [Start] [■] [↻]     │
└──────────────────────────────────────────────────────────────────────────┘
```

- Aim for 104–112 px total height at typical desktop widths; 108 px is the working budget. Around 12 px padding is a reasonable starting point.
- Preserve 24 px current identity, 32 px countdown and existing standard 36 px controls. Timer controls may remain beneath the countdown, as the screenshot review preferred. A timer label/status must be available visually or accessibly as appropriate. Keep the running/inactive/paused/expired geometry stable.
- At constrained widths, allow the Next in Line group to return beneath the current singer, or use a natural two-row layout; do not force the desktop height. Permit long identities and enlarged text to wrap/reflow or be truncated with accessible complete-value access.
- Do not reserve rows for empty optional performance information. Future song/casting information may justify modest expansion and responsive reflow.
- Empty state: display “No current singer” once; use a distinct timer status such as “Unavailable” instead of repeating it. Preserve disabled controls and appropriate explanatory context. The actual export content may still report an empty session as required by the template.
- Restore the approved restrained danger treatment for Boot, without changing its ordinary reversible behavior or implying permanent directory deletion. Semantic text/icons must meet contrast requirements.

### 2.4 Feedback allocation (R-01, R-03, R-04, R-24)

Supersedes any interpretation of Handoff 01 that requires permanently reserving visible feedback strips. Stable ordinary geometry is still required; empty reserved strips are not.

| Feedback type | Intended placement and behavior |
|---|---|
| Idle | No visible reserved message region in queue or export area. |
| Routine queue success | Brief status within existing queue heading or equivalent contextual region; persistent Undo remains available. |
| Copy success | Brief status within preview header or equivalent export region; preserve existing success timing (approximately 2.5 seconds as approved in Handoff 01). |
| Reversible queue mutation | Contextual acknowledgement and persistent Undo, with relevant action context where available. |
| Nonblocking configuration advisory | Compact informational disclosure within existing controls/metadata; full explanation reachable. |
| Clipboard failure | Persistent visible error and Retry Copy/manual-copy recovery, including distinction between advance success and copy failure. |
| Invalid input | Inline explanation beside affected input. |
| Persistence or consequential error | Persistent actionable feedback; additional space or focused review surface as needed. |

Do not cover queue entries, focused elements or primary actions with floating notifications. Do not clip essential status information simply to keep the height unchanged. At constrained widths, a temporary inline message may expand the layout rather than overlap controls. Error/recovery states may consume additional space intentionally. Keep live-region announcements available independent of their visible layout; do not reserve visible space solely to mount an accessible live region. Routine updates are polite; no repeated timer-tick announcements.

**External song-wheel link:** the screenshots show the persistent message “Add the external song wheel URL to include the link.” If omission is nonblocking under the existing exporter contract, use informational rather than warning semantics, e.g., “Wheel link omitted” with a keyboard- and touch-accessible explanation. It must be clear that the link is omitted, not that copying has failed. Apply consistent treatment in compact and expanded preview and the editor; retain configuration access. If actual validation requires a warning or blocks export, preserve that behavior and surface the reason. Do not remove the external link feature or implement the native wheel in this pass.

### 2.5 Queue heading and Holding (R-05, R-06)

Reduce the standard mouse-sized Queue heading to approximately 44 px (36 px Add Singer control plus modest padding), rather than the observed 53 px. The touch equivalent must accommodate existing larger controls; do not apply a fixed 44 px heading across all modes. Keep the count, Add Singer, unfinished-entry indicator and constrained-width shortcut accessible. Routine feedback may share this region without permanently reserving height.

Preserve the established 38 px standard rows, first-entry highlighting, grip, position, username and contextual actions. Holding remains discoverable, collapsible and separately identifiable.

Change the 35% Holding allocation into a content-aware maximum rather than a rigid allocation. In a normally sized two-list workspace:

- Use a compact heading, approximately 32 px in standard mouse sizing, with an accessible toggle and held count. Scale appropriately for touch and text enlargement.
- Collapsed: heading and count only. Empty: heading and zero count, with concise help if needed rather than a large empty region.
- Expanded: allocate whole rows at rest where practical, show at most three initially visible held rows under the ordinary allocation policy, and use scrolling for more entries. Partial rows during active scrolling are normal.
- Do not allocate additional blank space to Holding solely because the maximum permits it. Favor waiting-list space after the necessary held rows are accommodated.
- Treat approximately 35% of the combined waiting/Holding allocation (excluding the queue heading) as the normal maximum, including the Holding heading. The percentage is a usability limit, not a mandate that makes the heading or held entries inaccessible.

Illustrative standard-sizing allocation: with combined space `S`, heading `H` (about 32), row `r` (38), and `N` held singers, visible held rows in normal expanded mode can be estimated as `min(N, 3, max(0, floor((0.35*S-H)/r)))`. Allocate `H + r*visibleRows` plus any actual borders/spacing, leaving remaining space to waiting. Use actual component geometry in production, especially in touch mode. This is a model, not a prescribed implementation formula. If even one held row cannot fit, the manager must still have an accessible path to view and return held singers; use the constrained-width/short-height fallback below.

### 2.6 Compact, collapsed and expanded preview (R-07, R-08)

Preserve the existing compact preview's intrinsic-width Rendered / Exact Text switch, template access, expansion control and actual bounded content. The desktop preview body is already reasonably efficient; do not aggressively reduce its type or line height.

Add an intentional collapsed state, approximately 36–40 px at standard desktop sizing, retaining preview identification, expansion and template access. Compact is the initial normal preference; the manager can toggle collapsed/compact. Remember that preference locally. At insufficient available height, adaptively collapse instead of squeezing the preview into a sliver of content. Automatic collapse must not overwrite the saved preference; restore it when space permits. Provide a clear user-accessible route to inspect the full announcement at any viewport height.

Correct the clipped second line observed at 640 × 600. At rest, compact preview should display complete lines or content blocks (within its available space) with an explicit indication that more content exists. For arbitrary Markdown with headings or long wrapped lines, choose a useful bounded presentation or collapse; do not hard-clip text through a line. Ordinary scroll clipping while the user scrolls a longer preview is acceptable. Do not alter the underlying announcement to achieve the visual truncation.

Collapse changes visibility only: Copy and Advance & Copy still export the complete announcement. Preserve the mode preference and existing export contract. Pending clipboard failure/recovery must remain visible and actionable even when the preview body is collapsed. Expanded preview remains a dedicated overlay (see §5).

## 3. Responsive behavior and future performance region

### 3.1 Narrow and short windows (R-12–R-15)

Preserve the existing compact header and mouse/touch sizing adaptations visible in the supplied screenshots. The 640 × 600 mouse header is approximately 48 px; touch is approximately 52 px. The existing primary action bar fits well at this width. Do not redesign it unnecessarily.

At constrained widths, reuse the existing Holding shortcut as reciprocal navigation: “Holding (N)” when navigating from waiting to Holding; “Back to queue” when returning. Keep the control's location and dimensions stable where practical, with appropriate accessible names. This is navigation within the same workspace, not a new independent queue view or data mutation.

- Activate Holding: expand if necessary, scroll the correct container, fully expose the heading, and provide an appropriate visible keyboard focus target.
- Back to queue: return to the waiting region; restore the previous valid scroll position where practical. If entries changed, choose a sensible surviving position.
- Return a held singer: retain sensible scroll/focus and existing placement semantics. Keep the shortcut available when needed.
- Resize or change sizing: maintain session state and a valid accessible workspace. In an ordinary persistent shell, navigation must not scroll the entire dashboard beneath fixed regions. In the approved page-scroll fallback, scrolling the page is permitted but focused headings/controls must remain visible.
- Verify sticky offsets, scroll padding/margins, actual scroll container, focus-driven scroll behavior and the ability to navigate back. Removing the empty feedback area alone does not prove the clipping defect is resolved.

When height or zoom makes the fixed shell impractical, prioritize a useful working area and access to all controls. Collapse secondary preview content before shrinking targets. Allow Holding to participate in the workspace scroll at narrow widths. Use the existing ordinary page-scrolling fallback at especially short heights or extreme zoom; keep sticky primary actions only when sufficient useful content remains and no focused control is obscured. Ensure all operations remain reachable at 320 CSS px without horizontal page overflow for ordinary content. Do not impose a new untested height breakpoint; determine actual fit through browser measurements.

Touch verification: ordinary scrolling must not inadvertently trigger reordering; drag handles and contextual controls must have adequate targets; non-drag placement, Return, dialogs, preview collapse, reciprocal shortcuts and clipboard recovery must remain operable. Preserve the existing larger touch sizing (observed 44 px controls and roughly 48 px queue rows) and the existing standard mouse sizing.

### 3.2 Future performance accommodation (R-11)

Preserve Handoff 01's queue-forward 65/35 desktop workspace architecture when the performance region is introduced. Phase 4 may use the entire available workspace for the queue when performance functionality is not implemented. Do not insert fake controls or an empty wheel placeholder merely to demonstrate layout.

The future performance region must have independently bounded height and scrolling; wheel, casting and filter contents must not dictate the minimum height of the entire dashboard or shrink the waiting list vertically in ordinary desktop operation. Keep the approved responsive stacking/collapsible performance approach below the two-column breakpoint. Inspect layout constraints now to avoid an architecture that would make future performance controls unusable. This is structural verification, not a request to implement or finalize the embedded wheel, fullscreen view, standalone public wheel, casting or song selection.

## 4. Singer addition (R-16–R-20)

The existing on-demand shared Add Singer dialog, One singer / Several selector, autocomplete, mixed bulk parsing, identity matching, Ready / Needs attention / Skipped classifications, unknown ID resolution, Return from holding, partial batch completion and unfinished-entry indicator are successful and must remain intact. Existing functional contracts are authoritative; do not replace bulk addition with a different workflow.

### Single addition

Screenshot 08 shows an enabled Add singer button while an uncommitted text query `b` displays highlighted matches already in the queue. This is not proof of a duplicate-add bug: keyboard highlight may differ from a committed selection or the literal typed username. Verify that these states are distinguishable, and that an explicitly selected already-queued identity does not misleadingly offer another addition. Preserve legitimate new-identity entry and existing held/current identity behavior. Provide a clear explanation or appropriate action state for the actual selected identity. Do not change duplicate prevention rules.

### Bulk addition

Move the status totals (e.g., “2 ready · 3 need attention · 2 skipped”) from the scrolling body into the persistent footer; do not unnecessarily duplicate them. Totals must remain accurate and visible while reviewing a long list and while deciding whether to commit ready entries. The Add N singers action continues to reflect ready entries under the existing partial-completion contract. Wrap summary and actions at narrow widths as needed. Keep the header and action footer visible in normal dialog layouts, with bounded body scroll and an accessible fallback for very short viewports.

Preserve the current entry grouping: ordinary ready/skipped rows remain restrained; entries requiring corrective inputs may use amber borders, specific explanatory text and appropriate validation. Verify each removal action has an accessible name/target and identity context. Preserve meaningful unfinished work according to the existing contract, including closing/reopening, changing modes, partial additions, completing entries, clearing the list, returning held singers and revalidation after session changes. Do not invent a new draft lifecycle. Verify focus returns to or follows the appropriate control after mutation.

### Dialog conventions (shared R-18, R-19)

The observed add dialog width is about 544 px, appropriate for its task. Prefer at least 16 px outer viewport margins at ordinary desktop sizes instead of the observed 8 px tall-dialog margins; smaller margins are permitted when space is genuinely constrained. Apply this shared preference to other review and preview dialogs. Preserve a bounded scrollable body, persistent title/footer where usable, and no focus clipping beneath persistent regions. A textarea leaving the view when the user scrolls is not by itself a defect; keyboard return must bring its focus indicator and input into view. Validate actual touch targets and short-window behavior.

## 5. Discord export and template editor (R-21–R-27)

### 5.1 Expanded announcement preview

Screenshots 11 and 12 show the same 632-character announcement in a dialog approximately 656 px wide. Rendered mode occupies about 784 px of height; Exact Text occupies about 613 px. The roughly 171 px height difference relocates the mode switch and footer and is inconsistent with the approved stable preview geometry.

Use a shared, content-aware, viewport-bounded dialog structure for both modes. Preserve the approximate 656 px maximum width, use the shared desktop margin preference, and keep title, mode switch, preview viewport and footer in stable positions when switching modes. The initial height may adapt to content and viewport; short announcements need not occupy the maximum height. Internal preview scroll must expose the complete announcement. Do not allow native textarea resizing to disrupt dialog geometry. Adjust dimensions on actual viewport/content changes as needed, not just because the user changes representation. Preserve focus on the mode control when switching.

Add a direct **Copy announcement** action in the expanded preview, primary within that dialog; Close becomes secondary. Exact Text retains Select all text for manual copying. Copy must use the complete generated exact announcement, including offscreen content, and never advance the queue. Keep the dialog open after copy; provide local success feedback and persistent actionable failure feedback. Reuse existing clipboard/recovery behavior appropriately, distinguishing any current announcement from a retained failed payload. Preserve selectable exact text and accessible manual fallback. Do not replace or weaken the dashboard's existing Retry Copy contract.

Keep character count and local-rendering disclaimer. The existing rendering approximation is successful; do not try to duplicate Discord's entire UI. Preserve headings, lists, emphasis, escaped usernames and other supported formatting. R-04/R-24 apply to nonblocking wheel-link advisory in this dialog and the editor as well as on the dashboard. Do not suppress actual errors or content omissions.

### 5.2 Template editor

Retain the centered approximately 768 px content column, Template and format / Customize / Saved announcement preview organization, immutable default template and named custom templates, template and mention selectors, external wheel URL configuration, source textarea, field insertion, save/discard operations and ordinary page scroll. These are meaningful distinct groups, not unnecessary cards. Detailed template-authoring redesign is deferred.

- **R-23:** reuse the intrinsic-width segmented control already successful in dashboard, expanded preview and Add Singer. Correct the editor preview switch stretching to the width of its card. It may share its heading row at wider sizes and wrap below at narrower sizes. Preserve readable labels and touch targets.
- **R-25:** provide accessible field explanations for the existing insertion controls, using compact contextual help or a small reference. Verify insertion at the intended caret/selection position. Descriptions must match the exporter implementation: `{{current}}` current singer; `{{next}}` next singer; `{{queue}}` remaining waiting singers according to the actual exporter rules; `{{held}}` held singers; `{{wheel_link}}` configured external wheel link. Do not change whether Next is excluded from queue text or alter placeholder parsing.
- **R-26 — conditional:** if the existing renderer can accept unsaved template content without mutating application state and without substantial architectural changes, add a Preview draft action, preferably reusing the expanded preview. Clearly label it as an unsaved draft; it must not save, activate or change the current dashboard announcement. Retain the saved-announcement preview and its honest labeling. If substantial architectural work is necessary, defer draft inspection to the detailed template-editor phase and record the reason. This conditional feature is not a Phase 4 visual-approval blocker when properly deferred.

**Import Existing Design** remains approved future scope. The existing customization/creation section has a plausible future entry point for that action, but no placeholder button, parsing, mapping or import flow is required in this pass.

### 5.3 Verification

Verify the same exact announcement is produced in either mode and on dashboard/expanded preview; copy includes every character, newline, whitespace and Markdown escape in the generated payload. Select all text must select only the announcement. Render consistently across the dashboard, expanded preview and editor. Preserve the exact text for export; safely render supported formatting without arbitrary script/HTML execution or automatic remote-resource loading; unsupported formatting remains readable. Unsaved edits do not affect the active announcement. Verify save/discard feedback, field insertion and focus, dirty navigation handling, clipboard success/failure, retry and manual copying, including a failed Advance & Copy that has already advanced. Retry must not advance again. Preserve current singer, timer and Undo during ordinary editor navigation. Static screenshot evidence of matching character counts and escaped/unescaped underscores is encouraging but not proof of full clipboard fidelity or Discord compatibility.

## 6. Session portability (R-28–R-34)

### 6.1 Share Session

Batch 5 explicitly approved **preserving the existing Share Session hierarchy**, rather than adopting the exploratory snapshot-first redesign. Retain its anchored roughly 384 px popover, title and privacy disclosure first, single-line session summary, timestamp, selectable link field, character count, primary Copy session link, secondary Export session file and Close. Continue distinguishing a point-in-time snapshot from a live connection. Sharing does not modify the active session, and recipients maintain their independent local copy. Do not add an account requirement, cloud session storage or synchronization.

Preserve Phase 3.5 limits and contracts, including the reported 2,000-character link warning, 16,000-character link cutoff, 500-singer and 128 KiB payload limits. Confirm exact units and boundary behavior against the implemented serializer. Verify snapshot freshness when the session changes while sharing, manual copy access on clipboard failure, and the session-only JSON fallback. Do not silently change a link already presented for sharing; use the existing freshness/refresh contract. The screenshot's `localhost:5302` origin is expected in isolated development, not a proven defect. Verify a deployed share link resolves to a recipient-accessible application origin; do not claim a localhost link is usable by another device. File export remains available when URL portability is impractical.

### 6.2 Incoming review

Preserve queue-first review, read-only numbered waiting list, current singer and Next in Line, separate Holding list, timestamp, detailed directory reconciliation, persistent action footer and bounded scrolling. The observed 656 px dialog width is appropriate; apply the shared 16 px desktop margin preference.

Add a compact directory-impact summary near the top, after current/next information and before the potentially long waiting list. Show meaningful counts (e.g., “11 matched · 1 new singer” for the supplied example) and indicate that an existing session requires replacement confirmation when applicable. Make unresolved conflicts immediately apparent. Provide a direct Review details / Review conflicts action that navigates to the actual detailed reconciliation or blocking conflict section within the same dialog and exposes a logical visible focus target. Keep the complete review available and do not hide conflict details behind an inaccessible jump or omit the queue order.

The action remains disabled for blocking conflicts or duplicate identity mappings until resolved under the established rules. Do not automatically resolve ambiguous matches. Directory changes commit only with the accepted import according to the existing contract. No separate onboarding wizard for first-time managers; when there is no existing session requiring replacement, direct import after review remains the appropriate path. Do not assume the supplied nonconflicting populated-recipient screenshot proves these other states.

### 6.3 Replacement confirmation

Retain the approved separate final confirmation step within the existing dialog flow (not stacked modals), with Back, Cancel import, Export current session file, and an explicit danger-styled Replace session action. Keep the outlined danger treatment that works well in the screenshot. Initial keyboard focus must favor safe action or explanatory content, not destructive confirmation.

Use consistent terminology: Now Playing, Waiting and Holding. Avoid ambiguous “16 active” when the actual state is one current singer plus 15 waiting. Show concise summaries of both the recipient's current session and the incoming snapshot, using actual identities and counts. The screenshot example is:

| Current session | Incoming session |
|---|---|
| Now Playing: marrow.lark | Now Playing: quill_ember |
| 15 waiting · 3 on hold | 9 waiting · 2 on hold |

Suggested confirmation language, adapted to the actual state: “Your current queue and Holding area will be replaced. Undo history will be cleared, and the readiness timer will be inactive. Your existing directory records, catalog, templates and settings will remain saved.” This is illustrative copy; include all actual consequential state affected by the implementation and do not imply that absent features or nonexistent performance data are being replaced. If performance data exists in future, explain its actual treatment. Do not omit a genuine affected-data category simply to shorten the dialog.

Preserve the optional **Export current session file** safeguard, preferably as a clearly secondary contextual action above the confirmation footer, if that helps keep footer actions focused. It must export the recipient's current session, not the incoming one. Explain its session-only scope; timer, Undo and other excluded data are not preserved by this file. Do not require export before replacement. Export success/failure must not change the current session or lose the staged import review.

### 6.4 Verification

Verify normal and long links, fallback and invalid/oversized inputs; first-time/empty recipient and populated recipient; large queues; identity conflicts and duplicate mapping; Back retaining review state; Cancel preserving existing session and timer; stale revisions requiring renewed review; explicit replacement; import failure preserving or accurately reporting local state under actual persistence guarantees; successful import preserving order and directory/settings, resetting timer inactive and clearing Undo; applicable URL-fragment cleanup. Verify persistent footer, heading navigation and focus at narrow and short viewports. The existing tested portability contracts are authoritative, not the illustrative examples.

## 7. Secondary screens (R-35–R-42)

### 7.1 Compact singer directory

The supplied collapsed directory records occupy approximately 184 px without aliases and 214 px with aliases, showing only three complete records at 1280 × 800. The user approved replacing this repeated-card presentation with a compact searchable identity list. This is a targeted scalability improvement, not a new identity-management system.

- Retain the centered content column and clearly labeled search. Use a single bounded list or similarly restrained list presentation with subtle dividers rather than one large management card per singer. Ordinary page scroll remains appropriate.
- Target roughly 56–64 px for ordinary collapsed entries; allow natural expansion for content, accessibility or touch sizing. The 38 px operational queue-row requirement does not apply to directory rows. A theoretical 10 visible records at 1280 × 800 is an illustration, not a rigid requirement.
- Username first, with nickname, alias information and Discord ID as subordinate metadata. Preserve full details through accessible expansion or editing. Long aliases/IDs must not obscure actions; wrap or truncate with accessible full-value access.
- Keep Edit directly accessible and move less frequent Merge identity… / Delete singer… into a contextual menu with accessible name and target size. Apply restrained semantic danger styling to Delete. Preserve all existing merge/delete validation and confirmations; describe the actual effects on active/held singers if applicable. Directory deletion is not Boot and must not inherit its immediate reversible operational treatment.
- Add a compact matching-record count. Retain existing username/alias/ID search and verify nickname support against the established identity-search contract. Distinguish no results from empty directory. Preserve search and sensible scroll/focus position while editing or after save/delete/merge. Do not add advanced filters, sorting menus, pagination or bulk directory management as part of this pass.

Illustrative collapsed record:

```text
marrow.lark                                          [Edit] […]
Lark · ID 1000000000000000101
───────────────────────────────────────────────────────────────
tidewright                                           [Edit] […]
Tide · Alias: TideWright#0042
```

### 7.2 Retain inline editing

Batch 6 explicitly approved **inline editing**, not the alternative edit dialog. Reuse the existing current username, optional Discord ID, optional nickname, multiline alias form and validation. Expand the selected identity within the list. Favor one expanded editing surface at a time where compatible with the existing contract, with save/discard/cancel handling so switching records or navigating cannot silently lose meaningful edits. Clear primary Save singer hierarchy; provide an appropriate cancel/discard path. Preserve keyboard focus and avoid disruptive scrolling when forms expand or close. Do not convert editing to a modal or rewrite directory data logic merely for compactness.

### 7.3 Settings

Preserve four-section organization (Appearance, Preferences, Application data, About), existing centered approximately 768 px form column, radio-based core theme selection, explicit timer-duration saving, backup scope disclosure, font licensing and ordinary page scrolling. These cards represent distinct tasks and are appropriate; no sidebar or new settings hierarchy.

- R-40: use intrinsic numeric field sizing for readiness timer duration, e.g., approximately 100–120 px at standard sizing with the unit “seconds” and adjacent Save duration button. Allow responsive wrapping, retain visible label, default 120 seconds, validation limits, and next-Start/Reset application behavior. Do not change configured duration or lifecycle.
- R-41: clarify local-first information-sharing copy as needed, subject to actual implementation. Suggested wording: “Rhapsode stores your session and application data locally in this browser. It does not automatically upload your saved session data or post announcements to Discord. Sharing a session link or file transfers the included information to its recipient.” Use only statements verified against the implementation. Avoid interpreting local-first as a claim that hosting makes no network requests. Preserve existing backup disclosure and font licenses.
- Do not add saga swatches, adaptive/fixed/neutral controls, artwork generation, or inactive future controls solely for completeness. Existing Laurel / Neutral (Graphite) selection is acceptable for current implemented scope. The approved wider theme architecture is still authoritative for its later implementation phases.

### 7.4 Secondary navigation and functional continuity

Preserve the active-navigation accent indicator and consistent header/brand return path. Verify the approved read-only active readiness indicator on secondary screens (running, paused or expired; selecting returns to Now Playing); screenshots showed only the inactive case and do not prove omission. Ordinary navigation must preserve active session, timer, Undo, applicable clipboard recovery, settings and working context. Verify save/discard behavior, explicit destructive confirmation for directory deletion/merge, and full backup restore review/confirmation. Session-only exports and full backups remain clearly differentiated. Keep visible form labels and contextual feedback without idle reservations.

## 8. Consolidated correction register

The following IDs retain the six batch approvals. “Approved” is a design status, not proof that implementation is complete. Conditional details are identified explicitly; verification applies to every implemented correction.

| ID | Batch | Type | Approved requirement / resolution | Section |
|---|---|---|---|---|
| R-01 | 1 | Correction | Remove permanently reserved visible idle feedback strips from queue/export; retain accessible announcements. | 2.4 |
| R-02 | 1 | Refinement | Compact horizontal Now Playing (Option B), 104–112 px desktop target; reflow as necessary. | 2.3 |
| R-03 | 1 | Refinement | Integrate routine clipboard feedback into existing export regions; allow persistent error recovery. | 2.4 |
| R-04 | 1 | Conditional refinement | Demote genuinely nonblocking optional wheel-link advisory to compact information. | 2.4 |
| R-05 | 1 | Refinement | Compact queue heading, approximately 44 px in standard sizing. | 2.5 |
| R-06 | 1 | Refinement | Content-aware Holding maximum (~35%, whole rows at rest, bounded scrolling). | 2.5 |
| R-07 | 1 | Refinement | Adaptive preview collapse, explicit control and remembered preference. | 2.6 |
| R-08 | 1 | Correction | Correct clipped compact preview lines/content at constrained sizes. | 2.6 |
| R-09 | 1 | Correction | Remove redundant empty-state status copy. | 2.3 |
| R-10 | 1 | Correction | Restore restrained danger-colored Boot treatment. | 2.3 |
| R-11 | 1 | Protection / verification | Future performance workspace has independent bounded scrolling; no new feature implementation. | 3.2 |
| R-12 | 2 | Correction | Correct Holding shortcut scroll alignment; fully expose heading. | 3.1 |
| R-13 | 2 | Refinement | Reciprocal Holding / Back to queue shortcut, restore valid scroll position where practical. | 3.1 |
| R-14 | 2 | Protection | Preserve existing touch-sized controls/rows and standard density. | 3.1 |
| R-15 | 2 | Verification | Touch scrolling, placement, focus and responsive behavior. | 3.1, 9 |
| R-16 | 3 | Conditional correction | Verify highlighted vs selected autocomplete state and duplicate-related action availability; correct misleading state if present. | 4 |
| R-17 | 3 | Refinement | Move bulk-entry totals into persistent footer. | 4 |
| R-18 | 3 | Refinement | Prefer 16 px desktop dialog margins with responsive exceptions; reuse consistently. | 4, 5, 6 |
| R-19 | 3 | Verification | Keyboard focus, dialog scrolling, corrective inputs and touch targets. | 4, 9 |
| R-20 | 3 | Protection / verification | Preserve and verify unfinished-entry handling under existing bulk-add contract. | 4 |
| R-21 | 4 | Correction | Stabilize expanded preview geometry across Rendered / Exact Text modes. | 5.1 |
| R-22 | 4 | Refinement | Copy announcement within expanded preview; keep manual selection and failure recovery. | 5.1 |
| R-23 | 4 | Refinement | Intrinsic-width preview switches consistently, especially in editor. | 5.2 |
| R-24 | 4 | Refinement | Apply R-04 consistently in expanded preview/editor, conditional on nonblocking status. | 2.4, 5 |
| R-25 | 4 | Refinement / verification | Accessible dynamic-field descriptions; correct caret/selection insertion behavior. | 5.2 |
| R-26 | 4 | Conditional | Unsaved draft inspection if readily supported; otherwise explicitly defer without blocking approval. | 5.2 |
| R-27 | 4 | Verification | Render, clipboard fidelity, focus, save behavior, session continuity. | 5.3, 9 |
| R-28 | 5 | Refinement | Early compact directory-impact and conflict summary, retaining queue-first review. | 6.2 |
| R-29 | 5 | Refinement | Direct in-dialog navigation to detailed changes or conflicts. | 6.2 |
| R-30 | 5 | Correction | Consistent Now Playing / Waiting / Holding counts and terminology. | 6.3 |
| R-31 | 5 | Correction | Replacement disclosures reflect actual affected data, no misleading absent performance data. | 6.3 |
| R-32 | 5 | Refinement | Concise current-versus-incoming replacement comparison. | 6.3 |
| R-33 | 5 | Protection | Retain and clarify optional existing-session export safeguard. | 6.3 |
| R-34 | 5 | Verification | Link portability, snapshot freshness, import variants, scrolling and accessibility. | 6.4, 9 |
| R-35 | 6 | Refinement | Compact searchable directory identity list rather than repeated large collapsed cards. | 7.1 |
| R-36 | 6 | Refinement | Username-first hierarchy, subordinate identity metadata. | 7.1 |
| R-37 | 6 | Refinement | Direct Edit; Merge/Delete in contextual menu, existing safeguards intact. | 7.1 |
| R-38 | 6 | Protection / refinement | Retain inline identity editing, appropriate save/discard behavior. | 7.2 |
| R-39 | 6 | Refinement / verification | Directory result counts; search, metadata overflow and focus restoration. | 7.1 |
| R-40 | 6 | Refinement | Intrinsic timer-duration input sizing. | 7.3 |
| R-41 | 6 | Conditional copy refinement | Clarify local-first and sharing wording consistent with verified behavior. | 7.3 |
| R-42 | 6 | Verification | Navigation continuity, readiness indicator, destructive confirmations and backup restore. | 7.4, 9 |

**Additional explicit Batch 5 decision:** preserve current Share Session popover hierarchy. **Additional explicit Batch 6 decisions:** compact identity list, inline editing, minor Settings refinements approved. Do not implement unchosen alternatives. R-11 retains the architectural verification previously approved in Batch 1; its ID is not to be reused for later findings.

## 9. Post-refinement verification and approval gate

Handoff 01's existing acceptance criteria remain applicable except for the explicit refinements above (notably feedback reservation, preview collapse, compact Now Playing, Holding allocation, and directory presentation). Run the full current test suite, including the original 154 regression tests, and lint, strict TypeScript checking and production build. The reported baseline is 292 passing tests; additional tests may increase the count. Do not treat unchanged count as proof of coverage. Add or update coverage for changed behavior without removing meaningful regression coverage. Record actual results rather than assuming the reported baseline remains true.

### 9.1 Responsive test matrix

Use actual CSS viewport dimensions, not physical monitor dimensions. Test with real locally bundled fonts loaded, default standard sizing and touch sizing where supported. Use fictional data in isolated test sessions; do not modify a real manager's queue. Capture comparable screenshots and measurements before/after using the same fixture, viewport, palette and sizing mode. Include populated, empty and active-timer cases.

| Viewport | Primary check |
|---|---|
| 1920 × 1080 | Maximum content width, layout balance, long identities, responsive header. |
| 1280 × 800 | Primary baseline: 15 waiting, 3 held; expanded and collapsed Holding; compact and collapsed preview; measured region heights. |
| 960 × 900 | Half-monitor workflow, current/next/timer fit, waiting and held capacity. |
| 840 × 800 | Two-column accommodation boundary; no imposed empty performance region. |
| 720 × 800 | Stacked workspace and shortcut access. |
| 640 × 600 | Mouse and touch variants, reciprocal shortcut in both directions, preview collapse and primary actions. |
| 390 × 844 | Narrow header, wrapping controls, all dialogs and directory forms usable. |
| 320 × 640 | Accessibility reflow, no ordinary horizontal page overflow or lost actions. |
| 960 × 400 | Short-window fallback, useful content space, focus not obscured by persistent regions. |

Also exercise 200% text enlargement and 400% browser zoom from an appropriate starting viewport; keyboard-only operation; screen-reader announcements; reduced motion; both implemented core palettes and any other supported palette/intensity combinations. Do not claim conformance from automated scans alone. Check actual contrast of text, semantic states, controls and focus indicators, including hover/pressed/focus transitions. Preserve Handoff 01's stricter 4.5:1 ordinary/large text design target and 3:1 meaningful control/icon/focus contrast targets. Use actual supported target sizes; no inaccessible hover-only actions.

### 9.2 Scenario-based acceptance checks

These checks supplement the original Handoff 01 criteria. Grouped checks intentionally cover multiple register items; implementation notes should map findings back to stable R-identifiers.

| Check | Related IDs | Expected evidence |
|---|---|---|
| V-01 Standard dashboard geometry | R-01–R-08, R-14 | Measured region heights and complete-row counts at 1280 × 800, with 15 waiting and 3 held. Both preview states and Holding states captured. Standard rows remain 38 px. No idle feedback strips. Report meaningful shortfalls from exploratory capacity goal rather than forcing dimensions. |
| V-02 Current singer and timer | R-02, R-09, R-10 | Current/next distinction, associated Skip/Hold/Boot/menu, all timer states including final 15-second warning, unchanged ownership and default duration. Empty status not repeated; Boot danger styling legible. |
| V-03 Routine and exceptional feedback | R-01, R-03, R-04, R-24 | Routine success does not reserve blank height or obscure controls. Nonblocking advisory compact and understandable. Actual error visible; retry and manual fallback reachable even collapsed. Accessible announcements do not steal focus. |
| V-04 Holding allocation | R-05, R-06, R-12, R-13 | Test 0, 1, 2, 3 and many held singers with short and long waiting lists. Whole rows at rest where practical; count and additional entries accessible. Heading fully visible after shortcut, reciprocal return and valid restored scroll/focus. |
| V-05 Preview collapse and reflow | R-07, R-08, R-15 | Manual preference persists; adaptive collapse does not overwrite it; returns when space permits. No half-cut line at rest. Expanded preview and recovery reachable, full export unaffected. |
| V-06 Touch and short viewport | R-12–R-15 | Mouse and touch screenshots at 640 × 600, larger targets preserved; ordinary scrolling does not accidentally drag; non-drag placement usable. At extreme short height/zoom, page-scroll fallback does not hide actions or focused elements. |
| V-07 Performance accommodation | R-11 | Inspect layout constraints to verify independent future performance scroll and height ownership. Document structural evidence without adding a fake working feature. |
| V-08 Single addition | R-16, R-19 | Literal text vs keyboard highlight vs selected identity distinguished; already-present identities do not misleadingly offer duplicate additions; valid new additions still work. |
| V-09 Bulk addition | R-17–R-20 | Status counts persist in footer while scrolling, correct ready count, partial completion, unresolved entries retained according to existing contract. Verify input focus, corrective fields, removals, clear list, close/reopen, mode switch and return from Holding. |
| V-10 Dialog and preview geometry | R-18, R-19, R-21, R-23 | Consistent margins where space permits, title/footer usable, mode switch does not resize/recenter expanded preview. Intrinsic editor switch, no keyboard focus clipped under sticky header/footer. |
| V-11 Clipboard/export | R-22, R-24, R-27 | Direct Copy announcement in expanded preview never advances queue; full exact payload both modes, offscreen text included; local feedback, Select all text, error and retry. Test failed Advance & Copy followed by retry without duplicate advance. |
| V-12 Template editing | R-25–R-27 | Descriptions accurate; insert at caret/selection; save/discard and navigation preserve active session. Draft preview, if implemented, explicitly unsaved and nonmutating; otherwise record deferral reason. Safe Markdown rendering and no automatic remote loads. |
| V-13 Sharing | R-33, R-34 | Existing popover hierarchy retained; actual complete link, selectable fallback, freshness, warning/cutoff behavior, JSON export. Deployed origin usable by recipients or deployment-specific limitation explicitly recorded. |
| V-14 Import review | R-28, R-29, R-34 | Early impact summary accurate, detail/conflict navigation visible and focusable, complete ordered queue inspectable, conflicts/duplicates block import. Empty/first-time and populated recipients handled appropriately. |
| V-15 Replacement | R-30–R-34 | Actual current/incoming summaries; no misleading performance-data copy; correct affected/preserved data; export existing snapshot, Back, Cancel, stale revision and successful import all meet contract. No stacked confirmation modal. |
| V-16 Directory | R-35–R-39 | Compact rows and username-first metadata, direct Edit and accessible menu. Search counts and empty/no-match states correct. Inline edit retains validation, save/discard, focus and filtered list context. Merge/delete maintain explicit confirmations and data integrity. |
| V-17 Settings and navigation | R-40–R-42 | Intrinsic duration field with units, unchanged timer behavior, truthful local-first copy, backup scope and restore safeguards. Secondary-screen timer indicator active when appropriate; navigation preserves queue/timer/Undo. |
| V-18 Accessibility and identity | All | Keyboard reachability and skip links, contextual Undo, focus restoration, dialog semantics, contrast, targets, reflow, screen-reader status behavior, reduced motion, stable identity. No font/palette redesign. |
| V-19 Regression and release build | All | Lint, strict TypeScript, production build and complete tests pass, including original regression suite. Document any failures and resolution. |

### 9.3 Suggested review evidence

A review report should make visual approval straightforward, not merely state that changes were made. Suggested evidence (report what was actually performed):

- A disposition for every R-ID: implemented, preserved/verified, conditional/not applicable with reason, or explicitly deferred with reason. R-26 deferral is permitted; do not silently defer mandatory defect corrections.
- Before/after height tables at 1280 × 800; 960 × 900 and 640 × 600 mouse/touch capacity counts. Count only complete rows at the resting scroll position. Record Holding and preview expansion state and any visible error/advisory. Include screenshots of representative default and error states.
- Screenshots of corrected Holding navigation, active readiness timer, empty state, bulk-add persistent summary, both expanded preview modes, editor switch, import early summary and replacement comparison, directory collapsed/inline edit and Settings.
- Test results for focus, keyboard, touch, accessibility, clipboard failure and import states. Document limitations of any checks that could not be performed. Automated accessibility scans and a manual keyboard walkthrough are complementary, not substitutes.
- Explicit note on the conditional draft-inspection decision, any contract reconciliation, and future performance accommodation.

These evidence suggestions consolidate the prior approved formal verification matrix; they do not prescribe a test framework or require a new application feature. Static screenshots are suitable for presentation review, not proof of all interaction behavior.

### 9.4 Formal Phase 4 approval gate

Phase 4 remains awaiting formal visual approval. A successful refinement pass must correct the observed defects, implement the approved targeted refinements, retain existing functional and design contracts, and provide credible verification. The capacity goals (approximately eight waiting singers with Holding expanded at 1280 × 800, approximately three to four at 640 × 600 touch) are exploratory. A shortfall is a review finding to investigate, not an automatic failure if the result is demonstrably usable and preserves accessibility. Conditional draft inspection is not a blocker when properly deferred. Do not claim the handoff itself grants visual approval; the maintainer reviews the actual refined implementation.

## 10. Superseded interpretations and deferred scope

| Earlier interpretation / exploration | Handoff 01.1 resolution |
|---|---|
| Stability requires permanently visible reserved feedback height | No idle visual strips; stable routine feedback, intentional expansion for meaningful recovery. |
| Next in Line occupies a separate lower line at all widths | Adjacent desktop group; responsive fallback below current singer as needed. |
| Holding uses rigid 35% allocation, including partial rows | Content-aware maximum; whole rows at rest and accessible scrolling fallback. |
| Compact preview is always visible | Adaptive collapsed state with remembered preference, complete overlay and visible recovery. |
| Expanded preview can size differently in each mode | Stable geometry across modes and direct copy action. |
| All directory actions visible in separate large cards | Compact identity list, direct Edit, contextual Merge/Delete, retained inline editing. |
| Numeric settings fields stretch to fill available space | Intrinsic width appropriate to content. |
| Exploratory snapshot-first Share Session layout | Not chosen; preserve current hierarchy. |
| Exploratory edit dialog | Not chosen; preserve inline editing. |
| Optional palette swatches or fully elaborated Settings theme picker | Deferred. |

Keep the following outside this refinement pass: detailed catalog management; song selection/casting and performance region design; native embedded/fullscreen/standalone wheel implementation (preserve the prior exact 3,000 ms spin and Shuffle/Restore original order decisions for its phase); adaptive/fixed theme controls, saga palette presentation and local artwork theme generation; final branding production polish; Import Existing Design parser/mapping/review; broader template authoring redesign; advanced directory filtering, pagination and bulk management; future decorative microinteractions and real-world VC iteration. Preserve existing functionality while deferring detailed visual design. Do not expose nonfunctional future controls.

## 11. Review limitations and decisions requiring implementation inspection

This handoff is grounded in the approved review discussion and supplied screenshots. It does not independently verify repository contents, original functional contract details, or current test execution. The original Handoff 01 document was not reopened for this consolidation; references to it use the established decisions in the review conversation. The implementation and original specification should be reconciled if a detail is ambiguous, without silently changing behavior.

Specifically verify whether the wheel-link omission is genuinely nonblocking; whether autocomplete highlight differs from selected identity; actual touch row sizing and focus/scroll behavior; exact existing bulk-add draft and clipboard retry lifecycle; field insertion/export semantics; snapshot refresh and serializer limits; backup restore safeguards; and whether draft preview is readily supported. The copy and wireframe examples, height estimates, and viewport recommendations are design guidance rather than measured post-change results. No repository edits, commits, implementation prompts, dependency changes or deployments were performed by the Design Lab.

**Handoff 01.1 design consolidation complete. Formal Phase 4 approval pending implementation and review.**
