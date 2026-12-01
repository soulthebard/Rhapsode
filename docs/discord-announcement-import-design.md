# Rhapsode — Phase 4.1: Discord Template and Queue Importer

**Status:** Interaction design approved; implementation not authorized by this document.  
**Authority:** Supplements Handoff 01, Handoff 01.1 and the approved Holding allocation supplement.  
**Scope:** Assisted local conversion of an existing Discord queue announcement into a personal announcement template, a replacement singing session, or both.

## 0. Reading this specification

This document consolidates the approved Phase 4.1 product requirements and interaction-design proposal, including the five explicit final selections. It is a design specification, not an implementation prompt, repository change, or test report. Phase 4 is closed. Existing design tokens, accessibility requirements, queue semantics, identity-resolution rules, session portability safeguards and persistence contracts remain authoritative unless explicitly extended here.

Requirements describe the approved behavior. Suggested dimensions and example labels are starting values, not fixed CSS or data contracts. Where the implementation's existing capabilities determine the exact solution, inspect them before committing to an approach. Escalate material product-contract conflicts rather than silently changing behavior.

Apply the standing Design Lab quality methodology proportionately. Reuse working components and domain contracts. Separate observed evidence from inference; avoid introducing an additional design round for minor polish.

## 1. Product purpose and boundaries

The importer helps managers adopt Rhapsode using announcements they already use in Discord. It is an assisted conversion tool, not a universal Discord Markdown interpreter, a Discord bot, a remote identity lookup service, or a new template-authoring system. Recognition is local and deterministic. The manager remains responsible for reviewing the interpretation and applying the result.

Templates are personal manager preferences, not community-wide standards. Importing a queue is replace-only; merging sessions is out of scope. Importing a Discord announcement is distinct from importing a structured Rhapsode session link or JSON file.

No changes to the approved dashboard layout, visual identity, typography, palette values, queue row sizes, touch sizing, timer controls, or ordinary queue interactions are required. No third-party service, library, or installation is authorized by the design.

## 2. Approved decisions and mode contracts

| Decision | Approved selection |
|---|---|
| Entry points | Session Options, template editor, empty-queue shortcut |
| Surface | Dedicated review screen with source-input and review states |
| Imported template | Save as a new named personal template and explicitly activate it; retain existing templates |
| Formatting | Reuse existing template capabilities; permit narrowly scoped extensions where necessary |
| Empty queue import | Prevent replacement without at least one valid singer assignment |

| Mode | Saved template | Session | Singer directory | Readiness / Undo |
|---|---|---|---|---|
| Template only | Create and activate a new template | Unchanged | Unchanged; no example identity resolution | Unchanged |
| Queue only | Unchanged | Replace with reviewed queue | Apply only required, reviewed identity changes | Readiness inactive; session-specific Undo cleared on success |
| Both | Create and activate new template | Replace with reviewed queue | Apply only required, reviewed identity changes | Readiness inactive; session-specific Undo cleared on success |

Both is a single atomic application of the template, queue and required directory changes. Neither output may be saved independently if the combined operation fails. Queue-only replacement and its required identity changes must likewise not leave partial saved mutations after failure. Unrelated application preferences, directory records and saved templates remain intact. Previewing or preparing an import is not a saved mutation. No partial import of ready singers is permitted, unlike the ordinary bulk-add workflow.

Template activation changes which saved announcement template is in use. It does not by itself authorize modification of unrelated exporter preferences. If imported formatting requires a template-specific representation of mention style or another previously global setting, reconcile that requirement within the narrowly scoped extension boundary rather than silently changing global preferences.

## 3. Discoverability and navigation

Three entry points lead to the same importer, with different initial mode selections:

| Location | Label | Initial mode |
|---|---|---|
| Existing adjacent Session Options menu | Import Discord announcement… | Queue only |
| Existing announcement template editor, near customization actions | Import Existing Design | Template only |
| Empty queue's contextual help | Import an existing Discord queue | Queue only |

All three modes remain available from each entry point. The entry point is an initial preference, not a restriction. Do not add a permanent populated-dashboard button or another primary navigation destination. Keep Import session file separate and identifiable. Preserve the existing application header and normal navigation conventions.

Leaving an editor with meaningful unsaved work must respect its existing save/discard contract. Opening the importer must not silently discard template edits. Cancel or leave the importer through the established safe navigation conventions, with unsaved-work protection as applicable.

## 4. Interaction flow

