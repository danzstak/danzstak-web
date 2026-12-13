"use strict";
// Tell us what's broken (G7, owner 19 Nov: "A 'Beta, tell us what's broken' link in Menu"). One kit sheet: which part
// of DanzStak, what happened, Send. It goes through the support ticket route that already exists (stored by DanzStak,
// emailed to support@danzstak.com with the member's own address as Reply-To), so nothing new runs on the server.
// The details a fixer needs are added by themselves: the page (no query string: it can hold tokens), the app version,
// the phone or browser, the language and the screen size. Never a password, code or card number: the sheet says so.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {"it": {"Tell us what's broken": "Dicci cosa non va", "Something not working or looking wrong? Tell us and we'll fix it.": "Qualcosa non funziona o si vede male? Diccelo e lo sistemiamo.", "Which part?": "Quale parte?", "Mix": "Mix", "Profile": "Profilo", "SYNC": "SYNC", "EPK & Booking": "EPK e booking", "Bazaar": "Bazaar", "Events": "Eventi", "The Signal": "The Signal", "Something else": "Altro", "What happened? What did you expect?": "Cosa è successo? Cosa ti aspettavi?", "We add the page, app version, phone and screen size. Never put passwords, codes or card numbers here.": "Aggiungiamo noi la pagina, la versione dell'app, il telefono e lo schermo. Non scrivere mai password, codici o numeri di carta.", "Send": "Invia", "Sending…": "Invio…", "You sent one a moment ago. Try again in 10 minutes.": "Ne hai appena mandata una. Riprova tra 10 minuti.", "Thanks! We got it.": "Grazie! L'abbiamo ricevuta.", "Ticket {id}. We'll write to your email if we need more.": "Richiesta {id}. Ti scriviamo per email se ci serve altro.", "Close": "Chiudi", "That didn't go through. Try again in a moment.": "Non è andata. Riprova tra un attimo."}, "fr": {"Tell us what's broken": "Dis-nous ce qui ne va pas", "Something not working or looking wrong? Tell us and we'll fix it.": "Quelque chose ne marche pas ou s'affiche mal ? Dis-le-nous et on répare.", "Which part?": "Quelle partie ?", "Mix": "Mix", "Profile": "Profil", "SYNC": "SYNC", "EPK & Booking": "EPK et booking", "Bazaar": "Bazaar", "Events": "Événements", "The Signal": "The Signal", "Something else": "Autre chose", "What happened? What did you expect?": "Que s'est-il passé ? À quoi t'attendais-tu ?", "We add the page, app version, phone and screen size. Never put passwords, codes or card numbers here.": "On ajoute la page, la version de l'app, le téléphone et la taille d'écran. N'écris jamais de mot de passe, de code ou de numéro de carte.", "Send": "Envoyer", "Sending…": "Envoi…", "You sent one a moment ago. Try again in 10 minutes.": "Tu viens d'en envoyer un. Réessaie dans 10 minutes.", "Thanks! We got it.": "Merci ! On l'a reçu.", "Ticket {id}. We'll write to your email if we need more.": "Demande {id}. On t'écrira par e-mail s'il nous faut plus.", "Close": "Fermer", "That didn't go through. Try again in a moment.": "Ça n'est pas passé. Réessaie dans un instant."}, "es": {"Tell us what's broken": "Dinos qué falla", "Something not working or looking wrong? Tell us and we'll fix it.": "¿Algo no funciona o se ve mal? Dínoslo y lo arreglamos.", "Which part?": "¿Qué parte?", "Mix": "Mix", "Profile": "Perfil", "SYNC": "SYNC", "EPK & Booking": "EPK y booking", "Bazaar": "Bazaar", "Events": "Eventos", "The Signal": "The Signal", "Something else": "Otra cosa", "What happened? What did you expect?": "¿Qué pasó? ¿Qué esperabas?", "We add the page, app version, phone and screen size. Never put passwords, codes or card numbers here.": "Añadimos la página, la versión de la app, el teléfono y el tamaño de pantalla. Nunca pongas contraseñas, códigos ni números de tarjeta.", "Send": "Enviar", "Sending…": "Enviando…", "You sent one a moment ago. Try again in 10 minutes.": "Acabas de enviar uno. Inténtalo de nuevo en 10 minutos.", "Thanks! We got it.": "¡Gracias! Lo recibimos.", "Ticket {id}. We'll write to your email if we need more.": "Solicitud {id}. Te escribiremos por correo si necesitamos más.", "Close": "Cerrar", "That didn't go through. Try again in a moment.": "No se pudo enviar. Inténtalo de nuevo en un momento."}};
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => String(WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  // The parts a tester can name; the value goes into the ticket in English so support reads one language.
  const PARTS = [
    ["mix", "Mix"], ["profile", "Profile"], ["sync", "SYNC"], ["epk", "EPK & Booking"],
    ["bazaar", "Bazaar"], ["events", "Events"], ["signal", "The Signal"], ["other", "Something else"]
  ];
  const MIN = 10, MAX = 2000;

  async function appVersion() {
    try {
      const names = await caches.keys();
      const shell = names.map(name => /^danzstak-shell-v(\d+)$/.exec(name)).filter(Boolean).map(match => Number(match[1])).sort((a, b) => b - a)[0];
      return shell ? `v${shell}` : "unknown";
    } catch { return "unknown"; }
  }

  // What is attached by itself. Exported for the check, so it can see that no query string or address is sent.
  function details({ part, page = location.pathname + location.hash, app, agent = navigator.userAgent, lang = document.documentElement.lang || navigator.language, width = innerWidth, height = innerHeight, standalone = matchMedia?.("(display-mode: standalone)").matches }) {
    const cleanPage = String(page).replace(/[?].*$/, "").slice(0, 200);
    return [
      "--- Sent with Tell us what's broken ---",
      `Part: ${part}`,
      `Page: ${cleanPage}`,
      `App: ${app}${standalone ? " (installed)" : ""}`,
      `Device: ${String(agent).slice(0, 200)}`,
      `Language: ${String(lang).slice(0, 20)}`,
      `Screen: ${Math.round(width)}x${Math.round(height)}`
    ].join("\n");
  }

  function open(opener) {
    const box = el("form", "bug-report"); box.noValidate = true;
    box.append(el("p", "ds-note bug-report__lead", t("Something not working or looking wrong? Tell us and we'll fix it.")));
    const chips = el("div", "bug-report__parts"); chips.setAttribute("role", "radiogroup"); chips.setAttribute("aria-label", t("Which part?"));
    box.append(el("p", "bug-report__label", t("Which part?")), chips);
    let part = "";
    for (const [value, label] of PARTS) {
      const chip = el("button", "ds-chip bug-report__part", t(label)); chip.type = "button"; chip.dataset.part = value;
      chip.setAttribute("role", "radio"); chip.setAttribute("aria-checked", "false");
      chip.addEventListener("click", () => {
        part = value;
        for (const other of chips.children) other.setAttribute("aria-checked", String(other === chip));
        update();
      });
      chips.append(chip);
    }
    // A plain label above the box: the kit's floating label is made for one-line fields and would sit on the words.
    const field = el("label", "bug-report__field"), text = el("textarea", "bug-report__text");
    text.rows = 5; text.maxLength = MAX;
    field.append(el("span", "bug-report__label", t("What happened? What did you expect?")), text);
    const count = el("p", "bug-report__count", `0/${MAX}`);
    box.append(field, count, el("p", "ds-note bug-report__private", t("We add the page, app version, phone and screen size. Never put passwords, codes or card numbers here.")));
    const status = el("p", "ds-note bug-report__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const send = el("button", "ds-btn ds-btn--go ds-btn--block", t("Send")); send.type = "submit"; send.disabled = true;
    box.append(status, send);
    function update() {
      count.textContent = `${text.value.length}/${MAX}`;
      send.disabled = !part || text.value.trim().length < MIN;
    }
    text.addEventListener("input", update);
    box.addEventListener("submit", async event => {
      event.preventDefault();
      if (send.disabled) return;
      send.disabled = true; status.textContent = t("Sending…");
      const words = text.value.trim(), label = PARTS.find(([value]) => value === part)[1];
      const message = `${words}\n\n${details({ part: label, app: await appVersion() })}`;
      const subject = `Broken: ${label} · ${words.replace(/\s+/g, " ").slice(0, 80)}`.slice(0, 120);
      try {
        const response = await fetch(API + "/support-tickets", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category: "technical", subject, message }) });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) { location.href = "/?return=" + encodeURIComponent(location.pathname.replace(/^\//, "") || "feed.html"); return; }
        if (response.status === 429) { status.textContent = t("You sent one a moment ago. Try again in 10 minutes."); send.disabled = false; return; }
        if (!response.ok || !data.ticketId) throw new Error("");
        box.replaceChildren(
          el("p", "bug-report__done", t("Thanks! We got it.")),
          el("p", "ds-note", t("Ticket {id}. We'll write to your email if we need more.", { id: String(data.ticketId).slice(0, 8) }))
        );
        const close = el("button", "ds-btn ds-btn--quiet ds-btn--block", t("Close")); close.type = "button";
        close.addEventListener("click", () => sheet?.close());
        box.append(close);
        close.focus();
      } catch {
        status.textContent = t("That didn't go through. Try again in a moment.");
        send.disabled = false;
      }
    });
    const sheet = window.danzstakSheet?.open({ title: t("Tell us what's broken"), content: box, opener });
    return sheet;
  }

  window.danzstakBugReport = { open, details, WORDS };
  document.addEventListener("click", event => {
    const trigger = event.target.closest?.("[data-bug-report]");
    if (!trigger) return;
    event.preventDefault();
    // On phones the Menu is a screen with its own history step, and a tap outside it closes it through Back, which
    // would also close the sheet. So close the Menu first (its Back), then open the sheet on the page under it.
    if (document.body.classList.contains("mobile-menu-open") && history.state?.danzstakMenuOpen === true) {
      addEventListener("popstate", () => setTimeout(() => open(document.querySelector("[aria-controls=\"mobileNavMenu\"]")), 0), { once: true });
      history.back();
      return;
    }
    open(trigger);
  });
})();
