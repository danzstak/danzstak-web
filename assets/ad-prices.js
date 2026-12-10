"use strict";
// Made by scripts/make-ad-prices.cjs from docs/KNOWLEDGE-BASE.md ("Ad prices"). Don't edit by hand: change the
// knowledge base and run the script. Founding rates, flat per space, buyer fee on top; not on sale yet (spec 59).
window.danzstakAdPrices = Object.freeze([
  {"key":"signal-front","baseCents":2500,"allInCents":2750,"per":"month"},
  {"key":"signal-article","baseCents":1250,"allInCents":1425,"per":"month"},
  {"key":"signal-email","baseCents":2000,"allInCents":2220,"per":"month"},
  {"key":"bazaar-banner","baseCents":1500,"allInCents":1690,"per":"month"},
  {"key":"bazaar-tile","baseCents":750,"allInCents":895,"per":"month"},
  {"key":"member-tile","baseCents":250,"allInCents":365,"per":"week"}
].map(Object.freeze));
