"use strict";
// Open the box (owner 27 Dec 2026: "The hardest thing to get is somebody to open the box and get to work"; "Build the first job"). Right after sign-up
// Sigmund asks who they are and their town, and starts their EPK with them: one job, no tour. Someone who stopped gets the one next thing and one button.
// What is next, and how long a "Not now" lasts, is the server's (sigmund-first-job.mjs). On epk.html this file only carries the answers in and shows the box.
(() => {
  const API = "https://api.danzstak.com", CARRY = "danzstak_sigmund_first", SEEN = "danzstak_sigmund_asked";
  const WORDS = {
    it: {"Let's start your EPK": "Iniziamo il tuo EPK", "I'm Sigmund. Tell me who you are and I'll start your EPK, the page clubs and press ask for. Your first one is free.": "Sono Sigmund. Dimmi chi sei e inizio il tuo EPK, la pagina che chiedono locali e stampa. Il primo è gratis.", "I'm Sigmund. Tell me who you are and we'll start your EPK, the page clubs and press ask for.": "Sono Sigmund. Dimmi chi sei e iniziamo il tuo EPK, la pagina che chiedono locali e stampa.", "Act name": "Nome d'arte o della band", "Home town": "Città", "I'm a": "Sono", "Band": "Band", "DJ": "DJ", "Solo artist": "Artista solista", "Electronic live act": "Live elettronico", "Your act's name, town and public pages go to our AI provider to write the draft. Only you see it until you publish.": "Il nome, la città e le pagine pubbliche del tuo progetto vanno al nostro fornitore di IA per scrivere la bozza. La vedi solo tu finché non la pubblichi.", "Start my free EPK": "Inizia il mio EPK gratis", "Start my EPK": "Inizia il mio EPK", "Not now": "Non ora", "I don't play music": "Non suono", "What brings you here?": "Cosa ti porta qui?", "I sell records or merch": "Vendo dischi o merch", "I put on shows": "Organizzo concerti", "I'm here for the music": "Sono qui per la musica", "Pick up where you left off": "Riprendi da dove eri", "Your EPK draft is waiting. Read it over, fix what's wrong and save it.": "La bozza del tuo EPK ti aspetta. Rileggila, correggi quello che non va e salvala.", "Open my draft": "Apri la mia bozza", "The next thing for your EPK": "La prossima cosa per il tuo EPK", "Add your act name.": "Aggiungi il nome del tuo progetto.", "Add a photo.": "Aggiungi una foto.", "Add a short bio.": "Aggiungi una breve bio.", "Add a link to your music.": "Aggiungi un link alla tua musica.", "Add a live video or a second photo.": "Aggiungi un video dal vivo o una seconda foto.", "Add a booking email or phone.": "Aggiungi un'email o un telefono per il booking.", "Everything clubs need is there. Publish it and you have a link to send.": "C'è tutto quello che serve ai locali. Pubblicalo e hai un link da mandare.", "Open my EPK": "Apri il mio EPK"},
    fr: {"Let's start your EPK": "On commence ton EPK", "I'm Sigmund. Tell me who you are and I'll start your EPK, the page clubs and press ask for. Your first one is free.": "Je suis Sigmund. Dis-moi qui tu es et je commence ton EPK, la page que demandent les salles et la presse. Le premier est gratuit.", "I'm Sigmund. Tell me who you are and we'll start your EPK, the page clubs and press ask for.": "Je suis Sigmund. Dis-moi qui tu es et on commence ton EPK, la page que demandent les salles et la presse.", "Act name": "Nom d'artiste ou du groupe", "Home town": "Ville", "I'm a": "Je suis", "Band": "Groupe", "DJ": "DJ", "Solo artist": "Artiste solo", "Electronic live act": "Live électronique", "Your act's name, town and public pages go to our AI provider to write the draft. Only you see it until you publish.": "Le nom, la ville et les pages publiques de ton projet vont à notre fournisseur d'IA pour écrire le brouillon. Toi seul le vois tant que tu ne le publies pas.", "Start my free EPK": "Commencer mon EPK gratuit", "Start my EPK": "Commencer mon EPK", "Not now": "Pas maintenant", "I don't play music": "Je ne joue pas de musique", "What brings you here?": "Qu'est-ce qui t'amène ?", "I sell records or merch": "Je vends des disques ou du merch", "I put on shows": "J'organise des concerts", "I'm here for the music": "Je suis là pour la musique", "Pick up where you left off": "Reprends où tu en étais", "Your EPK draft is waiting. Read it over, fix what's wrong and save it.": "Le brouillon de ton EPK t'attend. Relis-le, corrige ce qui ne va pas et enregistre-le.", "Open my draft": "Ouvrir mon brouillon", "The next thing for your EPK": "La prochaine étape pour ton EPK", "Add your act name.": "Ajoute le nom de ton projet.", "Add a photo.": "Ajoute une photo.", "Add a short bio.": "Ajoute une courte bio.", "Add a link to your music.": "Ajoute un lien vers ta musique.", "Add a live video or a second photo.": "Ajoute une vidéo live ou une deuxième photo.", "Add a booking email or phone.": "Ajoute un e-mail ou un téléphone de booking.", "Everything clubs need is there. Publish it and you have a link to send.": "Tout ce qu'il faut aux salles est là. Publie-le et tu as un lien à envoyer.", "Open my EPK": "Ouvrir mon EPK"},
    es: {"Let's start your EPK": "Empecemos tu EPK", "I'm Sigmund. Tell me who you are and I'll start your EPK, the page clubs and press ask for. Your first one is free.": "Soy Sigmund. Dime quién eres y empiezo tu EPK, la página que piden las salas y la prensa. El primero es gratis.", "I'm Sigmund. Tell me who you are and we'll start your EPK, the page clubs and press ask for.": "Soy Sigmund. Dime quién eres y empezamos tu EPK, la página que piden las salas y la prensa.", "Act name": "Nombre artístico o del grupo", "Home town": "Ciudad", "I'm a": "Soy", "Band": "Grupo", "DJ": "DJ", "Solo artist": "Artista solista", "Electronic live act": "Directo electrónico", "Your act's name, town and public pages go to our AI provider to write the draft. Only you see it until you publish.": "El nombre, la ciudad y las páginas públicas de tu proyecto van a nuestro proveedor de IA para escribir el borrador. Solo tú lo ves hasta que lo publiques.", "Start my free EPK": "Empezar mi EPK gratis", "Start my EPK": "Empezar mi EPK", "Not now": "Ahora no", "I don't play music": "No toco música", "What brings you here?": "¿Qué te trae por aquí?", "I sell records or merch": "Vendo discos o merch", "I put on shows": "Organizo conciertos", "I'm here for the music": "Vengo por la música", "Pick up where you left off": "Sigue donde lo dejaste", "Your EPK draft is waiting. Read it over, fix what's wrong and save it.": "El borrador de tu EPK te espera. Léelo, corrige lo que esté mal y guárdalo.", "Open my draft": "Abrir mi borrador", "The next thing for your EPK": "Lo siguiente para tu EPK", "Add your act name.": "Añade el nombre de tu proyecto.", "Add a photo.": "Añade una foto.", "Add a short bio.": "Añade una bio corta.", "Add a link to your music.": "Añade un enlace a tu música.", "Add a live video or a second photo.": "Añade un vídeo en directo o una segunda foto.", "Add a booking email or phone.": "Añade un correo o teléfono de contratación.", "Everything clubs need is there. Publish it and you have a link to send.": "Ya está todo lo que piden las salas. Publícalo y tienes un enlace para enviar.", "Open my EPK": "Abrir mi EPK"}
  };
  const NEXT = { name: ["Add your act name.", "artistName"], photo: ["Add a photo.", "epkDropZone"], bio: ["Add a short bio.", "shortBio"], music: ["Add a link to your music.", "musicLinks"], live: ["Add a live video or a second photo.", "videoLinks"], contact: ["Add a booking email or phone.", "bookingEmail"], publish: ["Everything clubs need is there. Publish it and you have a link to send.", "publishEpk"] };
  const ACTS = [["band", "Band"], ["dj", "DJ"], ["solo", "Solo artist"], ["electronic", "Electronic live act"]];
  const read = (store, key) => { try { return window[store].getItem(key) || ""; } catch { return ""; } }, write = (store, key, value) => { try { window[store].setItem(key, value); } catch { /* private mode */ } };
  const language = () => String(window.danzstakLanguage?.current?.() || read("localStorage", "danzstak_language") || document.documentElement.lang || navigator.language || "en").slice(0, 2);
  const t = text => WORDS[language()]?.[text] || text;
  const answer = value => fetch(`${API}/sigmund/first`, { method: "POST", credentials: "include", cache: "no-store", keepalive: true, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer: value }) }).catch(() => {});
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const onEpk = /^\/epk(\.html)?\/?$/.test(location.pathname);
  // Where each next thing is done. Never a member's own text in the address.
  const address = next => next.job === "start" ? "/epk.html?sigmund=drive" : next.job === "draft" ? "/epk.html" : `/epk.html?${/^[a-f0-9]{10}$/.test(next.epk || "") ? `epk=${next.epk}&` : ""}next=${NEXT[next.missing] ? next.missing : "publish"}`;

  // Resolves "go" (they are on their way to the job), "no" or "other".
  function show(next, named) {
    return new Promise(resolve => {
      const box = el("dialog", "ds-onboard ds-onboard--first"), logo = el("img"), title = el("h2"), body = el("div");
      title.id = "dsFirstTitle"; box.setAttribute("aria-labelledby", title.id); logo.src = "/assets/danzstak-logo-192.png"; logo.alt = "DanzStak"; logo.width = 48; logo.height = 48;
      const done = (value, to) => { void answer(value); box.close(); box.remove(); resolve(value === "other" && to ? "go" : value); if (to) location.assign(to); };
      const button = (className, text, run) => { const node = el("button", className, t(text)); node.type = "button"; node.addEventListener("click", run); return node; };
      const later = () => button("", "Not now", () => done("no"));
      function other() {
        const rows = el("div", "ds-row ds-row--stack ds-first-picks"); title.textContent = t("What brings you here?");
        rows.append(later(), button("", "I'm here for the music", () => done("other")), button("", "I put on shows", () => done("other", "/post-gig.html")), button("", "I sell records or merch", () => done("other", "/store.html?manage=1")));
        body.replaceChildren(rows); rows.lastChild.focus();
      }
      if (next.job === "start") {
        const form = el("form"), field = (text, input) => { const label = el("label", "", t(text)); label.append(input); return label; }, row = el("div", "ds-row"), go = el("button", "ds-go", t(next.free ? "Start my free EPK" : "Start my EPK"));
        const name = Object.assign(el("input"), { name: "act", maxLength: 120, required: true, autocomplete: "organization", value: String(named || window.danzstakCurrentProfile?.name || "").slice(0, 120) }), town = Object.assign(el("input"), { name: "town", maxLength: 120, required: true, autocomplete: "address-level2" }), act = el("select"); act.name = "kind";
        for (const [value, text] of ACTS) { const option = el("option", "", t(text)); option.value = value; act.append(option); }
        title.textContent = t("Let's start your EPK"); go.type = "submit"; row.append(later(), go);
        form.append(el("p", "", t(next.free ? "I'm Sigmund. Tell me who you are and I'll start your EPK, the page clubs and press ask for. Your first one is free." : "I'm Sigmund. Tell me who you are and we'll start your EPK, the page clubs and press ask for.")), field("Act name", name), field("Home town", town), field("I'm a", act), el("p", "ds-first-note", t("Your act's name, town and public pages go to our AI provider to write the draft. Only you see it until you publish.")), row, button("ds-first-other", "I don't play music", other));
        form.addEventListener("submit", event => {
          event.preventDefault(); const said = { name: name.value.trim(), town: town.value.trim(), act: act.value }; if (!said.name) { name.focus(); return; } if (!said.town) { town.focus(); return; }
          write("sessionStorage", CARRY, JSON.stringify(said)); done("go", address(next));
        });
        body.append(form);
      } else {
        const draft = next.job === "draft", row = el("div", "ds-row"); title.textContent = t(draft ? "Pick up where you left off" : "The next thing for your EPK");
        row.append(later(), button("ds-go", draft ? "Open my draft" : "Open my EPK", () => done("go", address(next))));
        body.append(el("p", "", t(draft ? "Your EPK draft is waiting. Read it over, fix what's wrong and save it." : (NEXT[next.missing] || NEXT.publish)[0])), row);
      }
      box.addEventListener("cancel", event => { event.preventDefault(); done("no"); });
      box.append(logo, title, body); document.body.append(box); box.showModal();
      if (next.job === "start") (body.querySelector("[name=act]").value ? body.querySelector("[name=town]") : body.querySelector("[name=act]")).focus();
    });
  }
  // Never over another window, and never for someone who came for a call, a gift, a post or a job already under way.
  const free = () => !document.querySelector("dialog[open]") && document.visibilityState === "visible";
  const busy = () => onEpk || /[?&](invite|invited|gift|sigmund|manage|checkout|session_id)=/.test(location.search) || /^#post-/.test(location.hash);
  // "" when there is nothing to show; "asked" when he already asked in this visit, so nothing else asks either.
  async function offer(named = "") {
    if (busy()) return ""; if (read("sessionStorage", SEEN)) return "asked";
    try {
      const response = await fetch(`${API}/sigmund?first=1`, { credentials: "include", cache: "no-store" }); if (!response.ok) return "";
      const next = await response.json(); if (!["start", "draft", "finish"].includes(next.job)) return ""; // nothing to do, an older server, or not known now
      while (!free()) await new Promise(wait => setTimeout(wait, 700));
      write("sessionStorage", SEEN, "1"); return await show(next, named);
    } catch { return ""; }
  }
  // On epk.html: what they told him, once.
  function brought() { const kept = read("sessionStorage", CARRY); if (!kept) return null; try { window.sessionStorage.removeItem(CARRY); const said = JSON.parse(kept); return said.name && said.town ? { name: String(said.name).slice(0, 120), town: String(said.town).slice(0, 120), act: ACTS.some(([value]) => value === said.act) ? said.act : "band" } : null; } catch { return null; } }
  // On epk.html?next=photo: that box, in view, whichever step of the guide it is in.
  function point() {
    const query = new URLSearchParams(location.search), id = NEXT[query.get("next")]?.[1]; if (!id) return;
    query.delete("next"); try { history.replaceState(history.state, "", `${location.pathname}${query.size ? `?${query}` : ""}${location.hash}`); } catch { /* the address keeps it */ }
    const node = document.getElementById(id); if (!node) return;
    if (!node.getClientRects().length && document.body.classList.contains("epk-guided")) document.getElementById("showAllFields")?.click();
    // After the builder's own scroll and focus. What loads late above it can push it away on a slow phone, so it is brought back for a few seconds,
    // until they touch the page: from then on the scroll is theirs.
    setTimeout(() => {
      const target = node.closest("label") || node, show = () => target.scrollIntoView({ block: "center", behavior: "instant" }), mine = ["wheel", "touchstart", "pointerdown", "keydown"];
      node.focus({ preventScroll: true }); target.classList.add("ds-first-here"); show();
      const until = Date.now() + 8000, timer = setInterval(() => { const { top, bottom } = target.getBoundingClientRect(); if (Date.now() > until) stop(); else if (top < 0 || bottom > innerHeight && top > innerHeight / 2) show(); }, 250);
      function stop() { clearInterval(timer); for (const name of mine) window.removeEventListener(name, stop); }
      for (const name of mine) window.addEventListener(name, stop, { passive: true });
    }, 400);
  }
  window.danzstakSigmundFirstJob = Object.freeze({ offer, address, brought });
  if (onEpk) { if (window.danzstakEpkBuilderLoaded) point(); else window.addEventListener("danzstak:epk-builder-loaded", () => setTimeout(point, 0), { once: true }); }
})();
