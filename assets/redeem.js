"use strict";
// Redeem a code (F24). A code the owner handed out unlocks the product it gives, once, for the signed-in member.
// The code may come in the link (?code= or ?gift=) or be typed. While signed out it is kept in this tab (sessionStorage)
// so it is still here after signing in; it is cleared once used. Nothing about it is kept anywhere else.
(() => {
  const API = "https://api.danzstak.com";
  const KEY = "danzstak_gift_code";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "You have 20 more questions for Sigmund. They're used after your free ones and have no end date.": "Hai 20 domande in più per Sigmund. Si usano dopo quelle gratis e non scadono.", "Ask Sigmund": "Chiedi a Sigmund", "Redeem a code": "Usa un codice regalo", "Back to Mix": "Torna a Mix", "Got a gift code from DanzStak? Type it here and what it gives is yours.": "Hai un codice regalo di DanzStak? Scrivilo qui e quello che dà è tuo.", "Gift code": "Codice regalo", "Redeem": "Usa il codice", "Sign in to use your code. It stays here while you sign in.": "Accedi per usare il codice. Resta qui mentre accedi.", "Log In": "Accedi", "Join DanzStak": "Iscriviti a DanzStak", "Checking…": "Controllo…", "Type the 16 letters and numbers of your code.": "Scrivi le 16 lettere e cifre del codice.", "That code doesn't work. Check it and try again.": "Questo codice non funziona. Controllalo e riprova.", "That code was already used.": "Questo codice è già stato usato.", "That code was cancelled.": "Questo codice è stato annullato.", "That code has expired.": "Questo codice è scaduto.", "Too many tries. Wait an hour and try again.": "Troppi tentativi. Aspetta un'ora e riprova.", "That didn't work just now. Try again in a minute.": "Non ha funzionato. Riprova tra un minuto.", "Your AI EPK is ready, with 2 AI redesigns and 1 booking email.": "Il tuo EPK con AI è pronto, con 2 restyling con AI e 1 email di booking.", "Your AI Shop Manager is ready: setup and up to 10 listings.": "Il tuo AI Shop Manager è pronto: configurazione e fino a 10 annunci.", "You have 30 more minutes of live translation in SYNC calls.": "Hai 30 minuti in più di traduzione in diretta nelle chiamate SYNC.", "Your AI profile is ready to write.": "Il tuo profilo con AI è pronto da scrivere.", "Build my EPK": "Crea il mio EPK", "Open my shop": "Apri il mio negozio", "Open SYNC": "Apri SYNC", "Write my profile": "Scrivi il mio profilo" },
    fr: { "You have 20 more questions for Sigmund. They're used after your free ones and have no end date.": "Tu as 20 questions de plus pour Sigmund. Elles servent après les gratuites et n'expirent pas.", "Ask Sigmund": "Demander à Sigmund", "Redeem a code": "Utiliser un code cadeau", "Back to Mix": "Retour à Mix", "Got a gift code from DanzStak? Type it here and what it gives is yours.": "Tu as un code cadeau DanzStak ? Saisis-le ici et ce qu'il donne est à toi.", "Gift code": "Code cadeau", "Redeem": "Utiliser le code", "Sign in to use your code. It stays here while you sign in.": "Connecte-toi pour utiliser ton code. Il reste ici pendant que tu te connectes.", "Log In": "Se connecter", "Join DanzStak": "Rejoindre DanzStak", "Checking…": "Vérification…", "Type the 16 letters and numbers of your code.": "Saisis les 16 lettres et chiffres de ton code.", "That code doesn't work. Check it and try again.": "Ce code ne marche pas. Vérifie-le et réessaie.", "That code was already used.": "Ce code a déjà été utilisé.", "That code was cancelled.": "Ce code a été annulé.", "That code has expired.": "Ce code a expiré.", "Too many tries. Wait an hour and try again.": "Trop d'essais. Attends une heure et réessaie.", "That didn't work just now. Try again in a minute.": "Ça n'a pas marché. Réessaie dans une minute.", "Your AI EPK is ready, with 2 AI redesigns and 1 booking email.": "Ton EPK avec IA est prêt, avec 2 refontes par IA et 1 e-mail de booking.", "Your AI Shop Manager is ready: setup and up to 10 listings.": "Ton AI Shop Manager est prêt : mise en place et jusqu'à 10 annonces.", "You have 30 more minutes of live translation in SYNC calls.": "Tu as 30 minutes de plus de traduction en direct dans les appels SYNC.", "Your AI profile is ready to write.": "Ton profil avec IA est prêt à être écrit.", "Build my EPK": "Créer mon EPK", "Open my shop": "Ouvrir ma boutique", "Open SYNC": "Ouvrir SYNC", "Write my profile": "Écrire mon profil" },
    es: { "You have 20 more questions for Sigmund. They're used after your free ones and have no end date.": "Tienes 20 preguntas más para Sigmund. Se usan después de las gratis y no caducan.", "Ask Sigmund": "Preguntar a Sigmund", "Redeem a code": "Canjear un código", "Back to Mix": "Volver a Mix", "Got a gift code from DanzStak? Type it here and what it gives is yours.": "¿Tienes un código regalo de DanzStak? Escríbelo aquí y lo que da es tuyo.", "Gift code": "Código regalo", "Redeem": "Canjear", "Sign in to use your code. It stays here while you sign in.": "Inicia sesión para usar tu código. Se queda aquí mientras inicias sesión.", "Log In": "Iniciar sesión", "Join DanzStak": "Únete a DanzStak", "Checking…": "Comprobando…", "Type the 16 letters and numbers of your code.": "Escribe las 16 letras y números de tu código.", "That code doesn't work. Check it and try again.": "Ese código no funciona. Revísalo e inténtalo de nuevo.", "That code was already used.": "Ese código ya se usó.", "That code was cancelled.": "Ese código se canceló.", "That code has expired.": "Ese código ha caducado.", "Too many tries. Wait an hour and try again.": "Demasiados intentos. Espera una hora e inténtalo de nuevo.", "That didn't work just now. Try again in a minute.": "No funcionó. Inténtalo de nuevo en un minuto.", "Your AI EPK is ready, with 2 AI redesigns and 1 booking email.": "Tu EPK con IA está listo, con 2 rediseños con IA y 1 correo de contratación.", "Your AI Shop Manager is ready: setup and up to 10 listings.": "Tu AI Shop Manager está listo: configuración y hasta 10 anuncios.", "You have 30 more minutes of live translation in SYNC calls.": "Tienes 30 minutos más de traducción en directo en las llamadas de SYNC.", "Your AI profile is ready to write.": "Tu perfil con IA está listo para escribirse.", "Build my EPK": "Crear mi EPK", "Open my shop": "Abrir mi tienda", "Open SYNC": "Abrir SYNC", "Write my profile": "Escribir mi perfil" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = text => WORDS[lang]?.[text] || text;
  const DONE = {
    aiEpk: ["Your AI EPK is ready, with 2 AI redesigns and 1 booking email.", "Build my EPK", "epk.html"],
    aiShop: ["Your AI Shop Manager is ready: setup and up to 10 listings.", "Open my shop", "store.html"],
    translation: ["You have 30 more minutes of live translation in SYNC calls.", "Open SYNC", "messages.html"],
    aiProfile: ["Your AI profile is ready to write.", "Write my profile", "profile.html"],
    sigmund: ["You have 20 more questions for Sigmund. They're used after your free ones and have no end date.", "Ask Sigmund", "feed.html#ask-sigmund"]
  };
  const clean = value => String(value || "").toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 16);
  const shape = value => clean(value).match(/.{1,4}/g)?.join("-") || "";

  document.documentElement.lang = lang;
  document.title = `${t("Redeem a code")} | DanzStak`;
  for (const [id, text] of [["redeemTitle", "Redeem a code"], ["redeemLead", "Got a gift code from DanzStak? Type it here and what it gives is yours."], ["redeemLabel", "Gift code"], ["redeemSend", "Redeem"], ["redeemSignInText", "Sign in to use your code. It stays here while you sign in."], ["redeemSignIn", "Log In"], ["redeemJoin", "Join DanzStak"]]) byId(id).textContent = t(text);
  byId("redeemBack").setAttribute("aria-label", t("Back to Mix"));

  const field = byId("redeemCode"), status = byId("redeemStatus");
  const params = new URLSearchParams(location.search);
  let kept = "";
  try { kept = sessionStorage.getItem(KEY) || ""; } catch {}
  field.value = shape(params.get("code") || params.get("gift") || kept);
  const keep = () => { try { if (clean(field.value)) sessionStorage.setItem(KEY, clean(field.value)); } catch {} };
  keep();
  if (params.has("code") || params.has("gift")) history.replaceState(null, "", location.pathname); // the code leaves the address bar
  field.addEventListener("input", () => { const at = field.selectionStart === field.value.length; field.value = shape(field.value); if (at) field.setSelectionRange(field.value.length, field.value.length); keep(); });

  const say = (text, error = false) => { status.textContent = t(text); status.classList.toggle("is-error", error); };
  fetch(`${API}/auth/session`, { credentials: "include", cache: "no-store" })
    .then(response => response.ok ? response.json() : {})
    .then(data => { if (data?.authenticated !== true) { byId("redeemForm").hidden = true; byId("redeemSignedOut").hidden = false; } })
    .catch(() => {});

  let busy = false;
  byId("redeemForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (busy) return;
    const code = clean(field.value);
    if (code.length !== 16) { say("Type the 16 letters and numbers of your code.", true); field.focus(); return; }
    busy = true; byId("redeemSend").disabled = true; say("Checking…");
    try {
      const response = await fetch(`${API}/gift/redeem`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ code }) });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) { byId("redeemForm").hidden = true; byId("redeemSignedOut").hidden = false; return; }
      if (!response.ok) { say(data.error || "That didn't work just now. Try again in a minute.", true); return; }
      try { sessionStorage.removeItem(KEY); } catch {}
      const [text, label, href] = DONE[data.redeemed] || DONE.aiEpk;
      byId("redeemDoneText").textContent = t(text);
      byId("redeemOpen").textContent = t(label);
      byId("redeemOpen").href = href;
      byId("redeemForm").hidden = true;
      byId("redeemDone").hidden = false;
      byId("redeemOpen").focus();
    } catch { say("That didn't work just now. Try again in a minute.", true); }
    finally { busy = false; byId("redeemSend").disabled = false; }
  });
})();
