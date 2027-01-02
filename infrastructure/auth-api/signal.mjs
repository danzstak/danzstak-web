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
//
// Translation (owner 11 Dec 2026: "Along with Danzstak members articles translated"): a reader whose language differs
// from the story's reads it in their own language (Amazon Translate), marked "Translated from …" with a link to the
// original. Each story is translated once per language and kept on its record (tr_<language>, with a hash of the words
// it was made from, so an edit translates again); a slow translation never holds the page: it shows the original.
import { createHash } from "node:crypto";
import { sceneRowCount, mixOutlets } from "./signal-feeds.mjs";
import { DANZSTAK_LOGO, DRAWN_COVERS, HELD_ISSUE, ISSUE_SEEDS, heldMonth, SIGNAL_CARD, SIGNAL_MARK, deck, issueMonth, startsWithDateline, issueNumber, kindCounts, lastDay, monthBounds, nextMonth, pacificMonth, pickCover, pickEditor, points, storyIssue } from "./signal-issues.mjs";

export const SIGNAL_PARTITION = "signal";
export const ISSUE_PARTITION = "signal-issue";
export const SIGNAL_POINTER = id => `SIGNAL#${id}`;
export const SIGNAL_SITE = "https://danzstak.com";
export const SIGNAL_API = "https://api.danzstak.com";
export const KINDS = ["release", "tour", "video", "signing", "news"];
export const LANGUAGES = ["en", "it", "fr", "es", "de", "pt"];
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

// A story's words with each web address made a link a reader can tap. Punctuation after an address stays outside it.
// A member's link out of DanzStak carries nofollow ugc, so The Signal vouches for nothing a member pasted in.
export function linkedText(text, { own = false } = {}) {
  return String(text ?? "").split(/(https:\/\/[^\s<>"']+)/).map((piece, index) => {
    if (index % 2 === 0) return escapeHtml(piece);
    const tail = (piece.match(piece.includes("(") ? /[.,;:!?\]]+$/ : /[.,;:!?)\]]+$/) || [""])[0], url = piece.slice(0, piece.length - tail.length);
    if (!httpsLink(url)) return escapeHtml(piece);
    const away = url.startsWith(`${SIGNAL_SITE}/`) ? "" : ` rel="${own ? "noopener" : "nofollow ugc noopener"}" target="_blank"`;
    // Shown without "https://", with a place to wrap after each slash, so a phone doesn't cut a name in half.
    return `<a href="${escapeHtml(url)}"${away}>${escapeHtml(url.replace(/^https:\/\//i, "")).replace(/\//g, "/<wbr>")}</a>${escapeHtml(tail)}`;
  }).join("");
}

// What the member typed, checked. Returns { story } or { error }.
// bodyMax: DanzStak's own weekly update runs longer than a member's story (official-publicity.mjs).
export function cleanStory(input, { bodyMax = BODY_MAX } = {}) {
  const headline = oneLine(input?.headline, HEADLINE_MAX + 1);
  const body = bodyText(input?.body);
  const city = oneLine(input?.city, CITY_MAX + 1);
  const kind = String(input?.kind || "");
  const language = String(input?.language || "en").slice(0, 2).toLowerCase();
  const link = String(input?.link || "").trim();
  if (headline.length < HEADLINE_MIN) return { error: "Write a headline: one line that says what happened." };
  if (headline.length > HEADLINE_MAX) return { error: `Keep the headline to ${HEADLINE_MAX} characters.` };
  if (body.length < BODY_MIN) return { error: "Write a few sentences: who, what, when and where." };
  if (body.length > bodyMax) return { error: `Keep the story to ${bodyMax} characters.` };
  if (city.length > CITY_MAX) return { error: "Keep the town short." };
  if (!KINDS.includes(kind)) return { error: "Pick what the news is about." };
  if (link && !httpsLink(link)) return { error: "The link has to start with https://." };
  return { story: { headline, body, city, kind, language: LANGUAGES.includes(language) ? language : "en", link: httpsLink(link) } };
}

// A YouTube video's id from a story's link (youtu.be, watch?v=, shorts, live, embed), or "".
export function youtubeId(link) {
  try {
    const url = new URL(String(link || "")), host = url.hostname.replace(/^(www|m|music)\./, "");
    const id = host === "youtu.be" ? url.pathname.slice(1).split("/")[0] : host === "youtube.com" ? (url.searchParams.get("v") || (url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1] || "") : "";
    return /^[\w-]{11}$/.test(id) ? id : "";
  } catch { return ""; }
}
// Owner 11 Dec: "The videos should have the preview", "Not the signals placeholder": a story with a YouTube video shows
// the video's own frame (YouTube's preview picture) wherever it has no photo of its own, link previews included.
export const videoFrame = link => { const id = youtubeId(link); return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : ""; };

// A stored story as the open web sees it (never the author's account id).
// The kind of byline: "signal" (The Signal's own stories), "danzstak" (DanzStak's own updates) or "" (a member's).
// A stored `official` wins (SIGNAL-OFFICIAL sets it); before that, The Signal's stories carry the Signal mark and both
// are written by an owner account under that name.
export function bylineOf(item, officials) {
  const stored = item?.official?.S;
  if (stored === "signal" || stored === "danzstak") return stored;
  const act = item?.act?.S || "", owner = item?.ownerId?.S || "";
  const official = Boolean(officials?.has?.(owner));
  if (act === "The Signal" && (official || String(item?.photoKey?.S || "").startsWith("signal/official/"))) return "signal";
  if (act === "DanzStak" && official) return "danzstak";
  return "";
}

// A stored story as the open web sees it (never the author's account id).
// picture: the first that exists of the story's photo (from the EPK), its YouTube video's frame, the EPK logo, the author's profile picture, the
// Signal mark (The Signal's stories), the DanzStak logo (DanzStak updates), The Signal's own card (spec 58).
export function publicStory(item, { withBody = true, officials = null } = {}) {
  if (!item || !validStoryId(item.id?.S)) return null;
  let genres = [];
  try { genres = JSON.parse(item.genres?.S || "[]").filter(value => typeof value === "string").slice(0, 4); } catch { genres = []; }
  const id = item.id.S, version = String(item.updatedAt?.S || item.createdAt?.S || "").replace(/\D/g, "").slice(0, 14);
  const byline = bylineOf(item, officials);
  const own = name => item[`${name}Key`]?.S ? `${SIGNAL_API}/share/signal/${id}/${name}?v=${version}` : "";
  const body = item.body?.S || "";
  const story = {
    id, url: storyLink(id), act: item.act?.S || "", headline: item.headline?.S || "", city: item.city?.S || "", kind: item.kind?.S || "news",
    language: item.language?.S || "en", genres, createdAt: item.createdAt?.S || "", updatedAt: item.updatedAt?.S || "",
    link: httpsLink(item.link?.S), epk: /^[a-z0-9-]{3,64}$/i.test(item.epkId?.S || "") ? `${SIGNAL_SITE}/e/${item.epkId.S}` : "",
    photo: own("photo"), logo: own("logo"), byline, issue: storyIssue(item.createdAt?.S || ""), deck: deck(body)
  };
  story.video = videoFrame(story.link);
  // A DanzStak update published with logo "off" wears no DanzStak logo: The Signal's own card stands in where a picture is
  // needed (share cards, lists), and the article page shows none at its top.
  const noLogo = byline === "danzstak" && item.noLogo?.BOOL === true;
  story.picture = story.photo || story.video || story.logo || own("avatar") || (byline === "signal" ? SIGNAL_MARK : byline === "danzstak" && !noLogo ? DANZSTAK_LOGO : SIGNAL_CARD);
  if (noLogo) story.noLogo = true;
  if (byline === "danzstak") story.points = points(body);
  if (withBody) story.body = body;
  else story.summary = summary(body, 200);
  if (LANGUAGES.includes(item.translatedFrom?.S)) story.translatedFrom = item.translatedFrom.S;
  return story;
}

export function summary(text, max = 160) {
  const flat = String(text || "").replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1), space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

