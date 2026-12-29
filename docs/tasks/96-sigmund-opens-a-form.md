# 96. Sigmund opens a form on the laptop

Owner, 28 Dec 2026, from the phone: "I am gonna ask it to open the uspto and start an application for a trademark", "Then check in all the royalties reporting services", "The server should take over my computer and open the browser to fill out those forms".

## Part 1, built: he opens the page

- Typed in the chat, read by the one door (`sigmund-turn.mjs`, next `open`). One page from the list in `sigmund-opens.mjs`: the USPTO's name search and Trademark Center, ASCAP, BMI, SoundExchange, The MLC, Songtrust, HFA, and DanzStak's trademark and royalty sheets.
- DanzStak tells the laptop a short name. The addresses stand in the app (`PAGES` in `link/src/lib.rs`), so nothing in a chat, a page or a file can send it elsewhere. A test holds the two lists the same.
- It opens in the person's own browser, once for each ask, within two minutes or not at all. Stop, "this isn't the band" and a lockdown open nothing.
- The phone says "open" only when the laptop said so. Off, or with an app before 0.6.0, the phone shows the address as a button.

## Part 2, not built: he fills in what he may

- The extension fills, on the page the band is on, from the band's own sheet. SoundExchange and The MLC first: their terms, read 26 Dec 2026, don't bar it. Tried on a real form by an owner who is filing, before anyone else gets it.
- BMI, Songtrust and HFA bar software in their terms, and ASCAP's couldn't be read: there he opens the page and gives the answers to copy.
- The USPTO: spec 83. `uspto.gov` stays off for filling until it is built and the owner says yes.
- Always the band's own: signing in, codes, ID checks, captchas, ticking a declaration, the signature, and paying.
