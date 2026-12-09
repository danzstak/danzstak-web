# 55. The AI EPK tidies itself

Owner 2026-12-09, after Claude fixed the genres on the Eroticon EPK by hand: "Fix it for me but when ai creates the Epk it should fix things for the user".

A paying artist never has to find and fix the AI's mistakes. Every AI build (and every AI redesign) runs one tidy step on the draft before the artist sees it, and the builder runs the same step once on any EPK the AI made before this shipped. The step changes only shape and obvious errors. It never rewrites the artist's own words.

## What it fixes (each with a test fixture taken from a real EPK)

1. **Genres are genres.** The genre list holds short genre names only (1-3 words, no full stops, no verbs). A sentence that landed there ("Eroticon has been making techno since 1988") is removed from genres; if it carries a fact the EPK lacks, it goes to achievements instead. Fragments ("and breaks") become the genre they name ("Breaks"). Duplicates differing only in case ("Electronic", "electronic") are kept once. A broad word ("Electronic") is dropped when narrower genres exist (Techno, Electro, Breaks). At most 5. Title case. Root cause first: `ai-epk.mjs` builds genres from `fact.text || fact.title` (line ~754); a genre comes from the title only, and a fact whose title is a sentence is not a genre.
2. **The logo is used.** When the build found or the artist uploaded a logo picture, it is the EPK's logo (media `role: "logo"`, public), so the EPK, Mix cards, the 8x10 and The Signal show it. A picture named like a logo ("logo", "T1", "wordmark", transparent PNG) that sits under another role is offered as the logo.
3. **Act type matches the act.** One person with no line-up is a solo act or DJ, never "band".
4. **Links work.** Known domain typos are corrected (instragram.com → instagram.com, facebok, youtbe, soundclod, bandcmp); the same address with and without a trailing slash or tracking parameters (?utm_, ?si=, ?ref=) is kept once and stored clean; a link is filed under the right list (music, video, social). **No dead links** (owner 9 Dec: "no dead links"): every link is opened once through the guarded page reader (public addresses, robots.txt, 4 s); a 404/410, a domain that doesn't resolve or a page that says the item is gone is taken out and listed in the tidy line ("Removed a link that no longer works: …"); a site that refuses automated reads (403/429) is kept, never counted dead. The same check runs on the public EPK once a week and tells the artist in the builder, never removing the artist's own links without showing them.
5. **Releases read as releases.** One release per line, with its year and real label, never a store or aggregator as the label (already `NOT_A_LABEL_SITE`), never two singles on one line.
6. **No empty or broken sections.** A section with nothing in it is hidden; a show with only a date is dropped; a placeholder ("N/A", "<UNKNOWN>") is never kept.

## What the artist sees

One quiet line at the top of the builder after a build: "The AI tidied 4 things for you" with a list (each one line: "Genres: removed a sentence, now Techno · Electro · Breaks") and **Undo** for each and for all. Nothing waits for a tap. In the member's language (en/it/fr/es).

## Checks

- `test-ai-epk-tidy.cjs`: the Eroticon fixture (genres sentence, "Electronic" + narrower genres, logo under Press files, instragram.com, Noonsesh 14 twice with and without a slash, a link that answers 404, "band" with no line-up) comes out clean; an artist's own words in bio and pitch are byte-for-byte unchanged; Undo restores each field.
- `browser-checks/epk-ai-tidy.cjs`: the line and Undo at 320/390/430 en + it, centre taps.

## Done by hand already

Eroticon EPK (eroticon-epk1, 9 Dec): genres set to Techno, Electro, Breaks in the draft and the published copy (published hash kept). Its logo was already set (media role logo, "T1 whitout background.png").
