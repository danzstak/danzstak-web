"use strict";
// A form he hasn't seen before, filled from the royalty sheet (owner, 1 Jan 2027: "Fill it in, only for me", "Yes to both"). form.js fills what it knows first. What is left is
// asked about by the box's own words, scrubbed here of everything that is the member's; the answer says only which kind of fact belongs in a box, and the fact is put in here.
// He looks at the form again after it. Runs only in the page with the form, and only in DanzStak's full copy. He never presses a button: only a suggestion under a box he typed in.
(root => {
  if (root.sigmundSheetForm) return;
  const match = root.sigmundMatch, form = root.sigmundForm, F = form.parts, wait = ms => new Promise(done => setTimeout(done, ms)), plain = match.plain;
  const secret = item => match.yours(item.label) || match.yours(F.about(item.field)) || match.stops(F.about(item.field)) || /^(cc-|one-time-code|bday|sex|new-password|current-password|username)/.test(item.field.autocomplete || "") || F.kind(item.field) === "password" || F.kind(item.field) === "file";
  // Tick boxes in a table are rows of what the member has there (a catalog, a list of works), not a question of this form.
  const row = item => F.isChoice(item.field) && Boolean(item.field.closest("table,[role='grid'],[role='table']"));
  const open = () => F.open().filter(item => !secret(item) && !row(item) && !item.field.disabled && !item.field.readOnly);
  const options = item => F.kind(item.field) === "select" ? [...item.field.options].map(option => option.disabled || !option.value ? "" : option.text.replace(/\s+/g, " ").trim()) : F.isChoice(item.field) ? item.fields.map(F.optionText) : null;
  // Nothing of the member's in the words that leave the page: a name, a title, a number, an address.
  const theirs = (text, mine) => { const words = ` ${plain(text)} `; return mine.some(one => one.length > 1 && words.includes(` ${one} `)) || /\d{5,}/.test(String(text).replace(/[\s.-]/g, "")) || /@/.test(text); };
  const WHO = /\b(writers?|composers?|authors?|lyricists?|publishers?|artists?|performers?|members?|names?|accounts?|payees?|clients?|works?|songs?|titles?|catalog(ue)?)\b/, KIND = /\b(role|type|kind|capacity|designation|affiliation|society|pro|content|genre|language)\b/;
  const keyOf = item => plain(item.label), asked = [];
  function boxes(mine) {
    const list = [...new Set(mine.map(plain).filter(Boolean))]; asked.length = 0;
    for (const item of open()) {
      if (!item.label || theirs(item.label, list) || asked.length >= 40) continue; const help = F.help(item.field).slice(0, 200), choices = options(item), words = plain(item.label);
      // A list of people, works or accounts stays here: only its question goes.
      const shown = choices && choices.length <= 60 && !(WHO.test(words) && !KIND.test(words)) && !choices.some(choice => theirs(choice, list));
      asked.push({ item, out: { label: item.label.slice(0, 120), help: theirs(help, list) ? "" : help, options: shown ? choices.map(choice => choice.slice(0, 80)) : null, choice: Boolean(choices) } });
    }
    return asked.map(({ out }) => out);
  }
  const same = (a, b) => plain(a).replace(/ /g, "") === plain(b).replace(/ /g, "");
  async function into(item, value, picks = null) {
    const { field } = item, type = F.kind(field);
    if (type === "select" || F.isChoice(field)) { if (!picks?.length || !await F.place(item, picks)) return false; item.value = options(item)[picks[0]]; F.add(item); return true; }
    if (type === "listbox" || field.getAttribute("role") === "combobox") return suggested(item, value);
    if (!/^(text|email|tel|url|textarea|number|date|time)$/.test(type) || field.maxLength > 0 && value.length > field.maxLength || type === "number" && !/^\d+(\.\d+)?$/.test(value)) return false;
    F.put(field, value); if (!field.value) return false; item.value = value; F.add(item); return true;
  }
  // A box that looks the writer up: he types the name and takes the one suggestion with the writer's own number, or the only one with exactly that name.
  async function suggested(item, value, number = "") {
    const { field } = item; if (!F.shown(field) || field.tagName !== "INPUT") return false; field.focus({ preventScroll: true }); F.put(field, value); field.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
    const list = () => [...document.querySelectorAll("[role='option']")].filter(option => F.seen(option) && option.getAttribute("aria-disabled") !== "true"); let had = "", hits = [];
    for (let tries = 0; tries < 30; tries += 1) { await wait(100); hits = list(); const now = hits.map(option => option.textContent).join("|"); if (now && now === had) break; had = now; }
    const digits = option => option.textContent.replace(/[\s.-]/g, ""), exact = option => same(option.textContent, value), numbered = number ? hits.filter(option => digits(option).includes(number)) : [], named = hits.filter(exact);
    const one = numbered.length === 1 ? numbered[0] : !numbered.length && named.length === 1 && !hits.some(option => /\d{9,11}/.test(digits(option))) ? named[0] : null;
    if (!one) { F.put(field, ""); return false; }
    for (const name of ["mousedown", "mouseup"]) one.dispatchEvent(new MouseEvent(name, { bubbles: true, cancelable: true })); one.click(); await wait(200);
    if (one.isConnected && F.seen(one) && one.getAttribute("aria-selected") !== "true" && !field.value) return false;
    item.value = field.value || value; F.add(item); return true;
  }
  // What the answers say belongs in each box. facts: { title, artist, …, writers: [{ name, first, last, ipi, role, share, society }] }; a share only where the panel gave one.
  async function put(answers, facts) {
    snap(); const WRITER = { writerName: "name", writerFirst: "first", writerLast: "last", writerIpi: "ipi", writerRole: "role", writerShare: "share", writerSociety: "society" }, ROLE = { CA: "both", C: "music", A: "words" };
    const used = new Set(F.done().map(item => ({ writerFirst: "writerFirst", writerLast: "writerLast", writerIpi: "writerIpi" })[item.fact] || item.fact).filter(Boolean)), count = {}, turn = {}; for (const { fact } of answers) count[fact] = (count[fact] || 0) + 1;
    for (const answer of answers) {
      const item = asked[answer.at]?.item, fact = answer.fact; if (!item || !item.field.isConnected || F.answered(item)) continue; let value = "", writer = null;
      if (WRITER[fact]) {
        // One row of boxes for each writer, or one writer: otherwise which row is whose is the member's to say.
        const at = turn[fact] = (turn[fact] ?? -1) + 1; if (facts.writers.length === 1 ? at > 0 || used.has(fact) : count[fact] !== facts.writers.length || used.has(fact)) continue; writer = facts.writers[at]; value = String(writer[WRITER[fact]] ?? "");
      } else { if (used.has(fact) || count[fact] > 1) continue; value = facts[fact] || ""; }
      if (!value) continue; item.fact = fact; const choices = options(item); let done = false;
      if (choices) { const hit = fact === "writerRole" ? answer[ROLE[value]] : -1, hits = choices.flatMap((choice, at) => choice && same(choice, value) ? [at] : []), pick = hit >= 0 && choices[hit] ? hit : hits.length === 1 ? hits[0] : -1; done = pick >= 0 && await into(item, value, [pick]); }
      else if (fact !== "writerRole") done = F.kind(item.field) === "listbox" || item.field.getAttribute("role") === "combobox" ? await suggested(item, value, /^writer(Name|Last|Ipi)$/.test(fact) ? writer.ipi : "") : await into(item, value);
      if (!done) item.fact = "";
    }
    return look();
  }
  // Did it stay, does the form complain, are there new boxes? What it took out again is the member's, with the form's own words.
  const complaint = field => { const ids = `${field.getAttribute("aria-errormessage") || ""} ${field.getAttribute("aria-invalid") === "true" ? field.getAttribute("aria-describedby") || "" : ""}`.split(/\s+/).filter(Boolean); return ids.map(id => document.getElementById(id)).filter(node => node && F.seen(node)).map(node => node.textContent.replace(/\s+/g, " ").trim()).filter(Boolean).join(" ").slice(0, 160); };
  let before = new Set(); const snap = () => { before = new Set(F.every().filter(F.shown)); };
  async function look() {
    await wait(600); if (F.checked()) return { ...form.state("check"), fresh: false };
    for (const item of F.done()) {
      const { field, value } = item, text = /^(text|email|tel|url|textarea|number)$/.test(F.kind(field)); item.trouble = field.getAttribute("aria-invalid") === "true" ? complaint(field) || "!" : "";
      if (text && !field.value || F.isChoice(field) && !item.fields.some(one => one.checked || one.getAttribute("aria-checked") === "true")) F.drop(item, item.trouble || "gone"); else if (text && field.value !== value && !same(field.value, value)) item.trouble = "changed";
    }
    return { ...form.state(), fresh: F.every().filter(F.shown).some(field => !before.has(field)) };
  }
  // The next thing only the member knows, one at a time; what the form wants first. His words go in that one box.
  const must = item => item.field.required || item.field.getAttribute("aria-required") === "true" || /\*/.test(item.label) || /\brequired\b/i.test(item.label); let asking = null;
  function question(skip) { const list = open().filter(item => item.label && !skip.includes(keyOf(item))); asking = list.find(must) || list[0] || null; return asking ? { label: asking.label, key: keyOf(asking), options: options(asking), type: F.kind(asking.field) } : null; }
  async function answer(key, value, pick) { if (!asking || keyOf(asking) !== key || !asking.field.isConnected || F.answered(asking)) return { ...form.state(), put: false, fresh: false }; snap(); const done = await into(asking, String(value || "").slice(0, 500), Number.isInteger(pick) ? [pick] : null); return { ...await look(), put: done }; }
  root.sigmundSheetForm = { boxes, put, look, question, answer };
})(globalThis);
