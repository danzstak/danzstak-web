"use strict";
// Sigmund sorts a Facebook download (SIGMUND-BUILDS part 3, spec 66; owner 23 Dec 2026: "So if a user imports FB data Sigmund
// chooses what should go into danzstak profiles or epk or the shops"). The download is read on this device with the EPK's
// reader (private kinds are never opened; only the short text /epk/facebook already takes goes to the AI, same daily limit).
// One list shows where he'd put each thing; one tap moves or leaves out any of it. Put it in fills Profile, then the EPK, then
// the shop as drafts; Save, Publish and "Add as drafts" stay the member's. Between pages the sorted things wait on this
// device only (IndexedDB), a day at most; finishing, Forget it or signing out clears them.
(() => {
  if (window.danzstakSigmundSorter) return;
  const API = "https://api.danzstak.com", DB = "danzstak-sigmund-sort", DAY = 86400000, SHOWN = 20;
  const PAGES = { profile: "profile.html?sigmund=sorted", epk: "epk.html?sigmund=sorted", shop: "store.html?manage=1&sigmund=sorted" };
  const EN = {
    pick: "Give me your Facebook download. I'll read it here on your device and sort it: your profile, your EPK, your shop or your old posts.", choose: "Choose the .zip files", never: "I never open your messages, friends, comments or searches.",
    where: "Here's where I'd put things. Move or leave out anything.", profile: "Profile", epk: "EPK", shop: "Shop drafts", mix: "Mix, just me", left: "Left out", mine: "The photos and videos are mine to use.", needMine: "Tick that the photos and videos are yours to use, or leave them out.",
    leave: "Leave out", back: "Put back", to: "Move to {place}", more: "Show {n} more", go: "Put it in", nothing: "There's nothing to put in. Put something back first.", busy: "Getting your photos ready…", noRoom: "This device has no room to keep it between pages. Leave out some photos or videos.",
    profileNow: "Now your profile. I only fill the empty boxes.", epkNow: "Now your EPK. I only fill the empty boxes.", profileDone: "Your profile is filled in. Read it, tap Save, then come back to me.", epkDone: "Your EPK is filled in. Read it, tap Save, then come back to me.",
    photos: "Adding your photos and videos…", portrait: "Use as my profile picture", cover: "Use as my cover", used: "It's in.", failed: "That one didn't go in. Try again.",
    nextProfile: "Next: my profile", nextEpk: "Next: my EPK", nextShop: "Next: my shop", finish: "I'm done", unsaved: "Save first, or tap again to go on without saving.",
    shopNow: "Things you were selling. Check the price; they stay drafts until you publish them.", price: "Price in dollars", add: "Add as drafts", added: "{n} drafts are in your shop. Open each one when you're ready to sell it.", nameShop: "Name your shop and tap Save shop first, then tap Add as drafts.", badPrice: "Give every item a price of at least 0.50, or leave it out.",
    all: "That's everything from your download. Good to have you here.", forget: "Forget it", gone: "There's nothing waiting on this device. Choose your download again.", photo: "Photo", video: "Video", post: "Post", offer: "Let Sigmund sort it", resume: "Go on where we stopped", mixNow: "Your old posts first. Tap Import selected; they stay just for you."
  };
  const WORDS = {
    it: { pick: "Dammi il tuo download di Facebook. Lo leggo qui sul tuo dispositivo e lo sistemo: profilo, EPK, negozio o vecchi post.", choose: "Scegli i file .zip", never: "Non apro mai messaggi, amici, commenti o ricerche.", where: "Ecco dove metterei le cose. Sposta o escludi quello che vuoi.", profile: "Profilo", epk: "EPK", shop: "Bozze negozio", mix: "Mix, solo io", left: "Escluso", mine: "Le foto e i video sono miei e posso usarli.", needMine: "Spunta che foto e video sono tuoi, oppure escludili.", leave: "Escludi", back: "Rimetti", to: "Sposta in {place}", more: "Mostra altri {n}", go: "Inserisci tutto", nothing: "Non c'è niente da inserire. Prima rimetti qualcosa.", busy: "Preparo le tue foto…", noRoom: "Su questo dispositivo non c'è spazio per tenerlo tra una pagina e l'altra. Escludi qualche foto o video.", profileNow: "Ora il tuo profilo. Riempio solo i campi vuoti.", epkNow: "Ora il tuo EPK. Riempio solo i campi vuoti.", profileDone: "Il tuo profilo è compilato. Rileggilo, tocca Salva e torna da me.", epkDone: "Il tuo EPK è compilato. Rileggilo, tocca Salva e torna da me.", photos: "Aggiungo le tue foto e i tuoi video…", portrait: "Usa come foto profilo", cover: "Usa come copertina", used: "Fatto.", failed: "Questa non è entrata. Riprova.", nextProfile: "Avanti: il mio profilo", nextEpk: "Avanti: il mio EPK", nextShop: "Avanti: il mio negozio", finish: "Ho finito", unsaved: "Prima salva, oppure tocca di nuovo per andare avanti senza salvare.", shopNow: "Le cose che vendevi. Controlla il prezzo; restano bozze finché non le pubblichi.", price: "Prezzo in dollari", add: "Aggiungi come bozze", added: "{n} bozze sono nel tuo negozio. Aprile quando vuoi venderle.", nameShop: "Dai un nome al negozio e salvalo, poi tocca Aggiungi come bozze.", badPrice: "Dai a ogni articolo un prezzo di almeno 0.50, oppure escludilo.", all: "È tutto quello che c'era nel tuo download. È bello averti qui.", forget: "Lascia perdere", gone: "Su questo dispositivo non c'è niente in attesa. Scegli di nuovo il tuo download.", photo: "Foto", video: "Video", post: "Post", offer: "Lascia che Sigmund lo sistemi", resume: "Riprendi da dove eravamo", mixNow: "Prima i tuoi vecchi post. Tocca Importa selezionati; restano solo per te." },
    fr: { pick: "Donne-moi ton téléchargement Facebook. Je le lis ici, sur ton appareil, et je le trie : profil, EPK, boutique ou anciens posts.", choose: "Choisir les fichiers .zip", never: "Je n'ouvre jamais tes messages, amis, commentaires ou recherches.", where: "Voici où je mettrais les choses. Déplace ou écarte ce que tu veux.", profile: "Profil", epk: "EPK", shop: "Brouillons boutique", mix: "Mix, moi seulement", left: "Écarté", mine: "Les photos et vidéos sont à moi et je peux les utiliser.", needMine: "Coche que les photos et vidéos sont à toi, ou écarte-les.", leave: "Écarter", back: "Remettre", to: "Déplacer vers {place}", more: "Afficher {n} de plus", go: "Tout mettre en place", nothing: "Il n'y a rien à mettre. Remets d'abord quelque chose.", busy: "Je prépare tes photos…", noRoom: "Cet appareil n'a pas la place de tout garder entre les pages. Écarte quelques photos ou vidéos.", profileNow: "Maintenant ton profil. Je ne remplis que les cases vides.", epkNow: "Maintenant ton EPK. Je ne remplis que les cases vides.", profileDone: "Ton profil est rempli. Relis-le, touche Enregistrer, puis reviens vers moi.", epkDone: "Ton EPK est rempli. Relis-le, touche Enregistrer, puis reviens vers moi.", photos: "J'ajoute tes photos et vidéos…", portrait: "Utiliser comme photo de profil", cover: "Utiliser comme couverture", used: "C'est fait.", failed: "Celle-ci n'est pas passée. Réessaie.", nextProfile: "Suite : mon profil", nextEpk: "Suite : mon EPK", nextShop: "Suite : ma boutique", finish: "J'ai fini", unsaved: "Enregistre d'abord, ou touche encore pour continuer sans enregistrer.", shopNow: "Ce que tu vendais. Vérifie le prix ; tout reste en brouillon tant que tu ne publies pas.", price: "Prix en dollars", add: "Ajouter en brouillon", added: "{n} brouillons sont dans ta boutique. Ouvre-les quand tu veux les vendre.", nameShop: "Donne un nom à ta boutique et enregistre-la, puis touche Ajouter en brouillon.", badPrice: "Donne à chaque article un prix d'au moins 0.50, ou écarte-le.", all: "C'est tout ce qu'il y avait dans ton téléchargement. Content de te voir ici.", forget: "Laisse tomber", gone: "Rien n'attend sur cet appareil. Choisis à nouveau ton téléchargement.", photo: "Photo", video: "Vidéo", post: "Post", offer: "Laisser Sigmund trier", resume: "Reprendre où on s'est arrêtés", mixNow: "D'abord tes anciens posts. Touche Importer la sélection ; ils restent pour toi seul." },
    es: { pick: "Dame tu descarga de Facebook. La leo aquí, en tu dispositivo, y la ordeno: perfil, EPK, tienda o publicaciones antiguas.", choose: "Elegir los archivos .zip", never: "Nunca abro tus mensajes, amigos, comentarios ni búsquedas.", where: "Aquí pondría cada cosa. Mueve o deja fuera lo que quieras.", profile: "Perfil", epk: "EPK", shop: "Borradores de tienda", mix: "Mix, solo yo", left: "Fuera", mine: "Las fotos y los vídeos son míos y puedo usarlos.", needMine: "Marca que las fotos y los vídeos son tuyos, o déjalos fuera.", leave: "Dejar fuera", back: "Volver a poner", to: "Mover a {place}", more: "Mostrar {n} más", go: "Ponerlo todo", nothing: "No hay nada que poner. Primero vuelve a poner algo.", busy: "Preparo tus fotos…", noRoom: "Este dispositivo no tiene espacio para guardarlo entre páginas. Deja fuera algunas fotos o vídeos.", profileNow: "Ahora tu perfil. Solo relleno las casillas vacías.", epkNow: "Ahora tu EPK. Solo relleno las casillas vacías.", profileDone: "Tu perfil está relleno. Léelo, toca Guardar y vuelve conmigo.", epkDone: "Tu EPK está relleno. Léelo, toca Guardar y vuelve conmigo.", photos: "Añado tus fotos y vídeos…", portrait: "Usar como foto de perfil", cover: "Usar como portada", used: "Listo.", failed: "Esa no ha entrado. Inténtalo otra vez.", nextProfile: "Siguiente: mi perfil", nextEpk: "Siguiente: mi EPK", nextShop: "Siguiente: mi tienda", finish: "He terminado", unsaved: "Guarda primero, o toca otra vez para seguir sin guardar.", shopNow: "Lo que vendías. Revisa el precio; quedan como borrador hasta que los publiques.", price: "Precio en dólares", add: "Añadir como borradores", added: "{n} borradores están en tu tienda. Ábrelos cuando quieras venderlos.", nameShop: "Pon nombre a tu tienda y guárdala; luego toca Añadir como borradores.", badPrice: "Pon a cada artículo un precio de al menos 0.50, o déjalo fuera.", all: "Eso es todo lo que había en tu descarga. Qué bien tenerte aquí.", forget: "Déjalo", gone: "No hay nada esperando en este dispositivo. Elige otra vez tu descarga.", photo: "Foto", video: "Vídeo", post: "Publicación", offer: "Que lo ordene Sigmund", resume: "Seguir donde lo dejamos", mixNow: "Primero tus publicaciones antiguas. Toca Importar seleccionadas; quedan solo para ti." }
  };
  const w = () => WORDS[String(document.documentElement.lang || "").slice(0, 2).toLowerCase()] || EN;
  const el = (tag, className = "", value = "") => { const node = document.createElement(tag); if (className) node.className = className; if (value) node.textContent = value; return node; };
  const button = (label, kind = "tonal") => { const node = el("button", `ds-btn-${kind}`, label); node.type = "button"; return node; };
  const core = () => window.danzstakSigmundSort, builds = () => window.danzstakSigmundBuilds, driver = () => window.danzstakSigmundDriver;
  const script = src => new Promise((done, fail) => { const node = document.createElement("script"); node.src = src; node.onload = done; node.onerror = fail; document.head.append(node); });

  // ---------- what waits between pages: on this device only ----------
  const store = (mode, work) => new Promise((done, fail) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("kept"); open.onerror = () => fail(open.error);
    open.onsuccess = () => { const db = open.result, tx = db.transaction("kept", mode), ask = work(tx.objectStore("kept")); tx.oncomplete = () => { db.close(); done(ask.result); }; tx.onerror = tx.onabort = () => { db.close(); fail(tx.error); }; };
  });
  // Whose it is goes with it: another account on this device never gets it.
  const member = async () => { try { const answer = await fetch(`${API}/auth/session`, { credentials: "include", cache: "no-store" }); return answer.ok ? (await answer.json()).user?.sub || "" : ""; } catch { return ""; } };
  const keep = value => store("readwrite", box => box.put(value, "sort"));
  const forget = () => store("readwrite", box => box.delete("sort")).catch(() => {});
  async function kept() {
    const value = await store("readonly", box => box.get("sort")).catch(() => null); if (!value) return null;
    if (Date.now() - value.at > DAY || value.member !== await member()) { await forget(); return null; }
    return value;
  }

  // ---------- his panel ----------
  let sheet = null, urls = [];
  const drop = () => { urls.forEach(url => URL.revokeObjectURL(url)); urls = []; };
  const picture = blob => { const img = el("img", "sigmund-sort-pic"), url = URL.createObjectURL(blob); urls.push(url); img.src = url; img.alt = ""; return img; };
  function screen(line, ...nodes) {
    drop();
    if (!sheet?.open) { sheet = builds().sheet("epk-ai-sheet sigmund-sort"); sheet.showModal(); }
    sheet.replaceChildren(...nodes); driver().say(line);
  }
  window.addEventListener("danzstak:sigmund-closed", drop);
  const say = line => driver().say(line);

  async function open(files = [], { actName = "" } = {}) {
    if (!driver() || !builds()) return false;
    if (files.length) { await read(files, actName); return true; }
    const input = el("input"), choose = button(w().choose, "primary"), waiting = await kept();
    input.type = "file"; input.multiple = true; input.hidden = true; input.setAttribute("data-no-scale", ""); input.className = "sigmund-sort-files";
    choose.addEventListener("click", () => input.click()); input.addEventListener("change", () => { if (input.files.length) void read([...input.files], actName); });
    const again = waiting && button(w().resume); again?.addEventListener("click", () => next(waiting));
    screen(w().pick, ...[again, choose, input, el("p", "epk-ai-note", w().never)].filter(Boolean));
    return true;
  }
  async function read(files, actName) {
    screen(w().pick);
    let got = null, last = "";
    try {
      if (!core()) await script("assets/sigmund-sort-core.js?v=1");
      if (!window.danzstakEpkFacebook?.readForSort) await script("assets/epk-facebook.js?v=28");
      got = await window.danzstakEpkFacebook.readForSort(files, line => { last = line; if (sheet?.open) say(line); }, { actName });
    } catch { last = ""; }
    if (!sheet?.open) return; // closed while he was reading
    if (!got) { const again = button(w().choose, "primary"); again.addEventListener("click", () => open()); screen(last || w().gone, again); return; }
    list(got, core().sort(got.scanned, { kit: got.kit, picks: got.picks }), files);
  }

  // ---------- the one list ----------
  function list(got, items, files) {
    const C = core(), box = el("div", "sigmund-sort-list"), status = el("p", "epk-ai-status", got.problem || ""), go = button(w().go, "primary"), open = new Set(["profile"]), shown = {};
    status.setAttribute("role", "status");
    const mine = el("label", "sigmund-sort-mine"), tick = el("input"); tick.type = "checkbox"; mine.append(tick, el("span", "", w().mine));
    const files_ = () => items.filter(item => item.to !== "left" && (item.path && item.kind !== "post" || item.photos?.length));
    const name = item => item.title || w()[{ portrait: "photo", cover: "photo", photo: "photo", video: "video", post: "post" }[item.kind]] || item.kind;
    // Where the finger was stays where it was: only the groups redraw.
    function paint(focusId) {
      drop(); const counts = C.counts(items); box.replaceChildren();
      for (const place of C.PLACES) {
        const group = el("details", "sigmund-sort-group"), head = el("summary"), inside = items.filter(item => item.to === place), max = shown[place] || SHOWN;
        group.dataset.place = place; group.open = open.has(place); head.append(el("strong", "", w()[place]), el("span", "sigmund-sort-count", String(counts[place]))); group.append(head);
        group.addEventListener("toggle", () => { if (group.open) open.add(place); else open.delete(place); });
        const rows = el("ul");
        for (const item of inside.slice(0, max)) {
          const row = el("li"), text = el("p", "", name(item)), moves = el("div", "sigmund-sort-moves"), blob = got.blobs.get(item.path || item.photos?.[0]);
          row.dataset.item = item.id; if (blob) row.append(picture(blob)); row.append(text, moves);
          for (const to of C.may(item).filter(to => to !== place)) {
            const only = C.may(item).length === 2, move = button(to === "left" ? w().leave : only ? w().back : w().to.replace("{place}", w()[to]));
            move.dataset.to = to; move.setAttribute("aria-label", `${move.textContent}: ${name(item)}`);
            move.addEventListener("click", () => { const near = row.nextElementSibling?.dataset.item || row.previousElementSibling?.dataset.item; if (C.move(items, item.id, to)) { status.textContent = `${name(item)} → ${w()[to]}`; paint(near || place); } });
            moves.append(move);
          }
          rows.append(row);
        }
        group.append(rows);
        if (inside.length > max) { const more = button(w().more.replace("{n}", Math.min(SHOWN * 5, inside.length - max))); more.addEventListener("click", () => { shown[place] = max + SHOWN * 5; paint(place); }); group.append(more); }
        box.append(group);
      }
      mine.hidden = !files_().length;
      if (focusId) (box.querySelector(`[data-item="${focusId}"] button`) || box.querySelector(`[data-place="${focusId}"] summary`))?.focus({ preventScroll: true });
    }
    go.addEventListener("click", async () => {
      if (!items.some(item => item.to !== "left")) { status.textContent = w().nothing; return; }
      if (files_().length && !tick.checked) { status.textContent = w().needMine; tick.focus(); return; }
      go.disabled = true; status.textContent = w().busy;
      try {
        const plans = C.plans(items), videos = plans.media.epk.filter(file => file.kind === "video"), clips = videos.length ? await got.takeVideos(videos) : new Map();
        const withBlob = place => plans.media[place].map(file => ({ ...file, blob: got.blobs.get(file.path) || clips.get(file.path) })).filter(file => file.blob);
        const value = { at: Date.now(), member: await member(), plans: { profile: plans.profile, epk: plans.epk }, media: { profile: withBlob("profile"), epk: withBlob("epk") }, shop: plans.shop.map(item => ({ ...item, blob: got.blobs.get(item.photos?.[0]) || null })) };
        value.steps = ["profile", "epk", "shop"].filter(step => step === "shop" ? value.shop.length : value.plans[step].length || value.media[step].length);
        value.steps.sort((a, b) => Number(b === here()) - Number(a === here())); // the page they're on first, so nothing unsaved is left behind
        if (value.steps.length) await keep(value);
        const posts = items.filter(item => item.kind === "post" && item.to === "mix");
        if (posts.length) await oldPosts(files, posts, go);
        await next(value);
      } catch { go.disabled = false; status.textContent = w().noRoom; }
    });
    paint(); screen(w().where, box, mine, status, go);
  }
  // Their old posts go through Pivot's own import: Just me, original dates, the member's own tick and tap.
  async function oldPosts(files, posts, from) {
    if (!window.openDanzStakFacebookImport) {
      const css = el("link"); css.rel = "stylesheet"; css.href = "assets/facebook-import.css?v=4"; document.head.append(css);
      await script("assets/facebook-import.js?v=348");
    }
    say(w().mixNow);
    const wanted = new Set(posts.map(post => `${post.date}|${squash(post.value)}`));
    await new Promise(done => window.openDanzStakFacebookImport(from, { files, done, pick: item => wanted.has(`${item.originalCreatedAt.slice(0, 10)}|${squash(item.content)}`) }));
  }
  const squash = value => String(value || "").replace(/^(Imported photo|Imported video|Shared source|Shared image)$/, "").replace(/@\[\d+:\d+:([^\]]+)\]/g, "$1").replace(/\s+/g, " ").trim().slice(0, 200);

  // ---------- page by page ----------
  const here = () => { const page = location.pathname.split("/").pop().replace(/\.html$/, ""); return page === "profile" && !/[?&](id|member|user|u)=/.test(location.search) ? "profile" : page === "epk" ? "epk" : page === "store" && /[?&]manage=1/.test(location.search) ? "shop" : ""; };
  async function next(value) {
    const step = value.steps[0];
    if (!step) { await forget(); const done = button(w().finish, "primary"); done.addEventListener("click", () => driver().close()); screen(w().all, done); return; }
    if (here() !== step) { location.assign(`/${PAGES[step]}`); return; }
    await ({ profile: profileStep, epk: epkStep, shop: shopStep })[step](value);
  }
  const finished = async value => { value.steps.shift(); if (value.steps.length) await keep(value); await next(value); };
  function onward(value, saved) {
    const after = value.steps[1], go = button(after === "profile" ? w().nextProfile : after === "epk" ? w().nextEpk : after === "shop" ? w().nextShop : w().finish, "primary"); let asked = false;
    go.classList.add("sigmund-sort-next");
    go.addEventListener("click", () => { if (!saved() && !asked) { asked = true; say(w().unsaved); return; } void finished(value); });
    return go;
  }
  const watch = (name, event) => { let saved = false; window.addEventListener(event, () => { saved = true; }); return () => saved; };

  async function profileStep(value) {
    screen(w().profileNow); await window.danzstakProfileAi?.edit?.();
    const saved = watch("save", "danzstak:profile-saved"); sheet.close();
    const plan = [...value.plans.profile, { do: "say", text: w().profileDone }];
    const result = await builds().work(plan); if (!result || result.stopped) { if (!result) screen(w().profileDone, onward(value, () => true)); return; }
    const nodes = [];
    for (const file of value.media.profile.filter(file => file.kind !== "photo")) {
      const cover = file.kind === "cover", row = el("div", "sigmund-sort-use"), use = button(cover ? w().cover : w().portrait);
      use.addEventListener("click", async () => {
        use.disabled = true;
        try { const done = await window.danzstakPlaceProfileMedia(file.blob, cover ? "cover" : "avatar"); if (done) { use.textContent = w().used; return; } } catch { say(w().failed); }
        use.disabled = false;
      });
      row.append(picture(file.blob), use); nodes.push(row);
    }
    screen(w().profileDone, ...nodes, onward(value, () => saved() || result.filled === 0));
  }
  async function epkStep(value) {
    screen(w().epkNow);
    if (!window.danzstakEpkBuilderLoaded) await new Promise(done => { window.addEventListener("danzstak:epk-builder-loaded", done, { once: true }); setTimeout(done, 15000); });
    const saved = watch("save", "danzstak:epk-saved"); sheet.close();
    const result = await builds().work([...value.plans.epk, { do: "say", text: value.media.epk.length ? w().photos : w().epkDone }]);
    if (!result || result.stopped) { if (!result) screen(w().epkDone, onward(value, () => true)); return; }
    let n = 0;
    for (const file of value.media.epk) {
      const type = file.blob.type, ending = { "image/png": "png", "image/webp": "webp", "video/mp4": "mp4", "video/webm": "webm" }[type] || "jpg";
      try { if (await window.danzstakEpkBuilder?.addPicture(new File([file.blob], `facebook-${file.date || "file"}-${++n}.${ending}`, { type }), file.kind === "video" ? "live-video" : "press-photo", file.title || "")) file.added = true; } catch { /* the rest still go in */ }
    }
    const missed = value.media.epk.filter(file => !file.added).length;
    value.media.epk = value.media.epk.filter(file => !file.added); await keep(value);
    screen(w().epkDone, ...(missed ? [el("p", "epk-ai-note", w().failed)] : []), onward(value, saved));
  }
  async function shopStep(value) {
    const rows = el("ul", "sigmund-sort-shop"), status = el("p", "epk-ai-status"), add = button(w().add, "primary"); status.setAttribute("role", "status");
    const cents = text => { const found = String(text).trim().replace(",", ".").match(/^(\d{1,7})(?:\.(\d{1,2}))?$/); return found ? Number(found[1]) * 100 + Number((found[2] || "").padEnd(2, "0")) : 0; };
    let made = 0;
    const paint = () => {
      drop(); rows.replaceChildren();
      for (const item of value.shop) {
        const row = el("li"), price = el("input"), out = button(w().leave), label = el("label", "", w().price);
        price.inputMode = "decimal"; price.value = item.price; price.addEventListener("input", () => { item.price = price.value; });
        out.setAttribute("aria-label", `${w().leave}: ${item.title}`); out.addEventListener("click", async () => { value.shop = value.shop.filter(other => other !== item); await keep(value); paint(); });
        label.append(price); if (item.blob) row.append(picture(item.blob)); row.append(el("p", "", item.title), label, out); rows.append(row);
      }
    };
    add.addEventListener("click", async () => {
      if (value.shop.some(item => cents(item.price) < 50)) { status.textContent = w().badPrice; return; }
      add.disabled = true;
      while (value.shop.length) {
        const item = value.shop[0], payload = { title: item.title, description: item.description, imageUrl: "", priceCents: cents(item.price), shippingCents: 0, inventory: 1, status: "draft", productType: "physical" };
        try {
          if (item.blob && !item.key) { item.key = await window.danzstakShopPhoto(new File([item.blob], "item.jpg", { type: item.blob.type }), "product"); await keep(value); }
          if (item.key) payload.imageKey = item.key;
          const answer = await fetch(`${API}/marketplace/products`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
          if (!answer.ok) { status.textContent = answer.status === 409 ? w().nameShop : w().failed; add.disabled = false; paint(); return; }
        } catch { status.textContent = w().failed; add.disabled = false; paint(); return; }
        made += 1; value.shop.shift(); await keep(value);
      }
      value.steps = []; await forget(); window.dispatchEvent(new CustomEvent("danzstak:shop-changed"));
      const done = button(w().finish, "primary"); done.addEventListener("click", () => driver().close());
      screen(w().added.replace("{n}", made), el("p", "epk-ai-note", w().all), done);
    });
    const drop_ = button(w().forget, "text"); drop_.addEventListener("click", async () => { await forget(); driver().close(); });
    paint(); screen(w().shopNow, rows, status, add, drop_);
  }

  // ---------- start ----------
  // On when the owner's switch is on (the flag every AI route already sends) and he can work here.
  let flag = null;
  const ready = () => flag ||= fetch(`${API}/epk/ai`, { credentials: "include", cache: "no-store" }).then(answer => answer.ok ? answer.json() : {}).then(state => Boolean(builds()?.can(state)) && Boolean(window.indexedDB), () => false);
  async function begin() {
    const asked = new URLSearchParams(location.search).get("sigmund");
    if (!["sort", "sorted"].includes(asked)) return;
    try { const url = new URL(location.href); url.searchParams.delete("sigmund"); history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch { /* the address keeps it */ }
    if (!await ready()) { if (asked === "sort") window.openDanzStakFacebookImport?.(document.body); return; } // switched off: Pivot's own import
    const waiting = asked === "sorted" && await kept();
    if (waiting) await next(waiting); else await open();
  }
  window.danzstakSigmundSorter = { open, ready, word: key => w()[key] };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { void begin(); }, { once: true }); else void begin();
})();
