# Release notes: v0.1.1, Public Preview

This is the text of the v0.1.1 release page. Its links into the repository are pinned to the `v0.1.1` tag, so it describes the documents as released ([procedure](phase-9.1.md#14-publication-procedure)).

---

## Rhapsode 0.1.1, Public Preview

A correction release, mainly for group songs. Rhapsode is a local-first singing queue manager for Discord voice channels. It runs in your browser and does not connect to or automate Discord.

### Updating from 0.1.0

- **The hosted app already runs 0.1.1.** Export a backup from **Settings → Data & storage → Export saved backup**, and keep the file somewhere safe.
- **Your saved data moves to a newer format** the first time 0.1.1 saves. Version 0.1.0 cannot open it. If something misbehaves, the fix is a corrected newer version, so do not clear your browser's site data. The [user guide](https://github.com/soulthebard/Rhapsode/blob/v0.1.1/docs/user-guide.md#if-an-update-ever-misbehaves) has the steps.
- Backups made by earlier versions still restore.

### Changed

- **A completed group song now moves everyone in its cast to the end of the queue**, not only the singer whose turn it was. Waiting cast singers join the end behind the current singer, in the order they stood. The Song panel says beforehand who will move, and one **Undo** brings everything back. The cast is the record of who sang, so correct it before advancing if it differs.
- **You can keep the earlier behavior:** **Settings → Preferences → Group performance rotation → Rotate only the current singer**.
- **A cast singer on hold** stays on hold, and returns to the end by default. Every other placement is still offered.
- **The announcement lists waiting and held singers by their preferred names**, and by username when none is chosen. Now Playing and Next in Line are mentioned as before. A preferred name cannot mention anyone or change the message's formatting, so an `@` that a template puts directly before one is left out, with a note in the preview.

### Fixed

- **Reviewing a shared session or an imported announcement** on a wide screen could squeeze singer names into a very narrow column.
- **A session link that was changed after it was copied** now says that it contains a character Rhapsode does not use, instead of only that it is damaged. Nothing in the link is repaired for you.

### Sharing with someone on 0.1.0

A shared session needs 0.1.1 only when a held singer is due to return to the end after a group song. Version 0.1.0 refuses such a link or file as unsupported. Other sessions still open in both.

### Tested and not tested

- **Checked by the project** in current Chromium (the engine of Chrome and Edge) on Windows, which is the only engine its own tests run, including the hosted app and an upgrade from 0.1.0 with fictional data.
- **Checked by the owner on the hosted app with their own saved data:** singers, queue, Holding, templates, songs, history, appearance and preferences came through the upgrade intact, copied announcements use preferred names, and a saved change survived a reload.
- **Checked by the owner on a local build of this version:** group rotation in both settings, Holding, Undo, preferred names, and the shared session review on a 4K monitor.
- **Reported by the owner for version 0.1.0, not for this version:** thirteen manager workflows in Floorp 12.21.4 on Windows 11, among them running real singing sessions, both wheel modes with sound and native fullscreen, copying announcements, session links, full backup and restore, and the readiness timer; and use of Chrome Mobile and Quetta on physical phones.
- **Not tested:** Firefox itself, Safari, tablets, other desktop operating systems and screen readers.

### Known limitations

- **The song wheel on a phone** hides song titles when many songs are shown, such as all 40. They show with fewer, such as one saga, and turning the phone sideways does not bring them back.
- **Session files sent through Discord** can be shown in a way that makes downloading them unclear.
- **Accessibility has not been audited.** Rhapsode makes no accessibility conformance claim.
- **Discord rendering.** How a copied announcement and its mentions look in Discord is not verified across Discord clients.
- **Rhapsode does not enforce any server's rules.** What the queue does stays your decision.
- **The bundled song list** is a working baseline and has not been checked against an authoritative source. You can edit it.

### Reporting a problem

Use whichever you prefer: [open an issue](https://github.com/soulthebard/Rhapsode/issues) on GitHub, or contact [soulbrother_a](https://discord.com/users/281928630643326987) on Discord (if the profile link does not open, search for the username `soulbrother_a`). The same links are in **Settings → About & support**. Say what you did, what you expected, what happened, and your browser and device. Please do not attach a backup, a session file or a session link, and describe the problem with invented names instead of real usernames or IDs.

### Not affiliated

Rhapsode is an independent tool and is not affiliated with or endorsed by EPIC, ILIUM or Discord.
