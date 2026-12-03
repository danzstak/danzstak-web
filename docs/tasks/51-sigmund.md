# 51 — Sigmund, DanzStak's music-industry AI and band manager

Owner 2026-12-03 (planning session): "make an ai named sigmund that knows more about the music industry than all of us", "this ai should be able to do all the tasks on danzstak.com", "sigmund should becomes the bands manager", "an irving azoff or jonathon daniel type", "to the right of the search have a ask sigmund music related", "make sigmund worth paying for".

**When (owner 3 Dec: "set it back and still test. we can open later but still test everything before doors"):** doors open moves later with no fixed date. Sigmund part 1 is built **before** doors open, after OPS part 1, and doors open only after everything (Sigmund included) passes the sweeps and is graded A.

**Know-how stays out of this public repo.** Sigmund's instructions (prompt modules) and playbooks are DanzStak's own know-how. They are never committed here: the Auth API reads them at run time from a private S3 object (`danzstak-sigmund-private`, server-side encryption, read only by the Auth API role through a new `DanzStakSigmundPromptRead` policy; the owner uploads them in CloudShell). The repo holds only the code that loads them, a short public fallback prompt ("Sigmund is being set up") and the tests. This also lets the planning session tune Sigmund without a deploy. When row PRIVATE flips the repo, nothing has to move.

**The full specs** (features, instructions, playbooks, database, admin, pricing, character, master plan) are written in the owner's Claude project "Danzstak" (`claude/sigmund-*.md`, `claude/playbooks/`, `claude/tasks/ask-sigmund-header-button.md`). The build spec for each part goes in `docs/tasks/51-sigmund/` (code and behaviour only); the instructions and playbooks themselves go to the private store.

## What Sigmund is
- One AI with his own name and face (from the owner's clip; blue, ginger mustache, top hat with a gear). Never presents as another AI; the engine underneath (Bedrock, behind the existing `llm` adapter) can be swapped.
- Knows music, the music business, booking, production, distribution, promo and press. Looks up anything current and gives sources; never invents contacts, numbers or quotes.
- Can do any task on danzstak.com for a member, on their own account only. Anything that publishes, sends, posts, spends or deletes shows an Approve / Edit / Cancel card first.
- Manages a band: plan, calendar, tasks per member, weekly report, opportunities, money checks. The band decides and signs; Sigmund never does.
- Music only; off-topic questions get a short friendly redirect.

## Prices (owner said "do it" to these on 3 Dec; add to `docs/KNOWLEDGE-BASE.md` when part 3 is built)
- Free: Ask Sigmund, help answers, first Game Plan, basic manager (workspace, weekly report, reminders).
- One-off campaigns, no subscription, no auto-renew, no commission: deal check $7 · press campaign $39 · release campaign $59 · tour campaign $79 (includes 40 booking emails) · 90-day bundle $149. All-in prices (buyer fee inside).
- Testers: gift codes (F24 system) unlock campaigns.

## Parts (one PR each, in order)
1. **Ask Sigmund in the header.** Right of "Search posts and users": a pill with Sigmund's face and "Ask Sigmund" (orange outline, the header's orange); on phones his face as a round button beside the bell. Opens a side panel (desktop) or full-screen sheet (phone) with "Ask Sigmund about music…" and four starter questions for the member's role. Signed out: the button shows a "Sign up free to ask Sigmund" teaser. Feature flag `sigmund_enabled`.
   - Server: `POST /sigmund/chat` (streaming), instructions loaded from the private store (cached 10 minutes; fallback prompt if missing), engine through the existing adapter, tools `help.search` and web search (Brave, as the AI EPK) with sources, per-member rate limit and daily cost cap, metadata-only logs. Smoke check for the new route.
   - Checks: header at 320–1920px with no overlap; panel opens/closes (Esc, ✕, swipe down); off-topic gets the redirect; rate limit; it/fr/es labels; the language sweep stays at zero.
2. **Approval cards + tool layer** over the existing API: each site action is one tool tagged free or confirm; tools run with the member's own session. Test suite v1 (identity, honesty, approval rules, music-only, prompt injection).
3. **Intake chat → first Game Plan** on Music HQ; basic manager (band workspace, members and roles, weekly report, decision log, reminders).
4. **Campaigns** (tour, release, press, deal check) as one-off Stripe catalog products (Managed Payments, like AI-1), gift-code unlock, final report per campaign, "Sigmund's results" panel.
5. Later, each its own spec: The Stak industry database and its thinking loops, partner widget/API, admin Sigmund.

## Rules that apply to every part
- Every word in the member's language; pitches in the venue's language.
- Promoter/venue contacts never public; a band's private info (fees, plans, negotiations) is never shown to promoter-side sessions.
- No fake numbers, reviews, streams or followers; no promised bookings.
- DanzStak never trains on member content.
- The 10–15% promo rule (owner 3 Dec) in every release and merch plan.
- Lawyer before public launch: "manager" and booking wording per country, people data, trademarks (Sigmund, The Gills), the face clip's commercial terms.
