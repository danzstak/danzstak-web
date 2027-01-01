"use strict";
// One look at the page Sigmund works on, and the few things he may do there (docs/tasks/76-browser-control.md). In the page only between the
// member's Start and Stop. He never sends, posts, pays, signs in or agrees: a button that could is not even on his list, and aim() and ready()
// check again. The mouse and the keys themselves are in hands.js, outside the page; this file only says where, and stops a press that would land
// on something else or send a form (owner 27 Dec 2026: "sigmund needs browser and keyboard controls to take over the process").
(root => {
  if (root.sigmundWorks) return;
  const match = root.sigmundMatch, form = root.sigmundForm, { every, shown: inView, seen, kind, isChoice, labelOf, optionText, together, asked, about, usable, words, answered, place, mark, add, next } = form.parts;
  const native = field => field.tagName === "INPUT", isOn = field => native(field) ? field.checked : field.getAttribute("aria-checked") === "true";
  const flat = (text, most) => String(text || "").replace(/\s+/g, " ").trim().slice(0, most);
  const NEVER = /\b(submit|send|pay|buy|order|checkout|cart|basket|donate|subscribe|unsubscribe|publish|post|share|follow|like|accept|agree|allow|consent|sign|confirm|delete|remove|cancel|reset|clear|log ?(in|out)|sign ?(in|up|out)|register|create account|download|upload|continue|yes|ok|save|finish|done|invia|paga|compra|acquista|accetta|accetto|conferma|elimina|annulla|accedi|registrati|iscriviti|scarica|salva|continua|envoyer|payer|acheter|commander|accepter|confirmer|supprimer|annuler|connexion|connecter|inscrire|telecharger|enregistrer|continuer|enviar|pagar|comprar|aceptar|confirmar|eliminar|cancelar|acceder|entrar|registrarse|descargar|guardar|continuar)\b/;
  // A link only opens a page, so "Submit your music" is fine there; one that could change or cost something is not.
  const COSTS = /\b(log ?out|sign ?out|delete|unsubscribe|checkout|cart|basket|pay|buy|donate|download|confirm|cancel|accept|esci|elimina|paga|compra|acquista|scarica|annulla|deconnexion|supprimer|payer|acheter|telecharger|annuler|salir|cerrar sesion|eliminar|pagar|comprar|descargar|cancelar)\b/;
  const names = node => [node.tagName === "INPUT" ? node.value : words(node) || node.innerText, node.getAttribute("aria-label"), node.title, node.name, node.id].filter(text => typeof text === "string" && text.trim());
  // A drop-down the site draws itself over a real list it hides (BMI's Role, Affiliation): the real list is the box, and the drawn one shows what was picked.
  const SKIN = /\b(select2|chosen|selectize|select-?box|dropdown|ui-select)/i, skin = field => field.tagName === "SELECT" && paper && !field.disabled ? [field.nextElementSibling, field.previousElementSibling].find(node => node && !node.matches("input,select,label") && SKIN.test(node.className) && seen(node)) || null : null, shown = field => inView(field) || Boolean(skin(field)); let paper = false;
  const fields = () => every().filter(shown), typing = list => list.some(field => usable(field) || /^(select|editor|password)$/.test(kind(field)));
  // Beside empty boxes, a button with one of these could send them too.
  const SENDS = /\b(apply|request|enter|go|book|complete|join|search|candidati|candidatura|richiedi|postuler|candidater|demander|solicitar|postular|pedir)\b/;
  // Closing a window that covers the page, or saying no to its cookies. Never yes.
  const CLOSES = /^(x|×|✕|close|close (dialog|popup|window|banner|menu)|dismiss|skip|not now|no thanks|reject( all)?( cookies)?|decline( all)?( cookies)?|refuse( all)?|(only|use) necessary( cookies)?( only)?|necessary( cookies)? only|essential( cookies)? only|chiudi|rifiuta( tutto| tutti)?|solo (i )?necessari|no grazie|fermer|refuser( tout)?|tout refuser|continuer sans accepter|non merci|cerrar|rechazar( todo| todas)?|solo necesarias|no gracias)$/;
  const isMenu = node => /^(combobox|listbox)$/.test(node.getAttribute("role") || "") && !/^(INPUT|SELECT)$/.test(node.tagName), isOption = node => node.getAttribute("role") === "option", opens = node => isMenu(node) || node.tagName === "SUMMARY" || node.getAttribute("role") === "tab" || node.hasAttribute("aria-expanded");
  const menuName = node => flat(labelOf(node) || asked(node.parentElement, node), 100), clean = node => names(node).length > 0 && !names(node).some(text => NEVER.test(match.plain(text)) || /[€$£]\s?\d|\d\s?[€$£]/.test(text)); // a button with a price is the member's
  // On a society's or distributor's page (drive.js, the owner's own two accounts) he also turns the steps of a form: Start, Next, Continue, Save, Add. Never what sends, releases, sells, signs or agrees.
  const STEP = /^(start|begin|next|continue|proceed|save|edit|add|new|create|ok|done|search|look ?up|select|register (a |an )?new (work|song))\b/, FINAL = /\b(submit|send|pay|payment|buy|purchase|order|cart|checkout|upgrade|subscribe|plan|trial|agree|accept|consent|terms|sign|signature|publish|distribute|deliver|release (music|now|it|single|album)|finali[sz]e|delete|remove|cancel|upload|confirm|log ?(in|out)|sign ?(in|up|out)|account|card|bank|withdraw)\b|^release$/, PRICE = /[€$£]\s?\d|\d\s?[€$£]/, AGREES = /\bby (clicking|continuing|pressing|submitting|proceeding|saving)\b[^.]{0,120}\b(agree|accept|consent|certify|warrant)/i;
  // What a person reads on a button decides. Its hidden name counts only for the hard words: a Next may be called submitForm inside.
  const HARD = /\b(pay|payment|buy|purchase|checkout|order|delete|remove|agree|cancel)\b/, read0 = node => { const list = [node.tagName === "INPUT" ? node.value : words(node) || node.innerText, node.getAttribute("aria-label"), node.title].filter(text => typeof text === "string" && text.trim()); return list.length ? list : names(node); }, ends = node => read0(node).some(text => FINAL.test(match.plain(text))) || [node.name, node.id].some(text => typeof text === "string" && HARD.test(match.plain(text)));
  const hollow = node => node.tagName === "A" && (!node.getAttribute("href") || /^(#|javascript:)/i.test(node.getAttribute("href").trim())), off = node => node.disabled || node.getAttribute("aria-disabled") === "true" || node.classList.contains("disabled"); // a link that goes nowhere is a button
  function step(node) {
    if (!paper || !node.isConnected || off(node) || !seen(node) || /^(reset|image)$/.test(node.type || "")) return false;
    const said = read0(node).map(text => match.plain(text)).filter(Boolean); if (!said.length || !STEP.test(said[0]) || /\banother\b/.test(said[0]) || ends(node)) return false;
    if (AGREES.test((node.closest("form,dialog,[role='dialog']") || over(fields()) || document.body).innerText)) return false;
    return true;
  }
  // There, whatever else a button looks like: what ends the job, and anything standing under a price, is the member's.
  function theirs(node) {
    if (!paper) return false; if (ends(node)) return true;
    for (let box = node.parentElement; box && box !== document.body && box.querySelectorAll("button,a[href],[role='button'],input[type='submit']").length <= 1; box = box.parentElement) if (PRICE.test(box.innerText)) return true;
    return false;
  }
  // The pop-up the open boxes stand in, if they do.
  // A box inside it may float too: the one that also holds its Next or Save is the pop-up.
  const over = list => { let first = null; for (const field of list) { for (let up = field.parentElement; up && up !== document.body; up = up.parentElement) if (/^(fixed|absolute)$/.test(getComputedStyle(up).position) && form.parts.popup(up)) { first ||= up; if ([...up.querySelectorAll("button,a,input[type='submit'],input[type='button'],[role='button']")].some(node => seen(node) && STEP.test(match.plain(read0(node)[0] || "")))) return up; } if (first) return first; } return null; };
  // There he reads the open form and the page's headings, never a list of what the member has there.
  function readPaper(list) {
    const root = over(list) || document.querySelector("main,[role='main']") || document.body, lines = [];
    for (const node of root.querySelectorAll("h1,h2,h3,h4,[role='heading'],legend,label,p,small,[role='alert'],[role='status']")) { if (!seen(node) || node.closest("table,[role='grid'],[role='table'],nav,footer") || node.querySelector("h1,h2,h3,p,label")) continue; const line = flat(node.innerText, 300); if (line && lines.at(-1) !== line) lines.push(/^H\d$/.test(node.tagName) ? `# ${line}` : line); }
    return lines.join("\n").slice(0, 6000);
  }
  // The row of a song in their own list of works, when it isn't finished there: his to open again, never to start twice. Nothing else of the list is read or sent.
  const ROW = "tr,[role='row']"; let row = null;
  function listed(title) {
    row = null; const want = match.plain(title); if (!want || over(fields())) return null;
    for (const node of document.querySelectorAll(ROW)) { if (!seen(node) || node.querySelector(ROW)) continue; const text = flat(node.innerText, 2000), state = /\bincomplete\b/i.test(text) ? "open" : /\bready to submit\b/i.test(text) ? "ready" : ""; if (state && [...node.querySelectorAll("td,th,[role='cell'],[role='gridcell']")].some(cell => match.plain(cell.innerText) === want)) { row = node; if (state === "open") return { state }; } }
    return row ? { state: "ready" } : null;
  }
  const editor = () => { const can = node => seen(node) && !off(node), named = (node, words) => words.test(match.plain(read0(node)[0] || "")), all = [...document.querySelectorAll("a,button,[role='menuitem'],[role='button'],input[type='button'],input[type='submit']")].filter(can), near = all.filter(node => row?.contains(node)), loose = all.filter(node => !node.closest(ROW) && node.closest("[role='menu'],ul,[class*='menu']")); return near.find(node => named(node, /^edit$/)) || (near.some(node => node.getAttribute("aria-expanded") === "true") || opened ? loose.find(node => named(node, /^edit$/)) : null) || near.find(node => named(node, /^actions?$/)) || null; }; let opened = false;
  // A list the browser draws itself in that row: Edit picked in it.
  function edit() { const list = row && [...row.querySelectorAll("select")].find(node => [...node.options].some(one => /^edit$/i.test(one.text.trim()))); if (!list) return false; list.value = [...list.options].find(one => /^edit$/i.test(one.text.trim())).value; list.dispatchEvent(new Event("change", { bubbles: true })); return true; }
  // What he may press: a tab, a menu and its choices, "Show the form", closing a window in the way. Never a button that sends a form.
  function plainButton(node) {
    if (theirs(node)) return false; if (node === next() || step(node)) return true;
    if (!node.isConnected || node.disabled || node.getAttribute("aria-disabled") === "true" || !seen(node) || node.closest("a[href]") || /^(submit|image|reset)$/.test(node.type || "") && node.form) return false;
    const said = names(node); if (said.length && CLOSES.test(match.plain(node.getAttribute("aria-label") || said[0]) || said[0].trim())) return true;
    if (isMenu(node)) return !match.yours(menuName(node)) && !match.yours(about(node));
    if (isOption(node)) return menu !== null && !match.yours(names(node)[0]) && clean(node);
    if (node.closest("dialog,[role='dialog'],[role='alertdialog']") && !typing(fields())) return false;
    return clean(node) && (opens(node) || !typing(fields()) || !names(node).some(text => SENDS.test(match.plain(text))));
  }
  function plainLink(node) {
    if (theirs(node)) return null;
    let url; try { url = new URL(node.href); } catch { return null; }
    if (url.protocol !== "https:" || url.username || node.hasAttribute("download") || !seen(node) || /\.(pdf|zip|docx?|xlsx?|dmg|exe|mp3|wav)$/i.test(url.pathname)) return null;
    if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return null;
    return names(node).some(text => COSTS.test(match.plain(text))) || /\b(logout|signout|delete|unsubscribe|checkout|cart)\b/i.test(url.pathname + url.search) ? null : url.href;
  }
  let armed = null; const owned = new WeakSet(); // what the artist put in by hand stays as it is
  let sets = [], boxes = [], buttons = [], links = [], menu = null, tried = new WeakSet(); const chosen = new WeakSet(), passed = new WeakMap(), pressed = new Map();
  const types = field => native(field) && kind(field) === "listbox" && !field.readOnly; // a box that suggests as you type
  const stops = list => list.some(field => field.type === "password" || /^cc-/.test(field.autocomplete || "") || match.stops(about(field)));
  // The boxes he knows from the EPK, without AI. Once for each set of boxes: a second time would take back what was written since.
  let known = "";
  async function fill(facts) {
    const list = fields(), page = list.map(labelOf).join("|"); if (!list.length || stops(list) || page === known || form.state().filled.some(item => item.wrote && !item.away)) return form.state();
    known = page; return await form.fill(facts);
  }
  // The page as a person reads it ("sigmund needs to be able to read the page and know what its saying", owner 27 Dec 2026): what is in view of a
  // reader, line by line, its headings marked. A very long page keeps its start and every later line about dates, money or who may apply.
  const MATTERS = /\b(deadline|closes?|closing|closed|apply|applications?|submissions?|fee|cost|free|paid|pay|eligib\w*|must|only|required|require\w*|dates?|until|before|by \d|scadenza|entro|chius\w*|costo|gratis|gratuit\w*|date limite|avant|cloture|frais|payant|fecha|plazo|hasta|cierre|coste|tarifa|gratuito)\b|[€$£]\s?\d|\d\s?[€$£]/i, MOST = 12000;
  function read() {
    const main = document.querySelector("main,[role='main'],article"), root = main && main.innerText.trim().length > 200 ? main : document.body, heads = new Set([...root.querySelectorAll("h1,h2,h3,h4,[role='heading'],legend")].map(node => flat(node.innerText, 200)).filter(Boolean));
    const over = [...document.querySelectorAll("dialog[open],[role='dialog'],[role='alertdialog']")].filter(node => seen(node) && !root.contains(node)).map(node => `In a window over the page: ${flat(node.innerText, 600)}`);
    const lines = [...over, ...root.innerText.split("\n").map(line => flat(line, 600)).filter(Boolean).map(line => heads.has(line) ? `# ${line}` : line)], pictures = [...root.querySelectorAll("img[alt]")].filter(node => seen(node) && node.alt.trim().length > 12).slice(0, 12).map(node => `Picture: ${flat(node.alt, 200)}`);
    const all = [...lines, ...pictures]; let size = 0; return all.filter((line, at) => { const start = size < MOST - 3000; if (!start && !MATTERS.test(line) || size + line.length + 1 > MOST) return false; size += line.length + 1; return true; }).join("\n");
  }
  function look(sheet = false) {
    paper = sheet; const list = fields(); if (stops(list)) return { stop: "sign-in" };
    const done = new Set(); boxes = []; sets = []; const mine = [], full = []; const bare = text => text.replace(/\s+/g, "").toLowerCase(), lists = paper ? [...document.querySelectorAll("table,[role='grid'],[role='table']")].map(node => ({ node, text: bare(node.textContent) })) : []; // what stands in a list of theirs beside the form is never taken for a question
    for (const field of list) {
      if (done.has(field)) continue;
      const group = isChoice(field) ? together(field, list) : { box: null, fields: [field] }; group.fields.forEach(other => done.add(other));
      const code = text => text && !/\s/.test(text) && (text === field.name || text === field.id || /[a-z][A-Z]|\w\.\w|_/.test(text)), plainly = text => { if (/^[A-Z0-9]+$/.test(text)) return text; const own = text.split(".").at(-1).replace(/^(options|option|chk|txt|ddl|sel|lbl|rdo|cb|opt)(?=[A-Z])/, "").replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase(); return own.charAt(0).toUpperCase() + own.slice(1); }; // a site's inside names never reach the chat
      const question = (group.fields.length > 1 || kind(field) === "radio") && asked(group.box, field), label = flat(question && !lists.some(one => !one.node.contains(field) && bare(question) && one.text.includes(bare(question))) && question || (isChoice(field) ? optionText(field) : labelOf(field)), 200).replace(/^.*$/s, text => paper && code(text) ? plainly(text) : text), item = { field, fields: group.fields, label }; if (paper && kind(field) === "checkbox" && (code(labelOf(field)) || field.closest(ROW))) continue;
      if (field.closest("[role='search']")) continue; if (answered(item)) { const ticked = paper && isChoice(field) ? group.fields.map(other => flat(optionText(other), 80)) : null; if (ticked && (ticked.length > 1 && (ticked.every(one => YESNO.test(one)) || ticked.some(one => NOPUB.test(one) ) || ticked.some(one => NEWPUB.test(one)) && !ticked.some(one => /^(pick|select|choose)\b/i.test(one))) || ticked.length === 1 && /publisher/i.test(label))) sets.push({ ...item, label: question || (ticked.length === 1 ? label : ""), options: ticked }); const on = paper && isChoice(field) ? group.fields.filter(isOn).map(other => flat(optionText(other), 80)).join(", ") : ""; full.push(on && on !== label ? `${label}: ${on}` : label); continue; }
      if (isMenu(field)) { if (chosen.has(field)) full.push(label); else if (match.yours(label) || pressed.get(field) > 1) mine.push(label); continue; } // his to open, below
      const own = !label || group.fields.some(other => match.yours(about(other)) || /^(one-time-code|bday|sex|username)/.test(other.autocomplete || "")) || match.yours(label), choice = isChoice(field) && group.fields.length > 1 || kind(field) === "select";
      if (owned.has(field) && field.value && !isChoice(field)) { full.push(label); continue; } if (paper && field.disabled) continue; if (own || tried.has(field) || !choice && !usable(field) && !types(field) || field.disabled) { mine.push(label); continue; }
      const options = kind(field) === "select" ? [...field.options].map(option => option.disabled || !option.value ? "" : flat(option.text, 80)) : choice ? group.fields.map(other => flat(optionText(other), 80)) : null;
      if (options && options.length > (paper ? 400 : 60)) { (paper && field.value ? full : mine).push(label); continue; }
      const most = match.limit(`${label} | ${field.placeholder || ""}`, field.maxLength); boxes.push({ ...item, options, many: kind(field) === "checkbox" || field.multiple === true, most });
      if (boxes.length === 40) break;
    }
    const front = paper ? over(list) : null, aside = node => paper && (front ? !front.contains(node) : Boolean(node.closest("table,[role='grid'],[role='table']")) && !step(node)) || paper && theirs(node); // what lies behind a pop-up, or in a list of theirs
    const drawn = new Set(list.map(skin).filter(Boolean)), turn = paper ? null : next(), all = [...document.querySelectorAll("button,input[type='button']," + (paper ? "input[type='submit']," : "") + "summary,[role='button'],[role='tab'],[role='menuitem'],[role='combobox'],[role='listbox'],[role='option']")].filter(node => node !== turn && !(drawn.size && [...drawn].some(one => one.contains(node))) && !(isMenu(node) && node.parentElement?.closest("[role='combobox']")));
    if (paper) all.push(...[...document.querySelectorAll("a")].filter(node => hollow(node) && node.getAttribute("role") !== "button" && step(node)));
    buttons = all.filter(node => !aside(node) && (pressed.get(node) || 0) < 2 && !chosen.has(node) && !(isMenu(node) && answered({ field: node, fields: [node] })) && plainButton(node)).slice(0, 60);
    links = []; const had = new Set(); for (const node of document.querySelectorAll("a[href]")) { const href = aside(node) ? null : plainLink(node); if (!href || had.has(href)) continue; had.add(href); links.push({ node, label: flat(names(node)[0], 100), href }); if (links.length === 60) break; }
    // A form drawn inside this page by another site: he can go to it as a page of its own.
    for (const frame of document.querySelectorAll("iframe[src]")) { let url; try { url = new URL(frame.src); } catch { continue; } if (url.protocol !== "https:" || url.origin === location.origin || !seen(frame) || frame.getBoundingClientRect().height < 200 || had.has(url.href) || !/form|apply|submit|typeform|tally|airtable/i.test(url.href)) continue; had.add(url.href); links.push({ node: null, label: flat(`The form shown on this page: ${frame.title || url.hostname}`, 100), href: url.href }); }
    const left = [...document.querySelectorAll("button,input[type='submit'],input[type='button'],[role='button']")].filter(node => seen(node) && !buttons.includes(node) && node !== turn && names(node).length).map(node => flat(names(node)[0], 80)).slice(0, 12);
    const what = node => isMenu(node) ? "menu" : isOption(node) ? "choice" : node.getAttribute("role") === "tab" ? "tab" : "button";
    return { stop: "", title: flat(document.title, 200), text: paper ? readPaper(list) : read(), form: typing(list), next: Boolean(turn), mine: mine.filter(Boolean).slice(0, 40), full: full.filter(Boolean).slice(0, 40), left, menus: buttons.filter(node => isMenu(node) || isOption(node)).length, more: !paper && scrollY + innerHeight < document.documentElement.scrollHeight - 200, links: links.map(({ label, href }) => ({ label, href })),
      boxes: boxes.map(({ label, options, many, field, most }) => ({ label, must: must(field, label), now: kind(field) === "select" && field.value ? flat(field.selectedOptions[0]?.text, 80) : "", kind: options ? "choice" : kind(field) === "textarea" ? "long" : "short", options, many, characters: Number.isFinite(most.characters) ? most.characters : 0, words: Number.isFinite(most.words) ? most.words : 0 })), buttons: buttons.map(node => ({ label: isMenu(node) ? menuName(node) : flat(names(node)[0], 80), kind: what(node) })) };
  }
  const must = (field, label) => !(kind(field) === "select" && field.value && !/^(please )?(select|choose)/i.test(field.selectedOptions[0]?.text || "")) && (field.required || field.getAttribute("aria-required") === "true" || /\*/.test(label) || /\brequired\b/i.test(label));
  // What was ticked already where a wrong tick costs money: a yes or no, and whatever says "no publisher". He never takes the site's own answer there for the artist's.
  const YESNO = /^(yes|no)[.!]?$/i, NEWPUB = /\b(enter|add)\b.*\bnew\b.*\bpublisher\b/i, NOPUB = /\b(no|without( a| any)?) publishers?\b|\bnot published\b/i, ticks = () => sets.map(({ label, options, fields }, at) => ({ at, label, options, names: options.some(one => NEWPUB.test(one)), own: fields.some(one => owned.has(one)), on: fields.flatMap((one, n) => isOn(one) ? [n] : []) }));
  // What the page says about its publisher, its shares and its mistakes. Read here, and only numbers, yes or no and the site's own sentence leave it, for the chat.
  const adds = () => { const near = node => match.plain(node.parentElement?.innerText || ""); return [...document.querySelectorAll("button,a,[role='button'],input[type='button']")].find(node => seen(node) && !off(node) && (/^add( a| new| original)* publisher$/.test(match.plain(read0(node)[0] || "")) || /^(click )?here$/.test(match.plain(read0(node)[0] || "")) && /\badd a publisher\b/.test(near(node)))) || null; };
  function state(name) {
    const pop = over(fields()), root = pop || document.body, text = flat(String(root.innerText).replace(/help tip\s*:[^\n]*/gi, ""), 60000), total = words => { const hit = words.exec(text); return hit ? Number(hit[1]) : null; }, red = node => { const hit = /^rgba?\((\d+), (\d+), (\d+)/.exec(getComputedStyle(node).color); return Boolean(hit) && hit[1] > 150 && hit[2] < 90 && hit[3] < 90; };
    const marked = [...root.querySelectorAll("[role='alert'],[class*='error' i],[class*='danger' i],[class*='invalid' i],p,span,li,label,div")].filter(node => seen(node) && !node.querySelector("p,li,label,div,input,select") && (node.matches("[role='alert'],[class*='error' i],[class*='danger' i],[class*='invalid' i]") || red(node))).map(node => flat(node.innerText, 200)).filter(line => /\p{L}{2}/u.test(line) && !/^\W*help tip\b/i.test(line)); // BMI's help is red too, and nothing is wrong
    const head = [...root.querySelectorAll("h1,h2,h3,h4,legend,[role='heading']")].filter(seen).map(node => match.plain(node.innerText)).join(" | ");
    return { pop: Boolean(pop), another: Boolean(pop) && /add_?another/i.test(location.href), about: pop ? /publisher/.test(head) ? "publisher" : /writer/.test(head) ? "writer" : "" : "", none: /\bno publishers? on this work\b|publisher link\s*:?\s*no publisher\b/i.test(text), add: Boolean(adds()), named: Boolean(name) && match.plain(text).includes(match.plain(name)), writers: total(/total writers?'? shares?\D{0,20}(\d+(?:\.\d+)?)/i), pubs: total(/total publishers?'?[^\d.]{0,40}(\d+(?:\.\d+)?)/i),
      wrong: [...new Set(marked)].filter(line => line.split(/\s+/).length > 3).slice(0, 2), marks: [...new Set(marked)].slice(0, 4), path: /errors?\b/i.test(location.pathname.replace(/([a-z])([A-Z])/g, "$1 $2")), question: (/(?:^|[.\n!?] ?)((?:are|is|does|do|will|has|have|who|what|which|how many)\b[^.?!\n]{0,140}\bpublishers?\b[^.?!\n]{0,80}\?)/i.exec(root.innerText) || [])[1] || "", stayed: [...pressed].some(([node, times]) => times > 1 && node.isConnected && seen(node)) };
  }
  // What is still empty of the last look, for the chat to ask about.
  const left = () => boxes.flatMap((box, at) => box.field.isConnected && shown(box.field) && !answered(box) && !(owned.has(box.field) && box.field.value) ? [{ at, label: box.label, options: box.options, must: must(box.field, box.label), now: kind(box.field) === "select" && box.field.value ? flat(box.field.selectedOptions[0]?.text, 80) : "" }] : []);
  // Where the mouse goes: the middle of one thing from the last look, scrolled into view, and only if he may still press it.
  let pointer = null, hold = 0, fade = 0, due = null, touches = 0, lately = 0, esc = false;
  const wait = ms => new Promise(done => setTimeout(done, ms)), allowed = item => item.may() && item.nodes.some(node => node.isConnected);
  const target = (what, at, option) => {
    if (what === "button") { const node = buttons[at]; return node && { node, nodes: [node], step: step(node) && !theirs(node), may: () => plainButton(node) }; }
    if (what === "link") { const to = links[at]; return to?.node && clean(to.node) && !to.node.target && new URL(to.href).origin === location.origin ? { node: to.node, nodes: [to.node], may: () => plainLink(to.node) === to.href } : null; }
    if (what === "tick") { const field = sets[at]?.fields[option], node = field && (seen(field) ? field : [...(field.labels || [])].find(seen)); return node ? { node, nodes: [node, field], may: () => shown(field) && !field.disabled } : null; }
    if (what === "publisher") { const node = adds(); return node && { node, nodes: [node], step: true, may: () => node === adds() }; }
    // "Enter a new publisher name" beside a list that is on: pressed when the artist's own isn't in that list.
    if (what === "fresh") { const field = fields().find(one => native(one) && one.type === "radio" && !one.checked && /\b(enter|add|new)\b.*\bpublisher\b/i.test(optionText(one))), node = field && (seen(field) ? field : [...(field.labels || [])].find(seen)); return node ? { node, nodes: [node, field], may: () => shown(field) && !field.disabled } : null; }
    if (what === "row") { const node = editor(); return node && { node, nodes: [node], step: true, may: () => node === editor() && !ends(node) }; }
    const box = boxes[at], field = box && (what === "pick" ? box.fields[option] : box.field); if (!field) return null;
    const node = seen(field) ? field : [...(field.labels || [])].find(seen); return node && { node, nodes: [node, field], may: () => shown(field) && !field.disabled && !match.yours(what === "pick" ? optionText(field) : about(field)) };
  };
  async function aim(what, at, option) {
    armed = null; const item = target(what, at, option); if (!item || !allowed(item)) return null;
    item.node.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }); await wait(80);
    const rect = item.node.getBoundingClientRect(), x = Math.min(Math.max(rect.left + rect.width / 2, 2), innerWidth - 2), y = Math.min(Math.max(rect.top + rect.height / 2, 2), innerHeight - 2);
    armed = { ...item, hit: false, held: false, x, y }; point(x, y); return { x, y };
  }
  // The page is the artist's (the real BMI, 1 Jan 2027: "it locks up and i cant fill in the forms"). He only ever holds back a press on the very spot he aims at,
  // from just before the press, and that ends by itself after a second, whatever happens to him or his panel. Any other real press or key is theirs: he lets go at once.
  function lift(item) { clearTimeout(hold); hold = setTimeout(() => { item.held = false; setTimeout(() => { if (armed === item) armed = null; }, 1500); }, 1000); }
  function touch() { touches += 1; lately = Date.now(); armed = null; if (due) due.dead = true; pointer?.remove(); pointer = null; }
  const hand = clear => { const got = { count: touches, ago: Date.now() - lately }; if (clear) touches = 0; return got; }, mineAt = (event, near = 3) => Boolean(armed) && Math.abs(event.clientX - armed.x) <= near && Math.abs(event.clientY - armed.y) <= 3;
  const expects = (field, left, text = "") => { due = { field, left, text, dead: false, until: Date.now() + 1500 }; }, waits = () => due && Date.now() < due.until ? due : null, inside = (event, field) => !field || event.composedPath().includes(field);
  // The mouse is over the right thing, seen by the page itself, and it is still something he may press.
  const ready = () => { if (!armed?.hit || !allowed(armed)) return false; armed.held = true; lift(armed); return true; };
  const hits = event => armed.nodes.some(node => event.composedPath().includes(node));
  addEventListener("mousemove", event => { if (event.isTrusted && mineAt(event, 7)) armed.hit = hits(event); }, true);
  // Between his press and its end nothing else can take the click; and no form is sent by it, whatever the button said.
  for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"]) addEventListener(type, event => { if (!event.isTrusted) return; if (armed?.held && mineAt(event)) { lift(armed); if (!hits(event)) { event.preventDefault(); event.stopImmediatePropagation(); } return; } if (type === "pointerdown") touch(); }, true);
  addEventListener("keydown", event => {
    if (!event.isTrusted || /^(Shift|Control|Alt|Meta|CapsLock)$/.test(event.key)) return; const his = waits();
    if (his && his.left[0] === event.key) { if (!his.dead && inside(event, his.field)) { esc = false; his.left.shift(); his.until = Date.now() + 1500; return; } his.left = []; event.preventDefault(); event.stopImmediatePropagation(); if (!his.dead) touch(); return; } // his own key never lands in a box the artist just went to
    touch(); esc = event.key === "Escape";
  }, true);
  for (const type of ["input", "change"]) addEventListener(type, event => { const field = event.target; if (!event.isTrusted || !field?.matches?.("input,select,textarea") || (type === "change") !== (field.tagName === "SELECT" || isChoice(field)) || armed?.held && armed.nodes.includes(field)) return; const his = waits(); if (his && !his.dead && his.field === field) { his.until = Date.now() + 1500; return; } owned.add(field); if (field.tagName === "SELECT") touch(); }, true);
  addEventListener("submit", event => { if (armed && !armed.step) { event.preventDefault(); event.stopImmediatePropagation(); armed.sent = true; } }, true);
  // After the press: what came of it. A form it tried to send stays held back a little longer.
  async function after(what, at) {
    const item = armed; if (!item) return { sent: false }; item.held = false; if (what === "row") opened = true; const node = what === "button" ? buttons[at] : null;
    if (node) { pressed.set(node, (pressed.get(node) || 0) + 1); if (isMenu(node) || node.hasAttribute("aria-haspopup")) menu = node; }
    await wait(500); if (node && isOption(node) && menu) took(node); const sent = item.sent === true; setTimeout(() => { if (armed === item) armed = null; }, 1000); return { sent };
  }
  // A choice pressed in a menu is that menu's answer, whatever the page draws in it. In a box that suggests, its own words are.
  function took(option) {
    const value = flat(names(option)[0], 80), box = menu; menu = null; if (types(box)) { if (typed?.field === box) typed.value = box.value; return; }
    if (isMenu(box)) { chosen.add(box); add({ field: box, fields: [box], label: menuName(box), value, wrote: true }); }
  }
  let typed = null;
  const focused = (at, text = "") => { const field = boxes[at]?.field, on = Boolean(field) && (document.activeElement === field || field.contains(document.activeElement)); if (on) expects(field, text.length <= 60 && !text.includes("\n") ? [...text] : [], text); return on; };
  // Before each key: is it still his box, and did nobody else touch the page?
  const going = () => { if (!due || due.dead || due.field && document.activeElement !== due.field && !due.field.contains(document.activeElement)) return false; due.until = Date.now() + 1500; return true; }, expect = key => expects(null, [key]);
  // What the mouse and keys left in a box: kept as his only when it is exactly what he meant, else emptied again.
  function wrote(at, value, picks) {
    if (armed) armed.held = false; const dead = due?.dead; due = null; const box = boxes[at]; if (!box) return false; const { field, fields, label } = box;
    if (picks) { if (!picks.every(pick => isOn(fields[pick]))) return false; add({ field, fields, label, value: picks.map(pick => box.options[pick]).join(", "), picks, wrote: true }); return true; }
    const now = kind(field) === "editor" ? field.innerText.trim() : field.value; if (now !== value) { if (kind(field) !== "editor" && !owned.has(field) && (!dead || value.startsWith(now))) clear(field); return false; }
    const item = { field, fields, label, value, wrote: true }; if (types(field)) { menu = field; typed = item; } add(item); return true;
  }
  const clear = field => { Object.getOwnPropertyDescriptor(field.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, "value").set.call(field, ""); field.dispatchEvent(new Event("input", { bubbles: true })); };
  // His mouse, drawn on the page so the member can follow it. It can't be clicked and it goes when he stops.
  function point(x, y) {
    if (!pointer?.isConnected) { pointer = document.createElement("div"); pointer.setAttribute("aria-hidden", "true"); Object.assign(pointer.style, { position: "fixed", left: "0", top: "0", width: "22px", height: "22px", border: "3px solid #ff5a1f", borderRadius: "50%", background: "rgba(255,90,31,.25)", boxShadow: "0 0 0 2px #fff", pointerEvents: "none", zIndex: "2147483647", transition: matchMedia("(prefers-reduced-motion: reduce)").matches ? "none" : "transform .18s ease-out" }); document.documentElement.append(pointer); }
    pointer.style.transform = `translate(${x - 14}px,${y - 14}px)`; clearTimeout(fade); fade = setTimeout(() => { pointer?.remove(); pointer = null; }, 1500);
  }
  function rest() {
    // Stopped in the middle of a word: half a title is worse than none, so it goes, and the key that was on its way goes nowhere.
    if (due?.text && due.field.isConnected && kind(due.field) !== "editor" && !owned.has(due.field) && due.field.value && due.field.value !== due.text && due.text.startsWith(due.field.value)) clear(due.field);
    if (due) { due.dead = true; due.until = Date.now() + 300; } armed = null; pointer?.remove(); pointer = null;
  }
  // Which page of a form this is, so he can go on by himself once the member has turned it.
  const sign = () => { const list = fields(); return { boxes: [...new Set(list.map(field => flat(labelOf(field), 100)).filter(Boolean))].slice(0, 60), stop: stops(list), form: typing(list) }; };
  // What the mouse couldn't do: a list the browser draws itself, or a box that didn't take the keys. Then it marks the boxes he left.
  async function act(steps, onward = false) {
    const did = [];
    for (const step of steps) {
      const box = boxes[step.at]; if (!box?.field.isConnected || !shown(box.field) || answered(box)) continue;
      const text = typeof step.text === "string" ? step.text : "", picks = box.options && Array.isArray(step.picks) ? [...new Set(step.picks)].filter(at => box.options[at] && !match.yours(box.options[at])).slice(0, box.many ? 10 : 1) : null;
      if (box.options ? !picks?.length : !text || !match.fits(text, box.most) || kind(box.field) !== "textarea" && text.includes("\n")) continue;
      const item = { field: box.field, fields: box.fields, label: box.label, value: box.options ? picks.map(at => box.options[at]).join(", ") : text, wrote: true };
      if (await place(item, picks)) { add(item); did.push({ do: box.options ? "pick" : "write", label: item.label, value: item.value.slice(0, 300) }); }
    }
    // Boxes he passed over only to press something first come back; four times is enough.
    for (const box of boxes) if (box.field.isConnected) { passed.set(box.field, (passed.get(box.field) || 0) + 1); if (onward && !steps.length && passed.get(box.field) < 4) continue; tried.add(box.field); if (!answered(box)) mark(box.field, "#ff5a1f"); }
    return did;
  }
  // One box the mouse and the keys couldn't do, put in without them. Nothing else on the page is touched.
  async function put(step) {
    const box = boxes[step.at]; if (!box?.field.isConnected || !shown(box.field) || match.yours(box.label)) return []; const picks = box.options ? (step.picks || []).filter(at => box.options[at]) : null, text = String(step.text || "");
    if (box.options ? !picks.length : !text || !match.fits(text, box.most)) return []; const item = { field: box.field, fields: box.fields, label: box.label, value: picks ? picks.map(at => box.options[at]).join(", ") : text, wrote: true };
    return await place(item, picks) ? (add(item), [item.label]) : [];
  }
  root.sigmundWorks = { put, left, ticks, state, fill, look, read, aim, ready, after, listed, edit, focused, going, expect, hand, escaped: () => esc, wrote, act, rest, sign };
})(globalThis);
