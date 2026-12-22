# 63. Campaign results: every DanzStak email campaign, broken down, and what works

Queue row **CAMPAIGN-RESULTS**. Code: `infrastructure/auth-api/campaign-results.mjs`, the `/ops/campaigns` route in
`ops.mjs`, the SNS routing in `index.mjs`, the Admin panel `assets/ops-campaigns.js`. Checks: `test-campaign-results.cjs`,
`browser-checks/ops-page.cjs` (Campaign results).

## What the owner asked for (16 Dec 2026)

- "Need to stay on top of these press releases"
- "In the adminops there should be a whole newsletter tracking of results"
- "Sigmund needs to be able to correlate the variations in the data and pick and choose which types of releases get the most interaction"
- "Correlations of variables"
- Claude proposed three things (below); the owner answered: "yes turn on tracking, all newsletter, do your idea for 1. 2. 3."
- Then: "News covers all types of email campaign. Keep data on all campaigns"

The three ideas he said yes to (Claude's words, the owner's yes):

1. **Results on Admin per campaign**, broken down by version, kind, language, region, outlet kind and send time, each
   group with its rates.
2. **Record opens and clicks** for campaign mail. Clicks are the firmer measure; opens are a guide, because many mail
   apps load the tracking picture by themselves.
3. **Sigmund compares the groups** once each has enough sends and says what he would try next. The send itself still
   waits for the owner's yes to the exact release, sender and list (standing rule).

Everything below this line is **Claude's design**, not the owner's words. Where a number or a rule was chosen by Claude,
it says so.

## Which mail counts

"All types of email campaign": press releases, Signal sends, DanzStak's own newsletters, cards (like the Christmas card)
and outreach. A campaign id is its kind and a short name: `press-2027-01-holiday`, `card-2026-christmas`,
`news-2027-01`. The launch release keeps its old id `press-2026-12-24`.

DanzStak's own **fan newsletters** (sent from the owner group's accounts with the newsletter tool) already keep their
own counters (sent, bounced, complained, opens, taps, unsubscribed). The panel shows those counters as they are; they
are not mixed into the comparisons, because they go to fans who asked for them, not to outlets.

Booking mail members send (`DanzStakTourManager`) is never part of this. Member newsletters are never part of this.

## How a campaign is sent so it can be measured (the sender's rules)

These are rules for whoever sends a DanzStak campaign (today the managing session, later Sigmund):

1. **Configuration set `DanzStakCampaigns`** (us-east-1). It sends delivery, bounce, complaint, reject, open and click
   events to the SNS topic the Auth API already reads, and bounces, complaints and rejects to the owner's alert topic.
   Booking mail stays on `DanzStakTourManager`.
2. **Two message tags on every send:** `DanzStakCampaign` = the campaign id, and `DanzStakSend` = the send key: the
   outlet's website host with its dots as underscores (`rumore_it`), or `r-` and a hash for a person (never an address).
3. **The row comes first.** Before the send, write the send's row in DANZSTAK-Tours: `userId` = the campaign id,
   `tourId` = the send key, with the variables: `version`, `language`, `region` (when known), `audience` (outlet kind,
   or `fan`, `member`, `venue`), `wave`, `sentAt`. After the send, add the SES `messageId`. An event never creates a row:
   an event for a send with no row is counted as unmatched and dropped.
4. **One index row per campaign:** `userId` = `campaigns`, `tourId` = the campaign id, with `title`, `kind`, `startedAt`
   and `tracked` (false only for a campaign sent before tracking was on).
5. **Our own links carry a link tag** (`ses:tags` with a short name such as `join` or `read`) so a click says which link
   it was. The link itself is never stored.
6. Nothing goes out until the owner says yes to the exact release, sender and list. DACH stays out until the lawyer says yes.

## What is stored for an event

On the send's row only, through one conditional UpdateItem:

- first-time stamps: `deliveredAt`, `openedAt`, `clickedAt`, `bouncedAt` (permanent bounces; `state` = bounced),
  `softBouncedAt` (a transient bounce, not counted as bounced), `complainedAt` (`state` = complained), `rejectedAt`;
- counters: `opens`, `clicks`, and `click_<tag>` per link tag;
- `seen`: the SNS message ids already counted (at most 200), so a repeated SNS delivery is counted once;
- `lastEventAt`.

The update only applies when the row exists, the SNS message is new, and the row's `messageId` (when it has one) is the
message the event is about. **Never stored:** the address, the IP, the user agent, the link, or anything from the mail
apart from the tags above.

Until the Auth API deploy that carries this code, open and click events on `DanzStakCampaigns` are not stored, so no
campaign goes out on that set before the deploy.

## What Admin shows (Admin → Watch → Campaign results)

- **All campaigns** (when there is more than one), then one card per campaign, newest first: kind, the San Francisco
  dates it went out, whether opens and clicks were tracked, and Sends, Delivered %, Opened %, Clicked %, Replied, Yes,
  Published.
- **DanzStak's own newsletters**: their counters.
- **Open the breakdown**: the groups of one variable (Kind, Version, Language, Region, Audience, Wave, Hour and Weekday
  in San Francisco time, and Campaign for all of them), each with its size and Delivered, Opened, Clicked, Replied, Yes
  and Published rates and an interaction bar. **Cross with** a second variable for one row per pair (owner: "Correlations
  of variables"). A group under the minimum size says so.
- **What Sigmund sees so far**: the lessons below, and the next send he would try.

Rates are over delivered sends; bounces and complaints over sends. A group with any untracked send shows no open or click
rate ("--"), never a false 0. The launch release (sent before tracking) counts delivered as "not bounced" and shows
opens and clicks as not tracked. Owner only (server-checked), counts only, no address anywhere. Italian, French and Spanish.

**Interaction** = clicked, replied, said Yes (joined) or published.

## Sigmund's comparison (Claude's choices)

- Per variable (kind, version, language, region, audience, hour, weekday), only groups with **at least 30 delivered sends**
  are compared (Claude's number).
- The group with the highest interaction rate is compared with the rest of those groups, and the group with the most
  bounces with the rest, by a two-proportion z test. A difference counts as **clear at z ≥ 1.96** (about 95%); below
  that the line says it may be chance (Claude's threshold).
- **Next send:** for each variable he can choose (kind, version, audience, hour, weekday), the clear winner. With no clear
  winner he says to send two versions side by side. This is a suggestion on Admin; the send waits for the owner's yes.

## Not built yet (said plainly)

- Sigmund's planner and daily routine reading these lessons when he drafts the next release (finder.md Part 15 note).
- A nightly note to the owner with the day's campaign numbers.
- Replies and Yes for people (not outlets) come from the inbox reader once `press-replies` is allowed.

## Checks

- `test-campaign-results.cjs`: events of other sets, without tags or of other types are ignored; the update's shape and
  its three conditions; no address, IP, user agent or link written; applied, repeat, other message, no row and a failed
  write each counted; San Francisco hour and weekday; region names; the launch release split into its Signal send and
  press release; rates; groups and crosses; lessons only past 30 delivered and clear only past 1.96; the route (owner 200,
  member 403 "Not found", other origin 403, POST 405, bad id 400, unknown 404, not wired 503); no address, message id,
  SNS id or link in any answer; the SNS order (campaign, then newsletter, then booking mail); the outlet read without its
  address or token; deploy route, smoke check, it/fr/es words, page and cache.
- `browser-checks/ops-page.cjs`: the panel and the breakdown at 320/360/390/430 and 1280px, English and Italian, light and
  dark, centre taps, 44px buttons, nothing wider than the screen, no address.
