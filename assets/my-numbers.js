"use strict";
// My Numbers (owner 2026-12-25; docs/tasks/68-my-numbers.md). Server: my-numbers.mjs, GET/POST /me/numbers.
// Two sources side by side, never added up: Bazaar orders, and what the artist says sold at a show. "--" is unknown, never 0.
(() => {
  const API = "https://api.danzstak.com", WORDS = {"it": {"My Numbers": "I miei numeri", "Back": "Indietro", "Sign in to see your numbers.": "Accedi per vedere i tuoi numeri.", "Log In": "Accedi", "Your numbers didn't load.": "I tuoi numeri non si sono caricati.", "Try again": "Riprova", "Records sold": "Dischi venduti", "{n} days": "{n} giorni", "Bazaar": "Bazaar", "At shows": "Ai concerti", "From paid Bazaar orders": "Dagli ordini pagati nel Bazaar", "Reported by the artist": "Dichiarati dall'artista", "up {n}% on the {d} days before": "+{n}% sui {d} giorni prima", "down {n}% on the {d} days before": "-{n}% sui {d} giorni prima", "same as the {d} days before": "come nei {d} giorni prima", "{from} to {to}. Days run on UTC time.": "Dal {from} al {to}. I giorni seguono l'ora UTC.", "Only you see these numbers.": "Solo tu vedi questi numeri.", "Test orders not counted: {n}": "Ordini di prova non contati: {n}", "You have more orders than this page can count. The Bazaar numbers here are too low.": "Hai più ordini di quanti questa pagina riesca a contare. I numeri del Bazaar qui sono troppo bassi.", "Sold by day. Use the left and right arrow keys to read each day.": "Venduti al giorno. Usa le frecce sinistra e destra per leggere ogni giorno.", "See the days": "Vedi i giorni", "Day": "Giorno", "Nothing sold in these days.": "Nessuna vendita in questi giorni.", "Releases": "Uscite", "Add a release": "Aggiungi un'uscita", "Add your records here, then match your Bazaar listings to them.": "Aggiungi qui i tuoi dischi, poi abbina i tuoi annunci del Bazaar.", "By format": "Per formato", "Vinyl": "Vinile", "CD": "CD", "Tape": "Cassetta", "Download": "Download", "Other": "Altro", "Your Bazaar listings": "I tuoi annunci nel Bazaar", "Which release is each one? Sales count once you match them.": "A quale uscita corrisponde ognuno? Le vendite contano dopo l'abbinamento.", "{n} sold in these days, not counted yet": "{n} venduti in questi giorni, non ancora contati", "Is this {title}, {format}?": "È {title}, {format}?", "Yes": "Sì", "Choose release": "Scegli l'uscita", "Not a record": "Non è un disco", "Not records ({n})": "Non sono dischi ({n})", "Undo": "Annulla", "Release": "Uscita", "New release": "Nuova uscita", "Format": "Formato", "Match": "Abbina", "Show sales": "Vendite ai concerti", "Add show sales": "Aggiungi vendite", "What sold at the merch table?": "Cosa hai venduto al banchetto?", "Another date": "Un'altra data", "Add a release first, then what you sold at the show.": "Prima aggiungi un'uscita, poi quello che hai venduto al concerto.", "No show sales added yet.": "Nessuna vendita ai concerti ancora.", "{n} sold": "{n} venduti", "Date": "Data", "Venue": "Locale", "City": "Città", "What you sold": "Cosa hai venduto", "Units": "Copie", "Add another line": "Aggiungi un'altra riga", "Save": "Salva", "Saved.": "Salvato.", "Delete": "Elimina", "Tap again to delete": "Tocca ancora per eliminare", "Deleted.": "Eliminato.", "Title": "Titolo", "Artist": "Artista", "Year": "Anno", "Label": "Etichetta", "Catalogue number": "Numero di catalogo", "Codes, if you have them": "Codici, se li hai", "UPC, {format}": "UPC, {format}", "ISRCs, one per line": "ISRC, uno per riga", "Bazaar listings for this release": "Annunci del Bazaar per questa uscita", "Remove": "Rimuovi", "Leave without saving?": "Uscire senza salvare?", "That didn't save. Check your connection and try again.": "Non salvato. Controlla la connessione e riprova.", "Add the release's title.": "Aggiungi il titolo dell'uscita.", "Check the year.": "Controlla l'anno.", "That UPC doesn't look right. Check the numbers under the barcode.": "Quell'UPC non sembra giusto. Controlla i numeri sotto il codice a barre.", "An ISRC doesn't look right. They look like USABC2600001.": "Un ISRC non sembra giusto. Sono fatti così: USABC2600001.", "Add the date and what you sold.": "Aggiungi la data e cosa hai venduto.", "That date hasn't happened yet.": "Quella data non è ancora arrivata.", "Choose the release and the format.": "Scegli l'uscita e il formato.", "Enter whole numbers, 1 to 9,999.": "Inserisci numeri interi, da 1 a 9.999.", "Your numbers changed on another device. Reload, then try again.": "I tuoi numeri sono cambiati su un altro dispositivo. Ricarica e riprova.", "That's more than one account can keep.": "È più di quanto un account possa conservare.", "That release is gone.": "Quell'uscita non c'è più.", "This release has show sales. Take it out of those first.": "Questa uscita ha vendite ai concerti. Prima toglila da lì.", "Those show sales are gone.": "Quelle vendite non ci sono più.", "You already added sales for this show. Open it to change them.": "Hai già aggiunto le vendite di questo concerto. Aprile per cambiarle.", "DanzStak Chart - Weekly": "DanzStak Chart - Weekly", "Put this release on the chart": "Metti questa uscita in classifica", "Take this release off the chart": "Togli questa uscita dalla classifica", "It's off. The chart is in The Signal, for anyone to see. If you turn it on, it shows the title, the artist's name, and how many sold that week on the Bazaar and at your shows.": "È spenta. La classifica è su The Signal e la vedono tutti. Se la attivi, mostra titolo, nome dell'artista e quante copie sono state vendute quella settimana nel Bazaar e ai tuoi concerti.", "It's on. The chart in The Signal can show this release's title, artist and weekly sales.": "È attiva. La classifica su The Signal può mostrare titolo, artista e vendite settimanali di questa uscita.", "Only Bazaar sales set the place, at most 4 for each buyer. If you take it off, it leaves past weeks too.": "Solo le vendite nel Bazaar decidono il posto, al massimo 4 per acquirente. Se la togli, sparisce anche dalle settimane passate.", "Add the artist's name first.": "Prima aggiungi il nome dell'artista."}, "fr": {"My Numbers": "Mes chiffres", "Back": "Retour", "Sign in to see your numbers.": "Connecte-toi pour voir tes chiffres.", "Log In": "Se connecter", "Your numbers didn't load.": "Tes chiffres ne se sont pas chargés.", "Try again": "Réessayer", "Records sold": "Disques vendus", "{n} days": "{n} jours", "Bazaar": "Bazaar", "At shows": "Aux concerts", "From paid Bazaar orders": "D'après les commandes payées du Bazaar", "Reported by the artist": "Déclarés par l'artiste", "up {n}% on the {d} days before": "+{n} % par rapport aux {d} jours d'avant", "down {n}% on the {d} days before": "-{n} % par rapport aux {d} jours d'avant", "same as the {d} days before": "comme les {d} jours d'avant", "{from} to {to}. Days run on UTC time.": "Du {from} au {to}. Les jours suivent l'heure UTC.", "Only you see these numbers.": "Toi seul vois ces chiffres.", "Test orders not counted: {n}": "Commandes de test non comptées : {n}", "You have more orders than this page can count. The Bazaar numbers here are too low.": "Tu as plus de commandes que cette page ne peut en compter. Les chiffres du Bazaar sont ici trop bas.", "Sold by day. Use the left and right arrow keys to read each day.": "Ventes par jour. Utilise les flèches gauche et droite pour lire chaque jour.", "See the days": "Voir les jours", "Day": "Jour", "Nothing sold in these days.": "Aucune vente sur ces jours.", "Releases": "Sorties", "Add a release": "Ajouter une sortie", "Add your records here, then match your Bazaar listings to them.": "Ajoute tes disques ici, puis associe tes annonces du Bazaar.", "By format": "Par format", "Vinyl": "Vinyle", "CD": "CD", "Tape": "Cassette", "Download": "Téléchargement", "Other": "Autre", "Your Bazaar listings": "Tes annonces du Bazaar", "Which release is each one? Sales count once you match them.": "À quelle sortie correspond chacune ? Les ventes comptent une fois associées.", "{n} sold in these days, not counted yet": "{n} vendus sur ces jours, pas encore comptés", "Is this {title}, {format}?": "Est-ce {title}, {format} ?", "Yes": "Oui", "Choose release": "Choisir la sortie", "Not a record": "Pas un disque", "Not records ({n})": "Pas des disques ({n})", "Undo": "Annuler", "Release": "Sortie", "New release": "Nouvelle sortie", "Format": "Format", "Match": "Associer", "Show sales": "Ventes aux concerts", "Add show sales": "Ajouter des ventes", "What sold at the merch table?": "Qu'as-tu vendu au stand ?", "Another date": "Une autre date", "Add a release first, then what you sold at the show.": "Ajoute d'abord une sortie, puis ce que tu as vendu au concert.", "No show sales added yet.": "Aucune vente en concert pour l'instant.", "{n} sold": "{n} vendus", "Date": "Date", "Venue": "Salle", "City": "Ville", "What you sold": "Ce que tu as vendu", "Units": "Exemplaires", "Add another line": "Ajouter une ligne", "Save": "Enregistrer", "Saved.": "Enregistré.", "Delete": "Supprimer", "Tap again to delete": "Touche encore pour supprimer", "Deleted.": "Supprimé.", "Title": "Titre", "Artist": "Artiste", "Year": "Année", "Label": "Label", "Catalogue number": "Numéro de catalogue", "Codes, if you have them": "Codes, si tu les as", "UPC, {format}": "UPC, {format}", "ISRCs, one per line": "ISRC, un par ligne", "Bazaar listings for this release": "Annonces du Bazaar pour cette sortie", "Remove": "Retirer", "Leave without saving?": "Quitter sans enregistrer ?", "That didn't save. Check your connection and try again.": "Non enregistré. Vérifie ta connexion et réessaie.", "Add the release's title.": "Ajoute le titre de la sortie.", "Check the year.": "Vérifie l'année.", "That UPC doesn't look right. Check the numbers under the barcode.": "Cet UPC semble incorrect. Vérifie les chiffres sous le code-barres.", "An ISRC doesn't look right. They look like USABC2600001.": "Un ISRC semble incorrect. Ils ressemblent à USABC2600001.", "Add the date and what you sold.": "Ajoute la date et ce que tu as vendu.", "That date hasn't happened yet.": "Cette date n'est pas encore passée.", "Choose the release and the format.": "Choisis la sortie et le format.", "Enter whole numbers, 1 to 9,999.": "Entre des nombres entiers, de 1 à 9 999.", "Your numbers changed on another device. Reload, then try again.": "Tes chiffres ont changé sur un autre appareil. Recharge puis réessaie.", "That's more than one account can keep.": "C'est plus qu'un compte ne peut garder.", "That release is gone.": "Cette sortie n'existe plus.", "This release has show sales. Take it out of those first.": "Cette sortie a des ventes en concert. Retire-la d'abord de celles-ci.", "Those show sales are gone.": "Ces ventes n'existent plus.", "You already added sales for this show. Open it to change them.": "Tu as déjà ajouté les ventes de ce concert. Ouvre-les pour les changer.", "DanzStak Chart - Weekly": "DanzStak Chart - Weekly", "Put this release on the chart": "Mettre cette sortie au classement", "Take this release off the chart": "Retirer cette sortie du classement", "It's off. The chart is in The Signal, for anyone to see. If you turn it on, it shows the title, the artist's name, and how many sold that week on the Bazaar and at your shows.": "C'est désactivé. Le classement est dans The Signal, visible par tous. Si tu l'actives, il montre le titre, le nom de l'artiste et combien se sont vendus cette semaine-là au Bazaar et à tes concerts.", "It's on. The chart in The Signal can show this release's title, artist and weekly sales.": "C'est activé. Le classement dans The Signal peut montrer le titre, l'artiste et les ventes de la semaine de cette sortie.", "Only Bazaar sales set the place, at most 4 for each buyer. If you take it off, it leaves past weeks too.": "Seules les ventes du Bazaar décident de la place, 4 au plus par acheteur. Si tu la retires, elle quitte aussi les semaines passées.", "Add the artist's name first.": "Ajoute d'abord le nom de l'artiste."}, "es": {"My Numbers": "Mis números", "Back": "Atrás", "Sign in to see your numbers.": "Inicia sesión para ver tus números.", "Log In": "Iniciar sesión", "Your numbers didn't load.": "Tus números no se cargaron.", "Try again": "Reintentar", "Records sold": "Discos vendidos", "{n} days": "{n} días", "Bazaar": "Bazaar", "At shows": "En conciertos", "From paid Bazaar orders": "De pedidos pagados del Bazaar", "Reported by the artist": "Declarados por el artista", "up {n}% on the {d} days before": "+{n}% frente a los {d} días anteriores", "down {n}% on the {d} days before": "-{n}% frente a los {d} días anteriores", "same as the {d} days before": "igual que los {d} días anteriores", "{from} to {to}. Days run on UTC time.": "Del {from} al {to}. Los días siguen la hora UTC.", "Only you see these numbers.": "Solo tú ves estos números.", "Test orders not counted: {n}": "Pedidos de prueba no contados: {n}", "You have more orders than this page can count. The Bazaar numbers here are too low.": "Tienes más pedidos de los que esta página puede contar. Los números del Bazaar aquí son demasiado bajos.", "Sold by day. Use the left and right arrow keys to read each day.": "Ventas por día. Usa las flechas izquierda y derecha para leer cada día.", "See the days": "Ver los días", "Day": "Día", "Nothing sold in these days.": "Sin ventas en estos días.", "Releases": "Lanzamientos", "Add a release": "Añadir un lanzamiento", "Add your records here, then match your Bazaar listings to them.": "Añade aquí tus discos y luego vincula tus anuncios del Bazaar.", "By format": "Por formato", "Vinyl": "Vinilo", "CD": "CD", "Tape": "Casete", "Download": "Descarga", "Other": "Otro", "Your Bazaar listings": "Tus anuncios del Bazaar", "Which release is each one? Sales count once you match them.": "¿A qué lanzamiento corresponde cada uno? Las ventas cuentan cuando los vinculas.", "{n} sold in these days, not counted yet": "{n} vendidos en estos días, aún sin contar", "Is this {title}, {format}?": "¿Es {title}, {format}?", "Yes": "Sí", "Choose release": "Elegir lanzamiento", "Not a record": "No es un disco", "Not records ({n})": "No son discos ({n})", "Undo": "Deshacer", "Release": "Lanzamiento", "New release": "Nuevo lanzamiento", "Format": "Formato", "Match": "Vincular", "Show sales": "Ventas en conciertos", "Add show sales": "Añadir ventas", "What sold at the merch table?": "¿Qué vendiste en la mesa de merch?", "Another date": "Otra fecha", "Add a release first, then what you sold at the show.": "Primero añade un lanzamiento y luego lo que vendiste en el concierto.", "No show sales added yet.": "Aún no hay ventas en conciertos.", "{n} sold": "{n} vendidos", "Date": "Fecha", "Venue": "Sala", "City": "Ciudad", "What you sold": "Lo que vendiste", "Units": "Unidades", "Add another line": "Añadir otra línea", "Save": "Guardar", "Saved.": "Guardado.", "Delete": "Eliminar", "Tap again to delete": "Toca otra vez para eliminar", "Deleted.": "Eliminado.", "Title": "Título", "Artist": "Artista", "Year": "Año", "Label": "Sello", "Catalogue number": "Número de catálogo", "Codes, if you have them": "Códigos, si los tienes", "UPC, {format}": "UPC, {format}", "ISRCs, one per line": "ISRC, uno por línea", "Bazaar listings for this release": "Anuncios del Bazaar de este lanzamiento", "Remove": "Quitar", "Leave without saving?": "¿Salir sin guardar?", "That didn't save. Check your connection and try again.": "No se guardó. Revisa tu conexión e inténtalo de nuevo.", "Add the release's title.": "Añade el título del lanzamiento.", "Check the year.": "Revisa el año.", "That UPC doesn't look right. Check the numbers under the barcode.": "Ese UPC no parece correcto. Revisa los números bajo el código de barras.", "An ISRC doesn't look right. They look like USABC2600001.": "Un ISRC no parece correcto. Son así: USABC2600001.", "Add the date and what you sold.": "Añade la fecha y lo que vendiste.", "That date hasn't happened yet.": "Esa fecha aún no ha llegado.", "Choose the release and the format.": "Elige el lanzamiento y el formato.", "Enter whole numbers, 1 to 9,999.": "Escribe números enteros, de 1 a 9.999.", "Your numbers changed on another device. Reload, then try again.": "Tus números cambiaron en otro dispositivo. Recarga e inténtalo de nuevo.", "That's more than one account can keep.": "Es más de lo que una cuenta puede guardar.", "That release is gone.": "Ese lanzamiento ya no está.", "This release has show sales. Take it out of those first.": "Este lanzamiento tiene ventas en conciertos. Quítalo de ahí primero.", "Those show sales are gone.": "Esas ventas ya no están.", "You already added sales for this show. Open it to change them.": "Ya añadiste las ventas de este concierto. Ábrelas para cambiarlas.", "DanzStak Chart - Weekly": "DanzStak Chart - Weekly", "Put this release on the chart": "Poner este lanzamiento en la lista", "Take this release off the chart": "Quitar este lanzamiento de la lista", "It's off. The chart is in The Signal, for anyone to see. If you turn it on, it shows the title, the artist's name, and how many sold that week on the Bazaar and at your shows.": "Está apagado. La lista está en The Signal, a la vista de todos. Si lo activas, muestra el título, el nombre del artista y cuántos se vendieron esa semana en el Bazaar y en tus conciertos.", "It's on. The chart in The Signal can show this release's title, artist and weekly sales.": "Está activado. La lista de The Signal puede mostrar el título, el artista y las ventas semanales de este lanzamiento.", "Only Bazaar sales set the place, at most 4 for each buyer. If you take it off, it leaves past weeks too.": "Solo las ventas del Bazaar deciden el puesto, 4 como máximo por comprador. Si lo quitas, sale también de las semanas pasadas.", "Add the artist's name first.": "Primero añade el nombre del artista."}};
  const FORMATS = { vinyl: "Vinyl", cd: "CD", tape: "Tape", download: "Download", other: "Other" }, PERIODS = [7, 30, 90];
  const main = document.getElementById("numMain"), title = document.getElementById("numTitle"), back = document.getElementById("numBack"), say = document.getElementById("numSay");
  let state = null, period = 30, dirty = false, busy = false, wanted = 0;
  try { const saved = Number(sessionStorage.getItem("danzstak_dash_days")); if (PERIODS.includes(saved)) period = saved; } catch {}
  function language() {
    let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    return [saved, ...(navigator.languages || [])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language(); document.documentElement.lang = lang;
  const t = (text, values = {}) => String(WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const number = value => Number.isFinite(value) ? new Intl.NumberFormat(lang).format(value) : "--";
  const dateLabel = (value, options = { day: "numeric", month: "short", year: "numeric" }) => { try { return new Intl.DateTimeFormat(lang, { ...options, timeZone: "UTC" }).format(new Date(value)); } catch { return value; } };
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text !== "") node.textContent = text; return node; };
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", () => run(node)); return node; };
  const svgEl = (tag, attributes = {}) => { const node = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value); return node; };
  const icon = name => { const svg = svgEl("svg", { class: "ds-icon", "aria-hidden": "true" }); svg.append(svgEl("use", { href: `assets/icons.svg#${name}` })); return svg; };
  let hush = 0; const tell = text => { clearTimeout(hush); say.textContent = text || ""; if (text) hush = setTimeout(() => { say.textContent = ""; }, 8000); };
  const formatName = format => t(FORMATS[format] || "Other");
  const releaseOf = id => state.releases.find(release => release.id === id);

  async function read() {
    const response = await fetch(`${API}/me/numbers?days=${period}`, { credentials: "include", cache: "no-store" }).catch(() => null);
    if (response?.status === 401) return "signed-out";
    const data = response?.ok ? await response.json().catch(() => null) : null;
    return Array.isArray(data?.releases) && Array.isArray(data?.series) ? data : null;
  }
  async function send(body) {
    if (busy) return null;
    busy = true; main.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`${API}/me/numbers`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      const data = await response?.json().catch(() => null);
      if (response?.status === 401) { signIn(); return null; }
      if (!response?.ok || !data) { tell(data?.error && WORDS.it[data.error] ? t(data.error) : t("That didn't save. Check your connection and try again.")); return null; }
      const next = await read(); if (next && next !== "signed-out") state = next;
      return data;
    } finally { busy = false; main.removeAttribute("aria-busy"); }
  }
  function screen(heading, ...nodes) { title.textContent = heading; document.title = `${heading} | DanzStak`; main.replaceChildren(...nodes.filter(Boolean)); window.scrollTo(0, 0); }
  // Every screen past the first is one step in the history, so the phone's Back returns to the numbers.
  function go(view) { tell(""); history.pushState({ numbers: true }, "", "numbers.html"); view(); }
  function done(words) { dirty = false; if (history.state?.numbers) history.back(); else home(); tell(t(words)); }
  function signIn() {
    dirty = false; const link = el("a", "ds-btn ds-btn--go", t("Log In")); link.href = `${API}/auth/login?next=${encodeURIComponent("/numbers.html")}`;
    screen(t("My Numbers"), el("p", "num-note", t("Sign in to see your numbers.")), link);
  }

  // Streams from the artist's report files (my-streams.js) use this page's own tools.
  let made = null;
  const loadZip = () => window.fflate ? Promise.resolve(window.fflate) : new Promise((resolve, reject) => { const script = el("script"); script.src = "assets/vendor/fflate-0.8.3.js"; script.onload = () => window.fflate ? resolve(window.fflate) : reject(new Error("zip")); script.onerror = reject; document.head.append(script); });
  const tools = () => ({ API, lang, number, dateLabel, el, button, icon, row, list, input, select, form, screen, go, done, tell, signIn, send, removeButton, readZip: loadZip, field: (label, control) => { const node = field("", control); node.firstChild.textContent = label; return node; }, releases: () => state.releases }), streams = () => made ||= window.danzstakMyStreams?.(tools());
  // Views on YouTube, and the switch for the sales notice (my-watch.js).
  let watched = null; const watch = () => watched ||= window.danzstakMyWatch?.(tools());

  // ---- The numbers ----
  function stat(label, data, source, color) {
    const node = el("div", "num-stat"), name = el("span", "num-stat__name"); name.append(el("i", `num-key num-key--${color}`), document.createTextNode(label));
    node.append(name, el("strong", "num-stat__value", number(data.value ?? NaN)), el("span", "num-small", source));
    if (Number.isFinite(data.value) && data.prev > 0) {
      const change = Math.round((data.value - data.prev) / data.prev * 100);
      node.append(el("span", "num-small", t(change > 0 ? "up {n}% on the {d} days before" : change < 0 ? "down {n}% on the {d} days before" : "same as the {d} days before", { n: Math.abs(change), d: state.days })));
    }
    return node;
  }
  function chart() {
    const box = el("div", "num-chart"), days = state.series, reported = days.some(day => day.shows !== null), top = Math.max(1, ...days.map(day => Math.max(day.bazaar, day.shows || 0)));
    const height = 180, pad = { top: 12, right: 10, bottom: 26, left: 14 + String(number(top)).length * 8 }, tip = el("div", "num-tip"); tip.hidden = true; tip.setAttribute("role", "status");
    box.tabIndex = 0; box.setAttribute("role", "group"); box.setAttribute("aria-label", t("Sold by day. Use the left and right arrow keys to read each day."));
    let at = -1, place = () => {};
    const draw = () => {
      const width = Math.max(240, box.clientWidth), x = index => pad.left + index * (width - pad.left - pad.right) / Math.max(1, days.length - 1), y = value => pad.top + (height - pad.top - pad.bottom) * (1 - value / top);
      const svg = svgEl("svg", { width, height, viewBox: `0 0 ${width} ${height}`, "aria-hidden": "true" });
      const label = (text, left, up, anchor) => { const node = svgEl("text", { x: left, y: up, "text-anchor": anchor, class: "num-axis" }); node.textContent = text; svg.append(node); };
      for (const value of top > 1 ? [0, Math.round(top / 2), top] : [0, 1]) { svg.append(svgEl("line", { x1: pad.left, x2: width - pad.right, y1: y(value), y2: y(value), class: "num-grid" })); label(number(value), pad.left - 6, y(value) + 4, "end"); }
      const short = { day: "numeric", month: "short" }, middle = Math.floor((days.length - 1) / 2);
      label(dateLabel(days[0].date, short), pad.left, height - 6, "start"); label(dateLabel(days[middle].date, short), x(middle), height - 6, "middle"); label(dateLabel(days.at(-1).date, short), width - pad.right, height - 6, "end");
      const series = [["bazaar", "a"], ...(reported ? [["shows", "b"]] : [])];
      for (const [name, color] of series) svg.append(svgEl("polyline", { points: days.map((day, index) => `${x(index).toFixed(1)},${y(day[name] || 0).toFixed(1)}`).join(" "), class: `num-line num-line--${color}` }));
      const hair = svgEl("line", { y1: pad.top, y2: height - pad.bottom, class: "num-hair", visibility: "hidden" }), dots = series.map(([, color]) => svgEl("circle", { r: 4, class: `num-dot num-dot--${color}`, visibility: "hidden" }));
      svg.append(hair, ...dots); box.replaceChildren(svg, tip);
      place = index => {
        at = index; const day = days[index]; hair.setAttribute("x1", x(index)); hair.setAttribute("x2", x(index)); hair.setAttribute("visibility", "visible");
        series.forEach(([name], turn) => { dots[turn].setAttribute("cx", x(index)); dots[turn].setAttribute("cy", y(day[name] || 0)); dots[turn].setAttribute("visibility", "visible"); });
        tip.replaceChildren(el("span", "num-small", dateLabel(day.date)), ...[["bazaar", "a", "Bazaar"], ["shows", "b", "At shows"]].map(([name, color, words]) => { const row = el("span", "num-tip__row"); row.append(el("i", `num-key num-key--${color}`), el("strong", "", number(day[name] ?? NaN)), el("span", "", t(words))); return row; }));
        tip.hidden = false; tip.style.left = `${Math.min(Math.max(0, x(index) - tip.offsetWidth / 2), width - tip.offsetWidth)}px`;
      };
      box.onpointermove = box.onpointerdown = event => { const left = event.clientX - box.getBoundingClientRect().left; place(Math.min(days.length - 1, Math.max(0, Math.round((left - pad.left) / (width - pad.left - pad.right) * (days.length - 1))))); };
      if (at >= 0 && !tip.hidden) place(at);
    };
    const hide = () => { tip.hidden = true; box.querySelectorAll(".num-hair,.num-dot").forEach(node => node.setAttribute("visibility", "hidden")); };
    box.addEventListener("pointerleave", hide); box.addEventListener("blur", hide); box.addEventListener("focus", () => { if (tip.hidden) place(at < 0 ? days.length - 1 : at); });
    box.addEventListener("keydown", event => { const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]; if (!step) return; event.preventDefault(); place(Math.min(days.length - 1, Math.max(0, (at < 0 ? days.length - 1 : at) + step))); });
    new ResizeObserver(() => { if (box.isConnected && Math.round(box.clientWidth) !== Number(box.querySelector("svg")?.getAttribute("width"))) draw(); }).observe(box);
    return box;
  }
  function dayTable() {
    const sold = state.series.filter(day => day.bazaar || day.shows), details = el("details", "num-details"), table = el("table", "num-table"), head = el("tr");
    details.append(el("summary", "", t("See the days")));
    if (!sold.length) { details.append(el("p", "num-small", t("Nothing sold in these days."))); return details; }
    for (const words of ["Day", "Bazaar", "At shows"]) { const cell = el("th", "", t(words)); cell.scope = "col"; head.append(cell); }
    table.append(head); for (const day of [...sold].reverse()) { const row = el("tr"); row.append(el("td", "", dateLabel(day.date)), el("td", "", number(day.bazaar)), el("td", "", number(day.shows ?? NaN))); table.append(row); }
    details.append(table); return details;
  }
  const pair = row => { const node = el("span", "num-pair"); for (const [color, value, words] of [["a", row.bazaar, "Bazaar"], ["b", row.shows, "At shows"]]) { const side = el("span"); side.append(el("i", `num-key num-key--${color}`), el("strong", "", number(value ?? NaN)), document.createTextNode(` ${t(words)}`)); node.append(side); } return node; };
  function row(name, sub, extra, run) {
    const node = run ? button("num-row num-row--open", "", run) : el("div", "num-row"), copy = el("span", "num-row__copy");
    copy.append(el("strong", "", name)); if (sub) copy.append(el("span", "num-small", sub)); if (extra) copy.append(extra);
    node.append(copy); if (run) node.append(icon("chevron-right")); return node;
  }
  const section = (heading, ...nodes) => { const node = el("section", "num-section"); node.append(el("h2", "", t(heading)), ...nodes.filter(Boolean)); return node; };
  const list = nodes => { const node = el("div", "num-list"); node.append(...nodes); return node; };
  const soldIn = report => report.lines.reduce((total, line) => total + line.units, 0);

  function home() {
    dirty = false;
    const pills = el("div", "num-pills"); pills.setAttribute("role", "group");
    for (const days of PERIODS) { const pill = button("num-pill", t("{n} days", { n: days }), () => { if (days === period) return; period = days; try { sessionStorage.setItem("danzstak_dash_days", String(days)); } catch {} load(); }); pill.setAttribute("aria-pressed", String(days === period)); pills.append(pill); }
    const stats = el("div", "num-stats"); stats.append(stat(t("Bazaar"), state.totals.bazaar, t("From paid Bazaar orders"), "a"), stat(t("At shows"), state.totals.shows, t("Reported by the artist"), "b"));
    const top = section("Records sold", pills, stats, state.incomplete ? el("p", "num-warn", t("You have more orders than this page can count. The Bazaar numbers here are too low.")) : null, chart(), dayTable(),
      el("p", "num-small", `${t("{from} to {to}. Days run on UTC time.", { from: dateLabel(state.from), to: dateLabel(state.to) })} ${t("Only you see these numbers.")}`), state.testOrders ? el("p", "num-small", t("Test orders not counted: {n}", { n: number(state.testOrders) })) : null);
    const releases = [...state.releases].sort((a, b) => b.bazaar - a.bazaar || (b.shows || 0) - (a.shows || 0) || a.title.localeCompare(b.title));
    const waiting = state.listings.filter(listing => !listing.releaseId && !listing.skip), skipped = state.listings.filter(listing => listing.skip);
    let listings = null;
    if (waiting.length || skipped.length) {
      const hidden = el("details", "num-details");
      if (skipped.length) hidden.append(el("summary", "", t("Not records ({n})", { n: number(skipped.length) })), list(skipped.map(listing => { const node = row(listing.title), undo = button("ds-btn ds-btn--quiet", t("Undo"), () => link({ productId: listing.productId })); undo.setAttribute("aria-label", `${t("Undo")}: ${listing.title}`); node.append(undo); return node; })));
      listings = section("Your Bazaar listings", waiting.length ? el("p", "num-note", t("Which release is each one? Sales count once you match them.")) : null, waiting.length ? list(waiting.map(waitingListing)) : null, skipped.length ? hidden : null);
    }
    const gigs = el("div", "num-list"); for (const gig of state.gigs.slice(0, 5)) gigs.append(row(gig.venue, [dateLabel(gig.date), gig.city].filter(Boolean).join(" · "), null, () => go(() => editReport({ ...gig, lines: [] }))));
    const canReport = state.releases.length > 0;
    screen(t("My Numbers"), top, streams()?.home(), watch()?.home(),
      section("Releases", releases.length ? list(releases.map(release => row(release.title, [release.artist, release.year].filter(Boolean).join(" · "), pair(release), () => go(() => editRelease(release))))) : el("p", "num-note", t("Add your records here, then match your Bazaar listings to them.")), button(`ds-btn ${releases.length ? "ds-btn--quiet" : "ds-btn--go"}`, t("Add a release"), () => go(() => editRelease(null)))),
      state.byFormat.length ? section("By format", list(state.byFormat.map(entry => row(formatName(entry.format), "", pair(entry))))) : null,
      listings,
      section("Show sales", canReport ? null : el("p", "num-note", t("Add a release first, then what you sold at the show.")),
        canReport && state.gigs.length ? el("p", "num-note", t("What sold at the merch table?")) : null, canReport && state.gigs.length ? gigs : null,
        canReport ? button("ds-btn ds-btn--quiet", t(state.gigs.length ? "Another date" : "Add show sales"), () => go(() => editReport({ date: "", venue: "", city: "", gig: "", lines: [] }))) : null,
        state.reports.length ? list(state.reports.map(report => row(report.venue || dateLabel(report.date), [report.venue ? dateLabel(report.date) : "", report.city, t("{n} sold", { n: number(soldIn(report)) })].filter(Boolean).join(" · "), null, () => go(() => editReport(report))))) : canReport ? el("p", "num-small", t("No show sales added yet.")) : null));
  }

  // ---- Matching a listing to a release: a suggestion is only ever a question ----
  async function link(body) { const kept = window.scrollY; if (await send({ op: "listing", ...body })) { home(); window.scrollTo(0, kept); } }
  function waitingListing(listing) {
    const node = el("div", "num-match"), actions = el("div", "num-actions"), slot = el("div", "num-slot"), guess = releaseOf(listing.suggested);
    node.append(row(listing.title, listing.units ? t("{n} sold in these days, not counted yet", { n: number(listing.units) }) : ""));
    const named = (control, words) => { control.setAttribute("aria-label", `${words}: ${listing.title}`); return control; };
    if (guess && listing.suggestedFormat) { node.append(el("p", "num-note", t("Is this {title}, {format}?", { title: guess.title, format: formatName(listing.suggestedFormat) }))); actions.append(named(button("ds-btn ds-btn--go", t("Yes"), () => link({ productId: listing.productId, releaseId: guess.id, format: listing.suggestedFormat })), t("Yes"))); }
    actions.append(named(button("ds-btn ds-btn--quiet", t("Choose release"), () => {
      if (slot.childElementCount) { slot.replaceChildren(); return; }
      if (!state.releases.length) { go(() => editRelease({ title: listing.title }, listing)); return; }
      const which = releaseSelect(listing.suggested, true), format = formatSelect(listing.suggestedFormat || "vinyl");
      slot.append(field("Release", which), field("Format", format), button("ds-btn ds-btn--go", t("Match"), () => which.value === "new" ? go(() => editRelease({ title: listing.title }, listing)) : link({ productId: listing.productId, releaseId: which.value, format: format.value })));
      which.focus();
    }), t("Choose release")), named(button("ds-btn ds-btn--quiet", t("Not a record"), () => link({ productId: listing.productId, skip: true })), t("Not a record")));
    node.append(actions, slot); return node;
  }

  // ---- Forms ----
  function field(label, control) { const node = el("label", "num-field"); node.append(el("span", "", t(label)), control); return node; }
  function input(value, attributes = {}) { const node = el(attributes.rows ? "textarea" : "input"); node.value = value || ""; for (const [name, set] of Object.entries(attributes)) node.setAttribute(name, set); return node; }
  function select(options, value) { const node = el("select"); for (const [id, words] of options) { const option = el("option", "", words); option.value = id; node.append(option); } if (options.some(([id]) => id === value)) node.value = value; return node; }
  const releaseSelect = (value, fresh) => select([...state.releases.map(release => [release.id, [release.title, release.artist].filter(Boolean).join(" · ")]), ...(fresh ? [["new", t("New release")]] : [])], value);
  const formatSelect = value => select(Object.keys(FORMATS).map(format => [format, formatName(format)]), value);
  function removeButton(run) { let sure = false; return button("ds-btn ds-btn--quiet num-delete", t("Delete"), node => { if (!sure) { sure = true; node.textContent = t("Tap again to delete"); return; } run(); }); }
  const form = (...nodes) => { const node = el("form", "num-form"); node.noValidate = true; node.append(...nodes.filter(Boolean)); node.addEventListener("input", () => { dirty = true; }); return node; };
  const saveButton = () => { const node = el("button", "ds-btn ds-btn--go", t("Save")); node.type = "submit"; return node; };

  function editRelease(release, listing = null) {
    const id = release?.id || "", name = input(release?.title, { maxlength: 160 }), artist = input(release ? release.artist ?? state.artist : state.artist, { maxlength: 160 }), year = input(release?.year, { inputmode: "numeric", maxlength: 4 }), label = input(release?.label, { maxlength: 120 }), catalogue = input(release?.catalogue, { maxlength: 60 });
    const upcs = Object.fromEntries(Object.keys(FORMATS).map(format => [format, input(release?.upcs?.[format], { inputmode: "numeric", maxlength: 20 })])), isrcs = input((release?.isrcs || []).join("\n"), { rows: 3, autocapitalize: "characters", spellcheck: "false" }), format = listing ? formatSelect(listing.suggestedFormat || "vinyl") : null;
    const codes = el("details", "num-details"); codes.append(el("summary", "", t("Codes, if you have them")), field("Label", label), field("Catalogue number", catalogue), ...Object.entries(upcs).map(([key, control]) => field(t("UPC, {format}", { format: formatName(key) }), control)), field("ISRCs, one per line", isrcs));
    const linked = id ? state.listings.filter(entry => entry.releaseId === id) : [];
    const node = form(field("Title", name), field("Artist", artist), field("Year", year), format ? field("Format", format) : null, codes, saveButton());
    node.addEventListener("submit", async event => {
      event.preventDefault();
      const saved = await send({ op: "release", ...(id ? { id } : {}), release: { title: name.value, artist: artist.value, year: year.value.trim(), label: label.value, catalogue: catalogue.value, upcs: Object.fromEntries(Object.entries(upcs).map(([key, control]) => [key, control.value])), isrcs: isrcs.value.split(/[\s,;]+/).filter(Boolean) } });
      if (!saved) return;
      if (listing) await send({ op: "listing", productId: listing.productId, releaseId: saved.id, format: format.value });
      done("Saved.");
    });
    screen(t(id ? "Release" : "New release"), node,
      linked.length ? section("Bazaar listings for this release", list(linked.map(entry => { const line = row(entry.title, formatName(entry.format)), remove = button("ds-btn ds-btn--quiet", t("Remove"), async () => { if (await send({ op: "listing", productId: entry.productId })) line.remove(); }); remove.setAttribute("aria-label", `${t("Remove")}: ${entry.title}`); line.append(remove); return line; }))) : null,
      id ? chartSwitch(release) : null,
      id ? removeButton(async () => { if (await send({ op: "release-delete", id })) done("Deleted."); }) : null);
  }
  // DanzStak Chart - Weekly in The Signal: this release on it or not. Off until the artist says so.
  function chartSwitch(release) {
    const on = release.chart === true, node = section("DanzStak Chart - Weekly", el("p", "num-note", t(on ? "It's on. The chart in The Signal can show this release's title, artist and weekly sales." : "It's off. The chart is in The Signal, for anyone to see. If you turn it on, it shows the title, the artist's name, and how many sold that week on the Bazaar and at your shows.")), el("p", "num-small", t("Only Bazaar sales set the place, at most 4 for each buyer. If you take it off, it leaves past weeks too.")));
    node.append(button("ds-btn ds-btn--quiet", t(on ? "Take this release off the chart" : "Put this release on the chart"), async pressed => { pressed.disabled = true; const saved = await send({ op: "chart", id: release.id, on: !on }); if (!saved) { pressed.disabled = false; return; } release.chart = !on; const next = chartSwitch(release); node.replaceWith(next); next.querySelector("button").focus(); }));
    return node;
  }

  function editReport(report) {
    const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    const date = input(report.date || today, { type: "date", max: today }), venue = input(report.venue, { maxlength: 160 }), city = input(report.city, { maxlength: 120 }), lines = el("div", "num-lines"), rows = [];
    function add(line = {}) {
      const node = el("div", "num-line-edit"), release = releaseSelect(line.releaseId), format = formatSelect(line.format || "vinyl"), units = input(line.units ? String(line.units) : "", { type: "number", inputmode: "numeric", min: 0, max: 9999, step: 1, placeholder: "0" });
      node.append(field("Release", release), field("Format", format), field("Units", units)); lines.append(node); rows.push({ release, format, units });
    }
    // One line ready for every record and format sold before, so after a gig it is only the numbers.
    const pairs = new Map(report.lines.map(line => [`${line.releaseId}|${line.format}`, line]));
    if (!report.id) for (const line of [...state.listings.filter(listing => listing.releaseId), ...state.reports.flatMap(entry => entry.lines)]) { const key = `${line.releaseId}|${line.format}`; if (pairs.size < 12 && !pairs.has(key) && releaseOf(line.releaseId)) pairs.set(key, { releaseId: line.releaseId, format: line.format }); }
    if (pairs.size) for (const line of pairs.values()) add(line); else add();
    const node = form(field("Date", date), field("Venue", venue), field("City", city), el("h2", "", t("What you sold")), el("p", "num-small", t("Reported by the artist")), lines, button("ds-btn ds-btn--quiet", t("Add another line"), () => { add(); rows.at(-1).release.focus(); }), saveButton());
    node.addEventListener("submit", async event => {
      event.preventDefault();
      // A number field with something that isn't a number reads as empty: say so instead of dropping it.
      if (rows.some(entry => entry.units.validity.badInput)) { tell(t("Enter whole numbers, 1 to 9,999.")); return; }
      if (await send({ op: "report", ...(report.id ? { id: report.id, revision: report.revision } : {}), report: { date: date.value, venue: venue.value, city: city.value, gig: report.gig || "", lines: rows.map(entry => ({ releaseId: entry.release.value, format: entry.format.value, units: entry.units.value })) } })) done("Saved.");
    });
    screen(t("Show sales"), node, report.id ? removeButton(async () => { if (await send({ op: "report-delete", id: report.id })) done("Deleted."); }) : null);
  }

  async function load() {
    back.setAttribute("aria-label", t("Back")); title.textContent = t("My Numbers"); document.title = `${t("My Numbers")} | DanzStak`;
    const turn = ++wanted; main.setAttribute("aria-busy", "true");
    const data = await read(); if (turn !== wanted) return; // a newer choice of days is on its way
    main.removeAttribute("aria-busy");
    if (data === "signed-out") { signIn(); return; }
    if (!data) { screen(t("My Numbers"), el("p", "num-note", t("Your numbers didn't load.")), button("ds-btn ds-btn--go", t("Try again"), load)); return; }
    state = data; home();
    if (location.hash === "#report" && streams()) { history.replaceState(null, "", "numbers.html"); go(streams().addReport); }
  }
  back.addEventListener("click", event => { if (history.state?.numbers) { event.preventDefault(); history.back(); } });
  window.addEventListener("popstate", () => { if (dirty && !window.confirm(t("Leave without saving?"))) { history.pushState({ numbers: true }, "", "numbers.html"); return; } if (state && !history.state?.numbers) home(); });
  window.addEventListener("beforeunload", event => { if (dirty) event.preventDefault(); });
  if (history.state?.numbers) history.replaceState(null, "", "numbers.html");
  document.addEventListener("DOMContentLoaded", load);
})();
