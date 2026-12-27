"use strict";
// Flyers from Sigmund (owner 2026-12-26: "sigmund should be able to make flyers 3 to choose from"; SIGMUND-FLYER; docs/tasks/79-sigmund-flyers.md).
// Three finished flyers with the same true facts: the act, photo and logo from the EPK, the show from the gig calendar and what the
// member typed. The page lays them out itself, no AI picture. Nothing is invented: what isn't known stays off. Fees never go on.
(() => {
  const WORDS = {"it":{"Your flyer":"Il tuo volantino","Back":"Indietro","Join DanzStak free":"Entra gratis in DanzStak","Log In":"Accedi","What Sigmund needs":"Cosa serve a Sigmund","Fill this in and your three flyers are ready.":"Compila questo e i tuoi tre volantini sono pronti.","Show my three flyers":"Mostra i miei tre volantini","Add the act, the date and the venue first.":"Aggiungi prima l'artista, la data e il locale.","Pick the one you like":"Scegli quello che ti piace","Tap a flyer to finish it.":"Tocca un volantino per completarlo.","Not on it yet: {list}. Add them under the flyer you pick.":"Non c'è ancora: {list}. Aggiungi sotto il volantino che scegli.","Flyer {n}":"Volantino {n}","See all three":"Vedi tutti e tre","Which show?":"Quale concerto?","Another show":"Un altro concerto","Size":"Formato","Square":"Quadrato","Story":"Storia","Poster":"Locandina","Print A4":"Stampa A4","Print US letter":"Stampa Letter USA","Print sizes come as a PDF with 3 mm of bleed for the print shop.":"I formati di stampa escono in PDF con 3 mm di abbondanza per la tipografia.","Colour":"Colore","Orange":"Arancione","Yellow":"Giallo","Pink":"Rosa","Blue":"Azzurro","Green":"Verde","Words on the flyer":"Le parole sul volantino","Leave a box empty and it stays off the flyer.":"Se lasci vuoto un campo, non appare sul volantino.","Act":"Artista","Also playing":"Suonano anche","Date":"Data","Doors":"Apertura porte","Venue":"Locale","Address or town":"Indirizzo o città","Price":"Prezzo","Age limit":"Età minima","Tickets":"Biglietti","For example: $10 at the door":"Per esempio: 10 € all'ingresso","For example: 21+":"Per esempio: 18+","doors":"orario di apertura","address":"indirizzo","price":"prezzo","age limit":"età minima","with {names}":"con {names}","Doors {time}":"Porte {time}","Tickets: {link}":"Biglietti: {link}","Photo and logo":"Foto e logo","These pictures are mine to use, or I have permission":"Posso usare queste immagini, o ho il permesso","Tick the box first: the pictures must be yours to use.":"Prima spunta la casella: devi poter usare le immagini.","Change the photo":"Cambia la foto","Change the logo":"Cambia il logo","No photo":"Senza foto","No logo":"Senza logo","Move the photo":"Sposta la foto","Use a JPEG, PNG or WebP picture under 15 MB.":"Usa un'immagine JPEG, PNG o WebP sotto i 15 MB.","Download":"Scarica","Share":"Condividi","Use it for my event":"Usalo per il mio evento","Your flyer is saved on your device.":"Il volantino è salvato sul tuo dispositivo.","The flyer couldn't be made. Try again.":"Non è stato possibile creare il volantino. Riprova.","You've made 3 flyers in 24 hours. You can still change those three; a new show opens up tomorrow.":"Hai fatto 3 volantini in 24 ore. Puoi ancora modificare quei tre; per un nuovo concerto riprova domani.","Three flyers to choose from":"Tre volantini tra cui scegliere","Log in to make your flyer.":"Accedi per creare il tuo volantino.","Flyers are part of the paid Sigmund, which isn't on sale yet. Ask Sigmund for your flyer's words: he writes them for you now.":"I volantini fanno parte di Sigmund a pagamento, che non è ancora in vendita. Chiedi a Sigmund le parole del tuo volantino: te le scrive già ora."},"fr":{"Your flyer":"Ton flyer","Back":"Retour","Join DanzStak free":"Rejoins DanzStak gratuitement","Log In":"Se connecter","What Sigmund needs":"Ce qu'il faut à Sigmund","Fill this in and your three flyers are ready.":"Remplis ceci et tes trois flyers sont prêts.","Show my three flyers":"Voir mes trois flyers","Add the act, the date and the venue first.":"Ajoute d'abord l'artiste, la date et le lieu.","Pick the one you like":"Choisis celui que tu préfères","Tap a flyer to finish it.":"Touche un flyer pour le terminer.","Not on it yet: {list}. Add them under the flyer you pick.":"Pas encore dessus : {list}. Ajoute-les sous le flyer choisi.","Flyer {n}":"Flyer {n}","See all three":"Voir les trois","Which show?":"Quel concert ?","Another show":"Un autre concert","Size":"Format","Square":"Carré","Story":"Story","Poster":"Affiche","Print A4":"Impression A4","Print US letter":"Impression Letter US","Print sizes come as a PDF with 3 mm of bleed for the print shop.":"Les formats d'impression sortent en PDF avec 3 mm de fond perdu pour l'imprimeur.","Colour":"Couleur","Orange":"Orange","Yellow":"Jaune","Pink":"Rose","Blue":"Bleu","Green":"Vert","Words on the flyer":"Les mots du flyer","Leave a box empty and it stays off the flyer.":"Une case vide n'apparaît pas sur le flyer.","Act":"Artiste","Also playing":"Aussi à l'affiche","Date":"Date","Doors":"Ouverture des portes","Venue":"Lieu","Address or town":"Adresse ou ville","Price":"Prix","Age limit":"Âge minimum","Tickets":"Billets","For example: $10 at the door":"Par exemple : 10 € à l'entrée","For example: 21+":"Par exemple : 18+","doors":"heure d'ouverture","address":"adresse","price":"prix","age limit":"âge minimum","with {names}":"avec {names}","Doors {time}":"Portes {time}","Tickets: {link}":"Billets : {link}","Photo and logo":"Photo et logo","These pictures are mine to use, or I have permission":"J'ai le droit d'utiliser ces images, ou j'ai la permission","Tick the box first: the pictures must be yours to use.":"Coche d'abord la case : tu dois avoir le droit d'utiliser les images.","Change the photo":"Changer la photo","Change the logo":"Changer le logo","No photo":"Sans photo","No logo":"Sans logo","Move the photo":"Déplacer la photo","Use a JPEG, PNG or WebP picture under 15 MB.":"Utilise une image JPEG, PNG ou WebP de moins de 15 Mo.","Download":"Télécharger","Share":"Partager","Use it for my event":"L'utiliser pour mon événement","Your flyer is saved on your device.":"Ton flyer est enregistré sur ton appareil.","The flyer couldn't be made. Try again.":"Le flyer n'a pas pu être créé. Réessaie.","You've made 3 flyers in 24 hours. You can still change those three; a new show opens up tomorrow.":"Tu as fait 3 flyers en 24 heures. Tu peux encore modifier ces trois-là ; pour un nouveau concert, reviens demain.","Three flyers to choose from":"Trois flyers au choix","Log in to make your flyer.":"Connecte-toi pour créer ton flyer.","Flyers are part of the paid Sigmund, which isn't on sale yet. Ask Sigmund for your flyer's words: he writes them for you now.":"Les flyers font partie de Sigmund payant, qui n'est pas encore en vente. Demande à Sigmund les mots de ton flyer : il te les écrit dès maintenant."},"es":{"Your flyer":"Tu flyer","Back":"Atrás","Join DanzStak free":"Únete gratis a DanzStak","Log In":"Iniciar sesión","What Sigmund needs":"Lo que Sigmund necesita","Fill this in and your three flyers are ready.":"Rellena esto y tus tres flyers están listos.","Show my three flyers":"Ver mis tres flyers","Add the act, the date and the venue first.":"Añade primero el artista, la fecha y la sala.","Pick the one you like":"Elige el que más te guste","Tap a flyer to finish it.":"Toca un flyer para terminarlo.","Not on it yet: {list}. Add them under the flyer you pick.":"Aún no aparece: {list}. Añádelo debajo del flyer que elijas.","Flyer {n}":"Flyer {n}","See all three":"Ver los tres","Which show?":"¿Qué concierto?","Another show":"Otro concierto","Size":"Tamaño","Square":"Cuadrado","Story":"Historia","Poster":"Cartel","Print A4":"Imprimir A4","Print US letter":"Imprimir carta EE. UU.","Print sizes come as a PDF with 3 mm of bleed for the print shop.":"Los tamaños de impresión salen en PDF con 3 mm de sangrado para la imprenta.","Colour":"Color","Orange":"Naranja","Yellow":"Amarillo","Pink":"Rosa","Blue":"Azul","Green":"Verde","Words on the flyer":"Las palabras del flyer","Leave a box empty and it stays off the flyer.":"Si dejas un campo vacío, no sale en el flyer.","Act":"Artista","Also playing":"También tocan","Date":"Fecha","Doors":"Apertura de puertas","Venue":"Sala","Address or town":"Dirección o ciudad","Price":"Precio","Age limit":"Edad mínima","Tickets":"Entradas","For example: $10 at the door":"Por ejemplo: 10 € en la puerta","For example: 21+":"Por ejemplo: +18","doors":"hora de apertura","address":"dirección","price":"precio","age limit":"edad mínima","with {names}":"con {names}","Doors {time}":"Puertas {time}","Tickets: {link}":"Entradas: {link}","Photo and logo":"Foto y logo","These pictures are mine to use, or I have permission":"Puedo usar estas imágenes, o tengo permiso","Tick the box first: the pictures must be yours to use.":"Marca primero la casilla: debes poder usar las imágenes.","Change the photo":"Cambiar la foto","Change the logo":"Cambiar el logo","No photo":"Sin foto","No logo":"Sin logo","Move the photo":"Mover la foto","Use a JPEG, PNG or WebP picture under 15 MB.":"Usa una imagen JPEG, PNG o WebP de menos de 15 MB.","Download":"Descargar","Share":"Compartir","Use it for my event":"Usarlo para mi evento","Your flyer is saved on your device.":"Tu flyer está guardado en tu dispositivo.","The flyer couldn't be made. Try again.":"No se pudo crear el flyer. Inténtalo de nuevo.","You've made 3 flyers in 24 hours. You can still change those three; a new show opens up tomorrow.":"Has hecho 3 flyers en 24 horas. Aún puedes cambiar esos tres; para otro concierto, vuelve mañana.","Three flyers to choose from":"Tres flyers para elegir","Log in to make your flyer.":"Inicia sesión para crear tu flyer.","Flyers are part of the paid Sigmund, which isn't on sale yet. Ask Sigmund for your flyer's words: he writes them for you now.":"Los flyers son parte del Sigmund de pago, que aún no está a la venta. Pídele a Sigmund las palabras de tu flyer: te las escribe ya."}};
  const MONTHS = ["jan|gen|janv|ene", "feb|fev|febr", "mar|mars|marzo", "apr|avr|avril|abr", "may|mag|maggio|mai|mayo", "jun|giu|juin", "jul|lug|juil", "aug|ago|aout", "sep|sept|set", "oct|ott", "nov", "dec|dic"];
  const plain = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const iso = at => `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
  const monthOf = word => MONTHS.findIndex(names => names.split("|").some(name => word.startsWith(name)));

  // What the member typed to Sigmund: the day and the venue, only when they are really there.
  function readAsk(text, now = new Date()) {
    const words = String(text || "").replace(/[’`]/g, "'"), said = plain(words), out = { date: "", venue: "", doors: "", price: "", age: "" };
    const add = days => iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + days, 12));
    if (/\b(?:t+p?on+i(?:gh)?ts?|tonite|today|stasera|stanotte|oggi|ce soir|aujourd'hui|esta noche|hoy)\b/.test(said)) out.date = add(0);
    else if (/\b(?:tomorrow|domani|demain|manana)\b/.test(said)) out.date = add(1);
    else {
      const full = said.match(/\b(\d{4})-(\d{2})-(\d{2})\b/), dayFirst = said.match(/\b(\d{1,2})(?:st|nd|rd|th|er)?(?: of| de)? ([a-z]{3,})\b(?: (20\d\d))?/), monthFirst = said.match(/\b([a-z]{3,}) (\d{1,2})(?:st|nd|rd|th)?\b(?!:)(?:,? (20\d\d))?/);
      const pick = (day, name, year) => {
        const month = monthOf(name), number = Number(day); if (month < 0 || !(number >= 1 && number <= 31)) return "";
        let at = new Date(Number(year) || now.getFullYear(), month, number, 12); if (!year && iso(at) < iso(now)) at = new Date(now.getFullYear() + 1, month, number, 12);
        return at.getMonth() === month ? iso(at) : "";
      };
      if (full && !Number.isNaN(Date.parse(full[0]))) out.date = full[0];
      else out.date = (dayFirst && pick(dayFirst[1], dayFirst[2], dayFirst[3])) || (monthFirst && pick(monthFirst[2], monthFirst[1], monthFirst[3])) || "";
    }
    // A venue is a name: it starts with a capital letter, after "at", "al", "au", "en el" and the like.
    const venue = words.match(/(?:^|\s)(?:at|al|allo|alla|all'|au|aux|à|chez|en|presso)\s?((?:(?:the|la|le|l'|el|il|lo|los|las|les)\s?)?[A-Z][^,.!?\n]*?)(?=\s+(?:on|for|this|tonight|tomorrow|with|doors|il|le|el|per|pour|para|stasera|domani|ce soir|demain|esta noche|mañana|\d)(?:\s|$)|[,.!?\n]|$)/);
    if (venue && monthOf(plain(venue[1])) < 0) out.venue = venue[1].trim().slice(0, 160);
    const price = words.match(/(?:[$€£]\s?\d{1,4}(?:[.,]\d{2})?|\b\d{1,4}(?:[.,]\d{2})?\s?(?:€|£|euros?\b|dollars?\b))/); if (price) out.price = price[0].trim();
    const age = words.match(/(?:\b(?:1[2-9]|2[01])\s?\+|\+\s?(?:1[2-9]|2[01])\b|\ball ages\b)/i); if (age) out.age = age[0].trim();
    const doors = words.match(/\b(?:doors?|porte|portes|puertas)(?: open)?(?: at| alle| à| a las)?\s+(\d{1,2}(?:[:.h]\d{2})?\s?(?:[ap]\.?m\.?)?)/i); if (doors) out.doors = doors[1].trim();
    return out;
  }
  // The show: the typed day and venue first, else tonight's, else the next confirmed one.
  function pickShow(shows, asked, today = iso(new Date())) {
    const next = shows.filter(show => show.date >= today && show.state !== "Played"), near = show => plain(show.venue).replace(/^the /, "") === plain(asked.venue).replace(/^the /, "");
    if (asked.date || asked.venue) return next.find(show => (!asked.date || show.date === asked.date) && (!asked.venue || near(show))) || null;
    return next.find(show => show.date === today) || next.find(show => show.state === "Confirmed") || null;
  }

  // ----- Drawing. Every measure is a share of the flyer's own width and height, so the preview is the print. -----
  const INK = "#121418", PAPER = "#f6f1e7", COLOURS = { orange: "#ff7a45", yellow: "#ffd23f", pink: "#ff8fb8", blue: "#7cc7ff", green: "#7fdc8c" };
  // Words in a column: each piece wraps, and the whole column shrinks together until it fits its box. Returns the height used.
  function column(ctx, pieces, { x, y, width, height, align = "left", from = "top", grow = 1 }) {
    const list = pieces.filter(piece => piece && piece.text); let laid = [], total = 0;
    for (let scale = grow; scale > 0.12; scale *= 0.94) {
      laid = []; total = 0; let wide = false;
      for (const piece of list) {
        const size = piece.size * scale, lines = []; ctx.font = `${piece.weight} ${size}px ${piece.family}`;
        for (const word of piece.text.split(/\s+/)) { const last = lines.length ? `${lines[lines.length - 1]} ${word}` : word; if (lines.length && ctx.measureText(last).width <= width) lines[lines.length - 1] = last; else lines.push(word); if (ctx.measureText(word).width > width) wide = true; }
        laid.push({ ...piece, size, lines, gap: laid.length ? (piece.gap || 0) * scale : 0 }); total += lines.length * size * (piece.leading || 1.12) + laid[laid.length - 1].gap;
      }
      if (!wide && total <= height && laid.every(piece => piece.lines.length <= (piece.most || 2))) break;
    }
    ctx.textAlign = align; ctx.textBaseline = "alphabetic"; let at = from === "bottom" ? y + height - total : from === "middle" ? y + (height - total) / 2 : y; const left = align === "center" ? x + width / 2 : x;
    for (const piece of laid) { at += piece.gap; ctx.font = `${piece.weight} ${piece.size}px ${piece.family}`; ctx.fillStyle = piece.color; for (const line of piece.lines) { ctx.fillText(line, left, at + piece.size * 0.88); at += piece.size * (piece.leading || 1.12); } }
    return total;
  }
  function cover(ctx, image, x, y, width, height, focus) {
    const scale = Math.max(width / image.width, height / image.height), w = image.width * scale, h = image.height * scale;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, width, height); ctx.clip(); ctx.drawImage(image, x - (w - width) * focus, y - (h - height) * focus, w, h); ctx.restore();
  }
  // The logo as it was given: whole, never redrawn or recoloured. Returns its height.
  function mark(ctx, logo, x, y, width, height, align = "left") {
    if (!logo) return 0; const scale = Math.min(width / logo.width, height / logo.height), w = logo.width * scale, h = logo.height * scale;
    ctx.drawImage(logo, align === "right" ? x + width - w : align === "center" ? x + (width - w) / 2 : x, y, w, h); return h;
  }
  const BIG = '"DanzStak Event anton", Impact, sans-serif', MID = '"DanzStak Event oswald", "Arial Narrow", sans-serif', BOOK = '"DanzStak Event serif", Georgia, serif', SANS = "system-ui, -apple-system, Segoe UI, Arial, sans-serif";
  const LAYOUTS = [
    // 1. The photo fills the flyer, the words stand at the foot. Without one: wide stripes of the colour.
    function stage(ctx, w, h, m, f, art) {
      const u = Math.min(w, h * 0.8), inner = w - m * 2; ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
      if (art.photo) cover(ctx, art.photo, 0, 0, w, h, art.focus);
      else { ctx.save(); ctx.fillStyle = art.colour; const step = u * 0.2; for (let at = -h; at < w + h; at += step * 2) { ctx.beginPath(); ctx.moveTo(at, 0); ctx.lineTo(at + step, 0); ctx.lineTo(at + step - h * 0.6, h); ctx.lineTo(at - h * 0.6, h); ctx.fill(); } ctx.restore(); }
      const shade = ctx.createLinearGradient(0, h * 0.24, 0, h); shade.addColorStop(0, "rgba(10,11,14,0)"); shade.addColorStop(0.3, "rgba(10,11,14,.8)"); shade.addColorStop(1, "rgba(10,11,14,.95)"); ctx.fillStyle = shade; ctx.fillRect(0, h * 0.24, w, h * 0.76);
      mark(ctx, art.logo, m, m, inner * 0.4, h * 0.14);
      column(ctx, [{ text: f.act.toUpperCase(), size: u * 0.2, weight: 400, family: BIG, color: "#fff", leading: 1.06 }, { text: f.others, size: u * 0.046, weight: 700, family: SANS, color: "#fff", gap: u * 0.008 }, { text: f.date.toUpperCase(), size: u * 0.078, weight: 400, family: BIG, color: art.colour, gap: u * 0.026 }, { text: f.venue, size: u * 0.062, weight: 800, family: SANS, color: "#fff", gap: u * 0.014 }, { text: f.address, size: u * 0.036, weight: 600, family: SANS, color: "#fff" }, { text: f.details, size: u * 0.04, weight: 700, family: SANS, color: "#fff", gap: u * 0.018 }, { text: f.link, size: u * 0.034, weight: 600, family: SANS, color: "#fff", gap: u * 0.008 }],
        { x: m, y: h * 0.44, width: inner, height: h * 0.56 - m, from: "bottom" });
    },
    // 2. A block of colour under the picture, black letters in the middle. Without a photo the name is printed over and over.
    function block(ctx, w, h, m, f, art) {
      const u = Math.min(w, h * 0.8), top = h * 0.46, inner = w - m * 2; ctx.fillStyle = INK; ctx.fillRect(0, 0, w, h);
      if (art.photo) cover(ctx, art.photo, 0, 0, w, top, art.focus);
      else {
        ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, top); ctx.clip(); const size = top / 4; ctx.font = `700 ${size * 0.86}px ${MID}`; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = art.colour; const word = `${f.act.toUpperCase()}   `, run = word.repeat(Math.ceil((w * 2) / Math.max(1, ctx.measureText(word).width)) + 1);
        for (let row = 0; row < 4; row += 1) { ctx.globalAlpha = row % 2 ? 0.4 : 1; ctx.fillText(run, -row * u * 0.13, size * (row + 0.84)); } ctx.restore();
      }
      ctx.fillStyle = art.colour; ctx.fillRect(0, top, w, h - top); if (art.logo) mark(ctx, art.logo, m, m, inner, h * 0.1, "right");
      column(ctx, [{ text: f.act.toUpperCase(), size: u * 0.15, weight: 700, family: MID, color: INK, leading: 1.08 }, { text: f.others, size: u * 0.044, weight: 700, family: SANS, color: INK, gap: u * 0.004 }, { text: f.date, size: u * 0.066, weight: 700, family: MID, color: INK, gap: u * 0.022 }, { text: f.venue.toUpperCase(), size: u * 0.066, weight: 700, family: MID, color: INK, gap: u * 0.006 }, { text: f.address, size: u * 0.034, weight: 600, family: SANS, color: INK, gap: u * 0.006 }, { text: f.details, size: u * 0.04, weight: 800, family: SANS, color: INK, gap: u * 0.016 }, { text: f.link, size: u * 0.032, weight: 600, family: SANS, color: INK, gap: u * 0.008 }],
        { x: m, y: top + m * 0.6, width: inner, height: h - top - m * 1.6, align: "center", from: "middle", grow: 1.5 });
    },
    // 3. A printed bill on paper: the day as a huge number, book letters, a framed picture.
    function bill(ctx, w, h, m, f, art) {
      const u = Math.min(w, h * 0.8), inner = w - m * 2, line = Math.max(1, u * 0.006), pad = u * 0.035; ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = INK; ctx.lineWidth = line; ctx.strokeRect(m, m, inner, h - m * 2);
      const x = m + pad, width = inner - pad * 2, band = h * 0.36, y = m + pad, side = width * (art.photo ? 0.4 : 1); ctx.fillStyle = art.colour; ctx.fillRect(x, y, side, band);
      column(ctx, [{ text: f.weekday.toUpperCase(), size: u * 0.05, weight: 700, family: SANS, color: INK, most: 1 }, { text: f.day, size: band * 0.66, weight: 700, family: BOOK, color: INK, leading: 0.98, most: 1 }, { text: f.month.toUpperCase(), size: u * 0.06, weight: 700, family: SANS, color: INK, most: 1 }], { x: x + pad * 0.4, y: y + band * 0.04, width: side - pad * 0.8, height: band * 0.92, align: "center", from: "middle" });
      if (art.photo) cover(ctx, art.photo, x + side + pad * 0.6, y, width - side - pad * 0.6, band, art.focus);
      const under = y + band + pad, foot = h - m - pad, logo = art.logo ? mark(ctx, art.logo, x, foot - h * 0.09, width, h * 0.09, "right") + pad * 0.5 : 0;
      column(ctx, [{ text: f.act, size: u * 0.15, weight: 700, family: BOOK, color: INK, leading: 1.04 }, { text: f.others, size: u * 0.046, weight: 700, family: BOOK, color: INK, gap: u * 0.008 }, { text: f.venue, size: u * 0.066, weight: 700, family: BOOK, color: INK, gap: u * 0.03 }, { text: f.address, size: u * 0.036, weight: 600, family: SANS, color: INK, gap: u * 0.004 }, { text: f.details, size: u * 0.04, weight: 700, family: SANS, color: INK, gap: u * 0.02 }, { text: f.link, size: u * 0.034, weight: 600, family: SANS, color: INK, gap: u * 0.008 }],
        { x, y: under, width, height: foot - under - logo, grow: 1.7 });
    }
  ];
  // size: a row of event-art's SIZES; share: 1 for the real thing, less for a preview.
  function draw(canvas, layout, facts, art, size, share = 1) {
    const [, , fullWidth, fullHeight, print] = size, w = Math.round(fullWidth * share), h = Math.round(fullHeight * share), ctx = canvas.getContext("2d"); canvas.width = w; canvas.height = h;
    LAYOUTS[layout](ctx, w, h, print ? Math.round(8 / 25.4 * 300 * share) : Math.round(w * 0.055), facts, art); return canvas;
  }
  // Three different flyers each 24 hours (owner 18 Dec 2026); changing one of them is always free. Kept on this device.
  function allowed(made, key, now = Date.now()) {
    const recent = (Array.isArray(made) ? made : []).filter(item => item && now - item.at < 86400000); if (recent.some(item => item.key === key)) return recent;
    return recent.length >= 3 ? null : [...recent, { key, at: now }];
  }
  if (typeof module === "object" && module.exports) { module.exports = { WORDS, readAsk, pickShow, allowed, column, LAYOUTS, COLOURS, INK, PAPER }; return; }

  const API = "https://api.danzstak.com", main = document.getElementById("flMain"), say = document.getElementById("flSay"), tools = window.danzstakCardTools, kit = window.danzstakEventArt;
  let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* no storage */ }
  const lang = [saved, ...(navigator.languages || [])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en", t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all); document.documentElement.lang = lang;
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; }, tell = text => { say.textContent = text; };
  const go = "ds-btn ds-btn--go", quiet = "ds-btn ds-btn--quiet", button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", () => run(node)); return node; };
  const section = (heading, ...parts) => { const node = el("section", "num-section"); node.append(el("h2", "", heading), ...parts.filter(Boolean)); return node; };
  const get = async path => { const response = await fetch(API + path, { credentials: "include", cache: "no-store", signal: AbortSignal.timeout(15000) }); return { status: response.status, data: await response.json().catch(() => ({})) }; };
  const facts = { act: "", others: "", date: "", doors: "", venue: "", address: "", price: "", age: "", link: "" }, art = { photo: null, logo: null, colour: COLOURS.orange, focus: 0.4 };
  const FIELDS = [["act", "Act", 80], ["others", "Also playing", 160], ["date", "Date", 0, "date"], ["doors", "Doors", 20], ["venue", "Venue", 160], ["address", "Address or town", 200], ["price", "Price", 60], ["age", "Age limit", 30], ["link", "Tickets", 120]], HINTS = { price: "For example: $10 at the door", age: "For example: 21+" };
  let shows = [], showKey = "", chosen = -1, size = kit.SIZES[0], redraw = () => {};
  const at = () => new Date(`${facts.date}T12:00:00`), part = options => facts.date ? new Intl.DateTimeFormat(lang, options).format(at()) : "", ready = () => Boolean(facts.act.trim() && facts.date && facts.venue.trim());
  const clock = value => /^\d{2}:\d{2}$/.test(value) ? new Intl.DateTimeFormat(lang === "en" ? navigator.language : lang, { hour: "numeric", minute: "2-digit" }).format(new Date(`2000-01-01T${value}:00`)) : value;
  const shown = () => { const f = Object.fromEntries(Object.entries(facts).map(([key, value]) => [key, value.trim()])); return { act: f.act, others: f.others ? t("with {names}", { names: f.others }) : "", date: part({ weekday: "long", day: "numeric", month: "long" }), weekday: part({ weekday: "long" }), day: f.date ? String(at().getDate()) : "", month: part({ month: "long" }), venue: f.venue, address: f.address, details: [f.doors && t("Doors {time}", { time: f.doors }), f.price, f.age].filter(Boolean).join(" · "), link: f.link ? t("Tickets: {link}", { link: f.link.replace(/^https:\/\/(?:www\.)?/, "").replace(/\/$/, "") }) : "" }; };
  const describe = () => { const f = shown(); return [f.act, f.others, f.date, f.venue, f.address, f.details, f.link].filter(Boolean).join(", "); };
  function useShow(show) { showKey = show?.key || ""; for (const key of ["date", "doors", "venue", "address", "link"]) facts[key] = ""; if (!show) return; Object.assign(facts, { date: show.date, venue: show.venue, address: show.address || show.town || "", doors: clock(show.doors || ""), link: show.ticketUrl || "" }); }
  function box([key, name, most, type = "text"]) {
    const label = el("label", "num-field"), input = el("input"); input.type = type; input.id = `fl-${key}`; if (most) input.maxLength = most; input.value = facts[key]; if (HINTS[key]) input.placeholder = t(HINTS[key]); input.autocomplete = "off";
    input.addEventListener("input", () => { facts[key] = input.value; redraw(); }); label.append(el("span", "", t(name)), input); return label;
  }
  function whichShow() {
    if (!shows.length) return null; const label = el("label", "num-field"), select = el("select"); select.id = "flShow";
    for (const show of shows) { const option = el("option", "", `${new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(`${show.date}T12:00:00`))} · ${show.venue}`); option.value = show.key; select.append(option); }
    const other = el("option", "", t("Another show")); other.value = ""; select.append(other); select.value = showKey;
    select.addEventListener("change", () => { useShow(shows.find(show => show.key === select.value)); chosen = -1; render(); document.getElementById(ready() ? "flShow" : "fl-date")?.focus(); }); label.append(el("span", "", t("Which show?")), select); return label;
  }
  function signIn() {
    const join = el("a", go, t("Join DanzStak free")), login = el("a", quiet, t("Log In")), row = el("div", "num-pills"); join.href = "/?src=flyer"; login.href = "/";
    for (const link of [join, login]) link.addEventListener("click", () => { try { sessionStorage.setItem("danzstak_return_to", "/flyer.html"); } catch { /* they land in Mix */ } });
    row.append(join, login); main.replaceChildren(section(t("Your flyer"), el("p", "num-note", t("Log in to make your flyer.")), row));
  }
  // Part of the paid Sigmund (owner 26 Dec 2026: "this will be a paid feature of sigmund", "in the monthly plan"): the server says who has it.
  const closed = () => main.replaceChildren(section(t("Your flyer"), el("p", "num-note", t("Flyers are part of the paid Sigmund, which isn't on sale yet. Ask Sigmund for your flyer's words: he writes them for you now."))));
  const top = () => el("p", "fl-free", t("Three flyers to choose from"));
  function askFor() {
    redraw = () => {}; const alert = el("p", "num-warn"); alert.setAttribute("role", "alert"); alert.hidden = true;
    main.replaceChildren(top(), section(t("What Sigmund needs"), el("p", "num-note", t("Fill this in and your three flyers are ready.")), whichShow(), ...FIELDS.filter(([key]) => !["others", "link"].includes(key)).map(box), alert, button(go, t("Show my three flyers"), () => { if (ready()) { render(); window.scrollTo(0, 0); main.focus({ preventScroll: true }); return; } alert.textContent = t("Add the act, the date and the venue first."); alert.hidden = false; document.getElementById(`fl-${["act", "date", "venue"].find(key => !facts[key].trim())}`).focus(); })));
  }
  function three() {
    const grid = el("div", "fl-three"), missing = [["doors", "doors"], ["address", "address"], ["price", "price"], ["age", "age limit"]].filter(([key]) => !facts[key].trim()).map(([, name]) => t(name)), canvases = LAYOUTS.map((layout, index) => {
      const canvas = el("canvas"), pick = button("fl-pick", "", () => { chosen = index; render(); window.scrollTo(0, 0); main.focus({ preventScroll: true }); }); pick.setAttribute("aria-label", `${t("Flyer {n}", { n: index + 1 })}: ${describe()}`); canvas.setAttribute("aria-hidden", "true"); pick.append(canvas, el("span", "", t("Flyer {n}", { n: index + 1 }))); grid.append(pick); return canvas;
    });
    redraw = () => canvases.forEach((canvas, index) => draw(canvas, index, shown(), art, kit.SIZES[0], 0.7)); redraw();
    main.replaceChildren(top(), section(t("Pick the one you like"), whichShow(), el("p", "num-note", t("Tap a flyer to finish it.")), missing.length ? el("p", "num-small", t("Not on it yet: {list}. Add them under the flyer you pick.", { list: missing.join(", ") })) : null, grid));
  }
  async function file() {
    const canvas = draw(el("canvas"), chosen, shown(), art, size), jpeg = await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("No picture")), "image/jpeg", 0.92)), print = size[4], blob = print ? kit.pdfOf(new Uint8Array(await jpeg.arrayBuffer()), size[2], size[3], print) : jpeg;
    const name = plain(facts.act).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "flyer"; return new File([blob], `${name}-${facts.date}-${size[0]}.${print ? "pdf" : "jpg"}`, { type: print ? "application/pdf" : "image/jpeg" });
  }
  // Counted when a flyer leaves the page: the same show and act is the same flyer.
  function count() {
    const key = plain([facts.act, facts.date, facts.venue].join("|")); let made = []; try { made = JSON.parse(localStorage.getItem("danzstak_flyers_made") || "[]"); } catch { /* none yet */ }
    const now = allowed(made, key); if (!now) { tell(t("You've made 3 flyers in 24 hours. You can still change those three; a new show opens up tomorrow.")); return false; } try { localStorage.setItem("danzstak_flyers_made", JSON.stringify(now)); } catch { /* not counted */ } return true;
  }
  const make = run => async pressed => { if (!ready()) { tell(t("Add the act, the date and the venue first.")); return; } if (!count()) return; pressed.disabled = true; try { await run(await file()); } catch (error) { if (error?.name !== "AbortError") tell(t("The flyer couldn't be made. Try again.")); } pressed.disabled = false; };
  const download = made => { const link = el("a"); link.href = URL.createObjectURL(made); link.download = made.name; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 30000); tell(t("Your flyer is saved on your device.")); };
  // Create event opens with this flyer, the name, the day and the venue in it (events-page.js); the member checks and publishes.
  const forEvent = async () => { const poster = size; size = kit.SIZES[2]; try { const made = await file(), cache = await caches.open("danzstak-flyer"); await cache.put("/flyer-for-event", new Response(made, { headers: { "content-type": made.type } })); sessionStorage.setItem("danzstak_flyer_event", JSON.stringify({ title: facts.act.trim(), date: facts.date, venue: facts.venue.trim(), address: facts.address.trim(), lineup: facts.others.trim() })); location.assign("/feed.html?view=events"); } finally { size = poster; } };
  function pills(name, options, on, choose) {
    const row = el("div", "num-pills"); row.setAttribute("role", "group"); row.setAttribute("aria-label", name);
    for (const [key, label, colour] of options) { const pill = button(`num-pill${colour ? " fl-colour" : ""}`, label, () => { for (const node of row.children) node.setAttribute("aria-pressed", String(node === pill)); choose(key); }); if (colour) pill.dataset.colour = key; pill.setAttribute("aria-pressed", String(on === key)); row.append(pill); }
    return row;
  }
  function pictures() {
    const tick = el("input"), label = el("label", "fl-tick"), row = el("div", "num-pills"), move = el("label", "num-field"), range = el("input"); tick.type = "checkbox"; tick.id = "flMine"; label.append(tick, el("span", "", t("These pictures are mine to use, or I have permission")));
    const upload = (name, key) => {
      const input = el("input"), press = button(quiet, t(name), () => { if (!tick.checked) { tell(t("Tick the box first: the pictures must be yours to use.")); tick.focus(); return; } input.click(); }); input.type = "file"; input.accept = "image/jpeg,image/png,image/webp"; input.hidden = true; input.id = `fl-file-${key}`;
      input.addEventListener("change", async () => { const picked = input.files?.[0]; input.value = ""; if (!picked) return; try { if (!/^image\/(jpeg|png|webp)$/.test(picked.type) || picked.size > 15 * 1024 * 1024) throw new Error("type"); art[key] = await createImageBitmap(picked); tell(""); show(); } catch { tell(t("Use a JPEG, PNG or WebP picture under 15 MB.")); } }); row.append(press, input);
    };
    const none = (name, key) => { const node = button(quiet, t(name), () => { art[key] = null; show(); }); row.append(node); return node; };
    upload("Change the photo", "photo"); const noPhoto = none("No photo", "photo"); upload("Change the logo", "logo"); const noLogo = none("No logo", "logo");
    range.type = "range"; range.min = "0"; range.max = "100"; range.value = String(Math.round(art.focus * 100)); range.id = "flMove"; range.addEventListener("input", () => { art.focus = Number(range.value) / 100; redraw(); }); move.append(el("span", "", t("Move the photo")), range);
    const show = () => { noPhoto.hidden = move.hidden = !art.photo; noLogo.hidden = !art.logo; redraw(); }; noPhoto.hidden = move.hidden = !art.photo; noLogo.hidden = !art.logo; return section(t("Photo and logo"), label, row, move);
  }
  function finish() {
    const canvas = el("canvas", "fl-big"), note = el("p", "num-small", t("Print sizes come as a PDF with 3 mm of bleed for the print shop.")), actions = el("div", "num-pills"); canvas.setAttribute("role", "img"); let waiting = 0;
    const paint = () => { waiting = 0; draw(canvas, chosen, shown(), art, size, Math.min(1, 1080 / size[2])); canvas.setAttribute("aria-label", `${t("Flyer {n}", { n: chosen + 1 })}: ${describe()}`); note.hidden = !size[4]; }; redraw = () => { if (!waiting) waiting = requestAnimationFrame(paint); }; paint();
    actions.append(button(go, t("Download"), make(download))); if (navigator.canShare?.({ files: [new File([""], "f.jpg", { type: "image/jpeg" })] })) actions.append(button(quiet, t("Share"), make(made => navigator.share({ files: [made] })))); actions.append(button(quiet, t("Use it for my event"), make(forEvent)));
    const names = { square: "Square", story: "Story", poster: "Poster", a4: "Print A4", letter: "Print US letter" };
    main.replaceChildren(button(`${quiet} fl-all`, t("See all three"), () => { chosen = -1; render(); main.focus({ preventScroll: true }); }), canvas, actions, section(t("Size"), pills(t("Size"), kit.SIZES.map(row => [row[0], t(names[row[0]])]), size[0], key => { size = kit.SIZES.find(row => row[0] === key); redraw(); }), note),
      section(t("Words on the flyer"), el("p", "num-small", t("Leave a box empty and it stays off the flyer.")), ...FIELDS.map(box)), section(t("Colour"), pills(t("Colour"), [["orange", "Orange"], ["yellow", "Yellow"], ["pink", "Pink"], ["blue", "Blue"], ["green", "Green"]].map(([key, name]) => [key, t(name), true]), Object.keys(COLOURS).find(key => COLOURS[key] === art.colour), key => { art.colour = COLOURS[key]; redraw(); })), pictures());
  }
  function render() { if (!ready() && chosen < 0) askFor(); else if (chosen < 0) three(); else finish(); }

  async function start() {
    document.getElementById("flTitle").textContent = t("Your flyer"); document.title = `${t("Your flyer")} | DanzStak`; document.getElementById("flBack").setAttribute("aria-label", t("Back"));
    let words = ""; try { words = String(sessionStorage.getItem("danzstak_flyer_words") || "").slice(0, 600); } catch { /* no storage */ }
    const plan = await get("/sigmund"); if (plan.status === 401) { signIn(); return; } if (plan.status !== 200) throw new Error("Unavailable"); if (plan.data.flyers !== true) { closed(); return; }
    const none = { status: 0, data: {} }, [epk, book] = await Promise.all([get("/epk").catch(() => none), get("/booking-pipeline").catch(() => none), ...["anton", "oswald", "serif"].map(key => kit.loadFont(key))]);
    if (epk.status === 401 || book.status === 401) { signIn(); return; } try { sessionStorage.removeItem("danzstak_flyer_words"); } catch { /* no storage */ }
    const press = epk.data.kit || {}, https = value => /^https:\/\//.test(value || "") ? value : "", images = (Array.isArray(press.media) ? press.media : []).filter(item => String(item?.contentType || "").startsWith("image/")), of = item => https(item?.url) || https(item?.previewUrl);
    const heroes = [https(press.heroImage), of(images.find(item => item.featured)), of(images.find(item => item.role === "press-photo"))], logos = [https(press.logoImage), of(images.find(item => item.role === "logo"))];
    const first = async list => { for (const url of list) { const image = url && await tools.picture(url); if (image) return image; } return null; }; [art.photo, art.logo] = await Promise.all([first(heroes), first(logos)]);
    const today = iso(new Date()), asked = readAsk(words); shows = window.danzstakGigCalendar.entries(book.data).filter(show => show.date >= today && show.state !== "Played").slice(0, 60); facts.act = String(press.artistName || book.data.artist?.name || "").trim();
    useShow(pickShow(shows, asked, today)); for (const [key, value] of Object.entries(asked)) if (value) facts[key] = value;
    // From the show pack: its show, with the words typed there.
    try { const pack = JSON.parse(sessionStorage.getItem("danzstak_flyer_show") || "null"); sessionStorage.removeItem("danzstak_flyer_show"); if (pack) { useShow(shows.find(show => show.key === pack.key)); for (const key of ["act", "date", "venue", "address", "price", "link"]) if (typeof pack[key] === "string") facts[key] = pack[key]; facts.doors = clock(String(pack.doors || "")); } } catch { /* they pick it here */ }
    render();
  }
  start().catch(() => { tell(t("The flyer couldn't be made. Try again.")); });
})();
