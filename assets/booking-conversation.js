"use strict";

(() => {
  const form = document.getElementById("bookingBriefForm");
  const brief = document.getElementById("bookingBrief");
  const status = document.getElementById("bookingBriefStatus");
  if (!form || !brief || !status) return;
  let requestStarted = false, fromBrief = "";
  const field = id => document.getElementById(id);
  const setValue = (id, value) => {
    const control = field(id);
    if (!control || value === undefined || value === null || value === "") return;
    control.value = String(value);
    control.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const tidyPlace = value => String(value || "").trim().replace(/[,.!?]+$/, "").replace(/\s+/g, " ");

  function parseDepartureDate(text) {
    const validDate = (year, month, day) => {
      const date = new Date(Date.UTC(year, month - 1, day));
      return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
    };
    const iso = text.match(/\b(?:depart(?:ing)?|starting|leaving|first show(?: is)?|on)\s+(\d{4}-\d{2}-\d{2})\b/i);
    if (iso) {
      const [year, month, day] = iso[1].split("-").map(Number);
      return validDate(year, month, day) ? iso[1] : "";
    }
    const monthNames = {
      january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
      july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
      jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12
    };
    const named = text.match(/\b(?:(?:depart(?:ing)?|starting|leaving|first show(?: is)?|on)\s+)?(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,)?\s+(\d{4})\b/i);
    if (!named) return "";
    const month = monthNames[named[1].toLowerCase()], day = Number(named[2]), year = Number(named[3]);
    if (!validDate(year, month, day)) return "";
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  // Owner 2026-11-16: Italians, French and Spanish write the brief in their own language. Turn the common phrases into the English the parser reads.
  function toEnglishBrief(value) {
    let text = String(value || "").trim();
    if (!text) return text;
    const swap = (pattern, replacement) => { text = text.replace(pattern, replacement); };
    swap(/\b(\d{1,3})\s*(?:giorni|giorno|jours?|d[ií]as?)\b/gi, "$1 days");
    swap(/\b(\d{1,3})\s*(?:concerti|concerto|date|serate|concerts?|dates|conciertos?|bolos?|fechas|shows?)\b/gi, "$1 shows");
    swap(/\b(?:il mese prossimo|il prossimo mese|le mois prochain|el mes que viene|el pr[oó]ximo mes)\b/gi, "next month");
    swap(/\b(?:la settimana prossima|la prossima settimana|la semaine prochaine|la semana que viene|la pr[oó]xima semana)\b/gi, "next week");
    swap(/\b(?:stasera|ce soir|esta noche)\b/gi, "tonight");
    swap(/\b(?:domani|demain|ma[nñ]ana)\b/gi, "tomorrow");
    swap(/\b(?:solo andata|sola andata|aller[- ]simple|solo ida|s[oó]lo ida)\b/gi, "one way");
    swap(/\b(?:e|et|y)\s+(?:ritorno|ritornare|tornare|retour|rentrer|vuelta|volver)(?:\s+(?:a|à)\s+casa|\s+(?:à la maison|chez nous|a casa))?\b/gi, "and back");
    swap(/\b(?:andata e ritorno|aller[- ]retour|ida y vuelta)\b/gi, "and back");
    swap(/\band back\s+(?:a|à|al|alla|en|hasta|jusqu'à)\s+/gi, "and back to ");
    const fromWords = /\b(?:da|dal|dalla|de|du|desde|depuis)\s+/gi;
    let match;
    while ((match = fromWords.exec(text))) {
      const rest = text.slice(match.index + match[0].length);
      const route = rest.match(/^([^,.;!?]+?)\s+(?:a|à|al|alla|hasta|jusqu'à|fino a)\s+([^,.;!?]+)/i);
      if (route && !/\d|\bdays\b|\bshows\b/i.test(route[1])) {
        text = `${text.slice(0, match.index)}from ${route[1]} to ${route[2]}${rest.slice(route[0].length)}`;
        break;
      }
    }
    swap(/\b(?:vogli(?:o|amo|ono)|vuole|voudr(?:ais|ions)|veu(?:x|t|lent)|voulons|quier(?:o|e|en)|queremos)\s+(?:suonare|jouer|tocar)\s+(?:a|à|en|in|au)\s+/gi, "want to play a gig in ");
    swap(/\b(?:suonare|jouer|tocar)\s+(?:a|à|en|au)\s+/gi, "play a gig in ");
    swap(/\b(?:un\s+|une\s+)?(?:concerto|data|concert|date|concierto|bolo)\s+(?:a|à|en|au)\s+/gi, "a gig in ");
    return text;
  }

  function parseTourBrief(value) {
    const text = toEnglishBrief(value);
    const lower = text.toLowerCase();
    const parsed = {};
    const days = lower.match(/\b(\d{1,3})\s*(?:-| )?days?\b/);
    if (days) parsed.days = Math.max(1, Math.min(180, Number(days[1])));
    const shows = lower.match(/\b(?:do|play|book)?\s*(\d{1,3})\s*(?:shows?|gigs?|dates?)\b/);
    if (shows) parsed.shows = Math.max(1, Math.min(180, Number(shows[1])));
    const genreRules = [
      [/\b(?:diy\s+)?punk\b|\bhardcore\b/, "DIY Punk"], [/\bmetal\b/, "Metal"], [/\brock\b/, "Rock"],
      [/\b(?:dj|electronic|techno|house)\b/, "DJ / Electronic"], [/\b(?:hip[- ]?hop|rap)\b/, "Hip-Hop"],
      [/\bjazz\b/, "Jazz"], [/\b(?:orchestra|classical|ensemble)\b/, "Orchestra / Classical"]
    ];
    parsed.genre = genreRules.find(([pattern]) => pattern.test(lower))?.[1];
    const act = text.match(/\bfor\s+(.+?)\s+from\s+/i);
    if (act && !/^\d+\s*(?:-| )?days?$/i.test(act[1].trim())) parsed.act = tidyPlace(act[1]);
    if (!parsed.act) {
      const plainAct = text.match(/^\s*(?:plan\s+(?:a\s+)?(?:tour\s+)?for\s+)?([^.!?]+)[.!?]\s*/i);
      if (plainAct && !/^(?:plan|tour|trip|run|punk|rock|metal|jazz|dj)\b/i.test(plainAct[1].trim())) parsed.act = tidyPlace(plainAct[1]);
    }
    if (!parsed.act) {
      const commaAct = text.match(/^\s*([^,.!?]+)\s*,\s*(?=(?:(?:diy\s+)?punk|hardcore|metal|rock|jazz|dj|electronic|techno|house)\b)/i);
      if (commaAct && !/^(?:plan|tour|trip|run)\b/i.test(commaAct[1].trim())) parsed.act = tidyPlace(commaAct[1]);
    }
    const chainedRoute = text.match(/\bfrom\s+(.+?)\s+to\s+(.+?)\s+and\s+(?:then\s+)?(?:up|down|over|on|to)?\s*(.+?)\s+and\s+back(?:\s+to\s+.+?)?(?=\s+(?:for\s+\d+\s*(?:-| )?days?|and\s+(?:do|play|book)?\s*\d+\s*(?:shows?|gigs?|dates?))\b|[.!?]|$)/i);
    if (chainedRoute) {
      parsed.home = tidyPlace(chainedRoute[1]);
      parsed.stops = [tidyPlace(chainedRoute[2])];
      parsed.destination = tidyPlace(chainedRoute[3]);
      parsed.mode = "tour";
    }
    const routeText = text.replace(/^tour\s+(?!from\b)/i, "from "),
      route = !chainedRoute && routeText.match(/\bfrom\s+(.+?)\s+to\s+(.+?)(?=\s+(?:and\s+back|then\s+back|and\s+home|return(?:ing)?\s+home|(?:for|in)\s+\d+\s*(?:-| )?days?|starting\s+\d{4}-\d{2}-\d{2})\b|(?<!\bSt)[.!?](?:\s|$)|$)/i),
      bareRoute = !chainedRoute && !route && routeText.match(/(?:^|[,.!?]\s*)([a-z][a-z '-]{1,80}?)\s+to\s+([a-z][a-z '-]{1,80}?)(?=\s+and\s+back(?:\s+to\s+[a-z][a-z '-]{1,80}?)?(?:[,;.!?]|\s+|$))/i);
    // One-way runs typed without "from" or "and back", e.g. "Bellingham to San Diego" or
    // "Punk. Bellingham, WA to San Diego, CA. 14 days." (owner bug report 2026-11-16).
    const oneWay = !chainedRoute && !route && !bareRoute && routeText.match(/(?:^|[.!?;]\s+)([a-z][a-z ,'-]{1,80}?)\s+to\s+([a-z][a-z .,'-]{1,80}?)(?=\s+(?:for|in)\s+\d+\s*(?:-| )?days?|\s+starting\b|[.!?;](?:\s|$)|$)/i);
    // One gig in one city: "my band wants to play a gig in portland", "book us a show in Detroit next month".
    const singleCity = !chainedRoute && !route && !bareRoute && text.match(/\b(?:gig|gigs|show|shows|concert|play|playing|book(?:\s+us)?)\b[^.!?]*?\b(?:in|at|near)\s+([a-z][a-z .'-]*?)(?:,\s*([a-z]{2}))?(?=\s+(?:next|this|on|for|tonight|tomorrow|in\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)|around|sometime)\b|[.!?,]|$)/i);
    if (singleCity && !/^(?:home|here|me|town|my town|the area|my area)$/i.test(singleCity[1].trim()) && !/\bto\s+[a-z]+\s+(?:and back|one way|1 way)\b/i.test(text)) {
      parsed.mode = "local";
      parsed.home = tidyPlace(singleCity[2] ? `${singleCity[1]}, ${singleCity[2].toUpperCase()}` : singleCity[1]);
      parsed.singleCity = true;
      if (!parsed.shows) parsed.shows = 1;
      // One gig is one night: no 10-day calendar of "return toward Portland" rows.
      if (!parsed.days) parsed.days = parsed.shows;
    }
    const oneWayOk = !parsed.singleCity && oneWay && !/\b(?:want|wants|need|needs|going|like|love|try|trying|have|plan|planning|hoping|ready|able|i|we|my|our|band|find|look|looking|search|book|get|clubs|shows|gigs|venues)\b/i.test(oneWay[1]) && !/\bbetween\b/i.test(text);
    const parsedRoute = route || bareRoute || (oneWayOk ? oneWay : null);
    if (parsedRoute) { parsed.home = tidyPlace(parsedRoute[1]); parsed.destination = tidyPlace(parsedRoute[2]); parsed.mode = "tour"; }
    else {
      const betweenRoute = text.match(/\bbetween\s+(.+?)\s+and\s+(.+?)(?=\s+(?:for|in)\s+\d+\s*(?:-| )?days?|[.!?]|$)/i);
      if (betweenRoute) {
        parsed.home = tidyPlace(betweenRoute[1]);
        parsed.destination = tidyPlace(betweenRoute[2]);
        parsed.mode = "tour";
      }
    }
    if (!parsed.mode && !chainedRoute && !bareRoute) {
      const home = text.match(/\b(?:from|home(?:town)?\s+is)\s+(.+?)(?=\s+(?:and|travel|tour|head|go)\b|$)/i);
      if (home) parsed.home = tidyPlace(home[1]);
      if (/\b(?:near|around|close to)\s+home\b/.test(lower)) parsed.mode = "local";
      const direction = lower.match(/\b(?:travel|tour|head|go)\s+(northwest|northeast|southwest|southeast|north|south|east|west)\b/);
      if (direction) { parsed.direction = direction[1]; parsed.mode = "direction"; }
    }
    // Natural-language fallback (owner test 2026-11-16): "i want to tour 20 days bellingham to san diego and back tacoma
    // find me clubs ...". Walk outward from the "to" between two places, stopping at filler words.
    if (!parsed.mode) {
      const stop = new Set("i we me my our want wanna would like to tour tours touring play playing go going do book booking find get show shows gig gigs day days week weeks a an the for from in on and then back return returning home with of clubs venues places stay record stores radio stations there calculate cost costs please run trip drive driving up down via".split(" "));
      const words = text.replace(/[.!?;]/g, " , ").split(/\s+/).filter(Boolean);
      const isWord = w => /^[a-z][a-z'-]*,?$/i.test(w) && !stop.has(w.toLowerCase().replace(/,$/, ""));
      const placeBack = i => { const out = []; for (let j = i; j >= 0 && (isWord(words[j]) || (/^[A-Z]{2},?$/.test(words[j]) && out.length === 0)); j--) out.unshift(words[j]); return tidyPlace(out.join(" ")); };
      const placeFwd = i => { const out = []; for (let j = i; j < words.length && (isWord(words[j]) || (/^[A-Z]{2},?$/.test(words[j]) && out.length)); j++) { out.push(words[j]); if (/,$/.test(words[j]) && !/^[A-Z]{2},$/.test(words[j + 1] || "")) break; } return tidyPlace(out.join(" ")); };
      for (let i = 1; i < words.length - 1; i++) {
        if (words[i].toLowerCase() !== "to") continue;
        const from = placeBack(i - 1), to = placeFwd(i + 1);
        if (from && to) {
          parsed.home = from; parsed.destination = to; parsed.mode = "tour";
          const rest = words.slice(i + 1).join(" ");
          const back = rest.match(/\b(?:and|then)\s+back(?:\s+to)?\s+([a-z][a-z' -]*?)(?=\s+(?:find|and|for|with|in|then)\b|[,]|$)/i);
          if (back && !stop.has(back[1].trim().toLowerCase())) parsed.returnTo = tidyPlace(back[1]);
          break;
        }
      }
    }
    // One-way runs (owner test 2026-11-16: "salt lake to detroit 1 way").
    if (/\b(?:one|1)[- ]?way\b|\bno return\b|\bdon'?t (?:drive|come) (?:back|home)\b/i.test(text)) parsed.oneWay = true;
    if (parsed.destination) parsed.destination = tidyPlace(parsed.destination.replace(/\s*\b(?:one|1)[- ]?way\b.*$/i, ""));
    if (parsed.home) parsed.home = parsed.home.replace(/^\d+\s*(?:-| )?days?\s+/i, "");
    parsed.departOn = parseDepartureDate(text) || undefined;
    return parsed;
  }

  function applyTourBrief(parsed) {
    setValue("bandName", parsed.act);
    setValue("startCity", parsed.home);
    setValue("musicGenre", parsed.genre);
    setValue("days", parsed.days);
    // No show count given: plan about 70% of the days as show nights (owner test 2026-11-16: 20 days gave only 8 shows).
    setValue("showCount", parsed.shows || (parsed.days > 2 ? Math.max(1, Math.round(parsed.days * 0.7)) : undefined));
    setValue("departOn", parsed.departOn);
    if (parsed.mode) setValue("bookingMode", parsed.mode);
    if (parsed.direction) setValue("travelDirection", parsed.direction);
    if (parsed.destination) setValue("endCity", parsed.destination);
    const oneWayBox = field("oneWayTour");
    if (oneWayBox) { oneWayBox.checked = Boolean(parsed.oneWay); oneWayBox.dispatchEvent(new Event("change", { bubbles: true })); }
    if (parsed.mode) {
      const stops = field("tourStops");
      const allStops = [...(parsed.stops || [])];
      if (parsed.returnTo && parsed.returnTo.toLowerCase() !== String(parsed.home || "").toLowerCase()) allStops.push(parsed.returnTo);
      if (stops) stops.value = allStops.join("\n");
    }
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    requestStarted = true;
    const parsed = parseTourBrief(brief.value);
    if (!brief.value.trim()) { status.textContent = "Describe where you are starting, how long you have, and where you want to go."; brief.focus(); return; }
    if (brief.value !== fromBrief && !parsed.mode && !parsed.home && /\bto\b/i.test(brief.value) && !/\b(?:want|need|book|play|near|around|local)\b/i.test(brief.value)) {
      requestStarted = false;
      status.textContent = "I couldn't read the route. Try: From Bellingham to San Diego, 14 days, 10 shows.";
      brief.focus();
      return;
    }
    if (brief.value !== fromBrief) applyTourBrief(parsed); // filled in from the chat and left as it was: the fields already hold it
    const missing = [];
    if (!field("startCity")?.value.trim()) missing.push("home town");
    if (parsed.mode === "tour" && !field("endCity")?.value.trim()) missing.push("turnaround city");
    if (missing.length) {
      requestStarted = false;
      status.textContent = `Almost there—add the ${missing.join(" and ")}, then press Plan my run again.`;
      document.querySelector("details.booking-tools")?.setAttribute("open", "");
      document.querySelector("details.booking-start")?.setAttribute("open", "");
      field("startCity")?.focus();
      return;
    }
    status.textContent = "Building the route and looking for playable clubs…";
    field("routeSearchAction")?.click();
  });

  document.getElementById("bookingBriefExample")?.addEventListener("click", () => {
    const act = field("bandName")?.value.trim();
    const home = field("startCity")?.value.trim();
    const destination = field("endCity")?.value.trim();
    const artist = act ? `${act}. ` : "";
    if (home && destination) brief.value = `${artist}DIY punk. From ${home} to ${destination} and back home. 10 days. 8 shows.`;
    else if (home) brief.value = `${artist}DIY punk. From ${home} and travel south, then back home. 10 days. 8 shows.`;
    else brief.value = `${artist}DIY punk. Start from your home city and travel south, then return home. 10 days. 8 shows.`;
    status.textContent = "";
    brief.focus();
  });

  window.danzstakParseTourBrief = parseTourBrief;
  // "Plan my run" in Sigmund's chat (sigmund.js, sigmund-server-chat.js): the towns and the days they told him, filled in here. The first town is where the run
  // starts, the last one where it ends; the home town stays out of it (owner, 31 Dec 2026: "I will be in Italy and it sends me clubs from San Francisco").
  function fromChat() {
    const asked = new URLSearchParams(location.hash.slice(1)), towns = (asked.get("plan") || "").split("|").map(town => tidyPlace(town).slice(0, 160)).filter(Boolean).slice(0, 6); if (!towns.length) return;
    history.replaceState(history.state, "", `${location.pathname}${location.search}`);
    const now = new Date(), today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10), real = date => /^\d{4}-\d{2}-\d{2}$/.test(date || "") && Number.isFinite(Date.parse(date)), to = asked.get("to"), from = asked.get("from") < today ? today : asked.get("from");
    const dated = real(from) && real(to) && to >= from, days = dated ? Math.min(180, Math.round((Date.parse(to) - Date.parse(from)) / 86400000) + 1) : 0;
    applyTourBrief({ home: towns[0], mode: towns.length > 1 ? "tour" : "local", destination: towns.length > 1 ? towns.at(-1) : "", stops: towns.slice(1, -1), oneWay: towns.length > 1, ...(dated ? { days, departOn: from } : {}) });
    if (towns.length === 1) for (const id of ["endCity", "tourStops"]) if (field(id)) field(id).value = "";
    field("startCity")?.dispatchEvent(new Event("input", { bubbles: true })); // "Not saved yet": it is the start of this run, not their home town
    const places = towns.map(town => town.split(",")[0]).join(" · "), day = date => new Intl.DateTimeFormat(document.documentElement.lang || undefined, { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`)), when = dated ? `${day(from)} – ${day(to)}` : ""; brief.value = [places, when].filter(Boolean).join(". ");
    fromBrief = brief.value; status.textContent = ""; form.scrollIntoView({ block: "center" }); form.querySelector("button[type=submit]")?.focus({ preventScroll: true });
  }
  const whenKnown = () => { if (document.documentElement.dataset.bookingIdentity === "loaded" || !document.querySelector(".booking-identity")) fromChat(); };
  document.addEventListener("danzstak-booking-identity", whenKnown); window.addEventListener("hashchange", whenKnown); whenKnown();
  const routeStatus = field("routeSearchStatus");
  if (routeStatus && typeof MutationObserver !== "undefined") {
    new MutationObserver(() => {
      if (requestStarted) status.textContent = routeStatus.textContent;
    })
      .observe(routeStatus, { childList: true, characterData: true, subtree: true });
  }
})();
