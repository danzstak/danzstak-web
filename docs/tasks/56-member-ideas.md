# 56. Member ideas: "What would you like to see on DanzStak?"

Owner 2026-12-09: "and a suggestion with every newsletter", then "suggestion from members of what they would like to see in danzstak".

Members tell DanzStak what they want built. Every newsletter and every weekly Signal update asks for ideas and links here; when an idea ships, the weekly update says so.

## The page: danzstak.com/ideas.html (Menu → Account → Suggest an idea)

- **Send an idea:** one line (what you'd like, up to 120 characters), an optional "why" (up to 1,000), and a kind chip: EPK & booking, SYNC, Mix & posts, Bazaar & shop, Events, The Signal, Other. Signed in only; 3 ideas a day per member. No pictures, no links (a link is shown as plain text).
- **Ideas from members:** the list of everyone's ideas, newest first by default, with a "Most wanted" tab sorted by "Me too" taps (counts only). A member taps **Me too** once per idea (taps again to take it back). The author's name shows; members can hide their own name ("Post without my name").
- **Status on each idea,** set by the owner: New, Thinking about it, Planned, Building, Live (with a link to where it is), Not for now (one line why). A member whose idea, or one they tapped Me too on, goes to Planned or Live gets one bell notice.
- The author can edit for 1 hour and delete their own idea any time (Delete everywhere rules). Reports go to the owner's Reports queue like posts.
- it/fr/es (and the member's language for the page; ideas stay in the language written).

## Admin → Ideas (owner only, server-checked)

New ideas first, then by Me too count; set status and the one line; merge a duplicate into another (its Me too taps move over); hide spam. Each action is written to the admin log. Counts only on the ops page: ideas this week, total, Live this month.

## In the newsletter and the weekly update

- Every DanzStak newsletter and weekly Signal update ends with: "What would you like to see on DanzStak? Tell us: https://danzstak.com/ideas.html".
- The weekly update's "New this week" says when a feature came from a member idea ("You asked for it"), linking the idea; the member's name only if they left it on.
- Until this page ships, the line points to support@danzstak.com.

## Server

Routes `GET /ideas` (public to signed-in members: list, tab, page), `POST /ideas` (new), `POST /ideas/{id}/metoo`, `PATCH /ideas/{id}` (author edit in 1 hour), `DELETE /ideas/{id}` (author or owner), `POST /ops/ideas` (owner: status, merge, hide). Ideas in the tours table partition `ideas` (one item each; Me too as one item per member per idea, conditional write, count kept on the idea). Paused accounts can't post or tap. The account eraser removes a member's ideas and taps. Deploy route list and one smoke check.

## Checks

`test-member-ideas.cjs` (3 a day, one Me too per member, take back, merge moves taps, status notice once, paused refused, eraser removes), `browser-checks/ideas-page.cjs` (320-430 en+it, centre taps, Most wanted order, hide my name), `browser-checks/ops-page.cjs` (Ideas tab).
