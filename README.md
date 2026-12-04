<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/readme/banner-dark.png">
    <img src="docs/readme/banner-light.png" alt="Rhapsode" width="100%">
  </picture>
</p>

<p align="center">
  <a href="https://soulthebard.github.io/Rhapsode/">Open Rhapsode</a> ·
  <a href="https://soulthebard.github.io/Rhapsode/wheel/">Song wheel</a> ·
  <a href="docs/user-guide.md">User guide</a> ·
  <a href="https://github.com/soulthebard/Rhapsode/releases">Releases</a> ·
  <a href="https://github.com/soulthebard/Rhapsode/issues">Issues</a>
</p>

<p align="center">
  <a href="https://github.com/soulthebard/Rhapsode/actions/workflows/pages.yml"><img src="https://github.com/soulthebard/Rhapsode/actions/workflows/pages.yml/badge.svg" alt="Pages workflow status"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-0BSD-blue" alt="License: 0BSD"></a>
</p>

Rhapsode is a local-first singing queue manager for Discord voice channels. It keeps track of singers, prepares queue announcements, helps assign roles for group performances, and includes a song wheel.

Originally built for the EPIC/ILIUM singing community, it can be used for other karaoke and singing sessions.

Rhapsode runs in your browser and does not connect to or automate Discord.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/dashboard-dark.png">
  <img src="docs/readme/dashboard-light.png" alt="The Rhapsode dashboard. Lark (@marrow.lark) is now playing with a 01:30 timer that has not started. Eight singers wait in the queue, five of them shown by a preferred name beside their username, and one singer is on hold. Thunder Bringer is chosen as a solo song. The Discord announcement preview and the Advance and Copy buttons run along the bottom.">
</picture>

## What it does

- **Queue.** Add singers by Discord username, reorder them by dragging or with the keyboard, hold, return, skip or remove them, and undo the last change.
- **Announcements.** The queue message for Discord is built from a template you can edit. Rhapsode shows the exact text before you copy it, and **Advance & Copy** moves the queue and copies the message in one step.
- **Singers.** A saved directory with preferred names. Discord usernames stay the primary identity, because server nicknames can be identical.
- **Songs and casting.** Choose a song from a catalog you can edit and mark it Solo or Group. For a group, assign singers to the song's roles and copy the cast into the announcement.
- **Song wheel.** Spin for one song or Pick 3 for three, with filters. The wheel also has its own page that anyone can open.
- **Themes.** Light and dark, with Laurel and Graphite foundations and an adaptive theme that follows the song's saga.
- **Your data.** Saved in your browser. Share a session as a link or a file, or back up the whole workspace.

## A closer look

**The announcement, before you copy it.** The exact text is shown. The rendered view is a local approximation, since Discord may display it differently.

<img src="docs/readme/announcement.png" alt="The Announcement preview dialog. Now Playing names @marrow.lark and Next in line names @tidewright, with seven more singers listed beneath and one singer on hold. Below that are the how-to-queue reactions and the wheel link. A note says the rendered view is a local approximation, and the dialog ends with Close and Copy announcement buttons." width="560">

**Casting a group song.** Each role takes one or more singers. A role left empty is announced as Unassigned.

<img src="docs/readme/group-cast.png" alt="The Cast dialog for the song Full Speed Ahead. Odysseus is cast as Lark, Eurylochus as Tide and Soldiers as Ember and novaharp. Polites has no singer. A note says empty roles are announced as Unassigned." width="640">

**Pick 3.** Three songs are drawn at once and the manager chooses one.

<img src="docs/readme/pick-3.png" alt="The song wheel dialog after a Pick 3. Three darts are on a wheel of forty songs, and the three results are listed beside it: Ruthlessness, Not Sorry for Loving You and Six Hundred Strike. The second is selected, with a Choose button in its row.">

**The public wheel.** It works without the manager, and anyone with the link can use it.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/wheel-dark.png">
  <img src="docs/readme/wheel-light.png" alt="The standalone song wheel page after one spin. The wheel shows forty song titles, and the result, Ruthlessness, is listed beside it with a Copy button.">
</picture>

**Themes.** The same view in Adaptive Subtle, Adaptive Immersive and Neutral. Adaptive takes its accent from the song's saga, Neutral is always Graphite, and the third panel is in the light appearance.

<img src="docs/readme/themes.png" alt="The top left of the dashboard, shown three times side by side: Adaptive Subtle in dark with a dark neutral surface, Adaptive Immersive in dark with a deep teal surface, and Neutral in light with a pale grey surface." width="960">

## Getting started

Open <https://soulthebard.github.io/Rhapsode/> in a current desktop browser. There is nothing to install and no account. The [user guide](docs/user-guide.md) covers each part.

