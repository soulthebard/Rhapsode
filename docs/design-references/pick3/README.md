# Pick 3 V2 prototype: the Phase 7.1 reference

`rhapsode-pick3-lab-v2.html` is the Design Lab's "Pick 3 Motion Lab", version 2. **It is the authoritative visual, motion and sound reference for [Phase 7.1](../../phase-7.1.md)**, the Pick 3 dart presentation. The project owner approved it and placed it here on 2026-12-02.

## Status and rules

- **A reference, not production code.** Phase 7.1 integrates the approved presentation into the existing SVG wheel, audio and settings architecture. It does not copy the laboratory implementation.
- **Not modified.** The file is exactly as supplied. If the Design Lab issues a revision, add it beside this one rather than editing it.
- **Outside the production build.** Vite builds only `index.html` and `wheel/index.html`, and nothing imports this folder, so the prototype is not in `dist`. A browser test or a build check should fail if that ever changes.
- **Not an implementation.** Phase 7.1 has since been implemented, from this reference and not from this file's code, and is finally approved and closed at a local checkpoint. Its [implementation record](../../phase-7.1.md#implementation-record-2026-12-02) lists the departures from this prototype.
- Its dart-length target (about 50 CSS px minimum) and enlarged silhouette are starting references, not rigid dimensions ([Phase 7.1, section 2](../../phase-7.1.md#2-visual-presentation)).

## Integrity

| | |
| --- | --- |
| Size | 111,978 bytes |
| SHA-256 | `76ac249213b61c2306aadc5f6ea1d7c431720a5c54e476660947d99f2fdb78aa` |

## Embedded asset provenance

Reviewed by reading the file (**Inspected**) and decoding its one binary asset (**Executed**).

| Asset | What it is | Provenance and status |
| --- | --- | --- |
| **Result cue** | One base64 WAV in the script (`cueWav`): RIFF/WAVE, PCM, mono, 44.1 kHz, 16-bit, 0.7 s, 61,784 bytes, SHA-256 `53217546874c4fed38e58ca7def598c70dd6d0ac06d1ea41b7367b62c060516d`. It has no metadata, tags or license text. | The file's own comment calls it the "supplied result cue", and the Phase 7.1 specification calls it the original supplied WAV. **Its authorship and license are not recorded anywhere in the file or the repository.** The production application does not use it: the approved cue in production is the synthesized rising E5 then B5 two-note cue in [wheel-sound.ts](../../../src/wheel/wheel-sound.ts), and the specification says the production cue reuses that implementation and is not duplicated as another asset. Nothing here is shipped in the application. |
| **Impact sound** | Not an asset. A short wood or cork thock is generated in the script from filtered noise and oscillators (`noise(...)`), per the file's comment, "from the approved audition". | Procedural code, no embedded audio. Phase 7.1 reimplements it through the existing audio architecture. |
| **Darts, flights, markers, wheel** | Not assets. Procedural SVG built in the script. | Procedural code, no embedded images. |
| **Fonts** | None embedded. The stylesheet names IBM Plex Sans with an Arial fallback and loads nothing. | Nothing to license here. The application already bundles Plex under the OFL. |
| **Network** | None. The only URL in the file is the SVG namespace identifier. No script, style or media is fetched. | |

## Open point on the WAV, and the publication boundary

**The embedded WAV's authorship and redistribution terms are unresolved** (decided 2026-12-02: preserve the prototype locally, document this, and exclude any asset with unresolved redistribution permissions from public publication). The repository is public, so publishing this file would redistribute the WAV.

What is in force:

- **The prototype stays in the working tree, unmodified, for development.** Its integrity hash above is checked against the file.
- **The HTML file is excluded from Git.** `.gitignore` lists `docs/design-references/pick3/*.html`, so no commit (and so no push) can include it by accident. This README is tracked. The owner can still add the file deliberately (`git add -f`) once the WAV's terms are recorded, or if a local-only commit is wanted.
- **The WAV is not in the application, the build or any copy.** The production cue is the synthesized two-note cue in [wheel-sound.ts](../../../src/wheel/wheel-sound.ts). Keep it out of `src`, `public` and `dist`. Do not extract the WAV into a separate file.
- **Nothing here is published.** No part of the folder has been pushed, deployed or placed in the archive of Phase 7 evidence; the Design Lab already has the file.
- **To resolve it:** record the WAV's author and licence here. If the terms do not permit redistribution, publish only a revision with the `cueWav` data removed (a copy made after the owner approves it), and keep this original local.

Every other asset in the prototype is procedural code with no third-party material (the table above), so the WAV is the only item with unresolved terms.

## Provenance evidence for the result cue (Phase 8A, 2026-12-02)

Gathered in the Phase 8A final audit ([report, section 4](../../phase-8a.md#4-licence-and-asset-provenance)). **It points to the cue being this project's own synthesized render. It does not by itself settle authorship, and nothing above changes**: the prototype stays unmodified, Git-excluded and local, and the publication boundary stands until the owner decides otherwise. The four kinds of evidence are kept apart on purpose.

| Kind | What was found | Strength |
| --- | --- | --- |
| **Byte-identical file comparison** (**Executed**) | The decoded `cueWav` (61,784 bytes, SHA-256 `53217546…c060516d`) is byte-identical to [`docs/phase-6-refinement/audio/result-cue.wav`](../../phase-6-refinement/audio/result-cue.wav), committed in `5c8257d` (Phase 6, 2026-12-02). Its loud opening samples are also found, at the points where the cue plays, in 19 of the 23 tracked evidence WAVs (that file, the 12 spin renders and 5 of the 6 Pick 3 renders). The other four single-tick files and the six-impact variants file contain no cue. The comparison was done in memory, and the WAV was not extracted to a file | Establishes that the two files carry the same audio. **It does not show which came first** or who made it. Both are dated the same day |
| **Historical documentation** (**Reported**) | The Phase 6 refinement record says its audio files "are rendered by the app's own sound code into an offline audio context", that this file is "the approved cue, unchanged", and that the baseline and the cue are "sample-identical to the files sent earlier" (0 differing samples, in that record's own check) | A statement made at the time by this project's own documentation. **Not reproduced** in Phase 8A |
| **Frequency and timing analysis** (**Executed**) | About 660 Hz from 0 s and about 990 Hz from about 0.09 s, decaying to silence by about 0.45 s. The `CUE` definition in [wheel-sound.ts](../../../src/wheel/wheel-sound.ts) is a 659.25 Hz sine (E5) at offset 0 and a 987.77 Hz sine (B5) at offset 0.09 s, lasting 0.22 s and 0.3 s | **Consistent with** that definition. Consistency is not proof that this file is its output |
| **Sample-for-sample synthesis reproduction** (**not done**) | The cue was **not** re-rendered from the current code through an offline audio context and compared sample for sample | **Absent.** So it is not established that the file is exactly what the synthesis renders today, or that the Design Lab's copy came from this project and not the other way round |

**What would settle it:** the owner recording who made the cue, or a sample-for-sample reproduction from `CUE`, or the Design Lab confirming it embedded the project's own render. Until then the "Open point" above stands, and the tracked evidence WAVs are unaffected, because they are this project's renders in either case.
