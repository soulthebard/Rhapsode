# Development guide

How to run, check, build, deploy and document Rhapsode. [AGENTS.md](../AGENTS.md) is the canonical instruction file for conventions, and [docs/README.md](README.md) indexes the rest.

## Run it

Use Node.js 22.12 or newer and npm 10 or newer.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite.

## Checks

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

For changes to app behavior or its screens, also run the [browser regression tests](../tests/browser/README.md). Download their browser once, then run them:

```sh
npx playwright install --only-shell chromium
npm run test:browser
```

The production build is written to `dist/`. Use `npm run preview` to serve it locally. To build as the hosted site does, run `npm run build -- --base=/Rhapsode/`.

As of the last full run (2026-12-03) the Vitest suite had 1,281 tests across 55 files, with one more skipped: a size report that only runs under `npm run bench:links`. The browser suite had 255 tests. These counts go stale, so treat them as a dated reading, not a contract.

Several real-time tests are load-sensitive or machine-sensitive and can fail on a busy machine. They are not claimed to be resolved. The [Phase 8A report](phase-8a.md#evidence-record) and the [backlog](backlog.md) record them, and the hosted workflow runs the unit tests with `--maxWorkers=4` for that reason.

`npm run bench:links` reproduces the [session link size measurements](session-link-research.md). Fonts are bundled locally, and their licenses are in [public/licenses](../public/licenses).

## Deployment

Pushing to `main` runs [a workflow](../.github/workflows/pages.yml) that lints, type-checks, tests, builds with the `/Rhapsode/` base path, and publishes to GitHub Pages. It can also be run by hand from the Actions tab. Pages must be enabled with GitHub Actions as its source. Local development and `npm run build` keep the root path. See the [Phase 4.5 record](phase-4.5.md) and the [Phase 8A report](phase-8a.md) for what was verified and what was not.

## The pictures in the README

The banner, the screenshots and the two social cards are made by one script from the application itself, so a change to the interface is one command and not a session of hand captures:

```sh
npm run readme-media
```

It builds this checkout, serves it on a local port (4320, or `RHAPSODE_MEDIA_PORT`), restores the fictional workspace in [scripts/readme-media/demo-workspace.json](../scripts/readme-media/demo-workspace.json) through Settings the way a manager would, and drives each state. It writes:

| Output | Used for |
| --- | --- |
| `docs/readme/banner-dark.png`, `banner-light.png` | The README banner, chosen by `prefers-color-scheme` |
| `docs/readme/dashboard-dark.png`, `dashboard-light.png` | The dashboard hero |
| `docs/readme/announcement.png`, `group-cast.png`, `pick-3.png` | The closer look |
| `docs/readme/wheel-dark.png`, `wheel-light.png` | The public wheel |
| `docs/readme/themes.png` | Adaptive Subtle, Adaptive Immersive and Neutral Light, side by side |
| `public/social/rhapsode-manager.png`, `rhapsode-wheel.png` | The pages' Open Graph images, and the GitHub social preview |

Notes for anyone changing it:

- **No new dependency.** It uses the Chromium that Playwright installs for the browser tests and Vite's JavaScript API.
- **Fictional data only.** Every singer is in the demonstration workspace, and nothing is read from or written to a real browser profile. Check each new picture at full size before committing it.
- **Randomness.** The only change made to the page is a seeded stand-in for `crypto.getRandomValues` in the capture browser, so the wheel draws the same songs on every run. The application's own code is untouched. Change `SEED` in the script to get a different draw.
- **Budget.** The script prints each file's size and fails when the README pictures pass 3 MB. Each should stay under 400 KB.
- **Wheel size.** The public wheel hides song titles when its disc is narrower than about 443 px, so the wheel captures use a 1280 × 800 window. A smaller window gives an untitled wheel, which is a [known observation](backlog.md), not a capture problem.
- **Banner and cards.** They are drawn from the canonical lyre path in `src/ui/icons.tsx` and the bundled Marcellus and IBM Plex Sans files, in Laurel. They are raster because an SVG in an `<img>` does not get the page's fonts.
- **Announcement wording.** The announcement picture shows the default template's wording as the application writes it.

## Page metadata

Both pages carry a description, a canonical link and Open Graph tags in their `<head>`, and the social cards are served from `public/social/` at `https://soulthebard.github.io/Rhapsode/social/`. The image addresses are absolute because link-preview services do not resolve relative ones. A link preview is cached by the service that built it, a selection link's `#sel=` fragment is never seen by a crawler, and the owner reported on 2026-12-03 that both pages' Discord embeds were verified, without recording the client, so nothing here promises how a particular client shows them.
