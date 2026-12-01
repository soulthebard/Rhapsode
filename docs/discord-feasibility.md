# Discord identity and mention feasibility

Research date: 2026-11-30.

This is a technical feasibility note, not authorization to add Discord integration. It distinguishes documented behavior from client behavior that still needs manual testing.

## Conclusions

### 1. Mention syntax in copied text

Discord documents ID-based user mention markup in message content. Its message examples use `<@USER_ID>`, and Discord has explained that clients render an ID reference such as `<@123456789>` as a user mention. The API's `allowed_mentions` field controls which mentions in app-authored message content are parsed and may notify users.

That evidence confirms how Discord represents and processes mentions in messages. It does **not** document a contract for what the desktop, browser, or mobile composer does when a human pastes the raw string from the clipboard. In particular, official documentation does not guarantee that pasted text will become a rich mention token before sending, will remain ID markup on send, or will notify the referenced person.

Therefore:

- Plain `@username` must be treated as display text, not a guaranteed mention.
- ID-based `<@USER_ID>` is the only plausible standalone-export form for a real mention. When this note was written it had to stay experimental until client testing passed. A first manual result is recorded [below](#manual-test-result-and-the-mention-rule-2026-12-01), and ID mentions are now always used when a singer has an ID.
- The exporter should preview the exact copied text and visibly distinguish ID mentions from plain labels.
- Manual entry remains required.

### 2. Username lookup from a user ID

Discord exposes an authenticated `Get User` API endpoint for a given user ID. Discord's API requires an authorization mechanism, and bot tokens and application secrets must not be embedded in a public static frontend. OAuth2 `identify` is documented for retrieving the authorizing user's own identity; it is not a general consent-free directory of arbitrary server members.

An official user-installed app is a narrower future option. Discord states that user-installed apps can be used across servers where the installing user has access, but cannot read general server/DM member information. When a person explicitly interacts with the app, the app can receive basic identity data. Discord user context commands also return a `resolved.users` object for the user deliberately targeted by that command.

Therefore:

- The standalone GitHub Pages app cannot safely turn arbitrary Discord IDs into usernames by itself.
- A user-installed app could support an explicit “send this selected user to Rhapsode” workflow without a server-wide bot installation, but it would still require an official Discord application, a public interaction endpoint/back-end component, secure credential handling, and a deliberate transfer into the local app.
- That extension would not provide passive server-wide lookup and is not required for the standalone product.
- Manual username and optional ID entry remains the baseline.

## Official sources

- [Discord Message Resource](https://docs.discord.com/developers/resources/message) — message mention fields, ID-based mention examples, and `allowed_mentions` behavior.
- [Discord engineering: How Discord Renders Rich Messages](https://discord.com/blog/how-discord-renders-rich-messages-on-the-android-app) — explains that Discord sends an ID reference like `<@123456789>` and clients render it as the current username.
- [Discord User Resource](https://docs.discord.com/developers/resources/user) — user object fields, `Get Current User`, and `Get User`.
- [Discord API Reference: Authentication](https://docs.discord.com/developers/reference#authentication) — supported API authentication mechanisms.
- [Discord OAuth2](https://docs.discord.com/developers/topics/oauth2) — scopes, token flows, secret handling, and prohibition on automating standard user accounts outside the bot/OAuth2 API.
- [Discord Application Commands](https://docs.discord.com/developers/interactions/application-commands) — user commands and the resolved target user data sent in an interaction.
- [Using Apps on Discord](https://support.discord.com/hc/en-us/articles/21334461140375-Using-Apps-on-Discord) — user-installed app availability and its member-data limitations.
- [Discord: Where can I find my User ID?](https://support.discord.com/hc/en-us/articles/206346498-Where-can-I-find-my-User-Server-Message-ID) — official manual ID-copy workflow using Developer Mode.
- [Discord: Automated User Accounts](https://support.discord.com/hc/en-us/articles/115002192352-Automated-User-Accounts-Self-Bots) — self-bots are forbidden.

## Manual test result and the mention rule (2026-12-01)

**Reported by the project owner:** a correctly formatted Discord ID mention, `<@USER_ID>`, was pasted into Discord and sent successfully.

**What this record does not contain.** The report did not give the Discord client, version, platform, or the account used, and the details the matrix below asks for were not supplied: whether the pasted text became a rich mention before sending, how the sent message rendered, whether the mention was clickable and opened the right profile, and whether the other account was notified. This is the owner's report. It was not reproduced or independently checked here, and no test was run by Rhapsode's developers in Discord.

**What it does and does not support.**

- It supports writing Now Playing and Next in Line as ID mention markup in the exported text.
- It does **not** establish that a notification is delivered. Delivery depends on Discord and the recipient's settings, so Rhapsode promises a mention in the text and not a notification.
- It does **not** establish that the markup works in every client. The browser and mobile clients, other desktop platforms, the cases in steps 6 to 8 below, and the other matrix steps are not recorded.
- Plain `@username` text is still only display text. It must not be described as a ping.

**What Rhapsode now does.** This replaces the first version of this decision, which made ID mentions the default for new installations and kept a setting for plain usernames. The setting was removed the same day.

- **Now Playing and Next in Line** are always written as `<@USER_ID>` when the singer has a valid saved Discord ID. This applies to every use of the current and next fields, in the default template, in saved custom templates, and in imported ones.
- **Without an ID,** the username follows an `@` exactly as it is saved, such as `@next_up.two`. It is not escaped. Underscores, periods, and every other character of the username are kept as they are. Names in the waiting and held lists keep the ordinary Markdown escaping, as before.
- **Nobody else is pinged.** Every other waiting and held singer is a plain name with no mention markup, whether or not they have an ID.
- **Discord IDs stay optional.** A missing ID is expected, so it raises no warning. The exact text shows which form each singer got. The reserved names `everyone` and `here` never get an `@`, and still raise a warning, so they cannot become a mass mention.
- **There is no setting.** The Mention format control and its experimental label are gone, and the template editor explains the rule in one sentence. The preview and the Exact text come from the same renderer as the copied text, so they cannot differ.
- **Saved data.** Snapshot version 5 no longer has a mention format. Versions 3 and 4 saved one. It is read, checked, and dropped when they migrate, and nothing else about the data changes. Backups from those versions restore the same way. **A manager who had chosen plain usernames will now see ID mentions for singers who have an ID.** That is the intent of this change, and it is the one visible effect on existing data. Version 5 data cannot be read by a build from before this change.
- The importer's Template only preview uses made-up singers with no IDs, so an invented ID never appears in text that could be pasted.
- Rhapsode makes no call to Discord, and there is no Discord API integration.

**Risk to check in Discord.** Because the fallback `@username` is not escaped, a username that Discord would read as Markdown could change how the announcement looks. A name with paired underscores, such as `a__b__c`, is the likeliest case. Nothing here shows whether Discord does this. It was not tested.

**Still to do** under the [manual tests below](#required-manual-discord-client-tests): record the client, version, platform, and date, and the rendered and notification results, and test the browser and mobile clients and steps 4 to 8. A plain `@username` with no ID is display text, and must not be described as a ping.

## Required manual Discord client tests

Use two consenting test accounts in a private test channel. Do not run these tests in a production community channel. Record Discord client version, platform, date, and result because composer behavior can change independently of the API.

### Mention paste matrix

For each applicable client (Windows desktop is required; browser and mobile are recommended):

1. Copy `<@TEST_USER_ID>` from a plain text editor, paste it into the composer, and note whether it becomes a rich mention before send.
2. Repeat using text copied through `navigator.clipboard.writeText`, which is the path Rhapsode will use.
3. Send the message and verify all of the following:
   - the recipient's username is rendered rather than literal markup;
   - the mention is clickable and opens the expected profile;
   - the target account sees Discord's mention indicator;
   - a notification occurs when that account's channel and notification settings permit it.
4. Repeat with the mention inside the proposed heading text and adjacent to Markdown.
5. Repeat with plain `@username` and confirm it is not misreported as a guaranteed ping.
6. Test a valid user who is in the server but cannot view the channel, and an ID for a user not in the server. Confirm how literal/invalid references render and whether any notification occurs.
7. Test a username change after the ID was stored; confirm that the sent ID-based mention renders the new username and still targets the same account.
8. Verify current/next mentions remain outside fenced or inline code, where mention parsing may be suppressed.

Pass condition set for enabling ID-based mention export by default, written before the first result above: the Rhapsode clipboard path produces a clickable mention for the intended account after send on the manager's supported Discord client, and it never targets a different account. Notification delivery is documented as conditional on Discord/user settings, so the UI should promise a mention, not a push notification.

### Optional user-installed app spike

Only if a future integration is approved:

1. Register a test application with User Install support and a user context command.
2. Install it to a test manager account, not the test server.
3. Invoke the command on a consenting second user in a server where the app is not server-installed.
4. Confirm the interaction payload includes the target user's ID and username in resolved data.
5. Confirm the command is unavailable or limited where Discord's permissions/context rules say it should be.
6. Prototype a secure, explicit handoff into the local Rhapsode directory without putting secrets in the frontend.

This spike must not use a personal Discord token, client scraping, or undocumented endpoints.
