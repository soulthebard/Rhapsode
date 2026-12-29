# Release notes: v0.1.2, Public Preview

This is the text of the v0.1.2 release page. Its links into the repository are pinned to the `v0.1.2` tag, so it describes the documents as released ([procedure](maintenance-0.1.2.md#publication-procedure)).

---

## Rhapsode 0.1.2, Public Preview

A small maintenance release from real karaoke sessions. Rhapsode is a local-first singing queue manager for Discord voice channels. It runs in your browser and does not connect to or automate Discord.

### Updating from 0.1.1

- **The hosted app already runs 0.1.2.** Export a backup from **Settings → Data & storage → Export saved backup**, and keep the file somewhere safe.
- **Your saved data moves to a newer format** the first time 0.1.2 saves. Version 0.1.1 cannot open it. If something misbehaves, the fix is a corrected newer version, so do not clear your browser's site data. The [user guide](https://github.com/soulthebard/Rhapsode/blob/v0.1.2/docs/user-guide.md#if-an-update-ever-misbehaves) has the steps.
- Backups made by earlier versions still restore.

### Changed

- **Songs you add are no longer put on the song wheel automatically.** Check the ones you want in the wheel's filters; the choice lasts until the turn changes, like the other filters. This also applies to songs you added before. You can still choose any song by hand, and the built-in songs are unaffected.

- **Skip songs already performed is now Skip performed songs**, with three choices: **Off** (the default), **Entire session**, or **Recent performances**, where you set how many. Your choice is now saved and applies to every turn; before, it was a checkbox that reset with each turn.

### Added

- **Check off the current singer's parts first.** The casting dialog now begins with the person now playing and a box for each role. Check any number, or none, then cast the others below as before.
- **See what is off the wheel, and why.** A button beside the dashboard wheel's song count lists the songs left out, such as ones performed recently or unchecked.
- **Reset performance counts**, in the Queue header's **⋯** menu. It sets the songs performed this session back to zero without touching the queue, the cast or anything else, keeps the completed songs in your saved data, and can be undone. **Clear queue** still keeps the count.

### Sharing with someone on 0.1.1

The session link and file formats did not change. After a reset, a shared session carries only the songs counted since.

### Tested and not tested

- **Checked by the project** in current Chromium (the engine of Chrome and Edge) on Windows, which is the only engine its own tests run, including the hosted app and an upgrade from 0.1.1 with fictional data.
- **Checked by the owner on the hosted app with their own saved data:** all eleven checks after the upgrade passed.
- **Checked by the owner** in a local build with invented data: added songs on the wheel, the performance count reset, the choices for skipping performed songs, the list of what is off the wheel and the current singer's parts in the casting dialog.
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
