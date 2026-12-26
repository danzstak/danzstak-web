# 75: Post a gig

**Owner, 26 Dec 2026:** "and anybody should be able to post a gig in sigmund that would go to open calls".

Built the same day. The rest is Claude's design.

- **Anybody** means anyone with a free account: a bar, a festival, a wedding. An account is what lets bands answer and lets a scam be stopped.
- **In Sigmund:** typing "post a gig", or "I need a punk band for my bar", opens `post-gig.html` with the words. He fills the form (one question of the day). Also from The Stage -> Open calls, the Menu and the public list.
- **Always said:** where, when, the last day to answer (six months at most), what the act gets paid, and whether it has to pay.
- **Before it goes up:** no emails, phones or links in it, and one check by the AI that it is a real gig, not a scam, sex or drugs. If the check can't run, it isn't posted.
- **On the list:** The Stage, Music HQ and `gigs.html`, marked "Posted by a member. DanzStak hasn't checked who is behind it."
- **Bands pitch on DanzStak:** their words, name and profile go to the poster's page and bell. No email or phone is shown. One pitch a gig.
- **Limits:** 10 gigs up, 5 a day; 30 pitches a day.
- **Report:** on every posted gig. It goes to Admin -> Reports, where Take down removes it. Three members' reports hide it until then.
- Sigmund's own posts and DanzStak's Facebook posts use only the calls he checked himself, never a member's.
- Server: `infrastructure/auth-api/posted-gigs.mjs`, through `POST /sigmund/chat { gig: { op } }`. Rows in the tours table; Delete my account takes them.
