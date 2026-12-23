"use strict";
// "Clean up my profile", typed to Sigmund (owner 23 Dec 2026: "i should be abe to open sigmund and type clean up my profile and
// then it opens my profile and give suggests"). On the member's own profile his panel shows what the profile misses, the exact
// copies ("One tap first": one tap clears them) and the other posts he'd let go, each with Keep, Just me or Delete. Nothing
// goes to an AI and nothing is deleted before the member's tap. The rules are in assets/sigmund-cleanup-core.js.
(() => {
  if (window.danzstakSigmundCleaner) return;
  const API = "https://api.danzstak.com", SHOWN = 30, EN = {
    looking: "Looking at your profile and your posts…", failed: "I couldn't read your posts just now. Try again in a minute.", again: "Try again", tidy: "Your profile looks good. I'd leave it as it is.", found: "Here's what I'd do. You decide.",
    missing: "Your profile still needs", photo: "a profile picture", cover: "a cover", bio: "a bio", bioName: "a bio that isn't just your name", town: "your home town", link: "a link", drive: "You drive", mine: "I'll do it myself",
    copies: "Posted twice: {n}", copiesNote: "Same words, same picture, same date. One of each stays. This can't be undone.", clear: "Delete {n} copies", clearOne: "Delete 1 copy",
    letGo: "Posts I'd let go: {n}", keep: "Keep", private: "Just me", delete: "Delete", choose: "What to do with", apply: "Do it", sure: "Delete {d}, make {p} Just me. Deleted posts are gone everywhere on DanzStak. Tap again to do it.", surePrivate: "Make {p} Just me. Tap again to do it.", kept: "Kept. I won't bring them up again.",
    rPrivate: "Private life, and others can see it", rEmpty: "A photo or video that never came over", rLink: "A link with no words", rOld: "An old show", working: "Working… {n} of {t}", some: "{n} didn't go through. Try those again.", done: "Done. Your profile is cleaned up.", close: "I'm done", more: "Show {n} more", nothing: "Post"
  };
  const WORDS = {
    it: { looking: "Guardo il tuo profilo e i tuoi post…", failed: "Ora non riesco a leggere i tuoi post. Riprova tra un minuto.", again: "Riprova", tidy: "Il tuo profilo va bene così. Io non toccherei nulla.", found: "Ecco cosa farei. Decidi tu.", missing: "Al tuo profilo manca ancora", photo: "una foto profilo", cover: "una copertina", bio: "una bio", bioName: "una bio che non sia solo il tuo nome", town: "la tua città", link: "un link", drive: "Guida tu", mine: "Faccio io",
      copies: "Pubblicati due volte: {n}", copiesNote: "Stesse parole, stessa immagine, stessa data. Uno di ognuno resta. Non si può annullare.", clear: "Elimina {n} copie", clearOne: "Elimina 1 copia", letGo: "Post che toglierei: {n}", keep: "Tieni", private: "Solo io", delete: "Elimina", choose: "Cosa fare con", apply: "Fallo", sure: "Elimino {d}, rendo {p} visibili solo a te. I post eliminati spariscono ovunque su DanzStak. Tocca di nuovo per confermare.", surePrivate: "Rendo {p} visibili solo a te. Tocca di nuovo per confermare.", kept: "Tenuti. Non te li riproporrò.",
      rPrivate: "Vita privata, e altri possono vederlo", rEmpty: "Una foto o un video mai arrivati", rLink: "Un link senza parole", rOld: "Un vecchio concerto", working: "Al lavoro… {n} di {t}", some: "{n} non sono andati a buon fine. Riprova con quelli.", done: "Fatto. Il tuo profilo è in ordine.", close: "Ho finito", more: "Mostra altri {n}", nothing: "Post" },
    fr: { looking: "Je regarde ton profil et tes posts…", failed: "Je n'arrive pas à lire tes posts pour l'instant. Réessaie dans une minute.", again: "Réessayer", tidy: "Ton profil est bien comme ça. Je n'y toucherais pas.", found: "Voici ce que je ferais. À toi de décider.", missing: "Il manque encore à ton profil", photo: "une photo de profil", cover: "une couverture", bio: "une bio", bioName: "une bio qui ne soit pas juste ton nom", town: "ta ville", link: "un lien", drive: "Tu conduis", mine: "Je le fais moi-même",
      copies: "Publiés deux fois : {n}", copiesNote: "Mêmes mots, même image, même date. Un de chaque reste. C'est définitif.", clear: "Supprimer {n} copies", clearOne: "Supprimer 1 copie", letGo: "Posts que j'enlèverais : {n}", keep: "Garder", private: "Moi seul", delete: "Supprimer", choose: "Que faire de", apply: "Vas-y", sure: "Je supprime {d} et je rends {p} visibles par toi seul. Les posts supprimés disparaissent partout sur DanzStak. Touche encore pour confirmer.", surePrivate: "Je rends {p} visibles par toi seul. Touche encore pour confirmer.", kept: "Gardés. Je ne t'en reparlerai plus.",
      rPrivate: "Vie privée, et d'autres peuvent le voir", rEmpty: "Une photo ou une vidéo jamais arrivée", rLink: "Un lien sans un mot", rOld: "Un ancien concert", working: "En cours… {n} sur {t}", some: "{n} n'ont pas marché. Réessaie ceux-là.", done: "C'est fait. Ton profil est propre.", close: "J'ai fini", more: "Afficher {n} de plus", nothing: "Post" },
    es: { looking: "Miro tu perfil y tus publicaciones…", failed: "Ahora no puedo leer tus publicaciones. Prueba en un minuto.", again: "Reintentar", tidy: "Tu perfil está bien así. Yo no tocaría nada.", found: "Esto es lo que haría. Tú decides.", missing: "A tu perfil todavía le falta", photo: "una foto de perfil", cover: "una portada", bio: "una bio", bioName: "una bio que no sea solo tu nombre", town: "tu ciudad", link: "un enlace", drive: "Conduce tú", mine: "Lo hago yo",
      copies: "Publicadas dos veces: {n}", copiesNote: "Mismas palabras, misma imagen, misma fecha. Una de cada se queda. No se puede deshacer.", clear: "Eliminar {n} copias", clearOne: "Eliminar 1 copia", letGo: "Publicaciones que quitaría: {n}", keep: "Conservar", private: "Solo yo", delete: "Eliminar", choose: "Qué hacer con", apply: "Hazlo", sure: "Elimino {d} y dejo {p} solo para ti. Lo eliminado desaparece de todo DanzStak. Toca otra vez para confirmar.", surePrivate: "Dejo {p} solo para ti. Toca otra vez para confirmar.", kept: "Conservadas. No te las volveré a proponer.",
      rPrivate: "Vida privada, y otros pueden verla", rEmpty: "Una foto o un vídeo que nunca llegó", rLink: "Un enlace sin palabras", rOld: "Un concierto antiguo", working: "Trabajando… {n} de {t}", some: "{n} no salieron bien. Reintenta con esas.", done: "Listo. Tu perfil está en orden.", close: "He terminado", more: "Mostrar {n} más", nothing: "Publicación" }
  };
  const lang = () => String(document.documentElement.lang || "").slice(0, 2).toLowerCase(), w = () => WORDS[lang()] || EN;
  const put = (text, values) => text.replace(/\{(\w)\}/g, (all, key) => values[key] ?? all);
  const el = (tag, className = "", value = "") => { const node = document.createElement(tag); if (className) node.className = className; if (value) node.textContent = value; return node; };
  const button = (label, kind = "tonal") => { const node = el("button", `ds-btn-${kind}`, label); node.type = "button"; return node; };
  const core = () => window.danzstakSigmundCleanup, builds = () => window.danzstakSigmundBuilds, driver = () => window.danzstakSigmundDriver;
  const api = (path, options = {}) => fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "content-type": "application/json" } } : {}) });
  const read = async path => { const answer = await api(path); if (!answer.ok) throw new Error("read"); return answer.json(); };
  // The first few at a time, so a long list never floods the phone or the server.
  async function each(items, work, wide = 4) { let at = 0; await Promise.all(Array.from({ length: Math.min(wide, items.length) }, async () => { while (at < items.length) await work(items[at++]); })); }

  const keptKey = member => `danzstak_sigmund_kept:${member}`;
  const keptIds = member => { try { return new Set(JSON.parse(localStorage.getItem(keptKey(member)) || "[]")); } catch { return new Set(); } };
  const keepIds = (member, ids) => { try { localStorage.setItem(keptKey(member), JSON.stringify([...keptIds(member), ...ids].slice(-500))); } catch { /* asked again next time */ } };

  let sheet = null;
  function screen(line, ...nodes) {
    if (!sheet?.open) { sheet = builds().sheet("epk-ai-sheet sigmund-sort sigmund-cleanup"); sheet.showModal(); }
    sheet.replaceChildren(...nodes); driver().say(line);
  }
  const say = line => driver().say(line);

  // The copies: only posts that could be, their pictures compared byte for byte, and what people answered counted. A picture or
  // a count that can't be read leaves the post alone.
  async function findCopies(posts) {
    const maybe = core().alike(posts).flat().slice(0, 200), prints = new Map(), liked = new Map();
    await each(maybe, async post => {
      try {
        const print = [];
        for (const url of core().pictures(post)) {
          const answer = await fetch(url, { credentials: "omit" }); if (!answer.ok) throw new Error("picture");
          print.push([...new Uint8Array(await crypto.subtle.digest("SHA-256", await answer.arrayBuffer()))].join("."));
        }
        if (print.length) prints.set(post.postId, print.join("|"));
      } catch { return; }
      try { const found = await read(`/engagement?postId=${encodeURIComponent(post.postId)}`); liked.set(post.postId, (found.comments?.length || 0) + Object.values(found.reactionCounts || {}).reduce((sum, n) => sum + n, 0) + (post.shareCount || 0)); } catch { liked.set(post.postId, 1); }
    });
    return core().copies(posts, { prints, liked });
  }
  const remove = async post => { const answer = await api(`/secure-posts/${encodeURIComponent(post.postId)}`, { method: "DELETE", body: JSON.stringify({ mode: "delete_everywhere" }) }); if (!answer.ok && answer.status !== 404) throw new Error("delete"); document.querySelector(`[data-post-id="${CSS.escape(post.postId)}"]`)?.remove(); };
  const hide = async post => { const answer = await api(`/secure-posts/${encodeURIComponent(post.postId)}`, { method: "PATCH", body: JSON.stringify({ audience: "private" }) }); if (!answer.ok) throw new Error("audience"); };
  const picture = post => { const url = post.posterUrl || (post.mediaType === "image" ? post.mediaUrl : ""); if (!url) return ""; const img = el("img", "sigmund-sort-pic"); img.src = url; img.alt = ""; img.loading = "lazy"; img.onerror = () => img.remove(); return img; };
  const when = post => new Date(post.createdAt).toLocaleDateString(lang() || undefined, { year: "numeric", month: "short", day: "numeric" });
  const words = post => String(post.content || "").replace(/\s+/g, " ").trim().slice(0, 120) || w().nothing;
  function row(post, note, ...more) { const item = el("li"), text = el("p"); item.dataset.post = post.postId; text.append(el("span", "sigmund-cleanup-words", words(post)), el("small", "", [when(post), note].filter(Boolean).join(" · "))); item.append(...[picture(post), text, ...more].filter(Boolean)); return item; }

  async function open() {
    if (!driver() || !builds() || !core()) return false;
    screen(w().looking);
    let profile, posts;
    try { [profile, posts] = await Promise.all([read("/profiles").then(data => data.profile || data), read("/secure-posts").then(data => data.posts || [])]); }
    catch { const again = button(w().again, "primary"); again.addEventListener("click", () => { void open(); }); if (sheet.open) screen(w().failed, again); return true; }
    const copies = await findCopies(posts), skip = new Set(copies.map(item => item.post.postId));
    if (!sheet.open || !sheet.isConnected) return true; // closed while he was looking
    suggest(profile, copies, core().letGo(posts, { kept: keptIds(profile.memberId), skip }));
    return true;
  }

  function suggest(profile, copies, letGo) {
    const parts = [], needs = core().missing(profile), finish = button(w().close, "text"); finish.classList.add("sigmund-cleanup-close"); finish.addEventListener("click", () => driver().close());
    const line = () => { const node = el("p", "epk-ai-status"); node.setAttribute("role", "status"); return node; };
    const over = part => { part.remove(); if (!sheet.querySelector(".sigmund-cleanup-part")) screen(w().done, finish); };
    const part = (name, title) => { const box = el("section", "sigmund-cleanup-part"); box.dataset.part = name; box.append(el("h3", "", title)); parts.push(box); return box; };
    if (needs.length) {
      const box = part("missing", w().missing), list = el("ul", "sigmund-cleanup-needs"), go = button(w().drive, "primary"), self = button(w().mine), acts = el("div", "sigmund-sort-moves");
      for (const need of needs) list.append(el("li", "", w()[need]));
      go.addEventListener("click", () => { sheet.close(); if (!builds().drive("profile")) location.assign("/profile.html?sigmund=drive"); });
      self.addEventListener("click", () => { driver().close(); void window.danzstakProfileAi?.edit?.(); });
      acts.append(go, self); box.append(list, acts);
    }
    if (copies.length) {
      const box = part("copies", put(w().copies, { n: copies.length })), list = el("ul"), status = line(), clear = button(copies.length === 1 ? w().clearOne : put(w().clear, { n: copies.length }), "primary");
      list.append(...copies.slice(0, SHOWN).map(item => row(item.post)));
      clear.classList.add("sigmund-cleanup-delete"); clear.dataset.iconLayout = "label";
      clear.addEventListener("click", async () => {
        clear.disabled = true; const missed = await run(copies.map(item => [item.post, remove]), status);
        if (missed.length) { copies = copies.filter(item => missed.includes(item.post)); list.replaceChildren(...copies.slice(0, SHOWN).map(item => row(item.post))); clear.textContent = copies.length === 1 ? w().clearOne : put(w().clear, { n: copies.length }); clear.disabled = false; return; }
        over(box);
      });
      box.append(el("p", "epk-ai-note", w().copiesNote), list, ...(copies.length > SHOWN ? [el("p", "epk-ai-note", `+${copies.length - SHOWN}`)] : []), status, clear);
    }
    if (letGo.length) {
      const box = part("letgo", put(w().letGo, { n: letGo.length })), list = el("ul"), go = button(w().apply, "primary"), status = line(), reasons = { private: w().rPrivate, empty: w().rEmpty, link: w().rLink, oldShow: w().rOld };
      let shown = 0, sure = false; const unsure = () => { sure = false; };
      const show = () => {
        for (const item of letGo.slice(shown, shown + SHOWN)) {
          const acts = el("div", "sigmund-sort-moves"); acts.setAttribute("role", "group"); acts.setAttribute("aria-label", `${w().choose}: ${words(item.post)}`);
          for (const act of ["keep", "private", "delete"]) {
            const pick = button(w()[act]); pick.dataset.act = act; pick.dataset.iconLayout = "label"; pick.setAttribute("aria-pressed", String(item.act === act));
            pick.addEventListener("click", () => { item.act = act; unsure(); status.textContent = ""; for (const other of acts.children) other.setAttribute("aria-pressed", String(other === pick)); });
            acts.append(pick);
          }
          list.append(row(item.post, reasons[item.reason], acts));
        }
        shown += SHOWN;
      };
      show();
      const more = button(put(w().more, { n: Math.max(0, letGo.length - SHOWN) })); more.hidden = letGo.length <= SHOWN;
      more.addEventListener("click", () => { while (shown < letGo.length) show(); more.hidden = true; });
      go.addEventListener("click", async () => {
        // Only what the member has seen in the list is ever done.
        const seen = letGo.slice(0, shown), gone = seen.filter(item => item.act === "delete"), quiet = seen.filter(item => item.act === "private"), kept = seen.filter(item => item.act === "keep");
        if ((gone.length || quiet.length) && !sure) { sure = true; status.textContent = put(gone.length ? w().sure : w().surePrivate, { d: gone.length, p: quiet.length }); go.scrollIntoView({ block: "center" }); return; }
        go.disabled = true; keepIds(profile.memberId, kept.map(item => item.post.postId));
        const missed = await run([...gone.map(item => [item.post, remove]), ...quiet.map(item => [item.post, hide])], status);
        letGo = letGo.filter(item => missed.includes(item.post) || !seen.includes(item)); go.disabled = false; sure = false;
        if (!letGo.length) { over(box); if (!gone.length && !quiet.length) say(w().kept); return; }
        list.replaceChildren(); shown = 0; show(); more.hidden = letGo.length <= SHOWN; box.querySelector("h3").textContent = put(w().letGo, { n: letGo.length });
      });
      box.append(list, more, status, go);
    }
    if (!parts.length) { screen(w().tidy, finish); return; }
    screen(w().found, ...parts, finish);
  }
  // Returns the posts that didn't go through.
  async function run(jobs, status) {
    const missed = []; let n = 0; status.textContent = "";
    await each(jobs, async ([post, work]) => { try { await work(post); } catch { missed.push(post); } n += 1; status.textContent = put(w().working, { n, t: jobs.length }); }, 3);
    status.textContent = missed.length ? put(w().some, { n: missed.length }) : "";
    return missed;
  }

  function begin() {
    const url = new URL(location.href); if (url.searchParams.get("sigmund") !== "cleanup") return;
    url.searchParams.delete("sigmund"); try { history.replaceState(history.state, "", url.pathname + url.search + url.hash); } catch { /* the address keeps it */ }
    void open();
  }
  window.danzstakSigmundCleaner = { open };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", begin, { once: true }); else begin();
})();
