# Rhapsode — Handoff 02
## Consolidated design decisions and implementation requirements
**Date:** 2026-12-02  
**Status:** Phase 7 final visual approval granted. Phases 6 and 6.1 remain closed. Phase 7.1 design-approved and separately queued. See Handoff 02.1 for implementation evidence, accepted limitations and review dispositions.

### 1. Authority and scope
This document consolidates the Design Lab's approved Phases 5–7.1 decisions and the later refinements. Read with the existing `ui-ux.md`, `handoff-01.1.md`, Phase 4.1 importer specification, Phase 6/6.1 records and Phase 7/7.1 specifications. Later explicitly approved requirements supersede conflicting earlier requirements. Preserve earlier operational contracts where not superseded. This is not an authorization to push, deploy, retire GiraWheel, or start new features. Handoff 02.1 records the accepted as-built deviations; it is not a claim that every historical requirement was independently tested.

Sources: Design Lab conversation (Phases 5–7.1 approvals and continuation handoffs); final `phase-7-design-lab-review.zip`, particularly README, `phase-7.md` §§9–15, `phase-7-screenshots/palette-matrix.md`, evidence index and `reference/pick3-README.md`. The final archive is authoritative for the reported implementation state, not a replacement for unimplemented design requirements.

### 2. Design language, typography and layout
Modern Classic × Contemporary Instrument: restrained classical influence, precise contemporary geometry, flat surfaces, useful density, clear hierarchy, recoverable operations. Do not redesign the interface for novelty. Preserve local-first behavior and operational clarity across screen sharing and desktop/mobile use.

- Marcellus Regular: wordmark and prominent expressive song/result titles. IBM Plex Sans 400/500/600: operational typography, with tabular timer/queue numerals. Local OFL fonts; no network dependency or synthesized weights. The current Plex committed-title rendering is accepted for Phase 7 closeout, with the original expressive typography direction retained as a non-blocking refinement (02.1).
- Fluid, relative type scale: current singer 28–32 px, queue names 17–18 px, section headings 18–20 px, committed song title 24–28 px, timer 32–36 px, supporting text 13–14 px; base sizes at normal root. Rows roughly 38–42 px desktop and 49 px touch. Long usernames wrap, preferably at separators; never abbreviate different identities into indistinguishable strings. Preserve text enlargement and reflow; do not shrink essential text to fit.
- Desktop maximum width 105 rem (1680 CSS px at 16 px root), approximately 65/35 workspace split. Left: current singer/actions and timer, waiting queue and Holding. Right: Song/performance/cast/launcher, spanning from Now Playing to bottom of queue workspace. Preserve independent scrolling when pinned. At narrow/short layouts reflow and scroll. Remove standalone Next in line in desktop two-column arrangement; highlight first waiting row, retain next information in announcements/variables and compact layouts as needed.
- Full-width Discord preview and global actions beneath both workspaces; compact contextual feedback, persistent failures, Advance / Copy / Advance & Copy distinct. Preserve queue capacity and all singer/timer controls. Existing Holding navigation, adaptive preview collapse, undo, portability and import review contracts remain in force.
- Header is horizontal and responsive, not a sidebar. Keep compact Sections menu when links cannot fit. Retain Share session and Session Options.

### 3. Phase 5 — performance and casting
Song selection optional; catalog browser inline, search and musical/source filter, explicit confirmation. Browsing/highlight is not commitment. Committed song appears only in Song workspace with Change/Clear actions. Changing to another song clears the prior cast and defaults to Solo after the established discard warning; cancellation preserves committed state. Group opens casting modal; initial roles unassigned; incomplete casts permitted; multiple singers per role and multiple roles per singer; participants need not be in queue. Save selects Group and copies casting announcement; Group again reopens; Solo retains cast for same performance. Advancing or changing song resets performance-specific state. Hide mode and cast controls during change browser. Generalize terminology to sections while retaining EPIC's saga names. EPIC released catalog and optional unofficial Cut Song Saga; no ILIUM catalog commitment in this phase. Preserve singer editing, username/ID/nickname/alias semantics and Discord template/export behavior. Session links are snapshots, not remote synchronization.

