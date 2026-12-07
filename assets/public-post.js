"use strict";
// GROWTH part 1 (owner 2026-12-06): a shared post (danzstak.com/p/<id>) opened by someone who isn't signed in. A member
// goes straight to the post in Mix; anyone else sees a Public post (author, words, photo or a video's frame) with the
// Join bar. Friends-only, Just me, Tribe, removed or unknown posts show one line and the Join bar, never a sign-in wall.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { signin: "Accedi", loading: "Apro il post…", watch: "Unisciti a DanzStak per guardare questo video", missing: "Questo post non è pubblico. Unisciti a DanzStak per vedere i post dei tuoi amici.", error: "Non riesco ad aprire il post ora. Riprova tra un minuto.", byline: "Un post di {name} su DanzStak", anon: "Un post su DanzStak" },
    fr: { signin: "Se connecter", loading: "Ouverture du post…", watch: "Rejoins DanzStak pour voir cette vidéo", missing: "Ce post n'est pas public. Rejoins DanzStak pour voir les posts de tes amis.", error: "Impossible d'ouvrir le post pour le moment. Réessaie dans une minute.", byline: "Un post de {name} sur DanzStak", anon: "Un post sur DanzStak" },
    es: { signin: "Iniciar sesión", loading: "Abriendo la publicación…", watch: "Únete a DanzStak para ver este vídeo", missing: "Esta publicación no es pública. Únete a DanzStak para ver las publicaciones de tus amigos.", error: "No se puede abrir la publicación ahora. Inténtalo en un minuto.", byline: "Una publicación de {name} en DanzStak", anon: "Una publicación en DanzStak" }
  };
  const EN = { missing: "This post isn't public. Join DanzStak to see your friends' posts.", error: "Couldn't open the post right now. Try again in a minute.", byline: "A post by {name} on DanzStak", anon: "A post on DanzStak" };
  let language = "en";
  for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = { ...EN, ...(WORDS[language] || {}) };
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
  }
  const $ = id => document.getElementById(id);
  const id = new URLSearchParams(location.search).get("id") || "";
  const valid = /^[a-f0-9-]{36}$/.test(id);
  const status = text => { $("ppStatus").textContent = text; $("ppStatus").hidden = false; };
  const join = () => window.danzstakJoinBar?.show();

  async function load() {
    if (!valid) { status(words.missing); return join(); }
    // A member sees the post where it lives, with its comments and reactions.
    if (await window.danzstakJoinBar?.member().catch(() => false)) { location.replace(`/feed.html#post-${id}`); return; }
    join();
    let response;
    try { response = await fetch(`${API}/share/post/${id}/data`, { cache: "no-store" }); }
    catch { return status(words.error); }
    if (response.status === 404) return status(words.missing);
    const post = response.ok ? (await response.json().catch(() => ({}))).post : null;
    if (!post) return status(words.error);
    $("ppStatus").hidden = true;
    const name = String(post.authorName || "");
    $("ppName").textContent = name || "DanzStak";
    $("ppAvatar").textContent = (name.trim()[0] || "D").toUpperCase();
    $("ppText").textContent = String(post.text || "");
    $("ppText").hidden = !post.text;
    document.title = name ? words.byline.replace("{name}", name) : words.anon;
    if (post.photo && /^https:\/\/danzstak\.com\/p\/[a-f0-9-]{36}\/card\.jpg(\?v=\d+)?$/.test(post.photo)) {
      $("ppPhoto").src = post.photo;
      $("ppPhoto").alt = document.title;
      $("ppMedia").hidden = false;
    }
    if (post.video) { $("ppPlay").hidden = false; $("ppPlay").href = document.querySelector(".ds-join-go")?.getAttribute("href") || "/?src=share"; if (!post.photo) $("ppMedia").hidden = false; }
    $("ppCard").hidden = false;
  }
  load();
})();
