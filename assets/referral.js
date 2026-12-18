"use strict";
// Invite friends (REFERRAL; owner 2026-12-17: "bring a 1 friend get 1 credit bring 3 get 5 credits. make a invite code").
// Every member has one short invite code and a link (danzstak.com/?ref=CODE). This panel shows them with Copy and Share
// (the phone's share sheet) and how far along: "1 of 3 friends · 4 more credits at 3". It opens from Menu → Invite
// friends (any button with data-referral-open) and sits on the Control Panel (#dashInvite). The server makes the code on
// first ask, checks friends' profiles and adds the credits; this page only shows what it answers.
(() => {
  const api = "https://api.danzstak.com";
  const WORDS = {
    it: { "Invite friends": "Invita amici", "Bring 1 friend, get 1 booking email credit. Bring 3, get 5 in all.": "Porta 1 amico e ricevi 1 credito email di booking. Portane 3 e ne ricevi 5 in tutto.", "Your invite code": "Il tuo codice invito", "Copy link": "Copia link", "Share": "Condividi", "Link copied.": "Link copiato.", "Select and copy the link above.": "Seleziona e copia il link qui sopra.", "Your device could not open the share sheet. Copy the link instead.": "Il tuo dispositivo non ha aperto la condivisione. Copia il link.", "Join me on DanzStak. My invite code: {code}": "Unisciti a me su DanzStak. Il mio codice invito: {code}", "0 of 3 friends · 1 credit at your first friend": "0 di 3 amici · 1 credito al primo amico", "{n} of 3 friends · 4 more credits at 3": "{n} di 3 amici · altri 4 crediti a 3", "{n} friends · all 5 credits earned": "{n} amici · tutti e 5 i crediti guadagnati", "A friend counts once their profile is 75% done.": "Un amico conta quando il suo profilo è fatto al 75%.", "Friends who joined with your code": "Amici entrati con il tuo codice", "Loading…": "Carico…", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "Try again": "Riprova", "Close": "Chiudi", "Sign in to see your invite code.": "Accedi per vedere il tuo codice invito." },
    fr: { "Invite friends": "Inviter des amis", "Bring 1 friend, get 1 booking email credit. Bring 3, get 5 in all.": "Amène 1 ami, reçois 1 crédit e-mail de booking. Amènes-en 3, reçois-en 5 en tout.", "Your invite code": "Ton code d'invitation", "Copy link": "Copier le lien", "Share": "Partager", "Link copied.": "Lien copié.", "Select and copy the link above.": "Sélectionne et copie le lien ci-dessus.", "Your device could not open the share sheet. Copy the link instead.": "Ton appareil n'a pas pu ouvrir le partage. Copie le lien.", "Join me on DanzStak. My invite code: {code}": "Rejoins-moi sur DanzStak. Mon code d'invitation : {code}", "0 of 3 friends · 1 credit at your first friend": "0 sur 3 amis · 1 crédit au premier ami", "{n} of 3 friends · 4 more credits at 3": "{n} sur 3 amis · 4 crédits de plus à 3", "{n} friends · all 5 credits earned": "{n} amis · les 5 crédits gagnés", "A friend counts once their profile is 75% done.": "Un ami compte quand son profil est rempli à 75 %.", "Friends who joined with your code": "Amis inscrits avec ton code", "Loading…": "Chargement…", "Couldn't load. Try again.": "Échec du chargement. Réessaie.", "Try again": "Réessayer", "Close": "Fermer", "Sign in to see your invite code.": "Connecte-toi pour voir ton code d'invitation." },
    es: { "Invite friends": "Invitar amigos", "Bring 1 friend, get 1 booking email credit. Bring 3, get 5 in all.": "Trae 1 amigo y recibe 1 crédito de correo de contratación. Trae 3 y recibe 5 en total.", "Your invite code": "Tu código de invitación", "Copy link": "Copiar enlace", "Share": "Compartir", "Link copied.": "Enlace copiado.", "Select and copy the link above.": "Selecciona y copia el enlace de arriba.", "Your device could not open the share sheet. Copy the link instead.": "Tu dispositivo no pudo abrir el menú para compartir. Copia el enlace.", "Join me on DanzStak. My invite code: {code}": "Únete a mí en DanzStak. Mi código de invitación: {code}", "0 of 3 friends · 1 credit at your first friend": "0 de 3 amigos · 1 crédito con el primer amigo", "{n} of 3 friends · 4 more credits at 3": "{n} de 3 amigos · 4 créditos más con 3", "{n} friends · all 5 credits earned": "{n} amigos · los 5 créditos ganados", "A friend counts once their profile is 75% done.": "Un amigo cuenta cuando su perfil está completo al 75 %.", "Friends who joined with your code": "Amigos que se unieron con tu código", "Loading…": "Cargando…", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Try again": "Reintentar", "Close": "Cerrar", "Sign in to see your invite code.": "Inicia sesión para ver tu código de invitación." },
    de: { "Invite friends": "Freunde einladen", "Bring 1 friend, get 1 booking email credit. Bring 3, get 5 in all.": "Bring 1 Freund mit und erhalte 1 Booking-E-Mail-Guthaben. Bring 3 mit und erhalte insgesamt 5.", "Your invite code": "Dein Einladungscode", "Copy link": "Link kopieren", "Share": "Teilen", "Link copied.": "Link kopiert.", "Select and copy the link above.": "Wähle den Link oben aus und kopiere ihn.", "Your device could not open the share sheet. Copy the link instead.": "Dein Gerät konnte das Teilen-Menü nicht öffnen. Kopiere stattdessen den Link.", "Join me on DanzStak. My invite code: {code}": "Komm zu mir auf DanzStak. Mein Einladungscode: {code}", "0 of 3 friends · 1 credit at your first friend": "0 von 3 Freunden · 1 Guthaben beim ersten Freund", "{n} of 3 friends · 4 more credits at 3": "{n} von 3 Freunden · 4 weitere Guthaben bei 3", "{n} friends · all 5 credits earned": "{n} Freunde · alle 5 Guthaben verdient", "A friend counts once their profile is 75% done.": "Ein Freund zählt, sobald sein Profil zu 75 % fertig ist.", "Friends who joined with your code": "Freunde, die mit deinem Code beigetreten sind", "Loading…": "Wird geladen…", "Couldn't load. Try again.": "Laden fehlgeschlagen. Versuche es erneut.", "Try again": "Erneut versuchen", "Close": "Schließen", "Sign in to see your invite code.": "Melde dich an, um deinen Einladungscode zu sehen." }
  };
  // LAUNCH-KIT words: the title is the queue row's; the rest is Claude's (owner's OK in the PR).
  const CARD_WORDS = {
    it: { "Share that you're on DanzStak": "Fai sapere che sei su DanzStak", "Tall fits Instagram and TikTok. Wide fits Facebook and X.": "Verticale per Instagram e TikTok. Orizzontale per Facebook e X.", "Share tall picture": "Condividi immagine verticale", "Share wide picture": "Condividi immagine orizzontale", "Making your picture…": "Preparo la tua immagine…", "Picture saved. Link copied.": "Immagine salvata. Link copiato.", "Couldn't make the picture. Try again.": "Non è stato possibile creare l'immagine. Riprova." },
    fr: { "Share that you're on DanzStak": "Dis que tu es sur DanzStak", "Tall fits Instagram and TikTok. Wide fits Facebook and X.": "Vertical pour Instagram et TikTok. Horizontal pour Facebook et X.", "Share tall picture": "Partager l'image verticale", "Share wide picture": "Partager l'image horizontale", "Making your picture…": "Création de ton image…", "Picture saved. Link copied.": "Image enregistrée. Lien copié.", "Couldn't make the picture. Try again.": "Impossible de créer l'image. Réessaie." },
    es: { "Share that you're on DanzStak": "Cuenta que estás en DanzStak", "Tall fits Instagram and TikTok. Wide fits Facebook and X.": "Vertical para Instagram y TikTok. Horizontal para Facebook y X.", "Share tall picture": "Compartir imagen vertical", "Share wide picture": "Compartir imagen horizontal", "Making your picture…": "Creando tu imagen…", "Picture saved. Link copied.": "Imagen guardada. Enlace copiado.", "Couldn't make the picture. Try again.": "No se pudo crear la imagen. Inténtalo de nuevo." },
    de: { "Share that you're on DanzStak": "Zeig, dass du auf DanzStak bist", "Tall fits Instagram and TikTok. Wide fits Facebook and X.": "Hochformat für Instagram und TikTok. Querformat für Facebook und X.", "Share tall picture": "Hochformat-Bild teilen", "Share wide picture": "Querformat-Bild teilen", "Making your picture…": "Dein Bild wird erstellt…", "Picture saved. Link copied.": "Bild gespeichert. Link kopiert.", "Couldn't make the picture. Try again.": "Das Bild konnte nicht erstellt werden. Versuch es noch mal." }
  };
  for (const [code, list] of Object.entries(CARD_WORDS)) Object.assign(WORDS[code], list);
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => (WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

  // "1 of 3 friends · 4 more credits at 3" (the owner's words), from the server's count.
  function progressLine(state) {
    const friends = Math.max(0, Number(state?.friends) || 0);
    if (friends >= 3) return t("{n} friends · all 5 credits earned", { n: friends });
    if (friends === 0) return t("0 of 3 friends · 1 credit at your first friend");
    return t("{n} of 3 friends · 4 more credits at 3", { n: friends });
  }

  async function load() {
    const response = await fetch(`${api}/referral`, { credentials: "include", cache: "no-store" });
    if (response.status === 401) return { signedOut: true };
    if (!response.ok) throw new Error("referral");
    const data = await response.json();
    if (!/^[A-HJ-NP-Z2-9]{6}$/.test(String(data?.code || ""))) throw new Error("referral");
    return data;
  }

  // The buttons keep their words and their 44px size: icon-buttons.js would make a labelled button icon-only (38px on a
  // desktop), so it is told to leave them (data-icon-layout="label") and the icon is drawn here when that script is loaded.
  function withIcon(button, name) {
    button.dataset.iconLayout = "label";
    const icon = window.danzstakIcons?.create?.(name);
    if (!icon) return false;
    button.prepend(icon);
    return true;
  }

  // LAUNCH-KIT part 2: "Share that you're on DanzStak", a picture made on the phone (pivot-card.js) in two sizes, with
  // the member's photo, name and @username from their own profile (GET /profiles) and their invite link.
  let ownProfile = null;
  async function profile() {
    if (ownProfile) return ownProfile;
    const response = await fetch(`${api}/profiles`, { credentials: "include", cache: "no-store" });
    if (!response.ok) throw new Error("profile");
    const data = await response.json().catch(() => null), p = data?.profile || data || {};
    ownProfile = { name: String(p.name || ""), handle: String(p.handle || ""), photo: String(p.picture || "") };
    return ownProfile;
  }
  function cardSection(state) {
    const box = el("div", "referral__card");
    if (!window.danzstakPivotCard) return box;
    const title = el("h3", "referral__card-title", t("Share that you're on DanzStak"));
    const hint = el("p", "referral__note", t("Tall fits Instagram and TikTok. Wide fits Facebook and X."));
    const row = el("div", "referral__actions");
    const line = el("p", "referral__status referral__card-status"); line.setAttribute("role", "status"); line.setAttribute("aria-live", "polite");
    const make = (size, label, icon) => {
      const button = el("button", `referral__btn referral__card-${size}`, t(label)); button.type = "button"; withIcon(button, icon);
      button.addEventListener("click", async () => {
        line.textContent = t("Making your picture…"); button.disabled = true;
        try {
          const me = await profile();
          const result = await window.danzstakPivotCard.share({ size, ...me, link: state.link, language: language() });
          line.textContent = result === "saved" ? t("Picture saved. Link copied.") : "";
        } catch { line.textContent = t("Couldn't make the picture. Try again."); }
        finally { button.disabled = false; }
      });
      return button;
    };
    row.append(make("tall", "Share tall picture", "share"), make("wide", "Share wide picture", "share"));
    box.append(title, hint, row, line);
    return box;
  }

  function body(state, panel) {
    const frag = document.createDocumentFragment();
    frag.append(el("p", "referral__lead", t("Bring 1 friend, get 1 booking email credit. Bring 3, get 5 in all.")));
    const codeBox = el("div", "referral__code");
    codeBox.append(el("span", "referral__code-label", t("Your invite code")), el("strong", "referral__code-value", state.code));
    const link = el("input", "referral__link");
    link.type = "text"; link.readOnly = true; link.value = state.link; link.setAttribute("aria-label", t("Your invite code"));
    codeBox.append(link);
    const status = el("p", "referral__status");
    status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const actions = el("div", "referral__actions");
    const copy = el("button", "referral__btn referral__copy", t("Copy link"));
    copy.type = "button"; withIcon(copy, "link");
    copy.addEventListener("click", async () => {
      status.textContent = "";
      try { await navigator.clipboard.writeText(state.link); status.textContent = t("Link copied."); }
      catch { link.focus(); link.select(); status.textContent = t("Select and copy the link above."); }
    });
    const share = el("button", "referral__btn referral__share", t("Share"));
    share.type = "button"; withIcon(share, "share");
    share.addEventListener("click", async () => {
      status.textContent = "";
      if (!navigator.share) { link.focus(); link.select(); status.textContent = t("Your device could not open the share sheet. Copy the link instead."); return; }
      try { await navigator.share({ title: "DanzStak", text: t("Join me on DanzStak. My invite code: {code}", { code: state.code }), url: state.link }); }
      catch (error) { if (error?.name !== "AbortError") status.textContent = t("Your device could not open the share sheet. Copy the link instead."); }
    });
    actions.append(copy, share);
    const progress = el("div", "referral__progress");
    const bar = el("div", "referral__bar");
    bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-valuemin", "0"); bar.setAttribute("aria-valuemax", "3");
    bar.setAttribute("aria-valuenow", String(Math.min(3, Number(state.friends) || 0)));
    bar.setAttribute("aria-label", t("Friends who joined with your code"));
    const fill = el("span"); fill.style.width = `${Math.round(Math.min(3, Number(state.friends) || 0) / 3 * 100)}%`; bar.append(fill);
    progress.append(bar, el("p", "referral__count", progressLine(state)));
    frag.append(codeBox, actions, status, progress, el("p", "referral__note", t("A friend counts once their profile is 75% done.")), cardSection(state));
    panel.append(frag);
  }

  // Fill a panel: Loading…, then the code, or a plain line and Try again.
  async function fill(panel) {
    panel.replaceChildren(el("h2", "referral__title", t("Invite friends")), el("p", "referral__loading", t("Loading…")));
    panel.setAttribute("aria-busy", "true");
    try {
      const state = await load();
      panel.querySelector(".referral__loading")?.remove();
      if (state.signedOut) { panel.append(el("p", "referral__note", t("Sign in to see your invite code."))); return state; }
      body(state, panel);
      return state;
    } catch {
      panel.querySelector(".referral__loading")?.remove();
      const retry = el("button", "referral__btn", t("Try again"));
      retry.type = "button"; retry.addEventListener("click", () => fill(panel));
      panel.append(el("p", "referral__note", t("Couldn't load. Try again.")), retry);
      return null;
    } finally { panel.removeAttribute("aria-busy"); }
  }

  let dialog = null, opener = null;
  function open(button) {
    opener = button || document.activeElement;
    if (!dialog) {
      dialog = el("dialog", "referral-dialog");
      dialog.setAttribute("aria-labelledby", "referralDialogTitle");
      const close = el("button", "referral__close", "×");
      close.type = "button"; close.setAttribute("aria-label", t("Close"));
      // The × stays only where no icon could be drawn (dashboard.html does not load icon-buttons.js).
      if (withIcon(close, "close")) for (const node of [...close.childNodes]) if (node.nodeType === Node.TEXT_NODE) node.remove();
      close.addEventListener("click", () => dialog.close());
      const panel = el("section", "referral");
      dialog.append(close, panel);
      dialog.addEventListener("click", event => { if (event.target === dialog) dialog.close(); });
      dialog.addEventListener("close", () => opener?.focus?.());
      document.body.append(dialog);
    }
    const panel = dialog.querySelector(".referral");
    dialog.showModal();
    fill(panel).then(() => { const title = panel.querySelector(".referral__title"); if (title) title.id = "referralDialogTitle"; });
  }

  function bind(root = document) {
    for (const button of root.querySelectorAll("[data-referral-open]")) {
      if (button.dataset.referralBound === "true") continue;
      button.dataset.referralBound = "true";
      button.addEventListener("click", event => { event.preventDefault(); open(button); });
    }
    const spot = root.querySelector?.("#dashInvite");
    if (spot && !spot.dataset.referralMounted) {
      spot.dataset.referralMounted = "true";
      spot.classList.add("referral");
      fill(spot).then(state => { spot.hidden = Boolean(state?.signedOut); });
    }
  }

  window.danzstakReferral = { open, bind, fill, progressLine };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => bind(), { once: true }); else bind();
})();