// The frame words of the article and issue pages, in the story's own language (spec 58: en/it/fr/es/de).
const PAGE_WORDS = {
  en: { translatedFrom: "Translated from {language}", readOriginal: "Read the original", shareStory: "Share this story", email: "Email", by: "By {act}", published: "Published by The Signal by DanzStak", epk: "{act}'s EPK", book: "Book {act}", more: "More from The Signal", moreIssue: "More from Issue {n}", link: "Listen, watch or read more", about: "About", contact: "Contact", rss: "RSS", backIssues: "Back issues", publishYour: "Publish your story", home: "The Signal by DanzStak", issue: "Issue {n}", cover: "Cover story", editors: "From the editors", update: "DanzStak update", courtesy: "Courtesy of {act}", inThisIssue: "In this issue", thisIssue: "This month's issue", readCover: "Read the cover story", stories: "{n} stories", story: "1 story", noStories: "No stories in this issue.", by_line: "by DanzStak · independent music, monthly", kinds: { release: "Release", tour: "Tour and shows", video: "Video", signing: "Signing", news: "News" } },
  it: { translatedFrom: "Tradotto da: {language}", readOriginal: "Leggi l'originale", shareStory: "Condividi questa notizia", email: "Email", by: "Di {act}", published: "Pubblicato da The Signal by DanzStak", epk: "EPK di {act}", book: "Prenota {act}", more: "Altro da The Signal", moreIssue: "Altro dal numero {n}", link: "Ascolta, guarda o leggi di più", about: "Chi siamo", contact: "Contatti", rss: "RSS", backIssues: "Numeri arretrati", publishYour: "Pubblica la tua notizia", home: "The Signal by DanzStak", issue: "Numero {n}", cover: "Storia di copertina", editors: "Dalla redazione", update: "Novità DanzStak", courtesy: "Per gentile concessione di {act}", inThisIssue: "In questo numero", thisIssue: "Il numero del mese", readCover: "Leggi la storia di copertina", stories: "{n} notizie", story: "1 notizia", noStories: "Nessuna notizia in questo numero.", by_line: "by DanzStak · musica indipendente, ogni mese", kinds: { release: "Uscita", tour: "Tour e concerti", video: "Video", signing: "Contratto", news: "Notizie" } },
  fr: { translatedFrom: "Traduit de : {language}", readOriginal: "Lire l'original", shareStory: "Partager cet article", email: "E-mail", by: "Par {act}", published: "Publié par The Signal by DanzStak", epk: "EPK de {act}", book: "Booker {act}", more: "Plus de The Signal", moreIssue: "Plus du numéro {n}", link: "Écouter, regarder ou lire la suite", about: "À propos", contact: "Contact", rss: "RSS", backIssues: "Anciens numéros", publishYour: "Publier votre actu", home: "The Signal by DanzStak", issue: "Numéro {n}", cover: "En couverture", editors: "L'édito", update: "Nouveautés DanzStak", courtesy: "Avec l'aimable autorisation de {act}", inThisIssue: "Dans ce numéro", thisIssue: "Le numéro du mois", readCover: "Lire l'article de couverture", stories: "{n} articles", story: "1 article", noStories: "Aucun article dans ce numéro.", by_line: "by DanzStak · musique indépendante, chaque mois", kinds: { release: "Sortie", tour: "Tournée et concerts", video: "Vidéo", signing: "Signature", news: "Actualité" } },
  es: { translatedFrom: "Traducido de: {language}", readOriginal: "Leer el original", shareStory: "Comparte esta noticia", email: "Correo", by: "Por {act}", published: "Publicado por The Signal by DanzStak", epk: "EPK de {act}", book: "Contrata a {act}", more: "Más de The Signal", moreIssue: "Más del número {n}", link: "Escucha, mira o lee más", about: "Quiénes somos", contact: "Contacto", rss: "RSS", backIssues: "Números anteriores", publishYour: "Publica tu noticia", home: "The Signal by DanzStak", issue: "Número {n}", cover: "Portada", editors: "De la redacción", update: "Novedades de DanzStak", courtesy: "Cortesía de {act}", inThisIssue: "En este número", thisIssue: "El número del mes", readCover: "Lee la historia de portada", stories: "{n} noticias", story: "1 noticia", noStories: "No hay noticias en este número.", by_line: "by DanzStak · música independiente, cada mes", kinds: { release: "Lanzamiento", tour: "Gira y conciertos", video: "Vídeo", signing: "Fichaje", news: "Noticias" } },
  de: { translatedFrom: "Übersetzt aus: {language}", readOriginal: "Original lesen", shareStory: "Diese Story teilen", email: "E-Mail", by: "Von {act}", published: "Veröffentlicht von The Signal by DanzStak", epk: "EPK von {act}", book: "{act} buchen", more: "Mehr von The Signal", moreIssue: "Mehr aus Ausgabe {n}", link: "Hören, ansehen oder weiterlesen", about: "Über uns", contact: "Kontakt", rss: "RSS", backIssues: "Frühere Ausgaben", publishYour: "Deine News veröffentlichen", home: "The Signal by DanzStak", issue: "Ausgabe {n}", cover: "Titelgeschichte", editors: "Von der Redaktion", update: "DanzStak-Update", courtesy: "Mit freundlicher Genehmigung von {act}", inThisIssue: "In dieser Ausgabe", thisIssue: "Die Ausgabe des Monats", readCover: "Titelgeschichte lesen", stories: "{n} Storys", story: "1 Story", noStories: "Keine Storys in dieser Ausgabe.", by_line: "by DanzStak · unabhängige Musik, monatlich", kinds: { release: "Veröffentlichung", tour: "Tour und Konzerte", video: "Video", signing: "Signing", news: "News" } },
  pt: { translatedFrom: "Traduzido de: {language}", readOriginal: "Ler o original", shareStory: "Compartilhe esta notícia", email: "E-mail", by: "Por {act}", published: "Publicado pela The Signal by DanzStak", epk: "EPK de {act}", book: "Contrate {act}", more: "Mais da The Signal", moreIssue: "Mais da edição {n}", link: "Ouça, assista ou leia mais", about: "Quem somos", contact: "Contato", rss: "RSS", backIssues: "Edições anteriores", publishYour: "Publique sua notícia", home: "The Signal by DanzStak", issue: "Edição {n}", cover: "Capa", editors: "Da redação", update: "Novidades do DanzStak", courtesy: "Cortesia de {act}", inThisIssue: "Nesta edição", thisIssue: "A edição do mês", readCover: "Leia a matéria de capa", stories: "{n} notícias", story: "1 notícia", noStories: "Não há notícias nesta edição.", by_line: "by DanzStak · música independente, todo mês", kinds: { release: "Lançamento", tour: "Turnê e shows", video: "Vídeo", signing: "Contrato", news: "Notícias" } }
};
export const pageWords = language => PAGE_WORDS[language] || PAGE_WORDS.en;
// A language's own name in the reader's language ("italiano" for an Italian reader of an Italian story is never shown:
// a translated story is always from another language).
export const languageName = (code, reader) => { try { return new Intl.DisplayNames([reader || "en"], { type: "language" }).of(code) || code; } catch { return code; } };
const DATE_LOCALE = { en: "en-GB", it: "it-IT", fr: "fr-FR", es: "es-ES", de: "de-DE", pt: "pt-BR" };
const longDate = (iso, language) => { try { return new Date(iso).toLocaleDateString(DATE_LOCALE[language] || "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Los_Angeles" }); } catch { return ""; } };
const monthName = (month, language) => { try { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(DATE_LOCALE[language] || "en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); } catch { return month; } };
const fill = (text, values) => String(text).replace(/\{(\w+)\}/g, (all, name) => name in values ? String(values[name]) : all);
const two = n => String(n).padStart(2, "0");
// A cover line is short: the part of the headline before its colon, when that part says enough on its own.
export const coverLine = headline => { const head = String(headline || "").split(/:\s/)[0]; return head.length >= 8 && head.length < String(headline || "").length ? head : String(headline || ""); };
// The Signal's mast "I" (spec 58: a tapered stem, a dot on top and two pairs of waves; the outer pair at 55%). One inline
// SVG, so it scales with the wordmark; the same drawing is in signal.html.
export const MAST_SVG = '<svg class="sg-mastI" viewBox="-30 -8 180 208" aria-hidden="true" focusable="false"><path d="M44 200 L50 70 H70 L76 200 Z" fill="currentColor"/><circle cx="60" cy="48" r="17" fill="#e10600"/><path d="M31 20a40 40 0 0 0 0 56M89 20a40 40 0 0 1 0 56" stroke="#e10600" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M10 2a66 66 0 0 0 0 92M110 2a66 66 0 0 1 0 92" stroke="#e10600" stroke-width="12" fill="none" stroke-linecap="round" opacity=".55"/></svg>';
const WORDMARK = `<span class="sg-wm" translate="no">The S${MAST_SVG}<span class="sg-sr">i</span>gnal<span class="sg-dot">.</span></span>`;
export const SIGNAL_CSS = `${SIGNAL_SITE}/assets/signal.css?v=25`;

// The NewsArticle structured data; every value is also on the visible page (Google's rule for structured data).
export function articleJsonLd(story) {
  const data = {
    "@context": "https://schema.org", "@type": "NewsArticle", headline: story.headline, datePublished: story.createdAt, dateModified: story.updatedAt || story.createdAt,
    mainEntityOfPage: story.url, url: story.url, inLanguage: story.language, articleSection: (PAGE_WORDS.en.kinds[story.kind] || "News"),
    author: [story.byline === "danzstak" ? { "@type": "Organization", name: "DanzStak", url: SIGNAL_SITE } : { "@type": "MusicGroup", name: story.act, ...(story.epk ? { url: story.epk } : {}) }],
    publisher: { "@type": "NewsMediaOrganization", name: "The Signal by DanzStak", url: `${SIGNAL_SITE}/signal.html`, logo: { "@type": "ImageObject", url: `${SIGNAL_SITE}/assets/favicon-512.png` } },
    ...(story.city ? { dateline: story.city } : {}),
    ...(story.picture ? { image: [story.picture] } : {}),
    description: story.deck || summary(story.body, 160)
  };
  // "</" inside JSON must not end the script element.
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

const head = ({ title, description, url, image, imageSize, imageAlt, type, extra = "" }) => {
  const meta = (attribute, key, value) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`;
  return [
    `<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">`,
    `<title>${escapeHtml(title)}</title>`, `<link rel="canonical" href="${escapeHtml(url)}">`,
    `<link rel="alternate" type="application/rss+xml" title="The Signal by DanzStak" href="${SIGNAL_API}/signal/rss">`,
    meta("name", "description", description), meta("property", "og:type", type), meta("property", "og:site_name", "The Signal by DanzStak"),
    meta("property", "og:title", title.replace(/ \| The Signal by DanzStak$/, "")), meta("property", "og:description", description), meta("property", "og:url", url),
    meta("property", "og:image", image), meta("property", "og:image:secure_url", image),
    ...(imageSize ? [meta("property", "og:image:width", imageSize[0]), meta("property", "og:image:height", imageSize[1])] : []),
    meta("property", "og:image:alt", imageAlt),
    extra,
    meta("name", "twitter:card", "summary_large_image"), meta("name", "twitter:title", title.replace(/ \| The Signal by DanzStak$/, "")), meta("name", "twitter:description", description), meta("name", "twitter:image", image),
    `<link rel="icon" href="${SIGNAL_SITE}/assets/favicon-32.png?v=3" sizes="32x32" type="image/png">`,
    `<link rel="stylesheet" href="${SIGNAL_CSS}">`
  ].join("");
};
const frameTop = (words, issue, month, language) => `<div class="sg-util"><a href="${SIGNAL_SITE}/signal.html">${escapeHtml(fill(words.issue, { n: issue }))}<span class="sg-util__dot"> ·</span><b>${escapeHtml(monthName(month, language))}</b></a><a class="sg-util__go" href="${SIGNAL_SITE}/signal.html#write">${escapeHtml(words.publishYour)}</a></div>`
  + `<header class="signal-masthead signal-masthead--small"><a class="signal-masthead__link" href="${SIGNAL_SITE}/signal.html"><img class="signal-logo__img" src="${SIGNAL_SITE}/assets/signal/the-signal-masthead.png" width="966" height="358" alt="The Signal by DanzStak"></a></header>`;
const frameFoot = words => `<footer class="signal-foot sg-foot"><a class="sg-foot__mark" href="${SIGNAL_SITE}/signal.html" aria-label="The Signal">${WORDMARK}</a><nav class="sg-foot__links"><a href="${SIGNAL_SITE}/signal.html#about">${escapeHtml(words.about)}</a><a href="${SIGNAL_SITE}/signal.html#contact">${escapeHtml(words.contact)}</a><a href="${SIGNAL_API}/signal/rss">${escapeHtml(words.rss)}</a><a href="${SIGNAL_SITE}/signal.html#write">${escapeHtml(words.publishYour)}</a><a href="${SIGNAL_SITE}/signal.html#back">${escapeHtml(words.backIssues)}</a></nav></footer>`;
const kicker = (story, words, { cover, editor } = {}) => [cover ? words.cover : "", story.byline === "danzstak" ? words.update : editor ? words.editors : (words.kinds[story.kind] || words.kinds.news), ...story.genres].filter(Boolean).join(" · ");
const row = (story, words) => `<li class="sg-more__row"><a href="${escapeHtml(story.url)}"><img class="sg-more__pic" src="${escapeHtml(story.picture)}" alt="" width="96" height="96" loading="lazy"><span><span class="sg-k">${escapeHtml(story.byline === "danzstak" ? words.update : words.kinds[story.kind] || words.kinds.news)}</span><span class="sg-more__h" lang="${escapeHtml(story.language)}">${escapeHtml(story.headline)}</span><span class="sg-b">${escapeHtml(fill(words.by, { act: story.act }))}</span></span></a></li>`;

// Share links for a page (owner 11 Dec: "make it easy to share this needs to spread around"): each opens that site's own
// share page with our link; no buttons of theirs are loaded, nothing is tracked.
export function shareLinks(url, title) {
  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  return [
    ["facebook", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["x", "X", `https://x.com/intent/post?url=${u}&text=${t}`],
    ["whatsapp", "WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`],
    ["email", "", `mailto:?subject=${t}&body=${encodeURIComponent(`${title}\n${url}`)}`]
  ];
}
const shareBar = (url, title, words) => `<nav class="sg-sharebar" aria-label="${escapeHtml(words.shareStory)}"><span class="sg-sharebar__l">${escapeHtml(words.shareStory)}</span>`
  + shareLinks(url, title).map(([id, name, href]) => `<a class="sg-sharebar__a sg-sharebar__a--${id}" href="${escapeHtml(href)}" target="_blank" rel="noopener">${escapeHtml(name || words.email)}</a>`).join("")
  + `</nav>`;

// Products a story names, each with its own logo at the end of the article (owner 19 Dec: "Always have the logo when
// mentioning products"; 20 Dec: "use Sigmunds face when Sigmund is mentioned", "And products logos on others. And put
// Sigmunds logo at the end of the article that mentioned Sigmund"). Only products with a logo of their own are listed.
export const SIGNAL_ICON = `${SIGNAL_SITE}/assets/signal/the-signal-i.svg`;
export const PRODUCT_MARKS = [
  { id: "sigmund", name: "Sigmund", test: /\bSigmund\b/i, logo: `${SIGNAL_SITE}/assets/sigmund-face.jpg`, logoSize: [120, 120], logoRound: true, src: `${SIGNAL_SITE}/assets/sigmund-connector/icon-192.png` },
  { id: "bazaar", name: "DanzStak Bazaar", test: /\bBazaar\b/i, logo: `${SIGNAL_SITE}/assets/bazaar/the-bazaar-logo.png`, logoSize: [1200, 405], src: `${SIGNAL_SITE}/assets/bazaar/the-bazaar-mark.png` },
  // Owner 20 Dec: "Every product article should have this". SYNC and the Store have a phone icon but no wide logo, so the
  // top shows the icon beside the product's name. SYNC matches only in capitals or as "DanzStak Sync", so a story about
  // a sync licence doesn't count; the Store only as "DanzStak Store" or "DanzStak Shop".
  { id: "sync", name: "SYNC by DanzStak", test: /\bSYNC\b|\bDanzStak Sync\b/, src: `${SIGNAL_SITE}/assets/sync-icon-192.png` },
  { id: "store", name: "DanzStak Store", test: /\bDanzStak (?:Store|Shop)\b/i, src: `${SIGNAL_SITE}/assets/shop-icon-192.png` },
  // Owner 20 Dec: "You can make logos & icons for the other products", "EPK and Ai EPK don't need 2 logos just the one
  // for both", "Yes use the logos and icons for the articles. Need to get users to recognize the icons". Same family as
  // SYNC and the Store: orange on black. The Stage and EPK match only as written (capitals); newsletters only with
  // DanzStak in front, so the plain word doesn't count.
  { id: "stage", name: "The Stage", test: /\bThe Stage\b/, src: `${SIGNAL_SITE}/assets/products/stage-icon-192.png` },
  { id: "epk", name: "EPK", test: /\bEPKs?\b/, src: `${SIGNAL_SITE}/assets/products/epk-icon-192.png` },
  { id: "newsletters", name: "Newsletters", test: /\bDanzStak Newsletters?\b/i, src: `${SIGNAL_SITE}/assets/products/newsletters-icon-192.png` }
];
// Owner 20 Dec: "The product article should have the full logo at the beginning of the article and the small icon at the
// end of the article."
const brandHtml = story => {
  const marks = productMarks(story);
  return marks.length ? `<p class="sg-art__brand">${marks.map(mark => (mark.logo ? `<img class="sg-art__brandlogo sg-art__brandlogo--${mark.id}${mark.logoRound ? " sg-art__brandlogo--face" : ""}" src="${escapeHtml(mark.logo)}" alt="${escapeHtml(mark.name)}" width="${mark.logoSize[0]}" height="${mark.logoSize[1]}" decoding="async">` : `<span class="sg-art__lockup sg-art__lockup--${mark.id}"><img src="${escapeHtml(mark.src)}" alt="" width="56" height="56" decoding="async"><span>${escapeHtml(mark.name)}</span></span>`)).join("")}</p>` : "";
};
export function productMarks(story) {
  const text = [story?.headline, story?.deck, story?.body].filter(Boolean).join("\n");
  return PRODUCT_MARKS.filter(mark => mark.test.test(text));
}
const marksHtml = story => {
  const marks = productMarks(story);
  return marks.length ? `<p class="sg-art__marks">${marks.map(mark => `<span class="sg-art__mark sg-art__mark--${mark.id}"><img src="${escapeHtml(mark.src)}" alt="${escapeHtml(mark.name)}" width="60" height="60" decoding="async"></span>`).join("")}</p>` : "";
};

// The article page for GET /share/signal/<id> (danzstak.com/signal/<id> through an Amplify 200 rewrite): the article
// itself, readable by people and by crawlers, not a redirect. story: publicStory() or null. context: { cover, editor,
// month, more } from the story's issue.
export const OFFICIAL_SCRIPT = `${SIGNAL_SITE}/assets/signal-official.js?v=1`;
// A headline should never fill the phone: longer headlines get smaller type, so the
// title stays under about a third of a phone screen (owner, 30 Dec 2026).
export const headlineSize = headline => { const n = String(headline || "").length; return n > 90 ? " signal-headline--longer" : n > 55 ? " signal-headline--long" : ""; };

export function articlePage(story, context = {}) {
  if (!story) {
    const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>The Signal by DanzStak</title><link rel="stylesheet" href="${SIGNAL_CSS}"></head><body class="signal-page sg"><main class="sg-art"><p class="signal-gone">This story isn't on The Signal any more.</p><p><a class="signal-home" href="${SIGNAL_SITE}/signal.html">The Signal by DanzStak</a></p></main></body></html>`;
    return { statusCode: 404, headers: htmlHeaders("no-store"), body };
  }
  const words = pageWords(story.language);
  const say = (text, act) => text.replace("{act}", act);
  const month = context.month || heldMonth(pacificMonth(story.createdAt)) || "2026-12";
  const description = story.deck || summary(story.body, 160);
  const paragraphs = story.body.split(/\n{2,}/).map(part => part.trim()).filter(Boolean);
  const dateline = story.city && !startsWithDateline(paragraphs[0]) ? `<span class="signal-dateline">${escapeHtml(story.city.toUpperCase())}</span> — ` : "";
  const bodyHtml = paragraphs.map((part, index) => `<p>${index === 0 ? dateline : ""}${linkedText(part, { own: Boolean(story.byline) }).replace(/\n/g, "<br>")}</p>`).join("");
  const headHtml = head({
    title: `${story.headline} | The Signal by DanzStak`, description, url: story.url, image: story.picture, type: "article", imageAlt: `${story.act}: ${story.headline}`,
    extra: `<meta property="article:published_time" content="${escapeHtml(story.createdAt)}"><meta property="article:modified_time" content="${escapeHtml(story.updatedAt || story.createdAt)}"><script type="application/ld+json">${articleJsonLd(story)}</script>`
  });
  // A story with no logo or photo of its own wears The Signal's transmitting I in the byline circle, never the wide share card
  // squeezed into it (owner 20 Dec, of that circle: "You can do better").
  // Owner 20 Dec: "Just the I transmitting the signal should be the icon".
  const badge = story.logo || ([SIGNAL_CARD, SIGNAL_MARK].includes(story.picture) ? SIGNAL_ICON : story.picture);
  const badgeClass = badge === SIGNAL_ICON ? "sg-art__logo sg-art__logo--mark" : "sg-art__logo";
  const where = [story.city, `${fill(words.issue, { n: story.issue })}, ${monthName(month, story.language)}`].filter(Boolean).join(" · ");
  const links = [
    story.epk ? `<a class="signal-button signal-button--go" href="${escapeHtml(story.epk)}">${escapeHtml(say(words.book, story.act))}</a>` : "",
    story.epk ? `<a class="signal-button" href="${escapeHtml(story.epk)}">${escapeHtml(say(words.epk, story.act))}</a>` : "",
    story.link ? `<a class="signal-button signal-button--quiet" href="${escapeHtml(story.link)}" rel="noopener">${escapeHtml(words.link)}</a>` : ""
  ].join("");
  const more = (context.more || []).filter(entry => entry.id !== story.id).slice(0, 4);
  const body = `<!doctype html><html lang="${escapeHtml(story.language)}"><head>${headHtml}</head><body class="signal-page sg">`
    + frameTop(words, story.issue, month, story.language)
    + `<main class="sg-art"><article>`
    + `<p class="signal-kicker sg-art__kicker">${escapeHtml(kicker(story, words, { cover: context.cover === story.id, editor: context.editor === story.id }))}</p>`
    + `<h1 class="signal-headline${headlineSize(story.headline)}">${escapeHtml(story.headline)}</h1>`
    + (story.deck ? `<p class="sg-art__deck">${escapeHtml(story.deck)}</p>` : "")
    + (story.translatedFrom ? `<p class="sg-art__tr">${escapeHtml(fill(words.translatedFrom, { language: languageName(story.translatedFrom, story.language) }))} · <a href="${escapeHtml(`${SIGNAL_API}/share/signal/${story.id}?original=1`)}" lang="${escapeHtml(story.translatedFrom)}">${escapeHtml(pageWords(story.translatedFrom).readOriginal)}</a></p>` : "")
    + (story.noLogo ? "" : brandHtml(story))
    + `<div class="signal-meta sg-art__by">${story.noLogo ? "" : `<img class="${badgeClass}" src="${escapeHtml(badge)}" alt="" width="56" height="56">`}<span><span class="signal-meta__by">${escapeHtml(say(words.by, story.act))}</span><span class="sg-art__where">${escapeHtml(where)} · <time datetime="${escapeHtml(story.createdAt)}">${escapeHtml(longDate(story.createdAt, story.language))}</time></span></span></div>`
    + (story.photo && !story.byline ? `<figure class="signal-photo sg-art__photo"><img src="${escapeHtml(story.photo)}" alt="${escapeHtml(story.act)}"><figcaption>${escapeHtml(say(words.courtesy, story.act))}</figcaption></figure>` : "")
    + `<div class="signal-body">${bodyHtml}</div>`
    + marksHtml(story)
    + (links ? `<p class="signal-links">${links}</p>` : "")
    + shareBar(story.url, story.headline, words)
    // Only DanzStak's own updates carry this script: it asks the server whether the reader is an owner, and shows Take down.
    + (story.byline === "danzstak" ? `<div id="sgOfficial" data-story="${escapeHtml(story.id)}" hidden></div><script src="${OFFICIAL_SCRIPT}" defer></script>` : "")
    + `<p class="signal-published">${escapeHtml(words.published)}</p>`
    + `</article>`
    + (more.length ? `<section class="sg-more"><h2 class="sg-h">${escapeHtml(fill(words.moreIssue, { n: story.issue }))}</h2><ul>${more.map(entry => row(entry, words)).join("")}</ul></section>` : "")
    + `</main>`
    + frameFoot(words)
    + `</body></html>`;
  const headers = htmlHeaders("public, max-age=300");
  if (story.byline === "danzstak") headers["content-security-policy"] += `; script-src ${OFFICIAL_SCRIPT.split("?")[0]}; connect-src ${SIGNAL_API}`;
  return { statusCode: 200, headers: { ...headers, vary: "Accept-Language" }, body };
}

// A back issue's page (danzstak.com/signal/issue/<n>): the cover, the contents with links, read-only. Its link preview
// is the issue's 1080×1350 cover. view: issueView() or null; language: the reader's.
export function issuePage(view, language = "en") {
  const words = pageWords(language);
  if (!view) {
    const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>The Signal by DanzStak</title><link rel="stylesheet" href="${SIGNAL_CSS}"></head><body class="signal-page sg"><main class="sg-art"><p class="signal-gone">That issue of The Signal isn't out.</p><p><a class="signal-home" href="${SIGNAL_SITE}/signal.html">The Signal by DanzStak</a></p></main></body></html>`;
    return { statusCode: 404, headers: htmlHeaders("no-store"), body };
  }
  const { issue, cover, contents } = view;
  const title = `${fill(words.issue, { n: issue.number })}, ${monthName(issue.month, language)} | The Signal by DanzStak`;
  const drawn = DRAWN_COVERS[issue.number];
  const image = drawn || cover?.picture || SIGNAL_CARD;
  const url = `${SIGNAL_SITE}/signal/issue/${issue.number}`;
  const description = cover ? `${cover.headline}. ${contents.length === 1 ? words.story : fill(words.stories, { n: contents.length })}.` : words.noStories;
  const headHtml = head({ title, description, url, image, imageSize: drawn ? [1080, 1350] : null, imageAlt: title.replace(/ \| The Signal by DanzStak$/, ""), type: "website" });
  const coverHtml = `<div class="sg-mag${cover?.photo ? "" : " sg-mag--type"}${cover?.byline ? " sg-mag--mark" : ""}">${cover?.photo ? `<img class="sg-mag__pic" src="${escapeHtml(cover.photo)}" alt="">` : ""}<div class="sg-mag__mt">${WORDMARK}</div><div class="sg-mag__mi"><span>${escapeHtml(fill(words.issue, { n: two(issue.number) }))}</span><span>${escapeHtml(monthName(issue.month, language))}</span></div>`
    + (cover ? `<div class="sg-mag__cl"><span class="sg-mag__k">${escapeHtml(words.cover)}</span><h2 class="sg-mag__h${coverLine(cover.headline).length > 28 ? " sg-mag__h--long" : ""}" lang="${escapeHtml(cover.language)}">${escapeHtml(coverLine(cover.headline))}</h2>${cover.deck ? `<p class="sg-mag__d">${escapeHtml(cover.deck)}</p>` : ""}</div>` : "") + `</div>`;
  const list = contents.map(story => `<li><a href="${escapeHtml(story.url)}"><span class="sg-k">${escapeHtml(kicker(story, words, { cover: cover?.id === story.id, editor: view.editorId === story.id }))}</span><span class="sg-toc__h" lang="${escapeHtml(story.language)}">${escapeHtml(story.headline)}</span>${story.deck ? `<span class="sg-toc__d" lang="${escapeHtml(story.language)}">${escapeHtml(story.deck)}</span>` : ""}<span class="sg-b">${escapeHtml([fill(words.by, { act: story.act }), story.city].filter(Boolean).join(" · "))}</span></a></li>`).join("");
  const body = `<!doctype html><html lang="${escapeHtml(language)}"><head>${headHtml}</head><body class="signal-page sg">`
    + frameTop(words, issue.number, issue.month, language)
    + `<main class="sg-wrap"><section class="sg-cover">${coverHtml}<div class="sg-toc"><h2 class="sg-h">${escapeHtml(words.inThisIssue)}</h2>`
    + (list ? `<ol class="sg-toc__list">${list}</ol>` : `<p class="signal-gone">${escapeHtml(words.noStories)}</p>`)
    + `<a class="sg-read" href="${SIGNAL_SITE}/signal.html">${escapeHtml(words.thisIssue)}</a></div></section></main>`
    + frameFoot(words)
    + `</body></html>`;
  return { statusCode: 200, headers: { ...htmlHeaders("public, max-age=300"), vary: "Accept-Language" }, body };
}

function htmlHeaders(cache) {
  return {
    "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    "content-type": "text/html; charset=utf-8", "cache-control": cache,
    "content-security-policy": "default-src 'none'; style-src https://danzstak.com; font-src https://danzstak.com; img-src https: data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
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

// The news sitemap Google News reads (owner 23 Dec 2026: "Need more of this", "Google news"): danzstak.com/signal/sitemap.xml,
// which the /signal/<id> address already brings here, so it needs no route of its own. The front page and every live story;
// a story of the last two days also carries Google's news tags (older ones must not). A story taken down is gone at once.
export const SITEMAP_MAX = 1000;
export function newsSitemap(stories, now = new Date()) {
  const fresh = now.getTime() - 2 * 86400000, urls = stories.slice(0, SITEMAP_MAX - 1).map(story => {
    const news = Date.parse(story.createdAt) > fresh ? `<news:news><news:publication><news:name>The Signal by DanzStak</news:name><news:language>${xml(story.language || "en")}</news:language></news:publication><news:publication_date>${xml(story.createdAt)}</news:publication_date><news:title>${xml(story.headline)}</news:title></news:news>` : "";
    return `<url><loc>${xml(story.url)}</loc><lastmod>${xml(story.updatedAt || story.createdAt)}</lastmod>${news}</url>`;
  }).join("");
  const last = stories[0]?.createdAt;
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"><url><loc>${SIGNAL_SITE}/signal</loc>${last ? `<lastmod>${xml(last)}</lastmod>` : ""}</url>${urls}</urlset>`;
}

// deps:
//   db, commands { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand }, tableName
//   translate({ text, from, to }) → the text in `to` (Amazon Translate); none: every reader sees the original
//   authenticate(event) → { userId, authenticatedAt } | null   (a signed-in member)
//   corsHeaders(event) → headers; allowedOrigins Set
//   epkOf(userId) → { epkId, act, genres[], hometown, photoKey, logoKey } | null   (the member's published EPK)
//   paused(userId) → boolean
//   readMedia(key) → { type, bytes } | null           (an EPK or profile picture, for the article's pictures)
//   nameOf(userId) → the member's profile name, the byline when there is no published EPK
//   avatarOf(userId) → the member's profile picture key, the story's picture when there is no EPK
//   mediaUrl(key) → a short-lived link to the member's own EPK picture, for the writer's preview
//   newsletters() → [ { act, subject, preheader, picture, url, createdAt } ]   (public newsletters, the Mix ones)
//   isOwner(userId) → boolean                         (the danzstak-owner group: The Signal's editors)
//   scene() → [ { outlet, site, headline, link, at, picture } ] (Around the scene, signal-feeds.mjs)
//   clock, random, log
const ISSUE_PAGES = 10;
export function createSignal({ db, commands, tableName, authenticate, corsHeaders, allowedOrigins, epkOf, paused = async () => false, readMedia = async () => null, mediaUrl = () => "", nameOf = async () => "", avatarOf = async () => "", newsletters = async () => [], isOwner = async () => false, scene = async () => [], translate = null, translateBudgetMs = 2500, clock = Date.now, random = Math.random, log = () => {}, heldIssue, mediaPrefix = async () => "" } = {}) {
  // A story's own picture (owner 11 Dec: the Seven Judges cover on its story): a picture the author uploaded, under their own
  // media prefix, JPEG, PNG or WebP. Anything else is refused, so a story never points at someone else's file.
  async function ownPicture(userId, key) {
    const prefix = String(await mediaPrefix(userId).catch(() => "") || "");
    return Boolean(prefix) && new RegExp(`^epk/${prefix.replace(/[^A-Za-z0-9_-]/g, "")}/[a-f0-9-]{36}\\.(jpg|png|webp)$`).test(String(key || ""));
  }
  const { GetItemCommand, PutItemCommand, QueryCommand, DeleteItemCommand, UpdateItemCommand, TransactWriteItemsCommand } = commands;
  const json = (event, statusCode, data, cache = "no-store") => ({ statusCode, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": cache }, body: JSON.stringify(data) });
  const plain = (statusCode, cache = "no-store") => ({ statusCode, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": cache, "x-content-type-options": "nosniff" }, body: statusCode === 404 ? "Not found" : "" });

  // ---- Translation. The reader's language: ?lang= when it is one of The Signal's languages, else the browser's.
  const readerLanguage = event => {
    const asked = String(event?.queryStringParameters?.lang || "").slice(0, 2).toLowerCase();
    return LANGUAGES.includes(asked) ? asked : preferred(event);
  };
  const wordsHash = item => createHash("sha256").update(`${item.headline?.S || ""}\n${item.body?.S || ""}`).digest("hex").slice(0, 16);
  async function translatedItem(item, to) {
    const from = item.language?.S || "en";
    if (!LANGUAGES.includes(from) || from === to || !item.headline?.S) return item;
    const field = `tr_${to}`, source = wordsHash(item);
    let kept = null;
    try { kept = JSON.parse(item[field]?.S || "null"); } catch { kept = null; }
    if (!kept || kept.src !== source || !kept.h) {
      const [headline, body] = await Promise.all([translate({ text: item.headline.S, from, to }), item.body?.S ? translate({ text: item.body.S, from, to }) : ""]);
      if (!oneLine(headline, HEADLINE_MAX * 2)) return item;
      kept = { src: source, h: oneLine(headline, HEADLINE_MAX * 2), b: String(body || "").replace(/\r/g, "").slice(0, BODY_MAX * 2) };
      if (UpdateItemCommand) try {
        await db.send(new UpdateItemCommand({ TableName: tableName, Key: { userId: item.userId, tourId: item.tourId }, UpdateExpression: "SET #f = :v", ConditionExpression: "attribute_exists(tourId)", ExpressionAttributeNames: { "#f": field }, ExpressionAttributeValues: { ":v": { S: JSON.stringify(kept) } } }));
      } catch (error) { log("Signal translation not kept", error?.name || "Error"); }
    }
    return { ...item, headline: { S: kept.h }, body: { S: kept.b }, language: { S: to }, translatedFrom: { S: from } };
  }
  // Every story the reader can't read in its own language, translated in parallel; whatever isn't ready within the budget
  // stays in its original language (it is kept for the next reader as soon as it is done).
  async function localized(items, to) {
    if (typeof translate !== "function" || !LANGUAGES.includes(to)) return items;
    const out = items.slice();
    const work = Promise.all(items.map((item, index) => item ? translatedItem(item, to).then(done => { out[index] = done; }, error => log("Signal translation failed", error?.name || "Error")) : null));
    await Promise.race([work, new Promise(resolve => setTimeout(resolve, translateBudgetMs))]);
    return out.slice();
  }

  // A story loaded ahead carries a later createdAt, and until that moment it is on nobody's screen. That is how an issue
  // is filled before its month and appears by itself at midnight San Francisco time on the 1st, with nothing running then
  // (owner 1 Jan 2027: "the zine should have went out at midnight", "when the month changes over so does the signal").
  const isOut = item => !(Date.parse(item?.createdAt?.S || "") > clock());
  const keyUpTo = ms => `${Math.floor(ms).toString(36).padStart(9, "0")}-ffffffff`;
  // The record whether it is out or not: for its author, and for an owner taking it down before it goes.
  async function anyStory(id) {
    if (!validStoryId(id)) return null;
    return (await db.send(new GetItemCommand({ TableName: tableName, Key: { userId: { S: SIGNAL_PARTITION }, tourId: { S: id } } }))).Item || null;
  }
  // What a reader gets: a story that is out.
  async function getStory(id) {
    const item = await anyStory(id);
    return item && isOut(item) ? item : null;
  }
  // The owner accounts among these stories' authors: their stories under "The Signal" or "DanzStak" are official.
  async function officialsOf(items) {
    const owners = new Set();
    await Promise.all([...new Set(items.map(item => item?.ownerId?.S).filter(Boolean))].map(async owner => {
      try { if (await isOwner(owner)) owners.add(owner); } catch { /* not official */ }
    }));
    return owners;
  }
  async function stored(items, withBody = false) {
    const officials = await officialsOf(items);
    return items.map(item => publicStory(item, { withBody, officials })).filter(Boolean);
  }
  async function latest(limit = LIST_MAX) {
    // Ids sort by time, so the ones still waiting are left out of the read and never use up the limit.
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p AND tourId <= :now", ExpressionAttributeValues: { ":p": { S: SIGNAL_PARTITION }, ":now": { S: keyUpTo(clock()) } }, ScanIndexForward: false, Limit: limit }));
    return stored((page.Items || []).filter(isOut));
  }
  // DanzStak's own stories loaded ahead, next one first, for Admin.
  async function waiting() {
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p AND tourId > :now", ExpressionAttributeValues: { ":p": { S: SIGNAL_PARTITION }, ":now": { S: keyUpTo(clock()) } }, Limit: 100 }));
    return (page.Items || []).filter(item => item.official?.S === "danzstak" && !isOut(item))
      .map(item => ({ id: item.id.S, headline: item.headline?.S || "", at: item.createdAt.S, url: storyLink(item.id.S) }))
      .sort((a, b) => a.at.localeCompare(b.at));
  }
  // The address of an official story with this headline, out or waiting, from the last 30 days on: the same headline
  // again is the same story twice (a reminder firing for a story that already went out).
  const plainHeadline = value => String(value || "").toLowerCase().replace(/\s+/g, " ").trim();
  async function officialNamed(headline) {
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: SIGNAL_PARTITION } }, ScanIndexForward: false, Limit: 100 }));
    const since = clock() - 30 * 86400000, wanted = plainHeadline(headline);
    const found = (page.Items || []).find(item => item.official?.S === "danzstak" && plainHeadline(item.headline?.S) === wanted && Date.parse(item.createdAt?.S || "") > since);
    return found ? storyLink(found.id.S) : "";
  }
  async function mine(userId) {
    const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :u AND begins_with(tourId, :s)", ExpressionAttributeValues: { ":u": { S: userId }, ":s": { S: "SIGNAL#" } }, ScanIndexForward: false, Limit: 50 }));
    return (page.Items || []).map(item => ({ id: item.id?.S || "", createdAt: item.createdAt?.S || "" })).filter(entry => validStoryId(entry.id));
  }

  // ---- Monthly issues (spec 58). A story's issue is the Pacific month it was published in; one record per issue
  // holds the owner's cover and editor's letter picks, written the first time the issue is read or published to.
  const held = typeof heldIssue === "number" ? heldIssue : HELD_ISSUE;
  const currentMonth = () => heldMonth(pacificMonth(clock()), held);
  const isHeld = month => Boolean(held) && month === issueMonth(held);
  const storyMonth = createdAt => heldMonth(pacificMonth(createdAt), held);
  async function monthItems(month) {
    const { from } = monthBounds(month);
    // A held issue runs on past its month: every story up to now is in it.
    const to = isHeld(month) ? "zzzzzzzzz-zzzzzzzz" : monthBounds(month).to;
    const items = [];
    let start;
    for (let page = 0; page < ISSUE_PAGES; page += 1) {
      const result = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p AND tourId BETWEEN :a AND :b", ExpressionAttributeValues: { ":p": { S: SIGNAL_PARTITION }, ":a": { S: from }, ":b": { S: to } }, ScanIndexForward: false, ...(start ? { ExclusiveStartKey: start } : {}) }));
      items.push(...(result.Items || []));
      start = result.LastEvaluatedKey;
      if (!start) break;
    }
    // The key range is the month; the stored time decides (a mock or a hand-made id never lands in the wrong issue).
    return items.filter(item => isOut(item) && (storyMonth(item.createdAt?.S || "") === month || (month === "2026-12" && pacificMonth(item.createdAt?.S || "") < month)));
  }
  async function issueRecord(month) {
    const key = { userId: { S: ISSUE_PARTITION }, tourId: { S: month } };
    const found = (await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }))).Item;
    if (found) return found;
    const at = new Date(clock()).toISOString(), seed = ISSUE_SEEDS[month] || {};
    const item = { ...key, number: { N: String(issueNumber(month)) }, coverStoryId: { S: seed.cover || "" }, editorStoryId: { S: seed.editor || "" }, createdAt: { S: at }, updatedAt: { S: at } };
    try { await db.send(new PutItemCommand({ TableName: tableName, Item: item, ConditionExpression: "attribute_not_exists(tourId)" })); return item; }
    catch (error) {
      if (error?.name !== "ConditionalCheckFailedException") throw error;
      return (await db.send(new GetItemCommand({ TableName: tableName, Key: key, ConsistentRead: true }))).Item || item;
    }
  }
  // One issue as the front page reads it: the cover, the editor's letter, the contents (cover first, then newest
  // first), every story newest first and the counts per kind. null for an issue that isn't out.
  async function issueView(number, language = "") {
    const month = issueMonth(number), current = currentMonth();
    if (!month || month > current) return null;
    const [found, record] = await Promise.all([monthItems(month), issueRecord(month)]);
    const items = language ? await localized(found, language) : found;
    const stories = await stored(items);
    const cover = pickCover(stories.map(story => ({ ...story, hasPhoto: Boolean(story.photo) })), record.coverStoryId?.S || "");
    const coverStory = cover ? stories.find(story => story.id === cover.id) : null;
    const editorId = pickEditor(stories, record.editorStoryId?.S || "");
    const contents = coverStory ? [coverStory, ...stories.filter(story => story.id !== coverStory.id)] : stories;
    return {
      issue: { number: issueNumber(month), month, open: month === current, closes: isHeld(month) ? "" : lastDay(month), held: isHeld(month) },
      next: month === current && !isHeld(month) ? { number: issueNumber(nextMonth(month)), month: nextMonth(month), closes: lastDay(month) } : null,
      cover: coverStory, editorId, contents, stories, counts: kindCounts(stories),
      members: stories.filter(story => !story.byline).length
    };
  }
  let shelf = null, shelfAt = 0;
  async function backIssues() {
    if (shelf && clock() - shelfAt < 300000) return shelf;
    const last = issueNumber(currentMonth()), out = [];
    for (let number = last; number >= Math.max(1, last - 23); number -= 1) {
      const view = await issueView(number);
      if (view) out.push({ number, month: view.issue.month, open: view.issue.open, url: `${SIGNAL_SITE}/signal/issue/${number}`, stories: view.stories.length, cover: view.cover ? { headline: view.cover.headline, picture: view.cover.photo || view.cover.picture, language: view.cover.language } : null, drawnCover: DRAWN_COVERS[number] || "" });
    }
    shelf = out; shelfAt = clock();
    return out;
  }
  async function issueRoute(event, which) {
    const number = which === "current" ? issueNumber(currentMonth()) : /^\d{1,4}$/.test(which) ? Number(which) : 0;
    const language = readerLanguage(event);
    const view = number ? await issueView(number, language) : null;
    if (!view) return json(event, 404, { error: "That issue of The Signal isn't out." });
    const { stories, ...rest } = view;
    let around = [];
    if (view.issue.open) {
      const room = sceneRowCount(view.members);
      if (room) around = mixOutlets(await scene().catch(error => { log("Signal scene unavailable", error?.name || "Error"); return []; }), room, language);
    }
    return json(event, 200, { ...rest, stories, scene: around, language }, "public, max-age=60");
  }
  // POST /ops/signal-issue (owner only): the cover and the editor's letter of an
  // issue. Only a story in that issue; a closed issue keeps its cover. Every change goes in the admin log.
  async function editIssue(event, session, body) {
    if (!await isOwner(session.userId)) return json(event, 403, { error: "Not found." });
    const number = Number(body.number) || issueNumber(currentMonth());
    const month = issueMonth(number);
    if (!month || month > currentMonth()) return json(event, 404, { error: "That issue of The Signal isn't out." });
    if (month < currentMonth()) return json(event, 409, { error: "That issue is closed. Its cover stays as it went out." });
    const picks = {};
    for (const [field, name] of [["cover", "coverStoryId"], ["editor", "editorStoryId"]]) {
      if (!(field in body)) continue;
      const id = String(body[field] || "");
      if (id && !validStoryId(id)) return json(event, 400, { error: "Bad request." });
      if (id) { const item = await getStory(id); if (!item || storyMonth(item.createdAt?.S || "") !== month) return json(event, 400, { error: "Pick a story from this issue." }); }
      picks[name] = id;
    }
    if (!Object.keys(picks).length) return json(event, 400, { error: "Bad request." });
    const record = await issueRecord(month), at = new Date(clock()).toISOString();
    const item = { ...record, ...Object.fromEntries(Object.entries(picks).map(([name, id]) => [name, { S: id }])), updatedAt: { S: at } };
    await db.send(new PutItemCommand({ TableName: tableName, Item: item }));
    const requestId = `${Math.floor(clock()).toString(36)}-${Array.from({ length: 8 }, () => Math.floor(random() * 16).toString(16)).join("")}`;
    await db.send(new PutItemCommand({ TableName: tableName, Item: { userId: { S: "ops-log" }, tourId: { S: `signal#${requestId}` }, action: { S: "signal_issue" }, product: { S: `issue ${number}` }, accountId: { S: "" }, by: { S: session.userId }, note: { S: Object.entries(picks).map(([name, id]) => `${name === "coverStoryId" ? "cover" : "editor"} ${id || "(none)"}`).join(", ") }, createdAt: { S: at } } }));
    shelf = null;
    return json(event, 200, { issue: number, cover: item.coverStoryId?.S || "", editor: item.editorStoryId?.S || "" });
  }

  // GET /signal/stories?genre=: every story and the public newsletters, newest first (the RSS-style list).
  async function stories(event) {
    const genre = oneLine(event.queryStringParameters?.genre, 40).toLowerCase();
    const [list, news] = await Promise.all([latest(), newsletters().catch(error => { log("Signal newsletters unavailable", error?.name || "Error"); return []; })]);
    const shown = genre ? list.filter(story => story.genres.some(value => value.toLowerCase() === genre)) : list;
    return json(event, 200, { stories: shown, newsletters: genre ? [] : news.slice(0, 12) }, "public, max-age=60");
  }

  async function publish(event, session, body) {
    const { story, error } = cleanStory(body);
    if (error) return json(event, 400, { error });
    if (await paused(session.userId)) return json(event, 409, { error: "Your account is paused, so publishing is off for now." });
    // No EPK needed (owner 9 Dec 2026: "you dont need an epk to publish a news article"): a member with a published EPK
    // is credited as the act with its photo, logo, genres and town; anyone else by their profile name and picture.
    const epk = await epkOf(session.userId).catch(() => null);
    const byline = epk?.act || await nameOf(session.userId).catch(() => "");
    if (!byline) return json(event, 409, { error: "Choose your name in Edit profile first: The Signal credits every story by name.", needsName: true });
    const now = clock(), since = now - 86400000;
    const recent = (await mine(session.userId)).filter(entry => Date.parse(entry.createdAt) > since && Date.parse(entry.createdAt) <= now);
    if (recent.length >= PER_DAY) return json(event, 429, { error: `That's ${PER_DAY} stories in 24 hours. The next one can go out tomorrow.` });
    const pictureKey = String(body?.pictureKey || "");
    if (pictureKey && !(await ownPicture(session.userId, pictureKey))) return json(event, 400, { error: "That picture didn't upload. Add it again." });
    const avatarKey = pictureKey || epk?.photoKey || epk?.logoKey ? "" : String(await avatarOf(session.userId).catch(() => "") || "");
    const id = newStoryId(now, random), at = new Date(now).toISOString();
    const item = {
      userId: { S: SIGNAL_PARTITION }, tourId: { S: id }, ownerId: { S: session.userId }, id: { S: id },
      act: { S: oneLine(byline, 120) }, headline: { S: story.headline }, body: { S: story.body }, city: { S: story.city || oneLine(epk?.hometown || "", CITY_MAX) },
      kind: { S: story.kind }, language: { S: story.language }, link: { S: story.link }, epkId: { S: String(epk?.epkId || "") },
      genres: { S: JSON.stringify((epk?.genres || []).map(value => oneLine(value, 40)).filter(Boolean).slice(0, 4)) },
      photoKey: { S: pictureKey || String(epk?.photoKey || "") }, ...(pictureKey ? { ownPicture: { BOOL: true } } : {}), logoKey: { S: String(epk?.logoKey || "") }, ...(avatarKey ? { avatarKey: { S: avatarKey } } : {}), createdAt: { S: at }, updatedAt: { S: at }
    };
    await db.send(new PutItemCommand({ TableName: tableName, Item: item }));
    await db.send(new PutItemCommand({ TableName: tableName, Item: { userId: { S: session.userId }, tourId: { S: SIGNAL_POINTER(id) }, id: { S: id }, createdAt: { S: at } } }));
    try { await issueRecord(storyMonth(now)); } catch (problem) { log("Signal issue record not written", problem?.name || "Error"); }
    shelf = null;
    return json(event, 201, { story: (await stored([item], true))[0] });
  }

  // DanzStak's own weekly update (SIGNAL-OFFICIAL, official-publicity.mjs; spec 53 Part 4d): the same story record as a
  // member's, by the official account, tagged official, with no photo so it wears the DanzStak logo. The six-day gate,
  // the story, the account's pointer and the admin-log line are one write. → { id, url } | { nextAt }
  const GATE_KEY = { userId: { S: "signal-official" }, tourId: { S: "gate" } };
  const readGate = async () => (await db.send(new GetItemCommand({ TableName: tableName, Key: GATE_KEY, ConsistentRead: true }))).Item || null;
  async function publishOfficial(ownerId, story, { byline, gapMs, atMs = 0, cover = false }) {
    // atMs loads the story ahead: it is stored as published at that time, and read by nobody before it.
    const now = clock(), goes = atMs > now ? atMs : now, at = new Date(goes).toISOString(), id = newStoryId(goes, random), gate = await readGate();
    const until = Number(gate?.untilMs?.N || 0);
    if (until > now) return { nextAt: new Date(until).toISOString() };
    const item = {
      userId: { S: SIGNAL_PARTITION }, tourId: { S: id }, ownerId: { S: ownerId }, id: { S: id }, official: { S: "danzstak" },
      act: { S: byline }, headline: { S: story.headline }, body: { S: story.body }, city: { S: story.city }, kind: { S: story.kind }, language: { S: story.language }, link: { S: story.link },
      epkId: { S: "" }, genres: { S: "[]" }, photoKey: { S: "" }, logoKey: { S: "" }, createdAt: { S: at }, updatedAt: { S: at },
      ...(story.noLogo ? { noLogo: { BOOL: true } } : {})
    };
    const put = (Item, ConditionExpression = "attribute_not_exists(tourId)", values) => ({ Put: { TableName: tableName, Item, ConditionExpression, ...(values ? { ExpressionAttributeValues: values } : {}) } });
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        put({ ...GATE_KEY, untilMs: { N: String(now + gapMs) }, id: { S: id }, headline: { S: story.headline }, createdAt: { S: at } }, "attribute_not_exists(tourId) OR untilMs <= :now", { ":now": { N: String(now) } }),
        put(item),
        put({ userId: { S: ownerId }, tourId: { S: SIGNAL_POINTER(id) }, id: { S: id }, createdAt: { S: at } }),
        put({ userId: { S: "ops-log" }, tourId: { S: `publicity#${id}` }, action: { S: "publicity_update" }, accountId: { S: "" }, reason: { S: "" }, note: { S: `${story.headline.slice(0, 200)}${goes > now ? ` (goes out ${at})` : ""}` }, by: { S: "sigmund" }, createdAt: { S: new Date(now).toISOString() } })
      ] }));
    } catch (error) {
      // Two at once: the other one went out first.
      const until = error?.name === "TransactionCanceledException" ? Number((await readGate())?.untilMs?.N || 0) : 0;
      if (until > now) return { nextAt: new Date(until).toISOString() };
      throw error;
    }
    let onCover = false;
    try {
      const record = await issueRecord(storyMonth(goes));
      if (cover) { await db.send(new PutItemCommand({ TableName: tableName, Item: { ...record, coverStoryId: { S: id }, updatedAt: { S: new Date(now).toISOString() } } })); onCover = true; }
    } catch (problem) { log("Signal issue record not written", problem?.name || "Error"); }
    shelf = null;
    return { id, url: storyLink(id), ...(goes > now ? { goesOut: at } : {}), ...(cover ? { cover: onCover } : {}) };
  }
  // The last official update, for Admin: whether it is still up. Null before the first.
  async function officialState() {
    const gate = await readGate();
    if (!gate?.id?.S) return null;
    // The gate holds the story published or loaded last. One still waiting isn't the last update yet.
    if (Date.parse(gate.createdAt?.S || "") > clock()) {
      const out = (await latest(50)).find(story => story.byline === "danzstak");
      return out ? { id: out.id, headline: out.headline, at: out.createdAt, url: storyLink(out.id), down: false } : null;
    }
    return { id: gate.id.S, headline: gate.headline?.S || "", at: gate.createdAt?.S || "", url: storyLink(gate.id.S), down: !await getStory(gate.id.S) };
  }
  // An owner takes an official update down from Admin or its page, whichever owner account they use.
  async function removeOfficial(id) {
    const item = await anyStory(id);
    if (item?.official?.S !== "danzstak") return null;
    await remove(item.ownerId.S, id);
    return { headline: item.headline?.S || "" };
  }
  async function remove(ownerId, id) {
    await db.send(new DeleteItemCommand({ TableName: tableName, Key: { userId: { S: SIGNAL_PARTITION }, tourId: { S: id } } }));
    await db.send(new DeleteItemCommand({ TableName: tableName, Key: { userId: { S: ownerId }, tourId: { S: SIGNAL_POINTER(id) } } }));
    shelf = null;
  }

  async function takeDown(event, session, id) {
    const item = await anyStory(id);
    if (!item || item.ownerId?.S !== session.userId) return json(event, 404, { error: "That story isn't yours or isn't there." });
    await remove(session.userId, id);
    return json(event, 200, { removed: id });
  }

  // POST /signal/stories/{id} { pictureKey }: the author changes the story's picture; "" goes back to the EPK's photo.
  async function changePicture(event, session, id, body) {
    const item = await anyStory(id);
    if (!item || item.ownerId?.S !== session.userId) return json(event, 404, { error: "That story isn't yours or isn't there." });
    const pictureKey = String(body?.pictureKey || "");
    if (pictureKey && !(await ownPicture(session.userId, pictureKey))) return json(event, 400, { error: "That picture didn't upload. Add it again." });
    const epk = pictureKey ? null : await epkOf(session.userId).catch(() => null);
    const next = { ...item, photoKey: { S: pictureKey || String(epk?.photoKey || "") }, updatedAt: { S: new Date(clock()).toISOString() } };
    if (pictureKey) next.ownPicture = { BOOL: true }; else delete next.ownPicture;
    await db.send(new PutItemCommand({ TableName: tableName, Item: next }));
    shelf = null;
    const [story] = await stored([next]);
    return json(event, 200, { story });
  }

  async function mineRoute(event, session) {
    const [entries, epk, name, owner] = await Promise.all([mine(session.userId), epkOf(session.userId).catch(() => null), nameOf(session.userId).catch(() => ""), isOwner(session.userId).catch(() => false)]);
    const items = await Promise.all(entries.slice(0, 20).map(entry => getStory(entry.id)));
    return json(event, 200, { stories: await stored(items.filter(item => item && item.ownerId?.S === session.userId)), act: epk?.act || name || "", photo: epk?.photoKey ? mediaUrl(epk.photoKey) : "", logo: epk?.logoKey ? mediaUrl(epk.logoKey) : "", hasEpk: Boolean(epk?.epkId), perDay: PER_DAY, editor: Boolean(owner) });
  }

  const preferred = event => {
    const header = String(event?.headers?.["accept-language"] || event?.headers?.["Accept-Language"] || "");
    for (const tag of header.split(",")) { const base = tag.trim().slice(0, 2).toLowerCase(); if (LANGUAGES.includes(base)) return base; }
    return "en";
  };
  // GET /share/signal/<id> (the article), /share/signal/<id>/photo, /logo and /avatar (its pictures), and
  // /share/signal/issue/<n> (a back issue's page).
  async function share(event, path) {
    const issue = path.match(/^\/share\/signal\/issue\/(\d{1,4})$/);
    if (issue) { const language = readerLanguage(event); return issuePage(await issueView(Number(issue[1]), language), language); }
    if (path === "/share/signal/sitemap.xml") return { statusCode: 200, headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=300", "x-content-type-options": "nosniff" }, body: newsSitemap(await latest(SITEMAP_MAX), new Date(clock())) };
    const match = path.match(/^\/share\/signal\/([^/]+)(?:\/(photo|logo|avatar))?$/);
    if (!match) return plain(404);
    const item = await getStory(match[1]);
    if (!match[2]) {
      // ?original=1: the story in the words its author wrote (the "Read the original" link on a translated page).
      const language = event?.queryStringParameters?.original === "1" ? "" : readerLanguage(event);
      const shown = item && language ? (await localized([item], language))[0] : item;
      const story = shown ? (await stored([shown], true))[0] : null;
      if (!story) return articlePage(null);
      let context = {};
      try {
        const view = await issueView(story.issue, language);
        if (view) context = { cover: view.cover?.id || "", editor: view.editorId, month: view.issue.month, more: view.contents };
      } catch (error) { log("Signal issue unavailable", error?.name || "Error"); }
      return articlePage(story, context);
    }
    const key = item?.[`${match[2]}Key`]?.S || "";
    if (!key) return plain(404);
    const media = await readMedia(key).catch(() => null);
    if (!media || media.bytes.length > PHOTO_MAX_BYTES || !/^image\/(jpeg|png|webp|gif)$/i.test(media.type)) return plain(404);
    return { statusCode: 200, isBase64Encoded: true, headers: { "content-type": media.type.toLowerCase(), "cache-control": "public, max-age=3600", "x-content-type-options": "nosniff" }, body: Buffer.from(media.bytes).toString("base64") };
  }

  const parse = event => { try { const value = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); return value && typeof value === "object" ? value : null; } catch { return null; } };
  async function handle(event, method, path) {
    try {
      if (path.startsWith("/share/signal/")) return method === "GET" ? await share(event, path) : plain(405);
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
      const issue = path.match(/^\/signal\/issue\/([^/]+)$/);
      if (issue) return method === "GET" ? await issueRoute(event, issue[1]) : json(event, 405, { error: "Method not allowed." });
      if (path === "/signal/issues") return method === "GET" ? json(event, 200, { issues: await backIssues() }, "public, max-age=300") : json(event, 405, { error: "Method not allowed." });
      const one = path.match(/^\/signal\/story\/([^/]+)$/);
      if (one) {
        if (method !== "GET") return json(event, 405, { error: "Method not allowed." });
        const item = await getStory(one[1]);
        const language = event?.queryStringParameters?.original === "1" ? "" : readerLanguage(event);
        const shown = item && language ? (await localized([item], language))[0] : item;
        const story = shown ? (await stored([shown], true))[0] : null;
        return story ? json(event, 200, { story }, "public, max-age=60") : json(event, 404, { error: "This story isn't on The Signal." });
      }
      const remove = path.match(/^\/signal\/stories\/([^/]+)$/);
      if (path !== "/signal/stories" && path !== "/signal/mine" && path !== "/ops/signal-issue" && !remove) return null;
      if (method !== "GET") {
        const origin = event.headers?.origin || event.headers?.Origin || "";
        if (!allowedOrigins.has(origin)) return json(event, 403, { error: "Forbidden." });
      }
      const session = await authenticate(event);
      if (!session?.userId) return json(event, 401, { error: "Sign in first." });
      if (path === "/signal/mine") return method === "GET" ? await mineRoute(event, session) : json(event, 405, { error: "Method not allowed." });
      if (remove && method === "DELETE") return await takeDown(event, session, remove[1]);
      if (method !== "POST") return json(event, 405, { error: "Method not allowed." });
      const body = parse(event);
      if (!body) return json(event, 400, { error: "Bad request." });
      if (remove) return await changePicture(event, session, remove[1], body);
      if (path === "/ops/signal-issue") return await editIssue(event, session, body);
      return await publish(event, session, body);
    } catch (error) {
      log("The Signal unavailable", error?.name || "Error");
      return path.startsWith("/share/") || path === "/signal/rss" ? plain(503) : json(event, 503, { error: "That didn't work just now. Try again in a minute." });
    }
  }

  // A member's story that Sigmund wrote with them in his chat, after their Yes there (sigmund-bench.mjs). The same rules as the page's own Publish.
  const publishFor = (userId, body) => publish({ headers: {} }, { userId }, body);

  return { handle, publishFor, publishOfficial, officialState, removeOfficial, latest, waiting, officialNamed };
}
