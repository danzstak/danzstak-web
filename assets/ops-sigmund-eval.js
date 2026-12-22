// Admin → Sigmund → The listing test (finder.md Part 24; owner 18 Dec 2026; the server is
// infrastructure/auth-api/sigmund-eval.mjs). Run the test (a second tap confirms) asks the server for the questions'
// numbers, then has Sigmund answer them one at a time, each saved in the private bucket as it comes, and at the end
// gathers them into sigmund-eval/<date>.json. Claude grades the answers in the managing session: 50 of 55 on 7 runs in a row is a pass. A
// question that fails is skipped and named at the end; Run the test again answers them all again.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const PATH = "/ops/sigmund/eval";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "The listing test": "Il test delle risposte", "Run the test": "Avvia il test", "Tap again to run the test": "Tocca di nuovo per avviare il test",
      "Sigmund answers the listing test's questions, one after another. His answers are saved in the private bucket. Claude grades them; 50 of 55 on 7 runs in a row is a pass. Keep this page open until it says saved.": "Sigmund risponde alle domande del test, una dopo l'altra. Le sue risposte vengono salvate nell'archivio privato. Claude le valuta; 50 su 55 per 7 volte di fila è la sufficienza. Tieni aperta questa pagina finché non dice salvato.",
      "Answering {done} of {total}…": "Risposta {done} di {total}…", "Saving…": "Salvataggio…", "Saved: {answered} of {total} answered. Claude grades them next.": "Salvato: {answered} di {total} con risposta. Ora li valuta Claude.",
      "Not answered: {list}.": "Senza risposta: {list}.", "Couldn't load. Try again.": "Impossibile caricare. Riprova.", "That didn't work. Try again.": "Non ha funzionato. Riprova." },
    fr: { "The listing test": "Le test des réponses", "Run the test": "Lancer le test", "Tap again to run the test": "Touche encore pour lancer le test",
      "Sigmund answers the listing test's questions, one after another. His answers are saved in the private bucket. Claude grades them; 50 of 55 on 7 runs in a row is a pass. Keep this page open until it says saved.": "Sigmund répond aux questions du test, l'une après l'autre. Ses réponses sont enregistrées dans le stockage privé. Claude les note ; 50 sur 55, 7 fois de suite, suffit pour réussir. Garde cette page ouverte jusqu'à ce qu'elle dise enregistré.",
      "Answering {done} of {total}…": "Réponse {done} sur {total}…", "Saving…": "Enregistrement…", "Saved: {answered} of {total} answered. Claude grades them next.": "Enregistré : {answered} sur {total} avec une réponse. Claude les note ensuite.",
      "Not answered: {list}.": "Sans réponse : {list}.", "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie." },
    es: { "The listing test": "La prueba de respuestas", "Run the test": "Hacer la prueba", "Tap again to run the test": "Toca otra vez para hacer la prueba",
      "Sigmund answers the listing test's questions, one after another. His answers are saved in the private bucket. Claude grades them; 50 of 55 on 7 runs in a row is a pass. Keep this page open until it says saved.": "Sigmund responde las preguntas de la prueba, una tras otra. Sus respuestas se guardan en el almacenamiento privado. Claude las califica; 50 de 55 en 7 pruebas seguidas es el aprobado. Deja esta página abierta hasta que diga guardado.",
      "Answering {done} of {total}…": "Respondiendo {done} de {total}…", "Saving…": "Guardando…", "Saved: {answered} of {total} answered. Claude grades them next.": "Guardado: {answered} de {total} con respuesta. Después las califica Claude.",
      "Not answered: {list}.": "Sin respuesta: {list}.", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo." }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const num = value => new Intl.NumberFormat(lang).format(Number(value) || 0);
  let built = false, busy = false, armed = 0, askReauth = status => { status.textContent = t("That didn't work. Try again."); };

  async function call(body) {
    const response = await fetch(`${API}${PATH}`, { method: body ? "POST" : "GET", credentials: "include", cache: "no-store", ...(body ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (data.reauthenticationRequired) return { reauth: true };
    return response.ok ? data : null;
  }

  async function run() {
    const status = byId("opsSigEvalState"), button = byId("opsSigEvalRun");
    busy = true; button.disabled = true;
    try {
      const start = await call(null);
      if (start?.reauth) { askReauth(status); return; }
      if (!start || !Array.isArray(start.ids)) { status.textContent = t("Couldn't load. Try again."); return; }
      const ids = start.ids, date = start.date, pace = Math.max(0, Number(start.paceMs) || 0);
      const wait = ms => new Promise(done => setTimeout(done, ms));
      const ask = id => call({ action: "question", id, date }).catch(() => null);
      for (let index = 0; index < ids.length; index += 1) {
        status.textContent = t("Answering {done} of {total}…", { done: num(index + 1), total: num(ids.length) });
        // Questions go the server's gap apart (the AI service's per-minute limit). One quiet retry after a longer
        // wait; a question that still fails is named at the end.
        if (index) await wait(pace);
        const out = await ask(ids[index]) || await wait(pace * 3).then(() => ask(ids[index]));
        if (out?.reauth) { askReauth(status); return; }
      }
      status.textContent = t("Saving…");
      const saved = await call({ action: "save", date, set: start.set });
      if (!saved || saved.reauth) { status.textContent = t("That didn't work. Try again."); return; }
      status.textContent = t("Saved: {answered} of {total} answered. Claude grades them next.", { answered: num(saved.answered), total: num(ids.length) })
        + (saved.missing?.length ? ` ${t("Not answered: {list}.", { list: saved.missing.join(", ") })}` : "");
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; button.disabled = false; }
  }

  function tap() {
    if (busy) return;
    const button = byId("opsSigEvalRun");
    if (!armed) {
      button.textContent = t("Tap again to run the test");
      armed = setTimeout(() => { armed = 0; button.textContent = t("Run the test"); }, 4000);
      return;
    }
    clearTimeout(armed); armed = 0; button.textContent = t("Run the test");
    run();
  }

  function build() {
    if (built) return; built = true;
    const card = byId("opsSigEval");
    if (!card) return;
    for (const [id, text] of [["opsSigEvalTitle", "The listing test"], ["opsSigEvalNote", "Sigmund answers the listing test's questions, one after another. His answers are saved in the private bucket. Claude grades them; 50 of 55 on 7 runs in a row is a pass. Keep this page open until it says saved."], ["opsSigEvalRun", "Run the test"]]) byId(id).textContent = t(text);
    byId("opsSigEvalRun").addEventListener("click", tap);
    card.hidden = false;
  }

  window.danzstakOpsSigmundEval = {
    open(reauth) { if (typeof reauth === "function") askReauth = reauth; build(); }
  };
})();
