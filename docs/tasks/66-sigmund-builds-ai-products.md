# 66. Sigmund builds the AI products (SIGMUND-BUILDS)

Owner 23 Dec 2026: "Can you make Sigmund open when a user selects a AI function and have Sigmund take over browser functions to build that users profile or epk or shop ai function", "To have Sigmund build the AI products".

## What the member sees

1. The member taps any AI button: **Let AI build it** (EPK builder), **AI redesign**, **Write it with AI** (Edit profile), **AI shop / Shop Manager AI** (My shop).
2. Sigmund's panel opens (his face, his voice, the member's language), docked: on a phone as a bottom sheet over the lower half, on a computer as the side panel. The page stays visible above or beside it.
3. Sigmund says what he will do in one line ("I'll build your EPK from your name and town. Watch the page fill in; you can stop me any time.") and asks only what the existing flow already asks (act name, home town, booking contact, the Facebook download if they have one). Nothing new is asked.
4. He then **works the page himself**, step by step, and the member watches it happen:
   - scrolls to the section he is on and outlines it (orange ring, 1 s);
   - types into the fields (a short typing effect, at most 1 s a field; long text appears whole);
   - ticks pictures, picks the look, adds releases, links, shows, items;
   - says each step in one short line in the panel ("Adding your 6 tracks from Bandcamp…", "Picked your press photo: the one on Bandcamp and Spotify").
5. When he is done: "Your EPK is ready. Read it over." The page sits on the preview with **Save** and **Publish** (EPK), **Use this** (profile), **List these** (shop) as the member's own buttons. Sigmund never presses them.
6. **Stop** (44px, in the panel) halts him at once; everything he filled stays as an unsaved draft with **Undo all** (puts every field back as it was before he started). Back or closing the panel does the same as Stop.

## From a Facebook download (owner 23 Dec: "So if a user imports FB data Sigmund chooses what should go into danzstak profiles or epk or the shops")

When the member adds their Facebook download (Pivot, the EPK builder's Bring it from Facebook, or Write it with AI on the profile), Sigmund reads it once and sorts it:

1. **Reading:** the download is read on the member's own phone or computer, as today (`epk-facebook-core.js`, zip read by its table of contents). Private kinds are never opened: messages, friends, comments, searches, logins, ads, location. Only the text Sigmund needs goes to the server, as the existing imports send it.
2. **Sorting:** for each thing he keeps, he picks where it goes:
   - **Profile:** name as the act uses it, short bio, home town, website and socials, profile and cover photo.
   - **EPK:** the act's story, shows and gigs, releases, music and video links, press photos, logo, live videos (the act's own), quotes.
   - **Shop:** things the member sold or offered on Facebook Marketplace (title, price, photos), as **unpublished drafts** only.
   - **Mix:** their old posts through Pivot, kept "Just me" with their original dates, as Pivot does today.
   - **Left out:** private life (family, health, relationships, politics, religion, money, addresses, phone numbers, other people's photos and posts). Never put anywhere.
3. **One list to check:** before anything goes in, the panel shows "Here's where I'd put things": each group with its destination and a count (Profile 6, EPK 23, Shop 4 drafts, Mix 180 posts, Left out 412). Each item can be moved to another place or left out with one tap. **Put it in** starts the build.
4. **Building:** he then fills each page in turn (Profile → EPK → Shop), the same way as above: empty fields only, the member watches, and the member taps Use this, Save, Publish and List these.
5. **Photos and videos** need the member's "these are mine to use" tick once, as today; the shop items stay drafts until the member lists them.

Uses the existing reads and limits (Facebook download reads 3 a day, shared limiter). No new AI spend path.

## Rules he can't break

- **Only DanzStak's own pages, only the member's own forms.** He drives the page through a fixed list of actions inside the app (below), never the member's browser, other tabs, other sites, the address bar, or another member's data.
- **Never pays, publishes, sends, saves, lists or deletes.** Pay (Stripe), Publish, Save, Use this, List these, Send, Delete stay the member's taps. If a step needs payment (AI EPK not bought yet), he stops at the price pop-up and says so; after the member pays and comes back, he picks up where he left off.
- **Never writes over the member's own words.** Empty fields only, as the AI flows already do; where a field has words, he says "I left your bio as you wrote it" and offers his version in the panel with **Use mine**.
- **Same products, same prices, same limits.** He calls the existing routes (`/epk/ai/*`, `/profile/ai/draft`, AI shop routes, `/epk/covers`, `/epk/facebook`, best-photo): no new AI spend path, no second price, the 3-a-day limits and the AI EPK's included redesigns unchanged. His panel narration is not a Sigmund chat question and does not count against his 30 a day.
- **Reduced motion:** no typing effect or scrolling animation, fields fill at once, outline only.
- **Every word in the member's language** (en/it/fr/es at least; `language-sweep.cjs` stays at 0).
- **Accessible:** each step is announced in a polite live region; focus never jumps while the member is typing in the panel.

## How it's built (Code)

- `assets/sigmund-driver.js`: one small driver with a **fixed action list**: `scrollTo(sectionId)`, `highlight(selector)`, `fill(fieldName, text)` (only `input`/`textarea`/`select` inside the page's own form, only if empty or the member said Use mine), `tick(itemId)`, `pickLook(name)`, `addRow(listName, row)`, `say(text)`, `waitForMember(buttonId)`. Every action checks the target is inside `[data-sigmund-zone]` on the current page; anything else is refused and logged (count only). No `eval`, no arbitrary selectors from the server, no clicks on buttons outside the list.
- The **plan comes from the server** as a list of those actions built from the AI result the existing route already returns (draft EPK, profile draft, shop listings). The browser runs them in order. The model never sends free selectors or code.
- `data-sigmund-zone` marks the EPK builder form, Edit profile and My shop's listing form. Save/Publish/Pay/Use this/List these/Delete are outside the zone, so the driver can't touch them even by mistake.
- Snapshot of every field before he starts, for **Undo all**.
- The AI buttons open Sigmund's panel instead of the old sheets; the old sheets stay as the fallback when Sigmund is off (`GET /sigmund` says unavailable) or reduced data saver is on.
- Admin → Sigmund: a switch "Sigmund builds the AI products" (on by default once shipped), and daily counts: builds started, finished, stopped, undone (counts only).

## Checks

- `test-sigmund-sort.cjs`: a fixture Facebook download sorts into profile, EPK, shop drafts, Mix and left out; messages, friends and other private kinds are never opened; family, health, money and addresses land in Left out; moving an item changes where it is filled; shop items stay unpublished.
- `test-sigmund-driver.cjs`: an action outside the zone is refused; a filled field is never overwritten; Save/Publish/Pay are not reachable; Undo all restores every field; a server plan with an unknown action is rejected whole.
- `browser-checks/sigmund-builds.cjs` (CI): AI EPK, AI profile and AI shop each run end to end with mocked routes at 320/360/390/430px and 1280, en + it; centre taps; the page fills while the panel shows each step; Stop halts mid-build; the member's Publish/Use this/List these work after; reduced motion fills at once; the price pop-up stops him and the return after payment resumes.
- `language-sweep.cjs` 0 English.

## Not in scope

- Driving the member's real browser (Chrome extension, other sites) or anything outside danzstak.com.
- Sigmund making new pictures (spec 64 1a, SIGMUND-ART).
- Sigmund buying anything or using credits on his own.
