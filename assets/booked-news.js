"use strict";
// A first booking is news, only with the artist's yes (LAUNCH-KIT part 4, owner 17 Dec). When a save moves a booking to
// Confirmed, the server names it (newlyConfirmed) and this asks once: "Tell DanzStak you're booked?" Yes / Not now. Yes:
// DanzStak's own account posts one line in Mix and the owner gets a Signal draft to check and publish; Not now posts
// nothing. Either answer is kept on the server, so it is never asked twice. Never the fee, never the club's contact.
// On The Signal (signal.html?draft=<id>), the owner's bell opens that draft in the writer, every word his to change.
(() => {
  const api = "https://api.danzstak.com";
  // Claude's wording (owner's OK in the PR), except "Tell DanzStak you're booked?" (the queue row).
  const WORDS = {
    it: { "Tell DanzStak you're booked?": "Dici a DanzStak che hai una data?", "You're booked at {club}. DanzStak can share it in Mix and on The Signal. Only the act, the club, the town and the date; never the fee.": "Hai una data a {club}. DanzStak può condividerla in Mix e su The Signal. Solo il nome, il locale, la città e la data; mai il cachet.", "Yes, share it": "Sì, condividila", "Not now": "Non ora", "Shared. Thank you!": "Condivisa. Grazie!", "Kept to yourself.": "Resta tra te e il locale.", "Couldn't send. Try again.": "Invio non riuscito. Riprova.", "Close": "Chiudi" },
    fr: { "Tell DanzStak you're booked?": "Dire à DanzStak que tu as une date ?", "You're booked at {club}. DanzStak can share it in Mix and on The Signal. Only the act, the club, the town and the date; never the fee.": "Tu joues à {club}. DanzStak peut le partager dans Mix et sur The Signal. Seulement le nom, le club, la ville et la date ; jamais le cachet.", "Yes, share it": "Oui, partage-le", "Not now": "Pas maintenant", "Shared. Thank you!": "Partagé. Merci !", "Kept to yourself.": "Ça reste entre toi et le club.", "Couldn't send. Try again.": "Envoi impossible. Réessaie.", "Close": "Fermer" },
    es: { "Tell DanzStak you're booked?": "¿Le cuentas a DanzStak que tienes fecha?", "You're booked at {club}. DanzStak can share it in Mix and on The Signal. Only the act, the club, the town and the date; never the fee.": "Tienes fecha en {club}. DanzStak puede compartirlo en Mix y en The Signal. Solo el nombre, el local, la ciudad y la fecha; nunca el caché.", "Yes, share it": "Sí, compártelo", "Not now": "Ahora no", "Shared. Thank you!": "Compartido. ¡Gracias!", "Kept to yourself.": "Queda entre tú y el local.", "Couldn't send. Try again.": "No se pudo enviar. Inténtalo de nuevo.", "Close": "Cerrar" },
    de: { "Tell DanzStak you're booked?": "DanzStak sagen, dass du gebucht bist?", "You're booked at {club}. DanzStak can share it in Mix and on The Signal. Only the act, the club, the town and the date; never the fee.": "Du bist im {club} gebucht. DanzStak kann es in Mix und auf The Signal teilen. Nur der Name, der Club, die Stadt und das Datum; nie die Gage.", "Yes, share it": "Ja, teilen", "Not now": "Jetzt nicht", "Shared. Thank you!": "Geteilt. Danke!", "Kept to yourself.": "Bleibt zwischen dir und dem Club.", "Couldn't send. Try again.": "Senden fehlgeschlagen. Versuch es noch mal.", "Close": "Schließen" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => (WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

  async function send(venue, answer) {
    const response = await fetch(`${api}/booked-news`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ venue, answer }) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "booked-news");
    return data.result;
  }

  // One question at a time, for each booking this save confirmed.
  const queue = [];
  let dialog = null;
  function ask(ids, venues = []) {
    for (const id of Array.isArray(ids) ? ids : []) {
      if (typeof id !== "string" || !id || queue.some(item => item.id === id)) continue;
      const venue = venues.find(item => item && String(item.venueKey || `${item.name || ""}|${item.address || ""}`) === id);
      queue.push({ id, club: String(venue?.name || "").slice(0, 160) });
    }
    if (!dialog?.open) next();
  }
  function next() {
    const item = queue.shift();
    if (!item) return;
    dialog?.remove();
    dialog = el("dialog", "booked-news");
    dialog.setAttribute("aria-labelledby", "bookedNewsTitle");
    const title = el("h2", "booked-news__title", t("Tell DanzStak you're booked?")); title.id = "bookedNewsTitle";
    const lead = el("p", "booked-news__lead", t("You're booked at {club}. DanzStak can share it in Mix and on The Signal. Only the act, the club, the town and the date; never the fee.", { club: item.club || "—" }));
    const status = el("p", "booked-news__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const actions = el("div", "booked-news__actions");
    const yes = el("button", "booked-news__btn booked-news__yes", t("Yes, share it")); yes.type = "button";
    const no = el("button", "booked-news__btn booked-news__no", t("Not now")); no.type = "button";
    const answer = async choice => {
      yes.disabled = no.disabled = true; status.textContent = "";
      try {
        await send(item.id, choice);
        status.textContent = choice === "yes" ? t("Shared. Thank you!") : t("Kept to yourself.");
        setTimeout(() => { dialog.close(); }, 900);
      } catch { status.textContent = t("Couldn't send. Try again."); yes.disabled = no.disabled = false; }
    };
    yes.addEventListener("click", () => answer("yes"));
    no.addEventListener("click", () => answer("no"));
    actions.append(yes, no);
    dialog.append(title, lead, actions, status);
    // Escape or a tap outside is not an answer: the booking asks again after the next save that confirms it, never twice
    // once answered. It closes and the next question, if any, comes.
    dialog.addEventListener("close", () => { dialog.remove(); setTimeout(next, 0); });
    document.body.append(dialog);
    dialog.showModal();
    yes.focus();
  }

  // The Signal: the owner's bell opens signal.html?draft=<id>; the draft fills the writer, nothing is published.
  async function openDraft() {
    const id = new URLSearchParams(location.search).get("draft") || "";
    if (!/^[a-f0-9]{24}$/.test(id) || !document.getElementById("signalForm")) return;
    let draft = null;
    try { const response = await fetch(`${api}/booked-news/draft?id=${id}`, { credentials: "include", cache: "no-store" }); if (response.ok) draft = await response.json(); } catch {}
    if (!draft) return;
    const started = Date.now();
    (function fill() {
      const open = document.getElementById("signalWriteOpen"), write = document.getElementById("signalWrite");
      if (write?.hidden && open && !open.hidden) open.click();
      if (write?.hidden) { if (Date.now() - started < 10000) setTimeout(fill, 250); return; }
      const set = (fieldId, value) => { const field = document.getElementById(fieldId); if (field && value) { field.value = value; field.dispatchEvent(new Event("input", { bubbles: true })); } };
      const kind = document.querySelector(`#signalForm input[name="kind"][value="${draft.kind === "news" ? "news" : "tour"}"]`); if (kind) kind.checked = true;
      set("signalHeadline", draft.headline); set("signalCity", draft.city); set("signalBody", draft.body); set("signalLink", draft.link);
      document.getElementById("signalHeadline")?.focus();
    })();
  }

  window.danzstakBookedNews = { ask };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", openDraft, { once: true }); else openDraft();
})();
