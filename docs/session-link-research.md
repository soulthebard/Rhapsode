# Session links: compact encoding

Status: **implemented** as link encoding 2 (compact share format 1), approved by the project owner on 2026-12-01. URL shorteners and encrypted remote storage were deferred, not rejected, and nothing in this document sends session data anywhere: every figure comes from fictional, seeded sessions.

## What was built

A link is `#session=<encoding>.<data>`, where `<data>` is base64url over a zlib-wrapped deflate (the platform's `CompressionStream("deflate")`) of a text. The encoding number says what the text is:

| Encoding | The text | Made by | Read by |
| --- | --- | --- | --- |
| `1` | A session file's JSON (version 2, or version 1 for older files) | Every build before this change. Still available to the code as `encodeSessionLink(…, "1")` for tests and comparison | Always. Existing links keep opening |
| `2` | **Compact share format 1**: positional JSON arrays, with no key names | Every new link | This build and later |

Both end in the same validator, `decodeHandoff`, that checks a session file: singer and ID rules, duplicate identities, the 500-singer limit, performance and cast references, and the catalog's references. Compact text is first rebuilt into the session file's own shape by `fromCompact`, which checks every array's length and every value's type and says only that the link is not valid when one is wrong. Nothing is guessed on the way back, and no information is dropped: the round trip of every sample session, including removal marks, return positions, Discord IDs, guests, a Group cast, performance-specific roles, history and custom catalog records, equals the original. Session files are unchanged, still the fallback for sessions too long for a link, and still validated by the same code.

The limits are the earlier ones: 500 singers, 128 KiB of decoded text (applied while inflating, so a small link that expands is stopped), and 16,000 characters after `#session=` (a longer session gets no link and is directed to a session file). A link that exceeds Discord's 2,000-character standard message still shows the existing warning. Code: [compact-session.ts](../src/storage/compact-session.ts), [session-handoff.ts](../src/storage/session-handoff.ts), [url-fragment.ts](../src/storage/url-fragment.ts).

Compact share format 1 is `[1, createdMs, active, held, guests, performance, performedSongIds, catalog]`, where a row is `[username, discordUserId | 0, removalMark, heldFrom]` with trailing defaults left out, a performance is `[1 solo | 2 group, songId, [[characterId, [singer…]]…], [[id, name, [singer…]]…]]`, and the catalog is four lists of positional records. The layout is documented at the top of `compact-session.ts`. A future format number is refused with its own message, and a build from before this change shows its existing "encoding is unsupported" message for a new link, so a recipient with an old tab open is told to reload rather than shown a wrong session.

**Compact share format 2** (Phase 9.1) is format 1 with a fifth element on held rows, the mark to return to the end. It carries a version 3 session and is written only when a held singer has the mark, so other links stay format 1. See the [record](phase-9.1.md#8-persistence-and-sharing).

Preferred display names (`displayAlias`) and aliases are local directory preferences. They are not part of the handoff, the compact text, the link or the session file, and importing a session never sets or changes them on a singer who already exists. They survive a refresh and a full backup and restore.

## Reproducing the results

```
npm run bench:links
```

runs [session-link-benchmark.test.ts](../src/storage/session-link-benchmark.test.ts) and prints the table below. The same file runs in `npm test` and asserts what the format depends on (round trips in both encodings, the compact link shorter for every sample, a typical saving, determinism). Sessions come from [session-link-samples.ts](../src/storage/session-link-samples.ts), a seeded generator: usernames are built from random syllables, separators, digit runs and prefixes, 2 to 32 characters, with 17 to 19 digit random Discord IDs for 80% of singers; about 8% of singers carry a removal mark; held singers have return positions; Group sessions cast the real EPIC song with the most roles from the bundled catalog, with some roles shared by two singers, plus guests, performance-specific roles and custom catalog records where noted. The same seeds give the same numbers on every run. The generator's names are less patterned than the research draft's, which is why the figures below are lower than the draft's.

## Results

Whole-link lengths use the deployed address, `https://soulthebard.github.io/Rhapsode/` (39 characters) and `#session=` (9). "Payload" is what follows `#session=`, including the `1.` or `2.`. "File B" is the session file's size, and "compact B" the compact text's, both before compression.

| Session | Rows | File B | Compact B | Payload 1 | Payload 2 | **URL 1** | **URL 2** | URL saved |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Small: 6 singers, Solo | 6 | 544 | 222 | 434 | 225 | 482 | 273 | 43% |
| Typical: 30 singers, Solo, 6 songs played | 30 | 2,238 | 1,225 | 1,193 | 932 | 1,241 | 980 | 21% |
| Typical Group: 30 singers, cast, 3 guests, custom song | 33 | 2,917 | 1,642 | 1,556 | 1,206 | 1,604 | 1,254 | 22% |
| Large: 120 singers, Group | 124 | 8,618 | 4,882 | 3,862 | 3,322 | 3,910 | 3,370 | 14% |
| Limit: 500 singers | 500 | 30,606 | 17,394 | 12,209 | 11,060 | 12,257 | 11,108 | 9% |

Singers that fit in one 2,000-character Discord message (typical queue, Solo, six songs of history, three seeds): encoding 1 **63 to 67**, encoding 2 **78 to 84**, about a quarter more. Sessions of 500 singers still fit under the 16,000-character link limit in both encodings with these samples, but not in a Discord message.

## What the numbers say

1. **The saving shrinks as sessions grow, and it is smaller than the research draft's estimate.** The draft reported about 40% at typical size using more predictable names and without characters' IDs in the casts. With these samples a short session saves 43% and a typical one about a fifth, falling to about a tenth at 500 singers. The reason is the same in every row: compression already removes repeated key names in a long list, so what compact JSON removes is the fixed overhead (keys, the ISO timestamp, the structure), and what is left is usernames and 17 to 19 digit random IDs, which no format can shrink much.
2. **Real usernames may compress slightly better or worse than these.** The generator avoids tidy repetition on purpose, so these figures lean toward the pessimistic side for names. The ID digits are random in both.
3. **It costs no dependency, no backend and no new hosting.** A second codec and its tests are the whole maintenance cost.

## Options that were considered and not taken

Measured earlier on a research draft (Node 26 and Chromium 159, one run): raw deflate saves 8 characters and the checksum with it; an 80-symbol URL alphabet would save about 5% but uses punctuation that Discord's link detection may treat as the end of a link (untested); a hand-packed binary layout was within about 4% to 7% of compact JSON from 30 singers up; Brotli would save about 10% on JSON but this Chromium offers only `deflate`, `deflate-raw` and `gzip`; a preset dictionary helps small sessions a lot but needs a JavaScript inflate library and a dictionary that must never change. None is worth its added complexity.

**Deferred by the project owner:**

- **A self-hosted URL shortener** gives a link of about 25 to 30 characters but sends every username and ID, in plain text, to a server that must be run, backed up and kept up for every link to work.
- **Temporary storage with client-side encryption** gives a link of about 73 characters whatever the size and could keep names off the server, but needs a hosted API with storage, expiry, rate limits and abuse handling, which breaks the local-first, no-backend rule.

Either would need a new approval. Session files remain the answer for sessions that do not fit in a link.

## Limits

Measurements are from seeded fictional data in Node 26 and Chromium 159. Firefox and Safari were not run; the format keeps the zlib `deflate` that encoding 1 already used, so no new browser capability is needed. Discord's handling of long links was not tested (see the [backlog](backlog.md)). The whole-link figures assume the deployed address, so another address changes them by its own length.
