// Admin → Sigmund → Sigmund Server (docs/tasks/88-sigmund-server-link.md; the server is infrastructure/auth-api/sigmund-machine.mjs). Each band with a laptop, and
// "this isn't the band": one button stops all his work for that act, and only a person at DanzStak lets him start again. Two taps each. Owner only, checked there.
(() => {
  "use strict";
  const API = "https://api.danzstak.com", byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Bands with Sigmund on their laptop. If someone says this isn't the band, stop him here. Only you can let him start again.": "Band con Sigmund sul portatile. Se qualcuno dice che non è la band, fermalo qui. Solo tu puoi farlo ripartire.", "Stop all work for {band}": "Ferma tutto il lavoro per {band}", "Tap again: everything stops now": "Tocca di nuovo: si ferma tutto ora", "I've checked, let him start again": "Ho controllato, può ripartire", "Tap again: he works for {band} again": "Tocca di nuovo: torna a lavorare per {band}", "On": "Acceso", "Stopped": "Fermo", "Stopping": "Si sta fermando", "Checking": "Controllo", "No signal": "Nessun segnale", "No laptop": "Nessun portatile", "Stopped: this isn't the band": "Fermo: non è la band", "{n} stopped for you to look at": "{n} fermi da controllare", "{n} with a laptop": "{n} con un portatile", "Nobody yet": "Ancora nessuno", "this band": "questa band", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Couldn't load. Try again.": "Non si è caricato. Riprova.", "open": "aperto", "closed": "chiuso", "Stopped all of Sigmund's work for a band": "Fermato tutto il lavoro di Sigmund per una band", "Let Sigmund work for a band again": "Fatto ripartire Sigmund per una band" },
    fr: { "Bands with Sigmund on their laptop. If someone says this isn't the band, stop him here. Only you can let him start again.": "Les groupes qui ont Sigmund sur leur ordinateur. Si quelqu'un dit que ce n'est pas le groupe, arrêtez-le ici. Vous seul pouvez le laisser repartir.", "Stop all work for {band}": "Arrêter tout le travail pour {band}", "Tap again: everything stops now": "Touchez encore : tout s'arrête maintenant", "I've checked, let him start again": "J'ai vérifié, il peut repartir", "Tap again: he works for {band} again": "Touchez encore : il retravaille pour {band}", "On": "En marche", "Stopped": "Arrêté", "Stopping": "Arrêt en cours", "Checking": "Vérification", "No signal": "Pas de signal", "No laptop": "Pas d'ordinateur", "Stopped: this isn't the band": "Arrêté : ce n'est pas le groupe", "{n} stopped for you to look at": "{n} arrêtés, à vérifier", "{n} with a laptop": "{n} avec un ordinateur", "Nobody yet": "Personne pour l'instant", "this band": "ce groupe", "That didn't work. Try again.": "Ça n'a pas marché. Réessayez.", "Couldn't load. Try again.": "Chargement impossible. Réessayez.", "open": "ouvert", "closed": "fermé", "Stopped all of Sigmund's work for a band": "Tout le travail de Sigmund arrêté pour un groupe", "Let Sigmund work for a band again": "Sigmund peut retravailler pour un groupe" },
    es: { "Bands with Sigmund on their laptop. If someone says this isn't the band, stop him here. Only you can let him start again.": "Bandas con Sigmund en su portátil. Si alguien dice que esta no es la banda, páralo aquí. Solo tú puedes dejarle seguir.", "Stop all work for {band}": "Parar todo el trabajo para {band}", "Tap again: everything stops now": "Toca otra vez: todo se para ya", "I've checked, let him start again": "Lo he revisado, puede seguir", "Tap again: he works for {band} again": "Toca otra vez: vuelve a trabajar para {band}", "On": "Encendido", "Stopped": "Parado", "Stopping": "Parando", "Checking": "Comprobando", "No signal": "Sin señal", "No laptop": "Sin portátil", "Stopped: this isn't the band": "Parado: no es la banda", "{n} stopped for you to look at": "{n} parados para que los mires", "{n} with a laptop": "{n} con portátil", "Nobody yet": "Nadie todavía", "this band": "esta banda", "That didn't work. Try again.": "No funcionó. Prueba otra vez.", "Couldn't load. Try again.": "No se pudo cargar. Prueba otra vez.", "open": "abierto", "closed": "cerrado", "Stopped all of Sigmund's work for a band": "Parado todo el trabajo de Sigmund para una banda", "Let Sigmund work for a band again": "Sigmund vuelve a trabajar para una banda" }
  };
  let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
  const lang = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en";
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const LOG = { sigmund_act_hold: "Stopped all of Sigmund's work for a band", sigmund_act_lift: "Let Sigmund work for a band again" }, STATE = { on: "On", stopped: "Stopped", stopping: "Stopping", checking: "Checking", offline: "No signal", none: "No laptop", held: "Stopped: this isn't the band" }, FOLD_KEY = "danzstak_ops_sigmund_acts_open";

  function fold(summary) {
    const toggle = byId("opsSigActsToggle"), body = byId("opsSigActsBody"); byId("opsSigActs").hidden = false; byId("opsSigActsNote").textContent = t("Bands with Sigmund on their laptop. If someone says this isn't the band, stop him here. Only you can let him start again."); byId("opsSigActsSummary").textContent = summary;
    const set = open => { toggle.setAttribute("aria-expanded", String(open)); body.hidden = !open; toggle.setAttribute("aria-label", `Sigmund Server: ${t(open ? "open" : "closed")}. ${summary}`); };
    let open = false; try { open = localStorage.getItem(FOLD_KEY) === "1"; } catch {} set(open);
    toggle.onclick = () => { const next = toggle.getAttribute("aria-expanded") !== "true"; try { localStorage.setItem(FOLD_KEY, next ? "1" : "0"); } catch {} set(next); };
  }
  function show(acts) {
    const parts = [];
    for (const act of acts) {
      const band = act.band || t("this band"), held = act.state === "held", first = t(held ? "I've checked, let him start again" : "Stop all work for {band}", { band }), again = t(held ? "Tap again: he works for {band} again" : "Tap again: everything stops now", { band });
      const head = el("p", "ops-sig__out-head", band), line = el("p", "ops-sig__line", [t(STATE[act.state] || "No signal"), act.laptop].filter(Boolean).join(" · ")), node = el("button", "ds-btn ds-btn--quiet", first), row = el("div", "ops-sig__out-actions"), status = el("p", "ops-give__status"); let armed = false;
      head.style.overflowWrap = "anywhere"; node.type = "button"; node.style.whiteSpace = "normal"; status.setAttribute("aria-live", "polite"); row.append(node); parts.push(head, line, row, status);
      node.addEventListener("click", async () => {
        if (!armed) { armed = true; node.textContent = again; return; } node.disabled = true;
        try { const response = await fetch(`${API}/ops/sigmund`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: held ? "act-lift" : "act-hold", act: act.act }) }), answer = await response.json(); if (!response.ok || !Array.isArray(answer.acts)) throw new Error("acts"); show(answer.acts); }
        catch { status.textContent = t("That didn't work. Try again."); node.disabled = false; armed = false; node.textContent = first; }
      });
    }
    byId("opsSigActsBox").replaceChildren(...parts); const stopped = acts.filter(act => act.state === "held").length; fold(stopped ? t("{n} stopped for you to look at", { n: stopped }) : acts.length ? t("{n} with a laptop", { n: acts.filter(act => act.laptop).length }) : t("Nobody yet"));
  }
  async function load() {
    try {
      const response = await fetch(`${API}/ops/sigmund?view=machines`, { credentials: "include", cache: "no-store" }); if ([401, 403, 404].includes(response.status)) return; if (!response.ok) throw new Error("acts");
      const answer = await response.json(); if (Array.isArray(answer.acts)) show(answer.acts); // an older server knows nothing of it: stays hidden
    } catch { byId("opsSigActsBox").replaceChildren(); fold(t("Couldn't load. Try again.")); }
  }
  window.danzstakOpsSigmundActs = { open: load, logWords: action => LOG[action] ? t(LOG[action]) : "" };
})();
