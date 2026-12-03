# Rhapsode — UI/UX Specification: Handoff 01

**Status:** Approved design baseline; prepared for Phase 4 (Dashboard Implementation)  
**Design approval:** December 1, 2026  
**Intended repository location:** `docs/ui-ux.md`  
**Audience:** Claude Code, Codex, and future Rhapsode contributors  
**Scope:** First formal design handoff; not an implementation report or authorization to change phase scope.

> **Phase 6 supplement (2026-12-02).** The desktop dashboard composition, the type sizes for the current singer, queue names, section headings, the committed song title and the timer, the row height, the maximum content width, and the placement of the wheel were revised under the Phase 6 approval. Where this document describes them differently, [the Phase 6 record](phase-6.md) governs. Identity, interaction, accessibility and the mobile composition are unchanged.

> **Phase 7 supplement (2026-12-02).** [Handoff 02](handoff-02.md) consolidates the final visual decisions for Phases 5 to 7.1, and [Handoff 02.1](handoff-02.1.md) records Phase 7's final visual approval. Where section 2.4 to 2.6 and any provisional light or palette table in this document differ, Handoff 02 (its section 5 for theme resolution and section 6 for the 26-appearance palette table) governs: light appearances are designed and approved, a third core foundation (Discord-inspired) exists, and the committed song title renders in IBM Plex Sans as an accepted discrepancy from the Marcellus direction. Identity, interaction, accessibility and the mobile composition are otherwise unchanged. See [the Phase 7 record](phase-7.md#16-final-approval-handoff-02-and-021-and-the-local-checkpoint).

## 0. Reading this specification

This document consolidates the eight approved Design Lab rounds and the earlier approved visual identity, typography and palette decisions. It supersedes conflicting exploratory mockups. It is self-contained as a design reference; the repository's canonical roadmap, decision records, schemas and tested functional contracts remain authoritative for actual domain behavior.

Normative language:

- **Requirement / must:** approved design behavior or an established functional contract to preserve.
- **Default / should:** approved direction with a suggested implementation value; adjust when measured fit, accessibility or existing architecture warrants it. Do not silently change the design intent.
- **Deferred:** deliberately outside this handoff's detailed implementation scope; do not show fake controls or preempt later design approval.
- **Verify:** behavior reported in primary development discussions, not independently inspected against source code during this Design Lab consolidation. Reconcile differences against the canonical functional contract and record any material design impact before implementation.

Handoff 01 is the design prerequisite for Phase 4. Phases 0–3 were reported complete with 84 passing tests and a verified Git checkpoint before Phase 3.5 began. Session Portability / Manager Handoffs (Phase 3.5) was subsequently reported complete. These reports are historical context, not a new test run or release sign-off. Verify the actual checkpoint, Phase 3.5 completion and current test baseline before Phase 4. The formal release remains Phase 8; this specification does not alter the roadmap, change dependencies or authorize deployment.

## 1. Product and design intent

Rhapsode is a lightweight, local-first singing queue manager, initially for the EPIC/ILIUM Discord community but deliberately adaptable to other musicals and communities. It is a manager's operational workspace, not a participant-facing queue service, a Discord bot, a synchronized room or a general music player.

### 1.1 Product boundaries

- One manager and one active singing voice channel per application instance. Do not add multi-room or participant-facing queue interfaces.
- The queue is the primary task. A singer can participate without selecting a song or assigning a cast.
- Discord usernames are the primary operational identity. Persistent directory metadata supports recognition without cluttering queue rows.
- The manager retains control of queue advancement, holds, removal, readiness checks and sharing. No automated punishment or advancement when a timer expires.
- Copying an announcement means writing its text to the local clipboard, not posting to Discord.
- Sharing a session transfers an independent point-in-time snapshot, not continuing synchronization or remote management authority.
- Preserve local-first behavior. Do not introduce external account, avatar, rendering or artwork services merely to realize this design.

### 1.2 Visual identity and design philosophy

The approved direction is a hybrid of Modern Classic and Contemporary Instrument: a restrained classical musical identity coupled with a practical, precise modern utility. The permanent identity (wordmark, geometric lyre, typography, geometry and interaction rules) remains recognizable across adaptive palettes. Avoid making the entire brand synonymous with EPIC, a saga or one accent color.

Prioritize recognition, legibility, task efficiency and recovery. Use alignment, typography and separation before adding cards; flat surfaces before decorative elevation; meaningful feedback before ornamental motion. Do not prohibit familiar patterns simply because they are common in SaaS interfaces. Use Unslop Anything and Impeccable as critique references, not as a mandate to install dependencies or execute third-party code. Review actual usability problems before aesthetic polish. References: https://github.com/erkamyaman/unslop-anything and https://github.com/pbakaus/impeccable.

Core interaction principles: stable control geometry, prompt truthful feedback, reversible routine operations, discoverable controls, keyboard parity, continuity across navigation, and restrained motion. Prefer a working, coherent interface in each phase over visual placeholders for unfinished features.

## 2. Visual foundations

### 2.1 Brand assets

Approved mark direction: geometric lyre (original concept B), balanced canonical refinement A and narrower compact refinement B. Uniform stroke, rounded caps and joins, three strings with the center longer. The natural title-case wordmark is **Rhapsode**, not all caps. Do not add a permanent subtitle.

Canonical geometry reference (SVG viewBox `0 0 120 120`, stroke width 6, no fill):

```svg
<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
  <path d="M29 23 L23 48 Q23 77 60 95 Q97 77 97 48 L91 23 M26 40 H94 M46 41 V76 M60 41 V84 M74 41 V76" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

Compact geometry reference:

```svg
<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">
  <path d="M40 21 L34 48 Q34 76 60 93 Q86 76 80 48 L74 21 M37 38 H77 M50 39 V73 M60 39 V81 M70 39 V73" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
