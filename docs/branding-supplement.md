# Branding supplement: the full lyre (Refinement A)

**Status:** approved by the project owner on 2026-12-01 as a supplement to the approved branding specification. Implemented and verified as described below. This is not a branding redesign.

## Decision

[Handoff 01, section 2.1](ui-ux.md#21-brand-assets) approved two refinements of the geometric lyre: the balanced canonical **Refinement A** and the narrower compact **Refinement B**. Phase 4 drew B in the header. From now on Rhapsode uses **Refinement A** everywhere, in place of B.

- The approved artwork is used as it is. The path, the 6-unit stroke, the rounded caps and joins, and the three strings with the center one longest are the canonical reference in Handoff 01. No new mark was drawn, and Handoff 01's wording is unchanged.
- The header keeps its horizontal lockup of emblem and natural title-case Marcellus wordmark, with no subtitle. Colors still come from the theme tokens, and the dashboard navigation is untouched.
- The mark appears in one place, the header's button that returns to the dashboard. There is no favicon or other logo asset yet. Producing those is still deferred to [Phase 7](roadmap.md#phase-7--visual-identity-and-adaptive-themes), and it uses Refinement A.
- Refinement B is retired from the interface. The compact outline's remaining note in Handoff 01, that it needs small-size testing, no longer applies to anything shipped.

## What was adjusted

Only the emblem's box and spacing, in [icons.tsx](../src/ui/icons.tsx) and [shell.css](../src/styles/shell.css):

| | Before (B) | After (A) |
| --- | --- | --- |
| Drawing | compact outline | canonical path, unchanged |
| View box | `0 0 120 120` | `16 16 88 88`, which crops the empty margin of the design square and does not change the drawing |
| Emblem box | 2 rem, or 1.75 rem below 23 em | unchanged |
| Gap to the wordmark | 0.375 rem | 0.625 rem |

The wider mark fills its box, where the narrow one left a wide empty margin on each side. Without the crop it would have looked small, and with it the stroke is about 2.2 px at the usual size instead of 1.6 px. The larger gap keeps about the same visible space between the mark and the wordmark as before, because the old mark's empty margin was part of that space.

## Verification

Executed, in headless Chromium with the bundled fonts loaded, on a production build, before and after the change. Heights are the measured height of the header.

| Viewport | Header height before | Header height after | Emblem box | Sideways overflow |
| --- | --- | --- | --- | --- |
| 1920 × 1080 | 56 px | 56 px | 32 px | none |
| 1280 × 800 | 56 px | 56 px | 32 px | none |
| 960 × 900 | 56 px | 56 px | 32 px | none |
| 640 × 600, mouse | 48 px | 48 px | 32 px | none |
| 640 × 600, touch | 52 px | 52 px | 32 px | none |
| 390 × 844, touch | 104 px | 104 px | 32 px | none |
| 320 × 700, touch | 96 px | 96 px | 28 px | none |

- **Height.** The header is no taller at any size. The two tallest values are the header's existing two-row layout at the narrowest widths, which this change did not alter. The brand button is 36 px tall in both, at every width.
- **Legibility.** **Inspected**, in screenshots magnified three times, at every size above. The three strings, the crossbar, the arms, and the rounded base stay distinct at the smallest, 28 px at 320 px wide, and the lockup keeps its order and alignment with the wordmark.
- **Colors and themes.** The stroke still uses the accent text token, and nothing about color was changed. Only the default palette was looked at in this check.
- **Test.** A new component test in [interface.test.tsx](../src/interface.test.tsx) checks that the header holds the canonical Refinement A path, does not hold the compact outline, hides the mark from assistive technology, and keeps the mark before the wordmark in the one dashboard button.

## Not covered

- No new logo, favicon, wordmark spacing study, or stacked lockup was made, as those stay with Phase 7.
- Other palettes and the nine saga themes were not inspected against the new mark. They use the same token, so a difference is not expected, but it was not looked at.
- The check ran in one browser engine, on a desktop with emulated touch. It is a visual check and not an accessibility audit.
