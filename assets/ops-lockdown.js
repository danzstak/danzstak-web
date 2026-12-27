// Admin → Watch: the owner's lockdown switch (owner 27 Dec 2026). Four buttons: close sign-ups, uploads and outgoing
// mail; read only; open everything; sign everyone out. Each needs a reason, a second tap within five seconds and a
// fresh sign-in (the server checks it and asks for one when it is stale). The server keeps the level
// (infrastructure/auth-api/lockdown.mjs), writes every change to the admin log and never locks an owner out.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { "Lock now": "Blocca ora", "Why (to open again)": "Perché (per riaprire)", "Locked. Signed out {n} devices so far: tap Lock now again to finish.": "Bloccato. Disconnessi {n} dispositivi finora: tocca di nuovo Blocca ora per finire.", "Locked. Signed out {n} devices.": "Bloccato. Disconnessi {n} dispositivi.", "Lock now makes the site read only, stops outgoing mail and signs everyone out but owners. Nothing is deleted. Every change goes in the log.": "Blocca ora rende il sito di sola lettura, ferma la posta in uscita e disconnette tutti tranne i proprietari. Non si cancella nulla. Ogni modifica va nel registro.", "Lockdown code": "Codice di blocco", "Choose your lockdown code": "Scegli il tuo codice di blocco", "Change the code": "Cambia il codice", "New code": "Nuovo codice", "Type it again": "Scrivilo di nuovo", "Save the code": "Salva il codice", "The two codes don't match.": "I due codici non corrispondono.", "Use 6 to 64 characters.": "Usa da 6 a 64 caratteri.", "Code saved.": "Codice salvato.", "Type your lockdown code first.": "Prima scrivi il tuo codice di blocco.", "That's not the lockdown code.": "Non è il codice di blocco.", "Too many wrong codes. Try again in 15 minutes.": "Troppi codici sbagliati. Riprova tra 15 minuti.", "Choose your lockdown code first.": "Prima scegli il tuo codice di blocco.", "Only you know it. Every lock, unlock and sign-out asks for it.": "Lo conosci solo tu. Ogni blocco, sblocco e disconnessione lo chiede.", "Lockdown": "Blocco", "Open: everything works.": "Aperto: tutto funziona.", "Sign-ups, uploads and outgoing mail are closed.": "Iscrizioni, caricamenti e posta in uscita sono chiusi.", "Read only: every change is refused.": "Solo lettura: ogni modifica è rifiutata.", "Since {when}.": "Dal {when}.", "Why": "Perché", "An attack": "Un attacco", "Abuse": "Abusi", "A bug": "Un bug", "A drill": "Una prova", "Something else": "Altro", "Close sign-ups, uploads and mail": "Chiudi iscrizioni, caricamenti e posta", "Read only": "Solo lettura", "Open everything": "Riapri tutto", "Sign everyone out": "Disconnetti tutti", "Tap again to confirm": "Tocca di nuovo per confermare", "Saving…": "Salvo…", "Done.": "Fatto.", "Signed out {n} devices.": "Dispositivi disconnessi: {n}.", "Signed out {n} devices. Tap again to go on.": "Dispositivi disconnessi: {n}. Tocca di nuovo per continuare.", "Already done.": "Già fatto.", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Sign in again to do this.": "Accedi di nuovo per farlo.", "Sign in again": "Accedi di nuovo", "You and other owners stay signed in and can always open it again here. Nothing is deleted. Every change goes in the log.": "Tu e gli altri proprietari restate connessi e potete sempre riaprire da qui. Non si cancella nulla. Ogni modifica va nel registro." },
    fr: { "Lock now": "Verrouiller", "Why (to open again)": "Pourquoi (pour rouvrir)", "Locked. Signed out {n} devices so far: tap Lock now again to finish.": "Verrouillé. {n} appareils déconnectés pour l'instant : touche Verrouiller encore pour finir.", "Locked. Signed out {n} devices.": "Verrouillé. {n} appareils déconnectés.", "Lock now makes the site read only, stops outgoing mail and signs everyone out but owners. Nothing is deleted. Every change goes in the log.": "Verrouiller met le site en lecture seule, arrête les e-mails sortants et déconnecte tout le monde sauf les propriétaires. Rien n'est supprimé. Chaque changement va dans le journal.", "Lockdown code": "Code de verrouillage", "Choose your lockdown code": "Choisis ton code de verrouillage", "Change the code": "Changer le code", "New code": "Nouveau code", "Type it again": "Retape-le", "Save the code": "Enregistrer le code", "The two codes don't match.": "Les deux codes ne correspondent pas.", "Use 6 to 64 characters.": "Utilise 6 à 64 caractères.", "Code saved.": "Code enregistré.", "Type your lockdown code first.": "Tape d'abord ton code de verrouillage.", "That's not the lockdown code.": "Ce n'est pas le code de verrouillage.", "Too many wrong codes. Try again in 15 minutes.": "Trop de codes faux. Réessaie dans 15 minutes.", "Choose your lockdown code first.": "Choisis d'abord ton code de verrouillage.", "Only you know it. Every lock, unlock and sign-out asks for it.": "Toi seul le connais. Chaque verrouillage, déverrouillage et déconnexion le demande.", "Lockdown": "Verrouillage", "Open: everything works.": "Ouvert : tout fonctionne.", "Sign-ups, uploads and outgoing mail are closed.": "Inscriptions, envois de fichiers et e-mails sortants sont fermés.", "Read only: every change is refused.": "Lecture seule : toute modification est refusée.", "Since {when}.": "Depuis le {when}.", "Why": "Pourquoi", "An attack": "Une attaque", "Abuse": "Des abus", "A bug": "Un bug", "A drill": "Un exercice", "Something else": "Autre chose", "Close sign-ups, uploads and mail": "Fermer inscriptions, envois et e-mails", "Read only": "Lecture seule", "Open everything": "Tout rouvrir", "Sign everyone out": "Déconnecter tout le monde", "Tap again to confirm": "Touche encore pour confirmer", "Saving…": "Enregistrement…", "Done.": "C'est fait.", "Signed out {n} devices.": "Appareils déconnectés : {n}.", "Signed out {n} devices. Tap again to go on.": "Appareils déconnectés : {n}. Touche encore pour continuer.", "Already done.": "Déjà fait.", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.", "Sign in again to do this.": "Reconnecte-toi pour faire ça.", "Sign in again": "Se reconnecter", "You and other owners stay signed in and can always open it again here. Nothing is deleted. Every change goes in the log.": "Toi et les autres propriétaires restez connectés et pouvez toujours rouvrir ici. Rien n'est effacé. Chaque changement va dans le journal." },
    es: { "Lock now": "Bloquear ya", "Why (to open again)": "Por qué (para reabrir)", "Locked. Signed out {n} devices so far: tap Lock now again to finish.": "Bloqueado. {n} dispositivos desconectados por ahora: toca Bloquear ya otra vez para terminar.", "Locked. Signed out {n} devices.": "Bloqueado. {n} dispositivos desconectados.", "Lock now makes the site read only, stops outgoing mail and signs everyone out but owners. Nothing is deleted. Every change goes in the log.": "Bloquear ya deja el sitio en solo lectura, detiene el correo saliente y desconecta a todos menos a los propietarios. No se borra nada. Cada cambio queda en el registro.", "Lockdown code": "Código de bloqueo", "Choose your lockdown code": "Elige tu código de bloqueo", "Change the code": "Cambiar el código", "New code": "Código nuevo", "Type it again": "Escríbelo otra vez", "Save the code": "Guardar el código", "The two codes don't match.": "Los dos códigos no coinciden.", "Use 6 to 64 characters.": "Usa de 6 a 64 caracteres.", "Code saved.": "Código guardado.", "Type your lockdown code first.": "Primero escribe tu código de bloqueo.", "That's not the lockdown code.": "Ese no es el código de bloqueo.", "Too many wrong codes. Try again in 15 minutes.": "Demasiados códigos incorrectos. Inténtalo en 15 minutos.", "Choose your lockdown code first.": "Primero elige tu código de bloqueo.", "Only you know it. Every lock, unlock and sign-out asks for it.": "Solo tú lo sabes. Cada bloqueo, desbloqueo y cierre de sesión lo pide.", "Lockdown": "Bloqueo", "Open: everything works.": "Abierto: todo funciona.", "Sign-ups, uploads and outgoing mail are closed.": "Registros, subidas y correo saliente están cerrados.", "Read only: every change is refused.": "Solo lectura: se rechaza cualquier cambio.", "Since {when}.": "Desde el {when}.", "Why": "Por qué", "An attack": "Un ataque", "Abuse": "Abusos", "A bug": "Un error", "A drill": "Un simulacro", "Something else": "Otra cosa", "Close sign-ups, uploads and mail": "Cerrar registros, subidas y correo", "Read only": "Solo lectura", "Open everything": "Abrir todo", "Sign everyone out": "Cerrar la sesión de todos", "Tap again to confirm": "Toca otra vez para confirmar", "Saving…": "Guardando…", "Done.": "Hecho.", "Signed out {n} devices.": "Dispositivos desconectados: {n}.", "Signed out {n} devices. Tap again to go on.": "Dispositivos desconectados: {n}. Toca otra vez para seguir.", "Already done.": "Ya está hecho.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Sign in again to do this.": "Vuelve a iniciar sesión para hacer esto.", "Sign in again": "Volver a iniciar sesión", "You and other owners stay signed in and can always open it again here. Nothing is deleted. Every change goes in the log.": "Tú y los demás propietarios seguís conectados y siempre podéis volver a abrir aquí. No se borra nada. Cada cambio va al registro." }
  };
  const REASONS = [["attack", "An attack"], ["abuse", "Abuse"], ["bug", "A bug"], ["drill", "A drill"], ["other", "Something else"]];
  const LEVELS = { 0: "Open: everything works.", 2: "Sign-ups, uploads and outgoing mail are closed.", 3: "Read only: every change is refused." };
  // Lock now (owner 27 Dec 2026, "it would have to be fast"): read only, mail stopped and everyone but owners signed
  // out, with the code and two taps. Open everything asks for a reason and a fresh sign-in too.
  const BUTTONS = [["lock", "Lock now"], ["0", "Open everything"]];
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const byId = id => document.getElementById(id);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options });
  const requestId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
  // San Francisco time, wherever the owner is.
  const when = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso)) : "";
  let state = null, armed = null, busy = false, onWatch = true;

  function draw() {
    const box = byId("opsLockdown");
    if (!box || !state) return;
    box.hidden = !onWatch;
    box.classList.toggle("ops-lockdown--on", state.level > 0);
    byId("opsLockTitle").textContent = t("Lockdown");
    byId("opsLockNow").textContent = [t(LEVELS[state.level] || LEVELS[0]), state.level > 0 && state.at ? t("Since {when}.", { when: when(state.at) }) : ""].filter(Boolean).join(" ");
    byId("opsLockReasonLabel").textContent = t("Why (to open again)");
    byId("opsLockReasonRow").hidden = state.level === 0;
    // No code yet: only the form to choose one shows, and the buttons wait for it.
    byId("opsLockCodeLabel").textContent = t("Lockdown code");
    byId("opsLockCodeRow").hidden = !state.hasCode;
    byId("opsLockButtons").hidden = !state.hasCode;
    byId("opsLockSetup").open = !state.hasCode;
    byId("opsLockSetupTitle").textContent = t(state.hasCode ? "Change the code" : "Choose your lockdown code");
    byId("opsLockOldRow").hidden = !state.hasCode;
    byId("opsLockOldLabel").textContent = t("Lockdown code");
    byId("opsLockNewLabel").textContent = t("New code");
    byId("opsLockAgainLabel").textContent = t("Type it again");
    byId("opsLockSave").textContent = t("Save the code");
    byId("opsLockCodeNote").textContent = t("Only you know it. Every lock, unlock and sign-out asks for it.");
    byId("opsLockSave").onclick = () => {
      const next = byId("opsLockNew").value, status = byId("opsLockStatus");
      if (next !== byId("opsLockAgain").value) { status.textContent = t("The two codes don't match."); return; }
      if (next.length < 6 || next.length > 64) { status.textContent = t("Use 6 to 64 characters."); return; }
      if (!busy) send({ action: "code", newCode: next, code: byId("opsLockOld").value });
    };
    const select = byId("opsLockReason");
    if (!select.options.length) select.append(...REASONS.map(([value, words]) => Object.assign(el("option", "", t(words)), { value })));
    byId("opsLockNote").textContent = t("Lock now makes the site read only, stops outgoing mail and signs everyone out but owners. Nothing is deleted. Every change goes in the log.");
    const row = byId("opsLockButtons");
    row.replaceChildren(...BUTTONS.map(([key, words]) => {
      const button = el("button", `ds-btn ${key === "0" ? "ds-btn--go" : "ops-lockdown__lock"} ops-lockdown__btn`, t(words));
      button.type = "button"; button.dataset.lock = key;
      button.disabled = key === "0" && state.level === 0;
      button.addEventListener("click", () => tap(key, button, words));
      return button;
    }));
  }

  // A second tap within five seconds confirms.
  function tap(key, button, words) {
    if (busy) return;
    if (armed?.key !== key || Date.now() - armed.at > 5000) {
      armed = { key, at: Date.now() };
      button.textContent = t("Tap again to confirm");
      setTimeout(() => { if (armed?.key === key) { armed = null; button.textContent = t(words); } }, 5000);
      return;
    }
    armed = null;
    if (!byId("opsLockCode").value) { byId("opsLockStatus").textContent = t("Type your lockdown code first."); byId("opsLockCode").focus(); return; }
    send(key === "lock" ? { action: "lock" } : { action: "set", level: Number(key) });
  }

  async function send(body) {
    const status = byId("opsLockStatus");
    busy = true; status.textContent = t("Saving…");
    try {
      const response = await api("/ops/lockdown", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, code: body.action === "code" ? body.code : byId("opsLockCode").value, reason: byId("opsLockReason").value, requestId: requestId(), confirm: true }) });
      const data = await response.json().catch(() => ({}));
      if (data.reauthenticationRequired) {
        status.replaceChildren(t("Sign in again to do this."), " ");
        const again = el("a", "ops-reauth", t("Sign in again"));
        again.href = `${API}/auth/reauth?next=ops`;
        status.append(again);
        return;
      }
      if (response.status === 403 || response.status === 429 || (response.status === 409 && data.error !== "Already done.") || response.status === 400) { status.textContent = t(data.error || "That didn't work. Try again."); return; }
      if (response.status === 409) { status.textContent = t("Already done."); return; }
      if (!response.ok) { status.textContent = t("That didn't work. Try again."); return; }
      byId("opsLockCode").value = "";
      if (data.done === "code") { state = { ...state, hasCode: true }; byId("opsLockNew").value = ""; byId("opsLockAgain").value = ""; byId("opsLockOld").value = ""; status.textContent = t("Code saved."); draw(); }
      else if (data.done === "lock") { state = { ...state, level: 3, at: data.at }; draw(); status.textContent = t(data.more ? "Locked. Signed out {n} devices so far: tap Lock now again to finish." : "Locked. Signed out {n} devices.", { n: new Intl.NumberFormat(lang).format(data.devices || 0) }); }
      else if (data.done === "signout") status.textContent = t(data.more ? "Signed out {n} devices. Tap again to go on." : "Signed out {n} devices.", { n: new Intl.NumberFormat(lang).format(data.devices || 0) });
      else { state = { ...state, level: data.level, at: data.at }; status.textContent = t("Done."); draw(); }
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; }
  }

  // Shown only to an owner: the server answers 404 to anyone else, and the card stays hidden.
  async function load() {
    try {
      const response = await api("/ops/lockdown");
      if (!response.ok) return;
      state = await response.json();
      draw();
      // The saved home-screen link (ops.html#lockdown) opens straight on the switch, the code box ready.
      if (location.hash === "#lockdown") {
        document.getElementById("opsTabWatch")?.click();
        byId("opsLockdown").scrollIntoView({ block: "start" });
        (state.hasCode ? byId("opsLockCode") : byId("opsLockNew")).focus();
      }
    } catch {}
  }

  // Shown on the Watch tab only (ops.js selectTab).
  function show(on) { onWatch = Boolean(on); const box = byId("opsLockdown"); if (box) box.hidden = !(onWatch && state); }

  window.danzstakOpsLockdown = { load, show, t };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load); else load();
})();
