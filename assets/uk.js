"use strict";
// The UK sign-up page (owner 2026-12-08: "make a uk page"; for every kind of member, not only music: "all types of users"). Reads in the visitor's language (it/fr/es) and says when places
// are still open, with no count (owner 2026-12-15: "no numbers in print"; nothing when it can't be read). When doors are full the
// buttons say "Join the waitlist" and still go to the landing page, which takes the address. Every link carries
// ?src=uk, so Admin → Watch counts sign-ups and waitlist joins from this page as "UK page".
(() => {
  const WORDS = {
    it: { stamp: "UK · Ora aperto", title: "Lascia quelle piattaforme.", lede: "Una casa per chiunque nel Regno Unito lasci le grandi piattaforme: amici, artigiani, venditori, artisti e band. Pubblica, chatta, vendi e resta padrone di ciò che condividi.", go: "Iscriviti gratis a DanzStak", h1: "Il tuo feed, in ordine di tempo", p1: "Mix mostra i post dei tuoi amici nell'ordine in cui sono stati fatti, senza pubblicità e senza algoritmo. Tribes per la tua gente, Dailies e The Roll per foto e video.", h2: "Chat e chiamate gratis", p2: "Messaggi SYNC, chiamate vocali e video tra iscritti, gratis, con la traduzione dal vivo nelle chiamate.", h3: "Vendi ciò che fai", p3: "Il tuo negozio sul profilo e nel Bazaar: artigianato, ninnoli, gioielli, arte, vestiti, dischi e merch. Tieni l'intero prezzo; chi compra paga una piccola commissione.", h4: "Suoni? Fatti ingaggiare", p4: "Un EPK gratis e il Palco, che trova club e promoter e invia la tua proposta uno a uno, a tuo nome.", h5: "Andarsene è facile", p5: "Porta qui i tuoi post dal download di Facebook. Prendi tutto con te quando vuoi, o cancellalo ovunque.", doors: "DanzStak apre ora le porte ai primi iscritti.", wait: "Entra in lista d'attesa", full: "Per ora i posti sono tutti presi: lascia la tua email e ti scriviamo appena si apre.", left: "I membri fondatori ricevono gratis un AI EPK e un profilo AI. Iscriviti gratis." },
    fr: { stamp: "UK · Ouvert", title: "Quitte ces plateformes.", lede: "Un foyer pour tous ceux qui, au Royaume-Uni, quittent les grandes plateformes : amis, créateurs, vendeurs, artistes et groupes. Publie, discute, vends et reste propriétaire de ce que tu partages.", go: "Rejoins DanzStak gratuitement", h1: "Ton fil, dans l'ordre du temps", p1: "Mix montre les publications de tes amis dans l'ordre où elles ont été faites, sans pub et sans algorithme. Des Tribes pour ta bande, Dailies et The Roll pour les photos et les vidéos.", h2: "Messages et appels gratuits", p2: "Messages SYNC, appels audio et vidéo entre membres, gratuits, avec la traduction en direct pendant les appels.", h3: "Vends ce que tu fabriques", p3: "Ta propre boutique sur ton profil et dans le Bazaar : artisanat, bibelots, bijoux, art, vêtements, disques et merch. Tu gardes le prix entier ; l'acheteur paie de petits frais.", h4: "Tu fais de la musique ? Fais-toi programmer", p4: "Un EPK gratuit et la Scène, qui trouve les clubs et les organisateurs et envoie ta proposition un à un, en ton nom.", h5: "Partir est facile", p5: "Ramène tes publications depuis ton téléchargement Facebook. Emporte tout quand tu veux, ou supprime-le partout.", doors: "DanzStak ouvre maintenant ses portes à ses premiers membres.", wait: "Rejoins la liste d'attente", full: "Toutes les places sont prises pour l'instant : laisse ton e-mail et on t'écrit dès que ça rouvre.", left: "Les membres fondateurs reçoivent un EPK IA et un profil IA gratuits. Inscription gratuite." },
    es: { stamp: "UK · Ya abierto", title: "Deja esas plataformas.", lede: "Un hogar para todos en el Reino Unido que dejan las grandes plataformas: amigos, artesanos, vendedores, artistas y bandas. Publica, chatea, vende y sé dueño de lo que compartes.", go: "Únete gratis a DanzStak", h1: "Tu feed, por orden de tiempo", p1: "Mix muestra las publicaciones de tus amigos en el orden en que se hicieron, sin anuncios y sin algoritmo. Tribes para tu gente, Dailies y The Roll para fotos y vídeos.", h2: "Chat y llamadas gratis", p2: "Mensajes SYNC, llamadas de voz y vídeo entre miembros, gratis, con traducción en directo en las llamadas.", h3: "Vende lo que haces", p3: "Tu propia tienda en tu perfil y en el Bazaar: artesanía, baratijas, joyas, arte, ropa, discos y merch. Te quedas con el precio entero; el comprador paga una pequeña comisión.", h4: "¿Haces música? Consigue bolos", p4: "Un EPK gratis y el Escenario, que encuentra clubes y promotores y envía tu propuesta uno a uno, en tu nombre.", h5: "Irse es fácil", p5: "Trae tus publicaciones desde tu descarga de Facebook. Llévate todo cuando quieras, o bórralo en todas partes.", doors: "DanzStak abre ahora sus puertas a sus primeros miembros.", wait: "Únete a la lista de espera", full: "Por ahora todas las plazas están cogidas: deja tu correo y te escribimos en cuanto se abra.", left: "Los miembros fundadores reciben gratis un EPK con IA y un perfil con IA. Regístrate gratis." }
  };
  const EN = { wait: "Join the waitlist", full: "Every place is taken for now: leave your email and we'll write as soon as doors open again.", left: "Founding members get a free AI EPK and AI profile. Sign up free." };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = { ...EN, ...(WORDS[language] || {}) };
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
    document.title = `DanzStak UK · ${words.title}`;
  }
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 5000);
  fetch("https://api.danzstak.com/signup/status" + (() => { try { if (sessionStorage.getItem("danzstak_visit_uk")) return ""; sessionStorage.setItem("danzstak_visit_uk", "1"); return "?visit=uk"; } catch { return ""; } })(), { cache: "no-store", signal: controller.signal })
    .then(response => response.ok ? response.json() : null)
    .then(status => {
      const line = document.getElementById("ukPlaces");
      if (!line || !status) return;
      if (status.open === false) {
        for (const button of document.querySelectorAll(".uk-go")) button.textContent = words.wait;
        line.textContent = words.full;
        line.hidden = false;
        return;
      }
      const left = Number(status.left);
      if (status.gift !== true && (!Number.isInteger(left) || left < 1 || left > 250)) return;
      // The founding member gift while places are open (FOUNDING-GIFT, owner 2026-12-17); no count, no price.
      line.textContent = words.left;
      line.hidden = false;
    })
    .catch(() => { /* Unknown: say nothing. */ })
    .finally(() => clearTimeout(timer));
})();
