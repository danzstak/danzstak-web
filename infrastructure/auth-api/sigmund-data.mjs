// Sigmund searches DanzStak's own data (spec 51 part 2, owner 2026-12-07: "what is next" → Sigmund finds clubs,
// promoters, EPKs and shop items on DanzStak). Only what is already public on DanzStak comes back:
//   clubs and promoters: the club database (name, town, website, and how they answer DanzStak bands); never a booking
//     email or phone, which the contact unlock sells and the Booking Agent shows;
//   EPKs: published EPKs only (the public partition), the same rows EPK search gives;
//   shop items: items listed in the Bazaar (published shop, published item, in stock).
// Every result becomes a numbered item in the <danzstak> block, so a card Sigmund shows is always a real record.
import { searchText } from "./epk-search.mjs";
import { CLUB_TIERS, TIER_RANK } from "./club-directory.mjs";

export const SIGMUND_DATA_KINDS = ["clubs", "promoters", "epks", "shop"];
export const SIGMUND_DATA_LIMIT = 5;
const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const https = value => /^https:\/\/[^\s"'<>]{4,600}$/i.test(String(value || "")) ? String(value) : "";

export function cleanSiteAsk(raw) {
  const kind = SIGMUND_DATA_KINDS.includes(raw?.kind) ? raw.kind : "";
  return kind ? { kind, query: clean(raw?.query, 80), place: clean(raw?.place, 80) } : null;
}

const words = value => searchText(value).split(" ").filter(word => word.length > 1).slice(0, 6);
const has = (text, word) => text.split(" ").some(part => part.startsWith(word));

// Clubs and promoters: every word of the place must be in the town or address; query words count for name and kind.
export function rankClubs(records, { kind, query, place }, limit = SIGMUND_DATA_LIMIT) {
  const wanted = kind === "promoters" ? "promoter" : "club";
  const placeWords = words(place), queryWords = words(query);
  const out = [];
  for (const record of records) {
    if ((record.kind || "club") !== wanted || record.tier === "removed" || record.status === "rejected" || !record.name) continue;
    const where = searchText(`${record.locality} ${record.address}`);
    if (placeWords.length && !placeWords.every(word => has(where, word))) continue;
    const what = searchText(`${record.name} ${(record.categories || []).join(" ")}`);
    const hits = queryWords.filter(word => has(what, word)).length;
    if (!placeWords.length && queryWords.length && !hits) continue;
    if (!placeWords.length && !queryWords.length) continue;
    out.push({ record, score: hits });
  }
  return out.sort((a, b) => (TIER_RANK[a.record.tier] ?? 2) - (TIER_RANK[b.record.tier] ?? 2) || b.score - a.score || (b.record.bookings || 0) - (a.record.bookings || 0) || a.record.name.localeCompare(b.record.name))
    .slice(0, limit).map(item => item.record);
}

// What Sigmund and the card may say about a club: plain facts, no contact details.
export function clubCard(record) {
  const standing = record.tier === "verified" ? `booked ${record.bookings} DanzStak ${record.bookings === 1 ? "band" : "bands"}`
    : record.tier === "replied" ? "answers DanzStak bands"
    : record.tier === "quiet" ? "a DanzStak pitch went unopened" : "not verified yet";
  return {
    kind: record.kind === "promoter" ? "promoter" : "club",
    title: clean(record.name, 120),
    subtitle: clean(record.locality || record.address, 120),
    url: https(record.website),
    facts: [clean(record.locality, 80), clean(record.address, 160), (record.categories || []).slice(0, 3).join(", "), standing].filter(Boolean).join(" · ")
  };
}

export function rankShop(products, { query, place }, limit = SIGMUND_DATA_LIMIT) {
  const queryWords = words(`${query} ${place}`);
  if (!queryWords.length) return [];
  return products.map(product => {
    const text = searchText(`${product.title} ${product.description} ${product.shopName}`);
    return { product, hits: queryWords.filter(word => has(text, word)).length };
  }).filter(item => item.hits === queryWords.length || (queryWords.length > 2 && item.hits >= queryWords.length - 1))
    .sort((a, b) => b.hits - a.hits || String(b.product.updatedAt).localeCompare(String(a.product.updatedAt)))
    .slice(0, limit).map(item => item.product);
}

const dollars = cents => `$${(Math.max(0, Number(cents) || 0) / 100).toFixed(2)}`;
export function shopCard(product) {
  return {
    kind: "shop",
    title: clean(product.title, 120),
    subtitle: clean(`${product.shopName} · ${dollars(product.priceCents)}`, 120),
    url: /^[a-f0-9-]{36}$/i.test(product.id || "") ? `https://danzstak.com/product.html?id=${product.id}` : "",
    picture: https(product.imageUrl),
    facts: [`sold by ${clean(product.shopName, 80)}`, `item price ${dollars(product.priceCents)}`, product.shippingCents ? `shipping ${dollars(product.shippingCents)}` : "", clean(product.description, 200)].filter(Boolean).join(" · ")
  };
}

export function epkCard(result) {
  return {
    kind: "epk",
    title: clean(result.name, 120),
    subtitle: clean([...(result.genres || []).slice(0, 2), result.hometown].filter(Boolean).join(" · "), 120),
    url: https(result.url),
    picture: https(result.picture),
    facts: [(result.genres || []).join(", "), result.hometown, result.pitch, result.verified ? "verified artist" : ""].filter(Boolean).join(" · ")
  };
}

// loadClubs, loadProducts and searchEpks are given by index.mjs (cached reads of the club database, the Bazaar and the
// published EPKs). A source that fails gives nothing; Sigmund answers from the rest.
export function createSigmundData({ loadClubs = async () => [], loadProducts = async () => [], searchEpks = async () => [], log = () => {} }) {
  return async function find(ask) {
    const site = cleanSiteAsk(ask);
    if (!site) return [];
    try {
      if (site.kind === "clubs" || site.kind === "promoters") return rankClubs(await loadClubs(), site).map(clubCard);
      if (site.kind === "shop") return rankShop(await loadProducts(), site).map(shopCard);
      const query = [site.query, site.place].filter(Boolean).join(" ");
      if (searchText(query).replace(/\s/g, "").length < 2) return [];
      return (await searchEpks(query)).slice(0, SIGMUND_DATA_LIMIT).map(epkCard);
    } catch (error) {
      log("sigmund data unavailable", { kind: site.kind, reason: error?.name || "Error" });
      return [];
    }
  };
}

export { CLUB_TIERS };
