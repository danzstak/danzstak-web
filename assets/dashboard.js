// Your dashboard (dashboard.html; spec 60, MEMBER-DASH part a; owner 2026-12-12: "on the users profile there should be
// a members dashboard so they can see their data as well", "manage how they use danzstak"). One call, GET /me/dashboard,
// answered only with the signed-in member's own counts. A count DanzStak doesn't keep yet shows "--" and says why.
// Manage links into the screens that already hold each setting, so each setting lives in one place.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Press release · {title}": "Comunicato stampa · {title}", "Your campaigns": "Le tue campagne", "Booking pitches": "Proposte di booking", "{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked": "{sent} locali contattati · {opened} aperte · {replied} risposte · {booked} date", "Booking email credits: {n}": "Crediti email di booking: {n}", "Signal send · {title}": "Invio Signal · {title}", "{date} · {sent} outlets · {yes} Yes · {published} published": "{date} · {sent} testate · {yes} sì · {published} pubblicati", "Wave {n}: first check {first} · second check {second}": "Ondata {n}: primo controllo {first} · secondo controllo {second}", "No campaigns yet. Send your first pitch →": "Ancora nessuna campagna. Manda la tua prima proposta →", "Your dashboard": "La tua dashboard", "Back to your profile": "Torna al tuo profilo", "Sign in to see your dashboard.": "Accedi per vedere la tua dashboard.", "Log In": "Accedi", "Loading…": "Carico…", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "Try again": "Riprova", "{n} days": "{n} giorni", "Your presence": "La tua presenza", "Posts": "Post", "Photos": "Foto", "Videos": "Video", "Reactions received": "Reazioni ricevute", "Comments received": "Commenti ricevuti", "Post views": "Visualizzazioni dei post", "New followers": "Nuovi follower", "Followers": "Follower", "Following": "Segui", "Profile views": "Visite al profilo", "Link taps from outside": "Tocchi sui link da fuori", "Not counted yet": "Non ancora contato", "Counting since {date}.": "Conteggio dal {date}.", "Counting starts with your next post, reaction or follower.": "Il conteggio parte dal tuo prossimo post, reazione o follower.", "Counts only. Never who.": "Solo numeri. Mai chi.", "up {n}% on the {d} days before": "su del {n}% rispetto ai {d} giorni prima", "down {n}% on the {d} days before": "giù del {n}% rispetto ai {d} giorni prima", "same as the {d} days before": "uguale ai {d} giorni prima", "Nothing yet in these days. Post a photo or video →": "Ancora niente in questi giorni. Pubblica una foto o un video →", "Manage how you use DanzStak": "Gestisci come usi DanzStak", "Profile and visibility": "Profilo e visibilità", "Messages and calls": "Messaggi e chiamate", "Notifications, Mix and language": "Notifiche, Mix e lingua", "Newsletters": "Newsletter", "Your data": "I tuoi dati", "Sign-in and security": "Accesso e sicurezza", "Who sees your profile, posts and friends": "Chi vede profilo, post e amici", "SYNC devices, call alerts, translation": "Dispositivi SYNC, avvisi di chiamata, traduzione", "What you hear about, autoplay, Day or Night": "Cosa ti viene notificato, riproduzione automatica, giorno o notte", "Your fan list and who sends for you": "La tua lista fan e chi invia per te", "Download everything, delete my account": "Scarica tutto, elimina il mio account", "Devices signed in": "Dispositivi connessi" },
    fr: { "Press release · {title}": "Communiqué de presse · {title}", "Your campaigns": "Tes campagnes", "Booking pitches": "Démarchages de booking", "{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked": "{sent} salles démarchées · {opened} ouvertes · {replied} réponses · {booked} dates", "Booking email credits: {n}": "Crédits e-mail de booking : {n}", "Signal send · {title}": "Envoi Signal · {title}", "{date} · {sent} outlets · {yes} Yes · {published} published": "{date} · {sent} médias · {yes} oui · {published} publiés", "Wave {n}: first check {first} · second check {second}": "Vague {n} : premier contrôle {first} · second contrôle {second}", "No campaigns yet. Send your first pitch →": "Pas encore de campagne. Envoie ton premier démarchage →", "Your dashboard": "Ton tableau de bord", "Back to your profile": "Retour à ton profil", "Sign in to see your dashboard.": "Connecte-toi pour voir ton tableau de bord.", "Log In": "Se connecter", "Loading…": "Chargement…", "Couldn't load. Try again.": "Échec du chargement. Réessaie.", "Try again": "Réessayer", "{n} days": "{n} jours", "Your presence": "Ta présence", "Posts": "Publications", "Photos": "Photos", "Videos": "Vidéos", "Reactions received": "Réactions reçues", "Comments received": "Commentaires reçus", "Post views": "Vues des publications", "New followers": "Nouveaux abonnés", "Followers": "Abonnés", "Following": "Abonnements", "Profile views": "Vues du profil", "Link taps from outside": "Clics sur tes liens depuis l'extérieur", "Not counted yet": "Pas encore compté", "Counting since {date}.": "Comptage depuis le {date}.", "Counting starts with your next post, reaction or follower.": "Le comptage commence avec ta prochaine publication, réaction ou abonné.", "Counts only. Never who.": "Des chiffres seulement. Jamais qui.", "up {n}% on the {d} days before": "en hausse de {n} % sur les {d} jours d'avant", "down {n}% on the {d} days before": "en baisse de {n} % sur les {d} jours d'avant", "same as the {d} days before": "comme les {d} jours d'avant", "Nothing yet in these days. Post a photo or video →": "Rien encore ces jours-ci. Publie une photo ou une vidéo →", "Manage how you use DanzStak": "Gère ta façon d'utiliser DanzStak", "Profile and visibility": "Profil et visibilité", "Messages and calls": "Messages et appels", "Notifications, Mix and language": "Notifications, Mix et langue", "Newsletters": "Newsletters", "Your data": "Tes données", "Sign-in and security": "Connexion et sécurité", "Who sees your profile, posts and friends": "Qui voit ton profil, tes publications et tes amis", "SYNC devices, call alerts, translation": "Appareils SYNC, alertes d'appel, traduction", "What you hear about, autoplay, Day or Night": "Ce qu'on te signale, lecture auto, jour ou nuit", "Your fan list and who sends for you": "Ta liste de fans et qui envoie pour toi", "Download everything, delete my account": "Tout télécharger, supprimer mon compte", "Devices signed in": "Appareils connectés" },
    es: { "Press release · {title}": "Nota de prensa · {title}", "Your campaigns": "Tus campañas", "Booking pitches": "Propuestas de contratación", "{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked": "{sent} salas contactadas · {opened} abiertas · {replied} respuestas · {booked} fechas", "Booking email credits: {n}": "Créditos de correo de contratación: {n}", "Signal send · {title}": "Envío Signal · {title}", "{date} · {sent} outlets · {yes} Yes · {published} published": "{date} · {sent} medios · {yes} sí · {published} publicados", "Wave {n}: first check {first} · second check {second}": "Oleada {n}: primera revisión {first} · segunda revisión {second}", "No campaigns yet. Send your first pitch →": "Aún no hay campañas. Envía tu primera propuesta →", "Your dashboard": "Tu panel", "Back to your profile": "Volver a tu perfil", "Sign in to see your dashboard.": "Inicia sesión para ver tu panel.", "Log In": "Iniciar sesión", "Loading…": "Cargando…", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Try again": "Reintentar", "{n} days": "{n} días", "Your presence": "Tu presencia", "Posts": "Publicaciones", "Photos": "Fotos", "Videos": "Vídeos", "Reactions received": "Reacciones recibidas", "Comments received": "Comentarios recibidos", "Post views": "Vistas de publicaciones", "New followers": "Nuevos seguidores", "Followers": "Seguidores", "Following": "Siguiendo", "Profile views": "Visitas al perfil", "Link taps from outside": "Toques en tus enlaces desde fuera", "Not counted yet": "Aún no se cuenta", "Counting since {date}.": "Contando desde el {date}.", "Counting starts with your next post, reaction or follower.": "El conteo empieza con tu próxima publicación, reacción o seguidor.", "Counts only. Never who.": "Solo números. Nunca quién.", "up {n}% on the {d} days before": "sube un {n} % frente a los {d} días anteriores", "down {n}% on the {d} days before": "baja un {n} % frente a los {d} días anteriores", "same as the {d} days before": "igual que los {d} días anteriores", "Nothing yet in these days. Post a photo or video →": "Nada aún en estos días. Publica una foto o un vídeo →", "Manage how you use DanzStak": "Gestiona cómo usas DanzStak", "Profile and visibility": "Perfil y visibilidad", "Messages and calls": "Mensajes y llamadas", "Notifications, Mix and language": "Notificaciones, Mix e idioma", "Newsletters": "Newsletters", "Your data": "Tus datos", "Sign-in and security": "Acceso y seguridad", "Who sees your profile, posts and friends": "Quién ve tu perfil, publicaciones y amigos", "SYNC devices, call alerts, translation": "Dispositivos SYNC, avisos de llamada, traducción", "What you hear about, autoplay, Day or Night": "Qué te avisamos, reproducción automática, día o noche", "Your fan list and who sends for you": "Tu lista de fans y quién envía por ti", "Download everything, delete my account": "Descargar todo, eliminar mi cuenta", "Devices signed in": "Dispositivos conectados" }
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const number = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "--" : new Intl.NumberFormat(lang).format(Number(value));
  const day = iso => { const time = Date.parse(iso && iso.length === 10 ? `${iso}T12:00:00Z` : iso || ""); return Number.isFinite(time) ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(time)) : ""; };
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const icon = name => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("class", "ds-icon"); svg.setAttribute("aria-hidden", "true"); const use = document.createElementNS("http://www.w3.org/2000/svg", "use"); use.setAttribute("href", `assets/icons.svg#${name}`); svg.append(use); return svg; };
  const PERIODS = [7, 30, 90];
  let period = 30;
  try { const saved = Number(sessionStorage.getItem("danzstak_dash_days")); if (PERIODS.includes(saved)) period = saved; } catch {}

  function translateFrame() {
    document.documentElement.lang = lang;
    byId("dashTitle").textContent = t("Your dashboard");
    document.title = `${t("Your dashboard")} | DanzStak`;
    byId("dashBack").setAttribute("aria-label", t("Back to your profile"));
    byId("dashSignInText").textContent = t("Sign in to see your dashboard.");
    byId("dashSignIn").textContent = t("Log In");
  }

  // One stat: label, number, and ▲/▼ against the same number of days before (only when those days were counted).
  function stat(label, data, note) {
    const node = el("div", "dash__stat");
    node.setAttribute("role", "group");
    node.append(el("span", "dash__stat-label", label));
    const value = data && typeof data === "object" ? data.value : data;
    const big = el("strong", "dash__stat-value", number(value));
    if (value === null || value === undefined) big.classList.add("is-unknown");
    node.append(big);
    if (note) node.append(el("span", "dash__stat-note", note));
    const prev = data && typeof data === "object" ? data.prev : null;
    if (Number.isFinite(value) && Number.isFinite(prev) && prev > 0) {
      const change = Math.round((value - prev) / prev * 100);
      const words = change === 0 ? t("same as the {d} days before", { d: period }) : change > 0 ? t("up {n}% on the {d} days before", { n: change, d: period }) : t("down {n}% on the {d} days before", { n: -change, d: period });
      const badge = el("span", `dash__change dash__change--${change > 0 ? "up" : change < 0 ? "down" : "flat"}`, change === 0 ? "=" : `${change > 0 ? "▲" : "▼"} ${Math.abs(change)}%`);
      badge.title = words; badge.setAttribute("aria-label", words);
      node.append(badge);
    }
    return node;
  }

  function header(profile) {
    const top = el("section", "dash__head");
    const who = el("div", "dash__who");
    const avatar = el("span", "dash__avatar");
    if (profile?.picture && /^https:\/\//.test(profile.picture)) { const img = el("img"); img.src = profile.picture; img.alt = ""; avatar.append(img); }
    else avatar.textContent = String(profile?.name || "D").trim().charAt(0).toUpperCase() || "D";
    const names = el("div", "dash__names");
    names.append(el("strong", "dash__name", profile?.name || ""), el("span", "dash__sub", t("Your dashboard")));
    who.append(avatar, names);
    const pills = el("div", "dash__periods");
    pills.setAttribute("role", "group");
    for (const days of PERIODS) {
      const pill = el("button", "dash__period", t("{n} days", { n: days }));
      pill.type = "button"; pill.dataset.days = String(days); pill.setAttribute("aria-pressed", String(days === period));
      pill.addEventListener("click", () => { if (days === period) return; period = days; try { sessionStorage.setItem("danzstak_dash_days", String(days)); } catch {} load(); });
      pills.append(pill);
    }
    top.append(who, pills);
    return top;
  }

  function presence(data) {
    const wrap = el("section", "dash__section");
    wrap.setAttribute("aria-labelledby", "dashPresence");
    const title = el("h2", "dash__title", t("Your presence")); title.id = "dashPresence";
    const p = data.presence || {};
    const grid = el("div", "dash__grid");
    grid.append(
      stat(t("Posts"), p.posts), stat(t("Photos"), p.photos), stat(t("Videos"), p.videos),
      stat(t("Reactions received"), p.reactions), stat(t("Comments received"), p.comments), stat(t("Post views"), p.postViews),
      stat(t("New followers"), p.followers), stat(t("Followers"), data.totals?.followers ?? null), stat(t("Following"), data.totals?.following ?? null),
      ...(data.notCounted || []).map(name => stat(t(name === "profileViews" ? "Profile views" : "Link taps from outside"), null, t("Not counted yet")))
    );
    wrap.append(title, grid);
    const quiet = ["posts", "reactions", "comments", "postViews", "followers"].every(name => !p[name]?.value);
    if (quiet) { const go = el("a", "dash__next", t("Nothing yet in these days. Post a photo or video →")); go.href = "feed.html"; wrap.append(go); }
    wrap.append(el("p", "dash__note", `${data.countingSince ? t("Counting since {date}.", { date: day(data.countingSince) }) : t("Counting starts with your next post, reaction or follower.")} ${t("Counts only. Never who.")}`));
    return wrap;
  }

  // Your campaigns (part b): booking pitches from the booking pipeline you already have, and Signal sends you made. Each
  // row opens that campaign's own results; a release with nothing found yet shows when it will be checked, never a bare 0.
  function campaignRow(label, lines, href, kind) {
    const item = el("li");
    const link = el("a", "dash__row dash__campaign"); link.href = href; link.dataset.campaign = kind;
    const text = el("span", "dash__row-text");
    text.append(el("strong", "dash__row-label", label), ...lines.filter(Boolean).map(line => el("span", "dash__row-sub", line)));
    const chevron = icon("chevron-right"); chevron.classList.add("dash__chevron");
    link.append(icon(kind === "booking" ? "calendar" : "send"), text, chevron);
    item.append(link);
    return item;
  }
  function campaigns(found) {
    const wrap = el("section", "dash__section");
    wrap.setAttribute("aria-labelledby", "dashCampaigns");
    const title = el("h2", "dash__title", t("Your campaigns")); title.id = "dashCampaigns";
    const list = el("ul", "dash__rows");
    const today = new Date().toISOString().slice(0, 10);
    // One release can go out two ways: the held wave(s) as a Signal send, the FOR IMMEDIATE RELEASE wave(s) as a press
    // release. Each is its own card with its own counts and the check dates of every wave in it (waves checked on the same
    // days share one line).
    for (const release of found.signal || []) {
      const parts = Array.isArray(release.campaigns) && release.campaigns.length ? release.campaigns : [{ kind: "signal", title: release.title, sent: release.sent, yes: release.yes, published: release.published, firstSentAt: release.distributedOn, waves: release.waves }];
      for (const part of parts) {
        const byDates = new Map();
        if (!part.published) for (const wave of part.waves || []) if (wave.secondCheck && wave.secondCheck >= today) {
          const key = `${wave.firstCheck}|${wave.secondCheck}`;
          byDates.set(key, [...(byDates.get(key) || []), wave.wave]);
        }
        const checks = [...byDates].map(([key, numbers]) => { const [first, second] = key.split("|"); return t("Wave {n}: first check {first} · second check {second}", { n: numbers.join(", "), first: day(first), second: day(second) }); });
        const label = part.kind === "press" ? t("Press release · {title}", { title: part.title }) : t("Signal send · {title}", { title: part.title });
        list.append(campaignRow(label, [t("{date} · {sent} outlets · {yes} Yes · {published} published", { date: day(part.firstSentAt || release.distributedOn), sent: number(part.sent), yes: number(part.yes), published: number(part.published) }), ...checks], "ops.html", part.kind === "press" ? "press" : "signal"));
      }
    }
    const stats = found.booking;
    if (stats && Number(stats.sent) > 0) list.append(campaignRow(t("Booking pitches"), [t("{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked", { sent: number(stats.sent), opened: number(stats.opened), replied: number(stats.replied), booked: number(stats.booked) }), Number.isFinite(found.credits) ? t("Booking email credits: {n}", { n: number(found.credits) }) : ""], "booking-selections.html", "booking"));
    wrap.append(title);
    if (list.childElementCount) wrap.append(list);
    else { const go = el("a", "dash__next", t("No campaigns yet. Send your first pitch →")); go.href = "booking.html"; wrap.append(go); }
    return wrap;
  }

  // Each row opens the screen that already holds that setting: one place for each setting, never a copy.
  const MANAGE = [
    ["eye", "Profile and visibility", "Who sees your profile, posts and friends", "profile.html?edit=privacy"],
    ["message-circle", "Messages and calls", "SYNC devices, call alerts, translation", "messages.html"],
    ["bell", "Notifications, Mix and language", "What you hear about, autoplay, Day or Night", "feed.html#settings"],
    ["mail", "Newsletters", "Your fan list and who sends for you", "newsletters.html"],
    ["folder", "Your data", "Download everything, delete my account", "profile.html?edit=1"],
    ["lock", "Sign-in and security", "Devices signed in", "feed.html#settings"]
  ];
  function manage() {
    const wrap = el("section", "dash__section");
    wrap.setAttribute("aria-labelledby", "dashManage");
    const title = el("h2", "dash__title", t("Manage how you use DanzStak")); title.id = "dashManage";
    const list = el("ul", "dash__rows");
    for (const [name, label, sub, href] of MANAGE) {
      const item = el("li");
      const link = el("a", "dash__row"); link.href = href; link.dataset.manage = name;
      const text = el("span", "dash__row-text");
      text.append(el("strong", "dash__row-label", t(label)), el("span", "dash__row-sub", t(sub)));
      const chevron = icon("chevron-right"); chevron.classList.add("dash__chevron");
      link.append(icon(name), text, chevron);
      item.append(link); list.append(item);
    }
    wrap.append(title, list);
    return wrap;
  }

  let profile = null, loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    const main = byId("dashMain"), body = byId("dashBody"), status = byId("dashStatus");
    main.setAttribute("aria-busy", "true"); status.textContent = t("Loading…");
    try {
      const json = path => fetch(`${API}${path}`, { credentials: "include", cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
      const [reply, me, signal, pipeline, credits] = await Promise.all([
        fetch(`${API}/me/dashboard?days=${period}`, { credentials: "include", cache: "no-store" }),
        profile ? Promise.resolve(null) : json("/profiles"),
        json("/me/campaigns"), json("/booking-pipeline"), json("/tour-manager/credits")
      ]);
      if (reply.status === 401) {
        byId("dashSignedOut").hidden = false; body.replaceChildren(); status.textContent = "";
        location.replace(byId("dashSignIn").href);
        return;
      }
      if (!reply.ok) throw new Error("dashboard");
      const data = await reply.json();
      if (me) profile = me.profile || me;
      const creditCount = Number(credits?.bookingEmailCredits ?? credits?.balance);
      body.replaceChildren(header(profile), presence(data), campaigns({ signal: signal?.signal || [], booking: pipeline?.stats || null, credits: Number.isFinite(creditCount) ? Math.max(0, creditCount) : null }), manage());
      status.textContent = "";
    } catch {
      const again = el("button", "ds-btn ds-btn--go dash__go", t("Try again"));
      again.type = "button"; again.addEventListener("click", load);
      body.replaceChildren(el("p", "dash__note", t("Couldn't load. Try again.")), again);
      status.textContent = "";
    } finally { loading = false; main.setAttribute("aria-busy", "false"); }
  }

  translateFrame();
  load();
})();
