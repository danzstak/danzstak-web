"use strict";
// The papers in the show pack (owner 26 Dec 2026: "Build the show pack"; docs/tasks/82-show-pack.md): a simple show agreement, a
// show-day sheet and three posts, made from one show's own facts. No AI writes them: what nobody gave is a line to fill in by
// hand, never a guess. Words in English, Italian, French and Spanish. Pure: the page draws what comes back, the tests read it.
(() => {
  const BLANK = "______________";
  const DOCS = {
    en: {
      contract: "Show agreement", sheet: "Show-day sheet", between: "Who it is between", artist: "The act", buyer: "The venue or promoter", show: "The show", date: "Date", venue: "Venue", address: "Address", loadIn: "Load-in", soundcheck: "Soundcheck", doors: "Doors", setTime: "On stage", setLength: "Set length", contact: "Contact on the day",
      pay: "The pay", fee: "The venue pays the act {fee}.", door: "The venue pays the act {door}% of the ticket money taken at the show.", both: "The venue pays the act {fee}, plus {door}% of the ticket money taken at the show.", deposit: "Paid ahead: {deposit}. It counts towards the fee.", balance: "The rest is paid: {when}.", count: "The venue shows the act the ticket count and the money taken on the night.",
      merch: "Merch", merchAll: "The act sells its own merch and keeps all the money.", merchCut: "The act sells its own merch. The venue keeps {cut}% of it.", merchBlank: "The act sells its own merch. The venue's share, if any: {cut}%.",
      provides: "What the venue provides", recording: "Recording", recordingText: "Nobody sells or broadcasts a recording of the show without the act's written yes. Fans' phone clips are fine.",
      cancel: "If the show is called off", cancelVenue: "If the venue calls it off less than {days} days before the show, it pays the act {percent}% of the fee.", cancelAct: "If the act calls it off, it gives back what was paid ahead.", cancelForce: "If neither side could help it (illness, storm, an order from the authorities), nobody pays, what was paid ahead goes back, and both look for a new date.",
      changes: "Changes", changesText: "A change counts only when both sides agree to it in writing. An email is enough.", law: "Where a court would decide", signed: "Signed", name: "Name", signature: "Signature",
      foot: "Made with DanzStak, which is not part of this agreement.", sheetFoot: "Made with DanzStak.", times: "Times", where: "Where", knows: "Good to know", brings: "The venue provides", minutes: "{n} minutes",
      posts: ["{act} live at {venue}, {date}.{doors}{price}{link}", "{weekday}: {act} at {venue}.{doors} Bring someone.{link}", "Tonight. {act}, {venue}.{doors}{link}"], doorsBit: " Doors {time}.", priceBit: " {price}.", linkBit: " Tickets: {link}"
    },
    it: {
      contract: "Accordo per il concerto", sheet: "Foglio della serata", between: "Tra chi è", artist: "L'artista", buyer: "Il locale o l'organizzatore", show: "Il concerto", date: "Data", venue: "Locale", address: "Indirizzo", loadIn: "Arrivo e scarico", soundcheck: "Soundcheck", doors: "Apertura porte", setTime: "Sul palco", setLength: "Durata del set", contact: "Contatto per la serata",
      pay: "Il compenso", fee: "Il locale paga all'artista {fee}.", door: "Il locale paga all'artista il {door}% dell'incasso dei biglietti della serata.", both: "Il locale paga all'artista {fee}, più il {door}% dell'incasso dei biglietti della serata.", deposit: "Acconto: {deposit}. Fa parte del compenso.", balance: "Il resto si paga: {when}.", count: "Il locale mostra all'artista il conteggio dei biglietti e l'incasso della serata.",
      merch: "Merch", merchAll: "L'artista vende il proprio merch e tiene tutto l'incasso.", merchCut: "L'artista vende il proprio merch. Il locale trattiene il {cut}%.", merchBlank: "L'artista vende il proprio merch. Quota del locale, se prevista: {cut}%.",
      provides: "Cosa mette a disposizione il locale", recording: "Registrazioni", recordingText: "Nessuno vende o trasmette una registrazione del concerto senza il sì scritto dell'artista. I video dei fan con il telefono vanno bene.",
      cancel: "Se il concerto salta", cancelVenue: "Se il locale annulla meno di {days} giorni prima del concerto, paga all'artista il {percent}% del compenso.", cancelAct: "Se annulla l'artista, restituisce l'acconto.", cancelForce: "Se non dipende da nessuno dei due (malattia, maltempo, ordine delle autorità), nessuno paga, l'acconto torna indietro e si cerca insieme una nuova data.",
      changes: "Modifiche", changesText: "Una modifica vale solo se entrambi la accettano per iscritto. Basta un'email.", law: "Tribunale competente", signed: "Firme", name: "Nome", signature: "Firma",
      foot: "Fatto con DanzStak, che non è parte di questo accordo.", sheetFoot: "Fatto con DanzStak.", times: "Orari", where: "Dove", knows: "Buono a sapersi", brings: "Il locale mette a disposizione", minutes: "{n} minuti",
      posts: ["{act} dal vivo: {venue}, {date}.{doors}{price}{link}", "{weekday}: {act}, {venue}.{doors} Porta qualcuno.{link}", "Stasera. {act}, {venue}.{doors}{link}"], doorsBit: " Porte alle {time}.", priceBit: " {price}.", linkBit: " Biglietti: {link}"
    },
    fr: {
      contract: "Accord pour le concert", sheet: "Feuille de route du concert", between: "Entre qui", artist: "L'artiste", buyer: "La salle ou l'organisateur", show: "Le concert", date: "Date", venue: "Salle", address: "Adresse", loadIn: "Arrivée et déchargement", soundcheck: "Balances", doors: "Ouverture des portes", setTime: "Sur scène", setLength: "Durée du set", contact: "Contact sur place",
      pay: "Le cachet", fee: "La salle paie à l'artiste {fee}.", door: "La salle paie à l'artiste {door} % de la billetterie du concert.", both: "La salle paie à l'artiste {fee}, plus {door} % de la billetterie du concert.", deposit: "Acompte : {deposit}. Il fait partie du cachet.", balance: "Le reste est payé : {when}.", count: "La salle montre à l'artiste le nombre de billets et la recette du soir.",
      merch: "Merch", merchAll: "L'artiste vend son merch et garde toute la recette.", merchCut: "L'artiste vend son merch. La salle garde {cut} %.", merchBlank: "L'artiste vend son merch. Part de la salle, s'il y en a une : {cut} %.",
      provides: "Ce que la salle fournit", recording: "Enregistrement", recordingText: "Personne ne vend ni ne diffuse un enregistrement du concert sans le oui écrit de l'artiste. Les vidéos des fans au téléphone sont permises.",
      cancel: "Si le concert est annulé", cancelVenue: "Si la salle annule moins de {days} jours avant le concert, elle paie à l'artiste {percent} % du cachet.", cancelAct: "Si l'artiste annule, il rend l'acompte.", cancelForce: "Si personne n'y peut rien (maladie, tempête, décision des autorités), personne ne paie, l'acompte est rendu et on cherche ensemble une nouvelle date.",
      changes: "Changements", changesText: "Un changement ne compte que si les deux l'acceptent par écrit. Un e-mail suffit.", law: "Tribunal compétent", signed: "Signatures", name: "Nom", signature: "Signature",
      foot: "Fait avec DanzStak, qui n'est pas partie à cet accord.", sheetFoot: "Fait avec DanzStak.", times: "Horaires", where: "Où", knows: "Bon à savoir", brings: "La salle fournit", minutes: "{n} minutes",
      posts: ["{act} en concert : {venue}, {date}.{doors}{price}{link}", "{weekday} : {act}, {venue}.{doors} Viens avec quelqu'un.{link}", "Ce soir. {act}, {venue}.{doors}{link}"], doorsBit: " Portes à {time}.", priceBit: " {price}.", linkBit: " Billets : {link}"
    },
    es: {
      contract: "Acuerdo para el concierto", sheet: "Hoja del día del concierto", between: "Entre quiénes", artist: "El artista", buyer: "La sala o el organizador", show: "El concierto", date: "Fecha", venue: "Sala", address: "Dirección", loadIn: "Llegada y descarga", soundcheck: "Prueba de sonido", doors: "Apertura de puertas", setTime: "En el escenario", setLength: "Duración", contact: "Contacto ese día",
      pay: "El pago", fee: "La sala paga al artista {fee}.", door: "La sala paga al artista el {door} % de la taquilla del concierto.", both: "La sala paga al artista {fee}, más el {door} % de la taquilla del concierto.", deposit: "Anticipo: {deposit}. Forma parte del pago.", balance: "El resto se paga: {when}.", count: "La sala enseña al artista el recuento de entradas y la taquilla de esa noche.",
      merch: "Merch", merchAll: "El artista vende su merch y se queda con todo el dinero.", merchCut: "El artista vende su merch. La sala se queda con el {cut} %.", merchBlank: "El artista vende su merch. Parte de la sala, si la hay: {cut} %.",
      provides: "Lo que pone la sala", recording: "Grabaciones", recordingText: "Nadie vende ni emite una grabación del concierto sin el sí por escrito del artista. Los vídeos de los fans con el móvil están bien.",
      cancel: "Si se cancela el concierto", cancelVenue: "Si la sala cancela menos de {days} días antes del concierto, paga al artista el {percent} % del pago acordado.", cancelAct: "Si cancela el artista, devuelve el anticipo.", cancelForce: "Si nadie tiene la culpa (enfermedad, temporal, orden de las autoridades), nadie paga, se devuelve el anticipo y se busca juntos otra fecha.",
      changes: "Cambios", changesText: "Un cambio solo vale si los dos lo aceptan por escrito. Basta un correo.", law: "Juzgado competente", signed: "Firmas", name: "Nombre", signature: "Firma",
      foot: "Hecho con DanzStak, que no es parte de este acuerdo.", sheetFoot: "Hecho con DanzStak.", times: "Horarios", where: "Dónde", knows: "Bueno saberlo", brings: "La sala pone", minutes: "{n} minutos",
      posts: ["{act} en directo: {venue}, {date}.{doors}{price}{link}", "{weekday}: {act}, {venue}.{doors} Trae a alguien.{link}", "Esta noche. {act}, {venue}.{doors}{link}"], doorsBit: " Puertas a las {time}.", priceBit: " {price}.", linkBit: " Entradas: {link}"
    }
  };
  const put = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => values[key] ?? all);
  const clean = value => String(value ?? "").trim();
  const number = (value, most) => { const text = clean(value).replace(",", "."), n = Number(text); return text && Number.isFinite(n) && n >= 0 && n <= most ? n : null; };
  const words = lang => DOCS[lang] || DOCS.en;
  const day = (lang, date, options = { weekday: "long", day: "numeric", month: "long", year: "numeric" }) => /^\d{4}-\d{2}-\d{2}$/.test(date || "") ? new Intl.DateTimeFormat(lang, { ...options, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`)) : "";
  const clock = (lang, value) => /^\d{2}:\d{2}$/.test(value || "") ? new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(new Date(`2000-01-01T${value}:00Z`)) : "";
  function money(lang, amount, currency) {
    const n = number(amount, 10000000); if (!n) return ""; const code = /^[A-Z]{3}$/.test(currency || "") ? currency : "USD";
    try { return new Intl.NumberFormat(lang, { style: "currency", currency: code, currencyDisplay: "code", minimumFractionDigits: n % 1 ? 2 : 0 }).format(n).replace(/\u00a0/g, " "); } catch { return `${n} ${code}`; }
  }
  const lines = value => clean(value).split(/\n+/).map(line => line.trim()).filter(Boolean);
  const minutes = (d, value) => { const n = number(value, 600); return n ? put(d.minutes, { n }) : ""; };

  // Both come back as { title, parts: [{ heading, rows: [[label, value]], text: [] , sign }], foot }.
  function contract(lang, f) {
    const d = words(lang), or = value => value || BLANK, kind = ["fee", "door", "both"].includes(f.payKind) ? f.payKind : "fee", door = number(f.door, 100), cut = number(f.merchCut, 100), days = number(f.cancelDays, 365), percent = number(f.cancelPercent, 100), deposit = money(lang, f.deposit, f.currency);
    const pay = [put(d[kind], { fee: or(money(lang, f.fee, f.currency)), door: or(door === null ? "" : String(door)) })];
    if (deposit) pay.push(put(d.deposit, { deposit })); pay.push(put(d.balance, { when: or(clean(f.payWhen)) })); if (kind !== "fee") pay.push(d.count);
    return { title: d.contract, foot: d.foot, parts: [
      { heading: d.between, rows: [[d.artist, or(clean(f.act))], [d.buyer, or(clean(f.buyer))]] },
      { heading: d.show, rows: [[d.date, or(day(lang, f.date))], [d.venue, or(clean(f.venue))], [d.address, or(clean(f.address))], [d.loadIn, or(clock(lang, f.loadIn))], [d.soundcheck, or(clock(lang, f.soundcheck))], [d.doors, or(clock(lang, f.doors))], [d.setTime, or(clock(lang, f.setTime))], [d.setLength, or(minutes(d, f.setLength))]] },
      { heading: d.pay, text: pay },
      { heading: d.provides, text: lines(f.provides).length ? lines(f.provides) : [BLANK] },
      { heading: d.merch, text: [cut === null ? put(d.merchBlank, { cut: BLANK }) : cut === 0 ? d.merchAll : put(d.merchCut, { cut })] },
      { heading: d.recording, text: [d.recordingText] },
      { heading: d.cancel, text: [...(kind === "door" ? [] : [put(d.cancelVenue, { days: or(days === null ? "" : String(days)), percent: or(percent === null ? "" : String(percent)) })]), ...(deposit ? [d.cancelAct] : []), d.cancelForce] },
      { heading: d.changes, text: [d.changesText] }, { heading: d.law, text: [or(clean(f.law))] },
      { heading: d.signed, sign: [d.artist, d.buyer].map(who => [who, d.name, d.signature, d.date]) }
    ] };
  }
  // For the whole crew, so the money never goes on it. What isn't known stays off.
  function sheet(lang, f) {
    const d = words(lang), known = rows => rows.filter(([, value]) => value);
    return { title: d.sheet, foot: d.sheetFoot, parts: [
      { heading: [clean(f.act), day(lang, f.date)].filter(Boolean).join(" · "), rows: [] },
      { heading: d.where, rows: known([[d.venue, clean(f.venue)], [d.address, clean(f.address)], [d.contact, clean(f.contact)]]) },
      { heading: d.times, rows: known([[d.loadIn, clock(lang, f.loadIn)], [d.soundcheck, clock(lang, f.soundcheck)], [d.doors, clock(lang, f.doors)], [d.setTime, clock(lang, f.setTime)], [d.setLength, minutes(d, f.setLength)]]) },
      { heading: d.brings, text: lines(f.provides) }, { heading: d.knows, text: lines(f.notes) }
    ].filter((part, index) => !index || part.rows?.length || part.text?.length) };
  }
  // When it's announced, the week of the show, and the day itself.
  function posts(lang, f) {
    const d = words(lang), time = clock(lang, f.doors), link = /^https:\/\/\S+$/.test(clean(f.link)) ? clean(f.link) : "", weekday = day(lang, f.date, { weekday: "long" });
    const values = { act: clean(f.act), venue: clean(f.venue), date: day(lang, f.date, { weekday: "long", day: "numeric", month: "long" }), weekday: weekday.charAt(0).toLocaleUpperCase(lang) + weekday.slice(1), doors: time ? put(d.doorsBit, { time }) : "", price: clean(f.price) ? put(d.priceBit, { price: clean(f.price) }) : "", link: link ? put(d.linkBit, { link }) : "" };
    return d.posts.map(text => put(text, values));
  }
  const plainText = doc => [doc.title, ...doc.parts.flatMap(part => ["", part.heading, ...(part.rows || []).map(([label, value]) => `${label}: ${value}`), ...(part.text || []), ...(part.sign || []).flatMap(([who, ...rest]) => [who, ...rest.map(label => `${label}: ${BLANK}`)])]), "", doc.foot].join("\n");
  const kit = { BLANK, DOCS, contract, sheet, posts, plainText, number, clock, day };
  if (typeof module === "object" && module.exports) module.exports = kit; else window.danzstakShowDocs = kit;
})();
