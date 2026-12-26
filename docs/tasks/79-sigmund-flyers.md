# 79 · Flyers from Sigmund

**Owner, 26 Dec 2026** (with a screenshot of "can you draw a flyer for tponights gig", answered with "I can't"): "sigmund should be able to make flyers 3 to choose from". Queue row SIGMUND-FLYER (18 Dec): free, 3 flyers each 24 hours, a logo placed as uploaded and never redrawn, the rights tick for uploads.

**Then, the same day, in Sigmund's chat:** "this will be a paid feature of sigmund", and "in the monthly plan". That replaces "free".

The rest is Claude's design.

## Who has it

Only the Eroticon and DanzStak accounts until the $30 plan (spec 73) is sold. The server says who (`flyers: true` on `GET /sigmund`, the same check as files); without it the page and "make me a flyer" stay closed, and Sigmund writes the flyer's words instead. The free flyers for promoters who sell tickets here don't change.

## What is built

- "Make me a flyer" typed to Sigmund (English, Italian, French, Spanish) opens `flyer.html`. A question about flyers still gets an answer.
- The act, photo and logo come from the EPK; the show from the gig calendar: the day and venue that were typed, else tonight's, else the next confirmed one. A day or venue that was typed is never swapped for another show.
- Missing the act, day or venue: he asks for them first. Doors, address, price and age limit are named as not on it yet. Nothing is invented. The fee, contact and notes of a show never go on.
- Three layouts: photo with big type, block of colour, printed bill. Without a photo they are made of type and colour. The page draws them; no AI picture model.
- Then: words, colour, photo, logo, size (square, story, poster, A4 and US letter as PDF with 3 mm bleed). Download, Share, or Use it for my event, which opens Create event with the flyer and its facts for the member to check and publish.
- Three different flyers (act, day, venue) in 24 hours, counted on the device when one is downloaded, shared or used. Changing one is free. Before the plan is sold the count moves to the server.

## Not built

- Save to my media: photos on DanzStak belong to posts, so this needs its own place first.
- A background picture made by AI (SIGMUND-ART).