The importer has two working states on a temporary dedicated screen. A separate, existing replacement-confirmation dialog is used only when the reviewed import would replace a session requiring confirmation.

```text
Session Options / Template editor / Empty queue
                     |
                     v
              Paste announcement
           Mode + source + Recognize
                     |
                     v
              Review and correct
     Sections / Exceptions / Preview / Effects
                     |
            Apply or Continue to replace
                     |
             [if replacement required]
          Existing replacement confirmation
                     |
               Successful application
```

### 4.1 Source input

- Show the title Import Discord announcement and a short explanation of the three outcomes.
- Provide an accessible mode selector with consequences visible: Template only preserves queue and directory; Queue only preserves the saved template; Both applies the template and queue together.
- Provide a generously sized labeled multiline plain-text input. Accept pasted Markdown or plain text; recommend original Markdown for fidelity. Preserve the source as supplied, including meaningful whitespace. Do not promise to reconstruct formatting already lost before paste.
- Provide character count, Clear text, Cancel and Recognize announcement. Empty/whitespace-only source cannot be recognized. Respect any applicable supported input limits and explain them without truncating source silently.
- Recognition is explicitly initiated, not continuously rerun on every keystroke. Describe local processing and avoid suggesting that recognition already imported data.
- Initial layout: centered form column, approximately 768 CSS px maximum, using existing form typography, spacing and target sizes.

### 4.2 Review and correct

Keep the selected mode, Edit source access, mapping summary, result preview and application controls discoverable. The desktop working layout pairs a flexible mapping region with a result-preview region. The preview is of the staged output, not the current saved state. A wider content budget around 1,120 CSS px is an illustrative starting point.

The footer communicates readiness, blockers and the mode-appropriate action. No idle feedback strips, obscuring toasts or artificial confirmation steps. Corrections and preview changes do not need a separate page. Successful recognition of an entire section does not require a separate confirmation of each entry.

## 5. Section-first recognition and manual correction

### 5.1 Mapping model

Recognition suggests source regions with samples, source location, interpreted role, entry count and review status. Group repeated rows within the same recognized section. Preserve the original ordering and association between source text and suggested mappings so the manager can inspect the basis of a suggestion.

| Mapping | Meaning |
|---|---|
| Current singer | One current identity / corresponding reusable current field |
| Next in line | Reference to the first waiting identity / corresponding reusable next field |
| Waiting singers | Ordered waiting entries, accounting for any separately displayed Next reference |
| Held singers | Ordered Holding entries |
| Static content | Literal source material retained for template conversion where supported; no queue assignment |
| Exclude | Explicitly omit the selected material from the applicable imported result |

Section headings, labels, separators and surrounding formatting remain associated with the source region; they do not require independent mapping fields. Unrecognized material defaults to static, not an inferred singer. Queue-only mode does not turn static text into queue members or save it as a template.

### 5.2 Ordinary section interaction

A recognized region presents its heading or descriptive label, representative source text, interpreted role, count and an expand control. Managers can inspect the complete region, change its role, and expand entries only as needed. Clear success states are understated; ambiguous or blocked regions receive focused explanatory feedback. Use text and icons, not color alone. Do not use uncalibrated confidence percentages.

Changes to a section's mapping update inherited entry mappings and result previews. Individual entries can receive explicit overrides. Those overrides must be visible and must not be silently overwritten by a parent mapping change. Preserve compatible overrides or require an explicit reset; revalidate incompatible assignments. Provide a way to restore the suggested mapping.

### 5.3 Advanced correction (progressive disclosure)

Provide an Adjust section operation for source regions that were split or grouped incorrectly. Support splitting and combining adjacent regions and identifying the singer portion within an inline label. A keyboard-accessible line-range or text-span mechanism is sufficient; no custom drag-and-drop canvas or document-selection engine is required. Provide a non-drag route to all corrections. Retain source context when explaining an error or correction.

Changing the interpretation of a region is not automatically a request to rewrite its heading text. The generated preview must expose any resulting mismatch or formatting normalization so the manager can judge it.

### 5.4 Illustrative example

Source (synthetic, not a parser test result):

```markdown
🎙️ **NOW SINGING:** @marrow.lark
⭐ **UP NEXT:** @tidewright

─── WAITING ───
• quill_ember
• novaharp
• brinecaller

**ON HOLD**
↳ harbor.hymn
↳ glass_trireme

React with 🎵 to join the queue!
```

