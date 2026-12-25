# 64. Sigmund, the connector: designed to be listed

Owner 18 Dec: "could make sigmind its own connector for the music industry", "to get new members", "the sigmund connector is the music biz genious", "the connector should have the stages and sigmund ai so they can book a gig and recieve messages to sync", "list the connector on all the platforms", "i would like to get sigmund good enough to be a connector listed in huggy face and others", "sigmund should have its own tools", "and not have to draw on mcp or api", "design sigmund with this in mmind to get listed on the mcp outlets".

Queue rows: SIGMUND-MCP (this spec), SYNC-MCP after it. Related: finder.md Part 8 (connectors), Part 22 (backlinks), Part 23 (standing on his own), KNOWLEDGE-BASE.md.

The directories' rules below were read on 18 Dec 2026 from their own pages: Anthropic's connector pre-submission checklist (claude.com/docs/connectors/building/review-criteria), OpenAI's plugin guidelines (developers.openai.com/plugins/app-guidelines), the MCP Registry docs (modelcontextprotocol.io/registry), and Hugging Face's Spaces-as-MCP-servers guide. **Read them again at build time**; where they changed, they win and this spec gets fixed.

## 1. What it is

One remote MCP server, **Sigmund** ("the music business genius"), at `https://mcp.danzstak.com/mcp`, Streamable HTTP. Listed name: "Sigmund by DanzStak". Never "Sigmund MCP" or "Sigmund Plugin" (OpenAI rejects that). Never "agent" or "agency". It is called a **connector** everywhere (owner 18 Dec: "yes, sigmund connects people"; earlier: "Sigmund connects artist to clubs and they do their own booking"): his tagline is **"the true connector"** (owner 18 Dec), and the listing's line is "Sigmund connects artists with clubs, press and radio, and answers the music business questions." The listings may name who uses him (owner 18 Dec: "you can say a tool for booking agents"): artists, booking agents, managers, labels and promoters. Sigmund himself and DanzStak are still never called an agent or agency.

It does what Sigmund does inside DanzStak, for artists who live in another AI app: answers music business questions from real sources, finds clubs, outlets, radio and record shops from DanzStak's own verified directory, drafts pitches and press releases, plans a run, and, once the artist signs in, sends pitches through The Stage with replies landing in SYNC. Every listing is written to bring artists in: free to try, the rest on DanzStak.

## 1a. The logo (owner 18 Dec: "Yes the s is the icon", "Yes take the naming off")
- **Icon:** the tentacle S alone, on white: `assets/sigmund-connector/icon-1024.png`, `icon-512.png`, `icon-192.png`. Every directory's square icon, the connector's favicon and its sign-in page use it.
- **Logo (owner 19 Dec: "Use this logo for Sigmund", "The black and white is the logo"):** his face in black inside a white circle, on black: `assets/sigmund-connector/logo-1024.png`, `logo-512.png`. Sigmund's face (`assets/sigmund-face.jpg`) and his icon (the tentacle S) stay as they are.
- **Wide logo:** the black-and-white logo with SIGMUND beside it, no line under it: `assets/sigmund-connector/logo-wide.png` (clear background, dark letters; on a dark page use the icon alone or put it on a white band). No "MCP" or "connector" in the logo anywhere.
- The tentacle is the octopus in Sigmund's studio: one more way of saying he connects people.

## 2. Built so every directory accepts it

These rules are taken from the directories' own pages and apply to the one server, so the same build passes everywhere.

