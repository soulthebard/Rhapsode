# Release notes: v0.1.0, Public Preview

This is the text of the [v0.1.0 release page](https://github.com/soulthebard/Rhapsode/releases/tag/v0.1.0). Its links to repository documents are pinned to the `v0.1.0` tag, so they show the documents as released, and its links to the application are live.

---

## Rhapsode 0.1.0, Public Preview

Rhapsode is a local-first singing queue manager for Discord voice channels. It keeps track of singers, prepares queue announcements, helps assign roles for group performances, and includes a song wheel. It runs in your browser and does not connect to or automate Discord.

This is its first public preview. It was built for the EPIC/ILIUM singing community and can be used for other karaoke and singing sessions.

### Try it

- [Open Rhapsode](https://soulthebard.github.io/Rhapsode/)
- [Open the song wheel](https://soulthebard.github.io/Rhapsode/wheel/)
- [User guide](https://github.com/soulthebard/Rhapsode/blob/v0.1.0/docs/user-guide.md)

### What you can do

- Keep one queue of singers by Discord username, with a held list, preferred names, drag or keyboard reordering, and undo.
- Copy a Discord announcement built from a template you can edit, after seeing its exact text. **Advance & Copy** moves the queue and copies in one step.
- Choose a song from a catalog you can edit, and mark it Solo or Group. For a group, cast singers into roles and copy the cast.
- Spin the song wheel for one song, or Pick 3 for three, with filters. The public wheel page works on its own.
- Use light or dark, with Laurel and Graphite foundations and an adaptive theme that follows the song's saga.
- Share a session as a link or a file, and back up the whole workspace.

### Before you rely on it

- **Your data is stored in your browser.** It belongs to one browser profile at one address and does not follow you to another browser or device. Export a backup from **Settings** and keep it somewhere safe. Backups contain Discord usernames and IDs, so keep them private.
- **Tested in current Chromium** (the engine of Chrome and Edge) on Windows, which is the only engine it has run in. Firefox, Safari, phones, tablets, other operating systems and screen readers have not been tested.
- **The hosted app is rebuilt whenever `main` changes**, so it can be newer than these notes.
- **If an update misbehaves, do not clear your browser's site data.** That removes the only copy of what you saved. Fixes arrive as a corrected newer version, and an older copy of the app cannot open data saved by a newer one. The [user guide](https://github.com/soulthebard/Rhapsode/blob/v0.1.0/docs/user-guide.md#if-an-update-ever-misbehaves) has the steps.

### Known limitations

- **The standalone wheel on a phone.** On one physical phone, the wheel's slices, pointer and lyre showed with the 40-song selection but the song titles did not. The wheel worked. It is an observation under investigation, not a confirmed browser defect, and it is planned for the next phase of work.
- **Accessibility has not been audited.** Keyboard use and text scaling were checked in Chromium, and a screen-reader walkthrough has not been done. Rhapsode makes no accessibility conformance claim.
- **Discord rendering.** How a copied announcement and its mentions look in Discord has been tried on a limited basis and is not verified across Discord clients.
- **The bundled song list** is a working baseline and has not been checked against an authoritative source. You can edit it.

Test results, the intermittent timing tests and the saved-data format are recorded in the [documentation](https://github.com/soulthebard/Rhapsode/blob/v0.1.0/docs/README.md) and the [backlog](https://github.com/soulthebard/Rhapsode/blob/v0.1.0/docs/backlog.md).

### Reporting a problem

Use whichever you prefer: [open an issue](https://github.com/soulthebard/Rhapsode/issues) on GitHub, or contact [soulbrother_a](https://discord.com/users/281928630643326987) on Discord (if the profile link does not open, search for the username `soulbrother_a`). The same links are in **Settings → About & support**. Say what you did, what you expected, what happened, and your browser and device. Please do not attach a backup, a session file or a session link, and describe the problem with invented names instead of real usernames or IDs.

### Not affiliated

Rhapsode is an independent tool and is not affiliated with or endorsed by EPIC, ILIUM or Discord.
