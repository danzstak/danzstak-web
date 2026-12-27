# 82 · The show pack

**Owner, 26 Dec 2026:** "give extra features such as contracts and flyer, what other features should be in there". Offered the list, the owner answered: "Build the show pack". What it holds and how it works is Claude's design.

## Who has it

The same as flyers (spec 79): only the Eroticon and DanzStak accounts until the $30 plan (spec 73) is sold. The server says who.

## What is built, `show-pack.html`

One show, picked from the gig calendar (the next confirmed one is already in), gives:

- **Contract.** A simple show agreement: who, the show, the pay (a fee, a share of the door, or both), what is paid ahead, merch, what the venue provides, recording, cancelling, changes, court, signatures. What nobody gave is a line to fill in by hand. It says it is a starting point, not legal advice.
- **Show-day sheet** for the whole crew: where, times, contact, what the venue provides, good to know. The money never goes on it.
- **Flyer:** opens the three flyers on the same show.
- **Posts:** when it's announced, the week of the show, the day itself.

The papers come in English, Italian, French or Spanish, whichever the venue reads. No AI writes them. Print or save as PDF, or copy the words. What is typed stays in that browser tab: nothing is sent or saved on DanzStak. The DanzStak logo is on every paper, and the contract says DanzStak is not part of the agreement.

Typed to Sigmund: "show pack", "make a contract for my show", "show day sheet".

## Before the plan is sold

- Words OK'd by the owner, 26 Dec San Francisco time, after seeing the page and the printed agreement ("ok").
- **A lawyer reads the blank agreement in each language.** Nobody but the two house accounts gets it before that.
- To decide with the owner: keeping a show's papers on DanzStak, so they open on another device.

Checks: `test-show-pack.cjs`, `browser-checks/show-pack.cjs`. Works from the website once the server has the flyers update; Sigmund mentioning it and the sign-in return need the next Auth API deploy.
