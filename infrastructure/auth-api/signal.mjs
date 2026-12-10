// The Signal by DanzStak (spec 53, Part 4; owner 9 Dec 2026: "call this service the Signal", "the Signal new outlet",
// "kinda a newletter agrigator"). DanzStak's own news outlet: any signed-in member publishes a short news story (a published EPK adds its photo and logo)
// (a release, a tour, a video, a signing, other news), free; it gets its own public article page at
// danzstak.com/signal/<id> (NewsArticle structured data, a link preview with the act's photo) and appears on The
// Signal's front page and RSS feed, newest first, next to the newsletters their writers made public (the "Also post it
// in Mix" switch). The wire that sends stories on to outside outlets (Part 3) comes later and is paid.
//
// - The member reviews every word and taps Publish; nothing is written for them here.
// - Three stories in 24 hours per member. The author takes a story down at any time (it goes from every list at once).
// - The act's name, genres, town, photo and logo come from the member's published EPK, never typed, so a story is
//   always an act that published on DanzStak. The photo and logo are served through The Signal's own addresses.
// - Public routes answer anyone (readers, Google, feed readers); writing needs a signed-in member from DanzStak's pages.
//
// Records (tours table):
//   signal / <id>                 the public story (ownerId = the author), newest first by its time-ordered id
//   <authorId> / SIGNAL#<id>      the author's own pointer (erased with the account's partition)
import { wireOn } from "./signal-wire.mjs";

export const SIGNAL_PARTITION = "signal";
export const SIGNAL_POINTER = id => `SIGNAL#${id}`;
export const SIGNAL_SITE = "https://danzstak.com";
export const SIGNAL_API = "https://api.danzstak.com";
export const KINDS = ["release", "tour", "video", "signing", "news"];
export const LANGUAGES = ["en", "it", "fr", "es", "de"];
export const HEADLINE_MIN = 8;
export const HEADLINE_MAX = 120;
export const BODY_MIN = 40;
export const BODY_MAX = 3000;
export const CITY_MAX = 60;
export const PER_DAY = 3;
export const LIST_MAX = 30;
export const PHOTO_MAX_BYTES = 4 * 1024 * 1024;

