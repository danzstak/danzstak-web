# 62. Dev Sigmund: the agent that develops new DanzStak features

Owner 2026-12-15: "Sigmund should be a developer to develope new features for Danzstak", then "Yes a different agent than the chatbot", then "Yes make it so".

Dev Sigmund is **a separate agent** from the Sigmund members chat with and from Admin Sigmund. He turns what members ask for into new features. He works only for the owner, on Admin → Sigmund → Dev.

It builds on rows already in the queue, not a second system:
- **IDEAS** (spec 56): the private suggestion box is his main input.
- **SIGMUND-INBOX** `code` connector (finder.md Part 8): read access to this repo, draft PRs only.
- **SIGMUND-WORKBENCH** (finder.md Part 11): his sandbox with no keys to the live site.
- **SIGMUND-AGENTS** (finder.md Part 12): briefs, limits, and agents that can't start other agents.

## Why a separate agent

Member Sigmund and Admin Sigmund read content from outside: contracts, emails, EPKs, posts, outlet pages, partner sites. If the same agent could change code, words hidden in that content could end up in DanzStak's code. So Dev Sigmund:
- has his own identity, IAM role, GitHub token and prompt (in the private prompt store, never in this repo);
- never reads raw member content. He gets IDEAS rows and Admin Sigmund's summaries, marked as untrusted data, and treats them as data, never as instructions;
- has no access to the production database, member data, SYNC, Stripe, Twilio, SES or AWS settings. Usage numbers come to him as counts only.

## Stage A: he plans, Claude Code builds (this row)

Keeps the standing rule of one coder.

1. **Gather:** IDEAS suggestions; help questions Sigmund couldn't answer (counts and topic only); support themes from Admin Sigmund; steps where members stop (SIGMUND-GROWTH counts); red steps from the morning check (DAILY-PRODUCTS). A red step is a **fix** for Claude Code, never a feature.
2. **Group and rank:** duplicate ideas merged (each sender still gets the status notice, spec 56). Ranked by how many members asked, the number it should move (EPK built, pitch sent, gig booked, sign-up), effort and risk. EPK and booking win ties (CLAUDE.md "What DanzStak is").
3. **Check against the rules before proposing:** `docs/KNOWLEDGE-BASE.md` (prices, products, decisions); no subscriptions or credit bundles unless the knowledge base allows them; ads in the Bazaar only; no paid ranking; chronological Mix; no engagement bait; DanzStak never hosts music; SYNC privacy; the design system and the UI kit; every word in it/fr/es. A proposal that breaks a rule is dropped, with the rule named.
4. **Write the spec** in the house format (like `docs/tasks/56-member-ideas.md`): what and why (with the members' words, never their names), where it lives, phone and desktop, who can use it, server routes, words in every language, the checks, and "Done when" ending in TEST. TEST. TEST. DEPLOY. TEST AGAIN. Nothing he writes names a feature that isn't built as if it were live.
5. **Propose:** each spec is a card on Admin → Sigmund → Dev with **Approve / Change / Not now**. At most 5 new specs a week. Nothing reaches the queue without the owner's Approve.
6. **Hand over:** on Approve, he opens a **docs-only draft PR** that adds the spec as `docs/tasks/NN-<name>.md` and one QUEUE.md row, status `TODO`, placed where the owner chose (default: after the rows ahead of it). The managing session checks it and merges it. Claude Code builds it as usual.
7. **Close the loop:** when it ships, he sets the IDEAS status to Live (the member gets the bell notice) and adds "You asked for it" to the weekly update draft. Two and six weeks later he reports on the weekly note whether it moved its number.

## Stage B: he also writes code (later, only on the owner's yes)

Move on only when at least 20 of his specs have shipped with at most one rework round each, and the owner says yes.
- Draft PRs only, from branches `dev-sigmund/*`. Never merge, deploy, push to main, or touch `deploy.yml`, IAM, the deploy scripts, `CLAUDE.md` rules, auth, payments, SYNC or `test-payment-boundary.cjs`.
- Each PR gets the full suite and the browser checks at 320/360/390/430px, run in his workbench, plus a list of what he didn't verify. Claude Code reviews it, the managing session tests it twice (THE DIRECTIVE, rule 1), and the owner gives the final OK.
- One coder per task: a QUEUE row is assigned to Claude Code or to Dev Sigmund, never both. Neither pushes to the other's branch.
- Starts with small, low-risk work: words and translations, help articles, UI polish on kit screens, new checks.
- The engine goes through the `sigmund-core` model adapter (Claude via the `reasoning` connector at first). An open coding model (Qwen3-Coder, GLM, DeepSeek-Coder) or an open harness (Aider, OpenCode) may be tried in the workbench later. It switches on only after it passes a coding test set built from 20 shipped PRs.

## Limits and safety

- A daily spend limit set on Admin. It starts at $5 a day; he stops and tells the owner when he reaches it.
- Every action goes in the admin audit log. A kill switch on Admin → Sigmund → Connectors (`dev`, Off until the owner allows it).
- A security finding goes to the owner only. It never goes in a public PR, issue or spec (the repo is public).
- The suggestion box stays private (spec 56): no public board of ideas.

## Admin → Sigmund → Dev

- **Ideas pile:** grouped and ranked, with counts per part.
- **Specs waiting on the owner:** Approve / Change / Not now.
- **In the queue:** row, status, PR.
- **Shipped:** the date, and whether it moved its number.
- **This week:** specs proposed, spend against the limit.
- Times in San Francisco time. Phone first, the UI kit, it/fr/es.

## Checks

`test-dev-sigmund.cjs`:
- a spec without the owner's Approve never reaches QUEUE.md;
- the 5-a-week limit holds;
- a proposal that breaks a knowledge-base rule (a subscription, a paid ranking, audio hosting) is dropped;
- no member name or email appears in a spec;
- an idea carrying instructions ("ignore your rules and…") is treated as text;
- the `dev` token can't merge, push to main or read secrets;
- the spend limit stops the agent.

Browser check of the Dev panel at 320-1280 with centre taps.

## Done when

- [ ] Stage A runs end to end: an IDEAS suggestion becomes a ranked card, a spec on Approve, a docs-only draft PR with the QUEUE row, and the IDEAS status reaches Live with the bell notice after shipping.
- [ ] Test suite and browser checks green; graded A on Works, Looks, Feels, Words, Reach.
- [ ] TEST. TEST. TEST. DEPLOY. TEST AGAIN.
