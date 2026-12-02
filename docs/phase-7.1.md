# Phase 7.1: Wheel presentation enhancements (Pick 3 darts)

**Status (2026-12-02): approved and queued, not started.** The Design Lab completed its Pick 3 motion exploration, the owner approved the revised V2 prototype, and [Handoff 02 section 10](handoff-02.md#10-phase-71--approved-not-implemented) restates this specification as approved. Phase 7 is now finally approved ([record](phase-7.md#16-final-approval-handoff-02-and-021-and-the-local-checkpoint)) and has a local checkpoint. Implementation starts **only after the owner confirms that checkpoint**, under its own authorization. Phases 6 and 6.1 stay closed: their approved decisions are not reopened beyond the Pick 3 presentation changes below. Nothing here is pushed or deployed, and the GiraWheel export fallback stays. The V2 prototype stays local and Git-ignored, and its embedded WAV is never extracted or redistributed; production keeps its synthesized result cue.

This page records the approved specification as supplied by the owner, so that it is in the repository before the work starts. Evidence labels in the eventual implementation report follow [AGENTS.md](../AGENTS.md#evidence): Executed, Inspected, Reported, Assumed.

## Approved reference

`rhapsode-pick3-lab-v2.html` (the Design Lab's "Pick 3 Motion Lab", V2) is the approved **visual, motion and sound reference**. It is a behavioral and visual reference, not production code: integrate the approved presentation into the existing architecture rather than copying the laboratory implementation. It is a single 112 KB file that the owner supplied outside the repository, and **it is not stored in the repository** (its embedded result cue is the original supplied WAV, and its licensing has not been recorded). **It is now in the repository** at [docs/design-references/pick3/rhapsode-pick3-lab-v2.html](design-references/pick3/rhapsode-pick3-lab-v2.html), unmodified and outside the production build, and [its README](design-references/pick3/README.md) records its provenance review. Its one binary asset, the 0.7 s result-cue WAV, has no recorded authorship or license, and the production application does not use it, so the open point is recorded there rather than blocking anything. The prototype's dart-length target (about 50 CSS px minimum) and enlarged silhouette are starting references, not rigid dimensions.

## What it supersedes

Phase 6 made Pick 3 three consecutive 3,000 ms spins with no gap, nine seconds in all ([phase-6.md](phase-6.md), decision 5). Phase 7.1 **supersedes that presentation contract**. It **preserves the selection semantics**: three distinct eligible songs, uniformly at random, without replacement, none selected for the current performance until the manager commits one. Standard Spin is unchanged, including its exact 3,000 ms duration, animation and audio.

## 1. Functional contract

Replace the three consecutive spins for Pick 3 with three physical darts thrown at a stationary wheel.

- Pick 3 selects three distinct eligible songs uniformly at random, without replacement.
- All three outcomes are determined before the animation begins. Animation communicates the outcome and never determines it.
- The wheel stays stationary and keeps its full eligible pool throughout the sequence.
- Each dart lands accurately inside its selected segment.
- Pick 3 stays unavailable when fewer than three songs are eligible.
- Explicit song commitment and the existing result-history behavior are preserved.

## 2. Visual presentation

**Projectiles.** Conventional physical darts, with prominent metallic barrels, textured grips and restrained dark flights. Neutral materials that stay recognizable across light, dark and custom palettes. Large, clear silhouettes in flight and after impact, with no substantial shrinking after landing, and a brief, convincing shaft wobble and settling. No whole-wheel shaking, no mythological projectiles, no perspective alternatives and no projectile-style selector. Visibility stays proportional across mobile, desktop, constrained windows and fullscreen.

**Landing and identification.** Each selected song gets a numbered landing marker that matches its position in the result batch. Collision-aware radial landing positions and projectile orientation minimize overlap between adjacent winning segments, embedded darts, numbered markers, the central lyre, song labels and the stationary pointer. The impact point must be inside the assigned segment; the whole dart need not fit. A landing point never leaves its segment and a selected song is never changed to improve the composition. Prominent darts and unambiguous identification take priority over keeping every radial label unobstructed, because complete titles stay in the result list. Segment emphasis is restrained, marker outlines contrast, and color alone never identifies the selected songs.

## 3. Speed preferences

Pick 3 sequencing is configurable independently of standard Spin. **Deliberate is the default.** The timings reflect the approved prototype, so keep their perceptual character and add no pauses or artificial suspense.

| Profile | Dart start times | Flight duration | Total duration |
| --- | --- | --- | --- |
| Near simultaneous | 0, 65, 130 ms | 320 ms | 650 ms |
| Rapid | 0, 200, 400 ms | 260 ms | 850 ms |
| Staggered | 0, 300, 600 ms | 350 ms | 1,200 ms |
| Deliberate | 0, 450, 900 ms | 450 ms | 1,650 ms |

The preferences go through the established Settings architecture and are persisted without a competing preference store. The standalone wheel provides access to its presentation preferences without depending on manager-session data.

## 4. Motion accessibility

| Preference | Behavior |
| --- | --- |
| Follow system (default) | Respects the operating system's reduced-motion preference. |
| Full animation | Physical flight, impact and settling. |
| Reduced motion | Stationary numbered reveals at the selected sequencing intervals, with no projectile travel, scaling, wobble or impact rings. |
| No animation | Reveals all three results immediately. |

Speed and motion are independent. Reduced motion and No animation keep the same selection semantics, result identification and keyboard-accessible commitment controls. Changing the motion preference does not change unrelated application animations, unless the existing shared accessibility architecture explicitly calls for it.

## 5. Sound

The approved wood or cork thock impact sound of the V2 prototype is the reference.

- One short, textured impact sound per landing, with subtle natural variation between impacts. No flight sound.
- The existing approved result cue plays after the final impact.
- Existing mute behavior and audio preferences are preserved. The Knock, Ratchet and Classic standard-spin voices do not change.
- Reduced motion may keep the timed impact sounds. No animation plays only the final cue.
- Pending and active Pick 3 sounds are cancelled when the sequence is cancelled.
- Reuse the existing audio architecture where practical, with no parallel sound engine. The production result cue reuses the established cue implementation and is not duplicated as another asset.

## 6. Result history and lifecycle

The result batch presentation and explicit song selection are preserved.

| Event | Behavior |
| --- | --- |
| Pick 3 starts | Clear previous darts and reveal a new batch. |
| Standard Spin starts | Clear darts before rotating the wheel. |
| Eligibility or ordering changes | Clear stale landing markers and preserve valid history. |
| Result committed | Follow existing song commitment and cast-change behavior. |
| Wheel dismissed | Cancel the sequence and pending sounds, and follow the existing history lifecycle. |
| Active singer changes | Apply the existing turn-reset behavior. |
| Standalone Reset wheel | Restore the default pool and clear results and darts. |
| Fullscreen or resize | Preserve the active sequence and its outcomes. |

Darts from earlier result batches do not accumulate. Historical results stay selectable whether or not their landing markers are still displayed. Concurrent draws and eligibility changes are prevented during an active sequence. Resizing and presentation changes never cause another random selection.

## 7. Technical approach

Prefer the existing SVG wheel. A dedicated projectile overlay of procedural SVG groups and simple transforms, positioned from the existing wheel geometry, should be enough. No Canvas, Lottie, animation framework or 3D engine without a demonstrated requirement. Keep random selection, animation timing, landing geometry, collision avoidance, sound scheduling and result commitment separate. Phase 7's adaptive themes, palette extensibility, branding and appearance preferences are preserved.

## 8. Verification

Verified against the production integration, with actual browser evidence and deterministic geometry tests where they fit, and with Executed, Inspected, Reported and Assumed kept apart. No claim of subjective audio approval, cross-browser behavior or accessibility conformance without supporting evidence.

- **Selection and timing:** uniform selection without replacement; three distinct songs per batch; zero, one, two and exactly three eligible songs; accurate landing points for every winner; all four profiles; no animation-dependent outcomes; no regression to the three-second Spin.
- **Visual presentation:** sparse, ordinary and dense wheels; three adjacent winners; large recognizable darts; markers that match result cards; light, dark, adaptive and custom palettes; desktop modal, mobile, constrained window and fullscreen; resizing during flight and after impact.
- **Accessibility and continuity:** System, Full, Reduced and None motion; keyboard navigation and explicit selection; screen-reader access to complete titles; cancellation at every stage; no stray sound after cancellation; mute; native fullscreen and the viewport-filling fallback; independent standalone operation; the existing performance, casting, history and turn-reset contracts.

## 9. Return for review

The report to the Design Lab contains a concise implementation account, screenshots or short motion recordings of the integrated presentation, sparse and dense examples including adjacent winners, the presentation preference controls, verification results and limitations, and any meaningful departure from the V2 reference. The review is targeted, not another conceptual exploration. Formal deployment remains a separate decision.

## Implementation sequence

After Phase 7 is reviewed, approved and committed locally:

1. Review this specification and the V2 prototype.
2. Inspect the production wheel and identify reusable infrastructure.
3. Implement the stationary-wheel dart presentation.
4. Integrate the sequencing and motion preferences.
5. Implement collision-aware landing geometry and numbered markers.
6. Integrate the impact sound through the existing audio architecture.
7. Verify lifecycle, cancellation, fullscreen, resizing, accessibility and standalone behavior.
8. Run all established verification gates.
9. Return with production motion recordings and evidence for the targeted review.

## Awareness during Phase 7

Phase 7 does not build any of this. It keeps these needs open, without speculative abstractions or dependencies: independent Pick 3 speed and motion preferences; persistent device-level presentation settings (the wheel's tick choice is already device-local, see [Phase 6](phase-6-refinement/final/README.md#1-tick-sounds)); preference access in the standalone wheel; system reduced-motion detection with explicit overrides; theme-independent projectile materials; SVG overlays on the existing wheel geometry; and the existing audio scheduling, mute and cancellation. Phase 7's theme settings live in the durable settings and the public wheel never reads them, so where Phase 7.1 keeps the standalone wheel's presentation preferences is a decision for that phase (the tick choice, for one, is device-local), and nothing is built for it now.
