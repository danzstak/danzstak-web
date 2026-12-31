// Sigmund searches DanzStak's own data (spec 51 part 2, owner 2026-12-07: "what is next" → Sigmund finds clubs,
// promoters, EPKs and shop items on DanzStak; finder.md Part 24, owner 18 Dec: "sigmund need to kknow and understand the
// danzstak dbase"). Only what is already public on DanzStak comes back:
//   clubs, promoters, record shops, radio stations and news outlets: the venue directory (name, town, website, what kind
//     of place, and its status in plain words, sigmund-data-map.mjs); never a booking email or phone, which the contact
//     unlock sells and the Booking Agent shows; held, rejected, removed and closed rows never (shownRow);
//   EPKs: published EPKs only (the public partition), the same rows EPK search gives;
//   shop items: items listed in the Bazaar (published shop, published item, in stock).
// Every result becomes a numbered item in the <danzstak> block, so a card Sigmund shows is always a real record.
// Counts ("about N techno clubs in Berlin on DanzStak") come from the same cached read, only for a signed-in member.
import { searchText } from "./epk-search.mjs";
import { CLUB_TIERS, TIER_RANK } from "./club-directory.mjs";
import { listRow } from "./sigmund-run.mjs";
import { shownRow, plainStatus } from "./sigmund-data-map.mjs";
import { townWords, townMatches, townsIn, genreOf, GENRES } from "./sigmund-mcp.mjs";

