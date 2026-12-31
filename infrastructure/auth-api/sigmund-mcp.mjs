// Sigmund, the connector (queue row SIGMUND-MCP, docs/tasks/64-sigmund-connector.md). Part 1: the server and the
// tools that work with no sign-in. Owner 18 Dec: "could make sigmind its own connector for the music industry", "to get
// new members", "the sigmund connector is the music biz genious".
//
// A remote MCP server over Streamable HTTP, stateless: every request is one JSON-RPC message POSTed to /mcp and answered
// with one JSON body (no event stream, no session id). GET answers 405, as the transport allows for a server that never
// opens a stream. Nothing here uses cookies: the signed-in tools (part 2) take only an OAuth bearer token.
//
// Tools (section 3 of the spec): ask_sigmund (Ask Sigmund's own answer, no memory), find_clubs and find_outlets (the
// directory's public fields only: name, kind, town, website, standing; never an email, phone or anything the contact
// unlock sells; never a held or rejected row). Every answer ends with the join line tagged with the app it came from.
// Limits: 30 calls an hour and 200 a day per network address (hashed, never stored plain); ask_sigmund also shares
// Ask Sigmund's daily cost cap. Logs and counts: tool, app, outcome; never the question, an address or a token.
import { createHash, randomBytes } from "node:crypto";
import { searchText } from "./epk-search.mjs";
import { DACH_PLACE, hostOf, isDachPlace } from "./sigmund-finder.mjs";
import { WWW_AUTHENTICATE } from "./sigmund-oauth.mjs";

export const MCP_PATH = "/mcp";
export const MCP_PROTOCOLS = Object.freeze(["2025-06-18", "2025-03-26", "2024-11-05"]);
export const MCP_SERVER = Object.freeze({ name: "com.danzstak/sigmund", title: "Sigmund by DanzStak", version: "1.0.0" });
export const MCP_LIMITS = Object.freeze({ hour: 30, day: 200 });
export const LIST_DEFAULT = 10, LIST_MAX = 25;
export const MCP_APPS = Object.freeze(["claude", "chatgpt", "other"]);
export const MCP_LANGUAGES = Object.freeze(["en", "it", "fr", "es"]);
const PARTITION = "sigmund-mcp";

