"use strict";
// Sigmund works the page (SIGMUND-BUILDS part 1, spec 66; owner 23 Dec 2026: "have Sigmund take over browser functions to
// build that users profile or epk or shop ai function"). A plan is a list of the eight actions below and nothing else:
// names only, never a selector or code. Every box he touches must sit inside [data-sigmund-zone] on this page. Save,
// Publish, Pay, List these, Use this and Delete stay outside it, so only the member taps them; waitForMember watches one of
// those buttons ([data-sigmund-member]) and never taps it. He fills empty boxes only; where the member wrote something, his
// version waits in the panel with "Use mine". Stop and Undo all are on screen the whole time.
(() => {
  if (window.danzstakSigmundDriver) return;
  const NAME = /^[A-Za-z][\w-]{0,63}$/, ITEM = /^[\w-]{1,80}$/;
  const text = (value, max) => typeof value === "string" && value.trim().length > 0 && value.length <= max;
  // The whole list. Each entry: the keys an action may carry, and what they must look like.
  const ACTIONS = {
    scrollTo: { section: value => NAME.test(value) },
    highlight: { target: value => NAME.test(value) },
    fill: { field: value => NAME.test(value), text: value => text(value, 5000) },
    tick: { item: value => ITEM.test(value) },
    pickLook: { name: value => NAME.test(value) },
    addRow: { list: value => NAME.test(value), row: value => text(value, 600) && !/[\r\n]/.test(value) },
    say: { text: value => text(value, 300) },
    waitForMember: { button: value => NAME.test(value) }
  };
  const OPTIONAL = { say: { n: value => Number.isInteger(value) && value >= 0 } };
  const MAX_ACTIONS = 300, ZONE = "[data-sigmund-zone]", TYPES = new Set(["text", "url", "tel", "email", "number", "search"]);

  // One wrong action and the whole plan is refused before anything moves.
  function check(plan) {
    if (!Array.isArray(plan) || !plan.length || plan.length > MAX_ACTIONS) return false;
    return plan.every(step => {
      if (!step || typeof step !== "object" || Array.isArray(step) || !Object.hasOwn(ACTIONS, step.do)) return false;
      const needs = ACTIONS[step.do], may = OPTIONAL[step.do] || {};
      return Object.keys(step).every(key => key === "do" || Object.hasOwn(needs, key) || Object.hasOwn(may, key))
        && Object.entries(needs).every(([key, ok]) => typeof step[key] === "string" && ok(step[key]))
        && Object.entries(may).every(([key, ok]) => step[key] === undefined || ok(step[key]));
    });
  }

  const EN = { title: "Sigmund", stop: "Stop", undo: "Undo all", close: "Close", start: "Watch the page fill in. You can stop me any time.", stopped: "Stopped. What I filled is still here and not saved.", undone: "Everything is back as it was before I started.", done: "Done. Read it over. Nothing is saved until you save it.", left: "I left this as you wrote it: {field}", use: "Use mine", used: "My version is in: {field}", offers: "My versions, if you want them", refused: "I couldn't run that. Nothing was changed.", wait: "Your turn." };
  const WORDS = {
    it: { title: "Sigmund", stop: "Ferma", undo: "Annulla tutto", close: "Chiudi", start: "Guarda la pagina che si riempie. Puoi fermarmi quando vuoi.", stopped: "Fermo. Quello che ho scritto è ancora qui e non è salvato.", undone: "È tornato tutto com'era prima che iniziassi.", done: "Fatto. Rileggi tutto. Niente è salvato finché non salvi tu.", left: "Ho lasciato quello che hai scritto tu: {field}", use: "Usa la mia", used: "La mia versione è inserita: {field}", offers: "Le mie versioni, se le vuoi", refused: "Non ho potuto farlo. Non è cambiato niente.", wait: "Tocca a te." },
    fr: { title: "Sigmund", stop: "Arrêter", undo: "Tout annuler", close: "Fermer", start: "Regarde la page se remplir. Tu peux m'arrêter quand tu veux.", stopped: "Arrêté. Ce que j'ai rempli est toujours là, pas encore enregistré.", undone: "Tout est revenu comme avant que je commence.", done: "C'est fait. Relis tout. Rien n'est enregistré tant que tu n'enregistres pas.", left: "J'ai laissé ce que tu as écrit : {field}", use: "Prendre la mienne", used: "Ma version est en place : {field}", offers: "Mes versions, si tu les veux", refused: "Je n'ai pas pu le faire. Rien n'a changé.", wait: "À toi." },
    es: { title: "Sigmund", stop: "Parar", undo: "Deshacer todo", close: "Cerrar", start: "Mira cómo se llena la página. Puedes pararme cuando quieras.", stopped: "Parado. Lo que he rellenado sigue aquí y no está guardado.", undone: "Todo ha vuelto a estar como antes de empezar.", done: "Listo. Léelo todo. Nada se guarda hasta que lo guardes tú.", left: "He dejado lo que escribiste: {field}", use: "Usar la mía", used: "Mi versión está puesta: {field}", offers: "Mis versiones, si las quieres", refused: "No he podido hacerlo. No ha cambiado nada.", wait: "Te toca." }
  };
  const words = () => WORDS[String(document.documentElement.lang || "").slice(0, 2).toLowerCase()] || EN;
  const translate = value => window.danzstakSigmundBuilds?.line(value) || window.danzstakTranslate?.(value) || value;
  const still = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
  const el = (tag, className, value) => { const node = document.createElement(tag); if (className) node.className = className; if (value) node.textContent = value; return node; };

  // ---------- finding things: by name, inside a zone, or not at all ----------
  const zones = () => [...document.querySelectorAll(ZONE)];
  const inZone = node => Boolean(node?.isConnected && node.closest?.(ZONE));
  const zoneNamed = name => zones().find(node => node.dataset.sigmundZone === name) || null;
  const boxes = () => zones().flatMap(node => [...node.querySelectorAll("input, textarea, select")]);
  // A box he may write in: a plain text box, a text area or a list to choose from. Never a password, file, hidden or tick box.
  const writable = node => inZone(node) && !node.disabled && !node.readOnly && (node.tagName !== "INPUT" || TYPES.has(node.type));
  const boxNamed = name => boxes().find(node => (node.id === name || node.name === name) && writable(node)) || null;
  // A thing he may tick: marked [data-sigmund-item], and a tick box or an on/off button, never a link or a submit button.
  const itemNamed = name => zones().flatMap(node => [...node.querySelectorAll("[data-sigmund-item]")]).find(node => node.dataset.sigmundItem === name && inZone(node) && !node.disabled && (node.type === "checkbox" || (node.type === "button" && node.hasAttribute("aria-pressed")))) || null;
  const look = () => zones().flatMap(node => [...node.querySelectorAll("select[data-sigmund-look]")]).find(writable) || null;
  // The member's own button: known by its mark, and it must be outside every zone.
  const memberButtons = name => [...document.querySelectorAll("[data-sigmund-member]")].filter(node => node.dataset.sigmundMember === name && !node.closest(ZONE));
  const changed = node => { node.dispatchEvent(new Event("input", { bubbles: true })); node.dispatchEvent(new Event("change", { bubbles: true })); };
  const labelOf = node => {
    const label = node.closest("label") || (node.id && [...document.querySelectorAll("label")].find(item => item.htmlFor === node.id));
    const own = label && [...label.childNodes].filter(child => child.nodeType === 3).map(child => child.textContent.trim()).find(Boolean);
    return own || label?.textContent?.trim().slice(0, 60) || node.name || node.id;
  };

  // ---------- the panel ----------
  let panel = null, job = null, pushed = false, sized = null;
  function build() {
    const w = words();
    panel = el("section", "sigmund-work"); panel.setAttribute("aria-label", w.title); panel.dataset.noTranslate = "";
    if ("popover" in HTMLElement.prototype) panel.setAttribute("popover", "manual"); // above the page's own full-screen forms, without blocking them
    const head = el("div", "sigmund-work-head"), face = el("img", "sigmund-face"), title = el("strong", "", w.title);
    face.src = "/assets/sigmund-face.jpg"; face.alt = ""; face.width = 44; face.height = 44;
    const close = el("button", "sigmund-work-close", "×"); close.type = "button"; close.setAttribute("aria-label", w.close); close.addEventListener("click", () => shut(false));
    head.append(face, title, close);
    const now = el("p", "sigmund-work-now"); now.setAttribute("role", "status"); now.setAttribute("aria-live", "polite");
    const body = el("div", "sigmund-work-body"), offers = el("ul", "sigmund-work-offers"), slot = el("div", "sigmund-work-slot"); offers.hidden = true;
    body.append(now, slot, offers);
    const foot = el("div", "sigmund-work-foot"), halt = el("button", "sigmund-work-stop", w.stop), undo = el("button", "sigmund-work-undo", w.undo);
    // Still asking, nothing begun: Stop closes him.
    halt.type = "button"; undo.type = "button"; halt.addEventListener("click", () => { if (job) stop(); else shut(false); }); undo.disabled = true; undo.addEventListener("click", undoAll);
    foot.append(halt, undo); panel.append(head, body, foot);
  }
  function openPanel() {
    if (panel?.isConnected) return;
    build();
    // Inside an open full-screen form, so a screen reader that stays in that form still hears him.
    const host = [...document.querySelectorAll('[aria-modal="true"]')].find(node => !node.hidden) || document.body;
    host.append(panel); panel.showPopover?.();
    document.documentElement.classList.add("sigmund-working");
    // The page and its full-screen forms make room for him, so Save is never under the panel.
    if (typeof ResizeObserver === "function") { sized = new ResizeObserver(() => { if (panel) document.documentElement.style.setProperty("--sigmund-work-height", `${Math.ceil(panel.getBoundingClientRect().height)}px`); }); sized.observe(panel); }
    try { window.history.pushState({ sigmundWork: true }, ""); pushed = true; } catch { pushed = false; }
  }
  function shut(fromHistory) {
    if (!panel) return;
    stop(); sized?.disconnect(); panel.remove(); panel = null; job = null;
    window.dispatchEvent(new CustomEvent("danzstak:sigmund-closed"));
    document.documentElement.classList.remove("sigmund-working");
    if (!fromHistory && pushed) { pushed = false; window.history.back(); }
    pushed = false;
  }
  window.addEventListener("popstate", event => { if (panel && !event.state?.sigmundWork) shut(true); });
  function tell(value, n) { const line = panel?.querySelector(".sigmund-work-now"); if (line) line.textContent = n === undefined ? value : value.replace("{n}", n); }
  const buttons = () => { const halt = panel?.querySelector(".sigmund-work-stop"), undo = panel?.querySelector(".sigmund-work-undo"); if (halt) halt.disabled = !job?.running; if (undo) undo.disabled = !job?.before.size; };

  // ---------- the work ----------
  const pause = (current, ms) => new Promise(done => {
    if (current.stopped || ms <= 0) return done();
    const timer = setTimeout(finish, ms); current.wake = finish;
    function finish() { clearTimeout(timer); current.wake = null; done(); }
  });
  // The page as it was before he started: every box and tick in every zone, kept so Undo all can put back what he changed.
  const state = node => node.type === "checkbox" ? node.checked : node.hasAttribute("aria-pressed") ? node.getAttribute("aria-pressed") : node.value;
  function snapshot() {
    const before = new Map();
    for (const node of [...boxes().filter(writable), ...zones().flatMap(zone => [...zone.querySelectorAll("[data-sigmund-item]")])]) before.set(node, state(node));
    return before;
  }
  const touch = (current, node) => { if (!current.before.has(node)) current.before.set(node, current.start.has(node) ? current.start.get(node) : state(node)); buttons(); };
  const reveal = node => { for (let up = node.closest("details"); up; up = up.parentElement?.closest("details")) up.open = true; };
  // Brings it into view and waits for the page to stop moving, so the member sees the box before he writes in it.
  async function show(current, node) {
    reveal(node); node.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
    if (still() || !current.pace || !node.getBoundingClientRect) return;
    for (let i = 0, last = null; i < 12 && !current.stopped; i += 1) {
      await pause(current, 80 * current.pace);
      const top = Math.round(node.getBoundingClientRect().top);
      if (top === last) return;
      last = top;
    }
  }
  function ring(node) { node.classList.add("sigmund-on"); setTimeout(() => node.classList.remove("sigmund-on"), 1000); }
  const frameOf = node => node.closest("label, .ds-field") || node;

  // Types into one box in a second at most; long text appears whole. If the member starts typing there, he lets go at once.
  async function write(current, node, value) {
    touch(current, node);
    const chars = [...value], before = node.value;
    if (!still() && current.pace && node.tagName !== "SELECT" && !["number", "email", "url"].includes(node.type) && chars.length <= 160) {
      const steps = Math.min(20, chars.length);
      for (let i = 1; i < steps; i += 1) {
        const part = before + chars.slice(0, Math.ceil(chars.length * i / steps)).join("");
        node.value = part;
        await pause(current, 40 * current.pace);
        if (node.value !== part) return false; // the member typed: the box is theirs
        if (current.stopped) { node.value = before; return false; } // never a half-typed line
      }
    }
    node.value = before + value; changed(node);
    return true;
  }
  function offer(current, node, value, add) {
    const w = words(), list = panel?.querySelector(".sigmund-work-offers"), name = labelOf(node);
    if (!list) return;
    let entry = current.offers.get(node);
    if (entry) { entry.value = add ? `${entry.value}\n${value}` : value; entry.copy.textContent = entry.value; return; }
    const row = el("li"), copy = el("p", "sigmund-work-mine", value), use = el("button", "sigmund-work-use", w.use);
    use.type = "button"; use.setAttribute("aria-label", `${w.use}: ${name}`);
    entry = { value, copy }; current.offers.set(node, entry);
    use.addEventListener("click", () => {
      if (job !== current || !writable(node)) return;
      touch(current, node); node.value = entry.value; changed(node); reveal(node); ring(frameOf(node));
      row.remove(); current.offers.delete(node); list.hidden = !list.children.length; tell(w.used.replace("{field}", name));
    });
    row.append(el("p", "sigmund-work-left", w.left.replace("{field}", name)), copy, use); list.append(row); list.hidden = false;
  }
  const refuse = current => { current.refused += 1; return false; };
  const DO = {
    scrollTo(current, step) { const node = zoneNamed(step.section); return node ? show(current, node) : refuse(current); },
    highlight(current, step) { const node = boxNamed(step.target) || zoneNamed(step.target); if (!node) return refuse(current); reveal(node); ring(frameOf(node)); return pause(current, 250 * current.pace); },
    async fill(current, step) {
      const node = boxNamed(step.field); if (!node) return refuse(current);
      if (node.tagName === "SELECT" && ![...node.options].some(option => option.value === step.text)) return refuse(current);
      if (node.value === step.text) return;
      if (node.value.trim()) {
        if (!current.replace) return offer(current, node, step.text);
        // The member asked for this change (assets/sigmund-fix.js): his words go in whole, and one tap puts the old ones back.
        await show(current, frameOf(node)); if (current.stopped) return;
        touch(current, node); ring(frameOf(node)); node.value = step.text; changed(node); current.filled += 1;
        return pause(current, 700 * current.pace);
      }
      await show(current, frameOf(node)); ring(frameOf(node));
      if (current.stopped) return;
      if (await write(current, node, step.text)) current.filled += 1;
      await pause(current, 200 * current.pace);
    },
    async tick(current, step) {
      const node = itemNamed(step.item); if (!node) return refuse(current);
      if (node.type === "checkbox" ? node.checked : node.getAttribute("aria-pressed") === "true") return;
      touch(current, node); ring(node); node.click(); current.filled += 1;
      await pause(current, 150 * current.pace);
    },
    async pickLook(current, step) {
      const node = look(); if (!node || ![...node.options].some(option => option.value === step.name)) return refuse(current);
      if (node.value === step.name) return;
      // The first look in the list is the one nobody chose; any other is the member's own pick.
      if (node.value !== node.options[0].value) return offer(current, node, step.name);
      await show(current, frameOf(node)); if (current.stopped) return;
      touch(current, node); ring(frameOf(node)); node.value = step.name; changed(node); current.filled += 1;
      await pause(current, 300 * current.pace);
    },
    async addRow(current, step) {
      const node = boxNamed(step.list); if (!node || node.tagName !== "TEXTAREA") return refuse(current);
      const row = step.row.trim();
      if (node.value.split("\n").some(line => line.trim() === row)) return;
      // The member's own list from before he started stays as it is.
      if (String(current.start.get(node) || "").trim() || (node.value.trim() && !current.rows.has(node))) return offer(current, node, row, true);
      if (!current.rows.has(node)) { current.rows.add(node); await show(current, frameOf(node)); }
      if (current.stopped) return;
      ring(frameOf(node));
      if (await write(current, node, node.value.trim() ? `\n${row}` : row)) current.filled += 1; else current.rows.delete(node);
    },
    say(current, step) { tell(translate(step.text), step.n); return pause(current, 500 * current.pace); },
    waitForMember(current, step) {
      const nodes = memberButtons(step.button); if (!nodes.length) return refuse(current);
      tell(words().wait); nodes.forEach(ring);
      return new Promise(done => { const over = () => { nodes.forEach(node => node.removeEventListener("click", over)); current.wake = null; done(); }; nodes.forEach(node => node.addEventListener("click", over)); current.wake = over; });
    }
  };

  async function run(plan, { pace = 1, replace = false } = {}) {
    if (job?.running) return { ok: false, busy: true };
    openPanel();
    if (!check(plan)) { buttons(); tell(words().refused); return { ok: false, refused: 1, filled: 0 }; }
    // A second plan in the same panel keeps the first one's Undo all.
    const current = { start: snapshot(), before: job?.before || new Map(), offers: job?.offers || new Map(), rows: new Set(), running: true, stopped: false, replace, undone: false, refused: 0, filled: 0, pace: still() ? 0 : pace, wake: null };
    job = current; buttons(); tell(words().start);
    await pause(current, 500 * current.pace);
    for (const step of plan) { if (current.stopped) break; await DO[step.do](current, step); }
    current.running = false;
    if (job === current) { buttons(); if (!current.stopped && plan.at(-1).do !== "say") tell(words().done); } // his own last line stays when the plan ends on one
    const result = { ok: !current.stopped, stopped: current.stopped, undone: current.undone, refused: current.refused, filled: current.filled, offered: current.offers.size };
    window.dispatchEvent(new CustomEvent("danzstak:sigmund-built", { detail: result })); // counts only, never the words
    return result;
  }
  function stop() {
    if (!job?.running || job.stopped) return;
    job.stopped = true; job.wake?.(); tell(words().stopped);
    const halt = panel?.querySelector(".sigmund-work-stop"); if (halt) halt.disabled = true;
  }
  // One box goes back to what it held; false when he hadn't changed it.
  function putBack(name) {
    const node = boxNamed(name); if (!node || !job?.before.has(node)) return false;
    node.value = job.before.get(node); job.before.delete(node); changed(node); reveal(node); ring(frameOf(node)); buttons(); return true;
  }
  const wrote = name => { const node = boxNamed(name); return Boolean(node && job?.before.has(node) && job.before.get(node) !== node.value); };
  // Every box he changed goes back to what it held before he started. A box he never touched keeps what the member typed.
  function undoAll() {
    const current = job; if (!current) return;
    stop(); current.undone = true;
    const back = () => {
      for (const [node, value] of current.before) {
        if (!node.isConnected || state(node) === value) continue;
        if (node.type === "checkbox" || node.hasAttribute("aria-pressed")) node.click(); else { node.value = value; changed(node); }
      }
      current.before.clear(); current.offers.clear();
      const list = panel?.querySelector(".sigmund-work-offers"); if (list) { list.replaceChildren(); list.hidden = true; }
      buttons(); tell(words().undone);
      window.dispatchEvent(new CustomEvent("danzstak:sigmund-undone"));
    };
    // The action he was in the middle of lets go first (its last step runs before this one).
    setTimeout(back, 0);
  }

  window.danzstakSigmundDriver = { run, stop, undoAll, putBack, wrote, label: name => { const node = boxNamed(name); return node ? labelOf(node) : name; }, check, open: openPanel, close: () => shut(false), say: value => tell(translate(value)), slot: () => panel?.querySelector(".sigmund-work-slot") || null, actions: Object.freeze(Object.keys(ACTIONS)) };
})();
