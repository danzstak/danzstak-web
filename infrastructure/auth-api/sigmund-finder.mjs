// Sigmund finds the assets (spec 53 Part 1b; docs/sigmund-training/finder.md; owner 12 Dec 2026 from the Duet chat:
// "Code takes over Sigmund's training and the press-send build, with Sigmund as the sidekick, so that within a week
// Sigmund can do this work itself"). The core of DANZSTAK-Sigmund-Finder: every run picks a few searches per lane
// (clubs, outlets, radio, record shops, crews), opens each result's OWN site, judges it, and checks the desk contact with
// the same four-part test the managing session uses by hand. Only a verified find goes into the directory, with only what
// its own site says (the night shift, SIGMUND-NIGHT-SHIFT); the rest stay candidates in his own memory, with the verdict.
//
// Rules this module keeps, whatever a search or a page says:
// - A list or a search result only points to a name. Everything saved comes from the place's or outlet's own site.
// - Nothing here sends anything to anyone. The finder's Lambda has no SES permission.
// - A desk address is saved only in the private contact store, never on a directory row, in a log or in the run log.
//   A person's address or a free-mail address is never saved (PERSON is flagged for the lawyer's review, without it).
// - Germany, Austria, Switzerland and Liechtenstein: the lawyer said yes (owner 19 Dec 2026), so places there are found,
//   checked and saved like anywhere else (dach-hold.mjs). While DACH_HOLD is on again, no address is read or kept there: a
//   club or a promoter his judge calls OK goes into the directory with its name, town and website only (contactVerdict
//   "dach-held"; owner 19 Dec: "all those german clubs", "Hunt DACH clubs"); any other kind stays a candidate.
// - Caps per run and per day; the kill switch is read before anything else. A dry run (the default) writes nothing to
//   the directory, the contact store, the ledger or the counters: it keeps only the run log and the day's spend.
//
// Everything outside (search, page fetch, AI judge, MX lookup, suppression list, storage, clock) is passed in, so the
// whole run is testable offline (test-sigmund-finder.cjs).
//
// The owner's tasks (Admin → Sigmund, sigmund-tasks.mjs; owner 13 Dec: "i should be able top prompt sigmund "go gather
// assets" and it goes and get whats in the asset row in the admin ops", "and sigmund should know how to verify the asset
// and how to insert the asset ointo the dbase"): each run spends up to half its searches on them, oldest first, then the
// regular lanes. A task's places are judged, checked and saved exactly like the lanes' (the rules above hold).
//
// Places saved with no website (Part 4c): SITE_SEARCHES deep searches each for the place's own site, every one of them
// every time (owner 13 Dec: "do deep searches", "atleast 5 of the,", "dig deep"). A site is kept only when its own
// home page shows the place's name and its street, postcode or town, and says it is that place's site (the domain or
// the page's title carries the name); listing sites, platforms and a second matching site mean nothing is kept. The
// write adds the website fields only, and only where the row still has none; the row is then checked by the verify
// pass at once. The regular site pass takes SITE_RUN searches a run; a site task shares the owner's searches.

import { DACH_HOLD } from "./dach-hold.mjs";
import { OPEN_STATUSES, SEARCHES_PER_PLACE, SITE_SEARCHES, TASK_LIMITS, TASK_RUN, askRule, normalizeCard, taskCost } from "./sigmund-tasks.mjs";
import { decodeHtml } from "./ai-epk.mjs";
import { samePlaceKey } from "./place-key.mjs";
import { nightOf, nightRun } from "./sigmund-night.mjs";

export const JUDGE_CODES = Object.freeze(["OK", "PLATFORM", "STALE", "NO_DATE", "PARKED", "HIJACKED", "OFF_TOPIC", "MAINSTREAM", "NO_INTAKE", "REFUSES", "DUPLICATE", "BAD_NAME", "PERSON", "NOT_CREW"]);
export const STALE_DAYS = 183;
// Lanes and their share of a run's searches (Berlin and Paris first, never Italy first).
export const LANES = Object.freeze([
  { lane: "club", kind: "club", share: 0.35 },
  { lane: "outlet", kind: "outlet", share: 0.35 },
  { lane: "radio", kind: "radio", share: 0.20 },
  { lane: "record_shop", kind: "record_shop", share: 0.05 },
  { lane: "crew", kind: "promoter", share: 0.05 }
]);
// The kinds saved from Germany, Austria, Switzerland and Liechtenstein without an address (owner 19 Dec: "Hunt DACH
// clubs"). Outlets, radio and shops there stay candidates: The Signal's invitation and a shop's mail need an address.
export const DACH_ROW_KINDS = Object.freeze(["club", "promoter"]);
export const FIRST_CITIES = Object.freeze(["Berlin", "Paris"]);
export const RUN_CAPS = Object.freeze({ brave: 60, fetches: 400, haiku: 300, sonnet: 20, stations: 6, verify: 40, links: 30, ms: 15 * 60 * 1000 });
// The open calls step's own searches a run (sigmund-gigs.mjs GIG_CAPS), beside RUN_CAPS.brave.
export const GIG_SEARCHES = 8;
// Station-directory lookups (radio-browser.info) for the radio lane: at most this many homepages per lookup.
export const STATION_RESULTS = 20;
// The settings name the station lookups' place is kept under (cursor_radio_stations), read back into lanes.radio.stationCursor.
export const STATION_CURSOR = "radio_stations";
// The verify pass (run 3): directory rows that nobody has checked yet (no contactVerdict), the same rows the managing
// session's Day Verifier picks by hand. Only these kinds; a verdict is written only where there is none.
export const VERIFY_KINDS = Object.freeze(["club", "promoter", "record_shop", "radio", "outlet"]);
export const VERIFIER_BY = "sigmund-verifier";
// The night list check (owner 24 Dec 2026: "yes let sigmund check lists at night"): an open list of sites (a pointer list
// the managing session keeps at finder/lists.json in the brain bucket) is read a slice a run, after the verify pass.
// Each site is read on its own website with the same four-part desk test; only a site with a verified desk becomes a
// row. The list only ever points to a site and gives its name and region; it is never inserted as it is. A site that
// fails is remembered with its verdict and looked at again after its recheck, never added. Its own caps, so the hunt
// keeps its fetches; the run's minutes and the day's US$ still hold.
export const LIST_CAPS = Object.freeze({ sites: 150, fetches: 600, judged: 40 });
// A venue list also holds hotels, restaurants and halls, and a working desk address doesn't make one of them a club. So these kinds are
// judged like a search result before they are saved; a news site or a station isn't. 40 a run is Claude's choice: the hunt already spends
// about US$0.50 a run of the day's US$3. With no judging left the pass stops there and the next run goes on from that site.
export const LIST_JUDGED = Object.freeze(["club", "promoter", "record_shop"]);
export const LIST_PARALLEL = 4;
export const LIST_BY = "sigmund-list-checker";
// Link pointers (run 4): a place judged OK links to its scene (the promoters on its calendar, the shop that sells the
// tickets, the station that plays its DJs). Those links are pointers like a search result, at most this many from one
// page and RUN_CAPS.links a run. Each is read and judged on its own site; nothing is taken from the page that linked it.
export const LINKS_PER_PAGE = 5;
export const LINK_LANE = "link";
export const DAY_CAPS = Object.freeze({ brave: 400, usd: 3 });
// Cost estimates per call, in US dollars, for the day cap (Brave: $5 per 1,000 searches; the model calls are short).
export const COST = Object.freeze({ brave: 0.005, haiku: 0.002, sonnet: 0.02, fetches: 0, stations: 0, verify: 0, links: 0, listJudge: 0.002 });
// How long before a host is looked at again, by the judge's code.
export const RECHECK_DAYS = Object.freeze({ OK: 30, STALE: 60, NO_DATE: 30, PARKED: 90, HIJACKED: 180, PLATFORM: 365, OFF_TOPIC: 180, MAINSTREAM: 180, NO_INTAKE: 60, REFUSES: 180, DUPLICATE: 365, BAD_NAME: 60, PERSON: 90, NOT_CREW: 180 });
export const RUN_PREFIX = "sigmund#run#";
// The run stops this long before its 15 minutes are up, so the run log is always written inside the Lambda's time.
export const RUN_MARGIN_MS = 60 * 1000;
export const ledgerKey = host => `seen:${host}`;
// Part 3c: his lessons, as kept in his own table (sigmund-memory-table.mjs: lesson#search <lane>#<city>#<template>,
// lesson#city <lane>#<city>). The same spacing rule as the table's keys, so a lesson read back finds its search.
const lessonPart = value => String(value ?? "").replace(/\s+/g, " ").trim();
export const searchLessonKey = (lane, city, template) => `${lane}#${lessonPart(city)}#${lessonPart(template)}`;
export const cityLessonKey = (lane, city) => `${lane}#${lessonPart(city)}`;
export const restsNow = (lesson, nowMs) => Boolean(lesson?.restUntil) && Date.parse(lesson.restUntil) > nowMs;
// What a page reader's refusal means for the site's lesson (lesson#site): refused and robots rest 90 days, down is counted.
export const SITE_LESSON = Object.freeze({ refused: "refused", robots: "robots", unreachable: "down" });
const DAY_MS = 86400000;
// A task that kept nothing new in this many runs in a row is used up (spec Part 4).
export const EMPTY_RUNS_LIMIT = 3;
// Every row the finder adds says who added it (the shape the Signal's outlet rows use: addedBy, outletStatus).
export const ADDED_BY = "sigmund";
// The site pass (Part 4c). A place takes SITE_SEARCHES searches (sigmund-tasks.mjs), each a different query.
export { SITE_SEARCHES };
export const SITE_RUN = 10; // regular site searches a run, after the owner's tasks: two places
export const SITE_CANDIDATES = 8; // home pages read for one place, at most, taken from the searches in turn
export const SITE_RETRY_DAYS = 90; // a place where no site was kept is searched again after this
export const SITE_BY = "sigmund-site-finder";
export const SITE_RESULTS = Object.freeze(["found", "none", "ambiguous", "duplicate", "closed"]);
// Map leads (owner 13 Dec: "hyou also have access to googleopen maps"). Before its searches a place is looked up once
// on Google Places and, when the row has a position, once on OpenStreetMap (sigmund-maps.mjs). What a map gives is a
// lead, never a fact for the row: a website it names is read and must pass confirmSite on its own home page like any
// search result. Google's "permanently closed" means the place is not searched and is marked "closed" for the owner
// to look at; a Google country of DE/AT/CH/LI holds it. Google's website field is billed as Place Details Enterprise
// (1,000 calls a month free, then US$20 per 1,000): 30 a day keeps the finder inside the free calls (31 x 30 = 930).
// OpenStreetMap (Overpass) is free; its usage policy asks for under 10,000 queries a day.
export const MAP_CAPS = Object.freeze({ places: 10, osm: 10, placesDay: 30 });
// Where a kept site was first offered: websiteFoundVia on the row.
export const MAP_VIA = Object.freeze({ google: "google-places", osm: "openstreetmap", search: "web-search" });
// A directory row's key: the finder's own "<kind>:<host>", or the plain ids rows from members' map searches and
// imports carry. Never a meta-* record.
const ROW_KEY = /^(?!meta-)(?:[a-z_]+:\S{3,240}|[A-Za-z0-9][A-Za-z0-9_-]{5,120})$/;