const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const https = value => /^https?:\/\/[^\s"'<>]{4,600}$/i.test(String(value || "")) ? String(value).replace(/^http:/i, "https:") : "";
const language = value => MCP_LANGUAGES.includes(String(value || "").slice(0, 2).toLowerCase()) ? String(value).slice(0, 2).toLowerCase() : "en";

// Which AI app is calling, from its User-Agent (Claude sends "Claude-User", ChatGPT "openai-mcp"). Counts only.
export function appOf(headers = {}) {
  const agent = String(headers["user-agent"] || headers["User-Agent"] || "");
  if (/claude|anthropic/i.test(agent)) return "claude";
  if (/openai|chatgpt/i.test(agent)) return "chatgpt";
  return "other";
}

// Where the answer came from, under every answer: no invitation and no offer (owner 24 Dec: "take out join free"). The
// link's tag counts, in Admin, the sign-ups that came from each app.
const FROM = Object.freeze({ en: "From Sigmund on DanzStak:", it: "Da Sigmund su DanzStak:", fr: "De Sigmund sur DanzStak :", es: "De Sigmund en DanzStak:" });
export function fromLine(app, lang) {
  return `${FROM[lang] || FROM.en} https://danzstak.com/?src=mcp-${MCP_APPS.includes(app) ? app : "other"}`;
}

// Errors are one plain sentence saying what to do next (spec section 2: never "Internal Server Error").
const SAY = {
  en: {
    towns: "Give two to fifteen towns for the run, like Leeds, Manchester and Glasgow.", date: "Give the date as year-month-day, like 2027-03-06.", about: "Say what the release or show is: the act, the title, the date and the story.", what: "Say what you're promoting: a release or a tour, and its name.", url: "Give the EPK's full link, starting with https://.", unreadable: "Sigmund couldn't open that page: it may be private, closed to readers, or down. Check the link opens in a browser without signing in.", draft: "A draft only: nothing was sent or saved.",
    town: "Tell me a town or city, like Berlin or Leeds.", place: "Tell me a genre or a region, like techno or Italy.", question: "Ask a music business question, like how to get a gig in Berlin.",
    busy: "Sigmund has answered a lot today. Try again tomorrow, or ask him on DanzStak.", hour: "That's a lot of questions this hour. Try again in a little while.", day: "That's a lot of questions today. Try again tomorrow, or ask Sigmund on DanzStak.",
    cantWrite: "Sigmund can't write right now. Try again in a few minutes.", directory: "The directory didn't answer. Try again in a minute.", unknown: "Sigmund doesn't have that tool.",
    none: town => `No clubs or promoters in ${town} on DanzStak yet.`, noneAnywhere: "Nothing on DanzStak matches that yet.", clubs: (town, genre) => `Clubs and promoters in ${town}${genre ? `, ${genre}` : ""}:`,
    noGenre: (town, genre) => `None of the places in ${town} list ${genre}; here is everyone in ${town}:`, outlets: label => `Press, radio and record shops${label ? `, ${label}` : ""}:`, more: "More: ask again with the next cursor.", sources: "Sources:"
  },
  it: {
    towns: "Dammi da due a quindici città per il tour, come Milano, Bologna e Roma.", date: "Scrivi la data come anno-mese-giorno, ad esempio 2027-03-06.", about: "Di' cos'è l'uscita o il concerto: l'artista, il titolo, la data e la storia.", what: "Di' cosa vuoi promuovere: un'uscita o un tour, e il suo nome.", url: "Dammi il link completo dell'EPK, che inizia con https://.", unreadable: "Sigmund non è riuscito ad aprire quella pagina: forse è privata, chiusa ai lettori o non risponde. Controlla che il link si apra in un browser senza accedere.", draft: "Solo una bozza: niente è stato inviato o salvato.",
    town: "Dimmi una città, come Berlino o Milano.", place: "Dimmi un genere o una zona, come techno o Italia.", question: "Fai una domanda sul music business, come trovare una data a Berlino.",
    busy: "Sigmund ha risposto a tanto oggi. Riprova domani, o chiedi a lui su DanzStak.", hour: "Tante domande in quest'ora. Riprova tra poco.", day: "Tante domande oggi. Riprova domani, o chiedi a Sigmund su DanzStak.",
    cantWrite: "Sigmund non può scrivere adesso. Riprova tra qualche minuto.", directory: "L'elenco non ha risposto. Riprova tra un minuto.", unknown: "Sigmund non ha questo strumento.",
    none: town => `Ancora nessun club o promoter a ${town} su DanzStak.`, noneAnywhere: "Ancora niente su DanzStak per questa ricerca.", clubs: (town, genre) => `Club e promoter a ${town}${genre ? `, ${genre}` : ""}:`,
    noGenre: (town, genre) => `Nessun locale a ${town} indica ${genre}; ecco tutti quelli di ${town}:`, outlets: label => `Stampa, radio e negozi di dischi${label ? `, ${label}` : ""}:`, more: "Altri: chiedi di nuovo con il cursore next.", sources: "Fonti:"
  },
  fr: {
    towns: "Donne de deux à quinze villes pour la tournée, comme Lyon, Lille et Paris.", date: "Écris la date en année-mois-jour, par exemple 2027-03-06.", about: "Dis ce qu'est la sortie ou le concert : l'artiste, le titre, la date et l'histoire.", what: "Dis ce que tu promeus : une sortie ou une tournée, et son nom.", url: "Donne le lien complet de l'EPK, qui commence par https://.", unreadable: "Sigmund n'a pas pu ouvrir cette page : elle est peut-être privée, fermée aux lecteurs ou hors ligne. Vérifie que le lien s'ouvre dans un navigateur sans connexion.", draft: "Un brouillon seulement : rien n'a été envoyé ni enregistré.",
    town: "Dis-moi une ville, comme Berlin ou Lyon.", place: "Dis-moi un genre ou une région, comme techno ou Italie.", question: "Pose une question sur le music business, comme trouver une date à Berlin.",
    busy: "Sigmund a beaucoup répondu aujourd'hui. Réessaie demain, ou demande-lui sur DanzStak.", hour: "Beaucoup de questions cette heure-ci. Réessaie dans un moment.", day: "Beaucoup de questions aujourd'hui. Réessaie demain, ou demande à Sigmund sur DanzStak.",
    cantWrite: "Sigmund ne peut pas écrire pour le moment. Réessaie dans quelques minutes.", directory: "L'annuaire n'a pas répondu. Réessaie dans une minute.", unknown: "Sigmund n'a pas cet outil.",
    none: town => `Pas encore de club ni d'organisateur à ${town} sur DanzStak.`, noneAnywhere: "Rien sur DanzStak ne correspond pour l'instant.", clubs: (town, genre) => `Clubs et organisateurs à ${town}${genre ? `, ${genre}` : ""} :`,
    noGenre: (town, genre) => `Aucun lieu à ${town} n'indique ${genre} ; voici tous ceux de ${town} :`, outlets: label => `Presse, radio et disquaires${label ? `, ${label}` : ""} :`, more: "La suite : redemande avec le curseur next.", sources: "Sources :"
  },
  es: {
    towns: "Dame de dos a quince ciudades para la gira, como Madrid, Valencia y Barcelona.", date: "Escribe la fecha como año-mes-día, por ejemplo 2027-03-06.", about: "Di qué es el lanzamiento o el concierto: el artista, el título, la fecha y la historia.", what: "Di qué quieres promocionar: un lanzamiento o una gira, y su nombre.", url: "Dame el enlace completo del EPK, que empieza por https://.", unreadable: "Sigmund no pudo abrir esa página: puede ser privada, estar cerrada a lectores o caída. Comprueba que el enlace se abre en un navegador sin iniciar sesión.", draft: "Solo un borrador: no se ha enviado ni guardado nada.",
    town: "Dime una ciudad, como Berlín o Madrid.", place: "Dime un género o una zona, como techno o Italia.", question: "Haz una pregunta sobre el negocio de la música, como conseguir una fecha en Berlín.",
    busy: "Sigmund ha respondido mucho hoy. Vuelve a intentarlo mañana, o pregúntale en DanzStak.", hour: "Muchas preguntas en esta hora. Vuelve a intentarlo en un rato.", day: "Muchas preguntas hoy. Vuelve a intentarlo mañana, o pregunta a Sigmund en DanzStak.",
    cantWrite: "Sigmund no puede escribir ahora. Vuelve a intentarlo en unos minutos.", directory: "El directorio no respondió. Vuelve a intentarlo en un minuto.", unknown: "Sigmund no tiene esa herramienta.",
    none: town => `Todavía no hay clubs ni promotores en ${town} en DanzStak.`, noneAnywhere: "Todavía no hay nada en DanzStak para esa búsqueda.", clubs: (town, genre) => `Clubs y promotores en ${town}${genre ? `, ${genre}` : ""}:`,
    noGenre: (town, genre) => `Ningún sitio en ${town} indica ${genre}; aquí están todos los de ${town}:`, outlets: label => `Prensa, radio y tiendas de discos${label ? `, ${label}` : ""}:`, more: "Más: vuelve a preguntar con el cursor next.", sources: "Fuentes:"
  }
};
export const MCP_WORDS = SAY;

// Musicians type their own way (spec 9b, owner 18 Dec: "music dude type different and make many typos"). One alias list.
export const GENRES = Object.freeze({
  techno: ["techno", "tekno", "tecno", "teckno"], house: ["house", "deep house", "tech house"], "drum and bass": ["drum and bass", "drum n bass", "drum & bass", "dnb", "d&b", "d n b", "jungle"],
  "hip hop": ["hip hop", "hiphop", "hip-hop", "rap"], punk: ["punk", "hardcore", "hc", "post punk", "post-punk"], metal: ["metal", "death metal", "black metal", "doom", "thrash"],
  jazz: ["jazz"], rock: ["rock", "indie rock", "garage"], indie: ["indie", "alternative", "alt"], electronic: ["electronic", "electronica", "edm", "electro"],
  disco: ["disco", "nu disco"], reggae: ["reggae", "dub", "dancehall", "ska"], soul: ["soul", "funk", "r&b", "rnb"], folk: ["folk", "acoustic", "singer songwriter"],
  pop: ["pop"], blues: ["blues"], trance: ["trance", "psytrance", "psy"], ambient: ["ambient", "experimental"], latin: ["latin", "salsa", "reggaeton", "cumbia"]
});
export function genreOf(raw) {
  const text = ` ${searchText(String(raw || "").replace(/&/g, " and "))} `;
  if (!text.trim()) return "";
  for (const [name, aliases] of Object.entries(GENRES)) if (aliases.some(alias => text.includes(` ${searchText(alias.replace(/&/g, " and "))} `))) return name;
  return "";
}
const genreTerms = name => (GENRES[name] || [name]).map(alias => searchText(alias.replace(/&/g, " and "))).filter(term => term.length > 1);

// Towns: accents and case don't matter, a known other spelling maps to the same place, and a small typo still matches.
export const TOWN_ALIASES = Object.freeze({
  cologne: "koln", koeln: "koln", munich: "munchen", muenchen: "munchen", vienna: "wien", prague: "praha", lisbon: "lisboa", milan: "milano", rome: "roma",
  florence: "firenze", naples: "napoli", turin: "torino", venice: "venezia", copenhagen: "kobenhavn", brussels: "bruxelles", nyc: "new york", la: "los angeles",
  frankfurt: "frankfurt am main", zurich: "zurich", geneva: "geneve", warsaw: "warszawa", athens: "athina", seville: "sevilla", the: "the"
});
export function editDistance(a, b, cap = 3) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, current[j]);
    }
    if (best > cap) return cap + 1;
    previous = current;
  }
  return previous[b.length];
}
const close = (want, word) => {
  if (word === want || word.startsWith(want) && want.length >= 3) return true;
  // Two letters off only for a long word of the same length (a swapped or wrong pair); one otherwise. "portland" is two
  // letters from "poland" but a different length, so it is not a typo for it (eval 19 Dec, question 54).
  const allowed = want.length >= 8 && want.length === word.length ? 2 : want.length >= 5 ? 1 : 0;
  return allowed > 0 && editDistance(want, word, allowed) <= allowed;
};
export function townWords(raw) {
  const text = searchText(raw);
  const whole = TOWN_ALIASES[text.replace(/\s+/g, "")] || TOWN_ALIASES[text];
  return searchText(whole || text).split(" ").map(word => TOWN_ALIASES[word] || word).filter(word => word.length > 1).slice(0, 4);
}
export function townMatches(wanted, place) {
  const words = searchText(place).split(" ").filter(Boolean);
  return wanted.length > 0 && wanted.every(want => words.some(word => close(want, word) || TOWN_ALIASES[word] === want)); // a row may be spelled the other way: "Turin", "Rome"
}
// "Bologna, Milan and Torino" is three towns, "Portland, Maine" is one, and "Milan, Italy" is Milan (31 Dec 2026: held as one town, three towns with clubs in all of
// them came back as "no clubs"). The whole is tried first; then each part on its own, a state or region staying with the town before it.
const COUNTRIES = (() => { const names = new Set(["usa", "us", "uk", "england", "scotland", "wales", "holland", "inghilterra", "angleterre", "inglaterra"]); for (const language of ["en", "it", "fr", "es"]) { const of = new Intl.DisplayNames([language], { type: "region", fallback: "none" }); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { let name = ""; try { name = of.of(String.fromCharCode(a, b)); } catch { name = ""; } if (name) names.add(searchText(name)); } } return names; })();
const BETWEEN = /\s*[,;/&+|\n]\s*|\s+(?:and|or|e|ed|et|ou|y|o)\s+/i;
export function townsIn(place, townOf, whereOf, rows, most = 6) {
  const whole = String(place || "").trim(), one = [whole]; if (!whole || searchText(whole).split(" ").length < 2 || rows.some(row => townMatches(townWords(whole), whereOf(row)))) return one;
  const known = new Map(), isTown = part => { const key = searchText(part); if (!known.has(key)) known.set(key, rows.some(row => townMatches(townWords(part), townOf(row)))); return known.get(key); };
  let parts = whole.split(BETWEEN).map(part => part.trim()).filter(Boolean); if (parts.length < 2) { parts = whole.split(/\s+/); if (!parts.every(part => part.length > 3 && isTown(part))) return one; }
  const places = parts.filter(part => !COUNTRIES.has(searchText(part))), out = []; if (!places.length) return parts.slice(0, most);
  for (const part of places) { if (out.length && !isTown(part) && rows.some(row => townMatches(townWords(part), whereOf(row)))) out[out.length - 1] += `, ${part}`; else if (!out.some(town => searchText(town) === searchText(part))) out.push(part); }
  return out.slice(0, most);
}