The intended recognition has five regions: Current, Next, Waiting, Holding and static instructions. The resulting queue contains marrow.lark as current, tidewright first in Waiting followed by quill_ember, novaharp and brinecaller, and two held singers in source order. This is an example of the intended interaction, not a claim that a parser has recognized this source.

## 6. Recognition exceptions and identity resolution

Structure recognition and identity resolution are separate. A confidently mapped singer line can still identify an unknown or ambiguous account.

| State | Treatment |
|---|---|
| Recognized | Editable mapping; quiet status |
| Needs review | Explain ambiguity and show relevant correction |
| Static | Preserve by default for template output; no singer assignment |
| Identity unresolved | Reuse existing identity search/selection/creation conventions |
| Blocking conflict | Explain affected entries and prevent application until corrected |
| Formatting limitation | Identify affected material and show the proposed fallback; only relevant to template output |

Provide an accurate summary and direct navigation/filtering for entries needing attention. Persistent status totals and controls should follow the successful bulk-add pattern. Do not conflate counts of mapping issues, unresolved identities and formatting notices with counts of singers. Do not force a line-by-line review of a recognized section. If a filter removes a resolved issue, manage focus to a sensible visible target and keep the remaining count accurate.

### 6.1 Queue-importing modes

Reuse the established identity resolver for canonical usernames, aliases, nicknames, exact Discord IDs and supported mention syntax. Surface matching context, ambiguous candidate choices, invalid input and the need to provide a username for unknown IDs according to the actual domain contract. Valid new identities may be staged for creation. No directory record is created or modified during review.

Resolve all unresolved identities, conflicting assignments and duplicate membership before application. Offer explicit correction or exclusion of the affected occurrence(s). Do not silently discard a repeated singer, merge identities or choose one assignment on the manager's behalf. Existing membership in the current session is not by itself an incoming duplicate: the proposed session is a replacement, not an addition. Reuse identity matching, not the bulk-add action's current-session skip/return rules or partial-commit behavior.

Summarize matched, new and any other affected directory records using the existing import-review conventions; make blocking identity conflicts discoverable before confirmation. Keep unrelated records intact.

### 6.2 Template-only mode

Example singer identities serve solely as source spans to convert into reusable fields. Do not resolve them against the directory, create records, or surface unknown example IDs as blocking identity errors. Discard their dynamic identity text from the generated reusable template; preview with nonpersistent sample data.

If an uncertain static region contains identity-like text, surface that uncertainty for review so sample singers are not accidentally embedded permanently. Legitimate intentional static mentions and instructions may be retained. Unknown static content is not automatically converted into dynamic content or deleted.

Template structure still needs to be valid even though identity resolution is unnecessary. A template-only import does not require a valid queue assignment count.

### 6.3 Next in Line semantics

Next is a reference to the first waiting singer, not an independent queue position or state.

- A separately stated Next singer followed by remaining waiting entries yields that identity once at the front of the waiting list.
- If the same resolved identity is also the first entry of the stated Waiting list, propose treating the two occurrences as references to the same queue entry. Explain the interpretation visibly; it is not arbitrary deduplication.
- If Next differs from the stated first waiting singer, or its identity repeats farther down, surface the inconsistency for correction before application rather than silently choose the queue order.
- Multiple Current assignments, duplicate membership across Waiting/Holding/Current, and other invalid assignments require correction according to the actual domain rules.
- A missing Current field must not produce a hidden promotion or omission. Preview the actual resulting session under the existing queue invariants, explaining any normalization before application.

Preserve the source's display convention (Next once or additionally repeated as the first list row) in template output where supported. Verify the existing queue placeholder's semantics before deciding whether a narrow formatting extension is needed.

### 6.4 Empty recognition safeguard

Queue only and Both cannot apply if there are no valid singer assignments. A source that cannot be recognized as a queue must lead to corrective review, not accidental empty-session replacement. Holding-only or other valid nonstandard sessions follow the existing domain invariants and the same explicit preview/replacement safeguards. At least one valid assignment is necessary, but not sufficient: all other blocking validation must also pass.

## 7. Formatting preservation and reusable templates

Convert dynamic singer spans into the existing reusable template fields while preserving literal surrounding content wherever reasonably supported. Known existing fields include `{{current}}`, `{{next}}`, `{{queue}}`, `{{held}}`, `{{wheel_link}}`; inspect actual template and exporter contracts before deciding the concrete mapping or extension.

