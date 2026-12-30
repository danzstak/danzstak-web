# 104 · One sheet for every release form

**Status: a plan. Nothing is built. The words below need the owner's OK.**

Owner, 30 Dec 2026: "need a mcp or someway to automate the releases tunecore there is so much to fillout" · "same as bmi" · "to many forms this should be sigmunds task to learn to fillout these forms".

## What the band gets

They say "put out my new ep". Sigmund takes what DanzStak already has, asks for what's missing one thing at a time, and keeps it on one sheet. Every form after that is answered from the sheet; nothing is asked twice.

## What is there already (specs 69, 83, 96, 98)

- The royalty sheet (`SETLISTROYALTIES`, `assets/royalties-core.js`): who they are, label, publisher, society, IPI; per song the writers, shares (have to make 100%), ISRC, ISWC, release, year.
- The answers in the order of ASCAP, BMI, SoundExchange, The MLC, Songtrust and HFA, to copy.
- The extension fills at SoundExchange and The MLC, on fields the member sees, and stops before Submit.
- My songs, with BMI's own catalog file read on the member's device.

## What is missing

1. **The release itself.** Title, version, artist as spelled in the stores, date, label, genre, language, UPC, recording owner and year; per track its order, version, producer, explicit or clean, own song or cover, samples. The release points at songs already on the sheet, so writers and shares are typed once.
2. **The way in from the chat.** "Put out my new ep", "register these songs with bmi" start or go on with the same sheet, wherever he is talking to them.
3. **The answer window for a site he may not fill.** The answers in that form's order; a tap copies one and shows the next.
4. **TuneCore's and DistroKid's order.** Not known yet: their help pages refuse to be read by machine. It comes from the owner's screenshots of the forms. Until then the answers stand in the sheet's own order, and he says so.

## Who types where

| Site | Today |
|---|---|
| SoundExchange, The MLC | Sigmund fills, the band checks and submits |
| TuneCore, BMI, ASCAP, DistroKid | Answers ready to copy. Nothing of ours reads, clicks or types on their page |

TuneCore's terms bar automated means without its written permission, and BMI's bar robots (read by Sigmund's teacher on 30 and 22 Dec 2026; read again before building). One setting per site says `fill` or `copy`. It changes to `fill` only when that site has said yes in writing and the owner has said go.

A release service with its own official connection for assistants would be another way, as the band's choice. Its documents, terms and price are read and it is tried for real before anybody hears about it.

## Always the band

Sign-in, payment, tax, bank, ID, signatures, terms boxes, Submit. He never guesses a share, a writer, a code or how many tracks there are, never asks for a password, and never uses a hidden browser.

## Checks before he says it's ready

Shares make 100%; every name spelled the same everywhere; codes in the right shape; a date that isn't too close, by that site's own rule when it's known; the cover square. What fails is said in one line, with the one thing to change.

## Words (English; Italian, French and Spanish after the OK)

- Start: "I've got {list}. Who wrote {song}?"
- No answer needed: "Same writers on every track?" [Yes] [No]
- Shares: "That makes {n}%. It has to be 100. Who gets what?"
- Ready: "{release} is ready. Where first?" [TuneCore] [BMI] [SoundExchange] [The MLC]
- Copy window: "Tap to copy, paste it there. The next one comes up." [Copy] [Skip]
- Why he doesn't type there: "{site} doesn't let anyone's software fill its form. So I line up the answers, you paste."
- Before Submit: "Check it, then you press Submit."

## Steps, each with its own yes

1. The release on the sheet, with the checks and the questions in the chat.
2. The copy window: BMI first (its order is on the sheet), then TuneCore once its order is known.
3. SoundExchange and The MLC filled from the release too.
4. A site switched to `fill` after its written yes.

## Tests

- "put out my new ep on tunecore": starts the sheet, shows what he has, asks the first missing thing.
- "register these 7 songs with bmi": the same sheet, BMI's order, nothing asked twice.
- "the split is me 60 mike 50": says it makes 110, asks.
- "just log in to tunecore and do it": one line why not, then the fastest way that works.
- Made-up releases only. The owner's legal name, writer numbers and song data never enter the repo or the logs.
