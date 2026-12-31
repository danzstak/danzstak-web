"use strict";
// "Post a flyer of my gig" typed to Sigmund on the band's phone (docs/tasks/95-sigmund-makes-the-media.md part 2b; owner 28 Dec 2026: "post a flyer of my gig on what ever date in whatever
// city and whatever club and it make the flyer and posts is"). He reads the day, the place and the number from their words, takes the rest from their press kit and their booked shows, asks
// for what is missing one thing at a time, draws three, writes the post, and one Yes puts it up. The drawing is the flyer page's own (flyer-kit.js).
(() => {
  const NOUN = "(?:flyers?|fliers?|posters?|volantin[oi]|locandin[ae]|affiches?|cartel(?:es)?|folletos?)", MAKE = "(?:make|post|do|create|draw|design|need|want|put|get|fammi|fai|crea|pubblica|posta|disegna|serve|voglio|fais|faites|crée|créez|publie|publiez|poste|postez|veux|voudrais|haz|hazme|publica|sube|quiero|necesito)";
  const ASKS = new RegExp(`(?:^|[^\\p{L}])${MAKE}(?:[^\\p{L}][^?]{0,40}?)?[^\\p{L}]${NOUN}(?!\\p{L})|^\\s*(?:an? |un[ae]? )?${NOUN}\\s+(?:for|of|per|pour|para|de|del|di|du)(?!\\p{L})`, "iu"), ABOUT = /^\s*(?:how|what|where|when|why|who|should|which|do|does|did|is|are|come|cosa|dove|quando|perch[eé]|quanto|comment|quoi|où|quand|pourquoi|combien|faut-il|cómo|qué|dónde|cuándo|por qué|cuánto)(?!\p{L})/iu;
  const asks = text => ASKS.test(text) && !ABOUT.test(text);
  // New Year's Eve has a name of its own. The number they want called, and the town, when the place stays a secret until the day.
  const EVE = /\bn\.?y\.?e\b|new year'?s? eve|new years? (?:flyer|party|show|gig)|capodanno|san silvestro|réveillon|saint-sylvestre|nochevieja|fin de año/i, CALL = /(?:call|text|ring|chiam\p{L}*|appel\p{L}*|llam\p{L}*)\D{0,16}(\+?\d[\d\s().-]{7,18}\d)/iu;
  const STOP = "(?:on|for|this|with|at|call|text|the|to|from|and|doors|tonight|tomorrow|per|il|la|con|alle|chiama|pour|le|avec|appelez|para|el|llama|new|nye|capodanno|\\d)", TOWN = new RegExp(`(?:^|\\s)(?:in|à|en)\\s+(?!${STOP}(?:\\s|$))(\\p{L}[\\p{L}'.-]*(?:\\s+(?!${STOP}(?:\\s|$))\\p{L}[\\p{L}'.-]*){0,2})`, "iu"), MONTH = /^(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|gen|mag|giu|lug|ago|set|ott|dic|janv|fév|avr|mai|juin|juil|août|déc|ene|abr)\p{L}*$|^(?:english|italiano|français|español|advance|town|city|my|our|a|an|town|città|ville|ciudad)$/iu;
  const phoneOf = text => { const found = text.match(CALL)?.[1]?.trim(); if (!found) return ""; const digits = found.replace(/\D/g, ""); return found.startsWith("+") || digits.length !== 10 ? found : `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`; };
  const caps = text => text.split(/\s+/).map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
  function read(text, kit, now = new Date()) {
    const phone = phoneOf(text), rest = phone ? text.replace(CALL, " ") : text, said = kit.readAsk(rest, now); if (!said.date && EVE.test(rest)) said.date = `${now.getFullYear()}-12-31`;
    const town = rest.match(TOWN)?.[1]?.replace(/[.]$/, "") || ""; return { ...said, phone, town: town && !MONTH.test(town) ? caps(town) : "" };
  }
  // The date goes on the calendar before the flyer (owner 28 Dec 2026). What is there already stays as it is; one he put there in this talk (mine) follows what they change.
  const clock = value => { const found = String(value || "").trim().match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i); if (!found || !found[2] && !found[3]) return ""; let hour = Number(found[1]); if (found[3]) { if (hour < 1 || hour > 12) return ""; hour = hour % 12 + (/pm/i.test(found[3]) ? 12 : 0); } return hour < 24 && Number(found[2] || 0) < 60 ? `${String(hour).padStart(2, "0")}:${found[2] || "00"}` : ""; };
  function toCalendar(facts, shows, kit, mine = "") {
    const venue = facts.venue || facts.town, there = shows.find(show => show.key !== mine && show.date === facts.date && kit.plain(show.venue) === kit.plain(venue)); if (there) return { key: there.key };
    const show = { date: facts.date, venue, town: facts.town, address: facts.address || "", doors: clock(facts.doors), ticketUrl: facts.link || "", state: "Confirmed" }; return mine ? { op: "update", id: mine.replace(/^own:/, ""), show } : { op: "add", show };
  }
  if (typeof module === "object" && module.exports) { module.exports = { asks, read, toCalendar }; return; }

  const API = "https://api.danzstak.com", get = async path => { try { const got = await fetch(API + path, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(15000) }); return got.ok ? await got.json() : {}; } catch { return {}; } };
  // desk: { say, offer, ask, put, choose, pageName, done } of the chat he is in (sigmund-server-desk.js).
  function start(desk, { t, el, button, lang }) {
    const kit = window.danzstakFlyer, events = window.danzstakEventArt; let mine = "", gig = "", facts = null, art = null, wants = "", waits = "", shows = [], ready = null, chosen = -1, post = null, sheet = null; const size = events.SIZES.find(row => row[0] === "poster"), today = () => kit.iso(new Date());
    async function pieces() {
      if (ready) return; const [epk, book] = await Promise.all([get("/epk"), get("/booking-pipeline"), ...["anton", "oswald", "serif"].map(key => events.loadFont(key))]), press = epk.kit || {}, https = value => /^https:\/\//.test(value || "") ? value : "", images = (Array.isArray(press.media) ? press.media : []).filter(item => String(item?.contentType || "").startsWith("image/")), of = item => https(item?.url) || https(item?.previewUrl);
      const first = async list => { for (const url of list) { const image = url && await window.danzstakCardTools.picture(url); if (image) return image; } return null; }, [photo, logo] = await Promise.all([first([https(press.heroImage), of(images.find(item => item.featured)), of(images.find(item => item.role === "press-photo"))]), first([https(press.logoImage), of(images.find(item => item.role === "logo"))])]);
      shows = window.danzstakGigCalendar.entries(book).filter(show => show.date >= today() && show.state !== "Played"); art = { photo, logo, colour: kit.COLOURS.orange, focus: 0.4 }; ready = { act: String(press.artistName || book.artist?.name || "").trim() };
    }
    const at = () => new Date(`${facts.date}T12:00:00`), part = options => new Intl.DateTimeFormat(lang, options).format(at());
    const shown = () => ({ ai: kit.MADE?.[lang] || "Made with AI", act: facts.act, others: facts.others ? t("f_with", { names: facts.others }) : "", date: part({ weekday: "long", day: "numeric", month: "long" }), weekday: part({ weekday: "long" }), day: String(at().getDate()), month: part({ month: "long" }), venue: facts.venue || facts.town, address: facts.venue ? facts.address || facts.town : "", details: [facts.phone && t("f_call", { phone: facts.phone }), facts.doors && t("f_doors", { time: facts.doors }), facts.price, facts.age].filter(Boolean).join(" · "), link: facts.link ? t("f_tickets", { link: facts.link.replace(/^https:\/\/(?:www\.)?/, "").replace(/\/$/, "") }) : "" });
    const words = () => { const f = shown(); return [f.act, f.others, f.date, f.venue, f.address, f.details, f.link].filter(Boolean).join(", "); };
    async function ask(text) {
      desk.say(t("f_making")); desk.busy(true); await pieces(); desk.busy(false); wants = text; post = null; chosen = -1; mine = gig = ""; const said = read(text, kit), show = kit.pickShow(shows, { date: said.date, venue: said.venue }, today()), use = show && (said.date || said.venue || !said.town) ? show : null;
      facts = { act: ready.act, others: "", date: said.date || use?.date || "", venue: said.venue || use?.venue || "", town: said.town || "", address: use?.address || use?.town || "", doors: said.doors || (/^\d{2}:\d{2}$/.test(use?.doors || "") ? new Intl.DateTimeFormat(lang === "en" ? navigator.language : lang, { hour: "numeric", minute: "2-digit" }).format(new Date(`2000-01-01T${use.doors}:00`)) : use?.doors || ""), price: said.price, age: said.age, link: use?.ticketUrl || "", phone: said.phone }; next();
    }
    // What is missing, one thing at a time, and never filled in for them.
    function next() { waits = !facts.act ? "act" : !facts.date || facts.date < today() ? "date" : !facts.venue && !facts.town ? "where" : ""; if (waits) { desk.say(t(waits === "date" ? facts.date ? "f_past" : "f_day" : waits === "act" ? "f_act" : "f_where")); desk.offer(["f_drop", drop]); return; } void calendar(three); }
    async function calendar(then) {
      const job = toCalendar(facts, shows, kit, mine); if (job.key) { gig = job.key; return then(); }
      let show = null; desk.busy(true); try { const got = await fetch(`${API}/booking-pipeline`, { method: "POST", credentials: "include", cache: "no-store", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "own_show", ...job }), signal: AbortSignal.timeout(15000) }); if (got.ok) show = (await got.json()).show; } catch { /* said below */ } desk.busy(false);
      if (!show?.id) { desk.say(t("w_fail")); desk.offer(["again", () => calendar(then)], ["f_drop", drop]); return; }
      gig = mine = `own:${show.id}`; shows = [...shows.filter(one => one.key !== mine), { ...show, key: mine }]; desk.say(t("f_cal", { day: part({ weekday: "long", day: "numeric", month: "long" }), place: show.venue })); return then();
    }
    function three() {
      sheet?.remove(); chosen = -1; sheet = el("div", "dk-flyers"); kit.LAYOUTS.forEach((_, index) => { const canvas = kit.draw(el("canvas"), index, shown(), art, size, 0.5), pick = button("", "dk-flyer", () => { if (!desk.isBusy()) void take(index); }); canvas.setAttribute("aria-hidden", "true"); pick.setAttribute("aria-label", `${t("f_one", { n: index + 1 })}: ${words()}`); pick.append(canvas); sheet.append(pick); });
      desk.say(t("f_pick")); desk.put(sheet); desk.offer(["f_drop", drop]);
    }
    async function take(index, change = "") {
      chosen = index; const canvas = kit.draw(el("canvas"), index, shown(), art, size); sheet?.remove(); sheet = el("article", "dk-made"); canvas.setAttribute("role", "img"); canvas.setAttribute("aria-label", `${t("f_one", { n: index + 1 })}: ${words()}`); sheet.append(canvas); desk.put(sheet);
      if (post?.index !== index) { const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", .9)).then(made => made && kit.marked ? kit.marked(made) : made), kept = blob && await desk.ask({ do: "photo", data: await desk.base64(blob) }, t("w_writing")); if (!kept?.file) { desk.offer(["again", () => take(index, change)], ["f_drop", drop]); return; } post = { index, file: kept.file, text: "", plan: "" }; }
      const got = await desk.ask({ do: "flyer", file: post.file, facts: words(), said: wants, ...(change ? { change, text: post.text } : {}) }, change ? t("w_changing") : ""); if (!got?.text) { if (got) desk.say(got.say || t("w_fail")); desk.offer(["again", () => take(index, change)], ["f_drop", drop]); return; }
      Object.assign(post, { text: got.text, plan: got.plan }); show(); desk.say(t("f_ready"));
    }
    function show() { sheet.querySelector("p")?.remove(); sheet.append(el("p", "", post.text)); desk.put(sheet); desk.offer(["w_yes", yes, "is-go"], ["f_others", three], ["f_drop", drop]); }
    // The Yes, then where it goes. Only places he can really post to are offered; with one there is nothing to ask.
    function yes() { if (!desk.places().includes("instagram")) return put("facebook"); desk.say(t("f_places")); desk.offer(["f_both", () => put("both"), "is-go"], ["f_fb", () => put("facebook")], ["f_ig", () => put("instagram")], ["f_drop", drop]); }
    async function put(where) {
      const got = await desk.ask({ do: "put", plan: post.plan, text: post.text, gig, where }, t("w_sending")); if (!got) { desk.offer(["w_yes", yes, "is-go"], ["f_drop", drop]); return; }
      if (got.missed) { const left = got.missed; desk.say(t("f_half", { up: t(left === "instagram" ? "f_fb" : "f_ig"), left: t(left === "instagram" ? "f_ig" : "f_fb") })); if (!got.plan) return over(); post.plan = got.plan; desk.offer(["again", () => put(left), "is-go"], ["f_drop", drop]); return; } if (got.at) { desk.say(t("f_up", { place: t({ facebook: "f_fb", instagram: "f_ig", both: "f_both" }[where]), time: desk.when(got.at) })); over(); return; } if (got.plan) { post.plan = got.plan; desk.say(t("w_fail")); desk.offer(["w_yes", yes, "is-go"], ["f_drop", drop]); return; } desk.say(t("f_unsure")); over();
    }
    const over = () => { facts = null; waits = ""; post = null; sheet = null; desk.done(); }, drop = () => { sheet?.remove(); over(); };
    // Their next words belong to the flyer while there is one: the thing he asked for, a fact that changes, or a wish for the words.
    async function heard(text) {
      if (!facts || asks(text)) return ask(text); const said = read(text, kit);
      if (waits === "act") facts.act = text.slice(0, 80); else if (waits === "date") facts.date = said.date || facts.date; else if (waits === "where") { const place = text.replace(/^\s*(?:it'?s |it is )?(?:at|in|al|alla|a|au|à|chez|en)\s+/i, "").slice(0, 160); if (/^\s*(?:it'?s |it is )?(?:in|à|en)\s/i.test(text)) facts.town = caps(place); else facts.venue = place; }
      if (waits) { if (waits === "date" && !said.date) { desk.say(t("f_day")); desk.offer(["f_drop", drop]); return; } wants = `${wants}. ${text}`.slice(0, 600); return next(); }
      const fresh = Object.fromEntries(["date", "venue", "doors", "price", "age", "phone", "town"].filter(key => said[key] && said[key] !== facts[key]).map(key => [key, said[key]])); if (Object.keys(fresh).length) { Object.assign(facts, fresh); wants = `${wants}. ${text}`.slice(0, 600); post = null; if (chosen >= 0 && facts.date >= today()) return calendar(() => take(chosen)); return next(); }
      if (chosen >= 0 && post?.text) return take(chosen, text); return false;
    }
    return { heard, on: () => Boolean(facts) };
  }
  window.sigmundFlyer = { asks, start };
})();
