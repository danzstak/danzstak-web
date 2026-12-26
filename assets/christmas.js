"use strict";
// The public Christmas card (owner 2026-12-06). Reads in the visitor's language (it/fr/es) and says when places
// are still open, with no count (owner 2026-12-15: "no numbers in print"; nothing when it can't be read or doors are full).
(() => {
  const WORDS = {
    it: { kicker: "✦ All access · Feste 2026 ✦", title: "Buon Natale", sub: "e un felice, rumoroso anno nuovo", p1: "Agli artisti, ai tecnici, ai negozi di dischi, ai promoter e a chiunque si presenti ancora per la musica dal vivo:", p2: "Grazie per un altro anno passato a tenere viva la scena. Stiamo costruendo DanzStak per voi: un club digitale dove gli artisti creano un EPK, vengono ingaggiati e restano padroni di ciò che pubblicano.", doors: "DanzStak apre ora le porte ai primi iscritti.", p3: "Pace, sale piene di musica e brava gente. Ci vediamo in pista nel 2027.", go: "Prenota il tuo posto su DanzStak", sign: "— La crew di DanzStak", left: "I membri fondatori ricevono gratis un AI EPK e un profilo AI. Iscriviti gratis." },
    fr: { kicker: "✦ All access · Fêtes 2026 ✦", title: "Joyeux Noël", sub: "et une bonne année, bien bruyante", p1: "Aux artistes, aux techniciens, aux disquaires, aux organisateurs et à tous ceux qui viennent encore écouter la musique en live :", p2: "Merci pour une nouvelle année à faire vivre la scène. Nous construisons DanzStak pour vous : un club numérique où les artistes créent un EPK, se font programmer et restent propriétaires de ce qu'ils publient.", doors: "DanzStak ouvre maintenant ses portes à ses premiers membres.", p3: "Paix, salles qui vibrent et belles personnes. Rendez-vous sur la piste en 2027.", go: "Réserve ta place sur DanzStak", sign: "— L'équipe DanzStak", left: "Les membres fondateurs reçoivent un EPK IA et un profil IA gratuits. Inscription gratuite." },
    es: { kicker: "✦ All access · Fiestas 2026 ✦", title: "Feliz Navidad", sub: "y un feliz y ruidoso Año Nuevo", p1: "A los artistas, los técnicos, las tiendas de discos, los promotores y a todos los que siguen yendo a ver música en directo:", p2: "Gracias por otro año manteniendo viva la escena. Construimos DanzStak para vosotros: un club digital donde los artistas crean un EPK, consiguen bolos y son dueños de lo que publican.", doors: "DanzStak abre ahora sus puertas a sus primeros miembros.", p3: "Paz, salas a tope y buena gente. Nos vemos en la pista en 2027.", go: "Reserva tu sitio en DanzStak", sign: "— El equipo de DanzStak", left: "Los miembros fundadores reciben gratis un EPK con IA y un perfil con IA. Regístrate gratis." }
  };
  const EN = { left: "Founding members get a free AI EPK and AI profile. Sign up free." };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = { ...EN, ...(WORDS[language] || {}) };
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
    document.title = `${words.title} · DanzStak`;
  }
  // Where the visitor came from (e.g. ?from=tiktok in a TikTok bio) travels on to sign-up; anything odd is ignored.
  const from = new URLSearchParams(location.search).get("from") || "";
  const go = document.querySelector(".xmas-go");
  if (go && /^[a-z0-9-]{2,20}$/.test(from)) go.href = `https://danzstak.com/?from=${from}`;
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 5000);
  fetch("https://api.danzstak.com/signup/status", { cache: "no-store", signal: controller.signal })
    .then(response => response.ok ? response.json() : null)
    .then(status => {
      const left = Number(status?.left), line = document.getElementById("xmasPlaces");
      if (!line || status?.open === false || status?.gift !== true && (!Number.isInteger(left) || left < 1 || left > 250)) return;
      // The founding member gift while places are open (FOUNDING-GIFT, owner 2026-12-17); no count, no price.
      line.textContent = words.left;
      line.hidden = false;
    })
    .catch(() => { /* Unknown: say nothing. */ })
    .finally(() => clearTimeout(timer));
})();
