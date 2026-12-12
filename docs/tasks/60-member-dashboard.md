# 60. Your dashboard: every member sees their own data and campaign results, and runs their DanzStak presence

Owner, 12 Dec 2026:
- "on the users profile there should be a members dashboard so they can see their data as well"
- "and manage how they use danzstak"
- "one of the buttons on the profile page should be that users dashboard to admin their danzstak presence"
- "and see results of their danzstak campaigns"

The owner has Ops (spec 49) for the whole site. Every member gets the same thing for themselves: one page that shows what their presence on DanzStak is doing, what each campaign brought back, and every control over how they use DanzStak. Claude designed it; Code builds it on the UI kit.

## 1. Where it opens

- **Dashboard is a button on the member's own profile**, in the action row under the picture band: Lucide `layout-dashboard` plus the label "Dashboard". On your own profile it is the first button (F9: "owner: Dashboard / + Create / edit"). Visitors never see it, and the server never sends a visitor anything from it.
- Also a **Dashboard** tile in Menu and a line in the avatar menu.
- It opens `dashboard.html` for signed-in members only. A signed-out visitor goes to sign-in and comes back to the dashboard.
- **One page for every kind of member:** fan, artist, DJ, band, venue, record shop, writer, photographer. A section that doesn't apply to someone is hidden, not shown empty. A fan with no shop sees no Shop row in "Your campaigns"; they see one line, "Start a shop", under Manage instead.

## 2. The page, top to bottom

The header shows the avatar, the name, "Your dashboard" and the period pills **7 · 30 · 90 days** (default 30). A number compared with the previous period shows ▲ or ▼ with the percentage. A number DanzStak can't know shows "--" with one short line saying why (for example "Some mail apps hide opens").

1. **Your presence**
   - Activity: profile views, new friends and followers, posts, photos and videos added, reactions and comments received, and Roll and Dailies views.
   - Your links: taps on your DanzStak links from outside DanzStak (profile, EPK, posts, shop).
   - **Counts only.** Never who viewed your profile, and never a list of people.

2. **Your campaigns** (owner: "see results of their danzstak campaigns"). One row per campaign, newest first. Each row reads like "Signal send · New album out · 9 Dec · 142 outlets · 12 Yes · 3 published". A tap opens that campaign's own results page.
   - **Signal sends** (spec 53 Part 5 and B):
     - outlets reached, delivered, opened where known, said Yes to The Signal, published (each pickup with its link and date), bounced;
     - a 14-day line of Yes and Published;
     - each outlet by name and site, with the same grade the owner sees in Ops → Press releases (publisher, mirror, no answer: OPS-PRESS);
     - the outlet's address never shows.
   - **Booking pitches**: clubs pitched, EPK opened, replied, follow-up due, booked, and credits held, spent and given back.
   - **Fan newsletters** (spec 53 Part 4b): sent, opened, new subscribers, unsubscribes.
   - **Invites and shares**: invite links that led to a sign-up, and shares of the "I pivoted" card that led to a visit.
   - **Shop and tickets**: listings live, item views, orders, items sold, tickets sold. Payouts are added when PAYOUT is live.
   - **Ads**, once they are sold (spec 59): views and taps per ad, per month.

3. **Your EPK and music** (members with an EPK)
   - EPK opens, split by where they came from: pitch link, shared link or QR.
   - Taps through to each music service. DanzStak hosts no music, so this counts taps only.
   - Next shows.
   - "Open Music HQ" for the full creator view. HQ's tiles are reused here, not copied.

4. **Credits and purchases**
   - What's left: booking-email credits, AI EPK redesigns, translation minutes, Signal send packs, and gift codes redeemed.
   - Receipts, newest first, each with its Stripe receipt.
   - "Problem with a purchase? Ask us first" (spec 11).