// The directory kinds he looks up, by the word the sorter uses (Part 24, point 5).
export const PLACE_KINDS = Object.freeze({ clubs: "club", promoters: "promoter", record_shops: "record_shop", radio: "radio", outlets: "outlet" });
export const SIGMUND_DATA_KINDS = Object.freeze([...Object.keys(PLACE_KINDS), "epks", "shop"]);
export const SIGMUND_DATA_LIMIT = 5;
const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const https = value => /^https:\/\/[^\s"'<>]{4,600}$/i.test(String(value || "")) ? String(value) : "";
const list = value => Array.isArray(value) ? value : String(value || "").split(/\s*[·,;]\s*/).filter(Boolean);

export function cleanSiteAsk(raw) {
  const kind = SIGMUND_DATA_KINDS.includes(raw?.kind) ? raw.kind : "";
  return kind ? { kind, query: clean(raw?.query, 80), place: clean(raw?.place, 160) } : null;
}

const words = value => searchText(value).split(" ").filter(word => word.length > 1).slice(0, 6);
const has = (text, word) => text.split(" ").some(part => part.startsWith(word));
// The street parts of an address never place a club in a town: "899 Manchester St." in Lexington, KY counted as a
// Manchester club (eval 20 Dec set 7, #378). Parts with a street word are left out; the town and postcode parts stay.
const STREET = /\b(st|street|ave?|avenue|road|rd|blvd|boulevard|lane|ln|way|drive|dr|rue|via|viale|calle|carrer|rua|strasse|straße|str|straat|gasse|weg|place|pl|square|sq|highway|hwy|parkway|pkwy|terrace|ct|court)\b\.?/i;
const townPart = address => String(address || "").split(",").filter(part => !STREET.test(part)).join(" ");
const whereOf = record => `${record.locality || ""} ${townPart(record.address)} ${record.country || ""} ${list(record.regions).join(" ")}`;
const whatOf = record => searchText(`${record.name} ${list(record.categories).join(" ")} ${list(record.genres).join(" ")} ${String(record.outletKind || "").replace(/_/g, " ")}`);
// A query word that names a genre matches any of its other spellings (dnb, drum n bass, drum and bass).
// Rows seldom say techno or house: they say electronic, DJ or club nights. Near is told as near, never as the genre itself (owner's first list, Portland, 30 Dec 2026).
const DANCE = ["techno", "house", "trance", "electronic", "drum and bass"], nearGenre = (what, genre) => DANCE.includes(genre) && /\b(?:electronic|dj|djs|club nights?|dance)\b/.test(what);
const matchesWord = (what, word) => has(what, word) || (GENRES[genreOf(word)] || []).some(alias => what.includes(searchText(alias)));

// A row whose own words say it is lodging (hostel, hotel, B&B) is never shown or counted as a radio station, club or
// promoter, and one that says it is a venue or club is never shown as a promoter (listing test 20 Dec). Display and
// count only: the stored rows are fixed by hand, never here.
const LODGING = /\b(hostel|hostels|hotel|hotels|b ?& ?b|b and b|bed and breakfast|guesthouse|guest house|auberge de jeunesse|ostello)\b/i;
const VENUE = /\b(venue|live venue|music venue|club|nightclub|night club|concert hall)\b/i;
export function wrongKind(record) {
  const kind = record?.kind || "club";
  const said = `${record?.name || ""} ${list(record?.categories).join(" ")}`;
  if (["radio", "club", "promoter"].includes(kind) && LODGING.test(said)) return true;
  if (kind === "promoter" && VENUE.test(list(record?.categories).join(" "))) return true;
  return false;
}

// One radio station listed twice (XRAY.fm and KXRY, listing test 20 Dec): rows with the same website domain, or the
// same frequency in the same town, show once, with both names.
const hostOf = value => { try { return new URL(String(value || "")).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };
const FREQUENCY = /\b(\d{2,3}[.,]\d{1,2})\s*(?:fm|mhz|am)?\b/i;
const frequencyOf = record => {
  const found = FREQUENCY.exec(`${record?.name || ""} ${list(record?.categories).join(" ")}`);
  return found ? found[1].replace(",", ".") : "";
};
const townOf = record => searchText(record?.locality || townPart(record?.address) || "");
export function mergeRadioTwins(records) {
  const out = [];
  for (const record of records) {
    if ((record?.kind || "club") !== "radio") { out.push(record); continue; }
    const host = hostOf(record.website), freq = frequencyOf(record), town = townOf(record);
    const twin = out.find(other => (other.kind || "club") === "radio" && ((host && hostOf(other.website) === host) || (freq && town && frequencyOf(other) === freq && townOf(other) === town)));
    if (!twin) { out.push(record); continue; }
    const names = String(twin.name || "").split(" / ");
    if (record.name && !names.some(name => searchText(name) === searchText(record.name))) out[out.indexOf(twin)] = { ...twin, name: [...names, record.name].join(" / ") };
  }
  return out;
}

// Directory places of one kind: every word of the place must be in the town, address, country or regions (accents, a
// known other spelling and a small typo still match); query words count for name, kind of place and genres.
export function rankClubs(records, { kind, query, place }, limit = SIGMUND_DATA_LIMIT) {
  const wanted = PLACE_KINDS[kind] || "club";
  const placeWords = townWords(place), queryWords = words(query);
  // A genre asked for in a town: the places that list it come first, before tier (eval 20 Dec set 5, #267: "about 8
  // metal clubs in Paris", but two of the five cards were higher-tier clubs that don't list metal).
  const genre = placeWords.length ? genreOf(query) : "";
  const out = [];
  for (const record of records) {
    if ((record.kind || "club") !== wanted) continue;
    const shown = shownRow({ ...record, kind: record.kind || "club" });
    if (!shown || wrongKind(shown)) continue;
    if (placeWords.length && !townMatches(placeWords, whereOf(shown))) continue;
    const what = whatOf(shown);
    const hits = queryWords.filter(word => matchesWord(what, word)).length;
    if (!placeWords.length && queryWords.length && !hits) continue;
    if (!placeWords.length && !queryWords.length) continue;
    out.push({ record: shown, score: hits, fits: !genre || matchesWord(what, genre) ? 2 : nearGenre(what, genre) ? 1 : 0 });
  }
  const ranked = out.sort((a, b) => (b.fits - a.fits) || (TIER_RANK[a.record.tier] ?? 2) - (TIER_RANK[b.record.tier] ?? 2) || b.score - a.score || (b.record.contactVerdict === "verified") - (a.record.contactVerdict === "verified") || (b.record.bookings || 0) - (a.record.bookings || 0) || a.record.name.localeCompare(b.record.name))
    .map(item => item.record);
  return mergeRadioTwins(ranked).slice(0, limit);
}

// About how many places of a kind are in a town (and genre) on DanzStak: for a signed-in member's answer only, never
// anything public (no numbers in print). Held, rejected and removed rows are never counted.
export function countPlaces(records, { kind, query, place }) {
  const wanted = PLACE_KINDS[kind];
  const placeWords = townWords(place);
  if (!wanted || !placeWords.length) return null;
  const genre = genreOf(query);
  let count = 0;
  const matched = [], there = [];
  for (const record of records) {
    if ((record.kind || "club") !== wanted) continue;
    const shown = shownRow({ ...record, kind: record.kind || "club" });
    if (!shown || wrongKind(shown) || !townMatches(placeWords, whereOf(shown))) continue;
    there.push(shown);
    if (genre && !matchesWord(whatOf(shown), genre)) continue;
    matched.push(shown);
  }
  count = mergeRadioTwins(matched).length;
  const near = there.filter(shown => nearGenre(whatOf(shown), genre));
  return { kind: wanted, place: clean(place, 60), genre, count, ...(genre && !count && there.length && ["club", "promoter"].includes(wanted) ? { all: mergeRadioTwins(there).length, near: [...new Set(near.map(shown => clean(shown.name, 80)))].slice(0, 5) } : {}) };
}

// Several towns in one question: each is looked up by itself, so one line and a few places stand for every town.
const TOWN_MOST = 4, townsOf = (records, site) => { const kind = PLACE_KINDS[site.kind], rows = records.filter(record => (record.kind || "club") === kind); return townsIn(site.place, record => record.locality || townPart(record.address), whereOf, rows); };
export function rankTowns(records, site) {
  const towns = townsOf(records, site); if (towns.length < 2) return rankClubs(records, { ...site, place: towns[0] }); const out = new Set();
  for (const place of towns) for (const record of rankClubs(records, { ...site, place }, TOWN_MOST)) out.add(record);
  return [...out].slice(0, TOWN_MOST * 3);
}

const KIND_WORD = { club: "club", promoter: "promoter", record_shop: "record shop", radio: "radio", outlet: "press" };
// What Sigmund and the card may say about a place: public facts and its status in plain words, no contact details.
// Every genre the count matched on is shown (up to 8), so a place counted for a genre never looks like it lacks it.
export function clubCard(record, now = Date.now()) {
  return {
    kind: KIND_WORD[record.kind] || "club",
    title: clean(record.name, 120),
    subtitle: clean(record.locality || record.address || list(record.regions)[0], 120),
    url: https(record.website),
    facts: [clean(record.locality, 80), clean(record.address, 160), list(record.categories).slice(0, 4).join(", "), list(record.genres).slice(0, 8).join(", "), clean(String(record.outletKind || "").replace(/_/g, " "), 30), plainStatus(record, now)].filter(Boolean).join(" · ")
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

// loadClubs, loadProducts and searchEpks are given by index.mjs (cached reads of the directory, the Bazaar and the
// published EPKs). A source that fails gives nothing; Sigmund answers from the rest.
export function createSigmundData({ loadClubs = async () => [], loadProducts = async () => [], searchEpks = async () => [], log = () => {}, clock = Date.now }) {
  async function find(ask) {
    const site = cleanSiteAsk(ask);
    if (!site) return [];
    try {
      if (PLACE_KINDS[site.kind]) return rankTowns(await loadClubs(), site).map(record => { const row = site.kind === "clubs" ? listRow(record) : null; return { ...clubCard(record, clock()), ...(row ? { row } : {}) }; });
      if (site.kind === "shop") return rankShop(await loadProducts(), site).map(shopCard);
      const query = [site.query, site.place].filter(Boolean).join(" ");
      if (searchText(query).replace(/\s/g, "").length < 2) return [];
      return (await searchEpks(query)).slice(0, SIGMUND_DATA_LIMIT).map(epkCard);
    } catch (error) {
      log("sigmund data unavailable", { kind: site.kind, reason: error?.name || "Error" });
      return [];
    }
  }
  // One line for a signed-in member's answer, or "" (Part 24, point 4).
  find.count = async ask => {
    const site = cleanSiteAsk(ask);
    if (!site || !PLACE_KINDS[site.kind]) return "";
    try {
      const rows = await loadClubs(); return townsOf(rows, site).map(place => {
      const counted = countPlaces(rows, { ...site, place });
      if (!counted) return "";
      const what = `${counted.genre ? `${counted.genre} ` : ""}${KIND_WORD[counted.kind]} rows`;
      return counted.count
        ? `About ${counted.count} ${what} in ${counted.place} on DanzStak (for this member only; never in anything public).`
        : counted.all ? `DanzStak has ${counted.all} ${KIND_WORD[counted.kind]} rows in ${counted.place} (for this member only; never in anything public). None of them says ${counted.genre}, and many don't say what they book at all, so never say that DanzStak has no ${counted.genre} ${KIND_WORD[counted.kind]} there: say you have ${counted.all} there, but not what each one books.${counted.near.length ? ` These say electronic, DJ or dance, which is near but not the same: ${counted.near.join(", ")}.` : ""}`
        : `No ${what} in ${counted.place} on DanzStak yet.`; }).filter(Boolean).join(" ");
    } catch { return ""; }
  };
  // The towns a question is about, each by itself: for the run they plan from the chat (sigmund-run.mjs).
  find.towns = async ask => { const site = cleanSiteAsk(ask); if (!site?.place || !PLACE_KINDS[site.kind]) return []; try { return townsOf(await loadClubs(), site).filter(Boolean); } catch { return []; } };
  return find;
}

export { CLUB_TIERS };