**Where your data lives.** Rhapsode saves in your browser as you work. The data belongs to one browser profile and one site address, so the hosted address starts empty, and data from `localhost` does not appear there. To move it, use **Settings → Export saved backup** at the old address and **Restore JSON backup** at the new one. Backups contain Discord usernames and IDs, so keep them private. See [where your data lives](docs/user-guide.md#where-your-data-lives).

**Songs.** The bundled song list is a starting point. It has not been checked against an authoritative source, and you can edit songs, sections and roles in **Songs**.

**Browser support.** Rhapsode is checked in current Chromium (the engine of Chrome and Edge) on Windows, and that is the only engine its own tests run. The owner reports successful use of version 0.1.0 in Floorp 12.21.4, and in Chrome Mobile and Quetta on physical phones, where song titles do not show on a full wheel. Firefox itself, Safari, tablets and screen readers have not been tested, and it makes no accessibility conformance claim. [Browser support and known limits](docs/user-guide.md#browser-support-and-known-limits) lists what is known.

## Status

Rhapsode is a public preview. [Version 0.1.1 (Public Preview)](https://github.com/soulthebard/Rhapsode/releases/tag/v0.1.1) is the latest tagged release. The hosted app is rebuilt whenever `main` changes, so it can be newer than that release and than the last recorded verification pass. What was verified and what was not is in the [documentation](docs/README.md) and the [backlog](docs/backlog.md).

## Development

Use Node.js 22.12 or newer and npm 10 or newer.

```sh
npm ci
npm run dev
```

Run the checks with `npm run lint`, `npm run typecheck`, `npm test` and `npm run build`. [docs/development.md](docs/development.md) covers the browser tests, the GitHub Pages build and its workflow, regenerating the pictures in this README, and the project's conventions. [AGENTS.md](AGENTS.md) is the canonical development instruction file.

## Documentation

- **Using Rhapsode:** the [user guide](docs/user-guide.md).
- **How it is designed:** the [approved requirements](docs/requirements.md), the [UI/UX specification](docs/ui-ux.md) and the [consolidated design decisions](docs/handoff-02.md).
- **How it was built:** the [roadmap](docs/roadmap.md), the [development handoff](docs/handoff.md) and the phase records, all in the [documentation index](docs/README.md).

## Feedback and support

To report a bug, suggest a change or share feedback, use whichever you prefer:

- **GitHub:** [open an issue](https://github.com/soulthebard/Rhapsode/issues).
- **Discord:** contact [soulbrother_a](https://discord.com/users/281928630643326987). If the profile link does not open for you, search for the username `soulbrother_a` in Discord.

Say what you did, what you expected, what happened, and your browser and device. Please do not send a backup, a session file or a session link, and describe the problem with invented names instead of real usernames or Discord IDs. The same links are in Rhapsode's **Settings → About & support**.

## Contributing

Issues and pull requests are welcome. For a substantial feature or an architectural change, please open an issue first so the approach can be discussed before you spend time on it. [AGENTS.md](AGENTS.md) describes the conventions and the boundaries that apply to every change, including these two:

- Rhapsode never uses a self-bot, a personal Discord token, scraping or an unofficial Discord API, and a change that does is out of scope.
- Private data stays local by default. Please do not post a backup, a session file or a Discord token in an issue or a pull request, since backups contain usernames and IDs.

To report a problem without contributing code, see [Feedback and support](#feedback-and-support) and [report a problem](docs/user-guide.md#report-a-problem) in the user guide.

## License and notices

Rhapsode's own source code and documentation are released under the [BSD Zero Clause License (0BSD)](LICENSE), Copyright (c) 2026 soulthebard. It permits use, copying, modification, and distribution, with or without fee, and with no attribution requirement.

The license covers only the original work in this repository. It does not grant any right to third-party intellectual property, including the names, characters, music, lyrics, artwork, and other material of EPIC, ILIUM, or any other work or community that Rhapsode is used alongside. Rhapsode is an independent tool and is not affiliated with or endorsed by their owners, and it does not connect to Discord.

Third-party components keep their own licenses and notices, and 0BSD does not replace them:

- The IBM Plex Sans and Marcellus fonts are bundled locally under the SIL Open Font License 1.1. Their copyright notices and license text are in [public/licenses](public/licenses), are published with the app, and are linked from its Settings screen. Keep them with any copy of the font files.
- React, React DOM and Scheduler are bundled in the application under the MIT License. Their notice is in [public/licenses/THIRD-PARTY-NOTICES.txt](public/licenses/THIRD-PARTY-NOTICES.txt), which is published with the app and linked from its Settings screen, beside the two font licenses.
- Every sound is synthesized in the browser by Rhapsode's own code. The tracked repository and the application contain no recorded audio from a third party. The few WAV files in `docs/` are renders of that synthesis.
- Other runtime and development dependencies, listed in [package.json](package.json), keep the licenses they were published under.
