"use strict";
// The band's phone opens to a talk with Sigmund and nothing else (docs/tasks/92-sigmund-window.md, "One door"; owner 28 Dec 2026: "Client opens to a chatbot", "not all
// these boxes to fill out"). What they type and the picture they send go to one door on the server (sigmund-turn.mjs), which says what happens next. This page shows it.
// A post goes out only when they press Yes under it.
(() => {
  const { t, el, button, lang, time } = window.sigmundServer, zone = Intl.DateTimeFormat().resolvedOptions().timeZone, KEY = "sigmund_talk", KEEP = 30;
  const when = at => new Intl.DateTimeFormat(lang, { weekday: "long", hour: "numeric", minute: "2-digit" }).format(new Date(at)), day = at => new Intl.DateTimeFormat(lang, { day: "numeric", month: "long" }).format(new Date(at)), place = where => where === "danzstak" ? "DanzStak" : t({ instagram: "f_ig", both: "f_both" }[where] || "f_fb");
  // "Clear the chatbox" (owner's phone, 28 Dec 2026: he said to type "clear this chat", and then that it didn't take): done here, at once. The same ask as in assets/sigmund.js.
  const CLEAR_ASK = new RegExp("^(?:(?:ok|okay|hey|please|sigmund|can|could|you|puoi|peux|tu|puedes|per favore|s il te plait|por favor) )*(?:"
    + "(?:clear|erase|delete|wipe|reset|empty|remove)(?: (?:out|this|the|my|our|all|whole|entire|of))* (?:chats?(?: ?box)?|conversations?)(?: (?:history|log|messages))?"
    + "|(?:cancella|cancellare|elimina|eliminare|svuota|svuotare|pulisci|azzera)(?: (?:questa|la|mia|nostra|tutta))* (?:chat|conversazione)"
    + "|(?:efface|effacer|supprime|supprimer|vide|vider)(?: (?:cette|ce|la|le|ma|mon|notre|toute|tout))* (?:chat|conversation|discussion)"
    + "|(?:borra|borrar|elimina|eliminar|limpia|limpiar|vacia|vaciar)(?: (?:este|esta|el|la|mi|nuestro|nuestra|todo|toda))* (?:chat|conversacion)"
    + ")(?: (?:please|now|sigmund|per favore|ora|s il te plait|maintenant|por favor|ahora))*$");
  const plainAsk = text => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  // work(job) → { status, data }; more(): the page behind More; stop(): the red button; open(): where a Page is connected.
  // send(file, step): a file to the laptop's own Sigmund folder → { id } or { code }.
  function mount({ work, more, stop, open, send }) {
    const root = el("div", "dk dk--chat"), rail = el("div", "dk-rail"), notes = el("div", "dk-notes"), talk = el("section", "dk-talk"), lines = el("div", "dk-lines"), chips = el("div", "dk-chips"), form = el("form", "dk-box"), box = el("input"), files = el("input"), behind = el("section", "dk-behind-more");
    let busy = false, gone = false, page = "", slip = null, shot = null, post = null, press = null, sheet = null, story = null, board = null, theirs = false, card = null, shown = null, waiting = "", talked = [], put = null, ratio = 0, listed = [], given = new Set(), tapped = new Set(), from = "", watching = false, told = null, note = null, orders = new Map(); // told: the message to one person on the table, or the last one that went out. orders: a line with no answer yet, so the same line typed again is the same message.
    // listed: the jobs they gave in one message. given: came into the talk already. tapped: needs their tap, so it waits its turn. from: the one of them that lies on the table.
    // ratio: the shape of the video on the card. put: the post they last said Yes to, so "stop that post" is that one
    const halt = button(t("stop"), "dk-stop", () => stop()), other = button(t("w_more"), "dk-more", () => side(behind.hidden)); rail.append(notes, other, halt);
    lines.setAttribute("role", "log"); lines.setAttribute("aria-live", "polite"); behind.hidden = true;
    const add = button("+", "dk-add", () => files.click()), go = el("button", "dk-go"), icon = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    add.setAttribute("aria-label", t("c_files")); go.type = "submit"; go.setAttribute("aria-label", t("w_send")); icon.setAttribute("viewBox", "0 0 24 24"); icon.setAttribute("aria-hidden", "true"); path.setAttribute("d", "M12 20V4M5 11l7-7 7 7"); icon.append(path); go.append(icon);
    box.type = "text"; box.maxLength = 1500; box.autocomplete = "off"; box.enterKeyHint = "send"; box.placeholder = t("w_tell"); box.setAttribute("aria-label", t("w_tell")); files.type = "file"; files.multiple = true; files.accept = "image/*,video/*,.heic,.pdf,.txt,.csv,.docx,.xlsx,.pptx,.zip"; files.hidden = true;
    form.append(files, add, box, go); talk.append(lines, chips, form, el("p", "dk-ai", t("w_ai"))); root.append(rail, talk, behind);

    const down = () => requestAnimationFrame(() => { lines.scrollTop = lines.scrollHeight; }), keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(talked.slice(-KEEP))); } catch {} };
    function say(text, me = false, kept = true) { if (!text) return; const line = el("p", me ? "is-me" : ""); line.append(...(me ? [text] : tappable(text))); lines.append(line); if (kept) { talked.push({ me, text }); keep(); } while (lines.children.length > 80) lines.firstElementChild.remove(); down(); }
    // An address in what he says can be tapped. Under an answer: the pages it came from, and for a name to protect the USPTO's search and the sheet for the form.
    const out = (word, url, kind) => { const link = el("a", kind, word); Object.assign(link, { href: url, target: "_blank", rel: "noopener noreferrer" }); return link; };
    const tappable = text => String(text).split(/(https:\/\/[^\s]*[^\s.,;:!?)\]"'])/).map(part => /^https:\/\/\S/.test(part) ? out(part, part, "dk-link") : part).filter(Boolean);
    function pages({ links, mark }) {
      const row = el("div", "dk-pages"); if (mark) { const find = out(t("c_mark"), "https://tmsearch.uspto.gov/search/search-information", "dk-chip is-go"); find.addEventListener("click", () => { navigator.clipboard?.writeText(mark).catch(() => {}); }); row.append(find, out(t("c_sheet"), `https://danzstak.com/trademark.html#name=${encodeURIComponent(mark)}`, "dk-chip")); }
      for (const one of Array.isArray(links) ? links : []) { let host = ""; try { const url = new URL(one.url); if (url.protocol !== "https:") continue; host = url.hostname.replace(/^www\./, ""); } catch { continue; } const link = out(one.title || host, one.url, "dk-chip dk-page"); if (one.title) link.append(el("small", "", host)); row.append(link); }
      if (row.children.length) { lines.append(row); down(); }
    }
    // The clubs he found, as rows they tap (sigmund-run.mjs). "Write these" opens The Stage with exactly those, their towns and their days, where they read every email first.
    const WRITE_THESE = /^(?:(?:ok|okay|yes|yeah|go|si|oui|vale) )?(?:write|scrivi|ecris|ecrire|escribe|escribir)(?: (?:to|a|aux?))? (?:these|them|those|questi|loro|ceux la|ceux ci|estos|ellos)$/; let run = null;
    function clubs(found) {
      const all = Array.isArray(found?.clubs) ? found.clubs : [], towns = Array.isArray(found?.towns) ? found.towns : [], days = found?.from ? { from: found.from, to: found.to } : {}, chosen = new Set(), box = el("section", "dk-run"), rows = el("ul"), row = el("div", "dk-pages"), some = all.some(one => one.mail);
      const write = out(t("k_write"), "https://danzstak.com/booking-selections.html", "dk-chip is-go"), paint = () => { write.classList.toggle("is-off", !chosen.size); write.setAttribute("aria-disabled", String(!chosen.size)); write.textContent = chosen.size ? `${t("k_write")} (${chosen.size})` : t("k_write"); write.href = `https://danzstak.com/booking-selections.html#${new URLSearchParams({ run: [...chosen].join(","), ...(towns[0] ? { start: towns[0] } : {}), ...days })}`; };
      write.addEventListener("click", event => { if (!chosen.size) event.preventDefault(); }); paint();
      for (const one of all) {
        const item = el("li"), pick = el("button", "dk-club"), words = el("span"); pick.type = "button"; pick.disabled = !one.mail; pick.setAttribute("aria-pressed", "false"); words.append(el("b", "", one.name), el("small", "", [one.town, one.books, one.mail ? one.checked ? t("k_checked") : "" : t("k_none")].filter(Boolean).join(" · "))); pick.append(el("i"), words);
        pick.addEventListener("click", () => { const on = !chosen.has(one.key); if (on) chosen.add(one.key); else chosen.delete(one.key); pick.setAttribute("aria-pressed", String(on)); paint(); }); item.append(pick); rows.append(item);
      }
      if (some) { box.append(el("p", "", t("k_tap"))); row.append(write); } if (towns.length && (found.from || towns.length > 1)) row.append(out(t("k_plan"), `https://danzstak.com/booking.html#${new URLSearchParams({ plan: towns.join("|"), ...days })}`, "dk-chip"));
      if (all.length) box.append(rows); if (row.children.length) box.append(row); if (some) box.append(el("p", "", t("k_cost"))); if (!box.children.length) return; run = { write, chosen }; lines.append(box); requestAnimationFrame(() => { lines.scrollTop = Math.max(0, (box.previousElementSibling || box).offsetTop - lines.offsetTop - 8); });
    }
    const offer = (...list) => { chips.replaceChildren(...list.map(([word, run, kind = ""]) => button(word, `dk-chip ${kind}`.trim(), () => { if (!busy) run(); }))); down(); };
    function side(on) { behind.hidden = !on; talk.hidden = on; other.textContent = t(on ? "back" : "w_more"); if (on) behind.replaceChildren(more()); else { behind.replaceChildren(); down(); } }
    async function ask(job) {
      const dots = el("p", "dk-dots"); dots.setAttribute("aria-hidden", "true"); dots.append(el("i"), el("i"), el("i")); lines.append(dots); down(); busy = true; root.setAttribute("aria-busy", "true"); let got;
      try { got = await work({ ...job, language: lang, zone }); } catch { got = { status: 0, data: {} }; } busy = false; root.removeAttribute("aria-busy"); dots.remove(); return got;
    }
    const wrong = ({ status, data }) => status === 0 ? t("noNet") : data?.code === "THERE" ? t("w_there") : [429, 503].includes(status) && data?.error ? data.error : t("w_fail");

    // The post as it will look, with Yes under it. Words, day and place change by telling him.
    function draw() {
      shown?.remove(); shown = null; if (!post) return; shown = el("article", "dk-card"); ratio = 0; const home = post.where === "danzstak", head = el("header"), acts = el("div", "dk-acts");
      if (post.clip) { const film = el("video"); Object.assign(film, { controls: true, muted: true, playsInline: true, preload: "metadata", hidden: !post.clip.url }); film.setAttribute("aria-label", post.clip.name); film.addEventListener("loadedmetadata", () => { ratio = film.videoWidth / film.videoHeight || 0; down(); }); film.addEventListener("error", down); if (post.clip.url) film.src = `${post.clip.url}#t=0.5`; /* a frame to look at, not a black box */ shown.append(film); }
      if (post.picture && (post.image || shot)) { const image = el("img"); image.src = post.image || shot.url; image.alt = t("w_photo"); shown.append(image); } head.append(el("b", "", page), el("span", "", `${place(post.where)} · ${home ? t("d_now") : post.at ? when(post.at) : t("c_soon")}`)); shown.append(head, el("p", "", post.text)); if (home) shown.append(el("p", "dk-small", t("d_who"))); if (post.test) shown.append(el("p", "dk-small", t("t_test")));
      if (post.test) acts.append(button(t("t_real"), "dk-btn", () => { if (!busy) { delete post.test; draw(); } })); else if (!post.missing && (!post.clip || post.clip.url)) acts.append(button(t("w_yes"), "dk-btn dk-btn--go", () => { if (!busy) void yes(); })); acts.append(button(t("c_leave"), "dk-btn", () => { if (!busy) { clear(); say(t("c_left")); } })); shown.append(acts); lines.append(shown); down();
    }
    const clear = () => { post = null; shot = null; waiting = ""; draw(); offer(); };
    function show(next) { post = next; draw(); if (!post.missing) return offer(); say(t("c_noig")); offer([t("c_fb"), () => { post = { ...post, where: "facebook", missing: "" }; draw(); offer(); }, "is-go"]); }
    async function yes() {
      const sent = post, had = card; const got = await ask({ do: "put", plan: sent.plan, text: sent.text, at: sent.at, where: sent.where, picture: sent.picture, ...(sent.where === "danzstak" && ratio ? { ratio } : {}), ...(sent.clip ? { clip: sent.clip.id } : {}) }); if (gone) return; const { status, data } = got;
      if (sent.where === "danzstak") { // up at once, or still here to try again; without an answer it is never offered a second time
        if (status === 200 && data.url) { put = { text: sent.text, at: data.at, url: data.url }; card = null; clear(); settled(); say(t("d_up")); return pages({ links: [{ title: t("d_see"), url: data.url }] }); } if (status === 200 && data.plan) { post = { ...sent, plan: data.plan }; say(t("w_fail")); return draw(); } clear(); return say(status === 0 || status >= 500 && !data.code ? t("d_unsure") : wrong(got));
      }
      if (status === 200 && data.at) { const missed = data.missed || ""; if (had?.id) void work({ do: "skip", id: had.id, language: lang, zone }); card = null; if (missed) { say(t("f_half", { up: place(missed === "instagram" ? "facebook" : "instagram"), left: place(missed) })); if (data.plan) { post = { ...sent, plan: data.plan, where: missed }; draw(); return; } } else say(t("f_up", { place: place(sent.where), time: when(data.at) })); put = missed ? null : { text: sent.text, at: data.at }; clear(); settled(); return; }
      if (status === 200 && data.plan) { post = { ...sent, plan: data.plan }; say(t("w_fail")); draw(); return; } // he said no, and the post is still here to try again
      if (status === 400 || status === 409 && data.code === "STOPPED") { say(wrong(got)); return; } clear(); say(t("f_unsure")); // no answer: nothing here can send it twice
    }

    // A press release as it will be printed. Saving puts it on the laptop; The Signal is there only when nothing the press needs is missing, and only their tap publishes it.
    function paper() {
      sheet?.remove(); sheet = null; if (!press) return; sheet = el("article", "dk-card dk-press"); const acts = el("div", "dk-acts"), tap = run => () => { if (!busy) void run(); };
      for (const { kind, text } of press.page) sheet.append(el({ title: "h2", head: "h3" }[kind] || "p", `is-${kind}`, text)); acts.append(button(t("p_save"), "dk-btn", tap(store)));
      if (!press.missing.length) { sheet.append(el("p", "dk-small", t("p_everyone"))); acts.append(button(t("p_signal"), "dk-btn dk-btn--go", tap(publish))); } acts.append(button(t("c_leave"), "dk-btn", () => { if (!busy) { press = null; paper(); say(t("c_left")); } })); sheet.append(acts); lines.append(sheet); down();
    }
    // The sheet for a release (docs/tasks/104-one-release-sheet.md): one question at a time, with what a tap can answer. Then each form's answers, one after the other, to copy: nothing here touches that site.
    const YES_NO = [["r_yes", "yes"], ["r_no", "no"]], ASKS = { title: ["r_title"], where: ["r_where", [["r_vinyl", "vinyl"], ["r_online", "online"], ["r_both", "both"]]], tracks: ["r_tracks"], split: ["r_split", [["r_none", "no"]]], date: ["r_date", [["r_asap", "asap"]]], delivers: ["r_delivers", [], true], move: ["r_move", [["r_moveit", "yes"], ["r_keep", "no"]]], writers: ["r_writers", [], true], me: ["r_me", [], true], shares: ["r_shares", [], true], samewriters: ["r_samewriters", YES_NO],
      performers: ["r_performers", [], true], producers: ["r_producers", [], true], genre: ["r_genre", [], true], label: ["r_label", [["r_nolabel", "none"]]], lyrics: ["r_lyrics", YES_NO], language: ["r_language", [], true], notyours: ["r_notyours", [["r_noneofit", "no"]]], different: ["r_different", [["r_no", "no"]]] };
    const CHECKS = { wav: "r_wav", cover: "r_cover", stores: "r_stores", content: "r_content", sampled: "r_sampled", name: "r_name" };
    function sheeting(now) {
      slip?.remove(); slip = null; if (now.started) say(t("r_start")); if (now.ready) { say(t("r_ready")); return offer(...now.forms.map(one => [one.name, () => void paste(one)])); }
      const [word, taps = [], skip] = ASKS[now.ask] || []; if (!word) return; say(t(now.ask === "shares" && !now.n ? "r_who" : word, { song: now.song, n: now.n }));
      offer(...[...taps.map(([key, value]) => [key, now.ask, value]), ...(skip ? [["r_skip", "skip", "yes"]] : [])].map(([key, field, value]) => [t(key), async () => { offer(); say(t(key), true); const got = await ask({ do: "release-tap", field, value }); if (gone) return; if (got.status !== 200) return say(wrong(got)); sheeting(got.data.sheet); }]));
    }
    async function paste({ id, name }) {
      const all = chips.children.length ? [...chips.children] : []; offer(); say(name, true); const got = await ask({ do: "release-form", form: id }); if (gone) return; if (got.status !== 200) { say(wrong(got)); return void chips.replaceChildren(...all); }
      const { form, rows, open, checks } = got.data.sheet; let at = 0; say(t("r_in")); pages({ links: [{ title: t("r_open", { name: form.name }), url: form.url }] }); if (form.kind === "store" && !form.known) say(t("r_order", { name: form.name }));
      slip?.remove(); slip = el("article", "dk-card dk-slip"); const mine = slip, where = el("header"), body = el("div", "dk-slip-row"), acts = el("div", "dk-acts"); body.setAttribute("aria-live", "polite"); mine.append(where, body, acts); lines.append(mine);
      const next = () => {
        const one = rows[at]; if (one) { where.replaceChildren(el("b", "", form.name), el("span", "", `${one.part} · ${at + 1}/${rows.length}`)); body.replaceChildren(el("p", "dk-small", one.label), ...one.value.split("\n").map(line => el("p", "", line))); return down(); }
        mine.remove(); if (slip === mine) slip = null; say([t("r_done"), ...checks.map(key => CHECKS[key] && `• ${t(CHECKS[key])}`).filter(Boolean), open.length ? `• ${t("r_left", { what: open.join(", ") })}` : ""].filter(Boolean).join("\n")); chips.replaceChildren(...all); down();
      };
      const copy = button(t("r_copy"), "dk-btn dk-btn--go", async () => { const text = rows[at]?.value || ""; try { await navigator.clipboard.writeText(text); } catch { getSelection()?.selectAllChildren(body.lastElementChild); return; } if (slip === mine) { at += 1; next(); } }); acts.append(copy, button(t("r_skip"), "dk-btn", () => { at += 1; next(); })); say(t("r_tap")); lines.append(mine); next();
    }
    // The lines of a video that tells something, before it is made. One tap makes it; telling him changes it.
    // A message to one person (sigmund-tell.mjs). A plain order has gone out when this hears of it; only what still needs a look gets a card.
    const MESSAGES = "https://danzstak.com/messages.html", newId = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`, toMessages = () => pages({ links: [{ title: t("tl_open"), url: MESSAGES }] });
    const PLACE = { danzstak: "DanzStak", email: "Email", instagram: "Instagram", facebook: "Facebook" };
    function letter() {
      note?.remove(); note = null; if (!told || told.out || told.wait) return; note = el("article", "dk-card dk-tell"); const head = el("header"), acts = el("div", "dk-acts"), one = told, order = newId(); head.append(el("b", "", t("tl_to", { name: one.who.name })));
      acts.append(button(t("tl_go"), "dk-btn dk-btn--go", () => { if (!busy) void sending(one.who, one.text, order); }), button(t("w_change"), "dk-btn", () => { if (!busy) box.focus(); })); note.append(head, el("p", "", one.text), acts); lines.append(note); down();
    }
    async function sending(who, text, order) { offer(); const got = await ask({ do: "tell-send", id: who.id, text, order }); if (gone) return; if (got.status === 0 || got.status >= 500) { told = null; letter(); say(t("tl_unsure")); return toMessages(); } if (got.status !== 200) return say(wrong(got)); telling(got.data); }
    function telling(data) {
      if (data.fee) say(t("tl_fee"));
      if (data.sent) { const { id, name, way, text, at } = data.sent; told = { who: { id, name }, text, out: true }; letter(); settled(); return say(`${t(way === "email" ? "tl_mail" : "tl_sent", { name, time: time(at) })}\n${text}`); }
      if (data.ask) { const { who, place, places } = data.ask; told = { who, place, text: "", wait: true }; letter(); say(t(place ? "tl_what" : "tl_ask")); return offer(...places.map(one => [PLACE[one], () => { if (!busy) void heard(PLACE[one]); }])); }
      if (data.draft) { told = data.draft; return letter(); }
      if (data.pick) { told = null; letter(); say(t("tl_which")); const order = newId(); return offer(...data.pick.map(who => [`${who.name} (${who.way === "email" ? "Email" : "DanzStak"})`, () => { say(who.name, true); if (data.go) return void sending(who, data.text, order); offer(); told = { who, text: data.text }; letter(); }])); }
      if (data.came) { const { state, who, at, text, sentAt } = data.came, name = who?.name || data.came.name || ""; letter(); if (state === "yes" && text) return say(`${t("tl_reply", { name, time: time(at) })}\n${text}`); if (state === "yes") { say(t("tl_came", { name, time: time(at) })); return toMessages(); } return say(state === "no" ? t("tl_quiet", { name, time: time(sentAt) }) : state === "none" ? t(name ? "tl_nobody" : "tl_who", { name }) : t("w_fail")); }
      if (data.cant) { say(`${t("tl_cant", { place: PLACE[data.cant] })}\n${data.text}`); return letter(); }
      if (data.say === "many") { say(t("tl_many")); return letter(); } if (data.who === true) return say(t("tl_who")); if (data.none) return say(t("tl_none", { name: data.none }));
      const name = data.who?.name || told?.who.name || ""; if (data.state === "unsure") { told = null; letter(); say(t("tl_unsure")); return toMessages(); } if (data.state === "full") { say(t("tl_full")); return letter(); } told = null; letter(); say(name ? t("tl_fail", { name }) : t("w_fail"));
    }
    // Several jobs in one message (sigmund-jobs.mjs). They run on the server, and each answer comes into the talk when it is ready. No list on the screen (owner, 30 Dec 2026: "Remove that menu of
    // questions"). Answers come at once; what needs their tap comes one at a time, when nothing else lies on the table and they aren't typing.
    const busyJob = one => ["wait", "doing"].includes(one.state), due = one => ["ready", "ask", "stuck"].includes(one.state) && !given.has(one.id), stateOf = id => listed.find(one => one.id === id)?.state, saidIt = text => talked.some(one => one.text === text);
    const laid = () => Boolean(post || press || slip || story || shot || waiting || told && !told.out || chips.children.length), closed = () => from && stateOf(from) !== "ask" && !laid();
    function roll(jobs) { listed = Array.isArray(jobs) ? jobs : []; if (listed.some(one => busyJob(one) || due(one)) || from) void follow(); }
    async function give() {
      for (const one of listed.filter(due)) {
        if (one.state === "stuck") { const text = `${one.line}: ${one.why || t("j_stuck")}`; given.add(one.id); if (!saidIt(text)) say(text); continue; }
        if (tapped.has(one.id) && (from || laid() || box.value)) continue; const got = await work({ do: "job-show", id: one.id, language: lang, zone }).catch(() => null); if (gone || busy) return; if (got?.status === 404) { given.add(one.id); continue; } if (got?.status !== 200) continue;
        const data = got.data.result, plain = one.state === "ready" && data.next === "talk"; if (!plain && (from || laid() || box.value)) { tapped.add(one.id); continue; }
        given.add(one.id); from = plain ? from : one.id; if (!plain) card = null; if (one.state === "ask" && !saidIt(one.line)) say(one.line, true); await landed(data.answer && saidIt(data.answer) ? { ...data, answer: "" } : data, one.line); if (gone) return; if (plain) finished(one.id);
      }
    }
    async function follow() {
      if (watching) return; watching = true;
      for (let turn = 0; !gone; turn += 1) {
        if (closed()) settled(); if (!busy && !document.hidden) await give(); if (gone || !from && !listed.some(one => busyJob(one) || due(one))) break;
        await new Promise(done => setTimeout(done, 1000)); if (gone || document.hidden || turn % 4 !== 3 || !listed.some(busyJob)) continue;
        const got = await work({ do: "jobs", language: lang }).catch(() => null); if (!gone && got?.status === 200) listed = got.data.jobs;
      }
      watching = false;
    }
    // Read, said Yes to, left, or answered: that one is done, and doesn't come back.
    function finished(id) { void work({ do: "job-done", id, language: lang }).then(got => { if (!gone && got?.status === 200) roll(got.data.jobs); }, () => {}); }
    function settled() { if (!from) return; const id = from; from = ""; finished(id); }
    function lay() {
      board?.remove(); board = null; if (!story) return; board = el("article", "dk-card dk-story"); const head = el("header"), list = el("ol"), acts = el("div", "dk-acts"); head.append(el("b", "", t("st_title")), el("span", "", [`${story.seconds} s`, story.song ? story.song.split("/").pop().replace(/\.[a-z0-9]+$/i, "") : ""].filter(Boolean).join(" · ")));
      for (const one of story.scenes) list.append(el("li", "", one.words)); acts.append(button(t("st_make"), "dk-btn dk-btn--go", () => { if (!busy) void film(); }), button(t("c_leave"), "dk-btn", () => { if (!busy) { story = null; lay(); say(t("c_left")); } })); board.append(head, list, el("p", "dk-small", t("st_change")), acts); lines.append(board); down();
    }
    async function film() { const sent = story, got = await ask({ do: "story", story: sent, ...(theirs ? { ours: true } : {}) }); if (gone) return; if (got.status !== 200) return say(wrong(got)); if (got.data.app) return say(t("st_app")); theirs = Boolean(got.data.mine); if (theirs) board?.remove(); else { story = null; lay(); say(sent.scenes.map(one => one.words).join(" / ")); } void filming(got.data); } // while he asks whose song it is, the lines stay his: "another song" and a typed yes still mean them
    async function store() {
      const got = await ask({ do: "press-save", press: press.parts }); if (gone) return; if (got.status !== 200) return say(wrong(got)); if (got.data.app) return say(t("p_app")); say(t("p_saving"), false, false);
      const from = Date.now(); let state = "coming"; while (!gone && state === "coming" && Date.now() - from < 60000) { await new Promise(done => setTimeout(done, 2000)); const seen = await work({ do: "press-state", id: got.data.saving, language: lang }).catch(() => null); if (seen?.status === 200) state = seen.data.state; }
      if (!gone && state !== "gone") say(t(state === "saved" ? "p_saved" : "p_later"));
    }
    async function publish() {
      const sent = press, got = await ask({ do: "press-signal", press: sent.parts }); if (gone) return; if (got.status === 0 || got.status >= 500) { press = null; paper(); return say(t("p_unsure")); } // it may be up: nothing here can put it there twice
      if (!got.data.url) return say(got.data.error || t("w_fail")); press = null; paper(); say(t("p_up")); pages({ links: [{ title: t("p_read"), url: got.data.url }] });
    }

    // The talk goes, on the screen and in this visit, with a post or press release nobody said Yes to. What is planned on their Page stays, and so does a file on its way.
    function wipe() { settled(); slip = null; press = null; card = null; story = null; told = null; from = ""; letter(); clear(); paper(); lay(); talked = []; keep(); lines.replaceChildren(...[...going.values()].map(one => one.node)); say(t("c_today")); }
    async function heard(text, again = false, more = {}) {
      if (CLEAR_ASK.test(plainAsk(text))) return wipe();
      if (run?.chosen.size && run.write.isConnected && WRITE_THESE.test(plainAsk(text))) return void run.write.click();
      const before = talked.slice(-12), job = { do: "turn", said: text, talk: before, ...(shot?.file || post?.file ? { file: shot?.file || post.file } : {}), ...(post ? { post: { text: post.text, at: post.at, where: post.where, ...(post.clip ? { clip: { id: post.clip.id, name: post.clip.name } } : {}) } } : {}), ...(card ? { id: card.id, card: card.topic } : {}), ...(press ? { press: press.parts } : {}), ...(story ? { story } : {}), ...(put && !card ? { sent: put } : {}), ...(told ? { tell: told } : {}), order: orders.get(text) || newId(), ...more };
      if (!again) say(text, true); offer(); orders.set(text, job.order); const got = await ask(job); if (gone) return; if (got.status === 200) orders.delete(text); const { status, data } = got; if (status !== 200) return say(data?.code === "THERE_STILL" ? t("o_still") : wrong(got)); if (from && stateOf(from) === "ask") settled(); return landed(data, text, job);
    }
    // What the server made of a message, on the table: typed just now, or one of a list.
    async function landed(data, text, job = {}) {
      if (data.next === "jobs") { if (data.full) say(t("j_full")); if (!data.jobs?.length) return data.full ? undefined : say(t("j_none")); if (data.started) say(t("j_on", { n: data.jobs.filter(busyJob).length })); else say(data.jobs.map(one => `${one.n}. ${one.line}: ${t(`j_${one.state}`)}`).join("\n")); return roll(data.jobs); }
      if (data.next !== "tell" && told?.wait) told = null; if (data.secret) { talked = talked.filter(line => line.text !== text); keep(); } waiting = !job.file && (data.next === "ask" || data.next === "post") ? text : ""; say(data.answer); if (data.secret) say(t("c_secret")); if (data.worried) return; if (data.late) say(t("c_late")); if (data.atOnce) say(t("d_once")); if (data.lost) return say(t("d_lost"));
      if (data.sheet) return sheeting(data.sheet); if (slip && data.next !== "talk") { slip.remove(); slip = null; }
      if (data.press) { press = { parts: data.press, page: data.page, missing: data.missing || [] }; return paper(); }
      if (data.story) { story = data.story; theirs = false; return lay(); }
      if (data.next === "yes" && told && !told.out && !told.wait && !post && !press && !story) return void note?.querySelector("button").click(); // "yes" is their order, like the tap
      if (data.next === "yes" && story) return void film(); // making it on their own laptop sends nothing out, so a typed yes is enough
      if (data.next === "yes" && !post && press) { paper(); return say(press.missing.length ? "" : t("c_tap")); }
      if (data.next === "yes") { if (!post) return; if (post.missing) return show(post); draw(); return say(t(post.test ? "t_test" : "c_tap")); } // typing yes sends nothing: the button does
      if (data.next === "tell") return telling(data);
      if (data.next === "drop" && told && !told.out && !post) { told = null; return letter(); }
      if (data.next === "connect") { say(t("w_page")); offer([t("w_open"), open, "is-go"]); return; }
      if (data.heavy) return say(t("c_heavy", { name: data.heavy }));
      if (data.bring) return bring(data.bring, text);
      if (data.post) { const had = post?.clip, clip = data.post.clip; if (data.post.image && !(data.post.image = await seenHere(data.post.image))) return gone ? undefined : say(t("w_fail")); if (gone) return; show({ ...data.post, ...(data.test || post?.test && data.next === "change" ? { test: true } : {}), ...(data.post.picture && !shot && post?.image ? { image: post.image, file: post.file } : {}), ...(clip && had?.id === clip.id ? { clip: had } : {}), missing: data.missing || "" }); if (post.clip && !post.clip.url) void watch(post.clip); return; }
      if (data.next === "time" && post) { post = { ...post, ...(data.at ? { at: data.at } : {}), ...(data.where ? { where: data.where } : {}) }; return show({ ...post, missing: data.missing || "" }); }
      if (data.next === "off" && data.there) { say(t("d_there")); return pages({ links: [{ title: t("d_see"), url: data.there }] }); }
      if (data.next === "off") return offPage(data);
      if (data.next === "drop" && story) { story = null; return lay(); }
      if (data.next === "drop") { if (post) clear(); else if (press) { press = null; paper(); } card = null; return; }
      if (data.next === "week") { const cards = (data.cards || []).filter(one => one.who === "sigmund" && !one.past && ["open", "ready"].includes(one.state)); if (!cards.length) return say(data.answer ? "" : t("w_many")); say(cards.map(one => `${when(one.at)}: ${one.topic}`).join("\n")); card = cards[0]; say(t("w_shot", { topic: card.topic })); return; }
      if (data.next === "film" && data.app && data.tale) return say(t("st_app"));
      if (data.next === "film" && data.far) return say(t("st_far"));
      if (data.next === "film") return void filming(data);
      if (data.next === "open") return void opening(data);
      if (data.next === "talk") { pages(data); run = null; if (data.run) clubs(data.run); }
      if (data.next === "talk" && press && !post) paper();
      if (data.next === "talk" && told && !told.out && !post) return letter();
      if (data.next === "talk" && story) return lay();
      if (data.next === "talk" && post) draw(); // the post stays the last thing they see
    }
    // A picture he already put up once, as the page may show it: this page draws no picture from another address.
    const asData = blob => new Promise(done => { const read = new FileReader(); read.onload = () => done(String(read.result)); read.onerror = () => done(""); read.readAsDataURL(blob); });
    const seenHere = url => fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }).then(got => got.ok ? got.blob() : null).then(blob => blob && asData(new Blob([blob], { type: { png: "image/png", webp: "image/webp" }[new URL(url).pathname.split(".").pop()] || "image/jpeg" })), () => "");
    // A planned post comes off their Page. One from this talk is off already; any other they pick here, and only the tap takes it off.
    // One that is up already is shown whole first, and only their tap takes it down.
    function offPage({ off, coming = [], ups = [] }) {
      const down = one => { say(`${t("o_up", { time: day(one.at) })}\n\n${one.text}`); offer([t("o_take"), async () => { offer(); const got = await ask({ do: "off", id: one.id, up: true }); if (gone) return; if (put?.text === one.text) put = null; say(t(got.status === 200 && got.data.down ? "o_down" : "o_stuck")); }, "is-go"], [t("o_leave"), () => { offer(); say(t("o_stays")); }]); };
      if (!off && ups.length === 1 && !coming.length) return down(ups[0]);
      if (off) { put = null; return say(t("o_off")); } if (!coming.length && !ups.length) return say(t("o_none")); say(t("o_which"));
      offer(...coming.map(one => [`${when(one.at)}: ${one.text}`, async () => { offer(); const got = await ask({ do: "off", id: one.id }); if (gone) return; if (put?.at === one.at) put = null; say(t(got.status === 200 && got.data.off ? "o_off" : "o_still")); }]), ...ups.map(one => [`${day(one.at)}: ${one.text.replace(/\s+/g, " ").slice(0, 60)}`, () => { offer(); down(one); }]));
    }
    // A page in the laptop's browser. It says "open" only once the laptop said so; otherwise the address is here to tap.
    async function opening({ opening: id, page }) {
      const { name, url, theirs } = page, here = word => { say(t(word, { name })); pages({ links: [{ title: name, url }] }); if (post) draw(); }; if (!id) return here("c_newapp");
      say(t("c_opening", { name }), false, false); const from = Date.now(); let state = "coming";
      while (!gone && state === "coming" && Date.now() - from < 60000) { await new Promise(done => setTimeout(done, 2000)); const got = await work({ do: "opened", id, language: lang }).catch(() => null); if (got?.status === 200) state = got.data.state; }
      if (gone) return; if (state !== "open") return here("c_shut"); say(t("c_open", { name })); if (theirs) say(t("c_yours")); if (post) draw();
    }
    // A video made or changed on the laptop. The new one is shown here before anything can be posted; on a post that had a video it takes the old one's place.
    async function filming({ making: id, long, app, music, nosong, mine, wish, song, start, strong }) {
      if (nosong || app && music) { say(t(nosong ? "s_none" : "s_app")); return post && draw(); }
      // His pick. The first time he asks if it is theirs; after that he knows.
      if (mine) { if (post) draw(); say(t("s_ours", { song: mine })); return offer([t("s_mine"), async () => { offer(); say(t("s_mine"), true); const got = await ask({ do: "song", film: wish }); if (gone) return; if (got.status !== 200) return say(wrong(got)); if (wish?.scenes) { story = null; lay(); } void filming(got.data); }, "is-go"], [t("s_other"), () => void heard(t("s_other"))]); }
      if (long) { say(t("v_long")); if (post) draw(); return offer(...[15, 30, 60].map(n => [t("v_secs", { n }), () => { offer(); void heard(t("v_secs", { n }), false, wish?.said ? { long: { ...wish, seconds: n } } : {}); }])); } if (app) { say(t("v_app")); return post && draw(); }
      const had = post?.clip || null, back = word => { if (had && post?.clip?.id === had.id) { post = { ...post, clip: had }; } say(t(word)); if (post) draw(); }; if (had) { post = { ...post, clip: { ...had, url: "" } }; draw(); } say(t("v_making"), false, false);
      const from = Date.now(); let got = { state: "coming" }; while (!gone && got.state === "coming" && Date.now() - from < 1800000) { await new Promise(done => setTimeout(done, 3000)); const seen = await work({ do: "film-state", id, language: lang }).catch(() => null); if (seen?.status === 200) got = seen.data; }
      if (gone) return; if (got.state !== "made") return back(got.state === "coming" ? "v_later" : got.why === "SHORT" ? "v_short" : got.why === "SONG" ? "s_bad" : "v_cant"); if (!got.clip) { say(t("v_made", { name: got.name })); return back("v_big"); }
      const url = await come({ id: got.clip, name: got.name }); if (gone) return; say(t("v_made", { name: got.name })); if (song && start) say(t(strong ? "st_part" : "s_part", { song })); if (!url) return had && post && back("v_later"); const clip = { id: got.clip, name: got.name, url };
      if (had && post?.clip?.id === had.id) { post = { ...post, clip }; return draw(); }
      const card = el("article", "dk-card"), film = el("video"); Object.assign(film, { controls: true, muted: true, playsInline: true, preload: "metadata", src: `${url}#t=0.5` }); film.setAttribute("aria-label", got.name); film.addEventListener("loadedmetadata", down); card.append(film); lines.append(card); down(); if (post) return draw(); offer([t("v_post"), () => void heard(t("v_say", { name: got.name })), "is-go"]);
    }
    // One from the laptop's Sigmund folder. The laptop sends it at its next call; until it is here there is no Yes to press.
    async function come({ id, name }) {
      say(t("c_get", { name }), false, false); const from = Date.now(); let told = false;
      while (!gone && Date.now() - from < 900000) { const got = await work({ do: "clip", id, language: lang }).catch(() => null), state = got?.status === 200 ? got.data.state : ""; if (state === "here") return got.data.url; if (state === "gone") break; if (!told && Date.now() - from > 45000) { told = true; say(t("c_away", { name }), false, false); } await new Promise(done => setTimeout(done, 3000)); }
      if (!gone) say(t("c_none", { name })); return "";
    }
    async function watch(clip) { const url = await come(clip); if (gone || post?.clip?.id !== clip.id) return; if (!url) return clear(); post = { ...post, clip: { ...post.clip, url } }; draw(); }
    async function bring(one, text) {
      const url = await come(one); if (gone || !url) return; const blob = await fetch(url, { credentials: "omit", referrerPolicy: "no-referrer" }).then(got => got.ok ? got.blob() : null, () => null), kind = { png: "image/png", webp: "image/webp", gif: "image/gif", heic: "image/heic" }[one.name.split(".").pop().toLowerCase()] || "image/jpeg";
      if (!blob) return say(t("c_none", { name: one.name })); waiting = text; await picture(new File([blob], one.name, { type: kind }));
    }
    // A picture goes as it is: a flyer is never straightened or cut. With no words yet he asks what it is for.
    async function picture(file) {
      while (busy && !gone) await new Promise(done => setTimeout(done, 200)); if (gone || !file) return; const seen = /^image\//.test(file.type) ? await window.danzstakPhotoFix.look(file) : null; if (!seen) return say(t("w_cant")); const { canvas } = seen.paint({ fix: false, whole: true }), blob = await window.danzstakPhotoFix.file(canvas); seen.close(); if (!blob) return say(t("w_cant"));
      const url = await asData(blob), line = el("p", "is-me is-pic"), image = el("img"); image.src = url; image.alt = t("w_photo"); line.append(image); lines.append(line); down();
      const got = await ask({ do: "photo", data: url.split(",")[1] || "" }); if (gone) return; if (got.status !== 200 || !got.data.file) return say(wrong(got)); shot = { file: got.data.file, url }; if (post) { post = null; draw(); }
      const words = box.value.trim(), before = waiting; if (words) { box.value = ""; return heard(words); } if (before) return heard(before, true); // they said what it is for before they sent it
      say(t("c_pic"));
    }
    form.addEventListener("submit", event => { event.preventDefault(); const text = box.value.trim(); if (busy || !text) return; if (!behind.hidden) side(false); box.value = ""; void heard(text); });
    // Anything they send goes to the laptop's Sigmund folder, one after the other, while the talk goes on. One picture is also the one they are talking about.
    let line = Promise.resolve(), going = new Map(); const near = () => lines.scrollHeight - lines.scrollTop - lines.clientHeight < 120, set = (node, text) => { const at = near(); node.textContent = text; if (at) down(); };
    async function pass(file) {
      const name = file.name, node = el("p", "is-file"); node.dir = "auto"; lines.append(node); set(node, t("c_up", { name, n: 0 }));
      const got = await send(file, n => set(node, t("c_up", { name, n: Math.floor(n * 100) }))).catch(() => ({ code: "" })); if (got.id) { set(node, t("c_wait", { name })); going.set(got.id, { node, name }); return; }
      set(node, t({ MUSIC: "c_music", KIND: "c_kind", BIG: "c_big", APP: "c_app", MANY: "c_many" }[got.code] || "c_lost", { name }));
    }
    files.addEventListener("change", () => { const all = [...files.files]; files.value = ""; if (!behind.hidden) side(false); if (all.length === 1 && /^image\//.test(all[0].type)) void picture(all[0]); for (const file of all) line = line.then(() => gone ? null : pass(file)); });

    // Opening: what was said in this visit is still there. A post he had planned is put on the table once, so "that's not mine" has something to land on.
    (async () => {
      let had = []; try { had = JSON.parse(sessionStorage.getItem(KEY) || "[]"); } catch {} if (Array.isArray(had)) for (const one of had.slice(-KEEP)) if (typeof one?.text === "string") say(one.text, one.me === true); if (!talked.length) say(t("c_today"));
      const jobs = await work({ do: "jobs", language: lang }).catch(() => null); if (gone) return; if (jobs?.status === 200 && jobs.data.jobs?.some(one => !["off", "done"].includes(one.state))) roll(jobs.data.jobs);
      const state = await work({ do: "page", language: lang }).catch(() => null); if (gone || state?.status !== 200 || !state.data.page) return; page = state.data.page.name; if (state.data.page.check) return;
      const week = await work({ do: "show", language: lang }).catch(() => null), next = week?.status === 200 && (week.data.cards || []).find(one => one.who === "sigmund" && !one.past && ["open", "ready"].includes(one.state)); if (gone || !next || post || card) return;
      card = next; const line = t("c_had", { topic: next.topic, time: when(next.at) }); if (!talked.some(one => one.text === line)) say(line);
    })();
    return { root, tell: ({ note, files: waits = [] }) => { notes.replaceChildren(note); for (const [id, { node, name }] of going) if (!waits.some(one => one.id === id)) { going.delete(id); set(node, t("c_there", { name })); } }, again: () => { if (!behind.hidden) behind.replaceChildren(more()); }, away: () => { gone = true; }, idle: () => !busy && !post && !press && !slip && !story && !(told && !told.out) && !shot && !box.value && !going.size && !chips.children.length };
  }
  window.sigmundChat = { mount };
})();