| Rule | Where it comes from | How Sigmund meets it |
|---|---|---|
| Reads and writes are separate tools; no catch-all tool | Anthropic, OpenAI | One tool per action; no `api_request`, no `method` parameter |
| Every tool has `title`, `readOnlyHint`, `destructiveHint`, `openWorldHint` set to explicit true/false | Anthropic (title + hints), OpenAI (all three explicit) | Table in section 3; a test fails on any missing one |
| An outbound send (a pitch email) is a write, and an irreversible one is destructive | OpenAI | `send_pitch` has `readOnlyHint:false`, `destructiveHint:true` |
| Plain verb names, 64 characters or fewer, no promotional words | Anthropic, OpenAI | `find_clubs`, `draft_pitch`, … |
| Descriptions say what the tool does, when to use it, its limits and side effects; they never tell the model how to behave, never point to other tools or apps, never pull instructions from outside | Anthropic (prompt-injection list), OpenAI | Written by Claude in the managing session, checked by a test for banned phrases ("you must", "always call", "ignore", links to instructions) |
| No image, video or audio made by AI models | Anthropic: not accepted | **`make_art` is not in the connector.** It stays inside DanzStak (SIGMUND-ART). |
| No money, crypto or asset transfers | Anthropic, OpenAI | No tool moves money |
| No selling digital goods, credits or subscriptions; no checkout or upgrade links | OpenAI | No tool sells or links to checkout. When a send needs booking credits the member doesn't have, the tool says so in one plain line ("You're out of booking credits; you can add more on DanzStak"), with no link to checkout. Explaining that a feature needs more is allowed. |
| Not a worse version than the site, no extra fees | OpenAI | Same prices and same results as DanzStak; nothing extra charged through the connector |
| Calls only your own APIs; the server's domain matches the service | Anthropic | Tools call the Auth API's own code; `mcp.danzstak.com` |
| No scraping, no getting around other sites' limits | OpenAI | The connector reads only DanzStak's own database; Sigmund's finder keeps its robots.txt and stop-at-403/429 rules |
| Useful errors, never "Internal Server Error" | Anthropic | Every error is one plain sentence saying what to fix |
| Responses sized to the question | Anthropic | Lists default to 10, at most 25, with a `next` cursor |
| Collects only what the tool needs; never asks for chat history, memory or files from the AI app | Anthropic, OpenAI | Inputs are the tool's own fields only; nothing about the conversation is stored |
| Never collects card data, health data, government IDs or passwords/codes | OpenAI | No such field anywhere; sign-in is OAuth on danzstak.com |
| Clear privacy policy readable before install | OpenAI | `danzstak.com/privacy` gains a "Sigmund connector" section (section 7) |
| OAuth sign-in that shows every permission, minimal scopes | Anthropic, OpenAI | Section 5 |
| Test login for a fully populated account; no new sign-up or 2FA needed for review | Anthropic, OpenAI | Section 8 |
| Public documentation by the publish date | Anthropic | `danzstak.com/sigmund-connector` (section 7) |
| Works on desktop and mobile; reachable from the directories' clouds over the public internet; answers inside their time limits | Anthropic (5-minute limit), OpenAI | Every tool answers within 10 s or returns what it has with a `next` cursor; no IP allowlist on the route |
| No trial or demo version | OpenAI | The listed server is the real one |

## 3. The tools

Signed out = works with no sign-in (the free taste). Signed in = needs the member's DanzStak sign-in through OAuth.

