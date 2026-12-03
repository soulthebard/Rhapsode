# Phase 8A: release readiness (2026-12-02)

Phase 8A is the local release-readiness audit and deployment preparation that begins Phase 8. It follows the Phase 7.1 checkpoint (`167e4e2`), which the owner confirmed. The owner accepted the first report in principle and sent **final corrections**, which are recorded in [section 13](#13-final-corrections-and-the-local-checkpoint). They are committed locally as `chore: prepare initial public release`. **Nothing was pushed or deployed**, repository visibility and GitHub settings were not changed, history was not rewritten, no release was created, GiraWheel was not retired, and Phase 8B was not begun. The application is under a **feature freeze** for its initial public release, and randomized casting is deferred to the post-release backlog (there is no Phase 7.2).

Evidence labels follow [AGENTS.md](../AGENTS.md#evidence). The checks below used scratch scripts outside the repository, as earlier phases did, so a checkout cannot rerun them as written. Each says what it did, so it can be repeated.

## Summary

- **No release blocker was found** by the checks that could be run locally. What stands between this checkpoint and a public release is the owner's authorization to push (Phase 8B), the hosted verification that only a deployment can give, and the few decisions still open ([section 11](#11-decisions-and-what-remains-open)).
- **The live site is old.** `origin/main` is `d88182c`, six commits behind the Phase 7.1 checkpoint, and seven behind this one. The hosted app has no Phase 6, 7 or 7.1 work: `/wheel/` returns 404 there today (**Executed**, below). Everything in this report about the new build is therefore verified locally and is not verified on GitHub Pages.
- **Defects fixed in 8A**: React's MIT notice was not shipped with the app, a stray review ZIP could be staged by `git add -A`, and (final corrections) the queue showed the Discord username even when a nickname was typed, and a nickname lost its capitalization. See [section 13](#13-final-corrections-and-the-local-checkpoint).
- **Test results are in [section 5](#5-production-build) and the [evidence record](#evidence-record).** Two real-time tests are intermittent under parallel load (`wheel-ticks.e2e.ts` and `wheel.test.ts`). Both are recorded in the backlog, both predate the final corrections, and neither is treated as a blocker.
- **Publication findings.** Five already-public commits carry AI co-author trailers (the owner decided to leave them), and the unpushed commits would add about 53 MB of evidence files to the public history (the owner decided to keep them, and [section 3](#3-publication-audit) now records why they are safe to publish). One finding needs the owner's attention before any push: the embedded result cue in the V2 prototype is byte-identical to this project's own rendered cue ([section 4](#4-licence-and-asset-provenance)).

## 1. Repository and remote status

| Item | Finding | Evidence |
| --- | --- | --- |
| Branch and history | `main`, 26 commits, one author (`soulthebard`), no tags, no releases. Local `HEAD` is `167e4e2` | **Executed:** `git log`, `git tag` |
| Remote | `origin` is `https://github.com/soulthebard/Rhapsode.git` | **Executed:** `git remote -v` |
| Local against remote | `origin/main` is `d88182c`. `main` is **6 commits ahead and 0 behind**: `c3063ac`, `01eb011`, `5c8257d`, `c15e773`, `d5e9861`, `167e4e2` (Phases 6, 6.1, 7 and 7.1). Those six change 538 files (+22,304, −266) | **Executed:** `git ls-remote origin`, `git branch -vv`, `git diff --stat origin/main HEAD` |
| Visibility | **Public.** Licence detected as 0BSD. Issues on, wiki on (unused), discussions off. Default branch `main`, not protected. Secret scanning and push protection are on | **Executed:** `gh repo view`, `gh api repos/soulthebard/Rhapsode` (read only) |
| Working tree | At the first report: clean, except that report's edits and the untracked review ZIP. After the final corrections: see [section 13](#13-final-corrections-and-the-local-checkpoint) | **Executed:** `git status` |
| The review ZIP | `phase-7.1-screenshots.zip` (9,143,637 bytes, SHA-256 `AC9F0967…B1283`) was stale: it predates the evidence-label correction and contains the mislabeled files. **Moved on the owner's decision** to `Rhapsode-review\phase-7.1-screenshots.zip` in the folder that holds the repository, so outside it. It was copied first, the hashes of the two copies matched, and then the copy in the repository was removed, so the owner's file was moved and not deleted. The `*.zip` rule in `.gitignore` stays, so an archive cannot be staged by accident | **Executed:** `Get-FileHash` before and after |
| V2 prototype | `docs/design-references/pick3/rhapsode-pick3-lab-v2.html` is present, unmodified (SHA-256 `76ac2492…db78aa`, matching its README), ignored by `.gitignore` line 10, not tracked, not in any commit, and not in either build. Its embedded WAV was not extracted | **Executed:** `git check-ignore -v`, `Get-FileHash`, `git ls-files`, a search of tracked text for base64 RIFF and `data:audio` (one hit, a sentence in `phase-7.1.md`) |

## 2. Deployment architecture and expected URLs

**Architecture** (**Inspected:** [vite.config.ts](../vite.config.ts), [pages.yml](../.github/workflows/pages.yml), [index.html](../index.html), [wheel/index.html](../wheel/index.html)). A static, backend-free site. One Vite build has two entry points, the manager at the root and the public wheel at `wheel/`. Only the deployment build sets the base (`--base=/Rhapsode/`), so local development and `npm run build` keep the root path. There is no router, so every URL is a real file and a refresh needs no server rewrite. Session links and selection links keep their data in the URL fragment, which a browser never sends to the server.

**Expected URLs once the new build is deployed**

| URL | What |
| --- | --- |
| <https://soulthebard.github.io/Rhapsode/> | The manager application |
| <https://soulthebard.github.io/Rhapsode/wheel/> | The standalone public wheel |
| <https://soulthebard.github.io/Rhapsode/wheel/#sel=1.…> | A selection link from the wheel |
| <https://soulthebard.github.io/Rhapsode/#session=2.…> | A session link from **Share session** |
| <https://soulthebard.github.io/Rhapsode/licenses/THIRD-PARTY-NOTICES.txt> | Third-party notices (new in 8A) |

**GitHub configuration (Executed, read only).** Pages is already enabled with `build_type: workflow`, source `main`, HTTPS enforced, and no custom domain. The `github-pages` environment allows deployment from the `main` branch only. Actions are enabled with a read-only default token and no pull-request approval. The workflow asks for `contents: read` for the build and `pages: write` and `id-token: write` for the deploy job only, which is the minimum. The last eight workflow runs succeeded, and the latest deployment is `d88182c` (2026-12-02 03:40 UTC). The workflow file has not changed since `b9eff47`.

**Externally controlled settings that still need action: none that the checks found.** Pages, the environment and the permissions are in place. Deploying is a push to `main`, which needs authorization. Not configured and not needed for release: a custom domain, branch protection, a release or tag, and a security policy file.

**Server-side infrastructure:** none, and none is needed. GitHub Pages cannot set response headers, so the site has no Content-Security-Policy. The built application makes no request to any other origin (below), so there is nothing a policy would block today.

**The live site today** (**Executed:** read-only GET requests to the public URLs, 2026-12-02): `/` returns 200 and `/licenses/Marcellus-OFL.txt` returns 200. **`/wheel/` returns 404, `/manifest.webmanifest` returns 404, and the new notices file returns 404**, which is what a deployment from before Phases 6 to 7.1 should return. The hosted app has no wheel page and no branding assets.

**Local stand-in, and what it does not show.** I served the production build under `/Rhapsode/` with a small static server that adds a trailing slash to a directory, serves `index.html` for it and answers 404 otherwise, and checked the points below. **A local preview does not establish a GitHub Pages deployment.** Pages' own redirects, caching, headers and 404 behavior are unverified until the live checks in [section 10](#10-recommended-live-verification-checklist).

| Check (**Executed**, 31 of 31 passed, in headless Chromium) | Result |
| --- | --- |
| Main entry, `/wheel/`, manifest, favicon, apple-touch icon, 192 and 512 px icons, both font licence files: HTTP 200 under `/Rhapsode/`; a made-up path: 404 | Pass |
| Built HTML, CSS and JavaScript contain no root-absolute path outside `/Rhapsode/`: icons, manifest, scripts, styles and all eight font files are under the base | Pass |
| `/Rhapsode/wheel` without the slash redirects to `/wheel/` and keeps `#sel=…` | Pass (against the stand-in; Pages' redirect is unverified) |
| A selection link opens the public wheel with that selection, and survives a refresh | Pass |
| A session link built at `/Rhapsode/` opens the review dialog in a fresh profile, and no request carried the fragment | Pass |
| Every manifest icon resolves | Pass |
| No request left the app's origin and no page or console error occurred, across the old and new builds | Pass |

## 3. Publication audit

Scope: the working tree, **all 26 commits**, the tracked binary evidence, and the six commits that are not yet public. The history that would become public is the unpushed six plus the 20 already public.

| Check | How | Result |
| --- | --- | --- |
| Credentials, tokens, webhooks, private keys | **Executed:** `git grep` over the tree and `git log --all -G` over every commit for GitHub, Slack, AWS and OpenAI token shapes, private-key blocks, Discord webhook addresses and Discord token shapes | None in the tree or in any commit |
| Personal paths | **Executed:** the same scans for Windows user-profile and drive paths, `AppData` and similar | **None in the tree.** **One in history, already public:** a local review-folder path (`…\Rhapsode-Phase4.1-Review`) in `docs/phase-4.1.md` at `caafa86`, removed in the current file. [Phase 4.5](phase-4.5.md#pre-publication-audit) disclosed it. It names a local folder |
| Email addresses | **Executed:** a scan for common mail domains | None in the tree or in any commit's content. The author email address is in every commit's metadata, public already; Phase 4.5 records that the account shows it as its public profile address (**Reported**, not re-checked) |
| Singer and Discord data | **Executed:** a scan for 17 to 20 digit numbers. **Inspected:** matches | Every match is an obvious placeholder (`100000000000000101`, `123456789012345678`, `998800112233445566`) in tests, fixtures or documentation |
| AI co-author trailers | **Executed:** every commit message | **New finding.** Five commits carry `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`: `fac1d40`, `9d3d2d1`, `e747031`, `e6e19e4`, `4e66df0`. **All five are already public.** None of the six unpushed commits has one. They predate the repository's rule against AI attribution, which does not call for rewriting history ([AGENTS.md](../AGENTS.md#repository-workflow)). Phase 4.5's audit did not mention them. **Owner decision: leave them.** No history rewrite, and new commits omit AI attribution ([section 11](#11-decisions-and-what-remains-open)) |
| Metadata in binary evidence | **Executed:** a byte search of all 360 PNG, 23 WAV, 9 WebM and 29 JSON files for personal paths and the author's name and address, and a search of the PNGs for text and EXIF chunks | None |
| What the unpushed evidence contains (final audit) | **Executed:** a scan of the 144 text-bearing files in the unpushed range (JSON, Markdown, SVG, TypeScript, CSS and similar) for email addresses, token shapes, non-test URLs and 17 to 20 digit numbers. A byte scan of all **394 binary files** (360 PNG, 23 WAV, 9 WebM, 2 SVG) for the author's name and address, Windows user-profile and drive paths, `AppData` and similar, and for PNG text, EXIF and time chunks. **Executed and Inspected:** contact sheets of **all 360 PNGs** (6 sheets of 60) and a sheet of four frames from each of the 9 WebM recordings, each looked at, and the Discord-inspired reference board looked at again at full size. The other composed boards (palette and measurement sheets, the identity sheet) were seen only on the contact sheets | **No email address, token or credential.** The only non-test addresses are the project's own site, the repository, and two design-inspiration links in `docs/ui-ux.md`. **Every long number is an obvious placeholder** (`100000000000000101`, `123456789012345678`, `998800112233445566`). **No local path, name or identity in any binary**, and the PNGs carry only `IHDR`, `IDAT` and `IEND` chunks, so no metadata. **The 360 images** are Rhapsode's own manager and public wheel on the fictional workspace, wheel renders, palette and measurement sheets, and the lyre mark, with no browser or operating-system chrome, no other application and no avatar. **The 9 recordings** show only the wheel and the manager, and have no audio track. The Discord-inspired "reference" board is Rhapsode with an alternative palette and a table of hex values, not a Discord screenshot, and shows no Discord logo or asset. These are recorded where the images came from: the fictional workspace backup (invented usernames `marrow.lark`, `tidewright`, `quill_ember` and similar, sequential placeholder IDs, `wheel.example.test`), and the bundled song catalog (see [section 4](#4-licence-and-asset-provenance)). Text in a 240 px thumbnail is not always legible, so the username check on the 360 rests on the seed and on the readable captures, not on reading every name (**Assumed** for the unreadable ones) |
| Fixture provenance | **Inspected:** the five files in `tests/browser/fixtures` and the seed helper `tests/browser/support/app.ts` | Invented usernames, placeholder IDs and a reserved-style test address. No real community member, server or channel appears in them (**Inspected**). Whether any invented name happens to match a real person cannot be established by reading |
| Risky files | **Executed:** a list of tracked files by type | No environment files, keys, logs, archives, local settings or build output. `.claude/settings.json` is tracked and contains only an attribution setting (no commit trailer, no session link) |
| Review ZIP and V2 prototype | **Executed** | Neither is tracked or in any commit; see [section 1](#1-repository-and-remote-status) |
| Size of what would be published | **Executed:** sizes of the files added by the six unpushed commits | **About 53 MB** of added files: 360 PNG, 23 WAV and 9 WebM (everything else is source and documentation). The repository's packed size is about 46 MB now. Git history keeps it permanently. **Owner decision: keep the evidence files.** The audit above is the basis for calling them safe to publish |

## 4. Licence and asset provenance

- **Rhapsode's code and documents:** 0BSD, `Copyright (c) 2026 soulthebard` (**Inspected:** [LICENSE](../LICENSE), `package.json`; GitHub detects 0BSD). The README says the licence covers only the original work and grants nothing in third-party property.
- **Runtime dependencies (5, **Executed:** `npm ls --omit=dev --all`).** React 19.3.1, React DOM 19.3.1 and Scheduler 0.28.0 are MIT, and the two fontsource packages (5.3.0) are OFL-1.1. `npm audit` reports 0 vulnerabilities for production and for all dependencies (**Executed**, which contacts the npm registry read only).
- **Defect found and fixed: React's notice was not shipped.** MIT requires its notice to accompany copies. The built JavaScript carries no licence comment (**Executed:** a search of the build), and `public/licenses` held only the two font licences. [THIRD-PARTY-NOTICES.txt](../public/licenses/THIRD-PARTY-NOTICES.txt) now carries it, is copied into the build (**Executed**), and is linked from the README. The text is the packages' own `LICENSE`, identical for the three. The owner then approved a discreet link from Settings, which is added ([section 13](#13-final-corrections-and-the-local-checkpoint)).
- **Notices verified across everything that ships (final audit).** **Executed:** a production build with source maps lists the packages inside the two JavaScript bundles: **react, react-dom and scheduler only**, and nothing else from `node_modules`. The shipped output holds eight font files (IBM Plex Sans in 400, 500 and 600, and Marcellus in 400, each as Latin and Latin Extended), the six icons, the manifest and the three notice files, and no other third-party file. The five production dependencies (`npm ls --omit=dev`) are therefore all accounted for. `public/licenses/IBM-Plex-Sans-OFL.txt` and `Marcellus-OFL.txt` are **byte-identical** to the `LICENSE` files in the installed `@fontsource` packages (matching SHA-256), which carry the copyright lines for IBM Corp. and for Brian J. Bonislawsky DBA Astigmatic. The MIT text in the notices file matches the `LICENSE` of react, react-dom and scheduler (Meta Platforms, Inc. and affiliates). The notices file names the installed versions (react 19.3.1, react-dom 19.3.1, scheduler 0.28.0, fontsource 5.3.0). **Inspected:** the repository's `LICENSE` and `package.json` are both 0BSD. Nothing needed to be added. If a dependency is added or updated later, this file must be rechecked.
- **Fonts:** IBM Plex Sans and Marcellus under OFL-1.1, with their copyright notices in `public/licenses` and served from the app (**Executed:** HTTP 200 on the stand-in). No font is fetched from a third party.
- **Audio:** the application contains none. The build has no audio file, and no source file uses `new Audio`, `decodeAudioData` or an audio file extension (**Executed:** a search of `src` and the build file list). Every sound, including the Pick 3 impact and the result cue, is synthesized in the browser (**Inspected:** [wheel-sound.ts](../src/wheel/wheel-sound.ts)). The 23 tracked WAV files in `docs/` are offline renders of that synthesis, documented as such in the Phase 6 and 7.1 evidence indexes (**Inspected**). **The V2 prototype's embedded WAV has no recorded authorship or licence in the prototype's own record, and it is not in the repository, any commit or any build.**
- **New finding on that WAV, from the final audit, for the owner to act on.** **Executed:** I decoded the prototype's embedded result cue in memory only, without writing it to a file, and compared it with the tracked audio. It is **byte-identical** (SHA-256 `53217546…c060516d`, 61,784 bytes) to `docs/phase-6-refinement/audio/result-cue.wav`, which was committed in `5c8257d` (Phase 6, 2026-12-02), and **19 of the 23** tracked WAVs contain its loud opening samples (that cue file, the 12 spin renders, and 5 of the 6 Pick 3 renders), each at the point where the cue plays. The other four single-tick files and the six-impact variants file contain no cue, as documented. (The 200-sample probes were taken from the cue's loud first 100 ms. A first attempt with quiet probes matched silence in every file and was discarded.) **Reported:** the Phase 6 refinement record says all of these files "are rendered by the app's own sound code into an offline audio context" and that this cue is "the approved cue, unchanged". **Executed:** a frequency analysis of the file shows about 660 Hz from 0 s and about 990 Hz from 0.09 s, which is the E5 (659.25 Hz) then B5 (987.77 Hz) in `CUE` in [wheel-sound.ts](../src/wheel/wheel-sound.ts). **Reading:** the "supplied result cue" in the prototype appears to be a copy of this project's own synthesized render, which would resolve the open question about its authorship. **I did not re-render the cue from the code to prove it sample for sample** (**Assumed**), and I did not change the prototype's recorded status or the Git ignore rule. The prototype stays local, unmodified and Git-ignored. The tracked evidence WAVs are the project's own renders and are not affected either way. Recording the cue's origin in the prototype's README is the owner's call ([section 11](#11-decisions-and-what-remains-open)).
- **Artwork:** the lyre mark and the icons derived from it are the project's own and were approved by the owner and the Design Lab (Phase 7 Batch C; **Reported** from [branding-supplement.md](branding-supplement.md) and [phase-7.md](phase-7.md#9-batch-c-typography-branding-and-iconography)). No third-party image is bundled (**Executed:** the build lists six icon files, the manifest and the licence texts, and no other image).
- **Third-party names:** the bundled catalog lists EPIC: The Musical's song titles, role names and section names, as text only: no lyrics, artwork, audio or logo. They are the names of someone else's work, used to identify songs, and an unofficial "Cut Song Saga" grouping is labelled unofficial. The README and the user guide say Rhapsode is independent and not affiliated with EPIC, ILIUM or Discord. **This is not legal advice.** **Owner decision: keep the bundled catalog,** and do not imply official affiliation. The disclaimer stays in the README, the user guide and the third-party notices file.

## 5. Production build

| Finding | Evidence |
| --- | --- |
| Lint, strict type-check (app and browser tests) and the default production build pass | **Executed** on the final tree, after the last source change |
| **Unit tests, final tree: 45 files, 1,200 tests (1,199 passed, 1 skipped)** when run with 4 workers. With the default workers the full run **failed on one test in 4 of 4 runs**, `wheel.test.ts` "the pointer ends in the middle of the winning segment…", which timed out at the 5 s limit (6.5 to 7.0 s under parallel load). It passes alone (27 of 27 in 2.2 s). **The unmodified Phase 7.1 checkpoint `167e4e2`, built from `git archive`, failed the same test in 2 of 2 default full runs on this machine today**, so the final corrections did not cause it. The earlier 8A full run, before the corrections, passed (1,176). **Established:** the test is load-sensitive and fails on the unmodified checkpoint under today's machine load. **Not established:** why the machine is slower than it was earlier, or whether the frequency has changed. The assertion and its timeout were not touched. This is the `wheel.test.ts` timeout already recorded in the [backlog](backlog.md#phase-61-clear-queue-checks); it is now reproducible on this machine rather than a one-off, and **a clean default-worker unit run could not be obtained here** | **Executed** |
| **Browser tests, final tree: 192 passed, 0 failed** (5.1 minutes, default workers, one run). 189 before the final corrections plus three new. This run did not show the `wheel-ticks.e2e.ts` sparse-wheel failure that the earlier 8A full run did (188 of 189). **The intermittent finding stands as documented and is not claimed fixed**: the evidence establishes that it predates Phase 7.1, and its cause and any change in its frequency remain unestablished | **Executed** |
| The Pages-base build (`vite build --base=/Rhapsode/`), final tree: **25 files, 860,129 bytes** (two JavaScript bundles of about 300 KB, two stylesheets, eight font files, two HTML pages, six icons, the manifest and three licence texts), with no source maps, no audio or video file and no root-absolute path outside `/Rhapsode/` | **Executed** |
| **Reproducible:** two builds of the same tree on this machine produced byte-identical output (every file's hash matched) | **Executed** |
| Across machines: Phase 4.5 recorded that the deployed bundle had the same hashed file name as a local build with the same base, which ran on Linux with Node 22 against a Windows build on Node 26 | **Reported** (from [phase-4.5](phase-4.5.md#verification)); not repeated |
| Lockfile: one lockfile, `npm ci --dry-run` reports it consistent with `package.json`. `package.json` changed since the live commit only by the `icons` script, with no dependency change. `scripts/render-icons.mjs` imports `playwright`, which is installed through `@playwright/test` and is not a direct dependency. It is a developer script and not in the build | **Executed** and **Inspected** |
| The built application opened no connection to any other origin, in the old and new builds, and shows no console or page error | **Executed** (the same guard the browser tests use) |
| Node 22 (the version the workflow uses) was **not** run locally; the local Node is 26.9.0. The workflow runs lint, type-check and the unit tests on Node 22 before it deploys, and a failure there stops the deployment, leaving the live site as it is | **Assumed** until the first workflow run; **Inspected:** [pages.yml](../.github/workflows/pages.yml) |

## 6. Persistence, upgrade safety and recovery

**Schema (Inspected).** IndexedDB database `rhapsode`, one object store, database version 1, one record under `current` that wraps a versioned snapshot with a revision. A save compares the revision and rejects a stale write. The reader accepts snapshot versions 1 to 7 and migrates them, with a separate backup envelope (version 1) and a session envelope. The live site writes snapshot version 6, and this build writes 7. Device preferences are in `localStorage` under `rhapsode.*` keys. Nothing here changed in 8A, and no persistence architecture was added.

**Same-origin upgrade check (Executed).** I built the commit that is live, `d88182c`, and this checkpoint, both with the Pages base. I served each in turn from the same address and the same browser profile, so the second build opened what the first had saved.

| Check | Result |
| --- | --- |
| The old build saved a record (snapshot version 6) after a restore and an add | Pass |
| The new build opened it: the saved record was **byte-for-byte unchanged and not rewritten** by merely loading it, and the queue showed every singer, including Holding | Pass |
| Device-local preferences (tick sound, preview collapse, and two **invalid** Pick 3 values) were untouched by loading | Pass |
| The invalid Pick 3 values (`warp-nine`, `<script>`) fell back to the defaults, Deliberate and Follow system, and the valid Ratchet tick was kept | Pass |
| The first save after the update migrated the record to version 7 and kept every earlier singer | Pass |
| **Export saved backup** is available and well-formed (`rhapsode-backup`, version 1, snapshot 7) | Pass |
| A different origin (`127.0.0.1` against `localhost`) started **empty**, and **Restore JSON backup** brought the whole queue across | Pass |

This is one profile and one seed (the test fixture plus added singers), in headless Chromium, so it is a representative upgrade check and not proof for every saved state. The unit suite also opens saved data and backups from versions 3, 5 and 6 and an earlier raw snapshot, and checks that reading does not rewrite them, and it opens earlier session files and links (**Inspected:** the test names in `src/storage`; **Executed** in the unit run). I did not check each version from 1 to 7.

**Assessment**

- Updating at the same origin **preserves compatible data**: the live version's data opens, unchanged until the manager's next save, and then moves to the current schema.
- **Established safe handling is intact** for unknown or invalid stored values: a malformed Pick 3 preference falls back to its default; the unit tests cover a saved palette no build knows, a malformed theme in version 6 data, and a section assigned to a missing palette ([theme-storage.test.ts](../src/storage/theme-storage.test.ts)).
- **Rollback hazard (accepted by the owner, and now documented as a rule).** **Redeploying the schema 6 build (the one live today, `d88182c`) after users have saved schema 7 data is not a safe rollback.** Once a manager saves with this build, the record is schema 7, and the schema 6 build refuses it as unsupported. The app then shows its **Recover saved data** screen ("The saved data in this browser could not be read, and it has not been changed"), with **Export raw recovery data**, **Restore JSON backup** and **Reset unreadable data**, and not the dashboard (**Inspected:** [app.tsx](../src/app.tsx)). The data is not deleted, and it opens again when a build that reads schema 7 is served (**Inspected** the version check and that screen; **Executed** for the one case below). **The danger is that screen's own buttons:** Reset replaces the unreadable data with an empty workspace, and Restore replaces it with a backup, each after a confirmation. A second incompatibility was added by the final corrections: **a nickname that keeps its capitalization can make a saved record unreadable by the Phase 7.1 build too.** **Executed** in a scratch copy of `167e4e2`: its reader refuses a record whose alias is username-shaped and mixed-case (`Athena`), and reads lowercase aliases (`athena`) and free-form names (`Soul the Bard`). So rolling back to any earlier commit, not only to schema 6, can hide data. **Do not roll back by redeploying an older commit.**
- **Recovery procedure (decided with the owner: roll forward, never back, and never clear browser storage as a routine fix).**
  1. **Before the deployment, the owner exports a full backup from the live app** (Settings, **Export saved backup**) and keeps the file outside the browser. This is the copy that matters. A backup made by the live schema 6 build restores into this build, because the reader accepts schema versions 1 to 7 (**Executed** for the export and restore in the upgrade check above).
  2. **If a problem appears after the deployment,** stop and decide whether it is a data problem or a display problem. Do not tell managers to clear site data, reset the browser profile, or remove the app's storage. That deletes the only local copy, and a rollback does not need it.
  3. **Fix forward:** make the smallest corrective change on `main`, run the gates, and let the workflow redeploy. The hosted address keeps the managers' stored data throughout, and the corrected build opens it. A visitor may see the previous page for up to ten minutes (below).
  4. **If a manager's browser shows "Recover saved data",** the cause is a build that cannot read the stored data, as in the rollback case. The data is still in the browser and has not been changed. **Tell managers not to choose Reset unreadable data, and not to restore a backup, until a corrected build is serving.** Both replace what is saved. **Export raw recovery data** is safe and keeps a copy. Once a build that reads the data is served again, a refresh opens it.
  5. **If data is truly gone or damaged,** restore the most recent backup with **Restore JSON backup** in the corrected build. It replaces everything saved at that address, so check the confirmation. A backup keeps nicknames in the capitalization they were saved with.
  6. **Device preferences** (tick sound, Pick 3 speed, palette choices kept on the device) are not in a backup and are not affected by a restore.
  The [user guide](user-guide.md#if-an-update-ever-misbehaves) carries the manager-facing version of steps 2 to 5.
- **Browser cache:** a returning visitor can keep the previous page for up to ten minutes ([Phase 4.5](phase-4.5.md#later-deployments)). Nothing is lost when that happens.
- **Backup and session sharing are distinct.** A backup is everything saved (session, directory, templates, catalog, settings). A session link or file is the session only, with no directory, templates or settings, and its recipient reviews it before anything is replaced (**Inspected:** [session-handoff.ts](../src/storage/session-handoff.ts); **Executed**, the link opening in a fresh profile).
- **Manager data is not reachable from the standalone wheel in this code.** The wheel's JavaScript contains no `indexedDB` call (**Executed:** a search of the built wheel chunks), a browser test already asserts it opens no database ([wheel.e2e.ts](../tests/browser/wheel.e2e.ts)), and my check saw no database opened and none of the manager's names on the page. **This is by construction and not by isolation:** the wheel and the manager share one origin, so isolation rests on the wheel's code never importing the storage module. The same origin also means every page under `soulthebard.github.io` shares browser storage (recorded in [Phase 4.5](phase-4.5.md#limits-and-remaining-manual-checks)).
- **Separate origins have separate storage**, so `localhost` and the hosted address do not share data (**Executed:** `localhost` and `127.0.0.1` stood in). [The user guide](user-guide.md#moving-data-you-saved-locally-to-the-hosted-app) has the four-step transfer: export a backup at the old address, restore it at the hosted one, check the confirmation, and keep the old copy until the new one looks right.

## 7. Documentation changes

- **New:** [user-guide.md](user-guide.md), covering what Rhapsode does, opening the hosted app, the queue, singers, Discord announcements, song selection and casting, Spin and Pick 3, session sharing, backup and restore, the storage model and its limits, browser support and reporting a problem. It states that Rhapsode is not an official EPIC, ILIUM or Discord product.
- **Reconciled:** [README.md](../README.md). Its status described Phases 0 to 4.1 and said song wheels were not built, and it gave 810 unit and 87 browser tests. It now points to the user guide, states the freeze and the position of the live deployment, gives the current counts, names the React notice, and links Phases 5 to 8A.
- **New:** this report. **Updated:** the [roadmap](roadmap.md) (Phase 8 status, the freeze, no Phase 7.2), the [handoff](handoff.md) (current status and next assignment) and the [backlog](backlog.md) (a release-verification section that organizes the open checks).
- **Final corrections:** the user guide now explains the default nickname display, the username option, capitalization, and the recovery rules ([If an update ever misbehaves](user-guide.md#if-an-update-ever-misbehaves)). The roadmap, handoff, backlog and README were updated again for the checkpoint, the owner's decisions and the final counts.
- Earlier phase records were not edited, because they describe what was true when written.

## 8. Release verification, organized

The open checks from the [backlog](backlog.md) fall into five groups. Items marked **(Executed 8A)** were done in this phase.

**A. Completed**

- Same-origin upgrade from the live commit, backup export and restore, and cross-origin transfer (**Executed 8A**, section 6).
- Pages-base paths, redirect handling, fragments, icon, manifest and font reachability, in a local stand-in (**Executed 8A**, section 2).
- Build reproducibility on one machine, lockfile consistency, 0 audited vulnerabilities, no third-party request (**Executed 8A**).
- Manager data absent from the standalone wheel's code and page (**Executed 8A**).
- Lint, type-check, both builds, and the 1,200 unit tests (all pass with 4 workers; with the default workers one load-sensitive test times out, as it also does on the unmodified checkpoint) (**Executed 8A**, [section 5](#5-production-build)).
- The full browser suite on the final tree: 192 of 192 passed in one run. The earlier 8A run gave 188 of 189, the one failure being an intermittent real-time tick-timing test that also fails on the commit before Phase 7.1 (**Executed 8A**, [evidence record](#evidence-record)).
- Publication safety of the unpushed evidence, and the notices for everything that ships (**Executed 8A**, sections 3 and 4).
- A real-Chromium run of the wheel's sound timing, the targeted turn-reset and active-audio checks (Phase 7.1).

**B. Waiting for the hosted deployment (needs a push, so the owner's authorization)**

- `/wheel/` and a selection link open on the live site, from outside the manager's own setup. **Gates GiraWheel retirement.**
- The manifest, favicons and notices resolve on the live site, and the favicon shows in real tabs.
- A session link made on the live site opens in a second browser profile.
- The first workflow run passes on Node 22 with the seven new commits.
- Upgrade on the live origin: the owner's saved data (or a test profile with the previous build's data) opens after the deploy, with a backup taken first.
- The real clipboard on HTTPS: Copy, Advance & Copy and the selection link.

**C. Needs the owner or hardware and software not available here**

- **Firefox and Safari**, including audio, native fullscreen, the `@property` colour fade, the SVG favicon and the clipboard. Only Chromium was driven.
- **A physical phone or tablet**: touch scrolling over drag grips, tap targets, the wheel and Pick 3 by touch. Touch was only emulated.
- **A screen reader** walk of the queue, the casting dialog, the wheel, the palette library and the appearance controls.
- **A headed browser's native fullscreen and its own Escape**, including a quick double press.
- **Discord itself**: how a pasted announcement, ID mention, cast and session link render, click and notify, in the clients the managers use ([feasibility record](discord-feasibility.md)).
- **Real favicon tabs and device icon masks**: the apple-touch icon and Android masks.
- **Speakers**: the timer tone, the tick sound and the Pick 3 impact on a real device, and in other browsers.
- **Real drag and drop with a mouse**, and the system file picker for backups and session files.
- **The background-tab timer** run before and after the deadline.
- **A large session** near 500 singers.

**D. Genuine release blockers: none found.** Nothing in the audit or the local checks stops a release. Any item in B that fails on the live site would become a blocker, and the live checklist says which ones gate what.

**E. Non-blocking, documented limitations**

- Only Chromium on Windows has been exercised. The user guide says so.
- No WCAG conformance is claimed, and none is established.
- The combined 300% text and 400% zoom case overflows sideways by up to 237 px ([backlog](backlog.md#phase-6-wheel-checks)).
- Intermittent test findings stay open, **accepted by the owner as documented and non-blocking**: the `wheel-ticks.e2e.ts` sparse-wheel timing test, which predates Phase 7.1 and fails under parallel load; the `wheel.test.ts` pointer test, which times out under parallel load and now does so on this machine in every default full run, including on the unmodified checkpoint; and three that were never reproduced: the `palettes.e2e.ts` header-toggle failure (output not kept), the real-time Pick 3 sound timing under load and the `clear-queue.e2e.ts` one-off ([backlog](backlog.md#phase-61-clear-queue-checks)). **No assertion was weakened, no failure suppressed, and no contention cause is claimed as proven.**
- The song catalog has not been checked against an authoritative source.
- The Discord export still points at the owner's GiraWheel link, supplied in the owner's saved template. It is not in the source.
- No Content-Security-Policy, because Pages cannot set headers.
- The browser tests are not in the workflow, because they need a downloaded browser.

## 9. Recommended deployment procedure (Phase 8B, needs authorization)

1. **Owner decisions first** ([section 11](#11-decisions-and-what-remains-open)): the points still open there.
2. **The owner exports a full backup** from the live app (**Settings**, **Export saved backup**) and keeps the file outside the browser, because the first save after the deploy moves the data to schema 7 and an old build cannot read that. This is the owner's step, and it is a precondition for the push.
3. The 8A changes are **already committed locally** as `chore: prepare initial public release` ([section 13](#13-final-corrections-and-the-local-checkpoint)), with the repository identity and no AI attribution.
4. If anything changes after that commit, re-run lint, type-check, the unit tests, both builds and the browser suite on the final tree. Have nothing else on port 4400.
5. **Push `main`** (the six Phase 6 to 7.1 commits and the 8A commit), on the owner's authorization. The workflow lints, type-checks, runs the unit tests on Node 22, builds with the base path and deploys. If it fails, nothing is deployed and the live site stays as it is. Watch the Actions run; do not re-run blindly. The workflow runs the unit tests, and the `wheel.test.ts` timeout above could fail it on a slow runner, in which case the deployment is blocked and the live site is untouched. Decide then how to respond, and do not loosen the test as a reflex.
6. When the deployment shows complete, work through the [live checklist](#10-recommended-live-verification-checklist). **If a gating item fails, fix forward** under the recovery procedure in [section 6](#6-persistence-upgrade-safety-and-recovery). Do not redeploy an older commit, and do not tell managers to clear browser storage.
7. **Keep GiraWheel.** Its retirement is not a prerequisite for the initial deployment. Retire it only after the live standalone route and a selection link are verified, with a separate authorization.
8. Release notes: say that data is local to a browser profile and one address, point at the backup steps in the user guide, name the verified browser, and say what was not verified. Tagging a release and the repository's description and topics are separate owner decisions. This report does not create a release.

## 10. Recommended live verification checklist

Run each on `https://soulthebard.github.io/Rhapsode/` after the deployment completes, in a browser profile that has never opened it, then repeat the first two in the owner's usual profile. **Do not use real singer data in a shared recording or screenshot.**

| # | Check | Gates |
| --- | --- | --- |
| 1 | `/` loads, the title is Rhapsode, the favicon and manifest load, and the console is clean. A hard reload and a refresh both work | Release |
| 2 | The owner's profile opens with its data intact (after a backup), and the first change saves | Release |
| 3 | `/wheel/` loads with 40 songs, **Spin** and **Pick 3** work, and a refresh keeps the page. Open it while the manager holds a saved session: none of the session appears | Release; **GiraWheel retirement** |
| 4 | In the manager, filter the wheel, **Copy link**, and open the copied selection link in another profile. It must read `…/Rhapsode/wheel/#sel=…` and open with exactly those songs | **GiraWheel retirement** |
| 5 | `…/Rhapsode/wheel` without the slash reaches the wheel and keeps `#sel=` | Release |
| 6 | **Share session**, copy the link, and open it in a second profile. Review, import, and the fragment disappears from the address | Release |
| 7 | **Copy** and **Advance & Copy** write the previewed text to the real clipboard, and paste it into a private Discord channel | Release (Discord part: owner) |
| 8 | **Export saved backup**, then restore it in a second profile | Release |
| 9 | `/licenses/THIRD-PARTY-NOTICES.txt` and both font licences open, and Settings, About links all three | Release |
| 10 | The Pick 3 sound and the timer tone are audible, and the wheel's Escape and fullscreen behave, in a headed browser | Non-blocking |
| 11 | Firefox, Safari and a phone open the manager and the wheel | Non-blocking, record results |
| 12 | The Actions run is green and the deployed bundle hash matches `npm run build -- --base=/Rhapsode/` locally | Release |

## 11. Decisions, and what remains open

**Decided by the owner** (the final-corrections instruction, 2026-12-02):

| # | Decision | Effect |
| --- | --- | --- |
| 1 | Leave the five public `Co-Authored-By: Claude` trailers (`fac1d40`, `9d3d2d1`, `e747031`, `e6e19e4`, `4e66df0`) | No history rewrite. New commits omit AI attribution |
| 2 | Keep the evidence files in the unpushed commits | Publication safety is established in [section 3](#3-publication-audit). About 53 MB enters public history permanently when pushed |
| 5 | Keep the bundled EPIC song-title catalog, and do not imply official affiliation | Disclaimer stays in the README, user guide and notices |
| 6 | A discreet Settings link to the third-party notices | Done ([section 13](#13-final-corrections-and-the-local-checkpoint)) |
| 7 | Move the review ZIP outside the repository, keeping the owner's copy | Done, to a `Rhapsode-review` folder beside the repository ([section 1](#1-repository-and-remote-status)) |
| 4 | GiraWheel's retirement is not a prerequisite for the initial deployment | The formal release does not wait for the switch. GiraWheel stays until the live `/wheel/` and a selection link are verified and its retirement is separately authorized. Phase 8's own acceptance criterion ("the release does not depend on GiraWheel") is consistent with this |
| — | Schema 6 to 7 upgrade accepted; no rollback to an older build; recovery rolls forward; no routine browser-storage clearing; the owner exports a full backup before deployment | Recorded in [section 6](#6-persistence-upgrade-safety-and-recovery) and the user guide |
| — | The intermittent wheel-tick timing failure is accepted as documented and non-blocking | Recorded in [section 5](#5-production-build) and the backlog, with no claim about its cause |

**Still open, because the instruction does not resolve them:**

1. **Author email in public commit metadata (old decision 3).** It is already public in 20 commits and is the account's public profile address (**Reported**). The owner can set a `users.noreply.github.com` address for new commits. Existing commits cannot change without a rewrite, which is not authorized. Recommended: no action, unless the owner wants new commits to use the noreply address.
2. **Release naming and tagging (old decision 8).** The release stays "early preview" until the owner says otherwise. Version `0.1.0` and `"private": true` are unchanged. A tag, a GitHub Release, repository topics and a description were not done, and the repository's visibility was not touched. Needed at Phase 8B.
3. **Whether "nickname" means what I implemented.** The instruction says nicknames should show by default. I took "nickname" to be the alias list: the Add singer **Nickname** field (which becomes the singer's first alias and, on creation, the name shown) and the aliases in the Edit dialog. The older single-value `nickname` field in the Directory is a note that was never shown on the queue, and is unchanged. **Confirm this reading.** If the owner meant the older field, the display rule and the user guide need changing.
4. **Singers who already have aliases keep showing their username.** I preserved every saved display preference and did not guess, as instructed. A singer saved before this change whose aliases were never chosen as the shown name looks the same as one who chose the username on purpose, so nothing was converted. Result: the default applies to singers added from now on, and to a singer's first nickname entered in the Edit dialog. If the owner wants existing singers switched, that is a deliberate one-time action for the owner to authorize, with an undo.
5. **The V2 prototype's embedded result cue (new, [section 4](#4-licence-and-asset-provenance)).** It is byte-identical to this project's own rendered cue. Whether to record that in the prototype's README, and whether to publish the prototype later, are the owner's decisions. Nothing about it changed.
6. **The `wheel.test.ts` timeout could block a deployment.** The workflow runs the unit tests on a hosted runner, and this test timed out in 4 of 4 default full runs on this machine today, including on the unmodified checkpoint (**Assumed** that a hosted runner could behave similarly; not run). A failure there stops the deploy and leaves the live site as it is. The owner decides how to respond if it happens (rerun once, or a test change under a separate authorization). I did not weaken it.
7. **Phase 8B itself.** Pushing, the deployment, the live checklist and any tag or release need the owner's explicit authorization.

## 12. Changes made in 8A

Committed locally as `chore: prepare initial public release`, in addition to the first report's changes:

- **First report:** [public/licenses/THIRD-PARTY-NOTICES.txt](../public/licenses/THIRD-PARTY-NOTICES.txt); `*.zip` in [.gitignore](../.gitignore); [docs/user-guide.md](user-guide.md) and this report; edits to [README.md](../README.md), [roadmap.md](roadmap.md), [handoff.md](handoff.md) and [backlog.md](backlog.md).
- **Final corrections, source:** [identity.ts](../src/domain/identity.ts), [directory.ts](../src/domain/directory.ts), [queue.ts](../src/domain/queue.ts), [singer-surfaces.tsx](../src/singer-surfaces.tsx) and [settings-screen.tsx](../src/settings-screen.tsx) ([section 13](#13-final-corrections-and-the-local-checkpoint)).
- **Final corrections, tests:** two new unit files ([nickname-display.test.ts](../src/domain/nickname-display.test.ts), [nickname-persistence.test.ts](../src/storage/nickname-persistence.test.ts)), updated expectations in `nickname.test.ts` and `clear-queue.test.ts`, one corrected locator and two new scenarios in `add-singer-nickname.e2e.ts`, and one new scenario in `branding.e2e.ts`.
- No dependency, workflow, schema version, build configuration or approved design decision changed. GiraWheel, the V2 prototype and the Pick 3 reference are untouched.

## 13. Final corrections and the local checkpoint

### 13.1 Nicknames show by default

**What changed.** A singer added with a nickname now has it saved as their alias **and as the name shown**, so the queue shows the nickname with the `@username` in small type beside it ([queue.ts](../src/domain/queue.ts), `prepareAdd`). With no nickname the queue shows the username. In the Edit singer dialog, the first nickname or alias added to a singer who has none becomes the shown name unless the manager picks **Show the username** ([singer-surfaces.tsx](../src/singer-surfaces.tsx), `EditSingerDialog`). The option to show the actual username is unchanged.

**Why this shape, and what was not changed.** There is no global "display preference" in the data. Each singer has an optional `displayAlias` (already in schema 6 and 7, and required to be one of that singer's aliases). A missing `displayAlias` means "show the username", and history cannot say whether that was a choice or never-chosen. So I changed **how new data is created**, not how old data is read, and **no schema changed**. Saved display choices are untouched. Directory edits do not default the shown name, because Directory aliases are often legacy handles. **Discord announcements and identity are unchanged:** Now Playing and Next in Line still use the ID mention or `@username`, and a Discord ID stays authoritative (**Executed:** the announcement tests, below).

### 13.2 Nicknames and aliases keep their capitalization

**What changed.** `normalizeAlias` ([identity.ts](../src/domain/identity.ts)) used to lower-case a username-shaped alias, so `Robert_H` was saved as `robert_h`. It now keeps the typed capitalization (trimmed, NFC, collapsed spaces, same forbidden characters). **Comparison is separate and unchanged:** `identityKey` lower-cases for matching, so search and autocomplete, duplicate detection, alias conflicts and identity resolution all ignore capitalization. In [directory.ts](../src/domain/directory.ts) the alias list is de-duplicated by that key, and the shown alias is found by it, so a capitalization-only edit (`athena` to `Athena`) is allowed and does not conflict with itself, while `Athena` and `athena` still cannot both exist. **Real Discord usernames and IDs are still normalized** (`normalizeUsername` lower-cases and validates). Capitalization lost by an earlier build is **not** reconstructed: an alias saved as `athena` stays `athena`.

**Compatibility, Executed.** The saved-data validator is unchanged and accepts both forms. A backup and an IndexedDB round trip preserve capitalization, and a record written by the earlier build still opens unchanged ([nickname-persistence.test.ts](../src/storage/nickname-persistence.test.ts)). The one new incompatibility runs the other way: the **previous build's reader refuses a record containing a mixed-case username-shaped alias**, which is why rollback is not safe ([section 6](#6-persistence-upgrade-safety-and-recovery)).

### 13.3 Regression coverage added

| Requirement | Where it is covered |
| --- | --- |
| Nicknames show by default, with the username as the fallback; saved display preferences preserved; first nickname in the Edit dialog | [nickname-display.test.ts](../src/domain/nickname-display.test.ts) (19 tests, domain) and the new `add-singer-nickname.e2e.ts` scenario (browser, through the real Add and Edit dialogs, including the username option) |
| Capitalization preserved through creation, editing, persistence, backup, import and export; capitalization-only edits; case-insensitive matching and conflict detection | the same file, [nickname-persistence.test.ts](../src/storage/nickname-persistence.test.ts) (4 tests: backup round trip, IndexedDB round trip, an earlier record, and refusals) and the second new browser scenario (autocomplete by another capitalization, a capitalization-only edit) |
| Discord announcement unchanged | [nickname.test.ts](../src/domain/nickname.test.ts) (existing), the domain file above, and the browser scenario (the announcement's first line and the absence of the nickname) |
| Settings links the licenses and notices, and the files are served | a new scenario in `branding.e2e.ts` |

Existing tests that encoded the old lower-casing (`nickname.test.ts`, `clear-queue.test.ts`) were updated, because the behavior changed on purpose. One earlier browser locator that assumed the old accessible name (`Actions for soul_the_bard`) was corrected to match the new name. **No test was removed or weakened.**

### 13.4 The checkpoint

- **Commit:** `chore: prepare initial public release`, local only, identity `soulthebard`, no AI attribution or co-author trailer. Its hash, the working-tree state and the message check are in the final report to the owner and in the handoff.
- **Not done, by instruction:** push, deployment, repository visibility change, history rewrite, release, tag, and GiraWheel's retirement. Phase 7.2 and the other deferred features stay outside the release.
- **Awaiting:** the owner's explicit **Phase 8B** authorization.

## Evidence record

| What | Evidence |
| --- | --- |
| Git status, remotes, divergence, history scans, AI-trailer search, unpushed-range size | **Executed** (`git`) |
| Visibility, Pages, environment, permissions, runs, deployments, security features | **Executed** (read-only `gh api` calls) |
| Live status of five public URLs | **Executed** (read-only GET) |
| Tree, history and binary scans | **Executed** (`git grep`, `git log -G`, byte search) |
| Build twice and compare; built-HTML path scan | **Executed** |
| Upgrade and Pages-style checks | **Executed** (scratch Playwright script, 31 of 31, headless Chromium) against a local stand-in, not GitHub Pages |
| Lint, type-check, both builds, unit tests (final tree) | **Executed**, after the last source change: lint and type-check clean; default and Pages-base builds succeed; unit tests 1,199 passed and 1 skipped with 4 workers. With default workers, `wheel.test.ts` timed out in 4 of 4 runs here, and on the unmodified checkpoint `167e4e2` (scratch copy from `git archive`) in 2 of 2 runs. Alone it passes in 2.2 s |
| Browser suite | **Executed.** The first 8A run, before the final corrections: 188 passed and 1 failed (3.0 minutes, default workers). The failure was the `wheel-ticks.e2e.ts` sparse-wheel test: 90th-percentile deviation 38.0 ms against its 30 ms bound (the median bound of 10 ms held). Reruns then: the `wheel-ticks` file alone, default workers, 1 of 3 runs failed on the same test; one worker, 10 repeats of that test: 10 passed; the same file on the pre-7.1 commit `d5e9861` (a scratch copy from `git archive`), default workers, 2 of 5 runs failed. `wheel-ticks.e2e.ts` is unchanged since before Phase 7.1. **The final tree, one full run: 192 passed, 0 failed** (5.1 minutes, default workers). **Established:** the failure predates Phase 7.1, so it is not a Phase 7.1 or final-corrections regression. **Not established:** its cause, and whether its frequency has changed. Contention under parallel load is a hypothesis that fits the pattern, not a proven cause. The tests are not weakened and no failure is suppressed. The owner accepted this as documented and non-blocking. The first run's failure output was kept only until the next run, so the numbers above are what was kept |
| Nickname behavior and compatibility | **Executed:** 19 domain tests and 4 storage tests (backup and IndexedDB round trips, an earlier record, refusals), plus three browser scenarios. **Executed:** a scratch copy of `167e4e2` refuses a mixed-case username-shaped alias and reads lowercase and free-form ones |
| Evidence audit | **Executed:** scans of 144 text files and 394 binary files, contact sheets of all 360 PNGs and frames of all 9 recordings (looked at), a hash comparison of the prototype cue with the tracked audio (in memory, nothing written), and a frequency analysis of the cue. Scripts were in the session scratch folder, outside the repository. **Assumed:** names in unreadable thumbnails; that the cue is a copy of the project's own render (sample-for-sample re-render not done) |
| Notices | **Executed:** a source-map build listing every package in the bundles, hashes of the license files against the installed packages, the shipped file list, and a served-file check in the browser scenario |
| ZIP move | **Executed:** copy, hash match, then removal of the repository copy |
| Schema and rollback behavior, wheel isolation by construction | **Inspected** (source), with the built-chunk search **Executed** |
| Live-site behavior of the new build, Firefox, Safari, devices, screen reader, Discord, speakers | **Not run** |