export const validStoryId = id => /^[a-z0-9]{8,12}-[a-f0-9]{8}$/.test(String(id || ""));
export const storyLink = id => `${SIGNAL_SITE}/signal/${id}`;
export const newStoryId = (now = Date.now(), random = () => Math.random()) => `${Math.floor(now).toString(36).padStart(9, "0")}-${Array.from({ length: 8 }, () => Math.floor(random() * 16).toString(16)).join("")}`;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);
const oneLine = (value, max) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const bodyText = value => String(value ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const httpsLink = value => { const link = String(value ?? "").trim(); return /^https:\/\/[^\s"'<>]{4,600}$/i.test(link) ? link : ""; };

// What the member typed, checked. Returns { story } or { error }.
export function cleanStory(input) {
  const headline = oneLine(input?.headline, HEADLINE_MAX + 1);
  const body = bodyText(input?.body);
  const city = oneLine(input?.city, CITY_MAX + 1);
  const kind = String(input?.kind || "");
  const language = String(input?.language || "en").slice(0, 2).toLowerCase();
  const link = String(input?.link || "").trim();
  if (headline.length < HEADLINE_MIN) return { error: "Write a headline: one line that says what happened." };
  if (headline.length > HEADLINE_MAX) return { error: `Keep the headline to ${HEADLINE_MAX} characters.` };
  if (body.length < BODY_MIN) return { error: "Write a few sentences: who, what, when and where." };
  if (body.length > BODY_MAX) return { error: `Keep the story to ${BODY_MAX} characters.` };
  if (city.length > CITY_MAX) return { error: "Keep the town short." };
  if (!KINDS.includes(kind)) return { error: "Pick what the news is about." };
  if (link && !httpsLink(link)) return { error: "The link has to start with https://." };
  return { story: { headline, body, city, kind, language: LANGUAGES.includes(language) ? language : "en", link: httpsLink(link) } };
}

// A stored story as the open web sees it (never the author's account id).
export function publicStory(item, { withBody = true } = {}) {
  if (!item || !validStoryId(item.id?.S)) return null;
  let genres = [];
  try { genres = JSON.parse(item.genres?.S || "[]").filter(value => typeof value === "string").slice(0, 4); } catch { genres = []; }
  const id = item.id.S, version = String(item.updatedAt?.S || item.createdAt?.S || "").replace(/\D/g, "").slice(0, 14);
  const story = {
    id, url: storyLink(id), act: item.act?.S || "", headline: item.headline?.S || "", city: item.city?.S || "", kind: item.kind?.S || "news",
    language: item.language?.S || "en", genres, createdAt: item.createdAt?.S || "", updatedAt: item.updatedAt?.S || "",
    link: httpsLink(item.link?.S), epk: /^[a-z0-9-]{3,64}$/i.test(item.epkId?.S || "") ? `${SIGNAL_SITE}/e/${item.epkId.S}` : "",
    photo: item.photoKey?.S ? `${SIGNAL_API}/share/signal/${id}/photo?v=${version}` : "",
    logo: item.logoKey?.S ? `${SIGNAL_API}/share/signal/${id}/logo?v=${version}` : ""
  };
  if (withBody) story.body = item.body?.S || "";
  else story.summary = summary(item.body?.S || "", 200);
  return story;
}

export function summary(text, max = 160) {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1), space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

// The frame words of the article page, in the story's own language.
const PAGE_WORDS = {
  en: { by: "By {act}", published: "Published by The Signal by DanzStak", epk: "{act}'s EPK", more: "More from The Signal", link: "Listen, watch or read more", about: "About The Signal", contact: "Contact", home: "The Signal by DanzStak", kinds: { release: "Release", tour: "Tour and shows", video: "Video", signing: "Signing", news: "News" } },
  it: { by: "Di {act}", published: "Pubblicato da The Signal by DanzStak", epk: "EPK di {act}", more: "Altro da The Signal", link: "Ascolta, guarda o leggi di più", about: "Cos'è The Signal", contact: "Contatti", home: "The Signal by DanzStak", kinds: { release: "Uscita", tour: "Tour e concerti", video: "Video", signing: "Contratto", news: "Notizie" } },
  fr: { by: "Par {act}", published: "Publié par The Signal by DanzStak", epk: "EPK de {act}", more: "Plus de The Signal", link: "Écouter, regarder ou lire la suite", about: "À propos de The Signal", contact: "Contact", home: "The Signal by DanzStak", kinds: { release: "Sortie", tour: "Tournée et concerts", video: "Vidéo", signing: "Signature", news: "Actualité" } },
  es: { by: "Por {act}", published: "Publicado por The Signal by DanzStak", epk: "EPK de {act}", more: "Más de The Signal", link: "Escucha, mira o lee más", about: "Qué es The Signal", contact: "Contacto", home: "The Signal by DanzStak", kinds: { release: "Lanzamiento", tour: "Gira y conciertos", video: "Vídeo", signing: "Fichaje", news: "Noticias" } },
  de: { by: "Von {act}", published: "Veröffentlicht von The Signal by DanzStak", epk: "EPK von {act}", more: "Mehr von The Signal", link: "Hören, ansehen oder weiterlesen", about: "Über The Signal", contact: "Kontakt", home: "The Signal by DanzStak", kinds: { release: "Veröffentlichung", tour: "Tour und Konzerte", video: "Video", signing: "Signing", news: "News" } }
};
const DATE_LOCALE = { en: "en-GB", it: "it-IT", fr: "fr-FR", es: "es-ES", de: "de-DE" };
const longDate = (iso, language) => { try { return new Date(iso).toLocaleDateString(DATE_LOCALE[language] || "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); } catch { return ""; } };

// The NewsArticle structured data; every value is also on the visible page (Google's rule for structured data).
export function articleJsonLd(story) {
  const data = {
    "@context": "https://schema.org", "@type": "NewsArticle", headline: story.headline, datePublished: story.createdAt, dateModified: story.updatedAt || story.createdAt,
    mainEntityOfPage: story.url, url: story.url, inLanguage: story.language, articleSection: (PAGE_WORDS.en.kinds[story.kind] || "News"),
    author: [{ "@type": "MusicGroup", name: story.act, ...(story.epk ? { url: story.epk } : {}) }],
    publisher: { "@type": "NewsMediaOrganization", name: "The Signal by DanzStak", url: `${SIGNAL_SITE}/signal.html`, logo: { "@type": "ImageObject", url: `${SIGNAL_SITE}/assets/favicon-512.png` } },
    ...(story.city ? { dateline: story.city } : {}),
    ...(story.photo ? { image: [story.photo] } : {}),
    description: summary(story.body, 160)
  };
  // "</" inside JSON must not end the script element.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

// The article page for GET /share/signal/<id> (danzstak.com/signal/<id> through an Amplify 200 rewrite): the article
// itself, readable by people and by crawlers, not a redirect. story: publicStory() or null.
export function articlePage(story) {
  if (!story) {
    const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>The Signal by DanzStak</title><link rel="stylesheet" href="${SIGNAL_SITE}/assets/signal.css?v=6"></head><body class="signal-page"><main class="signal-article"><p class="signal-gone">This story isn't on The Signal any more.</p><p><a class="signal-home" href="${SIGNAL_SITE}/signal.html">The Signal by DanzStak</a></p></main></body></html>`;
    return { statusCode: 404, headers: htmlHeaders("no-store"), body };
  }
  const words = PAGE_WORDS[story.language] || PAGE_WORDS.en;
  const say = (text, act) => text.replace("{act}", act);
  const title = `${story.headline} | The Signal by DanzStak`;
  const description = summary(story.body, 160);
  const image = story.photo || `${SIGNAL_SITE}/assets/signal-share-card.jpg`;
  const meta = (attribute, key, value) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`;
  const paragraphs = story.body.split(/\n{2,}/).map(part => part.trim()).filter(Boolean);
  const dateline = story.city ? `<span class="signal-dateline">${escapeHtml(story.city.toUpperCase())}</span> — ` : "";
  const bodyHtml = paragraphs.map((part, index) => `<p>${index === 0 ? dateline : ""}${escapeHtml(part).replace(/\n/g, "<br>")}</p>`).join("");
  const head = [
    `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">`,
    `<title>${escapeHtml(title)}</title>`, `<link rel="canonical" href="${escapeHtml(story.url)}">`,
    `<link rel="alternate" type="application/rss+xml" title="The Signal by DanzStak" href="${SIGNAL_API}/signal/rss">`,
    meta("name", "description", description), meta("property", "og:type", "article"), meta("property", "og:site_name", "The Signal by DanzStak"),
    meta("property", "og:title", story.headline), meta("property", "og:description", description), meta("property", "og:url", story.url),
    meta("property", "og:image", image), meta("property", "og:image:secure_url", image), meta("property", "og:image:alt", `${story.act}: ${story.headline}`),
    meta("property", "article:published_time", story.createdAt), meta("property", "article:modified_time", story.updatedAt || story.createdAt),
    meta("name", "twitter:card", "summary_large_image"), meta("name", "twitter:title", story.headline), meta("name", "twitter:description", description), meta("name", "twitter:image", image),
    `<link rel="icon" href="${SIGNAL_SITE}/assets/favicon-32.png?v=3" sizes="32x32" type="image/png">`,
    `<link rel="stylesheet" href="${SIGNAL_SITE}/assets/signal.css?v=6">`,
    `<script type="application/ld+json">${articleJsonLd(story)}</script>`
  ].join("");
  const links = [
    story.link ? `<a class="signal-button" href="${escapeHtml(story.link)}" rel="noopener">${escapeHtml(words.link)}</a>` : "",
    story.epk ? `<a class="signal-button signal-button--quiet" href="${escapeHtml(story.epk)}">${escapeHtml(say(words.epk, story.act))}</a>` : ""
  ].join("");
  const body = `<!doctype html><html lang="${escapeHtml(story.language)}"><head>${head}</head><body class="signal-page">`
    + `<header class="signal-bar"><a class="signal-brand" href="${SIGNAL_SITE}/signal.html"><img class="signal-brand__img" src="${SIGNAL_SITE}/assets/signal/the-signal-masthead.png" width="966" height="358" alt="The Signal by DanzStak"></a></header>`
    + `<main class="signal-article"><article>`
    + `<p class="signal-kicker">${escapeHtml(words.kinds[story.kind] || words.kinds.news)}${story.genres.length ? ` · ${escapeHtml(story.genres.join(" · "))}` : ""}</p>`
    + `<h1 class="signal-headline">${escapeHtml(story.headline)}</h1>`
    + `<p class="signal-meta">${story.logo ? `<img class="signal-meta__logo" src="${escapeHtml(story.logo)}" alt="" width="40" height="40">` : ""}<span><span class="signal-meta__by">${escapeHtml(say(words.by, story.act))}</span> · <time datetime="${escapeHtml(story.createdAt)}">${escapeHtml(longDate(story.createdAt, story.language))}</time></span></p>`
    + (story.photo ? `<figure class="signal-photo"><img src="${escapeHtml(story.photo)}" alt="${escapeHtml(story.act)}"></figure>` : "")
    + `<div class="signal-body">${bodyHtml}</div>`
    + (links ? `<p class="signal-links">${links}</p>` : "")
    + `<p class="signal-published">${escapeHtml(words.published)}</p>`
    + `</article></main>`
    + `<footer class="signal-foot"><a href="${SIGNAL_SITE}/signal.html">${escapeHtml(words.more)}</a><a href="${SIGNAL_SITE}/signal.html#about">${escapeHtml(words.about)}</a><a href="${SIGNAL_SITE}/signal.html#contact">${escapeHtml(words.contact)}</a></footer>`
    + `</body></html>`;
  return { statusCode: 200, headers: htmlHeaders("public, max-age=300"), body };
}

function htmlHeaders(cache) {
  return {
    "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    "content-type": "text/html; charset=utf-8", "cache-control": cache,
    "content-security-policy": "default-src 'none'; style-src https://danzstak.com; img-src https: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  };
}

const xml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&apos;" })[character]).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");
// The RSS 2.0 feed of the latest stories.
export function browserVisit(event) {
  const headers = Object.fromEntries(Object.entries(event?.headers || {}).map(([key, value]) => [key.toLowerCase(), String(value || "").toLowerCase()]));
  return headers["sec-fetch-mode"] === "navigate" && headers["sec-fetch-dest"] === "document";
}

export function rssFeed(stories, now = new Date()) {
  const items = stories.map(story => `<item><title>${xml(story.headline)}</title><link>${xml(story.url)}</link><guid isPermaLink="true">${xml(story.url)}</guid><pubDate>${new Date(story.createdAt).toUTCString()}</pubDate><dc:creator>${xml(story.act)}</dc:creator><description>${xml(story.summary || summary(story.body, 200))}</description>${story.genres.map(genre => `<category>${xml(genre)}</category>`).join("")}</item>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>The Signal by DanzStak</title><link>${SIGNAL_SITE}/signal.html</link><atom:link href="${SIGNAL_API}/signal/rss" rel="self" type="application/rss+xml"/><description>News from independent artists on DanzStak: releases, tours, videos and scene news.</description><language>en</language><lastBuildDate>${now.toUTCString()}</lastBuildDate>${items}</channel></rss>`;
}

// deps:
//   db, commands { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand }, tableName
//   authenticate(event) → { userId } | null           (a signed-in member)
//   corsHeaders(event) → headers; allowedOrigins Set
//   epkOf(userId) → { epkId, act, genres[], hometown, photoKey, logoKey } | null   (the member's published EPK)
//   paused(userId) → boolean
//   readMedia(key) → { type, bytes } | null           (an EPK picture, for the article's photo and logo)
//   nameOf(userId) → the member's profile name, the byline when there is no published EPK
//   mediaUrl(key) → a short-lived link to the member's own EPK picture, for the writer's preview
//   newsletters() → [ { act, subject, preheader, picture, url, createdAt } ]   (public newsletters, the Mix ones)
//   wire() → [ { kind: "wire", headline, url, source, genres, photo, video, createdAt } ]   (signal-wire.mjs: headlines from
//            the music press, shown until members publish enough; a link out, never their text)
//   clock, random, log
export function createSignal({ db, commands, tableName, authenticate, corsHeaders, allowedOrigins, epkOf, paused = async () => false, readMedia = async () => null, mediaUrl = () => "", nameOf = async () => "", newsletters = async () => [], wire = async () => [], clock = Date.now, random = Math.random, log = () => {} }) {
  const { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand } = commands;
  const json = (event, statusCode, data, cache = "no-store") => ({ statusCode, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": cache }, body: JSON.stringify(data) });
  const plain = (statusCode, cache = "no-store") => ({ statusCode, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": cache, "x-content-type-options": "nosniff" }, body: statusCode === 404 ? "Not found" : "" });

  async function getStory(id) {
    if (!validStoryId(id)) return null;
    return (await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: SIGNAL_PARTITION }, tourId: { S: id } } }))).Item || null;
  }
  async function latest(limit = LIST_MAX) {
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: SIGNAL_PARTITION } }, ScanIndexForward: false, Limit: limit }));
    return (page.Items || []).map(item => publicStory(item, { withBody: false })).filter(Boolean);
  }
  async function mine(userId) {
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :u AND begins_with(tourId, :s)", ExpressionAttributeValues: { ":u": { S: userId }, ":s": { S: "SIGNAL#" } }, ScanIndexForward: false, Limit: 50 }));
    return (page.Items || []).map(item => ({ id: item.id?.S || "", createdAt: item.createdAt?.S || "" })).filter(entry => validStoryId(entry.id));
  }

  // GET /signal/stories?genre=: the front page. Stories and the public newsletters, newest first.
  async function stories(event) {
    const genre = oneLine(event.queryStringParameters?.genre, 40).toLowerCase();
    const [list, news] = await Promise.all([latest(), newsletters().catch(error => { log("Signal newsletters unavailable", error?.name || "Error"); return []; })]);
    const shown = genre ? list.filter(story => story.genres.some(value => value.toLowerCase() === genre)) : list;
    // The music press fills the page until members publish enough (owner 10 Dec 2026); it waits 3 s at most, and a
    // slow read carries on so the next visitor gets it.
    let press = [];
    if (wireOn([...list, ...news], clock())) {
      let timer;
      press = await Promise.race([wire().catch(error => { log("Signal wire unavailable", error?.name || "Error"); return []; }), new Promise(resolve => { timer = setTimeout(() => resolve([]), 3000); })]);
      clearTimeout(timer);
      if (genre) press = press.filter(item => (item.genres || []).some(value => value.toLowerCase() === genre));
    }
    return json(event, 200, { stories: shown, newsletters: genre ? [] : news.slice(0, 12), wire: press }, "public, max-age=60");
  }

  async function publish(event, session, body) {
    const { story, error } = cleanStory(body);
    if (error) return json(event, 400, { error });
    if (await paused(session.userId)) return json(event, 409, { error: "Your account is paused, so publishing is off for now." });
    // No EPK needed (owner 9 Dec 2026: "you dont need an epk to publish a news article"): a member with a published EPK
    // is credited as the act with its photo, logo, genres and town; anyone else by their profile name.
    const epk = await epkOf(session.userId).catch(() => null);
    const byline = epk?.act || await nameOf(session.userId).catch(() => "");
    if (!byline) return json(event, 409, { error: "Choose your name in Edit profile first: The Signal credits every story by name.", needsName: true });
    const now = clock(), since = now - 86400000;
    const recent = (await mine(session.userId)).filter(entry => Date.parse(entry.createdAt) > since);
    if (recent.length >= PER_DAY) return json(event, 429, { error: `That's ${PER_DAY} stories in 24 hours. The next one can go out tomorrow.` });
    const id = newStoryId(now, random), at = new Date(now).toISOString();
    const item = {
      userId: { S: SIGNAL_PARTITION }, tourId: { S: id }, ownerId: { S: session.userId }, id: { S: id },
      act: { S: oneLine(byline, 120) }, headline: { S: story.headline }, body: { S: story.body }, city: { S: story.city || oneLine(epk?.hometown || "", CITY_MAX) },
      kind: { S: story.kind }, language: { S: story.language }, link: { S: story.link }, epkId: { S: String(epk?.epkId || "") },
      genres: { S: JSON.stringify((epk?.genres || []).map(value => oneLine(value, 40)).filter(Boolean).slice(0, 4)) },
      photoKey: { S: String(epk?.photoKey || "") }, logoKey: { S: String(epk?.logoKey || "") }, createdAt: { S: at }, updatedAt: { S: at }
    };
    await db.send(new PutItemCommand({ TableName: tableName, Item: item }));
    await db.send(new PutItemCommand({ TableName: tableName, Item: { userId: { S: session.userId }, tourId: { S: SIGNAL_POINTER(id) }, id: { S: id }, createdAt: { S: at } } }));
    return json(event, 201, { story: publicStory(item) });
  }

  async function takeDown(event, session, id) {
    const item = await getStory(id);
    if (!item || item.ownerId?.S !== session.userId) return json(event, 404, { error: "That story isn't yours or isn't there." });
    await db.send(new DeleteItemCommand({ TableName: tableName, Key: { userId: { S: SIGNAL_PARTITION }, tourId: { S: id } } }));
    await db.send(new DeleteItemCommand({ TableName: tableName, Key: { userId: { S: session.userId }, tourId: { S: SIGNAL_POINTER(id) } } }));
    return json(event, 200, { removed: id });
  }

  async function mineRoute(event, session) {
    const [entries, epk, name] = await Promise.all([mine(session.userId), epkOf(session.userId).catch(() => null), nameOf(session.userId).catch(() => "")]);
    const items = await Promise.all(entries.slice(0, 20).map(entry => getStory(entry.id)));
    return json(event, 200, { stories: items.filter(item => item && item.ownerId?.S === session.userId).map(item => publicStory(item, { withBody: false })), act: epk?.act || name || "", photo: epk?.photoKey ? mediaUrl(epk.photoKey) : "", logo: epk?.logoKey ? mediaUrl(epk.logoKey) : "", hasEpk: Boolean(epk?.epkId), perDay: PER_DAY });
  }

  // GET /share/signal/<id> (the article), /share/signal/<id>/photo and /logo (its pictures, from the act's EPK).
  async function share(path) {
    const match = path.match(/^\/share\/signal\/([^/]+)(?:\/(photo|logo))?$/);
    if (!match) return plain(404);
    const item = await getStory(match[1]);
    if (!match[2]) return articlePage(publicStory(item));
    const key = item?.[`${match[2]}Key`]?.S || "";
    if (!key) return plain(404);
    const media = await readMedia(key).catch(() => null);
    if (!media || media.bytes.length > PHOTO_MAX_BYTES || !/^image\/(jpeg|png|webp|gif)$/i.test(media.type)) return plain(404);
    return { statusCode: 200, isBase64Encoded: true, headers: { "content-type": media.type.toLowerCase(), "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" }, body: Buffer.from(media.bytes).toString("base64") };
  }

  async function handle(event, method, path) {
    try {
      if (path.startsWith("/share/signal/")) return method === "GET" ? await share(path) : plain(405);
      if (path === "/signal/rss") {
        if (method !== "GET") return plain(405);
        // A person opening the feed in a browser goes to the front page, never raw code (owner 9 Dec: "Never land on
        // raw code"). Only a browser's own page load sends Sec-Fetch-Mode: navigate with Sec-Fetch-Dest: document;
        // news reader apps and Google don't, so they still get the feed.
        if (browserVisit(event)) return { statusCode: 302, headers: { location: `${SIGNAL_SITE}/signal.html`, "cache-control": "no-store", vary: "Sec-Fetch-Mode, Sec-Fetch-Dest" }, body: "" };
        const list = await latest();
        return { statusCode: 200, headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=300", vary: "Sec-Fetch-Mode, Sec-Fetch-Dest", "x-content-type-options": "nosniff" }, body: rssFeed(list, new Date(clock())) };
      }
      if (path === "/signal/stories" && method === "GET") return await stories(event);
      const one = path.match(/^\/signal\/story\/([^/]+)$/);
      if (one) {
        if (method !== "GET") return json(event, 405, { error: "Method not allowed." });
        const story = publicStory(await getStory(one[1]));
        return story ? json(event, 200, { story }, "public, max-age=60") : json(event, 404, { error: "This story isn't on The Signal." });
      }
      const remove = path.match(/^\/signal\/stories\/([^/]+)$/);
      if (path !== "/signal/stories" && path !== "/signal/mine" && !remove) return null;
      if (method !== "GET") {
        const origin = event.headers?.origin || event.headers?.Origin || "";
        if (!allowedOrigins.has(origin)) return json(event, 403, { error: "Forbidden." });
      }
      const session = await authenticate(event);
      if (!session?.userId) return json(event, 401, { error: "Sign in first." });
      if (path === "/signal/mine") return method === "GET" ? await mineRoute(event, session) : json(event, 405, { error: "Method not allowed." });
      if (remove) return method === "DELETE" ? await takeDown(event, session, remove[1]) : json(event, 405, { error: "Method not allowed." });
      if (method !== "POST") return json(event, 405, { error: "Method not allowed." });
      let body;
      try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { body = null; }
      if (!body || typeof body !== "object") return json(event, 400, { error: "Bad request." });
      return await publish(event, session, body);
    } catch (error) {
      log("The Signal unavailable", error?.name || "Error");
      return path.startsWith("/share/") || path === "/signal/rss" ? plain(503) : json(event, 503, { error: "That didn't work just now. Try again in a minute." });
    }
  }

  return { handle };
}