Preserve supported headings, Markdown emphasis, decorative characters, emojis, labels, instructions, links, meaningful whitespace and separator structure. Preserve repeatable Waiting and Holding row styles, including supported prefixes, suffixes, emphasis and regenerated numbering rather than hardcoded sample numbers. Distinguish literal static links from any explicitly mapped existing dynamic field; do not infer a new global wheel URL from arbitrary links.

The example above could use `{{current}}`, `{{next}}`, `{{queue}}` and `{{held}}` within the original labels and section text. This is conceptual: the existing exporter must actually support the required list inclusion, mention and row-format behavior before fidelity can be claimed.

### 7.1 Narrow extensions only

Where necessary, allow bounded template formatting properties to preserve reusable row patterns (e.g., Waiting uses `• `, Holding uses `↳ `). Expose detected styles and the ability to correct them with compact controls. Retain the existing template editor and renderer; do not design a new template language, generalized loops, arbitrary expressions, scripts or a graphical template builder. A concrete schema or syntax is not specified by this design. Extend only when inspection demonstrates a requirement that cannot reasonably be met by the current system.

### 7.2 Limitations and normalization

For mixed per-singer decorations, irregular layouts or unsupported transformations, identify the affected region, show the original and proposed reusable treatment, and allow a supported correction or explicit acceptance of the fallback. Known meaningful loss must not be silently accepted. An explicitly accepted supported normalization does not remain a blocker. Actual invalid templates still cannot apply.

Do not preserve dynamic example-specific annotations as repeated text without review. Regenerate list numbering appropriately. Preserve literal text resembling template syntax safely or disclose unsupported treatment; never evaluate source as arbitrary expressions. Distinguish local rendered-preview approximation from actual export loss: exact text may preserve Discord formatting that the local renderer cannot depict.

Queue-only mode does not require conversion or formatting-fidelity review of a template it will not save.

## 8. Result preview and final actions

Reuse the approved announcement and session review components. All previews reflect the current staged mapping and validation; they do not imply successful application. Any stale/invalid preview must be identified rather than displayed as a valid final result.

| Mode | Required preview | Final action intent |
|---|---|---|
| Template only | Generated announcement with standardized sample singers; inspect reusable template source | Save and use template |
| Queue only | Incoming Current, Waiting order, Holding and directory impact | Import session, or Continue to replace… |
| Both | Incoming queue and directory impact; announcement rendered with that same incoming queue; inspect reusable template source | Import session and use template, or Continue to replace… |

For Template only, use fictional standardized sample data by default; no sample identity is saved. Optional use of the current session as read-only preview data is a convenience, not a requirement. Both outputs must be available to inspect in Both mode; no forced sequential acknowledgements of every correctly recognized entry. Show an accurate effect summary and template name before the final action.

Reuse Rendered / Exact Text toggle, stable preview geometry, safe local rendering, bounded scrolling and expanded announcement inspection where useful. Exact Text is the generated announcement, not reusable template source; provide distinct source inspection. The two display modes refer to the same generated output. Any manual selection or copy affordance on a draft preview must be clearly scoped to that preview and must not advance the queue, change the active template, or imply an applied import.

Template name is required under the existing named-template validation contract. Import saves a new personal template, never silently overwrites a saved template. Resolve name collisions using the existing naming/validation behavior while retaining the new-template requirement. Save and activate explicitly; no Save-only alternative is required. In Both mode the activation occurs only as part of successful atomic application.

## 9. Replacement and transaction safety

Reuse the existing separate replacement-confirmation dialog when the current session meets the existing confirmation contract. Do not create a second independent confirmation system or a nested modal stack. No additional replacement prompt is needed when no session requires replacement.

The dialog compares current versus incoming Now Playing, Waiting and Holding. In Both mode include the current and incoming template names and clearly state that the new template will become active. Use actual affected-data disclosures; do not mention nonexistent performance data. Communicate inactive readiness and cleared session Undo on successful replacement. Preserve existing templates, unrelated directory records and application preferences.

Provide Back, Cancel import, Export current session file, and an explicitly labeled consequential action. Queue only uses Replace session; Both uses Replace session and use template (or equivalent unambiguous wording). Favor safe initial focus; retain the established danger treatment. Exporting the existing session is optional and uses the existing session-only scope; it does not export an application backup, readiness state, Undo, or a staged incoming session. Export failure or cancellation cannot mutate the saved session.

