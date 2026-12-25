// Your Control Panel, "CP" (dashboard.html; spec 60, MEMBER-DASH parts a, b, f; owner 2026-12-12: "on the users profile there should be
// a members dashboard so they can see their data as well", "manage how they use danzstak"). One call, GET /me/dashboard,
// answered only with the signed-in member's own counts. A count DanzStak doesn't keep yet shows "--" and says why.
// Manage links into the screens that already hold each setting, so each setting lives in one place.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "My Numbers": "I miei numeri", "Records sold in the Bazaar and at your shows": "Dischi venduti nel Bazaar e ai tuoi concerti", "Your Signal stories": "Le tue storie su The Signal", "Your Signal stories ({n})": "Le tue storie su The Signal ({n})", "Your EPKs": "I tuoi EPK", "Your EPKs ({n})": "I tuoi EPK ({n})", "Your newsletters": "Le tue newsletter", "Your newsletters ({n})": "Le tue newsletter ({n})", "News": "Notizia", "Release": "Uscita", "Tour": "Tour", "Video": "Video", "Signing": "Firma", "{kind} · {date}": "{kind} · {date}", "Published · {date}": "Pubblicato · {date}", "Draft · updated {date}": "Bozza · aggiornata {date}", "Draft": "Bozza", "Untitled EPK": "EPK senza titolo", "Open": "Apri", "Edit": "Modifica", "Open {name}": "Apri {name}", "Edit {name}": "Modifica {name}", "{date} · {sent} sent · {opens} opened · {taps} taps · {unsubs} unsubscribed": "{date} · {sent} inviate · {opens} aperte · {taps} tocchi · {unsubs} disiscritti", "In Mix": "In Mix", "No newsletters sent yet. Write your first →": "Ancora nessuna newsletter inviata. Scrivi la prima →", "No Signal stories yet. Write one →": "Ancora nessuna storia su The Signal. Scrivine una →", "No EPK yet. Build yours →": "Ancora nessun EPK. Crea il tuo →", "Control Panel": "Pannello di controllo", "Sign in to see your Control Panel.": "Accedi per vedere il tuo Pannello di controllo.", "Arrange your CP": "Sistema il tuo CP", "Done": "Fatto", "Move up": "Sposta su", "Move down": "Sposta giù", "Pin to the top": "Fissa in alto", "Unpin": "Togli dall'alto", "Hide": "Nascondi", "Always on your CP": "Sempre nel tuo CP", "Pinned": "Fissato", "Add to your CP": "Aggiungi al tuo CP", "Add {name}": "Aggiungi {name}", "New: {name} · Add to your CP": "Nuovo: {name} · Aggiungi al tuo CP", "Reset to suggested": "Torna all'ordine suggerito", "Saved to your account.": "Salvato nel tuo account.", "Saved on this phone. Your other devices get it after DanzStak's next update.": "Salvato su questo telefono. Gli altri dispositivi lo avranno dopo il prossimo aggiornamento di DanzStak.", "Your CP, your way. The order is yours; it never rearranges itself.": "Il tuo CP, a modo tuo. L'ordine è tuo e non cambia da solo.", "Press release · {title}": "Comunicato stampa · {title}", "Your campaigns": "Le tue campagne", "Booking pitches": "Proposte di booking", "{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked": "{sent} locali contattati · {opened} aperte · {replied} risposte · {booked} date", "Booking email credits: {n}": "Crediti email di booking: {n}", "Signal send · {title}": "Invio Signal · {title}", "{date} · {sent} outlets · {yes} Yes · {published} published": "{date} · {sent} testate · {yes} sì · {published} pubblicati", "Wave {n}: first check {first} · second check {second}": "Ondata {n}: primo controllo {first} · secondo controllo {second}", "No campaigns yet. Send your first pitch →": "Ancora nessuna campagna. Manda la tua prima proposta →", "Back to your profile": "Torna al tuo profilo", "Log In": "Accedi", "Loading…": "Carico…", "Couldn't load. Try again.": "Caricamento non riuscito. Riprova.", "Try again": "Riprova", "{n} days": "{n} giorni", "Your presence": "La tua presenza", "Posts": "Post", "Photos": "Foto", "Videos": "Video", "Reactions received": "Reazioni ricevute", "Comments received": "Commenti ricevuti", "Post views": "Visualizzazioni dei post", "New followers": "Nuovi follower", "Followers": "Follower", "Following": "Segui", "Profile views": "Visite al profilo", "Link taps from outside": "Tocchi sui link da fuori", "Not counted yet": "Non ancora contato", "Counting since {date}.": "Conteggio dal {date}.", "Counting starts with your next post, reaction or follower.": "Il conteggio parte dal tuo prossimo post, reazione o follower.", "Counts only. Never who.": "Solo numeri. Mai chi.", "up {n}% on the {d} days before": "su del {n}% rispetto ai {d} giorni prima", "down {n}% on the {d} days before": "giù del {n}% rispetto ai {d} giorni prima", "same as the {d} days before": "uguale ai {d} giorni prima", "Nothing yet in these days. Post a photo or video →": "Ancora niente in questi giorni. Pubblica una foto o un video →", "Manage how you use DanzStak": "Gestisci come usi DanzStak", "Profile and visibility": "Profilo e visibilità", "Messages and calls": "Messaggi e chiamate", "Notifications, Mix and language": "Notifiche, Mix e lingua", "Newsletters": "Newsletter", "Your data": "I tuoi dati", "Sign-in and security": "Accesso e sicurezza", "Who sees your profile, posts and friends": "Chi vede profilo, post e amici", "SYNC devices, call alerts, translation": "Dispositivi SYNC, avvisi di chiamata, traduzione", "What you hear about, autoplay, Day or Night": "Cosa ti viene notificato, riproduzione automatica, giorno o notte", "Your fan list and who sends for you": "La tua lista fan e chi invia per te", "Download everything, delete my account": "Scarica tutto, elimina il mio account", "Devices signed in": "Dispositivi connessi" },
    fr: { "My Numbers": "Mes chiffres", "Records sold in the Bazaar and at your shows": "Disques vendus au Bazaar et à tes concerts", "Your Signal stories": "Tes articles sur The Signal", "Your Signal stories ({n})": "Tes articles sur The Signal ({n})", "Your EPKs": "Tes EPK", "Your EPKs ({n})": "Tes EPK ({n})", "Your newsletters": "Tes newsletters", "Your newsletters ({n})": "Tes newsletters ({n})", "News": "Actu", "Release": "Sortie", "Tour": "Tournée", "Video": "Vidéo", "Signing": "Signature", "{kind} · {date}": "{kind} · {date}", "Published · {date}": "Publié · {date}", "Draft · updated {date}": "Brouillon · mis à jour le {date}", "Draft": "Brouillon", "Untitled EPK": "EPK sans titre", "Open": "Ouvrir", "Edit": "Modifier", "Open {name}": "Ouvrir {name}", "Edit {name}": "Modifier {name}", "{date} · {sent} sent · {opens} opened · {taps} taps · {unsubs} unsubscribed": "{date} · {sent} envoyées · {opens} ouvertes · {taps} clics · {unsubs} désinscrits", "In Mix": "Dans Mix", "No newsletters sent yet. Write your first →": "Pas encore de newsletter envoyée. Écris la première →", "No Signal stories yet. Write one →": "Pas encore d'article sur The Signal. Écris-en un →", "No EPK yet. Build yours →": "Pas encore d'EPK. Crée le tien →", "Control Panel": "Panneau de contrôle", "Sign in to see your Control Panel.": "Connecte-toi pour voir ton Panneau de contrôle.", "Arrange your CP": "Organiser ton CP", "Done": "Terminé", "Move up": "Monter", "Move down": "Descendre", "Pin to the top": "Épingler en haut", "Unpin": "Désépingler", "Hide": "Masquer", "Always on your CP": "Toujours dans ton CP", "Pinned": "Épinglé", "Add to your CP": "Ajouter à ton CP", "Add {name}": "Ajouter {name}", "New: {name} · Add to your CP": "Nouveau : {name} · Ajouter à ton CP", "Reset to suggested": "Revenir à l'ordre suggéré", "Saved to your account.": "Enregistré sur ton compte.", "Saved on this phone. Your other devices get it after DanzStak's next update.": "Enregistré sur ce téléphone. Tes autres appareils l'auront après la prochaine mise à jour de DanzStak.", "Your CP, your way. The order is yours; it never rearranges itself.": "Ton CP, à ta façon. L'ordre est le tien ; il ne change jamais tout seul.", "Press release · {title}": "Communiqué de presse · {title}", "Your campaigns": "Tes campagnes", "Booking pitches": "Démarchages de booking", "{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked": "{sent} salles démarchées · {opened} ouvertes · {replied} réponses · {booked} dates", "Booking email credits: {n}": "Crédits e-mail de booking : {n}", "Signal send · {title}": "Envoi Signal · {title}", "{date} · {sent} outlets · {yes} Yes · {published} published": "{date} · {sent} médias · {yes} oui · {published} publiés", "Wave {n}: first check {first} · second check {second}": "Vague {n} : premier contrôle {first} · second contrôle {second}", "No campaigns yet. Send your first pitch →": "Pas encore de campagne. Envoie ton premier démarchage →", "Back to your profile": "Retour à ton profil", "Log In": "Se connecter", "Loading…": "Chargement…", "Couldn't load. Try again.": "Échec du chargement. Réessaie.", "Try again": "Réessayer", "{n} days": "{n} jours", "Your presence": "Ta présence", "Posts": "Publications", "Photos": "Photos", "Videos": "Vidéos", "Reactions received": "Réactions reçues", "Comments received": "Commentaires reçus", "Post views": "Vues des publications", "New followers": "Nouveaux abonnés", "Followers": "Abonnés", "Following": "Abonnements", "Profile views": "Vues du profil", "Link taps from outside": "Clics sur tes liens depuis l'extérieur", "Not counted yet": "Pas encore compté", "Counting since {date}.": "Comptage depuis le {date}.", "Counting starts with your next post, reaction or follower.": "Le comptage commence avec ta prochaine publication, réaction ou abonné.", "Counts only. Never who.": "Des chiffres seulement. Jamais qui.", "up {n}% on the {d} days before": "en hausse de {n} % sur les {d} jours d'avant", "down {n}% on the {d} days before": "en baisse de {n} % sur les {d} jours d'avant", "same as the {d} days before": "comme les {d} jours d'avant", "Nothing yet in these days. Post a photo or video →": "Rien encore ces jours-ci. Publie une photo ou une vidéo →", "Manage how you use DanzStak": "Gère ta façon d'utiliser DanzStak", "Profile and visibility": "Profil et visibilité", "Messages and calls": "Messages et appels", "Notifications, Mix and language": "Notifications, Mix et langue", "Newsletters": "Newsletters", "Your data": "Tes données", "Sign-in and security": "Connexion et sécurité", "Who sees your profile, posts and friends": "Qui voit ton profil, tes publications et tes amis", "SYNC devices, call alerts, translation": "Appareils SYNC, alertes d'appel, traduction", "What you hear about, autoplay, Day or Night": "Ce qu'on te signale, lecture auto, jour ou nuit", "Your fan list and who sends for you": "Ta liste de fans et qui envoie pour toi", "Download everything, delete my account": "Tout télécharger, supprimer mon compte", "Devices signed in": "Appareils connectés" },
    es: { "My Numbers": "Mis números", "Records sold in the Bazaar and at your shows": "Discos vendidos en el Bazaar y en tus conciertos", "Your Signal stories": "Tus historias en The Signal", "Your Signal stories ({n})": "Tus historias en The Signal ({n})", "Your EPKs": "Tus EPK", "Your EPKs ({n})": "Tus EPK ({n})", "Your newsletters": "Tus newsletters", "Your newsletters ({n})": "Tus newsletters ({n})", "News": "Noticia", "Release": "Lanzamiento", "Tour": "Gira", "Video": "Vídeo", "Signing": "Fichaje", "{kind} · {date}": "{kind} · {date}", "Published · {date}": "Publicado · {date}", "Draft · updated {date}": "Borrador · actualizado {date}", "Draft": "Borrador", "Untitled EPK": "EPK sin título", "Open": "Abrir", "Edit": "Editar", "Open {name}": "Abrir {name}", "Edit {name}": "Editar {name}", "{date} · {sent} sent · {opens} opened · {taps} taps · {unsubs} unsubscribed": "{date} · {sent} enviadas · {opens} abiertas · {taps} toques · {unsubs} bajas", "In Mix": "En Mix", "No newsletters sent yet. Write your first →": "Aún no has enviado newsletters. Escribe la primera →", "No Signal stories yet. Write one →": "Aún no hay historias en The Signal. Escribe una →", "No EPK yet. Build yours →": "Aún no hay EPK. Crea el tuyo →", "Control Panel": "Panel de control", "Sign in to see your Control Panel.": "Inicia sesión para ver tu Panel de control.", "Arrange your CP": "Ordenar tu CP", "Done": "Listo", "Move up": "Subir", "Move down": "Bajar", "Pin to the top": "Fijar arriba", "Unpin": "Dejar de fijar", "Hide": "Ocultar", "Always on your CP": "Siempre en tu CP", "Pinned": "Fijado", "Add to your CP": "Añadir a tu CP", "Add {name}": "Añadir {name}", "New: {name} · Add to your CP": "Nuevo: {name} · Añadir a tu CP", "Reset to suggested": "Volver al orden sugerido", "Saved to your account.": "Guardado en tu cuenta.", "Saved on this phone. Your other devices get it after DanzStak's next update.": "Guardado en este teléfono. Tus otros dispositivos lo tendrán tras la próxima actualización de DanzStak.", "Your CP, your way. The order is yours; it never rearranges itself.": "Tu CP, a tu manera. El orden es tuyo y nunca cambia solo.", "Press release · {title}": "Nota de prensa · {title}", "Your campaigns": "Tus campañas", "Booking pitches": "Propuestas de contratación", "{sent} clubs pitched · {opened} opened · {replied} replied · {booked} booked": "{sent} salas contactadas · {opened} abiertas · {replied} respuestas · {booked} fechas", "Booking email credits: {n}": "Créditos de correo de contratación: {n}", "Signal send · {title}": "Envío Signal · {title}", "{date} · {sent} outlets · {yes} Yes · {published} published": "{date} · {sent} medios · {yes} sí · {published} publicados", "Wave {n}: first check {first} · second check {second}": "Oleada {n}: primera revisión {first} · segunda revisión {second}", "No campaigns yet. Send your first pitch →": "Aún no hay campañas. Envía tu primera propuesta →", "Back to your profile": "Volver a tu perfil", "Log In": "Iniciar sesión", "Loading…": "Cargando…", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Try again": "Reintentar", "{n} days": "{n} días", "Your presence": "Tu presencia", "Posts": "Publicaciones", "Photos": "Fotos", "Videos": "Vídeos", "Reactions received": "Reacciones recibidas", "Comments received": "Comentarios recibidos", "Post views": "Vistas de publicaciones", "New followers": "Nuevos seguidores", "Followers": "Seguidores", "Following": "Siguiendo", "Profile views": "Visitas al perfil", "Link taps from outside": "Toques en tus enlaces desde fuera", "Not counted yet": "Aún no se cuenta", "Counting since {date}.": "Contando desde el {date}.", "Counting starts with your next post, reaction or follower.": "El conteo empieza con tu próxima publicación, reacción o seguidor.", "Counts only. Never who.": "Solo números. Nunca quién.", "up {n}% on the {d} days before": "sube un {n} % frente a los {d} días anteriores", "down {n}% on the {d} days before": "baja un {n} % frente a los {d} días anteriores", "same as the {d} days before": "igual que los {d} días anteriores", "Nothing yet in these days. Post a photo or video →": "Nada aún en estos días. Publica una foto o un vídeo →", "Manage how you use DanzStak": "Gestiona cómo usas DanzStak", "Profile and visibility": "Perfil y visibilidad", "Messages and calls": "Mensajes y llamadas", "Notifications, Mix and language": "Notificaciones, Mix e idioma", "Newsletters": "Newsletters", "Your data": "Tus datos", "Sign-in and security": "Acceso y seguridad", "Who sees your profile, posts and friends": "Quién ve tu perfil, publicaciones y amigos", "SYNC devices, call alerts, translation": "Dispositivos SYNC, avisos de llamada, traducción", "What you hear about, autoplay, Day or Night": "Qué te avisamos, reproducción automática, día o noche", "Your fan list and who sends for you": "Tu lista de fans y quién envía por ti", "Download everything, delete my account": "Descargar todo, eliminar mi cuenta", "Devices signed in": "Dispositivos conectados" }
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
    byId("dashTitle").textContent = t("Control Panel");
    document.title = `${t("Control Panel")} | DanzStak`;
    byId("dashBack").setAttribute("aria-label", t("Back to your profile"));
    byId("dashSignInText").textContent = t("Sign in to see your Control Panel.");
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
    names.append(el("strong", "dash__name", profile?.name || ""), el("span", "dash__sub", t("Control Panel")));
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

  // Your Signal stories, EPKs and newsletters (owner 12 Dec: "there should be 1 published news letter in the control
  // panel", "should have th published epk as well"). Each reads a route that answers with the member's own items only;
  // a member story is labelled by its own type, never "Press release" (only a release that passed the press format is).
  const KIND_LABEL = { news: "News", release: "Release", tour: "Tour", video: "Video", signing: "Signing" };
  const titled = (key, count, id) => { const title = el("h2", "dash__title", t(`${PANEL_TITLE[key]} ({n})`, { n: number(count) })); title.id = id; return title; };
  const emptyLine = (words, href) => { const go = el("a", "dash__next", t(words)); go.href = href; return go; };
  function linkRow(iconName, label, sub, href, kind) {
    const item = el("li");
    const link = el("a", "dash__row"); link.href = href; link.dataset.item = kind;
    const text = el("span", "dash__row-text");
    text.append(el("strong", "dash__row-label", label), el("span", "dash__row-sub", sub));
    const chevron = icon("chevron-right"); chevron.classList.add("dash__chevron");
    link.append(icon(iconName), text, chevron);
    item.append(link);
    return item;
  }
  function stories(found) {
    const list = found.stories || [];
    const wrap = el("section", "dash__section"); wrap.setAttribute("aria-labelledby", "dashStories");
    wrap.append(titled("stories", list.length, "dashStories"));
    if (!list.length) { wrap.append(emptyLine("No Signal stories yet. Write one →", "signal.html")); return wrap; }
    const rows = el("ul", "dash__rows");
    for (const story of list) {
      const href = /^https:\/\/danzstak\.com\/signal\//.test(story.url || "") ? story.url : `signal.html`;
      rows.append(linkRow("file", story.headline || "", t("{kind} · {date}", { kind: t(KIND_LABEL[story.kind] || "News"), date: day(story.createdAt) }), href, "story"));
    }
    wrap.append(rows);
    return wrap;
  }
  function epks(found) {
    const list = found.epks || [];
    const wrap = el("section", "dash__section"); wrap.setAttribute("aria-labelledby", "dashEpks");
    wrap.append(titled("epks", list.length, "dashEpks"));
    if (!list.length) { wrap.append(emptyLine("No EPK yet. Build yours →", "epk.html")); return wrap; }
    const rows = el("ul", "dash__rows");
    for (const epk of list) {
      const name = epk.label || epk.artistName || t("Untitled EPK");
      const item = el("li");
      const row = el("div", "dash__row dash__epk"); row.dataset.item = "epk"; row.dataset.published = String(Boolean(epk.published));
      const text = el("span", "dash__row-text");
      text.append(el("strong", "dash__row-label", name), el("span", "dash__row-sub", epk.published ? t("Published · {date}", { date: day(epk.publishedAt || epk.updatedAt) }) : t("Draft · updated {date}", { date: day(epk.updatedAt) })));
      row.append(icon("briefcase"), text);
      const share = String(epk.shareUrl || "");
      if (epk.published && /^https:\/\/danzstak\.com\//.test(share)) {
        const open = el("a", "dash__mini", t("Open")); open.href = share; open.dataset.action = "open"; open.setAttribute("aria-label", t("Open {name}", { name })); row.append(open);
      }
      const edit = el("a", "dash__mini", t("Edit")); edit.dataset.action = "edit"; edit.setAttribute("aria-label", t("Edit {name}", { name }));
      edit.href = `epk.html?epk=${encodeURIComponent(/^[a-z0-9-]{1,64}$/i.test(epk.epkId || "") ? epk.epkId : "main")}`;
      row.append(edit);
      item.append(row); rows.append(item);
    }
    wrap.append(rows);
    return wrap;
  }
  function newsletters(found) {
    const list = found.news || [];
    const wrap = el("section", "dash__section"); wrap.setAttribute("aria-labelledby", "dashNews");
    wrap.append(titled("news", list.length, "dashNews"));
    if (!list.length) { wrap.append(emptyLine("No newsletters sent yet. Write your first →", "newsletters.html")); return wrap; }
    const rows = el("ul", "dash__rows");
    for (const news of list) {
      const sub = t("{date} · {sent} sent · {opens} opened · {taps} taps · {unsubs} unsubscribed", { date: day(news.finishedAt || news.createdAt), sent: number(news.sent), opens: number(news.opens), taps: number(news.tapped), unsubs: number(news.unsubs) }) + (news.mix ? ` · ${t("In Mix")}` : "");
      rows.append(linkRow("mail", news.subject || "", sub, "newsletters.html", "news"));
    }
    wrap.append(rows);
    return wrap;
  }

  // Each row opens the screen that already holds that setting: one place for each setting, never a copy.
  const MANAGE = [
    ["eye", "Profile and visibility", "Who sees your profile, posts and friends", "profile.html?edit=privacy"],
    ["message-circle", "Messages and calls", "SYNC devices, call alerts, translation", "messages.html"],
    ["bell", "Notifications, Mix and language", "What you hear about, autoplay, Day or Night", "feed.html#settings"],
    ["disc-3", "My Numbers", "Records sold in the Bazaar and at your shows", "numbers.html"],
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

  // Your CP, your way (CP part f; owner 2026-12-12: "how they use the site everyone will be different", "i dont get to
  // decide how they use the site sooner or later the site will become the users site"). The first order is suggested from
  // the member's own records; once they arrange it, their order is kept on the account and never rearranges itself. A
  // panel added later shows as one "New: … · Add to your CP" line. Every panel can be hidden except Manage.
  const PANELS = ["presence", "campaigns", "stories", "epks", "news", "manage"];
  const LOCKED = ["manage"];
  const PANEL_TITLE = { presence: "Your presence", campaigns: "Your campaigns", stories: "Your Signal stories", epks: "Your EPKs", news: "Your newsletters", manage: "Manage how you use DanzStak" };
  const LOCAL = "danzstak_cp_layout";
  // Panels the member has records for come first (campaigns, EPKs, Signal stories, newsletters); the rest wait under
  // "Add to your CP".
  function suggested(found) {
    const used = {
      campaigns: (found.signal || []).length > 0 || Number(found.booking?.sent) > 0,
      epks: (found.epks || []).length > 0, stories: (found.stories || []).length > 0, news: (found.news || []).length > 0
    };
    const first = ["campaigns", "epks", "stories", "news"];
    return { order: [...first.filter(name => used[name]), "presence", "manage"], hidden: first.filter(name => !used[name]), pinned: [], seen: [...PANELS] };
  }
  function clean(input) {
    const pick = list => [...new Set((Array.isArray(list) ? list : []).filter(name => PANELS.includes(name)))];
    const hidden = pick(input?.hidden).filter(name => !LOCKED.includes(name));
    const order = pick(input?.order).filter(name => !hidden.includes(name));
    for (const name of LOCKED) if (!order.includes(name)) order.push(name);
    return { order, hidden, pinned: pick(input?.pinned).filter(name => order.includes(name)), seen: [...new Set([...pick(input?.seen), ...order, ...hidden])] };
  }
  // Pinned panels first (in the member's order), then the rest.
  const shown = layout => [...layout.order.filter(name => layout.pinned.includes(name)), ...layout.order.filter(name => !layout.pinned.includes(name))];

  let profile = null, loading = false, last = null, saved = null, arranging = false;
  const current = () => saved || suggested(last.found);

  async function keep(layout) {
    const status = byId("dashStatus");
    const mine = saved = layout ? clean(layout) : null;
    // This phone holds the newest layout until the account has it, so a quick second change never loses the first.
    try { mine ? localStorage.setItem(LOCAL, JSON.stringify(mine)) : localStorage.removeItem(LOCAL); } catch {}
    render();
    try {
      const reply = await fetch(`${API}/me/dashboard`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify(mine ? { layout: mine } : { reset: true }) });
      if (!reply.ok) throw new Error("layout");
      if (saved === mine) { try { localStorage.removeItem(LOCAL); } catch {} }
      status.textContent = t("Saved to your account.");
    } catch {
      status.textContent = t("Saved on this phone. Your other devices get it after DanzStak's next update.");
    }
  }
  function arrangeControls(name, layout) {
    const tools = el("div", "dash__tools");
    tools.setAttribute("role", "group");
    tools.setAttribute("aria-label", t(PANEL_TITLE[name]));
    const order = shown(layout), at = order.indexOf(name), pinned = layout.pinned.includes(name);
    const sameGroup = other => other !== undefined && layout.pinned.includes(other) === pinned;
    const tool = (iconName, label, action, enabled = true, pressed) => {
      const button = el("button", "dash__tool");
      button.type = "button"; button.dataset.tool = action;
      button.setAttribute("aria-label", label); button.title = label;
      if (pressed !== undefined) button.setAttribute("aria-pressed", String(pressed));
      button.disabled = !enabled;
      button.append(icon(iconName));
      button.addEventListener("click", () => {
        const next = clean(current());
        const list = shown(next);
        if (action === "up" || action === "down") {
          const to = at + (action === "up" ? -1 : 1);
          [list[at], list[to]] = [list[to], list[at]];
          next.order = list;
        } else if (action === "pin") next.pinned = pinned ? next.pinned.filter(item => item !== name) : [...next.pinned, name];
        else if (action === "hide") { next.order = next.order.filter(item => item !== name); next.hidden = [...next.hidden, name]; next.pinned = next.pinned.filter(item => item !== name); }
        keep(next).then(() => document.querySelector(`[data-panel="${name}"] [data-tool="${action}"]:not(:disabled)`)?.focus());
      });
      return button;
    };
    tools.append(
      tool("chevron-up", t("Move up"), "up", sameGroup(order[at - 1])),
      tool("chevron-down", t("Move down"), "down", sameGroup(order[at + 1])),
      tool(pinned ? "bookmark-fill" : "bookmark", pinned ? t("Unpin") : t("Pin to the top"), "pin", true, pinned)
    );
    if (LOCKED.includes(name)) tools.append(el("span", "dash__always", t("Always on your CP")));
    else tools.append(tool("eye", t("Hide"), "hide"));
    return tools;
  }
  function framed(name, section, layout) {
    section.dataset.panel = name;
    const title = section.querySelector(".dash__title");
    if (layout.pinned.includes(name)) title.append(el("span", "dash__pin", ` · ${t("Pinned")}`));
    if (arranging) { const bar = el("div", "dash__panel-head"); title.replaceWith(bar); bar.append(title, arrangeControls(name, layout)); }
    return section;
  }
  function addList(layout) {
    const wrap = el("section", "dash__section dash__add");
    wrap.setAttribute("aria-labelledby", "dashAdd");
    const title = el("h2", "dash__title", t("Add to your CP")); title.id = "dashAdd";
    const list = el("ul", "dash__rows");
    for (const name of layout.hidden) {
      const item = el("li");
      const button = el("button", "dash__row dash__add-row"); button.type = "button"; button.dataset.add = name;
      const text = el("span", "dash__row-text"); text.append(el("strong", "dash__row-label", t(PANEL_TITLE[name])));
      button.append(icon("plus"), text);
      button.setAttribute("aria-label", t("Add {name}", { name: t(PANEL_TITLE[name]) }));
      button.addEventListener("click", () => { const next = clean(current()); next.hidden = next.hidden.filter(item => item !== name); next.order = [...next.order.filter(item => !LOCKED.includes(item)), name, ...next.order.filter(item => LOCKED.includes(item))]; keep(next); });
      item.append(button); list.append(item);
    }
    wrap.append(title, list);
    return wrap;
  }
  function render() {
    if (!last) return;
    const layout = current();
    const build = { presence: () => presence(last.data), campaigns: () => campaigns(last.found), stories: () => stories(last.found), epks: () => epks(last.found), news: () => newsletters(last.found), manage };
    const parts = [header(profile)];
    // A panel DanzStak adds later: one line, never placed for the member.
    if (saved) for (const name of PANELS.filter(item => !layout.seen.includes(item))) {
      const line = el("button", "dash__next dash__new", t("New: {name} · Add to your CP", { name: t(PANEL_TITLE[name]) }));
      line.type = "button"; line.dataset.add = name;
      line.addEventListener("click", () => { const next = clean(current()); next.order = [...next.order.filter(item => !LOCKED.includes(item)), name, ...next.order.filter(item => LOCKED.includes(item))]; next.seen = [...next.seen, name]; keep(next); });
      parts.push(line);
    }
    for (const name of shown(layout)) parts.push(framed(name, build[name](), layout));
    if (layout.hidden.length) parts.push(addList(layout));
    const foot = el("div", "dash__foot");
    const arrange = el("button", "ds-btn dash__arrange", arranging ? t("Done") : t("Arrange your CP"));
    arrange.type = "button"; arrange.setAttribute("aria-pressed", String(arranging));
    arrange.addEventListener("click", () => { arranging = !arranging; render(); byId("dashBody").querySelector(".dash__arrange")?.focus(); });
    foot.append(arrange);
    if (saved) {
      const reset = el("button", "dash__reset", t("Reset to suggested"));
      reset.type = "button";
      reset.addEventListener("click", () => keep(null));
      foot.append(reset);
    }
    foot.append(el("p", "dash__note", t("Your CP, your way. The order is yours; it never rearranges itself.")));
    parts.push(foot);
    byId("dashBody").replaceChildren(...parts);
  }

  async function load() {
    if (loading) return;
    loading = true;
    const main = byId("dashMain"), body = byId("dashBody"), status = byId("dashStatus");
    main.setAttribute("aria-busy", "true"); status.textContent = t("Loading…");
    try {
      const json = path => fetch(`${API}${path}`, { credentials: "include", cache: "no-store" }).then(r => r.ok ? r.json() : null).catch(() => null);
      const [reply, me, signal, pipeline, credits, mine, epkList, newsHistory] = await Promise.all([
        fetch(`${API}/me/dashboard?days=${period}`, { credentials: "include", cache: "no-store" }),
        profile ? Promise.resolve(null) : json("/profiles"),
        json("/me/campaigns"), json("/booking-pipeline"), json("/tour-manager/credits"),
        json("/signal/mine"), json("/epk?list=1"), json("/fans/newsletter/history")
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
      const list = value => Array.isArray(value) ? value : [];
      const found = { signal: signal?.signal || [], booking: pipeline?.stats || null, credits: Number.isFinite(creditCount) ? Math.max(0, creditCount) : null,
        stories: list(mine?.stories), epks: list(epkList?.epks), news: list(newsHistory?.newsletters) };
      // The account's layout; before the server keeps layouts, one kept on this phone.
      let local = null;
      try { local = JSON.parse(localStorage.getItem(LOCAL) || "null"); } catch {}
      saved = data.layout ? clean(data.layout) : (data.layout === undefined && local ? clean(local) : null);
      last = { data, found };
      render();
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