// Sites that are never a place's or an outlet's own: social, stores, streaming, listings, encyclopaedias, paid platforms.
const PLATFORM_HOSTS = ["facebook.com", "instagram.com", "x.com", "twitter.com", "tiktok.com", "youtube.com", "youtu.be", "linktr.ee", "soundcloud.com", "bandcamp.com", "spotify.com", "mixcloud.com", "discord.com", "discord.gg", "eventbrite.com", "ra.co", "residentadvisor.net", "songkick.com", "bandsintown.com", "dice.fm", "yelp.com", "tripadvisor.com", "google.com", "goo.gl", "wikipedia.org", "etsy.com", "discogs.com", "submithub.com", "groover.co", "musosoup.com", "thevinylmap.com", "recordstores.love", "globalmedialist.com", "radio-browser.info", "tunein.com", "iheart.com", "radio.garden", "duotrope.com", "indiebible.com"];
export const FREE_MAIL = Object.freeze(["gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "yahoo.fr", "ymail.com", "hotmail.com", "hotmail.fr", "hotmail.co.uk", "outlook.com", "outlook.fr", "live.com", "live.fr", "msn.com", "aol.com", "icloud.com", "me.com", "mac.com", "gmx.de", "gmx.net", "gmx.com", "web.de", "t-online.de", "freenet.de", "orange.fr", "wanadoo.fr", "free.fr", "laposte.net", "sfr.fr", "libero.it", "virgilio.it", "proton.me", "protonmail.com", "mail.ru", "yandex.ru", "qq.com", "163.com", "naver.com", "seznam.cz", "wp.pl", "o2.pl", "interia.pl", "zoho.com", "tutanota.com", "hey.com", "fastmail.com"]);
// Which addresses are a desk, by kind: the same lists the managing session's Day Verifier uses, with one fix: a word
// counts only whole or with a separator after it ("hi@" and "hi.berlin@" are a desk, "hilda@" is a person).
const SUFFIX = "(?:[._+-][a-z0-9]+|\\d+)?$";
const words = list => new RegExp(`^(?:${list})${SUFFIX}`, "i");
const DESK = {
  outlet: words("news|newsroom|newsdesk|editor|editors|editorial|edit|redac\\w*|redak\\w*|redaz\\w*|submissions?|submit|pitch(?:es)?|tips?|stories|press|pr|reviews?|music|musicdirector|md|promos?|promotions?|promozion[ei]|promocion|promocja|promocao|promotie|features|listings|arts|culture|letters|calendar|events?|desk|playlists?|demos?|programming|pd|productions?|program\\w*|prog|eventos|contactus|contactos|prensa|presse|stampa|imprensa|pressoffice|editorinchief|tipsa|local|localnews|president|infos|books"),
  club: words("booking|bookings|book|promos?|promotions?|promozion[ei]|promocion|promocja|promocao|promotie|events?|eventi|eventos|productions?|program\\w*|concerti|concerts?|live|gigs?|programming|programmazione|programmation|programacion|talent|music|musica|musique|artists?"),
  record_shop: words("events?|eventos|instore|in-?stores?|info|infos|hello|contact|contactus|shop|store|records|mail|music")
};
DESK.radio = DESK.outlet;
DESK.promoter = DESK.club;
const GENERAL = words("info|information|infos|contact|contacts|contactus|hello|hi|hey|office|team|mail|general|enquir\\w*|inquir\\w*|kontakt|contatti|contacto|contato|bureau|studio|station|radio|magazine|mag|zine|blog|staff|feedback|write|writers?|onair|requests?|interviews?|scene|live|gigs|shows?|crew|collective");
const SECTION = words("(?:jazz|metal|punk|rock|indie|hiphop|hip-hop|rap|techno|house|electronic|edm|dnb|folk|blues|reggae|dub|soul|funk|country|classical|nightlife|club|dj|mix|mixes|sounds?|beats|vinyl|albums?|newmusic|localmusic|concerts?|gigs?|podcast|show|review|interview|feature|musique|musica|musik|muziek|redaccion|redazione|redactie|redaktion)s?");
const NEVER = "privacy|gdpr|dpo|legal|ads?|advert\\w*|sales|marketing|jobs?|careers?|hr|recruit\\w*|billing|accounts?|invoices?|subscri\\w*|prenumeration|abonnement|abo|newsletters?|mailorder|prayers?|circulation|noreply|no-reply|donotreply|do-not-reply|bounces?|unsubscribe|abuse|postmaster|hostmaster|support|help|orders?|tickets?|ticketing|boxoffice|membership|donat\\w*|underwriting|sponsor\\w*|webmaster|admin|wordpress|security|user|username|name|email|example|your\\w*";
const NOT_DESK = {
  outlet: words(`${NEVER}|shop|store`), radio: words(`${NEVER}|shop|store`),
  club: words(`${NEVER}|press|reservations?|shop|store`), promoter: words(`${NEVER}|press|reservations?|shop|store`),
  record_shop: words(NEVER)
};
const bare = host => String(host || "").toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
export function hostOf(raw) {
  try {
    const value = String(raw || "").trim(), url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return "";
    const host = bare(url.hostname);
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && host.length <= 200 ? host : "";
  } catch { return ""; }
}
// The registered domain ("club.co.uk" from "www.club.co.uk"), so mail on a sub-domain still counts as the site's own.
export function baseDomain(host) {
  const parts = bare(host).split(".");
  if (parts.length >= 3 && parts.at(-1).length === 2 && ["co", "com", "org", "net", "ac", "gov", "edu"].includes(parts.at(-2))) return parts.slice(-3).join(".");
  return parts.slice(-2).join(".");
}
const sameSite = (a, b) => Boolean(a && b) && baseDomain(a) === baseDomain(b);
export const isPlatform = host => PLATFORM_HOSTS.some(platform => bare(host) === platform || bare(host).endsWith(`.${platform}`));
// Hosts a page links to that are never a place: site builders, shops for software, ticket sellers, payment, mail-list,
// map, font and link-shortener services. Skipped as link pointers only, so no judge call is spent on them.
const LINK_SKIP = ["wordpress.org", "w3.org", "apple.com", "apple.co", "microsoft.com", "adobe.com", "shopify.com", "squarespace.com", "wix.com", "weebly.com", "godaddy.com", "cloudflare.com", "gravatar.com", "paypal.com", "paypal.me", "stripe.com", "mailchimp.com", "list-manage.com", "eepurl.com", "typeform.com", "jquery.com", "bit.ly", "t.co", "tinyurl.com", "amazon.com", "amzn.to", "ebay.com", "vimeo.com", "flickr.com", "pinterest.com", "linkedin.com", "snapchat.com", "whatsapp.com", "wa.me", "telegram.org", "t.me", "threads.net", "bsky.app", "patreon.com", "kickstarter.com", "gofundme.com", "ticketmaster.com", "livenation.com", "seetickets.com", "skiddle.com", "fever.com", "feverup.com", "shotgun.live", "xceed.me", "eventim.com", "axs.com", "tixr.com", "universe.com", "ticketweb.com", "etix.com", "ticketsource.co.uk", "billetto.com", "weezevent.com", "openstreetmap.org", "mapbox.com", "creativecommons.org", "gnu.org", "github.com", "medium.com", "substack.com", "deezer.com", "tidal.com", "beatport.com", "traxsource.com", "juno.co.uk", "napster.com", "shazam.com", "music.apple.com"];
const isLinkSkip = host => LINK_SKIP.some(skip => bare(host) === skip || bare(host).endsWith(`.${skip}`));
const siteName = host => baseDomain(host).split(".")[0];
// Sites that list or review places, or map them: a place is never given one of these as its own website.
const LISTING_HOSTS = ["foursquare.com", "timeout.com", "allevents.in", "setlist.fm", "yellowpages.com", "yell.com", "mapquest.com", "waze.com", "restaurantguru.com", "untappd.com", "opentable.com", "zomato.com", "thefork.com", "partyflock.nl", "clubbable.com", "jambase.com", "concertarchives.org", "last.fm", "musicbrainz.org", "wikidata.org", "nextdoor.com", "groupon.com", "bing.com", "yahoo.com", "duckduckgo.com", "wanderlog.com", "tripadvisor.co.uk", "tripadvisor.it", "tripadvisor.fr", "tripadvisor.es", "yelp.co.uk", "yelp.ca", "pagesjaunes.fr", "paginegialle.it", "paginasamarillas.es", "gelbeseiten.de", "goldenpages.ie", "hotfrog.com", "cylex.com", "infobel.com", "europages.com", "chamberofcommerce.com", "manta.com", "bbb.org", "visitlondon.com", "visitberlin.de", "nycgo.com", "songkick.com", "residentadvisor.net", "headfirstbristol.co.uk", "gigantic.com", "wegottickets.com", "eventbrite.co.uk", "meetup.com", "nightout.com", "clubzone.com", "discotech.me", "clubtickets.com", "theculturetrip.com", "lonelyplanet.com", "fodors.com", "frommers.com", "atlasobscura.com", "reddit.com", "quora.com"];
const isListing = host => LISTING_HOSTS.some(listing => bare(host) === listing || bare(host).endsWith(`.${listing}`));
// A "website" that is not the place's own: a social, link-page or ticket platform, or a listing or guide site. The site
// pass looks for the own site of a place whose only website is one of these (spec Part 4c, "social page as website").
export const notOwnSite = host => !!host && (isPlatform(host) || isListing(host));
// The other places a page links to: absolute or relative links to another site (never the same site), never a
// platform or a service, one per site, at most `limit`. Only hosts come back; the page that linked them is never a source.
export function outboundLinks(html, pageUrl, host, limit = LINKS_PER_PAGE) {
  const out = [];
  for (const match of String(html || "").matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"'#][^"']*)["']/gi)) {
    if (out.length >= limit) break;
    let url;
    try { url = new URL(match[1].trim(), pageUrl || `https://${host}/`); } catch { continue; }
    if (!/^https?:$/.test(url.protocol)) continue;
    const linked = hostOf(url.href);
    // The same name under another ending (club.fr linking club.com) is the same place, not a new one.
    if (!linked || sameSite(linked, host) || siteName(linked) === siteName(host) || isPlatform(linked) || isLinkSkip(linked) || out.some(seen => sameSite(seen, linked))) continue;
    out.push(linked);
  }
  return out;
}
// Germany, Austria, Switzerland and Liechtenstein. The country comes from the search's city, the judge or the site's
// domain. isDachPlace says where a place is; coldEmailBlocked says it is held, which is only while DACH_HOLD is on (the
// lawyer said yes, owner 19 Dec 2026).
const DACH_COUNTRY = /^(?:germany|deutschland|de|austria|österreich|oesterreich|at|switzerland|schweiz|suisse|svizzera|ch|liechtenstein|li)$/i;
export const isDachPlace = (host, ...countries) => /\.(?:de|at|ch|li)$/.test(bare(host)) || countries.some(country => DACH_COUNTRY.test(String(country || "").trim()));
export const coldEmailBlocked = (host, ...countries) => DACH_HOLD && isDachPlace(host, ...countries);

// One address, classed for a kind of place: "role" (a desk on the site's own domain), "maybe-person", "free-mail",
// "other-domain", "not-desk" or "invalid". Only "role" is ever stored.
export function classifyAddress(email, siteHost, kind = "outlet") {
  const value = String(email || "").trim().toLowerCase();
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(value) || value.length > 254) return "invalid";
  const [local, domain] = value.split("@");
  if (FREE_MAIL.includes(domain)) return "free-mail";
  if ((NOT_DESK[kind] || NOT_DESK.outlet).test(local)) return "not-desk";
  if (!sameSite(domain, siteHost)) return "other-domain";
  const brand = baseDomain(siteHost).split(".")[0].replace(/[^a-z0-9]/g, ""), plain = local.replace(/[^a-z0-9]/g, "");
  const isBrand = brand.length >= 3 && (plain === brand || plain === brand.replace(/^the/, "") || (brand.length >= 5 && plain.includes(brand)));
  return (DESK[kind] || DESK.outlet).test(local) || GENERAL.test(local) || SECTION.test(local) || isBrand ? "role" : "maybe-person";
}
export const deskRank = (email, kind) => (DESK[kind] || DESK.outlet).test(String(email).split("@")[0]) ? 0 : 1;

