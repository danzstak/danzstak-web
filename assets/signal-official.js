// A DanzStak update's own page on The Signal (SIGNAL-OFFICIAL): Take down, for an owner only. The page loads this on
// DanzStak's updates and nowhere else; the server says who is an owner and checks again when it is taken down. Two taps.
(() => {
  "use strict";
  const API = "https://api.danzstak.com", box = document.getElementById("sgOfficial");
  if (!box) return;
  const WORDS = {
    en: ["Take down", "Tap again to take it down", "Taken down. It leaves this page in a few minutes.", "That didn't work. Try again."],
    it: ["Rimuovi", "Tocca di nuovo per rimuovere", "Rimosso. Sparisce da questa pagina tra pochi minuti.", "Non è riuscito. Riprova."],
    fr: ["Retirer", "Touchez encore pour retirer", "Retiré. La page disparaît dans quelques minutes.", "Ça n'a pas marché. Réessayez."],
    es: ["Retirar", "Toca otra vez para retirarlo", "Retirado. Desaparece de esta página en unos minutos.", "No funcionó. Inténtalo de nuevo."]
  };
  const [down, again, gone, sorry] = WORDS[document.documentElement.lang.slice(0, 2)] || WORDS.en;
  fetch(`${API}/ops/me`, { credentials: "include", cache: "no-store" }).then(reply => reply.ok ? reply.json() : null).then(answer => {
    if (answer?.owner !== true) return;
    const button = document.createElement("button"), status = document.createElement("p");
    let armed = false;
    button.type = "button"; button.className = "signal-button signal-button--quiet"; button.textContent = down;
    status.setAttribute("aria-live", "polite");
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = again; return; }
      button.disabled = true;
      try {
        const reply = await fetch(`${API}/ops/sigmund`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "publicity-take-down", id: box.dataset.story }) });
        if (!reply.ok) throw new Error("take down");
        button.remove(); status.textContent = gone;
      } catch { status.textContent = sorry; button.disabled = false; armed = false; button.textContent = down; }
    });
    box.append(button, status);
    box.hidden = false;
  }).catch(() => {});
})();
