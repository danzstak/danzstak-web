# 106. A band's booking mail

Owner, 31 Dec 2026: "every account that books a show should get the email address", "that is connected to sync. if the user replays back the club it comes from sync", "they dont get an email until they have bought credits to book", "user does not know the email addy", "so they cant use it like a gmail".

- **The address:** `<name>@book.danzstak.com`, made when a paid order for booking credits comes in (`band-mail.mjs`). Free credits don't make one. The band never sees it: clubs see it as the sender, the band works in SYNC.
- **In:** `infrastructure/booking-inbound`. Spam, virus and sender checks first. Attachments aren't opened, links aren't followed.
  1. Reply to a pitch: the mail names the one it answers (`In-Reply-To`, `References`); the row `TOUR_MANAGER#PROVIDER_MESSAGE` holds its thread (`thread.mjs`). Only a pitch of that same band counts. From another address than the club's, the message starts with `From: …`.
  2. No such name: a club with one open pitch lands in that thread, by its address.
  3. Anybody else opens a new thread, 100 a day for each band.
  - The old `<64 characters>@reply.danzstak.com` addresses keep working. A band without an address still sends with one.
  - Automatic mail is dropped, except from the club itself to a pitch ("away until Monday").
  - Nothing is dropped in silence: one log line, `Booking mail not kept {"why":"…"}`, with no address, name, token or word.
- **Out:** pitches and answers go out from the same address. An answer names the pitch, so the club's mail program keeps them together.
- **Language:** DanzStak's own lines, the button and the opt-out follow the language of the email (`mail-words.mjs`: en, it, fr, es; English for any other). The postal address stays.

**Going live, in this order:** (1) `DANZSTAK-Booking-Inbound` in us-east-1, (2) the Auth API. The other way round, answers from a colleague's address would open a new thread instead of the pitch's.

**Not built:** the club's town choosing the language of the pitch, both texts side by side, the club's answer shown in the band's language with the original a tap away, the count of dropped mail in the morning check.