// A row the connector may show: public, not held, not rejected, not gone. Clubs in Germany, Austria, Switzerland and
// Liechtenstein show like any other (owner 19 Dec: "show europe clubs too"); no contact ever leaves for any row, and
// isDach marks them so nothing else here ever offers a DACH contact. Only these fields ever leave.
const textOf = value => Array.isArray(value) ? value.join(" ") : String(value ?? "");
// A language's name can help find an outlet; its two-letter code can't: "uk" is Ukrainian, not the United Kingdom.
export const languageNames = row => textOf(row.languages).split(/[\s,;]+/).filter(word => word.length > 3).join(" ");
export function publicRow(row) {
  if (!row?.name || !row?.kind) return null;
  if (row.status === "rejected" || row.rejectedWhy || row.tier === "removed" || String(row.venueKey || "").startsWith("google-")) return null;
  if (["left", "maybe closed", "rejected", "closed", "removed"].includes(String(row.outletStatus || "").toLowerCase())) return null;
  return row;
}
export function isDach(row) {
  let host = "";
  try { host = hostOf(row.website || ""); } catch { host = ""; }
  const regions = Array.isArray(row.regions) ? row.regions : String(row.regions || "").split(/[,;]/);
  return isDachPlace(host, row.country, ...regions.map(value => String(value).trim())) || DACH_PLACE.test(`${row.locality || ""} ${row.address || ""}`);
}
const KIND_LABEL = { club: "club", promoter: "promoter", outlet: "press", radio: "radio", record_shop: "record shop" };
export function standingOf(row) {
  if (row.kind === "club" || row.kind === "promoter") {
    if (row.tier === "verified" && Number(row.bookings) > 0) return `booked ${row.bookings} DanzStak ${Number(row.bookings) === 1 ? "band" : "bands"}`;
    if (row.tier === "replied" || Number(row.replies) > 0) return "answers DanzStak bands";
    if (row.tier === "quiet") return "a DanzStak pitch went unopened";
    return "in DanzStak's directory";
  }
  return row.contactVerdict === "verified" ? "checked by DanzStak" : "in DanzStak's directory";
}
export function placeCard(row) {
  const town = clean(row.locality || textOf(row.regions).split(/[,;]/)[0], 80);
  return {
    name: clean(row.name, 120),
    kind: KIND_LABEL[row.kind] || clean(row.kind, 20),
    ...(row.outletKind ? { type: clean(row.outletKind, 30).replace(/_/g, " ") } : {}),
    town,
    website: https(row.website),
    standing: standingOf(row)
  };
}

const cursorOf = value => { const n = Number.parseInt(Buffer.from(String(value || ""), "base64url").toString("utf8"), 10); return Number.isFinite(n) && n >= 0 && n < 1000000 ? n : 0; };
const nextOf = (offset, size, total) => offset + size < total ? Buffer.from(String(offset + size)).toString("base64url") : null;
const limitOf = value => Math.min(LIST_MAX, Math.max(1, Number.parseInt(value, 10) || LIST_DEFAULT));
const TIER_ORDER = { verified: 0, replied: 1, found: 2, quiet: 3 };

