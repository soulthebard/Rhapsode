# Phase 8E: Public presentation and documentation (plan)

**Status (2026-12-03): accepted by the owner, pushed to `main` (`680556e`) and deployed to GitHub Pages, with the repository description, website and topics applied. Phase 8E is closed, and version 0.1.0 (Public Preview) is tagged and published as a pre-release from the release-documentation commit ([§19](#19-v010-release-procedure)). The owner later reported the social preview image uploaded and the Discord embeds and profile link verified ([§18](#18-publication-and-hosted-verification-2026-12-03)). The optional origin section remains unwritten.** The plan in §0 to §13 is kept as it was reviewed. [§14](#14-implementation-record-2026-12-03) records what was built, [§15](#15-remote-repository-metadata-checklist) is the remote metadata checklist for separate authorization, [§16](#16-verification-report) is the verification report, and [§17](#17-final-acceptance-and-contact-information-2026-12-03) records the owner's final decisions and the About & support addition, [§18](#18-publication-and-hosted-verification-2026-12-03) records the publication and what was seen on the public site, and [§19](#19-v010-release-procedure) is the release procedure the owner approved. The release notes are drafted in [release-notes-v0.1.0.md](release-notes-v0.1.0.md) and are not published.

Evidence labels follow [AGENTS.md](../AGENTS.md#evidence): **Executed**, **Inspected**, **Reported**, **Assumed**.

## 0. Owner decisions recorded (2026-12-03)

Preliminary decisions, which the rest of this record reflects:

- **Banner:** concept A, a restrained lockup-only banner, is provisionally preferred. The final choice waits for a visual comparison of all three concepts in the review package.
- **Identity:** keep the canonical lyre, Marcellus, IBM Plex Sans, the Laurel and Graphite foundations, and light and dark GitHub variants.
- **Voice:** neutral and straightforward. A brief first-person origin passage is welcome further down the README, with wording proposed for review. No invented motives, experiences or quotes; no corporate "we"; no generic marketing.
- **Introduction direction:** *Rhapsode is a local-first singing queue manager for Discord voice channels. It keeps track of singers, prepares queue announcements, helps assign roles for group performances, and includes a song wheel. Originally built for the EPIC/ILIUM singing community, it can be used for other karaoke and singing sessions. Rhapsode runs in your browser and does not connect to or automate Discord.* A direction, not mandatory wording.
- **Structure:** light and dark banners; real screenshots on fictional data; one strong dashboard hero; a restrained gallery; a detailed documentation index in `docs/README.md`; development and verification detail in `docs/development.md`; about 3 MB of images; a reproducible capture script with no new dependency; existing documents and disclaimers preserved.
- **Animation:** desirable, not required. No dependency solely for encoding. A separately produced, optimized animation or release-page video can be considered in a later pass.
- **Metadata:** page descriptions and Open Graph tags are approved in principle as a narrow exception to presentation-only work. Exact tags and absolute production URLs are prepared in [§8](#8-repository-metadata). Discord link previews are not to be claimed until verified. Repository description, topics, website and social preview still need final owner approval.
- **Mobile wheel labels:** the field observation in [§9](#9-deferred-field-observation-the-standalone-wheel-on-a-physical-phone) is deferred to **Phase 9**.
- **Badges, emoji and centered banners** are not banned. The goal is a recognizable, thoughtfully maintained independent project, not an artificially minimal one and not a generic landing page.

## 1. Goal and boundary

Introduce Rhapsode on GitHub before the formal **v0.1.0, Public Preview** release, clearly and without spectacle, and keep the technical documentation where a maintainer looks for it. This is presentation and documentation. The application, the persisted schema (8), approved behavior and the fix-forward recovery policy do not change. The V2 prototype stays ignored and unmodified. One item in [§8](#8-repository-metadata) touches the application's HTML head and is marked as needing separate approval.

## 2. How the adopted resources were applied

Taken from [the quality guide](quality-guide.md#references), which is where the project recorded how to use them, not from memory. They are prompts for critique, not rules, and a familiar pattern is fine when it does a job.

| Resource | What it changed in this plan |
| --- | --- |
| Unslop Anything | Misleading and untrue states come before appearance. Every sentence the README makes must be checkable against what was verified ([§4.3](#43-claims-that-need-a-source-before-they-are-written)), so nothing says "accessible", "works on mobile" or "works offline", none of which is established. Wording that reads as generated is out: emoji bullets, benefit triads, "seamless", "powerful", "supercharge". |
| Impeccable | Typography, contrast, responsiveness and alt text of the images, as checks. Executed: the banner's text meets contrast in both appearances ([§5](#5-header-compositions)). Images must hold at README width and at a phone's, and carry alt text. |
| META LLM Charter | Proportion and honesty: the smallest change that meets the need, disclosure of what was not done, and no new tooling. It is why the plan adds one script, no dependency and few images. |
| Screenrove | How real products show a screen: one real state per image, doing one thing, with a plain caption. The principle, not anyone's look. |
| Made Good Designs | Secondary reference for type and identity. It reopens nothing: Marcellus for the wordmark, IBM Plex Sans for the rest, the canonical lyre, Laurel and Graphite. |

**Open-source READMEs read first** (Executed: fetched from the public repositories and read; they are application projects, not libraries):

| Project | Worth keeping | Not for Rhapsode |
| --- | --- | --- |
| linkding | A small centered logo, a two-sentence intro in plain words, one feature list, **one** screenshot, the demo link, and a maintainer's own voice in Contributing ("I may choose to ignore PRs…"). It reads as a person's project. | Its list runs long. |
| Actual Budget | A single hero image, then "local-first" said in one sentence, then key links and the install routes. The README is a front door and sends depth to the docs. | Sponsor logos and a long contributor section. |
| Excalidraw | A `<picture>` banner with a dark and a light file, and one centered row of links under it, which is the conventional pattern and a good one. | Five badges and emoji-led feature bullets. |
| Immich | A stacked logo, a single-line descriptor and one composite screenshot that links out. | Badge styling, a language list in the header. |
| Navidrome | A plain note that `master` may be unstable and where to get a stable release, and Installation placed early. | Eight badges, hosting partner banners. |

The common pattern worth following: **a quiet header, one or two sentences, a single strong screenshot, a short list, then links**. Depth lives in the docs.

## 3. What the README does today

Inspected: [README.md](../README.md) is 107 lines. It opens with the product in a long single sentence, then "What it is" (links), a "Project status" paragraph about Phase 8 and a feature freeze that is now out of date, a data-location paragraph, a **Deployment** paragraph, local development with test counts, a flat list of **28 project documents** (almost all phase records), the license and notices, and guiding principles. There is no image, no screenshot and no statement of what the program looks like. Internal phase vocabulary ("feature freeze", "Phase 8A readiness", "early preview") is the first thing a visitor reads after the title. The substance is sound. The order and the voice are for the maintainers, not for a visitor.

## 4. Proposed README

### 4.1 Information architecture

Aim: the first screen says what it is, who it is for, what it does not do, and where to open it. About 100 lines, down to the point of a front door, with the rest in `docs/`.

| # | Section | Content | Image |
| --- | --- | --- | --- |
| 1 | Banner | The lockup and one-line descriptor, as a `<picture>` (dark and light files), with alt text. | Banner |
| 2 | Link row | Open the app · Song wheel · User guide · Releases · Issues. One line, no icons. | none |
| 3 | Introduction | Two short paragraphs: what it does, for whom, where it came from, and the Discord boundary in plain words. | none |
| 4 | Hero | The manager dashboard on the fictional workspace, one image, dark and light pair. | Hero |
| 5 | What it does | Seven or eight plain bullets, one line each, each naming something concrete. No bullet repeats the introduction. | none |
| 6 | A closer look | Three or four captioned screenshots, each one a state that does something: the announcement, group casting, a Pick 3 result, themes. | Gallery |
| 7 | Using it | Open the hosted app. Data stays in this browser profile at this address. Back it up from Settings. Pointers to the user guide. Browser support as verified. | none |
| 8 | Status | Public preview v0.1.0: what it is, what was checked, what was not, and a link to the open checks. Short. | none |
| 9 | Run it locally | Node and npm versions, `npm ci`, `npm run dev`, and the checks to run. The test counts leave (they go stale). | none |
| 10 | Documentation | Three groups: using it, how it is designed, how it was built. Links to [docs/README.md](#46-what-moves-out-of-the-readme). | none |
| 11 | Contributing and reporting | Issues welcome, scope stated plainly, [AGENTS.md](../AGENTS.md) for conventions. | none |
| 12 | License and notices | The 0BSD statement, the "not affiliated" boundary, third-party licenses. Trimmed, with the full text kept in `LICENSE` and `public/licenses`. | none |

Guiding principles are four lines in the README today. They move to the documentation index, since the visitor does not need them to decide whether to use it.

### 4.2 Draft copy, for tone

This is for the owner to judge the voice. Facts marked † are checked in [§4.3](#43-claims-that-need-a-source-before-they-are-written) before anything is published.

> Rhapsode is a local-first singing queue manager for Discord voice channels. It keeps track of singers, prepares queue announcements, helps assign roles for group performances, and includes a song wheel.
>
> Originally built for the EPIC/ILIUM singing community, it can be used for other karaoke and singing sessions.
>
> Rhapsode runs in your browser and does not connect to or automate Discord.

This is the owner's direction from [§0](#0-owner-decisions-recorded-2026-12-03). The "not affiliated with EPIC, ILIUM or Discord" statement and the "you paste the announcement yourself" sentence stay in the README, lower down, with the license notes. The full draft README, including a short origin section offered as two proposed wordings, is in the review package.

**What it does**

- **Queue.** Add singers by username, ID or mention; reorder by dragging or with the keyboard; hold, return, skip or remove; undo the last 50 actions.†
- **Announcements.** The Discord queue message is built from a template you can edit. The exact text is shown before you copy it, and Advance & Copy does both in one step.
- **Singers.** A saved directory with preferred names and aliases, so the right person is called the right thing.
- **Songs and casting.** Choose a song, then perform it solo or as a group with named roles.†
- **Song wheel.** Spin for one song or Pick 3 for three, with filters. A separate public wheel page can be shared by link.
- **Themes.** Laurel, Graphite and further palettes, in light and dark.†
- **Your data.** Saved in your browser. Export a session as a file or link, or the whole workspace as a backup.

Rules for the writing, so the voice stays the maintainers' own:

- Say what a thing does, with a noun a manager would use. No adjectives that need defending.
- No emoji as bullets or headings, no taglines in the body that repeat the banner, no "Key Features", "Getting started in seconds", "seamless", "powerful", "robust", "elevate", "supercharge".
- Sentences vary in length. No chains of three parallel fragments.
- The limits are in the README, not hidden in a doc: the Discord boundary, local-only data, one verified browser.
- Plain names for the parts: "the song wheel", not "the Wheel experience".
- The body is neutral third person. A short first-person origin passage lower down is the owner's to approve, and it states only facts the project's own records support, or is left for the owner to write.

### 4.3 Claims that need a source before they are written

Unslop Anything's first check is for states that mislead, so the implementation verifies each sentence against the [user guide](user-guide.md), [requirements](requirements.md) and [the verification record](post-deployment-refinements.md#21-publication-and-hosted-verification-2026-12-03):

| Claim | Check |
| --- | --- |
| Undo depth of 50, ID/mention/quoted-handle entry, keyboard reordering | Handoff and Phase 1 records |
| "Solo or group with named roles" | Phase 5 record |
| Number of bundled palettes and songs | The app; do not print a number the app can change |
| Session link and file, full backup | User guide, [Data & storage](post-deployment-refinements.md) |
| Verified browser | Chromium only was exercised. Say "tested in Chromium", never "works in all browsers" |
| Offline use | Not verified. Do not claim it. |
| Accessibility | A design target, not an audited result. Say so or say nothing |
| Phone and touch | Emulated viewports only. Say "adapts to narrow windows", not "works on mobile" |
| Privacy | "Data stays in your browser" is true of the app. The hosted page loads from GitHub Pages like any site |

### 4.4 Badges

Restrained and meaningful means a badge reports a state a visitor cannot see otherwise. Recommendation: **at most two**, in the link row's line or none: the Pages workflow status (is the deployed app built from a passing `main`), and the license (0BSD is unfamiliar to many people, which is the argument for naming it). The release badge is added when a release exists. No downloads, stars, chat, "PRs welcome", technology or style badges. A project with no badges is also fine, and a decision for the owner ([§11](#11-decisions-that-still-need-the-owner)).

### 4.5 Conventions kept deliberately

A centered banner, a nav row, and a hero screenshot are the common GitHub patterns, and they are right here because the visitor needs to see what it is and where to open it within one screen. `<picture>` with `prefers-color-scheme` is the supported way to serve both appearances, with the light file as the default `<img>` so a renderer without it still shows something sensible.

### 4.6 What moves out of the README

The README stays a front door. Moves, with nothing deleted from history:

- The 28-link **Project documents** list becomes `docs/README.md`, grouped (using it · design · requirements and plans · phase records · verification and releases), so no record is orphaned.
- The **Deployment** paragraph and the test counts go to `docs/development.md` (how to run, test, build and how the Pages workflow works), where they can be kept up to date alongside the scripts.
- **Guiding principles** go to the documentation index, since [AGENTS.md](../AGENTS.md) already owns them.
- The README's status paragraph is rewritten, not moved: its phase narrative is history.

## 5. Header compositions

Executed: three concepts were built from the canonical Refinement A lyre path, the bundled Marcellus and IBM Plex Sans files, the Laurel tokens, and real captures of the hosted app on the fictional workspace. They are shown on the page color GitHub gives each appearance. The image is [phase-8e/header-concepts.png](phase-8e/header-concepts.png), dark left and light right.

| | Composition | What it says | Cost |
| --- | --- | --- | --- |
| **A · Lockup** | 1280 × 200 band, canvas color, centered lockup only (no descriptor, since the introduction directly below says it) | The most restrained. Nothing but the identity. | Smallest file (about 30 KB at 2x); no screenshot in the header, so the hero image carries the product. |
| **B · Instrument** | 1280 × 400 band, left-aligned lockup, descriptor, two lines on what it is not; the real dashboard bleeds off the right and bottom edges, flat, no tilt or device frame | Identity and product in one glance. | The screenshot is small at README width, and it repeats the hero image. |
| **C · Wheel** | 1280 × 400 band, left-aligned lockup and descriptor; the real standalone wheel, whole, at the right | Uses the saga colors as the one splash of color. | The loudest, and it makes the wheel the face of a manager tool. |

The review package renders all three in both appearances at their intended size (A 2560 × 400 at 2x, B and C 2560 × 800), each also shown in a simulated README with the link row, the owner's introduction and the hero. B and C carry a one-line descriptor that largely repeats the introduction, which is a cost the comparison should weigh. **Recommendation, provisionally the owner's too: A for the README banner**, with the hero screenshot directly under it. The two answer different questions (who are you, what do you look like), and B does both at a size where neither reads well. C is a good fit for a project page about the wheel and a weaker one for a queue manager. A is also the one that cannot go stale when the interface changes.

Choices common to all, and why:

- The lyre is the canonical Refinement A path, 6-unit stroke, in the accent color. No new mark, no glow, no gradient, no drop shadow on the mark.
- The wordmark is Marcellus, natural title case, no subtitle or all-caps. The descriptor is IBM Plex Sans 400. No third typeface.
- Laurel is the foundation in both appearances, and the dashboard shots use the same palette. **Graphite** appears in the themes screenshot. Saga colors appear only in the wheel and the themes strip, which is where they mean something.
- A carries no descriptor, so nothing repeats the introduction. B and C carry one, and the comparison shows the repetition.
- The banner is raster (PNG), because GitHub renders SVG in an `<img>` without the page's fonts and an embedded font is not reliable across renderers (Assumed, not tested). The same text is in the alt text and in the introduction, so nothing depends on the picture.
- Contrast. Executed (computed from the tokens): text on the banner is 13.6:1 in dark and 12.2:1 in light, the secondary line 7.0:1 and 5.2:1, and the lyre against its canvas 8.9:1 and 4.9:1 (graphics need 3:1).

Nothing here is a visual approval. These are concepts rendered to judge a direction.

## 6. Screenshot and animation plan

### 6.1 Principles

- **Genuine and fictional.** Every capture comes from the application, on the existing fictional workspace (singers such as `tidewright`, `quill_ember`, `novaharp`, with obviously synthetic IDs). Nothing is composed in a design tool and nothing is retouched except cropping.
- **One state, one job.** Each image shows a state that does something, and its caption says what.
- **No private data and no third-party traces.** Only the page is captured, never browser chrome, extensions or a real profile. The announcement capture uses the Rhapsode wheel link, not the fixture's example address.
- **Reproducible.** One committed script rebuilds all of them, so the next interface change is one command, not a session of hand-captures.

### 6.2 Dimensions and formats

README text width on GitHub is about 830 to 880 CSS px (Assumed: typical desktop layout, not measured here). Images are shown at most that wide and scale down on a phone, so the files are sized for it.

- Captured at a **1280 × 800 CSS-pixel window and a device scale factor of 1.5**, which gives 1920 × 1200 files with no resampling and stays sharp on high-density screens. Crops are taken at the same scale.
- **PNG** for every interface image: text and flat color stay crisp, where JPEG would smear it. Budget of **400 KB per image and 3 MB for the whole set**. Executed: a flat 1280 × 800 capture of the dashboard is about 85 KB today, so the budget has room. No quantizer is installed and none is added. If a file runs over, the first remedy is a smaller crop.
- Banner A at 2560 × 400 (2×), about 30 KB. Social previews 1280 × 640, each under GitHub's 1 MB (Executed: 78 KB and 211 KB).
- Every image has alt text that says what it shows, and the caption does not just repeat it.

### 6.3 Inventory

| ID | File | Content | Size | Notes |
| --- | --- | --- | --- | --- |
| B1/B2 | `docs/readme/banner-dark.png`, `banner-light.png` | The chosen banner (A provisionally) | 2560 × 400 | `<picture>` pair |
| H1/H2 | `hero-dark.png`, `hero-light.png` | Manager dashboard, Laurel: Now Playing, queue of four, one held singer, a Solo song chosen, the Discord preview | 1920 × 1200 | Toast dismissed first; a fixed clock so the timer reads the same each time |
| G1 | `announcement.png` | The Discord preview expanded, showing exact text, with the reaction lines and the wheel link | about 1500 × 1100 crop | Shows the product's output, the thing a manager actually posts |
| G2 | `group-cast.png` | Group performance: the cast dialog or summary with named roles | about 1500 × 1000 crop | Shows preparation beyond the queue |
| G3 | `wheel-pick3.png` | The song wheel dialog after a Pick 3, with a result selected and **Choose** in its row | 1920 × 1200 | A frozen clock so the darts and numbers are deterministic |
| G4 | `themes.png` | One view in three treatments, in a single composed strip of three real captures: Adaptive Subtle (dark), Adaptive Immersive (dark) and Neutral Graphite (light) | about 1920 × 620 | The only composed image, three unaltered captures placed in a row. Executed note: Adaptive follows the song's saga, so the same view looks gold on a Thunder Saga song and teal on an Ocean Saga one |
| A1 | optional animation | A Pick 3, about five seconds | 800 × 500 | See §6.4 |
| S1 | `docs/readme/social-preview.png` | Social preview | 1280 × 640 | [§7](#7-github-social-preview) |

That is 7 to 8 files, an estimated 1.5 to 2.5 MB. **Not included, on purpose:** a phone capture of the standalone wheel (see [§9](#9-deferred-field-observation-the-standalone-wheel-on-a-physical-phone)), a screenshot of Settings or of the session menu (the text covers them), and any capture of a real community's data.

### 6.4 Animation

Executed: the repository has no encoder for video or animated images, and Chromium cannot write an animated WebP or GIF. A tool for it (ffmpeg) is present on this machine but is not a project dependency. Options:

1. **No animation in the README** for the first pass. The static Pick 3 result (G3) shows the numbered result and the darts. The owner treats animation as desirable but not required, and no dependency is to be added only to encode one. A separately produced, optimized animation or a release-page video can come in a later pass.
2. **An MP4 uploaded by the owner** through GitHub's release or issue editor (it is hosted by GitHub, adds nothing to the repository's size) and linked from the release notes. Playwright can record the clip with a fixed clock, and the owner converts it.
3. **A committed GIF or WebP.** Adds weight and a conversion step to the capture script. Not recommended.

### 6.5 Storage and the script

- Files live in **`docs/readme/`**, apart from the review-evidence folders (`docs/phase-*-screenshots/` and the like, about 58 MB in the working tree; the repository's packed history is already 26 MB) so README media is easy to find and replace. Those folders are not touched, and nothing is deleted from history.
- One new script, **`scripts/capture-readme-media.mjs`**, in the style of [scripts/render-icons.mjs](../scripts/render-icons.mjs): it uses the Chromium Playwright already installs, restores the fictional workspace through the app, drives the states in §6.3, and writes the files. Added as an npm script such as `npm run readme-media`. **No dependency is added.** It is documented in `docs/development.md`.
- The banner and social preview are rendered from the same script from an HTML source that uses the bundled fonts and the canonical path, so they track the identity.

## 7. GitHub social preview

GitHub shows it when the repository link is shared. It is a single image with no dark and light variants, so it is dark Laurel, where the lockup reads on any card background.

Executed prototype: [phase-8e/social-preview-prototype.png](phase-8e/social-preview-prototype.png), 1280 × 640, 70 KB. The review package has the current versions: one for the manager page and one for the standalone wheel page (the latter used only for the page's Open Graph tags, since GitHub's own setting takes one image), and a check of how both read at a link card's size on dark and light chat backgrounds.

- Left: lyre and Marcellus wordmark at about 92 px, and the descriptor in Plex at 34 px, all inside an 80 px margin.
- Right: a real dashboard capture, bleeding off the right edge and flat, with a hairline border. It shows the product at a glance, and anything on it that is cropped at the edge is not needed to read the card.
- Nothing else: no URL, no badge, no technology icons.
- It is uploaded by hand under Settings > General > Social preview (there is no API for it). The source stays in the repository so it can be re-rendered.

## 8. Repository metadata

Recommendations only. **None of it is applied, and each needs the owner's separate authorization** (it changes remote repository metadata).

- **Description** (under 350 characters, plain): *Local-first singing queue manager for Discord communities: queue, announcements, casting and a song wheel, in your browser. Does not connect to Discord.*
- **Website:** `https://soulthebard.github.io/Rhapsode/`.
- **Topics**, about eight: `singing`, `karaoke`, `discord`, `queue-management`, `song-wheel`, `local-first`, `react`, `typescript`. The `discord` topic could suggest a bot, which the description corrects. Optional: `vite`. Not recommended: any community or franchise name, since the license note already says Rhapsode is not affiliated with them.
- **Social preview:** §7.
- **Also at release time, in the repository's own files** (these are ordinary commits, not remote settings): `package.json` description still says "Early preview", and `public/manifest.webmanifest`'s description reads "A singing-queue manager for hosts." Both should match the README's sentence.
- **Page metadata, approved in principle as a narrow exception to presentation-only work.** [index.html](../index.html) and [wheel/index.html](../wheel/index.html) have only a title, and Rhapsode's address will often be shared in Discord, where link previews are built from Open Graph tags. The exact tags are in the review package: a `description`, a canonical link, `og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` with type, width, height and alt, and `twitter:card` set to `summary_large_image`. Image URLs are **absolute production URLs** (`https://soulthebard.github.io/Rhapsode/social/…`) because crawlers do not resolve relative ones; the two 1280 × 640 images are served from `public/social/`. Three limits: a selection link's `#sel=` fragment is never seen by a crawler, so every shared link previews as the page, not as the selection; previews are cached by the chat service, so a wrong first preview can linger; and **nothing may claim that Discord link previews work until one is observed** after deployment. The change touches only `<head>` and adds two static images, with no source or schema change, and the browser suite runs after it.

## 9. Deferred field observation: the standalone wheel on a physical phone

**Recorded as the owner reported it (Reported):** on a physical mobile device, the standalone wheel's colored slices, pointer and central lyre render, but song titles are absent with the 40-song selection. The wheel remains functional.

- **Status:** deferred to **Phase 9** (the owner's decision, 2026-12-03). It is **not** classified as a confirmed browser-rendering defect, and nothing was changed.
- **A lead for that pass, not a finding.** Inspected: [wheel-disc.tsx](../src/wheel/wheel-disc.tsx) deliberately hides the labels when they would be too small: it measures the drawn disc and shows labels only when the label's size, scaled to the drawn width, is at least `MIN_LABEL_PIXELS` (8.5). At 40 songs the label size is about 9.6 disc units (`WHEEL_RADIUS` 222, 9° segments), so the disc must be about **443 px wide or more** for the titles to show. A phone's disc is narrower. Executed on the live standalone wheel with the 40-song selection, counting the label elements in the page: a **480 px** disc (1280 × 800) draws **40** labels, and **416 px** (700 × 900), **358 px** (390 × 844) and **328 px** (360 × 740) draw **none**. So the absence on the owner's phone is consistent with that threshold. This is an emulated desktop Chromium viewport, not the owner's device. Whether it is the cause on that device, and whether the threshold or the sizing is what should change, is what that pass is for. It also has to weigh the label contrast, the real device pixel ratio, and the owner's [responsive-typography](ui-ux.md#22-typography) rule of not shrinking text below 12 px to fit more.
- **Effect on 8E:** no phone capture of the standalone wheel goes in the README or the release notes. The release notes list it under known limitations, worded as an observation, not as a defect.
- Recorded in the [backlog](backlog.md).

## 10. Public-preview release notes: structure

For `v0.1.0 — Public Preview`, drafted at release time and published only on the owner's authorization. A short document, not a changelog of every phase:

1. **Title and one-sentence summary.** What Rhapsode is and that this is a preview.
2. **Try it.** The hosted app and the public wheel, as two links.
3. **What it does.** Five to seven lines, the same as the README's list and no more.
4. **Before you rely on it.** Data lives in one browser profile at one address; how to export a full backup; to move data use a backup; Chromium is the browser that was tested; the live site updates when `main` does.
5. **Known limitations.** The deferred phone observation (§9), the intermittent timing tests that are not claimed resolved, accessibility not audited and no screen-reader pass, Discord rendering of `⏸️` and `▶️` not confirmed in a real client, an unconfigured wheel address reading as the default.
6. **What it does not do.** It does not connect to or automate Discord.
7. **Data and upgrades.** The saved format is schema 8. Recovery is to fix forward: an older build cannot read newer data, and nobody should be told to clear browser storage.
8. **Feedback.** Issues, and what is useful to include in a report.
9. **Full history.** A link to the commit range or the roadmap, with no tool-generated changelog.

No binaries, so no checksums. The draft is checked line by line against the verification record before it goes out.

## 11. Decisions that still need the owner

Settled in [§0](#0-owner-decisions-recorded-2026-12-03): voice, introduction direction, animation (deferred), metadata in principle and the phone observation (Phase 9). Open:

1. **Banner, final.** A is provisionally preferred. Choose after comparing all three in the review package (A, B or C), and say whether the banner repeating a one-line descriptor (B and C) is acceptable or A's lockup-only form is wanted.
2. **Origin passage.** Approve one of the two proposed wordings in the README draft, or supply your own. It is the one place that speaks in the first person.
3. **Badges.** None, or the Pages workflow status and the license only ([§4.4](#44-badges)).
4. **Link row.** Open Rhapsode · Song wheel · User guide · Issues in the draft. Add Releases only once a release exists.
5. **Page metadata values.** Approve the exact description and tags, the two social images under `public/social/`, and their absolute URLs.
6. **Repository settings.** Description, topics, website and the uploaded social preview, each applied only on your separate authorization.
7. **Tag and release:** separate, as before.

## 12. Implementation plan, once approved

Each step is small and reviewable. Executed checks are named where they apply. Nothing is pushed or published without separate authorization, and the local deployment-record commit `bfe4409` may go with the first publication.

1. **Capture script and assets.** Write `scripts/capture-readme-media.mjs` and the `npm run readme-media` entry; produce §6.3's files in `docs/readme/` from the fictional workspace. Check: every image read at full size, none shows a real name, ID or address; file sizes within budget; both appearances paired.
2. **README rewrite** to §4, with the claims table verified line by line against the guide and records, a `<picture>` banner and hero, and `docs/README.md` and `docs/development.md` created from what moved out so no link is lost. Check: every relative link resolves (scripted), the page reads in GitHub's light and dark appearances (rendered in the browser pane from a local Markdown preview, and the `<picture>` source selection checked with both color schemes emulated), and the banner and alt text are read as text.
3. **Release package.** Draft the release notes (§10) as a file in the repository for review, not published.
4. **Metadata text prepared** (§8) as a checklist for the owner to apply or authorize me to apply with `gh`.
5. **Regression.** `npm run lint`, `typecheck`, `test` and `build` run unchanged, since no app source changes. If the Open Graph tags are approved, the browser suite runs too.
6. **Owner review** of the README on a local preview and the images before any commit.

**Premortem (short).** *Failure: the README is attractive and wrong.* A claim outruns what was verified, which is why §4.3 exists. *Failure: the screenshots go stale after the next interface tweak* and the README shows a product that does not exist, which is why one script rebuilds them. *Failure: the repository grows* by tens of megabytes of images, so a budget and a single folder keep it small. *Failure: the banner reads well in dark and badly in light*, so both are rendered on GitHub's own page colors before approval. *Failure: the README promises what the wheel does on a phone*, so the phone limit is stated and no phone wheel image is used.

## 13. Not covered

Executed concept renders are Chromium on one machine, on fictional data. GitHub's own rendering of `<picture>`, the banner, and the social preview card was not seen, because nothing was published, so those are Assumed until a local or hosted preview is checked. No Discord client was used. The resources in §2 are prompts, and no part of this plan is an audit of the repository against them.

## 14. Implementation record (2026-12-03)

Authorized by the owner's implementation instruction, with these decisions applied:

- **Banner:** concept A, lockup only, using the supplied 2560 × 400 light and dark files (the implemented files are byte-identical to the supplied ones, Executed by hash). No tagline, imagery or decoration. B and C are not used.
- **Demonstration workspace:** [scripts/readme-media/demo-workspace.json](../scripts/readme-media/demo-workspace.json), a fictional backup in the current format (schema 8): a current singer with no Discord ID, eight waiting singers, one on hold, and five with a preferred name beside the username. It uses the default announcement template and the default Rhapsode wheel link. No application behavior changed to make this state.
- **Captures:** made by [scripts/capture-readme-media.mjs](../scripts/capture-readme-media.mjs) (`npm run readme-media`), described in [development.md](development.md#the-pictures-in-the-readme). It adds no dependency. The only change it makes to a page is a seeded stand-in for `crypto.getRandomValues` in the capture browser, so the wheel draws the same songs each run. The application's own randomness is untouched. Executed: three consecutive runs produced byte-identical files (12 of 12), after a first comparison found a lingering toast in one capture and the script was changed to wait for the toast and fail if one remains.
- **README:** rewritten from the review draft around the owner's organization (banner, links and two badges; introduction; hero; features; a closer look; getting started with data and browser support; status; development, documentation and contributions; license). It states that 0.1.0 has not been released. The first-person origin section is **omitted** until the owner supplies wording, and no placeholder is published.
- **Contributions:** welcomes issues and pull requests, asks for an issue before a substantial feature or architectural change, and keeps the Discord and privacy boundaries. It claims no other policy. The owner approved the wording ([§17](#17-final-acceptance-and-contact-information-2026-12-03)).
- **Moved out of the README:** the documentation index and guiding principles to [docs/README.md](README.md) (every file in `docs/` is listed), and the deployment paragraph, test commands and counts, and the picture regeneration notes to [development.md](development.md). The disclaimers, the license text, third-party notices and the data-location paragraph stay in the README.
- **Page metadata:** description, canonical link and Open Graph tags in [index.html](../index.html) and [wheel/index.html](../wheel/index.html), as accepted, with the two cards in `public/social/` and absolute production URLs. The alt texts match the images. `package.json` and `public/manifest.webmanifest` descriptions were brought in line with the revised introduction. No schema or behavior changed.

### Final asset inventory

| File | Shows | Pixels | Size |
| --- | --- | --- | --- |
| docs/readme/banner-dark.png, banner-light.png | Concept A lockup | 2560 × 400 | 28 KB each |
| docs/readme/dashboard-dark.png, dashboard-light.png | Hero: current singer, eight waiting, preferred names, one held, Thunder Bringer solo | 1920 × 1200 | 151, 149 KB |
| docs/readme/announcement.png | Announcement preview dialog, default wording | 987 × 1082 | 108 KB |
| docs/readme/group-cast.png | Partial cast: current singer as Odysseus, Polites unassigned | 1155 × 779 | 66 KB |
| docs/readme/pick-3.png | Pick 3 result with one selected | 1920 × 1200 | 346 KB |
| docs/readme/wheel-dark.png, wheel-light.png | Public wheel after one Spin | 1920 × 1050 | 315, 314 KB |
| docs/readme/themes.png | Adaptive Subtle, Adaptive Immersive and Neutral Light, same view | 1924 × 900 | 157 KB |
| public/social/rhapsode-manager.png | Manager card, with the new dashboard hero | 1280 × 640 | 83 KB |
| public/social/rhapsode-wheel.png | Wheel card | 1280 × 640 | 206 KB |

README pictures total 1.62 MB, and with the cards 1.9 MB, against the 3 MB budget. The largest file is 346 KB, under the 400 KB limit.

### Notes and deviations

- The dialog pictures (announcement, cast, Pick 3) and the themes strip are dark Laurel only, so in GitHub's light appearance they show as dark panels. Only the banner, dashboard and wheel are paired. The owner accepted this ([§17](#17-final-acceptance-and-contact-information-2026-12-03)).
- The wheel captures use a 1280 × 800 window and are cropped to the content. A shorter window gives a disc under about 443 px wide, which hides song titles (the Phase 9 observation). The standalone wheel is not captured at a phone width.
- The themes strip crops the left 640 px of each capture, so the Now Playing card is cut at the right edge. Its caption says what changes.
- The announcement keeps the existing default wording, including "every song in Epic" and "PINGING BY DEFAULT". No template wording was changed.
- The two badges are the Pages workflow status and a static 0BSD badge from shields.io, an external image service. The workflow's display name was "Deploy early preview" when this was written, and it was renamed to "Deploy Rhapsode" at the v0.1.0 release ([§19](#19-v010-release-procedure)).
- Pick 3's draw depends on the seed in the script (`SEED = 7`). Another seed shows other songs.

## 15. Remote repository metadata checklist

Each item needed the owner's separate authorization. The owner authorized the description, website, topics and social preview on 2026-12-03, and [§18](#18-publication-and-hosted-verification-2026-12-03) records which were applied. The boxes below show the state before that.

- [ ] **Description:** *A local-first singing queue manager for Discord voice channels, with customizable announcements, group casting and a standalone song wheel.*
- [ ] **Website:** `https://soulthebard.github.io/Rhapsode/`
- [ ] **Topics:** `singing`, `karaoke`, `discord`, `queue-management`, `song-wheel`, `local-first`, `react`, `typescript`
- [ ] **Social preview:** upload `public/social/rhapsode-manager.png` under Settings, General, Social preview.
- [x] **Releases link** in the README's link row, added in the v0.1.0 release commit ([§19](#19-v010-release-procedure)).
- [ ] **After deployment:** open both pages' addresses and confirm the production `<head>` and the two images at `/Rhapsode/social/`; post the two addresses in a private Discord channel and look at the cards before saying anything about link previews. They are cached by the service.

## 16. Verification report

Evidence labels as in [AGENTS.md](../AGENTS.md#evidence).

| Check | Result |
| --- | --- |
| Lint, type-check | **Executed:** both clean (`npm run lint`, `npm run typecheck`). The new script is outside their scope, and `oxlint` on `scripts` printed nothing. |
| Unit tests | **Executed:** 55 files, 1,280 passed and 1 skipped (the link-size report). |
| Browser tests | **Executed:** 250 of 250 passed (3.4 minutes), including the branding test on both pages. |
| Default and Pages builds | **Executed:** `npm run build` and `npm run build -- --base=/Rhapsode/` both succeeded. |
| Production metadata | **Executed (built `dist/`, base `/Rhapsode/`):** both pages carry the description, canonical, `og:*` and `twitter:card` tags. The `og:image` and canonical URLs stay absolute (`https://soulthebard.github.io/Rhapsode/...`) while the icons and manifest got the base path. `dist/social/` holds both images. **Not verified:** the live site, since nothing was deployed. |
| Discord link previews | **Not verified and not claimed.** Nothing was posted to Discord. |
| Links and image paths | **Executed:** a script resolved every relative link, image and `srcset` and every anchor in README.md, all of docs/, AGENTS.md, CLAUDE.md and the browser tests README: 866 references, 0 problems. One link in handoff.md, to the README's former local development section, was repointed to the development guide. |
| Light and dark presentation | **Executed, as an approximation:** the README was rendered locally with GitHub-like styles in Chromium with each color scheme emulated. The matching banner, dashboard and wheel files were selected in each appearance (read from the loaded image sources), and all images loaded. The two badge images were blocked on purpose, so they show their alt text. **Not seen:** GitHub's own rendering. |
| Alt text and screenshot accuracy | **Inspected:** every image was read at full size and each alt text was checked against it (names, counts, selected result, Unassigned role). |
| Dimensions and size | **Executed:** see the table above. |
| Personal data | **Inspected and Executed:** every picture shows only fictional singers (the demonstration workspace) and the Rhapsode wheel link. The PNG files carry no metadata chunks. A text scan of the new and changed files found no personal name, email or local path. |
| Product claims | **Inspected:** each README sentence was checked against the user guide, requirements and verification records (the claims table in [§4.3](#43-claims-that-need-a-source-before-they-are-written)). Undo depth, offline use, accessibility, phone support and bundled-catalog completeness are not claimed. |
| Release | **Executed:** no tag or release exists, and the README and the draft say 0.1.0 is unpublished. |
| V2 prototype | **Executed:** SHA-256 unchanged (`76ac2492…`), still ignored by Git. |

## 17. Final acceptance and contact information (2026-12-03)

### Owner decisions, final

- **Banner:** Concept A, the lockup only. B and C are not used.
- **Light and dark:** the banner, the dashboard hero and the standalone wheel are paired. The announcement, cast, Pick 3 and themes pictures are dark only, as supplementary material.
- **Badges:** the Pages workflow status and the shields.io 0BSD badge only.
- **Contributions:** the wording is approved. Issues and pull requests are welcome, a substantial feature or architectural change starts with an issue, and no other policy is claimed.
- **Origin section:** omitted until the owner supplies wording. No placeholder is published.
- **Announcement wording:** the existing default text is kept, including "in Epic" and "PINGING BY DEFAULT".
- **Social cards and page metadata:** both card compositions, the descriptions and the page-specific canonical URLs are approved. The reproducible capture approach and the image budget are accepted.
- **Deferred:** the mobile wheel label limitation and the other device and accessibility investigations stay with Phase 9. The remote repository metadata in §15 is not applied.

### Public contact information

The owner explicitly authorized publishing this contact information. It is public project metadata, not a credential and not a directory record.

| | |
| --- | --- |
| Repository | <https://github.com/soulthebard/Rhapsode> |
| Issues | <https://github.com/soulthebard/Rhapsode/issues> |
| Discord username | `soulbrother_a`, shown as the visible link text so the account can be found by hand if the profile link fails |
| Discord profile | <https://discord.com/users/281928630643326987> |

The Discord user ID is kept as a string and is only part of the profile address. The addresses live in one place in the application, [src/project-links.ts](../src/project-links.ts).

### What changed

- **README.md:** a **Feedback and support** section immediately before **Contributing** presents GitHub Issues and Discord as alternatives for bug reports, suggestions and feedback, and keeps the privacy guidance (no backup, session file or session link, no real usernames or IDs). It promises no response time, support level or availability.
- **docs/user-guide.md** (Report a problem) and **docs/release-notes-v0.1.0.md** (Reporting a problem) offer the Discord option beside the issue link, with the privacy guidance unchanged.
- **Settings, About & support.** The existing About section is now titled **About & support** and has a paragraph beside the licensing information with three links: GitHub repository, Report an issue and Discord: `soulbrother_a`. The Marcellus, IBM Plex Sans and third-party notices links are unchanged. They are ordinary links in the existing paragraph and card styles, open in a new tab with `target="_blank"` and `rel="noreferrer"`, and are not fetched, prefetched or checked when the section is shown. There is no separate About page, toolbar button, form, Discord integration or new dependency.

### Verification (final)

| Check | Result |
| --- | --- |
| Link destinations | **Executed:** a unit test and a browser test assert each link's text, address and `target` and `rel` attributes: the repository, the issue tracker and the Discord profile `https://discord.com/users/281928630643326987`. |
| License links preserved | **Executed:** the existing browser test still finds exactly the three license and notice links, and fetches each served file. |
| Keyboard | **Executed:** in Chromium, Tab moves through the six links in the order repository, issue, Discord, Marcellus, IBM Plex Sans, notices. |
| Light and dark, narrow layout | **Executed:** in Chromium, in both appearances at 1280 and 360 px, the section and the page do not overflow and every link is underlined or colored apart from its text. Contrast ratios were not measured, and no screen reader was used. **Inspected:** screenshots of the section in light at 1280 px and in dark at 360 px show the wrapping paragraph and legible, underlined links. |
| No new requests or dependencies | **Executed:** a browser test records requests after Settings opens and finds none, and the existing guard that fails any request leaving the app origin passed in the full suite. `package.json` has no new dependency. |
| Documentation links | **Executed:** 990 relative references in the README, the docs, AGENTS.md and the browser tests README, 0 problems. |
| Lint, type-check, unit tests | **Executed:** clean; 55 files, 1,281 passed and 1 skipped. |
| Builds | **Executed:** `npm run build` and `npm run build -- --base=/Rhapsode/` both succeeded. |
| Browser suite | **Executed:** 255 of 255 passed (5.6 minutes), the earlier 250 plus the five About & support tests. |
| V2 prototype | **Executed:** SHA-256 `76ac2492…` unchanged, still ignored by Git. |
| Not verified | The live pages, since nothing was deployed. That the Discord profile link opens for a visitor who cannot see the profile (privacy settings and shared servers are Discord's, not Rhapsode's). Screen readers. |

## 18. Publication and hosted verification (2026-12-03)

Authorized by the owner's final publication instruction. Evidence labels as in [AGENTS.md](../AGENTS.md#evidence).

### Publication

- **Push:** **Executed.** Before pushing, HEAD was `680556e`, the working tree was clean, `git fetch` showed `origin/main` was an ancestor of HEAD, and the branch was 4 ahead and 0 behind. A normal push moved `main` from `e8e5eb0` to `680556e`. It carried `bfe4409` and the three Phase 8E commits. No force, no history rewrite.
- **Workflow:** **Executed.** [Run 47166821677](https://github.com/soulthebard/Rhapsode/actions/runs/47166821677), head `680556e`, conclusion success. The lint, type-check, unit test, `--base=/Rhapsode/` build, artifact upload and deploy steps all passed.
- **Deployed commit:** **Inspected.** The hosted page loads `assets/main-C0aCzzo7.js`, the same file name the local `--base=/Rhapsode/` build of this tree produced.

### Repository metadata

| Item | Status |
| --- | --- |
| Description | **Applied** with `gh repo edit`, the exact approved text. **Executed:** read back with `gh repo view`. |
| Website | **Applied:** `https://soulthebard.github.io/Rhapsode/`. |
| Topics | **Applied:** singing, karaoke, discord, queue-management, song-wheel, local-first, react, typescript. All eight read back and shown in the repository sidebar. |
| Social preview | **Not applied.** GitHub has no API or command-line route for uploading it, and no unsupported route was tried. **Owner action:** repository Settings, General, Social preview, Edit, Upload an image, and choose `public/social/rhapsode-manager.png` (1280 × 640, 83 KB) from a local checkout. |
| Other settings | Unchanged. |

### Hosted application

All **Executed**, against the public site in a fresh, isolated Playwright context with fictional data (two invented usernames) and none of the owner's browser data.

- **Metadata:** both pages serve their description, a page-specific canonical (`https://soulthebard.github.io/Rhapsode/` and `.../wheel/`), `og:title`, `og:description`, `og:url`, `og:image` with type, size and alt text, and `twitter:card`.
- **Social images:** both `og:image` addresses return 200 as `image/png`, and their SHA-256 matches the committed files.
- **About & support:** the section is in Settings. Its links go to `https://github.com/soulthebard/Rhapsode`, `.../issues` and `https://discord.com/users/281928630643326987`, each with `target="_blank"` and `rel="noreferrer"`. The three license links are still there and return 200.
- **Runtime:** nine requests on the manager and none to another origin, with no console errors or warnings. The wheel page made no external request and had no console error or warning. Adding two singers worked and the singers were shown, and one Spin on the wheel page finished with a result and a Copy button.
- **Link destinations:** `github.com/soulthebard/Rhapsode` and `/issues` answer 200. The Discord address answers 200, but that is a client-side page, so it does not show that the profile opens.
- **Not repeated:** the schema migration check, because the saved format did not change.

### The GitHub README

**Executed on github.com itself** in the built-in browser, signed out, with the color scheme emulated. Not a local approximation.

- **Light and dark pictures:** with light emulated, the page loaded `banner-light.png`, `dashboard-light.png` and `wheel-light.png`. With dark emulated, GitHub's own dark page (`rgb(13, 17, 23)`) loaded `banner-dark.png`, `dashboard-dark.png` and `wheel-dark.png`. All nine images loaded in both.
- **Badges:** the Pages workflow badge showed "passing" and the 0BSD badge loaded.
- **Links:** the link row points to the hosted application, the wheel, the user guide and the issue tracker. The Feedback and support section shows the GitHub and Discord options, with `soulbrother_a` linked to the profile. The repository-relative links resolve to documents that exist on `main` (fifteen `blob/main` addresses checked by status; `public/licenses` redirects to the folder view as GitHub does for a directory).
- **Presentation:** the headings are in order, including Feedback and support before Contributing, and the contribution wording reads as approved. I saw no broken Markdown, stray HTML or other artifacts in the sections viewed in dark (the banner, link row, badges, hero, Getting started through Development, Feedback and support, Contributing, and License and notices). The middle of the gallery was not viewed on screen, although all its images loaded.
- **Repository page:** the sidebar shows the new description, website and topics, and "No releases published".

### Discord previews

The served metadata is complete and the images resolve. **No Discord client was used**, so how Discord renders the previews, whether Discord has cached anything, and whether the profile link opens for a visitor are owner-side checks. Nothing here claims that a preview or a direct message works.

### Remaining owner-side actions

1. Upload the social preview image (above).
2. Post the two page addresses in a private Discord channel and look at the cards, and open the Discord profile link from a client that is not signed in as the owner.
3. The tag and release, when authorized. The draft notes in [release-notes-v0.1.0.md](release-notes-v0.1.0.md) are ready and unpublished.
4. Wording for the optional origin section, which is not a release prerequisite.
5. The Phase 9 items stay deferred.

**Later (2026-12-03, Reported by the owner, for v0.1.0):** four public presentation tasks are completed:

1. The GitHub repository social preview image is uploaded.
2. The manager application's Discord embed is verified.
3. The standalone wheel's Discord embed is verified.
4. The Discord developer profile link is verified from another account.

The optional README origin section remains unwritten. The Discord client and platform were not recorded ([consolidated record](backlog.md#owner-reported-verification-consolidated-2026-12-03)). The list above, and the earlier statements in this record that these were unverified, are as they stood.

## 19. v0.1.0 release procedure

Phase 8E is closed. This section is the procedure for tagging and publishing **Rhapsode v0.1.0, Public Preview**. The owner approved it on 2026-12-03 and authorized direct publication, with two additions: the workflow's display name is now "Deploy Rhapsode" (item 6 below), and the Phase 9 design direction was added to the [backlog](backlog.md#phase-9-design-direction-recorded-2026-12-03-not-implemented). Release 0.1.0 is a GitHub pre-release. The record of what was run is the last subsection of this section.

### Review of the draft

| Question | Finding |
| --- | --- |
| Designation and version | **Inspected.** `package.json` and `package-lock.json` both say `0.1.0`, `"private": true` stays, the application shows no version string, and the manifest has none. The notes, README and docs all say 0.1.0 (Public Preview). Recommended: tag `v0.1.0`, title **Rhapsode v0.1.0 — Public Preview** as the owner wrote it, and mark the GitHub release **pre-release** (not "latest"), which matches "a public preview, not 1.0". The draft's title uses a comma because the repository's prose avoids the em dash, so the em dash belongs in the title field only. |
| Accuracy of the notes | **One correction made.** The draft said "Tested in current Chromium (Chrome and Edge) on Windows", which reads as though Chrome and Edge were each tested. It now matches the README and user guide: the Chromium engine, on Windows, the only engine it has run in, with other operating systems added to the untested list. The other claims were checked against the user guide's Browser support section, §14 and the backlog and are unchanged. |
| Limitations and recovery | **Inspected.** All kept: the phone wheel label observation, no accessibility audit or conformance claim, unverified Discord rendering, the unchecked song list, the hosted app being newer than the notes, and the fix-forward recovery policy with the warning not to clear site data (linked to the user guide's steps). The Discord option is in Reporting a problem. |
| Deployed commit and the record commit | **Inspected.** `git diff --name-only 680556e HEAD` lists only `docs/handoff.md` and `docs/phase-8e.md`. Nothing that Vite builds changed, so the application served now (built from `680556e`) and the application built from `487731e` or anything after it that touches only documentation are the same files. |
| Workflow | **Inspected.** `pages.yml` runs on a push to a branch named `main` and by hand. **A tag push does not run it**, and neither does publishing a release. Each push to `main` runs it, even for documentation only, so the sequence below pushes once. |

### Tag target

The tag should point to the **tip of `main` after the release-documentation commit** (called R below), not to `680556e` or `487731e`. The application is the same in all three. R is the commit whose README links to the release and whose notes file is final, so anyone who downloads the tag's source reads text that matches the release, and `main` and the tag agree. Use an **annotated** tag, so the tagger and message are recorded under the configured identity (`soulthebard`, with no AI attribution).

### What changes in R

All documentation, with no functional change.

1. **README.md, status.** Replace "The first tagged release, 0.1.0 (Public Preview), has not been published yet." with a link to the release:
   ```markdown
   Rhapsode is a public preview. [Version 0.1.0 (Public Preview)](https://github.com/soulthebard/Rhapsode/releases/tag/v0.1.0) is the first tagged release. The hosted app is rebuilt whenever `main` changes, so it can be newer than that release and than the last recorded verification pass. What was verified and what was not is in the [documentation](docs/README.md) and the [backlog](docs/backlog.md).
   ```
2. **README.md, link row.** Add **Releases** between the user guide and Issues: Open Rhapsode · Song wheel · User guide · Releases · Issues, linking `https://github.com/soulthebard/Rhapsode/releases`.
3. **docs/release-notes-v0.1.0.md.** Replace the "Draft, not published" paragraph with a note that this is the text of the v0.1.0 release page. Pin its links into the repository (`blob/main/` to `blob/v0.1.0/`) so the release describes the documents as they were released, and keep the links to the live application as they are.
4. **docs/README.md.** "Draft v0.1.0 release notes: not published" becomes "v0.1.0 release notes".
5. **docs/phase-8e.md, docs/handoff.md.** Record that v0.1.0 was published, replacing "Nothing is tagged or released" and moving the checklist's Releases item to done.
6. **Workflow name (added by the owner at authorization):** the workflow's display name changes from "Deploy early preview" to "Deploy Rhapsode", which also relabels the README badge. Its file name, triggers, permissions, verification steps and deployment behavior are unchanged. Historical records keep the old name. The origin section is not included.

### Sequence

Before step 1, run the link checker over the README and docs. Lint, type-check and the tests need no rerun, because nothing they cover changes.

1. **Commit R locally**, on top of `487731e`, as one documentation commit. Read its full message.
2. **Extract the release body** to a scratch file: the notes file from "Rhapsode is a local-first singing queue manager" to the end, without the draft header and the `## Rhapsode 0.1.0, Public Preview` line, since the release title replaces them. Read it once as the release page will show it.
3. **Create the annotated tag locally**, `v0.1.0`, on R.
4. **Push `main` and the tag together:** `git push --atomic origin main v0.1.0`. One normal fast-forward carries `487731e` and R and runs the Pages workflow once, for an application identical to what is live. The tag push runs nothing.
5. **Publish the release at once**, so the README's link has a target within seconds: `gh release create v0.1.0 --verify-tag --prerelease --title "Rhapsode v0.1.0 — Public Preview" --notes-file <body>`. It attaches no files, since GitHub generates the source archives and the application is the hosted site.
6. **Verify:** the Pages run succeeds for R, and the live bundle is still `main-C0aCzzo7.js`; the tag and `main` point to the same commit; the release page is marked pre-release and renders; the README on github.com shows the Releases link and the new status, and both links resolve; the notes' links open the pinned documents.
7. **Record the result** in this file and the handoff, **locally**, and push that only with the next real change. Pushing it alone would run the workflow again for nothing.

An alternative is to create the release as a draft after step 4 and publish it after looking at GitHub's rendering. The cost is that the README names a release that does not yet exist for as long as the draft waits, which is the thing this order avoids.

### If something is wrong afterwards

- **A mistake in the notes:** edit the release in place. A release page can be edited at any time.
- **A mistake in the tag or the commit:** do not move or reuse a published tag. Delete the release and tag (`gh release delete v0.1.0 --cleanup-tag`) only if the owner decides to, and otherwise fix forward with a corrected commit and `v0.1.1`.
- **A mistake in the application:** fix forward, as the recovery policy says. Nothing in this procedure changes saved data or the schema.

### Publication record (2026-12-03)

Run as authorized. Evidence labels as in [AGENTS.md](../AGENTS.md#evidence).

| Step | Result |
| --- | --- |
| Release commit | **Executed.** `70af0f8` (`docs: prepare the v0.1.0 (Public Preview) release`), on top of `7b1bedd` and `487731e`. Its diff against `680556e` is documentation, the workflow's display name and a comment: no `src`, package or schema change. The working tree was clean and `main` was 3 ahead and 0 behind `origin/main`. The V2 prototype's SHA-256 (`76ac2492…`) is unchanged and it is still ignored. No commit or tag message carries AI attribution. |
| Workflow name | **Executed.** The display name is now "Deploy Rhapsode". The file name, triggers, permissions, steps and deployment are unchanged. The README badge reads "Deploy Rhapsode passing" (read from the badge image). |
| Tag | **Executed.** Annotated `v0.1.0`, tagger `soulthebard`. `git ls-remote` shows the tag object `dff9b4b` peeling to `70af0f8`, the same commit as `main`. |
| Push | **Executed.** `git push --atomic origin main v0.1.0`: `680556e..70af0f8` (a normal fast-forward) and the new tag, in one operation. No force. |
| Release | **Executed.** [v0.1.0](https://github.com/soulthebard/Rhapsode/releases/tag/v0.1.0), "Rhapsode v0.1.0 — Public Preview", created with `--verify-tag --prerelease`, published at 18:08 UTC, not a draft, no uploaded assets (GitHub's source archives only; the tag's `.tar.gz` answers 200). The release page shows the Pre-release label and no Latest label, tag `v0.1.0` and commit `70af0f8`. |
| Workflow | **Executed.** [Run 47170416071](https://github.com/soulthebard/Rhapsode/actions/runs/47170416071), "Deploy Rhapsode", push, head `70af0f8`, success, with its lint, type-check, unit-test, build and deploy steps passing. It was the only run: the tag push and the release started none. |
| Live application unchanged | **Executed.** The hosted page still loads `main-C0aCzzo7.js`, and the wheel page `wheel-Dtw7lG_0.js` among its assets, the file names of my local `--base=/Rhapsode/` builds. Both social images still match the committed files by SHA-256. A fresh isolated browser context with invented usernames added singers, opened Settings, found About & support with the same six links and addresses, fetched the three license files (200), and spun the wheel to a result with a Copy button. It made 9 requests, none to another origin, and logged no console error or warning. |
| Release page | **Executed on github.com.** The six sections render. Its links go to the live application and, for repository documents, to `blob/v0.1.0/` (the user guide, its recovery section, the documentation index and the backlog, each answering 200), plus the issue tracker and `soulbrother_a`'s Discord profile address. |
| README on github.com | **Executed.** The link row is Open Rhapsode · Song wheel · User guide · Releases · Issues, with Releases going to `/releases`. The status paragraph links `releases/tag/v0.1.0`. Both badges and every image loaded, with the light banner selected. The dark appearance was checked on the previous commit, and this change touched no picture. |
| Not verified | Discord's link previews and whether the Discord profile address opens for a visitor. Mobile, Firefox, Safari and screen readers, which the release notes already say are untested. The repository social preview image, which only the owner can upload. |

### Phase 8 closed

Phase 8 (release verification and official deployment) is closed with this publication. The remaining items are the owner's own checks and Phase 9. Their records stay in the [backlog](backlog.md), including the [Phase 9 design direction](backlog.md#phase-9-design-direction-recorded-2026-12-03-not-implemented).

This record is committed locally and is not pushed. Pushing it alone would run the workflow again for an identical application, so it goes out with the next change.
