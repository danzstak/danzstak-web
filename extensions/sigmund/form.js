"use strict";
// Runs in the open page only after the member taps Fill. It types into empty text boxes the member can see, picks a choice
// their EPK answers, puts in a photo they tapped, and turns the form's page when they tap Next page. It never presses
// Submit or anything like it (press() below is the only click there is). What he did can be undone at once.
(root => {
  if (root.sigmundForm) return;
  const match = root.sigmundMatch, TEXT = /^(text|email|tel|url|textarea)$/;
  const FIELDS = "input,textarea,select,[contenteditable='true'],[contenteditable=''],[role='radio'],[role='checkbox'],[role='listbox']";
  let filled = [], yours = [], marks = [], lastMode = "";
  const wait = ms => new Promise(done => setTimeout(done, ms));
  function kind(field) {
    if (field.tagName === "TEXTAREA") return "textarea";
    if (field.tagName === "SELECT") return "select";
    // A box that opens its own list wants a pick from it, not typed words: the member's.
    if (field.tagName === "INPUT") return /^(list|both)$/.test(field.getAttribute("aria-autocomplete") || "") && TEXT.test(field.type) ? "listbox" : field.type;
    return field.isContentEditable ? "editor" : field.getAttribute("role") || "";
  }
  const isChoice = field => /^(radio|checkbox)$/.test(kind(field)), native = field => field.tagName === "INPUT", isOn = field => native(field) ? field.checked : field.getAttribute("aria-checked") === "true";
  // A box nobody can see could take a member's phone number without them knowing: it is left alone.
  // What a person could click: the thing on top at its own middle. BMI's pop-up (owner's first try, 1 Jan 2027) isn't read by the usual signs alone: older pop-ups keep
  // aria-hidden on while they are open, or hang in a wrapper of no height. Kept for one look at the page.
  let looks = null; const look = () => { if (!looks) { looks = { hit: new Map(), open: new Map(), front: undefined }; queueMicrotask(() => { looks = null; }); } return looks; };
  function hit(node) {
    const { hit: had } = look(); if (had.has(node)) return had.get(node); const box = node.getBoundingClientRect(), top = box.width > 0 && box.height > 0 ? document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2) : null;
    const yes = Boolean(top) && (top === node || node.contains(top) || top.closest("label")?.control === node); had.set(node, yes); return yes;
  }
  const CONTROLS = "input,textarea,select,button,[role='button'],[role='combobox'],[role='textbox']", open = box => { const { open: had } = look(); if (!had.has(box)) had.set(box, [...box.querySelectorAll(CONTROLS)].some(hit)); return had.get(box); };
  // A pop-up lies over the page and has several things to press. One box alone under that sign may be a trap for programs, so it stays left out.
  function popup(box) { if ([...box.querySelectorAll(CONTROLS)].filter(hit).length < 2) return false; for (let up = box; up && up !== document.body; up = up.parentElement) if (floats(up)) return true; return false; }
  // Hidden by a sign only, or for real? inert always counts: nobody can click there.
  function veiled(field) { if (field.closest("[inert]")) return true; for (let box = field.closest("[aria-hidden='true']"); box; box = box.parentElement?.closest("[aria-hidden='true']")) if (!popup(box)) return true; return false; }
  // A pop-up with a form of its own over a greyed page: what lies behind it isn't this form. Returns the pop-up, or null.
  const floats = node => /^(fixed|absolute)$/.test(getComputedStyle(node).position);
  function front() {
    const now = look(); if (now.front !== undefined) return now.front; now.front = null;
    for (const [x, y] of [[.5, .5], [.02, .02], [.98, .02], [.02, .98], [.98, .98]]) {
      for (let node = document.elementFromPoint(innerWidth * x, innerHeight * y); node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        const at = node.getBoundingClientRect(); if (!floats(node) || at.width < innerWidth * .9 || at.height < innerHeight * .9) continue;
        const inside = [...document.querySelectorAll("input:not([type='checkbox']):not([type='hidden']),textarea,select")].filter(hit); if (!inside.length || [...document.querySelectorAll(CONTROLS)].every(other => node.contains(other))) continue;
        let box = null; if (node.contains(inside[0])) box = node; else for (let up = inside[0].parentElement; up && up !== document.body; up = up.parentElement) if (floats(up) && !up.contains(node)) box = up;
        if (box) return now.front = box;
      }
    }
    return null;
  }
  const behind = field => { const over = front(); return Boolean(over) && !over.contains(field) && !hit(field); };
  function seen(field) {
    if (!field.checkVisibility?.({ opacityProperty: true, visibilityProperty: true, checkOpacity: true, checkVisibilityCSS: true })) return false;
    const box = field.getBoundingClientRect();
    if (box.width < 12 || box.height < 10 || box.right + scrollX <= 0 || box.bottom + scrollY <= 0 || box.left + scrollX >= Math.max(document.documentElement.scrollWidth, innerWidth)) return false;
    for (let node = field; node && node !== document.body; node = node.parentElement) {
      const style = getComputedStyle(node);
      if (Number(style.opacity) < 0.1 || style.clipPath !== "none" && /inset\((50|100)%/.test(style.clipPath) || style.clip !== "auto" && /rect\((0|1)px,? (0|1)px,? (0|1)px,? (0|1)px\)/.test(style.clip)) return false;
      if (node !== field && style.overflow !== "visible") { const frame = node.getBoundingClientRect(); if ((frame.width < 4 || frame.height < 4) && !open(node)) return false; }
    }
    return !veiled(field) && !behind(field);
  }
  // Forms often hide the real round button or file box and draw their own: then its label, or the drop area, must be in view.
  function shown(field) {
    if (seen(field)) return true;
    if (!native(field) || !/^(radio|checkbox|file)$/.test(field.type) || veiled(field) || behind(field)) return false;
    if ([...(field.labels || [])].some(seen)) return true;
    for (let node = field.parentElement, up = 0; field.type === "file" && node && up < 3 && node.tagName !== "FORM" && node !== document.body; node = node.parentElement, up += 1) if (seen(node) && words(node) && node.querySelectorAll("input,textarea,select").length === 1) return true;
    return false;
  }
  const words = node => { if (!node) return ""; const copy = node.cloneNode(true); copy.querySelectorAll("input,textarea,select,button,script,style,option").forEach(part => part.remove()); return copy.textContent.replace(/\s+/g, " ").trim().slice(0, 300); };
  // BMI prints a "Help tip:" inside its questions, in red: help for a person, never part of the question's name.
  const tipless = text => text.replace(/\s*help tip\s*:.*$/i, "").trim();
  const byIds = ids => String(ids || "").split(/\s+/).filter(Boolean).map(id => words(document.getElementById(id))).filter(Boolean).join(" ");
  function near(field) {
    for (let node = field, up = 0; node && up < 3 && node.tagName !== "FORM" && node !== document.body; node = node.parentElement, up += 1) {
      for (let before = node.previousSibling; before; before = before.previousSibling) {
        if (before.nodeType === 1 && (before.matches("input,textarea,select,button") || before.querySelector("input,textarea,select"))) return "";
        const text = before.nodeType === 3 ? before.textContent.replace(/\s+/g, " ").trim() : before.nodeType === 1 ? words(before) : "", said = tipless(text);
        if (said) return said.length <= 120 ? said : "";
      }
    }
    return "";
  }
  // A round button with its name after it, not tied to it: what follows, up to the next thing to fill in.
  function following(field) {
    for (let node = field, up = 0; node && up < 2 && node.tagName !== "FORM" && node !== document.body; node = node.parentElement, up += 1) for (let after = node.nextSibling; after; after = after.nextSibling) {
      if (after.nodeType === 1 && after.matches("input,textarea,select,button")) return ""; const said = after.nodeType === 3 ? tipless(after.textContent.replace(/\s+/g, " ").trim()) : after.nodeType === 1 ? tipless(words(after)) : ""; if (said) return said.length <= 120 ? said : "";
    }
    return "";
  }
  const labelOf = field => tipless([...(field.labels || [])].map(words).filter(Boolean).join(" ")) || byIds(field.getAttribute("aria-labelledby")) || String(field.getAttribute("aria-label") || "").trim() || (/^(radio|checkbox)$/.test(field.type) ? following(field) : "") || near(field) || String(field.placeholder || "").trim() || String(field.name || field.id || "").trim();
  // Everything the page says about the box: any of it naming a password, card or ID makes it the member's.
  const about = field => [labelOf(field), field.name, field.id, field.placeholder, field.getAttribute("aria-label"), field.autocomplete, byIds(field.getAttribute("aria-describedby"))].filter(value => typeof value === "string").join(" | ");
  // Choices that answer one question are one item: the same name, or a group of their own with no text box in it.
  function together(field, all) {
    const type = kind(field), same = other => kind(other) === type, box = field.closest("[role='radiogroup'],[role='group'],[role='list'],fieldset");
    const inBox = box ? all.filter(other => box.contains(other)) : [];
    if (inBox.length > 1 && inBox.every(same)) return { box, fields: inBox };
    // The box beside "Other" belongs to the same question (Kosmos Festival's Google form, 26 Dec 2026: DJ, Live act or Other came out as separate questions).
    const picks = inBox.filter(same), rest = inBox.filter(other => !same(other));
    if (picks.length > 1 && rest.length === 1 && TEXT.test(kind(rest[0])) && /^(other|altro|altra|autre|otro|otra)\b/.test(match.plain(labelOf(rest[0])))) return { box, fields: picks, other: rest[0] };
    const named = native(field) && field.name ? all.filter(other => same(other) && other.name === field.name && other.form === field.form) : [field];
    let around = named.length > 1 ? field.parentElement : null; while (around && !named.every(other => around.contains(other))) around = around.parentElement;
    return { box: around, fields: named };
  }
  function asked(box, field) {
    if (!box) return "";
    const heading = field.closest("[role='listitem']")?.querySelector("[role='heading']");
    return tipless(words(box.querySelector("legend"))) || byIds(box.getAttribute("aria-labelledby")) || String(box.getAttribute("aria-label") || "").trim() || (heading ? words(heading) : "") || near(box);
  }
  const optionText = field => native(field) ? labelOf(field) : String(field.getAttribute("aria-label") || "").trim() || byIds(field.getAttribute("aria-labelledby")) || words(field);
  const usable = field => TEXT.test(kind(field)) && !field.disabled && !field.readOnly && !field.closest("[role='search']");
  function put(field, value) {
    const proto = field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(field, value);
    for (const name of ["input", "change"]) field.dispatchEvent(new Event(name, { bubbles: true }));
  }
  // The only clicks he ever makes: on a choice (a round button or a tick box), on the form's own Next button, or on Start beside the next step of a release.
  function press(node, what) { if (what === "choice" ? isChoice(node) : what === "next" ? node === nextButton() : what === "start" && node === steps()?.node) node.click(); }
  function mark(field, color) { marks.push({ field, outline: field.style.outline, offset: field.style.outlineOffset }); field.style.outline = `3px solid ${color}`; field.style.outlineOffset = "2px"; }
  function unmark(only) { for (const { field, outline, offset } of marks) if (!only || field === only) { field.style.outline = outline; field.style.outlineOffset = offset; } marks = only ? marks.filter(item => item.field !== only) : []; }
  const here = item => item.fields.some(field => field.isConnected && shown(field));
  function answered({ field, fields }) {
    const type = kind(field);
    if (isChoice(field)) return fields.some(isOn);
    if (type === "select") return field.selectedIndex > 0;
    if (type === "file") return field.files.length > 0;
    if (type === "editor") return Boolean(field.textContent.trim());
    if (type === "listbox" && !native(field)) return [...field.querySelectorAll("[role='option']")].findIndex(option => option.getAttribute("aria-selected") === "true") > 0;
    return Boolean(String(field.value || "").trim());
  }
  const every = () => [...document.querySelectorAll(FIELDS)].filter(field => !/^(hidden|submit|button|reset|image|search)$/.test(kind(field)) && !(isChoice(field) && !native(field) && field.querySelector("input")));

  // The form's own Next button: one, in view, and not a submit button. Never where the page asks for money, a password or a
  // signature, or says that going on means agreeing. "Continue" is left out: on some forms it sends.
  const NEXT = /^(next|next page|next step|next section|avanti|successivo|successiva|pagina successiva|prossima pagina|suivant|suivante|page suivante|etape suivante|siguiente|pagina siguiente|siguiente pagina|siguiente paso)$/;
  const SENDS = /\b(submit|send|pay|buy|order|checkout|publish|post|accept|agree|sign|confirm|delete|login|register|invia|paga|accetta|envoyer|payer|accepter|enviar|pagar|aceptar)\b/;
  const AGREES = /\b(by|cliccando|premendo|continuando|proseguendo|en (cliquant|continuant|poursuivant)|al (hacer clic|pulsar|continuar))\b[^.]{0,90}\b(agree|accept|consent|accett|acconsent|accept|consen|acept)/;
  const saysNext = node => NEXT.test(match.plain(String(node.tagName === "INPUT" ? node.value : words(node) || node.getAttribute("aria-label") || "").replace(/[^\p{L}\s]/gu, " ")));
  const goes = () => [...document.querySelectorAll("button,input[type='button'],input[type='submit'],[role='button'],a")].some(node => saysNext(node) && seen(node));
  function nextButton() {
    const fields = every(); if (fields.filter(shown).some(field => field.type === "password" || /^cc-/.test(field.autocomplete || "") || match.stops(about(field)))) return null;
    const buttons = [...document.querySelectorAll("button,input[type='button'],[role='button']")].filter(node => {
      if (!saysNext(node)) return false;
      if ([node.getAttribute("aria-label"), node.title, node.name, node.id, node.value].some(value => typeof value === "string" && SENDS.test(match.plain(value)))) return false;
      if (node.disabled || node.getAttribute("aria-disabled") === "true" || !seen(node)) return false;
      if (node.tagName === "BUTTON" && node.type !== "button" && node.form) return false;
      return !(node.tagName === "A" && node.hasAttribute("href") && !node.getAttribute("href").startsWith("#")) && !node.closest("a[href]:not([href^='#'])");
    });
    const inForm = buttons.filter(node => { const form = node.closest("form"); return form && fields.some(field => form.contains(field)); });
    const found = inForm.length ? inForm : fields.length && !fields.some(field => field.closest("form")) ? buttons : [];
    if (found.length !== 1) return null;
    return AGREES.test(match.plain((found[0].closest("form") || document.body).innerText)) ? null : found[0];
  }

  // A long box he could write with the member in the chat (owner 26 Dec 2026: "the bot should be able to write some of these"): never a fee, a link, an agreement or anything private.
  const writable = ({ field, label }) => /^(textarea|editor)$/.test(kind(field)) && Boolean(label) && !match.yours(label) && !match.yours(about(field)) && !/\b(links?|urls?|website|sito|enlaces?|liens?|cachet|compenso|tarifa|honorarios|costs?|rate)\b/.test(match.plain(label));
  function state(reason = "") {
    // A box the member has answered since is off the list. One on a page the form has thrown away can't be checked any more.
    yours = yours.filter(item => { if (!item.field.isConnected || !answered(item)) return true; unmark(item.field); return false; });
    return { ok: !reason, reason, mode: lastMode, next: Boolean(nextButton()), goes: goes(), filled: filled.map(item => ({ label: item.label, value: item.value, away: !here(item), wrote: item.wrote === true, trouble: item.trouble || "" })), yours: yours.map(item => ({ label: item.label, away: !here(item), types: item.types || [], write: writable(item), trouble: item.trouble || "" })) };
  }
  const photoTypes = (field, label) => match.photo(label) && !match.yours(about(field)) ? ["image/jpeg", "image/png"].filter(type => { const takes = (field.accept || "").toLowerCase().split(",").map(part => part.trim()).filter(Boolean); return !takes.length || takes.some(part => part === type || part === "image/*" || part === "*/*" || (type === "image/jpeg" ? [".jpg", ".jpeg"] : [".png"]).includes(part)); }) : [];

  // The site checks who is there, or warns: that is the member's to answer. A box they solved already, or a badge that asks nothing, doesn't count.
  const WARNS = /\b(verify (that )?you are (a )?human|are you (a )?(human|robot)|not a robot|unusual (activity|traffic)|automated (access|activity|requests|queries)|access denied|account (has been |is )?(locked|suspended))\b/;
  function checked() {
    if ([...document.querySelectorAll("[name='g-recaptcha-response'],[name='h-captcha-response'],[name='cf-turnstile-response']")].some(box => box.value)) return false;
    const big = node => { const at = node.getBoundingClientRect(); return at.width > 50 && at.height > 30 && node.checkVisibility({ opacityProperty: true, visibilityProperty: true }); };
    return [...document.querySelectorAll("iframe[src]")].some(frame => /recaptcha\/(api2|enterprise)|hcaptcha\.com|challenges\.cloudflare\.com|arkoselabs|funcaptcha/i.test(frame.src) && !/size=invisible/i.test(frame.src) && big(frame))
      || [...document.querySelectorAll("h1,h2,[role='alert'],[role='dialog'],[role='alertdialog']")].some(node => big(node) && WARNS.test(match.plain(node.innerText)));
  }
  // A list with a search box over it (the works a member has there) is no form: he waits for the real one and leaves the box alone.
  const SEEK = /\b(search|filter|find|cerca|filtra|trova|recherche|rechercher|filtrer|buscar|filtrar)\b/, CLEAR = /\b(reset|clear|cancella|azzera|effacer|reinitialiser|borrar|limpiar)\b/, SONG = /\b(title|titolo|titre|titulo|song|track|work|piece|composition|recording|isrc|iswc|brano|opera|chanson|oeuvre|cancion|obra)\b/;
  function searches(field) {
    if (field.closest("[role='search']") || SEEK.test(match.plain(`${labelOf(field)} ${field.placeholder || ""}`))) return true; const said = node => match.plain(node.tagName === "INPUT" ? node.value : words(node) || node.getAttribute("aria-label") || "");
    let owner = field.form || field.parentElement; const pressed = () => [...owner.querySelectorAll("button,input[type='button'],input[type='submit'],[role='button']")].filter(seen); while (!field.form && owner && owner !== document.body && !pressed().length) owner = owner.parentElement;
    const buttons = owner ? pressed().map(said).filter(Boolean) : []; return buttons.some(text => SEEK.test(text)) && buttons.every(text => SEEK.test(text) || CLEAR.test(text));
  }
  // A page that only lists the steps of a release, each with its own Start (TuneCore's "Create Single", the owner's screen, 1 Jan 2027). Never one that sells something.
  const START = /^(start|begin|inizia|commencer|demarrer|empezar|comenzar|iniciar)$/, SELLS = /[$€£]|\b(trial|upgrade|plans?|subscri\w*|buy|pay|cart|checkout|unlimited|pro|premium|publishing)\b/i;
  const STEP = /^(\d+ )?(release details|stores?( and| &)? social platforms|stores|tracks?|track details|artwork|cover art)$/; // a title that isn't marked as a heading
  function steps() {
    if (every().filter(shown).some(field => field.type === "password" || !searches(field) && TEXT.test(kind(field)))) return null;
    for (const node of document.querySelectorAll("button,[role='button'],a[href]")) {
      if (!START.test(match.plain((words(node) || node.getAttribute("aria-label") || "").replace(/[^\p{L}\s]/gu, " "))) || node.disabled || node.getAttribute("aria-disabled") === "true" || node.type === "submit" && node.form || !seen(node)) continue;
      if (node.tagName === "A" && new URL(node.href, location.href).origin !== location.origin) continue;
      const HEAD = "h1,h2,h3,h4,h5,[role='heading']", named = box => words(box.querySelector(HEAD)) || [words(box), ...String(box.innerText || "").split("\n").map(line => line.trim())].find(line => STEP.test(match.plain(line))) || ""; let card = node.parentElement; while (card && card !== document.body && !named(card)) card = card.parentElement; if (!card || card === document.body || SELLS.test(card.innerText)) continue;
      const step = named(card).replace(/^\d+[.)]?\s*/, "").slice(0, 60), head = [...document.querySelectorAll("h1")].find(seen); if (step) return { node, step, page: head ? words(head).slice(0, 60) : "" };
    }
    return null;
  }
  const where = () => { const at = steps(); return at ? { step: at.step, page: at.page } : null; };
  async function begin() { const at = steps(); if (!at) return false; press(at.node, "start"); for (let tries = 0; tries < 50; tries += 1) { await wait(100); if (!at.node.isConnected || !seen(at.node) || every().filter(shown).some(field => TEXT.test(kind(field)) && !searches(field))) { await wait(400); return true; } } return false; }
  // Has the page moved on since he last looked (a pop-up, the next step)? Counted by the boxes in view, never by what is in them.
  let known = null; const sight = () => every().filter(shown);
  function watch(first) { const now = sight(); if (first || !known) { known = new Set(now); return false; } return now.length > 0 && now.some(field => !known.has(field)); }
  // For the builder, when he finds nothing: the boxes and what kept him from them. Their own labels (the panel takes out the member's words), never what is in them.
  function report() {
    const why = field => shown(field) ? "ok" : field.closest("[inert]") ? "inert" : !field.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ? "not drawn" : veiled(field) ? "aria-hidden" : behind(field) ? "behind a pop-up" : hit(field) ? "on top, still skipped" : "covered, cut off or tiny";
    const frames = [...document.querySelectorAll("iframe")].filter(frame => frame.getBoundingClientRect().height > 60).map(frame => { let count = "another site's"; try { count = `${frame.contentDocument.querySelectorAll(FIELDS).length} boxes`; } catch { /* closed to him */ } return count; });
    return { boxes: every().slice(0, 60).map(field => ({ kind: kind(field), label: labelOf(field).slice(0, 80), why: why(field) })), frames, popup: Boolean(front()), buttons: goes() };
  }
  const LIST = "[role='grid'],[role='table'],table:has(th)";
  function ready() {
    if (checked()) return "check"; const fields = every().filter(shown); if (fields.some(field => field.type === "password")) return "";
    const rest = fields.filter(field => !isChoice(field) && !field.disabled && !field.readOnly && !field.closest(LIST) && !searches(field)), owners = new Map(); for (const field of rest) { const owner = field.form || document; owners.set(owner, [...(owners.get(owner) || []), field]); }
    const works = [...document.querySelectorAll(LIST)].some(list => seen(list) && list.querySelector("a[href],input[type='checkbox'],button"));
    if ([...owners.values()].some(list => list.length >= (works ? 4 : 2) && list.some(field => SONG.test(match.plain(labelOf(field)))))) return "form";
    return !rest.length && [...document.querySelectorAll("iframe[src]")].some(frame => { const at = frame.getBoundingClientRect(); return at.width > 400 && at.height > 300 && seen(frame); }) ? "frame" : "";
  }
  async function fill({ act, release, royalty, music, mode, keep = false }) {
    if (/^(royalty|music)$/.test(mode) && checked()) return state("check");
    // Tapped again: the boxes in view are done afresh, and photos and other pages stay as they are.
    lastMode = mode; unmark(); const afresh = item => !keep && here(item) && !item.file; filled = [...filled.filter(item => !afresh(item)), ...takeBack(filled.filter(afresh))]; yours = yours.filter(item => !here(item));
    if (keep) filled.filter(here).forEach(item => mark(item.field, "#15803d")); const fields = every(), all = fields.filter(shown).filter(field => mode !== "royalty" || !(isChoice(field) && field.closest("table,[role='grid'],[role='table']"))), had = filled.length + yours.length; if (mode === "royalty" && all.length && all.every(searches)) return state("none");
    // One form only: the one he can answer most of, never the newsletter box in the footer.
    const forms = new Map();
    for (const field of all) { const owner = field.form || field.closest("form") || document; if (!forms.has(owner)) forms.set(owner, []); forms.get(owner).push(field); }
    const plan = list => {
      const done = new Set(), items = [];
      for (const field of list) {
        if (done.has(field)) continue;
        const type = kind(field), group = isChoice(field) ? together(field, list) : { box: null, fields: [field] }; group.fields.forEach(other => done.add(other)); if (group.other) done.add(group.other);
        const label = (group.fields.length > 1 || type === "radio") && asked(group.box, field) || (isChoice(field) ? optionText(field) : labelOf(field)), item = { field, fields: group.fields, label, value: "" }; items.push(item);
        if (group.fields.some(other => match.yours(about(other)) || /^(cc-|one-time-code|bday|sex|new-password|current-password|username)/.test(other.autocomplete || "")) || match.yours(label)) continue;
        if (isChoice(field) && group.fields.length > 1 || type === "select") {
          const options = type === "select" ? [...field.options].map(option => option.disabled || !option.value ? "" : option.text.trim()) : group.fields.map(optionText);
          const found = mode === "music" ? match.musical(label, options, music.rows) : match.choose(label, options, act, type === "checkbox" || field.multiple === true, Boolean(group.other && !group.other.value && !group.other.disabled));
          if (!field.disabled && !group.fields.some(other => other.disabled)) Object.assign(item, { fact: found.fact, picks: found.picks, other: found.write ? group.other : null, write: found.write || "", value: found.write || found.picks.map(at => options[at]).join(", ") });
          continue;
        }
        const day = mode === "music" && type === "date" && !field.disabled && !field.readOnly; if (!usable(field) && !day) continue;
        const found = mode === "music" ? match.musical(label, null, music.rows, day, field.placeholder) : mode === "royalty" ? match.royal(label, royalty) : match.answer(label, type, act, release, mode), most = match.limit(`${label} | ${field.placeholder || ""} | ${byIds(field.getAttribute("aria-describedby"))}`, field.maxLength);
        Object.assign(item, { fact: found.fact, value: found.values.find(value => match.fits(value, most) && (type === "textarea" || !value.includes("\n"))) || "" });
      }
      return items;
    };
    const best = [...forms.values()].map(plan).sort((a, b) => b.filter(item => item.value).length - a.filter(item => item.value).length || b.length - a.length)[0] || [];
    if (!best.length) return state(had ? "" : fields.length > 2 ? "next" : document.querySelector("iframe") ? "frame" : "none");
    if (best.some(item => kind(item.field) === "password")) return state("sign-in");
    // Real forms split a phone over an area code and a number, and ask for a mailing address: his one phone line and the
    // act's hometown (or the city of an event) fit neither, so those boxes are the member's.
    const asks = pattern => best.some(item => pattern.test(match.plain(item.label))), split = asks(/\b(area|country) code\b/), address = asks(/\b(street|address line|postal|zip|postcode|state|province|country|venue|event)\b/), mailing = asks(/\b(street|address line|postal|zip|postcode|venue|event)\b/);
    for (const item of best) if (split && item.fact === "bookingPhone" || address && item.fact === "hometown" && /^(city|town|citta|ville|ciudad)\b/.test(match.plain(item.label)) || mailing && item.fact === "country") item.value = "";
    // A page the form drew again has new boxes: his own words in them are still his to undo.
    // One song, one writer: a second row of writer boxes stays empty.
    const once = new Set(); if (/^(royalty|music)$/.test(mode)) for (const item of best) if (item.value) { if (once.has(item.fact)) item.value = ""; else once.add(item.fact); }
    const page = best.map(item => item.label).join("|"), gone = [...filled, ...yours].filter(item => item.page === page && !item.field.isConnected); filled = filled.filter(item => !gone.includes(item)); yours = yours.filter(item => !gone.includes(item));
    for (const { field, fields, label, fact = "", value, picks, other, write } of best) {
      const item = { field, fields, label: label.slice(0, 120), fact, value, page, ...(write ? { other, write } : {}) };
      if (answered(item)) { const mine = TEXT.test(kind(field)) && gone.find(old => old.label === item.label && old.value === field.value); if (mine && !filled.some(old => old.field === field)) { filled.push({ ...item, value: mine.value }); mark(field, "#15803d"); } continue; } // the member's own words stay
      if (value && await place(item, picks)) { filled.push(item); mark(field, "#15803d"); continue; }
      item.value = ""; if (kind(field) === "file") item.types = photoTypes(field, item.label);
      yours.push(item); mark(field, "#ff5a1f");
    }
    return state();
  }
  const choice = (field, on) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "checked").set.call(field, on); for (const name of ["input", "change"]) field.dispatchEvent(new Event(name, { bubbles: true })); };
  const select = (field, picked) => { [...field.options].forEach((option, at) => { option.selected = picked.includes(at); }); for (const name of ["input", "change"]) field.dispatchEvent(new Event(name, { bubbles: true })); };
  async function place(item, picks) {
    const { field, fields, value } = item;
    if (!picks) { put(field, value); return true; }
    if (kind(field) === "select") { item.was = [...field.options].flatMap((option, at) => option.selected ? [at] : []); item.picks = picks; select(field, picks); return true; }
    item.picks = picks; for (const at of picks) press(fields[at], "choice");
    for (let tries = 0; tries < 5 && !picks.every(at => isOn(fields[at])); tries += 1) await wait(60);
    if (picks.every(at => isOn(fields[at]))) { if (item.write) put(item.other, item.write); return true; }
    for (const at of picks) if (isOn(fields[at])) press(fields[at], "choice"); // half an answer is none
    return false;
  }
  // Takes back only what he did; an answer the member changed since stays as they left it. Returns what he couldn't undo:
  // a box on a page the form threw away, a round button drawn by the site, a photo the site has already taken.
  function takeBack(items) {
    return items.filter(({ field, fields, value, picks, was, file, other, write }) => {
      if (!field.isConnected) return true;
      if (file) { if (!field.files.length) return true; if (field.files[0].name === file.name && field.files[0].size === file.size) { field.value = ""; for (const name of ["input", "change"]) field.dispatchEvent(new Event(name, { bubbles: true })); } return false; }
      if (kind(field) === "select") { if ([...field.options].every((option, at) => option.selected === picks.includes(at))) select(field, was); return false; }
      if (picks) {
        if (write && other.value === write) put(other, "");
        if (!fields.every((each, at) => isOn(each) === picks.includes(at))) return false;
        for (const at of picks) { if (kind(field) === "radio" && !native(field)) return true; if (kind(field) === "radio") choice(fields[at], false); else press(fields[at], "choice"); }
        return false;
      }
      if (field.value === value) put(field, ""); return false;
    });
  }
  function undo() { filled = takeBack(filled); yours = []; unmark(); return state(); }
  // A photo the member tapped, into the box they tapped it for. Some sites upload it at once.
  function attach(index, photo) {
    const item = yours[index]; if (!item?.types?.includes(photo.type) || !item.field.isConnected || item.field.files.length) return state();
    const bytes = Uint8Array.from(atob(photo.data), letter => letter.charCodeAt(0)), file = new File([bytes], photo.name, { type: photo.type }), hold = new DataTransfer(); hold.items.add(file);
    item.field.files = hold.files; Object.assign(item, { file, value: photo.name }); yours.splice(index, 1); filled.push(item); unmark(item.field); mark(item.field, "#15803d");
    for (const name of ["input", "change"]) item.field.dispatchEvent(new Event(name, { bubbles: true }));
    return state();
  }
  async function next() {
    const node = nextButton(), before = every().filter(shown); state();
    if (node) {
      press(node, "next");
      for (let tries = 0; tries < 30; tries += 1) { await wait(100); const now = every().filter(shown); if (now.length !== before.length || now.some((field, at) => field !== before[at])) { await wait(300); return { ...state(), moved: true }; } }
    }
    return { ...state(), moved: false };
  }
  function show(list, index) { const field = (list === "filled" ? filled : yours)[index]?.field; if (!field?.isConnected || !shown(field)) return false; field.scrollIntoView({ block: "center" }); field.focus({ preventScroll: true }); return true; }
  // Same as last time (owner 1 Jan 2027: "it should remember the last one it did and ask to use the same info", "use the same as
  // last time"). What the form's text boxes and lists hold now, the member's own words too; never a private box.
  const mine = field => match.yours(labelOf(field)) || match.yours(about(field)) || match.stops(about(field)) || field.type === "password" || /^(cc-|one-time-code|bday|sex|new-password|current-password|username)/.test(field.autocomplete || "");
  const keepable = field => (usable(field) || kind(field) === "select" && !field.disabled) && !mine(field);
  function answers() {
    const out = [], had = new Set();
    for (const field of every().filter(shown).filter(keepable)) {
      const label = labelOf(field).slice(0, 120), key = match.plain(label); if (!key || had.has(key)) continue;
      const value = kind(field) === "select" ? (field.selectedIndex > 0 ? field.options[field.selectedIndex].text.trim() : "") : String(field.value || "").trim();
      if (!value || value.length > 1000) continue; had.add(key); out.push({ label, value }); if (out.length >= 60) break;
    }
    return out;
  }
  // Puts last time's answers into the empty boxes with the same question. What the member wrote since stays; all of it undoes.
  async function again(list) {
    unmark(); const last = new Map((Array.isArray(list) ? list : []).filter(item => typeof item?.label === "string" && typeof item?.value === "string").map(item => [match.plain(item.label), item.value]));
    for (const field of every().filter(shown).filter(keepable)) {
      const label = labelOf(field), value = last.get(match.plain(label)), item = { field, fields: [field], label: label.slice(0, 120), value, page: "again" };
      if (!value || answered(item)) continue;
      if (kind(field) === "select") { const at = [...field.options].findIndex(option => !option.disabled && option.value && option.text.trim() === value); if (at < 0) continue; await place(item, [at]); }
      else { if (field.maxLength > 0 && value.length > field.maxLength || kind(field) !== "textarea" && value.includes("\n")) continue; put(field, value); }
      filled.push(item); mark(field, "#15803d");
    }
    return state();
  }
  // A button that sends the form, for keep.js: it keeps the answers for next time when the member presses it.
  const sends = node => Boolean(node) && SENDS.test(match.plain(node.tagName === "INPUT" ? node.value : words(node) || node.getAttribute("aria-label") || ""));
  // What works.js uses when the member gave Sigmund a job: the same boxes, the same guards. What he adds is undone with the rest.
  const add = item => { yours = yours.filter(other => other.field !== item.field); unmark(item.field); filled.push(item); mark(item.field, "#15803d"); };
  root.sigmundForm = { fill, watch, report, ready, where, begin, again, answers, sends, undo, show, state, attach, next, parts: { every, shown, seen, kind, isChoice, labelOf, optionText, together, asked, about, usable, words, answered, place, put, mark, add, next: nextButton, popup, checked, help: field => `${byIds(field.getAttribute("aria-describedby"))} ${field.placeholder || ""}`.trim(), open: () => { state(); return yours.filter(here); }, done: () => filled.filter(here), drop: (item, trouble) => { filled = filled.filter(other => other !== item); unmark(item.field); yours.push({ ...item, value: "", fact: "", trouble }); mark(item.field, "#ff5a1f"); } } };
})(globalThis);
