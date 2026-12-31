// "when someone asks find the artist search the web and when someone asks find a track our an album search bandcamp, soundcloud, discogs, spotify if you can", "or another streaming
// platform" (owner, 30 Dec 2026). Read by code, not by the model, so the right places are always looked at and in this order. Nobody is signed in anywhere, no music
// is fetched and no page of a music service is opened: Bandcamp's policy says no program may read its site (offLimits, link-preview.mjs), and SoundCloud and Spotify don't want theirs given to an AI, so those
// are the search engine's title and link. Deezer and Apple Music are asked through their public catalogues, like the release watch does; those give the album and the date.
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
const fromCatalogue = async (place, name, wanted, fetchJson, most) => CATALOGUES[place].list(await fetchJson(CATALOGUES[place].url(wanted.join(" "), most))).filter(one => one.title && /^https:/.test(one.url || "")).filter(one => rightAct(name, one)).map(one => ({ url: one.url, title: `${one.title} by ${one.by || "an act it doesn't name"}`, snippet: [one.album ? `On: ${one.album}.` : "", one.day ? `Out: ${one.day}.` : ""].filter(Boolean).join(" "), site: place }));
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
// "find my track The Delta": theirs, so by the act whose chat it is.
export const ofAct = (name, question, act) => act && !actIn(name) && /(?<!\p{L})(?:my|our|mi[oa]|nostr[oa]|m(?:on|a)|notre|mi|nuestr[oa])(?!\p{L})/iu.test(question) ? `${name} by ${String(act).slice(0, 80)}` : name;
export const artistQuery = name => `${name} music artist`;

const hostOf = url => { try { return new URL(url).hostname.toLowerCase(); } catch { return ""; } }, at = (url, hosts) => hosts.some(host => hostOf(url) === host || hostOf(url).endsWith(`.${host}`));
// Every place at once, answers kept in the order above. Only pages that carry the words of the name, the best match first; a place that didn't answer is told apart from one with nothing.
export async function findTracks(name, { search, bad = () => false, fetchJson = null }) {
  // The "s" of "She's" goes too: with it Apple found nothing (30 Dec 2026). A name of single letters keeps them.
  const bare = words(name).filter(word => !SMALL.has(word)), wanted = bare.some(word => word.length > 1) ? bare.filter(word => word.length > 1) : bare, score = item => { const all = words(`${item.title} ${item.snippet} ${decodeURIComponent(String(item.url).replace(/%(?![0-9a-f]{2})/gi, ""))}`), has = new Set(all), run = all.join(" "); return wanted.filter(word => has.has(word) || word.length > 3 && run.includes(word)).length / (wanted.length || 1); };
  const looked = await Promise.all(TRACK_PLACES.map(async ([place, hosts]) => {
    try {
      const only = hosts.map(host => `site:${host}`).join(" OR "), act = actIn(name); const hits = fetchJson && CATALOGUES[place] ? await fromCatalogue(place, name, wanted, fetchJson) : await search(`${name} ${only}`); const seen = new Set();
      const pick = list => (list || []).filter(item => item?.url && at(item.url, hosts) && !bad(item, name) && !seen.has(item.url) && seen.add(item.url)).map(item => { let points = 0; try { points = score(item); } catch { /* an address that can't be read counts by nothing */ } return { item, points }; }).filter(one => one.points >= 0.6).sort((a, b) => b.points - a.points).slice(0, 2).map(one => LINK_ONLY.has(place) ? { ...one.item, snippet: "" } : one.item);
      const good = pick(hits); if (good.length || !act || /^Tidal/.test(place)) return { place, state: good.length ? "found" : "nothing", items: good };
      // Two ways a song that is out was missed (31 Dec 2026): Apple trips over a word of the title, so everything by that act is held against it here; and a song on an album has no page a search
      // engine shows, so when it came up nowhere the act's own page is given (below) and he asks which record it is on, instead of asking whether it is out.
      if (fetchJson && CATALOGUES[place]) { const title = words(name.replace(/ (?:by|from|di|von) (?!.* (?:by|from|di|von) ).+$/i, "")).filter(word => word.length > 1), whole = item => { const has = new Set(words(item.title)); return title.length > 0 && title.every(word => has.has(word)); }, more = pick((await fromCatalogue(place, name, [act], fetchJson, 200)).filter(whole)); return { place, state: more.length ? "found" : "nothing", items: more }; }
      return { place, state: "nothing", items: [] };
    } catch { return { place, state: "unread", items: [] }; }
  }));
  const by = actIn(name); if (by && !looked.some(one => one.state === "found")) await Promise.all(looked.map(async (one, nth) => {
    const [place, hosts] = TRACK_PLACES[nth]; if (one.state !== "nothing" || fetchJson && CATALOGUES[place] || /^Tidal/.test(place)) return;
    const pages = await search(`${by} ${hosts.map(host => `site:${host}`).join(" OR ")}`).catch(() => []), page = (pages || []).find(item => item?.url && at(item.url, hosts) && !bad(item, name) && (close(item.title).includes(close(by)) || close(hostOf(item.url)).includes(close(by))));
    if (page) Object.assign(one, { state: "act", items: [LINK_ONLY.has(place) ? { ...page, snippet: "" } : page] });
  }));
  return { items: looked.flatMap(one => one.items), looked: looked.map(({ place, state }) => ({ place, state })) };
}
export function trackNote(name, looked) {
  const list = state => looked.filter(one => one.state === state).map(one => one.place).join(", ");
  return `They asked for a track or an album: "${name}". You looked at these places in this order: ${looked.map(one => one.place).join(", ")}.${list("found") ? ` Something came up at: ${list("found")}.` : ""}${list("nothing") ? ` Nothing came up at: ${list("nothing")}.` : ""}${list("act") ? ` The title didn't come up at ${list("act")}, but a page of that act did. A song on an album often has no page of its own that you can see, so this says nothing about whether it is out: say the title didn't come up by itself, give that page, and ask in a few words which record the song is on. Don't ask whether it is out, and don't list the places where nothing came up.` : ""}${list("unread") ? ` Couldn't be looked at just now: ${list("unread")}.` : ""} Answer in that order, one short line for each place where it is, with its number: the title, by whom, and the album and year only when they stand there. A page that is another song, a title that only comes near, or another act of the same name is not it: leave it out, or ask which one they mean. When it was found nowhere, begin with that. When they or <act> say it isn't out yet, say that. Nothing found means you didn't find it there, never that it isn't there or was never released. Never fill in a track list, a date or a credit from memory.`;
}
