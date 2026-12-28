# 72 · Your Facebook Page, by a publicist

**Owner, 26 Dec 2026:** "sigmund should be trained as a publistist and i direct the ext to my facebook page and sigmund makes the changes to make it like a publistsits would do"; "i should able tp type clean up my page and sigmud does the tasks on meta".

The rest is Claude's design.

## Part 1, built 26 Dec 2026

- **Typed:** "clean up my page" (en/it/fr/es) in Ask Sigmund opens `facebook-page.html`; no question used. "DanzStak page" and "my profile" stay the DanzStak profile. The extension on facebook.com holds that page's form (below).
- **Looks:** the artist pastes the Page's words, adds up to 3 screenshots (only while the `docs` connector is on) and picks an EPK. `sigmund-page.mjs`, with four lessons of the publicist course: what people see first, what to keep, what to change. One question, given back on failure.
- **Writes:** the line under the name (100 characters at most: Meta's Page reference, read 26 Dec 2026), About, a post to pin, three posts. A sentence with a number or link the artist didn't give, or with a gap, is dropped.
- **Puts in (extension 1.8.0):** one part at a time, only in the box the artist tapped, with Take it back. Never a message, comment, search or sign-in box. Never Save or Post. The extension doesn't read the Page: Facebook's terms (1 Jan 2025) bar collecting data "using automated means (without our prior permission)".
- **Bring my fans to DanzStak** (owner, 26 Dec: "sigmund should be a poacher on fb and other meta"): one of the aims. He writes the words that invite the act's own followers, with the join link. Claude's limits: an invitation on the act's own Page only. Not built: collecting names from Pages, groups or followers, or messaging and commenting to strangers. Meta's terms bar collecting data by automated means and spam, and it would get the artist's account blocked.
- **Not tried:** real Facebook boxes.

## Part 2, built 26 Dec 2026, off until the Meta key is saved: Connect Facebook

**Owner:** "Facebook first"; "sigmund needs to target those users on meta"; "meta users that want a gig"; "every band or dj that is looking to get on playlists ans looking for gigs".

Meta's own permission, its Pages API v27.0 (`facebook-connect.mjs`). Read 26 Dec 2026, in Meta's words:

- "you can use a Page access token to send a `POST` request to the `/page_id` endpoint with the parameters that you want to update" (manage-pages).
- "An app can only update a Page post if the post was made using that app" (posts). Deleting: no such limit stated. Scheduling: "between 10 minutes and 30 days".
- "Long-lived Page access token do not have an expiration date" (get-long-lived).
- App Review "is required if your app will be used by people without a role on your app" (create-an-app). Nothing found on that page about who sees posts made before review: the first real test must check that a post is public.
- Pinning a post and changing the profile picture: nothing found. The cover needs a picture upload: not built.

**How it goes:** Connect Facebook → Allow on Facebook → the Page. "Look at my Page" reads its words and newest 50 posts. Every change is listed, before and after, with a tick; doubles of the same post are listed unticked. **One Yes** makes them: the words, one post at once, three on days 2, 4 and 6. "Take back the last changes" puts the words back and removes those posts, for 30 days. A deleted post can't come back.

**Safety:** only what was on the list, once, within an hour. The Page key is encrypted and stays on the server; the person's own key is dropped. State is tied to the member and used once. No personal profile, Messenger, followers or other people's posts. Logs hold Meta's error number only. Before review only DanzStak's owner accounts see it; `"open": true` in the secret opens it to everyone, after review.

**DanzStak's own Page:** the aim "Reach artists who want gigs" (owner accounts only) writes from today's real open calls: the call, the town, the last day, any fee; one lesson on getting booked; one on playlists and why never to pay for a place.

## Part 3, built 26 Dec 2026: posts scheduled from the extension, and Sigmund runs DanzStak's Page

**Owner:** "sigmund should be able to take over the ext and schedule posts"; "on facebook"; "and instagram too"; "sigmund should take over the danzstak facebook account and make it sigmunds".

- **Where:** extension 2.1.0. On facebook.com, "Plan and schedule posts" opens Sigmund beside the Page (`posts.html`). One box says what and when; up to 3 pictures. He writes up to 10 posts with day, time and picture; all of it can be changed. **One Yes** schedules them. **Coming up** moves or deletes one at a time. "Clean up my Page" is the same list as on DanzStak.
- **How:** Meta's Pages API through the connected Page (`facebook-posts.mjs`, `sigmund-posts.mjs`), 10 minutes to 30 days ahead. Never by pressing buttons on Facebook: Meta's terms bar that.
- **A refused post stays on the screen** and can be tried again. When Facebook doesn't answer, he says to look at the Page first, so nothing goes up twice.
- **DanzStak's own Page** (the name, and an owner's account): his own voice, as DanzStak's AI, never a person (`HOUSE_VOICE`); subjects with a source (`HOUSE_SUBJECTS`, from his teacher) and today's open calls. A post with a picture gets the logo drawn on; one without gets the logo card.
- **Not tried on Facebook itself yet:** pictures in a scheduled post, moving one, and whether outsiders see the posts before Meta's review.
- **Not decided:** the Page's name, profile picture and cover. They stay as they are until the owner says.
- **Instagram:** part 4.

## Part 4: Instagram too (26 Dec 2026)

Owner: "and instagram too". Extension 2.2.0 and `instagram-posts.mjs`. Same box, same Yes, same Coming up; each post says where it goes: both, only Facebook, only Instagram.

