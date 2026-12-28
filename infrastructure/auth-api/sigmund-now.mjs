// SIGMUND-NOW (owner 24 Dec 2026: "sigmund needs to know everyuthing that happens on the site"; asked public news for
// everyone, or the site's numbers for him too: "Both"). Two lists, read from DanzStak's own records when somebody asks:
//   news()   what anyone on DanzStak can see: shows coming up, The Signal, new EPKs, open calls, public posts, what's new.
//   office() the owner's day: sign-ups, posts, sales, reports, tickets, what broke. Only ever built for an owner.
// Never read, by either: SYNC words, friends-only and Tribe posts, calls. news() never carries how many members there are.
import { STORE_PAGE, ownerSurroundings, publicSurroundings } from "./sigmund-surroundings.mjs";
const WORDS = [
  /\bwhat(?:'s| is|s)?\s+(?:been\s+)?(?:happening|going on|new|up)\b(?=[^?]*\b(?:danz\s?stak|site|here|clubhouse|today|this week|tonight|lately)\b)/i,
  /\b(?:danz\s?stak|site|clubhouse)\b[^?]{0,40}\b(?:news|happening|going on|latest|updates?)\b/i, /\b(?:news|latest|updates?)\b[^?]{0,20}\b(?:on|from|at|about)\s+(?:danz\s?stak|the site|the clubhouse)\b/i,
  /\bwhat (?:happened|did i miss|have i missed)\b[^?]{0,30}(?:\?|$|today|yesterday|here|site|danz\s?stak|this week)/i,
  /\b(?:cosa|che)\s+(?:succede|c'è di nuovo|è successo)\b/i, /\b(?:quoi de neuf|que se passe-t-il|qu'est-ce qui se passe|il se passe quoi)\b/i, /\b(?:qu[eé]\s+(?:pasa|hay de nuevo|ha pasado|pas[oó]))\b/i
];
export const asksWhatsNew = question => WORDS.some(pattern => pattern.test(String(question || "")));
// The owner's own words for his numbers. For anyone else these change nothing.
const OFFICE = /\b(?:sign[- ]?ups?|signed up|new members?|how many (?:members|people|users)|sales|sold|purchases?|orders?|revenue|money (?:did|have) we|reports?|tickets?|errors?|broke|broken|alarms?|deploy|visits?|visitors?|numbers|stats)\b/i;
export const asksForNumbers = question => OFFICE.test(String(question || "")) && /\b(?:today|yesterday|this week|site|danz\s?stak|we|our|so far|lately|open|new|anything)\b/i.test(String(question || ""));

// "Is your extension live?", "what version are you", "is the site locked": about Sigmund himself (sigmund-surroundings.mjs).
const HIMSELF = [/\b(?:extension|chrome (?:web )?store|web store|estensione|extensi[oó]n)\b[^?]{0,60}\b(?:live|out|up|ready|approved|published|available|version|down|gone|attiva|disponibile|pubblicata|versione|disponible|publi[eé]e|publicada|versi[oó]n)\b/i, /\b(?:live|out|up|approved|published|version|versione|versi[oó]n)\b[^?]{0,60}\b(?:extension|chrome (?:web )?store|web store|estensione|extensi[oó]n)\b/i];
const HIS_SERVER = /\b(?:server update|site locked|locked down|lockdown|security check|what(?:'s| is) going on with (?:you|sigmund)|are you (?:ok|live|up to date|updated)|last (?:server )?update|waiting for my approve|to[- ]?dos? for me)\b/i;
export const asksAboutHimself = question => HIMSELF.some(pattern => pattern.test(String(question || "")));
// His app on the band's own laptop. Without the name Sigmund, only when the laptop is linked to him ("is my laptop linked to you?"), not any laptop.
const LAPTOP = "(?:laptop|portatile|ordinateur|port[aá]til)", MACHINE_ASK = [/\bsigmund['’]?s?[ -]?server\b/i, new RegExp(`\\bsigmund\\b.*\\b${LAPTOP}|\\b${LAPTOP}\\b.*\\bsigmund\\b`, "i"), new RegExp(`\\b(?:are you|you're|sei|sul mio|es-tu|tu es|est[aá]s)\\b.{0,30}\\b${LAPTOP}|\\blinked you\\b|\\b${LAPTOP}\\b.{0,30}\\b(?:linked|paired|collegat\\w*|reli[eé]\\w*|conectad\\w*)\\b.{0,12}\\b(?:you|a te|toi|vous|contigo)\\b`, "i")];
export const asksHisLaptop = question => MACHINE_ASK.some(pattern => pattern.test(String(question || "")));
export const asksHisServer = question => HIS_SERVER.test(String(question || ""));

// What members got, newest first. Kept by hand when something goes live: a line here is a promise that it works.
export const WHATS_NEW = Object.freeze([
  { on: "2026-12-24", title: "Open calls in Music HQ", facts: "Music HQ shows open calls from festivals and venues looking for bands. Pitch for free writes the pitch.", url: "https://danzstak.com/feed.html?view=hq" },
  { on: "2026-12-23", title: "Clean up my profile", facts: "Type \"clean up my profile\" to Sigmund: he shows double posts, posts with no picture and what's missing. Nothing goes until the member taps.", url: "https://danzstak.com/profile.html" },
  { on: "2026-12-23", title: "Roast my EPK", facts: "Ask Sigmund to roast an EPK. With the paid AI EPK he can fix it too.", url: "https://danzstak.com/epk.html" }
]);

// "Which open calls are open now?" (26 Dec 2026: he was shown two of 22 and said there are two). The calls that fit the words of the question come
// first (its town, its country in any of the four languages, its genre), then the ones that close soonest; always with how many there are in all.
const CALLS_MOST = 10, CALLS_ASK = [
  /\b(?:open|artist|band|festival)\s+calls?\b(?!\s+(?:me|us|the|a)\b)|\bcalls? for (?:artists?|bands?|acts?|djs?|musicians?|performers?)\b/i,
  /\b(?:gigs?|festivals?|shows?|slots?|open mics?|contests?|residenc(?:y|ies)|stages?)\b[^?.!]{0,40}\b(?:(?:to|can i|can we|i can|we can) (?:apply|submit)|apply (?:for|to)|taking (?:applications|submissions)|looking for (?:bands?|acts?|artists?|djs?|musicians?|singers?|performers?))\b/i,
  /\b(?:apply|submit|applications?|submissions?)\b[^?.!]{0,30}\b(?:gigs?|festivals?|slots?|open mics?|residenc(?:y|ies))\b[^?.!]{0,40}\b(?:now|open|this|soon|near|in|are)\b/i,
  /\b(?:bandi?|selezioni|candidature|call)\s+apert[aei]\b|\bfestival\b[^?.!]{0,30}\b(?:cercano|a cui candidar\w*|candidar\w*)\b/i,
  /\bappels?\s+(?:à|a)\s+(?:candidatures?|artistes?|projets?)\b|\bcandidatures?\s+ouvertes?\b|\b(?:festivals?|tremplins?)\b[^?.!]{0,30}\bcherchent\b/i,
  /\bconvocatorias?\b|\bfestivales?\b[^?.!]{0,30}\b(?:buscan|inscribir\w*|postular\w*)\b/i
], POSTING = /\b(?:post|list|publish|make|create|add|run)\s+(?:an?|my|our|the)\s+(?:open call|call|gig|show)\b/i;
export const asksForCalls = question => CALLS_ASK.some(pattern => pattern.test(String(question || ""))) && !POSTING.test(String(question || ""));
const plain = value => ` ${String(value || "").normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;
const ALSO = { US: ["usa", "united states of america", "america"], GB: ["uk", "great britain", "britain", "england", "scotland", "wales"], CZ: ["czech republic"], NL: ["holland", "the netherlands"], IE: ["republic of ireland"], TR: ["turkey"] };
let lands = null;
// Every country's names in the four languages, from the code Node itself carries.
function countries() {
  if (lands) return lands; const say = Object.fromEntries(["en", "it", "fr", "es"].map(language => [language, new Intl.DisplayNames([language], { type: "region", fallback: "none" })])); lands = [];
  for (let one = 65; one <= 90; one += 1) for (let two = 65; two <= 90; two += 1) { const code = String.fromCharCode(one, two), en = say.en.of(code); if (!en || ["EU", "UN", "EZ", "QO", "ZZ", "XA", "XB", "UK"].includes(code)) continue; const local = Object.fromEntries(Object.entries(say).map(([language, names]) => [language, names.of(code) || en])); lands.push({ code, local, names: new Set([...Object.values(local), ...(ALSO[code] || [])].map(plain)) }); }
  return lands;
}
const landOf = value => { const name = plain(value), code = String(value || "").trim().toUpperCase(); return countries().find(land => land.names.has(name) || land.code === (code === "UK" ? "GB" : code)); };

const DAY = 86400000, KEEP_MS = 5 * 60000;
const text = (value, max) => String(value || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
const day = (iso, timeZone = "America/Los_Angeles") => { try { return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone }).format(new Date(iso)); } catch { return ""; } };

// shows() stories() epks() calls() → rows; posts() → [{ id, authorId, authorEmail, author, text, at }] public ones only;
// hidden(viewer, post) → true when either has blocked the other; summary() → ops.summary(); sales(sinceMs) tickets() safety() → rows
export function createSigmundNow({ shows, stories, epks, calls, posts, hidden = async () => false, isOwner = async () => false, summary, sales, tickets, reports, safety, connector, surroundings = async () => null, clock = Date.now, log = () => {} }) {
  const kept = new Map();
  async function read(name, load) {
    const now = clock(), old = kept.get(name);
    if (old && now - old.at < KEEP_MS) return old.value;
    try { const value = await load(); kept.set(name, { at: now, value }); return value; }
    catch (error) { log("sigmund now unavailable", { part: name, reason: error?.name || "error" }); return null; }
  }

  // viewer: { userId } or null (the connector, signed out): then no members' posts, the same as the feed.
  async function news(viewer = null) {
    const now = clock(), [showRows, storyRows, epkRows, callRows, postRows] = await Promise.all([read("shows", shows), read("stories", stories), read("epks", epks), read("calls", calls), viewer?.userId ? read("posts", posts) : []]);
    const since = days => new Date(now - days * DAY).toISOString(), out = [];
    for (const show of (showRows || []).slice(0, 4)) out.push({ kind: "show", title: text(show.title, 120), subtitle: [day(show.startsAt, show.timezone), text(show.venueName, 80)].filter(Boolean).join(" · "), facts: `A show on DanzStak: ${day(show.startsAt, show.timezone)}${show.venueName ? ` at ${text(show.venueName, 80)}` : ""}${show.venueAddress ? `, ${text(show.venueAddress, 120)}` : ""}.`, url: `https://danzstak.com/event.html?id=${encodeURIComponent(show.eventId)}` });
    for (const story of (storyRows || []).filter(row => row.createdAt >= since(14)).slice(0, 3)) out.push({ kind: "story", title: text(story.headline, 160), subtitle: text(story.act, 80), facts: `A story on The Signal, ${day(story.createdAt)}. ${text(story.deck, 220)}`, url: story.url });
    for (const epk of (epkRows || []).filter(row => row.updatedAt >= since(14)).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3)) out.push({ kind: "epk", title: text(epk.name, 80), subtitle: "", facts: `An EPK published or updated ${day(epk.updatedAt)}.`, url: `https://danzstak.com/e/${encodeURIComponent(epk.id)}` });
    for (const call of (callRows?.calls || []).filter(row => String(row.foundAt || "") >= since(7)).slice(0, 2)) out.push({ kind: "call", title: text(call.title, 120), subtitle: text([call.town, call.country].filter(Boolean).join(", "), 80), facts: `An open call you found ${day(call.foundAt)}, one of ${callRows.calls.length} open now.${call.applyBy ? ` Apply by ${text(call.applyBy, 40)}.` : ""} It's in Music HQ.`, url: "https://danzstak.com/feed.html?view=hq" });
    let shown = 0;
    for (const post of (postRows || []).filter(row => row.at >= since(7) && row.text).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 12)) {
      if (shown >= 4) break;
      if (await hidden(viewer, post).catch(() => true)) continue; // can't tell → leave it out
      out.push({ kind: "post", title: text(post.author || "A member", 80), subtitle: day(post.at), facts: `A public post, ${day(post.at)}: "${text(post.text, 160)}"`, url: `https://danzstak.com/feed.html#post-${encodeURIComponent(post.id)}` });
      shown += 1;
    }
    const himself = publicSurroundings(await read("surroundings", surroundings), now); if (himself) out.push({ kind: "new", title: "Sigmund for Chrome", subtitle: "", facts: `${himself} Checked with the store within the last hours.`, url: STORE_PAGE });
    for (const item of WHATS_NEW.filter(row => Date.parse(row.on) > now - 21 * DAY).slice(0, 3)) out.push({ kind: "new", title: item.title, subtitle: "", facts: `New on DanzStak. ${item.facts}`, url: item.url });
    return out;
  }

  // Asked for bands or DJs, a call for theatre, opera, choirs, orchestras or comedy alone goes last.
  const STAGE = /theat|teatr|opera|op[ée]ra|choir|chor|coro\b|orchest|orquest|comedy|comed|improv|dance theat/i;
  // One item for the whole answer: how many are open, how many are where they asked, and up to ten to name.
  async function openCallsFor(question, language = "en") {
    const found = await read("calls", calls), all = found?.calls; if (!all?.length) return null;
    const asked = plain(question), bands = /\b(?:bands?|djs?|groupes?|bandas?|gruppi|gruppo)\b/i.test(question || ""), says = value => plain(value).trim().length > 2 && asked.includes(plain(value)), named = countries().filter(land => [...land.names].some(name => asked.includes(name)) || land.code === "US" && /\b(?:US|U\.S\.)/.test(String(question || "")));
    const rows = all.map((call, at) => { const land = landOf(call.country), town = says(call.town), country = Boolean(land && named.includes(land)), genre = (call.genres || []).some(says), other = bands && Boolean(call.genres?.length) && call.genres.every(name => STAGE.test(name)); return { call, at, land, fits: town ? 3 : country ? 2 : 0, genre, other }; }).sort((a, b) => b.fits - a.fits || b.genre - a.genre || a.other - b.other || a.at - b.at), near = rows.filter(row => row.fits).length, shown = rows.slice(0, CALLS_MOST);
    const line = ({ call, land }) => `- ${[text(call.title, 120), text(call.organiser, 80), [text(call.town, 60), land?.local[language] || text(call.country, 60)].filter(Boolean).join(", "), (call.genres || []).slice(0, 4).map(genre => text(genre, 30)).join(", "), `closes: ${text(call.applyBy, 40) || "not stated"}`, call.fee === "yes" ? `the act pays a fee${call.feeWords ? ` (${text(call.feeWords, 80)})` : ""}` : call.fee === "no" ? "free to apply" : "fee not stated", call.kind === "coaching" ? "a coaching programme, not a gig" : "", call.posted ? "" : call.who?.length ? `who may apply: ${text(call.who.join("; "), 400)}` : "who may apply: not read, they should check it on the organiser's page"].filter(Boolean).join(" | ")}`;
    const facts = [`${all.length} open ${all.length === 1 ? "call is" : "calls are"} open on DanzStak right now.${named.length || near ? near ? ` ${near} of them ${near === 1 ? "fits" : "fit"} the place they asked about, listed first.` : ` None of them is in ${named.map(land => land.local[language] || land.local.en).join(" or ")}.` : ""} ${shown.length < all.length ? `Below are ${shown.length} of the ${all.length}, never all of them` : "Below are all of them"}. The full list, free to see: danzstak.com/gigs.html. Today is ${new Date(clock()).toISOString().slice(0, 10)}. A fee may have been written down weeks ago: when its words name dates, work out which price holds today and give that one, never an earlier one as "now". Say who may apply for each one you name, in their language, and when that wasn't read say to check it first.`, ...shown.map(line)].join("\n");
    return { kind: "call", title: "Open calls", subtitle: "", facts, url: "https://danzstak.com/gigs.html" };
  }

  // About himself: one line for anyone, what the store page shows.
  async function himself() { const facts = publicSurroundings(await read("surroundings", surroundings), clock()); return facts ? { kind: "new", title: "Sigmund for Chrome", subtitle: "", facts: `${facts} You checked this with the store yourself; it is newer than anything else written here about it.`, url: STORE_PAGE } : null; }

  // The owner's day as one item. Counts, never a name, an address or anyone's words. A part that couldn't be read says so.
  async function office(userId) {
    if (!userId || !await isOwner(userId)) return null;
    const [site, sold, open, told, found, apps] = await Promise.all([read("summary", summary), read("sales", () => sales(clock() - 7 * DAY)), read("tickets", tickets), read("reports", reports), read("safety", safety), read("connector", connector)]);
    const own = await read("surroundings", surroundings);
    const lines = own ? ownerSurroundings(own, clock()) : [], unread = [], count = name => site?.counts?.[name];
    const pair = (label, name) => { const row = count(name); if (row) lines.push(`${label}: ${row.today ?? "not counted"} today, ${row.week ?? "not counted"} in 7 days.`); };
    if (site) {
      lines.push("Site counts run on UTC days, so \"today\" starts at 4 or 5 p.m. San Francisco time the day before.");
      if (site.doors?.taken !== null && site.doors?.taken !== undefined) lines.push(`Accounts: ${site.doors.taken}${site.doors.cap ? ` of ${site.doors.cap}` : ""}. Waitlist: ${site.doors.waitlist ?? "not read"}.`);
      for (const [label, name] of [["Sign-ups", "signups"], ["Posts", "posts"], ["Photos", "photos"], ["Videos", "videos"], ["Dailies", "dailies"], ["EPKs", "epks"], ["Reports sent in", "reports"], ["Visits to the front page", "visitsLanding"]]) pair(label, name);
      const health = site.health || {}, firing = health.alarms?.firing;
      lines.push(!firing ? "Alarms: couldn't be read." : firing.length ? `Alarms going off now: ${firing.map(name => text(name, 80)).join(", ")}.` : "Alarms: none going off.");
      for (const [label, run] of [["Last deploy", health.deploy], ["Last live check", health.liveCheck]]) if (run) lines.push(`${label}: ${text(run.conclusion || run.status, 30) || "unknown"}${run.at ? `, ${day(run.at)}` : ""}.`);
    } else unread.push("the site's counts and alarms");
    if (sold) {
      const today = sold.filter(row => row.at >= new Date(clock() - DAY).toISOString()), money = rows => `$${(rows.reduce((sum, row) => sum + row.cents, 0) / 100).toFixed(2)}`;
      lines.push(`Paid orders: ${today.length} in the last 24 hours (${money(today)}), ${sold.length} in 7 days (${money(sold)}). Stripe has the exact figures.`);
    } else unread.push("sales");
    if (open) lines.push(`Support tickets open: ${open.length}.`); else unread.push("support tickets");
    if (told) lines.push(`Member reports waiting: ${told.filter(row => row.status === "open").length}.`); else unread.push("member reports");
    if (found) lines.push(`Safety check waiting: ${found.filter(row => row.status === "waiting").length}.`); else unread.push("the safety check");
    // Sigmund in other AI apps: counts by day, tool and app are all that's kept; nobody's name or question.
    if (apps) {
      const totals = {}, from = new Date(clock() - 6 * DAY).toISOString().slice(0, 10);
      for (const row of apps.filter(row => row.day >= from)) for (const [name, uses] of Object.entries(row.uses)) { const app = name.split("__")[1]; totals[app] = (totals[app] || 0) + uses; }
      const all = Object.values(totals).reduce((sum, uses) => sum + uses, 0);
      lines.push(`Sigmund used from other AI apps: ${all} in 7 days${all ? ` (${Object.entries(totals).map(([app, uses]) => `${app === "claude" ? "Claude" : app === "chatgpt" ? "ChatGPT" : "other apps"} ${uses}`).join(", ")})` : ""}. Who used it isn't recorded.`);
    } else unread.push("the connector's counts");
    if (unread.length) lines.push(`Couldn't be read just now: ${unread.join(", ")}. Say so; never guess them.`);
    return { kind: "office", title: "Admin", subtitle: "", facts: lines.join("\n"), url: "https://danzstak.com/ops.html" };
  }
  return { news, office, himself, openCallsFor };
}
