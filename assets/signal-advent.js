"use strict";
// The Twelve Days of Christmas card on The Signal (owner 2026-12-10: "put the Christmas card in the signal that changes
// daily at midnight to the right day on the card"). Door N opens on 12+N December, counting the song down (door 1 =
// the twelfth day, picture day-12.jpg ... door 12 on Christmas Eve = the first day, day-01.jpg). The day is the
// reader's own: the card turns over at their local midnight, and again by itself if the page is left open. From
// 1 to 12 December it shows DanzStak's Christmas card (owner: "Start that on the 13th and put the current Christmas
// card in the signal until then"); on Christmas Day the finished castle. From 26 December to 6 January it is
// Happy New Year (owner 31 Dec 2026: "take the christmas stuff out and make it happy new years"): no card, no
// Christmas header, a New Year header and greeting instead; else nothing.
(() => {
  const WORDS = {
    en: { newYear: "Happy New Year", newYearText: "From everyone at DanzStak, here's to the shows, the records and the scenes of 2027.", title: "The Twelve Days of Christmas", door: "Door {n} of 12", today: "On the {nth} day of Christmas my true love sent to me: {gift}.", xmas: "Merry Christmas from DanzStak", soon: "The Twelve Days of Christmas start on 13 December: a new door every day until Christmas Eve.", done: "All twelve doors are open. Merry Christmas from DanzStak.", open: "Open the card full size",
      nth: ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"],
      gifts: ["a partridge in a pear tree", "two turtle doves", "three French hens", "four calling birds", "five gold rings", "six geese a-laying", "seven swans a-swimming", "eight maids a-milking", "nine ladies dancing", "ten lords a-leaping", "eleven pipers piping", "twelve drummers drumming"] },
    it: { newYear: "Buon anno", newYearText: "Da tutti noi di DanzStak: ai concerti, ai dischi e alle scene del 2027.", title: "I dodici giorni di Natale", door: "Porta {n} di 12", today: "Il {nth} giorno di Natale il mio vero amore mi ha mandato: {gift}.", xmas: "Buon Natale da DanzStak", soon: "I dodici giorni di Natale iniziano il 13 dicembre: una porta nuova ogni giorno fino alla vigilia di Natale.", done: "Tutte le dodici porte sono aperte. Buon Natale da DanzStak.", open: "Apri la cartolina a grandezza piena",
      nth: ["primo", "secondo", "terzo", "quarto", "quinto", "sesto", "settimo", "ottavo", "nono", "decimo", "undicesimo", "dodicesimo"],
      gifts: ["una pernice su un albero di pere", "due tortore", "tre galline francesi", "quattro uccelli che cantano", "cinque anelli d'oro", "sei oche che covano", "sette cigni che nuotano", "otto lattaie che mungono", "nove dame che danzano", "dieci signori che saltano", "undici pifferai che suonano", "dodici tamburini che suonano"] },
    fr: { newYear: "Bonne année", newYearText: "De toute l'équipe de DanzStak : aux concerts, aux disques et aux scènes de 2027.", title: "Les douze jours de Noël", door: "Porte {n} sur 12", today: "Le {nth} jour de Noël, mon amour m'a envoyé : {gift}.", xmas: "Joyeux Noël de la part de DanzStak", soon: "Les douze jours de Noël commencent le 13 décembre : une nouvelle porte chaque jour jusqu'au réveillon de Noël.", done: "Les douze portes sont ouvertes. Joyeux Noël de la part de DanzStak.", open: "Ouvrir la carte en grand",
      nth: ["premier", "deuxième", "troisième", "quatrième", "cinquième", "sixième", "septième", "huitième", "neuvième", "dixième", "onzième", "douzième"],
      gifts: ["une perdrix dans un poirier", "deux tourterelles", "trois poules françaises", "quatre oiseaux qui chantent", "cinq anneaux d'or", "six oies qui couvent", "sept cygnes qui nagent", "huit servantes qui traient", "neuf dames qui dansent", "dix seigneurs qui sautent", "onze joueurs de fifre", "douze tambours qui battent"] },
    es: { newYear: "Feliz Año Nuevo", newYearText: "De parte de todo DanzStak: por los conciertos, los discos y las escenas de 2027.", title: "Los doce días de Navidad", door: "Puerta {n} de 12", today: "El {nth} día de Navidad mi verdadero amor me envió: {gift}.", xmas: "Feliz Navidad de parte de DanzStak", soon: "Los doce días de Navidad empiezan el 13 de diciembre: una puerta nueva cada día hasta Nochebuena.", done: "Las doce puertas están abiertas. Feliz Navidad de parte de DanzStak.", open: "Abrir la tarjeta a tamaño completo",
      nth: ["primer", "segundo", "tercer", "cuarto", "quinto", "sexto", "séptimo", "octavo", "noveno", "décimo", "undécimo", "duodécimo"],
      gifts: ["una perdiz en un peral", "dos tórtolas", "tres gallinas francesas", "cuatro pájaros cantores", "cinco anillos de oro", "seis gansas empollando", "siete cisnes nadando", "ocho doncellas ordeñando", "nueve damas bailando", "diez señores saltando", "once gaiteros tocando", "doce tamborileros tocando"] },
    de: { newYear: "Frohes neues Jahr", newYearText: "Von allen bei DanzStak: auf die Konzerte, die Platten und die Szenen von 2027.", title: "Die zwölf Weihnachtstage", door: "Tür {n} von 12", today: "Am {nth} Weihnachtstag schickte mir meine Liebe: {gift}.", xmas: "Frohe Weihnachten von DanzStak", soon: "Die zwölf Weihnachtstage beginnen am 13. Dezember: jeden Tag eine neue Tür bis Heiligabend.", done: "Alle zwölf Türen sind offen. Frohe Weihnachten von DanzStak.", open: "Die Karte in voller Größe öffnen",
      nth: ["ersten", "zweiten", "dritten", "vierten", "fünften", "sechsten", "siebten", "achten", "neunten", "zehnten", "elften", "zwölften"],
      gifts: ["ein Rebhuhn in einem Birnbaum", "zwei Turteltauben", "drei französische Hennen", "vier singende Vögel", "fünf goldene Ringe", "sechs brütende Gänse", "sieben schwimmende Schwäne", "acht melkende Mägde", "neun tanzende Damen", "zehn springende Lords", "elf pfeifende Pfeifer", "zwölf trommelnde Trommler"] },
    pt: { newYear: "Feliz Ano Novo", newYearText: "De todos do DanzStak: aos shows, aos discos e às cenas de 2027.", title: "Os doze dias de Natal", door: "Porta {n} de 12", today: "No {nth} dia de Natal, meu verdadeiro amor me deu: {gift}.", xmas: "Feliz Natal do DanzStak", soon: "Os doze dias de Natal começam em 13 de dezembro: uma porta nova a cada dia até a véspera de Natal.", done: "As doze portas estão abertas. Feliz Natal do DanzStak.", open: "Abrir o cartão em tamanho real",
      nth: ["primeiro", "segundo", "terceiro", "quarto", "quinto", "sexto", "sétimo", "oitavo", "nono", "décimo", "décimo primeiro", "décimo segundo"],
      gifts: ["uma perdiz numa pereira", "duas rolinhas", "três galinhas francesas", "quatro pássaros cantando", "cinco anéis de ouro", "seis gansas chocando", "sete cisnes nadando", "oito criadas ordenhando", "nove damas dançando", "dez lordes saltando", "onze flautistas tocando", "doze tamborileiros tocando"] }
  };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const words = WORDS[language];
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => key in values ? values[key] : all);

  // Which card shows on this local date: { door, state } or null.
  function cardFor(date) {
    const month = date.getMonth(), day = date.getDate();
    if (month === 11 && day >= 1 && day <= 12) return { door: 0, state: "soon" };
    if (month === 11 && day >= 13 && day <= 24) return { door: day - 12, state: "open" };
    if (month === 11 && day === 25) return { door: 12, state: "done" };
    if ((month === 11 && day >= 26) || (month === 0 && day <= 6)) return { door: 0, state: "newyear" };
    return null;
  }


  // Santa's sleigh and reindeer fly in and land on the logo (owner: "more flash like Santa landing the reindeer
  // animated"). Drawn here, original art; decorative, so screen readers skip it.
  const DEER = x => `<g transform="translate(${x} 0)" class="signal-sleigh__deer"><path d="M14 30 l-7-12 m3 5 l-6 1 M18 29 l2-13 m-1 6 l5-3" stroke="#5a3a1a" stroke-width="2.2" fill="none" stroke-linecap="round"/><ellipse cx="12" cy="34" rx="7" ry="5" fill="#8b5a2b"/><path d="M15 36 L26 48 L32 44 L20 33 Z" fill="#8b5a2b"/><ellipse cx="38" cy="50" rx="17" ry="8" fill="#8b5a2b"/><path class="signal-sleigh__legs" d="M26 55 l-4 12 M31 56 l-1 12 M46 55 l3 12 M51 54 l6 11" stroke="#6b4320" stroke-width="3" stroke-linecap="round"/><path d="M54 47 l6 -3" stroke="#6b4320" stroke-width="3" stroke-linecap="round"/><circle cx="9" cy="33" r="1.3" fill="#111"/></g>`;
  const SLEIGH_SVG = `<svg viewBox="0 0 300 80" aria-hidden="true" focusable="false">
    <g class="signal-sleigh__trail" fill="#f6c945">${[[300,62,5],[318,48,3.5],[336,66,4],[356,52,3],[374,70,3.5],[394,58,2.5]].map(([x, y, r]) => `<path d="M${x} ${y - r * 2} L${x + r * 0.6} ${y - r * 0.6} L${x + r * 2} ${y} L${x + r * 0.6} ${y + r * 0.6} L${x} ${y + r * 2} L${x - r * 0.6} ${y + r * 0.6} L${x - r * 2} ${y} L${x - r * 0.6} ${y - r * 0.6} Z"/>`).join("")}</g>
    <path d="M58 50 C110 40 150 40 186 50 M120 48 C150 44 170 44 186 50" stroke="#d4a017" stroke-width="2" fill="none"/>
    ${DEER(0)}<circle cx="5" cy="35" r="3.6" fill="#e3121b" class="signal-sleigh__nose"/>${DEER(64)}
    <path d="M196 70 C208 78 270 78 286 68 C292 64 294 58 290 56" stroke="#d4a017" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M190 40 C188 58 200 66 222 66 L276 66 C288 66 292 54 290 40 Z" fill="#c8102e"/>
    <path d="M190 40 L290 40" stroke="#d4a017" stroke-width="3"/>
    <path d="M262 38 C258 18 286 14 290 34 Z" fill="#7a4a1d"/>
    <path d="M226 40 C222 26 248 22 250 40 Z" fill="#c8102e"/>
    <path d="M226 36 L250 36" stroke="#fff" stroke-width="4"/>
    <circle cx="238" cy="18" r="8" fill="#f2c9a0"/>
    <path d="M230 20 C232 32 244 32 246 20 Z" fill="#fff"/>
    <path d="M229 15 C230 2 246 0 250 12 L256 6" stroke="#c8102e" stroke-width="7" fill="none" stroke-linecap="round"/>
    <circle cx="257" cy="5" r="3.5" fill="#fff"/>
    <path d="M229 14 L247 13" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
  function placeSleigh(on) {
    const holder = document.querySelector(".signal-logo a");
    if (!holder) return;
    const sleigh = holder.querySelector(".signal-sleigh");
    if (!on) { sleigh?.remove(); return; }
    if (sleigh) return;
    const box = document.createElement("span");
    box.className = "signal-sleigh";
    box.innerHTML = SLEIGH_SVG;
    holder.append(box);
  }

  function render() {
    const box = document.getElementById("signalAdvent");
    if (!box) return;
    const card = cardFor(new Date());
    const newYear = card?.state === "newyear";
    // The Christmas header (owner: "Should make a Christmas themed header") is on while a Christmas card is; the New
    // Year header from 26 Dec to 6 Jan.
    document.documentElement.classList.toggle("signal-xmas", Boolean(card) && !newYear);
    document.documentElement.classList.toggle("signal-newyear", newYear);
    placeSleigh(Boolean(card) && !newYear);
    box.hidden = !card;
    box.classList.toggle("signal-advent--newyear", newYear);
    if (!card) return;
    const cardLink = document.getElementById("signalAdventLink");
    cardLink.hidden = newYear;
    if (newYear) {
      document.getElementById("signalAdventTitle").textContent = words.newYear;
      document.getElementById("signalAdventDoor").textContent = "";
      document.getElementById("signalAdventText").textContent = words.newYearText;
      box.dataset.door = "";
      return;
    }
    const xmas = card.state === "soon";
    const songDay = 13 - card.door;
    const src = xmas ? "/assets/danzstak-christmas-card.jpg" : `/assets/cards/12-days/day-${String(songDay).padStart(2, "0")}.jpg`;
    const title = xmas ? words.xmas : words.title, door = xmas ? "" : fill(words.door, { n: card.door });
    document.getElementById("signalAdventTitle").textContent = title;
    document.getElementById("signalAdventDoor").textContent = door;
    const link = document.getElementById("signalAdventLink");
    link.href = xmas ? "/christmas.html" : src; link.setAttribute("aria-label", xmas ? title : words.open);
    link.classList.toggle("signal-advent__card--wide", xmas);
    const img = document.getElementById("signalAdventImage");
    if (img.getAttribute("src") !== src) { img.width = xmas ? 1200 : 1120; img.height = xmas ? 630 : 2140; img.src = src; }
    img.alt = door ? `${title}, ${door}` : title;
    box.dataset.door = String(card.door);
    document.getElementById("signalAdventText").textContent = card.state === "soon" ? words.soon
      : card.state === "done" ? words.done
      : fill(words.today, { nth: words.nth[songDay - 1], gift: words.gifts[songDay - 1] });
  }

  // Turn the card over at the reader's next local midnight (and keep doing so while the page stays open).
  function atMidnight() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
    setTimeout(() => { render(); atMidnight(); }, Math.max(1000, next - now));
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
  atMidnight();
  window.danzstakSignalAdvent = { cardFor };
})();