All review corrections, identity creation plans, template drafts and output generation remain staged until successful application. Failed or cancelled imports leave saved data unchanged, including active template and directory. Both mode must not save a template first and then attempt queue replacement as separate observable operations. Do not claim atomicity from UI sequencing alone: establish it using the actual persistence contract and failure tests.

## 10. Draft continuity and recovery

Use a temporary in-memory import draft for this phase. Preserve it across the importer's own states, preview navigation, applicable mode changes and Back from confirmation. No requirement for persistent unfinished pasted announcements, storing the original source indefinitely, or reload recovery.

| Interaction | Expected behavior |
|---|---|
| Edit source | Return to editable source with existing text |
| Recognize again | Preserve corrections only where their source association remains valid; disclose reset or invalidated mappings |
| Switch mode | Retain applicable work; revalidate mode-specific output and errors; do not commit previously staged changes for an unselected mode |
| Resolve identity | Stage the decision; update preview and issue totals without saving records |
| Preview | Inspect draft without activating, saving or advancing |
| Back from confirmation | Retain review draft and relevant scroll/focus context |
| Cancel / leave | Protect meaningful unsaved work from accidental loss; no saved changes |
| Failed application | Explain the failure and retain the draft for correction/retry; no partial saved data |
| Successful application | Commit only the chosen mode's effects; acknowledge actual success |

Reuse current session-import freshness and revalidation safeguards. A session, directory or relevant template change can invalidate a previously reviewed result; report the affected conflict and return to appropriate review. Never apply a stale review silently. Readiness and ordinary session state continue under their existing lifecycle during navigation, recognition and preview. Only successful queue replacement resets readiness and clears session Undo. A stale or failed import must not reset the timer or erase Undo history.

## 11. Responsive composition, visual identity and accessibility

Use established Marcellus/IBM Plex Sans roles, semantic theme tokens, compact forms, intrinsic-width switches, current control geometry, and existing mouse/touch sizing. The import task is not constrained to the dashboard's waiting-row capacity target. Do not create a new visual theme or change the dashboard to accommodate the importer.

| Viewport | Proposed review behavior |
|---|---|
| 1920×1080 / 1280×800 | Two-column mapping and preview when content fits; bounded centered workspace |
| 960×900 | Compact two-column where readable; otherwise stack |
| 840×800 / 720×800 | Content-fit transition to single-column review; direct issue/preview access |
| 640×600 mouse and touch | Single-column, usable correction controls and preview navigation; footer reachable |
| 390×844 / 320 CSS px reflow | Wrap controls and use ordinary scrolling without horizontal page overflow for ordinary content |
| Short windows and high zoom | Relax pinning to keep content, focus and actions accessible |

Initial source screen uses the existing form column as its starting point; review uses roughly 1,120 px maximum as a proposed budget. These dimensions are not browser measurements or mandatory breakpoints. Use actual content fit. Avoid competing nested scroll regions at narrow widths. Provide direct navigation to recognition issues, result preview and final controls. Use stable scroll/focus targets and avoid obscuring them under persistent header or footer. Reuse existing expanded preview and confirmation overlays with approved viewport margins and focus handling.

Follow Handoff 01 and 01.1's WCAG 2.2 AA target, keyboard and pointer accessibility, visible labels and focus, semantic state announcements, reduced motion and touch interaction rules. Every mapping and entry correction must be possible without drag or hover. Explain disabled application and blocking issues accessibly. Announce meaningful changes without announcing every keystroke or focus move. At extreme reflow, accessible reachability takes precedence over persistent positioning.

## 12. Local processing and untrusted content

Treat pasted announcements, usernames, mention markup, links and generated templates as untrusted text. Parsing and rendering must not execute scripts, arbitrary HTML or expressions or automatically fetch external resources. Preserve supported Markdown and exact export text safely. Local preview does not send Discord notifications or post announcements. Do not require Discord API access, external identity lookup, an LLM, or any network parsing service.

Recognition is deterministic for identical relevant inputs. Identity resolution may depend on the current local directory and other relevant local state; preview must represent that actual context. Do not display fabricated confidence scores or claim universal recognition. Source input and staged results should remain available for correction after validation failure.

## 13. Acceptance checks (approved I-01–I-20)

