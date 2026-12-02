# Phase 7: Visual identity and adaptive themes

**Status (2026-12-02): finally approved.** Phase 7 has the owner's technical acceptance and the Design Lab's final visual approval ([Handoff 02](handoff-02.md) and [Handoff 02.1](handoff-02.1.md)), and is closed for review ([section 16](#16-final-approval-handoff-02-and-021-and-the-local-checkpoint)). Batches A to E are implemented. The earlier sections, 1 to 14, are the record of how the work went and are kept as written; where they say a decision is open or that Handoff 02 is missing, section 16 says what became of it. Nothing is pushed or deployed. The GiraWheel export fallback stays. [Phase 7.1](phase-7.1.md) (the Pick 3 darts) is approved and queued, and has **not** started.

Evidence labels: **Executed** (I ran it), **Inspected** (read in source), **Assumed** (not run).

## 1. Specification reconciliation

> **Superseded in part.** Findings 2, 3 and 5 were resolved by the owner's consolidated continuation authorization: the light appearances are designed, a third core foundation exists, and the fullscreen intensity is wired. See [section 10](#10-consolidated-continuation-reconciliation-outcomes). The text below is the record of what was found at the time.

**Findings 1 to 5 below are not approved.** The owner asked for them to be reviewed rather than treated as approved because the gates pass, and Handoff 02 was still open for implementation-informed consolidation. (Handoff 02 and 02.1 have since been issued and approve the outcomes: [section 16](#16-final-approval-handoff-02-and-021-and-the-local-checkpoint).) Findings 6 to 10 are decisions the owner has since resolved ([section 8](#8-owner-review-of-batches-a-and-b)).

I read AGENTS.md, [ui-ux.md](ui-ux.md) (sections 1 to 2.6 and 9), [handoff-01.1.md](handoff-01.1.md)'s scope, the requirements, the roadmap, the technical plan, the handoff and the backlog, [Phase 6](phase-6.md) with its final report, and [Phase 6.1](phase-6.1.md). The approved specifications are authoritative, and I added no visual direction of my own where I could avoid it. These are the inconsistencies, gaps and constraints, with what I did about each.

| # | Finding | What I did | Decision needed |
| --- | --- | --- | --- |
| 1 | **Handoff 02 was not in the repository at the time** (it has since been issued: [section 16](#16-final-approval-handoff-02-and-021-and-the-local-checkpoint)), although the roadmap names it as Phase 7's prerequisite. The "approved Cut Song palette behavior", the "Palimpsest" identity, the Discord-inspired foundation, the sun/moon control, the Fixed Laurel app icons and the optically adjusted favicon appear in the authorization but in no document I have. | Worked from ui-ux.md section 2.4 to 2.6, the Phase 6 decisions and the authorization text. Built nothing for items I have no specification for. | Supply Handoff 02, or confirm the points below. |
| 2 | **Light appearance.** ui-ux.md section 2.6 says "light appearance deferred" and is dark-first. The authorization asks for Light, Dark and System. Only **Poseidon's Trident** has approved light values. | Light is modelled as data per palette. Poseidon's Trident uses the approved values. The other ten palettes get a **derived** light appearance from one fixed rule (below), marked provisional in the code, the Settings text and this record. | Approve the rule, replace it, or supply values. |
| 3 | **Discord-inspired foundation.** The authorization lists "Laurel, Graphite and Discord-inspired foundations". ui-ux.md says Neutral is always Graphite, and the requirements call Neutral "a simple Discord-inspired appearance". No Discord-inspired palette exists. | Treated Graphite as the Discord-inspired neutral foundation, and added no third palette. The foundation is data (`base`), so another can be added. | Confirm Graphite, or supply a third foundation. |
| 4 | **Cut Song palette.** Phase 6 left the Cut Song Saga neutral on the wheel. The authorization asks for "approved Cut Song palette behavior, including user configurability" and warns that Palimpsest is not final. Neither is specified anywhere I have. | The Cut Song Saga, like any section without a palette, uses the chosen foundation. The manager can **assign any palette** to it (or to any section) in Settings, and that is persisted. Palimpsest is not implemented. The wheel's segment colors are unchanged. | Supply the Cut Song behavior and Palimpsest values if they differ. |
| 5 | **Fullscreen intensity.** ui-ux.md says "immersive suggested default (detailed UI deferred)". The authorization adds an Inherit option. | The setting exists (Inherit, Subtle, Tinted, Immersive), defaulting to **Immersive**, and the resolver applies it. It is **not wired to the wheel's fullscreen** yet, which is Batch D. | Confirm the default. |
| 6 | **Saved data and System.** The authorization makes System the default. Applying it to existing saved data would flip anyone on a light system to a provisional light theme unasked. | New installations default to System. Data saved before this change migrates to **Dark**, the only appearance it ever had, following the precedent of the earlier export-format migration. | Confirm, or migrate to System. |
| 7 | **One persistence path.** The theme could live beside the wheel's device-local tick choice or in the durable settings. The public wheel must not read manager data. | The theme lives only in the durable settings (schema 7), so backups and migrations carry it. The public wheel reads none of it and follows only the system appearance, with Laurel. | Confirm that the public wheel should follow the system, including the provisional Laurel light. |
| 8 | **The secondary accent.** ui-ux.md leaves its representation to Phase 7, and requires the dark crimson to stay decorative. | An optional field on a palette appearance, carried through every intensity. Two tokens: `expressive` (the approved value, decorative only) and `expressive-text` (an accessible derivative). Only Poseidon's Trident has one, and no component uses either yet. | None now. |
| 9 | **Adaptive changes behavior.** Until now Adaptive always showed Laurel, because songs arrived later. | Adaptive now follows the committed song's section, as ui-ux.md section 2.6 and the requirements say. A visible change for current users. | None. |
| 10 | **Derivation formulas are not guarantees** (ui-ux.md section 2.5). | Every derived token pair is tested for 4.5:1 text, 3:1 graphics and focus in both appearances. In light appearance hover and press darken the accent, and the shared semantic colors are darkened until they read. The approved dark values are untouched. | None. |

### The derived light rule (provisional)

For a palette with no approved light values, light canvas is the dark foreground mixed 3% toward the dark canvas, light surface is the dark foreground mixed 57% toward white, the foreground is the dark surface mixed 6% toward the dark canvas (at least 7:1), and the accent is darkened until it reads at 4.5:1 on both. I chose the proportions by measuring Poseidon's Trident: applied to its dark values, the rule lands within two channel steps of the approved light canvas, surface and foreground. That is evidence for the rule, not an approval of the other ten results. They keep the hue but come out **muted**, with browns for the warm accents, so a stronger accent for light is the likeliest thing the design review will want to change. The [matrix](phase-7-screenshots/palette-matrix.md) lists every value and ratio.

## 2. What is built

| Area | Decision | Where |
| --- | --- | --- |
| Theme model | `ThemeSettings`: mode (Adaptive, Fixed, Neutral), appearance (System, Light, Dark), intensity, fullscreen intensity (with Inherit), base foundation (Laurel or Graphite), section-to-palette assignments, and custom palettes. `defaultTheme()` is System, Adaptive, Tinted, Immersive fullscreen, Laurel. | [model.ts](../src/domain/model.ts) |
| Palettes and tokens | The canonical palettes are untouched. Light appearances, the secondary accent, direction-aware readability, and appearance-aware derived tokens are added. The section-to-palette table moved to one place that the wheel and the theme share. | [theme.ts](../src/domain/theme.ts) |
| Resolution | One pure function turns the saved theme, the system appearance, the committed song's section and the presentation into effective colors. Neutral is always Graphite, Fixed uses its palette or falls back to the foundation, and Adaptive uses the manager's assignment, then the approved pairing, then the foundation. Property-named sections cannot reach the prototype. | [theme-settings.ts](../src/domain/theme-settings.ts) |
| Custom palettes | Persisted, validated (hex colors, a `custom:` ID prefix, bounded counts and lengths), resolved like built-ins, and given a derived light appearance when they have none. **There is no way to create one yet**, because the generator UI is deferred. The format is the one a generated palette would save. | [snapshot.ts](../src/storage/snapshot.ts) |
| Persistence | Snapshot and durable schema **7**. Versions 1 to 6 migrate: the old mode is kept, the appearance is Dark, and every other choice takes its default. Version 6 data may not carry a version 7 field, and version 7 requires all of them. | [snapshot.ts](../src/storage/snapshot.ts) |
| Adaptive trigger | Only the **saved performance's** song, through its section. Browsing, filtering, hovering, an unconfirmed pick and an unchosen wheel result are not in the saved session, so they cannot change the theme. Advancing or clearing the performance returns to the foundation. | [app.tsx](../src/app.tsx) |
| Transition | A palette change fades for **300 ms**, color only, by registering the color tokens as typed custom properties and transitioning them on the root, so no element's geometry, focus or scroll is touched. A change of appearance is immediate. A pair that would pass through unreadable text is not faded. Reduced motion turns it off. | [theme-css.ts](../src/domain/theme-css.ts), [theme-style.ts](../src/theme-style.ts) |
| Settings | A plain set of controls in the existing Settings page (appearance, mode, fixed palette, intensity, fullscreen intensity, foundation, and a palette for each section without one), built from the existing choice and field styles. **Provisional**: Batch D owns the real controls, including the sun and moon. | [settings-screen.tsx](../src/settings-screen.tsx) |
| Public wheel | Never reads the saved theme. Uses Laurel and follows the system appearance, including changes while open. | [wheel-main.tsx](../src/wheel-main.tsx) |

## 3. A defect found and fixed during the work

Choosing Adaptive or Neutral while Fixed was selected tried to save a theme that still carried the Fixed palette, which the validator correctly refused, so the change failed with "Change was not saved". The first browser tests missed it because they started from Neutral. The screenshot run exposed it. The mode change is now one tested function (`withMode`), checked in all nine from-to combinations and by a browser test that cycles through the modes.

## 4. Focused premortem on the schema 7 commitment

**Decision.** Widen the durable theme setting and bump the schema, so appearance, intensities, the foundation, assignments and custom palettes are saved with backups. Success means no saved data is lost or rejected, and a later artwork-based palette generator saves into the same shape without another bump.

**Failure mechanisms considered.**

- *A user on a light system upgrades and finds an unreviewed light theme.* Saved data migrates to Dark, so this reaches only new installations and anyone who chooses System. Cheapest check, done: the migration tests and a browser test that restores a version 6 backup under a light system.
- *Saved data fails validation and the manager is locked out.* Version 7 validation is strict by design, so a hand-edited or damaged backup is refused with the existing error, and the previous data is untouched because restore validates before replacing. Unknown palette IDs in assignments and in a Fixed theme are deliberately tolerated and ignored, so a palette removed later cannot lock anyone out.
- *The shape is too narrow for generated palettes.* A generated palette needs a name, dark colors, optional light colors and an optional secondary accent, which the custom palette record holds. Accepted risk: a field for the artwork's origin or a catalog-group association would need another bump.
- *A damaged backup grows without bound.* Section assignments, custom palettes, names and IDs are bounded.
- *A later change to a palette's approved light values changes what a saved Fixed theme looks like.* Intended: the setting stores a choice, never colors.

**Hard to undo.** The version number. Older builds reject version 7 backups with their existing "unsupported version" message, as for earlier bumps.

## 5. Verification

All **Executed** on Windows, Node 26.9.0, after the last change except where noted.

- **Typecheck and lint** (`--deny-warnings`): pass.
- **Unit tests: 1,002 passed, 1 skipped**, across 38 files (872 before Phase 7). The new tests cover: palette values and the approved Poseidon's Trident dark and light with its crimson secondary; contrast targets for every palette, intensity, foundation and both appearances (132 combinations); the derived light rule and its closeness to the approved values; resolution for every mode, fallback and assignment, including a custom palette and property-named sections; fullscreen intensity and Inherit; the 300 ms stylesheet and its exact token list; legibility of every pair of palettes through a fade; the migration of every earlier theme, strict version 7 validation (20 refusals), round trips through a backup and through storage, bounds, mode changes, and that a shared session carries no theme.
- **Browser tests** ([theme.e2e.ts](../tests/browser/theme.e2e.ts), 11): System appearance at once and a saved override; a change of appearance never fades; a saved Fixed theme survives a reload; a version 6 backup keeps its theme and Dark appearance under a light system; Adaptive follows only the committed song (a hovered and a selected but unconfirmed song change nothing, confirming does, advancing returns); the Cut Song Saga uses the foundation until assigned; an unchosen wheel result changes nothing; the fade runs once and not under reduced motion; the public wheel ignores the saved theme and follows the system; the queue works in a light, immersive Poseidon's Trident; and every change of mode saves. The browser suite now sets the dark scheme as its baseline, so the existing tests run as before.
- **Existing tests.** Several older storage and handoff unit tests and one browser test built earlier-version data from the current snapshot, so they now build it in the earlier shape. The "Laurel" radio the browser helper clicked became "Adaptive", with the same purpose. No assertion was weakened.
- **Rendered evidence** in [phase-7-screenshots](phase-7-screenshots): [the palette matrix](phase-7-screenshots/matrix-palettes.png), [the intensity matrix](phase-7-screenshots/matrix-intensity.png), [the Settings controls](phase-7-screenshots/settings-appearance-controls.png), [Adaptive with a committed Underworld song](phase-7-screenshots/adaptive-underworld-song-committed.png), and each cell on its own. Taken from the production build at 1280 by 800. I looked at the light Poseidon's Trident, light Laurel, Adaptive and the intensity matrix. These are for review and are not an approval.
- **The full browser suite: 131 passed** in one run (120 before Phase 7, plus the 11 theme tests), in about two minutes, with no failures or retries. **Both production builds** (the default and `--base=/Rhapsode/`) succeed. The temporary Pages check output was removed, and no preview server was left running.

## 6. Limits

- No rendered contrast audit of components. The tests check derived token pairs, and the screenshots were inspected by eye. Batch E owns the rendered audit.
- Light appearances other than Poseidon's Trident are provisional.
- Native `@property` transitions need a current browser (Chromium, Safari 16.4, Firefox 128). Where they are missing the colors change instantly, which is the reduced-motion behavior (**Assumed**, not run in Firefox or Safari).
- The fullscreen intensity setting is saved and resolved but not applied to the fullscreen wheel yet.
- No screen-reader or keyboard walk of the new Settings controls, which use the existing radio and select styles and are replaced in Batch D.
- Components still contain no use of the secondary accent.

## 7. Open decisions at the first return

The owner's answers are in [section 8](#8-owner-review-of-batches-a-and-b).

1. Supply Handoff 02, or confirm findings 1 to 5 above. (Answered: Handoff 02 and 02.1 were issued and confirm them, [section 16](#16-final-approval-handoff-02-and-021-and-the-local-checkpoint).)
2. Approve, replace or supply the light appearances, and whether the derived ones should keep more chroma.
3. Confirm Graphite as the Discord-inspired foundation.
4. Confirm that saved data migrates to Dark and new installations to System.
5. Confirm Immersive as the fullscreen default.
6. Confirm that the public wheel follows the system appearance.
7. Whether to add the V2 Pick 3 prototype to the repository ([Phase 7.1](phase-7.1.md#approved-reference)).

## 8. Owner review of Batches A and B

The owner provisionally accepted the technical results and directionally approved the theme architecture, schema migration, committed-song adaptive triggers, secondary expressive tokens and transition behavior. These are the decisions, and what each changes.

| # | Decision | Effect |
| --- | --- | --- |
| 1 | **Handoff 02 stays open** for implementation-informed consolidation (since issued, section 16). Findings 1 to 5 are reviewed, not approved. | Nothing built so far is treated as satisfying Handoff 02. Batch D waits for these decisions. |
| 2 | **Derived light appearances stay provisional**, except Poseidon's Trident. The preferred direction is to keep each palette's chromatic identity rather than flatten it to muted variants. The existing screenshots, matrix and contrast measurements go to the Design Lab, and no light palette is regenerated or redesigned until that comparison is reviewed. | No change to the rule or the values. The material is the [palette matrix](phase-7-screenshots/palette-matrix.md), [matrix-palettes.png](phase-7-screenshots/matrix-palettes.png) and [matrix-intensity.png](phase-7-screenshots/matrix-intensity.png). |
| 3 | **Laurel stays the default foundation. Graphite and the Discord-inspired foundation are not conflated**, and the established Neutral semantics (always Graphite) are preserved pending reconciliation. | Graphite stays as built. The comparison is [graphite-vs-discord-reference.png](phase-7-screenshots/graphite-vs-discord-reference.png), described below. No third foundation is added. |
| 4 | **Migration approved.** Versions 1 to 6 migrate to Dark, fresh installations default to System, and explicit appearance choices are preserved. | Recorded below with its rationale. |
| 5 | **Immersive is the default fullscreen intensity**, Tinted stays the default in normal operation, and independent fullscreen overrides including Inherit are kept. The resolved fullscreen intensity is applied to the actual fullscreen presentation during component integration. | The setting and resolver exist. Applying it to the fullscreen wheel is Batch D work, not yet done. |
| 6 | **The standalone wheel ultimately supports independent Light, Dark and System preferences and a choice of built-in fixed palettes**, persisted without private manager-session data. Reset wheel preserves appearance and audio preferences. It does not follow the manager's performance, and nothing personal is encoded in selection links. Controls come in Batch D. | Architecture confirmed below. Nothing built yet beyond following the system appearance. |
| 7 | **The Pick 3 prototype is kept as a design reference** once provenance and redistribution are established, suggested at `docs/design-references/pick3/`, never bundled into the application. | Blocked, below. Phase 7.1 implementation does not start. |
| 8 | **Batch C authorized**, to reuse the approved assets. Batch D does not start until the visual and reconciliation decisions are reviewed. | [Section 9](#9-batch-c-typography-branding-and-iconography). |

### The migration rationale (decision 4)

Anyone with saved data has only ever seen the dark appearance. Applying System to that data would turn it to a provisional light theme on any light-mode device the first time they opened the application after the update, which they never asked for and which only Poseidon's Trident has approved values for. Migrating saved data to Dark is **visual continuity for existing installations**. A fresh installation has no earlier look to keep, so it follows the system. Once anyone picks an appearance, that choice is saved and kept through every later migration. This follows the precedent of the export-format migration, which also kept what the saved data meant at the time it was saved.

### Graphite beside the Discord-inspired direction (decision 3)

No document defines a Discord-inspired palette: the requirements say only that Neutral mode uses "a simple Discord-inspired appearance", and the first return found no third foundation. To make the comparison concrete without inventing one, [graphite-vs-discord-reference.png](phase-7-screenshots/graphite-vs-discord-reference.png) renders the real dashboard twice: in the implemented Graphite, and in an **illustrative custom palette** built from values commonly associated with Discord's dark theme (canvas `#1E1F22`, surface `#2B2D31`, accent `#5865F2`, foreground `#DBDEE1`). Those reference values are **Assumed**, from general familiarity and not measured, not a proposal, and not shipped. The comparison shows:

- Both are cool, low-chroma slate neutrals. Their canvases (`#202226` and `#1E1F22`) and surfaces (`#2B2E34` and `#2B2D31`) are close to each other.
- The difference is the accent. Graphite's accent is a quiet silver-blue (`#B5C0CF`, 8.65:1 on the canvas). The reference's saturated blue-violet (`#5865F2`) reads as the recognizable Discord signal, but at 3.58:1 on the canvas and 2.99:1 on the surface it cannot be used as text, so the application would need its derived readable accent for text and a filled button for the strong action.
- Graphite is therefore closer to a neutral instrument palette than to Discord's identity. Whether "Discord-inspired" means that, a blue-violet accent, or something else is the decision for the Design Lab. A custom palette in that shape can already be saved and resolved, because custom palettes are part of schema 7, so the choice does not need another migration.

### Standalone wheel preferences without a competing store (decision 6)

**Inspected.** The architecture can take this without a second competing mechanism:

- The public wheel already keeps its own device-local preferences, the mute flag and the tick choice, in two `localStorage` keys in [wheel-sound.ts](../src/wheel/wheel-sound.ts), and imports none of the manager's storage or session code. Its appearance preferences belong there, as further keys in the same module, for the same reason: they are about the device and the page, not about a manager's data. They would not be in the durable settings, a backup, a handoff or a selection link.
- The theme resolver ([theme-settings.ts](../src/domain/theme-settings.ts)) is pure and takes a `ThemeSettings` value. The public wheel can build one from its own saved choice (Fixed with a built-in palette, plus an appearance of Light, Dark or System) and pass it through the same `resolveTheme` and `applyTheme`, so the colors, the fade and the contrast guarantees are the same code.
- **Reset wheel** calls only the wheel's own reset (`wheel.reset()` in [standalone.tsx](../src/wheel/standalone.tsx)), which does not touch `localStorage`, so appearance and audio preferences survive it. A test should pin that when the controls are built.
- There are two stores, the manager's durable settings and the public wheel's device-local keys, but they govern different surfaces, never merge, and the second follows an existing precedent. That is a division of ownership, not a competing store. The dashboard's embedded wheel is part of the manager and uses the manager's theme.
- Not yet checked: that the system appearance default and a saved device preference interact correctly, which needs the controls.

### The Pick 3 prototype (decision 7)

The prototype was missing at the first review. The owner has since supplied it at [docs/design-references/pick3/rhapsode-pick3-lab-v2.html](design-references/pick3/rhapsode-pick3-lab-v2.html). It is unmodified, outside the production build (**Executed**: `dist` contains neither the file nor its cue), and documented as the authoritative Phase 7.1 reference in [its README](design-references/pick3/README.md), with the provenance review. The one open point is that its embedded result-cue WAV has no recorded authorship or license, which matters only if the public repository is pushed. Phase 7.1 does not start.

## 9. Batch C: typography, branding and iconography

The owner authorized this batch to proceed while the light palettes and foundations are reviewed, and said to reuse the approved assets rather than regenerate the identity. **There was less to build than the authorization lists, because Phases 4 and 4.1 had already shipped most of it.** The audit came first.

### What was already approved and in place (Executed, preserved)

| Item | State |
| --- | --- |
| Marcellus wordmark and display type | Bundled locally under the OFL, used for the header wordmark only, 26 / 32 at the default scale, natural title case, with a serif fallback stack |
| IBM Plex Sans interface type | 400, 500 and 600 bundled, tabular numerals for the timer and positions, with a sans fallback stack |
| Canonical balanced lyre (Refinement A) | In the header and on the public wheel, drawn from the canonical path, with the accent text token for color ([branding supplement](branding-supplement.md)) |
| Username wrapping, dashboard density, accessibility behavior | Untouched |

A rendered audit of every visible text element on the dashboard, Settings, the wheel dialog and the public wheel found only these faces: Marcellus 400 (the wordmark, and nothing else) and Plex 400, 500 and 600. No synthesized weight, no all-caps label, no network font. One stylesheet rule asked for weight 700 (the selected performance mode button), which the bundle does not contain, so the browser used 600; the rule now says 600, with no change on screen.

### What was added

| Asset | What it is |
| --- | --- |
| [favicon.svg](../public/icons/favicon.svg) | The lyre on a rounded Laurel tile, **optically adjusted for small sizes**: the canonical frame and crossbar are unchanged, the stroke is heavier (7 against 6) and the lyre fills more of the tile, and the three strings are spread (43, 60 and 77 against 46, 60 and 74) and the outer two shortened so they stay separate at 16 px. At the canonical spacing the three strings merged into one block at 16 px (inspected, magnified). The center string is still the longest |
| [app-icon.svg](../public/icons/app-icon.svg) | The same tile with the **canonical lyre path and the canonical 6-unit stroke**, for the larger icons |
| [favicon-32.png](../public/icons/favicon-32.png), [apple-touch-icon.png](../public/icons/apple-touch-icon.png) (180, full-bleed square), [icon-192.png](../public/icons/icon-192.png), [icon-512.png](../public/icons/icon-512.png) | Rendered from those two sources by [render-icons.mjs](../scripts/render-icons.mjs) (`npm run icons`) in the Chromium that the browser tests already install, so no dependency was added |
| [manifest.webmanifest](../public/manifest.webmanifest) | Names the application and lists the 192 and 512 icons. **Display is `browser`, with no theme or background color**, so it does not make the application installable and carries no color that could disagree with an adaptive theme |
| Links in both pages | `index.html` and `wheel/index.html` link the SVG and the 32 px PNG favicons, the apple-touch icon and the manifest. In the Pages build the links carry the `/Rhapsode/` base (**Executed**, a build to a scratch directory, since removed) |
| Icons `sun`, `moon`, `monitor` | Three outlined glyphs in the existing set, on the same 24-unit grid and 2-unit stroke. They are for the Batch D appearance control and **are not used anywhere yet** |

The icons are **fixed Laurel** (canvas `#202220`, accent `#D5BF96`, the Laurel values in the palette table) and never follow the theme, as the authorization asked. A unit test ties them to the Laurel palette values and the lyre path.

### Verification

- **Unit (Executed):** 1,006 passed, 1 skipped, across 39 files (1,002 before Batch C). The four new tests in [branding.test.ts](../src/branding.test.ts) check the icons' colors against Laurel, that the application icon draws the canonical path and stroke, that the favicon keeps the canonical frame and crossbar and differs only in the string spacing, length and stroke weight, and that both pages and the manifest name the files.
- **Browser (Executed):** 136 passed in one full run (131 before Batch C, plus the 5 in [branding.e2e.ts](../tests/browser/branding.e2e.ts)): the links are served with image and JSON types; each PNG is the size its name says; the built stylesheets contain no weight above 600, no all-caps rule and no network font; every visible face on the dashboard, Settings and the public wheel is in the approved set, with Marcellus only on the wordmark; and the mark and the icon links are identical in light and dark. Typecheck and lint pass, and both production builds succeed.
- **Rendered (Inspected):** [batch-c-identity.png](phase-7-screenshots/batch-c-identity.png) shows the favicon at 16 to 64 px and in mock browser tabs on light and dark strips, the application icons, and the header lockup in Laurel, Graphite, Poseidon's Trident and Burning Troy in both appearances, at 390 px wide, and on the public wheel in both system appearances. [icons-sun-moon-monitor.png](phase-7-screenshots/icons-sun-moon-monitor.png) shows the new glyphs beside existing ones at three sizes.

### Limits and decisions for the review

- The favicon and application icons are **derived**, by me, from the approved canonical geometry and the Laurel colors, because the approved "Fixed Laurel application icons" and "optically adjusted small-size favicon" artwork is not in the repository (finding 1). The geometry is unchanged except for the favicon's string spacing, length and stroke weight, which the unit test records. **Disposition (section 16): the Design Lab approved these derived assets as rendered, so none is replaced and none is regenerated.** Real tab and device mask checks remain release verification.
- The rounded tile, its corner radius and the proportions of the lyre within it are my choice. The apple-touch icon is a full-bleed square because iOS rounds its own corners. No maskable icon was made.
- The manifest is a small addition that the authorization did not name. It is easy to remove, and the links work without it.
- Not checked: the favicon in real browser tabs (only a mock), the apple-touch icon on a device, the SVG favicon in Safari, and the lyre on the light palettes at small sizes beyond the header screenshots. The light-palette contrast of the header mark is Batch E's rendered audit.
- The header lockup is unchanged. No stacked or theatrical lockup was made, and Marcellus is not used for song reveals, because no approved decision I have asks for it in this batch.

## 10. Consolidated continuation: reconciliation outcomes

The owner's "Phase 7 Consolidated Continuation Authorization" (2026-12-02) accepts Batches A to C subject to this reconciliation and the final rendered verification, and authorizes Batches D and E without another intermediate checkpoint. It resolves the findings of [section 1](#1-specification-reconciliation) as follows. **The Design Lab's decisions are canonical. Handoff 02 and 02.1 were to be issued by the Design Lab, and this record and the specifications were consolidated here meanwhile. **They have since been issued** ([Handoff 02](handoff-02.md), [Handoff 02.1](handoff-02.1.md)) **and agree with this consolidation: section 16.**** Final visual approval and the local checkpoint remain separate decisions, and nothing is committed.

| Finding | Outcome |
| --- | --- |
| 2. Light appearances | **Designed light tables replace the derived rule for all thirteen palettes**: the eleven values in the authorization, plus Discord-inspired and Palimpsest. They are data in [theme.ts](../src/domain/theme.ts) (`LIGHT`), tested for 4.5:1 text, 3:1 graphics and focus. The derivation (`deriveLight`) stays **only as the fallback for a custom palette that has no light colors of its own**. The "derived light rule (provisional)" in section 1 is therefore historical. |
| 3. Discord-inspired foundation | **A third core foundation exists**: Laurel (default), Graphite and Discord-inspired (`#1E1F22`, `#2B2D31`, `#5865F2`, `#F2F3F5`; light `#ECEEF2`, `#FFFFFF`, `#4653CF`, `#25262B`). It is "a Discord-inspired interpretation, not Discord's own branding" in the Settings text. **Neutral is still always Graphite**, even when Discord-inspired is the foundation. |
| 5. Fullscreen intensity | **Wired.** The fullscreen wheel, native or window-filling, resolves the saved fullscreen intensity (default Immersive, or Inherit). See section 11. |
| 6. Saved data | Unchanged: existing data migrates to Dark, new installations use System. |
| 7. One persistence path | The manager's theme is still only in durable settings (schema 7, still **7**: the `base` field now also accepts `discord-inspired`, a value that an older build would reject, which is a forward-only widening and needs no migration). The public wheel keeps its own device-local preferences (section 11). |
| New palette | **Palimpsest** (`#24212B`, `#352E40`, `#C8B3DF`, `#F0EAF6`; light `#ECE6F1`, `#FCF9FF`, `#70558C`, `#382D47`) is a bundled palette in its own "bundled" collection. It belongs to no section by default, so it can be assigned to the unofficial Cut Song Saga. |

### The on-accent scheme (approved 2026-12-02 as a general rule)

**Approved at the technical acceptance:** the contrast-aware on-accent foreground and interaction-state derivation, including white text and darker hover and pressed states where appropriate, is a general semantic-token rule and not a Discord-specific exception. The closeout sweep ([section 15.1](#151-the-on-accent-rule-is-general-in-fact-not-only-in-intent)) found it was not yet general: 1,038 of 11,664 accents tested (8.9%) fell below 4.5:1 in some state, and a third scheme was added. The original disclosure follows.

The authorization gives the Discord-inspired dark accent as `#5865F2`. White text on it measures 4.6:1 and the earlier rule, which gives the accent dark text and lightens it on hover, measures about 4.0:1, so a filled primary button failed 4.5:1. `deriveTokens` therefore has two schemes. **Light-on-dark scheme (the default):** dark text, lighter on hover. **Saturated-accent fallback:** white text, and both hover and pressed darken. It is chosen per palette by measurement, so no designed accent is changed, and every pairing is tested. Only a saturated accent such as the Discord blurple takes the fallback. Bundled and custom palettes get the same rule.

### Core palettes selected directly

A core palette chosen in Fixed mode is shown whole at every intensity (it is not blended with itself). A non-core palette, in Fixed or Adaptive, is blended with the chosen foundation by the intensity, so Subtle keeps the foundation's canvas, surface and text and takes the palette's accent.

## 11. Batch D: component integration

| Area | What was built | Where |
| --- | --- | --- |
| Header toggle | A sun/moon icon button at the end of the header, named "Switch to light appearance" or "Switch to dark appearance". It saves the opposite of the appearance showing now as the manager's **explicit** choice (so from System on a dark system the first press saves Light), and "Light appearance saved." or "Dark appearance saved." is announced. System is chosen again in Settings. It does not move focus, the queue or the timer, and the header's height does not change at 320 to 1280 px. | [app-header.tsx](../src/app-header.tsx), [app.tsx](../src/app.tsx) |
| Appearance controls | Settings has Light or dark (System, Light, Dark), Color theme, Intensity, Fullscreen intensity and Foundation, with notes. | [settings-screen.tsx](../src/settings-screen.tsx) |
| Palette library | Settings lists core foundations, bundled palettes (with Palimpsest) and **your palettes**, each with a swatch strip in both appearances. Bundled palettes can be duplicated but not edited or deleted. **New palette** and **Duplicate** open an editor with a name, dark colors, an optional secondary accent, optional hand-set light colors (otherwise derived and previewed), a live preview of both appearances at all three intensities, and checks that block an invalid color or a used name and only warn about low contrast. **Edit** and **Delete** are for your palettes. | [palette-library-panel.tsx](../src/palette-library-panel.tsx), [palette-library.ts](../src/domain/palette-library.ts) |
| Deleting a palette | The confirmation names what depends on it. A section assigned to it falls back to its built-in palette or the foundation, and a Fixed theme that used it stays Fixed and takes the foundation. Keeping it changes nothing. | same |
| Section assignment | Each section has a palette select in Settings and in the Songs catalog's section editor. An assignment colors the section on the wheel and gives Adaptive its palette while one of its songs is committed, overriding EPIC's approved pairing. | [catalog-screen.tsx](../src/catalog-screen.tsx), [section-colors.tsx](../src/wheel/section-colors.tsx), [wheel-palette.ts](../src/domain/wheel-palette.ts) |
| Fullscreen intensity | The wheel reports fullscreen through `PresentationContext`, and the application resolves the saved fullscreen intensity while it is fullscreen, in native fullscreen and in the window-filling fallback, and returns to the normal intensity on leaving. Opening the modal does not change the theme. | [wheel-modal.tsx](../src/wheel/wheel-modal.tsx), [theme-style.ts](../src/theme-style.ts) |
| Public wheel | An **Appearance** popover with Light, Dark and System (default) and one of the 13 bundled palettes (default Laurel). Preferences are kept in `rhapsode.wheel-appearance` and `rhapsode.wheel-palette` beside the mute and tick keys. Reset wheel keeps them. They are not in selection links, not in backups and not read from the manager's data, and the manager's custom palettes never appear. The page uses the same pure theme resolver with a Fixed, Immersive theme it builds, so there is no second engine. | [wheel-appearance.tsx](../src/wheel/wheel-appearance.tsx), [wheel-theme.ts](../src/wheel/wheel-theme.ts) |
| Hard-coded colors | Searched `src`: the only literals left are the overlay and shadow blacks, the wheel disc's divider and landing highlight (Phase 6 contract), and the color picker's neutral. Danger, warning and success are semantic tokens independent of the palette, so a red or amber palette accent does not read as an error. | Inspected |
| A defect found and fixed | The palette editor's color pickers filled the whole row (the global input rule gave them a full width), squeezing the labels and hiding the hex fields. Found by looking at the rendered dialog. Fixed by a more specific rule, and a browser test now checks that the hex field is wide and the picker is at most 40 px. | [palettes.css](../src/styles/palettes.css) |

## 12. Batch E: rendered verification

All **Executed** against a production build (`vite preview`), Chromium, 1280 x 800, unless said otherwise. The scripts are scratch work and are not committed. The results are reproduced by the browser tests only where a row says so.

| Check | Result |
| --- | --- |
| Text contrast of the dashboard and Settings, computed from the rendered DOM (each text node's computed color over its composited ancestor backgrounds, 4.5:1, or 3:1 for large text) | **78 states** (13 palettes as Fixed x Light, Dark x Subtle, Tinted, Immersive), 25,662 text nodes: **0 failures** among active text. The only text under 4.5:1 is the **disabled** "Confirm song" and "Undo" controls (3.2 to 3.4:1), which WCAG exempts, and which stay identifiable by shape and label. |
| The wheel modal and its native fullscreen | 24 states (6 palettes x Light, Dark x Subtle, Immersive), 12,216 text nodes: **0 failures**. |
| The public wheel with its Appearance popover | 26 states (13 palettes x Light, Dark), 1,352 text nodes: **0 failures**. |
| Header at 320, 390, 600, 768, 1024 and 1280 px | The 32 px toggle is inside the viewport, there is no horizontal overflow, and the header's height is unchanged by the press and its notice. At 320 and 390 px the section links are in the Sections menu. |
| Focus ring | 2 px, offset 2 px. On the Laurel-dark canvas it is `#9AC7FF`, and on the Graphite-light canvas `#6683A8`, which measures about 3.4:1 against `#ECEEF2` (3:1 needed). |
| Reduced motion | With `prefers-reduced-motion: reduce` a theme change starts no `--color-*` transition (0 started, transition-duration 0 s). Without it, the 300 ms fade is verified by [theme.e2e.ts](../tests/browser/theme.e2e.ts). |
| Keyboard | The toggle is reached by Tab after Settings, shows its focus ring and toggles with Enter and Space (a browser test). The palette editor, the delete confirmation and the standalone popover are dialogs that close with Escape and use the existing focus handling, which the existing dialog tests cover. **No screen reader was run.** The keyboard walk of the palette workflows was done in the closeout ([section 15.3](#153-check-2-keyboard-navigation-and-focus-management-in-the-palette-workflows)). |
| Screenshots inspected | The dashboards in all three foundations in light and dark, the Settings page, the library, both editor dialogs, the delete confirmation, the Songs catalog assignment, Adaptive with an assigned palette, the standalone wheel in three palettes and on a 390 px screen, and native and window-filling fullscreen. [Screenshots](phase-7-screenshots/). |

## 13. Verification and counts

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` | Clean (**Executed**). |
| `npm test` | 41 files, **1,148 passed, 1 skipped** (**Executed**, final run after the closeout fixes; 1,143 before them). |
| `npm run test:browser` | **154 passed** (**Executed**, final run after the closeout fixes; 152 before them), including [palettes.e2e.ts](../tests/browser/palettes.e2e.ts) with 18 scenarios. |
| Builds | `npm run build` and `vite build --base=/Rhapsode/ --outDir dist-pages-check` both succeed (**Executed**). In the Pages build the favicon, apple-touch icon and manifest links use `/Rhapsode/`, and the manifest's own paths are relative. No design-reference or prototype file is in either build. `dist-pages-check` was removed. |
| New unit tests | The 13-palette tables and token derivation, the palette library (save, duplicate, delete, references), the standalone preferences, and the schema's acceptance of each core foundation and refusal of a bundled palette as one, with Neutral staying Graphite. |

## 14. Limits, unresolved defects and deferred verification

- **Not run:** a screen reader (NVDA, JAWS or VoiceOver), Firefox and Safari (`@property` fades and the native fullscreen), a real device, and a real Discord client. Chromium only.
- **Native fullscreen** was exercised in headless Chromium, which grants it, and in the window-filling fallback. Other browsers' fullscreen behavior is **Assumed** from the platform contract.
- **Wedge label contrast** for a section color the manager assigns was **Inspected** only at the first return. It is now **Executed** in the rendered DOM and a defect was fixed ([section 15.2](#152-check-1-svg-wedge-label-contrast-with-manager-assigned-section-palettes)).
- **Artwork-derived palettes**, randomized casting and the Pick 3 darts remain out of scope. Phase 7.1 has not started.
- **Favicon and icons** were derived from the canonical lyre. They are visually approved as rendered and are not to be regenerated; real tab and device-mask checks remain release verification ([section 9](#9-batch-c-typography-branding-and-iconography), [section 16](#16-final-approval-handoff-02-and-021-and-the-local-checkpoint)).
- **Pick 3 prototype:** the approved prototype is at `docs/design-references/pick3/` with a [README](design-references/pick3/README.md), outside the build and unmodified. Its WAV cue has no recorded license, which is open in the backlog.
- **Handoff 02 and 02.1** are now in the repository. Where they differ from anything above, they prevail. They do not differ in any approved value ([section 16.2](#162-handoff-02-and-021-against-this-record)).

## 15. Final closeout verification (2026-12-02)

**Authorization:** "Phase 7 Final Closeout Preparation." Phase 7 is **technically accepted**. The on-accent derivation is approved as a general semantic-token rule. Four targeted checks were requested, with no repetition of checks already executed, and a single review archive. The derived favicon and icons are retained as the approved implementation candidates (they need final visual review, not regeneration, and were not touched). Final visual approval and the local checkpoint are separate decisions. Nothing is committed, pushed or deployed, the GiraWheel fallback stays, and Phase 7.1 has not started.

All of this was **Executed** against a production build (`vite preview`), unless a line says otherwise. The evidence is indexed in [phase-7-screenshots/README.md](phase-7-screenshots/README.md) and the measurements are in [phase-7-screenshots/measurements/](phase-7-screenshots/measurements/README.md).

### 15.1 The on-accent rule is general in fact, not only in intent

Approving the rule as general made it worth testing as one. A sweep of 11,664 accents (a 16 x 16 x 16 grid of the color cube, in both appearances, on a neutral canvas) found that **1,038 (8.9%) fell below 4.5:1** for the text on the filled button in at least one of its rest, hover and pressed states, for example `#0078E1` at 4.40:1, because neither of the two schemes serves a mid-tone accent. A manager's own palette can have such an accent, though no bundled palette does.

**Fix:** a third, last-resort scheme in `deriveTokens` ([theme.ts](../src/domain/theme.ts)): when neither default scheme reads in every state, the text is whichever of pure black and pure white reads better on the accent (at least 4.58:1 on any color), and hover and pressed move **away from the text**, which can only raise the contrast. The accent is never changed.

- **Bundled palettes unchanged (Executed):** the on-accent text, hover and pressed values of all 468 combinations (13 palettes x 2 appearances x 3 intensities x 3 foundations) are identical before and after.
- **Result:** the same sweep gives **0 below 4.5:1**.
- **Tests:** [theme.test.ts](../src/domain/theme.test.ts) has the sweep, the `#0078E1` and pale-yellow cases, and the unchanged default and saturated-accent schemes. [palettes.e2e.ts](../tests/browser/palettes.e2e.ts) creates a `#0078E1` palette and measures the rendered filled button at rest, on hover and while pressed (real pointer input), all at least 4.5:1.

### 15.2 Check 1: SVG wedge-label contrast with manager-assigned section palettes

**Method.** A backup was built with ten custom palettes per round assigned to ten sections (Palette library data, as a manager would), the wheel was opened, and for every wedge the browser's computed label `fill` was compared with the computed wedge `fill`. Three rounds, 30 colors, 120 labels: mid-tone grays around the worst case for black-or-cream text (`#787878`, `#6A6A6A`, `#8A8A8A`, ...), saturated hues (`#E53935`, `#1E88E5`, `#FFEB3B`, `#FF0000`, `#0000FF`, `#00FF00`, `#FF00FF`, ...), and near-black and near-white (`#000000`, `#101010`, `#F0F0F0`, `#FFFFFF`). Both the base and the alternate (16% darker) depth of each section are measured.

**Defect found.** The wheel chose whichever of its two softer label colors (`#171A1C`, `#F5F3EC`) read better, and for a mid-tone fill neither reaches 4.5:1 (the best case is about 4.0:1 at `#787878`). Before the fix, **22, 8 and 10 of 40 labels failed in the three rounds, lowest 3.98:1**. The built-in section colors were never affected.

**Fix.** `segmentPaint` ([wheel-palette.ts](../src/domain/wheel-palette.ts)) keeps the softer color when it reads at 4.5:1 and otherwise uses pure black or white, which reaches at least 4.58:1 on any fill. After the fix: **0 failures, lowest 4.52:1** in all three rounds ([measurements](phase-7-screenshots/measurements/audit-wedge-after-fix.json), [round 1](phase-7-screenshots/wedge-labels-round-1.png), [2](phase-7-screenshots/wedge-labels-round-2.png), [3](phase-7-screenshots/wedge-labels-round-3.png)). The built-in sections keep their softer colors (a unit test). [wheel-palette.test.ts](../src/domain/wheel-palette.test.ts) sweeps 4,096 base colors at both depths for at least 4.5:1.

**Not covered.** The decorative color swatch beside a section name in the filters and results is `aria-hidden` and always has the section's name beside it, so it is not text and was not held to a ratio. The label's *size* (small on a wheel with many songs, hidden under a minimum pixel size) is Phase 6 behavior and was not changed.

### 15.3 Check 2: keyboard navigation and focus management in the palette workflows

**Method.** A keyboard-only walk (Tab, Shift+Tab, Enter, arrows, Escape) recording where focus is after every step (16 steps, plus informational probes), then the same walk after the fixes ([before](phase-7-screenshots/measurements/audit-keyboard-before-fixes.json), [after](phase-7-screenshots/measurements/audit-keyboard-after-fixes.json)).

| Step | Result |
| --- | --- |
| Reaching the library and New palette by Tab | 14 stops from the library heading, in reading order, each with a visible 2 px focus ring |
| Opening the editor (New, Edit, Duplicate) | Focus lands on the **Name** field. Tab and Shift+Tab (70 and 25 presses) never leave the dialog |
| Escape, Cancel or Save in the editor | Focus returns to the control that opened it (New palette, Edit or Duplicate) |
| An invalid color | The field is `aria-invalid`, Save is disabled, the live region (`aria-live=polite`) says what to fix, and Enter in the field does nothing |
| Saving by Enter in the Name field | Saves and returns focus to the opener |
| The section palette selects (Settings and Songs) | Reachable, keep focus, and the arrow keys choose and save. The result is the same with type-ahead. A burst of presses faster than about 10 ms (a script, not a person) loses presses because the select is controlled; at key-repeat speed (35 ms) every press counts |
| The delete confirmation | Opens on **Keep palette**, the safe choice. Escape returns focus to Delete |
| The public wheel's Appearance popover | Opens with focus inside it, closes on Escape and returns focus to the Appearance button |

**Two defects found and fixed.**

1. **Focus was lost after deleting a palette.** The Delete button that had focus left the page and focus fell to the document body, so a keyboard user restarted from the top. Now focus goes to the **New palette** button and a polite status says "Deleted *name*." A save says "Saved *name*." too, because nothing but the list had changed. ([palette-library-panel.tsx](../src/palette-library-panel.tsx).)
2. **The Appearance popover opened with focus on its container**, not a control, so an arrow key did nothing until Tab. It now opens on the chosen radio, as the existing popovers do. ([wheel-appearance.tsx](../src/wheel/wheel-appearance.tsx).)

**Tests.** [palettes.e2e.ts](../tests/browser/palettes.e2e.ts) now walks the editor and the delete confirmation by keyboard (including the focus trap and the focus after a delete) and checks the popover's initial focus.

**Not covered.** No screen reader was run, so announcements are **Assumed** from the live regions and names. Focus visibility and order were checked in Chromium only.

### 15.4 Check 3: genuine 300% text size and 400% browser zoom, independently

**Method.** Real Microsoft Edge (Chromium 158), driven with genuine **browser settings** written to an isolated profile, not viewport emulation: the default font size at 48 px (300%), and the default page zoom at 400%. Each alone, at 1280 and 1920 px wide windows, plus a 100% baseline. The Phase 6 harness was reused and extended with the Phase 7 surfaces. The combined 300% plus 400% case is a known limit from Phase 6 and was not repeated.

| Condition | CSS viewport | Root font |
| --- | --- | --- |
| Baseline | 1250 x 805 | 16 px |
| Text 300%, 1280 and 1920 windows | 1250 x 805 and 1890 x 985 | **48 px** |
| Zoom 400%, 1280 and 1920 windows | **312 x 226** and **472 x 246** (devicePixelRatio 4) | 16 px |

Eleven surfaces per condition: the dashboard, the header toggle (clicked), Settings (appearance, library, section palettes), the palette editor, the delete confirmation, the Songs section palette, the wheel modal with assigned colors, the public wheel, and its Appearance popover.

**Result: 0 horizontal overflow, 0 controls outside the viewport, 0 obscured controls and 0 controls clipped by an ancestor, in every surface and condition** ([results.json](phase-7-screenshots/scaling/results.json), [screenshots](phase-7-screenshots/scaling/)). The header toggle is inside the viewport, uncovered and works (96 x 96 CSS px at 300% text, because it is sized in `rem`, and 32 x 32 at 400% zoom). The palette editor's Save is reachable by scrolling at every setting. The one flag, two text spans on the dashboard ("Collapsed to fit" and "Edit template", in the Discord export), is identical to Phase 6's results for the same checks and is not Phase 7's.

### 15.5 Check 4: rendered contrast of meaningful interaction states

**Method.** Real elements, driven by real input: for every distinct control on each screen (distinct by tag, classes, type, role, selected, expanded, checked and disabled state), a real pointer was moved onto it (hover), pressed (mouse down, released elsewhere so nothing activates) and the element was focused from the keyboard (focus-visible). In each state the **computed** text color was composited over its real backdrop (4.5:1, or 3:1 for large text), the focus outline over what it is drawn against (2 px and 3:1), and, for a selected element, its indicator (border, inset bar or mark) against its surround (3:1, or a mark or a radio/checkbox control as an additional non-color cue). Reduced motion was on so transitions had settled. Screens per theme state: Settings (appearance, library, section palettes), the palette editor, the delete confirmation, the dashboard, the song picker, the Songs catalog, the wheel modal and the wheel results after a spin; plus the public wheel and its popover.

**Result (final code): 0 failures.** 74 theme states (the manager app in 48: Dark and Light x laurel, graphite, discord-inspired, palimpsest, poseidons-trident, burning-troy, olympian-gold and stygian-mist x Subtle, Tinted and Immersive, with a custom palette assigned to a section; and the public wheel in 26: Light and Dark x all 13 palettes, popover open and closed), **25,610 element-in-a-state measurements**: **19,206 text measurements** (hover, pressed, focus and rest), **5,508 keyboard focus rings** (every one 2 px and at least 3:1 against what it is drawn on) and **676 selected controls**. [Merged results](phase-7-screenshots/measurements/audit-states.json); [token-level matrix](phase-7-screenshots/interaction-matrix.md).

| Counted | Distinct controls sampled |
| --- | --- |
| Settings 14, palette editor 5, delete confirmation 2, dashboard 29, song picker 29, Songs 18, wheel modal 17, wheel results after a spin 14 | public wheel 16, its Appearance popover 3 |

**Exempt, as WCAG allows:** six controls were disabled at the time (Restore original order, Confirm song, Undo, Move Odysseus up, Add role, Add musical) and measure as low as 3.2:1. They are identifiable by shape and label and are not interactive.

**Defect found and fixed.** The first full run, in the light appearance, found danger text (the "Boot" button and the Delete palette button) at **4.36:1 on the pressed surface**. The derivation checked the status colors (success, warning, danger, info) against every surface except the pressed one, and the control outline likewise. Both now take the pressed surface into account ([theme.ts](../src/domain/theme.ts)), the unit test checks them on it, and [interaction-matrix.md](phase-7-screenshots/interaction-matrix.md) has the lowest figure for every pairing.

**Selected states.** Selected controls carry an indicator that is not color alone: the segmented choices and the Light or dark, Color theme and Intensity options have an inset bar in the accent text color plus bold weight, the performance mode buttons have a check mark, and list rows have an inset bar and a heavier edge. Of the 676 selected controls inspected, each had an indicator at or above 3:1 against its surround, a check mark, or a native radio or checkbox mark (the audit lists any that did not, and none failed). The wordmark button (`aria-current="page"` on the dashboard) has no visual selected state by design.

### 15.6 Consequential findings, in order of effect

1. **On-accent rule not fully general** (8.9% of accents), fixed with a third scheme; bundled palettes unchanged.
2. **Wedge labels below 4.5:1 on mid-tone custom colors** (down to 3.98:1), fixed; built-in colors unchanged.
3. **Status text and the control outline on the pressed surface** (4.36:1 for danger text in the light appearance), fixed.
4. **Focus lost after deleting a palette**, fixed, with a spoken-word status for save and delete.
5. **Appearance popover focus**, fixed.
6. **Palette editor color pickers hid their hex fields** (found earlier, section 12), fixed and tested.

Each fix is covered by a unit or browser test that fails without it, and none changes an approved designed value. The status colors and the control outline may differ by a few percent in lightness from the previous build in light combinations where they sat just under the ratio.

### 15.7 Housekeeping

- **Pick 3 prototype:** preserved locally and unmodified (SHA-256 unchanged). Its embedded WAV's authorship and redistribution terms are unresolved, so `.gitignore` now excludes `docs/design-references/pick3/*.html` from any commit or push. The README (tracked) records the publication boundary ([README](design-references/pick3/README.md#open-point-on-the-wav-and-the-publication-boundary)). The WAV is not in the application, the build or this evidence package.
- **Backlog:** randomized casting, the Discord voice-channel roster import (externally blocked), and the decided-not-scheduled items are recorded separately from Phase 7 ([backlog](backlog.md#feature-candidates-and-decisions-recorded-2026-12-02-separate-from-phase-7)). None is implemented.
- **Icons:** the derived favicon and application icons are kept as supplied to the review, not regenerated.
- **Release-verification items kept** (documented, not blocking): Firefox, Safari, a screen reader and real devices.

### 15.8 Final regression results (Executed, after the last change)

| Check | Result |
| --- | --- |
| `npm run typecheck`, `npm run lint` (`--deny-warnings`) | Clean |
| `npm test` | 41 files, **1,148 passed, 1 skipped** (five new tests: the accent sweep, the `#0078E1` and pale-accent cases, the unchanged default schemes, the label sweep over 4,096 base colors, and the built-in label colors; the status and outline pairs on the pressed surface strengthen an existing parameterized test) |
| `npm run test:browser` | **154 passed** in 2.2 minutes (two new scenarios: a mid-tone accent's button states, and the keyboard-only workflow; the popover's focus is asserted in an existing scenario) |
| Builds | `npm run build` and the `--base=/Rhapsode/` build both succeed. The Pages build's favicon, apple-touch and manifest links use `/Rhapsode/`. No Pick 3 file and no `.wav` is in either build. The check build was removed. |
| Clean-up | No preview server, no check build and no temporary test file remain. The scratch scripts and their JSON stay outside the repository; the measurements are copied into `docs/phase-7-screenshots/measurements/`. |

## 16. Final approval, Handoff 02 and 02.1, and the local checkpoint

**Authorization:** "Phase 7 Final Approval and Local Checkpoint Authorization" (2026-12-02). Phase 7 has final Design Lab visual approval and technical acceptance. It is approved for closure and for a **local** checkpoint commit. Pushing, deploying, retiring the GiraWheel fallback and starting Phase 7.1 are not authorized by it. Phases 6, 6.1 and 7 are closed, and their approved decisions are not reopened.

### 16.1 What was approved

[Handoff 02](handoff-02.md) consolidates the Design Lab's decisions for Phases 5 to 7.1. [Handoff 02.1](handoff-02.1.md) records the Design Lab's review of the closeout archive: no approval-blocking visual defect, every surface it reviewed approved, and four non-blocking refinements. It accepted the technical results as **Reported** by this project. It states that the Design Lab did not run the application, audit the source, rerun the regression, use a physical device or use a screen reader.

Approved as rendered, and **not to be regenerated or redesigned**: the Laurel, Graphite and Discord-inspired foundations; all 26 palette appearances; the three intensities; the dashboard and typography; the brand, the derived Laurel application icons, the optically adjusted favicon, the renderer and the minimal browser-display manifest; the header toggle; palette management; the standalone wheel's Appearance popover; the fullscreen intensity; custom wheel colors; and the responsive presentation.

### 16.2 Handoff 02 and 02.1 against this record

| Question | Disposition |
| --- | --- |
| Do the 26 palette values differ from the build? | No. Handoff 02 section 6 was transcribed from [palette-matrix.md](phase-7-screenshots/palette-matrix.md), and Handoff 02.1 confirms all 26 appearances match. Light Poseidon accent `#217461` and expressive `#A63A48`, dark viridian `#45BFA5` and Crimson Current `#C85660` stand. |
| Theme resolution, intensity, fullscreen intensity, migration, the public wheel | Handoff 02 section 5 restates the rules built here (Adaptive, Fixed and Neutral; System for new installations, Dark for migrated data; Tinted as the 50/50 sRGB blend; Immersive fullscreen default with Inherit; the 300 ms color-only transition). No difference. |
| The on-accent derivation | Approved as a general rule, including the black and white fallback and the movement of hover and pressed away from the text ([section 10](#10-consolidated-continuation-reconciliation-outcomes), [15.1](#151-the-on-accent-rule-is-general-in-fact-not-only-in-intent)). |
| The Discord-inspired foundation and the "disclosed deviation" on the saturated-accent text scheme | Approved as rendered. The backlog item asking the Design Lab to review it is closed. |
| Branding and icons | Approved as rendered (above). Real tabs, Safari's favicon and device masks stay release checks. |
| Phase 7.1 | Handoff 02 section 10 matches [the specification](phase-7.1.md), and approves it. It is queued and not started. |

### 16.3 Accepted as-built discrepancies

These are approved deviations from the original design intent. They are **not** unfinished Phase 7 requirements.

1. **The committed song title renders in IBM Plex Sans, not Marcellus.** Handoff 01 specified Marcellus for the committed song and prominent wheel result titles. Phase 7 used Marcellus for the wordmark only and made no theatrical treatment. The hierarchy is clear, so the Design Lab accepted it for Phase 7 and kept the direction as a future consideration (below). The actual result-title rendering was not separately reviewed by the Design Lab.
2. **Crimson Current is restrained.** The secondary accent exists as tokens in both appearances, and the archive shows viridian almost exclusively. The Design Lab accepted that current use, said not to force decoration, and said it must never be mixed with semantic danger.
3. **The audit's large-text allowance.** The design target remains 4.5:1 for text. Section 15.5 allows 3:1 for text that qualifies as large under WCAG. "0 failures" is therefore accurate for the thresholds tested and is **not** an independent proof of the stricter 4.5:1 target everywhere. No visual failure was found that calls for another run.
4. **The duplicate dialog's detailed adjustment summary** is below the first viewport. The Design Lab found scrolling appropriate and the footer remains visible.

### 16.4 Future considerations (none is a Phase 7 requirement or batch)

Recorded as narrowly scoped, optional, unscheduled items in the [backlog](backlog.md#future-considerations-from-the-phase-7-final-approval-handoff-021):

1. Marcellus expressive typography for committed song titles and prominent wheel result titles, including checking the real result-title rendering, with no change to the type scale and no reopening of the wheel.
2. Appropriate decorative use of Crimson Current, only where visually justified.
3. Compact internal Settings navigation (jump links), only if live use warrants.
4. A more discoverable palette-validation adjustment summary near the preview or save control, without enlarging the dialog or making valid corrected palettes unsavable.
5. A stacked or monochrome brand lockup, as an asset-only addition, if needed. Real-world icon mask tuning only if devices show a problem.
6. Continued checking against the stricter 4.5:1 text baseline in future audits.

### 16.5 Limits that remain (release verification, not blocking)

Kept from [Handoff 02.1 section 7](handoff-02.1.md#7-known-limitations--release-verification) and section 14 above, with their evidence labels unchanged:

- No screen reader was run, so announcements are **Assumed** from names and live regions. Firefox, Safari, physical devices and a Discord client were not tested.
- Native fullscreen was **Executed** in headless Chromium and in the window-filling fallback only. OS-level fullscreen, the browser's own Escape and other engines are not established.
- 300% text and 400% zoom were **Executed** independently in genuine Edge. The combined case is a known Phase 6 limit, and support for it is not claimed.
- Real favicon tabs, Safari's favicon and device icon masks were not tested. The mock tab sizes are visual evidence, not device evidence.
- No live GitHub Pages deployment was verified, so the GiraWheel fallback stays until `/wheel/` and a selection link work on the deployed site and the export change is separately authorized.
- **No claim of WCAG conformance**, comprehensive cross-browser support or coverage of untested visual states is made.
- The Pick 3 V2 prototype is **local, unmodified and excluded from Git** by `.gitignore` because the provenance of its embedded WAV is unresolved. It is not in the application or either build. Production keeps its synthesized result cue. The WAV is not to be extracted, redistributed or published.

### 16.6 The local checkpoint

The checkpoint commit is local only. Before it, the working tree was reviewed in full for stray artifacts, the Pick 3 file, credentials and personal paths. Only documentation was changed after the final regression of [15.8](#158-final-regression-results-executed-after-the-last-change), so the regression was not repeated. Phase 7.1 starts only after the owner confirms the checkpoint.
