// The Signal, part 1 (spec 53; owner 2026-12-09: "send out invites to the signal news agregator to the news editors").
// Outlet records for the owner's desk: the owner types an outlet's website, the server reads that site's own home page and
// its one contact or submit page (robots.txt kept, public addresses only, never another site, never a login), and fills
// the name, the submission page, the outlet's own role address and how it takes news. Nothing here sends anything.
// Outlets live in the club directory (spec 09) with kind "outlet", keyed by their site: one record per outlet.
import { lookup } from "node:dns/promises";
import { fetchPublicPage } from "./promoter-contact.mjs";
import { safePublicUrl } from "./link-preview.mjs";
import { robotsAllows, decodeHtml } from "./ai-epk.mjs";
import { storyLink } from "./sigmund-finder.mjs";

export const OUTLET_KINDS = Object.freeze(["magazine", "blog", "regional", "radio_station", "radio_show", "podcast", "news"]);
export const OUTLET_CHANNELS = Object.freeze(["email", "form_only", "paid_platform", "none"]);
export const OUTLET_STATUSES = Object.freeze(["candidate", "invited", "joined", "paused", "left", "closed?"]);
export const RECHECK_DAYS = 60;
export const OUTLET_LIST_LIMIT = 2000;
// Sites where acts pay to be heard: an outlet that sends people there takes news through it, never by email.
export const PAID_PLATFORMS = Object.freeze(["submithub.com", "groover.co", "musosoup.com", "playlistpush.com", "dailyplaylists.com", "haulix.com"]);

const text = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const bare = host => String(host || "").toLowerCase().replace(/^www\./, "");
const words = (value, max, each = 40) => (Array.isArray(value) ? value : String(value || "").split(/[,·\n]/)).map(item => text(item, each).toLowerCase()).filter(Boolean).filter((item, index, list) => list.indexOf(item) === index).slice(0, max);

// The outlet's site as a key: https only, its host without "www.".
export function outletHost(raw) {
  try {
    const value = String(raw || "").trim(), url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.port) return "";
    const host = bare(url.hostname);
    return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && host.length <= 200 ? host : "";
  } catch { return ""; }
}
export const outletKey = host => `outlet:${host}`;