5. **Manage how you use DanzStak** (owner: "manage how they use danzstak", "admin their danzstak presence"). One list of rows. A tap opens that setting's own sheet: the same screen Settings already has, linked and never copied, so each setting lives in one place.
   - **Profile and visibility:** who sees your profile, posts and friends list; EPK public or private; shop on or off; the Tribes you lead.
   - **Messages and calls (SYNC):** who can message or call you, your devices (rename, sign out), call alerts, quiet hours, live translation.
   - **Notifications:** each kind on or off (reactions, comments, friends, Tribes, bookings, shop, The Signal), quiet hours, and the emails you get (DanzStak News, The Signal weekly).
   - **Mix:** muted autoplay on or off, data saver, who you follow and who you've muted.
   - **Tags:** who can tag you, and review tags before they show.
   - **Language and look:** language, Day or Night, and your public pages' genre look.
   - **Time on DanzStak** (optional, off by default): a reminder after the number of minutes a day you set. It never nudges anyone to stay longer.
   - **Pivot:** the imports you've done, and bring more.
   - **Your data:**
     - what DanzStak stores about you, as a plain list with counts;
     - Download everything;
     - Delete everywhere for any single post or file;
     - Delete my account (ACCT).

6. **Sign-in and security:** devices signed in, with "Sign out everywhere else".

## 3. Rules that don't bend

- **Only your own data, checked on the server.**
  - Routes: `GET /me/dashboard?days=30`, `GET /me/campaigns` and `GET /me/campaigns/<id>`.
  - Another member's campaign id answers 404, never someone else's numbers.
  - No response holds another private person's details or an outlet's address.
- **Real numbers only.**
  - Counters are kept as things happen, read with one Query per partition and never a table scan on load.
  - Never padded, never estimated without saying so.
  - The Signal's numbers come from the same rows Ops reads (DANZSTAK-Tours send and published rows, the outlet's answer), filtered to the sender.
- **No engagement bait:**
  - no streaks;
  - no "you're falling behind";
  - no ranking against other members;
  - no red badges to pull people back;
  - lists are in time order.
- **Zeros tell you what to do next**: "Send your first pitch →", "Build your EPK →". They never look broken.
- **Every word in the member's language** (it, fr and es at least). `language-sweep.cjs` stays at zero.

## 4. Mock-up (phone, 390px, Day)

```
┌──────────────────────────────────────┐
│ ←  Your dashboard              ⋯    │  frosted app bar
│ (●) Ana Rossi        [7][30][90]     │  avatar, name, period pills
├──────────────────────────────────────┤
│ YOUR PRESENCE                        │  mono label
│ Profile views  1,204  ▲12%           │  2-column stat grid,
│ Followers        +38  ▲5%            │  counts in JetBrains Mono
│ Reactions        612  ▼3%            │
│ Link taps        221  ▲40%           │
├──────────────────────────────────────┤
│ YOUR CAMPAIGNS                    ›  │
│ ▣ Signal send · New album out        │  ticket-stub rows
│   9 Dec · 142 outlets · 12 Yes · 3 ✓ │
│ ▣ Booking · Spring tour              │
│   18 clubs · 11 opened · 4 replied   │
│ ▣ Shop · 3 items · 7 sold            │
├──────────────────────────────────────┤
│ CREDITS                              │
│ Booking emails 6 · Translation 8 min │
├──────────────────────────────────────┤
│ MANAGE HOW YOU USE DANZSTAK          │
│ 👁  Profile and visibility        ›  │  list rows, 44px+
│ 💬  Messages and calls            ›  │  Lucide icons
│ 🔔  Notifications                 ›  │
│ ▶  Mix                            ›  │
│ 🗂  Your data                      ›  │
│ 🔒  Sign-in and security          ›  │
└──────────────────────────────────────┘
```

The profile's action row (own profile): **[▦ Dashboard] [+ Create] [✎ Edit] [⋯]**, with Dashboard first, as a pill with an icon and label.

## 5. Build order (queue row MEMBER-DASH, one PR each)

- (a) The Dashboard button on your own profile, and `dashboard.html` with Your presence and Manage (Manage links into the existing settings).
- (b) Your campaigns: Booking pitches and Signal sends, sharing OPS-PRESS's data filtered to the sender.
- (c) Credits and purchases.
- (d) Newsletters, invites and shares, shop and tickets.
- (e) The EPK section, linked to Music HQ.

## 6. Checks

- **`test-member-dashboard.cjs`:**
  - own data only;
  - another member's campaign id answers 404;
  - no address or other person's details in any response;
  - counts come from counters;
  - zero states;
  - a hidden section is absent from the response, not just from the screen.
- **`browser-checks/member-dashboard.cjs`:**
  - 320, 360, 390 and 430px plus desktop, Day and Night, en and it;
  - centre taps on every row;
  - the Dashboard button appears on your own profile and never on someone else's.
- Deploy route list and smoke check for `/me/dashboard`. Needs the Auth API deploy.
