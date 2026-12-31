"use strict";
// Which of the member's own facts answers a form's label. No AI and no guess: a label he doesn't know is the member's.
(root => {
  const plain = text => String(text || "").replace(/([a-z])([A-Z])/g, "$1 $2").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[_\-*:?()[\]/.,'’"]+/g, " ").replace(/\s+/g, " ").trim();
  // Only the member's, whatever else the label says: sign-in, checks and codes, money, signatures, ID, tax, bank.
  const YOURS = /\b(password|passwort|mot de passe|contrasena|passcode|pin|username|user name|captcha|robot|verification|verify|one time|otp|security (question|answer|code)|promo code|card|cardholder|cvv|cvc|iban|bic|swift|sort code|routing|bank|account (number|no)|paypal|venmo|payment|fee|price|budget|signature|sign here|signed|initials|terms|agree|consent|passport|social security|ssn|national insurance|driver s|licen[cs]e|tax|vat|ein|w 9|w9|codice fiscale|partita iva|siret|nif|date of birth|birthday|birth|dob|age|gender|ethnicity|race|nationality|citizenship|visa|disability|insurance)\b/;
  // Someone else's details, or about this one show: his EPK can't answer.
  const OTHERS = /\b(emergency|agent|agency|manager|management|publicist|lawyer|reference|referred|referral|friend|venue|promoter|company|organi[sz]ation|label|publisher|sponsor|event|festival name|opponent|co writer|alternate|alternative contact|secondary|second contact|fax|area code|country code|extension|street|address line|hear about|heard about)\b/;
  const has = (label, words) => new RegExp(`\\b(${words})\\b`).test(label), only = (label, words) => new RegExp(`^(your |the |il tuo |la tua |votre |ton |ta |tu |su )?(${words})( required| optional| obbligatorio| obligatoire| obligatorio)?$`).test(label);
  const WHO = "band|artist|act|dj|performer|group|project|artista|gruppo|groupe|grupo|artiste|kunstler|interpret";
  const host = (act, names) => [...act.socialLinks, ...act.musicLinks, ...act.videoLinks].find(link => { const at = new URL(link.url).hostname.replace(/^www\./, ""); return names.some(name => at === name || at.endsWith(`.${name}`)); })?.url || "";
  const SITES = { instagram: ["instagram.com"], facebook: ["facebook.com"], tiktok: ["tiktok.com"], youtube: ["youtube.com", "youtu.be"], spotify: ["open.spotify.com"], soundcloud: ["soundcloud.com"], bandcamp: ["bandcamp.com"], "apple music": ["music.apple.com"], mixcloud: ["mixcloud.com"], twitter: ["x.com", "twitter.com"], beatport: ["beatport.com"], bandsintown: ["bandsintown.com"], songkick: ["songkick.com"] };
  const asksGenre = label => !has(label, "other|which|excluded") && has(label, "genre|genres|style of music|music style|musical style|genere|estilo|genero");
  const list = (items, by = "\n") => items.length ? [items.join(by)] : [];
  // A royalty form, from the royalty sheet: about: { me } for a sign-up, or { me, song } for one song. A share, a role, a
  // publisher's or a co-writer's part is never answered: those are the member's to agree and to read.
  const ROYALTY = {
    me: [["first", "(legal )?(first|given) name( and middle name)?|(legal )?first and middle names?"], ["last", "(legal )?(last|family) name|(legal )?surname"], ["name", "(full )?legal name|full name|(legal )?first and last name"],
      ["stage", "(solo |featured )?(artist|performer|stage|band|group)( or (band|group|artist|stage))? names?|stage name|band names?|artist names?"], ["label", "(record )?label names?|record label|name of (the |your )?label"], ["publisher", "(music )?publish(er|ing)( company)? name|music publisher"], ["ipi", "(your |writer )ipi( name)?( number)?"], ["publisherIpi", "publisher ipi( name)?( number)?"],
      ["isni", "(your )?isni( number| code| id)?"], ["member", "member name|name of (the )?member"]],
    song: [["title", "(song|work|track|recording|primary|original)( work)? title|title( of (the |your )?(song|work|recording|track))?"], ["artist", "(recording|featured|main|performing) artists?( name)?|artist( name)?|performer( name)?|recorded by"], ["isrc", "isrc( code| number)?"], ["iswc", "iswc( code| number)?"], ["release", "(release|album)( title| name)?"], ["year", "(release |recording )?year( of release| released)?"],
      ["writerFirst", "writer first( and middle)? names?"], ["writerLast", "writer (last|sur) ?name"], ["writerIpi", "writer ipi( name)?( number)?"]]
  };
  function royal(rawLabel, { me, song }) {
    const label = plain(rawLabel), none = { fact: "", values: [] }; if (!label || YOURS.test(label) || has(label, "co writer|manager|agent|heir|beneficiary|emergency|former|previous|parent|guardian|payee|company contact|authorized")) return none;
    const one = song?.writers.length === 1 ? song.writers[0] : {}; // more writers: which box is whose is the member's to say
    const value = song ? { ...song, writerFirst: one.first, writerLast: one.last, writerIpi: one.ipi } : { ...me, name: me.first && me.last ? `${me.first} ${me.last}` : "", stage: me.stage.includes(",") && !/names$/.test(label) ? "" : me.stage, member: me.publisher || (me.first && me.last ? `${me.first} ${me.last}` : "") }; // The MLC: the publishing name if there is one, else the legal name
    const fact = ROYALTY[song ? "song" : "me"].find(([, words]) => only(label, words))?.[0] || "";
    return value[fact] ? { fact, values: [value[fact]] } : none;
  }
  // A distributor's release form, from the release sheet. An answer that differs from song to song is the band's to place; so is a writer or performer with more than one name.
  const MUSIC = [["Release Title", "(release|single|album|ep) (title|name)|title of (the |your )?(release|single|album)"], ["Version", "(release )?version( info| information| title)?"], ["Main Artist Name", "(main|primary) artists?( names?)?|artist names?"], ["Language", "(release |lyrics? |title )?language( of (the )?(lyrics|release|title))?"], ["Primary Genre", "(primary|main) genre|genre"], ["Label Name", "(record )?label( name)?"], ["Release Date", "(digital |sales? |planned )?release date"],
    ["Previously Released", "previously released|(has|was) (this|the) (release|single|album|song|track) (been )?(previously )?released( before| previously)?|is this (release|single|album) previously released"], ["Track Title", "(track|song) (title|name)"], ["Songwriter", "songwriters?( names?)?"], ["Performers", "performers?( names?)?"], ["Producer / Engineer", "producers?( names?)?|producer engineer( names?)?"],
    ["Cover song", "cover song|is (this|it|the song|the track|this song|this track) a cover( song| version)?"], ["Contains lyrics", "contains lyrics|(does|do) (this|the|your) (song|track) (contain|have) lyrics"], ["Explicit", "explicit( lyrics| content)?|(is|does) (this|the|your) (song|track) (explicit|contain explicit (lyrics|content))"], ["ISRC", "isrc( code| number)?"]];
  function musical(rawLabel, options, rows, date = false, hint = "") {
    const label = plain(String(rawLabel || "").replace(/\(?\b[mdy]{2,4}\s?[/-]\s?[mdy]{2}\s?[/-]\s?[mdy]{2,4}\b\)?/i, " ")), none = { fact: "", values: [], picks: [] }; if (!label || YOURS.test(label)) return none;
    const fact = MUSIC.find(([, words]) => only(label, words))?.[0]; if (!fact) return none;
    const values = [...new Set(rows.filter(row => row.label === fact).map(row => row.value))], value = values.length === 1 && !values[0].includes("\n") ? values[0] : ""; if (!value) return none;
    if (options) { const hits = options.flatMap((option, at) => option && plain(option) === plain(value) ? [at] : []); return hits.length === 1 ? { fact, values: [], picks: hits } : none; }
    if (fact === "Release Date" && !date) { const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value), shape = /\b(mm ?\/ ?dd ?\/ ?yyyy|dd ?\/ ?mm ?\/ ?yyyy|yyyy-mm-dd)\b/i.exec(`${hint} ${rawLabel}`)?.[1].toLowerCase().replace(/ /g, ""); return day && shape ? { fact, values: [shape.startsWith("mm") ? `${day[2]}/${day[3]}/${day[1]}` : shape.startsWith("dd") ? `${day[3]}/${day[2]}/${day[1]}` : value], picks: [] } : none; }
    return { fact, values: [value], picks: [] };
  }
  // { fact, values }: the values from longest to shortest; the first that fits the box is used whole.
  function answer(rawLabel, type, act, release, mode) {
    // "Group Name* as it should appear on the schedule": the question ends at its star, the rest is help.
    const whole = String(rawLabel || ""), star = whole.indexOf("*"), label = plain((star > 1 ? whole.slice(0, star) : whole).replace(/\((ex|e\.g|eg|example|es|p\. ?ex|p\. ?ej)\b[^)]*\)/i, " ")), none = { fact: "", values: [] }, give = (fact, ...values) => ({ fact, values: values.flat().filter(Boolean) });
    if (!label || YOURS.test(plain(whole)) || /\b((first|last|given|family|middle) name|surname)\b/.test(plain(whole)) && !/first (name )?(and|&) last/.test(plain(whole))) return none; // one name isn't split in two
    if (mode === "release" && release) {
      if (has(label, "sub ?headline|sub ?title|summary|abstract|teaser|lead|sommario|resume|chapeau|resumen|subtitulo")) return give("summary", release.summary);
      if (has(label, "headline") || only(label, "title|press release title|release title|titolo|titre|titular|titulo|news title")) return give("headline", release.headline);
      if (has(label, "(press )?release (text|body|content|copy)|body|full text|article text|news text|testo|texte|texto") || only(label, "press release|release|content|text|article|story|comunicato|communique|comunicado")) return give("body", release.body);
      if (only(label, "city|town|dateline|location|citta|ville|ciudad")) return give("city", release.city);
      if (has(label, "keywords|tags")) return give("genres", list(release.genres, ", "));
    }
    // A count ("Instagram followers", "How many members") is a number his EPK doesn't hold, never a link or a list.
    if (!act || OTHERS.test(label) || has(label, "how many|number of|followers|following|subscribers|listeners|streams|views|plays|handle|numero di|numero de (miembros|seguidores)|nombre de (membres|musiciens)|cuantos")) return none;
    if (type === "tel" || only(label, "(contact |booking |mobile |cell )?(phone|telephone|mobile|phone number|telephone number|mobile number|telefono|telefon|numero de telephone)")) return give("bookingPhone", act.bookingPhone);
    if (type === "email" || only(label, "(contact |booking |confirm |repeat |confirm your )?(e ?mail|e ?mail address|courriel|correo|correo electronico|indirizzo e ?mail|adresse e ?mail)")) return give("bookingEmail", act.bookingEmail);
    for (const [name, hosts] of Object.entries(SITES)) if (has(label, name)) return give(name, host(act, hosts));
    if (has(label, "epk|press ?kit|electronic press kit|media kit")) return type === "textarea" || type === "url" || /\b(link|url|epk|kit)\b/.test(label) ? give("epkUrl", act.epkUrl) : none;
    if (only(label, "website|web site|site|homepage|url|website url|web address|(band|artist) website|sito|sito web|site web|sitio web|pagina web|webseite")) return give("website", act.website, act.epkUrl);
    if (has(label, "video|videos") && (type === "url" || has(label, "link|links|url") || only(label, "(live |music )?videos?"))) return give("videoLinks", type === "textarea" ? list(act.videoLinks.map(link => link.url)) : [], act.videoLinks[0]?.url);
    if (has(label, "social|socials") && (type === "url" || has(label, "link|links|url|profiles") || only(label, "socials|social media"))) return give("socialLinks", type === "textarea" ? list(act.socialLinks.map(link => link.url)) : [], act.socialLinks[0]?.url);
    if (has(label, "music|listen|song|songs|track|tracks|audio|musica|musique") && (type === "url" || has(label, "link|links|url|listen"))) return give("musicLinks", type === "textarea" ? list(act.musicLinks.map(link => link.url)) : [], act.musicLinks[0]?.url);
    if (type === "url" || has(label, "link|links|url")) return none;
    if (only(label, `(${WHO})(( or| and| o| ou)? (${WHO}))*( s)?( name)?|(name of|nom du|nom de l|nome del|nome della|nome dell|nombre del|nombre de la) (the |your )?(${WHO})( or (${WHO}|show))?|stage name|nome d arte|nom de scene|nombre artistico|bandname|kunstlername`)) return give("artistName", act.artistName);
    if (only(label, "(contact|booking contact) ?(name|person)?( name)?|(contact )?full name( first (and )?last name)?|name|nome|nom|nombre|nome e cognome|nombre completo|nom complet")) return give("bookingName", act.bookingName);
    if (asksGenre(label)) return give("genres", list(act.genres, ", "));
    if (only(label, "home ?town|city|town|location|based in|where are you (based|from)|city and state|city state|home city|citta|ville|ciudad|origine")) return give("hometown", act.hometown);
    if (has(label, "short bio|brief bio|short biography|mini bio|short description|biografia breve|bio courte|biografia corta|boilerplate") || mode === "release" && only(label, "about( us)?")) return give("shortBio", act.shortBio, act.shortPitch);
    if (has(label, "bio|biography|biografia|biographie") || new RegExp(`\\babout (you|yourself|yourselves|your (music|${WHO})|(the |this )?(${WHO}))( required| optional)?$`).test(label) || only(label, `(${WHO}) description|description of (the |your )?(${WHO})`)) return give("bio", act.bio, act.shortBio, act.shortPitch);
    if (has(label, "sounds like|for fans of|similar artists|similar acts|comparable")) return give("fansOf", list(act.fansOf, ", "));
    if (only(label, "((full |current )?band |current |our )(line ?up|members)( and instruments)?|names of (all )?(band )?members|membri|membres|miembros|integrantes|formazione")) return give("lineup", list(act.lineup, type === "textarea" ? "\n" : ", "));
    if (has(label, "past shows|previous shows|notable shows|past performances|previous performances|performance history|live history|shows played")) return give("notableShows", list(act.notableShows));
    if (only(label, "(key |main |career |notable )?(achievements|awards|highlights|career highlights)( and (awards|achievements))?")) return give("achievements", list(act.achievements));
    if (only(label, "discography|(past |previous |recent )?releases")) return give("releases", list(act.releases));
    if (only(label, "(press )?(quotes|reviews)|press quotes and reviews")) return give("pressQuotes", list(act.pressQuotes));
    if (has(label, "tech rider|technical rider|technical requirements|tech requirements|technical needs|backline")) return give("techRequirements", act.techRequirements);
    if (has(label, "hospitality")) return give("hospitalityRequirements", act.hospitalityRequirements);
    if (mode === "act" && (only(label, "message|your message|messaggio|mensaje|nachricht|pitch") || has(label, "pitch|why should we book"))) return give("shortPitch", act.shortPitch);
    return none;
  }
  // Which of a question's choices his EPK answers: a genre in the act's own words, DJ, solo or band, the country it is from.
  // Only a choice that says the same thing counts; anything else, and every yes or no, is the member's.
  const SAME = { usa: "united states", us: "united states", "united states of america": "united states", uk: "united kingdom", england: "united kingdom", scotland: "united kingdom", wales: "united kingdom", italia: "italy", espana: "spain", deutschland: "germany" };
  const NUMBER = { one: 1, two: 2, three: 3, four: 4, five: 5 };
  function choose(rawLabel, options, act, many, writes = false) {
    const label = plain(rawLabel), none = { fact: "", picks: [] };
    if (!act || !label || YOURS.test(label) || OTHERS.test(label)) return none;
    const texts = options.map(option => YOURS.test(plain(option)) ? "" : option), whole = (option, want) => plain(option) === want, part = (option, want) => String(option).split(/[/,|]/).some(piece => plain(piece) === want);
    const one = want => { for (const test of [whole, part]) { const hits = texts.flatMap((option, at) => option && test(option, want) ? [at] : []); if (hits.length === 1) return hits[0]; if (hits.length) return -1; } return -1; };
    if (asksGenre(label)) {
      const hits = [...new Set(act.genres.map(genre => one(plain(genre))).filter(at => at >= 0))], most = label.match(/\b(?:up to|max|maximum|maximum of|pick|choose|select|only|fino a|massimo|jusqu a|maximum de|hasta|maximo)\s+(\d|one|two|three|four|five)\b/)?.[1];
      return hits.length ? { fact: "genres", picks: hits.slice(0, many ? Number(NUMBER[most] || most) || hits.length : 1) } : none;
    }
    if (only(label, "(type|kind) of (act|artist|performer|group|project)|(act|artist|performer|group) (type|category)|tipo di (artista|progetto)|type d artiste|tipo de artista|(type|kind) of (performance|set)|(performance|set) type|tipo di (performance|esibizione)|type de (performance|set)|tipo de (actuacion|set)")) {
      const LIVE = ["live act", "live", "live set", "live performance", "live pa"];
      // Hybrid (the owner, 27 Dec 2026): live is the main answer, and hybrid goes in the write-in where the form has one. An act that is
      // more DJ says DJ in its EPK and gets the DJ slot.
      if (act.actType === "hybrid") {
        const own = ["hybrid", "hybrid set", "hybrid act", "hybrid dj live", "dj and live", "dj live", "both"].map(one).find(hit => hit >= 0), dj = one("dj"), live = LIVE.map(one).find(hit => hit >= 0);
        const other = writes ? texts.findIndex(option => /^(other|altro|altra|autre|otro|otra)\b/.test(plain(option))) : -1;
        if (own !== undefined) return { fact: "actType", picks: [own] };
        if (live === undefined) return none;
        if (other >= 0) return many ? { fact: "actType", picks: [live, other], write: "Hybrid: live and DJ" } : { fact: "actType", picks: [other], write: "Live (hybrid: live and DJ)" };
        return { fact: "actType", picks: many && dj >= 0 ? [dj, live] : [live] };
      }
      const wants = act.actType === "dj" ? ["dj", "dj producer"] : act.actType === "solo" ? ["solo", "solo artist", "solo act", "solo performer", "solista", "artiste solo", ...LIVE] : act.actType === "band" && act.lineup.length > 1 ? ["band", "group", "gruppo", "groupe", "grupo", "banda", "live band", ...LIVE] : act.actType === "electronic" ? ["electronic live act", ...LIVE] : [];
      const at = wants.map(one).find(hit => hit >= 0); return at === undefined ? none : { fact: "actType", picks: [at] };
    }
    if (only(label, "country|country of origin|home country|(band|artist) country|paese|nazione|pays|pais")) {
      const home = plain(act.hometown.split(",").at(-1)), same = text => SAME[text] || text, hits = home ? texts.flatMap((option, at) => option && same(plain(option)) === same(home) ? [at] : []) : [];
      return hits.length === 1 ? { fact: "country", picks: hits } : none;
    }
    return none;
  }
  // A box for a picture of the act, by its own words; never one for an ID or a receipt.
  const photo = label => { const text = plain(label); return has(text, "photo|photos|picture|pictures|image|images|headshot|press shot|logo|foto|fotos|fotografia|immagine|immagini|imagen|imagenes|photographie") && !YOURS.test(text) && !has(text, "id|identity|identification|proof|receipt|contract|documento|identita|identite|identidad"); };
  // On a page with one of these, only the member goes on to the next.
  const stops = text => /\b(password|passwort|mot de passe|contrasena|card number|cardholder|cvv|cvc|iban|bank|payment|paypal|signature|sign here|one time code|otp)\b/.test(plain(text));
  // The longest box he may fill, from the field and its own words ("max 100 words"). "At least 50 words" is no limit.
  function limit(text, maxLength) {
    const words = plain(text), read = unit => { const found = [...words.matchAll(new RegExp(`(at least |minimum |min |minimo |au moins )?(?:of )?(\\d{1,5}) (${unit})\\b`, "g"))].filter(hit => !hit[1]).map(hit => Number(hit[2])); return found.length ? Math.min(...found) : Infinity; };
    return { words: read("words?|parole|mots|palabras"), characters: Math.min(read("characters?|chars?|caratteri|caracteres|signs"), maxLength > 0 ? maxLength : Infinity) };
  }
  const fits = (value, most) => value.length <= most.characters && value.split(/\s+/).filter(Boolean).length <= most.words;
  const api = { answer, royal, musical, choose, photo, stops, limit, fits, yours: label => YOURS.test(plain(label)), plain };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundMatch = api;
})(typeof self === "undefined" ? this : self);