// Role addresses an outlet publishes for news, best first. Never a person's own address from a staff page: only what the
// site puts up for submissions or contact. Addresses for jobs, ads, sales or privacy are never the news desk.
const NOT_NEWS = /^(?:jobs?|careers?|hr|recruit\w*|ads?|advertis\w*|adsales|sales|marketing|billing|accounts?|invoices?|subscri\w*|orders?|shop|store|support|help|privacy|gdpr|dpo|legal|abuse|webmaster|postmaster|noreply|no-reply|donotreply|unsubscribe)@/i;
const JUNK = /\.(?:png|jpe?g|gif|webp|svg)$|@(?:example|sentry|wixpress|domain|email|sentry-next)\./i;
const roleRank = email => /^(?:music|submissions?|submit|demos?|new-?music|promos?|reviews?|editor|editorial|editors|news|newsdesk|tips|press|features|radio|playlist)[._-]?\w*@/i.test(email) ? 0 : /^(?:info|contact|hello|hi|mail|office|redazione|redaction|redaccion|team)@/i.test(email) ? 1 : 2;
export function outletEmails(html) {
  const page = decodeHtml(String(html || "")).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ");
  const found = new Set();
  for (const match of page.matchAll(/mailto:([^"'?\s>]+)/gi)) { try { found.add(decodeURIComponent(match[1]).trim().toLowerCase()); } catch {} }
  const plain = page.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  for (const match of plain.matchAll(/[A-Z0-9._%+-]+(?:@|\s?\[at\]\s?|\s?\(at\)\s?)[A-Z0-9.-]+\.[A-Z]{2,}/gi)) found.add(match[0].replace(/\s?[[(]at[\])]\s?/i, "@").toLowerCase());
  return [...found].filter(email => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email) && email.length <= 254 && !JUNK.test(email) && !NOT_NEWS.test(email)).sort((a, b) => roleRank(a) - roleRank(b));
}

const LINK = /<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]{0,120}?)<\/a>/gi;
const SUBMIT_WORDS = /submi|send (?:us )?(?:your )?music|demos?\b|write for us|tips|news ?tip|press releases?|invia|proposte|envoyer|soumettre|propuestas|enví/;
const CONTACT_WORDS = /contact|kontakt|contatt|contacto|get in touch|about|chi siamo|à propos|sobre/;
// The one page worth a second read: a submit page first, else the contact page. Same site only, https only.
export function outletLinks(html, base) {
  let submit = "", contact = "", paid = "";
  const home = new URL(base);
  for (const match of String(html || "").matchAll(LINK)) {
    let url; try { url = new URL(decodeHtml(match[1]), base); } catch { continue; }
    if (PAID_PLATFORMS.some(host => bare(url.hostname) === host || bare(url.hostname).endsWith(`.${host}`))) { if (!paid && url.protocol === "https:") paid = url.href; continue; }
    if (url.protocol !== "https:" || bare(url.hostname) !== bare(home.hostname) || url.href === base) continue;
    // A news site's home page links its stories, and a headline's slug ("diplomatic-contacts", lrt.lt 17 Dec) once took
    // the contact page's place, so a story was saved as the submission link. A link that looks like a story counts only
    // when its own short words name the page: the finder's rule (storyLink, 14 Dec).
    const words = match[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    const label = (storyLink(url.pathname) ? (words.length <= 40 ? words : "") : `${url.pathname} ${words}`).toLowerCase();
    if (!submit && SUBMIT_WORDS.test(label)) submit = url.href;
    else if (!contact && CONTACT_WORDS.test(label)) contact = url.href;
  }
  return { submit, contact, paid };
}
export const hasForm = html => /<form\b[\s\S]*?(?:<textarea\b|type=["']?(?:email|file)\b)/i.test(String(html || ""));
export function outletName(html, host) {
  const page = String(html || "");
  const site = (page.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i) || page.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name/i) || [])[1];
  const title = (page.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const name = text(decodeHtml(site || String(title || "").split(/\s[|–—-]\s/)[0]), 120);
  return name || host;
}

// How the outlet takes news: its own news address first, then a paid platform it sends people to, then any address it
// publishes, then a form on its submit or contact page.
export function outletChannel({ emails = [], paid = "", form = false }) {
  if (emails.length && roleRank(emails[0]) === 0) return "email";
  if (paid) return "paid_platform";
  if (emails.length) return "email";
  return form ? "form_only" : "none";
}

// Reads the outlet's own site: the home page, then its one submit or contact page. A redirect to another site, a private
// address or a page robots.txt keeps closed is not read. Returns what was found, or { readable: false, reason }.
export function createOutletReader({ fetcher = fetch, resolver = lookup } = {}) {
  const robots = new Map();
  async function robotsText(origin) {
    if (robots.has(origin)) return robots.get(origin);
    let body = "";
    const safe = await safePublicUrl(`${origin}/robots.txt`, resolver);
    if (safe) {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 4000);
      try { const response = await fetcher(safe.href, { redirect: "manual", signal: controller.signal, headers: { accept: "text/plain", "user-agent": "DanzStakSignal/1.0 (+https://danzstak.com/signal)" } }); if (response.ok) body = (await response.text()).slice(0, 100000); }
      catch {} finally { clearTimeout(timer); }
    }
    robots.set(origin, body);
    return body;
  }
  async function page(url, host) {
    const safe = await safePublicUrl(url, resolver);
    if (!safe) return { reason: "not_public" };
    if (!robotsAllows(await robotsText(safe.origin), safe.pathname)) return { reason: "robots" };
    const got = await fetchPublicPage(safe.href, { fetcher, resolver });
    if (!got) return { reason: "unreachable" };
    if (bare(new URL(got.url).hostname) !== host) return { reason: "other_site" };
    return { url: got.url, html: got.html };
  }
  return async function readOutlet(website) {
    const host = outletHost(website);
    if (!host) return { readable: false, reason: "bad_address" };
    const home = await page(`https://${host}/`, host);
    if (!home.html) return { readable: false, reason: home.reason, host };
    const links = outletLinks(home.html, home.url);
    let emails = outletEmails(home.html), form = false, paid = links.paid, sourceUrl = home.url, pages = [home.html];
    const second = links.submit || links.contact;
    if (second) {
      const next = await page(second, host);
      if (next.html) {
        pages.push(next.html);
        emails = [...new Set([...outletEmails(next.html), ...emails])].sort((a, b) => roleRank(a) - roleRank(b));
        form = hasForm(next.html);
        paid ||= outletLinks(next.html, next.url).paid;
        sourceUrl = next.url;
      }
    }
    return {
      readable: true, host, name: outletName(home.html, host), website: `https://${host}/`,
      submissionUrl: links.submit || (form ? second : "") || paid || "",
      contactEmail: emails[0] || "", channel: outletChannel({ emails, paid, form }), sourceUrl,
      ...siteSignals(pages)
    };
  };
}

// What the owner may save: the read fills it, the owner checks kind, genres, region and languages.
export function cleanOutlet(input = {}) {
  const host = outletHost(input.website);
  if (!host) return null;
  const https = value => { try { const url = new URL(String(value || "")); return url.protocol === "https:" ? url.href.slice(0, 500) : ""; } catch { return ""; } };
  const email = String(input.contactEmail || "").trim().toLowerCase();
  return {
    host, venueKey: outletKey(host), website: `https://${host}/`,
    name: text(input.name, 120) || host,
    outletKind: OUTLET_KINDS.includes(input.outletKind) ? input.outletKind : "magazine",
    submissionUrl: https(input.submissionUrl),
    contactEmail: /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/.test(email) && email.length <= 254 && !NOT_NEWS.test(email) ? email : "",
    channel: OUTLET_CHANNELS.includes(input.channel) ? input.channel : "none",
    genres: words(input.genres, 12), regions: words(input.regions, 8, 60), languages: words(input.languages, 6, 8).filter(code => /^[a-z]{2}$/.test(code)),
    sourceUrl: https(input.sourceUrl)
  };
}

// Save as a candidate (a new outlet) or update one, keeping its status, invitation and join untouched. The old
// firstSeenAt comes back so a new outlet raises the "News outlets" total once.
export function outletUpsert(tableName, outlet, at, by, source = "outlet's website") {
  const values = {
    ":kind": { S: "outlet" }, ":candidate": { S: "candidate" }, ":at": { S: at }, ":name": { S: outlet.name }, ":website": { S: outlet.website },
    ":okind": { S: outlet.outletKind }, ":channel": { S: outlet.channel }, ":source": { S: source }, ":by": { S: String(by || "") }, ":one": { N: "1" }
  };
  const sets = ["#kind = :kind", "outletStatus = if_not_exists(outletStatus, :candidate)", "firstSeenAt = if_not_exists(firstSeenAt, :at)", "addedBy = if_not_exists(addedBy, :by)", "lastSeenAt = :at", "checkedAt = :at", "#name = :name", "website = :website", "outletKind = :okind", "channel = :channel", "sourceName = :source"];
  const removes = [];
  for (const [field, value] of [["submissionUrl", outlet.submissionUrl], ["contactEmail", outlet.contactEmail], ["sourceUrl", outlet.sourceUrl], ["genres", outlet.genres.join(" · ")], ["regions", outlet.regions.join(" · ")], ["languages", outlet.languages.join(" · ")]]) {
    if (value) { values[`:${field}`] = { S: value }; sets.push(`${field} = :${field}`); } else removes.push(field);
  }
  return {
    TableName: tableName, Key: { venueKey: { S: outlet.venueKey } },
    UpdateExpression: `SET ${sets.join(", ")}${removes.length ? ` REMOVE ${removes.join(", ")}` : ""} ADD timesFound :one`,
    // A place already in the directory as something else (a club, a shop) keeps its own record.
    ConditionExpression: "attribute_not_exists(venueKey) OR #kind = :kind",
    ExpressionAttributeNames: { "#kind": "kind", "#name": "name" }, ExpressionAttributeValues: values, ReturnValues: "UPDATED_OLD"
  };
}

// A re-check that can't read the site any more marks it "closed?" (only a candidate or a paused outlet: a joined outlet
// that moved its site keeps its subscription until it bounces or leaves).
export function outletUnreadable(tableName, venueKey, at) {
  return {
    TableName: tableName, Key: { venueKey: { S: venueKey } },
    UpdateExpression: "SET checkedAt = :at, outletStatus = :closed", ConditionExpression: "#kind = :kind AND outletStatus IN (:candidate, :paused, :closed)",
    ExpressionAttributeNames: { "#kind": "kind" }, ExpressionAttributeValues: { ":at": { S: at }, ":closed": { S: "closed?" }, ":kind": { S: "outlet" }, ":candidate": { S: "candidate" }, ":paused": { S: "paused" } }
  };
}

const split = value => String(value || "").split(" · ").map(item => item.trim()).filter(Boolean);
export function outletView(item = {}, now = Date.now()) {
  const s = name => item[name]?.S || "";
  const checkedAt = s("checkedAt");
  return {
    key: s("venueKey"), host: s("venueKey").replace(/^outlet:/, ""), name: s("name"), website: s("website"), kind: s("outletKind") || "magazine",
    submissionUrl: s("submissionUrl"), contactEmail: s("contactEmail"), channel: s("channel") || "none", status: s("outletStatus") || "candidate",
    genres: split(s("genres")), regions: split(s("regions")), languages: split(s("languages")), sourceUrl: s("sourceUrl"),
    checkedAt, firstSeenAt: s("firstSeenAt"), invitedAt: s("invitedAt"), joinedAt: s("joinedAt"), recheckDue: !checkedAt || now - Date.parse(checkedAt) > RECHECK_DAYS * 86400000
  };
}

// What the site's own pages say about it, for Sigmund's checks (Part 1b/1c): the newest date it shows, whether it covers
// music or the arts, whether it refuses submissions, and the words it uses (to keep only genres the site itself names).
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11, gen: 0, febb: 1, mag: 4, giu: 5, lug: 6, ago: 7, set: 8, ott: 9, dic: 11, janv: 0, fev: 1, févr: 1, mars: 2, avr: 3, mai: 4, juin: 5, juil: 6, aout: 7, août: 7, sept: 8, déc: 11, ene: 0, abr: 3, ago_: 7 };
export function pageText(html) {
  return decodeHtml(String(html || "").replace(/<(script|style|noscript|svg|template)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}
export function newestDate(html, now = Date.now()) {
  const page = String(html || ""), found = [];
  for (const match of page.matchAll(/(?:datetime|content)=["'](\d{4}-\d{2}-\d{2})/gi)) found.push(Date.parse(match[1]));
  const plain = pageText(page);
  for (const match of plain.matchAll(/\b(20\d\d)[-/.](\d{1,2})[-/.](\d{1,2})\b/g)) found.push(Date.UTC(+match[1], +match[2] - 1, +match[3]));
  for (const match of plain.matchAll(/\b(\d{1,2})(?:st|nd|rd|th|er|º)?\.?\s+(?:de\s+)?([a-zàéûô]{3,9})\.?\s+(?:de\s+)?(20\d\d)\b/gi)) { const month = MONTHS[match[2].toLowerCase().slice(0, 4)] ?? MONTHS[match[2].toLowerCase().slice(0, 3)]; if (month !== undefined) found.push(Date.UTC(+match[3], month, +match[1])); }
  for (const match of plain.matchAll(/\b([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(20\d\d)\b/gi)) { const month = MONTHS[match[1].toLowerCase().slice(0, 3)]; if (month !== undefined) found.push(Date.UTC(+match[3], month, +match[2])); }
  const past = found.filter(time => Number.isFinite(time) && time <= now + 86400000);
  return past.length ? Math.max(...past) : 0;
}
const MUSIC = /\b(music|musica|musique|música|musik|band|bands|album|albums|ep|single|record|records|vinyl|gig|gigs|concert|concerts|concerti|tour|dj|djs|festival|radio|playlist|live|scene|arts?|entertainment|club|techno|house|punk|metal|rock|jazz|hip hop|electronic)\b/i;
const REFUSES = /no unsolicited|not (?:currently )?accept(?:ing)? (?:any )?(?:unsolicited |music |new )?submissions|submissions are (?:currently |now )?closed|(?:do not|don't|doesn't|does not) accept (?:unsolicited |music )?submissions|non accettiamo (?:proposte|invii)|nous n'acceptons pas/i;
export function siteSignals(pages, now = Date.now()) {
  const text = pages.map(pageText).join(" ").slice(0, 60000);
  return { activeAt: Math.max(0, ...pages.map(html => newestDate(html, now))), music: MUSIC.test(text), refuses: REFUSES.test(text), words: text.toLowerCase() };
}

// Part 1c: the owner pastes outlet names, one genre and kind at a time. The names stay on the owner's device and come
// here 10 at a time; each is searched, the outlet's own site is opened, and only what that site says is kept.
export const PASTE_MAX_NAMES = 500, PASTES_PER_DAY = 20, NAMES_PER_DAY = 1000, NAMES_PER_CALL = 10, ACTIVE_DAYS = 183;
// "news" (owner 17 Dec: "they are news it can be any type of news"): papers, news channels and wires of any beat. They
// skip the music-or-arts test; every other test (own site, active in 6 months, takes submissions) still holds.
export const PASTE_KINDS = Object.freeze(["magazine", "blog", "regional", "radio_station", "news"]);
// Sites that are never an outlet's own: social media, stores, streaming, encyclopaedias, directories and paid platforms.
const NOT_OWN_SITE = /(^|\.)(facebook|instagram|x|twitter|tiktok|youtube|youtu|linkedin|reddit|pinterest|threads|bsky|soundcloud|bandcamp|spotify|apple|deezer|tidal|discogs|wikipedia|wikidata|amazon|ebay|imdb|last|allmusic|musicbrainz|tumblr|medium|substack|linktr|yelp|tripadvisor|google|bing|duckduckgo|submithub|groover|musosoup|indiebible|feedspot|muckrack)\.[a-z.]+$/i;
const tokens = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").split(/[^a-z0-9]+/).filter(word => word.length > 1 && !["the", "and", "of", "magazine", "mag", "blog", "radio", "fm", "online", "zine", "music", "news"].includes(word));
// The search result that is the outlet's own site: not a social or directory site, and its title or address carries
// the outlet's name.
export function pickOutletSite(results = [], name) {
  const wanted = tokens(name);
  if (!wanted.length) return "";
  let best = "", bestScore = 0;
  for (const result of results.slice(0, 8)) {
    const host = outletHost(result.url);
    if (!host || NOT_OWN_SITE.test(host)) continue;
    const have = new Set([...tokens(result.title), ...tokens(host.replace(/\.[a-z]+$/, "")), tokens(host.split(".")[0]).join("")]);
    const joined = wanted.join("");
    const hits = wanted.filter(word => have.has(word)).length + (have.has(joined) ? wanted.length : 0);
    const score = hits / wanted.length;
    if (score > bestScore) { best = result.url; bestScore = score; }
  }
  return bestScore >= 1 ? best : "";
}
// One pasted name, checked: "kept" with the outlet as its own site gives it, or why it was dropped. The pasted name
// itself is never part of what is kept (the outlet's name is the one its site writes).
export async function checkOutletName(name, { genre = "", kind = "magazine" } = {}, { search, read, now = Date.now() }) {
  const clean = text(name, 160);
  if (tokens(clean).length === 0) return { status: "not_found" };
  const label = { magazine: "magazine", blog: "music blog", regional: "arts entertainment newspaper", radio_station: "radio station", news: "news" }[kind] || "";
  let results = [];
  try { results = await search(`"${clean}" ${genre} ${label}`.trim(), 8); } catch { return { status: "later" }; }
  const site = pickOutletSite(results, clean);
  if (!site) return { status: "not_found" };
  const found = await read(site);
  if (!found?.readable) return { status: "not_found" };
  if (found.refuses) return { status: "no_submissions" };
  // Every outlet is kept, music or not (owner 18 Dec: "keep all outlets the signal is not just a music news outlet but a
  // new outlet"); the other tests still hold.
  if (!found.activeAt || now - found.activeAt > ACTIVE_DAYS * 86400000) return { status: "inactive" };
  if (found.channel === "none") return { status: "no_submissions" };
  const genreWord = text(genre, 40).toLowerCase();
  const outlet = cleanOutlet({
    website: found.website, name: found.name, outletKind: kind, channel: found.channel, contactEmail: found.contactEmail, submissionUrl: found.submissionUrl, sourceUrl: found.sourceUrl,
    genres: genreWord && found.words.includes(genreWord) ? [genreWord] : []
  });
  return outlet ? { status: "kept", outlet } : { status: "not_found" };
}
