# 61. Stripe goes live on Monday 21 December, then a real-card test

**Owner, 14 Dec 2026:** "3 days before doors i want the stripe to go to live and test with a real crdit card"

Doors open Thursday 24 December 2026, so the switch is **Monday 21 December 2026**. Queue row **STRIPE-LIVE**.
Times below are San Francisco time. Proposals that are Claude's, not the owner's words, are marked **(Claude's proposal)**.

## Where things stand (checked 14 Dec 2026)

- Both payment Lambdas (`DANZSTAK-Auth-API` and `DANZSTAK-TourManager-Stripe-Test`, us-west-1) run on the main DanzStak account's **test** key, with `TOUR_MANAGER_LIVE_PAYMENTS=false` (owner 17 Nov: "test mode").
- The live secrets are already stored in Secrets Manager (made 15 Nov, untouched since): `danzstak/stripe/live-secret-key`, `danzstak/stripe/live-webhook-secret` and `danzstak/stripe/live-sync-network-webhook-secret`. There is **no live webhook secret for the marketplace** (Bazaar, tickets, seller payouts) yet.
- The Auth API deploy (deploy.yml) cannot change Lambda settings: they are encrypted, and every deploy prints "SKIP Auth API environment". Settings change from CloudShell or through the AWS connector.
- What the code can sell on a live key today:

| Product (all-in price a buyer pays) | Live today? | What stops it |
|---|---|---|
| Booking email, one or a pack ($2.50 each + fee; one is $3.65) | Yes, once the flag is on | nothing in code |
| Unlock a booking contact ($0.75 + fee = $1.80) | Yes, once the flag is on | nothing in code |
| DS number ($3 + fee = $4.18), `sync-network-number` | **No** | checkout and webhook are test-only (`SYNC_NETWORK_NUMBER_TEST_CHECKOUT_ENABLED`, `loadVerifiedSyncNetworkSession` returns nothing on live); its live price was made on 15 Nov but is not wired |
| AI EPK, AI redesign, AI profile, AI shop, AI newsletter ($5 + fee = $6.30 each) | **No** | checkout refuses unless the key is a test key; the webhook check only accepts `livemode=false` |
| Bazaar items, event tickets, seller payouts | **No** | the marketplace reads its own key (`MARKETPLACE_STRIPE_SECRET_NAME`, today the sandbox "DanzStak Test" account) and refuses a live key until `MARKETPLACE_PAYOUTS_LIVE=approved`; no live marketplace webhook; never tried on the main account at all, only on the sandbox; and on the main account Stripe refuses these checkouts: "Managed Payments, which is enabled by default on your account, does not support Connect" (found 13 Dec, draft PR #1195, which turns Managed Payments off for Bazaar and ticket checkout only; its change goes into the step 1 PR) |

- The site still says "Test Mode" / "no real money" in places: `messages.html` (DS number card), `assets/sync-network-number.js`, `assets/shop-orders.js` (the 4242 test-card note), and five answers in `assets/help-content.en.js` (plus their it/fr/es copies).
- Translation packs and the Tour Itinerary have no checkout yet, so they are not part of this.
- The old phone-number activation checkout is retired (no price, the site doesn't call it), so it isn't on the live list.
- **Ticket money has no payout job.** Ticket orders are held until three days after the event, but only Bazaar has a job that pays sellers (`shop-release.mjs`). Without one, promoters would never be paid. Spec `01-ticket-release-job.md`; built as its own PR stacked on the step 1 PR, needed before tickets take real money. If it isn't deployed by 20 Dec, tickets stay off on the 21st and the owner is told.
- **Every seller and promoter does "Get paid" again on live.** A payout account made in testing means nothing for real money: the step 1 PR keeps test accounts as they are and gives live accounts their own record.

## 1. Code, ready by Thursday 17 December (Claude Code)

One PR, `claude/stripe-live-ready`. Nothing in it takes real money by itself: the live path stays shut until the settings in step 4 are changed.

1. **AI EPK (all five kinds) on a live key.** Checkout opens when `paymentsAllowed()` is true on either key (live still needs `TOUR_MANAGER_LIVE_PAYMENTS=true`). The webhook check takes `expectedLive` instead of `false`, the stored checkout says `environment: live` or `test`, and a `cs_live_` session id is accepted only on a live key.
2. **DS number on a live key.** Use the live price `LIVE_SYNC_NETWORK_NUMBER_PRICE_ID` on a live key and the test price on a test key, with the same checks as today. The test-only setting stays for test mode; on live the gate is `TOUR_MANAGER_LIVE_PAYMENTS=true` plus a live `whsec_` secret.
3. **Marketplace on the main account.** First, #1195's fix: Bazaar and ticket checkout send `managed_payments[enabled]=false` (Managed Payments stays on for DanzStak's own products). Then: Bazaar checkout, ticket checkout, "Get paid" onboarding and the hourly payout release read the key named by `MARKETPLACE_STRIPE_SECRET_NAME` and the webhook secret named by `MARKETPLACE_WEBHOOK_SECRET_NAME`. No code change to the gate itself (`MARKETPLACE_PAYOUTS_LIVE=approved`); the PR adds the checks below and makes sure a seller who finished "Get paid" on the sandbox is asked to do it again on live (a sandbox seller account means nothing on the main account).
4. **The site follows the server.** Every "Test Mode" line and the 4242 note show only when the checkout answer says `testMode: true`. Help answers that say "payments are in testing" move to a second, small PR that is merged **right after** the switch on 21 Dec (Amplify publishes on merge, so merging it early would tell members real money is taken while it isn't).
5. **Checks:** `test-stripe-live.cjs`:
   - with a live key and the flag on, every product's checkout opens with the live price or the live inline price and its webhook grants it exactly once;
   - with a live key and the flag off, no checkout opens and nothing is granted;
   - a test event never grants on a live key, and a live event never grants on a test key;
   - the marketplace refuses a live key without `MARKETPLACE_PAYOUTS_LIVE=approved`;
   - the "Test Mode" words are hidden when the server says live.
   Plus the full suite (`node scripts/run-all-tests.cjs`) before the PR.
6. **Needs the Auth API deploy** (owner's yes, approved in GitHub), by Friday 18 December.

## 2. Test-mode pass on the main account, 18–20 December (Claude, owner taps where a card is needed)

The G6 list, on the deployed code, in test mode on the **main** account (the marketplace was only ever tried on the sandbox):
booking email (one and a pack), contact unlock, DS number, the five AI products, a Bazaar item (buyer, payout hold, refund), an event ticket (buyer, payout hold, refund, QR at the door), refunds under Terms 8A, the unopened-pitch credit return, and the all-in price shown before every checkout. Each result goes into `docs/tasks/40-launch-check.md`. Any failure is fixed before 21 Dec.

For the marketplace pass the settings point the marketplace at the main account's test key and a new **test** marketplace webhook on the main account (owner makes it in the Stripe Dashboard and pastes its signing secret into AWS himself).

## 3. Owner's Stripe Dashboard steps (live mode), by Sunday 20 December

Claude can't see the live account: the Stripe connector in this session only reaches the sandbox "DanzStak Test". So these are the owner's. Claude never handles a key value.

1. **The live key still works.** `danzstak/stripe/live-secret-key` was stored on 15 Nov. If it was rolled since, paste the new one into that secret.
2. **Live webhooks** (Developers → Webhooks, live mode): the endpoints for `https://api.danzstak.com/tour-manager/stripe/webhook` and `https://api.danzstak.com/sync-network-number/stripe/webhook` are there and enabled, sending `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` and `charge.refunded`. Their signing secrets match `live-webhook-secret` and `live-sync-network-webhook-secret` (if he re-makes one, he pastes the new secret into AWS).
3. **New live marketplace webhook** to `https://api.danzstak.com/marketplace/stripe/webhook`, sending `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.dispute.created` and `charge.dispute.closed` (the events the marketplace code handles today), its signing secret pasted by him into a new secret `danzstak/stripe/live-marketplace-webhook-secret`.
4. **Connect is on in live mode** for Express sellers (Connect → settings, platform profile done), so sellers can do "Get paid" for real.
5. **Payouts to the DanzStak bank account** are set and the account shows no "action required".

## 4. The switch, Monday 21 December (Claude, through the AWS connector)

**Morning check, 9:20 a.m.** All must be green, or there is no switch and the owner is told what is red:
the step 1 PR deployed; **both Lambdas run the same code** (the same `CodeSha256`; every Auth API deploy also updates the payments function, `docs/DEPLOY.md`); the step 2 pass clean in `40-launch-check.md`; the owner's step 3 done; the full suite green on main; the smoke checks pass.

**The switch, 10:00 a.m.**, both Lambdas, settings only (no code):

| Setting | Test (today) | Live (21 Dec) |
|---|---|---|
| `STRIPE_SECRET_NAME` | `danzstak/stripe/secret-key` | `danzstak/stripe/live-secret-key` |
| `STRIPE_WEBHOOK_SECRET_NAME` | `danzstak/stripe/webhook-secret` | `danzstak/stripe/live-webhook-secret` |
| `STRIPE_SYNC_NETWORK_WEBHOOK_SECRET_NAME` | `danzstak/stripe/sync-network-webhook-secret` | `danzstak/stripe/live-sync-network-webhook-secret` |
| `TOUR_MANAGER_LIVE_PAYMENTS` | `false` | `true` |
| `MARKETPLACE_STRIPE_SECRET_NAME` | (unset: sandbox key) | `danzstak/stripe/live-secret-key` |
| `MARKETPLACE_WEBHOOK_SECRET_NAME` | (unset: sandbox secret) | `danzstak/stripe/live-marketplace-webhook-secret` |
| `MARKETPLACE_PAYOUTS_LIVE` | (unset) | `approved` |
| `STRIPE_SECRETS_REFRESHED_AT` | old time | the switch time (so the Lambdas read the new secrets) |

`STRIPE_EXPECTED_ACCOUNT_ID` stays as it is: the live key must belong to the same main account, and checkout refuses if it doesn't.
The test secrets are **kept**, not deleted, so going back is the same table read right to left.
Right after: the smoke checks, then the help-wording PR from step 1.4 is merged.

## 5. The real-card test, 21 December, right after the switch (owner, his own card)

The owner buys each of these on his own DanzStak account with his own card. Claude watches each one through to the end.

| # | Buy | He pays |
|---|---|---|
| 1 | One booking email | $3.65 |
| 2 | Unlock one booking contact | $1.80 |
| 3 | A DS number | $4.18 |
| 4 | One AI product (AI profile, AI EPK, redesign, shop or newsletter: one is enough, they share one checkout) | $6.30 |
| | **Total** | **$15.93** |

For each one Claude checks: Stripe shows it paid in live mode; the webhook reached DanzStak once; DanzStak gave exactly what was bought, once; the receipt email reached him; Admin shows the sale.

**Bazaar item and ticket (Claude's proposal):** a member can't buy their own item, so these need a second account with "Get paid" done on live: that account lists a $1.00 item and a $1.00 ticket, and the owner buys each ($2.06 each with the fee). The seller's payout then follows the normal hold. If no second live seller exists on the 21st, these two wait and the owner is told.

**Refunds:** after the checks, each purchase is refunded, on the owner's yes to the exact amounts (his standing rule: charges and refunds need a named amount). Claude checks that each refund takes back what it gave. Stripe keeps its own processing fee on each, so a little of the $15.93 doesn't come back.

After the switch, `docs/KNOWLEDGE-BASE.md` product rows that say "Yes (Test Mode)" are updated in the same PR as the help wording.

## 6. If something fails

- A real-card purchase fails or grants the wrong thing: the settings go back to test the same day (step 4 table, right to left), the fault is fixed with the check that would have caught it, and the real-card test runs again on 22 Dec.
- Doors open on the 24th only with every product passing on a real card ("Doors never open on a grade below A").

## Reminders set in the managing session (Claude's)

- Fri 18 Dec, 9:20 a.m.: step 1 deployed? owner's step 3 done? start the step 2 pass.
- Mon 21 Dec, 9:20 a.m.: morning check, then the switch at 10:00 a.m. and the real-card test.
