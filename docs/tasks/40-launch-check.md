# 40. Launch check: payments

Results of the test pass in `61-stripe-live.md`, step 2: Stripe test mode on the main account, on the deployed code. Checked on Tuesday 22 December 2026, San Francisco time, unless another date is given. The owner made each purchase; Claude read the records.

## Bought by hand

| What | Result |
|---|---|
| Booking email, one and five | Paid, credits added |
| Booking contact unlock | Paid, contact opened |
| DS number | Paid, number given, a device registered with it, a call answered |
| AI EPK, AI redesign | Paid (30 November and later), ready to use |
| AI shop | Paid (21 December), ready to use |
| AI newsletter | $6.30 paid at 2:03 p.m., one newsletter ready |
| AI profile | Not bought: same checkout as the other AI products |
| Bazaar item | Paid, shipped, "It arrived", $1.00 paid out to the seller at 2:01 p.m. |
| Bazaar item, second seller | Paid and received. Not paid out: that seller's test payout account was made in the old sandbox. Every seller does "Get paid" again on live |
| Event ticket | $2.06 paid, QR on the page, email, SYNC and bell notices. The first email landed in spam; the page now says to look there |
| Ticket sold notice for the promoter | Arrived |
| Text everyone | Arrived |
| Door check-in | Checked in at 2:40 p.m. |
| Ticket refund | Full $2.06 at 3:32 p.m.: order and ticket closed by the webhook, payout row gone |

## Found and fixed on the day

- A refund didn't close a ticket or shop order. Fixed in #1394, deployed at 3:23 p.m., then proven with the ticket refund above.

## Not tried by hand (automated tests only)

- Ticket payout to a promoter (it comes 3 days after the event).
- Refund of a Bazaar item, and refunds of DanzStak's own products (Terms 8A).
- The credit that comes back when a pitch isn't opened for 30 days.
- Joining a promoter's newsletter from the ticket checkout.

## Before the switch, 3:34 p.m.

- Both payment functions run the same code; 677 tests and 57 smoke checks passed in the deploy.
- The live Stripe account can take charges and make payouts, with nothing left for the owner to fill in.
- Three live webhooks are on, each sending its events; the marketplace one includes `charge.refunded`.
- The four live secrets are stored. Whether they match is proven by the first real purchase.
- The live DS number price is active at $3.00 ($4.18 with the fee).
- Test orders, tickets and listings from the pass are removed; a private copy is kept.
