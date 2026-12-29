# Rhapsode user guide

A short guide for singing-queue managers. For how the project is built and verified, start with the [README](../README.md).

Rhapsode is an independent tool. It is not an official product of EPIC, ILIUM or Discord, and it is not affiliated with or endorsed by them or by the owners of any music or characters it names. It does not connect to Discord.

## What Rhapsode does

Rhapsode is a dashboard for one person running a singing queue in a Discord voice channel. It keeps the queue, tells you who is up and who is next, writes the queue announcement you paste into Discord, helps you pick a song and cast a group performance, and has a song wheel for choosing a song. Participants keep using Discord as usual. Nothing happens in Discord unless you paste it there yourself.

## Open it

Use <https://soulthebard.github.io/Rhapsode/> in a current desktop browser. There is nothing to install and no account. The song wheel also has its own public page, <https://soulthebard.github.io/Rhapsode/wheel/>, which anyone can open.

Rhapsode saves in your browser as you work. See [where your data lives](#where-your-data-lives) before you rely on it.

## Manage a queue

- **Add singer** adds one singer, or **Several** at once from a pasted list.
- The singer at the top is **Now playing**, and **Next in line** is shown beside them.
- **Advance** moves to the next singer, and after a group song it moves everyone who was cast to the end too ([group songs](#after-a-group-song)). **Skip** moves the current singer to the bottom or to Holding. **Hold** puts them in Holding, a list for singers who are away, and **Return** brings them back. **Boot** removes a singer from the session. **Remove after turn** removes them once their turn ends.
- Drag a singer to reorder, or use the menu on a row for the same change from the keyboard.
- **Undo** reverses the last queue change. It lasts until the page is reloaded or closed.
- The **readiness timer** counts down to a deadline you can start for Now playing. When it runs out it only tells you. It never removes anyone.
- **Clear queue…** is in the Queue header's **⋯** menu (**Queue options**). It removes Now playing, everyone waiting and everyone on hold, after a confirmation that counts them. Your directory, history, templates, songs and settings stay, and **Undo** brings the whole queue back as one step. It is unavailable, and says why, when there is no one to clear. **New session…** is in the **Session** menu in the header, with its own confirmation. Clear queue keeps the count of songs performed.
- **Reset performance counts…** is in the same **⋯** menu and shows how many songs are counted for this session. After a confirmation it sets the count to zero, so the wheel's **Skip performed songs** starts over. It leaves the queue, Holding, the selected song and cast, and everything else as it is, keeps the completed songs in your saved data, and **Undo** puts the count back.

## Add and recognize singers

Discord usernames are the main way a singer is shown. A singer can also have a saved Discord ID and aliases, which help Rhapsode recognize the same person again. Rhapsode keeps a **Directory** of singers across sessions. When you type a name it suggests matches, and it asks before it treats two names as one person. A Discord ID is the one thing it treats as certain, so add it when you have it. It is optional, and the app works without it.

**Aliases and the preferred name.** A singer has one list of aliases and one **preferred name**, chosen from the aliases or the Discord username. The Add singer form has an optional **Alias**; when you give a new singer one, it becomes their preferred name, and the queue shows it with their `@username` in small type beside it. With no alias, the queue shows the Discord username. A later alias never replaces the preferred name. To change it, open the singer's **⋯** menu, choose **Edit singer…**, add, edit or remove aliases, and pick the preferred name, or **Show the username**. Removing the preferred alias goes back to the username. Every alias, preferred or not, finds the singer in search and autocomplete. The Now Playing, Waiting and Holding lists, the cast dialog, the cast announcement and the waiting and Holding lists of the queue announcement use the preferred name. Changing it never moves anyone, and never changes the queue order, the timer or a cast.

An alias keeps the capitalization you type, so `Soul the Bard` stays that way in the queue, in the Directory, in a backup and when you restore it. Searching and matching ignore capitalization. Typing `soul the bard` finds the same singer, and an alias that repeats another only by capitalization counts as a repeat, so it cannot create a second record. Discord usernames are always lower case, as Discord stores them. **Singers.** In the **Singers** section, **Add singer** saves a singer in the Directory with a username, an optional Discord ID and aliases, without adding them to the queue. A username or alias that already names someone, or an ID that is already saved, is refused with an explanation. **Older data.** Earlier versions kept a separate nickname. When older data is opened, or an old backup restored, each nickname becomes one of that singer's aliases, and nobody's shown name changes. A nickname that would clash with another singer's name is not decided for you: the Directory lists it as **Nickname to review**, with **Add to aliases** and **Remove nickname**.

## Copy the Discord announcement

The preview shows the exact text before you copy it. **Copy** copies it. **Advance & Copy** moves to the next singer and copies the new announcement in one step. If the copy fails, **Retry copy** uses the same announcement. **Edit template** changes the wording.

Now playing and Next in line mention the singer by Discord ID when one is saved, and by `@username` when not. Nobody else is mentioned. Waiting and held singers are listed by their preferred name, or their username when none is chosen. A preferred name never mentions anyone or formats the message, so an `@` your template puts right before one is left out, and the preview says so. The group **cast** is written by each singer's preferred name, as you saved it, and mentions nobody, so it works on a server that limits mentions. If you want the cast to ping, put `{{cast_mentions}}` in your template instead of `{{cast}}`. A template you saved earlier that uses `{{cast}}` now shows names, not mentions. Whether a pasted mention notifies the person depends on the Discord client. Rhapsode cannot tell you that. If you already post a queue announcement, **Import Discord announcement…** in the **Session** menu can turn it into a template. The `{{wheel_link}}` line links to the Rhapsode song wheel, <https://soulthebard.github.io/Rhapsode/wheel/>, unless you choose otherwise under **Edit template**, in **Song wheel link**: **Rhapsode wheel** (the default), **Custom address** (for example an external wheel such as GiraWheel, used exactly as you saved it), or **No wheel link**, which leaves the line out without changing your template. An old saved GiraWheel link that matched the previous default exactly now follows the Rhapsode wheel, and any other address you saved is kept.

The built-in **Default queue format** ends with a HOW TO QUEUE section that tells people which reaction to use: 🎤 to join, 🚪 to be removed, ⏸️ to be put on hold and ▶️ to be taken off hold. These are plain emoji any server can use without Nitro. They are wording only: Rhapsode does not read Discord reactions, so you still add, hold and remove singers yourself. A template you saved or imported keeps its own wording, and choosing **Default queue format** in **Edit template** gives you the current default to start from.

## Choose a song and cast a group

The Song panel holds the bundled song catalog. Typing in its search lists the song whose title matches first (exact, then a title that starts with what you typed, then one that contains it), then songs that only feature that character or match another detail, each group in catalog order. Confirmations of queue actions, such as putting a singer on hold, appear as a small message, in the empty middle of the bar with Undo and Advance (or in the bottom corner when the window is too narrow for that), that disappears after a few seconds and has its own Undo link. Errors stay on screen until you deal with them. Choose a song for Now playing: highlight one in the list, and press **Choose**, which sits beside the highlighted song (it wraps beneath the title in a narrow panel). Highlighting, searching and filtering never choose anything. If the singer already has a group cast, the row says so before a different song would clear it. Then mark the performance **Solo** or **Group**. For a group, **Cast** opens a dialog where you assign singers to the song's roles, and the cast can be copied into the announcement. The dialog begins with **Parts for** the person now playing: check each character they sing, then fill the other roles below. You can skip it. The boxes and the role list are the same cast, so a change in one shows in the other, others can share a role, and nothing is saved until **Save and copy cast**. Songs, sections and roles can be edited in **Songs**. The catalog is a working baseline and has not been checked against an authoritative source.

### After a group song

When **Advance** completes a group song, everyone in the saved cast goes to the end of the queue with the current singer, in the order they stood. Other singers keep their order. The Song panel says beforehand who else will move, and one **Undo** brings everything back, including the song and its cast.

- The cast is the record of who sang. If someone dropped out or joined in, correct the cast before you advance.
- A cast singer who is not in the queue is not added to it. If everyone waiting is in the cast, the first of them goes up next and the current singer goes last.
- A cast singer on hold stays on hold. When you **Return** them, **Bottom** is already selected, whatever your Holding preference, and you can still choose any place.
- Solo songs, turns without a song, **Skip**, **Hold**, **Boot** and changing the song move nobody else.

To move only the current singer, as earlier versions did, open **Settings → Preferences → Group performance rotation** and choose **Rotate only the current singer**. Check the rules of the server you run the queue in.

## The song wheel: Spin and Pick 3

Open **Song wheel** from the bar at the bottom of the Song panel. It is a small picture of the wheel that opens the real one, and it grows to use the free room while a song is chosen and stays a compact bar while you browse or change the song.

- **Spin** picks one song. Every spin lasts three seconds.
- **Pick 3** draws three different songs, shown as three darts landing on the wheel and as a numbered list. Settings has a speed (Deliberate by default) and a motion choice (Follow system by default). Reduced motion and No animation show the result without the throwing.
- **Filters** choose which songs are on the wheel. **Link to this selection** gives a link to the public wheel with those songs.
- **Skip performed songs**, among the dashboard wheel's filters, leaves off songs by what has been sung. **Off** is the default. **Entire session** leaves off every song performed this session. **Recent performances** leaves off the songs of the last N performances, with the number you choose: repeats count, and a song comes back by itself once it is old enough. A performance is a completed turn that had a song selected. Unlike the checkboxes, this choice is saved and applies to every turn. You can still choose any song by hand.
- **Off the wheel.** The button beside the song count, such as *12 songs off the wheel, 2 performed*, lists what is left out and why. If too few songs are left to spin, the wheel says so and does not put any back by itself.
- **Songs you add** to the catalog start unchecked on the wheel. Check the ones you want in the filters. Like every wheel filter, the choice lasts until the turn changes. You can always choose an added song by hand in the Song panel.
- A finished draw selects its song (Spin) or waits for you to select one of three (Pick 3). The action is in the selected result's own row, also for earlier results: **Choose** on the dashboard's wheel, which commits that song and closes the wheel, and **Copy** on the public wheel, which copies the title and says **Copied** for a moment. Selecting a result alone never chooses or copies anything. When the wheel and the results are stacked (a narrow window or large text), the latest results scroll into view when a draw ends, without moving focus.
- The wheel's sound has a few tick styles and a mute button. Both are saved on this device.

The public wheel is a separate page. It never reads or shows your queue.

## Share a session

The **Session** menu in the header has **Share session…**, then **Import session file…**, **Export session file** and **Import Discord announcement…**, then **New session…**. **Share session…** makes a link of the current session, so another manager can take over. **Copy session link** copies the link, and **Export session file** saves the session as a file. The other manager reviews the session before it replaces theirs, and **Import session file…** opens a file.

A link holds the session in its address, so anyone who has the link can read the usernames and Discord IDs in it. The link opens at the address it was made on. It carries the session only, not your directory, templates or settings. For those, use a backup. After a performance count reset, it carries only the songs counted since.

A link has to arrive exactly as copied. If someone is told it is damaged, or that it contains a character Rhapsode does not use, send a fresh copy without editing it, or send a session file. Autocorrect, a spell checker or a partial copy can change a link. A session in which a held singer is due to return to the end after a group song needs a Rhapsode version with group rotation: version 0.1.0 refuses it as unsupported.

## Back up and restore

In **Settings**, under **Data & storage**, **Export saved backup** writes a JSON file of everything Rhapsode has saved: the session, directory, templates, songs and settings. **Restore JSON backup** reads one back. It replaces what is saved at that address, after a confirmation. A full backup is not a session export: a session export or link holds only the current session, and none of the directory, templates, songs or settings. A backup contains Discord usernames and IDs, so keep the file private.

Device preferences, such as the wheel's tick sound and Pick 3 speed, belong to the device and are not in a backup.

## Where your data lives

Rhapsode has no server and no account. Everything is saved in your browser, on your computer, for one browser profile and one web address.

- A different browser, a private window, another computer or a cleared browser profile starts empty.
- The hosted address and a local copy run with `npm run dev` are different addresses, so each has its own data.
- Clearing site data or browsing data for the site deletes it, with no copy elsewhere.
- Anyone using your browser profile can open it.
- Other pages published under `soulthebard.github.io` share this browser storage. Rhapsode keeps its own named data there, but do not publish other projects at that address if that matters to you.
- Export a backup before you clear data, switch browsers, or try anything you are unsure about.

### Moving data you saved locally to the hosted app

1. At the address where the data is, open **Settings** and choose **Export saved backup**.
2. Open <https://soulthebard.github.io/Rhapsode/>, then **Settings**, then choose **Restore JSON backup** and pick that file.
3. Check the confirmation, then choose **Replace saved data**. It replaces everything saved at the hosted address.
4. Keep the original data and the file until the hosted copy looks right.

Updates to the hosted app keep what you saved there. The app reads saved data from earlier versions.

### If an update ever misbehaves

- **Export a backup first**, from **Settings**, whenever the app opens. Keep the file somewhere safe. This is the copy that matters.
- **Do not clear the site's data or your browser profile as a fix.** That deletes the only copy of what you saved. A misbehaving update does not remove saved data, and it stays in the browser until you remove it.
- **A newer version saves its data in a newer format, and an older copy of the app cannot open it.** An older copy then shows **Recover saved data** instead of the dashboard. Your data is still there, unchanged, and opens again when a current version is served. This is why the fix for a bad update is a corrected newer version, and not a return to an older one. **On that screen, do not choose Reset unreadable data, and do not restore a backup,** because each replaces what is saved. **Export raw recovery data** is safe if you want a copy. Wait for the correction, then reload the app.
- **To move to a corrected version or another address,** use **Restore JSON backup** in the corrected app. It reads backups made by earlier versions.
- If the app will not open at all and you have no backup, ask for help before you change anything.

## Browser support and known limits

- **Tested by the project:** current Chromium (the engine of Chrome and Edge) on Windows. That is the only engine its own checks run.
- **Reported by the owner for version 0.1.0:** successful use in Floorp 12.21.4, a Firefox-based browser, on Windows 11, of queue management in real singing sessions, singer registration and identity editing, song selection and group casting, Spin and Pick 3, wheel sound and mute, native fullscreen and Escape, copying announcements, session link export and import, full backup export and restore, saved data across reloads and updates, themes and custom palettes, and the readiness timer. Chrome Mobile and Quetta were also used successfully on physical phones.
- **Not tested:** Firefox itself, Safari, tablets, other desktop operating systems, and screen readers. They may work, and they have not been checked. Copying needs a secure (HTTPS) address, which the hosted address is.
- **On a phone, the wheel's song titles disappear** when many songs are shown, such as all 40, and come back when fewer are selected, such as one saga. Turning the phone sideways does not bring them back.
- The layout is designed for a desktop window about half a screen wide. It is usable on narrow windows, but it is a desktop tool.
- No claim is made that Rhapsode meets any accessibility standard. Keyboard use and text scaling were checked in Chromium, and a screen-reader walkthrough has not been done.
- How a copied announcement and its mentions behave in Discord has been tried by the owner on a limited basis and is not verified across Discord clients.
- The project checks sound and the browser's own fullscreen behavior in Chromium only. The owner's Floorp report above covers the wheel's sound and mute controls and native fullscreen.

## Report a problem

Use whichever you prefer. Open an issue at <https://github.com/soulthebard/Rhapsode/issues>, or contact [soulbrother_a](https://discord.com/users/281928630643326987) on Discord (if the profile link does not open, search for the username `soulbrother_a`). Both are also under **Settings → About & support**. Say what you did, what you expected, what happened, and your browser and device. **Do not attach a backup, a session file or a session link, or post real usernames or Discord IDs.** Describe the problem with invented names instead.