### 4. Phase 6 / 6.1 — wheel (closed)
**Launcher:** approved hybrid static thumbnail: compact header launcher available while browsing; larger tile in available committed-performance space. *(The header launcher is superseded by the owner's 2026-12-02 post-deployment authorization: one adaptive launcher at the bottom of the Song workspace, compact while browsing or editing and roomy in a committed performance. See [post-deployment-refinements.md](post-deployment-refinements.md#12-one-adaptive-song-wheel-launcher).)* Not an embedded functioning wheel; no launcher draw, result or audio. Opens large modal, fullscreen expands same instance. The existing modal/fallback and standalone presentation contracts remain.

**Geometry:** equal angular slices per eligible song; section-derived colors independent of shell theme, radial Plex labels (truncate/omit when below legible minimum); full titles accessible in filters/results; thin rim, stationary pointer and balanced lyre hub. Hub provides a pointer-accessible alternate Spin action; labeled Spin is the keyboard equivalent. Neutral materials and restrained ornament, no probability distortion.

**Pool and filters:** 40 released EPIC songs default, 10 unofficial cuts available but off by default; hierarchical musical/source → section → song, tri-state, Select/Clear all, searchable controls (search only changes shown controls), character include/exclude, manager-only skip performed. All changes immediate when idle, lock conflicts during draws. Shuffle changes order only, restore original order; mixed sources allowed. Filters/Results mutually expand and truncate to summaries, preserving their contents; results expand on completion. Draws uniform with replacement between independent batches and without replacement within Pick 3. Standard Spin exactly 3000 ms, selected before animation; reduced motion retains timing. Existing Phase 6 Pick 3 = three sequential 3000 ms spins, 9000 ms total; Phase 7.1 explicitly supersedes this presentation only when implemented.

**Sound:** geometry-based boundary scheduling, rate and voice limits; cancellation prevents stray ticks. Knock default, Ratchet and Classic alternatives, mute and audition controls; preserve approved two-note E5/B5 synthesized result cue. Do not use the prototype's embedded WAV in production. 

**Results and lifecycle:** explicit commitment, no cast change on spin/highlight; latest batch prominent, prior valid results selectable until wheel closes; single result may be preselected, three candidates equally selectable. Same-turn close/reopen retains eligibility/order, clears results; active turn change resets defaults/order/history. Standalone independent (no manager data), local result and optional Copy title; reset restores defaults/order/history but preserves visual/audio prefs. Native fullscreen and viewport-filling fallback preserve instance, current draw, state and return to modal; screen sharing whole UI is encouraged, no audience-only mode. No new synchronization.

**Sharing:** selection links use versioned frozen bundled-song bit positions in a fragment, not private session data, custom songs, history or order. Keep GiraWheel saved external URL and `{{wheel_link}}` export behavior until standalone deployed route and selection links verified and export change explicitly authorized. Do not infer a deploy from successful local Pages build.

### 5. Phase 7 — theme resolution and appearance
- Modes: Adaptive (default), Fixed and Neutral. Neutral always Graphite; Fixed selected palette, unknown ID fallback to foundation. Adaptive follows only the committed song's section; explicit assignment overrides built-in pairing; no association uses chosen foundation. Browsing/filtering/spin/highlight/casting do not trigger theme; clear/advance returns to foundation. Foundation is also the blend base, Laurel default, Graphite and Discord-inspired separate options.
- Appearance: Light, Dark, System. New installations System; existing earlier data migrates to Dark, preserving prior appearance. Header compact sun/moon button near Settings toggles opposite effective appearance and saves explicit choice; System restored in Settings. Preserve focus, layout and state.
- Intensity: Subtle uses foundation canvas/surface/foreground plus section accent; Tinted (dashboard default) blends those base colors 50/50 in sRGB; Immersive uses full palette. Non-core Fixed palettes also apply intensity; direct core Fixed selections use complete core palette at any intensity. Derive interaction/semantic tokens from resolved colors after blend.
- Fullscreen intensity independently saved: Inherit, Subtle, Tinted or Immersive (default). Apply only while fullscreen in both native and fallback; modal opening unchanged; exit restores prior intensity. Public standalone defaults Laurel/System, independently selectable 13 bundled palettes and all appearances, fixed immersive rendering. No manager data access or automatic transfer of manager-created palettes. Reset preserves preferences; visual prefs not in selection links.
- Same-appearance safe color-only transition ~300 ms; no geometry, focus, scroll, timer or state changes. Light/dark switch immediate. Unsafe interpolations and reduced motion instant. No theme flash from an uncommitted result.
- Semantic success, warning, danger, info and focus independent of palette identity; preserve non-color state cues. The generalized contrast-aware derivation is approved: derive on-accent and hover/pressed states as a pair; use softer/default scheme when all states pass, saturated-accent fallback or black/white fallback when needed; adjust interaction states away from text to preserve contrast, never silently change canonical accent. Check status/outline on pressed as well as other backgrounds. Wheel labels keep soft dark/light when passing, otherwise black/white. Optional expressive accent is decorative (or use separately contrast-derived expressive text where justified), never replaces danger or focus.

### 6. Canonical palette table
Final implemented values transcribed from the supplied `phase-7-screenshots/palette-matrix.md`. These supersede earlier provisional light tables and the old gold Vengeance accent. Values are source tokens, not the contrast-adjusted effective text/interaction tokens.

| Palette | Appearance | Canvas | Surface | Accent | Foreground | Secondary accent |
|---|---|---|---|---|---|---|
| Laurel | dark | `#202220` | `#2B2E2A` | `#D5BF96` | `#EEECE5` | — |
| Laurel | light | `#F4F1E9` | `#FFFCF5` | `#80643B` | `#302D27` | — |
| Graphite | dark | `#202226` | `#2B2E34` | `#B5C0CF` | `#F0F1F3` | — |
| Graphite | light | `#ECEEF2` | `#FFFFFF` | `#4B596D` | `#252A32` | — |
| Discord-inspired | dark | `#1E1F22` | `#2B2D31` | `#5865F2` | `#F2F3F5` | — |
| Discord-inspired | light | `#ECEEF2` | `#FFFFFF` | `#4653CF` | `#25262B` | — |
| Burning Troy | dark | `#191F27` | `#292F39` | `#F2A16B` | `#F5EDE5` | — |
| Burning Troy | light | `#F2E9E0` | `#FFFAF4` | `#9C4C21` | `#392B24` | — |
| Obsidian | dark | `#1D1C1D` | `#2F2B2C` | `#E57A68` | `#F1EBE9` | — |
| Obsidian | light | `#EFE5E2` | `#FFF8F5` | `#A23E35` | `#392829` | — |
| Abyssal Tide | dark | `#15282F` | `#203B43` | `#83CBD2` | `#E6F2F2` | — |
| Abyssal Tide | light | `#E2EFF1` | `#F4FAFB` | `#256B78` | `#193B43` | — |
| Enchanted Orchid | dark | `#2C2029` | `#412D3B` | `#E0A8C8` | `#F5E8F0` | — |
| Enchanted Orchid | light | `#F3E5EE` | `#FFF7FC` | `#884D75` | `#452D3E` | — |
| Stygian Mist | dark | `#1B2524` | `#293936` | `#BDD9D0` | `#EDF3F0` | — |
| Stygian Mist | light | `#E6EEEA` | `#F7FBF8` | `#416B5E` | `#273C36` | — |
| Olympian Gold | dark | `#22252E` | `#303642` | `#E9D178` | `#F4F1E6` | — |
| Olympian Gold | light | `#F1ECDB` | `#FFFCF2` | `#806515` | `#34313B` | — |
| Athenian Azure | dark | `#20263A` | `#2D3851` | `#A5B9F0` | `#ECF0FA` | — |
| Athenian Azure | light | `#E5EAF7` | `#F8FAFF` | `#445FA3` | `#293650` | — |
| Poseidon's Trident | dark | `#142923` | `#203D35` | `#45BFA5` | `#E8F4EF` | `#C85660` |
| Poseidon's Trident | light | `#E1EFE8` | `#F5FBF8` | `#217461` | `#203C33` | `#A63A48` |
| Crimson Bow | dark | `#261B1E` | `#3B272C` | `#E594A0` | `#F5E9EA` | — |
| Crimson Bow | light | `#F4E6E8` | `#FFF7F7` | `#963D54` | `#492830` | — |
| Palimpsest | dark | `#24212B` | `#352E40` | `#C8B3DF` | `#F0EAF6` | — |
| Palimpsest | light | `#ECE6F1` | `#FCF9FF` | `#70558C` | `#382D47` | — |

Section mapping: Troy → Burning Troy; Cyclops → Obsidian; Ocean → Abyssal Tide; Circe → Enchanted Orchid; Underworld → Stygian Mist; Thunder → Olympian Gold; Wisdom → Athenian Azure; Vengeance → Poseidon's Trident (viridian, Crimson Current secondary); Ithaca → Crimson Bow. Cut Song Saga has no mandatory identity; optional Palimpsest, any palette or foundation fallback. Unassigned custom sections use deterministic wheel-color fallback. Wheel segment colors follow section assignments, not active shell palette or random result; bundled colors remain recognizable in both appearances.

### 7. Palette library and customization
Core, bundled musical and custom collections; built-ins protected, duplicable. Create/name/edit/delete custom palettes; four hex tokens per appearance, optional secondary accent; explicit light or derived light fallback; both appearances × all three intensities preview. Validate name/colors before saving, disclose adjusted colors and low contrast; low raw contrast is advisory when the effective tokens are made accessible. Assign any palette to any catalog section in Settings or Songs; many-to-one association; independent Fixed selection. Deletion confirmation names references and fallback (built-in or foundation; Fixed remains Fixed with foundation fallback); keep/cancel no changes. Focus restores to opener on save/cancel, safe choice first on delete, after deletion focus New palette; announce save/delete. Durable manager theme schema 7; bounded validated values, independent public-wheel preferences. Artwork extraction/generation, palette-file interchange and cross-device custom transfer deferred, not silently added.

### 8. Branding
Balanced lyre canonical path (`viewBox="0 0 120 120"`):
```
M29 23 L23 48 Q23 77 60 95 Q97 77 97 48 L91 23 M26 40 H94 M46 41 V76 M60 41 V84 M74 41 V76
```
Rounded caps/joins. Primary horizontal Marcellus wordmark lockup; internal lyre follows accessible accent and wordmark ordinary foreground. Symbol-only as appropriate. Stacked lockup for suitable external/About use; not a requirement to add a new screen. Fixed Laurel tile and small-size optical variant accepted as rendered in final package. Larger app icon canonical 6-unit stroke; favicon 7-unit stroke, wider string spacing and shortened outer strings for small-size separation. Fixed colors #202220/#D5BF96. 32 px PNG fallback, 180 apple-touch, 192 and 512 icons; minimal browser-display manifest accepted, not an installability commitment. No dynamic favicon. Device mask/real-tab checks remain release verification.

### 9. Accessibility and quality
Target WCAG 2.2 AA and established stricter project baseline 4.5:1 text, 3:1 meaningful graphics/control boundaries and focus. Preserve visible 2 px focus/offset, keyboard access, non-color indications, no drag-only operation, reflow and reachability at enlarged text/zoom. Respect reduced motion. No claim of comprehensive WCAG conformance from sampled contrast tests. Maintain local-first privacy, reversible actions, explicit commitment, operational density. Evidence labels distinguish executed, inspected, reported and assumed; avoid reopening settled choices without specific evidence. Accepted technical measurements and limitations in Handoff 02.1.

### 10. Phase 7.1 — approved, not implemented
Pick 3 changes to three physical darts revealing three distinct uniform winners on a stationary full-pool disc. Standard Spin unchanged. Determine all winners before animation, never change outcomes to resolve overlap. Larger neutral metallic darts with textured grips/dark flights, brief shaft wobble, no whole-disc shake, no substantial shrinking on impact. Approx. 50 CSS px minimum target where feasible, not unconditional. Numbered markers match result cards; collision-aware radial placement/orientation with tip inside segment; labels can be obscured if full titles remain accessible. No alternative projectile styles or flight sound. Wood/cork thock per impact, slight natural variation, approved synthesized final cue after third impact, existing mute/cancellation. Independent sequencing and motion prefs:
| Profile | Start times (ms) | Flight (ms) | Total (ms) |
|---|---|---:|---:|
| Near simultaneous | 0, 65, 130 | 320 | 650 |
| Rapid | 0, 200, 400 | 260 | 850 |
| Staggered | 0, 300, 600 | 350 | 1200 |
| Deliberate (default) | 0, 450, 900 | 450 | 1650 |

Motion: Follow system default, Full, Reduced (static numbered reveals at chosen cadence, no travel/wobble/rings), None (immediate three results, final cue only). Disable below three eligible. Clear stale darts on new draw, Spin, eligibility/order changes, dismiss/reset/turn change as appropriate; preserve valid history and explicit commitment. Resize/fullscreen preserves outcomes and active sequence. Use procedural SVG overlay and existing audio/settings architecture. Public wheel independent. V2 lab is authoritative motion reference, not production code. Preserve it unmodified locally; excluded from Git/build/publication because embedded WAV redistribution terms are unresolved. Do not extract or redistribute WAV. Reuse existing synthesized production cue. See reference README for provenance and hashes. Phase 7.1 starts only under its separate authorization after Phase 7 approved and checkpointed.

### 11. Deferred work and publication boundary
No new randomized casting, voice-channel roster import, embedded karaoke, celebration effects or artwork palette generator in Phase 7. Keep these as separate backlog decisions. Phase 7 visual approval does not authorize local checkpoint, push, deploy, GiraWheel retirement or starting 7.1; the owner controls those gates. Handoff 02.1 records actual review dispositions and remaining release checks.
