"use strict";
// Clean up my profile (owner 23 Dec 2026: "it wants to make a new profile when I asked it to fix my profile. It should scan my
// profile and suggest things like double posts or other things to encourage engagement", "Make a post public", "Posts should
// have a preview", "Suggest once it's cleaned up share it to all the other socials"). Sigmund reads the member's own posts,
// comments and profile through the routes the page already uses: no AI, free, no draft, no question. Every suggestion shows the
// post it is about and waits for the member's tap: he never deletes, posts or makes anything public himself. Opened from Edit
// profile, by typing "clean up my profile" (assets/sigmund.js), or with ?sigmund=check.
(() => {
  if (window.danzstakProfileCheck) return;
  const API = "https://api.danzstak.com", KEPT = "danzstakProfileCheckKept", DAY = 86400000;
  const EN = { row: "Clean up my profile", free: "Free", reading: "Reading your profile and your posts…", found: "{n} things to look at.", foundOne: "1 thing to look at.", clean: "Your profile looks good.", failed: "I couldn't read your posts just now. Nothing was changed.", again: "Try again", signin: "Sign in, then ask me again.",
    double: "You posted this twice", doubles: "You posted this {n} times", remove: "Remove", removeOne: "Remove the one from {date}", both: "Keep them all", removed: "Removed.", kept: "Left as it is.",
    open: "Show this to everyone?", keep: "Keep it", makePublic: "Make public", isPublic: "Everyone can see it now.", friends: "Friends", private: "Just me", everyone: "Public", group: "Tribe",
    reply: "Someone is waiting for a reply", replies: "{n} comments are waiting for a reply", answer: "Answer", later: "Not now",
    gaps: "Your profile is missing", fill: "Add it now", parts: { picture: "Profile photo", cover: "Cover photo", name: "Name", handle: "Username", bio: "Bio", location: "Home town", story: "Your story", website: "A link" },
    show: "You have a show coming up", showWhy: "You haven't posted about it yet.", write: "Write the post", quiet: "You haven't posted in {n} days", quietWhy: "Tell people what you're working on.", none: "You haven't posted yet", playing: "{what}, {date}.",
    words: "Rewrite my bio and story", wordsWhy: "Comes with the AI profile. Uses 1 of its 3 drafts.", share: "Your profile looks good. Share it everywhere.", shareWhy: "Send your link to Facebook, WhatsApp, X and the rest.", shareGo: "Share my profile",
    likes: "{n} likes", like: "1 like", photo: "Photo", video: "Video", see: "Open the post", wrong: "That didn't work. Nothing was changed. Try again.",
      sweep: "{n} copies to clear", sweepWhy: "One of each post stays: the one with the most likes, then the most words. They are all below.", rest: "Remove the other {n}", sweepGo: "Remove {n} copies", seeRest: "See the other {n}", stays: "This one stays", bare: "Posts with no picture", bareWhy: "Only words, or a link that shows nothing. Pick the ones that make your profile look unfinished.", pickAll: "Pick all", removePicked: "Remove {n}", askTitle: "Remove these posts?", askWhy: "{n} posts leave your profile. The rest stay. You can't undo this." };
  const WORDS = {
    it: { row: "Ripulisci il mio profilo", free: "Gratis", reading: "Leggo il tuo profilo e i tuoi post…", found: "{n} cose da guardare.", foundOne: "1 cosa da guardare.", clean: "Il tuo profilo va bene.", failed: "Ora non riesco a leggere i tuoi post. Non è cambiato niente.", again: "Riprova", signin: "Accedi, poi chiedimelo di nuovo.",
      double: "L'hai pubblicato due volte", doubles: "L'hai pubblicato {n} volte", remove: "Rimuovi", removeOne: "Rimuovi quello del {date}", both: "Tienili tutti", removed: "Rimosso.", kept: "Lasciato com'è.",
      open: "Lo mostriamo a tutti?", keep: "Lascia così", makePublic: "Rendi pubblico", isPublic: "Ora lo vedono tutti.", friends: "Amici", private: "Solo io", everyone: "Pubblico", group: "Tribù",
      reply: "Qualcuno aspetta una risposta", replies: "{n} commenti aspettano una risposta", answer: "Rispondi", later: "Non ora",
      gaps: "Al tuo profilo manca", fill: "Aggiungi ora", parts: { picture: "Foto del profilo", cover: "Copertina", name: "Nome", handle: "Nome utente", bio: "Bio", location: "Città", story: "La tua storia", website: "Un link" },
      show: "Hai un concerto in arrivo", showWhy: "Non ne hai ancora parlato.", write: "Scrivi il post", quiet: "Non pubblichi da {n} giorni", quietWhy: "Racconta a cosa stai lavorando.", none: "Non hai ancora pubblicato niente", playing: "{what}, {date}.",
      words: "Riscrivi la mia bio e la mia storia", wordsWhy: "È compreso nel profilo IA. Usa 1 delle sue 3 bozze.", share: "Il tuo profilo va bene. Condividilo ovunque.", shareWhy: "Manda il tuo link su Facebook, WhatsApp, X e tutti gli altri.", shareGo: "Condividi il mio profilo",
      likes: "{n} Mi piace", like: "1 Mi piace", photo: "Foto", video: "Video", see: "Apri il post", wrong: "Non ha funzionato. Non è cambiato niente. Riprova.",
      sweep: "{n} copie da togliere", sweepWhy: "Di ogni post ne resta uno: quello con più Mi piace, poi con più parole. Sono tutti qui sotto.", rest: "Rimuovi gli altri {n}", sweepGo: "Rimuovi {n} copie", seeRest: "Vedi gli altri {n}", stays: "Questo resta", bare: "Post senza immagine", bareWhy: "Solo parole, o un link che non mostra niente. Scegli quelli che fanno sembrare il profilo incompleto.", pickAll: "Scegli tutti", removePicked: "Rimuovi {n}", askTitle: "Rimuovere questi post?", askWhy: "{n} post spariscono dal tuo profilo. Gli altri restano. Non si può annullare." },
    fr: { row: "Nettoyer mon profil", free: "Gratuit", reading: "Je lis ton profil et tes publications…", found: "{n} choses à regarder.", foundOne: "1 chose à regarder.", clean: "Ton profil est bien.", failed: "Je n'arrive pas à lire tes publications pour l'instant. Rien n'a changé.", again: "Réessayer", signin: "Connecte-toi, puis redemande-moi.",
      double: "Tu as publié ça deux fois", doubles: "Tu as publié ça {n} fois", remove: "Retirer", removeOne: "Retirer celle du {date}", both: "Tout garder", removed: "Retirée.", kept: "Laissé tel quel.",
      open: "On la montre à tout le monde ?", keep: "Laisser ainsi", makePublic: "Rendre publique", isPublic: "Tout le monde peut la voir.", friends: "Amis", private: "Moi uniquement", everyone: "Public", group: "Tribu",
      reply: "Quelqu'un attend une réponse", replies: "{n} commentaires attendent une réponse", answer: "Répondre", later: "Pas maintenant",
      gaps: "Il manque à ton profil", fill: "Ajouter maintenant", parts: { picture: "Photo de profil", cover: "Couverture", name: "Nom", handle: "Nom d'utilisateur", bio: "Bio", location: "Ville", story: "Ton histoire", website: "Un lien" },
      show: "Tu as un concert bientôt", showWhy: "Tu n'en as pas encore parlé.", write: "Écrire la publication", quiet: "Tu n'as rien publié depuis {n} jours", quietWhy: "Raconte ce que tu prépares.", none: "Tu n'as encore rien publié", playing: "{what}, {date}.",
      words: "Réécrire ma bio et mon histoire", wordsWhy: "Compris avec le profil IA. Utilise 1 de ses 3 brouillons.", share: "Ton profil est bien. Partage-le partout.", shareWhy: "Envoie ton lien sur Facebook, WhatsApp, X et les autres.", shareGo: "Partager mon profil",
      likes: "{n} J'aime", like: "1 J'aime", photo: "Photo", video: "Vidéo", see: "Ouvrir la publication", wrong: "Ça n'a pas marché. Rien n'a changé. Réessaie.",
      sweep: "{n} copies à retirer", sweepWhy: "Il en reste une de chaque : celle qui a le plus de J'aime, puis le plus de mots. Elles sont toutes ci-dessous.", rest: "Retirer les {n} autres", sweepGo: "Retirer {n} copies", seeRest: "Voir les {n} autres", stays: "Celle-ci reste", bare: "Publications sans image", bareWhy: "Que des mots, ou un lien qui ne montre rien. Choisis celles qui donnent à ton profil un air inachevé.", pickAll: "Tout choisir", removePicked: "Retirer {n}", askTitle: "Retirer ces publications ?", askWhy: "{n} publications quittent ton profil. Les autres restent. C'est définitif." },
    es: { row: "Limpiar mi perfil", free: "Gratis", reading: "Leo tu perfil y tus publicaciones…", found: "{n} cosas para mirar.", foundOne: "1 cosa para mirar.", clean: "Tu perfil está bien.", failed: "Ahora no puedo leer tus publicaciones. No ha cambiado nada.", again: "Probar otra vez", signin: "Inicia sesión y pídemelo otra vez.",
      double: "Has publicado esto dos veces", doubles: "Has publicado esto {n} veces", remove: "Quitar", removeOne: "Quitar la del {date}", both: "Dejarlas todas", removed: "Quitada.", kept: "Se queda como está.",
      open: "¿La mostramos a todos?", keep: "Dejarla así", makePublic: "Hacer pública", isPublic: "Ahora la ve todo el mundo.", friends: "Amigos", private: "Solo yo", everyone: "Público", group: "Tribu",
      reply: "Alguien espera una respuesta", replies: "{n} comentarios esperan respuesta", answer: "Responder", later: "Ahora no",
      gaps: "A tu perfil le falta", fill: "Añadir ahora", parts: { picture: "Foto de perfil", cover: "Portada", name: "Nombre", handle: "Nombre de usuario", bio: "Bio", location: "Ciudad", story: "Tu historia", website: "Un enlace" },
      show: "Tienes un concierto pronto", showWhy: "Aún no has publicado nada sobre él.", write: "Escribir la publicación", quiet: "Llevas {n} días sin publicar", quietWhy: "Cuenta en qué estás trabajando.", none: "Aún no has publicado nada", playing: "{what}, {date}.",
      words: "Reescribir mi bio y mi historia", wordsWhy: "Viene con el perfil con IA. Usa 1 de sus 3 borradores.", share: "Tu perfil está bien. Compártelo en todas partes.", shareWhy: "Manda tu enlace a Facebook, WhatsApp, X y los demás.", shareGo: "Compartir mi perfil",
      likes: "{n} Me gusta", like: "1 Me gusta", photo: "Foto", video: "Vídeo", see: "Abrir la publicación", wrong: "No ha funcionado. No ha cambiado nada. Prueba otra vez.",
      sweep: "{n} copias por quitar", sweepWhy: "De cada una se queda la que tiene más Me gusta y, después, más palabras. Están todas aquí abajo.", rest: "Quitar las otras {n}", sweepGo: "Quitar {n} copias", seeRest: "Ver las otras {n}", stays: "Esta se queda", bare: "Publicaciones sin imagen", bareWhy: "Solo palabras, o un enlace que no muestra nada. Elige las que hacen que tu perfil parezca sin terminar.", pickAll: "Elegir todas", removePicked: "Quitar {n}", askTitle: "¿Quitar estas publicaciones?", askWhy: "{n} publicaciones salen de tu perfil. Las demás se quedan. No se puede deshacer." }
  };
  const lang = () => { const base = String(document.documentElement.lang || "").slice(0, 2).toLowerCase(); return WORDS[base] ? base : "en"; };
  const say = () => WORDS[lang()] || EN;
  const plain = value => String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // ---------- what he looks for (no page, no network: test-profile-check.cjs runs these) ----------
  // A caption the app wrote itself says nothing about the post.
  const STOCK = /^(?:shared (?:media|photo|video|a post)|photo|video|story|profile video)?$/;
  const MUSIC = /\b(?:gigs?|shows?|concerts?|concerti|concerto|conciertos?|tour|tournee|setlist|set list|live set|dj set|line ?up|on stage|doors (?:open|at)|tickets?|biglietti|billets?|entradas|vinyl|vinile|vinilo|vinyle|12-?inch|7-?inch|ep|lp|album|albums|single|singolo|sencillo|track|tracks|remix|release|released|out now|new music|new song|canzone|cancion|chanson|mixtape|rehearsal|prove|studio|techno|tekno|punk|metal|house|rave|festival|club|band|dj|merch|artwork|poster|flyer|bandcamp|soundcloud|mixcloud|spotify)\b/;
  // Anything that reads like private life, or carries a way to reach someone, is never suggested for everyone.
  const PRIVATE = /\b(?:my (?:kids?|son|daughter|mom|mum|mother|dad|father|wife|husband|brother|sister|family|address|phone|number|doctor)|kids|baby|birthday|wedding|funeral|hospital|surgery|sick|passed away|rest in peace|rip|divorce|private|password|secret|famiglia|figli[oa]?|compleanno|matrimonio|ospedale|funerale|famille|enfants?|anniversaire|mariage|hopital|enterrement|familia|hij[oa]s?|cumpleanos|boda|hospital|funeral)\b|[\w.+-]+@[\w-]+\.[\w.-]+|\+?\d[\d ().-]{7,}\d/;
  const own = post => post && post.isOwner === true && post.postId && !post.profileOwnerMemberId;
  const at = post => Date.parse(post.createdAt) || 0;
  const wordsOf = post => plain(post.content).replace(/https?:\/\/(?:www\.)?/g, "").replace(/[^\p{L}\p{N}/.]+/gu, " ").trim();
  // The link a post shares, without what a share adds to it. A Facebook download brings the same share in twice, once with the
  // member's words and once as "Shared source" (owner's own profile, 24 Dec 2026: 21 links, some eight or more times).
  const linkOf = post => { const found = (String(post.content || "").match(/https:\/\/[^\s<>"]+/g) || []).at(-1); if (!found) return ""; try { const url = new URL(found); url.hash = ""; for (const key of [...url.searchParams.keys()]) if (/^(?:utm_|fbclid$|si$|sfnsn$|igsh$|mibextid$)/i.test(key)) url.searchParams.delete(key); return url.href; } catch { return ""; } };
  const ownWords = post => String(post.content || "").replace(/https?:\/\/\S+/g, " ").replace(/shared source:?/gi, " ").replace(/\s+/g, " ").trim();
  // Of the copies, the one that stays: the most likes and comments, then the most words of the member's own, then the first.
  const best = (group, liked = () => 0) => [...group].sort((a, b) => liked(b) - liked(a) || ownWords(b).length - ownWords(a).length || at(a) - at(b))[0];
  // Nothing to look at (owner 24 Dec 2026: "posts with out previews so the profile looks finished and clean"): brought over with
  // only words, or an empty caption of the app's own. Words written on DanzStak are a post like any other. Links are asked apart.
  const bare = posts => posts.filter(post => own(post) && !post.groupId && !post.sharedPostId && !post.mediaUrl && !post.mediaType && !linkOf(post) && (post.importSource === "facebook" || STOCK.test(plain(post.content).trim()))).sort((a, b) => at(b) - at(a));
  // The same words, the same kind and shape of media, the same place, within two weeks: a gig night posted every month isn't one.
  function doubles(posts) {
    const groups = [];
    for (const post of posts.filter(own).sort((a, b) => at(a) - at(b))) {
      const text = wordsOf(post), link = post.mediaType ? "" : linkOf(post); if (!link && (text.length < 8 || STOCK.test(text))) continue;
      const key = [text, post.mediaType || "", (post.moreMediaUrls || []).length, post.groupId || "", post.sharedPostId || ""].join("\n");
      const group = groups.find(item => link && item.link === link && item.place === `${post.groupId || ""}|${post.sharedPostId || ""}` && at(post) - at(item.posts.at(-1)) <= 3600000) || groups.find(item => item.key === key && at(post) - at(item.posts.at(-1)) <= 14 * DAY && (!post.mediaRatio || !item.posts[0].mediaRatio || Math.abs(post.mediaRatio - item.posts[0].mediaRatio) < 0.02));
      if (group) group.posts.push(post); else groups.push({ key, link, place: `${post.groupId || ""}|${post.sharedPostId || ""}`, posts: [post] });
    }
    return groups.filter(group => group.posts.length > 1).map(group => group.posts).reverse();
  }
  const couldBePublic = (posts, now = Date.now()) => posts.filter(post => own(post) && ["friends", "private"].includes(post.audience) && !post.groupId && !post.sharedPostId && now - at(post) < 365 * DAY && MUSIC.test(plain(post.content)) && !PRIVATE.test(plain(post.content))).sort((a, b) => at(b) - at(a));
  // Comments by others that the member neither answered (a later comment of theirs on that post) nor reacted to.
  function waiting(comments, now = Date.now()) {
    const mine = Math.max(0, ...comments.filter(item => item.isOwner).map(at));
    return comments.filter(item => !item.isOwner && !item.myReaction && at(item) > mine && now - at(item) < 60 * DAY);
  }
  const day = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  // The next show on the member's own EPK, within six weeks, that no post since a month ago names.
  function nextShow(shows, posts, now = Date.now()) {
    const today = day(new Date(now)), last = day(new Date(now + 42 * DAY)), said = posts.filter(post => own(post) && now - at(post) < 45 * DAY).map(post => plain(post.content));
    return (shows || []).filter(show => /^\d{4}-\d\d-\d\d$/.test(show?.date || "") && show.date >= today && show.date <= last && (show.venue || show.event)).sort((a, b) => a.date.localeCompare(b.date))
      .find(show => !said.some(text => [show.venue, show.event].some(name => name && text.includes(plain(name))))) || null;
  }
  const quietFor = (posts, now = Date.now()) => { const last = Math.max(0, ...posts.filter(own).map(at)); return last ? Math.floor((now - last) / DAY) : -1; };

  // ---------- the page ----------
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const button = (label, className, run) => { const node = el("button", className, label); node.type = "button"; node.addEventListener("click", run); return node; };
  const driver = () => window.danzstakSigmundDriver;
  const dateOf = value => { const date = new Date(value); return new Intl.DateTimeFormat(lang(), { month: "short", day: "numeric", ...(date.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) }).format(date); };
  async function call(path, options = {}) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20000);
    try {
      const response = await fetch(API + path, { credentials: "include", cache: "no-store", signal: stop.signal, ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
      return { ok: response.ok, status: response.status, data: await response.json().catch(() => ({})) };
    } catch { return { ok: false, status: 0, data: {} }; } finally { clearTimeout(timer); }
  }
  // What the member said to leave alone, on this phone (post ids only).
  const kept = () => { try { const list = JSON.parse(localStorage.getItem(KEPT) || "[]"); return new Set(Array.isArray(list) ? list : []); } catch { return new Set(); } };
  const keep = ids => { try { localStorage.setItem(KEPT, JSON.stringify([...kept(), ...ids].slice(-300))); } catch { /* he asks again next time */ } };

  // What a link shows, asked once per link: its picture, "" when it has none, null when it couldn't be asked just now.
  const seen = new Map();
  function pictureOf(address) {
    if (!seen.has(address)) seen.set(address, call(`/link-preview?url=${encodeURIComponent(address)}`).then(({ ok, status, data }) => { const image = data?.image || data?.preview?.image || ""; return ok && data && (data.preview || data.image) ? /^https:\/\//.test(image) ? image : "" : status === 422 ? "" : null; }));
    return seen.get(address);
  }
  // The post itself: its picture or a frame of its video, its first words, its date, who sees it. A tap opens it.
  function preview(post, likes) {
    const w = say(), link = el("a", "sigmund-check-post"); link.href = `/feed.html?view=feed#post-${encodeURIComponent(post.postId)}`;
    const shown = post.sharedPost && !post.mediaUrl ? { ...post.sharedPost, posterUrl: "" } : post;
    const kind = shown.mediaUrl && ["image", "video"].includes(shown.mediaType) ? shown.mediaType : "";
    if (kind) {
      const frame = el("span", "sigmund-check-media"), still = kind === "image" ? shown.mediaUrl : shown.posterUrl;
      const media = el(still ? "img" : "video"); media.src = still || `${shown.mediaUrl}#t=0.1`;
      if (still) { media.alt = ""; media.referrerPolicy = "no-referrer"; } else { media.muted = true; media.playsInline = true; media.preload = "metadata"; media.tabIndex = -1; }
      media.addEventListener("error", () => { frame.remove(); }, { once: true });
      frame.append(media, el("span", "sigmund-check-kind", kind === "video" ? w.video : w.photo)); link.append(frame);
    }
    const address = !kind && /https:\/\/[^\s<>"]+/.exec(String(post.content || ""))?.[0];
    if (address) void pictureOf(address).then(image => { // a link shows its own picture
      if (!image) return;
      const frame = el("span", "sigmund-check-media"), media = el("img"); media.alt = ""; media.referrerPolicy = "no-referrer"; media.addEventListener("load", () => link.prepend(frame), { once: true }); frame.append(media); media.src = image;
    });
    const text = address ? ownWords(post) || address.replace(/^https:\/\/(?:www\.)?/, "").split(/[?#]/)[0] : String(post.content || "").trim(), copy = el("span", "sigmund-check-text", STOCK.test(plain(text)) ? (kind === "video" ? w.video : w.photo) : text); link.append(copy);
    const who = post.groupId ? post.groupName || w.group : { public: w.everyone, friends: w.friends, private: w.private }[post.audience] || "";
    link.append(el("span", "sigmund-check-meta", [dateOf(post.createdAt), who, likes ? likes === 1 ? w.like : w.likes.replace("{n}", likes) : ""].filter(Boolean).join(" · ")));
    link.setAttribute("aria-label", `${w.see}: ${copy.textContent.slice(0, 80)}, ${dateOf(post.createdAt)}`);
    // Back comes back to this list. With Edit profile open, the post gets its own tab so nothing typed is lost.
    link.addEventListener("click", event => {
      if (window.danzstakProfileAi?.editing?.()) { link.target = "_blank"; link.rel = "noopener"; return; }
      event.preventDefault(); leave(link.href);
    });
    return link;
  }
  function leave(href) { try { history.replaceState(history.state, "", "/profile.html?sigmund=check"); } catch { /* Back opens the profile */ } location.assign(href); }

  let box = null, running = 0, changed = false;
  // The wall behind him follows each change at once. Never a reload: it would close the Share sheet, Edit profile or the post he opened.
  const onWall = id => document.querySelector(`.profile-post-card[data-post-id="${CSS.escape(String(id))}"]`);
  const removed = new Set();
  function gone(id) { changed = true; removed.add(id); onWall(id)?.remove(); if (Array.isArray(window.danzstakProfilePosts)) window.danzstakProfilePosts = window.danzstakProfilePosts.filter(post => post.postId !== id); }
  function nowPublic(id) { const node = onWall(id); if (!node) return; node.dataset.audience = "public"; const label = node.querySelector(".profile-post-meta > span"); if (label) label.textContent = "Public"; }
  const card = title => { const node = el("li", "sigmund-check-card"); node.append(el("h3", "", title)); return node; };
  const openCards = () => box ? box.querySelectorAll(".sigmund-check-card:not(.is-done)").length : 0;
  function settle(node, line) {
    const done = el("p", "sigmund-check-done", line); done.tabIndex = -1; node.classList.add("is-done"); node.replaceChildren(done); done.focus({ preventScroll: true });
    finish();
  }
  function count() { const w = say(), n = openCards(); driver()?.say(n ? n === 1 ? w.foundOne : w.found.replace("{n}", n) : w.clean); }
  function actions(...nodes) { const row = el("div", "sigmund-check-actions"); row.append(...nodes); return row; }
  function problem(node) { let line = node.querySelector(".sigmund-check-wrong"); if (!line) { line = el("p", "sigmund-check-wrong"); line.setAttribute("role", "alert"); node.append(line); } line.textContent = say().wrong; }

  // Nothing left to look at: time to show it off (owner 23 Dec 2026).
  function finish() {
    count(); if (!box || openCards() || box.querySelector(".sigmund-check-share")) return;
    const w = say(), node = el("section", "sigmund-check-share");
    node.append(el("h3", "", w.share), el("p", "", w.shareWhy), button(w.shareGo, "sigmund-check-go", () => {
      const share = document.querySelector('.profile-actions button[data-icon="share"]'); driver().close();
      if (share) setTimeout(() => share.click(), 60); else location.assign("/profile.html");
    }));
    box.querySelector(".sigmund-check-cards").after(node);
  }
  const drop = (post, mode) => call(`/secure-posts/${encodeURIComponent(post.postId)}`, { method: "DELETE", body: JSON.stringify({ mode }) });
  // Several at once, still the member's own tap: it asks first and says how many. Each leaves the profile only; what couldn't go stays listed.
  async function dropAll(list, go, node, each = () => {}) {
    const w = say(), t = value => window.danzstakTranslate?.(value) || value;
    if (!list.length || !await window.danzstakConfirm(w.askWhy.replace("{n}", list.length), { title: w.askTitle, confirmLabel: t("Remove from here"), cancelLabel: t("Cancel"), danger: true })) return false;
    go.disabled = true; node.querySelector(".sigmund-check-wrong")?.remove(); const todo = [...list]; let failed = false;
    await Promise.all([0, 1, 2].map(async () => { while (todo.length && !failed) { const post = todo.shift(), got = await drop(post, "remove_here"); if (got.ok) { gone(post.postId); each(post); } else failed = true; } }));
    go.disabled = false; if (failed) problem(node); return !failed;
  }
  const likesOf = (engagement, post) => Object.values(engagement.get(post.postId)?.reactionCounts || {}).reduce((sum, n) => sum + Number(n || 0), 0);
  const heard = engagement => post => likesOf(engagement, post) + (engagement.get(post.postId)?.comments || []).length;
  // Three or more of the same: the one that stays, and the others behind one tap.
  function manyCard(group, engagement) {
    const w = say(), node = card(w.doubles.replace("{n}", group.length)), stay = best(group, heard(engagement)), rest = group.filter(post => post !== stay);
    const more = el("details", "sigmund-check-more"), pair = el("div", "sigmund-check-pair"); more.append(el("summary", "", w.seeRest.replace("{n}", rest.length)), pair);
    more.addEventListener("toggle", () => { if (more.open && !pair.childElementCount) for (const post of rest) { const side = el("div"); side.append(preview(post, likesOf(engagement, post))); pair.append(side); } });
    const go = button(w.rest.replace("{n}", rest.length), "sigmund-check-go is-remove", async () => { if (await dropAll(rest.filter(post => !removed.has(post.postId)), go, node)) settle(node, w.removed); });
    node.append(el("p", "sigmund-check-why", w.stays), preview(stay, likesOf(engagement, stay)), more, actions(button(w.both, "sigmund-check-plain", () => { keep(group.map(post => post.postId)); settle(node, w.kept); }), go)); return node;
  }
  // Many doubles: all the copies at once. The cards below show every one of them.
  function sweepCard(groups, engagement) {
    const w = say(), copies = () => groups.filter(item => item.node.isConnected && !item.node.classList.contains("is-done")).flatMap(item => { const left = item.group.filter(post => !removed.has(post.postId)), stay = best(left, heard(engagement)); return left.filter(post => post !== stay); });
    const n = groups.reduce((sum, item) => sum + item.group.length - 1, 0), node = card(w.sweep.replace("{n}", n)), title = node.querySelector("h3");
    const go = button(w.sweepGo.replace("{n}", n), "sigmund-check-go is-remove", async () => {
      const open = groups.filter(item => !item.node.classList.contains("is-done")); if (!await dropAll(copies(), go, node)) return refresh();
      for (const item of open) settle(item.node, w.removed); settle(node, w.removed);
    });
    function refresh() { if (node.classList.contains("is-done")) return; const left = copies().length; if (!left) { settle(node, w.removed); return; } title.textContent = w.sweep.replace("{n}", left); go.textContent = w.sweepGo.replace("{n}", left); }
    for (const item of groups) new MutationObserver(refresh).observe(item.node, { attributes: true, attributeFilter: ["class"] });
    node.append(el("p", "sigmund-check-why", w.sweepWhy), actions(button(w.later, "sigmund-check-plain", () => settle(node, w.kept)), go)); return node;
  }
  // Posts with nothing to look at: each one shown, the member picks, one Remove for the picked ones.
  function bareCard(list) {
    const w = say(), node = card(w.bare), rows = el("ul", "sigmund-check-picks"), boxes = new Map();
    for (const post of list) { const row = el("li"), label = el("label", "sigmund-check-pick"), pick = el("input"); pick.type = "checkbox"; pick.setAttribute("aria-label", `${w.remove}: ${ownWords(post).slice(0, 60) || dateOf(post.createdAt)}`); pick.addEventListener("change", refresh); label.append(pick); row.append(label, preview(post)); rows.append(row); boxes.set(post, { pick, row }); }
    const picked = () => list.filter(post => boxes.get(post)?.pick.checked), left = () => [...boxes.values()];
    const all = button(w.pickAll, "sigmund-check-plain", () => { const on = left().some(item => !item.pick.checked); for (const item of left()) item.pick.checked = on; refresh(); });
    const go = button("", "sigmund-check-go is-remove", async () => { const ok = await dropAll(picked(), go, node, post => { boxes.get(post).row.remove(); boxes.delete(post); }); if (ok && !boxes.size) settle(node, w.removed); else refresh(); });
    function refresh() { const n = picked().length; go.disabled = !n; go.textContent = w.removePicked.replace("{n}", n); }
    refresh(); node.append(el("p", "sigmund-check-why", w.bareWhy), rows, actions(all, button(w.later, "sigmund-check-plain", () => { keep([...boxes.keys()].map(post => post.postId)); settle(node, w.kept); }), go)); return node;
  }
  function doubleCard(group, engagement) {
    if (group.length > 2) return manyCard(group, engagement);
    const w = say(), node = card(group.length === 2 ? w.double : w.doubles.replace("{n}", group.length)), pair = el("div", "sigmund-check-pair"); let left = group.length;
    for (const post of group) {
      const side = el("div"), likes = likesOf(engagement, post);
      const remove = button(w.remove, "sigmund-check-plain", async () => {
        const shared = Boolean(post.sharedPostId), t = value => window.danzstakTranslate?.(value) || value; let mode = "remove_here";
        if (shared) { if (!await window.danzstakConfirm(t("This removes only your share. The creator's original stays on DanzStak."), { title: t("Remove this share?"), confirmLabel: t("Remove from here"), cancelLabel: t("Cancel"), danger: true })) return; }
        else {
          mode = await window.danzstakChoose(t("Remove from here hides this original placement but keeps existing DanzStak shares. Delete everywhere removes the original, every DanzStak share, its media, links, and embeds. Screenshots or downloads made outside DanzStak cannot be recalled."), { title: t("What should DanzStak remove?"), choices: [{ value: "remove_here", label: t("Remove from here") }, { value: "delete_everywhere", label: t("Delete everywhere"), danger: true }] });
          if (!["remove_here", "delete_everywhere"].includes(mode)) return;
        }
        remove.disabled = true; const got = await drop(post, mode);
        if (!got.ok) { remove.disabled = false; problem(node); return; }
        gone(post.postId); left -= 1; side.remove(); if (left < 2) settle(node, w.removed);
      });
      remove.setAttribute("aria-label", w.removeOne.replace("{date}", dateOf(post.createdAt))); side.append(preview(post, likes), remove); pair.append(side);
    }
    node.append(pair, actions(button(w.both, "sigmund-check-plain", () => { keep(group.map(post => post.postId)); settle(node, w.kept); }))); return node;
  }
  function publicCard(post) {
    const w = say(), node = card(w.open);
    const go = button(w.makePublic, "sigmund-check-go", async () => {
      go.disabled = true; const got = await call(`/secure-posts/${encodeURIComponent(post.postId)}`, { method: "PATCH", body: JSON.stringify({ audience: "public" }) });
      if (!got.ok) { go.disabled = false; problem(node); return; }
      nowPublic(post.postId); settle(node, w.isPublic);
    });
    node.append(preview(post), actions(button(w.keep, "sigmund-check-plain", () => { keep([post.postId]); settle(node, w.kept); }), go)); return node;
  }
  function replyCard(post, comments) {
    const w = say(), node = card(comments.length === 1 ? w.reply : w.replies.replace("{n}", comments.length)), quote = el("p", "sigmund-check-quote"), item = comments.at(-1);
    quote.append(el("strong", "", item.authorName || ""), document.createTextNode(` ${String(item.content || "").slice(0, 160)}`));
    node.append(preview(post), quote, actions(button(w.later, "sigmund-check-plain", () => settle(node, w.kept)), button(w.answer, "sigmund-check-go", () => leave(`/feed.html?view=feed#post-${encodeURIComponent(post.postId)}`)))); return node;
  }
  function gapsCard(missing) {
    const w = say(), node = card(w.gaps), list = el("ul", "sigmund-check-gaps"); for (const key of missing) list.append(el("li", "", w.parts[key] || key));
    node.append(list, actions(button(w.later, "sigmund-check-plain", () => settle(node, w.kept)), button(w.fill, "sigmund-check-go", () => { driver().close(); void window.danzstakProfileAi?.openEditor(); }))); return node;
  }
  // He starts the words; the member posts it.
  function writeCard(title, why, draft) {
    const w = say(), node = card(title); node.append(el("p", "sigmund-check-why", why));
    node.append(actions(button(w.later, "sigmund-check-plain", () => settle(node, w.kept)), button(w.write, "sigmund-check-go", () => {
      driver().close(); const opener = document.querySelector(".profile-create-opener"), form = document.querySelector(".profile-create-form");
      if (!opener || !form) { location.assign("/feed.html"); return; }
      if (form.hidden) opener.click();
      const area = form.querySelector("textarea"); if (draft && area && !area.value.trim()) { area.value = draft; area.dispatchEvent(new Event("input", { bubbles: true })); }
      setTimeout(() => { area?.scrollIntoView({ block: "center" }); area?.focus({ preventScroll: true }); }, 80);
    }))); return node;
  }

  async function start() {
    if (!driver()) return; const turn = running += 1, w = say(); driver().open(); const slot = driver().slot();
    box = el("div", "sigmund-check"); slot.replaceChildren(box); driver().say(w.reading);
    const [feed, me, epk] = await Promise.all([call("/secure-posts"), call("/profiles"), call("/epk")]);
    const gone = () => turn !== running || !box?.isConnected; if (gone()) return;
    if (!feed.ok || !Array.isArray(feed.data.posts)) {
      driver().say(feed.status === 401 ? w.signin : w.failed); if (feed.status !== 401) box.append(button(w.again, "sigmund-check-go", () => void start())); return;
    }
    window.danzstakVideoCrop?.learn?.(feed.data.posts);
    const posts = feed.data.posts, skip = kept(), pairs = doubles(posts).filter(group => !group.every(post => skip.has(post.postId))).slice(0, 40);
    // Likes on the copies and comments on the latest posts: a request each, six at a time, 130 at the most.
    const recent = posts.filter(own).sort((a, b) => at(b) - at(a)).slice(0, 12), ask = [...new Set([...pairs.flat(), ...recent].map(post => post.postId))].slice(0, 130), engagement = new Map();
    // A link that shows nothing counts as no picture; one that couldn't be asked in time never does.
    const paired = new Set(pairs.flat().map(post => post.postId)), links = posts.filter(post => own(post) && !post.groupId && !post.sharedPostId && !post.mediaType && linkOf(post) && !paired.has(post.postId) && !skip.has(post.postId)).sort((a, b) => at(b) - at(a)).slice(0, 40), blank = [], queue = [...links];
    const looked = Promise.race([Promise.all([0, 1, 2, 3].map(async () => { while (queue.length && !gone()) { const post = queue.shift(); if (await pictureOf(/https:\/\/[^\s<>"]+/.exec(String(post.content))[0]) === "") blank.push(post); } })), new Promise(done => setTimeout(done, 8000))]);
    await Promise.all([0, 1, 2, 3, 4, 5].map(async () => { while (ask.length && !gone()) { const id = ask.shift(), got = await call(`/engagement?postId=${encodeURIComponent(id)}`); if (got.ok) engagement.set(id, got.data); } }));
    await looked; if (gone()) return;
    const cards = el("ul", "sigmund-check-cards"), profile = me.ok ? me.data.profile || me.data : null, progress = window.danzstakProfileProgress?.progress;
    // Several go at once only when he knows the likes on every copy; a pair is one tap each.
    const known = group => group.every(post => engagement.has(post.postId)), all = pairs.filter(group => group.length === 2 || known(group)).map(group => ({ group, node: doubleCard(group, engagement) })), groups = all.filter(item => known(item.group)); if (groups.length > 2) cards.append(sweepCard(groups, engagement));
    for (const item of all) cards.append(item.node);
    const plainOnes = [...bare(posts).filter(post => !skip.has(post.postId) && !paired.has(post.postId)), ...blank].sort((a, b) => at(b) - at(a)); if (plainOnes.length) cards.append(bareCard(plainOnes));
    let replies = 0; for (const post of recent) { const items = waiting(engagement.get(post.postId)?.comments || []); if (items.length && (replies += 1) <= 3) cards.append(replyCard(post, items)); }
    const missing = profile && progress ? progress(profile).missing.map(part => part.key) : []; if (missing.length) cards.append(gapsCard(missing));
    for (const post of couldBePublic(posts).filter(item => !skip.has(item.postId) && !paired.has(item.postId)).slice(0, 3)) cards.append(publicCard(post));
    const kit = epk.ok ? epk.data.kit || epk.data.epk || epk.data : null, show = nextShow(kit?.upcomingShows, posts), quiet = quietFor(posts);
    if (show) {
      const [y, m, d] = show.date.split("-").map(Number), when = dateOf(new Date(y, m - 1, d, 12)), what = [show.event, show.venue, show.city].filter(Boolean).join(", "), line = w.playing.replace("{what}", what).replace("{date}", when);
      cards.append(writeCard(w.show, `${line} ${w.showWhy}`, `${line}${/^https:\/\//.test(show.tickets || "") ? ` ${show.tickets}` : ""}`));
    } else if (quiet < 0 || quiet >= 14) cards.append(writeCard(quiet < 0 ? w.none : w.quiet.replace("{n}", quiet), w.quietWhy, ""));
    box.append(cards);
    const more = el("div", "sigmund-check-words"); more.append(button(w.words, "sigmund-check-plain", () => window.danzstakSigmundFix?.start("profile", "")), el("p", "", w.wordsWhy)); box.append(more);
    finish();
  }
  window.addEventListener("danzstak:sigmund-closed", () => { running += 1; box = null; if (changed) { changed = false; document.querySelector('[data-profile-tab="Photos"].active, [data-profile-tab="Videos"].active')?.click(); } });

  // ---------- the way in: a row in Edit profile ----------
  function mountRow() {
    const form = document.querySelector(".edit-profile-panel"); if (!form || form.hidden || form.querySelector("#profileCheckRow")) return;
    const anchor = form.querySelector("#profileAiStatus") || form.querySelector(".edit-screen-bar") || form.querySelector("h2"); if (!anchor) return;
    const w = say(), row = button("", "ds-btn-tonal profile-ai-row", () => void start()); row.id = "profileCheckRow"; row.dataset.noTranslate = "";
    const face = el("img"); face.src = "/assets/sigmund-face.jpg"; face.alt = ""; face.width = 28; face.height = 28;
    row.append(face, el("span", "profile-ai-label", w.row), el("span", "profile-ai-price", w.free)); anchor.after(row);
  }
  function watch() {
    const form = document.querySelector(".edit-profile-panel"); if (!form) return false;
    new MutationObserver(() => setTimeout(mountRow, 0)).observe(form, { attributes: true, attributeFilter: ["hidden"] }); setTimeout(mountRow, 0); return true;
  }
  window.danzstakProfileCheck = { start: () => void start(), doubles, best, bare, couldBePublic, waiting, nextShow, quietFor };
  if (!/^\/profile(\.html)?\/?$/.test(location.pathname)) return;
  if (!watch()) { const wait = new MutationObserver(() => { if (watch()) wait.disconnect(); }); wait.observe(document.documentElement, { childList: true, subtree: true }); setTimeout(() => wait.disconnect(), 10000); }
  if (new URLSearchParams(location.search).get("sigmund") !== "check") return;
  try { const url = new URL(location.href); url.searchParams.delete("sigmund"); history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch { /* the address keeps it */ }
  if (document.readyState === "complete") setTimeout(start, 0); else window.addEventListener("load", () => setTimeout(start, 0), { once: true });
})();
