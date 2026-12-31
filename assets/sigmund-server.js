"use strict";
// The band's phone runs Sigmund on its laptop (docs/tasks/88-sigmund-server-link.md): a code to pair it once, setting him up (spec 89), what he is doing, Stop, Start, and the list. The
// server decides everything; this page shows its answer and asks again every few seconds while it is looked at.
(() => {
  // He is his own app at his own address (owner, 28 Dec 2026: "The client need to be its own app"): a phone takes no second app from danzstak.com. The page there still works.
  const OWN = "https://sigmund.danzstak.com", own = location.origin === OWN, HOME = own ? "https://danzstak.com" : "";
  const API = "https://api.danzstak.com", { t, el, button, time, list, look, lang, setup } = window.sigmundServer, main = document.getElementById("srvMain"), moon = document.getElementById("srvLook");
  const nine = el("section"); let now = null, code = null, drawn = "", busy = false, turn = 0, armed = false, redo = false, going = false, reading = false, desk = null;
  document.documentElement.lang = lang; look(); moon.setAttribute("aria-label", t("light")); moon.addEventListener("click", () => look(true)); if (own) document.getElementById("srvBack").remove(); else document.getElementById("srvBack").setAttribute("aria-label", t("back"));
  const call = (body, stop = AbortSignal.timeout(15000)) => fetch(`${API}/machine`, { method: body ? "POST" : "GET", credentials: "include", cache: "no-store", signal: stop, ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) })
    .then(async response => ({ status: response.status, data: await response.json().catch(() => ({})) }), () => ({ status: 0, data: {} }));

  async function send(body, node) {
    if (busy) return; busy = true; turn += 1; if (node) node.disabled = true; const { status, data } = await call(body); busy = false; armed = false; redo = false;
    if (status === 200) { if (data.code) code = { code: data.code, until: Date.parse(data.until) }; return draw(data, "", true); }
    draw(data.now || now, t(`e_${data.code}`) || t(status === 409 ? "changed" : data.code === "LOCKDOWN" ? "closedNow" : "failed"), true);
  }
  const press = (word, kind, body) => button(t(word), kind, node => send(body, node)), line = (text, kind = "") => el("p", `srv-mono srv-dot ${kind}`.trim(), text), warn = text => { const node = el("p", "srv-warn", text); node.setAttribute("role", "alert"); return node; };
  const stop = () => press("stop", "srv-btn--stop", { action: "stop" }), start = () => press("start", "srv-btn--go", { action: "start", rev: now.rev });

  // He is on, linked and not set up yet: the nine screens take the page. One that was begun earlier waits for a tap, so nobody lands in the middle of a form.
  const setting = data => data.on && data.setup && !data.setup.seen && ["on", "checking", "offline"].includes(data.state);
  // The reading is asked for by whichever screen is open, one part at a time; the server keeps two from reading the same part.
  async function readOn() { if (reading) return; reading = true; const mine = turn, { step, turn: at } = now.setup, { status, data } = await call({ action: "setup", do: "read", step, turn: at }, AbortSignal.timeout(35000)); reading = false; if (status === 200 && mine === turn && !busy) draw(data); }
  function pairing() {
    const live = code && code.until > Date.now(), get = press(code ? "newCode" : "getCode", live ? "srv-btn--quiet" : "srv-btn--go", { action: "code" });
    if (!live) return [el("h1", "srv-long", t("newTitle")), el("p", "srv-line", t("newLine")), ...(code ? [warn(t("codeOld"))] : []), get];
    const shown = el("p", "srv-code", `${code.code.slice(0, 4)}-${code.code.slice(4)}`); shown.setAttribute("aria-label", code.code.split("").join(" ")); return [el("p", "srv-line", t("codeLine")), shown, get];
  }
  // What he didn't put there still goes up (30 Dec 2026: old posts nobody could see came out by themselves): shown on a tap straight from Facebook, each with its own way off.
  const planned = facebook => fetch(`${API}/sigmund/chat`, { method: "POST", credentials: "include", cache: "no-store", signal: AbortSignal.timeout(25000), headers: { "content-type": "application/json" }, body: JSON.stringify({ facebook, language: lang }) }).then(async got => got.ok ? (await got.json()).coming || [] : null, () => null).catch(() => null);
  function leftOver() {
    const box = el("div", "srv-foot"), on = at => new Intl.DateTimeFormat(lang, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at));
    const paint = all => { if (!all) return box.replaceChildren(warn(t("leftLost")), open()); box.replaceChildren(...all.flatMap(one => { let sure = false; return [el("p", "srv-line", `${on(one.at)}: ${one.text}`), button(t("leftOff"), "srv-btn--quiet", async node => { if (!sure) { sure = true; node.textContent = t("leftSure"); return; } node.disabled = true; const after = await planned({ action: "cancel", id: one.id }); if (after) return paint(after); node.disabled = false; sure = false; node.textContent = t("leftOff"); box.prepend(warn(t("leftLost"))); })]; }), ...(all.length ? [] : [el("p", "srv-small", t("leftNone"))])); };
    const open = () => button(t("leftShow"), "srv-btn--quiet", async node => { node.disabled = true; paint(await planned({ action: "coming" })); }); box.append(open()); return box;
  }
  // Stop reaches the posts at Facebook too. While that isn't done he doesn't say that nothing goes out; what isn't his is said with it. Started again, he asks once.
  const many = (word, n) => t(`${word}${n === 1 ? 1 : "N"}`, { n }), rest = ({ held, left }) => [...(held ? [el("p", "srv-small", many("postsKept", held))] : []), ...(left ? [warn(many("postsLeft", left)), leftOver()] : [])], stoppedLine = word => now.posts?.working ? [el("p", "srv-line", t("postsWait")), ...rest(now.posts)] : [...(now.posts?.left && word !== "heldLine" ? [] : [el("p", "srv-line", t(word))]), ...(now.posts ? rest(now.posts) : [])];
  const askPosts = () => { const box = el("section", "srv-foot srv-ask"), { held } = now.posts; box.append(el("p", "srv-line", many("held", held)), button(many("back", held), "srv-btn--go", node => send({ action: "posts-back", language: lang }, node)), button(many("leave", held), "srv-btn--quiet", node => send({ action: "posts-leave" }, node))); return box; };
  // No signal and not on: maybe the app was taken off and put back, so a code is right here. The old link goes only when the new one is made.
  const linkAgain = () => { const parts = pairing(); return code && code.until > Date.now() ? parts : [...(code ? [warn(t("codeOld"))] : []), press("getCode", "srv-btn--quiet", { action: "code" })]; };
  function working() {
    const at = time(now.at), seen = now.seenAt ? t("lastSeen", { time: time(now.seenAt) }) : t("notYet"), by = { laptop: "byLaptop", email: "byEmail" }[now.by] || "byPhone", half = now.setup && !now.setup.done;
    if (now.state === "held") return [line(t("byHimself", { time: at }), "srv-dot--no"), el("h1", "", t("heldTitle")), ...stoppedLine("heldLine"), el("p", "srv-small", t("write"))];
    if (now.state === "offline") return [line(seen, "srv-dot--no"), el("h1", "", t("offTitle")), el("p", "srv-line", t(now.on ? "offPhone" : "noAnswer")), ...(now.posts && !now.on ? stoppedLine("stopLine") : []), ...(now.on ? [stop(), el("p", "srv-small", t("offStop"))] : [start(), ...linkAgain()])];
    if (now.state === "checking") return [line(seen), el("h1", "", t("waitTitle")), el("p", "srv-line", t("checkLine")), stop()];
    if (now.state === "stopping") return [line(t("byPhone", { time: at })), el("h1", "srv-long", t("stoppingLine"))];
    if (now.state === "stopped") return [line(t(by, { time: at })), el("h1", "", t("stopTitle")), ...stoppedLine(half ? "stopSetup" : "stopLine"), start()];
    return [line(t("onSince", { time: at }), "srv-dot--on"), el("h1", "", t("onTitle")), el("p", "srv-line", t(now.closed ? "closedLine" : now.setup?.done ? "setLine" : "onLine")), stop()];
  }
  // Once he is set up: the plan, how he works (one tap changes it), and starting the setup over, which takes two taps.
  function settled({ step, turn: at, mode, plan, runOpen }) {
    const box = el("section", "srv-plan"), other = mode === "run" ? "ask" : "run", tell = (what, value) => ({ action: "setup", do: what, step, turn: at, ...(value ? { value } : {}) });
    box.append(el("h2", "", t("plan")), setup.planList(plan), el("h2", "", t("how")), el("p", "srv-line", t(`m_${mode}`)), el("p", "srv-small", t(`m_${mode}p`)), ...(runOpen || mode === "run" ? [press2("change", { name: t(`m_${other}`) }, tell("mode", other))] : []));
    box.append(button(t(redo ? "redoAgain" : "redo"), "srv-btn--quiet", node => { if (!redo) { redo = true; node.textContent = t("redoAgain"); return; } going = true; send(tell("again"), node); })); return box;
  }
  // Set up and on: his work is the page, a talk with him (sigmund-server-chat.js; owner 28 Dec 2026 on a page with nothing but Stop: "This is ridiculous").
  // The week of posts lives on DanzStak, so it works from here with the laptop off too. What he did, the plan and the rest sit behind More.
  const works = data => data.on && !data.closed && data.setup?.done && data.setup.seen && ["on", "checking", "offline"].includes(data.state);
  const away = () => { if (!desk) return; desk.away(); desk = null; document.body.classList.remove("is-desk"); };
  // The laptop's dashboard, here too (owner, 28 Dec 2026: "This device should be able to control everything on the server"). What was seen last stays while the next look is on its way.
  let board = null, boardAt = 0;
  function dashboard() {
    const box = el("div", "dk-board"), day = date => new Intl.DateTimeFormat(lang, { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)), when = at => new Intl.DateTimeFormat(lang, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(at));
    const part = (word, ...inside) => { const one = el("section", "dk-part"); one.append(el("h2", "", t(word)), ...inside); return one; }, rows = (all, none) => { if (!all.length) return el("p", "srv-small", t(none)); const lines = el("ul", "srv-list"); for (const [time, text] of all) { const row = el("li"); row.append(el("time", "srv-mono", time), el("span", "", text)); lines.append(row); } return lines; };
    const paint = () => { const { cards = [], coming, shows = [], making } = board || {}; box.replaceChildren(...(board ? [part("b_needs", rows(cards.map(one => [when(one.at), `${one.topic} · ${t(one.state === "ready" ? "w_ready" : "w_needs")}`]), "b_clear")), ...(making ? [part("b_now", el("p", "srv-line", t("b_film")))] : []), part("b_sched", rows((coming || []).map(one => [when(one.at), one.text]), coming ? "b_empty" : "b_lost")), ...(shows.length ? [part("b_shows", rows(shows.map(show => [day(show.date), show.place])))] : [])] : []), part("b_done", list(now.list.slice(0, 12)))); }; paint();
    if (Date.now() - boardAt > 20000) { boardAt = Date.now(); const ask = what => call({ action: "work", job: { do: what, language: lang } }, AbortSignal.timeout(35000)).then(({ status, data }) => status === 200 ? data : {}, () => ({})); void Promise.all([ask("board"), ask("show")]).then(([seen, week]) => { board = { ...seen, cards: (week.cards || []).filter(one => one.who === "sigmund" && !one.past && ["open", "ready"].includes(one.state)) }; if (box.isConnected) paint(); else desk?.again(); }); }
    return box;
  }
  function more() { const page = el("div", "dk-more-page"); page.append(el("h1", "", t("b_home")), dashboard(), settled(now.setup), ...(phone && !fromIcon ? [homeScreen()] : []), unlink()); return page; }
  function atWork(data, problem) {
    if (!desk) { desk = window.sigmundChat.mount({ more, open: () => { location.href = `${HOME}/social-pages.html`; }, stop: () => send({ action: "stop" }), send: pass, work: job => call({ action: "work", job }, AbortSignal.timeout(35000)) }); document.body.classList.add("is-desk"); main.replaceChildren(desk.root); }
    const note = el("div"); note.append(data.state === "on" ? line(t("onSince", { time: time(data.at) }), "srv-dot--on") : line(data.seenAt ? t("lastSeen", { time: time(data.seenAt) }) : t("notYet"), data.state === "offline" ? "srv-dot--no" : ""), ...(problem ? [warn(problem)] : []), ...(data.posts?.held ? [askPosts()] : [])); desk.tell({ band: data.band, note, files: data.files });
  }
  // A file for the laptop: DanzStak gives it a private place, the phone puts it there, the laptop fetches it and the place is emptied (sigmund-files.mjs).
  async function pass(file, step) {
    const { status, data } = await call({ action: "file", do: "open", name: file.name, size: file.size }); if (status !== 200) return { code: data.code || "" };
    const put = await new Promise(done => { const way = new XMLHttpRequest(); way.open("PUT", data.url); way.upload.onprogress = event => { if (event.lengthComputable) step(event.loaded / event.total); }; way.onload = () => done(way.status === 200); way.onerror = way.onabort = () => done(false); way.send(new Blob([file])); });
    if (!put) return { code: "" }; const sent = await call({ action: "file", do: "sent", id: data.id }); if (sent.status !== 200) return { code: sent.data.code || "" }; turn += 1; drawn = ""; return { id: data.id }; // the next look counts, also when it is on the laptop already
  }
  function unlink() {
    const foot = el("section", "srv-foot"), off = button(t(armed ? "removeAgain" : "remove"), "srv-btn--quiet", node => { if (!armed) { armed = true; node.textContent = t("removeAgain"); return; } send({ action: "remove" }, node); });
    if (now.laptop) foot.append(el("p", "srv-mono", now.laptop)); foot.append(off, el("p", "srv-small", t("removeLine"))); return foot;
  }
  function draw(data, problem = "", force = false) {
    if (!data) { away(); main.replaceChildren(warn(problem || t("failed")), press0()); return; } now = data; if (data.state !== "none" && !(data.state === "offline" && !data.on)) code = null;
    const seen = JSON.stringify([data, problem, Boolean(code && code.until > Date.now())]); if (!force && seen === drawn) return; drawn = seen;
    document.getElementById("srvBand").textContent = data.band ? t("for", { band: data.band }) : "DanzStak";
    if (works(data)) { going = false; atWork(data, problem); if (force) desk.again(); return; } away();
    if (setting(data) && (going || data.setup.step === 1)) {
      going = true; if (!nine.isConnected) main.replaceChildren(nine); setup.show(nine, data.setup, { phone: true, problem: force ? problem : undefined, send: answer => send({ action: "setup", ...answer }), stop: () => send({ action: "stop" }) });
      if (data.setup.step === 3 && !data.setup.ready) void readOn(); return;
    }
    const top = el("section", "srv-now"), parts = [], focus = document.activeElement?.closest?.("#srvMain") ? document.activeElement.textContent : ""; top.append(...(data.state === "none" ? pairing() : setting(data) ? half() : working()), ...(problem ? [warn(problem)] : [])); parts.push(top); if (data.on && data.posts?.held && !data.closed) parts.push(askPosts());
    if (data.setup?.done && data.state !== "none") parts.push(settled(data.setup));
    if (data.state !== "none" || data.list.length) parts.push(el("h2", "", t("did")), list(data.list));
    if (phone && !fromIcon && data.state !== "none" && data.state !== "held") parts.push(homeScreen());
    if (data.laptop || data.state !== "none" && data.state !== "held") parts.push(unlink());
    main.replaceChildren(...parts); if (focus) ([...main.querySelectorAll("button")].find(node => node.textContent === focus) || main).focus({ preventScroll: true });
  }
  const half = () => [now.state === "on" ? line(t("onSince", { time: time(now.at) }), "srv-dot--on") : line(now.seenAt ? t("lastSeen", { time: time(now.seenAt) }) : t("notYet"), now.state === "offline" ? "srv-dot--no" : ""), el("h1", "srv-long", t("nextMore", { n: now.setup.step - 1 })), button(t("carry"), "srv-btn--go", () => { going = true; draw(now, "", true); }), press("stop", "srv-btn--stop", { action: "stop" })], press2 = (word, values, body) => button(t(word, values), "srv-btn--quiet", node => send(body, node));
  // His own icon on the phone, put there from his own address: the browser's own question, or the phone's own steps. On danzstak.com the button goes there. Opened as the app, nothing is said.
  const phone = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1 ? "apple" : /Android/i.test(navigator.userAgent) ? "android" : "", inside = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, fromIcon = own ? inside : new URLSearchParams(location.search).get("app") === "1"; let offer = null, told = false;
  addEventListener("beforeinstallprompt", event => { event.preventDefault(); offer = event; });
  function homeScreen() {
    const box = el("section", "srv-foot"), how = () => el("p", "srv-line", t(phone === "apple" ? "homeShare" : "homeMenu"));
    if (!own) { const link = el("a", "srv-btn srv-btn--quiet", t("home")); Object.assign(link, { href: `${OWN}/sigmund-server.html`, target: "_blank", rel: "noopener" }); box.append(link); return box; }
    if (told) { box.append(how()); return box; }
    box.append(button(t("home"), "srv-btn--quiet", async node => { if (offer) { const asked = offer; offer = null; await asked.prompt(); return; } told = true; const line = how(); line.setAttribute("role", "status"); node.replaceWith(line); })); return box;
  }
  const press0 = () => button(t("again"), "srv-btn--quiet", () => load(true));
  async function load(first) {
    const mine = turn, { status, data } = await call(); if (mine !== turn || busy) return; // something was pressed meanwhile: its answer is newer
    if (status === 200) return draw(data);
    if (status === 401) { const link = el("a", "srv-btn srv-btn--go", t("logIn")); link.href = `${API}/auth/login?next=${encodeURIComponent(own ? "/sigmund-app" : "/sigmund-server.html")}`; away(); now = null; drawn = ""; main.replaceChildren(el("h1", "srv-long", t("server")), el("p", "srv-line", t("signIn")), link); return; }
    if (status === 403 && fromIcon) { location.replace(`${HOME}/feed.html#ask-sigmund`); return; } // his icon, on a phone with no laptop to run: his chat
    if (status === 403) { away(); now = null; drawn = ""; main.replaceChildren(el("h1", "srv-long", t("server")), el("p", "srv-line", t("notOpen"))); return; }
    if (first || !now) draw(null);
  }
  (async function look2() { if (!document.hidden && !busy) await load(!now && !main.children.length); setTimeout(look2, 4000); })();
  // A phone keeps this page open for days, so it would go on with an old screen (owner's phone, 28 Dec 2026: the video fell out of a post that way). Coming back to it, and
  // now and then, it asks which screen DanzStak has, and opens that one when nothing is on the table. The talk stays.
  const parts = page => [...page.querySelectorAll("script[src*='sigmund-server']")].map(one => one.getAttribute("src")).join(" "), mineNow = parts(document); let asked = Date.now();
  async function newer() {
    if (!phone || document.hidden || Date.now() - asked < 60000) return; asked = Date.now();
    const text = await fetch(location.pathname, { cache: "no-store" }).then(got => got.ok ? got.text() : "", () => ""), theirs = text && parts(new DOMParser().parseFromString(text, "text/html"));
    if (theirs && theirs !== mineNow && !busy && !document.hidden && (!desk || desk.idle())) location.reload(); else if (theirs && theirs !== mineNow) asked = Date.now() - 50000;
  }
  setInterval(newer, 15000); document.addEventListener("visibilitychange", () => { if (document.hidden) return; if (!busy) void load(); void newer(); });
})();