- **Meta's rules, read 26 Dec 2026** (developers.facebook.com/docs/instagram-platform/content-publishing and the ig-user/media and media_publish references): a professional account linked to the Page; `instagram_basic` and `instagram_content_publish` on top of the Page's permissions; JPEG only, 8 MB, 4:5 to 1.91:1, 320 to 1440 wide, "on a public server"; no scheduling; a container lasts 24 hours.
- **DanzStak keeps the post and sends it.** The row sits with the member's own records. A queue row says only whose post is due and when; whoever takes it out sends it, so it goes up once. When Instagram doesn't answer, he asks it whether the post is up before trying again. After six tries it stops and says so in Coming up.
- **The timer:** an EventBridge rule `DANZSTAK-Instagram-Posts`, every 5 minutes, on DANZSTAK-Auth-API with the input `{"source":"danzstak.instagram"}`. Set up once by hand (the deploy role can't make it). **Until it exists nothing goes to Instagram**, so set it up before offering Add Instagram.
- **The picture** opens at `/facebook/picture/<64 letters>.jpg` from ten minutes before the post until it is up.
- **Permissions are asked only on Add Instagram.** Facebook refuses the whole request when the app lacks one, so plain Connect Facebook asks for what it always did. Until Meta's review only DanzStak's owners see it.
- **A picture that doesn't fit** gets white at its sides, never a cut. DanzStak's own post without a picture shows the logo card.
- **Not tried on Instagram itself yet.** Meta's guide says the Page's key publishes; its reference says the person's. The Page's is the one kept, so that is tried first.

### Tell Sigmund what you want (26 Dec 2026)

Owner, on this page: "sigmund should wite shomething". He had typed "write something" in the box for what the Page says now, and the button was out of sight below. Now the first box is the wish, in his own words, with the green button right under it; the EPK is already picked, so a wish is enough. Screenshots, the Page's words, EPK and language come after it as extras. The wish goes to Sigmund as `<ask>`: he follows it within the same rules, and a fact in it counts as the artist's own.

### Filled in from the extension (1.9.0, 26 Dec 2026)

Owner, with a picture of this page: "need sigmund to be able to fill out these in the ext". On their Page the artist opens Sigmund, picks the aim (he writes the wish; they can change it), and may tap for a picture of what they see (up to 3) or for the words they marked. "Fill it in on DanzStak" opens this page with the form filled in, once; on this page itself the popup says "Fill it in here". Only the artist's tap on the green button sends it to the AI. He takes a picture only on a tap and never in Messages, and never reads Facebook's page. The consent text changed (number 10), so everyone is asked again.

### The owner's steps, once

1. developers.facebook.com/apps/creation: name it, choose the use case **Manage everything on your Page**, finish.
2. Permissions of that use case: add `pages_show_list`, `pages_read_engagement`, `pages_read_user_content`, `pages_manage_metadata`, `pages_manage_posts`, `pages_manage_engagement`.
3. Facebook Login settings → Valid OAuth redirect URIs: `https://api.danzstak.com/facebook/callback`. Basic settings: privacy policy `https://danzstak.com/privacy.html`, data deletion `https://danzstak.com/privacy.html#facebook-page`.
4. CloudShell (us-west-1), the App ID and App Secret typed there and nowhere else:
   `read -p "App ID: " A && read -s -p "App Secret: " B && echo && aws secretsmanager create-secret --region us-west-1 --name danzstak/meta/app-key --secret-string "{\"appId\":\"$A\",\"appSecret\":\"$B\",\"tokenKey\":\"$(openssl rand -hex 32)\"}" --query Name --output text; unset A B`

### No paid ads

Owner, 26 Dec 2026: "i am not running meta ads", "or google ads", "but i am not gonna run paying ads on the platforms". Artists are reached with free posts on DanzStak's own Page and the public gig list (spec 74).

## Part 5: in the member's own voice (26 Dec 2026)

Owner: "when other users use sigmund for their socials sigmund needs to find out aboiut the user and make post for that users personality".

- While he writes a member's first posts, Sigmund works out how they sound from their own posts and EPK: one short note about style (`sigmund-voice.mjs`, row `SIGMUND#VOICE`). No extra question is used.
- Style only: never a guess about health, beliefs, politics, sexuality, origins, age, money or private life. Too little to go by: no note, and he writes plainly.
- The member sees it beside their Page ("How Sigmund thinks you sound"), and can change it or empty it. He never changes it himself after that.
- Posts and the clean-up are written in it. The facts-only rules stay. DanzStak's own Page keeps Sigmund's voice.
- Disconnect, Forget everything and Delete my account take it.
- Needs the Auth API deploy and extension 2.2.0.

## Part 6: whose Page is it (28 Dec 2026)

Owner, with a picture of DanzStak's Page showing a band's bio: "sigmund i think is getting me and danzstak mixed up". The band's account was connected to DanzStak's Page, and its makeover put the band's words and four posts there. Nothing in the software compared the names.

- A Page whose name has none of the member's press kits' names in it is asked about once: "Is this the right Page?" Until the member says yes, nothing is read for him, planned, changed or scheduled there (`whose` in `facebook-connect.mjs`: makeover, week of posts, free posts). Taking back, moving, deleting and disconnecting always work. No press kit: nothing to compare. The owner's own DanzStak Page is never asked about.
- The makeover names the Page above the list and on its button.
- Take back is kept for each Page by itself, so connecting another Page doesn't lose it. What Facebook refuses stays for another try, and a post still there is given with its address.
- Disconnect deletes it, as the Privacy page says, so the first tap says so and offers Take back.
- Two accounts can work on one Page (28 Dec 2026: the band's and DanzStak's own, one after the other). Take back keeps what he wrote, and puts the older words back only where the Page still says exactly that. Otherwise it takes off only his posts and says so.
