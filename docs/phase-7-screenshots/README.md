# Phase 7 evidence index

Every file here was produced by driving the production build in a real browser (Chromium through Playwright, and genuine Microsoft Edge settings for the scaling set). Nothing is a mock-up. Scripts were scratch work; the behaviors they exercised are covered by the committed tests listed in [phase-7.md](../phase-7.md#13-verification-and-counts). The measurements behind the numbers are in [measurements/](measurements/).

Read [phase-7.md](../phase-7.md) first, especially [section 15](../phase-7.md#15-final-closeout-verification-2026-12-02). Light and dark are both shown wherever they differ.

## Palette and intensity matrices

| File | Shows |
| --- | --- |
| [palette-matrix.md](palette-matrix.md) | All 13 palettes, dark and light, with every measured text and graphic contrast ratio |
| [interaction-matrix.md](interaction-matrix.md) | Contrast of every interaction pairing (hover, pressed, selected, focus, filled-accent text) for each palette, appearance and intensity |
| [matrix-palettes.png](matrix-palettes.png) | The 13 palettes side by side in both appearances |
| [matrix-intensity.png](matrix-intensity.png) | Subtle, Tinted and Immersive for a core and a musical palette |

## Foundations, appearance and the dashboard

| File | Shows |
| --- | --- |
| `foundation-{laurel,graphite,discord-inspired}-dashboard-{dark,light}.png` | The dashboard in each core foundation, both appearances |
| `foundation-{laurel,graphite,discord-inspired}-settings-dark.png` | Settings with the appearance controls in each foundation |
| [settings-appearance-controls.png](settings-appearance-controls.png) | Light or dark, Color theme, Intensity, Fullscreen intensity and Foundation |
| `laurel-*`, `graphite-*`, `troy-*`, `poseidon-*` | Earlier Batch A and B reference renders of single palettes at each intensity |
| [graphite-vs-discord-reference.png](graphite-vs-discord-reference.png), [discord-reference-dark.png](discord-reference-dark.png) | Graphite beside the Discord-inspired reference direction |
| [adaptive-underworld-song-committed.png](adaptive-underworld-song-committed.png) | Adaptive theme following a committed Underworld song |

## Header toggle, branding and iconography

| File | Shows |
| --- | --- |
| `header-toggle-{dark,light}.png`, `header-toggle-{390,1280}-light.png` | The sun/moon toggle in the header at 1280 and 390 px |
| [batch-c-identity.png](batch-c-identity.png) | Typography, wordmark and the derived favicon and application icons together |
| [icons-sun-moon-monitor.png](icons-sun-moon-monitor.png) | The sun, moon and monitor icons |
| [../../public/icons/](../../public/icons/) | The derived favicon, apple-touch, 192 and 512 px icons (retained as the approved implementation candidates; not regenerated) |

## Palette management

| File | Shows |
| --- | --- |
| [library-initial.png](library-initial.png) | The library: core foundations and bundled palettes, before any custom palette |
| [palette-create-dialog.png](palette-create-dialog.png), [palette-create-dialog-low-contrast-warning.png](palette-create-dialog-low-contrast-warning.png) | Creating a palette, and the warning (not a block) for low contrast |
| [palette-duplicate-dialog.png](palette-duplicate-dialog.png) | Duplicating a bundled palette |
| [library-with-custom-and-assigned.png](library-with-custom-and-assigned.png) | Custom palettes and section assignment in Settings |
| [catalog-section-palette.png](catalog-section-palette.png) | Assigning a section's palette from Songs |
| [palette-delete-references.png](palette-delete-references.png) | The delete confirmation naming what depends on the palette |
| [adaptive-assigned-custom-palette-committed.png](adaptive-assigned-custom-palette-committed.png) | Adaptive using a manager's own palette for a committed song |
| [kb-new-palette-dialog-focus.png](kb-new-palette-dialog-focus.png), [kb-delete-dialog-focus.png](kb-delete-dialog-focus.png) | Keyboard focus on the editor's Name field and on the delete confirmation |

## Wedge labels on manager-assigned colors

| File | Shows |
| --- | --- |
| `wedge-labels-round-{1,2,3}.png` | The wheel with ten challenging custom section colors per round (mid-tone grays, saturated hues, near-black, near-white), after the label fix |

## Standalone wheel and fullscreen

| File | Shows |
| --- | --- |
| `standalone-default.png`, `standalone-appearance-popover-dark.png` | The public wheel and its Appearance popover |
| `standalone-athenian-azure-light.png`, `standalone-discord-inspired-dark.png`, `standalone-mobile-discord-inspired.png` | Other palettes, and a 390 px screen |
| `fullscreen-{native,fallback}-{before-subtle-modal,immersive,after-leaving}.png` | Native and window-filling fullscreen: the Subtle modal, the Immersive fullscreen view, and the return |

## Responsive and extreme-scaling evidence

[scaling/](scaling/) holds screenshots and [results.json](scaling/results.json) from genuine Microsoft Edge settings written to an isolated profile: the browser's default font size at 300% (48 px) and its page zoom at 400%, each **on its own**, plus a 100% baseline. Each folder has the dashboard, header toggle, Settings (appearance, library, section palettes), the palette editor, the delete dialog, the Songs section palette, the wheel modal and the public wheel with its Appearance popover. The combined 300% and 400% case is a known limit from Phase 6 and was not repeated.

## Rendered contrast measurements

[measurements/](measurements/) has the JSON behind the contrast numbers: rest-state text, the wheel, the interaction states, the wedge labels, the keyboard walk and the header layout. [measurements/README.md](measurements/README.md) says what each file measured and how.