```

The geometry above is the approved exploratory reference, not a final production asset. The compact outline needs optical/symmetry and small-size testing before final export. Use a horizontal lockup in the header; stacked or more theatrical lockups are appropriate candidates for presentation surfaces. Final wordmark spacing, favicon, pixel-fit and logo asset production are deferred. Keep mark geometry consistent across themes; recolor through the token system. *Phase 7 Batch C (2026-12-02, awaiting review) produced a fixed-Laurel favicon and application icons from the canonical geometry, with the favicon's strings spread for 16 px ([record](phase-7.md#9-batch-c-typography-branding-and-iconography)). The header lockup and the type are unchanged.*

### 2.2 Typography

**Marcellus Regular** for the wordmark and selected theatrical presentation titles/song reveals. **IBM Plex Sans** for all operational UI, with Regular (400), Medium (500) and Semibold (600). Avoid routine use of 700, all-caps labels or extra font families. Bundle fonts locally after confirming distribution requirements; do not rely on a network font service. Provide appropriate serif/sans fallback stacks. The preview and timer use Plex, not a separate code font. Use tabular numerals for countdowns and aligned position/count data. Labels use sentence case.

| Role | Family | Size / line height (CSS px at default scale) | Weight |
|---|---|---:|---:|
| Wordmark | Marcellus | 26 / 32 | 400 |
| Readiness countdown | Plex Sans | 32 / 36 | 500 |
| Current singer | Plex Sans | 24 / 30 | 600 |
| Page heading | Plex Sans | 22 / 28 | 600 |
| Section heading | Plex Sans | 16 / 22 | 600 |
| Waiting/held username | Plex Sans | 15 / 20 | 500 |
| Button label | Plex Sans | 14 / 20 | 600 |
| Body / preview | Plex Sans | 14 / 20 | 400 |
| Supporting information | Plex Sans | 13 / 18 | 400 |
| Minor metadata | Plex Sans | 12 / 16 | 400 |

These are default values, not fixed physical font sizes. Implement responsive/text scaling with appropriate relative units; do not reduce ordinary text below 12 px to fit more features. Preserve full accessible username and announcement text when visually truncated.

### 2.3 Spacing, density, geometry and elevation

Use a 4 px spacing base and the following practical scale. Individual measured dimensions need not be multiples of four.

| Spacing (px) | Typical use |
|---:|---|
| 4 | Icon/label proximity; tiny internal gaps |
| 8 | Closely related controls; compact rows |
| 12 | Control and row padding; related group spacing |
| 16 | Panel padding; workspace gap |
| 24 | Separation between major sections |
| 32 | Larger editing surfaces/dialogs |
| 48 | Presentation or major-section separation |

Operational dashboard primarily uses 8, 12 and 16 px. Avoid whitespace that reduces useful queue capacity.

| Density | Nominal row minimum height | Username size | Scope |
|---|---:|---:|---|
| Standard | 38 px | 15 px | Approved Phase 4 default |
| Compact | 32 px | 14 px | Defined alternative; preference UI deferred |
| Relaxed | 44 px | 16 px | Defined alternative; preference UI deferred |

Rows can grow for accessibility; do not impose a fixed height that clips enlarged text. Narrowing a viewport does not automatically select Compact density.

| Token | Value |
|---|---:|
| radius-none | 0 px |
| radius-small | 2 px |
| radius-control | 4 px |
| radius-panel | 6 px |
| radius-overlay | 8 px |
| radius-round | 50% for genuinely circular elements |
| border-width | 1 px |
| focus-width | 2 px |
| focus-offset | 2 px |

Use flat dashboard surfaces, quiet dividers and selective panel boundaries. No shadow on ordinary panels or individual queue rows. Menus, popovers and dialogs may use restrained elevation. Neutral modal scrim about 55% black is a default, not a fixed token validated for every environment.

| Control | Default minimum dimensions |
|---|---|
| All three bottom primary-action buttons | 40 px high, matched heights |
| Standard buttons, inputs, selectors | 36 px high |
| Contextual icon controls | 32 × 32 px (36 × 36 where room permits, e.g. timer) |
| Compact inline hit targets | 28 × 28 px |
| Touch-adapted controls | Around 44 px where practical |
| Inline icon artwork | 16 px |
| Prominent control icon | 20 px |
| Large presentation icon | 24 px |

Icon family: Lucide-style outlined, consistent stroke, rounded geometry. Check existing repository dependencies before introducing a library; Lucide is the preferred family, not permission to install one unnecessarily. Example semantic glyphs: user-plus (add), grip-vertical (reorder), skip-forward (advance), clipboard (copy), pause-circle (hold), user-x (boot), undo-2 (undo), play/pause/square/rotate-ccw (timer), share-2 (share), users (directory), book-open (catalog), settings, maximize (fullscreen). Text labels for frequent or ambiguous operations; accessible names for every icon-only control; decorative icons hidden from assistive technology.

### 2.4 Canonical palettes (approved)

Four base tokens per palette: `canvas`, `surface`, `accent`, `foreground`. Do not silently alter these approved canonical colors to correct a derived-state contrast problem. Compute and adjust semantic tokens instead. The named saga palettes were visually interpreted from cover-art direction, not exact color sampling.

| Collection | Palette | Canvas | Surface | Accent | Foreground |
|---|---|---|---|---|---|
| Core | Laurel (signature) | `#202220` | `#2B2E2A` | `#D5BF96` | `#EEECE5` |
| Core | Graphite (neutral) | `#202226` | `#2B2E34` | `#B5C0CF` | `#F0F1F3` |
| EPIC / Troy | Burning Troy | `#191F27` | `#292F39` | `#F2A16B` | `#F5EDE5` |
| EPIC / Cyclops | Obsidian | `#1D1C1D` | `#2F2B2C` | `#E57A68` | `#F1EBE9` |
| EPIC / Ocean | Abyssal Tide | `#15282F` | `#203B43` | `#83CBD2` | `#E6F2F2` |
| EPIC / Circe | Enchanted Orchid | `#2C2029` | `#412D3B` | `#E0A8C8` | `#F5E8F0` |
| EPIC / Underworld | Stygian Mist | `#1B2524` | `#293936` | `#BDD9D0` | `#EDF3F0` |
| EPIC / Thunder | Olympian Gold | `#22252E` | `#303642` | `#E9D178` | `#F4F1E6` |
| EPIC / Wisdom | Athenian Azure | `#20263A` | `#2D3851` | `#A5B9F0` | `#ECF0FA` |
| EPIC / Vengeance | Poseidon's Trident | `#142923` | `#203D35` | `#45BFA5` | `#E8F4EF` |
| EPIC / Ithaca | Crimson Bow | `#261B1E` | `#3B272C` | `#E594A0` | `#F5E9EA` |
| Core (Phase 7) | Discord-inspired (not Discord's branding) | `#1E1F22` | `#2B2D31` | `#5865F2` | `#F2F3F5` |
| Bundled (Phase 7) | Palimpsest (no default section) | `#24212B` | `#352E40` | `#C8B3DF` | `#F0EAF6` |

These are the dark values. Every palette also has a designed light appearance, listed with its measured contrast in [the palette matrix](phase-7-screenshots/palette-matrix.md).

#### 2.4.1 Vengeance: Viridian and Crimson Current (Phase 6 final refinement, 2026-12-02; light values and secondary accent approved 2026-12-02 for Phase 7)

The Vengeance palette keeps the name Poseidon's Trident and takes the Viridian and Crimson Current identity. The row above is its dark appearance. Under this revision the saga's identifying color, including its wheel segments and every other place the saga is shown, is its viridian accent. All other palettes are unchanged.

| Appearance | Canvas | Surface | Primary accent | Foreground | Secondary accent (Crimson Current) |
|---|---|---|---|---|---|
| Dark | `#142923` | `#203D35` | `#45BFA5` | `#E8F4EF` | `#C85660` |
| Light | `#E1EFE8` | `#F5FBF8` | `#217461` | `#203C33` | `#A63A48` |

**Status.** The dark values are implemented (Phase 6). The light values and both secondary accents are implemented in the theme architecture in Phase 7 Batches A and B, awaiting review ([record](phase-7.md)): the palette model carries a light appearance and an optional secondary accent, and the tokens `expressive` and `expressive-text` publish them. No component uses them yet. The light primary was adjusted from `#237B68` to `#217461` to reach at least 4.5:1 against both light backgrounds. The proposed light Crimson Current `#A63A48` is accepted as proposed.

The secondary accent is an optional expressive accent, a crimson current against the viridian. It is **not** one of the four base tokens. Phase 7 decides how an optional secondary accent is represented across palettes, if at all. Measured contrast (WCAG 2.x, computed 2026-12-02; no rendered audit):

- Light primary `#217461` is 4.74:1 on canvas and 5.36:1 on surface, so it is text-safe on both. (The superseded `#237B68` was 4.32:1 on canvas.)
- Light secondary `#A63A48` is 5.34:1 on canvas and 6.03:1 on surface.
- Dark secondary `#C85660` is 3.61:1 on canvas and 2.78:1 on surface. It is below 4.5:1 for text and below 3:1 on surface for a graphical object. **It is preserved as an expressive, decorative token only:** never essential text, never a meaningful graphical indicator, never the only mark of a state, never an interaction state or required boundary. If Phase 7 needs the crimson for any of those, it introduces a separate accessible derivative of it rather than changing this value.

### 2.5 Derived tokens and contrast rules

Centralize token resolution. Components consume semantic tokens instead of hardcoded saga values. Suggested names below describe roles rather than forcing a particular CSS architecture. `mix(a,b,t)` means component-wise sRGB interpolation from a toward b by fraction t, rounded to nearest channel value. Derive from effective base palette after applying intensity.

| Role | Starting derivation |
|---|---|
| raised-surface | mix(surface, foreground, .04) |
| hover-surface | mix(surface, foreground, .06) |
| pressed-surface | mix(surface, foreground, .12) |
| selection-surface | mix(surface, accent, .12) |
| secondary-foreground | mix(foreground, canvas, .27) |
| divider | mix(surface, foreground, .13) |
| control-outline | mix(surface, foreground, .46) |
| accent-hover | mix(accent, white, .08) |
| accent-pressed | mix(accent, black, .07) |
| on-accent | `#171A1C` (adjust if necessary). **Approved general rule (2026-12-02):** the text on a filled accent and its hover and pressed fills are derived together by measurement so every state reads at 4.5:1 for any accent, bundled or a manager's own. The default is dark text with a lighter hover. A saturated accent (such as the Discord-inspired blurple) takes white text with hover and pressed darkened. An accent neither serves takes pure black or white with the states moved away from the text. The accent itself is never changed. It is a semantic-token rule, not an exception for one palette. |
| accent-text | Contrast-adjusted accent appropriate to actual background |
| disabled surface/foreground | Muted semantic values; remain recognizable; no fixed hex mandated |

Shared semantic colors (approved Round 2 starting values):

| Role | Color |
|---|---|
| Success | `#9CCDAA` |
| Warning | `#F3D18A` |
| Danger | `#FFAAA7` |
| Information | `#9AC7FF` |
| Focus | `#9AC7FF` |

Earlier alternate semantic colors and hand-picked mockup divider/outline colors are illustrative, not competing canonical tokens. Use label/icon/structure in addition to color. Do not recolor ordinary singer usernames by saga. In Thunder, amber accent must remain distinguishable from warning by meaning; in Cyclops and Ithaca, warm accents must remain distinguishable from danger by meaning.

Meet at least 4.5:1 for text (including large text as Rhapsode's stricter default), 3:1 for meaningful graphical objects, interactive boundaries where required, and the focus indicator against relevant adjacent colors. Decorative separators need not meet the interactive-boundary requirement. Inactive controls have applicable WCAG exceptions but should be identifiable. Validate all actual pairings, including hover/pressed/selected and overlay states. Round 2's reported preliminary calculation found accent-on-hover could fall below 4.5:1 (particularly Cyclops); do not treat the derivation formulas as guarantees. Adjust derived text/outline/on-accent values as necessary. No full rendered contrast audit has been performed.

### 2.6 Theme modes and customization

- **Adaptive** (default): effective saga palette follows the committed song's assigned theme; browsing/filtering/hovering over songs does not trigger changes. Missing song or missing assignment uses the chosen fallback, Laurel by default.
- **Fixed:** use a user-selected available palette regardless of song.
- **Neutral:** always Graphite, ignoring saga assignment.
- **Intensity:** Subtle, Tinted (default), Immersive. Subtle retains core base canvas/surface/foreground and applies the selected saga accent; Tinted blends core base and saga canvas/surface/foreground 50/50 while applying the saga accent; Immersive uses the full saga palette. Core palettes are used directly when selected without saga tinting. Resolve semantic tokens after blending.
- **Base choice:** Laurel is the default core foundation; Graphite is the other core choice explored in Round 2. The exact settings model for a separate blend base versus adaptive fallback was not explicitly settled; use the configured core fallback as the initial blend base if consistent with existing settings, and document the choice. Do not introduce unnecessary settings fields or make Neutral follow a saga.
- **Transition:** 300 ms color-only on committed palette changes. No changes to component geometry, timer, queue order, focus, scroll or accessibility semantics. Immediate with reduced motion; bypass interpolation for pairings that cannot remain legible in transition.
- **Fullscreen:** presentation intensity independently configurable (Inherit, Subtle, Tinted, Immersive), **Immersive** by default, applied while the wheel is fullscreen (Phase 7).
- **Dark-first:** light appearance deferred. Theme collections extensible beyond core and EPIC, including future ILIUM themes. *Phase 7 (2026-12-02) implements Light, Dark and System appearances, with System the default, and a header sun/moon toggle that saves the opposite appearance as an explicit choice. All thirteen palettes have designed light values ([tables](phase-7-screenshots/palette-matrix.md)); derivation remains only as the fallback for a custom palette without light colors. The core foundations are Laurel (default), Graphite and a Discord-inspired foundation (not Discord's branding), and Neutral is always Graphite. The fullscreen wheel applies its own intensity (default Immersive, or Inherit). Custom palettes can be created, edited, duplicated and deleted in Settings and assigned to sections ([record](phase-7.md#10-consolidated-continuation-reconciliation-outcomes)).*

Approved future feature: create a theme from local artwork. Extract representative colors locally, generate candidate palettes, offer accent selection/manual refinement/intensity preview and contrast validation, save a named token set, and allow association with catalog groups. No requirement to store the artwork or recompute on every song. Detailed generator UI, algorithm and artwork retention policy are deferred. Do not require a network image service.

## 3. Dashboard architecture and responsive composition

### 3.1 Canonical structure

```
┌─────────────────────────────────────────────────────────┐
│ Rhapsode             Share session ▾   Singers ...      │
├─────────────────────────────────────────────────────────┤
│ Now playing: @current                  Readiness timer  │
│ [optional song information]            [timer controls] │
│ Next in line: @next                 Skip | Hold | Boot  │
├───────────────────────────────────┬─────────────────────┤
│ Queue (count)         Add singer  │ Performance*        │
│ 1 @next                           │ Song selection      │
│ 2 @waiting                        │ Mode / casting      │
│ ... independently scrolling ...   │ Embedded wheel      │
│ Holding (count) ▾                 │ Filters / result    │
│ @held                      Return │ ... scrollable ...  │
├───────────────────────────────────┴─────────────────────┤
│ Discord preview        [Exact text / Rendered] Edit  ↗  │
│ [bounded live message preview]                          │
│ [local feedback / recovery]                             │
│ Undo                     Advance  Copy  Advance & Copy │
└─────────────────────────────────────────────────────────┘
* Performance controls shown here describe future capacity only.
```

Three layers: context (header and Now Playing), workspace (active queue, holding and optional performance), operations (Discord preview, feedback and persistent action bar). No permanent sidebar. Current singer and readiness timer above workspace; Next in Line integrated beneath current singer information; Skip/Hold/Boot refer to current singer. Queue left and dominant; Holding beneath waiting entries; performance right, independent. Primary actions at bottom, Undo to left. The diagram represents structure, not pixel-perfect rendering or mandatory future controls in Phase 4.

### 3.2 Sizing and reflow

| Parameter | Approved baseline / default |
|---|---|
| Maximum centered dashboard width | 1,440 CSS px |
| Outer horizontal padding | 16 px typical; 8–12 px in narrow reflow as needed |
| Workspace gap | 16 px |
| Preferred queue / performance ratio | 65 / 35 of available workspace |
| Minimum two-column queue width | 360 px |
| Minimum two-column performance width | 320 px |
| Two-column breakpoint | 840 CSS px, subject to actual content fit |
| Minimum comfortable operational width | 640 CSS px (not an accessibility cutoff) |
| Reflow target | 320 CSS px |
| Standard header height | 56 px; 48–52 px compact, can grow if required |

| Viewport width | Layout |
|---|---|
| ≥1,200 px | Expanded two-column workspace when performance exists |
| 840–1,199 px | Compact two-column; enforce both minimum widths |
| 640–839 px | Stacked queue-first workspace; collapsible performance region with direct access |
| 320–639 px | Graceful single-column reflow; wrap controls and allow page scrolling |

When a two-column layout is active, start with 65/35, protect minimum widths, and distribute excess space without forcing the ratio. At 960 px with 16 px padding each side and 16 px gap, available workspace is about 912 px, giving about 592/320 px. Use available CSS viewport/content width, not device detection or physical monitor size. Browser zoom and OS scaling change the usable viewport. The dashboard must be comfortably usable alongside Discord on roughly half a desktop monitor. No horizontal page overflow from long names, previews, dialogs or ordinary controls.

If no performance components exist in the current phase, use the available workspace for queue management; do not render a blank permanent right column or disabled fake features. When implemented, the performance region accommodates song selection, performance mode, expandable casting, embedded wheel, filters and result without altering the shell or queue order. Details in §10.

### 3.3 Scroll ownership and persistence

At normal desktop heights, keep header, Now Playing/Next in Line, queue heading/Add Singer, compact export and action bar visible. Waiting list scrolls independently; performance has independent vertical scrolling. Holding is bounded, collapsible and may scroll independently while open. Long announcement and recovery contents have bounded scrolling or expansion. Prefer a compact, stable feedback area; persistent errors may expand as needed without hiding primary controls.

In stacked layout, use a primary workspace scroller rather than several nested vertical scrollers. Provide direct ways to reach Holding and Performance without traversing a long list. A collapsed performance region remains discoverable and can expand to display the actual wheel once implemented. In very short or highly zoomed windows, relax pinning and allow ordinary page scrolling; retain sticky primary actions only where they do not obscure essential content or focus. Access to every operation takes priority over a rigid fixed-height shell.

## 4. Queue management

### 4.1 Domain contracts to preserve (verify against current implementation)

Singers rotate to the back after a completed turn; valid additions append according to existing session rules; the manager may reorder or remove. Waiting list excludes the current singer as another actionable waiting entry. Holding is a distinct ordered state outside rotation. Return supports front, bottom and custom placement. Skip supports bottom, holding and removal. Persistent singer identities recognize canonical usernames, legacy usernames retained as aliases, nicknames and known Discord IDs; exact ID takes precedence, ambiguous matches require review and existing duplicate-prevention rules apply. Directory merges/deletions require confirmation. The reported Undo history holds 50 actions, with conflicting reversals rejected. Do not create a parallel queue or identity state engine. Empty/single-singer promotion and rotation, valid identity formats, and precise mutation/Undo behavior follow the domain implementation.

### 4.2 Now Playing and Next in Line

Now Playing label in secondary 12–13 px; canonical username 24/30 semibold; optional song 13–14 px and saga accent text. Omit empty song/saga fields rather than padding every turn with placeholders. Next in Line uses 15/20 medium and reflects the first waiting singer under the actual queue contract, even when list scroll is far from the top. No current or next singer: explicit neutral text (e.g. “No current singer”, “No waiting singer”), not an empty unexplained region.

Direct current-singer actions: Skip (destination menu), Hold, Boot. Advance is in the bottom bar. Timer on the right of Now Playing; narrow reflow places it beneath current identity and above Next in Line. Do not imply Hold or Boot affects Next in Line. Actions disabled or unavailable when domain contract says so.

### 4.3 Waiting list and identity

Approved minimal row anatomy: dedicated drag handle, position number, canonical Discord username, persistent contextual menu (ellipsis). Standard 38 px minimum row; align positions, usernames and menu targets; use subtle first-row/next-in-line treatment rather than strong decorative badge. No mandatory avatar, secondary nickname, alias chip, or numeric ID on every row. Full value available through keyboard- and pointer-accessible details when truncated; copying uses underlying identity, not displayed ellipsis.

Contextual menu includes supported move-to-front, move-to-bottom, move-to-position, hold, view singer details and boot actions. Group placement, ordinary context and destructive actions. Disable meaningless placement actions. Details on demand can show the preferred name, aliases, known ID, current status and direct link to corresponding directory entry. Do not expose unsupported actions.

### 4.4 Add Singer (superseding earlier persistent-input proposal)

**Approved:** Option A, a permanently accessible labeled Add Singer button in the fixed queue header. Open input only when needed. The on-demand addition workflow must accommodate individual and bulk additions; do not render a permanent single-singer input or constrain bulk input to a tiny field. The detailed single/bulk behavior and interaction surface come from the primary Claude Code development contract. The user explicitly delegated those details; this handoff does not invent a separate parsing or commit workflow.

When a singer input or autocomplete is used:

| Situation | UI treatment |
|---|---|
| Existing identity | Prominent canonical username, secondary matching context |
| Alias match | Explain matched identifier |
| Exact Discord ID | Prioritize exact identity under existing rules |
| Ambiguous match | Explicit selection; never silently guess |
| Already waiting | Show In queue; prevent duplicate |
| Current singer | Show Now playing; prevent duplicate |
| Held singer | Show On hold; direct to return flow |
| No match | Offer valid new singer creation under actual identity rules |
| Invalid input | Specific local error and correction |
| Successful individual addition | Clear and retain entry focus if surface remains open; otherwise sensible return focus |
| Cancel | Close safely; restore Add Singer focus |

Keyboard combobox conventions: arrows navigate, Enter accepts/commits appropriate action, Escape dismisses. Do not interfere with native text editing. Bulk workflow details, validation, review, duplicate handling and commit semantics must match its authoritative implementation; do not infer them from simplified single-add mockups.

### 4.5 Placement and holding

Pointer reorder via handle, clear insertion indicator (e.g. 2 px accent line with marker), automatic scrolling near list edges, commit only on valid drop. Cancel/invalid drop leaves original order intact. Keyboard and non-drag pointer alternatives through existing placement controls and contextual Move to front/bottom/position. Use a small position-selection popover; position refers to final waiting-list placement. Follow moved singer with focus after commit. Do not require a drag for any placement operation.

Holding is visible beneath active waiting list, without active-queue position numbers. Heading and count remain visible when collapsed. Empty explanation is compact. Show one to three rows by default; scroll larger lists; suggested expanded cap about three standard rows plus heading and no more than roughly 35% of queue workspace, adjusting to keep active list useful at shorter heights. Collapse/expand is explicit, and empty holding does not consume disproportionate space. Return is a direct labeled control; applicable additional operations in context menu.

Return popover: Front (next waiting, not forcibly replace current singer), Bottom, Choose position. Bottom preselected as approved conservative default, explicit commit. Custom placement shows position and nearby singer where useful. Cancel leaves state unchanged. Current/empty session edge behavior follows actual domain rules.

### 4.6 Advance, Skip, Hold, Boot and Undo

| Operation | Intent / UI behavior |
|---|---|
| Advance | Ordinary rotation; distinct bottom control |
| Skip | Interrupt turn and explicitly choose move to bottom, holding or remove |
| Hold | Temporarily remove from active rotation |
| Boot | Remove from this session, not permanent directory deletion |
| Undo | Reverse latest eligible management operation under existing history rules |

Direct Hold and Boot for current singer intentionally overlap Skip destinations. Waiting/held applicable actions accessible contextually. Reversible session Boot is immediate with contextual Undo feedback; permanent directory deletion/merge requires confirmation. Do not use a routine destructive confirmation dialog for every hold/boot when reversal is supported. If domain behavior makes an operation irreversible, review the appropriate confirmation treatment rather than promise Undo falsely.

Persistent Undo is available in bottom bar, disabled when unavailable; communicate last action in accessible label/description. Contextual feedback offers recovery for reversible operations. Do not make a contextual Undo accidentally reverse an unrelated newer operation: use actual history semantics, update/invalidate the contextual control when its target is no longer eligible. Conflicting reversals explain the reason; do not silently revert unrelated state. Undo cannot retract an announcement already pasted into Discord. Visual history timeline deferred.

### 4.7 Empty and busy states

Retain dashboard shell for empty, solo, holding-only and populated sessions. Use concise explanations and reachable Add Singer/Return. No oversized empty-state illustrations or onboarding takeover. Disable inapplicable actions according to state; do not assume a single singer must or must not rotate without checking the domain contract. Preserve queue visibility and controls with 30–50 waiting singers and large supported sessions. Full identity remains accessible despite truncation.

## 5. Readiness timer

### 5.1 Ownership and state model

Approved two-minute (120-second) readiness countdown belongs to the current singer's turn, not to the session or next singer. Inactive by default; manager starts it. It is not a performance-duration timer. Expiration does not change the queue. Underlying elapsed-time reconciliation, audible alert and transition behavior were reported implemented; verify against Phase 3 source/tests.

| State | Display | Adaptive main control | Stop | Reset | Progress |
|---|---|---|---|---|---|
| Inactive | Dimmed 02:00, Inactive | Start timer | Disabled | Disabled | Empty |
| Running | Remaining MM:SS, Running | Pause | Enabled | Enabled | Remaining fraction, decreasing |
| Running, final 15 seconds | Amber remaining MM:SS, Time nearly up, warning icon | Pause | Enabled | Enabled | Warning-colored remaining fraction |
| Paused | Frozen MM:SS, Paused, pause icon | Resume | Enabled | Enabled | Frozen, muted |
| Expired | 00:00, Readiness expired, danger icon | Disabled (reserve same slot) | Enabled | Enabled | Empty |
| No current singer | Inactive/unavailable, clear explanation if needed | Disabled | Disabled | Disabled | Empty |

Start initiates immediately at 120 s; Pause freezes remaining time; Resume continues it; Stop restores inactive display; Reset restarts immediately at 120 s, including from paused or expired. Reset is not Stop. Use a stable labeled Start/Pause/Resume control and separate icon-only Stop and Reset controls, with accessible names and tooltips (Reset: “Reset and restart the two-minute timer”). Default timer targets 36 × 36 px, primary timer control sized for longest label. Avoid prominent accent competition with the main action bar; keep timer hierarchy local to Now Playing.

Use 32/36 medium tabular numerals, dimmed secondary foreground while inactive, ordinary foreground while active, semantic warning/danger when applicable. Thin horizontal remaining-time bar (4 px default, 2 px radius) represents fraction of 120 seconds remaining; no independent timing clock. Inactive and expired both have empty bars, differentiated by text and numeral display. Warn during running final 15 seconds with amber text/icon; no blinking, shaking or repetitive sound. Pause must retain the time and clear the running warning presentation in favor of explicit Paused status. At zero, persist 00:00 and the expired status until Stop, Reset, or applicable queue transition; attempt the established audible notification once per expiration, with sufficient visual feedback even if playback fails. No expiration modal.

Current-turn transitions (Advance, Advance & Copy, Skip, Hold, Boot as applicable) deactivate readiness for the new turn; do not reset the timer merely because a waiting singer changes or the theme changes. Verify single-singer rotation and Undo timer behavior against the domain contract. Ordinary navigation does not deactivate or pause a running timer. Background-tab throttling must reconcile actual elapsed time and show correct remaining/expired state when visible again. Ordinary local restoration follows existing persistence semantics; shared-session import always starts inactive. No assumption that a browser can play audio when closed or background-restricted.

### 5.2 Placement and secondary status

Place timer inside Now Playing, right-aligned at desktop and half-monitor widths. Reflow beneath current identity, above Next in Line when necessary. Keep controls there, not a standalone dashboard panel. Secondary screens may show a compact read-only timer status for running, paused and expired states, with an accessible label and return-to-Now-Playing shortcut. Hide the secondary indicator when inactive. It is not a second controller or independent timer. Preserve state when navigating or opening overlays.

Announce meaningful state transitions, final warning once and expiration promptly via accessible status handling. Do not announce each tick. The displayed time remains readable on demand. Reduced motion uses discrete time/bar updates without decorative animation.

## 6. Discord export

### 6.1 Established behavior (verify)

Editable Discord Markdown announcement templates and template persistence were implemented in Phase 3. Plain usernames are the default; experimental Discord ID mentions are selectable and use plain-username fallback for missing IDs. Exact syntax and field formatting follow the existing exporter; earlier examples using `@username` are illustrations, not mandatory new output format. Live preview and clipboard payload are generated by the same existing export logic. Copy does not change queue; Advance does not copy. Advance & Copy commits and saves the new queue state before attempting to copy the corresponding announcement. Retry Copy reuses the retained failed payload without any further advancement. Preserve existing semantics and verify exact preview/clipboard fidelity and retry lifetime.

### 6.2 Preview and action bar

Discord preview directly above persistent operations bar. Header contains mode switch, Edit template, expansion access. Body bounded to approximately three lines / ~70 px including padding at default scale; long content can scroll or be explicitly truncated, with clear expansion access. Local status/recovery area near preview, compact and stable in ordinary states. Undo at left; labeled Advance, Copy, Advance & Copy in that order, grouped toward right. All three minimum 40 px high and matched heights; Advance & Copy filled accent, others secondary outlined/surface. Do not combine them into a split button or hide in overflow. At narrow widths, wrap Undo separately before wrapping the three primary controls; allow more wrapping if needed at 320 px. Very short viewport may further collapse preview, keeping access to full text.

**Approved modification:** dashboard preview switches between Exact Text and Rendered Preview. One view at a time, same underlying data and bounded geometry. The earlier exact-only recommendation is superseded. Rendered as initial default and local persistence of the mode preference are suggested defaults from the post-approval discussion, not separate explicitly approved requirements. If existing settings dictate otherwise, document the chosen default. The switch must not affect actual clipboard content, queue state or template.

| Mode | Presentation |
|---|---|
| Exact Text | Complete underlying announcement string, literal Markdown/mention syntax, preserve whitespace and line breaks; wrap visually without changing source |
| Rendered | Safe, local approximation of announcement-relevant Discord Markdown, within Rhapsode visual identity; supported text formatting/headings/lists etc.; graceful readable fallback for unsupported syntax |

Use Plex Sans. Do not claim exact Discord rendering fidelity for the approximation. Do not execute arbitrary HTML/scripts or automatically fetch external resources from message content. Exact mode is authoritative for inspection and manual copying, including mention markup. Rendered preview need not resolve remote mention identity data or simulate notifications. Preview text, markup and line breaks must remain selectable in the exact expanded view. Copy always uses full generated payload regardless of truncation, wrap or selected preview mode.

Expanded preview is a dedicated dismissible dialog with both modes and independently bounded scroll. Provide complete selectable exact text as manual-copy fallback even when browser clipboard access fails. Restore focus to expansion trigger on close. Inline expansion mockups are illustrative; the approved production direction is overlay rather than an unbounded dashboard expansion.

### 6.3 Actions, partial success and recovery

| Operation | Required sequence |
|---|---|
| Copy | Generate/use current announcement, attempt clipboard write; no queue mutation |
| Advance | Commit ordinary queue rotation under domain rules; no implicit export |
| Advance & Copy | Advance and persist, then generate/use saved-state announcement and attempt clipboard write |
| Retry Copy | Copy the exact retained failed payload; never advance again |

Pending operations prevent duplicate execution as needed and preserve button geometry/labels. Do not use a fake delay to show a spinner. Report success only after the actual operation completes. Distinguish save failure from clipboard failure. When save fails, do not copy an uncommitted proposed advanced announcement; reconcile displayed state according to actual persistence contract, not a guessed rollback. When save succeeds but clipboard fails, preserve the advanced state and explain partial completion.

| Condition | Suggested feedback |
|---|---|
| Ready | No prominent status needed |
| Copy success | “Announcement copied.” |
| Combined success | “Queue advanced and announcement copied.” |
| Copy failure | “Clipboard copy failed. Queue unchanged.” Offer appropriate retry/manual text |
| Combined partial success | “Queue advanced. Clipboard copy failed.” Offer Retry Copy and View announcement |
| Queue persistence failure | “Queue could not be saved.” Explain recoverable next step based on actual state |
| Retry success | “Saved announcement copied. Queue unchanged.” |

Feedback is local to export, not a global success toast. Success shown briefly (~2.5 s default); failures and valid recovery remain discoverable until resolved/dismissed/invalidated. No clipboard sound. Use semantic color and text/icon. Avoid layout shifts for routine status changes. Persistent errors may expand when needed, with bounded content and accessible recovery. Success announcement polite, errors appropriate to urgency without focus theft.

A retry payload may differ from the new live preview after another advance, Undo or template change. If still retained by the actual Phase 3 contract, show that it refers to an earlier announcement, identify the affected singer or source state, provide view/manual-copy access and distinguish “Retry earlier copy” from ordinary Copy (which always uses the current live announcement). Do not silently substitute regenerated content for a retry payload. If subsequent operations invalidate it, accurately indicate unavailable recovery instead. Verify lifetime after new copy success/failure, queue mutation, navigation, reload, Undo, and session replacement before implementing this treatment. No clipboard-history archive requirement. Never imply Undo recalls already-pasted Discord text.

### 6.4 Template editor and format settings

Edit template directly reachable from preview header; opens dedicated editing screen preserving session, timer and Undo. Existing template editing/validation/persistence functionality must remain accessible. Plain usernames default; experimental ID-mention preference in relevant template/export settings, not a permanently repeated dashboard toggle. Exact preview exposes actual markup; missing ID fallback remains intact.

Future editor capacity: template source and dynamic field insertion, exact and rendered preview, format preferences, save/restore/validation, and **Import Existing Design**. This approved future feature supports bringing an existing Discord announcement into Rhapsode, preserving familiar static text, headings, separators, emojis and supported formatting, with review and manual assignment of dynamic fields where inference is insufficient. Detailed parser, field-mapping UI, import strategy and editor layout deferred. Do not require a new manager to recreate an existing community design or link this action to session replacement. Session import transfers queue state; template import adapts announcement design. These are independent workflows.

## 7. Session portability and manager handoffs

### 7.1 Established Phase 3.5 contracts (verify)

| Property | Reported contract |
|---|---|
| Primary format | Shareable snapshot link |
| Alternative | Session-only JSON file |
| Included | Current singer, waiting and holding order, usernames, known Discord IDs, snapshot creation time |
| Excluded | Readiness timer, Undo, song selection/casting, catalog, performance history, recipient application settings/templates |
| Directory | Retain existing directory; add unknown singers under identity-resolution contract |
| Conflicts | Manual resolution; block duplicate identity mappings until resolved |
| Existing session | Explicit replacement confirmation |
| Successful import | Timer inactive; previous Undo history cleared |
| Cancellation | Preserve local session and timer |
| URL fragment | Clean up after import or cancellation |
| Stale tabs | Recheck relevant local revisions before commit |
| Long-link warning | 2,000 characters |
| Link-data cutoff / file fallback | 16,000 characters |
| Maximum supported singers | 500 |
| Maximum supported payload | 128 KiB |

Verify exact serialized fields, inclusive/exclusive limit comparisons, and whether thresholds apply to URL, encoded fragment or decoded payload against Phase 3.5; do not infer them from fictional examples. Snapshot is independent local copy, not synchronized room, connection, invitation, ownership transfer protocol or access-controlled service. Do not claim encryption/privacy protections not actually supported. Links/files may contain singer information; explain that recipients can import it. Local-first does not prevent data from being shared deliberately. One manager/one active VC remains the operational model.

### 7.2 Share surface

Dedicated labeled Share session header action, compact icon equivalent only when necessary; secondary to main Advance & Copy. Anchored popover ~360–400 px, small responsive dialog when anchor does not fit. Show concise snapshot explanation, current/waiting/holding counts and link field, Copy session link primary, Export session file secondary. At warning threshold explain risk of truncation and offer file; at cutoff file becomes primary and do not produce unusable link. At hard snapshot limits explain actual problem. Link selectable in full for manual recovery, even if visually abbreviated. Copy-link feedback stays within share surface; never confuse with announcement-copy status. Confirm only actual file export initiation/completion as known.

Proposed snapshot freshness treatment approved in Round 6: generate when surface opens, keep snapshot stable, indicate when local queue changes and offer Refresh snapshot; reconcile generation timing with existing Phase 3.5 API before implementation. Do not silently update a link a manager is inspecting. Sharing itself must not mutate queue or timer.

Suggested disclosure: “Anyone you share this link or file with can import the included singer information. Your session is shared as a snapshot, not a live connection.”

### 7.3 Import review

Link and session-only file reuse the same validation, staging, identity-resolution and confirmation flow. Validate before mutation. Incoming link opens review, not immediate replacement. A first-time manager can directly import without completing a setup wizard. Use read-only queue-first dialog, approximately 600–680 px max width; retain accessible footer while content scrolls. Show snapshot creation timestamp (unambiguous local time with timezone where useful), current singer, next in line, complete ordered incoming waiting list and separate ordered holding list with counts; use familiar username and position styling but no drag handles or working queue controls. No arbitrary preview truncation that prevents reviewing all singers. Show directory impact (known/unknown and relevant conflict summary), retained settings/templates/catalog, and timer/Undo reset implications.

Resolve conflicts in import review; show relevant incoming identity, candidate local identities and evidence (username/alias/ID as available). Use actual allowed resolution choices, not invented merge semantics. No auto-select when ambiguous; import unavailable until blocking conflicts/duplicate mappings resolved. Stage permitted directory additions/changes until successful commit; never implicitly merge records based on similar usernames. Exact merge/conflict-resolution workflow follows existing contract.

Empty session: explicit Import session commit. Populated local session: separate replacement confirmation step within same dialog (not nested modal), accessible Back and Cancel; identify current singer and counts of existing session, explain current session replacement and timer/history clearing, retain settings/directory as specified. Confirm with explicit Replace session action, safe initial focus. Optional Export current session file safeguard before replacement if supported; do not force export. Do not assume checkbox confirmation from an earlier laboratory is canonical. When local revisions change, recheck and show renewed review before commit; don't silently retry destructive replacement.

Success: close dialog, return to dashboard with imported state, timer inactive, fresh Undo history and brief accessible dashboard notification. Cancellation: local state/timer unchanged (timer may naturally elapse), dismiss and clean up URL fragment where applicable. On failure, show actual outcome and recoverable next step; do not claim rollback/atomicity unless supported. Until successful commit, existing operational state remains authoritative; any persistence inconsistency must be handled by established recovery logic.

### 7.4 Errors and session files

| Error category | Treatment |
|---|---|
| Invalid/incomplete link | Explain; ask for fresh link or session file; dismiss safely |
| Unsupported format/version | Explain incompatibility; no invented conversion |
| Invalid JSON/session file | Explain; choose another file |
| Size/singer limit | Specific supported-limit explanation |
| Duplicate identity mapping | Review matches; block commit |
| Local revision changed | Renew review/confirmation |
| Save/import failure | Accurate persistence outcome and supported recovery |
| Clipboard failure | Manual selectable link, retry if supported |

Error categories and actions must correspond to actual importer. No blank dashboard or indefinite spinner on invalid input. Technical detail optional, understandable message primary. Dialog focus/commit/cancellation conventions in §8–9.

Session Options menu exposes Import session file and Export session file. JSON is supported portability, not merely a debug feature. Clearly distinguish session-only snapshot from full application Backup and restore, which belongs under Settings > Application data (with menu shortcut). Import source does not alter the shared review workflow after validation. No synchronization or participant-facing queue UI is introduced.

## 8. Navigation and secondary surfaces

### 8.1 Information architecture and header

Dashboard is home. Horizontal app header, no permanent sidebar, shallow navigation. Rhapsode mark + wordmark acts as return-to-dashboard link. Direct Share session plus adjacent independent chevron button named “Session options” (opens file/backup menu, not a change to primary Share behavior). Header destinations: Singers, Catalog, Settings; template editor through contextual Edit template. Show only available functionality. Active destination identifiable visually and semantically. Use labeled navigation by default, compact icon equivalent when needed, grouped secondary menu on genuinely narrow widths. Maintain direct Share Session access; accessible names/tooltips for icon-only controls. Approximate ranges ≥840 labeled where fit, 640–839 compact, below 640 grouped as needed. Fit-based breakpoints override illustrative 780/560 thresholds; preserve essential access at 320. Standard height 56 px, compact 48–52 px default, allow wrap/growth for access. Read-only active readiness status on secondary screens per §5.2.

| Destination | Access and scope |
|---|---|
| Dashboard | Brand/home; primary queue workspace |
| Singer directory | Singers + contextual identity detail links; existing search/edit/alias/ID/merge/deletion functionality |
| Song catalog | Catalog; persistent music and group management, later casting/theme assignments |
| Template editor | Edit template in export; preserve existing editor; future import design |
| Settings | Header; Appearance, Preferences, Application data, About are suggested groupings |
| Session file actions | Adjacent Session options; import/export snapshot |
| Backup and restore | Settings > Application data, shortcut from Session options |
| Future fullscreen / standalone wheel | Embedded wheel expand, independent public entry point; §10 |

Directory/catalog/template/settings use dedicated screens with shared header, typography, palette, geometry and ordinary page scrolling. Form widths may be narrower than dashboard; avoid artificially stretching forms. Opening singer details can deep-link to corresponding directory record if available. Song selection is not a catalog editing workflow. No requirement to finish detailed secondary-page layouts now; existing operations must remain reachable. Do not show links/buttons to unavailable pages as though functional.

### 8.2 Surface conventions

| Surface | Use | Suggested dimensions |
|---|---|---|
| Contextual menu | Queue row actions, Skip, Session options | 200–260 px, content-driven |
| Popover | Share, Return, Move to position, singer details | 280–400 px |
| On-demand add surface | Single/bulk Add Singer per existing development contract | Follow contract and responsive fit |
| Small dialog | Focused confirmation / review | 360–440 px |
| Review dialog | Session import/conflicts/replacement, expanded preview as appropriate | 600–680 px or appropriate content width |
| Dedicated screen | Directory, catalog, template, settings | Content-driven, shared shell |
| Presentation surface | Future fullscreen/public wheel | Dedicated; later detailed design |

Use at least 16 px viewport margins where available, 8 px overlay corners, restrained shadow, ~55% neutral backdrop for modal dialogs. Overlays adapt to available viewport, may reposition/flip, and scroll internally when needed. Dialog title, concise explanation, content and accessible footer actions; no ornamental icon panels. Avoid stacked dialogs: use steps in existing dialog. Drawers deferred until concrete workflow justifies them, given half-monitor constraint. Menus and lightweight popovers dismiss with Escape or appropriate outside interaction. Non-modal popovers do not trap focus unnecessarily. Modal dialogs manage focus, trap Tab while active, support explicit cancel/close and appropriate Escape; dirty/destructive flows must not silently discard by backdrop click. During pending commits, accurately communicate cancellation availability and block duplicate submission.

### 8.3 Continuity

Ordinary navigation preserves current singer, active queue, holding, running/paused/expired timer state, Undo history, committed song (where applicable), effective theme and valid pending clipboard recovery. State is not owned by a transient screen instance. Return to dashboard restores sensible queue scroll position and holding expansion where valid, especially after secondary edits. Do not restore focus or scroll to a removed element. Dirty edits require appropriate save/discard handling; navigation should not silently reset application state. Explicit confirmed session replacement and application restore are distinct from ordinary navigation.

## 9. Interaction and accessibility

Target WCAG 2.2 Level AA, with stricter text contrast as specified in §2.5. Do not claim certification from design alone. Reference standard: https://www.w3.org/TR/WCAG22/ ; keyboard patterns: https://www.w3.org/WAI/ARIA/apg/ . Use native HTML semantics where adequate; avoid complex custom widgets without implementing their full keyboard/focus behavior. Use headings, landmarks, lists and actual buttons/links/controls, accessible names and selected/expanded/disabled states. Visible tooltips supplement rather than replace labels and names.

### 9.1 Control states

| State | Required behavior |
|---|---|
| Default | Clear resting appearance |
| Hover | Meaningful surface/accent feedback without shift |
| Pressed | Immediate acknowledgement |
| Focused | Visible 2 px focus outline + 2 px offset; contrast adjusted where needed |
| Selected | Persistent visual and semantic state |
| Disabled | Cannot execute; identifiable; explain reason when needed |
| Pending | Preserve dimensions/label; prevent accidental duplicate execution |
| Invalid | Specific problem and correction near affected field/action |
| Successful | Report only actual completed operation |
| Failed | Accurate outcome and recovery, persistent where needed |

States can coexist (focus + hover etc.). No grow/bounce/shift on hover, no label resizing that displaces neighbors, no focus destruction from theme change or routine re-render. Reserve indicator space where needed. No artificial loading delays.

### 9.2 Keyboard operation and navigation

Logical visual order: header → Now Playing/timer/current actions → queue/Add Singer and row controls → Holding → implemented performance controls → preview controls → Undo and three main actions. Only genuinely interactive elements enter normal Tab order; use semantic region landmarks/headings. **Approved skip links:** keyboard-focus-revealed “Skip to Now Playing”, “Skip to queue”, “Skip to primary actions”, providing direct access without tabbing through every singer. Ensure target is actually focused/visible, including under persistent regions. Do not require pointer hover.

| Component | Behavior |
|---|---|
| Button | Enter / Space |
| Link | Enter |
| Menu | Appropriate arrow navigation, Enter selection, Escape dismissal |
| Autocomplete | Arrow suggestions, Enter accepts, Escape dismisses, preserve text editing |
| Checkbox | Space |
| Native select | Platform conventions |
| Dialog | Initial focus, contained Tab order, appropriate Escape and explicit dismissal |
| Non-modal popover | Logical focus order, no unnecessary trap |
| Placement | Direct non-drag front/bottom/custom operation |
| Preview switch | Accessible selection state and conventional keyboard control |

**Approved context-sensitive Undo shortcut:** Ctrl+Z / Cmd+Z invokes queue Undo only in compatible operational context, not editable inputs, textareas, contenteditable/editor contexts, composition, unrelated dialogs or contexts with native Undo. Visible Undo remains primary discoverable mechanism. Do not intercept Ctrl+C. No global single-key or risky Advance/Boot/Hold/Copy shortcuts in Phase 4; configurable shortcuts deferred until real use justifies them.

### 9.3 Focus restoration

| Event | Default focus destination |
|---|---|
| Advance, Copy, Advance & Copy | Same surviving initiating control |
| Reorder | Follow moved singer's equivalent control |
| Hold/Boot waiting singer | Next surviving row's equivalent control; previous if last |
| Empty active list | Add Singer or sensible surviving control |
| Successful individual add | Input if open for another addition; otherwise appropriate return target |
| Cancel add | Add Singer trigger |
| Close contextual menu/popover | Surviving originating control |
| Close expanded preview | Expand trigger |
| Import success | Now Playing or dashboard heading |
| Cancel import | Origin or dashboard when incoming link initiated flow |
| Navigate | New screen heading/main content focus target |
| Destructive confirmation | Safe initial focus or explanatory content, not destructive action by default |

If initiating control disappears/disabled, move focus to nearest logical surviving target. Bulk addition and step-based review follow appropriate contract and context. Keep focused elements visible; no hidden/clipped focus behind sticky bars. No focus theft for routine status changes or timer expiration. Ensure adequate scroll padding and focus visibility when using internal scroll containers.

### 9.4 Contrast, targets, reflow

All actual supported color/intensity pairings and semantic states must meet §2.5; test intermediate theme transitions or bypass unsafe interpolation. Text labels and status icons/structure supplement colors. Controls use §2.3 target dimensions (compact minimum 28 × 28 CSS px exceeds WCAG 2.2 AA 24 × 24 baseline subject to exceptions). Icon artwork is smaller than target area. All drag operations have single-pointer non-drag and keyboard alternatives. Tooltip triggers work for keyboard and pointer as appropriate; don't rely on tooltip-only error messages.

Support 200% text enlargement and reflow at 320 CSS px (e.g. 1280 CSS px starting viewport at 400% zoom) for ordinary content. No clipping of text or inaccessible controls, no forced zoom reduction, no horizontal page scroll for ordinary UI. 640 px remains comfort target, not minimum allowed width. Let sticky/persistent regions relax at extreme zoom/short height; preserve every operation even if it requires scrolling. Test narrow dialogs, focused elements and long content.

### 9.5 Feedback and announcements

Feedback near originating operation: queue contextual messages/Undo, export status/retry, Share popover copy feedback, timer within Now Playing, import success dashboard notification after dialog closes. Global notifications reserved for appropriate cross-surface events. Ordinary success ~2.5 s where applicable; errors and recovery persist while valid and needed. Do not expire the only essential recovery control. No notification-induced major layout shifts in normal operation. Announce meaningful queue changes (affected singer and new position/current state), Undo, clipboard success, timer start/pause/resume/stop, warning once and expiration. Polite status for ordinary changes, appropriate urgency for blocking errors and expiration; no per-second countdown announcements or redundant live regions. Use actual semantic labels, accessible selected/invalid states and non-color cues.

### 9.6 Confirmation policy

No confirmation for routine reversible Advance, Skip-to-bottom, Hold, reorder, or Boot; Return requires explicit placement. Permanent directory deletion, identity merge, active-session replacement, full application restore and discarding unsaved consequential edits require explicit informed confirmation. Name the affected data and consequences. Where Undo is not available, do not promise it. Prevent duplicate commit and communicate actual outcomes. Avoid unnecessary destructive red emphasis for routine queue actions; stronger treatment appropriate in final irreversible confirmation.

### 9.7 Motion and sound

| Interaction | Default duration / behavior | Reduced motion |
|---|---|---|
| Control feedback | 100–150 ms color/opacity | Immediate |
| Menu/popover | 120–180 ms restrained transition | Immediate |
| Dialog | 150–200 ms restrained transition | Immediate |
| Theme | Approved 300 ms color-only | Immediate |
| Reorder | Optional restrained positional feedback | Immediate |
| Timer | Accurate stepped or smooth remaining bar | Discrete updates |
| Wheel (future) | Exactly 3,000 ms from spin initiation to result | Low-motion treatment, same result timing |

Ordinary transition values are working defaults; do not delay actual actions to complete them. No staggered entrance effects, decorative loading, number rolling, pulsing warning, bouncing buttons or unnecessary large page transitions. Respect system reduced-motion preference. Established readiness expiration sound only in Phase 4; no ordinary copy/queue sounds. Wheel audio later, with appropriate user controls; preserve visual accessibility when audio unavailable.

### 9.8 Safe rendering and local data

Treat usernames, aliases, template text, session data, imported announcement content and artwork as untrusted data. Escape identity text; validate imports before commit; safely render supported Markdown without executing arbitrary markup; preserve exact export text and do not silently transform it. Do not auto-fetch remote images/resources embedded in user announcement previews. No simulated mention actually sends a notification. Artwork processing local. Preserve local-first scope and established privacy/data contracts. Security architecture itself remains governed by repository implementation requirements.

## 10. Future performance and wheel accommodation

Handoff 01 must leave structural space for optional performance features, not implement them prematurely. The roadmap places song performance modes and casting in Phase 5; subsequent wheel/theme/refinement work and formal release follow canonical roadmap through Phase 8. Verify precise later phase labels and scope against roadmap; this handoff does not renumber phases.

- Optional selected song, catalog group/saga metadata; selection does not become prerequisite for queue management. Committed song drives adaptive theme, not mere browsing.
- Performance modes **Unspecified / Solo / Group** per canonical roadmap; no two-option mockup supersedes this three-mode contract. Group enables casting under future functional rules. Character-casting detail deferred.
- Actual animated song wheel within dashboard performance workspace, not just a launch button. Direct expand/fullscreen access; return path to manager dashboard. At narrow widths expand the collapsible performance area to reveal actual wheel.
- Independent public-facing standalone wheel, with no manager-only queue/directory UI. Same underlying wheel implementation as dashboard/fullscreen. This does not imply remote synchronized state, participant queue access, specific public URL or a shared session protocol.
- Every actual spin exactly 3,000 ms. Reduced motion preserves 3,000 ms result timing with low-motion presentation. Shuffle and Restore original order supported. Filters/result/selection, wheel geometry, label density, segment styling, animation curve, sound and fullscreen layout receive later detailed design.
- Performance workspace independently scrollable at desktop; adding casting/filter controls must not resize/reorder the active queue or displace primary controls. Where performance is not implemented, queue may occupy the full available space.

## 11. Decision status and deferred scope

### 11.1 Approval register

| Area | Final approved direction |
|---|---|
| Identity | Modern Classic / Contemporary Instrument hybrid; geometric lyre canonical A + compact B |
| Typography | Marcellus + IBM Plex Sans; role scale and weight hierarchy |
| Palettes | Eleven canonical palettes, adaptive/fixed/neutral, three intensities |
| Round 1 | Queue-forward 65/35; 840 px two-column; 640 px comfort; persistent operations; bounded preview |
| Round 2 | Standard density; restrained geometry; centralized tokens; adaptive/tinted/Laurel; density settings deferred |
| Round 3 | Minimal rows, **button-triggered single/bulk Add Singer**, username-only, bounded/collapsible holding, reversible Boot + Undo |
| Round 4 | Dimmed 02:00, linear remaining-time bar, final 15-second warning |
| Round 5 | **Switchable Exact Text / Rendered** preview, dedicated expansion overlay, local feedback, retained retry payload |
| Round 6 | Dedicated Share action, queue-first import, separate same-dialog replacement step |
| Round 7 | Responsive labeled navigation, adjacent Session options, read-only active timer status on secondary pages |
| Round 8 | Skip links, context-sensitive Undo shortcut, 320 CSS px reflow, formal verification matrix |
| Future features | Local artwork-based palette generation; Import Existing Design; embedded/fullscreen/standalone wheel |

All eight rounds were approved. Their revised decisions supersede earlier contradictory illustrative mockups. The diagrams and interactive experiments in the Design Lab were conceptual, used fictional data and were not production application tests.

### 11.2 Deliberately deferred

Final logo/wordmark exports and optical refinement; additional palette tweaks and ILIUM collection; artwork-generator interface and algorithm; light appearance; user-configurable density UI; detailed directory/catalog/settings/template page layouts; detailed Import Existing Design mapping/parser/UI; detailed character casting; wheel filtering/result layout, standalone route/state-sharing model, fullscreen presentation, animation and sound; optional shortcuts, Undo history visualization, drawer introduction; decorative microinteractions and real VC usability refinements. Formal release remains Phase 8. Deferred detail does not imply existing implemented operations may become inaccessible. Do not surface mock controls for deferred features.

### 11.3 Contract reconciliation before implementation

The following items are not independent implementation findings. Confirm them using canonical docs/source/tests and record any conflict rather than replacing tested behavior with a laboratory simulation.

| Item | Check / decision boundary |
|---|---|
| Phase readiness | Actual checkpoint, Phase 3.5 completion, current test count, roadmap and later handoff gates |
| Queue and Undo | Empty/single-singer transitions, identity formats and duplicate rules, exact eligible Undo/history limits, contextual recovery, timer interaction |
| Add Singer | Primary Claude Code single/bulk addition contract; user delegated details |
| Timer | Reset/stop, paused and expired persistence, background elapsed reconciliation, one audible alert, current-turn transition and Undo behavior |
| Export | Exact payload formatting and template persistence, save failure reconciliation, retry lifetime/invalidation/replacement, manual fallback |
| Portability | Serialization and thresholds, generation timing, identity choices, commit atomicity/recovery, stale revision behavior, URL cleanup |
| Theme settings | Core blend base versus fallback model, contrast adjustments, safe interpolation, actual font asset availability |
| Preview mode | Initial Rendered default and persistent preference are suggested, not separate explicit approvals; define supported safe Markdown subset |
| Navigation | Existing routes and supported destinations; exact fit breakpoints and icon dependency; no fake features |
| Accessibility | Actual contrast, semantics, focus, keyboard, reflow, status and browser behavior require rendered tests |

## 12. Phase 4 verification and acceptance

All requirements below apply to features in Phase 4 or earlier implemented scope. Future wheel/performance/artwork/template-import checks apply when those features are implemented; their absence is not a Phase 4 failure. The existing test suite must continue passing. Do not equate mockup review with implementation verification or claim compliance without testing.

### 12.1 Viewport and state matrices

| CSS viewport (width × height) | Primary check |
|---|---|
| 1920 × 1080 | Centered max width, hierarchy, no excessive stretch |
| 1280 × 800 | Ordinary desktop |
| 960 × 900 | Half-monitor, primary actions accessible; two columns when performance exists |
| 840 × 800 | Two-column fit / breakpoint |
| 720 × 800 | Stacked queue-first; direct holding/performance access |
| 640 × 600 | Minimum comfortable operation |
| 390 × 844 | Narrow reflow, wrapped controls |
| 320 × 640 | Accessibility reflow |
| 960 × 400 | Short window; no focus/control obscuration |

Also test text enlargement to 200%, browser zoom to 400% at an appropriate starting viewport, and reduced motion. Test all eleven palettes and applicable intensity/core-base combinations, actual interaction pairings, transitions and semantic colors. Test realistic sessions:

| State/scenario | Check |
|---|---|
| Empty / first addition | Clear empty state, disabled actions, correct first-singer transition |
| Single singer | Existing rotation edge case, timer ownership |
| 8–15 waiting | Ordinary repeated operation |
| 30–50 waiting | Queue scrolling, primary actions, reorder, direct shortcuts |
| Near supported limits | Queue/import performance, validation, bounded previews |
| Holding-heavy / holding-only | Bounded and collapsible region, return placement, no current singer state |
| Long identities | Full accessible names, no horizontal overflow, correct export |
| Existing/unknown/ambiguous identities | Add/autocomplete and duplicate rules, bulk workflow per contract |
| Running/paused/expired timer | Correct time, background reconciliation, alert, current-turn transitions |
| Complex announcement | Exact and rendered switch, wrap, full manual text, clipboard parity |
| Clipboard failure / save failure | Partial success, retry without advancement, stale payload distinction, actual state |
| Incoming session link / file | Preview, conflicts, limits, confirmation, cancellation and URL cleanup |
| Stale local revision | Renew review before destructive replacement |
| Secondary navigation | Session continuity, timer indicator, dirty-form behavior, focus restoration |

### 12.2 Verification methods

Run existing automated suite and add relevant component/integration tests for interactions and domain-state boundaries. Use browser-based tests for actual focus, scrolling, clipboard behavior (success and denied/failing paths), navigation, imports, reflow and theme changes. Perform automated accessibility scanning plus manual keyboard and screen-reader walkthroughs; automated checks alone do not establish conformance. Review actual responsive screenshots and contrast calculations for all active tokens and states. Evaluate the result using Unslop/Impeccable critique principles: clarity, density, repeated-operation effort, affordances and unnecessary decoration. Record limitations and any deviations. Later real-world VC usage remains necessary before declaring the workflow optimal.

### 12.3 Dashboard acceptance criteria

| ID | Pass condition |
|---|---|
| D-01 | At 960 × 900, workspace fits without horizontal page scrolling; queue and implemented performance columns satisfy minimum widths |
| D-02 | At 640 × 600, queue management remains accessible; at 320 CSS px all ordinary operations reflow |
| D-03 | 30+ singers do not displace primary actions in normal desktop shell |
| D-04 | Current singer, Next in Line and timer remain visible while desktop waiting list scrolls |
| D-05 | Holding is discoverable and bounded; future casting expansion cannot relocate active queue |
| D-06 | Theme changes preserve geometry, state, focus and scroll |
| D-07 | Complete announcement remains accessible despite compact preview |
| D-08 | Queue usable without song or cast; no fake performance controls or empty reserved column |
| D-09 | Later performance features can populate independent region without replacing shell |

### 12.4 Queue acceptance criteria

| ID | Pass condition |
|---|---|
| Q-01 | Current singer is most prominent singer identity |
| Q-02 | Next in Line remains visible during normal desktop queue scroll |
| Q-03 | Canonical usernames primary labels |
| Q-04 | Fixed header Add Singer button accessible without list scroll; on-demand single/bulk workflow follows contract |
| Q-05 | Autocomplete distinguishes exact, ambiguous and existing-session matches |
| Q-06 | Duplicate prevention follows implemented identity rules |
| Q-07 | Valid additions append under existing contract |
| Q-08 | Pointer reorder shows destination before commit |
| Q-09 | Keyboard/non-drag placement parity |
| Q-10 | Held singers distinguishable from waiting |
| Q-11 | Return supports front, bottom, custom placement |
| Q-12 | Holding cannot consume active workspace |
| Q-13 | Skip exposes supported destinations |
| Q-14 | Reversible Boot immediate with clear Undo access |
| Q-15 | Undo available after transient feedback expires |
| Q-16 | Conflicting reversals explain reason |
| Q-17 | Long usernames do not cause horizontal overflow; full identity accessible |
| Q-18 | Empty, solo, held-only and populated states coherent |
| Q-19 | Optional song/casting not required for operation |
| Q-20 | Interaction feedback does not cause unnecessary layout movement |

### 12.5 Timer acceptance criteria

| ID | Pass condition |
|---|---|
| T-01 | Inactive by default, dimmed 02:00 |
| T-02 | Start counts down from exactly 120 s |
| T-03 | Pause preserves time; Resume continues |
| T-04 | Stop returns inactive |
| T-05 | Reset restores 120 s and starts |
| T-06 | Expiration never mutates queue automatically |
| T-07 | Persistent visual expiration and one attempted audible alert |
| T-08 | Applicable current-turn changes deactivate previous timer |
| T-09 | No current singer means timer controls unavailable |
| T-10 | Background tab reflects elapsed time accurately |
| T-11 | Timer belongs to Now Playing at all supported widths; secondary indicator read-only |
| T-12 | Stable digits/control positions; linear remaining-time bar correct |
| T-13 | Final 15-second warning and expiration recognizable across palettes |
| T-14 | Timer operations keyboard accessible |
| T-15 | State announcements meaningful, not per-second |
| T-16 | Shared-session imports start inactive |

### 12.6 Export acceptance criteria

| ID | Pass condition |
|---|---|
| E-01 | Both preview modes reflect same generated announcement |
| E-02 | Copied content exactly matches full generated text |
| E-03 | Mode, visual wrap and truncation do not alter payload |
| E-04 | Advance, Copy, Advance & Copy distinct, matched-height controls |
| E-05 | All three accessible during normal dashboard scrolling |
| E-06 | Copy does not mutate queue |
| E-07 | Advance does not copy |
| E-08 | Combined action persists before copy |
| E-09 | Clipboard failure does not reverse successful advancement |
| E-10 | Retry does not advance |
| E-11 | Retry uses retained payload per contract |
| E-12 | Earlier valid retry payload distinguishable from live preview |
| E-13 | Save and clipboard failures distinguishable |
| E-14 | Complete exact text available for manual copying |
| E-15 | Plain usernames default |
| E-16 | Experimental ID mentions preserve missing-ID fallback |
| E-17 | Edit template directly accessible |
| E-18 | Editor navigation preserves active session |
| E-19 | Long announcements cannot displace primary bar or cause horizontal page overflow |
| E-20 | Feedback accessible, not color-only |

### 12.7 Session portability acceptance criteria

| ID | Pass condition |
|---|---|
| S-01 | Dedicated Share Session discoverable in header |
| S-02 | Sharing does not mutate session or timer |
| S-03 | Snapshot framing accurate, not live synchronization |
| S-04 | Share copy feedback distinct from announcement copy |
| S-05 | Clipboard failure offers usable manual-copy fallback |
| S-06 | Established long-link warning |
| S-07 | Link cutoff activates file fallback |
| S-08 | Unsupported payloads yield understandable errors |
| S-09 | Session-only JSON import/export discoverable |
| S-10 | Link/file share review workflow |
| S-11 | Incoming current singer and complete queue/holding order visible before commit |
| S-12 | Explicit manager approval required |
| S-13 | Populated session replacement has separate same-dialog confirmation |
| S-14 | Blocking conflicts prevent import until resolved |
| S-15 | Duplicate mappings actionable |
| S-16 | Local settings and directory preserved per contract |
| S-17 | Successful import timer inactive, previous Undo cleared |
| S-18 | Cancel preserves existing session/timer behavior |
| S-19 | Applicable fragment cleaned after import/cancel |
| S-20 | Stale revisions require renewed review |
| S-21 | Long preview cannot displace confirmation controls |
| S-22 | Share/import workflows keyboard accessible |

### 12.8 Navigation acceptance criteria

| ID | Pass condition |
|---|---|
| N-01 | Dashboard is primary workspace |
| N-02 | Direct Share Session access, adjacent independent Session options |
| N-03 | Implemented directory/catalog/settings destinations discoverable |
| N-04 | No permanent navigation sidebar |
| N-05 | Compact icon-only navigation has accessible names |
| N-06 | Session files and application backups distinct |
| N-07 | Edit template contextual access |
| N-08 | Existing supported functions remain reachable |
| N-09 | Navigation does not reset session/timer; active secondary status works |
| N-10 | Return restores sensible context |
| N-11 | Unsaved edits not silently discarded |
| N-12 | Modal focus and dismissal handled |
| N-13 | Long content cannot displace dialog footer actions |
| N-14 | Import confirmation step not stacked modal |
| N-15 | Secondary navigation has no horizontal page overflow |
| N-16 | No misleading unimplemented controls |
| N-17 | Shell accommodates future wheel surfaces |

### 12.9 Interaction/accessibility acceptance criteria

| ID | Pass condition |
|---|---|
| A-01 | Essential actions available without hover |
| A-02 | Implemented workflows keyboard-operable |
| A-03 | Non-drag placement alternative |
| A-04 | Accessible names and states |
| A-05 | Visible focus across themes |
| A-06 | Focus survives queue mutations appropriately |
| A-07 | Sticky regions never obscure focused controls |
| A-08 | Dialog focus and dismissal appropriate |
| A-09 | Approved region skip links work; Undo shortcut context-sensitive |
| A-10 | Actual text/control colors meet contrast targets |
| A-11 | Status not exclusively color-coded |
| A-12 | Stable control geometry |
| A-13 | Approved pointer target minimums met |
| A-14 | Pending operations prevent unintended duplicate execution |
| A-15 | Failures identify operation and recovery |
| A-16 | Confirmation policy distinguishes reversible and consequential actions |
| A-17 | Meaningful, non-repetitive status announcements |
| A-18 | Reduced motion respected |
| A-19 | Essential controls accessible during text enlargement and 320 px reflow |
| A-20 | Rendered preview does not execute untrusted markup or modify export |
| A-21 | Existing functional tests continue passing |
| A-22 | Unimplemented features not presented as operational |

## 13. Completion and handoff boundary

Handoff 01 is the approved design specification, not a claim that Phase 4 has been implemented or that its acceptance criteria pass. The implementer should preserve domain behavior, reconcile the checks in §11.3, apply the approved visual and interaction requirements, run the verification matrix and record any deviations with rationale. Later design handoff and roadmap govern detailed performance, wheel, customization and presentation work. No repository modification, commit, push, dependency installation, deployment, implementation prompt or automated audit was performed during this consolidation.
