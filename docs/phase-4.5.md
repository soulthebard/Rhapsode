# Phase 4.5: early preview deployment

**Status:** deployed and verified on 2026-12-01, as described below. This is an **early preview, not version 1.0**. No release, tag, or custom domain was created. The official release remains [Phase 8](roadmap.md#phase-8--release-verification-and-official-deployment).

| | |
| --- | --- |
| Public repository | <https://github.com/soulthebard/Rhapsode> |
| Live application | <https://soulthebard.github.io/Rhapsode/> |
| Hosting | GitHub Pages, deployed by GitHub Actions from `main` |
| License | [0BSD](../LICENSE), Copyright (c) 2026 soulthebard |
| Checkpoint before publication | `a7efa55` |
| Deployment commit | `b9eff47`, `chore: add 0BSD license and GitHub Pages early preview deployment (Phase 4.5)` |
| First deployment | workflow run 46735793638, build and deploy both succeeded |

The deployment configuration was Repository `Rhapsode`, owner `soulthebard`, public, branch `main`, no custom domain, and no backend.

## What the preview contains

The whole app as of Phase 4.1:

- the queue dashboard with Now Playing, Next in line, the waiting list, and Holding
- single and bulk singer entry, and the singer directory
- Discord Markdown announcements with an exact preview, Copy, Advance, and Advance & Copy, and saved templates
- the Discord announcement importer, as a template, a queue, or both
- the readiness timer
- session handoffs by link and file
- JSON backup and restore, local persistence, and themes

It does **not** have the song catalog, performance modes or casting (Phase 5), the Rhapsode song wheels (Phase 6), the final visual identity work (Phase 7), or release verification (Phase 8). The external song wheel link is an optional saved address, set in the template editor. None is set by default, and the announcement omits the link until one is saved.

## Pre-publication audit

Done before anything was published. The whole history was nine commits, all by one author, and 126 tracked files.

| Check | How | Result |
| --- | --- | --- |
| Credentials and tokens | **Executed:** a pattern scan of every commit's full diff for tokens, keys, private-key blocks, bearer strings, and Discord token shapes | None. The one hit was `url.password = ""`, which clears credentials from a link. |
| Risky files | **Executed:** a listing of every path ever committed, and of tracked files, for environment files, keys, logs, archives, images, backups, local settings, `dist/`, and `node_modules/` | None. The one backup is the fictional test fixture. |
| Singer information | **Executed:** a scan for 17 to 20 digit numbers, and **Inspected:** the fixtures | Every ID is an obvious placeholder, such as `100000000000000101` or `123456789012345678`. Every username is invented. |
| Personal paths and machine configuration | **Executed:** a search of current files and all history | One personal folder path, in this repository's Phase 4.1 record, naming the owner's local folder for review screenshots. It was generalized in the current file. History still holds it, in one commit, and was not rewritten. It names a local folder, and nothing more private. |
| Contact details | **Executed** | The author's email is in every commit. The GitHub account already shows it as its public profile email, so publishing adds no new disclosure. The only other address is the font licensor's own copyright line, in a license file that must stay. |
| Third-party notices | **Inspected** | The two font license files are intended, and are kept. |
| License | | None existed. The owner chose 0BSD, so no decision was left open. |

Nothing consequential was found, so publication went ahead.

## License

0BSD, with the standard text and `Copyright (c) 2026 soulthebard`, in [LICENSE](../LICENSE). `package.json` and its lockfile say `0BSD`, and now also carry the repository and homepage addresses. The version is still `0.1.0`, and the package is still private, so it cannot be published to npm by accident. GitHub detects the license as 0BSD.

The README states that the license covers only the original work here and grants no right to EPIC, ILIUM, or any other third-party property. It also states that the bundled fonts keep their SIL Open Font License notices in [public/licenses](../public/licenses), and that dependencies keep their own licenses.

## Deployment

[.github/workflows/pages.yml](../.github/workflows/pages.yml) runs on every push to `main` and on demand. It has two jobs:

1. **Build.** Node 22 (the supported minimum), `npm ci`, lint, strict type-check, the Vitest suite, then `npm run build -- --base=/Rhapsode/`, and it uploads `dist`.
2. **Deploy.** Publishes that artifact to the `github-pages` environment.

A failed check stops the deployment. The browser tests are not in the workflow, because they need a downloaded browser. They run locally.

**Base path.** The site is served from `/Rhapsode/`, and only the deployment build sets it, with the `--base` flag. Local development and `npm run build` keep the root path, so nothing changed for them. No configuration file was added. A rehearsal of the same build under the subpath is described below. The code needed no change, because session links are built from the page's own address, the license links in Settings are relative, and the link-clearing code keeps the path.

**To redeploy,** push to `main`, or run the workflow from the repository's Actions tab. **To set up another copy,** enable Pages with the source set to GitHub Actions (Settings, then Pages), or run `gh api -X POST repos/<owner>/<repo>/pages -f build_type=workflow`. If the repository is renamed, change `--base` in the workflow to match. The first run needs Pages enabled before it, or its deploy job fails.

The first workflow run passed on Linux with Node 22, which also shows that the suite does not depend on the local Node 26 and Windows setup.

## Verification

The check was run against the **live address**, after the workflow finished, with a throwaway script that is not in the repository. It uses the repository's own Playwright and drives Playwright's headless Chromium, with no framework added.

**Actual and simulated.** Everything below ran in a real browser against the real site, over HTTPS, with fictional data. The clipboard was the browser's own clipboard, which was granted permission and read back. It is not the stand-in the repository's browser tests use, but it is also not the operating system clipboard of a person's machine. Downloads were captured by Playwright, and files were handed to the file input without the system picker. The "second browser profile" is a separate browser context in the same Chromium, with its own storage, not another computer.

| # | Check | Result |
| --- | --- | --- |
| 1 | The page returns 200, is titled Rhapsode, and renders the app | Passed |
| 2 | Every request went to `soulthebard.github.io` and succeeded. The bundled IBM Plex Sans and Marcellus fonts were requested under the app path and loaded | Passed |
| 3 | Both font license files are published, and the Settings links reach them | Passed |
| 4 | Add several singers, advance, and hold | Passed |
| 5 | The queue and Holding order survive a reload | Passed |
| 6 | The announcement preview is generated, and Copy writes exactly that text to the browser clipboard. Chromium on Windows changes line breaks to CRLF there, so that one difference was allowed for | Passed |
| 7 | The Discord announcement importer replaced a populated session in Both mode after the confirmation, kept it after a reload, and rendered the imported template | Passed |
| 8 | A backup is exported, and is version 4 | Passed |
| 9 | That backup restores into a new browser profile with the same queue | Passed |
| 10 | The older version 3 test backup restores and migrates | Passed |
| 11 | Share session makes a link on the deployed address, with the `/Rhapsode/` path | Passed |
| 12 | That link opened in a new browser profile shows the review, imports the session, and clears itself from the address | Passed |
| 13 | The session file downloads | Passed |
| 14 | Seven responses, all from the one origin. No console error or warning, page error, or failed request | Passed |

Also:

- **The bundle.** The deployed JavaScript was fetched and searched. It has no Discord address, token, secret, or authorization header, and it uses none of XMLHttpRequest, `sendBeacon`, WebSocket, or EventSource. Its one `fetch` is Vite's own module preload helper, which fetches the page's own preload links. Its only URLs are XML namespaces and a React error-documentation string. This meets the roadmap's criterion that the bundle has no secrets and makes no Discord request.
- **Same build.** The deployed bundle has the same hashed file name as the bundle built locally with the same base, so what runs is what was tested.
- **Rehearsal.** The same script passed 14 of 14 against a local build served under `/Rhapsode/` before anything was published. Its early runs failed only because of mistakes in the script itself, which were fixed, and none because of the app.
- **Suite before publication.** Lint, type-check, 446 Vitest tests, the build at both base paths, and the 19 browser tests all passed.
- **Repository.** It is visible anonymously, and has no release or tag.

## Limits and remaining manual checks

- **Discord.** Nothing was tested in Discord. How a copied announcement and its `@username` text behave in the composer is **not verified**, and the manual matrix in [discord-feasibility.md](discord-feasibility.md) is still open. At the time of this record, plain usernames were the default and ID markup was experimental. That changed afterward: see the [manual test record](discord-feasibility.md#manual-test-result-and-the-mention-rule-2026-12-01).
- **One browser engine.** Only Chromium ran, on Windows. Firefox, Safari, mobile browsers, and other operating systems were not tried. The first workflow run was the only Linux execution, and it ran the unit tests and the build, not the browser.
- **Real clipboard.** The system clipboard of an actual desktop session, and pasting into Discord, were not tried.
- **Two real people.** A link was opened in a second profile on the same computer, not on another computer or by another manager.
- **Storage.** Browser storage is per origin, and every site published under `soulthebard.github.io` shares that origin. Rhapsode's data is in a database named `rhapsode`, and other sites on the same origin could read it. Keep other projects off this origin, or move to a custom domain, if that matters.
- **Accessibility and release.** The [Phase 4 and Phase 4.1 limits](phase-4.1.md#what-is-not-shown) stand. This is not a WCAG conformance claim. The [backlog](backlog.md) and the [Phase 8](roadmap.md#phase-8--release-verification-and-official-deployment) checks stay open, including the background-tab timer run, speaker check, and cross-browser checks.
- **Not done.** No 1.0 release, tag, custom domain, analytics, or monitoring.

## Moving data from localhost

Saved data belongs to one browser profile and one site address. What a manager saved while running `npm run dev` at `localhost` is **not** visible at the live address, and the reverse is also true. To move it:

1. At the old address, open **Settings** and choose **Export saved backup**. The backup is a JSON file with the session, the singer directory, the templates, and the settings.
2. At <https://soulthebard.github.io/Rhapsode/>, open **Settings**, choose **Restore JSON backup**, and pick that file. Check what the confirmation says, then choose **Replace saved data**. It **replaces everything saved at the live address**, so use it on a fresh start or after a backup there.
3. Keep the old data and the backup file until the live copy looks right.

A backup contains Discord usernames, IDs, and nicknames, so treat the file as private, and do not post it. Backups from earlier phases restore and migrate to the current version, which was checked on the live site. Backups made by this version cannot be restored by a build from before Phase 4.1. A session file or link moves only the session, so it is not a way to move the directory or the templates.

The preview is for trying the app and for giving feedback. It is early, so keep a backup of anything that matters, and expect changes before 1.0.

## Later deployments

Later pushes to `main` deploy the same way. On 2026-12-01 the mention rule and the empty Holding section were deployed in `128c677`, with a snapshot version 5 that drops the mention format. The [upgrade check](phase-3.md#upgrade-check-a-saved-version-4-profile-opened-by-version-5) and the live checks that followed it are recorded there, together with one thing that applies to every deployment: a browser can keep the previous page for 10 minutes, so a returning visitor may briefly run the old build, and nothing is lost when it does.
