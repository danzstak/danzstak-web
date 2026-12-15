"use strict";
// The Europe sign-up page, eu.html (owner 2026-12-08: yes to an EU page like the UK one; for every kind of member). Reads in the visitor's language (it/fr/es/de) and says when places
// are still open, with no count (owner 2026-12-15: "no numbers in print"; nothing when it can't be read). When doors are full the
// buttons say "Join the waitlist" and still go to the landing page, which takes the address. Every link carries
// ?src=eu, so Admin → Watch counts sign-ups and waitlist joins from this page as "Europe page". Styles are shared with uk.html.
(() => {
  const WORDS = {
    it: { stamp: "Europa · Ora aperto", title: "Lascia quelle piattaforme.", lede: "Una casa per chiunque in Europa lasci le grandi piattaforme: amici, artigiani, venditori, artisti e band. Pubblica, chatta, vendi e resta padrone di ciò che condividi.", go: "Iscriviti gratis a DanzStak", h1: "Il tuo feed, in ordine di tempo", p1: "Mix mostra i post dei tuoi amici nell'ordine in cui sono stati fatti, senza pubblicità e senza algoritmo. Tribes per la tua gente, Dailies e The Roll per foto e video.", h2: "Chat e chiamate gratis", p2: "Messaggi SYNC, chiamate vocali e video tra iscritti, gratis, con la traduzione dal vivo nelle chiamate.", h3: "Vendi ciò che fai", p3: "Il tuo negozio sul profilo e nel Bazaar: artigianato, ninnoli, gioielli, arte, vestiti, dischi e merch. Tieni l'intero prezzo; chi compra paga una piccola commissione.", h4: "Suoni? Fatti ingaggiare", p4: "Un EPK gratis e un Booking Agent che trova club e promoter e invia la tua proposta uno a uno, a tuo nome.", h5: "Andarsene è facile", p5: "Porta qui i tuoi post dal download di Facebook. Prendi tutto con te quando vuoi, o cancellalo ovunque.", doors: "DanzStak apre ora le porte ai primi iscritti.", wait: "Entra in lista d'attesa", full: "Per ora i posti sono tutti presi: lascia la tua email e ti scriviamo appena si apre.", left: "Ci sono ancora posti liberi.", last: "Ultimo posto ancora libero." },
    fr: { stamp: "Europe · Ouvert", title: "Quitte ces plateformes.", lede: "Un foyer pour tous ceux qui, en Europe, quittent les grandes plateformes : amis, créateurs, vendeurs, artistes et groupes. Publie, discute, vends et reste propriétaire de ce que tu partages.", go: "Rejoins DanzStak gratuitement", h1: "Ton fil, dans l'ordre du temps", p1: "Mix montre les publications de tes amis dans l'ordre où elles ont été faites, sans pub et sans algorithme. Des Tribes pour ta bande, Dailies et The Roll pour les photos et les vidéos.", h2: "Messages et appels gratuits", p2: "Messages SYNC, appels audio et vidéo entre membres, gratuits, avec la traduction en direct pendant les appels.", h3: "Vends ce que tu fabriques", p3: "Ta propre boutique sur ton profil et dans le Bazaar : artisanat, bibelots, bijoux, art, vêtements, disques et merch. Tu gardes le prix entier ; l'acheteur paie de petits frais.", h4: "Tu fais de la musique ? Fais-toi programmer", p4: "Un EPK gratuit et un Booking Agent qui trouve les clubs et les organisateurs et envoie ta proposition un à un, en ton nom.", h5: "Partir est facile", p5: "Ramène tes publications depuis ton téléchargement Facebook. Emporte tout quand tu veux, ou supprime-le partout.", doors: "DanzStak ouvre maintenant ses portes à ses premiers membres.", wait: "Rejoins la liste d'attente", full: "Toutes les places sont prises pour l'instant : laisse ton e-mail et on t'écrit dès que ça rouvre.", left: "Il reste encore des places.", last: "Dernière place." },
    es: { stamp: "Europa · Ya abierto", title: "Deja esas plataformas.", lede: "Un hogar para todos en Europa que dejan las grandes plataformas: amigos, artesanos, vendedores, artistas y bandas. Publica, chatea, vende y sé dueño de lo que compartes.", go: "Únete gratis a DanzStak", h1: "Tu feed, por orden de tiempo", p1: "Mix muestra las publicaciones de tus amigos en el orden en que se hicieron, sin anuncios y sin algoritmo. Tribes para tu gente, Dailies y The Roll para fotos y vídeos.", h2: "Chat y llamadas gratis", p2: "Mensajes SYNC, llamadas de voz y vídeo entre miembros, gratis, con traducción en directo en las llamadas.", h3: "Vende lo que haces", p3: "Tu propia tienda en tu perfil y en el Bazaar: artesanía, baratijas, joyas, arte, ropa, discos y merch. Te quedas con el precio entero; el comprador paga una pequeña comisión.", h4: "¿Haces música? Consigue bolos", p4: "Un EPK gratis y un Booking Agent que encuentra clubes y promotores y envía tu propuesta uno a uno, en tu nombre.", h5: "Irse es fácil", p5: "Trae tus publicaciones desde tu descarga de Facebook. Llévate todo cuando quieras, o bórralo en todas partes.", doors: "DanzStak abre ahora sus puertas a sus primeros miembros.", wait: "Únete a la lista de espera", full: "Por ahora todas las plazas están cogidas: deja tu correo y te escribimos en cuanto se abra.", left: "Aún quedan plazas.", last: "Queda la última plaza." },
    de: { stamp: "Europa · Jetzt offen", title: "Raus aus diesen Plattformen.", lede: "Ein Zuhause für alle in Europa, die die großen Plattformen verlassen: Freunde, Macher, Verkäufer, Künstler und Bands. Poste, chatte, verkaufe und behalte, was du teilst.", go: "Kostenlos DanzStak beitreten", h1: "Dein Feed, in zeitlicher Reihenfolge", p1: "Mix zeigt die Beiträge deiner Freunde in der Reihenfolge, in der sie gepostet wurden, ohne Werbung und ohne Algorithmus. Tribes für deine Leute, Dailies und The Roll für Fotos und Videos.", h2: "Chatten und telefonieren kostenlos", p2: "SYNC-Nachrichten, Sprach- und Videoanrufe zwischen Mitgliedern, kostenlos, mit Live-Übersetzung in Anrufen.", h3: "Verkaufe, was du machst", p3: "Dein eigener Shop auf deinem Profil und im Bazaar: Handwerk, Krimskrams, Schmuck, Kunst, Kleidung, Platten und Merch. Du behältst den vollen Preis; der Käufer zahlt eine kleine Gebühr.", h4: "Machst du Musik? Lass dich buchen", p4: "Ein kostenloses EPK und ein Booking Agent, der Clubs und Veranstalter findet und dein Angebot einzeln, in deinem Namen, verschickt.", h5: "Gehen ist leicht", p5: "Hol deine Beiträge aus deinem Facebook-Download herüber. Nimm alles jederzeit mit, oder lösche es überall.", doors: "DanzStak öffnet jetzt seine Türen für die ersten Mitglieder.", wait: "Auf die Warteliste", full: "Alle Plätze sind vorerst vergeben: Hinterlass deine E-Mail, und wir schreiben dir, sobald wieder geöffnet ist.", left: "Es sind noch Plätze frei.", last: "Letzter Platz frei." }
  };
  const EN = { wait: "Join the waitlist", full: "Every place is taken for now: leave your email and we'll write as soon as doors open again.", left: "Places are still open.", last: "Last place left." };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = { ...EN, ...(WORDS[language] || {}) };
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
    document.title = `DanzStak Europe · ${words.title}`;
  }
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 5000);
  fetch("https://api.danzstak.com/signup/status" + (() => { try { if (sessionStorage.getItem("danzstak_visit_eu")) return ""; sessionStorage.setItem("danzstak_visit_eu", "1"); return "?visit=eu"; } catch { return ""; } })(), { cache: "no-store", signal: controller.signal })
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
      line.textContent = (left === 1 ? words.last : words.left);
      line.hidden = false;
    })
    .catch(() => { /* Unknown: say nothing. */ })
    .finally(() => clearTimeout(timer));
})();