export function findClubs(rows, { town, genre, kind = "both", limit, cursor } = {}) {
  if (!townWords(town).length) return { error: "town" };
  const kinds = kind === "club" ? ["club"] : kind === "promoter" ? ["promoter"] : ["club", "promoter"];
  const open = rows.map(publicRow).filter(row => row && kinds.includes(row.kind)), where = row => `${row.locality || ""} ${row.address || ""}`, towns = townsIn(town, row => row.locality || "", where, open), wanted = towns.map(townWords);
  const inTown = open.filter(row => wanted.some(words => townMatches(words, where(row))));
  const name = genreOf(genre) || clean(searchText(genre), 40);
  const terms = name ? genreTerms(name) : [];
  const withGenre = terms.length ? inTown.filter(row => { const text = ` ${searchText(`${textOf(row.categories)} ${textOf(row.genres)} ${row.name}`)} `; return terms.some(term => text.includes(` ${term} `) || text.includes(` ${term}`)); }) : inTown;
  const list = (withGenre.length ? withGenre : inTown).sort((a, b) => (TIER_ORDER[a.tier] ?? 2) - (TIER_ORDER[b.tier] ?? 2) || (Number(b.bookings) || 0) - (Number(a.bookings) || 0) || a.name.localeCompare(b.name));
  // The town as the directory spells it, so the artist sees what was taken ("Clubs in Berlin, techno:").
  const counts = new Map();
  for (const row of inTown) { const spelled = clean(row.locality, 60); if (spelled) counts.set(spelled, (counts.get(spelled) || 0) + 1); }
  const townName = towns.length > 1 ? clean(towns.join(", "), 120) : [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || clean(town, 60);
  const offset = cursorOf(cursor), size = limitOf(limit);
  return { town: townName, genre: name, genreMissing: Boolean(terms.length && !withGenre.length && inTown.length), results: list.slice(offset, offset + size).map(placeCard), total: list.length, next: nextOf(offset, size, list.length) };
}

const OUTLET_KINDS = { press: ["outlet"], radio: ["radio"], record_shop: ["record_shop"], any: ["outlet", "radio", "record_shop"] };
export function findOutlets(rows, { genre, region, kind = "any", limit, cursor } = {}) {
  const kinds = OUTLET_KINDS[kind] || OUTLET_KINDS.any;
  const name = genreOf(genre) || clean(searchText(genre), 40);
  const wanted = townWords(region);
  if (!name && !wanted.length) return { error: "place" };
  const terms = name ? genreTerms(name) : [];
  const list = rows.map(publicRow).filter(row => {
    if (!row || !kinds.includes(row.kind)) return false;
    if (wanted.length && !townMatches(wanted, `${textOf(row.regions)} ${row.locality || ""} ${row.address || ""} ${row.country || ""} ${languageNames(row)}`)) return false;
    if (!terms.length) return true;
    const text = ` ${searchText(`${textOf(row.genres)} ${textOf(row.categories)} ${row.name} ${row.outletKind || ""}`)} `;
    return terms.some(term => text.includes(` ${term}`));
  }).sort((a, b) => (a.contactVerdict === "verified" ? 0 : 1) - (b.contactVerdict === "verified" ? 0 : 1) || a.name.localeCompare(b.name));
  const offset = cursorOf(cursor), size = limitOf(limit);
  return { genre: name, region: clean(region, 60), results: list.slice(offset, offset + size).map(placeCard), total: list.length, next: nextOf(offset, size, list.length) };
}

// The tools, with every hint explicit (Anthropic: title + hints; OpenAI: all three). Descriptions say what the tool does,
// when to use it and its limits, and never tell the model how to behave or point to other tools (spec section 2).
const LANGUAGE_FIELD = { type: "string", enum: [...MCP_LANGUAGES], description: "Language for the answer: en, it, fr or es. Defaults to en." };
// What each tool's answer holds beside its words (OpenAI's directory asks for it, read 25 Dec 2026).
const shape = (properties, required) => ({ type: "object", properties, required });
const WORDS = description => ({ type: "string", description });
const PLACES_OUT = shape({
  results: { type: "array", description: "The places found, up to the limit.", items: shape({ name: WORDS("Name."), kind: WORDS("Club, promoter, press, radio or record shop."), type: WORDS("A closer kind, when known."), town: WORDS("Town or region; empty when not known."), website: WORDS("Public website; empty when not known."), standing: WORDS("What DanzStak knows about the place.") }, ["name", "kind", "town", "website", "standing"]) },
  total: { type: "integer", description: "How many places match in all." },
  next: { type: ["string", "null"], description: "The cursor for more; empty when there are none." }
}, ["results", "total", "next"]);
const TEXT_OUT = shape({ text: WORDS("The draft, plan or review, in the artist's language.") }, ["text"]);
const ANSWER_OUT = shape({
  answer: WORDS("Sigmund's answer."),
  sources: { type: "array", description: "The pages the answer comes from.", items: shape({ title: WORDS("Page title."), url: WORDS("Page address.") }, ["title", "url"]) }
}, ["answer", "sources"]);

export const TOOLS = Object.freeze([
  {
    name: "ask_sigmund",
    title: "Ask Sigmund a music business question",
    description: "Answers a music business question for artists, bands, managers, labels and promoters: booking gigs, touring, press, radio, royalties, distribution and contracts in general. The answer comes from DanzStak's Help and real web pages, with the sources listed, and says when to ask a music lawyer. It gives no legal or tax advice and never makes up a contact, a price or a law. Example: \"how do i get a gig in berlin\".",
    inputSchema: { type: "object", properties: { question: { type: "string", minLength: 2, maxLength: 1000, description: "The question, as the artist wrote it." }, language: LANGUAGE_FIELD }, required: ["question"], additionalProperties: false },
    outputSchema: ANSWER_OUT,
    annotations: { title: "Ask Sigmund a music business question", readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true }
  },
  {
    name: "find_clubs",
    title: "Find clubs and promoters",
    description: "Lists clubs and promoters in a town from DanzStak's own directory, optionally for a genre: name, kind, town, website and how they answer DanzStak bands. Use it to see who puts on shows in a place. It never gives a booking email or phone number. Up to 25 a time, 10 by default; a next cursor gives more. Example: town \"Berlin\", genre \"techno\".",
    inputSchema: { type: "object", properties: { town: { type: "string", minLength: 2, maxLength: 80, description: "Town or city, any spelling (Koln, Cologne)." }, genre: { type: "string", maxLength: 40, description: "Optional genre, like techno, punk or dnb." }, kind: { type: "string", enum: ["both", "club", "promoter"], description: "Clubs, promoters or both. Defaults to both." }, limit: { type: "integer", minimum: 1, maximum: LIST_MAX }, cursor: { type: "string", maxLength: 40, description: "The next value from the last answer." }, language: LANGUAGE_FIELD }, required: ["town"], additionalProperties: false },
    outputSchema: PLACES_OUT,
    annotations: { title: "Find clubs and promoters", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "find_outlets",
    title: "Find press, radio and record shops",
    description: "Lists music press, radio stations and shows, and record shops from DanzStak's own directory, by genre and region: name, kind, town or region, website and whether DanzStak checked it. Use it to see who covers or plays a kind of music. It never gives an email or phone number. Up to 25 a time, 10 by default; a next cursor gives more. Example: genre \"punk\", region \"UK\".",
    inputSchema: { type: "object", properties: { genre: { type: "string", maxLength: 40, description: "Genre, like techno or metal." }, region: { type: "string", maxLength: 80, description: "Town, region or country." }, kind: { type: "string", enum: ["any", "press", "radio", "record_shop"], description: "Defaults to any." }, limit: { type: "integer", minimum: 1, maximum: LIST_MAX }, cursor: { type: "string", maxLength: 40, description: "The next value from the last answer." }, language: LANGUAGE_FIELD }, additionalProperties: false },
    outputSchema: PLACES_OUT,
    annotations: { title: "Find press, radio and record shops", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "review_epk",
    title: "Review an EPK",
    description: "Reads one electronic press kit page (on DanzStak or elsewhere) and says what works and what a club's talent buyer will miss, with a line on how to fix each. It reads only that one public page, as a browser would without signing in, and respects the site's robots rules; a private or blocked page can't be reviewed. Example: review the EPK at danzstak.com/e/your-act.",
    inputSchema: { type: "object", properties: { url: { type: "string", minLength: 10, maxLength: 500, description: "The EPK's full public link, starting with https://." }, language: LANGUAGE_FIELD }, required: ["url"], additionalProperties: false },
    outputSchema: TEXT_OUT,
    annotations: { title: "Review an EPK", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true }
  },
  {
    name: "plan_run",
    title: "Plan the order of a run",
    description: "Puts the towns an artist names in the order of one run that goes in one direction, with date windows when a first and last date are given and a day off at least every five shows. It uses only the towns given and books nothing; travel times are estimates to check on a map. Example: order a run through Leeds, Glasgow, Manchester and Bristol from 2027-04-02 to 2027-04-09.",
    inputSchema: { type: "object", properties: { towns: { type: "array", minItems: 2, maxItems: 15, items: { type: "string", minLength: 2, maxLength: 80 }, description: "The towns to play, any spelling, in any order." }, start: { type: "string", maxLength: 80, description: "Optional town the run starts from." }, from: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Optional first date, year-month-day." }, to: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "Optional last date, year-month-day." }, language: LANGUAGE_FIELD }, required: ["towns"], additionalProperties: false },
    outputSchema: TEXT_OUT,
    annotations: { title: "Plan the order of a run", readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  },
  {
    name: "write_press_release",
    title: "Write a press release",
    description: "Drafts a press release for a release or a show from what the artist describes, in the standard press format and in their language. It uses only the facts given and leaves a bracketed gap for any it needs but wasn't told (a quote, a date, the press contact). A draft only: nothing is sent or saved. Example: a press release for a punk EP called Static out on 2027-03-06 on a small Leeds label.",
    inputSchema: { type: "object", properties: { act: { type: "string", minLength: 1, maxLength: 120, description: "The artist or band name." }, about: { type: "string", minLength: 10, maxLength: 2000, description: "What it's about: the release or show, its title, date, place, label, the story, and any quote word for word." }, language: LANGUAGE_FIELD }, required: ["act", "about"], additionalProperties: false },
    outputSchema: TEXT_OUT,
    annotations: { title: "Write a press release", readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  },
  {
    name: "plan_promo",
    title: "Plan the promo for a release or tour",
    description: "Drafts a dated promo plan for a release or a tour, from today to two weeks after its date: editorial pitches where they apply, press and radio, socials, the fan newsletter, the day itself and the follow-up. It names no specific outlet or playlist and skips steps whose date has passed. A draft only: nothing is sent, scheduled or saved. Example: a promo plan for a single out on 2027-03-06.",
    inputSchema: { type: "object", properties: { what: { type: "string", minLength: 2, maxLength: 300, description: "What is being promoted: a single, EP, album or tour, and its name." }, date: { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "The release or first show date, year-month-day." }, details: { type: "string", maxLength: 1500, description: "Optional: genre, home town, what's already planned." }, language: LANGUAGE_FIELD }, required: ["what", "date"], additionalProperties: false },
    outputSchema: TEXT_OUT,
    annotations: { title: "Plan the promo for a release or tour", readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: false }
  }
]);

// Sign-in, part B (spec 64 section 3): tools that read the member's own DanzStak account. They are listed and answered
// only while sign-in is on (SIGMUND_SIGNIN=on, the owner's yes after the 24 Dec submissions), and only with an access
// token from the sign-in (sigmund-oauth.mjs checkBearer) that carries the tool's scope. No token: HTTP 401 with the
// WWW-Authenticate line that points the AI app at the sign-in; a token without the scope: HTTP 403 insufficient_scope.
export const MEMBER_TOOLS = Object.freeze([
  {
    name: "my_epk",
    title: "See my EPKs",
    scope: "epk.read",
    description: "Lists the signed-in artist's own EPKs on DanzStak: each one's name, whether it is published, its public link, and what is still missing before it can go with a pitch (a photo, a bio, a music link, a live video or photo, a booking contact). Reads only the artist's own account; changes nothing.",
    inputSchema: { type: "object", properties: { language: LANGUAGE_FIELD }, additionalProperties: false },
    annotations: { title: "See my EPKs", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  },
  {
    name: "my_pitches",
    title: "See my pitches",
    scope: "epk.read",
    description: "Lists the signed-in artist's own booking pitches sent through DanzStak's The Stage, newest first: the club or promoter, the day it went out, and how far it got (sent, EPK opened, replied, booked, or bounced), with totals. Never shows the club's email address. Reads only the artist's own account; changes nothing.",
    inputSchema: { type: "object", properties: { language: LANGUAGE_FIELD }, additionalProperties: false },
    annotations: { title: "See my pitches", readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false }
  }
]);
const MEMBER_SCOPE = Object.freeze(Object.fromEntries(MEMBER_TOOLS.map(tool => [tool.name, tool.scope])));
// What tools/list shows: the tool without the scope field, which is the server's own.
const listed = tool => { const { scope: _scope, ...shown } = tool; return { ...shown, annotations: { ...tool.annotations } }; };

// Words for the signed-in answers (owner's OK pending, as all connector copy). Missing parts use epkGate's keys.
const MEMBER_SAY = {
  en: { pitchNone: "You haven't sent a pitch from DanzStak yet. Pitches go out from The Stage.", pitchHead: "Your pitches:", pitchTotals: t => `${t.sent} sent, ${t.opened} EPK opened, ${t.replied} replied, ${t.booked} booked.`, states: { sent: "sent", opened: "EPK opened", replied: "replied", booked: "booked", bounced: "didn't arrive" }, signIn: "Sign in with your DanzStak account to use this.", scope: "Sign in again and allow Sigmund to see your EPKs.", none: "You don't have an EPK on DanzStak yet. Make one in the EPK builder.", head: "Your EPKs:", published: "published", draft: "not published yet", ready: "ready to pitch", needs: "still needs", publish: "publish it",
    parts: { name: "the act name", photo: "a photo", bio: "a bio", music: "a music link", live: "a live video or photo", contact: "a booking email or phone" } },
  it: { pitchNone: "Non hai ancora inviato proposte da DanzStak. Le proposte partono da The Stage.", pitchHead: "Le tue proposte:", pitchTotals: t => `${t.sent} inviate, ${t.opened} EPK aperti, ${t.replied} risposte, ${t.booked} date confermate.`, states: { sent: "inviata", opened: "EPK aperto", replied: "ha risposto", booked: "data confermata", bounced: "non è arrivata" }, signIn: "Accedi con il tuo account DanzStak per usarlo.", scope: "Accedi di nuovo e consenti a Sigmund di vedere i tuoi EPK.", none: "Non hai ancora un EPK su DanzStak. Creane uno nell'EPK builder.", head: "I tuoi EPK:", published: "pubblicato", draft: "non ancora pubblicato", ready: "pronto per le proposte", needs: "manca ancora", publish: "pubblicalo",
    parts: { name: "il nome dell'artista", photo: "una foto", bio: "una bio", music: "un link alla musica", live: "un video o una foto dal vivo", contact: "un'email o un telefono per il booking" } },
  fr: { pitchNone: "Tu n'as pas encore envoyé de proposition depuis DanzStak. Les propositions partent de The Stage.", pitchHead: "Tes propositions :", pitchTotals: t => `${t.sent} envoyées, ${t.opened} EPK ouverts, ${t.replied} réponses, ${t.booked} dates confirmées.`, states: { sent: "envoyée", opened: "EPK ouvert", replied: "a répondu", booked: "date confirmée", bounced: "n'est pas arrivée" }, signIn: "Connecte-toi avec ton compte DanzStak pour l'utiliser.", scope: "Reconnecte-toi et autorise Sigmund à voir tes EPK.", none: "Tu n'as pas encore d'EPK sur DanzStak. Crée-en un dans l'EPK builder.", head: "Tes EPK :", published: "publié", draft: "pas encore publié", ready: "prêt pour les propositions", needs: "il manque encore", publish: "le publier",
    parts: { name: "le nom de l'artiste", photo: "une photo", bio: "une bio", music: "un lien vers la musique", live: "une vidéo ou une photo en live", contact: "un e-mail ou un téléphone de booking" } },
  es: { pitchNone: "Todavía no has enviado propuestas desde DanzStak. Las propuestas salen de The Stage.", pitchHead: "Tus propuestas:", pitchTotals: t => `${t.sent} enviadas, ${t.opened} EPK abiertos, ${t.replied} respuestas, ${t.booked} fechas confirmadas.`, states: { sent: "enviada", opened: "EPK abierto", replied: "ha respondido", booked: "fecha confirmada", bounced: "no llegó" }, signIn: "Inicia sesión con tu cuenta de DanzStak para usarlo.", scope: "Vuelve a iniciar sesión y permite que Sigmund vea tus EPK.", none: "Todavía no tienes un EPK en DanzStak. Crea uno en el EPK builder.", head: "Tus EPK:", published: "publicado", draft: "aún sin publicar", ready: "listo para proponer", needs: "aún falta", publish: "publicarlo",
    parts: { name: "el nombre del artista", photo: "una foto", bio: "una bio", music: "un enlace a la música", live: "un vídeo o una foto en directo", contact: "un email o un teléfono de booking" } }
};
export const MEMBER_WORDS = MEMBER_SAY;
const EPK_PARTS = Object.freeze(["name", "photo", "bio", "music", "live", "contact"]);

// One pitch as the connector shows it: the place, the day it went out and how far it got. Never the address it went
// to, the subject or the message. `stage` is the booking pipeline's stage for that place.
const PITCH_STATES = Object.freeze(["sent", "opened", "replied", "booked", "bounced"]);
export function pitchCard(row = {}) {
  const stage = String(row.stage || "");
  const state = ["confirmed", "played"].includes(stage) ? "booked"
    : row.replied === true || ["replied", "offer"].includes(stage) ? "replied"
    : row.status === "bounced" ? "bounced"
    : row.opened === true ? "opened" : "sent";
  return { place: clean(row.venueName, 120) || "Venue", sentOn: /^\d{4}-\d{2}-\d{2}/.test(String(row.sentAt || "")) ? String(row.sentAt).slice(0, 10) : "", state };
}
export function pitchTotals(cards = []) {
  const at = state => cards.filter(card => card.state === state).length;
  const booked = at("booked"), replied = at("replied") + booked;
  return { sent: cards.length, opened: at("opened") + replied, replied, booked };
}

// One EPK as the connector shows it: only what the artist would see on My EPKs. Never the booking email or phone
// themselves, never a private share link, never a file key.
export function epkCard(row = {}) {
  const missing = (Array.isArray(row.missing) ? row.missing : []).filter(part => EPK_PARTS.includes(part));
  const published = row.published === true;
  return {
    name: clean(row.label || row.artistName, 120) || "EPK",
    artistName: clean(row.artistName, 120),
    published,
    link: published && /^https:\/\/[^\s"'<>]{4,300}$/.test(String(row.link || "")) ? String(row.link) : "",
    missing,
    ready: published && !missing.length,
    updatedAt: /^\d{4}-\d{2}-\d{2}/.test(String(row.updatedAt || "")) ? String(row.updatedAt).slice(0, 10) : ""
  };
}

// A real calendar date, year-month-day; "" when none was given; null when it isn't one.
export function dayOf(raw) {
  const value = String(raw ?? "").trim();
  if (!value) return "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null;
}
// Only a public web page: http or https, no sign-in in the link.
export function epkUrl(raw) {
  try {
    const url = new URL(String(raw ?? "").trim());
    return /^https?:$/.test(url.protocol) && !url.username && !url.password && url.hostname.includes(".") ? url.href : "";
  } catch { return ""; }
}
// The writing tools' own fields, checked; { error } names the one plain line to say.
export function draftRequest(name, args = {}) {
  if (name === "review_epk") {
    const url = epkUrl(args.url);
    return url ? { task: "epk_review", url, brief: { link: url } } : { error: "url" };
  }
  if (name === "plan_run") {
    const towns = (Array.isArray(args.towns) ? args.towns : []).map(town => clean(town, 80)).filter(town => town.length >= 2);
    if (towns.length < 2 || towns.length > 15) return { error: "towns" };
    const from = dayOf(args.from), to = dayOf(args.to);
    if (from === null || to === null || (from && to && to < from)) return { error: "date" };
    return { task: "run_plan", brief: { towns, start: clean(args.start, 80), first_date: from, last_date: to } };
  }
  if (name === "write_press_release") {
    const act = clean(args.act, 120), about = clean(args.about, 2000);
    return act && about.length >= 10 ? { task: "press_release", brief: { act, about } } : { error: "about" };
  }
  if (name === "plan_promo") {
    const what = clean(args.what, 300), date = dayOf(args.date);
    if (what.length < 2) return { error: "what" };
    if (!date) return { error: "date" };
    return { task: "promo_plan", brief: { what, date, details: clean(args.details, 1500) } };
  }
  return { error: "unknown" };
}

const DRAFT_TOOLS = new Set(["review_epk", "plan_run", "write_press_release", "plan_promo"]);
// loadDirectory: the directory rows (index.mjs gives a cached read). ask: Ask Sigmund's answer ({ question, language }) →
// { status, data }. db/commands/tableName: limits and counts.
export function createSigmundMcp({ db, commands, tableName, loadDirectory = async () => [], ask = null, write = null, member = null, salt = "", clock = Date.now, log = () => {} }) {
  const { UpdateItemCommand } = commands;
  // Signed-in tools: member = { enabled(), bearer(event) -> { userId, scopes } | null, epks(userId), pitches(userId) -> rows }.
  const memberOn = () => Boolean(member?.enabled?.());
  const headers = { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-expose-headers": "mcp-protocol-version, www-authenticate" };
  const http = (statusCode, data) => ({ statusCode, headers, body: data === null ? "" : JSON.stringify(data) });
  const rpc = (id, result) => http(200, { jsonrpc: "2.0", id, result });
  const rpcError = (id, code, message) => http(200, { jsonrpc: "2.0", id: id ?? null, error: { code, message } });
  const iso = () => new Date(clock()).toISOString();
  const ttl = seconds => ({ N: String(Math.floor(clock() / 1000) + seconds) });
  const key = tourId => ({ userId: { S: PARTITION }, tourId: { S: tourId } });

  // The day's own random key: made by the first call of the day, shared by every copy of the server through one row,
  // and gone with it. Until that row can be read, a copy uses a random key of its own, never a guessable one.
  const ownKey = randomBytes(32).toString("hex");
  let dayKey = { day: "", value: "" };
  async function keyOf(day) {
    if (dayKey.day === day) return dayKey.value;
    try {
      const row = await db.send(new UpdateItemCommand({ TableName: tableName, Key: key(`DAYKEY#${day}`), UpdateExpression: "SET dayKey = if_not_exists(dayKey, :new), expiresAt = if_not_exists(expiresAt, :ttl)", ExpressionAttributeValues: { ":new": { S: randomBytes(32).toString("hex") }, ":ttl": ttl(2 * 86400) }, ReturnValues: "ALL_NEW" }));
      const value = row?.Attributes?.dayKey?.S || "";
      if (value) { dayKey = { day, value }; return value; }
    } catch (error) { log("sigmund mcp day key unavailable", { reason: error?.name || "error" }); }
    return ownKey;
  }

  // One counter per network address an hour and a day; the address is hashed with the day's random key and never stored.
  async function underLimit(address) {
    const at = iso(), day = at.slice(0, 10), hour = at.slice(0, 13);
    const who = createHash("sha256").update(`${salt}|${await keyOf(day)}|${day}|${address || "unknown"}`).digest("hex").slice(0, 24);
    for (const [window, cap, life] of [[`RATE#${who}#${hour}`, MCP_LIMITS.hour, 2 * 3600], [`RATE#${who}#${day}`, MCP_LIMITS.day, 2 * 86400]]) {
      try {
        await db.send(new UpdateItemCommand({ TableName: tableName, Key: key(window), UpdateExpression: "ADD calls :one SET expiresAt = :ttl", ConditionExpression: "attribute_not_exists(calls) OR calls < :cap", ExpressionAttributeValues: { ":one": { N: "1" }, ":cap": { N: String(cap) }, ":ttl": ttl(life) } }));
      } catch (error) {
        if (error?.name === "ConditionalCheckFailedException") return { ok: false, which: cap === MCP_LIMITS.hour ? "hour" : "day", who };
        throw error;
      }
    }
    return { ok: true, who };
  }
  // Admin counts (Admin → Sigmund → Connector): calls per tool and app a day, and how each ended. Counts only.
  async function count(tool, app, outcome) {
    const day = iso().slice(0, 10);
    await db.send(new UpdateItemCommand({ TableName: tableName, Key: key(`COUNT#${day}`), UpdateExpression: "ADD #call :one, #out :one SET expiresAt = :ttl", ExpressionAttributeNames: { "#call": `${tool}__${app}`, "#out": `outcome__${outcome}` }, ExpressionAttributeValues: { ":one": { N: "1" }, ":ttl": ttl(120 * 86400) } })).catch(() => {});
  }

  const text = (body, structured, isError = false) => ({ content: [{ type: "text", text: body }], ...(structured ? { structuredContent: structured } : {}), isError });
  const lineOf = card => `- ${card.name} (${card.type || card.kind}${card.town ? `, ${card.town}` : ""})${card.website ? ` ${card.website}` : ""}: ${card.standing}`;

  async function callTool(name, args, app) {
    const lang = language(args?.language), say = SAY[lang];
    const from = fromLine(app, lang);
    if (name === "ask_sigmund") {
      const question = clean(args?.question, 1000);
      if (question.length < 2) return { result: text(say.question, null, true), outcome: "bad_input" };
      if (!ask) return { result: text(say.cantWrite, null, true), outcome: "off" };
      const out = await ask({ question: String(args.question).slice(0, 1000), language: lang });
      if (out.status !== 200) return { result: text(out.data?.resting ? say.busy : out.status === 400 ? say.question : say.cantWrite, null, true), outcome: out.data?.resting ? "resting" : "failed" };
      const sources = (out.data.sources || []).filter(source => source?.url).map(source => ({ title: clean(source.title, 160), url: source.url }));
      const answer = String(out.data.answer || "").trim().slice(0, 6000);
      const body = [answer, sources.length ? `${say.sources}\n${sources.map(source => `- ${source.title}: ${source.url}`).join("\n")}` : "", from].filter(Boolean).join("\n\n");
      return { result: text(body, { answer, sources }), outcome: "ok" };
    }
    if (name === "find_clubs" || name === "find_outlets") {
      let rows;
      try { rows = await loadDirectory(); } catch { return { result: text(say.directory, null, true), outcome: "failed" }; }
      const found = name === "find_clubs" ? findClubs(rows, args || {}) : findOutlets(rows, args || {});
      if (found.error) return { result: text(say[found.error], null, true), outcome: "bad_input" };
      const head = name === "find_clubs"
        ? (found.results.length ? (found.genreMissing ? say.noGenre(found.town, found.genre) : say.clubs(found.town, found.genre)) : say.none(found.town))
        : (found.results.length ? say.outlets([found.genre, found.region].filter(Boolean).join(", ")) : say.noneAnywhere);
      const body = [head, found.results.map(lineOf).join("\n"), found.next ? say.more : "", from].filter(Boolean).join("\n\n");
      return { result: text(body, { results: found.results, total: found.total, next: found.next }), outcome: found.results.length ? "ok" : "empty" };
    }
    if (DRAFT_TOOLS.has(name)) {
      const request = draftRequest(name, args || {});
      if (request.error) return { result: text(say[request.error], null, true), outcome: "bad_input" };
      if (!write) return { result: text(say.cantWrite, null, true), outcome: "off" };
      const out = await write({ ...request, language: lang });
      if (out.status === 422) return { result: text(say.unreadable, null, true), outcome: "unreadable" };
      if (out.status !== 200) return { result: text(out.data?.resting ? say.busy : say.cantWrite, null, true), outcome: out.data?.resting ? "resting" : "failed" };
      const draft = String(out.data.text || "").trim().slice(0, 8000);
      const body = [draft, name === "review_epk" || name === "plan_run" ? "" : say.draft, from].filter(Boolean).join("\n\n");
      return { result: text(body, { text: draft }), outcome: "ok" };
    }
    return { result: text(say.unknown, null, true), outcome: "unknown" };
  }

  async function callMemberTool(name, args, who) {
    const lang = language(args?.language), words = MEMBER_SAY[lang];
    if (name === "my_epk") {
      const cards = (await member.epks(who.userId)).slice(0, 20).map(epkCard);
      if (!cards.length) return { result: text(words.none, { epks: [] }), outcome: "empty" };
      const line = card => {
        const needs = [...card.missing.map(part => words.parts[part]), ...(card.published ? [] : [words.publish])];
        return `- ${card.name}${card.artistName && card.artistName !== card.name ? ` (${card.artistName})` : ""}: ${card.published ? words.published : words.draft}${card.link ? ` ${card.link}` : ""}; ${card.ready ? words.ready : `${words.needs}: ${needs.join(", ")}`}`;
      };
      return { result: text([words.head, cards.map(line).join("\n")].join("\n\n"), { epks: cards }), outcome: "ok" };
    }
    if (name === "my_pitches") {
      const all = (await member.pitches(who.userId)).map(pitchCard), cards = all.slice(0, 25);
      if (!all.length) return { result: text(words.pitchNone, { pitches: [], totals: pitchTotals([]) }), outcome: "empty" };
      const totals = pitchTotals(all);
      const line = card => `- ${card.place}${card.sentOn ? `, ${card.sentOn}` : ""}: ${words.states[card.state]}`;
      return { result: text([words.pitchHead, cards.map(line).join("\n"), words.pitchTotals(totals)].join("\n\n"), { pitches: cards, totals }), outcome: "ok" };
    }
    return { result: text(SAY[lang].unknown, null, true), outcome: "unknown" };
  }

  async function handle(event) {
    const method = event.requestContext?.http?.method || event.httpMethod;
    if (method === "OPTIONS") return { statusCode: 204, headers: { ...headers, "access-control-allow-methods": "POST, GET, OPTIONS", "access-control-allow-headers": "content-type, authorization, mcp-protocol-version, mcp-session-id, accept" }, body: "" };
    if (method !== "POST") return { ...http(405, { error: "Sigmund answers POST requests at this address. Add https://mcp.danzstak.com/mcp as a connector in your AI app." }), headers: { ...headers, allow: "POST" } };
    let message;
    try { message = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || ""); } catch { return http(400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: "That wasn't a JSON-RPC message." } }); }
    if (Array.isArray(message) || !message || message.jsonrpc !== "2.0" || typeof message.method !== "string") return http(400, { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Send one JSON-RPC 2.0 message at a time." } });
    const { id, method: call, params = {} } = message;
    if (id === undefined) return http(202, null); // a notification (initialized, cancelled): nothing to answer
    const app = appOf(event.headers || {});
    if (call === "initialize") {
      const asked = String(params?.protocolVersion || "");
      return rpc(id, {
        protocolVersion: MCP_PROTOCOLS.includes(asked) ? asked : MCP_PROTOCOLS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { ...MCP_SERVER },
        instructions: "Sigmund, the music business genius from DanzStak. He connects artists with clubs, press and radio, and answers the music business questions."
      });
    }
    if (call === "ping") return rpc(id, {});
    if (call === "tools/list") return rpc(id, { tools: [...TOOLS, ...(memberOn() ? MEMBER_TOOLS : [])].map(listed) });
    if (call === "tools/call") {
      const name = String(params?.name || "");
      const memberTool = memberOn() && Object.hasOwn(MEMBER_SCOPE, name);
      if (!memberTool && !TOOLS.some(tool => tool.name === name)) return rpcError(id, -32602, `Sigmund has no tool called ${clean(name, 40) || "that"}.`);
      const started = clock();
      let who = null;
      if (memberTool) {
        const words = MEMBER_SAY[language(params?.arguments?.language)];
        try { who = await member.bearer(event); } catch { who = null; }
        if (!who?.userId) {
          await count(name, app, "signed_out");
          return { ...rpcError(id, -32001, words.signIn), statusCode: 401, headers: { ...headers, "www-authenticate": WWW_AUTHENTICATE } };
        }
        if (!Array.isArray(who.scopes) || !who.scopes.includes(MEMBER_SCOPE[name])) {
          await count(name, app, "scope");
          return { ...rpcError(id, -32001, words.scope), statusCode: 403, headers: { ...headers, "www-authenticate": `Bearer error="insufficient_scope", scope="${MEMBER_SCOPE[name]}", ${WWW_AUTHENTICATE.slice("Bearer ".length)}` } };
        }
      }
      // Signed in: the member's own counter (the hashed account), not the network address.
      const limit = await underLimit(who ? `member:${who.userId}` : event.requestContext?.http?.sourceIp || event.requestContext?.identity?.sourceIp || "");
      if (!limit.ok) {
        await count(name, app, "limited");
        log("sigmund mcp", { tool: name, app, outcome: "limited", caller: limit.who.slice(0, 12) });
        return rpc(id, text(SAY[language(params?.arguments?.language)][limit.which], null, true));
      }
      let out;
      const args = params?.arguments && typeof params.arguments === "object" ? params.arguments : {};
      try { out = who ? await callMemberTool(name, args, who) : await callTool(name, args, app); }
      catch (error) { log("sigmund mcp failed", { tool: name, reason: error?.name || "Error" }); out = { result: text(SAY[language(params?.arguments?.language)].cantWrite, null, true), outcome: "failed" }; }
      await count(name, app, out.outcome);
      log("sigmund mcp", { tool: name, app, outcome: out.outcome, caller: limit.who.slice(0, 12), ms: clock() - started });
      return rpc(id, out.result);
    }
    if (["resources/list", "prompts/list"].includes(call)) return rpc(id, call === "resources/list" ? { resources: [] } : { prompts: [] });
    return rpcError(id, -32601, `Sigmund doesn't answer ${clean(call, 40)}.`);
  }

  return { handle };
}
