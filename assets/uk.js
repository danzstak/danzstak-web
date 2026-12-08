"use strict";
// The UK sign-up page (owner 2026-12-08: "make a uk page"). Reads in the visitor's language (it/fr/es) and says how many
// of the 250 places are left (the landing page's count; nothing when it can't be read). When doors are full the
// buttons say "Join the waitlist" and still go to the landing page, which takes the address. Every link carries
// ?src=uk, so Admin → Watch counts sign-ups and waitlist joins from this page as "UK page".
(() => {
  const WORDS = {
    it: { stamp: "UK · Ora aperto", title: "Lascia quelle piattaforme.", lede: "Una casa per l'underground britannico. Crea il tuo EPK, trova i club, fatti ingaggiare e resta padrone di ciò che pubblichi.", go: "Iscriviti gratis a DanzStak", h1: "Il tuo EPK, gratis", p1: "Bio, musica, video, date, foto stampa e rider in una pagina che un booker legge in 30 secondi. Ogni club riceve il suo link, così vedi chi l'ha aperto.", h2: "Trova i club, fatti ingaggiare", p2: "Il Booking Agent trova club e promoter vicino a casa o lungo il percorso di un tour, e invia la tua proposta uno a uno, a tuo nome, con il tuo EPK allegato.", h3: "La tua scena, il tuo feed", p3: "Mix è in ordine di tempo, senza pubblicità e senza algoritmo. Tribes per la tua scena, chat e chiamate SYNC e un Bazaar per dischi e merch.", h4: "Andarsene è facile", p4: "Porta qui i tuoi post dal download di Facebook. Prendi tutto con te quando vuoi, o cancellalo ovunque.", doors: "DanzStak apre ora le porte ai primi 250 iscritti.", wait: "Entra in lista d'attesa", full: "I primi 250 posti sono presi: lascia la tua email e ti scriviamo appena si apre.", left: "{n} posti su 250 ancora liberi.", last: "Ultimo posto su 250 ancora libero." },
    fr: { stamp: "UK · Ouvert", title: "Quitte ces plateformes.", lede: "Un foyer pour l'underground britannique. Crée ton EPK, trouve les clubs, fais-toi programmer et reste propriétaire de ce que tu publies.", go: "Rejoins DanzStak gratuitement", h1: "Ton EPK, gratuit", p1: "Bio, musique, vidéos, dates, photos presse et riders sur une page qu'un programmateur lit en 30 secondes. Chaque club reçoit son propre lien, tu vois qui l'a ouvert.", h2: "Trouve les clubs, fais-toi programmer", p2: "Le Booking Agent trouve les clubs et les organisateurs près de chez toi ou sur la route d'une tournée, et envoie ta proposition un à un, en ton nom, avec ton EPK joint.", h3: "Ta scène, ton fil", p3: "Mix suit l'ordre du temps, sans pub et sans algorithme. Des Tribes pour ta scène, le chat et les appels SYNC, et un Bazaar pour les disques et le merch.", h4: "Partir est facile", p4: "Ramène tes publications depuis ton téléchargement Facebook. Emporte tout quand tu veux, ou supprime-le partout.", doors: "DanzStak ouvre maintenant ses portes à ses 250 premiers membres.", wait: "Rejoins la liste d'attente", full: "Les 250 premières places sont prises : laisse ton e-mail et on t'écrit dès que ça rouvre.", left: "Encore {n} places sur 250.", last: "Dernière place sur 250." },
    es: { stamp: "UK · Ya abierto", title: "Deja esas plataformas.", lede: "Un hogar para el underground británico. Crea tu EPK, encuentra los clubes, consigue bolos y sé dueño de lo que publicas.", go: "Únete gratis a DanzStak", h1: "Tu EPK, gratis", p1: "Bio, música, vídeos, fechas, fotos de prensa y riders en una página que un programador lee en 30 segundos. Cada club recibe su propio enlace, así ves quién lo abrió.", h2: "Encuentra los clubes, consigue bolos", p2: "El Booking Agent encuentra clubes y promotores cerca de casa o en la ruta de una gira, y envía tu propuesta uno a uno, en tu nombre, con tu EPK adjunto.", h3: "Tu escena, tu feed", p3: "Mix va por orden de tiempo, sin anuncios y sin algoritmo. Tribes para tu escena, chat y llamadas SYNC, y un Bazaar para discos y merch.", h4: "Irse es fácil", p4: "Trae tus publicaciones desde tu descarga de Facebook. Llévate todo cuando quieras, o bórralo en todas partes.", doors: "DanzStak abre ahora sus puertas a sus primeros 250 miembros.", wait: "Únete a la lista de espera", full: "Las primeras 250 plazas están cogidas: deja tu correo y te escribimos en cuanto se abra.", left: "Quedan {n} de 250 plazas.", last: "Queda la última de 250 plazas." }
  };
  const EN = { wait: "Join the waitlist", full: "The first 250 places are taken: leave your email and we'll write as soon as doors open again.", left: "{n} of 250 places left.", last: "Last place of 250 left." };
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
  fetch("https://api.danzstak.com/signup/status", { cache: "no-store", signal: controller.signal })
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
      if (!Number.isInteger(left) || left < 1 || left > 250) return;
      line.textContent = (left === 1 ? words.last : words.left).replace("{n}", left);
      line.hidden = false;
    })
    .catch(() => { /* Unknown: say nothing. */ })
    .finally(() => clearTimeout(timer));
})();