| ID | Acceptance check |
|---|---|
| I-01 | All entry points open the same importer with the appropriate initial mode; all modes remain available. |
| I-02 | Recognition requires no network service and is deterministic for identical relevant inputs. |
| I-03 | A correctly recognized announcement can be reviewed without individually confirming every singer. |
| I-04 | Section and individual corrections update the proposed result predictably. |
| I-05 | Unrecognized content remains static unless explicitly reassigned or excluded. |
| I-06 | Next in Line maps to the first waiting singer without creating a separate queue state. |
| I-07 | Template-only mode neither resolves nor saves example identities. |
| I-08 | Queue-importing modes prevent unresolved identities, duplicate memberships and conflicting assignments from being committed; require at least one valid assignment. |
| I-09 | Template generation preserves supported formatting and discloses meaningful normalization. |
| I-10 | Imported content cannot execute scripts, arbitrary HTML or template expressions. |
| I-11 | Rendered and Exact Text previews use the same generated output; reusable source is distinguishable. |
| I-12 | Each mode changes only its intended saved data; imported templates are newly named and explicitly activated. |
| I-13 | Both mode commits the template, session and required directory changes atomically. |
| I-14 | Replacement confirmation accurately compares the current and incoming session and applicable template changes. |
| I-15 | Exporting the existing session remains available before replacement. |
| I-16 | Cancellation and failed application leave existing saved data unchanged. |
| I-17 | Successful queue replacement clears session Undo and resets readiness to inactive. |
| I-18 | Source editing, mode changes and stale-state checks do not silently invalidate reviewed mappings. |
| I-19 | Importer remains operable using keyboard, mouse and touch sizing at established viewport sizes. |
| I-20 | Existing Phase 4 functionality and visual baselines remain intact. |

Verification should use realistic examples, not only inputs tailored to recognition rules. Cover clean source, unfamiliar headings, repeated list rows, Markdown variants, emoji and separators, raw IDs, mention syntax, aliases, repeated Next references, contradictory Next/Waiting order, duplicate assignments, static mentions, malformed or incomplete source, unsupported formatting and empty recognition. Include all three modes, state preservation on cancellation/failure, stale review, first-time and populated-session replacement, and relevant responsive and keyboard cases. Verify actual transaction behavior including failure paths, not merely rendered screenshots. Preserve the existing regression suite. Report evidence and limitations with approval-blocking defects distinguished from non-blocking improvements and optional polish.

## 14. Contract checks and scope exclusions

The following are implementation-dependent matters, not new unresolved design votes:

- Inspect existing template placeholder behavior, row generation, mention preferences, naming validation and safe literal handling before deciding whether a narrow extension is needed.
- Inspect identity resolution and session replacement contracts; reuse them without carrying over bulk-add partial commit or current-session membership restrictions.
- Establish transaction boundaries, failure recovery and stale-review checks from actual persistence capabilities. Escalate if atomic Both cannot be satisfied without material architecture or scope changes.
- Verify how missing Current, Holding-only and other valid edge cases normalize under actual session invariants. Ensure previews communicate the real result.
- Determine actual component reuse and responsive geometry through implementation inspection and browser verification.

Outside Phase 4.1: session merging, cloud synchronization, Discord posting or automatic message retrieval, remote account lookup, AI parsing, universal Discord formatting support, a new templating language or editor, persistent import history/drafts, detailed performance/casting/wheel design, and unrelated Phase 4 refinements. Optional future preview conveniences are not required for acceptance. Do not reopen Phase 4.

## 15. Evidence and approval boundary

- **Inspected:** Relevant portions of the approved Handoff 01 and Handoff 01.1 were reopened during the preceding design investigation. The preceding proposal reported reviewing Airtable CSV import, HubSpot import mapping and OpenRefine reconciliation documentation as conceptual references; their interfaces are not adopted wholesale. Reference sources: https://support.airtable.com/articles/3067164948-CSV-import-extension ; https://knowledge.hubspot.com/import-and-export/understand-the-import-tool ; https://openrefine.org/docs/manual/reconciling/ . No new external audit was undertaken for this consolidation.
- **Reported:** Established Phase 4 capabilities and functional contracts, including prior test results and visual approval. The Holding supplement remains authoritative; its implementation confirmation is separate.
- **Assumed:** Illustrative source recognition, proposed screen dimensions, specific component reuse and potential template extension needs. Mockups are not parser output or browser measurements.
- **Executed:** Consolidation of approved design decisions into this document. No application test, parser execution, browser interaction or repository inspection was performed in this consolidation.

All five material Phase 4.1 choices are approved. This specification is ready for transfer to the primary development conversation for its own planning and authorization process. No additional design exploration is required unless a material contract issue is discovered. No repository changes, installation, implementation prompt, or implementation authorization are included.