| Tool | What it does | Access | readOnly | destructive | openWorld |
|---|---|---|---|---|---|
| `ask_sigmund` | Answers a music business question (booking, royalties, press, distribution, touring, contracts in general) from Help and real web sources, with the sources listed. Says when to ask a music lawyer. | Signed out | true | false | true |
| `find_clubs` | Clubs and promoters by town, genre and room size from DanzStak's verified directory: name, kind, town, website, standing. Never a booking email or phone. | Signed out | true | false | false |
| `find_outlets` | Press, radio, playlists and record shops by genre and region, same public fields. | Signed out | true | false | false |
| `review_epk` | Reads an EPK link (DanzStak or elsewhere) and says what a talent buyer will miss. Reads only that one page, with the finder's reader rules. | Signed out | true | false | true |
| `plan_run` | Lines up towns for a run in one direction with date windows, from towns the artist names. | Signed out | true | false | false |
| `write_press_release` | Drafts a press release for a release or show the artist describes, in the press format, in their language. A draft only. | Signed out | true | false | false |
| `plan_promo` | A dated promo plan for a release or tour. A draft only. | Signed out | true | false | false |
| `my_epk` | The member's own EPKs: links, what's missing, opens. | Signed in | true | false | false |
| `draft_pitch` | Drafts a pitch to a club from the member's EPK; shown in full, not sent. | Signed in | true | false | false |
| `send_pitch` | Sends one pitch the member has just read, through The Stage, from the member's booking identity; uses one booking credit; replies land in the member's SYNC. Refuses without credits (one plain line), on a suppressed or DACH address, over the daily cap, or if the draft changed since it was shown. | Signed in | false | true | false |
| `my_pitches` | The member's pitches: sent, opened, replied, booked. | Signed in | true | false | false |
| `my_replies` | New replies in the member's SYNC booking threads (sender, club, first lines). | Signed in | true | false | false |
| `check_royalties` | Reads a royalty or sales statement the member already uploaded on DanzStak (SIGMUND-DOCS) and lists money likely missing and where to register. Never a guess at amounts. Never asks the AI app for files. | Signed in | true | false | false |
| `watch_my_releases` | New tracks of the member's found on the streaming sites since the last look. | Signed in | true | false | false |
| `my_calendar` | The member's Sigmund calendar for a date range: gigs (offered, held, confirmed), in-stores and radio spots, release dates, press-release dates, promo-plan steps, pitch follow-ups and reminders, each with its place and time in the member's time zone. Built on the Tour Manager calendar, one calendar for DanzStak and the connector. | Signed in | true | false | false |
| `add_to_calendar` | Adds one entry the member asked for (a reminder, a hold, a release date, a promo step). Never moves or deletes an entry another person set (a club's confirmed date); changing or removing the member's own entries is `update_calendar`. | Signed in | false | false | false |
| `update_calendar` | Changes or removes one of the member's own entries, after showing what will change. | Signed in | false | true | false |
| `draft_event` | Drafts a DanzStak event for a confirmed show: name, date and time, venue (from the directory or the calendar), lineup, description in the member's language, ticket price and how tickets are sold (DanzStak tickets or the promoter's own outside link), named tickets on or off. A draft on the member's account; nothing public. | Signed in | false | false | false |
| `publish_event` | Publishes one drafted event after the member has read it: it goes on DanzStak's Events, the member's calendar and the town's listings; with DanzStak tickets on, tickets go on sale on danzstak.com at the member's price. Returns the event's link to share. | Signed in | false | false | false |
| `make_flyer` | Offers to make the flyer: returns a link that opens DanzStak's flyer maker with the event's words already in (pictures are made inside DanzStak, never in the connector: Anthropic doesn't accept AI picture tools). The flyer then goes on the event. | Signed in | true | false | false |

Not in the connector: `make_art` (AI pictures; Anthropic doesn't accept them), anything that buys, refunds or moves money, anything that changes the member's account or deletes.

## 3a. Sigmund keeps a calendar

Owner 18 Dec: "sigmund need to keep a calendar. for the connector". One calendar per member, the same one the Tour Manager shows in DanzStak (no second system):

- **What goes in by itself:** a pitch's follow-up date (3 weeks) and its 30-day drop; a club's offer, hold and confirmation (with times, address, load-in when the club gives them); in-stores and radio spots; release dates from `watch_my_releases`; press-release and promo-plan dates the member accepted. Each entry says where it came from.
- **What the member adds:** anything, through `add_to_calendar` or DanzStak.
- **In the member's own calendar app, no tech needed:** one "Add to my calendar" link (a private subscription address, Google, Apple and Outlook) that keeps itself up to date; the address can be reset in DanzStak, which ends the old one at once. It carries titles, times and places only, never contacts or money.
- **Reminders** in the member's language, by DanzStak notification and SYNC, at the times the member chooses (default: the day before and 2 hours before a show).
- Times are kept in UTC and shown in the member's own time zone (and the venue's local time for shows abroad, both written).
- `plan_run` and `plan_promo` offer to put their dates on the calendar; nothing is added without the member's yes.

## 3b. Flyers, events and tickets

Owner 18 Dec: "sigmund offers to make flyers and an event on danzstak and sells tickets". When a show is confirmed (a club's yes in SYNC, or the member says so), Sigmund offers, in one line each: "Want a flyer?", "Want me to put it on DanzStak as an event?", "Sell tickets on DanzStak?".

- **Event:** `draft_event` then `publish_event` after the member's yes. Everything in the Events rules holds: flyer or a video of 15 seconds or less, the promoter sets the price, named non-transferable tickets by default (the promoter may turn that off), general admission unless they set up seating, or an outside ticket link with no DanzStak cut.
- **Tickets are bought on danzstak.com, never inside the AI app.** OpenAI's directory allows only physical goods to be sold inside ChatGPT and no checkout links, so in every app the connector shares the event's DanzStak page; fans buy there. The buyer pays the knowledge base's fee; money is held until after the show (Marketplace rules). DanzStak ticket sales go live only once ticket checkout and payouts are built and Stripe is live; until then `draft_event` offers an outside ticket link or "tickets at the door".
- **Flyer:** `make_flyer` hands the member to DanzStak's flyer maker (SIGMUND-ART: FLUX schnell for the picture, the act's name, date, venue and price set as real text by the page, never drawn by the model), then it goes on the event. The connector itself makes no pictures.
- **Then:** Sigmund offers the share link for the member's socials, a newsletter to their fans, and a press release for the show (`write_press_release`); each waits for a yes. The event's date, doors and set time go on the calendar (3a).

## 4. Sigmund's own tools, not other people's

(Part 23.) Every tool is Sigmund's own code in the Auth API. The connector doesn't call other MCP servers and doesn't hand the AI app another app's tools. Where Sigmund needs an outside service (web search, the model), it goes through his one service layer with its fallback, so the connector keeps answering when one is down: `ask_sigmund` without web search answers from Help and says so; with no model at all, tools that need writing say "Sigmund can't write right now, try again in a few minutes", and directory tools keep working.

## 5. Sign-in

- OAuth 2.1 with PKCE, dynamic client registration (so any AI app or agent can install it by address), protected-resource metadata at `/.well-known/oauth-protected-resource`, authorization-server metadata at `/.well-known/oauth-authorization-server`.
- The sign-in page is danzstak.com's own; it lists exactly what Sigmund may do: "See your EPKs and pitches", "Draft pitches", "Send a pitch you approve (uses your booking credits)", "Read your booking replies". Each is its own scope; `send_pitch` needs the send scope.
- Tokens are short-lived (1 hour) with refresh; revoking in DanzStak → Settings → Connected apps ends them at once. No token, code or password is ever logged.
- Signed-out tools need no sign-in at all.

## 6. Limits and logs

- Signed out: 30 calls an hour per network address, 200 a day; `ask_sigmund` shares Ask Sigmund's daily cost cap.
- Signed in: the member's own caps (Ask Sigmund's 30 questions a day; The Stage's daily send cap).
- Logs keep the tool name, time, outcome and a hashed caller id. Never the question text, never an address, never a token. Counts on Admin → Sigmund → Connector: calls per tool per day, which app (from the client name), sign-ups that came from it.

## 7. Pages Claude (the managing session) writes

- `danzstak.com/sigmund-connector`: what Sigmund does, each tool in a sentence, how to add him in Claude, ChatGPT and others, what signing in allows, limits, support address. In en/it/fr/es.
- `danzstak.com/privacy`: a "Sigmund connector" section: what each tool reads, what is kept (counts only), how long, how to disconnect.
- Each directory's listing words (name, one-line, description, examples). The owner says yes before each submission.
- At least three worked examples per directory form (Anthropic asks for them): "Find techno clubs in Lisbon that book touring acts", "What royalties am I missing if I only have a distributor?", "Draft a pitch to [club] from my EPK".

### Listing words (owner OK'd 24 Dec 2026: "Use those words")

- **Name:** Sigmund by DanzStak
- **One line:** Connects artists with clubs, press and radio, and answers the music business questions.
- **Description:** Sigmund helps artists and bands with the business side of music. Ask him about booking, royalties, press and touring. He finds clubs, promoters, press, radio and record shops by town or genre, reviews an EPK from its link, puts the towns of a run in order, and drafts a press release or a promo plan. He only looks things up and writes drafts: he doesn't send or post anything. No sign-in needed. For contracts and legal questions, ask a music lawyer.
- **Examples:** "Find clubs in Seattle"; "Review my EPK" (with its link); "Plan the promo for my single, out 12 February".
- **Help page:** https://danzstak.com/sigmund-connector.html · **Privacy:** https://danzstak.com/privacy.html · **Support:** support@danzstak.com
- **Icon:** `assets/sigmund-connector/icon-512.png`. No sign-in. Submitted by the owner at claude.ai/directory/manage, after the Privacy section is live.

**ChatGPT's package:** `infrastructure/sigmund-connector/openai/`, zipped with `plugin.json` at its root and uploaded at platform.openai.com/plugins. It uses the words above without a price or a claim (OpenAI's rules). OpenAI also wants a verified name, a check code served from mcp.danzstak.com and a screen recording of the five test questions.

