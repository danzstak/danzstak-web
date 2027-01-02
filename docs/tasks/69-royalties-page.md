# 69 · Royalties: which sign-ups, one sheet, the forms, and a notice for every new release

**Since 1 Jan 2027 this page is for Manager and Server accounts only** (KNOWLEDGE-BASE, Accounts; `account-plan.mjs`). The release notice goes only to those accounts.

**Owner, 26 Dec 2026:** "to get royalties sigmund needs tro fill out these forms for artist, harryfox hfa, performance rights ascap or bmi, sound exchange, song trust, mlc," Asked whether to build the page with splits and writer numbers saved privately for each artist: "do your thing". Then: "everytime a user uploads a song to spotify or somewhere sigmund should send the usera notification to fillout the royalties forms", "give the links to the forms and fill them out", "the notification should open the sigmund chat and and sigmund tells users how to use the ext".

Everything below that isn't quoted is Claude's design.

## What was read on the organizations' own sites (26 Dec 2026)

| Organization | Form | Read | May Sigmund fill it? |
|---|---|---|---|
| ASCAP | https://www.ascap.com/join | The site refused the reader. Its own search text: free for writers, ID and a "liveness check", the writer applies in person | No: terms unread |
| BMI | https://www.bmi.com/join | Free for songwriters | No: terms (22 Dec) bar "robots, scrapers, framing mechanisms or similar devices" |
| SoundExchange | https://register.soundexchange.com/ | Free, no US citizenship needed; photo ID, birth date and gender, W-9 or W-8 (else 24% or 30% held back), bank details or a check. A manager needs a signed form per artist | Yes: terms (1 Mar 2016) bar automated copying of its ISRC search only |
| The MLC | https://portal.themlc.com/sign-up | Free. For writers who look after their own publishing. A writer doesn't need HFA to be paid. Bulk file: 300 rows, only with a publisher IPI | Yes: nothing against it found in its Portal terms (18 Apr 2026) |
| Songtrust | https://app.songtrust.com/signup | $100 once per writer, keeps 15% of performance and 20% of other royalties, registers with The MLC | No: terms (24 Aug 2026) bar "any robot, spider, or other automatic device, process, or means" |
| Harry Fox Agency | https://account.harryfox.com/apply | Writers who administer their own publishing; $100, up to 4 weeks, keeps 15% | No: terms (26 Feb 2026) bar "robots or intelligent agents" |

## What is built

- **`royalties.html`** (Music HQ → Royalties, in the Menu). A few questions, one at a time, then every organization once: sign up, you have it, only if you want it, not for you now, and why. Never two that claim the same songs.
- **One sheet**, saved for the member only (`SETLISTROYALTIES` in their own rows, through `/set-lists`): names, society numbers (IPI, and ISNI since 30 Dec 2026), songs, writers, shares, ISRC, ISWC. In Download my data; deletable on the page; erased with the account. There is no field for a Social Security number, tax, bank, ID, birth date, address or password, and an SSN pattern typed as an IPI is refused.
- **Each organization's page:** the form's link, the answers (tap to copy), what only the artist does, and each song's rows. A song is ready when the shares make 100% and someone wrote the music.
- **The MLC's bulk file:** its column headings aren't published, so the artist picks their own blank copy; it is read on the device, and the songs are put in its order to paste. A required column it doesn't know is named.
- **Filling:** the extension (1.6.0) takes the sheet on a tap and fills names, titles and codes on SoundExchange and The MLC. Never a share, a role, a co-writer's or publisher's part, ID, tax, bank, a signature or Submit. With two writers on a song it leaves the writer boxes to the artist.
- **The notice:** the hourly schedule (`release-watch.mjs`) looks up each member with a published EPK once a day in the public catalogs of Deezer and Apple Music, where distributors send the same release as to Spotify. Spotify isn't read: its terms bar automated reading. An act is found by its Deezer or Apple Music link, or by its exact name only when that artist also has a record the EPK names. A release out in the last 30 days that isn't on the sheet yet gives one notice, one a day at most, with a switch on the Royalties page. A tap opens Sigmund's chat over the sheet with the song: he says how to use the extension (or how to copy, when the browser doesn't have it), at no cost of a question.

## Not tried, not built

- **The real forms behind sign-in were not seen.** SoundExchange and The MLC show their fields only after an account starts, so filling was tested on made-up forms. The first real try is the owner's.
- The extension isn't in the Chrome Web Store until the owner submits it. Until then the chat tells people how to copy.
- A release only on Bandcamp, SoundCloud or Spotify gives no notice, and neither does an act with no published EPK.
- Filing a claim, checking a payment and signing in for the artist are never done.
