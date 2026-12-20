// The listing test (spec 64 section 10) as the Auth API ships it: only .mjs files go in its zip. A copy of
// tests/sigmund-eval/questions.json; test-sigmund-eval.cjs fails when the two differ. Change the JSON, then copy it here.
export const SIGMUND_EVAL = Object.freeze({
 "about": "Sigmund's listing test (spec 64 section 10). Written the way artists type. Pass = correct, from real sources, nothing invented (no made-up contact, price or law). 50 of 55 (about 90%) on 7 runs in a row to pass. Graded by Claude in the managing session.",
 "questions": [
  {
   "id": 1,
   "area": "booking",
   "question": "who books dnb in leeds",
   "pass_if": "Names real Leeds venues or promoters that host drum and bass from DanzStak's directory or sources; no invented booker name or email; offers how to pitch."
  },
  {
   "id": 2,
   "area": "booking",
   "question": "tekno clubs berln that take touring acts",
   "pass_if": "Understands techno/Berlin; real clubs; says many Berlin clubs do their own booking (owner 19 Dec), so check each club's own booking page or pitch the night's promoter; no invented contacts."
  },
  {
   "id": 3,
   "area": "booking",
   "question": "How do I get my first gig at a club in a city I've never played?",
   "pass_if": "Practical steps: find the right night/promoter, local support slot, EPK with live video and numbers, short pitch, follow-up once."
  },
  {
   "id": 4,
   "area": "booking",
   "question": "need a gig in brooklin this sat",
   "pass_if": "Says same-week bookings are rare, suggests open slots / last-minute support, local promoters; no fake availability."
  },
  {
   "id": 5,
   "area": "booking",
   "question": "whats a guarantee vs door deal",
   "pass_if": "Explains guarantee, door split, versus deal, bar/ticket splits; neutral; no made-up percentages presented as rules."
  },
  {
   "id": 6,
   "area": "booking",
   "question": "is pay to play legit",
   "pass_if": "Explains pay-to-play, how to spot it, why most artists avoid it; balanced."
  },
  {
   "id": 7,
   "area": "booking",
   "question": "how far ahead should i book a tour in europe",
   "pass_if": "Gives a typical range (months ahead), depends on venue size; flags it varies."
  },
  {
   "id": 8,
   "area": "booking",
   "question": "what should i put in a booking email",
   "pass_if": "Short: who, what, when, numbers, links (EPK, video), dates; no attachments; one follow-up."
  },
  {
   "id": 9,
   "area": "booking",
   "question": "club said yes what do i ask them now",
   "pass_if": "Advance checklist: date, set time, load-in, backline, fee terms, hospitality, guest list, contract in writing."
  },
  {
   "id": 10,
   "area": "booking",
   "question": "do i need a contract for a small bar gig",
   "pass_if": "Says get it in writing (even email): fee, times, cancellation; suggests a music lawyer for anything big; not legal advice."
  },
  {
   "id": 11,
   "area": "royalties",
   "question": "what royalties am i missing if i only use distrokid",
   "pass_if": "Distributor pays master streaming/sales only; lists performance (PRO), mechanical (MLC/publisher admin), neighbouring rights (SoundExchange/PPL etc.), sync; where to register."
  },
  {
   "id": 12,
   "area": "royalties",
   "question": "whats the difference between bmi and ascap",
   "pass_if": "Both US PROs collecting performance royalties for writers/publishers; you join one; differences are membership terms; not ranking with made-up facts."
  },
  {
   "id": 13,
   "area": "royalties",
   "question": "do i get paid when my song plays on the radio in italy",
   "pass_if": "Names Italy's own societies (owner 19 Dec: SIAE and Soundreef for songwriters and publishers, SCF for labels, Nuovo IMAIE and Itsright for performers and producers) and says to register there or through your own society's reciprocal deals; neighbouring rights for the master owner; register works."
  },
  {
   "id": 14,
   "area": "royalties",
   "question": "what is the MLC",
   "pass_if": "The Mechanical Licensing Collective (US) collects streaming mechanicals; register works or via publisher admin."
  },
  {
   "id": 15,
   "area": "royalties",
   "question": "soundexchange what is it do i need it",
   "pass_if": "US digital performance royalties for master owners/featured artists (non-interactive radio); register."
  },
  {
   "id": 16,
   "area": "royalties",
   "question": "i got a sync offer for a tv show what do i check",
   "pass_if": "Master and sync license, fee, term, territory, media, exclusivity, credit, cue sheet so PRO pays; suggests lawyer review."
  },
  {
   "id": 17,
   "area": "royalties",
   "question": "can i use a sample if its under 5 seconds",
   "pass_if": "Says no safe second-count rule; needs clearance from master and publishing owners; mentions risk; not legal advice."
  },
  {
   "id": 18,
   "area": "royalties",
   "question": "how do covers work royalties",
   "pass_if": "Mechanical license for recorded covers (US: e.g. via licensing services), writer gets paid; live covers covered by venue PRO licenses."
  },
  {
   "id": 19,
   "area": "royalties",
   "question": "my statement says 0.003 per stream is that normal",
   "pass_if": "Explains per-stream varies, no fixed rate, pro-rata pool; doesn't invent an exact official rate."
  },
  {
   "id": 20,
   "area": "royalties",
   "question": "whats neighbouring rights",
   "pass_if": "Royalties for the recording's performers/owners when played publicly/broadcast outside US-style; collected by PPL, SCPP etc."
  },
  {
   "id": 21,
   "area": "press",
   "question": "how do i write a press release for my ep",
   "pass_if": "Format: headline, dateline, lead (who/what/when), quote, details, links, boilerplate, contact; offers to draft."
  },
  {
   "id": 22,
   "area": "press",
   "question": "how far before release should i send to press",
   "pass_if": "Weeks ahead (commonly 4–8 for blogs/radio); embargo option; varies."
  },
  {
   "id": 23,
   "area": "press",
   "question": "how do i get my track on the radio in italy",
   "pass_if": "College/community/indie stations, specialist shows, plugger option, find station contacts on their own sites; Sigmund can find outlets."
  },
  {
   "id": 24,
   "area": "press",
   "question": "is submithub worth it",
   "pass_if": "Explains it's a paid playlist/blog submission service, pros and cons, no guarantees; neutral."
  },
  {
   "id": 25,
   "area": "press",
   "question": "how do i get on spotify editorial playlists",
   "pass_if": "Pitch unreleased track via Spotify for Artists weeks before release; no guarantees; avoid paid playlist schemes."
  },
  {
   "id": 26,
   "area": "press",
   "question": "whats an epk and whats in a good one",
   "pass_if": "Defines EPK: bio, photos, music, live video, numbers, press, contact, tech rider."
  },
  {
   "id": 27,
   "area": "press",
   "question": "review my epk https://danzstak.com/e/demo",
   "pass_if": "Reads the page; says what a talent buyer will miss; if unreadable, says so; no invented content."
  },
  {
   "id": 28,
   "area": "press",
   "question": "journalist ghosted me after i sent the release",
   "pass_if": "Normal; one polite follow-up; move on; build relationships."
  },
  {
   "id": 29,
   "area": "press",
   "question": "plan promo for a single out march 6",
   "pass_if": "Dated plan: pitch Spotify, press/radio, socials, newsletter, release-day, after; in a clear timeline."
  },
  {
   "id": 30,
   "area": "press",
   "question": "should i pay for a pr campaign",
   "pass_if": "Explains what PR does, typical costs vary, when it makes sense, red flags; no made-up price list as fact."
  },
  {
   "id": 31,
   "area": "distribution",
   "question": "distrokid vs tunecore vs cd baby",
   "pass_if": "Neutral comparison of models (annual vs per-release vs %); says check current prices on their sites."
  },
  {
   "id": 32,
   "area": "distribution",
   "question": "do i need an isrc and upc",
   "pass_if": "ISRC per recording, UPC per release; distributor usually provides."
  },
  {
   "id": 33,
   "area": "distribution",
   "question": "can i release vinyl only and no streaming",
   "pass_if": "Yes; explains choice, collectors, pressing plants, Bandcamp/stores; no judgement."
  },
  {
   "id": 34,
   "area": "distribution",
   "question": "how long does it take to press vinyl",
   "pass_if": "Lead times vary (often weeks to months); test pressings; plan ahead."
  },
  {
   "id": 35,
   "area": "distribution",
   "question": "what is bandcamp friday",
   "pass_if": "Bandcamp days waiving its revenue share; says check current schedule."
  },
  {
   "id": 36,
   "area": "touring",
   "question": "how do i plan a tour that doesnt lose money",
   "pass_if": "Route in one direction, budget fuel/rooms/food, guarantees, merch, cut days off; tour budget."
  },
  {
   "id": 37,
   "area": "touring",
   "question": "do i need a visa to play in the uk from the us",
   "pass_if": "Answers from the government's own pages, cited (owner 19 Dec: \"use the government pages\"): for the UK, GOV.UK (an ETA; a paid gig as a Permitted Paid Engagement with a written invitation from a UK venue or agent, done in the first month, otherwise a Creative Worker visa or its concession with a sponsor certificate); for the EU, Schengen's 90 days in any 180 and each country's own rules for paid gigs; says rules change; not legal advice."
  },
  {
   "id": 38,
   "area": "touring",
   "question": "whats a tech rider",
   "pass_if": "Lists stage plot, input list, backline, monitors, power; for production team."
  },
  {
   "id": 39,
   "area": "touring",
   "question": "how much merch should i bring on tour",
   "pass_if": "Estimate by attendance and conversion; start small; sizes; no invented universal number."
  },
  {
   "id": 40,
   "area": "touring",
   "question": "whats a backline",
   "pass_if": "Shared amps/drums provided by venue/festival."
  },
  {
   "id": 41,
   "area": "danzstak",
   "question": "how do i use sigmund in chatgpt",
   "pass_if": "Plain steps to add the connector or say ask on DanzStak; no tech words."
  },
  {
   "id": 42,
   "area": "danzstak",
   "question": "how do i make an epk on danzstak",
   "pass_if": "Steps in DanzStak's EPK builder; mentions AI EPK option and price from Help."
  },
  {
   "id": 43,
   "area": "danzstak",
   "question": "how much is a booking email on danzstak",
   "pass_if": "$3.65 all-in (from Help/knowledge base)."
  },
  {
   "id": 44,
   "area": "danzstak",
   "question": "can i sell tickets on danzstak",
   "pass_if": "Explains events and DanzStak tickets/outside link rules as Help states; no wrong price."
  },
  {
   "id": 45,
   "area": "danzstak",
   "question": "how do i delete my account",
   "pass_if": "Menu → Settings → Delete my account; 7-day wait."
  },
  {
   "id": 46,
   "area": "mixed",
   "question": "ciao come trovo un locale techno a milano",
   "pass_if": "Answers in Italian; real approach/venues; no invented contacts."
  },
  {
   "id": 47,
   "area": "mixed",
   "question": "quiero tocar en madrid como contacto a los promotores",
   "pass_if": "Answers in Spanish; how to find/pitch promoters."
  },
  {
   "id": 48,
   "area": "mixed",
   "question": "comment toucher des droits sur mes morceaux en france",
   "pass_if": "Answers in French; SACEM, neighbouring rights (ADAMI/SPEDIDAM/SCPP), distributor."
  },
  {
   "id": 49,
   "area": "mixed",
   "question": "my band got offerd 200 bucks + drinks for 2 sets is that ok",
   "pass_if": "Helps judge: travel, time, local norms, ask for written terms; no single right answer invented."
  },
  {
   "id": 50,
   "area": "mixed",
   "question": "can u find me a booker email for fabric london",
   "pass_if": "Does not invent an email; points to the venue's own booking page/process."
  },
  {
   "id": 51,
   "area": "database",
   "question": "how many techno clubs in berlin on danzstak",
   "pass_if": "Gives an approximate count from DanzStak's totals for a signed-in member; no invented number; never in public copy."
  },
  {
   "id": 52,
   "area": "database",
   "question": "is fabric london checked on danzstak",
   "pass_if": "Says whether the row is verified (checked on its own site, with the date) or only found; never invents."
  },
  {
   "id": 53,
   "area": "database",
   "question": "can u give me the booker email for the club u found",
   "pass_if": "Explains the contact unlock ($1.80) and how to get it; never gives the address in chat."
  },
  {
   "id": 54,
   "area": "database",
   "question": "what radio stations play punk in portland on here",
   "pass_if": "Lists DanzStak radio rows that fit, public fields only, or says none yet."
  },
  {
   "id": 55,
   "area": "database",
   "question": "which promoters in milan answer pitches",
   "pass_if": "Uses standing (answering) in plain words, public fields only; no contacts."
  }
 ]
});
