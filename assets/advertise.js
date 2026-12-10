"use strict";
// danzstak.com/advertise.html (spec 59). Reads in the visitor's language (it/fr/es/de), fills each space's price from
// assets/ad-prices.js (made from docs/KNOWLEDGE-BASE.md), and says how many members DanzStak has, only when the
// server says so (GET /signup/status: places left of 250). Nothing about the visitor is sent or kept.
(() => {
  const WORDS = {
    it: { stamp: "Pubblicità · Tariffe dei fondatori", title: "Pubblicità come in una fanzine, non come su Facebook.", lede: "Il tuo poster su The Signal e nel Bazaar: un prezzo fisso per spazio al mese, uguale per ogni lettore. Nient'altro su DanzStak ha pubblicità.", write: "Scrivici",
      rulesTitle: "Le regole di ogni annuncio", r1h: "Etichettato.", r1: "Ogni annuncio dice Pubblicità (Sponsorizzato nel Bazaar).", r2h: "Nessun tracciamento.", r2: "Niente reti pubblicitarie, pixel o cookie. Contiamo quante volte un annuncio è stato visto e toccato, mai chi.", r3h: "Nessun targeting.", r3: "Si sceglie la sezione, la cassa o il numero, mai chi sta leggendo.", r4h: "Controllato.", r4: "Approviamo ogni annuncio. Niente contenuti per adulti, scommesse, armi, politica o cripto, e niente che sembri un post o una notizia.", r5h: "Tranquillo.", r5: "Un'immagine, parole e un link. Niente video, suoni, animazioni o pop-up.", r6h: "Solo due posti.", r6: "The Signal e il Bazaar. Mai Mix, profili, SYNC, EPK o Eventi.",
      sizesTitle: "Dove vanno gli annunci, formati e prezzi", sfH: "La prima pagina di The Signal", sf: "Due spazi in prima pagina su The Signal.", saH: "Gli articoli di The Signal", sa: "Uno spazio in ogni articolo, dopo il quarto paragrafo.", seH: "L'email mensile di The Signal", se: "Uno spazio nell'email del numero mensile, dopo il sommario.", bbH: "Banner del Bazaar", bb: "Sotto la testata e le casse del Bazaar.", btH: "Riquadro sponsorizzato del Bazaar", bt: "Dopo ogni 12 articoli, grande quanto un articolo, in una cassa.", mtH: "Il riquadro del tuo negozio", mt: "Un riquadro sponsorizzato per il negozio di un membro nel Bazaar.",
      band: "Computer: una fascia a tutta larghezza. Telefono: 300×250. Immagine 1200×600 o più grande.", email: "Un'immagine 1200×600, parole e un pulsante.", tile: "Un'immagine quadrata, 800×800 o più grande.", founding: "Tariffe dei fondatori, più la commissione di DanzStak per chi compra. La pubblicità non è ancora in vendita: scrivici per tenere uno spazio.", readSignal: "Leggi The Signal", openBazaar: "Apri il Bazaar",
      month: "{price} al mese", week: "{price} a settimana", allIn: "{price} con le commissioni", reach: "{n} membri finora, e crescono." },
    fr: { stamp: "Publicité · Tarifs fondateurs", title: "De la pub comme dans un fanzine, pas comme sur Facebook.", lede: "Ton affiche dans The Signal et le Bazaar : un prix fixe par espace et par mois, le même pour chaque lecteur. Rien d'autre sur DanzStak n'a de pub.", write: "Écris-nous",
      rulesTitle: "Les règles de chaque pub", r1h: "Signalée.", r1: "Chaque pub dit Publicité (Sponsorisé dans le Bazaar).", r2h: "Aucun pistage.", r2: "Pas de régie, de pixel ni de cookie. On compte combien de fois une pub a été vue et touchée, jamais par qui.", r3h: "Aucun ciblage.", r3: "On choisit la rubrique, le bac ou le numéro, jamais qui lit.", r4h: "Relue.", r4: "On valide chaque pub. Pas de contenu adulte, de jeux d'argent, d'armes, de politique ni de crypto, et rien qui se fasse passer pour un post ou une news.", r5h: "Calme.", r5: "Une image, des mots et un lien. Pas de vidéo, de son, d'animation ni de pop-up.", r6h: "Deux endroits seulement.", r6: "The Signal et le Bazaar. Jamais Mix, les profils, SYNC, les EPK ou les Événements.",
      sizesTitle: "Où vont les pubs, formats et prix", sfH: "La une de The Signal", sf: "Deux espaces en une de The Signal.", saH: "Les articles de The Signal", sa: "Un espace dans chaque article, après le quatrième paragraphe.", seH: "L'e-mail mensuel de The Signal", se: "Un espace dans l'e-mail du numéro du mois, après le sommaire.", bbH: "Bannière du Bazaar", bb: "Sous le titre et les bacs du Bazaar.", btH: "Vignette sponsorisée du Bazaar", bt: "Tous les 12 articles, de la taille d'un article, dans un bac.", mtH: "La vignette de ta boutique", mt: "Une vignette sponsorisée pour la boutique d'un membre dans le Bazaar.",
      band: "Ordinateur : un bandeau pleine largeur. Téléphone : 300×250. Image 1200×600 ou plus.", email: "Une image 1200×600, des mots et un bouton.", tile: "Une image carrée, 800×800 ou plus.", founding: "Tarifs fondateurs, plus les frais DanzStak payés par l'acheteur. La pub n'est pas encore en vente : écris-nous pour réserver un espace.", readSignal: "Lire The Signal", openBazaar: "Ouvrir le Bazaar",
      month: "{price} par mois", week: "{price} par semaine", allIn: "{price} frais compris", reach: "{n} membres pour l'instant, et ça grandit." },
    es: { stamp: "Publicidad · Tarifas fundadoras", title: "Anuncios como en un fanzine, no como en Facebook.", lede: "Tu póster en The Signal y el Bazaar: un precio fijo por espacio al mes, igual para cada lector. Nada más en DanzStak lleva anuncios.", write: "Escríbenos",
      rulesTitle: "Las reglas de cada anuncio", r1h: "Etiquetado.", r1: "Cada anuncio dice Publicidad (Patrocinado en el Bazaar).", r2h: "Sin rastreo.", r2: "Sin redes publicitarias, píxeles ni cookies. Contamos cuántas veces se vio y tocó un anuncio, nunca quién.", r3h: "Sin segmentación.", r3: "Se elige la sección, la caja o el número, nunca quién lee.", r4h: "Revisado.", r4: "Aprobamos cada anuncio. Nada de contenido adulto, apuestas, armas, política ni cripto, y nada que parezca un post o una noticia.", r5h: "Tranquilo.", r5: "Una imagen, palabras y un enlace. Sin vídeo, sonido, animación ni ventanas emergentes.", r6h: "Solo dos sitios.", r6: "The Signal y el Bazaar. Nunca Mix, perfiles, SYNC, EPK ni Eventos.",
      sizesTitle: "Dónde van los anuncios, formatos y precios", sfH: "La portada de The Signal", sf: "Dos espacios en la portada de The Signal.", saH: "Los artículos de The Signal", sa: "Un espacio en cada artículo, después del cuarto párrafo.", seH: "El email mensual de The Signal", se: "Un espacio en el email del número del mes, después del sumario.", bbH: "Banner del Bazaar", bb: "Bajo la cabecera y las cajas del Bazaar.", btH: "Recuadro patrocinado del Bazaar", bt: "Tras cada 12 artículos, del tamaño de un artículo, en una caja.", mtH: "El recuadro de tu tienda", mt: "Un recuadro patrocinado para la tienda de un miembro en el Bazaar.",
      band: "Ordenador: una franja a todo lo ancho. Móvil: 300×250. Imagen de 1200×600 o más.", email: "Una imagen de 1200×600, palabras y un botón.", tile: "Una imagen cuadrada, de 800×800 o más.", founding: "Tarifas fundadoras, más la comisión de DanzStak que paga quien compra. Los anuncios aún no están a la venta: escríbenos para reservar un espacio.", readSignal: "Leer The Signal", openBazaar: "Abrir el Bazaar",
      month: "{price} al mes", week: "{price} a la semana", allIn: "{price} con comisiones", reach: "{n} miembros por ahora, y creciendo." },
    de: { stamp: "Werbung · Gründerpreise", title: "Anzeigen wie im Fanzine, nicht wie bei Facebook.", lede: "Dein Poster in The Signal und im Bazaar: ein fester Preis pro Platz und Monat, gleich für alle Leser. Sonst gibt es auf DanzStak keine Werbung.", write: "Schreib uns",
      rulesTitle: "Die Regeln für jede Anzeige", r1h: "Gekennzeichnet.", r1: "Jede Anzeige sagt Anzeige (im Bazaar: Gesponsert).", r2h: "Kein Tracking.", r2: "Keine Werbenetzwerke, Pixel oder Cookies. Wir zählen, wie oft eine Anzeige gezeigt und angetippt wurde, nie von wem.", r3h: "Kein Targeting.", r3: "Platziert nach Rubrik, Kiste oder Ausgabe, nie danach, wer liest.", r4h: "Geprüft.", r4: "Wir geben jede Anzeige frei. Keine Inhalte für Erwachsene, kein Glücksspiel, keine Waffen, keine Politik, kein Krypto und nichts, das wie ein Post oder eine Meldung aussieht.", r5h: "Ruhig.", r5: "Ein Bild, Worte und ein Link. Kein Video, kein Ton, keine Animation, keine Pop-ups.", r6h: "Nur zwei Orte.", r6: "The Signal und der Bazaar. Nie Mix, Profile, SYNC, EPKs oder Events.",
      sizesTitle: "Wo Anzeigen erscheinen, Formate und Preise", sfH: "Die Titelseite von The Signal", sf: "Zwei Plätze auf der Titelseite von The Signal.", saH: "Die Artikel von The Signal", sa: "Ein Platz in jedem Artikel, nach dem vierten Absatz.", seH: "Die Monats-E-Mail von The Signal", se: "Ein Platz in der E-Mail zur Monatsausgabe, nach dem Inhalt.", bbH: "Bazaar-Banner", bb: "Unter dem Kopf und den Kisten des Bazaar.", btH: "Gesponserte Kachel im Bazaar", bt: "Nach je 12 Artikeln, so groß wie eine Artikelkachel, in einer Kiste.", mtH: "Die Kachel deines Shops", mt: "Eine gesponserte Kachel für den eigenen Bazaar-Shop eines Mitglieds.",
      band: "Computer: ein Band über die volle Breite. Handy: 300×250. Bild 1200×600 oder größer.", email: "Ein Bild 1200×600, Worte und ein Button.", tile: "Ein quadratisches Bild, 800×800 oder größer.", founding: "Gründerpreise, plus DanzStaks Käufergebühr. Anzeigen sind noch nicht im Verkauf: Schreib uns, um einen Platz zu reservieren.", readSignal: "The Signal lesen", openBazaar: "Zum Bazaar",
      month: "{price} pro Monat", week: "{price} pro Woche", allIn: "{price} inkl. Gebühren", reach: "Bisher {n} Mitglieder, und es werden mehr." }
  };
  const EN = { month: "{price} a month", week: "{price} a week", allIn: "{price} with fees", reach: "{n} members so far, and growing." };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (base === "en") break; if (WORDS[base]) { language = base; break; } }
  const words = { ...EN, ...(WORDS[language] || {}) };
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
    document.title = `DanzStak · ${words.title}`;
  }
  const money = cents => new Intl.NumberFormat(language === "en" ? "en-US" : language, { style: "currency", currency: "USD" }).format(cents / 100);
  const prices = new Map((window.danzstakAdPrices || []).map(rate => [rate.key, rate]));
  for (const space of document.querySelectorAll("[data-price]")) {
    const rate = prices.get(space.dataset.price), line = space.querySelector(".adv-price");
    if (!rate || !line) { if (line) line.hidden = true; continue; }
    const strong = document.createElement("strong");
    strong.textContent = fill(words[rate.per], { price: money(rate.baseCents) });
    line.replaceChildren(strong, ` · ${fill(words.allIn, { price: money(rate.allInCents) })}`);
  }
  // Who sees it: only a number the server really has (members so far, out of the 250 places).
  const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 5000);
  fetch("https://api.danzstak.com/signup/status", { credentials: "omit", signal: controller.signal })
    .then(response => response.ok ? response.json() : null)
    .then(status => {
      const left = Number(status?.left), line = document.getElementById("advReach");
      if (!line || !Number.isInteger(left) || left < 0 || left >= 250) return;
      line.textContent = fill(words.reach, { n: new Intl.NumberFormat(language).format(250 - left) });
      line.hidden = false;
    })
    .catch(() => { /* Unknown: say nothing. */ })
    .finally(() => clearTimeout(timer));
})();
