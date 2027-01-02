"use strict";
(() => {
  const api = "https://api.danzstak.com";
  const byId = id => document.getElementById(id), form = byId("epkForm"), preview = byId("epkPreview"), status = byId("epkStatus");
  const fields = ["ownEpkUrl","artistName","hometown","actType","genres","shortPitch","shortBio","bio","lineup","releases","notableShows","achievements","musicLinks","videoLinks","socialLinks","heroImage","logoImage","pressQuotes","pressMentions","stageRequirements","techRequirements","hospitalityRequirements","bookingName","bookingEmail","bookingPhone","website"];
  // "holiday" is the Seasonal look (follows the calendar); each season can also be picked on its own (assets/epk-seasons.js).
  const SEASON_LOOKS = ["christmas", "newyear", "carnival", "valentine", "winter", "spring", "summer", "halloween", "autumn"];
  const epkLooks = new Set(["techno", "punk", "metal", "house", "holiday", ...SEASON_LOOKS]);
  const seasons = () => window.danzstakEpkSeasons;
  // Spec 47 Train B (assets/epk-library.js): which of the account's EPKs the builder is on. Without it, the first one.
  const library = () => window.danzstakEpkLibrary || { id: "main", path: url => url, body: data => data, show() {}, missing() {} };
  let epkMedia = [], guidedMode = true, currentGuideStep = 1;
  const text = (tag, value, className = "") => { const node = document.createElement(tag); node.textContent = value; if (className) node.className = className; return node; };
  async function request(url, options = {}, timeoutMs = 12000) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    try { return await fetch(url, { ...options, signal:controller.signal }); }
    catch (error) {
      if (error.name === "AbortError") throw new Error("DanzStak took too long to respond. Try again.");
      throw new Error("DanzStak cannot connect right now. Check your connection and try again.");
    } finally { clearTimeout(timer); }
  }
  // Shared EPK links are danzstak.com/e/<id>: link previews show the EPK's card there (epk-share-preview.mjs), and the page
  // opens the review view when the link carries its #token, otherwise the published EPK. Only once the server says that
  // address works (its answers carry shareUrl); until then the long epk.html links.
  let shortLinks = false;
  const useShortLinks = data => { if (/^https:\/\/danzstak\.com\/e\//.test(String(data?.shareUrl || ""))) shortLinks = true; };
  const epkLink = id => shortLinks && /^[a-z0-9-]{3,64}$/.test(String(id || "")) ? `https://danzstak.com/e/${id}` : "";
  function canonicalEpkUrl() {
    const query = new URLSearchParams(location.search), short = epkLink(query.get("id") || query.get("share"));
    if (short) return short + location.hash;
    const url = new URL("https://danzstak.com/epk.html");
    url.search = location.search;
    url.hash = location.hash;
    return url.href;
  }
  const svgDataUrl = svg => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("The QR code could not be prepared."));
    reader.readAsDataURL(new Blob([svg], { type:"image/svg+xml" }));
  });
  const lines = value => String(value || "").split(/\r?\n/).map(item => item.trim()).filter(Boolean);
  const linkLines = value => lines(value).map(item => { const [label, ...rest] = item.split("|"); const url = rest.join("|").trim(); return { label: label.trim(), url }; }).filter(item => item.label && /^https:\/\//i.test(item.url));
  // In the press (docs/tasks/67, B6): headline | outlet | date | URL, the date left out when it isn't known. A headline is never shown as a quote.
  const mentionLines = value => lines(value).map(item => { const parts = item.split("|").map(part => part.trim()), url = parts.pop() || "", date = parts.length > 2 ? parts.pop() : "", outlet = parts.length > 1 ? parts.pop() : ""; return { headline: parts.join(" - "), outlet, date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "", url }; }).filter(item => item.headline && item.outlet && /^https:\/\//i.test(item.url));
  const quoteLines = value => lines(value).map(item => { const [quote, source, ...rest] = item.split("|"); return { quote: quote?.trim(), source: source?.trim(), url: rest.join("|").trim() }; }).filter(item => item.quote && item.source);
  // Hometown skin (task 15-B): from the hometown field, another town, or off. Owner 2026-12-01: "the hometown theme should
  // come from the users home town not pre canned themes": the look is made from the town itself (POST /hometown-look) and kept
  // with the kit; the local match is only the fallback when that can't be reached (and for EPKs saved before).
  const homeLooks = () => window.danzstakHometownLooks;
  const HOMETOWN_MODES = new Set(["auto", "city", "off"]);
  const lang = () => (document.documentElement.lang || "en").slice(0, 2);
  // Same as the Auth API's townKey() in hometown-look.mjs.
  const townKey = text => String(text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9,]+/g, " ").replace(/\s*,\s*/g, ",").replace(/\s+/g, " ").replace(/^[ ,]+|[ ,]+$/g, "").slice(0, 80);
  const townLooks = new Map(), townAsks = new Map(); // key -> look made for it; key -> "pending" | "failed"
  const skinMode = () => document.querySelector('input[name="hometownMode"]:checked')?.value || "auto";
  const skinTown = mode => (mode === "city" ? byId("hometownCity")?.value : byId("hometown")?.value || "").trim();
  function hometownSkinFromForm() {
    const mode = HOMETOWN_MODES.has(skinMode()) ? skinMode() : "auto";
    if (mode === "off") return { mode };
    const town = skinTown(mode), look = townLooks.get(townKey(town));
    if (mode === "city") return town ? { mode, town, ...(look ? { look } : {}) } : { mode: "auto" };
    return look ? { mode, look } : { mode };
  }
  function resolveHometown(kit = {}) {
    const L = homeLooks(); if (!L) return null;
    const skin = kit.hometownSkin && typeof kit.hometownSkin === "object" ? kit.hometownSkin : { mode: "auto" }; // old kits act as "auto"
    if (skin.mode === "off") return null;
    const town = skin.mode === "city" ? skin.town || "" : kit.hometown || "", key = townKey(town);
    const made = townLooks.get(key) || (skin.look && (!skin.look.key || skin.look.key === key || !town) ? skin.look : null);
    if (made) return L.fromTownLook(made, lang());
    if (!document.body.classList.contains("public-mode") && key && townAsks.get(key) === "pending") return null; // the genre look while the town's own is made
    if (skin.mode === "city" && skin.city && !skin.town) { const city = L.cityById(skin.city); if (city) return L.hometownLook(city.name); }
    return town ? L.hometownLook(town) : null;
  }
  // Ask once per town; the answer is the same for every artist from that town.
  let townTimer = 0;
  function askTownLook() {
    clearTimeout(townTimer);
    townTimer = setTimeout(async () => {
      const mode = skinMode(); if (mode === "off" || document.body.classList.contains("public-mode")) return;
      const town = skinTown(mode), key = townKey(town);
      if (key.replace(/[ ,]/g, "").length < 2 || townLooks.has(key) || townAsks.has(key)) return;
      townAsks.set(key, "pending"); updateHometownControls(); render(kitFromForm(true));
      try {
        const response = await request(`${api}/hometown-look`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ town }) }, 20000);
        const data = await response.json().catch(() => ({}));
        if (response.ok && data.look) { townLooks.set(key, data.look); townAsks.delete(key); } else townAsks.set(key, "failed");
      } catch { townAsks.set(key, "failed"); }
      updateHometownControls(); render(kitFromForm(true));
    }, 700);
  }
  const coordText = home => {
    const lat = home?.tokens?.lat, lon = home?.tokens?.lon;
    return Number.isFinite(lat) && Number.isFinite(lon) ? `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"} · ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}` : "";
  };
  const SKIN_VARS = ["--epk-ground", "--epk-ink", "--epk-accent", "--home-motif"];
  // A holiday or season look: the holiday frame in its season's colours and heading mark.
  const SEASON_VARS = ["--epk-ribbon", "--season-mark"];
  function seasonPalette(season) { return season && { ground: season.ground, ink: season.ink, accent: season.accent }; }
  function applyHometown(look, home, season = null) {
    const L = homeLooks(), isPublic = document.body.classList.contains("public-mode");
    for (const name of [...SKIN_VARS, ...SEASON_VARS]) preview.style.removeProperty(name);
    delete preview.dataset.season; delete document.body.dataset.epkSeason;
    delete preview.dataset.hometown; delete preview.dataset.hometownName; delete preview.dataset.hometownCoords; delete preview.dataset.hometownAccent;
    delete document.body.dataset.epkHometown; document.body.style.removeProperty("--epk-page-ground"); document.body.style.removeProperty("--home-motif");
    if (season) {
      preview.dataset.season = season.id;
      for (const [name, value] of [["--epk-ground", season.ground], ["--epk-ink", season.ink], ["--epk-accent", season.accent], ["--epk-ribbon", season.ribbon], ["--season-mark", `"${season.mark}"`]]) preview.style.setProperty(name, value);
      if (isPublic) { document.body.dataset.epkSeason = season.id; document.body.style.setProperty("--epk-page-ground", season.page); }
    }
    if (!L || !home) return;
    const base = seasonPalette(season) || look, vars = L.cssVars(base, home), composed = L.compose(base, home);
    for (const [name, value] of Object.entries(vars)) preview.style.setProperty(name, value);
    preview.dataset.hometown = home.id; preview.dataset.hometownName = home.name; preview.dataset.hometownAccent = composed.accent;
    const coords = coordText(home); if (coords) preview.dataset.hometownCoords = coords;
    // The skin wraps the whole page: the public EPK takes the composed ground; the builder takes the motif only.
    document.body.dataset.epkHometown = home.id;
    if (isPublic) { document.body.style.setProperty("--epk-page-ground", composed.ground); document.body.style.setProperty("--home-motif", composed.motif); }
    else drawTown(home);
  }
  // The town's pattern behind the builder, drawn for the page it sits on: black at Night and purple in Afterhours, or a light
  // paper (Day's white, Zine's cream, Studio's grey).
  let town = null;
  function drawTown(home) {
    const L = homeLooks(); town = home; if (!L || !home) return;
    const ground = getComputedStyle(document.body).getPropertyValue("--sk-ground").trim(), paper = /^#[c-f]/i.test(ground);
    document.body.style.setProperty("--home-motif", (paper ? L.accentOn(home, ground) : L.compose("techno", home)).motif);
  }
  // The phone went dark or light, or another look was picked, while the builder was open.
  new MutationObserver(() => { if (town && document.body.dataset.epkHometown && !document.body.classList.contains("public-mode")) drawTown(town); }).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-look"] });
  function updateHometownControls() {
    const auto = byId("hometownAutoCity"), vibe = byId("hometownVibe"), pick = byId("hometownCityPick");
    if (!auto || !vibe) return;
    const mode = skinMode();
    if (pick) pick.hidden = mode !== "city";
    const typed = byId("hometown").value.trim();
    auto.textContent = typed ? `(${typed.split(",")[0]})` : "";
    const town = skinTown(mode), key = townKey(town);
    const active = resolveHometown({ hometown: byId("hometown").value, hometownSkin: hometownSkinFromForm() });
    vibe.replaceChildren();
    if (mode === "off") vibe.append(document.createTextNode(say("The genre look on its own.")));
    else if (key && townAsks.get(key) === "pending") vibe.append(document.createTextNode(say("Making the look of your town…")));
    else if (active) { vibe.append(Object.assign(document.createElement("strong"), { textContent: active.name })); if (active.tokens.vibe) vibe.append(" · ", Object.assign(document.createElement("span"), { textContent: active.tokens.vibe })); }
    else vibe.append(document.createTextNode(say(mode === "city" ? "Type the town or city." : "Add your home town to see its skin.")));
  }

  const kitFromForm = (includeLocalPreviews = false) => ({
    ownEpkUrl: /^https:\/\//i.test(byId("ownEpkUrl")?.value.trim() || "") ? byId("ownEpkUrl").value.trim() : "", artistName: byId("artistName").value.trim(), hometown: byId("hometown").value.trim(), hometownSkin: hometownSkinFromForm(), actType: byId("actType").value, genres: byId("genres").value.split(",").map(item => item.trim()).filter(Boolean), look: epkLooks.has(byId("epkLook").value) ? byId("epkLook").value : "techno", shortPitch: byId("shortPitch").value.trim(), shortBio: byId("shortBio").value.trim(), bio: byId("bio").value.trim(),
    lineup: lines(byId("lineup").value), releases: lines(byId("releases").value), notableShows: lines(byId("notableShows").value), achievements: lines(byId("achievements").value), musicLinks: linkLines(byId("musicLinks").value), videoLinks: linkLines(byId("videoLinks").value).map(item => window.danzstakEpkVideoCheck ? window.danzstakEpkVideoCheck.mark(item) : item).filter(Boolean), socialLinks: linkLines(byId("socialLinks").value), heroImage: byId("heroImage").value.trim(), logoImage: byId("logoImage").value.trim(), media: epkMedia.map(({url,previewUrl,displayUrl,downloadUrl,...item}) => includeLocalPreviews ? {...item,url,previewUrl,displayUrl,downloadUrl} : item), pressQuotes: quoteLines(byId("pressQuotes").value), pressMentions: mentionLines(byId("pressMentions").value), stageRequirements: byId("stageRequirements").value.trim(), production:window.danzstakEpkProduction?.getData?.() || {plotItems:[],inputs:[]}, techRequirements: byId("techRequirements").value.trim(), hospitalityRequirements: byId("hospitalityRequirements").value.trim(), bookingName: byId("bookingName").value.trim(), bookingEmail: byId("bookingEmail").value.trim(), bookingPhone: byId("bookingPhone").value.trim(), website: byId("website").value.trim(), ...(window.danzstakEpkBooker?.fromForm() || {}), publicDetails: { bookingEmail:byId("publicBookingEmail").checked, bookingPhone:byId("publicBookingPhone").checked, technical:byId("publicTechnical").checked, hospitality:byId("publicHospitality").checked, contacts:byId("publicContacts")?.checked === true, search:byId("publicSearch")?.checked !== false }
  });
  function guideCompletion() {
    const kit = kitFromForm(true);
    return {
      identity: Boolean(kit.artistName),
      story: Boolean(kit.shortPitch || kit.shortBio),
      links: Boolean(kit.musicLinks.length || kit.videoLinks.length),
      photo: Boolean(/^https:\/\//i.test(kit.heroImage) || kit.media.some(item => item.contentType?.startsWith("image/"))),
      contact: Boolean(kit.bookingEmail || /^https:\/\//i.test(kit.website))
    };
  }
  function updateGuide() {
    const completed = guideCompletion();
    let count = 0;
    byId("epkGuideChecklist").querySelectorAll("[data-check]").forEach(item => {
      const ready = completed[item.dataset.check] === true;
      item.classList.toggle("is-complete", ready);
      const current = item === byId("epkGuideChecklist").querySelectorAll("[data-check]")[currentGuideStep - 1];
      item.classList.toggle("is-current", current);
      if (current) item.setAttribute("aria-current", "step"); else item.removeAttribute("aria-current");
      if (ready) count += 1;
    });
    byId("epkGuideProgress").value = count;
    byId("epkGuideProgressText").textContent = `${count} of 5 essentials ready · Step ${currentGuideStep} of 5`;
  }
  function focusGuideStep() {
    const sectionNode = form.querySelector(`[data-epk-step="${currentGuideStep}"]`);
    if (!sectionNode) return;
    sectionNode.tabIndex = -1;
    sectionNode.focus({ preventScroll:true });
    sectionNode.scrollIntoView({ behavior:"smooth", block:"start" });
  }
  function setGuideStep(step, focus = false) {
    currentGuideStep = Math.max(1, Math.min(5, Number(step) || 1));
    form.querySelectorAll("[data-epk-step]").forEach(sectionNode => sectionNode.classList.toggle("is-current-step", Number(sectionNode.dataset.epkStep) === currentGuideStep));
    byId("guideBack").disabled = currentGuideStep === 1;
    byId("guideNext").textContent = currentGuideStep === 5 ? "Review and save" : "Next";
    updateGuide();
    if (focus) focusGuideStep();
  }
  function setGuidedMode(enabled, focus = false) {
    guidedMode = enabled === true;
    document.body.classList.toggle("epk-guided", guidedMode);
    byId("showAllFields").textContent = guidedMode ? "Show all fields" : "Use 5-minute guide";
    byId("guideBack").hidden = !guidedMode;
    byId("guideNext").hidden = !guidedMode;
    setGuideStep(currentGuideStep, focus && guidedMode);
  }
  // See every look (owner 2026-12-01: "i want to be able to select the looks and see them"): one swatch per look under
  // the picker, in that look's own colours; a tap picks it and shows the preview (opening it on phones).
  const LOOK_NAMES = { techno: "Techno", punk: "Punk", metal: "Metal", house: "House / EDM", holiday: "Seasonal", christmas: "Christmas", newyear: "New Year's Eve", valentine: "Valentine's", carnival: "Carnival", winter: "Winter", spring: "Spring", summer: "Summer", halloween: "Halloween", autumn: "Autumn" };
  function lookColours(id) {
    const season = id === "holiday" || SEASON_LOOKS.includes(id) ? seasons()?.resolve(id) : null;
    return season || homeLooks()?.GENRES?.[id] || { ground: "#0b0b0c", ink: "#ededea", accent: "#ff5a1f" };
  }
  function buildLookSwatches() {
    const strip = byId("epkLookSwatches"), select = byId("epkLook");
    if (!strip || strip.childElementCount) return;
    for (const option of select.options) {
      const id = option.value, colours = lookColours(id), chip = document.createElement("button");
      chip.type = "button"; chip.className = "epk-look-swatch"; chip.dataset.look = id;
      const dot = document.createElement("span"); dot.className = "epk-look-swatch__dot"; dot.setAttribute("aria-hidden", "true");
      dot.style.background = `linear-gradient(135deg, ${colours.ground} 0 55%, ${colours.accent} 55% 78%, ${colours.ribbon || colours.ink} 78%)`;
      chip.append(dot, text("span", say(LOOK_NAMES[id] || id), "epk-look-swatch__name"));
      chip.addEventListener("click", () => {
        select.value = id; select.dispatchEvent(new Event("change", { bubbles: true }));
        if (!preview.getClientRects().length) setMobilePreview(true);
      });
      strip.append(chip);
    }
  }
  function syncLookSwatches(chosen) {
    buildLookSwatches();
    for (const chip of byId("epkLookSwatches")?.children || []) chip.setAttribute("aria-pressed", String(chip.dataset.look === chosen));
  }
  function setMobilePreview(open) {
    document.body.classList.toggle("epk-preview-open", open);
    byId("toggleMobilePreview").textContent = open ? "Edit EPK" : "Preview EPK";
    byId("toggleMobilePreview").setAttribute("aria-expanded", String(open));
    if (open) preview.scrollIntoView({ behavior:"smooth", block:"start" });
  }
  const tongue = () => window.danzstakEpkLanguages, inWords = (words, values) => tongue()?.say(words, values) || words.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all); // the reader's language (epk-languages.js)
  function section(title, content) { if (!content) return; const wrap = document.createElement("section"); wrap.dataset.epkSection = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); wrap.append(tongue()?.heading(text("h2", title), title) || text("h2", title), content); preview.querySelector(".epk-body").append(wrap); }
  // Releases, shows, line-up and achievements are typed one per line ("Signal Path — 12-inch — 2026"). Each line is drawn as
  // a row: its name, the rest as small detail, and a year (when the line has one) set apart. Owner 2026-11-30: "need to make
  // these look way better" (they were bullet points).
  // The one-line pitch set like a magazine standfirst (owner 2026-12-01: "the text needs to be better looking not just the
  // same font all blocked out"): what comes before a colon or dash is the headline, in the look's display face in normal
  // case; the rest reads under it in a serif italic; years stand out in the accent.
  function withYears(value, into) {
    String(value).split(/\b((?:19|20)\d{2})\b/).forEach((part, index) => { if (!part) return; if (index % 2) { const year = text("span", part, "lead-year"); year.dataset.noTranslate = ""; into.append(year); } else into.append(part); });
    return into;
  }
  function pitchLine(pitch) {
    const lead = document.createElement("p"); lead.className = "lead";
    const cut = String(pitch).match(/^(.{6,110}?)(?::\s+|\s+[—–-]\s+)(.{6,})$/);
    if (!cut) { lead.append(withYears(pitch, document.createElement("span"))); lead.firstChild.className = "lead-head"; return lead; }
    const head = withYears(cut[1].trim(), document.createElement("span")), tail = withYears(cut[2].trim().replace(/^\p{Ll}/u, letter => letter.toUpperCase()), document.createElement("span"));
    head.className = "lead-head"; tail.className = "lead-tail";
    lead.append(head, " ", tail);
    return lead;
  }
  // One typed line → its name, details and year. Lines use dashes or bars ("Signal Path — 12-inch — 2026"); the AI EPK writes
  // commas ("Latch-On, 12-inch EP, 14 January 2021, Sleeping Dragon Records SDR010; remixes by …"): then the name is what
  // comes before the first comma, and the release date gives the year (owner 2026-12-01: the whole line was the name, so no
  // preview could find its record).
  function rowParts(item) {
    const line = String(item).trim();
    let parts = line.split(/\s+[—–]\s+|\s+-\s+|\s*\|\s*/).map(part => part.trim()).filter(Boolean);
    const at = parts.findIndex((part, index) => index > 0 && /^(?:19|20)\d{2}$/.test(part));
    let year = at > 0 ? parts.splice(at, 1)[0] : "";
    if (parts.length === 1 && /,.*[,;]/.test(line)) {
      const cut = line.indexOf(","), name = line.slice(0, cut).trim();
      let rest = line.slice(cut + 1).trim();
      const date = rest.match(/(^|,\s*)(?:\d{1,2}\s+)?(?:[A-Za-zÀ-ÿ]+\.?\s+)?((?:19|20)\d{2})\s*(?=[,;:]|$)/);
      if (date && !year) { year = date[2]; rest = (rest.slice(0, date.index) + rest.slice(date.index + date[0].length)).replace(/^[,;\s]+/, "").trim(); }
      if (name) parts = [name, ...(rest ? [rest] : [])];
    }
    // A store or aggregator is never shown as the record's label (owner 2026-12-03: "My music is not a release of band
    // camp it's sleeping dragon records", "Distrokid is an aggregator").
    parts = parts.map((part, index) => index ? part.split(/,\s*/).filter(bit => !NOT_LABEL_SITE.test(bit.replace(/^(on|via|through|released on)\s+/i, "").trim())).join(", ") : part).filter(Boolean);
    return { parts: parts.length ? parts : [line], year };
  }
  const NOT_LABEL_SITE = /^(bandcamp|soundcloud|spotify|apple music|itunes|deezer|tidal|youtube( music)?|amazon( music)?|beatport|traxsource|juno( download)?|mixcloud|audiomack|qobuz|distrokid|tunecore|cd ?baby|amuse|unitedmasters|ditto( music)?|routenote|awal|onerpm|symphonic|believe|emubands|landr|soundrop|spinnup|record ?union|songcast)(\.com)?$/i;
  function rows(items, kind, jackets = [], listen = []) {
    if (!items?.length) return null;
    const ul = document.createElement("ul"); ul.className = "epk-rows"; ul.dataset.kind = kind;
    // A record jacket (a picture filed as "Record jacket") goes only on the release whose name it carries (owner
    // 2026-12-10, his Releases with the robot cover on "Uncharted": "Wrong jacket to title"). A jacket that names no
    // release is never handed to the next one; a release without its own jacket keeps the drawn record. Exact names first.
    const left = kind === "release" ? [...jackets] : [], take = at => (at < 0 ? null : left.splice(at, 1)[0]);
    const keys = items.map(item => squashName(rowParts(item).parts[0])), named = keys.map(() => null);
    keys.forEach((key, index) => { if (key.length >= 3) named[index] = take(left.findIndex(jacket => squashName(jacket.name) === key)); });
    keys.forEach((key, index) => { if (!named[index] && key.length >= 3) named[index] = take(left.findIndex(jacket => { const name = squashName(jacket.name); return name.length >= 3 && (name.includes(key) || key.includes(name)); })); });
    items.forEach((item, index) => {
      const jacket = kind === "release" ? named[index] : null;
      const { parts, year } = rowParts(item);
      const li = document.createElement("li"), main = document.createElement("span");
      main.className = "epk-row__main"; main.append(text("strong", parts[0] || String(item)));
      if (parts.length > 1) {
        // The record's format ("12-inch EP", "Single") is a small tag; the credits read as plain sentences under it.
        const detail = parts.slice(1).join(" · "), split = kind === "release" ? detail.match(/^([^,;·]{2,28}?)\s*[,;·]\s*(.+)$/) : null;
        const meta = document.createElement("span"); meta.className = "epk-row__meta";
        if (split && /\b(ep|lp|single|singles|album|12|7|10|inch|cassette|tape|cd|vinyl|digital|tracks?|remix(?:es)?|compilation|mixtape)\b/i.test(split[1])) meta.append(text("span", split[1], "epk-row__format"), " ", text("span", split[2], "epk-row__credits"));
        else if (kind === "release" && /^[^,;·]{2,28}$/.test(detail)) meta.append(text("span", detail, "epk-row__format"));
        else meta.append(detail);
        main.append(" ", meta);
      }
      if (kind === "release") { const sleeve = document.createElement("span"); sleeve.className = "epk-row__sleeve"; if (jacket) { const cover = document.createElement("img"); cover.src = jacket.src; cover.alt = inWords("{title} record jacket", { title: parts[0] || "Release" }); cover.loading = "lazy"; cover.decoding = "async"; sleeve.classList.add("has-jacket"); sleeve.append(cover); } else sleeve.setAttribute("aria-hidden", "true"); li.append(sleeve); }
      li.append(main);
      if (kind === "release") window.danzstakEpkReleasePlayer?.attach(li, parts[0] || String(item), listen); // the site's own player, on a tap
      if (year) { const when = text("span", year, "epk-row__year"); when.dataset.noTranslate = ""; li.append(" ", when); }
      ul.append(li);
    });
    return ul;
  }
  function links(items) { if (!items?.length) return null; const wrap = document.createElement("div"); wrap.className = "link-list"; items.forEach(item => { if (!/^https:\/\//i.test(item.url || "")) return; const a = text("a", item.label); a.href = item.url; a.target = "_blank"; a.rel = "noopener noreferrer"; wrap.append(a); }); return wrap; }
  function providerSource(item) {
    let source = "";
    try {
      const url = new URL(item.url), host = url.hostname.replace(/^www\./, "").toLowerCase();
      if (host === "youtube.com" || host === "m.youtube.com") { const id = url.searchParams.get("v") || (url.pathname.startsWith("/shorts/") ? url.pathname.split("/")[2] : ""); if (/^[\w-]{6,20}$/.test(id || "")) source = `https://www.youtube.com/embed/${id}`; }
      else if (host === "youtu.be") { const id = url.pathname.split("/").filter(Boolean)[0]; if (/^[\w-]{6,20}$/.test(id || "")) source = `https://www.youtube.com/embed/${id}`; }
      else if (host === "vimeo.com") { const id = url.pathname.split("/").filter(Boolean).find(part => /^\d+$/.test(part)); if (id) source = `https://player.vimeo.com/video/${id}`; }
      else if (host === "open.spotify.com" && /^\/(track|album|playlist|episode|show)\/[A-Za-z0-9]+/.test(url.pathname)) source = `https://open.spotify.com/embed${url.pathname}`;
    } catch {}
    // Listen links that play in their own site's player too (owner 2026-12-01: "The songs should have their preview"):
    // Apple Music, SoundCloud, Deezer and Tidal from the link; Bandcamp when the artist pasted its player code.
    if (!source) { const player = window.danzstakEpkReleasePlayer?.source(item.url); if (player?.src) source = player.src; }
    return source;
  }
  function providerName(value) {
    try {
      const host = new URL(value).hostname.replace(/^www\./, "").toLowerCase();
      if (["youtube.com","m.youtube.com","youtu.be"].includes(host)) return "YouTube";
      if (host === "vimeo.com" || host.endsWith(".vimeo.com")) return "Vimeo";
      if (host === "open.spotify.com") return "Spotify";
      if (host === "soundcloud.com" || host.endsWith(".soundcloud.com")) return "SoundCloud";
      if (host === "bandcamp.com" || host.endsWith(".bandcamp.com")) return "Bandcamp";
      if (host === "tiktok.com" || host.endsWith(".tiktok.com")) return "TikTok";
      if (host === "instagram.com" || host.endsWith(".instagram.com")) return "Instagram";
      if (host === "facebook.com" || host.endsWith(".facebook.com") || host === "fb.watch") return "Social";
      // Owner 2026-11-30, his printed EPK: Discogs showed as "External media".
      const named = [["discogs.com","Discogs"],["mixcloud.com","Mixcloud"],["beatport.com","Beatport"],["ra.co","Resident Advisor"],["residentadvisor.net","Resident Advisor"],["music.apple.com","Apple Music"],["deezer.com","Deezer"],["tidal.com","Tidal"],["audiomack.com","Audiomack"],["traxsource.com","Traxsource"],["juno.co.uk","Juno"],["x.com","X"],["twitter.com","X"],["threads.net","Threads"],["bsky.app","Bluesky"]];
      for (const [domain, label] of named) if (host === domain || host.endsWith(`.${domain}`)) return label;
      return host;
    } catch {}
    return "External media";
  }
  function providerMark(provider) {
    return ({YouTube:"YT",Vimeo:"VM",Spotify:"SP",SoundCloud:"SC",Bandcamp:"BC",TikTok:"TT",Instagram:"IG",Social:"SO",Discogs:"DG",Mixcloud:"MC",Beatport:"BP","Resident Advisor":"RA","Apple Music":"AM",Deezer:"DZ",Tidal:"TI"})[provider] || "↗";
  }
  function stopProviderEmbeds(except = null) {
    document.querySelectorAll(".epk-media-card[data-player-active='true']").forEach(card => {
      if (card === except) return;
      card.querySelector("iframe")?.remove();
      card.querySelectorAll(".epk-player-load, .epk-video-face").forEach(node => { node.hidden = false; });
      delete card.dataset.playerActive;
    });
  }
  const say = value => window.danzstakTranslate?.(value) || value;
  // A removed or private video never shows in the EPK, and a Watch section with nothing left goes too.
  function dropCard(card) {
    const wrap = card.parentElement;
    card.remove();
    if (wrap && !wrap.querySelector(".epk-media-card")) wrap.closest("section")?.remove();
  }
  // A video that won't play inside other sites: its picture opens it on its own site instead.
  function toLink(card, item, face) {
    if (!face || face.tagName === "A") return;
    const link = document.createElement("a");
    link.className = "epk-video-face";
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.setAttribute("aria-label", `${say(`Open on ${providerName(item.url)}`)}: ${item.label}`);
    link.append(...face.childNodes);
    face.replaceWith(link);
    card.dataset.embed = "off";
    if (!card.querySelector(".epk-player-note")) card.querySelector(".epk-media-actions")?.append(text("p", "This video only plays on its own site.", "epk-player-note"));
  }
  function activateProvider(card, item, source, button) {
    stopProviderEmbeds(card);
    card.querySelector("iframe")?.remove();
    const frame = document.createElement("iframe");
    const check = window.danzstakEpkVideoCheck, video = button.classList.contains("epk-video-face");
    // A tap on the video's picture plays it there and then (autoplay only after that tap).
    frame.src = check?.embedSource(item.url, { api:true, play:video }) || source;
    frame.title = `${item.label} player`;
    frame.loading = "eager";
    frame.allow = `${video ? "autoplay; " : ""}encrypted-media; fullscreen; picture-in-picture`;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.allowFullscreen = true;
    card.dataset.playerActive = "true";
    button.hidden = true;
    if (!video) { const height = window.danzstakEpkReleasePlayer?.height?.(frame.src); if (height) { frame.style.aspectRatio = "auto"; frame.style.height = `${height}px`; } } // an audio player at its own height
    if (video) button.before(frame); else card.append(frame); // a video's player takes its picture's place
    // YouTube's "Video unavailable" never shows to a venue: a removed or private video leaves the EPK, one that won't
    // play inside other sites opens on its own site.
    const stop = check?.watchPlayer?.(frame, { onError: code => {
      stop?.(); frame.remove(); delete card.dataset.playerActive;
      if (!video) { button.remove(); card.dataset.embed = "off"; card.querySelector(".epk-media-actions")?.append(text("p", "This video only plays on its own site.", "epk-player-note")); return; }
      button.hidden = false;
      if ([2, 100].includes(code)) dropCard(card); else toLink(card, item, button);
    } });
  }
  // YouTube and Vimeo show the video's own picture with a play button; a tap plays it in place.
  function videoFace(card, item, source) {
    const face = document.createElement("button"), picture = document.createElement("img"), play = document.createElement("span");
    face.type = "button";
    face.className = "epk-video-face";
    face.setAttribute("aria-label", `${say("Play video")}: ${item.label}`);
    picture.alt = "";
    picture.decoding = "async";
    picture.referrerPolicy = "no-referrer";
    picture.hidden = true;
    play.className = "epk-video-play";
    play.setAttribute("aria-hidden", "true");
    // Until (or unless) the video's own picture loads, the face shows the video's name, never an empty box (owner
    // 2026-12-10: "Videos need to play in app or a preview placeholder").
    const name = text("span", item.label || providerName(item.url), "epk-video-name");
    name.setAttribute("aria-hidden", "true");
    face.append(picture, name, play);
    face.addEventListener("click", () => activateProvider(card, item, source, face));
    const show = src => { picture.onload = () => { picture.hidden = false; face.classList.add("has-picture"); }; picture.onerror = () => { picture.hidden = true; }; picture.src = src; };
    window.danzstakEpkVideoCheck?.poster?.(item.url).then(result => {
      if (result.state === "gone") return dropCard(card);
      if (result.src) show(result.src);
      // A slow phone line can outlast the 8 s check: the picture is still asked for once, and shows if it arrives.
      else if (result.state === "unknown") { const id = window.danzstakEpkVideoCheck?.youtubeId?.(item.url); if (id) show(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`); }
      if (result.state === "link") toLink(card, item, card.querySelector(".epk-video-face"));
    });
    return face;
  }
  // The address a reader can type from paper: no https://, no www., no trailing slash.
  const shortAddress = value => { try { const url = new URL(value); return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/$/, "")}${url.search}`; } catch { return ""; } };
  // A link the artist named only after its site ("Bandcamp", twice) gets the name its own address carries:
  // eroticon.bandcamp.com/album/latch-on -> "Latch On"; the site's front page -> the act's page there.
  // A site's own number for a page (Beatport's 708932, Spotify's 2F85YtOlkOJ…, Apple's 1745166383) is never a name (owner
  // 2026-12-01: "these numbers are not the names of the tracks"): it is skipped, and an artist page with no name in its
  // address is the act's own page there, so it carries the act's name.
  const pageId = part => /^\d+$/.test(part) || /^[a-z]{2}(?:-[a-z]{2})?$/i.test(part) || (/^[A-Za-z0-9]{16,}$/.test(part) && /\d/.test(part) && /[A-Z]/.test(part) && /[a-z]/.test(part));
  const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
  const unescapeHtml = value => { let out = String(value || ""); for (let i = 0; i < 2; i++) out = out.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (all, code) => { if (code[0] === "#") { const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1)); return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : all; } return NAMED[code.toLowerCase()] ?? all; }); return out; };
  function linkTitle(item, provider, act = "") {
    const label = unescapeHtml(item.label).trim();
    if (label && label.toLowerCase() !== provider.toLowerCase()) return label;
    try {
      const url = new URL(item.url), parts = url.pathname.split("/").filter(Boolean);
      const last = parts.filter(part => !/^(album|track|release|master|artist|artists|label|music|watch|channel|c|user|sets|playlist|tracks|song|intl-[a-z-]+)$/i.test(part) && !pageId(decodeURIComponent(part))).pop();
      if (last && parts.length > 1) { const name = decodeURIComponent(last).replace(/^\d+-/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim(); if (name && !pageId(name)) return name.replace(/\b\w/g, c => c.toUpperCase()).slice(0, 80); }
      if (act && parts.some(part => /^artists?$/i.test(part))) return act;
    } catch {}
    return label || provider;
  }
  // Listen shows at most 6 tracks, each on a different site and each a different song (owner 2026-12-03: "No more than 6
  // links to tracks and they should all be from different platforms and different songs"). The first link of each site
  // and song wins; the full list stays in the EPK for the release players. A song is its name without the act, the
  // version ("Radio Edit", "Original Mix") or "feat." credits; the act's own page on a site is not a song.
  const LISTEN_MAX = 6;
  function songKey(item, provider, act) {
    const name = linkTitle(item, provider, act).toLowerCase(), who = String(act || "").toLowerCase().trim();
    let key = name.replace(/[([][^)\]]*[)\]]/g, " ").replace(/\b(feat|ft|featuring)\b.*$/, " ").replace(/\b(radio|club|extended|original|dub|vinyl|vocal|instrumental)\s+(edit|mix|version)\b/g, " ");
    if (who) key = key.split(who).join(" ");
    key = key.replace(/[^\p{L}\p{N}]+/gu, " ").replace(/^\s*(by|-)\s*/, "").trim();
    return key || "the act's page";
  }
  // Real tracks first; the act's own page on a site (or a site's front page) only fills a place no track took.
  function listenPicks(items = [], act = "") {
    const sites = new Set(), songs = new Set(), chosen = new Set();
    const list = items.filter(item => /^https:\/\//i.test(item?.url || "")).map(item => { const provider = providerName(item.url), song = songKey(item, provider, act); return { item, site: provider.toLowerCase(), song, page: song === "the act's page" || song === provider.toLowerCase() }; });
    // Songs from different sites first: six sites give six tiles, one per site (owner 30 Dec 2026: "6 cards 6 platforms 6
    // different tracks"; "One from each platform" in the builder, epk-mixes.js, adds the other sites the act is on). Only
    // when the act's links reach fewer sites does a second song from a site fill a place (owner: "6 tracks"); artist pages
    // last, one per site. A song is never shown twice.
    for (const pass of ["new site", "song", "page"]) for (const entry of list) {
      if (chosen.size >= LISTEN_MAX || chosen.has(entry) || entry.page !== (pass === "page")) continue;
      if ((pass !== "song" && sites.has(entry.site)) || (!entry.page && songs.has(entry.song))) continue;
      sites.add(entry.site); songs.add(entry.song); chosen.add(entry);
    }
    return list.filter(entry => chosen.has(entry)).map(entry => entry.item);
  }
  // The act's own live videos first (files it uploaded, e.g. from its Facebook download), then its video links.
  function liveVideos(kit) {
    const items = (kit.media || []).filter(item => item.role === "live-video" && /^(https:|blob:)/.test(item.url || item.previewUrl || ""));
    if (!items.length) return null;
    const grid = document.createElement("div"); grid.className = "epk-live-videos";
    items.forEach(item => {
      const figure = document.createElement("figure"), video = document.createElement("video");
      figure.className = "epk-live-video";
      video.src = item.url || item.previewUrl; video.controls = true; video.playsInline = true; video.preload = "metadata";
      video.setAttribute("aria-label", item.name || "Live video");
      const caption = text("figcaption", item.name || "Live video"); caption.dataset.noTranslate = "";
      figure.append(video, caption); grid.append(figure);
    });
    return grid;
  }
  // Watch shows at most 2 videos (owner 2026-12-03: "we're only asking for six for audio and two for video", "No
  // duplicates in songs or images or videos", "Or platforms for that matter as well"): never the same video twice (a
  // YouTube link written as youtu.be, watch?v= or embed/ is one video), each on a different site; a second from the same
  // site only when the act has videos on one site alone.
  const WATCH_MAX = 2;
  function videoKey(url) {
    try {
      const u = new URL(url), host = u.hostname.replace(/^(www|m|music)\./, "");
      if (host === "youtu.be") return `youtube:${u.pathname.slice(1)}`;
      if (host === "youtube.com") return `youtube:${u.searchParams.get("v") || u.pathname.split("/").filter(Boolean).pop()}`;
      return `${host}${u.pathname.replace(/\/$/, "")}`.toLowerCase();
    } catch { return ""; }
  }
  function watchPicks(items = []) {
    const seen = new Set(), list = items.filter(item => /^https:\/\//i.test(item?.url || "")).filter(item => { const key = videoKey(item.url); if (!key || seen.has(key)) return false; seen.add(key); return true; });
    const sites = new Set(), chosen = new Set();
    for (const item of list) { const site = providerName(item.url); if (chosen.size < WATCH_MAX && !sites.has(site)) { sites.add(site); chosen.add(item); } }
    for (const item of list) if (chosen.size < WATCH_MAX && sites.size === 1) chosen.add(item);
    return list.filter(item => chosen.has(item));
  }
  // Watch: the act's own uploaded videos first, then links, 2 in all (WATCH_MAX).
  function watch(kit) {
    const live = liveVideos(kit), uploaded = live ? live.children.length : 0;
    if (live) [...live.children].slice(WATCH_MAX).forEach(node => node.remove());
    const picks = uploaded < WATCH_MAX ? watchPicks(kit.videoLinks).slice(0, WATCH_MAX - uploaded) : [];
    const links = mediaLinks(picks, kit.artistName);
    if (!live || !links) return live || links;
    const wrap = document.createElement("div"); wrap.append(live, links); return wrap;
  }
  // Listen (owner 2026-12-03, his EPK with Discogs pages among the tracks: "Should have 6 links to tracks here with the
  // preview of the track jackets"; "2 videos 6 tracks"): at most six links that play (one per site and song), single tracks and records before
  // artist pages, each with its Record jacket when one carries its name; every other music link is a short line below.
  const MORE_MAX = 4;
  const squashName = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
  const isRecord = item => { try { const parts = new URL(item.url).pathname.split("/").filter(Boolean); return parts.length >= 2 || /\/(album|track|release)s?\//.test(new URL(item.url).pathname); } catch { return false; } };
  function listen(items, act = "", jackets = []) {
    if (!items?.length) return null;
    const seenAddress = new Set();
    items = items.filter(item => { const key = shortAddress(item.url || "").toLowerCase().replace(/\/+$/, ""); if (!key || seenAddress.has(key)) return false; seenAddress.add(key); return true; });
    const playable = items.filter(item => /^https:\/\//i.test(item.url || "") && (providerSource(item) || window.danzstakEpkReleasePlayer?.bandcampRecord(item.url)));
    // Tiles: records first, then at most 6 that play, one per site and one per song (listenPicks); the rest under More music.
    const tracks = listenPicks([...playable.filter(isRecord), ...playable.filter(item => !isRecord(item))], act);
    const rest = items.filter(item => !tracks.includes(item));
    const grid = tracks.length ? mediaLinks(tracks, act, jackets) : null;
    // Under the tiles only the act's own pages, one per site, at most 4 (owner 2026-12-03, a long list of single tracks under
    // More music: "Still it's adding tons of music links way to many"). Extra tracks stay in the builder, not on the EPK.
    const artistPage = item => { try { const parts = new URL(item.url).pathname.split("/").filter(Boolean); return parts.length <= 1 || parts.some(part => /^artists?$/i.test(part)); } catch { return false; } };
    const sites = new Set(), pages = rest.filter(item => /^https:\/\//i.test(item.url || "") && artistPage(item)).filter(item => { const site = providerName(item.url); if (sites.has(site) || sites.size >= MORE_MAX) return false; sites.add(site); return true; });
    const more = pages.length ? links(pages.map(item => ({ ...item, label: providerName(item.url) }))) : null;
    if (more) { more.classList.add("epk-listen-more"); more.prepend(text("p", "Also on", "epk-listen-more-title")); }
    if (!grid || !more) return grid || more;
    const wrap = document.createElement("div"); wrap.append(grid, more); return wrap;
  }
  function jacketFor(jackets, title) {
    const key = squashName(title); if (key.length < 3) return null;
    return jackets.find(jacket => { const name = squashName(jacket.name); return name && (name === key || name.includes(key) || key.includes(name)); }) || null;
  }
  function mediaLinks(items, act = "", jackets = []) {
    if (!items?.length) return null;
    const wrap = document.createElement("div");
    wrap.className = "epk-embeds";
    const seenAddress = new Set();
    items = items.filter(item => { const key = shortAddress(item.url || "").toLowerCase(); if (!key || seenAddress.has(key)) return false; seenAddress.add(key); return true; });
    items.forEach(item => {
      if (!/^https:\/\//i.test(item.url || "")) return;
      const card = document.createElement("article"), mark = text("span", "", "epk-provider-mark"), copy = document.createElement("div"), actions = document.createElement("div"), source = providerSource(item), provider = providerName(item.url), link = text("a", `Open on ${provider}`);
      const video = Boolean(source && window.danzstakEpkVideoCheck?.embedSource(item.url));
      card.className = video ? "epk-media-card epk-video-card" : "epk-media-card";
      card.dataset.provider = provider.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      mark.textContent = providerMark(provider);
      mark.setAttribute("aria-hidden", "true");
      copy.className = "epk-media-copy";
      copy.append(text("p", provider, "epk-provider"), text("h3", linkTitle(item, provider, act)), text("p", shortAddress(item.url), "epk-media-address"));
      actions.className = "epk-media-actions";
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (item.embed === false) card.dataset.embed = "off";
      if (video) {
        const face = videoFace(card, item, source);
        actions.append(link);
        card.append(face, mark, copy, actions);
        if (item.embed === false) toLink(card, item, face);
        wrap.append(card);
        return;
      }
      if (source && item.embed !== false) {
        const load = text("button", inWords("Load {provider} player", { provider }), "epk-player-load");
        load.type = "button";
        load.setAttribute("aria-label", inWords("Load {label} from {provider}", { label: item.label, provider }));
        load.addEventListener("click", () => activateProvider(card, item, source, load));
        actions.append(load);
      }
      actions.append(link);
      card.classList.add("is-link"); link.setAttribute("aria-label", `${say(`Open on ${provider}`)}: ${linkTitle(item, provider, act)}`);
      const jacket = jacketFor(jackets, linkTitle(item, provider, act));
      if (jacket) { const art = document.createElement("img"); art.className = "epk-media-jacket"; art.src = jacket.src; art.alt = ""; art.loading = "lazy"; card.classList.add("has-jacket"); card.append(art); }
      card.append(mark, copy, actions);
      wrap.append(card);
    });
    return wrap;
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopProviderEmbeds(); });
  window.addEventListener("pagehide", () => stopProviderEmbeds());
  // Under the name: the town (unless the "Out of" line below already names it: once, owner 2026-12-01) and the genres, one after another with the look's accent between them.
  function heroMeta(bits) { const line = document.createElement("p"); line.className = "epk-hero-meta"; bits.forEach((bit, index) => { if (index) line.append(text("span", " | ", "epk-hero-meta__gap")); line.append(text("span", bit)); }); return line; }
  function render(kit = {}) {
    preview.replaceChildren(); const hero = document.createElement("div"), body = document.createElement("div"); hero.className = "epk-hero"; body.className = "epk-body";
    const picked = epkLooks.has(kit.look) ? kit.look : "techno";
    // A holiday look picked by name goes back to the default look once its dates are over (owner 14 Dec: "goes back to default").
    const chosen = seasons()?.inCloset?.(picked) ? "techno" : picked;
    const season = chosen === "holiday" || SEASON_LOOKS.includes(chosen) ? seasons()?.resolve(chosen) || null : null;
    // Every holiday and season look wears the holiday frame; its colours come from the season.
    const look = season || chosen === "holiday" ? "holiday" : chosen;
    preview.dataset.look = look;
    if (document.body.classList.contains("public-mode")) document.body.dataset.epkLook = look;
    const home = resolveHometown(kit);
    applyHometown(look, home, season);
    syncLookSwatches(picked);
    const publicDetails = kit.publicDetails && typeof kit.publicDetails === "object" ? kit.publicDetails : { bookingEmail:true, bookingPhone:true, technical:true, hospitality:true };
    const imageSource = value => /^(?:https:\/\/|blob:)/i.test(value || "") ? value : "";
    // The page shows a picture's small display copy when it has one; Download and the 8x10 print use the original (full).
    const shownOf = item => imageSource(item?.displayUrl || item?.url || item?.previewUrl);
    const featuredMedia = (kit.media || []).find(item => item.featured && item.contentType?.startsWith("image/") && shownOf(item));
    const pressMedia = (kit.media || []).find(item => ["press-photo","artwork"].includes(item.role) && item.contentType?.startsWith("image/") && shownOf(item));
    const heroSource = imageSource(kit.heroImage) || shownOf(featuredMedia) || shownOf(pressMedia);
    if (heroSource) { hero.classList.add("has-image"); hero.style.backgroundImage = `url("${heroSource.replace(/["\\]/g, "")}")`; }
    const logoMedia = (kit.media || []).find(item => item.role === "logo" && item.contentType?.startsWith("image/") && shownOf(item));
    const logoSource = imageSource(kit.logoImage) || shownOf(logoMedia);
    hero.append(text("div", "Electronic press kit", "epk-kicker"));
    // The top picture shows whole, at its own shape (owner 2026-12-01, his logo blown up behind the name: "Need to size up the
    // images"): this space holds the picture's height once it is known (epk-hero-tone.js), and the name sits under it.
    if (heroSource) { const space = document.createElement("span"); space.className = "epk-hero-space"; space.setAttribute("aria-hidden", "true"); hero.append(space); }
    if (!heroSource) { hero.classList.add("no-image"); const disc = document.createElement("span"); disc.className = "epk-hero-disc"; disc.setAttribute("aria-hidden", "true"); hero.append(disc); }
    if (logoSource) { const logo = document.createElement("img"); logo.className = "epk-logo"; logo.src = logoSource; logo.alt = `${kit.artistName || "Artist"} logo`; hero.append(logo); }
    hero.append(text("h1", kit.artistName || "Your act"), heroMeta([home ? "" : kit.hometown, ...(kit.genres || [])].filter(Boolean).filter((bit, index, all) => all.findIndex(other => String(other).trim().toLowerCase() === String(bit).trim().toLowerCase()) === index)));
    if (home) { const line = text("p", "", "epk-hometown-line"); line.append(text("span", "Out of"), " ", text("strong", home.name)); const coords = coordText(home); if (coords) { const c = text("span", coords, "epk-hometown-coords"); c.dataset.noTranslate = ""; line.append(c); } hero.append(line); }
    // The EPK's own pictures (owner 2026-11-30: "need record jackets and press foto and bio pict", "logo"): each is filed in
    // the builder's Press files as Press photo, Record jacket, Bio picture or Logo.
    const pictures = (kit.media || []).filter(item => item.contentType?.startsWith("image/") && shownOf(item)).map(item => ({ ...item, src: shownOf(item), full: imageSource(item.url || item.previewUrl) || shownOf(item) }));
    const pressPhotos = pictures.filter(item => item.role === "press-photo"), jackets = pictures.filter(item => item.role === "artwork");
    const bioPhoto = pictures.find(item => item.role === "biography") || pressPhotos.find(item => item.src !== heroSource) || null;
    const tickerBits = [kit.artistName, ...(kit.genres || [])].filter(Boolean), ticker = document.createElement("div"); ticker.className = "epk-ticker"; ticker.setAttribute("aria-hidden", "true"); ticker.dataset.noTranslate = "";
    if (tickerBits.length >= 2) { const run = document.createElement("div"); for (let lap = 0; lap < 2; lap++) for (let n = 0; n < 4; n++) tickerBits.forEach(bit => run.append(text("span", bit), text("i", "\u2605"))); ticker.append(run); }
    preview.append(hero, ...(ticker.firstChild ? [ticker] : []), body); requestAnimationFrame(() => window.danzstakEpkHeroTone?.watch(hero, heroSource)); { /* What the act has to show, counted from the kit itself (never typed in, never rounded up). */ const counts = [["Releases", kit.releases], ["Shows", kit.notableShows], ["Press", [...(kit.pressQuotes || []), ...(kit.pressMentions || [])]], ["Videos", kit.videoLinks]].filter(([, list]) => list?.length); if (counts.length >= 2) { const strip = document.createElement("dl"); strip.className = "epk-stats"; counts.forEach(([label, list]) => { const cell = document.createElement("div"), number = text("dd", String(list.length)); number.dataset.noTranslate = ""; cell.append(number, text("dt", label)); strip.append(cell); }); body.append(strip); } }
    if (kit.shortPitch) body.append(pitchLine(kit.shortPitch));
    { const words = kit.shortBio || kit.bio ? text("p", kit.shortBio || kit.bio) : null; if (words && bioPhoto) { const wrap = document.createElement("div"), photo = document.createElement("img"); wrap.className = "epk-about"; photo.className = "epk-bio-photo"; photo.src = bioPhoto.src; photo.alt = inWords("{act} portrait", { act: kit.artistName || "Artist" }); photo.loading = "lazy"; wrap.append(photo, words); section("About", wrap); } else section("About", words); } if (kit.shortBio && kit.bio) { const more = document.createElement("details"); more.className = "epk-more"; more.append(text("summary", "Read the full biography"), text("p", kit.bio)); body.querySelector('section[data-epk-section="about"]')?.append(more); } section("Lineup", rows(kit.lineup, "lineup")); section("Releases", rows(kit.releases, "release", jackets, kit.musicLinks)); section("Listen", listen(kit.musicLinks, kit.artistName, jackets)); section("Watch", watch(kit)); section("Follow", links(kit.socialLinks)); section("Notable shows", rows(kit.notableShows, "show")); section("Achievements", rows(kit.achievements, "achievement"));
    const pressDay = date => { const at = new Date(`${date}T00:00:00Z`); return date && !Number.isNaN(at.getTime()) ? new Intl.DateTimeFormat(document.documentElement.lang || "en", { dateStyle: "medium", timeZone: "UTC" }).format(at) : ""; };
    if (kit.pressQuotes?.length || kit.pressMentions?.length) { const wrap = document.createElement("div"); (kit.pressQuotes || []).forEach(item => { const q = document.createElement("blockquote"), cite = text("cite", `— ${item.source}`); q.className = "quote"; q.append(text("p", `“${item.quote}”`), " ", cite); if (/^https:\/\//i.test(item.url || "")) { const a = text("a", "Source", "epk-quote-source"); a.href = item.url; a.target = "_blank"; a.rel = "noopener noreferrer"; q.append(" ", a); } wrap.append(q); }); const mentions = (kit.pressMentions || []).filter(item => /^https:\/\//i.test(item?.url || "")); if (mentions.length) { const list = document.createElement("ul"); list.className = "epk-mentions"; mentions.forEach(item => { const row = document.createElement("li"), a = text("a", item.headline); a.href = item.url; a.target = "_blank"; a.rel = "noopener noreferrer"; row.append(a, text("span", [item.outlet, pressDay(item.date)].filter(Boolean).join(" · "))); list.append(row); }); wrap.append(list); } if (wrap.children.length) section("Press", wrap); }
    /* No picture twice (owner: "No duplicates in … images"): Press photos leaves out the top picture, the About picture and repeats. */ const shownPhotos = new Set([heroSource, bioPhoto?.src].filter(Boolean)), photoList = pressPhotos.filter(item => !shownPhotos.has(item.src) && shownPhotos.add(item.src)); if (photoList.length) { const wrap = document.createElement("div"); wrap.className = "epk-photos"; photoList.forEach(item => { const figure = document.createElement("figure"), image = document.createElement("img"); image.src = item.src; image.alt = item.name || inWords("{act} press photo", { act: kit.artistName || "Artist" }); image.loading = "lazy"; image.decoding = "async"; figure.append(image); if (item.url) { const link = text("a", "Download", "epk-photo-download"); link.href = item.downloadUrl || item.url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.setAttribute("download", ""); link.setAttribute("aria-label", `${item.name || "Press photo"} — download`); figure.append(link); } wrap.append(figure); }); section("Press photos", wrap); }
    const publicMedia = (kit.media || []).filter(item => item.url && item.role !== "epk-pdf" /* shown at the top as the full press kit */ && item.role !== "live-video" /* plays under Watch */ && !(item.contentType?.startsWith("image/") && (["press-photo","artwork"].includes(item.role) || item.url === bioPhoto?.url))); /* pictures already on the page above are not listed twice */ if (publicMedia.length) { const wrap = document.createElement("div"); wrap.className = "epk-downloads"; publicMedia.forEach(item => { const named = { logo: "Logo", "technical-rider": "Technical rider", "hospitality-rider": "Hospitality rider", "stage-plot": "Stage plot", "press-clipping": "Press clipping", biography: "Biography" }[item.role]; /* what it is, not its file name (owner 2026-12-01: "T1 whitout background.png — download") */ const link = text("a", named || (item.contentType?.startsWith("image/") ? "Picture" : String(item.name || "").replace(/\.[a-z0-9]{2,5}$/i, ""))); /* a picture never shows its file name; a document keeps its own name (a "One sheet") */ link.append(text("span", "Download", "epk-download-word")); link.href = item.downloadUrl || item.url; link.target = "_blank"; link.rel = "noopener noreferrer"; link.setAttribute("download", ""); if (item.contentType?.startsWith("image/")) { const image = document.createElement("img"); image.src = item.url; image.alt = ""; image.loading = "lazy"; link.prepend(image); } wrap.append(link); }); section("Press materials", wrap); }
    section("Stage", kit.stageRequirements ? text("p", kit.stageRequirements) : null); if (publicDetails.technical) section(["dj","electronic"].includes(kit.actType) ? "Booth plot and input list" : "Stage plot and input list", window.danzstakEpkProduction?.renderPublic?.(kit.production, kit.actType)); section("Technical", publicDetails.technical && kit.techRequirements ? text("p", kit.techRequirements, "epk-production-note") : null); section("Hospitality", publicDetails.hospitality && kit.hospitalityRequirements ? text("p", kit.hospitalityRequirements) : null);
    const publicEmail = publicDetails.bookingEmail ? kit.bookingEmail : "", publicPhone = publicDetails.bookingPhone ? kit.bookingPhone : "", contactBits = [kit.bookingName, publicEmail, publicPhone].filter(Boolean); if (contactBits.length || kit.website) { const wrap = document.createElement("div"); wrap.className = "epk-contact"; if (kit.bookingName) wrap.append(text("p", kit.bookingName)); if (publicEmail) { const a = text("a", inWords("Email {name}", { name: kit.bookingName || inWords("booking contact", {}) }), "epk-cta"); a.href = `mailto:${publicEmail}`; wrap.append(a); } if (publicPhone) { const phone = text("a", publicPhone, "epk-cta epk-cta--ghost"); if (/^\+?[0-9 ()-]{7,24}$/.test(publicPhone)) phone.href = `tel:${publicPhone.replace(/[^+\d]/g, "")}`; wrap.append(phone); } if (/^https:\/\//i.test(kit.website || "")) { const a = text("a", "Official website", "epk-cta epk-cta--ghost"); a.href = kit.website; a.target = "_blank"; a.rel = "noopener noreferrer"; wrap.append(a); } section("Booking", wrap); }
    window.danzstakEpkBooker?.render(kit, preview); // what a booker reads first (assets/epk-booker.js)
    window.danzstakEpk8x10?.render(kit, preview, { pictures, heroSource, logoSource, logoFull: imageSource(kit.logoImage) || imageSource(logoMedia?.url || logoMedia?.previewUrl) || logoSource, videos: (kit.media || []).filter(item => item.contentType?.startsWith("video/")).map(item => imageSource(item.url || item.previewUrl)).filter(Boolean) }); // every EPK's 8x10 promo print (assets/epk-8x10.js)
    window.danzstakEpkStinger?.play(kit, preview, { id: new URLSearchParams(location.search).get("id") || kit.artistName || "epk", logo: logoSource, photos: [heroSource, bioPhoto?.src, ...pressPhotos.map(item => item.src)] }); // the bumper on AI-assisted EPKs (assets/epk-stinger.js)
    window.danzstakEpkLean?.apply(kit, preview); // a booker's order, short lists, tech folded, a Book button (assets/epk-lean.js)
    window.danzstakEpkChapters?.apply(kit, preview); window.danzstakEpkStock?.apply(kit, preview); // a site's stock logo is never the act's picture (assets/epk-stock-picture.js) // each section its own colour band, "Meet <act>" (assets/epk-chapters.js)
  }
  const releasePreview = item => { if (/^blob:/i.test(item?.previewUrl || "")) URL.revokeObjectURL(item.previewUrl); };
  function fillHometownSkin(kit = {}) {
    const skin = kit.hometownSkin && typeof kit.hometownSkin === "object" ? kit.hometownSkin : { mode: "auto" };
    const mode = HOMETOWN_MODES.has(skin.mode) ? skin.mode : "auto", input = document.querySelector(`input[name="hometownMode"][value="${mode}"]`);
    if (input) input.checked = true;
    const cityInput = byId("hometownCity"), oldCity = skin.city ? homeLooks()?.cityById(skin.city)?.name : "";
    if (cityInput) cityInput.value = mode === "city" ? skin.town || oldCity || "" : "";
    const town = mode === "city" ? cityInput?.value || "" : kit.hometown || "";
    if (skin.look && townKey(town)) townLooks.set(townKey(town), skin.look); // the look saved with the kit is the one for its town
    queueMicrotask(() => { updateHometownControls(); askTownLook(); }); // after fill() has written the hometown field
  }

  function fill(kit = {}) { fillHometownSkin(kit); window.danzstakEpkBooker?.fill(kit); epkMedia.forEach(releasePreview); fields.forEach(id => { if (["pressMentions","genres","lineup","releases","notableShows","achievements","musicLinks","videoLinks","socialLinks","pressQuotes"].includes(id)) return; byId(id).value = kit[id] || (id === "actType" ? "band" : ""); }); byId("epkLook").value = epkLooks.has(kit.look) ? kit.look : "techno"; byId("actType").value = ["band","dj","electronic","solo"].includes(kit.actType) ? kit.actType : "band"; byId("genres").value = (kit.genres || []).join(", "); for (const id of ["lineup","releases","notableShows","achievements"]) byId(id).value = (kit[id] || []).join("\n"); window.danzstakEpkVideoCheck?.seed(kit.videoLinks); for (const id of ["musicLinks","videoLinks","socialLinks"]) byId(id).value = (kit[id] || []).map(item => `${item.label} | ${item.url}`).join("\n"); byId("pressQuotes").value = (kit.pressQuotes || []).map(item => `${item.quote} | ${item.source}${item.url ? ` | ${item.url}` : ""}`).join("\n"); byId("pressMentions").value = (kit.pressMentions || []).map(item => [item.headline, item.outlet, ...(item.date ? [item.date] : []), item.url].join(" | ")).join("\n"); window.danzstakEpkProduction?.setData?.(kit.production || {}); const details = kit.publicDetails && typeof kit.publicDetails === "object" ? kit.publicDetails : { bookingEmail:true, bookingPhone:true, technical:true, hospitality:true }; byId("publicBookingEmail").checked = details.bookingEmail === true; byId("publicBookingPhone").checked = details.bookingPhone === true; byId("publicTechnical").checked = details.technical === true; byId("publicHospitality").checked = details.hospitality === true; if (byId("publicSearch")) byId("publicSearch").checked = details.search !== false; epkMedia = Array.isArray(kit.media) ? kit.media : []; renderMediaManager(); render(kit); updateGuide(); }
  function showLink(publicId, published) { const row = byId("publicLinkRow"), link = byId("publicLink"), handoff = byId("epkBookingHandoff"); row.hidden = !publicId || !published; if (handoff) handoff.hidden = row.hidden; byId("unpublishEpk").hidden = row.hidden; /* audit 36 D6: nothing to unpublish yet */ if (!row.hidden) { link.href = epkLink(publicId) || new URL(`epk.html?id=${encodeURIComponent(publicId)}`, location.href).href; link.textContent = link.href; } }
  // The EPK's link preview card (assets/epk-share-card.js): shown once there's a link to share (published, or a private
  // review link), drawn from the saved EPK, and uploaded and kept up to date while "Show my EPK card in link previews" is on.
  const cardState = { publicId: "", published: false, privateShared: false, shareCard: false, shareCardOff: false, shareCardSig: "", kit: null };
  let cardBusy = null, cardAgain = false, cardImageUrl = "";
  function showCardImage(blob) { const image = byId("epkCardImage"); if (cardImageUrl) URL.revokeObjectURL(cardImageUrl); cardImageUrl = URL.createObjectURL(blob); image.src = cardImageUrl; image.hidden = false; }
  function syncCard(update = {}) {
    Object.assign(cardState, update);
    const row = byId("epkCardRow"), toggle = byId("epkCardOn"), note = byId("epkCardStatus"), card = window.danzstakEpkCard;
    if (!row || !card) return Promise.resolve();
    row.hidden = !shortLinks || !cardState.publicId || !(cardState.published || cardState.privateShared) || !String(cardState.kit?.artistName || "").trim();
    if (row.hidden) return Promise.resolve();
    if (cardBusy) { cardAgain = true; return cardBusy; } // a change while busy is applied right after
    toggle.checked = !cardState.shareCardOff;
    cardBusy = (async () => {
      try {
        const kit = cardState.kit;
        if (!cardState.shareCardOff) {
          if (cardState.shareCard && cardState.shareCardSig === await card.signature(kit)) showCardImage(await card.draw(kit));
          else {
            note.textContent = "Making your link preview...";
            const result = await card.publish(kit);
            Object.assign(cardState, { shareCard: true, shareCardSig: result.shareCardSig || "" });
            showCardImage(result.blob);
          }
          note.textContent = "Links to this EPK show this card on Facebook, WhatsApp, Messages and in Mix.";
        } else {
          if (cardState.shareCard) await card.turnOff();
          Object.assign(cardState, { shareCard: false, shareCardSig: "" });
          byId("epkCardImage").hidden = true;
          note.textContent = "Links to this EPK show a plain DanzStak card.";
        }
      } catch (error) { note.textContent = error.message; }
      finally { cardBusy = null; if (cardAgain) { cardAgain = false; syncCard(); } }
    })();
    return cardBusy;
  }
  function showPrivateShare(shared, href = "") { const create = byId("createPrivateLink"), revoke = byId("revokePrivateLink"), row = byId("privateLinkRow"), link = byId("privateLink"); create.textContent = shared ? "Replace private link" : "Create private link"; revoke.hidden = !shared; row.hidden = !href; if (href) { link.href = href; link.textContent = href; } else { link.removeAttribute("href"); link.textContent = ""; } }
  const mediaRoles = [
    ["press-photo","Press photo"],["logo","Logo"],["artwork","Record jacket"],["press-clipping","Press clipping"],
    ["biography","Bio picture or PDF"],["technical-rider","Technical rider"],["hospitality-rider","Hospitality rider"],["stage-plot","Stage plot"],["epk-pdf","My EPK (PDF)"],["live-video","Live video"],["other","Other"]
  ];
  function renderMediaManager() {
    const listNode = byId("epkMediaList"); if (!listNode) return; listNode.replaceChildren();
    renderRiderSlots();
    window.danzstakEpkBestPhoto?.refresh();
    if (!epkMedia.length) { listNode.append(text("p", "No files uploaded yet.", "hint")); updateGuide(); return; }
    epkMedia.forEach((item,index) => {
      const row = document.createElement("article"), name = document.createElement("input"), role = document.createElement("select"), publicLabel = document.createElement("label"), publicInput = document.createElement("input"), featuredLabel = document.createElement("label"), featured = document.createElement("input"), up = document.createElement("button"), down = document.createElement("button"), replace = document.createElement("input"), remove = document.createElement("button");
      row.className = "epk-media-item"; name.value = item.name || "Press material"; name.maxLength = 160; name.setAttribute("aria-label", "File name"); name.addEventListener("input", () => { item.name = name.value; });
      mediaRoles.forEach(([value,label]) => { const option = document.createElement("option"); option.value = value; option.textContent = label; option.selected = item.role === value; role.append(option); }); role.setAttribute("aria-label", "Media type"); role.addEventListener("change", () => { item.role = role.value; render(kitFromForm(true)); });
      publicInput.type = "checkbox"; publicInput.checked = item.public === true; publicInput.addEventListener("change", () => { item.public = publicInput.checked; render(kitFromForm(true)); }); publicLabel.append(publicInput, document.createTextNode(" Public download"));
      featured.type = "checkbox"; featured.checked = item.featured === true; featured.addEventListener("change", () => { epkMedia.forEach(entry => { entry.featured = false; }); item.featured = featured.checked; renderMediaManager(); render(kitFromForm(true)); }); featuredLabel.append(featured, document.createTextNode(" Featured"));
      up.type = down.type = remove.type = "button"; up.textContent = "↑"; down.textContent = "↓"; remove.textContent = "🗑️"; remove.className = "epk-media-delete"; remove.title = `Remove ${item.name || "file"}`; remove.setAttribute("aria-label", `Remove ${item.name || "file"} from this EPK`); up.disabled = index === 0; down.disabled = index === epkMedia.length - 1;
      up.addEventListener("click", () => { [epkMedia[index-1],epkMedia[index]] = [epkMedia[index],epkMedia[index-1]]; renderMediaManager(); render(kitFromForm(true)); }); down.addEventListener("click", () => { [epkMedia[index+1],epkMedia[index]] = [epkMedia[index],epkMedia[index+1]]; renderMediaManager(); render(kitFromForm(true)); });
      replace.type = "file"; replace.dataset.noScale = ""; /* the original, for the print */ replace.accept = "image/jpeg,image/png,image/webp,application/pdf"; replace.setAttribute("aria-label", `Replace ${item.name}`); replace.addEventListener("change", async () => { const file = replace.files?.[0]; if (!file) return; const replacement = await uploadEpkFile(file, item.role); if (replacement) { replacement.name = item.name; replacement.public = item.public; replacement.featured = item.featured; releasePreview(item); epkMedia.splice(index,1,replacement); renderMediaManager(); render(kitFromForm(true)); } });
      remove.addEventListener("click", () => { releasePreview(item); epkMedia.splice(index,1); renderMediaManager(); render(kitFromForm(true)); byId("epkUploadStatus").textContent = "File removed from this draft. Save the EPK to delete it from private storage."; });
      const previewSource = item.displayUrl || item.url || item.previewUrl; if (previewSource && item.contentType?.startsWith("image/")) { const image = document.createElement("img"); image.src = previewSource; image.alt = ""; row.append(image); }
      // The name and its kind, then the two ticks, then the arrows and the bin, then the file to put in its place.
      const part = (called, ...inside) => { const box = document.createElement("div"); box.className = `epk-media-item__${called}`; box.append(...inside); return box; };
      row.append(part("name", name, role), part("ticks", publicLabel, featuredLabel), part("tools", up, down, remove), replace); listNode.append(row);
    });
    updateGuide();
  }
  function putWithProgress(url, file) {
    return new Promise((resolve,reject) => { const upload = new XMLHttpRequest(), progress = byId("epkUploadProgress"); upload.open("PUT", url); upload.setRequestHeader("Content-Type", file.type); upload.timeout = Math.max(60000, Math.min(300000, Math.ceil(file.size / 50000) * 1000)); progress.hidden = false; progress.value = 0; upload.upload.onprogress = event => { if (event.lengthComputable) progress.value = Math.round(event.loaded / event.total * 100); }; upload.onload = () => upload.status >= 200 && upload.status < 300 ? resolve() : reject(new Error("The file upload failed.")); upload.onerror = () => reject(new Error("The file upload failed.")); upload.ontimeout = () => reject(new Error("The file upload took too long. Try again on a stronger connection.")); upload.onloadend = () => { progress.hidden = true; }; upload.send(file); });
  }
  async function prepareEpkImage(file) {
    if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      // Owner 2026-12-08: "8x10 need to be pretty high def". The original is kept up to 4000 px for the print (3000 x 2400
      // at 300 dpi); the page shows a small display copy instead (displayCopy below).
      const longest = Math.max(bitmap.width, bitmap.height);
      if (longest <= 4000 && file.size <= 10 * 1024 * 1024) return file;
      const scale = Math.min(1, 4000 / longest), canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d", { alpha:false }).drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type:"image/jpeg", lastModified:file.lastModified });
    } catch {
      return file;
    } finally {
      bitmap?.close?.();
    }
  }
  // A small copy of a picture for the page (owner 2026-12-08: "the 8x10 should load a copy of the orig at a lesser res to
  // load fast", "so its not loading this fat image"): at most 1200 px on its longest side. The original's own size in
  // pixels comes back too, so the 8x10 knows how sharp it prints without loading the big file. A picture already small
  // gets no copy.
  const DISPLAY_LONGEST = 1200;
  async function displayCopy(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || typeof createImageBitmap !== "function") return null;
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      const size = { width: bitmap.width, height: bitmap.height }, longest = Math.max(bitmap.width, bitmap.height);
      if (longest <= DISPLAY_LONGEST * 1.25 && file.size <= 400 * 1024) return { size, blob: null };
      const scale = Math.min(1, DISPLAY_LONGEST / longest), canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d", { alpha:false }); context.fillStyle = "#fff"; context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingQuality = "high"; context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.82));
      return { size, blob: blob && blob.size < file.size ? blob : null };
    } catch { return null; } finally { bitmap?.close?.(); }
  }
  async function uploadDisplayCopy(blob) {
    let ticket = null;
    try {
      const response = await request(`${api}/stories`, { method:"POST", credentials:"include", headers:{"content-type":"application/json"}, body:JSON.stringify({contentType:"image/jpeg",purpose:"epk"}) });
      ticket = await response.json().catch(() => ({}));
      if (!response.ok || !ticket.uploadUrl || !ticket.mediaKey) return "";
      const put = await fetch(ticket.uploadUrl, { method:"PUT", headers:{"content-type":"image/jpeg"}, body:blob });
      if (!put.ok) throw new Error("upload");
      return ticket.mediaKey;
    } catch { await discardEpkMedia(ticket?.mediaKey); return ""; }
  }
  async function discardEpkMedia(mediaKey) {
    if (!mediaKey) return;
    await request(`${api}/stories`, { method:"POST", credentials:"include", keepalive:true, headers:{"content-type":"application/json"}, body:JSON.stringify({action:"discard",mediaKey}) }, 5000).catch(() => {});
  }
  async function uploadEpkFile(file, requestedRole = "") {
    file = await prepareEpkImage(file);
    // Owner 2026-12-03: videos of the act playing (from the Facebook download, or dropped in) are live videos, up to 100 MB.
    const isVideo = /^video\/(mp4|webm)$/.test(file.type);
    const allowed = new Set(["image/jpeg","image/png","image/webp","application/pdf","video/mp4","video/webm"]), maximum = file.type === "application/pdf" ? 50 * 1024 * 1024 : isVideo ? 100 * 1024 * 1024 : 12 * 1024 * 1024, uploadStatus = byId("epkUploadStatus");
    if (!allowed.has(file.type) || !file.size || file.size > maximum) { uploadStatus.textContent = `${file.name} is not a supported file or exceeds the size limit.`; return null; }
    uploadStatus.textContent = `Uploading ${file.name}...`;
    let ticket = null;
    try { const response = await request(`${api}/stories`, { method:"POST", credentials:"include", headers:{"content-type":"application/json"}, body:JSON.stringify({contentType:file.type,purpose:"epk"}) }); ticket = await response.json().catch(() => ({})); if (!response.ok || !ticket.uploadUrl || !ticket.mediaKey) throw new Error(ticket.error || "Upload could not start."); await putWithProgress(ticket.uploadUrl, file); const shown = await displayCopy(file), displayKey = shown?.blob ? await uploadDisplayCopy(shown.blob) : ""; uploadStatus.textContent = `${file.name} uploaded. Save the EPK to keep it.`; return { id:ticket.mediaKey.split("/").at(-1).split(".")[0], key:ticket.mediaKey, ...(displayKey ? { displayKey } : {}), ...(shown?.size ? shown.size : {}), name:file.name, role:isVideo ? "live-video" : requestedRole || (file.type === "application/pdf" ? "other" : "press-photo"), public:false, featured:false, contentType:file.type, size:file.size, previewUrl:file.type.startsWith("image/") || isVideo ? URL.createObjectURL(file) : "" }; } catch (error) { await discardEpkMedia(ticket?.mediaKey); uploadStatus.textContent = error.message; return null; }
  }
  // Owner 2026-11-16: bands already have riders and plots as files. Let them drop the file instead of retyping it.
  const riderSlots = [["epk-pdf",""],["technical-rider","publicTechnical"],["hospitality-rider","publicHospitality"],["stage-plot","publicTechnical"]];
  function renderRiderSlots() {
    for (const [role] of riderSlots) {
      const slot = document.querySelector(`[data-rider-slot="${role}"]`); if (!slot) continue;
      const files = epkMedia.filter(item => item.role === role), state = slot.querySelector(".epk-rider-slot__state");
      slot.classList.toggle("has-file", files.length > 0);
      if (state) state.textContent = files.length ? files.map(item => item.name || "File").join(", ") : "";
    }
    const typed = byId("epkTypeInstead");
    if (typed && !typed.dataset.autoOpened && ["stageRequirements","techRequirements","hospitalityRequirements"].some(id => byId(id)?.value.trim()) ) { typed.open = true; typed.dataset.autoOpened = "1"; }
  }
  async function uploadRider(role, publicField, file) {
    const slot = document.querySelector(`[data-rider-slot="${role}"]`), state = slot?.querySelector(".epk-rider-slot__state");
    if (state) state.textContent = `Uploading ${file.name}...`;
    const item = await uploadEpkFile(file, role);
    if (!item) { if (state) state.textContent = byId("epkUploadStatus").textContent; return; }
    item.public = publicField ? byId(publicField)?.checked === true : true; // the artist's own EPK is there to be read
    epkMedia.push(item); renderMediaManager(); render(kitFromForm(true));
    if (state) state.textContent = `${file.name} uploaded. Save the EPK to keep it.`;
  }
  async function uploadFiles(files) { for (const file of files) { const item = await uploadEpkFile(file); if (item) epkMedia.push(item); } renderMediaManager(); render(kitFromForm(true)); }
  // Spec 47: Save draft keeps the published EPK online for venues; only Unpublish (confirmed) takes it offline.
  // Rampify conversion (spec cd50acec): false while this EPK has never been saved, so its first save counts as epk_create.
  let epkSavedBefore = null;
  async function save(action) { const publish = action === "publish"; const kit = kitFromForm(); if (!kit.artistName) { status.textContent = "Add the artist or act name first."; byId("artistName").focus(); return; } if (action === "unpublish" && !(await window.danzstakConfirm("Venues with the link will see that it's not available. Your draft and your published versions stay.", { title: "Take this EPK offline?", confirmLabel: "Unpublish", cancelLabel: "Keep it online", danger: true }))) return; status.textContent = publish ? "Publishing EPK..." : action === "unpublish" ? "Taking the EPK offline..." : "Saving private draft..."; try { const response = await request(`${api}/epk`, { method:"POST", credentials:"include", headers:{"content-type":"application/json"}, body:JSON.stringify(library().body({kit,action,publish})) }, 20000); const data = await response.json().catch(() => ({})); if (!response.ok) throw Object.assign(new Error(data.error || "The EPK could not be saved."), { data }); if (epkSavedBefore === false) { epkSavedBefore = true; window.danzstakConversion?.("epk_create"); } useShortLinks(data); showLink(data.publicId, data.published); syncCard({ publicId: data.publicId, published: data.published === true, kit }); status.textContent = publish ? "EPK published. Review the public link before sending it." : action === "unpublish" ? "EPK unpublished. Your draft is saved." : data.published ? "Draft saved. Venues still see your published EPK." : "Private draft saved."; window.danzstakEpkVersions?.show({ ...data, kit }); library().show({ ...data, kit }); tongue()?.saved(); } catch (error) { status.textContent = error.data?.code === "epk_artist_limit" ? `${kit.artistName} already has 5 EPKs. Delete one to make another.` : error.message; } }
  async function updatePrivateShare(action) { const shareStatus = byId("privateShareStatus"); shareStatus.textContent = action === "create" ? "Creating a private review link..." : "Revoking the private review link..."; try { const response = await request(`${api}/epk/share`, { method:"POST", credentials:"include", headers:{"content-type":"application/json"}, body:JSON.stringify(library().body({action})) }); const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "The private link could not be updated."); if (action === "create") { useShortLinks(data); const short = epkLink(data.publicId), href = short ? `${short}#token=${encodeURIComponent(data.token)}` : new URL(`epk.html?share=${encodeURIComponent(data.publicId)}#token=${encodeURIComponent(data.token)}`, location.href).href; showPrivateShare(true, href); syncCard({ publicId: data.publicId, privateShared: true }); shareStatus.textContent = "Private review link created. Copy it now; DanzStak does not show this secret again after you leave the page."; } else { showPrivateShare(false); shareStatus.textContent = "Private review link revoked."; syncCard({ privateShared: false }); } } catch (error) { shareStatus.textContent = error.message; } }
  async function deleteEpk() {
    const confirmed = await window.danzstakConfirm("Permanently delete this EPK and all uploaded EPK files? This cannot be undone.", {
      title: "Delete this EPK?",
      confirmLabel: "Delete EPK",
      cancelLabel: "Keep EPK",
      danger: true
    });
    if (!confirmed) return;
    const button = byId("deleteEpk");
    button.disabled = true;
    status.textContent = "Deleting EPK and private files...";
    try {
      const response = await request(`${api}${library().path("/epk")}`, { method:"DELETE", credentials:"include", cache:"no-store" }, 20000);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The EPK could not be deleted.");
      form.reset();
      epkMedia.forEach(releasePreview);
      epkMedia = [];
      renderMediaManager();
      render({});
      showLink("", false);
      status.textContent = data.cleanupPending ? "EPK deleted. Some private files are still being cleaned up." : "EPK and its private files were deleted.";
      // Spec 47 Train B: after deleting one of several EPKs the builder goes back to the first one.
      if (library().id !== "main") library().missing();
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  }
  const query = new URLSearchParams(location.search), publicId = query.get("id"), privateId = query.get("share"), outreachId = query.get("outreach"), versionId = query.get("version"), privateToken = new URLSearchParams(location.hash.slice(1)).get("token");
  if (publicId || privateId || outreachId || versionId) { document.body.classList.add("public-mode"); status.textContent = "Loading EPK..."; let endpoint = `${api}/epk/public/${encodeURIComponent(publicId || "")}`, options = { credentials:"omit", cache:"no-store" }; if (versionId) { /* spec 46: a version the owner published before, only they can open it */ endpoint = `${api}${library().path(`/epk?version=${encodeURIComponent(versionId)}`)}`; options = { credentials:"include", cache:"no-store" }; } else if (privateId) { endpoint = `${api}/epk/shared/${encodeURIComponent(privateId)}`; options = { method:"POST", credentials:"omit", cache:"no-store", headers:{"content-type":"application/json"}, body:JSON.stringify({token:privateToken || ""}) }; } else if (outreachId) { let openId = sessionStorage.getItem(`danzstakEpkOpen:${outreachId}`); if (!openId) { openId = crypto.randomUUID(); sessionStorage.setItem(`danzstakEpkOpen:${outreachId}`, openId); } endpoint = `${api}/epk/outreach/${encodeURIComponent(outreachId)}`; options = { method:"POST", credentials:"omit", cache:"no-store", headers:{"content-type":"application/json"}, body:JSON.stringify({token:privateToken || "",openId}) }; }
    request(versionId || privateId ? endpoint : tongue()?.ask(endpoint) || endpoint, options).then(async response => { const data = await response.json().catch(() => ({})); if (!response.ok) throw new Error(data.error || "EPK not found."); useShortLinks(data); render(data.kit); tongue()?.mark(data, preview); window.danzstakEpkLoaded = data; /* kept for scripts that start listening after it loads */ window.dispatchEvent(new CustomEvent("danzstak:epk-loaded", { detail: data })); document.title = `${data.kit.artistName} EPK | DanzStak`; /* Owner 7 Dec: the artist decides whether Google lists the public EPK; private, pitch and version links are never listed. */ if (data.kit.hiddenFromSearch === true || privateId || outreachId || versionId) { const robots = document.querySelector('meta[name="robots"]') || document.head.appendChild(Object.assign(document.createElement("meta"), { name: "robots" })); robots.content = "noindex,nofollow"; } const actions = byId("publicEpkActions"); /* Owner 9 Dec: "When opening the epk the edits should not be there. When sending to a prospective booking agent": a public or pitch EPK is only the EPK. Copy link and QR live in the builder; the PDF downloads move under the EPK. */ byId("copyEpkLink").hidden = true; byId("showEpkQr").hidden = true; preview.after(actions); const notice = byId("publicEpkNotice"); notice.hidden = false; if (data.bookingShare) { notice.textContent = data.disclosure || "Private booking EPK."; document.querySelectorAll(".epk-pdf-action").forEach(button => { button.hidden = data.permissions?.allowPdf !== true; }); } else if (versionId) { const date = window.danzstakEpkVersions?.when(data.publishedAt) || ""; notice.replaceChildren(document.createTextNode(date ? `The version you published on ${date}. Only you can see this page.` : "A version you published before. Only you can see this page."), " ", Object.assign(document.createElement("a"), { href: library().id === "main" ? "epk.html?epk=main" : library().path("epk.html"), textContent: "Back to my EPK" }), " · ", Object.assign(document.createElement("a"), { href: library().path(`epk.html?restore=${encodeURIComponent(versionId)}`), textContent: "Bring back" })); document.querySelectorAll(".epk-pdf-action").forEach(button => { button.hidden = true; }); } else if (data.private) notice.textContent = "Private EPK link."; else notice.hidden = true; /* a venue reading a public EPK needs no "Published EPK." banner */ actions.hidden = [...actions.children].every(control => control.hidden); if (publicId) window.danzstakEpkReviews?.load?.(publicId, data.kit); if (!versionId) window.danzstakMadeWith?.add(preview, "epk"); window.danzstakAiLabel?.(preview, (data.kit.aiWritten ?? data.kit.aiBuilt) === true); /* his words say so; an EPK published before the server kept that has only the older mark */ /* GROWTH part 2: the quiet line under a public or pitch EPK, not on the owner's own past versions */ }).catch(error => { const notice = byId("publicEpkNotice"); notice.hidden = false; notice.textContent = error.message; preview.replaceChildren(text("p", error.message, "empty-note")); });
    const printEpk = mode => { document.body.dataset.epkPrint = mode; requestAnimationFrame(() => window.print()); };
    // Paper has no "Read more": the folded full biography prints open, then folds back.
    window.addEventListener("beforeprint", () => { document.querySelectorAll("details.epk-more:not([open])").forEach(more => { more.open = true; more.dataset.printOpened = "1"; }); });
    window.addEventListener("afterprint", () => { delete document.body.dataset.epkPrint; document.querySelectorAll("details.epk-more[data-print-opened]").forEach(more => { more.open = false; delete more.dataset.printOpened; }); });
    byId("printEpkOnePage").addEventListener("click", () => printEpk("one-page"));
    byId("printEpk").addEventListener("click", () => printEpk("full"));
    byId("copyEpkLink").addEventListener("click", async () => { try { await navigator.clipboard.writeText(canonicalEpkUrl()); window.danzstakShowFeedback?.("EPK link copied."); } catch { window.danzstakShowFeedback?.("Copy was blocked. Select the address from your browser.", { urgent:true }); } });
    byId("showEpkQr").addEventListener("click", async () => {
      const dialog = byId("epkQrDialog"), qrStatus = byId("epkQrStatus"), button = byId("showEpkQr");
      button.disabled = true; qrStatus.textContent = "Building QR code...";
      try {
        const response = await request(`${api}/epk/qr`, { method:"POST", credentials:"omit", cache:"no-store", headers:{"content-type":"application/json"}, body:JSON.stringify({url:canonicalEpkUrl()}) });
        const svg = await response.text();
        if (!response.ok || svg.length > 200000 || !/^<svg[\s>]/.test(svg)) throw new Error("The QR code could not be created.");
        const dataUrl = await svgDataUrl(svg), artist = preview.querySelector(".epk-hero h1")?.textContent || "artist";
        byId("epkQrImage").src = dataUrl; byId("downloadEpkQr").href = dataUrl;
        byId("downloadEpkQr").download = `${artist.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"") || "danzstak-epk"}-qr.svg`;
        qrStatus.textContent = "QR code ready.";
        if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
        byId("closeEpkQr").focus();
      } catch (error) { qrStatus.textContent = error.message; window.danzstakShowFeedback?.(error.message, { urgent:true }); }
      finally { button.disabled = false; }
    });
    byId("closeEpkQr").addEventListener("click", () => { const dialog = byId("epkQrDialog"); if (typeof dialog.close === "function") dialog.close(); else dialog.removeAttribute("open"); });
    return; }
  window.danzstakEpkProduction?.init?.();
  // A picture the AI build found, added through the same upload as a picture the artist drops in (epk-ai.js). It is shown on
  // the public EPK straight away, because the artist picked it for exactly that.
  async function addPicture(file, role, name = "", { featured = false } = {}) { const item = await uploadEpkFile(file, role); if (!item) return false; if (name) item.name = name.slice(0, 160); item.public = true; if (featured) epkMedia.forEach(entry => { entry.featured = false; }); item.featured = featured === true; epkMedia.push(item); renderMediaManager(); render(kitFromForm(true)); byId("epkForm")?.dispatchEvent(new Event("input", { bubbles:true })); return true; }
  // The AI's best press photo becomes the featured (top) picture, public (epk-best-photo.js).
  function feature(key) { const item = epkMedia.find(entry => entry.key === key); if (!item) return false; epkMedia.forEach(entry => { entry.featured = false; }); item.featured = true; item.public = true; renderMediaManager(); render(kitFromForm(true)); byId("epkForm")?.dispatchEvent(new Event("input", { bubbles:true })); return true; }
  window.danzstakEpkBuilder = { fill, request, api, addPicture, feature, media: () => epkMedia.slice() };
  setGuidedMode(true);
  const builderLoaded = () => { window.danzstakEpkBuilderLoaded = true; window.dispatchEvent(new CustomEvent("danzstak:epk-builder-loaded")); };
  request(`${api}${library().path("/epk")}`, { credentials:"include", cache:"no-store" }).then(async response => { const data = await response.json().catch(() => ({})); if (response.status === 404 && library().id !== "main") { epkSavedBefore = false; library().missing(); return; } if (!response.ok) throw new Error(data.error || "Could not load your EPK."); epkSavedBefore = Boolean(data.kit); library().show(data); if (data.kit) tongue()?.saved(); if (data.kit) { fill(data.kit); setGuidedMode(false); } else { render({}); setGuidedMode(true); } useShortLinks(data); showLink(data.publicId, data.published); window.danzstakEpkVersions?.show(data); showPrivateShare(data.privateShared === true); syncCard({ publicId: data.publicId || "", published: data.published === true, privateShared: data.privateShared === true, shareCard: data.shareCard === true, shareCardOff: data.shareCardOff === true, shareCardSig: data.shareCardSig || "", kit: data.kit }); byId("privateShareStatus").textContent = data.privateShared ? "A private review link is active. Replace it to get a new secret or revoke access." : "No private review link is active."; status.textContent = data.kit ? (data.published ? "Published EPK loaded." : "Private draft loaded.") : "Start with the act name. Your draft is private."; window.danzstakEpkVersions?.restoreFromLink(); builderLoaded(); }).catch(error => { render({}); setGuidedMode(true); status.textContent = error.message; builderLoaded(); });
  for (const [role, publicField] of riderSlots) document.querySelector(`[data-rider-slot="${role}"] input[type=file]`)?.addEventListener("change", event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) uploadRider(role, publicField, file); });
  const mediaInput = byId("epkMediaInput"), dropZone = byId("epkDropZone"); mediaInput.addEventListener("change", () => uploadFiles([...mediaInput.files])); for (const eventName of ["dragenter","dragover"]) dropZone.addEventListener(eventName, event => { event.preventDefault(); dropZone.classList.add("is-dragging"); }); for (const eventName of ["dragleave","drop"]) dropZone.addEventListener(eventName, event => { event.preventDefault(); dropZone.classList.remove("is-dragging"); }); dropZone.addEventListener("drop", event => uploadFiles([...event.dataTransfer.files]));
  window.danzstakEpkVideoCheck?.onChange(() => render(kitFromForm(true)));
  document.addEventListener("change", event => { if (event.target?.form !== form && !form.contains(event.target)) return; if (["hometown", "hometownCity"].includes(event.target.id)) askTownLook();
    if (event.target.name === "hometownMode") { updateHometownControls(); askTownLook(); render(kitFromForm(true)); if (event.target.value === "city") byId("hometownCity")?.focus(); } });
  document.addEventListener("input", event => { if (event.target?.form !== form && !form.contains(event.target)) return; if (["hometown", "hometownCity"].includes(event.target.id)) { updateHometownControls(); askTownLook(); } });
  updateHometownControls();
  document.addEventListener("input", event => { if (event.target?.form !== form && !form.contains(event.target)) return; if (!event.target.closest(".epk-media-item")) render(kitFromForm(true)); updateGuide(); });
  form.addEventListener("epkproductionchange", () => render(kitFromForm(true)));
  byId("epkLook").addEventListener("change", () => render(kitFromForm(true)));
  byId("guideBack").addEventListener("click", () => setGuideStep(currentGuideStep - 1, true));
  byId("guideNext").addEventListener("click", () => { if (currentGuideStep < 5) setGuideStep(currentGuideStep + 1, true); else { byId("saveDraft").focus(); byId("saveDraft").scrollIntoView({ behavior:"smooth", block:"center" }); } });
  byId("showAllFields").addEventListener("click", () => setGuidedMode(!guidedMode, true));
  byId("toggleMobilePreview").addEventListener("click", () => setMobilePreview(!document.body.classList.contains("epk-preview-open")));
  byId("epkCardOn")?.addEventListener("change", event => syncCard({ shareCardOff: !event.target.checked }));
  byId("saveDraft").addEventListener("click", () => save("draft")); byId("publishEpk").addEventListener("click", () => save("publish")); byId("unpublishEpk").addEventListener("click", () => save("unpublish")); byId("deleteEpk").addEventListener("click", deleteEpk); byId("copyPublicLink").addEventListener("click", async () => { try { await navigator.clipboard.writeText(byId("publicLink").href); status.textContent = "Public EPK link copied."; } catch { status.textContent = "Copy was blocked. Select the visible link instead."; } }); byId("createPrivateLink").addEventListener("click", () => updatePrivateShare("create")); byId("revokePrivateLink").addEventListener("click", () => updatePrivateShare("revoke")); byId("copyPrivateLink").addEventListener("click", async () => { try { await navigator.clipboard.writeText(byId("privateLink").href); byId("privateShareStatus").textContent = "Private review link copied."; } catch { byId("privateShareStatus").textContent = "Copy was blocked. Select the visible link instead."; } });
})();
