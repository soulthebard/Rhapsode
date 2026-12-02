# Interaction-state contrast matrix

Each cell is the **lowest contrast ratio** of that pairing across all three intensities and all three foundations (nine combinations) for a palette in one appearance. It is computed from the application's own token derivation (`deriveTokens` and `blendPalette`), so it covers every bundled palette and the rule a manager's own palette follows. The rendered measurements of the same states on real elements, driven with real hover, press and keyboard input, are in [measurements/](measurements/README.md#audit-statesjson).

Targets: text **4.5:1**, the focus ring and the control outline **3:1**. Disabled controls are exempt (WCAG) and are not in this table. The pairings are the ones the stylesheets use: hover, pressed and selected surfaces under text (`.button:hover`, `:active`, `[aria-selected]`, `[aria-current]`, `.segmented :checked`), selected indicators in the accent text color, the filled accent button's text in all three of its states, the focus outline over every surface a focused element can sit on, and the control outline (status text includes the pressed surface since the closeout fix).

| Palette | Appearance | Text on hover, pressed and selected surfaces | Accent text on hover, pressed and selected | Status text (success, warning, danger, info) on every surface | Text on the filled accent (rest, hover, pressed) | Focus ring on every surface | Control outline on every surface |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Laurel | dark | 4.74 | 5.43 | 5.36 | 8.45 | 5.56 | 3.08 |
| Laurel | light | 4.75 | 4.58 | 4.53 | 5.52 | 3.05 | 3.04 |
| Graphite | dark | 4.88 | 5.20 | 5.27 | 8.23 | 5.47 | 3.07 |
| Graphite | light | 5.10 | 5.66 | 4.56 | 7.12 | 3.10 | 3.10 |
| Discord-inspired | dark | 4.95 | 4.51 | 5.29 | 4.61 | 5.48 | 3.08 |
| Discord-inspired | light | 5.30 | 4.91 | 4.56 | 6.18 | 3.10 | 3.05 |
| Burning Troy | dark | 4.68 | 4.55 | 5.22 | 7.28 | 5.41 | 3.01 |
| Burning Troy | light | 4.75 | 4.67 | 4.51 | 6.05 | 3.01 | 3.04 |
| Obsidian | dark | 4.74 | 4.51 | 5.27 | 5.30 | 5.47 | 3.02 |
| Obsidian | light | 4.75 | 4.88 | 4.51 | 6.41 | 3.01 | 3.04 |
| Abyssal Tide | dark | 4.50 | 4.60 | 4.65 | 8.24 | 4.82 | 3.01 |
| Abyssal Tide | light | 4.55 | 4.66 | 4.51 | 6.08 | 3.02 | 3.02 |
| Enchanted Orchid | dark | 4.51 | 4.56 | 4.97 | 7.62 | 5.15 | 3.03 |
| Enchanted Orchid | light | 4.62 | 4.80 | 4.52 | 6.24 | 3.00 | 3.02 |
| Stygian Mist | dark | 4.54 | 5.72 | 4.72 | 10.05 | 4.90 | 3.02 |
| Stygian Mist | light | 4.54 | 4.67 | 4.50 | 6.02 | 3.03 | 3.04 |
| Olympian Gold | dark | 4.56 | 5.67 | 4.73 | 9.91 | 4.91 | 3.02 |
| Olympian Gold | light | 4.65 | 4.51 | 4.52 | 5.54 | 3.05 | 3.04 |
| Athenian Azure | dark | 4.52 | 4.55 | 4.58 | 7.76 | 4.75 | 3.01 |
| Athenian Azure | light | 4.52 | 4.75 | 4.51 | 6.16 | 3.01 | 3.03 |
| Poseidon's Trident | dark | 4.51 | 4.50 | 4.61 | 6.70 | 4.78 | 3.03 |
| Poseidon's Trident | light | 4.50 | 4.50 | 4.50 | 5.62 | 3.01 | 3.02 |
| Crimson Bow | dark | 4.74 | 4.51 | 5.27 | 6.58 | 5.47 | 3.00 |
| Crimson Bow | light | 4.62 | 5.17 | 4.52 | 6.79 | 3.02 | 3.02 |
| Palimpsest | dark | 4.53 | 4.80 | 5.06 | 7.86 | 5.25 | 3.01 |
| Palimpsest | light | 4.65 | 4.82 | 4.50 | 6.24 | 3.02 | 3.01 |
| **Lowest of all** | | **4.50** | **4.50** | **4.50** | **4.61** | **3.00** | **3.00** |
