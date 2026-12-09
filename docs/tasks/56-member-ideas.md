# 56. Suggestion box: "What would you like to see on DanzStak?"

Owner 2026-12-09: "and a suggestion with every newsletter", then "suggestion from members of what they would like to see in danzstak".

Members tell DanzStak what they want built. Every newsletter and every weekly Signal update asks for ideas and links here; when an idea ships, the weekly update says so.

## The suggestion box: danzstak.com/ideas.html (Menu → Account → Suggestion box)

Owner 9 Dec, same hour: "like in the writers dashboard or the signal portal or how sync works others things they would like to see in danzstak a suggestion box", "somethings for us to consider". A **private** box: suggestions go to DanzStak only, they are not a public list or a vote.

- **Send a suggestion:** what you'd like to see (up to 120 characters), an optional "tell us more" (up to 1,000), and which part of DanzStak it's about: EPK & booking, SYNC, Mix & posts, Bazaar & shop, Events, The Signal & writers' portal, Newsletters, Something new. Signed in only; 3 a day per member. No pictures; a link is shown as plain text.
- **Your suggestions:** the member sees only their own, each with its status, set by the owner: Received, Thinking about it, Planned, Building, Live (with a link to where it is), Not for now (one line why). A bell notice when one goes to Planned or Live.
- The author can delete their own suggestion any time. Nothing a member sends is shown to other members.
- it/fr/es.

## Admin → Ideas (owner only, server-checked)

Newest first, filter by part and status; set status and the one line; group duplicates (each sender still gets the status notice); hide spam. A count per part shows what members ask for most. Each action is written to the admin log. Counts only on the ops page: ideas this week, total, Live this month.

## In the newsletter and the weekly update

- Every DanzStak newsletter and weekly Signal update ends with: "What would you like to see on DanzStak? Tell us: https://danzstak.com/ideas.html".
- The weekly update's "New this week" says when a feature came from a member idea ("You asked for it"), never naming the member unless they agreed.
- Until this page ships, the line points to support@danzstak.com.

## Server

Routes `GET /ideas` (the member's own only), `POST /ideas` (new), `DELETE /ideas/{id}` (author or owner), `POST /ops/ideas` (owner: status, merge, hide). Ideas in the tours table partition `ideas` (one item each). Paused accounts can't send. The account eraser removes a member's suggestions. Deploy route list and one smoke check.

## Checks

`test-member-ideas.cjs` (3 a day, a member never sees another's suggestion, status notice once, paused refused, eraser removes), `browser-checks/ideas-page.cjs` (320-430 en+it, centre taps), `browser-checks/ops-page.cjs` (Ideas tab).
