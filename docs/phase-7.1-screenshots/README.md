# Phase 7.1 evidence index

Every file here was produced by driving the production build in a real browser (Chromium through Playwright) or, for the audio, by rendering the production synthesis offline. Nothing is a mock-up, and no file comes from the Pick 3 prototype. The scripts were scratch work; the behaviors they exercised are covered by the committed tests in [`tests/browser/pick-darts.e2e.ts`](../../tests/browser/pick-darts.e2e.ts), [`src/domain/wheel-darts.test.ts`](../../src/domain/wheel-darts.test.ts) and [`src/wheel/wheel-sound.test.ts`](../../src/wheel/wheel-sound.test.ts). Read [phase-7.1.md](../phase-7.1.md) first, especially its [implementation record](../phase-7.1.md#implementation-record-2026-12-02).

The stills are taken on a controlled clock, so each sits at a stated moment of a sequence. The videos are real time. Where a draw is shown more than once, it is a **forced draw**: the page's random source was replaced for that capture only, so that a known set of songs is drawn (for example three songs next to each other). That shows the presentation; it is not how the application chooses, and nothing in the build can force a draw.

## The wheel, sparse to dense

| File | Shows |
| --- | --- |
| [sparse-3-songs-dark.png](sparse-3-songs-dark.png), [sparse-3-songs-light.png](sparse-3-songs-light.png) | A three-song wheel: all three songs are drawn, so the three winners are adjacent. Dark and light |
| [ordinary-40-songs-dark.png](ordinary-40-songs-dark.png), [ordinary-40-songs-light.png](ordinary-40-songs-light.png) | The default 40-song wheel after a Pick 3, with numbered markers matching the result list. Dark and light |
| [dense-50-songs-dark.png](dense-50-songs-dark.png) | A 50-song wheel, whose segments are narrow |
| [adjacent-winners-dense-50-dark.png](adjacent-winners-dense-50-dark.png), [adjacent-winners-dense-50-light.png](adjacent-winners-dense-50-light.png) | Forced draw: three neighboring songs on a 50-song wheel, where the darts and markers compete for the same narrow space |
| [adjacent-winners-across-the-pointer-40-dark.png](adjacent-winners-across-the-pointer-40-dark.png) | Forced draw: three neighboring songs of the 40-song wheel across the stationary pointer, the last song of the wheel and the first two |

## The four speeds

Each filmstrip is the wheel at four moments of one sequence: the first dart in flight, mid-sequence, the last dart landing, and settled 250 ms after the total. The draw is forced to the same three songs in each.

| File | Total |
| --- | --- |
| [profile-near-simultaneous-filmstrip.png](profile-near-simultaneous-filmstrip.png) | 650 ms |
| [profile-rapid-filmstrip.png](profile-rapid-filmstrip.png) | 850 ms |
| [profile-staggered-filmstrip.png](profile-staggered-filmstrip.png) | 1,200 ms |
| [profile-deliberate-filmstrip.png](profile-deliberate-filmstrip.png) | 1,650 ms, the default |

## Motion preferences

| File | Shows |
| --- | --- |
| [motion-preferences.png](motion-preferences.png) | Full animation with a dart in flight; Reduced motion with only a numbered marker after the first reveal and no dart; No animation with all three at once; and Follow system under a reduced-motion setting, which shows what Reduced motion does |

## Preference controls

| File | Shows |
| --- | --- |
| [controls-standalone-popover.png](controls-standalone-popover.png) | The standalone wheel's "Pick 3: Deliberate" popover with the two groups of choices |
| [controls-manager-modal-popover.png](controls-manager-modal-popover.png) | The same popover in the manager's wheel modal |
| [controls-settings-card.png](controls-settings-card.png) | The Pick 3 presentation card in Settings |

## Appearances, narrow windows, fullscreen and resizing

| File | Shows |
| --- | --- |
| [manager-modal-dark.png](manager-modal-dark.png), [manager-modal-light.png](manager-modal-light.png) | The dashboard's modal after a Pick 3, in the dark and the light appearance. **See the correction below:** the first submitted `manager-modal-light.png` was in fact dark |
| [manager-modal-custom-palette.png](manager-modal-custom-palette.png) | The modal under a custom palette ("Stage left", accent #D9487A, Fixed, Immersive). The dart materials do not change with the palette; the pointer, hub and buttons do |
| [mobile-390-ordinary.png](mobile-390-ordinary.png), [mobile-390-dense-adjacent.png](mobile-390-dense-adjacent.png) | A 390 × 844 window with touch emulation, including the forced dense adjacent draw |
| [constrained-1024x600.png](constrained-1024x600.png) | A 1024 × 600 window |
| [resize-mid-flight-390.png](resize-mid-flight-390.png), [resize-after-impact-390.png](resize-after-impact-390.png), [resize-back-to-desktop.png](resize-back-to-desktop.png) | The window resized from 1280 × 800 to 390 × 844 while the darts were in flight, again after the impacts, and back. The same three songs, in the same places |
| [fullscreen-native-public.png](fullscreen-native-public.png) | The public wheel in the browser's native fullscreen after a Pick 3 |
| [fullscreen-fallback-manager-modal.png](fullscreen-fallback-manager-modal.png) | The manager's modal in the window-filling fallback, in a browser made to refuse native fullscreen |

Dart length on the rendered wheel, measured from the page (the prototype's roughly 50 CSS px is a starting reference): 50 px at 320 and 390 px wide and at 1024 × 600, 53.7 px at 768 × 1024, 61.9 px in the 1280 × 800 modal and 98 px at 1920 × 1080. A numbered marker is 20 px across at the smallest and 37.5 px at 1920 × 1080.

## Motion recordings

Real-time WebM recordings from Playwright's recorder, silent, at 960 px wide (390 px for the phone). Each starts with the page loading, then about a second of the still wheel, then Pick 3. They show what a person would see. They were written by the recorder and I did not play them back; the Design Lab reviewed them and gave its motion approval (**reported**). The stills and filmstrips above show the same sequences frame by frame.

| File | Shows |
| --- | --- |
| [motion-deliberate.webm](motion-deliberate.webm), [motion-staggered.webm](motion-staggered.webm), [motion-rapid.webm](motion-rapid.webm), [motion-near-simultaneous.webm](motion-near-simultaneous.webm) | The four speeds on the 40-song wheel, the same three songs |
| [motion-deliberate-dense-adjacent-winners.webm](motion-deliberate-dense-adjacent-winners.webm) | Deliberate, three neighboring songs on the 50-song wheel |
| [motion-deliberate-reduced-motion.webm](motion-deliberate-reduced-motion.webm) | Reduced motion: numbered markers at the Deliberate cadence, no dart |
| [motion-deliberate-no-animation.webm](motion-deliberate-no-animation.webm) | No animation: all three at once |
| [motion-deliberate-mobile-390.webm](motion-deliberate-mobile-390.webm) | A phone-sized window |
| [motion-deliberate-manager-modal-dark.webm](motion-deliberate-manager-modal-dark.webm) | The manager's modal in the dark appearance (submitted as `…-light.webm`, which it was not; see the correction below). There is no recording of the manager's modal in the light appearance |

## Impact audio

[`audio/`](audio/) holds mono 44.1 kHz, 16-bit WAV renders of the **production synthesis**: the bundled `wheel-sound` module played on an offline audio context through the same limiter, with the landings numbered as the page numbers them. They are rendered at the production levels (a peak of about 0.12 of full scale, not normalized), so they are quiet. They contain nothing from the prototype, whose embedded cue is neither used nor copied; the cue is the established synthesized one. They show what the page asks the audio engine to play; I did not listen to them. The owner auditioned the production samples and approved the sound (**reported**).

| File | Shows |
| --- | --- |
| [audio/pick3-deliberate-impacts-and-cue.wav](audio/pick3-deliberate-impacts-and-cue.wav) | Impacts at 450, 900 and 1,350 ms, then the cue at 1,650 ms |
| [audio/pick3-staggered-impacts-and-cue.wav](audio/pick3-staggered-impacts-and-cue.wav) | Impacts at 350, 650 and 950 ms, the cue at 1,200 ms |
| [audio/pick3-rapid-impacts-and-cue.wav](audio/pick3-rapid-impacts-and-cue.wav) | Impacts at 260, 460 and 660 ms, the cue at 850 ms |
| [audio/pick3-near-simultaneous-impacts-and-cue.wav](audio/pick3-near-simultaneous-impacts-and-cue.wav) | Impacts at 320, 385 and 450 ms, the cue at 650 ms |
| [audio/pick3-six-impact-variants.wav](audio/pick3-six-impact-variants.wav) | Six single impacts, half a second apart, to hear the small variation of pitch and texture |
| [audio/pick3-no-animation-cue-only.wav](audio/pick3-no-animation-cue-only.wav) | What No animation plays: the cue alone |

## Correction made at closeout (2026-12-02)

Two files were submitted for review under a light name and were **dark**. The dashboard's test workspace is restored from a backup that saves the Dark appearance, and a browser's color-scheme setting does not override a saved choice, so the "light" manager capture came out dark. The public wheel has no saved theme and follows the system, so its light files were genuinely light (checked by looking at each: the ordinary, sparse and dense light stills are on a light canvas).

- `manager-modal-light.png` was replaced by a capture made after choosing the light appearance with the header toggle, as a manager would. It was inspected (light canvas and light dialog), and the page reported `data-appearance="light"`. The earlier dark image under that name is the same state as `manager-modal-dark.png`, so nothing is lost.
- `motion-deliberate-manager-modal-light.webm` was dark and is renamed `motion-deliberate-manager-modal-dark.webm`. It was not re-recorded, so the light appearance of the manager's modal is evidenced by the still, not by a recording.
- The custom-palette still is dark by design (a Fixed palette, Immersive, in the dark appearance).
- The review ZIP supplied to the Design Lab (`docs/phase-7.1-screenshots.zip`) was made before the correction and contains the mislabeled files. It is not part of the repository.

Nothing else in the set depends on the appearance being light.
