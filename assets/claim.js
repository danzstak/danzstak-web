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
    it: { "Your $5 credit": "Il tuo credito di 5 $", "Back to Mix": "Torna a Mix", "DanzStak credit": "Credito DanzStak", "Spend it on any DanzStak product until 31 January 2027.": "Usalo per qualsiasi prodotto DanzStak fino al 31 gennaio 2027.", "Sign in or join DanzStak to claim it. Your $5 waits here while you do.": "Accedi o iscriviti a DanzStak per riscattarlo. I tuoi 5 $ ti aspettano qui.", "Join DanzStak free": "Iscriviti gratis a DanzStak", "Log In": "Accedi", "Build my EPK": "Crea il mio EPK", "Book a gig": "Trova una data", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash.": "Per i prodotti di DanzStak: EPK con AI, profilo con AI, negozio con AI, newsletter con AI, email di booking e contatti sbloccati. Non per articoli del Bazaar o biglietti. Uno per biglietto e uno per account. Non è rimborsabile né convertibile in denaro.", "Claiming…": "Riscatto in corso…", "Surprise! $5.00 of DanzStak credit is on your account.": "Sorpresa! 5,00 $ di credito DanzStak sono sul tuo account.", "This card's $5 is already on your account.": "I 5 $ di questo biglietto sono già sul tuo account.", "This link doesn't hold a credit. Check you opened the button from your card.": "Questo link non contiene credito. Controlla di aver aperto il pulsante dal tuo biglietto.", "This card's credit was already claimed.": "Il credito di questo biglietto è già stato riscattato.", "Your account already has its card credit.": "Il tuo account ha già il suo credito dal biglietto.", "This credit ended on 31 January 2027.": "Questo credito è scaduto il 31 gennaio 2027.", "That didn't work just now. Try again in a minute.": "Non ha funzionato. Riprova tra un minuto.", "Credit left on your account.": "Credito rimasto sul tuo account.", "Your credit has been used.": "Il tuo credito è stato usato." },
    fr: { "Your $5 credit": "Ton crédit de 5 $", "Back to Mix": "Retour à Mix", "DanzStak credit": "Crédit DanzStak", "Spend it on any DanzStak product until 31 January 2027.": "Utilise-le pour n'importe quel produit DanzStak jusqu'au 31 janvier 2027.", "Sign in or join DanzStak to claim it. Your $5 waits here while you do.": "Connecte-toi ou rejoins DanzStak pour le récupérer. Tes 5 $ t'attendent ici.", "Join DanzStak free": "Rejoindre DanzStak gratuitement", "Log In": "Se connecter", "Build my EPK": "Créer mon EPK", "Book a gig": "Trouver une date", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash.": "Pour les produits de DanzStak : EPK par IA, profil par IA, boutique par IA, newsletters par IA, e-mails de booking et contacts débloqués. Pas pour les articles du Bazaar ni les billets. Un par carte et un par compte. Ni remboursable ni échangeable contre de l'argent.", "Claiming…": "Récupération…", "Surprise! $5.00 of DanzStak credit is on your account.": "Surprise ! 5,00 $ de crédit DanzStak sont sur ton compte.", "This card's $5 is already on your account.": "Les 5 $ de cette carte sont déjà sur ton compte.", "This link doesn't hold a credit. Check you opened the button from your card.": "Ce lien ne contient pas de crédit. Vérifie que tu as ouvert le bouton de ta carte.", "This card's credit was already claimed.": "Le crédit de cette carte a déjà été récupéré.", "Your account already has its card credit.": "Ton compte a déjà son crédit de carte.", "This credit ended on 31 January 2027.": "Ce crédit a pris fin le 31 janvier 2027.", "That didn't work just now. Try again in a minute.": "Ça n'a pas marché. Réessaie dans une minute.", "Credit left on your account.": "Crédit restant sur ton compte.", "Your credit has been used.": "Ton crédit a été utilisé." },
    es: { "Your $5 credit": "Tu crédito de 5 $", "Back to Mix": "Volver a Mix", "DanzStak credit": "Crédito DanzStak", "Spend it on any DanzStak product until 31 January 2027.": "Úsalo en cualquier producto de DanzStak hasta el 31 de enero de 2027.", "Sign in or join DanzStak to claim it. Your $5 waits here while you do.": "Inicia sesión o únete a DanzStak para reclamarlo. Tus 5 $ te esperan aquí.", "Join DanzStak free": "Únete gratis a DanzStak", "Log In": "Iniciar sesión", "Build my EPK": "Crear mi EPK", "Book a gig": "Buscar una fecha", "For DanzStak's own products: AI EPK, AI profile, AI shop, AI newsletters, booking emails and contact unlocks. Not for Bazaar items or tickets. One per card and one per account. It can't be refunded or paid out as cash.": "Para los productos de DanzStak: EPK con IA, perfil con IA, tienda con IA, boletines con IA, correos de contratación y contactos desbloqueados. No para artículos del Bazaar ni entradas. Uno por tarjeta y uno por cuenta. No se reembolsa ni se paga en efectivo.", "Claiming…": "Reclamando…", "Surprise! $5.00 of DanzStak credit is on your account.": "¡Sorpresa! 5,00 $ de crédito DanzStak están en tu cuenta.", "This card's $5 is already on your account.": "Los 5 $ de esta tarjeta ya están en tu cuenta.", "This link doesn't hold a credit. Check you opened the button from your card.": "Este enlace no tiene crédito. Comprueba que abriste el botón de tu tarjeta.", "This card's credit was already claimed.": "El crédito de esta tarjeta ya se reclamó.", "Your account already has its card credit.": "Tu cuenta ya tiene su crédito de tarjeta.", "This credit ended on 31 January 2027.": "Este crédito terminó el 31 de enero de 2027.", "That didn't work just now. Try again in a minute.": "No funcionó. Inténtalo de nuevo en un minuto.", "Credit left on your account.": "Crédito que queda en tu cuenta.", "Your credit has been used.": "Tu crédito se ha usado." }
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
  try {
    if (token) localStorage.setItem(KEY, JSON.stringify({ t: token, at: Date.now() }));
    else { const kept = JSON.parse(localStorage.getItem(KEY) || "null"); if (kept && /^[a-f0-9]{32}$/.test(kept.t) && Date.now() - kept.at < 30 * 864e5) token = kept.t; }
  } catch {}
  if (params.has("t")) history.replaceState(null, "", location.pathname);
  const forget = () => { try { localStorage.removeItem(KEY); } catch {} };

  const status = byId("claimStatus");
  const say = (text, error = false) => { status.textContent = text ? t(text) : ""; status.classList.toggle("is-error", error); };
  const done = (text, cents) => { byId("claimAmount").textContent = money(cents); byId("claimDoneText").textContent = t(text); byId("claimDone").hidden = false; say(""); };
  const signedOut = () => {
    try { sessionStorage.setItem("danzstak_return_to", "/claim.html"); } catch {} // the landing page brings them back
    byId("claimSignedOut").hidden = false; say("");
  };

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
