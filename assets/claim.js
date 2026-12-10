"use strict";
// Your $5 credit (claim.html; owner 2026-12-10: "make it so everyone who opens the card get $5 free credit").
// The card's button brings ?t=<card token>. Signed in, the credit is claimed at once. Signed out, the token waits on this
// phone (localStorage, 30 days) while the person signs in or joins, and the landing page sends them back here.
// Opened from the Menu with no token, the page shows what credit is left.
(() => {
  const API = "https://api.danzstak.com";
  const KEY = "danzstak_card_claim";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Open today's door": "Apri la porta di oggi", "Tap the door to open it.": "Tocca la porta per aprirla.", "Crack the secret phrase": "Scopri la frase segreta", "Every card in our countdown hides one letter. These are the letters found so far.": "Ogni biglietto del nostro conto alla rovescia nasconde una lettera. Ecco le lettere trovate finora.", "Your guess": "La tua risposta", "Guess": "Prova", "Not quite. Try again.": "Non proprio. Riprova.", "Not quite. Here's another letter.": "Non proprio. Ecco un'altra lettera.", "You cracked it! PEACE AND LOVE. Merry Christmas.": "L'hai scoperta! PEACE AND LOVE. Buon Natale.", "Type your guess first.": "Scrivi prima la tua risposta.", "Your $5 credit": "Il tuo credito di 5 $", "Back to Mix": "Torna a Mix", "DanzStak credit": "Credito DanzStak", "Spend it on any DanzStak product until 31 January 2027.": "Usalo per qualsiasi prodotto DanzStak fino al 31 gennaio 2027.", "Sign in or join DanzStak to claim it. Your $5 waits here while you do.": "Accedi o iscriviti a DanzStak per riscattarlo. I tuoi 5 $ ti aspettano qui.", "Join DanzStak free": "Iscriviti gratis a DanzStak", "Log In": "Accedi", "Build my EPK": "Crea il mio EPK", "Book a gig": "Trova una data", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash.": "Per i prodotti di DanzStak: EPK con AI, profilo con AI, negozio con AI, newsletter con AI, email di booking e contatti sbloccati. Non per articoli del Bazaar o biglietti. Uno per biglietto e uno per account. Non è rimborsabile né convertibile in denaro.", "Claiming…": "Riscatto in corso…", "Surprise! $5.00 of DanzStak credit is on your account.": "Sorpresa! 5,00 $ di credito DanzStak sono sul tuo account.", "This card's $5 is already on your account.": "I 5 $ di questo biglietto sono già sul tuo account.", "This link doesn't hold a credit. Check you opened the button from your card.": "Questo link non contiene credito. Controlla di aver aperto il pulsante dal tuo biglietto.", "This card's credit was already claimed.": "Il credito di questo biglietto è già stato riscattato.", "Your account already has its card credit.": "Il tuo account ha già il suo credito dal biglietto.", "This credit ended on 31 January 2027.": "Questo credito è scaduto il 31 gennaio 2027.", "That didn't work just now. Try again in a minute.": "Non ha funzionato. Riprova tra un minuto.", "Credit left on your account.": "Credito rimasto sul tuo account.", "Your credit has been used.": "Il tuo credito è stato usato." },
    fr: { "Open today's door": "Ouvre la porte du jour", "Tap the door to open it.": "Touche la porte pour l'ouvrir.", "Crack the secret phrase": "Trouve la phrase secrète", "Every card in our countdown hides one letter. These are the letters found so far.": "Chaque carte de notre compte à rebours cache une lettre. Voici les lettres trouvées jusqu'ici.", "Your guess": "Ta réponse", "Guess": "Essayer", "Not quite. Try again.": "Pas tout à fait. Réessaie.", "Not quite. Here's another letter.": "Pas tout à fait. Voici une autre lettre.", "You cracked it! PEACE AND LOVE. Merry Christmas.": "Tu l'as trouvée ! PEACE AND LOVE. Joyeux Noël.", "Type your guess first.": "Écris d'abord ta réponse.", "Your $5 credit": "Ton crédit de 5 $", "Back to Mix": "Retour à Mix", "DanzStak credit": "Crédit DanzStak", "Spend it on any DanzStak product until 31 January 2027.": "Utilise-le pour n'importe quel produit DanzStak jusqu'au 31 janvier 2027.", "Sign in or join DanzStak to claim it. Your $5 waits here while you do.": "Connecte-toi ou rejoins DanzStak pour le récupérer. Tes 5 $ t'attendent ici.", "Join DanzStak free": "Rejoindre DanzStak gratuitement", "Log In": "Se connecter", "Build my EPK": "Créer mon EPK", "Book a gig": "Trouver une date", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash.": "Pour les produits de DanzStak : EPK par IA, profil par IA, boutique par IA, newsletters par IA, e-mails de booking et contacts débloqués. Pas pour les articles du Bazaar ni les billets. Un par carte et un par compte. Ni remboursable ni échangeable contre de l'argent.", "Claiming…": "Récupération…", "Surprise! $5.00 of DanzStak credit is on your account.": "Surprise ! 5,00 $ de crédit DanzStak sont sur ton compte.", "This card's $5 is already on your account.": "Les 5 $ de cette carte sont déjà sur ton compte.", "This link doesn't hold a credit. Check you opened the button from your card.": "Ce lien ne contient pas de crédit. Vérifie que tu as ouvert le bouton de ta carte.", "This card's credit was already claimed.": "Le crédit de cette carte a déjà été récupéré.", "Your account already has its card credit.": "Ton compte a déjà son crédit de carte.", "This credit ended on 31 January 2027.": "Ce crédit a pris fin le 31 janvier 2027.", "That didn't work just now. Try again in a minute.": "Ça n'a pas marché. Réessaie dans une minute.", "Credit left on your account.": "Crédit restant sur ton compte.", "Your credit has been used.": "Ton crédit a été utilisé." },
    es: { "Open today's door": "Abre la puerta de hoy", "Tap the door to open it.": "Toca la puerta para abrirla.", "Crack the secret phrase": "Descubre la frase secreta", "Every card in our countdown hides one letter. These are the letters found so far.": "Cada tarjeta de nuestra cuenta atrás esconde una letra. Estas son las letras encontradas hasta ahora.", "Your guess": "Tu respuesta", "Guess": "Probar", "Not quite. Try again.": "Casi. Inténtalo de nuevo.", "Not quite. Here's another letter.": "Casi. Aquí tienes otra letra.", "You cracked it! PEACE AND LOVE. Merry Christmas.": "¡La descubriste! PEACE AND LOVE. Feliz Navidad.", "Type your guess first.": "Escribe primero tu respuesta.", "Your $5 credit": "Tu crédito de 5 $", "Back to Mix": "Volver a Mix", "DanzStak credit": "Crédito DanzStak", "Spend it on any DanzStak product until 31 January 2027.": "Úsalo en cualquier producto de DanzStak hasta el 31 de enero de 2027.", "Sign in or join DanzStak to claim it. Your $5 waits here while you do.": "Inicia sesión o únete a DanzStak para reclamarlo. Tus 5 $ te esperan aquí.", "Join DanzStak free": "Únete gratis a DanzStak", "Log In": "Iniciar sesión", "Build my EPK": "Crear mi EPK", "Book a gig": "Buscar una fecha", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash.": "Para los productos de DanzStak: EPK con IA, perfil con IA, tienda con IA, boletines con IA, correos de contratación y contactos desbloqueados. No para artículos del Bazaar ni entradas. Uno por tarjeta y uno por cuenta. No se reembolsa ni se paga en efectivo.", "Claiming…": "Reclamando…", "Surprise! $5.00 of DanzStak credit is on your account.": "¡Sorpresa! 5,00 $ de crédito DanzStak están en tu cuenta.", "This card's $5 is already on your account.": "Los 5 $ de esta tarjeta ya están en tu cuenta.", "This link doesn't hold a credit. Check you opened the button from your card.": "Este enlace no tiene crédito. Comprueba que abriste el botón de tu tarjeta.", "This card's credit was already claimed.": "El crédito de esta tarjeta ya se reclamó.", "Your account already has its card credit.": "Tu cuenta ya tiene su crédito de tarjeta.", "This credit ended on 31 January 2027.": "Este crédito terminó el 31 de enero de 2027.", "That didn't work just now. Try again in a minute.": "No funcionó. Inténtalo de nuevo en un minuto.", "Credit left on your account.": "Crédito que queda en tu cuenta.", "Your credit has been used.": "Tu crédito se ha usado." }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = text => WORDS[lang]?.[text] || text;
  const money = cents => lang === "en" ? `$${(cents / 100).toFixed(2)}` : `${(cents / 100).toFixed(2).replace(".", ",")} $`;

  document.documentElement.lang = lang;
  document.title = `${t("Your $5 credit")} | DanzStak`;
  for (const [id, text] of [["claimTitle", "Your $5 credit"], ["claimKicker", "DanzStak credit"], ["claimEnds", "Spend it on any DanzStak product until 31 January 2027."], ["claimSignInText", "Sign in or join DanzStak to claim it. Your $5 waits here while you do."], ["claimJoin", "Join DanzStak free"], ["claimSignIn", "Log In"], ["claimUse", "Build my EPK"], ["claimBook", "Book a gig"], ["claimFine", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash."]]) byId(id).textContent = t(text);
  byId("claimBack").setAttribute("aria-label", t("Back to Mix"));
  byId("claimAmount").textContent = money(500);

  // The token: from the button's link, else the one kept while signing in. It leaves the address bar at once.
  const params = new URLSearchParams(location.search);
  const fromLink = String(params.get("t") || "").toLowerCase();
  let token = /^[a-f0-9]{32}$/.test(fromLink) ? fromLink : "";
  let door = Math.min(12, Math.max(0, Math.floor(Number(params.get("d")) || 0)));
  try {
    if (token) localStorage.setItem(KEY, JSON.stringify({ t: token, d: door, at: Date.now() }));
    else { const kept = JSON.parse(localStorage.getItem(KEY) || "null"); if (kept && /^[a-f0-9]{32}$/.test(kept.t) && Date.now() - kept.at < 30 * 864e5) { token = kept.t; door = Math.min(12, Math.max(0, Number(kept.d) || 0)); } }
  } catch {}
  if (params.has("t") || params.has("d")) history.replaceState(null, "", location.pathname);
  const forget = () => { try { localStorage.removeItem(KEY); } catch {} };

  const status = byId("claimStatus");
  const say = (text, error = false) => { status.textContent = text ? t(text) : ""; status.classList.toggle("is-error", error); };
  const done = (text, cents) => { byId("claimAmount").textContent = money(cents); byId("claimDoneText").textContent = t(text); reveal(byId("claimDone")); say(""); };
  const signedOut = () => {
    try { sessionStorage.setItem("danzstak_return_to", "/claim.html"); } catch {} // the landing page brings them back
    reveal(byId("claimSignedOut")); say("");
  };

  // The advent door (owner 2026-12-10: "gamify it", "make everyday a different card"): a card's link shows that day's
  // door; a tap opens it onto that day's card, with confetti, and the surprise behind it. Opened from the Menu, no door.
  const ticket = byId("claimTicket"), doorButton = byId("claimDoor");
  const hidden = [];
  let opened = !token;
  const reveal = node => { if (opened) node.hidden = false; else hidden.push(node); };
  if (token) {
    byId("claimDoorLabel").textContent = t("Open today's door");
    byId("claimDoorHint").textContent = t("Tap the door to open it.");
    byId("claimDoorNumber").textContent = String(door || 1);
    if (door) doorButton.querySelector(".claim__door-inside").style.backgroundImage = `url("assets/cards/12-days/day-${String(13 - door).padStart(2, "0")}.jpg")`;
    doorButton.hidden = false; byId("claimDoorHint").hidden = false;
    ticket.classList.add("is-hidden");
    doorButton.addEventListener("click", () => {
      if (opened) return;
      opened = true;
      doorButton.classList.add("is-open"); doorButton.setAttribute("aria-expanded", "true"); byId("claimDoorHint").hidden = true;
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const layer = byId("claimConfetti"), colours = ["#e0b354", "#c8343a", "#f4efe6", "#15803d"];
        for (let i = 0; i < 60; i += 1) { const bit = document.createElement("i"); bit.style.left = `${Math.random() * 94}%`; bit.style.background = colours[i % 4]; bit.style.animationDelay = `${Math.random() * 0.4}s`; layer.append(bit); }
        setTimeout(() => { layer.textContent = ""; }, 2400);
      }
      setTimeout(() => { ticket.classList.remove("is-hidden"); ticket.classList.add("is-reveal"); hidden.splice(0).forEach(node => { node.hidden = false; }); }, 450);
    });
  }

  // Crack the secret phrase: door N shows the first N letters of PEACE AND LOVE; two wrong guesses give one more letter.
  const PHRASE = "PEACEANDLOVE", WORDS_AT = [5, 8];
  const CRACKED = "danzstak_phrase_cracked";
  let known = door, wrong = 0;
  function drawTiles(all = false) {
    const box = byId("claimTiles"); box.textContent = "";
    let word = document.createElement("span"); word.className = "claim__word";
    [...PHRASE].forEach((letter, i) => {
      if (WORDS_AT.includes(i)) { box.append(word); word = document.createElement("span"); word.className = "claim__word"; }
      const tile = document.createElement("span"), shown = all || i < known;
      tile.className = `claim__tile${shown ? (i < door || all ? " is-found" : " is-hint") : ""}`;
      tile.textContent = shown ? letter : "?";
      tile.setAttribute("aria-label", shown ? letter : "?");
      word.append(tile);
    });
    box.append(word);
  }
  function cracked() {
    known = 12; drawTiles(true);
    byId("claimGame").classList.add("is-cracked"); byId("claimGuess").hidden = true;
    byId("claimGameStatus").textContent = t("You cracked it! PEACE AND LOVE. Merry Christmas.");
    try { localStorage.setItem(CRACKED, "1"); } catch {}
  }
  if (token && door) {
    for (const [id, text] of [["claimGameTitle", "Crack the secret phrase"], ["claimGameLead", "Every card in our countdown hides one letter. These are the letters found so far."], ["claimGuessLabel", "Your guess"], ["claimGuessSend", "Guess"]]) byId(id).textContent = t(text);
    drawTiles();
    let done = false; try { done = localStorage.getItem(CRACKED) === "1"; } catch {}
    if (done || door >= 12) cracked();
    byId("claimGuess").addEventListener("submit", event => {
      event.preventDefault();
      const guess = byId("claimGuessInput").value.toUpperCase().replace(/[^A-Z]/g, "");
      const status = byId("claimGameStatus");
      if (!guess) { status.textContent = t("Type your guess first."); return; }
      if (guess === PHRASE) { cracked(); return; }
      wrong += 1;
      const form = byId("claimGuess"); form.classList.remove("is-wrong"); void form.offsetWidth; form.classList.add("is-wrong");
      if (wrong % 2 === 0 && known < 11) { known += 1; drawTiles(); status.textContent = t("Not quite. Here's another letter."); }
      else status.textContent = t("Not quite. Try again.");
    });
    reveal(byId("claimGame"));
  }

  async function call(path, options = {}) {
    const response = await fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options, headers: { "content-type": "application/json", ...(options.headers || {}) } });
    return { status: response.status, data: await response.json().catch(() => ({})) };
  }

  (async () => {
    try {
      if (!token) {
        const { status: code, data } = await call("/card-credit");
        if (code === 401) return signedOut();
        if (code !== 200) return say("That didn't work just now. Try again in a minute.", true);
        return done(data.cents > 0 ? "Credit left on your account." : "Your credit has been used.", Number(data.cents || 0));
      }
      say("Claiming…");
      const { status: code, data } = await call("/card-credit/claim", { method: "POST", body: JSON.stringify({ token }) });
      if (code === 401) return signedOut();
      if (code === 200) { forget(); return done(data.again ? "This card's $5 is already on your account." : "Surprise! $5.00 of DanzStak credit is on your account.", Number(data.balance?.cents ?? 500)); }
      if ([404, 409, 410].includes(code)) forget();
      const why = { unknown: "This link doesn't hold a credit. Check you opened the button from your card.", used: "This card's credit was already claimed.", already: "Your account already has its card credit.", ended: "This credit ended on 31 January 2027." };
      say(why[data.reason] || "That didn't work just now. Try again in a minute.", true);
    } catch { say("That didn't work just now. Try again in a minute.", true); }
  })();
})();