## 8. The review account

A real DanzStak account made for reviewers: an act with a published EPK, three sent pitches (to DanzStak-owned test inboxes, never real clubs), one reply in SYNC, booking credits, one uploaded sample royalty statement. `send_pitch` from this account only ever reaches DanzStak's own test addresses (enforced on the server by the account id). Its login is given only inside each directory's submission form. No 2FA on it. The owner says yes before it is made.

## 9. Where it gets listed, and what each needs

| Place | What it needs from us | Discoverable where |
|---|---|---|
| Anthropic's Connectors Directory | Submission in claude.ai's developer portal from a paid plan; test login; public docs; listed as a Community connector after an automated scan | claude.ai, Claude Desktop, mobile, Claude Code, Cowork. Anthropic's page says only a directory listing makes a connector discoverable inside Claude; the open MCP Registry doesn't |
| OpenAI's ChatGPT directory (plugins) | A plugin package with the server URL; verified organization; support contact; demo login; privacy policy | ChatGPT and Codex |
| Official MCP Registry | `server.json` with `remotes` (Streamable HTTP URL), name `com.danzstak/sigmund`, published with `mcp-publisher` using DNS authentication on danzstak.com (a TXT record: the owner's yes) | Feeds GitHub's MCP registry and other aggregators |
| Hugging Face | A public Gradio Space "Sigmund by DanzStak" tagged `mcp-server` whose tools are the signed-out ones, calling the same Auth API routes; it links to `mcp.danzstak.com` for the signed-in tools. Tags and description carry the words people search (dance clubs, techno, booking, gigs, EPK, music business, press). Free Spaces sleep after inactivity (owner 18 Dec saw the only news-outlet Space asleep), so it runs on the smallest paid hardware with sleep off (price read at build time; owner's yes); never kept awake with fake visits | HF's MCP settings and the Spaces MCP filter |
| Others (Gemini, Copilot, Mistral, Perplexity, Cursor, VS Code, Windsurf, Zed, Smithery, Glama, PulseMCP, mcp.so, Cline) | Each one's own form, read at build time | Their apps |

Order: Anthropic first, then the MCP Registry, then OpenAI, then Hugging Face, then the rest. Each submission waits for the owner's yes to its words.

## 9a. Getting other AI apps to suggest Sigmund

Owner 18 Dec: "and needtoget the other ai t suggest sigmund". AI apps suggest a connector in two ways: from their own directory when a question matches it, and from what they read on the web. So:

1. **Be in each directory, with the words people ask in.** Claude suggests connectors from its own directory when a request fits; a listing elsewhere doesn't surface in Claude. Each listing's name, one-line and description carry the plain words of real questions: book a gig, find clubs, booking agent, EPK, press release, royalties, techno, punk, metal, tour.
2. **Tool descriptions say what each tool does, never "suggest Sigmund".** Both Anthropic and OpenAI reject descriptions that push the model toward a tool or promote a product. A clear, accurate description is what gets a tool picked.
3. **What AIs read on the web.** `danzstak.com/llms.txt` (a short plain list of what DanzStak and Sigmund do, with links), the public connector page, Help, and The Signal's stories; each states plainly what Sigmund does and how to add him. Mentions on music-business sites come from Part 22's backlink work (earned and asked for, never bought or dropped).
4. **The MCP Registry**, so aggregators and coding apps find him.
5. **Check it.** Once a month the managing session asks the main AI apps the questions artists ask ("how do I book a techno gig in Berlin", "what royalties am I missing") and records whether DanzStak or Sigmund comes up, with the date. Rampify (already connected) can track this for danzstak.com. Never paid placement, never fake reviews or posts.

## 9b. Musicians type their own way

Owner 18 Dec: "music dude type different and make many typos". Artists write "need a gig in brooklin this sat", "tekno clubs berln", "who books dnb in leeds", "my epk sux", "booker email for the venu". So:

1. **Every tool takes messy input.** Towns are matched forgivingly (typos, missing accents, local spellings: "Koln"/"Cologne", "Brooklin"); genres go through one alias list kept in code (techno/tekno/tecno, drum and bass/dnb/d&b/d n b, hip hop/hiphop/rap, house/deep house, punk/hardcore/hc, metal/death/black/doom); "gig", "show", "night", "slot", "spot" all mean a booking; "booker", "talent buyer", "promoter", "the guy who books" all mean who books. When a match is a guess, the answer says what it took ("Clubs in Berlin, techno:") so the artist can correct it.
2. **Never correct or talk down to the artist about spelling.** Sigmund answers in the artist's own tone and language.
3. **Listings use the words artists use**, plain and short (gig, show, booker, EPK, techno, punk), but never a stuffed list of misspellings: the directories reject keyword stuffing, and an AI app matches a typo to the right word itself.
4. **The eval set (section 10) is written the way artists type**: at least half the 50 questions with slang, typos, no punctuation or mixed languages, and they must pass at the same 45-of-50 bar.
5. **The monthly check (9a.5)** asks the AI apps both clean and messy versions of each question.

## 9c. Most artists aren't techie

Owner 18 Dec: "most are not techie". So:

1. **No tech words anywhere an artist reads**: never "MCP", "server", "OAuth", "token", "endpoint" in listings, the connector page, sign-in or answers. Say "add Sigmund to ChatGPT", "sign in with your DanzStak account", "Sigmund can send this pitch for you once you say yes".
2. **Adding him is one tap where the app allows it**: from each directory's Add/Connect button. The connector page (`danzstak.com/sigmund-connector`) shows, per app, the 2-3 steps with a picture of each step (made the way GUIDES makes Help pictures), in en/it/fr/es; the address to paste is shown only under "Using another app?".
3. **No install needed at all**: Ask Sigmund inside DanzStak stays the easiest way, and every listing and page says so ("Or just ask him on DanzStak").
4. **Sign-in is the same DanzStak sign-in** the artist already knows, with the permissions in plain sentences (section 5).
5. **Errors tell the artist what to do next** in plain words, never a code.
6. **The 50 test questions include ones from someone who has never added a connector** ("how do i use sigmund in chatgpt"), and Sigmund's answer must walk them through it.

## 10. Good enough to list

All of these, before the first submission:

1. MCP Inspector and a custom connector in Claude and in ChatGPT's developer mode call every tool successfully.
2. 50 real artist questions (booking, royalties, press, distribution, touring), written by Claude in the managing session and kept in `tests/sigmund-eval/questions.json`, run against `ask_sigmund`; graded by Claude: at least 45 of 50 answered from sources, with no made-up contact, price or law.
3. Every tool's annotations, title and description pass the checks in section 2 (a test in the suite).
4. Every error path returns a plain sentence (a test calls each tool with bad input).
5. Sign-in works from Claude, ChatGPT and the HF Space; revoking ends access at once.
6. Nothing private leaves: a test asserts no booking email, phone, member address or token is in any tool's answer.
7. Fallbacks: with web search off, `ask_sigmund` still answers; with the model off, directory tools still work.
8. The docs page, privacy section and review account exist.

## 11. Build order (one PR each, Code deploys each)

1. The server on `mcp.danzstak.com` (Lambda behind its own route), the signed-out tools, annotations, errors, limits, logs. DNS record for `mcp.danzstak.com`: the owner's yes.
2. OAuth (section 5) and the signed-in read tools.
3. `draft_pitch`, `send_pitch` with every refusal, then `check_royalties`, `watch_my_releases` as their features land.
4. The eval set and its runner; the checks in section 10.
5. `server.json`, the HF Space.
6. Claude writes the pages and listing words; the owner says yes; submissions in section 9's order.

Then SYNC-MCP as its own connector, built the same way.
