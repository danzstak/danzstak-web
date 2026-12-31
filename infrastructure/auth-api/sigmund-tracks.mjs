// "when someone asks find the artist search the web and when someone asks find a track our an album search bandcamp, soundcloud, discogs, spotify if you can", "or another streaming
// platform" (owner, 30 Dec 2026). Read by code, not by the model, so the right places are always looked at and in this order. Nobody is signed in anywhere, no music
// is fetched and no page of a music service is opened: Bandcamp's policy says no program may read its site (offLimits, link-preview.mjs), and SoundCloud and Spotify don't want theirs given to an AI, so those
// are the search engine's title and link. Deezer and Apple Music are asked through their public catalogues, like the release watch does; those give the album and the date.
import { appleArtist, appleArtistsFrom, deezerArtist, deezerArtistsFrom } from "./epk-streaming.mjs";
export const TRACK_PLACES = Object.freeze([
  ["Bandcamp", ["bandcamp.com"]], ["SoundCloud", ["soundcloud.com"]], ["Discogs", ["discogs.com"]], ["Spotify", ["open.spotify.com"]],
  ["Apple Music", ["music.apple.com"]], ["Deezer", ["deezer.com"]], ["Tidal, Beatport and YouTube Music", ["tidal.com", "beatport.com", "music.youtube.com"]]
]);
export const CATALOGUE_HOSTS = Object.freeze(["api.deezer.com", "itunes.apple.com"]);
const LINK_ONLY = new Set(["Bandcamp", "SoundCloud", "Spotify"]);
const CATALOGUES = {
  "Deezer": { url: (name, most = 5) => `https://api.deezer.com/search/track?q=${encodeURIComponent(name)}&limit=${most}`, list: data => (data?.data || []).map(one => ({ title: one.title, by: one.artist?.name, album: one.album?.title, url: one.link })) },
  "Apple Music": { url: (name, most = 5) => `https://itunes.apple.com/search?term=${encodeURIComponent(name)}&media=music&entity=song&limit=${most}`, list: data => (data?.results || []).map(one => ({ title: one.trackName, by: one.artistName, album: one.collectionName, day: String(one.releaseDate || "").slice(0, 10), url: String(one.trackViewUrl || "").replace(/[?&]uo=\d+$/, "") })) }
};
// "Crossing the Rubicon by Eroticon" is not Sabaton's song of that name (seen in the real catalogue, 30 Dec 2026). "Stand by Me" is a title, so the whole name may also stand in the title itself.
const actIn = name => / (?:by|from|di|von) (?!.* (?:by|from|di|von) )(.+)$/i.exec(name)?.[1].trim() || "";
const close = text => words(text).join(""), rightAct = (name, one) => { const act = actIn(name); return !act || close(one.by).includes(close(act)) || close(one.title).includes(close(name)); };
const fromCatalogue = async (place, name, wanted, fetchJson, most) => CATALOGUES[place].list(await fetchJson(CATALOGUES[place].url(wanted.join(" "), most))).filter(one => one.title && /^https:/.test(one.url || "")).filter(one => rightAct(name, one)).map(asItem(place));
// Everything by one act, by its own number: from their links, or the artist of exactly that name. A search for the word "Eroticon" gives Exoticón and Emoticon first and never that act (31 Dec 2026).
const BY_NUMBER = {
  "Deezer": async (act, links, fetchJson) => { const ids = links.map(deezerArtist).filter(Boolean), of = ids.length ? ids : deezerArtistsFrom(await fetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(act)}&limit=10`), act); return (await Promise.all([...new Set(of)].slice(0, 2).map(id => fetchJson(`https://api.deezer.com/artist/${id}/albums?limit=100`)))).flatMap(got => got?.data || []).map(one => ({ title: one.title, by: act, day: one.release_date, url: one.link })); },
  "Apple Music": async (act, links, fetchJson) => { const ids = links.map(appleArtist).filter(Boolean), of = ids.length ? ids : appleArtistsFrom(await fetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(act)}&entity=musicArtist&limit=10`), act); return of.length ? CATALOGUES["Apple Music"].list(await fetchJson(`https://itunes.apple.com/lookup?id=${[...new Set(of)].slice(0, 2).join(",")}&entity=song&limit=200`)) : []; }
};
const asItem = place => one => ({ url: one.url, title: `${one.title} by ${one.by || "an act it doesn't name"}`, snippet: [one.album ? `On: ${one.album}.` : "", one.day ? `Out: ${one.day}.` : ""].filter(Boolean).join(" "), site: place });
const FIND = /^(?:hey |hi |ok |so |yo |please |pls |per favore |por favor |s'il te plaît |can you |could you |will you |i need you to |i want you to |help me |puoi |puedes |peux-tu |tu peux )*(?:find|search(?: up)?|look (?:up|for)|where(?:'s| is| can (?:i|you|we) (?:find|hear|get|listen to|stream|buy))|who (?:made|sings|sang|did|recorded|plays|is)|cerca(?:mi|re)?|trova(?:mi|re)?|dov'è|dove (?:trovo|sento|è)|chi (?:ha fatto|canta|è)|cherche(?:r|z)?|trouve(?:r|z)?|où (?:est|trouver|écouter)|qui (?:a fait|chante|est)|busca(?:r|me)?|encuentra(?:me)?|encontrar|dónde (?:está|encuentro|escucho)|quién (?:hizo|canta|es))(?!\p{L})\s*(?:for |me |us |up |moi |nous )*/iu;
const DET = "(?:the |a |an |this |that |my |our |his |her |their |il |lo |la |le |l'|un |una |une |uno |el |los |mi |mio |mia |mon |ma |mes |su |questo |questa |ce |cette |este |esta )*(?:new |newest |latest |last |old |first |nuovo |nuova |ultimo |nouvel |nouveau |dernier |nuevo |último )?";
const NOUN = "(?:track|song|tune|album|ep|lp|single|record|remix|mixtape|traccia|canzone|brano|singolo|disco|morceau|chanson|titre|canción|cancion|tema|sencillo|sencilla)";
const NOT_ONE = "(?:shops?|stores?|labels?|fairs?|pools?|deals?|compan(?:y|ies)|players?|plants?|producers?|engineers?|contracts?|contests?|art|artwork|covers?|names?|titles?|ideas?|for|to|that|about|like|so|per|pour|para|che|qui|que)";
const FIRST = new RegExp(`^${DET}${NOUN}(?!\\p{L})[:,]?\\s*(?:called |named |titled |by the name of |chiamat[oa] |intitolat[oa] |appelée? |llamad[oa] )?(?!${NOT_ONE}(?!\\p{L}))(?=\\S)`, "iu");
const LAST = new RegExp(`(?:^|\\s)${NOUN}(?:\\s+(?:by|from|di|de|von)\\s+.{2,60})?$`, "iu");
const ON = /\s+(?:on|su|sur|en)\s+(?:bandcamp|sound ?cloud|discogs|spotify|apple music|deezer|tidal|beatport|you ?tube(?: music)?|amazon music)$/iu;
const ACT = new RegExp(`^${DET}(?:artist|band|act|dj|singer|musician|rapper|artista|gruppo|cantante|groupe|artiste|chanteu(?:r|se)|banda|grupo|músico)(?!\\p{L})[:,]?\\s*(?:called |named |by the name of |chiamat[oa] |appelée? |llamad[oa] )?(?=\\S)`, "iu");
// Something else is meant: people or places for hire, something for a post, a file on their own machine, or their own numbers.
const ELSE = /(?<!\p{L})(?:for (?:my|our|the|a|this|us|me)|in my|on my|laptop|computer|folders?|files?|playlists?|curators?|streams|plays|royalt\p{L}*|reports?|numbers|producer|engineer|studio|drummer|bassist|venue|clubs?|gigs?|shows?|blogs?|radio|press|magazines?|outlets?|reviewers?|lawyer|manager|near|copyright|sample|loops?|per (?:il|la) mi[oa]|pour m(?:on|a)|para mi)(?!\p{L})/iu;
const VAGUE = /^(?:for|to|in|near|from|that|who|with|who's|per|pour|para|a|di|qui|que|che|of the (?:year|week|month)|of my|i like)(?!\p{L})/iu, OF_ONE = new RegExp(`(?:of|behind|for|di|de|du)\\s+${DET}${NOUN}(?!\\p{L})`, "iu");
const named = text => text.replace(/["“”«»?!]+/g, " ").replace(/\s+/g, " ").replace(/^[\s,:.-]+|[\s,:.-]+$/g, "").slice(0, 100), words = text => String(text || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const SMALL = new Set(["the", "a", "an", "by", "of", "and", "from", "feat", "ft", "featuring", "di", "de", "il", "la", "le", "el", "un", "una"]);

// What they asked for: {kind: "track" | "artist", name}, or null when it is another question.
export function musicAsk(question) {
  const said = String(question || "").replace(/[“”]/g, "\"").replace(/’/g, "'").replace(/\s+/g, " ").trim(); if (said.length > 160 || /[.?!]\s+\S/.test(said)) return null;
  const verb = FIND.exec(said); if (!verb) return null; let rest = said.slice(verb[0].length).replace(/[?.!\s]+$/, "").replace(/\s+(?:please|pls|for me|per favore|por favor)$/i, ""); if (!rest) return null;
  const who = /^\p{L}*\s*(?:who|chi|qui|quién) (?:is|è|est|es)\s/iu.test(verb[0]), of = OF_ONE.exec(rest);
  if (ACT.test(rest)) { const after = rest.slice(of ? of.index + of[0].length : ACT.exec(rest)[0].length), name = named(after); if (!name || ELSE.test(after) || !of && VAGUE.test(after)) return null; return { kind: of ? "track" : "artist", name }; }
  if (ELSE.test(rest) || who) return null;
  const on = ON.test(rest); rest = rest.replace(ON, ""); const first = FIRST.exec(rest);
  if (!first && !LAST.test(rest) && !on) return null;
  if (!first && !on && new RegExp(`^${DET}${NOUN}$`, "iu").test(rest)) return null;
  const name = named(first ? rest.slice(first[0].length) : rest.replace(new RegExp(`\\s${NOUN}(?=$|\\s+(?:by|from|di|de|von)\\s)`, "iu"), "").replace(new RegExp(`^${DET}(?=\\S+\\s)`, "iu"), whole => /^the $/i.test(whole) ? whole : ""));
  return words(name).some(word => !SMALL.has(word)) ? { kind: "track", name } : null;
}
// "where can people hear She's a Goddess?", "is Crossing the Rubicon online anywhere?" (31 Dec 2026): a song by its title alone. The second is only one when that title stands in their own
// things, so "is my page up?" stays what it is: sure is false.
const SHOPS = "(?:bandcamp|sound ?cloud|discogs|spotify|apple music|deezer|tidal|beatport|you ?tube(?: music)?)";
const HEAR = /^(?:hey |hi |ok |so |yo )*(?:where (?:can|could|do|will) (?:people|fans|they|everyone|folks|(?:my|our) fans) (?:hear|listen to|stream)|dove (?:si può|possono|può la gente) (?:sentire|ascoltare)|où (?:peut-on|on peut|les gens peuvent) (?:écouter|entendre)|dónde (?:se puede|pueden|puede la gente) (?:escuchar|oír))\s+(.+)$/iu;
const OUT = new RegExp(`^(?:hey |hi |ok |so |yo )*(?:(?:is|are|è|está) (.+?) (?:out|up|online|live|streaming|available|uscit[oa]|en línea|(?:on|su|en) ${SHOPS})|est-ce que (.+?) est (?:en ligne|sortie?|sur ${SHOPS}))(?: (?:anywhere|somewhere|yet|already|now|online|già|déjà|ya|quelque part|da qualche parte|en algún sitio))*$`, "iu");
const NO_TITLE = /^(?:(?:my|our|the|your|this|that|these|all|la|mia|nostra|notre|ma|mi|nuestra|de) )*(?:it|them|us|me|you|him|her|this|that|these|music|songs?|tracks?|stuff|sound|sets?|band|act|(?:new |latest |last )?(?:single|record|album|ep|release|catalog(?:ue)?|music|song|track|stuff)s?|musica|musique|música|canzoni|chansons|canciones)$/iu;
export function hearAsk(question) {
  const said = String(question || "").replace(/[“”]/g, "\"").replace(/’/g, "'").replace(/\s+/g, " ").trim().replace(/[?.!\s]+$/, ""); if (said.length > 120 || /[.?!]\s+\S/.test(said)) return null;
  const hear = HEAR.exec(said), out = hear ? null : OUT.exec(said), rest = (hear?.[1] || out?.[1] || out?.[2] || "").replace(ON, ""), first = FIRST.exec(rest), name = named(first ? rest.slice(first[0].length) : rest);
  return name && !ELSE.test(rest) && !NO_TITLE.test(name) && words(name).some(word => !SMALL.has(word)) ? { kind: "track", name, sure: Boolean(hear) } : null;
}
export const byAct = (name, act) => act && !actIn(name) ? `${name} by ${String(act).slice(0, 80)}` : name;
// "find my track The Delta": theirs, so by the act whose chat it is.
export const ofAct = (name, question, act) => act && !actIn(name) && /(?<!\p{L})(?:my|our|mi[oa]|nostr[oa]|m(?:on|a)|notre|mi|nuestr[oa])(?!\p{L})/iu.test(question) ? `${name} by ${String(act).slice(0, 80)}` : name;
export const artistQuery = name => `${name} music artist`;

const hostOf = url => { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } }, at = (url, hosts) => hosts.some(host => hostOf(url) === host || hostOf(url).endsWith(`.${host}`));
// Every place at once, answers kept in the order above. Only pages that carry the words of the name, the best match first; a place that didn't answer is told apart from one with nothing.
// The band's own things come before any search (his teacher, 31 Dec 2026: "Crossing the Rubicon" was "nowhere" while its SoundCloud link stood in that band's own press kit). own: { act, links: [{ label, url }], text, sheets: [{ title, date, where }], vinyl } of the member who asks.
const titleOnly = name => name.replace(/ (?:by|from|di|von) (?!.* (?:by|from|di|von) ).+$/i, ""), OWN_MOST = 4;
export function ownTracks(name, own) {
  if (!own) return null; const act = actIn(name), title = words(act ? titleOnly(name) : name).filter(word => word.length > 1); if (!title.length || act && !close(own.act).includes(close(act)) && !close(act).includes(close(own.act) || "-")) return null;
  const run = text => ` ${words(text).filter(word => word.length > 1).join(" ")} `, has = text => run(text).includes(` ${title.join(" ")} `), seen = new Set();
  const items = (own.links || []).filter(one => /^https:\/\//.test(one?.url || "") && has(one.label) && !seen.has(one.url.replace(/\/$/, "")) && seen.add(one.url.replace(/\/$/, ""))).slice(0, OWN_MOST).map(one => ({ url: one.url, title: `${String(one.label).slice(0, 120)} by ${own.act}`, site: hostOf(one.url), snippet: "From their own press kit on DanzStak." }));
  const sheet = (own.sheets || []).find(one => has(one.title) || (one.tracks || []).some(has)), vinyl = (own.vinyl || []).some(mark => run(mark).trim() === title.join(" ")), line = items.length ? "" : String(own.text || "").split(/\n|(?<=[.!?]) /).find(has)?.trim().slice(0, 300) || "";
  return items.length || sheet || vinyl || line ? { items, sheet: sheet ? { title: sheet.title, date: sheet.date || "", where: sheet.where || "" } : null, vinyl, line } : null;
}
export async function findTracks(name, { search, bad = () => false, fetchJson = null, own = null }) {
  // The "s" of "She's" goes too: with it Apple found nothing (30 Dec 2026). A name of single letters keeps them.
  const bare = words(name).filter(word => !SMALL.has(word)), wanted = bare.some(word => word.length > 1) ? bare.filter(word => word.length > 1) : bare, score = item => { const all = words(`${item.title} ${item.snippet} ${decodeURIComponent(String(item.url).replace(/%(?![0-9a-f]{2})/gi, ""))}`), has = new Set(all), run = all.join(" "); return wanted.filter(word => has.has(word) || word.length > 3 && run.includes(word)).length / (wanted.length || 1); };
  const looked = await Promise.all(TRACK_PLACES.map(async ([place, hosts]) => {
    try {
      const only = hosts.map(host => `site:${host}`).join(" OR "), act = actIn(name); const hits = fetchJson && CATALOGUES[place] ? await fromCatalogue(place, name, wanted, fetchJson) : await search(`${name} ${only}`); const seen = new Set();
      const pick = list => (list || []).filter(item => item?.url && at(item.url, hosts) && !bad(item, name) && !seen.has(item.url) && seen.add(item.url)).map(item => { let points = 0; try { points = score(item); } catch { /* an address that can't be read counts by nothing */ } return { item, points }; }).filter(one => one.points >= 0.6).sort((a, b) => b.points - a.points).slice(0, 2).map(one => LINK_ONLY.has(place) ? { ...one.item, snippet: "" } : one.item);
      const good = pick(hits); if (good.length || !act || /^Tidal/.test(place)) return { place, state: good.length ? "found" : "nothing", items: good };
      // Two ways a song that is out was missed (31 Dec 2026): Apple trips over a word of the title, so everything by that act is held against it here; and a song on an album has no page a search
      // engine shows, so when it came up nowhere the act's own page is given (below) and he asks which record it is on, instead of asking whether it is out.
      if (fetchJson && CATALOGUES[place]) { const title = words(titleOnly(name)).filter(word => word.length > 1), whole = item => { const has = new Set(words(item.title)); return title.length > 0 && title.every(word => has.has(word)); }, links = (own?.links || []).map(one => one?.url), theirs = pick((await BY_NUMBER[place](act, links, fetchJson).catch(() => [])).filter(one => one.title && /^https:/.test(one.url || "")).map(asItem(place)).filter(whole)), more = theirs.length ? theirs : pick((await fromCatalogue(place, name, [act], fetchJson, 200)).filter(whole)); return { place, state: more.length ? "found" : "nothing", items: more }; }
      return { place, state: "nothing", items: [] };
    } catch { return { place, state: "unread", items: [] }; }
  }));
  const mine = ownTracks(name, own), by = actIn(name); if (by && !mine && !looked.some(one => one.state === "found")) await Promise.all(looked.map(async (one, nth) => {
    const [place, hosts] = TRACK_PLACES[nth]; if (one.state !== "nothing" || fetchJson && CATALOGUES[place] || /^Tidal/.test(place)) return;
    const pages = await search(`${by} ${hosts.map(host => `site:${host}`).join(" OR ")}`).catch(() => []), page = (pages || []).find(item => item?.url && at(item.url, hosts) && !bad(item, name) && (close(item.title).includes(close(by)) || close(hostOf(item.url)).includes(close(by))));
    if (page) Object.assign(one, { state: "act", items: [LINK_ONLY.has(place) ? { ...page, snippet: "" } : page] });
  }));
  const had = new Set((mine?.items || []).map(one => one.url.replace(/\/$/, ""))); return { items: [...(mine?.items || []), ...looked.flatMap(one => one.items).filter(one => !had.has(one.url.replace(/\/$/, "")))], looked: looked.map(({ place, state }) => ({ place, state })), mine };
}
export function trackNote(name, looked, mine = null) {
  const first = mine ? ` You looked at their own things first.${mine.items.length ? ` It is in their own press kit: the first ${mine.items.length === 1 ? "result" : `${mine.items.length} results`} below. That is their own song, so begin with where it is ("It's on your SoundCloud."), and never ask whether it is out.` : ""}${mine.line ? ` Their press kit says: "${mine.line}" So it is theirs and you know which record it belongs to only if that line says so.` : ""}${mine.sheet ? ` Their own release sheet with you has "${mine.sheet.title}"${mine.sheet.where ? `, ${mine.sheet.where === "vinyl" ? "only on vinyl" : mine.sheet.where}` : ""}${mine.sheet.date ? `, release date ${mine.sheet.date}` : ""}.` : ""}${mine.vinyl ? " They keep it to vinyl: say so, and don't look for it in the stores." : ""} Then one short line on the stores: where it came up, or that you don't see it in the stores yet. Whether a distributor is still checking it you don't know unless they told you.` : "";
  const list = state => looked.filter(one => one.state === state).map(one => one.place).join(", ");
  return `They asked for a track or an album: "${name}". ${first} You looked at these places in this order: ${looked.map(one => one.place).join(", ")}.${list("found") ? ` Something came up at: ${list("found")}.` : ""}${list("nothing") ? ` Nothing came up at: ${list("nothing")}.` : ""}${list("act") ? ` The title didn't come up at ${list("act")}, but a page of that act did. A song on an album often has no page of its own that you can see, so this says nothing about whether it is out: say the title didn't come up by itself, give that page, and ask in a few words which record the song is on. Don't ask whether it is out, and don't list the places where nothing came up.` : ""}${list("unread") ? ` Couldn't be looked at just now: ${list("unread")}.` : ""} Answer in that order, one short line for each place where it is, with its number: the title, by whom, and the album and year only when they stand there. A page that is another song, a title that only comes near, or another act of the same name is not it: leave it out, or ask which one they mean. When it was found nowhere, begin with that. When they or <act> say it isn't out yet, say that. Nothing found means you didn't find it there, never that it isn't there or was never released. Never fill in a track list, a date or a credit from memory.`;
}
