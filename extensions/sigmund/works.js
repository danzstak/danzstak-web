"use strict";
// One look at the page Sigmund works on, and the few things he may do there (docs/tasks/76-browser-control.md). In the page only between the
// member's Start and Stop. He never sends, posts, pays, signs in or agrees: a button that could is not even on his list, and go() checks again.
(root => {
  if (root.sigmundWorks) return;
  const match = root.sigmundMatch, form = root.sigmundForm, { every, shown, seen, kind, isChoice, labelOf, optionText, together, asked, about, usable, words, answered, place, mark, add, next } = form.parts;
  const flat = (text, most) => String(text || "").replace(/\s+/g, " ").trim().slice(0, most);
  const NEVER = /\b(submit|send|pay|buy|order|checkout|cart|basket|donate|subscribe|unsubscribe|publish|post|share|follow|like|accept|agree|allow|consent|sign|confirm|delete|remove|cancel|reset|clear|log ?(in|out)|sign ?(in|up|out)|register|create account|download|upload|continue|yes|ok|save|finish|done|invia|paga|compra|acquista|accetta|accetto|conferma|elimina|annulla|accedi|registrati|iscriviti|scarica|salva|continua|envoyer|payer|acheter|commander|accepter|confirmer|supprimer|annuler|connexion|connecter|inscrire|telecharger|enregistrer|continuer|enviar|pagar|comprar|aceptar|confirmar|eliminar|cancelar|acceder|entrar|registrarse|descargar|guardar|continuar)\b/;
  // A link only opens a page, so "Submit your music" is fine there; one that could change or cost something is not.
  const COSTS = /\b(log ?out|sign ?out|delete|unsubscribe|checkout|cart|basket|pay|buy|donate|download|confirm|cancel|accept|esci|elimina|paga|compra|acquista|scarica|annulla|deconnexion|supprimer|payer|acheter|telecharger|annuler|salir|cerrar sesion|eliminar|pagar|comprar|descargar|cancelar)\b/;
  const names = node => [node.tagName === "INPUT" ? node.value : words(node) || node.innerText, node.getAttribute("aria-label"), node.title, node.name, node.id].filter(text => typeof text === "string" && text.trim());
  const fields = () => every().filter(shown), typing = list => list.some(field => usable(field) || /^(select|editor|password)$/.test(kind(field)));
  // A button of the page itself (a tab, "Show the form"): never one in a form, or beside boxes, unless it is the form's own Next.
  function plainButton(node) {
    if (node === next()) return true;
    if (node.disabled || node.getAttribute("aria-disabled") === "true" || !seen(node) || node.closest("form,a[href],dialog,[role='dialog'],[role='alertdialog']") || node.form) return false;
    return !typing(fields()) && names(node).length > 0 && !names(node).some(text => NEVER.test(match.plain(text)));
  }
  function plainLink(node) {
    let url; try { url = new URL(node.href); } catch { return null; }
    if (url.protocol !== "https:" || url.username || node.hasAttribute("download") || !seen(node) || /\.(pdf|zip|docx?|xlsx?|dmg|exe|mp3|wav)$/i.test(url.pathname)) return null;
    if (url.origin === location.origin && url.pathname === location.pathname && url.search === location.search) return null;
    return names(node).some(text => COSTS.test(match.plain(text))) || /\b(logout|signout|delete|unsubscribe|checkout|cart)\b/i.test(url.pathname + url.search) ? null : url.href;
  }
  let boxes = [], buttons = [], tried = new WeakSet();
  const stops = list => list.some(field => field.type === "password" || /^cc-/.test(field.autocomplete || "") || match.stops(about(field)));
  // The boxes he knows from the EPK, without AI. Once for each set of boxes: a second time would take back what was written since.
  let known = "";
  async function fill(facts) {
    const list = fields(), page = list.map(labelOf).join("|"); if (!list.length || stops(list) || page === known || form.state().filled.some(item => item.wrote && !item.away)) return form.state();
    known = page; return await form.fill(facts);
  }
  function look() {
    const list = fields(); if (stops(list)) return { stop: "sign-in" };
    const done = new Set(); boxes = []; const mine = [];
    for (const field of list) {
      if (done.has(field)) continue;
      const group = isChoice(field) ? together(field, list) : { box: null, fields: [field] }; group.fields.forEach(other => done.add(other));
      const label = flat((group.fields.length > 1 || kind(field) === "radio") && asked(group.box, field) || (isChoice(field) ? optionText(field) : labelOf(field)), 200), item = { field, fields: group.fields, label };
      if (answered(item) || field.closest("[role='search']")) continue;
      const own = !label || group.fields.some(other => match.yours(about(other)) || /^(one-time-code|bday|sex|username)/.test(other.autocomplete || "")) || match.yours(label), choice = isChoice(field) && group.fields.length > 1 || kind(field) === "select";
      if (own || tried.has(field) || !choice && !usable(field) || field.disabled) { mine.push(label); continue; }
      const options = kind(field) === "select" ? [...field.options].map(option => option.disabled || !option.value ? "" : flat(option.text, 80)) : choice ? group.fields.map(other => flat(optionText(other), 80)) : null;
      if (options && options.length > 60) { mine.push(label); continue; }
      const most = match.limit(`${label} | ${field.placeholder || ""}`, field.maxLength); boxes.push({ ...item, options, many: kind(field) === "checkbox" || field.multiple === true, most });
      if (boxes.length === 40) break;
    }
    const turn = next(); buttons = [...document.querySelectorAll("button,input[type='button'],[role='button'],summary")].filter(node => node !== turn && plainButton(node)).slice(0, 30);
    const links = [], had = new Set(); for (const node of document.querySelectorAll("a[href]")) { const href = plainLink(node); if (!href || had.has(href)) continue; had.add(href); links.push({ label: flat(names(node)[0], 100), href }); if (links.length === 60) break; }
    return { stop: "", title: flat(document.title, 200), text: flat((document.querySelector("main") || document.body).innerText, 4000), form: typing(list), next: Boolean(turn), mine: mine.filter(Boolean).slice(0, 40), links,
      boxes: boxes.map(({ label, options, many, field, most }) => ({ label, kind: options ? "choice" : kind(field) === "textarea" ? "long" : "short", options, many, characters: Number.isFinite(most.characters) ? most.characters : 0, words: Number.isFinite(most.words) ? most.words : 0 })), buttons: buttons.map(node => flat(names(node)[0], 80)) };
  }
  // The one other click in the extension: a plain button from the last look, still plain.
  function go(node) { if (node && node !== next() && plainButton(node)) { node.click(); return true; } return false; }
  async function act(steps) {
    const did = [];
    for (const step of steps) {
      if (step.do === "button") { if (go(buttons[step.at])) did.push({ do: "button", label: flat(names(buttons[step.at])[0], 80) }); break; }
      const box = boxes[step.at]; if (!box?.field.isConnected || !shown(box.field) || answered(box)) continue;
      const text = typeof step.text === "string" ? step.text : "", picks = box.options && Array.isArray(step.picks) ? [...new Set(step.picks)].filter(at => box.options[at] && !match.yours(box.options[at])).slice(0, box.many ? 10 : 1) : null;
      if (box.options ? !picks?.length : !text || !match.fits(text, box.most) || kind(box.field) !== "textarea" && text.includes("\n")) continue;
      const item = { field: box.field, fields: box.fields, label: box.label, value: box.options ? picks.map(at => box.options[at]).join(", ") : text, wrote: true };
      if (await place(item, picks)) { add(item); did.push({ do: box.options ? "pick" : "write", label: item.label, value: item.value.slice(0, 300) }); }
    }
    for (const box of boxes) if (box.field.isConnected) { tried.add(box.field); if (!answered(box)) mark(box.field, "#ff5a1f"); }
    return did;
  }
  root.sigmundWorks = { fill, look, act };
})(globalThis);
