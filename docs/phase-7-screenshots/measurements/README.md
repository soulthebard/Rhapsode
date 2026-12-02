# Rendered measurements

Raw results of the Phase 7 rendered audits. All **Executed** against a production build in a real browser. The scripts were scratch work and are not committed, so each entry says what the script measured and how, so a reviewer can judge it or repeat it. Contrast ratios are WCAG relative-luminance ratios computed from the browser's computed colors, with each color composited over its ancestors' backgrounds.

| File | What it measured | Result |
| --- | --- | --- |
| `audit-contrast.json` | Rest-state text contrast of the dashboard and Settings for 13 palettes as Fixed, Light and Dark, Subtle, Tinted and Immersive (78 states, 25,662 text nodes). 4.5:1, 3:1 for large text | 0 failures among active text. Only the disabled "Confirm song" and "Undo" controls (3.2 to 3.4:1) are lower, which WCAG exempts |
| `audit-wheel.json` | Text contrast in the wheel modal (24 states, including native fullscreen) and the public wheel with its Appearance popover (26 states) | 0 failures |
| `audit-layout.json` | The header toggle at 320, 390, 600, 768, 1024 and 1280 px (overflow, height, position), the toggle's focus ring in dark and light, and that reduced motion starts no color fade | No overflow or shift at any width. Ring 2 px, offset 2 px (`#9AC7FF` on the dark canvas, `#6683A8` on the light). With reduced motion, 0 transitions started |
| `audit-wedge-before-fix.json`, `audit-wedge-after-fix.json` | The computed fill of every wheel wedge label against its wedge, for three rounds of ten challenging manager-assigned section colors (30 colors, 120 labels, both depths) | Before: 22, 8 and 10 of 40 labels below 4.5:1, lowest 3.98. After: 0, lowest 4.52 |
| `audit-keyboard-before-fixes.json`, `audit-keyboard-after-fixes.json` | A keyboard-only walk of New palette, the editor, Edit, Duplicate, the section selects, the delete confirmation and the public wheel's Appearance popover, with the focused element recorded after every step | Before: 2 problems (focus on the page body after a delete; focus on the popover container). After: 0 problems in 16 steps |
| `audit-states.json` | Text, focus ring and selected indicator measured per control and per state (rest, hover, pressed, focus), by moving a real pointer and pressing keys, across the theme states listed in the file | See [phase-7.md section 15.5](../../phase-7.md#155-check-4-rendered-contrast-of-meaningful-interaction-states) |
| `../scaling/results.json` | Genuine Edge 300% text and 400% zoom, each alone: overflow, controls outside the viewport, obscured controls, clipped controls, cut text, in 11 surfaces and 5 conditions | 0 overflow, 0 outside, 0 obscured, 0 clipped. See section 15.4 |

The token-level figures (every palette, appearance, intensity and foundation) are in [../palette-matrix.md](../palette-matrix.md) and [../interaction-matrix.md](../interaction-matrix.md). They come from the application's own derivation and are enforced by `src/domain/theme.test.ts` for every combination.

## audit-states.json

`states` is the number of theme states, `elementStates` the number of element-in-a-state measurements, `texts` the text measurements, `rings` the focus rings measured, `selected` the selected controls inspected, `failures` the list of anything below its threshold (empty when clean), `exempt` disabled controls below 4.5:1 (WCAG-exempt), `notes` selected controls that have a fill only (the wordmark button's `aria-current`), and `perScreen` how many distinct controls were sampled on each screen.