// Reading addresses as the managing session's finder does (tools/assets/find_contacts.py, private bucket): mailto links
// and plain text, HTML entities, Cloudflare's email protection, and the spelled-out forms ("name [at] site [dot] com",
// "name at site dot com"), and addresses in the page's attributes. Comments are left out, and so is script code,
// except a page's own structured data (JSON-LD) and, when the site is named, script data on its own domain. Every address on
// the page comes back (up to MAX_ADDRESSES), so a desk is never crowded out by others listed before it.
export const MAX_ADDRESSES = 50;
const NAMED_ENTITY = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", commat: "@", period: ".", lowbar: "_", hyphen: "-", dash: "-", plus: "+" };
const decodeEntities = text => String(text || "").replace(/&(#x[0-9a-f]{1,6}|#\d{1,7}|[a-z]{2,8});/gi, (all, code) => {
  if (code[0] !== "#") return NAMED_ENTITY[code.toLowerCase()] ?? all;
  const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all;
});
// Cloudflare's email protection: the first byte is the key, each following byte XOR the key is one character.
export function cfDecode(hex) {
  const value = String(hex || "");
  if (!/^[0-9a-f]{4,}$/i.test(value) || value.length % 2) return "";
  const key = parseInt(value.slice(0, 2), 16);
  let out = "";
  for (let i = 2; i < value.length; i += 2) out += String.fromCharCode(parseInt(value.slice(i, i + 2), 16) ^ key);
  return out;
}
const ADDRESS = /[a-z0-9][a-z0-9._%+-]{0,63}@[a-z0-9][a-z0-9.-]{0,253}\.[a-z]{2,24}/gi;
const SPELLED = /([a-z0-9][a-z0-9._%+-]{0,63})\s*(?:\[at\]|\(at\)|\{at\}|\[@\]|\(@\))\s*([a-z0-9][a-z0-9-]{0,63}(?:\s*(?:\.|\[dot\]|\(dot\)|\{dot\})\s*[a-z0-9-]{1,63})+)/gi;
const SPELLED_WORDS = /\b([a-z0-9][a-z0-9._%+-]{0,63})\s+at\s+([a-z0-9][a-z0-9-]{0,63}(?:\s+dot\s+[a-z0-9-]{1,63})+)\b/gi;
const JUNK_ADDRESS = /\.(?:png|jpe?g|gif|webp|svg|css|js)$|@(?:[a-z0-9-]+\.)*(?:sentry\.io|sentry-next\.wixpress\.com|wixpress\.com|example\.(?:com|org|net)|domain\.com|email\.com|yourdomain\.[a-z]+|godaddy\.com|schema\.org)$/i;
export function readAddresses(html, host = "") {
  const raw = String(html || "");
  const found = new Set();
  const add = value => {
    const email = String(value || "").trim().toLowerCase().replace(/^mailto:/, "").replace(/[.,;:]+$/, "");
    if (found.size < MAX_ADDRESSES && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email) && !JUNK_ADDRESS.test(email)) found.add(email);
  };
  for (const match of raw.matchAll(/data-cfemail=["']([0-9a-f]+)["']/gi)) add(cfDecode(match[1]));
  for (const match of raw.matchAll(/\/cdn-cgi\/l\/email-protection#([0-9a-f]+)/gi)) add(cfDecode(match[1]));
  const page = decodeEntities(raw.replace(/<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>|<!--[\s\S]*?-->/gi, " "));
  for (const match of page.matchAll(/mailto:([^"'?\s>]+)/gi)) { try { add(decodeURIComponent(match[1])); } catch { add(match[1]); } }
  // An address written into a link's own address ("...?to=info%40club.com").
  for (const match of page.matchAll(/href\s*=\s*["']([^"']*%40[^"']*)["']/gi)) { let value = match[1]; try { value = decodeURIComponent(value); } catch {} for (const found of value.matchAll(ADDRESS)) add(found[0]); }
  const text = page.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const match of text.matchAll(ADDRESS)) add(match[0]);
  // Addresses in the page's own attributes (data-email, content, value, title).
  for (const match of page.matchAll(/\s[a-z-]{1,30}\s*=\s*["']([^"']{3,300})["']/gi)) for (const found of match[1].matchAll(ADDRESS)) add(found[0]);
  for (const match of text.matchAll(SPELLED)) add(`${match[1]}@${match[2].replace(/\s*(?:\[dot\]|\(dot\)|\{dot\})\s*/gi, ".").replace(/\s+/g, "")}`);
  for (const match of text.matchAll(SPELLED_WORDS)) add(`${match[1]}@${match[2].replace(/\s+dot\s+/gi, ".")}`);
  // Many shop and station sites draw their footer from script data. From script code, only an address on the place's
  // own domain counts, so a theme's or a widget's address never turns into a verdict.
  if (host) {
    for (const block of raw.matchAll(/<script\b(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)) {
      let code = decodeEntities(block[1]).replace(/\\u0040/gi, "@").replace(/\\\//g, "/");
      if (/%40/i.test(code)) code = code.replace(/%40/gi, "@");
      for (const match of code.matchAll(ADDRESS)) if (sameSite(match[0].split("@")[1].toLowerCase(), host)) add(match[0]);
    }
  }
  return [...found];
}

// The pages that most likely list the desk, on the same site: links whose address or words name a contact, booking,
// submissions or about page (those that fit the kind first), then the page the judge named, then /contact and
// /about in what is left. At most CONTACT_PAGES are read after the home page.
export const CONTACT_PAGES = 3;
const LINK_WORDS = /contact|kontakt|contatt|contacto|contato|impressum|about|who-?we|chi-?siamo|qui-?sommes|quienes|nosotros|over-?ons|om-?oss|booking|submi|pitch|press|staff|team|masthead|editorial|redac|redak|redaz|newsroom|news-?desk|write|contribut|colabora|tips|get-?in-?touch|in touch|info/i;
const PREFERRED_WORDS = {
  outlet: /submi|pitch|tips|editorial|redac|redak|redaz|newsroom|news-?desk|masthead|staff|contact|kontakt|contatt|contacto|contato|get-?in-?touch|in touch/i,
  radio: /contact|kontakt|contatt|contacto|contato|studio|submi|music/i,
  record_shop: /contact|kontakt|contatt|contacto|contato|about|events/i,
  club: /booking|book|contact|kontakt|contatt|contacto|contato/i,
  promoter: /booking|book|contact|kontakt|contatt|contacto|contato/i
};
// An outlet's home page links dozens of stories, and a headline's own words ("press", "info", "staff") or its slug
// would take the few pages there are: a link that looks like a story (a dated path, a long slug, a long number) counts
// only when its own short words name the page. Measured 14 Dec on 80 outlets the hand check had verified.
const OUTLET_CONTACT = /contact|kontakt|contatt|contacto|contato|get-?in-?touch|in touch|tips|masthead|staff|newsroom|news-?desk|editorial|redac|redak|redaz/i;
// An outlet's pages for readers and advertisers (subscriptions, ads, jobs, privacy, a login, obituaries) are read only
// after the others: their contact lines are customer service, not the newsroom.
const OUTLET_NOT_DESK_PAGE = /subscri|advertis|career|jobs?\b|privacy|cookie|terms|login|log-in|sign-?in|account|obituar|classified|customer/i;
// One writer's page under the staff list (/staff/<name>/, /author/<name>/) is a byline, not the desk: an outlet skips it.
export const bylineLink = pathname => /\/(?:staff|authors?|people|team|writers?|contributors?|columnists?|reporters?|byline)\/[^/]+\/?$/i.test(pathname);
export const storyLink = pathname => /\/(?:19|20)\d\d\/[01]?\d\//.test(pathname) || /\d{6,}/.test(pathname) || pathname.split("/").some(part => (part.match(/-/g) || []).length >= 5);
export function contactPages(html, pageUrl, host, kind = "outlet", extra = "") {
  const base = pageUrl || `https://${host}/`, preferred = PREFERRED_WORDS[kind] || PREFERRED_WORDS.outlet;
  const ranked = [];
  for (const match of String(html || "").matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    let url;
    try { url = new URL(decodeEntities(match[1]).trim(), base); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || !sameSite(url.hostname, host)) continue;
    url.protocol = "https:"; url.hash = "";
    const label = decodeEntities(match[2]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (kind === "outlet" && bylineLink(url.pathname)) continue;
    const story = kind === "outlet" && storyLink(url.pathname);
    const words = story ? (label.length <= 40 ? label : "") : `${url.pathname} ${label}`.slice(0, 160);
    if (!LINK_WORDS.test(words) || url.href === base || /\.(?:pdf|jpe?g|png|gif|zip|mp3|mp4)$/i.test(url.pathname) || /\{\{|%7b%7b/i.test(match[1])) continue;
    ranked.push({ href: url.href, rank: preferred.test(words) && !(kind === "outlet" && OUTLET_NOT_DESK_PAGE.test(words)) ? 0 : 1, contact: OUTLET_CONTACT.test(words) });
  }
  const out = [];
  const push = href => { if (href && !out.includes(href) && href !== base && out.length < CONTACT_PAGES) out.push(href); };
  let first = ranked.filter(entry => entry.rank === 0);
  // An outlet: a contact page and a submissions page take turns, so three submission forms never crowd out the
  // contact page (or the other way round). The kind of page the site links first goes first.
  if (kind === "outlet" && first.length) {
    const lead = first.filter(entry => entry.contact === first[0].contact), other = first.filter(entry => entry.contact !== first[0].contact);
    first = lead.flatMap((entry, i) => other[i] ? [entry, other[i]] : [entry]).concat(other.slice(lead.length));
  }
  for (const item of first) push(item.href);
  for (const item of ranked.filter(entry => entry.rank === 1)) push(item.href);
  try { const url = new URL(extra); if (url.protocol === "https:" && sameSite(url.hostname, host)) push(url.href); } catch {}
  // A site that links fewer than CONTACT_PAGES of them reads /contact and /about too, in what is left (a club that
  // links only its contact page can name the booking desk on /about). The walk stops at the first desk, so the
  // extra page is fetched only when the others had none.
  const origin = new URL(base).origin, have = new Set(out.map(href => new URL(href).pathname.replace(/\/+$/, "").toLowerCase()));
  for (const path of ["/contact", "/about"]) if (!have.has(path)) push(`${origin}${path}`);
  return out;
}

// The desk contact, read the same way for a new place and for a row already in the directory: the page already read,
// then up to CONTACT_PAGES pages of the same site, stopping at the first desk that fits the kind. A site that refuses
// us stops the walk. Each extra page takes a fetch from the run's budget. The four-part test decides; only a
// verified address comes back (as `to`), with the page it was read on.
export function deskContactReader({ fetchPage, mx, suppressed = new Set(), take = () => true }) {
  return async ({ page, host, kind, extraUrl = "", onFetch = () => {} }) => {
    const home = page.url || `https://${host}/`, found = new Map();
    const add = (html, url) => { for (const email of readAddresses(html, host)) if (!found.has(email)) found.set(email, url); };
    const hasDesk = () => [...found.keys()].some(email => !suppressed.has(email) && classifyAddress(email, host, kind) === "role" && deskRank(email, kind) === 0);
    add(page.body, home);
    for (const url of contactPages(page.body, home, host, kind, extraUrl)) {
      if (hasDesk() || !take()) break;
      onFetch();
      const more = await fetchPage(url).catch(() => null);
      if (more?.reason === "refused") break;
      if (more && more.ok !== false && more.body && sameSite(hostOf(more.url) || host, host)) add(more.body, more.url || url);
    }
    const emails = [...found.keys()];
    const own = emails.filter(email => !suppressed.has(email) && classifyAddress(email, host, kind) === "role").sort((a, b) => deskRank(a, kind) - deskRank(b, kind))[0];
    const domainMx = own ? await mx(own.split("@")[1]).catch(() => "err") : "ok";
    return contactVerdict({ emails, siteHost: host, kind, mx: domainMx, suppressed, foundOn: home, foundOnFor: email => found.get(email) });
  };
}

// The four-part test: a role address read on the place's own site today, its domain takes mail, not on the suppression
// list, and not a person's or a free-mail address. Returns the verdict and, only when verified, the address to store.
export function contactVerdict({ emails = [], siteHost, kind = "outlet", mx = "ok", suppressed = new Set(), foundOn = "", foundOnFor = () => "" }) {
  const classed = [...new Set(emails.map(email => String(email).trim().toLowerCase()))].map(email => ({ email, cls: classifyAddress(email, siteHost, kind) }));
  const roles = classed.filter(item => item.cls === "role" && !suppressed.has(item.email)).sort((a, b) => deskRank(a.email, kind) - deskRank(b.email, kind));
  if (roles.length) {
    if (mx === "none") return { verdict: "no-mx" };
    if (mx !== "ok") return { verdict: "held" };
    return { verdict: "verified", to: roles[0].email, foundOn: foundOnFor(roles[0].email) || foundOn };
  }
  if (classed.some(item => item.cls === "role")) return { verdict: "suppressed" };
  if (classed.some(item => item.cls === "maybe-person")) return { verdict: "maybe-person" };
  if (classed.some(item => item.cls === "free-mail")) return { verdict: "free-mail" };
  return { verdict: "none-on-site" };
}

// What the page itself says, before any model is asked: parked, hijacked, or no date within STALE_DAYS.
const PARKED = /domain (?:is )?for sale|buy this domain|this domain may be for sale|parked (?:free|domain|by)|domain parking|hugedomains|sedo\.com|dan\.com/i;
const HIJACKED = /\b(?:casino|slot ?online|slot gacor|judi|togel|viagra|cialis|payday loans?|betting tips|crypto airdrop)\b/gi;
// Month words, as places write them: English, French, Spanish, Portuguese, Italian, German and Dutch, in full and in
// their usual short forms. Not words that are everyday English on a music page ("set", "ago", "out").
const MONTH_WORDS = new Map([
  "january jan janvier janv enero ene janeiro gennaio genn januar jänner jaenner januari",
  "february feb février fevrier févr fevr febrero febr fevereiro fev febbraio februar februari",
  "march mar mars marzo março marco märz maerz maart mrt",
  "april apr avril avr abril abr aprile",
  "may mai mayo maio maggio mei",
  "june jun juin junio junho giugno giu juni",
  "july jul juillet juil julio julho luglio lug juli",
  "august aug août aout agosto augustus",
  "september sep sept septembre septiembre setembro settembre sett",
  "october oct octobre octubre outubro ottobre ott oktober okt",
  "november nov novembre noviembre novembro",
  "december dec décembre decembre déc diciembre dic dezembro dez dicembre dezember"
].flatMap((names, month) => names.split(" ").map(name => [name, month + 1])));
const monthOf = word => (word === "may" ? undefined : MONTH_WORDS.get(word.toLowerCase())); // "may" in small letters is the verb
// A day the page names with no year ("Fri 18 Dec", "Dec. 25", "18.12.") is read as the nearest such day to now: a
// calendar lists the days around it. So it is never older than half a year, and the page is never STALE for it.
const DAY_MONTH = /(?<![\d.,:/])(\d{1,2})(?:st|nd|rd|th|er|e|º)?\.?\s+(?:de\s+|of\s+)?([a-zà-ÿ]{3,10})(?![a-zà-ÿ])\.?(?:,?\s+(?:de\s+)?(\d{4})(?!\d))?/gi;
const MONTH_DAY = /(?<![a-zà-ÿ])([a-zà-ÿ]{3,10})\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?![\d:])(?:,?\s+(\d{4})(?!\d))?/gi;
export function newestDate(text, nowMs) {
  const page = String(text || "");
  let best = 0;
  const consider = ms => { if (Number.isFinite(ms) && ms <= nowMs + 400 * DAY_MS && ms > Date.UTC(2000, 0, 1)) best = Math.max(best, ms); };
  const valid = (y, m, d) => { const ms = Date.UTC(y, m - 1, d); return m >= 1 && m <= 12 && d >= 1 && new Date(ms).getUTCDate() === d ? ms : NaN; };
  const nearest = (m, d) => {
    const year = new Date(nowMs).getUTCFullYear();
    return [year - 1, year, year + 1].map(y => valid(y, m, d)).filter(Number.isFinite).sort((a, b) => Math.abs(a - nowMs) - Math.abs(b - nowMs))[0];
  };
  const dated = (y, m, d) => consider(y ? (+y >= 2000 ? valid(+y, m, d) : NaN) : nearest(m, d));
  for (const match of page.matchAll(/(?<!\d)(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/g)) consider(valid(+match[1], +match[2], +match[3]));
  for (const match of page.matchAll(/(?<![\d.])(\d{1,2})([./])(\d{1,2})\2\s?(20\d{2})(?!\d)/g)) consider(valid(+match[4], +match[3], +match[1]));
  for (const match of page.matchAll(/(?<![\d.])(\d{1,2})\.(\d{1,2})\.(?!\d)(?!\s?20\d{2}(?!\d))/g)) dated("", +match[2], +match[1]);
  for (const match of page.matchAll(DAY_MONTH)) { const month = monthOf(match[2]); if (month) dated(match[3], month, +match[1]); }
  for (const match of page.matchAll(MONTH_DAY)) { const month = monthOf(match[1]); if (month) dated(match[3], month, +match[2]); }
  return best || null;
}
// The dates in the page's own markup: <time datetime>, a meta tag's date (published, modified) and the dates in its
// structured data (datePublished, dateModified, startDate…). They count like dates in the text.
const markupDates = html => String(html || "").match(/(?:datetime|content)=["']\s*\d{4}-\d{2}-\d{2}|"(?:datePublished|dateModified|dateCreated|uploadDate|startDate|endDate)"\s*:\s*"\d{4}-\d{2}-\d{2}/gi)?.join(" ") || "";
export const plainText = html => String(html || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
export function preJudge({ host, html, nowMs }) {
  if (isPlatform(host)) return "PLATFORM";
  const text = plainText(html);
  if (PARKED.test(text) && text.length < 6000) return "PARKED";
  if ((text.match(HIJACKED) || []).length >= 3) return "HIJACKED";
  const newest = newestDate(`${text} ${markupDates(html)}`, nowMs);
  if (!newest) return "NO_DATE";
  if (nowMs - newest > STALE_DAYS * DAY_MS) return "STALE";
  return "";
}

// The second look (owner 26 Dec 2026: "yes" to loosening the no-date rule): a club, promoter or record shop with no date
// on its home page goes on to the judge when one linked page of the same site (its programme, calendar or news) has a
// fresh date, or when the home page names this year and shows an address at the site's own domain. The rest of preJudge,
// the judge and the desk test stay as they are. Returns { code, way }: "" to go on, with the way it got there.
export const SECOND_LOOK_KINDS = Object.freeze(["club", "promoter", "record_shop"]), EMPTY_PAGE = 150;
const NOT_A_LETTER = "(?<![a-zà-ÿ])", END = "(?![a-zà-ÿ])";
const DATED_EVENTS = new RegExp(`${NOT_A_LETTER}(?:events?|eventi|eventos?|[eé]v[eé]nements?|evenement(?:en)?|veranstaltung(?:en)?|termine|programm?e?s?|programma|programmation|programaci[oó]n|programa[cç][aã]o|agenda|calendar|calendrier|calend[aá]rio|kalender|spielplan|gigs?|shows|concerts?|konzerte?|concerti|conciertos?|concertos?|concerten|line-?up|what'?s-?on|upcoming)${END}`, "i");
const DATED_NEWS = new RegExp(`${NOT_A_LETTER}(?:news|neuigkeiten|aktuelles|actualit[eé]s?|notizie|novit[aà]|noticias|not[ií]cias|nieuws)${END}`, "i");
const NOT_DATED = /cart(?![a-z])|basket|checkout|warenkorb|panier|carrito|carrello|carrinho|winkelwagen|newsletter|privacy|datenschutz|cookie|login|sign-?in|account/i;
export function datedPage(html, pageUrl, host) {
  const base = pageUrl || `https://${host}/`, found = [];
  for (const match of String(html || "").matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]{0,200}?)<\/a>/gi)) {
    let url, path;
    try { url = new URL(decodeEntities(match[1]).trim(), base); path = decodeURIComponent(url.pathname); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || !sameSite(url.hostname, host) || storyLink(url.pathname)) continue;
    url.protocol = "https:"; url.hash = "";
    const words = `${path} ${decodeEntities(match[2]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)}`;
    if (url.pathname === new URL(base).pathname && !url.search || NOT_DATED.test(`${words} ${url.search}`) || /\.(?:pdf|jpe?g|png|gif|webp|zip|mp3|mp4|ics|xml|docx?)$/i.test(url.pathname)) continue;
    const rank = DATED_EVENTS.test(words) ? 0 : DATED_NEWS.test(words) ? 1 : -1;
    if (rank >= 0) found.push({ href: url.href, rank, deep: path.split("/").filter(Boolean).length });
  }
  return found.sort((a, b) => a.rank - b.rank || a.deep - b.deep)[0]?.href || "";
}
// The year the home page names: this one, and in January and February last year's too.
const namesThisYear = (text, nowMs) => { const now = new Date(nowMs), year = now.getUTCFullYear(), years = now.getUTCMonth() < 2 ? [year, year - 1] : [year]; return years.some(value => new RegExp(`(?<!\\d)${value}(?!\\d)`).test(text)); };
export async function secondLook({ page, host, nowMs, fetchPage, take, onFetch = () => {} }) {
  const text = plainText(page.body), none = { code: "NO_DATE", way: "" }; if (text.trim().length < EMPTY_PAGE) return none;
  const link = datedPage(page.body, page.url, host);
  if (link && take()) {
    onFetch();
    const more = await fetchPage(link).catch(() => null);
    if (more && more.ok !== false && more.body && sameSite(hostOf(more.url) || host, host)) {
      const code = preJudge({ host, html: more.body, nowMs }); if (!code) return { code: "", way: "byLink" }; if (code !== "NO_DATE") return { code, way: "" };
    }
  }
  const own = [...readAddresses(page.body, host)].some(email => baseDomain(email.split("@")[1]) === baseDomain(host));
  return own && namesThisYear(text, nowMs) ? { code: "", way: "byYear" } : none;
}

// The site pass (Part 4c). The searches: the place's name in quotes with its town, its street, and words that pull up its
// own site, SITE_SEARCHES different queries in all.
const SITE_WORD = { record_shop: "records", radio: "radio" };
const SITE_HINT = { club: "club bar live music", promoter: "events parties", record_shop: "record shop vinyl", radio: "radio station", outlet: "music magazine" };
const GENERIC = new Set("a an and of the bar pub club lounge tavern saloon venue live music hall theater theatre brewing brewery company co inc llc ltd records record shop store cafe restaurant grill kitchen taproom room rooms house nightclub night social radio fm".split(" "));
// The place's name as it is matched: no part in brackets, nothing after " - " or " | ", no leading "the".
export function siteNameKey(name) {
  const first = String(name || "").replace(/\([^)]*\)/g, " ").split(/\s[-|·–—]\s|\s@\s/)[0];
  return placeKey(first).replace(/^the /, "");
}
export function siteQueries(row) {
  const name = cleanText(String(row?.name || "").replace(/["“”]/g, " "), 100), town = cleanText(row?.locality, 60);
  if (siteNameKey(name).replace(/ /g, "").length < 4 || !town) return [];
  const quoted = `"${name}"`, country = cleanText(row?.country, 60);
  const street = streetOf(row?.address) ? cleanText(String(row?.address || "").split(",")[0].replace(/["“”]/g, " "), 80) : "";
  const list = [
    [quoted, town, SITE_WORD[row?.kind]],
    street ? [quoted, `"${street}"`] : [quoted, town, country],
    [quoted, town, "official website"],
    [quoted, town, SITE_HINT[row?.kind]],
    [name, town, "contact"],
    [name, town],
    [quoted, country],
    [quoted, town, "home page"]
  ].map(parts => parts.filter(Boolean).join(" ").replace(/\s+/g, " ").trim());
  return [...new Set(list)].slice(0, SITE_SEARCHES);
}
// The street on a saved address, as a page would write it: "123 main" from "123 Main St, …", "pujades 12" from
// "Carrer de Pujades 12, …". "" when there is none.
export function streetOf(address) {
  const first = placeKey(String(address || "").split(",")[0]);
  const lead = first.match(/^(\d{1,5}[a-z]?) ([a-z]{3,})/);
  if (lead) return `${lead[1]} ${lead[2]}`;
  const tail = first.match(/([a-z]{3,}) (\d{1,5}[a-z]?)$/);
  return tail ? `${tail[1]} ${tail[2]}` : "";
}
// The postcode on a saved address, as a phrase a page would carry: five digits, a UK or Canadian code, a Japanese
// "123 4567"; a four-digit code only with the town beside it (four digits alone could be a year). "" when there is none.
export function postcodeOf(address, town = "") {
  const parts = String(address || "").split(",").slice(1).map(placeKey).join(" ");
  const uk = parts.match(/\b([a-z]{1,2}\d[a-z\d]? \d[a-z]{2})\b/), ca = parts.match(/\b([a-z]\d[a-z] \d[a-z]\d)\b/), jp = parts.match(/\b(\d{3} \d{4})\b/);
  const five = [...parts.matchAll(/\b(\d{5})\b/g)].at(-1);
  if (uk) return uk[1];
  if (ca) return ca[1];
  if (jp) return jp[1];
  if (five) return five[1];
  const four = parts.match(/\b(\d{4})\b/), place = placeKey(town);
  return four && place ? `${four[1]} ${place}` : "";
}
// Is a place a map found by name (not by the row's own place id) the row's place? The same name, as siteNameKey reads
// it (or one name holding the other, when it is at least 6 letters), and the map's address carries the row's street,
// postcode or town.
export function mapMatches(row, place) {
  const a = siteNameKey(row?.name), b = siteNameKey(place?.name);
  if (a.replace(/ /g, "").length < 4 || !b) return false;
  const same = a === b || (a.length >= 6 && ` ${b} `.includes(` ${a} `)) || (b.length >= 6 && ` ${a} `.includes(` ${b} `));
  if (!same) return false;
  const address = ` ${placeKey(place?.address)} `, has = phrase => Boolean(phrase) && address.includes(` ${phrase} `);
  return has(streetOf(row?.address)) || has(postcodeOf(row?.address, row?.locality)) || has(placeKey(row?.locality));
}
const metaContent = (html, pattern) => (String(html || "").match(pattern) || [])[1] || "";
// Is this home page the place's own site? All three must hold: the page shows the place's name (the whole name, or
// its distinctive words with the street or postcode beside them); it shows where the place is (its street or
// postcode, or its town when the domain carries the name); and it says it is the place's own site (the domain, or
// the page's title or site name, carries the name). A parked or hijacked page never is.
export function confirmSite({ row, host, html }) {
  const raw = decodeEntities(plainText(html));
  if (PARKED.test(raw) && raw.length < 6000) return { ok: false, why: "parked" };
  if ((raw.match(HIJACKED) || []).length >= 3) return { ok: false, why: "hijacked" };
  const name = siteNameKey(row?.name), compact = name.replace(/ /g, "");
  if (compact.length < 4) return { ok: false, why: "short-name" };
  const text = ` ${placeKey(raw)} `, has = phrase => Boolean(phrase) && text.includes(` ${phrase} `);
  const street = has(streetOf(row?.address)), postcode = has(postcodeOf(row?.address, row?.locality)), town = has(placeKey(row?.locality));
  // The name's distinctive words (no bar, club, live…); none when they are only the town's name.
  const townLabel = placeKey(row?.locality).replace(/ /g, "");
  let core = name.split(" ").filter(word => !GENERIC.has(word)).join(" ");
  if (core.replace(/ /g, "") === townLabel) core = "";
  const coreCompact = core.replace(/ /g, "");
  // The domain carries the name when it starts or ends with it, or is the name's own beginning (never just the town's).
  const label = siteName(host).replace(/-/g, "");
  const domainNamed = (label.startsWith(compact) || label.endsWith(compact)) || (coreCompact.length >= 5 && (label.startsWith(coreCompact) || label.endsWith(coreCompact))) || (label.length >= 5 && label !== townLabel && compact.startsWith(label));
  const titles = [metaContent(html, /<title[^>]*>([\s\S]{0,300}?)<\/title>/i), metaContent(html, /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']{1,200})/i), metaContent(html, /<meta[^>]+content=["']([^"']{1,200})["'][^>]+property=["']og:site_name["']/i)];
  const titled = titles.some(value => ` ${placeKey(decodeEntities(value))} `.includes(` ${name} `));
  const named = has(name) || (coreCompact.length >= 5 && has(core) && (street || postcode));
  const placed = street || postcode || (town && domainNamed);
  const own = domainNamed || titled;
  const why = !named ? "no-name" : !placed ? "no-place" : !own ? "not-own" : "";
  return { ok: !why, why, signals: { name: has(name) ? "full" : named ? "core" : "", street, postcode, town, domainNamed, titled } };
}

// The run's budget: per-run caps, the day's caps (shared across runs) and the spend estimate. Every call takes from it
// first; a refused take ends the run cleanly.
export function createBudget({ runCaps = RUN_CAPS, dayCaps = DAY_CAPS, dayUsed = {}, endMs, clock = Date.now } = {}) {
  // Every capped kind starts at 0, so a cap the run takes from (the verify pass, the link pointers) is really kept.
  const used = Object.fromEntries([...new Set(["brave", "fetches", "haiku", "sonnet", "stations", ...Object.keys(runCaps)])].filter(kind => kind !== "ms").map(kind => [kind, 0]));
  const runUsd = () => Object.entries(used).reduce((sum, [kind, n]) => sum + (COST[kind] || 0) * n, 0);
  return {
    used, runUsd,
    timeUp: () => clock() >= endMs,
    // How many more of a kind the run may take now: its run cap, the day's searches and the day's US$.
    room(kind) {
      if (clock() >= endMs) return 0;
      let left = Number(runCaps[kind] ?? 0) - (used[kind] || 0);
      if (kind === "brave" || kind === "places") left = Math.min(left, Number(dayCaps[kind] ?? Infinity) - Number(dayUsed[kind] || 0) - (used[kind] || 0));
      if (COST[kind]) left = Math.min(left, Math.floor((dayCaps.usd - Number(dayUsed.usd || 0) - runUsd()) / COST[kind] + 1e-9));
      return Math.max(0, left);
    },
    take(kind) {
      if (clock() >= endMs) return false;
      if ((used[kind] || 0) + 1 > Number(runCaps[kind] ?? 0)) return false;
      if ((kind === "brave" || kind === "places") && Number(dayUsed[kind] || 0) + (used[kind] || 0) + 1 > Number(dayCaps[kind] ?? Infinity)) return false;
      if (Number(dayUsed.usd || 0) + runUsd() + (COST[kind] || 0) > dayCaps.usd) return false;
      used[kind] = (used[kind] || 0) + 1;
      return true;
    }
  };
}

// How many of the run's searches each lane gets (largest remainder, so they always add up to the total).
export function lanePlan(total = RUN_CAPS.brave) {
  const raw = LANES.map(lane => ({ lane: lane.lane, exact: lane.share * total }));
  const plan = Object.fromEntries(raw.map(item => [item.lane, Math.floor(item.exact + 1e-9)]));
  let left = total - Object.values(plan).reduce((a, b) => a + b, 0);
  for (const item of [...raw].sort((a, b) => ((b.exact + 1e-9) % 1) - ((a.exact + 1e-9) % 1))) { if (left <= 0) break; plan[item.lane] += 1; left -= 1; }
  return plan;
}

const isItaly = city => /^(?:italy|italia|it)$/i.test(String(city?.country || "").trim());
// The cities in the order a run takes them: Berlin and Paris first, then the brain's own order, never an Italian city
// in first place.
export function cityOrder(brain) {
  const cities = (Array.isArray(brain?.cities) ? brain.cities : []).filter(city => city && typeof city.name === "string" && city.name.trim());
  const first = FIRST_CITIES.map(name => cities.find(city => city.name === name)).filter(Boolean);
  const rest = cities.filter(city => !FIRST_CITIES.includes(city.name));
  if (!first.length && rest.length && isItaly(rest[0])) { const at = rest.findIndex(city => !isItaly(city)); if (at > 0) rest.unshift(...rest.splice(at, 1)); }
  return [...first, ...rest];
}
// The searches for one lane: each city in order, each of the brain's query templates for that lane. Each search
// carries its template (the key of its lesson in his memory, Part 3c) and `step`, how far past the lane's cursor it
// is. With `rests` (Part 3c), a search whose lesson rests, or whose city rests for this lane, is passed over: the
// next one in the list takes its place, and the cursor moves past both.
export function laneQueries(brain, lane, count, { rests = null } = {}) {
  // A template with {genre} is only for a task that names genres (taskQueries).
  const templates = Array.isArray(brain?.lanes?.[lane]?.queries) ? brain.lanes[lane].queries.filter(t => typeof t === "string" && t.includes("{city}") && !t.includes("{genre}")) : [];
  const start = Math.max(0, Number(brain?.lanes?.[lane]?.cursor || 0));
  const all = [];
  for (const city of cityOrder(brain)) for (const template of templates) all.push({ lane, query: template.replaceAll("{city}", city.name).replaceAll("{country}", city.country || "").replace(/\s+/g, " ").trim(), city: city.name, country: city.country || "", template });
  if (!all.length) return [];
  const out = [];
  for (let i = 0; i < all.length && out.length < count; i += 1) {
    const item = all[(start + i) % all.length];
    if (typeof rests === "function" && rests(item)) continue;
    out.push({ ...item, step: i + 1 });
  }
  return out;
}
// All lanes' searches, taken in turn (club, outlet, radio, record shop, crew, club…), so a run that stops early still
// touched every lane.
export function runQueries(brain, total = RUN_CAPS.brave, { rests = null } = {}) {
  const plan = lanePlan(total), lists = LANES.map(lane => laneQueries(brain, lane.lane, plan[lane.lane], { rests }));
  const out = [];
  for (let round = 0; out.length < total && lists.some(list => list.length > round); round += 1) for (const list of lists) if (list[round]) out.push(list[round]);
  return out.slice(0, total);
}
// The radio lane's station-directory lookups: each country of the brain's cities, in city order (Berlin and Paris
// first), each of the lane's station tags. A lookup is by country, never by city, so it carries no city: the town is
// whatever the station's own site says. The directory only points to a homepage; everything saved comes from that site.
// Germany, Austria, Switzerland and Liechtenstein are left out of the lookups: nothing found there could be written to
// before the lawyer's OK, and the Brave searches still cover those cities.
const STATION_TAG = /^[a-z0-9][a-z0-9 &'-]{1,39}$/i;
export function stationQueries(brain, count = RUN_CAPS.stations) {
  const radio = brain?.lanes?.radio || {};
  const tags = (Array.isArray(radio.stationTags) ? radio.stationTags : []).map(tag => String(tag || "").trim()).filter(tag => STATION_TAG.test(tag));
  const countries = [];
  for (const city of cityOrder(brain)) {
    const code = String(city.cc || "").trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(code) || DACH_COUNTRY.test(code) || countries.some(item => item.code === code)) continue;
    countries.push({ code, country: String(city.country || "").trim() });
  }
  const all = [];
  for (const { code, country } of countries) for (const tag of tags) all.push({ lane: "radio", source: "stations", tag, countrycode: code, city: "", country });
  if (!all.length) return [];
  const start = Math.max(0, Number(radio.stationCursor || 0)), out = [];
  for (let i = 0; i < Math.min(count, all.length); i += 1) out.push(all[(start + i) % all.length]);
  return out;
}
// The whole run's plan: the searches in lane turns, with one station lookup after each radio search (any left over
// go at the end), so the lookups never crowd out the other lanes.
export function runPlan(brain, { braveTotal = RUN_CAPS.brave, stationTotal = RUN_CAPS.stations, rests = null } = {}) {
  const lookups = stationQueries(brain, stationTotal), out = [];
  for (const item of runQueries(brain, braveTotal, { rests })) {
    out.push(item);
    if (item.lane === "radio" && lookups.length) out.push(lookups.shift());
  }
  return [...out, ...lookups];
}

// The owner's tasks (Admin → Sigmund). The store keeps them in one record, oldest first; only the open ones run.
// A kind on the Admin card → its lane (crews are saved as promoters, so "promoter" searches the crew lane).
export const KIND_LANE = Object.freeze(Object.fromEntries(LANES.map(lane => [lane.kind, lane.lane])));
// A task with genres: the brain's {genre} templates for a lane, then these words (the genre first), 3 a place in all.
export const GENRE_TEMPLATES = Object.freeze({
  club: ["{genre} club {city}", "{genre} club night {city}", "{genre} party {city}"],
  outlet: ["{genre} music magazine {city}", "{genre} music blog {city}", "{genre} zine {city}"],
  radio: ["{genre} radio {city}", "{genre} radio show {city}", "community radio {genre} {city}"],
  record_shop: ["{genre} record shop {city}", "{genre} vinyl store {city}", "{genre} records {city}"],
  crew: ["{genre} collective {city}", "{genre} promoter {city}", "{genre} party crew {city}"]
});
// A place a task names in Germany, Austria, Switzerland or Liechtenstein (a country or a large town): what is found
// for it is saved with its address held, as a lane search for Berlin is.
export const DACH_PLACE = new RegExp(`(?:^|[^\\p{L}])(?:germany|deutschland|austria|österreich|oesterreich|switzerland|schweiz|suisse|svizzera|liechtenstein|berlin|hamburg|munich|münchen|muenchen|cologne|köln|koeln|frankfurt|leipzig|dresden|stuttgart|düsseldorf|duesseldorf|hanover|hannover|bremen|nuremberg|nürnberg|vienna|wien|graz|linz|salzburg|innsbruck|zurich|zürich|zuerich|geneva|genève|geneve|basel|bern|lausanne|lucerne|luzern|vaduz)(?![\\p{L}])`, "iu");
export const placeKey = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
// A directory row is in a task's places when its town, its country or one of its regions is one of them.
export function matchesPlace(row, places) {
  const wanted = new Set((places || []).map(placeKey).filter(Boolean));
  if (!wanted.size) return true;
  return [row?.locality, row?.country, ...[].concat(row?.regions || []).flatMap(value => String(value).split(/\s*[·,]\s*/))].some(value => wanted.has(placeKey(value)));
}
// A find task's searches, in a fixed order the task's progress counts through: each template round, each place, each
// lane, each genre, so a task stopped early has touched every place and kind once. A place the brain knows takes its
// country; a task with no places goes everywhere, in the brain's city order. At most the searches its cost was
// priced at (taskCost), never more than TASK_LIMITS.searches.
export function taskQueries(brain, card) {
  const cities = cityOrder(brain);
  const lanes = LANES.filter(lane => card.kinds.includes(lane.kind)).map(lane => lane.lane); // the lanes' own order
  const genres = card.genres.length ? card.genres : [""];
  const places = (card.places.length ? card.places : cities.map(city => city.name)).map(place => {
    const known = cities.find(city => placeKey(city.name) === placeKey(place));
    const where = known ? known.name : place, country = known ? String(known.country || "") : "";
    return { where, city: known ? known.name : "", country, held: DACH_HOLD && (DACH_PLACE.test(where) || isDachPlace("", country)) };
  });
  const templates = (lane, genre) => {
    const own = (Array.isArray(brain?.lanes?.[lane]?.queries) ? brain.lanes[lane].queries : []).filter(t => typeof t === "string" && t.includes("{city}"));
    // With a genre: the brain's {genre} templates first, then the genre words, up to SEARCHES_PER_PLACE.
    const withGenre = own.filter(t => t.includes("{genre}"));
    const list = genre ? [...withGenre, ...(GENRE_TEMPLATES[lane] || []).filter(t => !withGenre.includes(t))] : own.filter(t => !t.includes("{genre}"));
    return list.slice(0, SEARCHES_PER_PLACE);
  };
  const cap = Math.min(TASK_LIMITS.searches, taskCost(card).searches), out = [];
  for (let round = 0; round < SEARCHES_PER_PLACE && out.length < cap; round += 1) {
    for (const place of places) for (const lane of lanes) for (const genre of genres) {
      const template = templates(lane, genre)[round];
      if (!template || out.length >= cap) continue;
      const query = template.replaceAll("{city}", place.where).replaceAll("{country}", place.country).replaceAll("{genre}", genre).replace(/\s+/g, " ").trim();
      out.push({ lane, query, city: place.city, country: place.country, where: place.where, held: place.held });
    }
  }
  return out;
}
// The open tasks a run takes, oldest first, each with a card the finder can run. A task whose card now breaks one of
// the rules (sigmund-tasks.mjs askRule) is stopped, not run.
export function openTasks(list) {
  return (Array.isArray(list) ? list : [])
    .filter(task => task && /^[a-f0-9]{12}$/.test(String(task.id || "")) && OPEN_STATUSES.includes(task.status) && task.status !== "paused")
    .map((task, index) => ({ task, index }))
    .sort((a, b) => String(a.task.at || "").localeCompare(String(b.task.at || "")) || a.index - b.index)
    .map(({ task }) => {
      const card = normalizeCard(task.card || {});
      return { id: task.id, card, base: countsOf(task.counts), progress: { query: Math.max(0, Math.floor(Number(task.progress?.query) || 0)), from: String(task.progress?.from || "") }, emptyRuns: Math.max(0, Number(task.emptyRuns) || 0), rule: askRule([...card.places, ...card.genres].join(" ")) };
    });
}
export const TASK_COUNTS = Object.freeze(["searched", "read", "kept", "verified", "held", "skipped"]);
// What a task's number counts: places kept, rows checked, or, for a site task, places searched for (each costs
// SITE_SEARCHES searches, whether a site turns up or not; a site task's "searched" count is places, not searches).
export const taskProgress = (card, counts) => (card?.job === "site" ? Number(counts?.searched) : Number(counts?.kept)) || 0;
const countsOf = counts => Object.fromEntries(TASK_COUNTS.map(name => [name, Math.max(0, Math.floor(Number(counts?.[name]) || 0))]));
// One task after a run: its counts, where it goes on from, and its status. Done when it has kept the number asked (a
// site task: searched for that many places); used up when there is nothing left to search or check, or when it made
// no progress in EMPTY_RUNS_LIMIT runs in a row.
// A task the run never reached stays as it was.
export function taskAfterRun(task, run) {
  const counts = countsOf(task.counts), tally = countsOf(run.tally);
  for (const name of TASK_COUNTS) counts[name] += tally[name];
  const card = normalizeCard(task.card || {});
  let emptyRuns = Math.max(0, Number(task.emptyRuns) || 0), status = task.status;
  if (run.rule) status = "stopped";
  else if (run.turn) {
    emptyRuns = taskProgress(card, tally) > 0 ? 0 : emptyRuns + 1;
    status = taskProgress(card, counts) >= card.count ? "done" : run.exhausted || emptyRuns >= EMPTY_RUNS_LIMIT ? "used_up" : "running";
  }
  return { ...task, counts, progress: { query: run.progress.query, from: run.progress.from }, emptyRuns, status };
}
// The run's results laid over the tasks as they are now (the owner may have paused or cancelled one meanwhile: his
// status stays, the counts and the place to go on from are still kept). Nothing else in the record changes.
export function mergeTaskUpdates(tasks, updates, at) {
  return (Array.isArray(tasks) ? tasks : []).map(task => {
    const run = (updates || []).find(update => update.id === task?.id);
    if (!run || (!run.turn && !run.rule)) return task;
    const after = taskAfterRun(task, run);
    if (!OPEN_STATUSES.includes(task.status) || task.status === "paused") after.status = task.status;
    return { ...after, updatedAt: at };
  });
}

// One run of the finder. Everything it touches is passed in:
//   search.search(query, count) → [{ url, title, snippet }]     fetchPage(url) → { ok, url, body } (robots.txt and SSRF guard inside)
//   judge({ model, lane, kind, host, city, country, text, dateChecked }) → { code, sure, kind, name, city, country, genres, contactUrl }
//   (addresses are read by the core itself: readAddresses, contactPages, deskContactReader)
//   mx(domain) → "ok" | "none" | "err"                            suppressed() → Set of suppressed addresses
//   stations (optional): search({ tag, countrycode, limit }) → [{ url }], station homepages from a public station directory
//   maps (optional): google.lookup(row) → { name, address, website, status, country, byId } | null, and
//     osm.lookup(row) → { places: [{ name, website }] } | null: the site pass's map leads (sigmund-maps.mjs)
//   store: enabled(), brain(), dayUsage(), addDayUsage(), seen(host), markSeen(host, code, recheckAfter, { kind, via }), exists(host),
//          saveRow(row) → true when new, bump(kind, verified), saveContact(key, contact), saveCursor(lane, n), writeRun(id, report)
//          and, for the owner's tasks (optional): tasks() → { version, tasks }, taskRows(limit, { from, kinds, places, unchecked })
//          → { rows, next }, saveTasks(apply) → true when kept, saveLastRun(summary), saveBrandRun(summary)
//          and, for places saved with no website (optional): siteRows(limit) → { rows, next }, taskSiteRows(limit, { from,
//          kinds, places }) → { rows, next }, saveSite(key, fields, was) → true when written, markSiteTried(key, fields, was),
//          saveSiteFrom(key)
//   connectors (optional): { off: [names switched off], unread: true when the switches couldn't be read }
//   inbox (optional): ({ dryRun, endMs }) → the inbox step's counts (sigmund-inbox.mjs createInboxStep); run first, once
//     the switches are read, and only while the `inbox` connector is on
//   watch (optional): ({ dryRun, endMs }) → the watch step's counts (sigmund-watch.mjs createWatchStep); run after the
//     inbox, only while the `watch` and `web` connectors are on, on its own few minutes, before the brain is read
//   webMentions (optional): ({ search, take, dryRun, endMs }) → the day's web search for mentions (sigmund-watch.mjs
//     createWebMentionStep); run once the run's budget is made, from that budget, only while the `watch`, `web` and
//     `web-search` connectors are on and there is a search key
//   brandWatch (optional): ({ take, dryRun, endMs }) → the day's lookalike-address check (sigmund-brand.mjs
//     createBrandStep); run after the web search, from the run's fetch budget, only while `brand-watch` and `web` are on
//     A run that really looked (anything but NOT_DUE) also keeps its counts apart (saveBrandRun), so the later runs
//     of the night, which find it not due, never hide the day's check from Admin.
// Returns the run log: counts only, never an address or page text.
export function createSigmundFinder({ search, stations = null, maps = null, fetchPage, judge, mx, suppressed, store, connectors = {}, inbox = null, watch = null, webMentions = null, brandWatch = null, gigs = null, clock = Date.now, dryRun = true, log = () => {} }) {
  // The owner's connector switches (finder.md Part 8; sigmund-connectors.mjs): `off` names the ones switched off, and
  // `unread` says they couldn't be read. A service that is off is never called: search and stations need the judge too
  // (what they find is judged), and the map leads each have their own switch. Off `web`, or switches unread: no run.
  const off = new Set(Array.isArray(connectors?.off) ? connectors.off.map(String) : []);
  const canJudge = !off.has("judge");
  if (off.has("web-search") || !canJudge) search = null;
  if (off.has("radio-browser") || !canJudge) stations = null;
  maps = { google: off.has("google-places") ? null : maps?.google || null, osm: off.has("openstreetmap") ? null : maps?.osm || null };
  if (off.has("inbox")) inbox = null;
  if (off.has("watch") || off.has("web")) watch = null;
  if (off.has("watch") || off.has("web") || off.has("web-search")) webMentions = null;
  if (off.has("brand-watch") || off.has("web")) brandWatch = null;
  if (off.has("web") || off.has("web-search") || !canJudge) gigs = null;
  async function run({ stopByMs } = {}) {
    const startMs = clock(), at = new Date(startMs).toISOString();
    const endMs = Math.min(startMs + RUN_CAPS.ms - RUN_MARGIN_MS, Number.isFinite(stopByMs) ? stopByMs : Infinity);
    const report = { at, dryRun: Boolean(dryRun), stopped: "", connectorsOff: [...off].sort(), searches: 0, stations: 0, fetches: 0, haiku: 0, sonnet: 0, usd: 0, codes: {}, saved: {}, verified: {}, dach: {}, held: {}, contacts: {}, flagged: 0, skipped: { platform: 0, seen: 0, exists: 0, sameName: 0, unread: 0 }, links: { found: 0, read: 0, saved: 0, held: 0 },
      verify: { rows: 0, fetches: 0, verdicts: {}, verified: {}, flagged: 0, skipped: { platform: 0, dach: 0, unread: 0, mxError: 0, taken: 0 } },
      lists: { listed: 0, read: 0, judged: 0, fetches: 0, verdicts: {}, added: {}, flagged: 0, skipped: { bad: 0, platform: 0, dach: 0, seen: 0, known: 0, unread: 0, parked: 0, unfit: 0, unjudged: 0, mxError: 0, taken: 0 } },
      noDate: { looked: 0, byLink: { passed: 0, ok: 0 }, byYear: { passed: 0, ok: 0 } }, // the second look: how many went on to the judge each way, and how many the judge said OK to
      site: { rows: 0, listing: 0, searches: 0, read: 0, found: 0, none: 0, ambiguous: 0, duplicate: 0, closed: 0, unread: 0, held: 0, noTown: 0, taken: 0, maps: { google: 0, osm: 0, mismatch: 0, leads: 0, confirmed: 0 } },
      lessons: { searchesResting: 0, citiesResting: 0, searchesKept: 0, searchesNowResting: 0, citiesNowResting: 0, sitesResting: 0, sitesNoted: 0, ownerSaid: 0 }, tasks: [], inbox: null, watch: null, web: null, brand: null, gigs: null }; // site.rows: places handled
    const bump = (group, key) => { report[group][key] = (report[group][key] || 0) + 1; };
    const total = group => Object.values(group || {}).reduce((sum, n) => sum + (Number(n) || 0), 0);
    const finish = async stopped => {
      report.stopped = stopped;
      await store.writeRun(`${RUN_PREFIX}${at}`, report).catch(error => log("Run log not kept", error?.name || "Error"));
      // The last run, in counts, for Admin → Sigmund (sigmund-tasks.mjs reads it). A switched-off finder leaves the last
      // real run on show.
      const brandCounts = report.brand ? { stopped: report.brand.stopped, lookups: report.brand.lookups || 0, answered: report.brand.answered || 0, hosts: report.brand.hosts || 0, finds: report.brand.finds || 0, newFinds: report.brand.newFinds || 0 } : null;
      if (stopped !== "OFF" && typeof store.saveLastRun === "function") {
        const box = report.inbox, watched = report.watch;
        await store.saveLastRun({ at, dryRun: report.dryRun, searches: report.searches, saved: total(report.saved), verified: total(report.verified) + total(report.verify.verified), found: report.codes.OK || 0, held: total(report.held), usd: report.usd, stopped, tasks: report.tasks.length,
          ...(box ? { inbox: { stopped: box.stopped, read: box.read || 0, suppressed: box.suppressed || 0, flagged: box.flagged || 0, answers: box.answers || {}, places: box.places || [] } } : {}),
          ...(watched ? { watch: { stopped: watched.stopped, listed: watched.listed || 0, picked: watched.picked || 0, read: watched.read || 0, blocked: watched.blocked || 0, down: watched.down || 0, moved: watched.moved || 0, behind: watched.behind || 0, mentions: watched.mentions || 0, newMentions: watched.newMentions || 0, pickups: watched.pickups || 0, readThisWeek: watched.readThisWeek || 0, changed: watched.changed || 0, newChanges: watched.newChanges || 0 } } : {}),
          ...(report.web ? { web: { stopped: report.web.stopped, searches: report.web.searches || 0, pages: report.web.pages || 0, newMentions: report.web.newMentions || 0, sites: report.web.sites || 0 } } : {}),
          ...(report.gigs ? { gigs: { stopped: report.gigs.stopped, searches: report.gigs.searches || 0, found: report.gigs.found || 0, gone: report.gigs.gone || 0, open: report.gigs.open || 0 } } : {}),
          ...(brandCounts ? { brand: brandCounts } : {}) })
          .catch(error => log("Last run not kept", error?.name || "Error"));
      }
      // The day's lookalike check, kept apart from the last run: it runs once a day (2 a.m. Pacific), and the 3, 4 and
      // 5 a.m. runs find it NOT_DUE, which on its own would hide the morning's check from Admin (owner's morning view).
      // Only a run that really looked keeps it; counts only.
      if (stopped !== "OFF" && brandCounts && brandCounts.stopped && brandCounts.stopped !== "NOT_DUE" && typeof store.saveBrandRun === "function") {
        await store.saveBrandRun({ at, dryRun: report.dryRun, ...brandCounts }).catch(error => log("Brand run not kept", error?.name || "Error"));
      }
      // The night (sigmund-night.mjs): each run inside the 2-6 a.m. window adds its counts to the night's record on
      // ops#sigmund, a switched-off run too, so Admin and the morning report can say which step didn't run.
      if (nightOf(startMs) && typeof store.saveNight === "function") {
        await store.saveNight(nightRun(report)).catch(error => log("Night not kept", error?.name || "Error"));
      }
      return report;
    };
    if (!(await store.enabled().catch(() => false))) return finish("OFF");
    if (connectors?.unread) return finish("CONNECTORS_UNREAD");
    // The inbox first (finder.md Part 8): the replies to DanzStak's sends, read-only, on its own switch and its own
    // minute. It doesn't need the web, the brain or the day's ledger, and a failure there never stops the rest.
    if (off.has("inbox")) report.inbox = { stopped: "CONNECTOR_OFF:inbox" };
    else if (typeof inbox === "function") {
      report.inbox = await inbox({ dryRun: Boolean(dryRun), endMs }).catch(error => { log("Inbox step failed", error?.name || "Error"); return { stopped: "INBOX_ERROR" }; });
    }
    if (off.has("web")) return finish("CONNECTOR_OFF:web");
    // The watch (finder.md Part 13): the sites DanzStak touched, re-read a share a run so each is read within a week, on
    // its own switch and its own few minutes. Like the inbox, a failure there never stops the hunt.
    if (off.has("watch")) report.watch = { stopped: "CONNECTOR_OFF:watch" };
    else if (typeof watch === "function") {
      report.watch = await watch({ dryRun: Boolean(dryRun), endMs }).catch(error => { log("Watch step failed", error?.name || "Error"); return { stopped: "WATCH_ERROR" }; });
    }
    const brain = await store.brain().catch(() => null);
    if (!brain || !brain.lanes || !Array.isArray(brain.cities) || !brain.cities.length) return finish("NO_BRAIN");
    const dayUsed = await store.dayUsage().catch(() => null);
    if (!dayUsed) return finish("NO_LEDGER");
    const budget = createBudget({ dayUsed, endMs, clock, runCaps: { ...RUN_CAPS, lists: LIST_CAPS.sites, listFetches: LIST_CAPS.fetches, listJudge: LIST_CAPS.judged, brave: RUN_CAPS.brave + (typeof gigs === "function" ? GIG_SEARCHES : 0), places: MAP_CAPS.places, osm: MAP_CAPS.osm }, dayCaps: { ...DAY_CAPS, places: MAP_CAPS.placesDay } });
    const supp = suppressed ? await suppressed().catch(() => null) : new Set();
    if (!supp) return finish("NO_SUPPRESSION_LIST");
    // No search key (14 Dec 2026: the key was missing and every search came back empty, which counted searches never
    // made, moved the lanes' cursors past them and taught each search that it finds nothing). Without one he makes no web
    // search at all: the station directory, map leads, the link crawl and the verify pass still run, and the run says
    // NO_SEARCH_KEY instead of DONE.
    const canSearch = Boolean(search && typeof search.search === "function");
    // The day's web search for mentions on sites DanzStak never touched (finder.md Part 13 point 4): its searches and
    // page reads come out of this run's budget, so the run's and the day's caps hold. Like the watch, a failure there
    // never stops the hunt.
    if (typeof webMentions === "function" && canSearch) {
      report.web = await webMentions({ search, take: kind => budget.take(kind), dryRun: Boolean(dryRun), endMs }).catch(error => { log("Web mention step failed", error?.name || "Error"); return { stopped: "WEB_ERROR" }; });
      report.searches += Number(report.web.searches) || 0;
      report.fetches += Number(report.web.pages) || 0;
    }
    // The day's lookalike-address check (Part 13 point 5, SIGMUND-BRAND): crt.sh's public certificate logs, its lookups
    // from this run's fetch budget. A failure there never stops the hunt.
    if (typeof brandWatch === "function") {
      report.brand = await brandWatch({ take: kind => budget.take(kind), dryRun: Boolean(dryRun), endMs }).catch(error => { log("Brand check failed", error?.name || "Error"); return { stopped: "BRAND_ERROR" }; });
      report.fetches += Number(report.brand.lookups) || 0;
    }
    // The night's open calls for bands (sigmund-gigs.mjs; owner 24 Dec 2026), with its own GIG_SEARCHES searches on top of the
    // hunt's, so clubs and outlets keep theirs. The day's caps still hold. A failure there never stops the hunt.
    if (typeof gigs === "function" && canSearch) {
      report.gigs = await gigs({ search, brain, take: kind => budget.take(kind), dryRun: Boolean(dryRun), endMs }).catch(error => { log("Open calls step failed", error?.name || "Error"); return { stopped: "GIGS_ERROR" }; });
      report.searches += Number(report.gigs.searches) || 0;
      report.fetches += Number(report.gigs.pages) || 0;
      report.haiku += Number(report.gigs.asked) || 0;
    }
    const gigSearches = Number(report.gigs?.searches) || 0;
    const visited = new Set(), lanesDone = {}, checkedKeys = new Set();
    let stationsDone = 0;
    const recheck = code => new Date(clock() + (RECHECK_DAYS[code] || 30) * DAY_MS).toISOString();
    // The owner's open tasks, oldest first. Each keeps its own tally for this run; the store adds it to the task at the end.
    const listedTasks = typeof store.tasks === "function" ? await store.tasks().catch(() => null) : null;
    const tasks = openTasks(listedTasks?.tasks).map(task => ({ ...task, tally: Object.fromEntries(TASK_COUNTS.map(name => [name, 0])), turn: false, exhausted: false }));
    const full = task => taskProgress(task.card, task.base) + taskProgress(task.card, task.tally) >= task.card.count;
    const tally = (task, name, n = 1) => { if (task) task.tally[name] += n; };
    // The desk contact: the same reader for a new place and for a row already in the directory (see deskContactReader).
    const deskContact = deskContactReader({ fetchPage, mx, suppressed: supp, take: () => budget.take("fetches") });
    // The second look at a home page with no date, counted by the way it got through (secondLook).
    const lookTwice = async (page, host, take, onFetch) => {
      report.noDate.looked += 1;
      const second = await secondLook({ page, host, nowMs: clock(), fetchPage, take, onFetch });
      if (second.way) report.noDate[second.way].passed += 1;
      return second;
    };
    // A place's home page. When the bare name can't be reached (no address, down), its www name is tried once; a site
    // that refuses us (401, 403, 429, 503) or whose robots.txt says no is left alone.
    const readHome = async (host, onFetch, fetchKind = "fetches") => {
      let page = await fetchPage(`https://${host}/`).catch(() => null);
      const unread = !page || page.ok === false || !page.body;
      if (unread && page?.reason !== "refused" && page?.reason !== "robots" && !host.startsWith("www.") && host === baseDomain(host) && budget.take(fetchKind)) {
        onFetch();
        const www = await fetchPage(`https://www.${host}/`).catch(() => null);
        if (www && www.ok !== false && www.body) page = www;
      }
      return page;
    };
    // One pointer (a search result, a station homepage, or a link from a place judged OK): skip what is a platform,
    // already known or seen lately; read the place's own home page; judge it; check its desk; save it. A link (`from`)
    // names no lane, so the judge says which kind of place it is. Returns "" to go on, "LINKS" when the links cap is
    // used up, or why the run stops ("CAP" or "TIME"). For a task's search, `where` is the place it names (a hint for
    // the judge, never saved as a town), `held` holds the address when that place is in Germany, Austria, Switzerland or
    // Liechtenstein, and `task` is the task whose counts it adds to.
    const pointers = [];
    const namedThisRun = new Set(); // the places judged OK this run, by name and town (place-key.mjs)
    let fresh = 0; // places new to him this run, for the search lessons (Part 3c)
    const consider = async ({ host, lane, city = "", country = "", from = "", where = "", held = false, task = null, station = false }) => {
      if (!host || visited.has(host)) return "";
      // How the place was found, for his memory's ledger (place#<host> / now): a link from another place's site, a
      // station directory, an owner's task, or a search. Never a name or a page.
      const look = () => ({ kind: lane?.kind || "", via: from ? `link:${from}` : station ? "station" : task?.id ? `task:${task.id}` : "search" });
      visited.add(host);
      if (isPlatform(host) || (from && isLinkSkip(host))) { report.skipped.platform += 1; tally(task, "skipped"); return ""; }
      const seen = await store.seen(host);
      // Part 3c: his memory may say not to read it at all: the site refused us or its robots.txt said no (it rests 90
      // days), or the owner said it is closed or never to look again. Either way it is passed over like a place seen lately.
      if (seen && seen.read === false) { report.skipped.seen += 1; if (seen.why === "site-rests") report.lessons.sitesResting += 1; else if (seen.why === "never" || seen.why === "closed") report.lessons.ownerSaid += 1; tally(task, "skipped"); return ""; }
      if (seen && Date.parse(seen.recheckAfter || "") > clock()) { report.skipped.seen += 1; tally(task, "skipped"); return ""; }
      if (await store.exists(host)) { report.skipped.exists += 1; tally(task, "skipped"); if (!dryRun) await store.markSeen(host, "DUPLICATE", recheck("DUPLICATE"), look()); return ""; }
      fresh += 1; // a place new to him: what a search's lesson counts as found
      if (from && !budget.take("links")) return budget.timeUp() ? "TIME" : "LINKS";
      if (!budget.take("fetches")) return budget.timeUp() ? "TIME" : "CAP";
      report.fetches += 1;
      tally(task, "read");
      if (from) report.links.read += 1;
      const page = await readHome(host, () => { report.fetches += 1; });
      if (!page || page.ok === false || !page.body || !sameSite(hostOf(page.url) || host, host)) {
        report.skipped.unread += 1; tally(task, "skipped");
        // Part 3c: a site that refused us (401, 403, 429, 503) or whose robots.txt said no rests 90 days in his memory; one
        // that could not be reached is only counted. A redirect to another site or a private address teaches nothing.
        const outcome = SITE_LESSON[page?.reason] || "";
        if (outcome && !dryRun && typeof store.siteAnswered === "function" && await store.siteAnswered(host, outcome).catch(() => null)) report.lessons.sitesNoted += 1;
        return "";
      }
      let code = preJudge({ host, html: page.body, nowMs: clock() }), facts = null, way = "";
      if (code === "NO_DATE" && SECOND_LOOK_KINDS.includes(lane?.kind)) ({ code, way } = await lookTwice(page, host, () => budget.take("fetches"), () => { report.fetches += 1; tally(task, "read"); }));
      if (!code) {
        if (!budget.take("haiku")) return budget.timeUp() ? "TIME" : "CAP";
        report.haiku += 1;
        const ask = model => judge({ model, lane: lane ? lane.lane : LINK_LANE, kind: lane ? lane.kind : "", host, city: city || where, country, text: plainText(page.body).slice(0, 12000), ...(way ? { dateChecked: true } : {}) });
        facts = await ask("haiku").catch(() => null);
        if (facts && facts.sure === false && budget.take("sonnet")) { report.sonnet += 1; facts = await ask("sonnet").catch(() => facts); }
        code = JUDGE_CODES.includes(facts?.code) ? facts.code : "OFF_TOPIC";
        if (!lane && code === "OK") { lane = LANES.find(entry => entry.lane === facts?.kind) || null; if (!lane) code = "OFF_TOPIC"; }
        if (code === "OK" && facts?.sure === false) code = "NO_INTAKE";
        if (code === "OK" && !cleanName(facts?.name)) code = "BAD_NAME";
        if (way && code === "OK") report.noDate[way].ok += 1;
      }
      // The same place under another website (an old domain, a social page, a second site): the directory already
      // has a place of this kind with this name in this town, or this run judged one OK. It is not added again; the
      // tight database would only count it as listed twice. A short name or no town proves nothing (place-key.mjs).
      if (code === "OK") {
        const key = samePlaceKey(lane.kind, cleanName(facts.name), cleanText(facts.city || (from ? "" : city), 80));
        if (key && (namedThisRun.has(key) || await store.knownPlace?.(key))) { code = "DUPLICATE"; report.skipped.sameName += 1; }
        else if (key) namedThisRun.add(key);
      }
      bump("codes", code);
      // A place judged OK goes in his memory once its contact is checked, with the verdict (below); anything else now.
      if (!dryRun && code !== "OK") await store.markSeen(host, code, recheck(code), look());
      if (code === "PERSON") { report.flagged += 1; tally(task, "held"); }
      if (code !== "OK") { if (code !== "PERSON") tally(task, "skipped"); return ""; }
      // A place judged OK points to its scene; its links are read after the searches. One hop only: a place found
      // through a link adds no links of its own. The linking page's town is a hint for the judge and for the
      // Germany/Austria hold, never a fact saved on the linked place. A link found for a task counts for that task.
      if (!from) {
        for (const linked of outboundLinks(page.body, page.url || `https://${host}/`, host)) {
          if (!visited.has(linked) && !pointers.some(pointer => pointer.host === linked)) pointers.push({ host: linked, from: host, city: cleanText(facts?.city || city, 80), country: cleanText(facts?.country || country, 60), held, task });
        }
      }
      const blocked = held || coldEmailBlocked(host, country, facts?.country);
      let contact = { verdict: "dach-held" };
      if (!blocked) contact = await deskContact({ page, host, kind: lane.kind, extraUrl: facts?.contactUrl, onFetch: () => { report.fetches += 1; tally(task, "read"); } });
      bump("contacts", contact.verdict);
      if (contact.verdict === "maybe-person") report.flagged += 1;
      const checkedAt = new Date(clock()).toISOString();
      if (!dryRun) await store.markSeen(host, code, recheck(code), { ...look(), contactVerdict: contact.verdict, contactCheckedAt: checkedAt, readOn: contact.verdict === "verified" ? contact.foundOn : page.url || "" });
      // The night shift (SIGMUND-NIGHT-SHIFT; owner 17 Dec: "night stalk and then verify the results then put the results
      // in the dbase"): only a verified find goes into the directory. Verified means the place's own site, read today,
      // is the place (judged OK, open, not a listing, not a duplicate) and its desk address passed the four-part test.
      // Anything else stays a candidate in his own memory, with its verdict, and is looked at again after its recheck;
      // it is never in the directory, so it is never mailed. Germany, Austria, Switzerland and Liechtenstein stay out.
      const dachRow = blocked && contact.verdict === "dach-held" && DACH_ROW_KINDS.includes(lane.kind);
      if (contact.verdict !== "verified" && !dachRow) {
        bump("held", contact.verdict);
        if (from) report.links.held += 1;
        tally(task, "held");
        return "";
      }
      // The row: the place's own facts, its source page and the contact verdict. Never an address or a person's name.
      // Every row says who added it; an outlet starts as a candidate for The Signal's invitation (signal-outlets.mjs).
      const row = {
        venueKey: `${lane.kind}:${host}`, kind: lane.kind, name: cleanName(facts.name), website: `https://${host}/`, sourceUrl: page.url || `https://${host}/`,
        sourceName: "Sigmund, from the place's own website", locality: cleanText(facts.city || (from ? "" : city), 80), country: cleanText(facts.country || (from ? "" : country), 60),
        categories: Array.isArray(facts.genres) ? facts.genres.map(genre => cleanText(genre, 30)).filter(Boolean).slice(0, 8).join(" · ") : "",
        contactVerdict: contact.verdict, contactCheckedAt: checkedAt, contactCheckedBy: "sigmund-finder", firstFoundBy: "sigmund-finder", firstFoundAt: checkedAt, addedBy: ADDED_BY,
        ...(dachRow ? { siteReadAt: checkedAt } : { verifiedAt: checkedAt, contactFoundOn: contact.foundOn }),
        ...(lane.kind === "outlet" ? { outletStatus: "candidate" } : {}),
        ...(from ? { firstFoundVia: `link:${from}` } : {}),
        ...(task ? { foundForTask: task.id } : {})
      };
      if (!dryRun) {
        const isNew = await store.saveRow(row);
        if (!isNew) { tally(task, "skipped"); return ""; }
        if (!dachRow) await store.saveContact(row.venueKey, { kind: lane.kind, to: contact.to, foundOn: contact.foundOn, checkedAt });
        await store.bump(lane.kind, !dachRow);
      }
      bump("saved", lane.kind);
      if (from) report.links.saved += 1;
      tally(task, "kept");
      // A DACH club is in the directory with no address: counted as saved and as "dach", never as verified.
      if (dachRow) { bump("dach", lane.kind); return ""; }
      bump("verified", lane.kind);
      tally(task, "verified");
      return "";
    };
    // One site from the night's list (LIST_CAPS): returns "stop" when the list's caps or the time are used up, else "".
    const listDesk = deskContactReader({ fetchPage, mx, suppressed: supp, take: () => budget.take("listFetches") });
    const checkListed = async (entry, listName) => {
      const L = report.lists;
      const kind = VERIFY_KINDS.includes(entry?.kind) ? entry.kind : "";
      const host = hostOf(entry?.host ? `https://${entry.host}/` : entry?.website);
      const name = cleanName(entry?.name);
      if (!kind || !host || !name || !ROW_KEY.test(`${kind}:${host}`)) { L.skipped.bad += 1; return ""; }
      if (notOwnSite(host)) { L.skipped.platform += 1; return ""; }
      if (coldEmailBlocked(host, entry.country, entry.countryCode, entry.region)) { L.skipped.dach += 1; return ""; }
      const seen = await store.seen(host);
      if (seen && (seen.read === false || Date.parse(seen.recheckAfter || "") > clock())) { L.skipped.seen += 1; return ""; }
      if (await store.exists(host)) { L.skipped.known += 1; return ""; }
      if (LIST_JUDGED.includes(kind) && !canJudge) { L.skipped.unjudged += 1; return ""; }
      if (LIST_JUDGED.includes(kind) && budget.room("listJudge") < 1) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
      if (!budget.take("lists")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
      if (!budget.take("listFetches")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
      L.read += 1; L.fetches += 1;
      const look = extra => ({ kind, via: "list", ...extra });
      const page = await readHome(host, () => { L.fetches += 1; }, "listFetches");
      if (!page || page.ok === false || !page.body || !sameSite(hostOf(page.url) || host, host)) {
        L.skipped.unread += 1;
        const outcome = SITE_LESSON[page?.reason] || "";
        if (outcome && !dryRun && typeof store.siteAnswered === "function") await store.siteAnswered(host, outcome).catch(() => null);
        return "";
      }
      let early = preJudge({ host, html: page.body, nowMs: clock() }), way = "";
      if (early === "NO_DATE" && SECOND_LOOK_KINDS.includes(kind)) ({ code: early, way } = await lookTwice(page, host, () => budget.take("listFetches"), () => { L.fetches += 1; }));
      if (LIST_JUDGED.includes(kind) && early && early !== "PARKED" && early !== "HIJACKED") { L.skipped.unfit += 1; if (!dryRun) await store.markSeen(host, early, recheck(early), look()); return ""; }
      if (early === "PARKED" || early === "HIJACKED") { L.skipped.parked += 1; if (!dryRun) await store.markSeen(host, early, recheck(early), look()); return ""; }
      if (LIST_JUDGED.includes(kind)) {
        if (!budget.take("listJudge")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
        L.judged += 1;
        const lane = LANES.find(item => item.kind === kind);
        const facts = await judge({ model: "haiku", lane: lane.lane, kind, host, city: "", country: cleanText(entry.country, 60), text: plainText(page.body).slice(0, 12000), ...(way ? { dateChecked: true } : {}) }).catch(() => null);
        if (!facts) { L.skipped.unjudged += 1; return ""; } // no answer: not saved, not remembered, read again next time round
        if (coldEmailBlocked(host, facts.country)) { L.skipped.dach += 1; return ""; } // the site says Germany, Austria or Switzerland
        let code = JUDGE_CODES.includes(facts.code) ? facts.code : "OFF_TOPIC";
        if (code === "OK" && facts.sure === false) code = "NO_INTAKE";
        if (way && code === "OK") report.noDate[way].ok += 1;
        const same = code === "OK" ? samePlaceKey(kind, name, cleanText(facts.city, 80)) : "";
        if (same && (namedThisRun.has(same) || await store.knownPlace?.(same))) code = "DUPLICATE";
        if (code !== "OK") { L.skipped.unfit += 1; if (code === "PERSON") { L.flagged += 1; report.flagged += 1; } if (!dryRun) await store.markSeen(host, code, recheck(code), look()); return ""; }
        if (same) namedThisRun.add(same);
      }
      const contact = await listDesk({ page, host, kind, onFetch: () => { L.fetches += 1; } });
      if (contact.verdict === "held") { L.skipped.mxError += 1; return ""; }
      L.verdicts[contact.verdict] = (L.verdicts[contact.verdict] || 0) + 1;
      if (contact.verdict === "maybe-person") { L.flagged += 1; report.flagged += 1; }
      const checkedAt = new Date(clock()).toISOString();
      if (contact.verdict !== "verified") {
        if (!dryRun) await store.markSeen(host, "NO_INTAKE", recheck("NO_INTAKE"), look({ contactVerdict: contact.verdict, contactCheckedAt: checkedAt, readOn: page.url || "" }));
        return "";
      }
      const topics = cleanText(entry.topics, 60);
      const row = {
        venueKey: `${kind}:${host}`, kind, name, website: `https://${host}/`, sourceUrl: cleanText(entry.sourceUrl, 300) || page.url || `https://${host}/`,
        sourceName: `${cleanText(entry.source || listName, 120)}, as a pointer; checked on the place's own website`,
        regions: cleanText(entry.region, 120), country: cleanText(entry.country, 60), countryCode: /^[A-Z]{2}$/.test(String(entry.countryCode || "")) ? entry.countryCode : "",
        ...(topics ? { topics } : {}), ...(kind === "outlet" ? { outletStatus: "candidate", ...(cleanText(entry.outletKind, 30) ? { outletKind: cleanText(entry.outletKind, 30) } : {}) } : {}),
        contactVerdict: "verified", contactCheckedAt: checkedAt, contactCheckedBy: LIST_BY, contactFoundOn: contact.foundOn, verifiedAt: checkedAt,
        firstFoundBy: LIST_BY, firstFoundAt: checkedAt, firstFoundVia: `list:${cleanText(listName, 60)}`, addedBy: ADDED_BY
      };
      if (!dryRun) {
        if (!(await store.saveRow(row))) { L.skipped.taken += 1; return ""; }
        await store.saveContact(row.venueKey, { kind, to: contact.to, foundOn: contact.foundOn, checkedAt });
        await store.bump(kind, true);
        await store.markSeen(host, "OK", recheck("OK"), look({ contactVerdict: "verified", contactCheckedAt: checkedAt, readOn: contact.foundOn }));
      }
      L.added[kind] = (L.added[kind] || 0) + 1;
      bump("saved", kind); bump("verified", kind);
      return "";
    };
    // One directory row for the verify pass (a check task's or the regular one): read on its own site with the same
    // four-part test, a verdict written only where there is none. Returns "stop" when a cap or the time is used up
    // (`stopped` says which), else "" once the row is handled.
    let stopped = "DONE";
    const verifyRow = async (entry, task = null) => {
      const kind = VERIFY_KINDS.includes(entry?.kind) ? entry.kind : "";
      const key = String(entry?.venueKey || "");
      const host = hostOf(entry?.website);
      if (!budget.take("verify")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
      checkedKeys.add(key);
      if (!kind || !ROW_KEY.test(key) || !host || isPlatform(host)) { report.verify.skipped.platform += 1; tally(task, "skipped"); return ""; }
      // Germany, Austria, Switzerland and Liechtenstein: nothing is read until the lawyer says yes; the row stays unchecked.
      if (coldEmailBlocked(host, entry.country, ...[].concat(entry.regions || []).flatMap(value => String(value).split(/\s*[·,]\s*/)))) { report.verify.skipped.dach += 1; tally(task, "held"); return ""; }
      if (!budget.take("fetches")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
      report.verify.fetches += 1;
      tally(task, "read");
      const page = await readHome(host, () => { report.verify.fetches += 1; tally(task, "read"); });
      // An unreadable site (down, 403/429, a redirect to another site) gets no verdict; a later pass reads it again.
      if (!page || page.ok === false || !page.body || !sameSite(hostOf(page.url) || host, host)) { report.verify.skipped.unread += 1; tally(task, "skipped"); return ""; }
      const contact = await deskContact({ page, host, kind, onFetch: () => { report.verify.fetches += 1; tally(task, "read"); } });
      // The MX lookup failed (not "no MX"): that says nothing about the place, so no verdict; a later pass asks again.
      if (contact.verdict === "held") { report.verify.skipped.mxError += 1; tally(task, "skipped"); return ""; }
      const checkedAt = new Date(clock()).toISOString();
      const verified = contact.verdict === "verified";
      report.verify.rows += 1;
      if (!dryRun) {
        const fields = { contactVerdict: contact.verdict, contactCheckedAt: checkedAt, contactCheckedBy: VERIFIER_BY, ...(verified ? { contactFoundOn: contact.foundOn } : {}) };
        if (!(await store.saveVerdict(key, fields))) { report.verify.skipped.taken += 1; tally(task, "skipped"); return ""; }
        if (verified) {
          await store.saveContact(key, { kind, to: contact.to, foundOn: contact.foundOn, checkedAt });
          await store.bumpVerified(kind);
        }
      }
      report.verify.verdicts[contact.verdict] = (report.verify.verdicts[contact.verdict] || 0) + 1;
      if (verified) report.verify.verified[kind] = (report.verify.verified[kind] || 0) + 1;
      if (contact.verdict === "maybe-person") { report.flagged += 1; report.verify.flagged += 1; tally(task, "held"); }
      tally(task, "kept");
      if (verified) tally(task, "verified");
      return "";
    };
    // The rows a check, links or site task reads this run, from where it stopped last time. Each row handled moves its
    // place on; a task whose rows run out before it is full is used up.
    const taskRowsFor = async (task, limit, mode, each) => {
      const lister = mode === "site" ? store.taskSiteRows : store.taskRows;
      if (typeof lister !== "function" || limit <= 0) return;
      const where = { from: task.progress.from, kinds: task.card.kinds, places: task.card.places };
      const listed = await (mode === "site" ? store.taskSiteRows(limit, where) : store.taskRows(limit, { ...where, unchecked: mode === "check" })).catch(() => null);
      if (!listed) return;
      task.turn = true;
      const rows = Array.isArray(listed.rows) ? listed.rows.slice(0, limit) : [];
      let lastKey = "", early = Array.isArray(listed.rows) && listed.rows.length > rows.length;
      for (const entry of rows) {
        if ((await each(entry)) === "stop") { early = true; break; }
        lastKey = String(entry?.venueKey || "");
        if (full(task)) { early = true; break; }
      }
      if (early) { if (lastKey) task.progress.from = lastKey; }
      else { task.progress.from = String(listed.next || ""); task.exhausted = !listed.next; }
    };
    // Part 4c: one place saved with no website. SITE_SEARCHES searches for its own site, all of them (it starts only
    // when there is room for all), then up to SITE_CANDIDATES home pages, taken from the searches in turn, read and
    // matched (confirmSite), no model call. Exactly one matching site, not already another row's, is written (website
    // fields only, only where the row still has none) and the row is checked at once by the verify pass. No site, two
    // sites, or another row's site: the row is marked as tried and searched again after SITE_RETRY_DAYS. A search that
    // failed or pages that couldn't be read leave the row as it was. Germany, Austria, Switzerland and Liechtenstein:
    // not searched until the lawyer says yes. `room` is the searches left in the share this place comes from. Returns
    // "stop" when there is no room for a whole place, or a cap or the time is used up.
    const siteKeys = new Set();
    const siteRow = async (entry, task = null, onSearch = () => {}, room = Infinity) => {
      const key = String(entry?.venueKey || "");
      // A row whose only "website" is a social or listing page: that page is kept as websiteListing when its own site is
      // found, and the write takes place only while the row still shows that same page. A row with an own site is not
      // this pass's.
      const was = String(entry?.website || "").trim();
      if (!ROW_KEY.test(key) || siteKeys.has(key) || !VERIFY_KINDS.includes(entry?.kind) || (was && !notOwnSite(hostOf(was)))) { tally(task, "skipped"); return ""; }
      const regions = [].concat(entry.regions || []).flatMap(value => String(value).split(/\s*[·,]\s*/));
      const held = DACH_HOLD && (isDachPlace("", entry.country, ...regions) || DACH_PLACE.test(String(entry.locality || "")));
      const queries = held || !canSearch ? [] : siteQueries(entry);
      if (!held && queries.length && Math.min(room, budget.room("brave")) < queries.length) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
      siteKeys.add(key);
      report.site.rows += 1;
      if (was) report.site.listing += 1;
      if (held) { report.site.held += 1; tally(task, "held"); return ""; }
      if (!queries.length) { report.site.noTown += 1; tally(task, "skipped"); return ""; }
      // The map leads first: one Google call and one OpenStreetMap call, each while its caps allow.
      const leads = [];
      if (maps?.google && budget.take("places")) {
        report.site.maps.google += 1;
        const place = await maps.google.lookup(entry).catch(() => null);
        if (place && (place.byId || mapMatches(entry, place))) {
          if (coldEmailBlocked("", place.country)) { report.site.held += 1; tally(task, "held"); return ""; }
          if (place.status === "CLOSED_PERMANENTLY") {
            report.site.closed += 1;
            if (!dryRun) await store.markSiteTried(key, { siteCheckedAt: new Date(clock()).toISOString(), siteResult: "closed" }, was);
            tally(task, "skipped");
            return "";
          }
          if (hostOf(place.website)) leads.push({ host: hostOf(place.website), via: MAP_VIA.google });
        } else if (place) report.site.maps.mismatch += 1;
      }
      if (maps?.osm && Number.isFinite(Number(entry.lat)) && Number.isFinite(Number(entry.lon)) && entry.lat !== "" && budget.take("osm")) {
        report.site.maps.osm += 1;
        const found = await maps.osm.lookup(entry).catch(() => null);
        // Within its few hundred metres, the same name is the place.
        for (const place of found?.places || []) if (siteNameKey(place?.name) === siteNameKey(entry.name) && hostOf(place?.website)) leads.push({ host: hostOf(place.website), via: MAP_VIA.osm });
      }
      report.site.maps.leads += leads.length;
      tally(task, "searched");
      const lists = [];
      let failed = 0;
      for (const query of queries) {
        if (!budget.take("brave")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
        onSearch();
        report.searches += 1; report.site.searches += 1;
        const results = await search.search(query, 10).catch(() => null);
        if (Array.isArray(results)) lists.push(results.slice(0, 10)); else failed += 1;
      }
      if (!lists.length && !leads.length) { report.site.unread += 1; tally(task, "skipped"); return ""; }
      // The candidates: the map leads, then each search's first result, then each one's second, and so on, so a site
      // only a later query turns up is still read.
      const candidates = [];
      const offer = (host, via) => {
        if (!host || candidates.length >= SITE_CANDIDATES || isPlatform(host) || isLinkSkip(host) || isListing(host) || candidates.some(seen => sameSite(seen.host, host) || siteName(seen.host) === siteName(host))) return;
        candidates.push({ host, via });
      };
      for (const lead of leads) offer(lead.host, lead.via);
      for (let rank = 0; rank < 10 && candidates.length < SITE_CANDIDATES; rank += 1) for (const list of lists) offer(hostOf(list[rank]?.url), MAP_VIA.search);
      const confirmed = [];
      let readable = 0;
      for (const { host, via } of candidates) {
        if (!budget.take("fetches")) { if (budget.timeUp()) { stopped = "TIME"; return "stop"; } break; }
        report.fetches += 1; report.site.read += 1; tally(task, "read");
        const page = await readHome(host, () => { report.fetches += 1; report.site.read += 1; tally(task, "read"); });
        if (!page || page.ok === false || !page.body) continue;
        const landed = hostOf(page.url) || host;
        // A home page that moved to another site (not the same name under another ending) is that other site's.
        if ((!sameSite(landed, host) && siteName(landed) !== siteName(host)) || isPlatform(landed) || isListing(landed)) continue;
        readable += 1;
        if (!confirmSite({ row: entry, host: landed, html: page.body }).ok) continue;
        if (!confirmed.some(item => sameSite(item.host, landed))) confirmed.push({ host: landed, url: page.url || `https://${landed}/`, via, known: (await store.exists(landed)) || (landed !== host && (await store.exists(host))) });
      }
      // Nothing found while a search failed or no page could be read: not "none", the place is tried again later.
      const result = confirmed.length > 1 ? "ambiguous" : confirmed.length ? (confirmed[0].known ? "duplicate" : "found") : failed || (candidates.length && !readable) ? "" : "none";
      if (!result) { report.site.unread += 1; tally(task, "skipped"); return ""; }
      report.site[result] += 1;
      const at = new Date(clock()).toISOString();
      if (result !== "found") {
        if (!dryRun) await store.markSiteTried(key, { siteCheckedAt: at, siteResult: result }, was);
        tally(task, "skipped");
        return "";
      }
      const website = `https://${confirmed[0].host}/`;
      if (!dryRun && !(await store.saveSite(key, { website, websiteFoundOn: confirmed[0].url, websiteFoundAt: at, websiteFoundBy: SITE_BY, websiteFoundVia: confirmed[0].via, siteCheckedAt: at, siteResult: "found", ...(was ? { websiteListing: was } : {}) }, was))) {
        report.site.found -= 1; report.site.taken += 1; tally(task, "skipped");
        return "";
      }
      if (confirmed[0].via !== MAP_VIA.search) report.site.maps.confirmed += 1;
      tally(task, "kept");
      // Checked at once, with the same four-part test as any row. For a site task its reads, verified and held count;
      // its kept count is the sites found. A used-up verify cap leaves the row for a later pass, and the search goes on.
      const sub = task ? { tally: Object.fromEntries(TASK_COUNTS.map(name => [name, 0])) } : null;
      await verifyRow({ ...entry, website }, sub);
      if (task) for (const name of ["read", "verified", "held"]) task.tally[name] += sub.tally[name];
      return stopped === "TIME" ? "stop" : "";
    };
    try {
      // 1. The owner's find and site tasks: up to TASK_RUN.searches of the run's searches, oldest task first, each from
      //    where it stopped last time. A task stops taking searches once it has kept the number asked (a site task: once
      //    it has searched for that many places).
      let taskSearches = TASK_RUN.searches;
      for (const task of tasks) {
        if (task.rule || !["find", "site"].includes(task.card.job) || taskSearches <= 0 || stopped !== "DONE") continue;
        if (task.card.job === "site") {
          // Rows for twice the places the searches left can take, since a held place or one with no town takes none.
          const places = Math.min(task.card.count - taskProgress(task.card, task.base) - taskProgress(task.card, task.tally), Math.floor(taskSearches / SITE_SEARCHES));
          await taskRowsFor(task, places * 2, "site", entry => siteRow(entry, task, () => { taskSearches -= 1; }, taskSearches));
          continue;
        }
        const list = taskQueries(brain, task.card);
        let next = Math.min(task.progress.query, list.length);
        // Nothing (left) to search for this card: the task is used up.
        if (next >= list.length) { task.turn = true; task.exhausted = true; continue; }
        while (canSearch && taskSearches > 0 && next < list.length && !full(task)) {
          if (!budget.take("brave")) { stopped = budget.timeUp() ? "TIME" : "CAP"; break; }
          const item = list[next];
          next += 1; taskSearches -= 1; report.searches += 1; task.turn = true; tally(task, "searched");
          const lane = LANES.find(entry => entry.lane === item.lane);
          const results = await search.search(item.query, 10).catch(() => []);
          for (const result of (Array.isArray(results) ? results : []).slice(0, 10)) {
            const stop = await consider({ host: hostOf(result?.url), lane, city: item.city, country: item.country, where: item.where, held: item.held, task });
            if (stop) { stopped = stop; break; }
            if (full(task)) break;
          }
          if (stopped !== "DONE") break;
        }
        task.progress.query = next;
        task.exhausted = next >= list.length;
      }
      // 2. The owner's check tasks: the verify pass on rows that match the task's kinds and places, up to TASK_RUN.verify
      //    rows of the run's verify cap.
      let taskChecks = TASK_RUN.verify;
      for (const task of tasks) {
        if (task.rule || task.card.job !== "check" || taskChecks <= 0 || stopped === "TIME") continue;
        await taskRowsFor(task, Math.min(taskChecks, task.card.count - task.base.kept - task.tally.kept), "check", async entry => {
          if (taskChecks <= 0) return "stop";
          taskChecks -= 1;
          return verifyRow(entry, task);
        });
      }
      // 3. The owner's links tasks: the home pages of up to TASK_RUN.links places already in the directory that match
      //    the task's kinds and places; the places they link to are read first among the run's link pointers.
      let taskLinks = TASK_RUN.links;
      const taskPointers = [];
      for (const task of tasks) {
        if (task.rule || task.card.job !== "links" || taskLinks <= 0 || stopped === "TIME" || !canJudge) continue;
        await taskRowsFor(task, taskLinks, "links", async entry => {
          const host = hostOf(entry?.website);
          if (!host || isPlatform(host)) { tally(task, "skipped"); return ""; }
          if (taskLinks <= 0) return "stop";
          if (!budget.take("fetches")) { if (budget.timeUp()) stopped = "TIME"; return "stop"; }
          taskLinks -= 1; report.fetches += 1; tally(task, "read");
          visited.add(host);
          const page = await readHome(host, () => { report.fetches += 1; tally(task, "read"); });
          if (!page || page.ok === false || !page.body || !sameSite(hostOf(page.url) || host, host)) { tally(task, "skipped"); return ""; }
          const held = coldEmailBlocked(host, entry.country, ...[].concat(entry.regions || []).flatMap(value => String(value).split(/\s*[·,]\s*/)));
          for (const linked of outboundLinks(page.body, page.url || `https://${host}/`, host)) {
            if (!visited.has(linked) && !taskPointers.some(pointer => pointer.host === linked)) taskPointers.push({ host: linked, from: host, city: cleanText(entry.locality, 80), country: cleanText(entry.country, 60), held, task });
          }
          return "";
        });
      }
      pointers.unshift(...taskPointers);
      // 3b. The regular site pass (Part 4c): up to SITE_RUN searches for the own sites of places saved with none, from
      //     where the last pass stopped. A place a site task took this run is passed over.
      if (stopped === "DONE" && typeof store.siteRows === "function") {
        let siteSearches = SITE_RUN;
        const listed = await store.siteRows(SITE_RUN * 2).catch(() => null);
        const rows = Array.isArray(listed?.rows) ? listed.rows.slice(0, SITE_RUN * 2) : [];
        let lastKey = "", early = Array.isArray(listed?.rows) && listed.rows.length > rows.length;
        for (const entry of rows) {
          const key = String(entry?.venueKey || "");
          if (!siteKeys.has(key) && (await siteRow(entry, null, () => { siteSearches -= 1; }, siteSearches)) === "stop") { early = true; break; }
          lastKey = key;
        }
        if (listed && !dryRun && (!early || lastKey)) await store.saveSiteFrom(early ? lastKey : String(listed.next || "")).catch(() => {});
      }
      // 4. The regular lanes, with the searches the tasks left. Part 3c: his memory's lessons are read once; a search
      //    that found nothing new 3 times in a row rests 60 days, and so does a city once every search of its lane rests.
      //    Each search run here teaches its lesson; a dry run reads the lessons and writes none.
      const lessons = typeof store.lessons === "function" ? await store.lessons().catch(() => null) : null;
      const searchLessons = lessons?.searches || {}, cityLessons = lessons?.cities || {};
      const rests = item => {
        if (restsNow(cityLessons[cityLessonKey(item.lane, item.city)], clock())) { report.lessons.citiesResting += 1; return true; }
        if (restsNow(searchLessons[searchLessonKey(item.lane, item.city, item.template)], clock())) { report.lessons.searchesResting += 1; return true; }
        return false;
      };
      const plan = stopped === "DONE" ? runPlan(brain, { braveTotal: canSearch ? Math.max(0, RUN_CAPS.brave + gigSearches - budget.used.brave) : 0, stationTotal: stations?.search ? RUN_CAPS.stations : 0, rests: lessons ? rests : null }) : [];
      const usedCities = new Map();
      outer: for (const item of plan) {
        const lane = LANES.find(entry => entry.lane === item.lane);
        let results;
        if (item.source === "stations") {
          // A directory lookup spends its own small cap, never a Brave search.
          if (!budget.take("stations")) { if (budget.timeUp()) { stopped = "TIME"; break; } continue; }
          report.stations += 1;
          stationsDone += 1;
          results = await stations.search({ tag: item.tag, countrycode: item.countrycode, limit: STATION_RESULTS }).catch(() => []);
        } else {
          if (!budget.take("brave")) { stopped = budget.timeUp() ? "TIME" : "CAP"; break; }
          report.searches += 1;
          // The cursor moves past this search and any resting ones passed over before it.
          lanesDone[lane.lane] = Math.max(lanesDone[lane.lane] || 0, Number(item.step) || (lanesDone[lane.lane] || 0) + 1);
          results = await search.search(item.query, 10).catch(() => null);
        }
        const freshBefore = fresh, keptBefore = total(report.saved);
        let stop = "";
        for (const result of (Array.isArray(results) ? results : []).slice(0, item.source === "stations" ? STATION_RESULTS : 10)) {
          stop = await consider({ host: hostOf(result?.url), lane, city: item.city, country: item.country, station: item.source === "stations" });
          if (stop) break;
        }
        // The search's lesson: the places new to him it pointed to (found) and the ones saved (kept). A search that failed,
        // or that the run stopped in before it pointed to anything new, teaches nothing.
        const found = fresh - freshBefore, kept = total(report.saved) - keptBefore;
        if (item.source !== "stations" && item.template && Array.isArray(results) && (!stop || found) && !dryRun && typeof store.searchUsed === "function") {
          const lesson = await store.searchUsed({ lane: lane.lane, city: item.city, template: item.template, found, kept }).catch(() => null);
          if (lesson) {
            report.lessons.searchesKept += 1;
            searchLessons[searchLessonKey(lane.lane, item.city, item.template)] = lesson;
            if (restsNow(lesson, clock())) report.lessons.searchesNowResting += 1;
            const city = usedCities.get(cityLessonKey(lane.lane, item.city)) || { lane: lane.lane, city: item.city, searches: 0, found: 0 };
            city.searches += 1; city.found += found;
            usedCities.set(cityLessonKey(lane.lane, item.city), city);
          }
        }
        if (stop) { stopped = stop; break outer; }
      }
      // Each city searched this run: new places per search, and whether every search of its lane now rests (used up).
      if (!dryRun && typeof store.cityUsed === "function") {
        for (const use of usedCities.values()) {
          const templates = (Array.isArray(brain.lanes?.[use.lane]?.queries) ? brain.lanes[use.lane].queries : []).filter(t => typeof t === "string" && t.includes("{city}") && !t.includes("{genre}"));
          const usedUp = templates.length > 0 && templates.every(template => restsNow(searchLessons[searchLessonKey(use.lane, use.city, template)], clock()));
          const lesson = await store.cityUsed({ ...use, usedUp }).catch(() => null);
          if (lesson && usedUp) report.lessons.citiesNowResting += 1;
        }
      }
      // 5. Link pointers: the places that the places judged OK link to, one hop only (a links task's first). Each is read
      //    and judged on its own site like a search result; a pointer already known, seen or a platform costs nothing
      //    from the links cap.
      report.links.found = pointers.length;
      // Every pointer is judged, so with the judge off none is read.
      if (stopped !== "TIME" && canJudge) {
        for (const pointer of pointers) {
          // A link from a task's place counts for the task until it is full; after that it is an ordinary pointer.
          const stop = await consider({ ...pointer, task: pointer.task && !full(pointer.task) ? pointer.task : null, lane: null });
          if (stop === "LINKS") break;
          if (stop) { stopped = stop; break; }
        }
      }
      // 6. The verify pass: rows already in the directory that nobody has checked (no contactVerdict), oldest scan
      //    position first, with what is left of the verify cap. Each is read on its own site with the same four-part
      //    test. A verdict is written only where there is none (the store's write is conditional), so a verdict is never
      //    written over another one. A row a check task already took this run is passed over.
      if (stopped !== "TIME" && typeof store.unchecked === "function") {
        const room = Math.max(0, RUN_CAPS.verify - budget.used.verify);
        const listed = room ? await store.unchecked(room).catch(() => null) : null;
        const rows = Array.isArray(listed?.rows) ? listed.rows.slice(0, room) : [];
        // More rows than the cap (a store that ignored the limit) means the run stops early, after the last one handled.
        let lastKey = "", early = Array.isArray(listed?.rows) && listed.rows.length > rows.length;
        for (const entry of rows) {
          const key = String(entry?.venueKey || "");
          if (checkedKeys.has(key)) { lastKey = key; continue; }
          if ((await verifyRow(entry)) === "stop") { early = true; break; }
          lastKey = key;
        }
        // Where the next pass starts: after the last row handled, or the scan's own next position when all were handled.
        // A run stopped before its first row keeps the old position.
        if (listed && !dryRun && (!early || lastKey)) await store.saveVerifyFrom(early ? lastKey : String(listed.next || "")).catch(() => {});
      }
      // 7. The night list check: the next slice of the open list, a few sites at a time. Where the next run starts: after
      //    the last group fully handled, or the list's end (then it starts over; seen sites wait for their recheck).
      if (stopped !== "TIME" && typeof store.listEntries === "function") {
        const listed = await store.listEntries(LIST_CAPS.sites).catch(() => null);
        const entries = Array.isArray(listed?.entries) ? listed.entries.slice(0, LIST_CAPS.sites) : [];
        report.lists.listed = entries.length;
        let handled = 0, early = false;
        for (let i = 0; i < entries.length; i += LIST_PARALLEL) {
          const group = entries.slice(i, i + LIST_PARALLEL);
          const results = await Promise.all(group.map(entry => checkListed(entry, listed.name || "list")));
          if (results.includes("stop")) { early = true; break; }
          handled = i + group.length;
        }
        if (listed && entries.length && !dryRun && typeof store.saveListFrom === "function") {
          const from = Number(listed.from) || 0, end = from + handled;
          await store.saveListFrom(!early && end >= Number(listed.total || 0) ? 0 : end).catch(() => {});
        }
      }
    } catch (error) {
      stopped = "ERROR";
      log("Finder run stopped", error?.name || "Error");
    }
    // A run that did all it could still says what it went without: a connector switched off, else no search key.
    if (stopped === "DONE") stopped = !canJudge ? "CONNECTOR_OFF:judge" : off.has("web-search") ? "CONNECTOR_OFF:web-search" : !canSearch ? "NO_SEARCH_KEY" : "DONE";
    report.usd = Math.round(budget.runUsd() * 1000) / 1000;
    for (const [lane, n] of Object.entries(lanesDone)) if (!dryRun) await store.saveCursor(lane, Number(brain.lanes?.[lane]?.cursor || 0) + n).catch(() => {});
    if (stationsDone && !dryRun) await store.saveCursor(STATION_CURSOR, Number(brain.lanes?.radio?.stationCursor || 0) + stationsDone).catch(() => {});
    // Real calls were made even in a dry run, so the day's spend is always kept.
    await store.addDayUsage({ brave: budget.used.brave, usd: budget.runUsd(), places: budget.used.places || 0 }).catch(error => log("Day usage not kept", error?.name || "Error"));
    // The tasks: what each did this run (counts only) goes in the run log; a live run adds it to the task, and moves it on
    // to done, used up or stopped. A dry run leaves the tasks as they were.
    const updates = tasks.filter(task => task.turn || task.rule).map(task => ({ id: task.id, turn: task.turn, rule: task.rule, exhausted: task.exhausted, progress: task.progress, tally: task.tally }));
    for (const update of updates) {
      const before = listedTasks.tasks.find(task => task?.id === update.id);
      report.tasks.push({ id: update.id, job: normalizeCard(before?.card || {}).job, status: taskAfterRun(before, update).status, ...update.tally });
    }
    if (updates.length && !dryRun && typeof store.saveTasks === "function") {
      const kept = await store.saveTasks(list => mergeTaskUpdates(list, updates, new Date(clock()).toISOString())).catch(error => { log("Tasks not kept", error?.name || "Error"); return false; });
      if (!kept) log("Tasks not kept", "VersionClash");
    }
    return finish(stopped);
  }
  return { run };
}
const cleanText = (value, max) => String(value || "").replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
// HTML codes are decoded first, also when coded twice: "SHOCK-RECORDS &amp;amp; COFFEE" is "SHOCK-RECORDS & COFFEE".
const cleanName = value => { const name = cleanText(decodeHtml(value), 120); return name.length >= 2 && !/@|https?:|www\./i.test(name) ? name : ""; };
