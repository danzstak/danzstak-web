"use strict";
// Sigmund at work in his window (docs/tasks/92-sigmund-window.md; owner 28 Dec 2026: "Build this window"): the week on the left, the post he is making in the middle, the
// talk on the right. The talk drives it: a photo, one question, the words on the photo, one Yes. Everything here comes from DanzStak or from the band; nothing is made up.
(() => {
  const { t, el, button, lang } = window.sigmundServer, zone = Intl.DateTimeFormat().resolvedOptions().timeZone, NAMES = { straight: "w_straight", cut: "w_cut", lighter: "w_lighter", clearer: "w_clearer", colour: "w_colour" };
  const SAID = [[/10 minutes to 30 days/, "w_late"], [/didn't answer, so I don't know/, "w_unsure"], [/^How many a week/, "w_many"], [/isn't scheduled any more|has changed/, "w_moved"], [/That didn't go through|didn't take that post|didn't answer/, "w_fail"], [/^(Unknown|Check|Make a plan|That photo|Forbidden|Authentication)/, "w_fail"]];
  const when = at => new Intl.DateTimeFormat(lang, { weekday: "long", hour: "numeric", minute: "2-digit" }).format(new Date(at)), short = at => new Intl.DateTimeFormat(lang, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(new Date(at)), local = at => { const day = new Date(at); return new Date(day - day.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

  // "Can you make it shorter?" is a change, "When do clubs answer?" is a question: he works it out. Only a word or two with a question mark ("shorter?") makes him ask.
  const WISH = /\b(?:can|could|would|will) (?:you|we) (?:please )?(?:make|change|take|cut|drop|remove|add|put|write|rewrite|shorten|swap|fix|use|say)\b|\b(?:puoi|potresti|riesci a) (?:far|cambi|togli|taglia|aggiung|mett|scriv|riscriv|accorci|usa)|\b(?:peux-tu|tu peux|pouvez-vous|vous pouvez|pourriez-vous) (?:la |le |l')?(?:faire|rendre|chang|enlev|retir|coup|ajout|mett|écri|réécri|raccourci|utilis)|(?:^|[\s¿])(?:puedes|podrías|puede) (?:hacer|cambi|quit|sac|cort|añad|pon|escrib|reescrib|acort|usa)/i;
  // He is somebody to talk to (owner 28 Dec 2026: "make it work like a chat bot"). Only an answer to his question about the week counts as a number; a hello or a thanks never touches a post.
  const NUMBER = /\d|\b(?:one|two|three|four|five|six|seven|uno|una|due|tre|quattro|cinque|sei|sette|une?|deux|trois|quatre|cinq|six|sept|dos|tres|cuatro|cinco|seis|siete)\b/i, WEEK = /post|week|day|settiman|giorn|semaine|jour|semana|d[ií]a|facebook|instagram/i, count = text => NUMBER.test(text) && (text.split(/\s+/).length < 4 || WEEK.test(text));
  // "tell mary we're late": an order for one person, the same rule as the server's (sigmund-tell.mjs). plainly: small letters, no accents, single spaces.
  const ORDERS = /^(?:(?:hey|ok|okay|please|sigmund|go|can you|could you|now|per favore|s il te plait|por favor) )*(?:tell (?!me\b|us\b|a\b|the (?:story|world|fans)\b)\S|let \S.* know\b|get (?:a ?hold|hold) of\b|(?:dm|message|msg|ping|hit up) (?!me\b|us\b|in a bottle\b)\S|(?:give|send|shoot|drop) (?!me\b|us\b).*\b(?:dm|message|text)\b|(?:di|dillo) a \S|digli\b|dille\b|avvisa \S|dis a \S|dis lui\b|previens \S|dile\b|avisa a \S)/, plainly = text => text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}@]+/gu, " ").trim();
  const HELLO = /^\s*(?:yo|hey|hi|hello|sup|wzup|thanks?|thank you|cool|nice|ok(?:ay)?|ciao|ehi|salve|grazie|bello|salut|bonjour|coucou|merci|super|hola|buenas|gracias|vale|genial)\b[^.?]{0,30}[.!?]*\s*$/i;
  // work(job) → { status, data }; more(): what sits behind More; stop(): the red button.
  // phone: the page on DanzStak itself, with its own face, a line to type in without "drop", and what is opened brought into view.
  function mount({ work, open, stop, more, done = null, phone = false, face: photoOfHim = "sigmund.png" }) {
    const root = el("div", "dk"), rail = el("aside", "dk-rail"), stage = el("section", "dk-stage"), talk = el("section", "dk-talk"), rows = el("div", "dk-week"), notes = el("div", "dk-notes"), lines = el("div", "dk-lines"), chips = el("div", "dk-chips"), form = el("form", "dk-box"), box = el("input"), files = el("input"), name = el("small");
    const pictures = new Map(), drafts = new Map(), wanted = new Set(); let week = null, page = null, trouble = "", at = "", busy = false, showing = false, plan = "", pending = null, gone = false, first = true, home = Boolean(done), letter = false, board = null, boarded = "";
    const small = phone ? matchMedia("(max-width: 899px)") : null, chatty = () => Boolean(small?.matches); let shown = "";
    // On a phone it is one chat: the post sits in it where he brought it up, and the week is behind More.
    function place() { const inside = chatty(); if (!inside) { if (stage.parentNode !== root) { talk.before(stage); rail.insertBefore(rows, other); } shown = ""; return; } const one = card(), mine = one && drafts.get(one.id), key = JSON.stringify([trouble, at, showing, one?.state, one?.text, one?.past, Boolean(mine?.shot)]); if (stage.parentNode !== lines || key !== shown) { lines.append(stage); shown = key; } if (!rows.isConnected) rail.append(rows); requestAnimationFrame(end); }
    const end = () => { if (showing) stage.scrollIntoView({ block: "start" }); else lines.scrollTop = lines.scrollHeight; };
    const draft = id => { if (!drafts.has(id)) drafts.set(id, {}); return drafts.get(id); }, cards = () => week?.cards || [], card = () => cards().find(one => one.id === at) || null, his = one => one.who === "sigmund", waiting = one => ["open", "ready"].includes(one.state) && (!one.past || one.state === "ready");

    // The talk. What was said stays while the window is open.
    function say(text, mine = false) { if (!text) return; const line = el("p", mine ? "is-me" : "", text); lines.append(line); while (lines.children.length > 60) { const old = [...lines.children].find(node => node !== stage); old.remove(); } lines.scrollTop = lines.scrollHeight; }
    const offer = (...list) => chips.replaceChildren(...list.filter(Boolean).map(([word, run, kind = ""]) => { const node = button(t(word) || word, `dk-chip ${kind}`.trim(), () => { if (busy) return; run(); }); return node; }));
    const wrong = ({ status, data }) => { const said = String(data?.error || ""), known = SAID.find(([like]) => like.test(said)); return known ? t(known[1]) : said && status !== 0 ? said : t(status === 0 ? "noNet" : "w_fail"); };

    async function ask(job, line) {
      if (busy) return null; busy = true; root.setAttribute("aria-busy", "true"); box.disabled = true; if (line) say(line); offer(); let got; try { got = await work({ ...job, language: lang, zone }); } catch { got = { status: 0, data: {} }; }
      busy = false; root.removeAttribute("aria-busy"); box.disabled = false; if (gone) return null; if (got.status === 200) { if (Array.isArray(got.data.cards)) week = got.data; return got.data; }
      if (got.data.reconnect || got.data.check) { trouble = got.data.check ? "right" : "page"; if (got.data.check) page = { ...page, check: got.data.check }; draw(); return null; }
      say(wrong(got)); if (got.status === 409 && !job.quiet) await look(); else draw(); return null;
    }
    // Reads the Page and the week. On a quiet look nothing on the stage moves unless something changed at DanzStak.
    async function look(quiet = false) {
      if (done) void work({ do: "board", language: lang }).then(({ status, data }) => { if (gone || status !== 200) return; board = data; if (home && !showing) draw(); }, () => {});
      const before = JSON.stringify([page, week, trouble]); let got, seen;
      try { got = await work({ do: "page", language: lang }); if (got.status === 200) { page = got.data.page; if (page && !page.check) seen = await work({ do: "show", language: lang }); } } catch { got = { status: 0, data: {} }; }
      if (gone || quiet && busy) return; const lost = one => one.status === 0 ? "net" : "busy"; trouble = got.status !== 200 ? lost(got) : !page ? "page" : page.check ? "right" : seen.status === 200 ? "" : seen.data.reconnect ? "page" : seen.status === 409 ? "else" : lost(seen); if (!trouble) week = seen.data;
      if (quiet && before === JSON.stringify([page, week, trouble])) return; if (!card()) at = ""; draw(); if (first && !trouble) { first = false; begin(home); }
    }

    // What he says when he opens: the one next thing, nothing else.
    function begin(stay = false) {
      if (!week.plan) { plan = "many"; say(t("w_many")); return; } const next = cards().find(one => his(one) && waiting(one)) || cards().find(waiting); if (!next) { say(t("w_over")); offer(["w_plan", planNext]); draw(); return; }
      pick(next.id, stay);
    }
    const planNext = async () => { if (await ask({ do: "next" }, t("w_planning"))) begin(); };
    function pick(id, stay = false) { if (busy) return; const back = showing; if (!stay) home = false; at = id; showing = false; pending = null; if (back) other.textContent = t("w_more"); draw(); prompt(true); }
    // The one question that belongs to the card on the stage.
    function prompt(fresh) {
      const one = card(); offer(); if (!one || busy) return; const mine = draft(one.id);
      if (!his(one)) { if (fresh && one.state === "open") say(t("w_yours", { topic: one.topic })); return; } if (one.state === "ready" && !mine.shot) { if (fresh) say(t("w_wrote")); return; } if (one.state !== "open" && !mine.shot || one.past) return;
      if (mine.shot || mine.words || one.photo) { if (fresh || mine.asked !== true) { mine.asked = true; say(one.ask || t("w_what")); } offer(mine.words ? null : ["w_nothing", () => write("")]); return; }
      if (fresh) say([t("w_shot", { topic: one.topic }), one.shot ? t("w_show", { shot: one.shot }) : ""].filter(Boolean).join(" ")); offer(["w_choose", () => files.click(), "is-go"], ["w_words", wordsOnly]);
    }
    function wordsOnly() { home = false; const one = card(), mine = draft(one.id); say(t("w_words"), true); mine.words = true; if (mine.facts) return write(mine.facts); prompt(); draw(); }

    // A photo: put right here first, then shown. It only leaves the laptop when he writes on it.
    async function photo(file) {
      if (busy || !file) return; home = false; const one = card(); if (!one || !his(one) || one.state === "up" || one.state === "made" || one.past) { say(t("w_moved")); return; }
      const seen = /^image\//.test(file.type) ? await window.danzstakPhotoFix.look(file) : null; if (!seen) { say(t("w_cant")); return; } const mine = draft(one.id); mine.shot?.look.close(); mine.shot = { look: seen, plain: false, ...seen.paint() }; mine.words = false; picture(mine.shot.canvas);
      if (seen.dark || seen.blurry) { say(t(seen.dark ? "w_dark" : "w_blurry")); draw(); offer(["w_other", () => files.click(), "is-go"], ["w_anyway", () => { ready(one, mine); }]); return; } ready(one, mine);
    }
    function ready(one, mine) { say(t("w_got")); draw(); const facts = mine.facts || (one.state === "ready" ? one.facts : ""); if (facts) void write(facts); else { mine.asked = false; prompt(); } }
    function picture(canvas) { const line = el("p", "is-me is-pic"), small = el("canvas"), scale = 180 / canvas.width; small.width = 180; small.height = Math.round(canvas.height * scale); small.getContext("2d").drawImage(canvas, 0, 0, small.width, small.height); small.setAttribute("role", "img"); small.setAttribute("aria-label", t("w_photo")); line.append(small); lines.append(line); lines.scrollTop = lines.scrollHeight; }
    const base64 = async blob => { const read = new FileReader(); return new Promise(done => { read.onload = () => done(String(read.result).split(",")[1] || ""); read.onerror = () => done(""); read.readAsDataURL(blob); }); };

    async function write(facts, change = "") {
      home = false;
      const one = card(), mine = draft(one.id), shot = mine.shot; mine.facts = facts; let file = "", said = t(change ? "w_changing" : "w_writing");
      if (shot) { if (!mine.file) { const blob = await window.danzstakPhotoFix.file(shot.canvas), data = blob && await base64(blob), kept = data && await ask({ do: "photo", data }, said); if (!kept?.file) { if (!data) say(t("w_fail")); again(); return; } mine.file = kept.file; said = ""; } file = mine.file; }
      const keep = !file && one.photo && !mine.words, got = await ask({ do: "write", id: one.id, facts, ...(file ? { file } : keep ? { keep } : { wordsOnly: true }), ...(change ? { change } : {}) }, said); if (!got) { again(); return; }
      if (got.stuck) { say(got.stuck.say || t("w_stuck")); draw(); offer(); return; } if (shot) pictures.set(one.id, shot.canvas.toDataURL("image/jpeg", .85)); else if (!keep) pictures.delete(one.id); shot?.look.close(); drafts.delete(one.id); draw(); say(t("w_wrote"));
    }
    const again = () => { const one = card(), mine = one && draft(one.id); if (one && his(one) && (mine.shot || mine.words)) offer(["again", () => write(mine.facts || "")]); };
    async function yes(one) {
      const mine = draft(one.id), day = new Date(mine.at || one.at), text = mine.text ?? one.text; if (Number.isNaN(day.getTime())) return; const got = await ask({ do: "yes", id: one.id, text, at: day.toISOString() }, t("w_sending")); if (!got) return;
      const now = card(); if (now?.state !== "up") { say(t("w_fail")); draw(); return; } drafts.delete(one.id); say(t("w_up", { time: when(now.at) })); const next = cards().find(other => his(other) && waiting(other)); draw(); if (next) offer(["next", () => pick(next.id), "is-go"]); else { say(t("w_over")); offer(["w_plan", planNext]); }
    }
    const simple = async (job, line) => { const got = await ask(job); if (!got) return; if (line) say(line); drafts.delete(job.id); if (!card()) { at = ""; draw(); begin(); return; } draw(); prompt(); };

    // What they typed, by what he just asked.
    async function heard(text) {
      if (busy || !text) return; if (showing) { showing = false; other.textContent = t("w_more"); draw(); } const one = card(), mine = one && draft(one.id); say(text, true);
      // A flyer asked for, or one being made (sigmund-server-flyer.js): on the phone, where they are signed in to DanzStak.
      if (flyer?.on() || flyer && window.sigmundFlyer.asks(text)) { pending = null; offer(); if (await flyer.heard(text) !== false) return; return question(text); }
      if (pending) { offer(); pending = null; } if (trouble || letter || ORDERS.test(plainly(text))) return question(text); // a message to somebody never becomes words of the post
      if (!week?.plan) { if (!count(text)) return question(text); plan = text; say(t("w_who")); offer(["w_me", () => start("sigmund"), "is-go"], ["w_us", () => start("band")], ["w_each", () => start("each")]); return; }
      if (one && his(one) && one.state === "ready" && !mine.shot) { if (HELLO.test(text)) return question(text); if (!/\?\s*$/.test(text) || WISH.test(text)) return write(one.facts || "", text); if (text.split(/\s+/).length > 3) return question(text); pending = text; say(t("w_ask")); offer(["w_achange", () => { pending = null; void write(one.facts || "", text); }], ["w_aask", () => { pending = null; offer(); void question(text); }]); return; }
      if (/\?\s*$/.test(text) || !one || !his(one) || one.state !== "open" || one.past) return question(text); if ((mine.shot || mine.words || one.photo) && !HELLO.test(text)) { mine.facts = text; return write(text); }
      await question(text); if (!busy && card() === one && text.split(/\s+/).length > 3) offer(["w_choose", () => files.click(), "is-go"], ["w_use", () => { mine.words = true; void write(text); }], ["w_words", wordsOnly]);
    }
    const flyer = !phone ? null : window.sigmundFlyer?.start({ say, offer, ask, base64, when, put: node => { lines.append(node); requestAnimationFrame(() => { if (!gone) node.scrollIntoView({ block: "nearest" }); }); }, busy: on => { busy = on; root.toggleAttribute("aria-busy", on); box.disabled = on; }, isBusy: () => busy, pageName: () => page?.name || "Facebook", places: () => ["facebook", ...(page?.instagram ? ["instagram"] : [])], done: () => { offer(); prompt(); } }, { t, el, button, lang });
    async function tapped(one) { say(one.label, true); letter = false; const got = await ask({ do: "tell-send", id: one.id, text: one.text, zone, language: lang }, ""); if (got && !gone) { say(got.answer || t("w_fail")); prompt(); } }
    async function question(text) { const kept = [...chips.children], dots = el("p", "dk-dots"); busy = true; root.setAttribute("aria-busy", "true"); dots.setAttribute("aria-hidden", "true"); dots.append(el("i"), el("i"), el("i")); lines.append(dots); lines.scrollTop = lines.scrollHeight; let got; try { got = await work({ do: "say", question: text, language: lang, zone }); } catch { got = { status: 0, data: {} }; } busy = false; root.removeAttribute("aria-busy"); dots.remove(); if (gone) return; const sent = got.status === 200 ? got.data.tell : null; letter = Boolean(sent?.wait); say(got.status === 200 ? got.data.answer || t("w_fail") : got.data.code === "THERE" ? t("w_there") : wrong(got)); if (sent && (sent.go.length || sent.places?.length)) return offer(...sent.go.map(one => [one.label, () => tapped(one)]), ...(sent.places || []).map(place => [place, () => { say(place, true); void question(place); }])); if (kept.length) chips.replaceChildren(...kept); else prompt(); }
    async function start(who) { const said = plan; say(t({ sigmund: "w_me", band: "w_us", each: "w_each" }[who]), true); if (!await ask({ do: "set", said, who, point: "" }, t("w_planning"))) return; const next = cards().find(one => his(one) && waiting(one)); if (next) say(t("w_planned", { topic: next.topic })); begin(); }

    // The kept photos of the week, one at a time, for the pictures on the left and the big one in the middle.
    async function fetchPictures() { for (const one of [card(), ...cards()]) { if (!one?.photo || pictures.has(one.id) || wanted.has(one.id)) continue; wanted.add(one.id); let got; try { got = await work({ do: "picture", id: one.id, language: lang }); } catch { got = {}; } if (gone) return; if (/^data:image\/(?:jpeg|png|webp);base64,/.test(got.data?.photo || "")) { pictures.set(one.id, got.data.photo); draw(); return; } } }
    const image = (source, alt) => { const node = el("img"); node.src = source; node.alt = alt; return node; };
    const state = one => t(one.state === "up" ? "w_inn" : one.state === "made" ? "w_inn" : one.past ? "w_gone" : !his(one) ? "w_mine" : one.state === "ready" ? "w_ready" : "w_needs");

    function drawWeek() {
      const focus = rows.contains(document.activeElement) ? document.activeElement.dataset.id : ""; rows.replaceChildren(...cards().map(one => {
        const row = button("", "dk-day", () => { drafts.get(one.id) || draft(one.id); pick(one.id); }), slot = el("span", "dk-slot"), text = el("span"), shot = drafts.get(one.id)?.shot; row.dataset.id = one.id; row.setAttribute("aria-pressed", String(one.id === at && !showing && !home));
        if (shot) { const small = el("canvas"), side = Math.min(shot.canvas.width, shot.canvas.height); small.width = small.height = 96; small.getContext("2d").drawImage(shot.canvas, (shot.canvas.width - side) / 2, (shot.canvas.height - side) / 2, side, side, 0, 0, 96, 96); slot.append(small); } else if (pictures.has(one.id)) slot.append(image(pictures.get(one.id), "")); else { slot.classList.add("is-empty"); slot.textContent = one.state === "open" && his(one) ? "+" : ""; }
        text.append(el("b", "", one.topic), el("small", "", `${short(one.at)} · ${state(one)}`)); row.append(slot, text); return row;
      })); if (!cards().length) rows.append(el("p", "dk-none", t("w_none"))); if (focus) rows.querySelector(`[data-id="${CSS.escape(focus)}"]`)?.focus();
    }
    const empty = (title, line, ...rest) => { const inside = el("div", "dk-empty"); inside.append(el("h1", "", title), ...(line ? [el("p", "", line)] : []), ...rest); stage.replaceChildren(inside); }, big = (word, run) => button(t(word), "dk-btn dk-btn--go", () => { if (!busy) run(); }), plain = (word, run) => button(t(word), "dk-btn", () => { if (!busy) run(); });
    function dropHere(one) { const inside = el("div", "dk-drop"); inside.append(el("small", "", when(one.at)), el("h1", "", one.topic), ...(one.shot ? [el("p", "", one.shot)] : []), big("w_choose", () => files.click()), el("p", "dk-hint", t("w_drop")), plain("w_skip", () => simple({ do: "skip", id: one.id }))); stage.replaceChildren(inside); }
    function onPhoto(source, label, tag, ...rest) { const frame = el("div", "dk-photo"), behind = source.cloneNode(); if (source.tagName === "CANVAS") behind.getContext("2d").drawImage(source, 0, 0); behind.className = "dk-behind"; behind.setAttribute("aria-hidden", "true"); if (behind.tagName === "IMG") behind.alt = ""; source.className = "dk-front"; if (source.tagName === "CANVAS") { source.setAttribute("role", "img"); source.setAttribute("aria-label", label); } frame.append(behind, source, ...(tag ? [tag] : [])); stage.replaceChildren(frame, ...rest); }
    function post(one) {
      const mine = draft(one.id), sheet = el("article", "dk-post"), top = el("header"), acts = el("div", "dk-acts"), text = mine.text ?? one.text, at = mine.at || one.at; top.append(el("b", "", page?.name || ""), el("span", "", t("w_at", { time: when(at) }))); sheet.append(top);
      if (one.state === "ready" && mine.edit) {
        const words = el("textarea"), day = el("input"), name = el("label", "", t("w_when")); words.value = text; words.maxLength = 2000; words.rows = 5; words.setAttribute("aria-label", t("w_text")); words.addEventListener("input", () => { mine.text = words.value; }); day.type = "datetime-local"; day.value = local(at); day.addEventListener("input", () => { const next = new Date(day.value); if (!Number.isNaN(next.getTime())) mine.at = next.toISOString(); }); name.append(day);
        acts.append(big("w_done", () => { mine.edit = false; draw(); })); sheet.append(words, name, acts);
      } else {
        sheet.append(el("p", "", text));
        if (one.state === "ready") acts.append(big("w_yes", () => yes(one)), plain("w_change", () => { mine.edit = true; draw(); stage.querySelector("textarea").focus(); })); else { acts.append(el("span", "dk-in", t(one.past ? "w_inn" : "w_waits")), ...(one.past ? [] : [plain("w_back", () => simple({ do: "back", id: one.id }, t("w_backed")))])); } sheet.append(acts);
      } return sheet;
    }
    // What the window opens on: what needs the band, what he is making, what goes up, the next shows, and what is done.
    const day = date => new Intl.DateTimeFormat(lang, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)), dated = at => new Intl.DateTimeFormat(lang, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at));
    function dashboard() {
      const part = (word, ...inside) => { const box = el("section", "dk-part"); box.append(el("h2", "", t(word)), ...inside); return box; }, line = (time, text) => { const row = el("li"); row.append(el("time", "srv-mono", time), el("span", "", text)); return row; }, lines = rows => { const box = el("ul", "srv-list"); box.append(...rows); return box; }, none = word => el("p", "srv-small", t(word));
      const needs = trouble ? [] : cards().filter(one => his(one) && waiting(one)), up = trouble ? [] : cards().filter(one => one.state === "up" && !one.past).map(one => ({ at: one.at, text: one.text || one.topic })), planned = board?.coming || up, stuck = { net: "noNet", busy: "w_fail", else: "w_else", page: "w_page", right: "w_right" }[trouble];
      const asks = stuck ? [el("p", "srv-line", t(stuck, { page: page?.name || "" })), ...(["page", "right"].includes(trouble) ? [big("w_open", open)] : []), plain("w_again", () => { if (["page", "right"].includes(trouble)) first = true; void look(); })] : needs.length ? needs.map(one => { const row = button("", "dk-need", () => pick(one.id)); row.append(el("b", "", one.topic), el("small", "", `${short(one.at)} · ${state(one)}`)); return row; }) : [none(week?.plan ? "b_clear" : week ? "w_none" : "w_look")];
      const box = el("div", "dk-board"); box.append(el("h1", "", t("b_home")), part("b_needs", ...asks), ...(board?.making ? [part("b_now", el("p", "srv-line", t("b_film")))] : []), part("b_sched", planned.length ? lines(planned.map(one => line(dated(one.at), one.text))) : none(board && !board.coming ? "b_lost" : "b_empty")), ...(board?.shows?.length ? [part("b_shows", lines(board.shows.map(show => line(day(show.date), show.place))))] : []), part("b_done", done()));
      const key = box.textContent + needs.map(one => one.id); if (key === boarded && stage.querySelector(".dk-board")) return; const at = stage.scrollTop; boarded = key; stage.replaceChildren(box); stage.scrollTop = at;
    }
    function draw() { paint(); place(); }
    function paint() {
      drawWeek(); if (showing) { stage.replaceChildren(...(chatty() ? [el("h2", "dk-title", t("w_week")), rows] : []), more()); return; } const one = card(), mine = one && draft(one.id); stage.dataset.look = ""; tohome?.setAttribute("aria-pressed", String(home)); if (home) return dashboard();
      if (["net", "busy"].includes(trouble)) return empty(t("w_fail"), trouble === "net" ? t("noNet") : "", big("w_again", () => look())); if (trouble === "else") return empty(page?.name || "", t("w_else")); if (trouble) return empty(trouble === "page" ? "Facebook" : page?.name || "Facebook", t(trouble === "page" ? "w_page" : "w_right", { page: page?.name || "" }), big("w_open", open), plain("w_again", () => { first = true; void look(); }));
      if (!week) return empty(t("w_look")); if (!week.plan) { empty(t("w_many")); stage.firstChild.classList.add("is-asked"); return; } if (!one) return empty(t("w_over"), "", big("w_plan", planNext));
      if (!his(one)) return empty(one.topic, when(one.at), ...(one.state === "made" || one.past ? [el("p", "", state(one))] : [big("w_made", () => simple({ do: "made", id: one.id })), plain("w_you", () => simple({ do: "who", id: one.id }))]));
      if (mine.shot) {
        const did = mine.shot.did.map(key => t(NAMES[key])).join(", "), tag = did || mine.shot.plain ? el("div", "dk-tag", did ? t("w_did", { list: did }) : t("w_photo")) : null; if (tag && !busy) tag.append(button(t(mine.shot.plain ? "w_fixed" : "w_was"), "dk-turn", () => { if (busy) return; mine.shot.plain = !mine.shot.plain; Object.assign(mine.shot, mine.shot.look.paint({ fix: !mine.shot.plain })); mine.file = ""; draw(); })); return onPhoto(mine.shot.canvas, t("w_photo"), tag);
      }
      if (one.state === "open") return one.past ? empty(one.topic, t("w_gone"), plain("w_skip", () => simple({ do: "skip", id: one.id }))) : dropHere(one); if (!one.text) return empty(one.topic, state(one));
      if (one.photo && pictures.has(one.id)) onPhoto(image(pictures.get(one.id), t("w_photo")), "", null, post(one)); else { const alone = el("div", "dk-alone"); alone.append(post(one)); stage.replaceChildren(alone); } void fetchPictures();
    }

    const tohome = done ? button(t("b_home"), "dk-more dk-home", () => { if (busy) return; home = true; showing = false; other.textContent = t("w_more"); draw(); void look(true); }) : null, me = el("div", "dk-me"), face = image(photoOfHim, ""), who = el("div"), title = el("h2", "", t("w_week")); who.append(el("b", "", "Sigmund"), name); me.append(face, who); const other = button(t("w_more"), "dk-more", () => { showing = !showing; other.textContent = t(showing ? "back" : "w_more"); draw(); }), halt = button(t("stop"), "dk-stop", node => { node.disabled = true; stop().finally(() => { node.disabled = false; }); }); rail.append(me, ...(tohome ? [tohome] : []), title, rows, other, notes, halt);
    talk.setAttribute("aria-label", t("w_talk")); lines.setAttribute("role", "log"); lines.setAttribute("aria-live", "polite"); Object.assign(box, { type: "text", maxLength: 500, placeholder: t(phone ? "w_tell" : "w_box"), autocomplete: "off" }); box.setAttribute("aria-label", t(phone ? "w_tell" : "w_box")); Object.assign(files, { type: "file", accept: "image/*", hidden: true }); files.addEventListener("change", () => { const [file] = files.files; files.value = ""; void photo(file); });
    const add = button("+", "dk-add", () => files.click()), go = el("button", "dk-go"); add.setAttribute("aria-label", t("w_choose")); go.type = "submit"; go.setAttribute("aria-label", t("w_send")); const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS("http://www.w3.org/2000/svg", "path"); mark.setAttribute("viewBox", "0 0 20 20"); mark.setAttribute("aria-hidden", "true"); path.setAttribute("d", "M10 17V4M4 10l6-6 6 6"); mark.append(path); go.append(mark); form.append(add, box, go, files);
    form.addEventListener("submit", event => { event.preventDefault(); const text = box.value.trim(); if (busy || !text) return; box.value = ""; void heard(text).finally?.(() => box.focus()); }); talk.append(lines, chips, form, el("p", "dk-ai", t("w_ai")));
    root.addEventListener("dragover", event => { event.preventDefault(); root.classList.add("is-over"); }); root.addEventListener("dragleave", event => { if (!root.contains(event.relatedTarget)) root.classList.remove("is-over"); }); root.addEventListener("drop", event => { event.preventDefault(); root.classList.remove("is-over"); void photo(event.dataTransfer.files[0]); });
    new ResizeObserver(() => { lines.scrollTop = lines.scrollHeight; }).observe(lines); root.append(rail, stage, talk); small?.addEventListener("change", draw); draw(); void look(); const timer = setInterval(() => { if (!busy && !document.hidden && !stage.contains(document.activeElement)) void look(true); }, 60000);
    return { root, tell: ({ band, note }) => { name.textContent = band ? t("w_for", { band }) : ""; notes.replaceChildren(...(note ? [note] : [])); if (home && !showing && tohome) draw(); }, again: () => { if (showing || home) draw(); }, away: () => { gone = true; clearInterval(timer); small?.removeEventListener("change", draw); for (const mine of drafts.values()) mine.shot?.look.close(); root.remove(); } };
  }
  window.sigmundDesk = { mount };
})();
