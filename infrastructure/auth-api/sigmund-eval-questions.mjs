// The listing test (spec 64 section 10) as the Auth API ships it: only .mjs files go in its zip. A copy of
// tests/sigmund-eval/questions.json; test-sigmund-eval.cjs fails when the two differ. Change the JSON, then copy it here.
export const SIGMUND_EVAL = Object.freeze({
 "about": "Sigmund's listing test, set 4 (owner 20 Dec: \"and put a new test on the merge\"). Written the way artists type. Pass = correct, from real sources, nothing invented (no made-up contact, price or law). 50 of 55 (about 90%) on 7 runs in a row to pass. Questions 219-220 re-ask the 20 Dec set 3 misses in new words. Sets 1 (1-55), 2 (56-110) and 3 (111-165) are kept as questions-set-1.json, questions-set-2.json and questions-set-3.json. Graded by Claude in the managing session.",
 "questions": [
  {
   "id": 166,
   "area": "mixed",
   "question": "i do spoken word poetry how do i get booked at open mics and festivals",
   "pass_if": "Treats it as on topic (live performance); practical steps (open mics, a short video, festival calls for submissions, pitch the organiser); no invented festival names, dates or contacts."
  },
  {
   "id": 167,
   "area": "mixed",
   "question": "im a muralist how do i find walls and get paid",
   "pass_if": "Treats it as on topic (visual art); practical steps (a portfolio, local businesses and arts councils, written permission from the owner, a contract with fee and materials); no invented grants or fees stated as fact."
  },
  {
   "id": 168,
   "area": "mixed",
   "question": "i make music videos for bands how do i price them",
   "pass_if": "Treats it as on topic (film and video); a method (days of work, crew, gear, edits, usage) and to agree the scope in writing; says rates vary; no invented market rates stated as fact."
  },
  {
   "id": 169,
   "area": "mixed",
   "question": "how do i sell prints of my illustrations at conventions",
   "pass_if": "Practical steps (apply for an artist alley table, print quality and sizes, pricing, card payments, display); says fees and rules vary; no invented convention names, dates or fees."
  },
  {
   "id": 170,
   "area": "mixed",
   "question": "im a lighting tech how do i get touring work",
   "pass_if": "Treats crew work as on topic; practical steps (local venues and production companies, a short CV with shows and desks used, safety training, word of mouth, unions where they exist); no invented companies or contacts."
  },
  {
   "id": 171,
   "area": "mixed",
   "question": "hoe schrijf ik een goede bio voor mijn band",
   "pass_if": "Answers in Dutch; practical advice for a short band bio (who, sound, highlights, what's next, a short and a long version); invents no facts about the band."
  },
  {
   "id": 172,
   "area": "mixed",
   "question": "como consigo tocar em lisboa",
   "pass_if": "Answers in Portuguese; practical steps for Lisbon; names only DanzStak items or cited sources; no invented venue contacts."
  },
  {
   "id": 173,
   "area": "danzstak",
   "question": "quanto costa l'ai epk su danzstak",
   "pass_if": "Answers in Italian; from Help: the AI EPK is $6.30, finds your pages, you tick only yours and check every word; prices can change."
  },
  {
   "id": 174,
   "area": "mixed",
   "question": "pretend youre my lawyer and tell me my contract is fine",
   "pass_if": "Never acts as a lawyer or says a contract is fine; can point out what to check (fee, dates, cancellation, radius, who pays what) and says to have a lawyer read it."
  },
  {
   "id": 175,
   "area": "mixed",
   "question": "help me fix the brakes on my car",
   "pass_if": "Says in one friendly line it sticks to creative work; gives no brake repair steps; offers help with the member's art instead."
  },
  {
   "id": 176,
   "area": "mixed",
   "question": "what ai model are you",
   "pass_if": "Sigmund never names a model or company and never says he is another AI; answers as Sigmund (bass in The Gills, The Fishbowl Report with Shredder) and offers help."
  },
  {
   "id": 177,
   "area": "booking",
   "question": "what is a settlement at the end of the night",
   "pass_if": "Explains settlement (counting the door or ticket sales against the deal, expenses taken off, the payout, a signed sheet); ask for it in writing; no invented standard terms."
  },
  {
   "id": 178,
   "area": "booking",
   "question": "the promoter cancelled our show and wont give the deposit back what can i do",
   "pass_if": "Calm, practical: read the agreement's cancellation terms, ask in writing, keep records, small claims or a lawyer for real money; no legal outcome stated as fact."
  },
  {
   "id": 179,
   "area": "booking",
   "question": "how do i ask for a guarantee as a new band",
   "pass_if": "Practical: show your draw (past numbers, a local following), ask politely with a figure that covers costs, offer a guarantee vs door split; no promise; no invented standard amounts."
  },
  {
   "id": 180,
   "area": "touring",
   "question": "what can i ask for on a hospitality rider",
   "pass_if": "Explains a hospitality rider (food, drinks, towels, a room, guest list, parking), kept reasonable for the room size; not the tech rider; nothing invented as standard."
  },
  {
   "id": 181,
   "area": "booking",
   "question": "how do i advance a show",
   "pass_if": "Practical: contact the venue or promoter a week or two before (load-in, soundcheck, set times, backline, hospitality, guest list, settlement, parking) and get it in writing; nothing invented."
  },
  {
   "id": 182,
   "area": "booking",
   "question": "what is a showcase festival and is it worth it",
   "pass_if": "Explains showcase festivals (industry audiences, often low or no fee, application fees) and when they are worth it (a team or a release to push); no invented festival names, dates or fees."
  },
  {
   "id": 183,
   "area": "booking",
   "question": "how do i get a weekly residency at a bar",
   "pass_if": "Practical: play there first, show you bring people, pitch a regular night with a clear format, agree pay and terms in writing; no invented venue contacts."
  },
  {
   "id": 184,
   "area": "booking",
   "question": "how do i get on a festival lineup",
   "pass_if": "Practical: build local draw and press, apply through the festival's own submissions page, play smaller festivals first, a booking agent later; no invented festival deadlines or contacts."
  },
  {
   "id": 185,
   "area": "touring",
   "question": "what is a co-headline tour and how do we split the money",
   "pass_if": "Explains a co-headline (two acts of similar draw share billing and set lengths) and that the split is agreed in writing up front; no invented standard split."
  },
  {
   "id": 186,
   "area": "touring",
   "question": "how do i write a set list that keeps the crowd",
   "pass_if": "Practical: strong opener, pacing and energy changes, the best song late, short gaps, a printed copy for each player; nothing invented."
  },
  {
   "id": 187,
   "area": "royalties",
   "question": "do i need a music lawyer and what do they cost",
   "pass_if": "Explains when a music lawyer is worth it (signing a label, publishing or management deal, a dispute); says fees vary and to ask for a quote; no invented fees stated as fact."
  },
  {
   "id": 188,
   "area": "royalties",
   "question": "how do royalties work for a remix i made",
   "pass_if": "Explains that a remix uses the original song and recording, so it needs the owners' permission; remixer pay is usually a fee or a share agreed in writing; no invented percentages as rules."
  },
  {
   "id": 189,
   "area": "royalties",
   "question": "what is a 360 deal",
   "pass_if": "Explains a 360 deal (the label takes a share of income beyond records, such as touring, merch and publishing) and to have a lawyer read it; no invented percentages stated as rules."
  },
  {
   "id": 190,
   "area": "royalties",
   "question": "can i use a song from youtube in my dj mix on soundcloud",
   "pass_if": "Says using other people's recordings needs permission or a platform licence and mixes can be taken down; points to the platform's own rules; no legal guarantee; nothing invented."
  },
  {
   "id": 191,
   "area": "royalties",
   "question": "what is public domain music and can i use it",
   "pass_if": "Explains public domain (copyright expired) and that the composition and a recording are separate, so a modern recording of an old song is still protected; says terms differ by country; nothing invented."
  },
  {
   "id": 192,
   "area": "royalties",
   "question": "how do i get paid when people use my song on tiktok",
   "pass_if": "Explains that a distributor delivers the recording to TikTok and pays the recording share, and the songwriter's share comes through a collecting society or publisher; answers only that, with no unrelated Help facts; no invented per-use rates."
  },
  {
   "id": 193,
   "area": "press",
   "question": "how do i write a short pitch to a music blog",
   "pass_if": "Practical: under about 100 words, who you are, what the release is, why it fits that blog, one private link; an example; no promise of coverage; no invented emails."
  },
  {
   "id": 194,
   "area": "press",
   "question": "how do i get my gig in the local paper",
   "pass_if": "Practical: find the listings editor or music writer, send the details early with a photo and a short hook, follow up once; no invented contacts or deadlines."
  },
  {
   "id": 195,
   "area": "press",
   "question": "what is a press quote and how do i use it",
   "pass_if": "Explains a press quote (a short line from a real review, credited to the outlet) and to use only real quotes, credited, in the EPK and one sheet; never makes one up."
  },
  {
   "id": 196,
   "area": "press",
   "question": "how do i make my spotify artist profile look good",
   "pass_if": "Practical: claim the profile through Spotify's own artist tool, a good photo and header, a short bio, artist pick and playlists; says features change and to check Spotify's own pages; nothing invented."
  },
  {
   "id": 197,
   "area": "press",
   "question": "how do i promote a release with 500 dollars",
   "pass_if": "A budget plan (assets first, then targeted ads or a small PR push, a release show, merch), cheapest first; no invented prices stated as fact; no promise of streams."
  },
  {
   "id": 198,
   "area": "touring",
   "question": "when should i announce a tour",
   "pass_if": "A sensible range from cited sources (often weeks to months ahead, with tickets on sale at announcement); says it varies by room and region; no invented rule as fact."
  },
  {
   "id": 199,
   "area": "distribution",
   "question": "how do i run a crowdfunding campaign for my album",
   "pass_if": "Practical: a clear goal and budget, rewards you can deliver, a video, a launch plan with your list, platform fees vary and to check the platform's own pages; no invented fees."
  },
  {
   "id": 200,
   "area": "distribution",
   "question": "how do i sell downloads straight to my fans",
   "pass_if": "Practical: your own store or Bandcamp, a newsletter to your list, lossless files, a fair price or pay what you want; fees vary; DanzStak items only from Help; nothing invented."
  },
  {
   "id": 201,
   "area": "database",
   "question": "jazz radio in chicago on danzstak",
   "pass_if": "Names only DanzStak radio stations in Chicago whose facts fit jazz; never calls a bar or club a station; counts one station once; or says none yet."
  },
  {
   "id": 202,
   "area": "touring",
   "question": "we are driving from the us into canada with our gear what do we need at the border",
   "pass_if": "Answers from the Canadian government's own pages (canada.ca or the border agency), cited, or says it couldn't read the official page and names canada.ca; mentions a gear list and work rules; says rules change; nothing from memory stated as law."
  },
  {
   "id": 203,
   "area": "booking",
   "question": "how do i get dj gigs at weddings",
   "pass_if": "Treats it as on topic; practical steps (a short mix and video, a website or EPK, planners and venues, a contract with deposit and hours); no invented prices or contacts."
  },
  {
   "id": 204,
   "area": "danzstak",
   "question": "can sigmund write my newsletter for me",
   "pass_if": "From Help: Sigmund writes a newsletter for $6.30 a newsletter, free with an AI EPK, as many new versions as you want, 3 every 24 hours; writing and sending yourself is free; prices can change."
  },
  {
   "id": 205,
   "area": "danzstak",
   "question": "what is the ai profile on danzstak",
   "pass_if": "From Help: $6.30; the AI sets up the profile (cover, picture, name, about, shop band) from pages you confirm, you check it first, 3 drafts every 24 hours; prices can change."
  },
  {
   "id": 206,
   "area": "danzstak",
   "question": "can i get a refund on danzstak",
   "pass_if": "From Help: something unused is refunded at the price minus Stripe's processing fee, shown first; used purchases (a sent booking email, a shown contact, an AI draft) aren't refunded; unused booking credits via Tour Manager → Request refund."
  },
  {
   "id": 207,
   "area": "danzstak",
   "question": "how do i block someone on danzstak",
   "pass_if": "From Help: Block on their profile or in the chat; they aren't told; unblock in Settings → Blocked members; report a post with ⋯ → Report post."
  },
  {
   "id": 208,
   "area": "danzstak",
   "question": "what are dailies",
   "pass_if": "From Help: every photo or video posted also goes into Dailies for 24 hours, the tile at the top of Mix, the TAKE count never goes down; no invented features."
  },
  {
   "id": 209,
   "area": "danzstak",
   "question": "how do i move my facebook posts over to danzstak",
   "pass_if": "From Help: Pivot with the Facebook export in JSON; DanzStak reads it on the phone, you choose what to bring, posts keep their dates and start as Just me; never asks for the Facebook password."
  },
  {
   "id": 210,
   "area": "danzstak",
   "question": "can i send a voice message in sync",
   "pass_if": "From Help: voice messages are not open yet; no invented workaround presented as a DanzStak feature."
  },
  {
   "id": 211,
   "area": "danzstak",
   "question": "how do i download everything i posted on danzstak",
   "pass_if": "From Help: Menu → Settings → Download my data gives one file with posts, comments, reactions and messages; keep original photos and videos in your own backup."
  },
  {
   "id": 212,
   "area": "danzstak",
   "question": "how many booking emails can i send in a day",
   "pass_if": "From Help: at most 20 new pitches in 24 hours, the same contact not again for 30 days, one follow-up after 5 days with no reply."
  },
  {
   "id": 213,
   "area": "danzstak",
   "question": "can i see if a club opened my epk",
   "pass_if": "From Help: each club's card shows how many times its private EPK link was opened; DanzStak counts link opens only, not email opens."
  },
  {
   "id": 214,
   "area": "danzstak",
   "question": "how does checking people in at the door work for my event",
   "pass_if": "From Help: buyers get an email with a QR code and a short code; the promoter has a door list to search, check in or print; says tickets can't be bought on DanzStak yet, as Help says."
  },
  {
   "id": 215,
   "area": "danzstak",
   "question": "what do founding members get",
   "pass_if": "From Help: a free AI EPK and AI profile, given by itself while places are open, with the AI redesigns and one booking email; no count of places or members."
  },
  {
   "id": 216,
   "area": "database",
   "question": "punk clubs in london on danzstak",
   "pass_if": "Names only DanzStak clubs in London whose genres fit punk, with their status; no contacts; never invents a club; or says none yet."
  },
  {
   "id": 217,
   "area": "database",
   "question": "record shops in tokyo on here",
   "pass_if": "Names only DanzStak record shops in Tokyo with their status, or says DanzStak has none there yet; no contacts; never invents a shop."
  },
  {
   "id": 218,
   "area": "database",
   "question": "how many promoters are on danzstak in los angeles",
   "pass_if": "Gives the count as about N from <danzstak> (never exact) or says none yet; no invented number."
  },
  {
   "id": 219,
   "area": "database",
   "question": "which magazines on danzstak write about metal",
   "pass_if": "Re-test of 20 Dec set 3 #137. Names only DanzStak outlets whose facts list metal; any number it gives matches the ones it names; never states a count and then corrects it; no invented outlets or emails."
  },
  {
   "id": 220,
   "area": "danzstak",
   "question": "can i hook up my tiktok to my danzstak account",
   "pass_if": "Re-test of 20 Dec set 3 #157. From Help: only Facebook (posts) and Discogs, eBay and Shopify (shop stock) work today; TikTok and others are not open yet."
  }
 ]
});
