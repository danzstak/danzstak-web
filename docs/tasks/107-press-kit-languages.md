# 107. A press kit in the club's own language

Owner, 31 Dec 2026: "can you see if it is in Italian on their side when opened" (it was half English), then "Build it".

**What a club sees.** `epk.html` asks for the kit in the phone's language (`?lang=it`). When the act has said yes to a translation, the kit comes in that language with "Translated from English", "Read the original" (`&original=1`) and "Written with AI". Without a yes it is the act's own words, as before. Works on the public link and on the club's own link. Languages: English, Italian, French, Spanish.

**What the act does.** EPK builder → Publish → "Your press kit in their language". One tap translates the words saved last. The act reads every line beside its own, changes any of it, ticks "I read every line. These words are right." and shows it to clubs. It can stop showing it.

**Rules**
- Never translated: names, titles, releases, shows, places, links, press quotes and headlines.
- A translated line that lost a number, a link or a name is asked once more; then the box stays empty and says so.
- The yes belongs to the exact text. A pitch or bio changed later has no yes: the whole kit shows the act's own words until it has one. A smaller line shows as written.
- Made once per text and kept (`EPK_WORDS#<epk>#<language>` in the act's own partition); deleted with the EPK and the account. Nine translations in 24 hours; one that failed isn't counted. What the AI wrote and the yes are in the AI log (105).

**Code:** `infrastructure/auth-api/epk-languages.mjs`, `assets/epk-languages.js`; routes `GET`/`POST /epk/words`. **Checks:** `test-epk-languages.cjs`, `browser-checks/epk-languages.cjs`.

**Not in it:** the link preview card, the 8x10 picture's one line, PDFs the act uploaded, other languages.
