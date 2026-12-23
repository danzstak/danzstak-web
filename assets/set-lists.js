"use strict";
// Track lists for royalties (owner 2026-12-22; docs/tasks/65-setlist-royalties.md). Server: set-lists.mjs, GET/POST /set-lists.
// Draft → Ready → Exported → Submitted. "Submitted" is only ever the member's own word: DanzStak files nothing.
(() => {
  const API = "https://api.danzstak.com", core = window.danzstakSetLists, WORDS = {"it": {"Track lists": "Liste brani", "Back": "Indietro", "Write down what you played, so it can be filed for royalties. Free. A list only, never audio.": "Scrivi cosa hai suonato, così si può depositare per i diritti. Gratis. Solo una lista, mai audio.", "New track list": "Nuova lista", "Gigs that need a track list": "Serate senza lista", "Add track list": "Aggiungi la lista", "Not needed": "Non serve", "Your track lists": "Le tue liste", "No track lists yet.": "Ancora nessuna lista.", "Remind me the day after a gig": "Ricordamelo il giorno dopo una serata", "Draft": "Bozza", "Ready": "Pronta", "Exported": "Esportata", "Submitted": "Inviata", "1 track": "1 brano", "{count} tracks": "{count} brani", "Untitled list": "Lista senza titolo", "The show": "La serata", "Event name": "Nome dell'evento", "Date": "Data", "Venue": "Locale", "City": "Città", "Country": "Paese", "Choose a country": "Scegli un paese", "Performer (DJ, band or act name)": "Chi ha suonato (DJ, band o artista)", "You played as": "Hai suonato come", "DJ": "DJ", "Band": "Band", "Live act": "Live", "Tracks": "Brani", "Track title": "Titolo del brano", "Artist": "Artista", "Writers, if you know them": "Autori, se li conosci", "Spotify link (optional)": "Link Spotify (facoltativo)", "Add a track": "Aggiungi un brano", "Remove track {n}": "Togli il brano {n}", "Track {n}": "Brano {n}", "Copy a past track list": "Copia una lista passata", "Paste a track list": "Incolla una lista", "One track per line: Artist - Title": "Un brano per riga: Artista - Titolo", "Choose a text or CSV file": "Scegli un file di testo o CSV", "Add these tracks": "Aggiungi questi brani", "Cancel": "Annulla", "{count} tracks added. Check them.": "{count} brani aggiunti. Controllali.", "No tracks found in there.": "Nessun brano trovato.", "That file is too big. Use a text or CSV track list.": "File troppo grande. Usa una lista di testo o CSV.", "Copied. Check the show and the tracks.": "Copiata. Controlla la serata e i brani.", "Save draft": "Salva bozza", "It's ready": "È pronta", "Saved.": "Salvata.", "Still needed: {list}": "Manca ancora: {list}", "a title and artist for every track": "titolo e artista per ogni brano", "a date that has passed": "una data già passata", "{count} tracks have no writers. You can still submit: add them if you know them.": "{count} brani senza autori. Puoi inviarla lo stesso: aggiungili se li conosci.", "1 track has no writers. You can still submit: add them if you know them.": "1 brano senza autori. Puoi inviarla lo stesso: aggiungili se li conosci.", "Edit": "Modifica", "Delete": "Elimina", "Delete this track list?": "Eliminare questa lista?", "Use it for another show": "Usala per un'altra serata", "Leave without saving?": "Uscire senza salvare?", "Submit to {society}": "Inviala a {society}", "This show was in the Netherlands, so {society} is the society to use. You submit in your own {portal} account.": "La serata era nei Paesi Bassi, quindi la società è {society}. Invii tu dal tuo account {portal}.", "Are you a {society} member?": "Sei membro di {society}?", "Yes": "Sì", "No": "No", "You can still submit. You need a free {portal} account. It does not make you a {society} member.": "Puoi inviarla lo stesso. Serve un account {portal} gratuito. Non ti rende membro di {society}.", "Royalties go to the writers of the works played, not to whoever submits the list. DanzStak can't promise that a list leads to a payment.": "I diritti vanno agli autori dei brani suonati, non a chi invia la lista. DanzStak non può promettere che una lista porti a un pagamento.", "In {portal}, open {section}. Enter the works one by one, or upload {society}'s own Excel file.": "In {portal} apri {section}. Inserisci i brani uno a uno, oppure carica il file Excel di {society}.", "Find the deadline in your {portal} account, under Calendar (Kalender).": "La scadenza è nel tuo account {portal}, in Calendario (Kalender).", "DanzStak is not a partner of {society}.": "DanzStak non è partner di {society}.", "Read {society}'s page": "Leggi la pagina di {society}", "Download Excel": "Scarica Excel", "This Excel is DanzStak's layout, to copy from. Don't upload it: {society}'s own file isn't built in yet.": "Questo Excel è nel formato DanzStak, per copiare i dati. Non caricarlo: il file di {society} non è ancora integrato.", "Open {portal}": "Apri {portal}", "Send to the Sigmund extension": "Passa all'estensione Sigmund", "Sigmund's extension has your list. Open {portal}, then the extension.": "L'estensione di Sigmund ha la tua lista. Apri {portal}, poi l'estensione.", "I submitted it": "L'ho inviata", "Did you submit this list yourself, in the society's own portal?": "Hai inviato tu questa lista, nel portale della società?", "Yes, I submitted it": "Sì, l'ho inviata", "Not yet": "Non ancora", "You marked this list as submitted on {date}.": "Hai segnato questa lista come inviata il {date}.", "Reopen": "Riapri", "Society": "Società", "DanzStak doesn't have the society for {country} yet. Your list is kept, and you can download it.": "DanzStak non ha ancora la società per {country}. La lista resta qui e puoi scaricarla.", "That gig isn't waiting for a track list any more.": "Quella serata non aspetta più una lista.", "Sign in to see your track lists.": "Accedi per vedere le tue liste.", "Log In": "Accedi", "Your track lists didn't load.": "Le liste non si sono caricate.", "Try again": "Riprova", "That didn't save. Check your connection and try again.": "Non salvata. Controlla la connessione e riprova.", "This track list changed on another device. Reload it, then try again.": "Questa lista è cambiata su un altro dispositivo. Ricaricala e riprova.", "The Spotify link must be a track link from open.spotify.com.": "Il link Spotify deve essere di un brano su open.spotify.com.", "The Excel file couldn't be made. Try again.": "Impossibile creare il file Excel. Riprova.", "1 track added. Check it.": "1 brano aggiunto. Controllalo."}, "fr": {"Track lists": "Listes de titres", "Back": "Retour", "Write down what you played, so it can be filed for royalties. Free. A list only, never audio.": "Note ce que tu as joué, pour le déclarer aux sociétés de droits. Gratuit. Une liste, jamais d'audio.", "New track list": "Nouvelle liste", "Gigs that need a track list": "Dates sans liste", "Add track list": "Ajouter la liste", "Not needed": "Pas besoin", "Your track lists": "Tes listes", "No track lists yet.": "Aucune liste pour l'instant.", "Remind me the day after a gig": "Me le rappeler le lendemain d'une date", "Draft": "Brouillon", "Ready": "Prête", "Exported": "Exportée", "Submitted": "Déposée", "1 track": "1 titre", "{count} tracks": "{count} titres", "Untitled list": "Liste sans titre", "The show": "La date", "Event name": "Nom de l'événement", "Date": "Date", "Venue": "Lieu", "City": "Ville", "Country": "Pays", "Choose a country": "Choisis un pays", "Performer (DJ, band or act name)": "Artiste (DJ, groupe ou nom de scène)", "You played as": "Tu as joué en tant que", "DJ": "DJ", "Band": "Groupe", "Live act": "Live", "Tracks": "Titres", "Track title": "Titre du morceau", "Artist": "Artiste", "Writers, if you know them": "Auteurs, si tu les connais", "Spotify link (optional)": "Lien Spotify (facultatif)", "Add a track": "Ajouter un titre", "Remove track {n}": "Retirer le titre {n}", "Track {n}": "Titre {n}", "Copy a past track list": "Copier une ancienne liste", "Paste a track list": "Coller une liste", "One track per line: Artist - Title": "Un titre par ligne : Artiste - Titre", "Choose a text or CSV file": "Choisir un fichier texte ou CSV", "Add these tracks": "Ajouter ces titres", "Cancel": "Annuler", "{count} tracks added. Check them.": "{count} titres ajoutés. Vérifie-les.", "No tracks found in there.": "Aucun titre trouvé.", "That file is too big. Use a text or CSV track list.": "Fichier trop lourd. Utilise une liste texte ou CSV.", "Copied. Check the show and the tracks.": "Copiée. Vérifie la date et les titres.", "Save draft": "Enregistrer le brouillon", "It's ready": "C'est prêt", "Saved.": "Enregistré.", "Still needed: {list}": "Il manque : {list}", "a title and artist for every track": "un titre et un artiste pour chaque morceau", "a date that has passed": "une date passée", "{count} tracks have no writers. You can still submit: add them if you know them.": "{count} titres sans auteurs. Tu peux quand même déposer : ajoute-les si tu les connais.", "1 track has no writers. You can still submit: add them if you know them.": "1 titre sans auteurs. Tu peux quand même déposer : ajoute-les si tu les connais.", "Edit": "Modifier", "Delete": "Supprimer", "Delete this track list?": "Supprimer cette liste ?", "Use it for another show": "L'utiliser pour une autre date", "Leave without saving?": "Quitter sans enregistrer ?", "Submit to {society}": "Déposer auprès de {society}", "This show was in the Netherlands, so {society} is the society to use. You submit in your own {portal} account.": "La date était aux Pays-Bas : la société est {society}. Tu déposes depuis ton propre compte {portal}.", "Are you a {society} member?": "Es-tu membre de {society} ?", "Yes": "Oui", "No": "Non", "You can still submit. You need a free {portal} account. It does not make you a {society} member.": "Tu peux quand même déposer. Il faut un compte {portal} gratuit. Il ne fait pas de toi un membre de {society}.", "Royalties go to the writers of the works played, not to whoever submits the list. DanzStak can't promise that a list leads to a payment.": "Les droits vont aux auteurs des œuvres jouées, pas à la personne qui dépose la liste. DanzStak ne peut pas promettre qu'une liste donne lieu à un paiement.", "In {portal}, open {section}. Enter the works one by one, or upload {society}'s own Excel file.": "Dans {portal}, ouvre {section}. Saisis les œuvres une par une, ou envoie le fichier Excel de {society}.", "Find the deadline in your {portal} account, under Calendar (Kalender).": "La date limite est dans ton compte {portal}, sous Calendrier (Kalender).", "DanzStak is not a partner of {society}.": "DanzStak n'est pas partenaire de {society}.", "Read {society}'s page": "Lire la page de {society}", "Download Excel": "Télécharger l'Excel", "This Excel is DanzStak's layout, to copy from. Don't upload it: {society}'s own file isn't built in yet.": "Cet Excel est au format DanzStak, pour recopier. Ne l'envoie pas : le fichier de {society} n'est pas encore intégré.", "Open {portal}": "Ouvrir {portal}", "Send to the Sigmund extension": "Envoyer à l'extension Sigmund", "Sigmund's extension has your list. Open {portal}, then the extension.": "L'extension de Sigmund a ta liste. Ouvre {portal}, puis l'extension.", "I submitted it": "Je l'ai déposée", "Did you submit this list yourself, in the society's own portal?": "As-tu déposé cette liste toi-même, sur le portail de la société ?", "Yes, I submitted it": "Oui, je l'ai déposée", "Not yet": "Pas encore", "You marked this list as submitted on {date}.": "Tu as marqué cette liste comme déposée le {date}.", "Reopen": "Rouvrir", "Society": "Société", "DanzStak doesn't have the society for {country} yet. Your list is kept, and you can download it.": "DanzStak n'a pas encore la société pour {country}. Ta liste est gardée et tu peux la télécharger.", "That gig isn't waiting for a track list any more.": "Cette date n'attend plus de liste.", "Sign in to see your track lists.": "Connecte-toi pour voir tes listes.", "Log In": "Se connecter", "Your track lists didn't load.": "Tes listes ne se sont pas chargées.", "Try again": "Réessayer", "That didn't save. Check your connection and try again.": "Non enregistré. Vérifie ta connexion et réessaie.", "This track list changed on another device. Reload it, then try again.": "Cette liste a changé sur un autre appareil. Recharge-la, puis réessaie.", "The Spotify link must be a track link from open.spotify.com.": "Le lien Spotify doit être celui d'un titre sur open.spotify.com.", "The Excel file couldn't be made. Try again.": "Le fichier Excel n'a pas pu être créé. Réessaie.", "1 track added. Check it.": "1 titre ajouté. Vérifie-le."}, "es": {"Track lists": "Listas de temas", "Back": "Atrás", "Write down what you played, so it can be filed for royalties. Free. A list only, never audio.": "Anota lo que tocaste para poder declararlo por los derechos. Gratis. Solo una lista, nunca audio.", "New track list": "Nueva lista", "Gigs that need a track list": "Fechas sin lista", "Add track list": "Añadir la lista", "Not needed": "No hace falta", "Your track lists": "Tus listas", "No track lists yet.": "Aún no hay listas.", "Remind me the day after a gig": "Recuérdamelo el día después de una fecha", "Draft": "Borrador", "Ready": "Lista para enviar", "Exported": "Exportada", "Submitted": "Enviada", "1 track": "1 tema", "{count} tracks": "{count} temas", "Untitled list": "Lista sin título", "The show": "La fecha", "Event name": "Nombre del evento", "Date": "Fecha", "Venue": "Sala", "City": "Ciudad", "Country": "País", "Choose a country": "Elige un país", "Performer (DJ, band or act name)": "Quién tocó (DJ, banda o artista)", "You played as": "Tocaste como", "DJ": "DJ", "Band": "Banda", "Live act": "En vivo", "Tracks": "Temas", "Track title": "Título del tema", "Artist": "Artista", "Writers, if you know them": "Autores, si los conoces", "Spotify link (optional)": "Enlace de Spotify (opcional)", "Add a track": "Añadir un tema", "Remove track {n}": "Quitar el tema {n}", "Track {n}": "Tema {n}", "Copy a past track list": "Copiar una lista anterior", "Paste a track list": "Pegar una lista", "One track per line: Artist - Title": "Un tema por línea: Artista - Título", "Choose a text or CSV file": "Elegir un archivo de texto o CSV", "Add these tracks": "Añadir estos temas", "Cancel": "Cancelar", "{count} tracks added. Check them.": "{count} temas añadidos. Revísalos.", "No tracks found in there.": "No se encontró ningún tema.", "That file is too big. Use a text or CSV track list.": "El archivo es demasiado grande. Usa una lista de texto o CSV.", "Copied. Check the show and the tracks.": "Copiada. Revisa la fecha y los temas.", "Save draft": "Guardar borrador", "It's ready": "Está lista", "Saved.": "Guardado.", "Still needed: {list}": "Falta: {list}", "a title and artist for every track": "título y artista en cada tema", "a date that has passed": "una fecha ya pasada", "{count} tracks have no writers. You can still submit: add them if you know them.": "{count} temas sin autores. Puedes enviarla igual: añádelos si los conoces.", "1 track has no writers. You can still submit: add them if you know them.": "1 tema sin autores. Puedes enviarla igual: añádelos si los conoces.", "Edit": "Editar", "Delete": "Eliminar", "Delete this track list?": "¿Eliminar esta lista?", "Use it for another show": "Usarla para otra fecha", "Leave without saving?": "¿Salir sin guardar?", "Submit to {society}": "Envíala a {society}", "This show was in the Netherlands, so {society} is the society to use. You submit in your own {portal} account.": "La fecha fue en los Países Bajos, así que la sociedad es {society}. La envías tú desde tu cuenta de {portal}.", "Are you a {society} member?": "¿Eres miembro de {society}?", "Yes": "Sí", "No": "No", "You can still submit. You need a free {portal} account. It does not make you a {society} member.": "Puedes enviarla igual. Necesitas una cuenta gratuita de {portal}. No te convierte en miembro de {society}.", "Royalties go to the writers of the works played, not to whoever submits the list. DanzStak can't promise that a list leads to a payment.": "Los derechos van a los autores de las obras tocadas, no a quien envía la lista. DanzStak no puede prometer que una lista acabe en un pago.", "In {portal}, open {section}. Enter the works one by one, or upload {society}'s own Excel file.": "En {portal}, abre {section}. Introduce las obras una a una, o sube el archivo Excel de {society}.", "Find the deadline in your {portal} account, under Calendar (Kalender).": "La fecha límite está en tu cuenta de {portal}, en Calendario (Kalender).", "DanzStak is not a partner of {society}.": "DanzStak no es socio de {society}.", "Read {society}'s page": "Leer la página de {society}", "Download Excel": "Descargar Excel", "This Excel is DanzStak's layout, to copy from. Don't upload it: {society}'s own file isn't built in yet.": "Este Excel tiene el formato de DanzStak, para copiar los datos. No lo subas: el archivo de {society} aún no está integrado.", "Open {portal}": "Abrir {portal}", "Send to the Sigmund extension": "Enviar a la extensión Sigmund", "Sigmund's extension has your list. Open {portal}, then the extension.": "La extensión de Sigmund tiene tu lista. Abre {portal} y luego la extensión.", "I submitted it": "Ya la envié", "Did you submit this list yourself, in the society's own portal?": "¿Enviaste tú esta lista, en el portal de la sociedad?", "Yes, I submitted it": "Sí, la envié", "Not yet": "Todavía no", "You marked this list as submitted on {date}.": "Marcaste esta lista como enviada el {date}.", "Reopen": "Reabrir", "Society": "Sociedad", "DanzStak doesn't have the society for {country} yet. Your list is kept, and you can download it.": "DanzStak aún no tiene la sociedad para {country}. Tu lista se guarda y puedes descargarla.", "That gig isn't waiting for a track list any more.": "Esa fecha ya no espera una lista.", "Sign in to see your track lists.": "Inicia sesión para ver tus listas.", "Log In": "Iniciar sesión", "Your track lists didn't load.": "Tus listas no se cargaron.", "Try again": "Reintentar", "That didn't save. Check your connection and try again.": "No se guardó. Revisa tu conexión e inténtalo de nuevo.", "This track list changed on another device. Reload it, then try again.": "Esta lista cambió en otro dispositivo. Recárgala e inténtalo de nuevo.", "The Spotify link must be a track link from open.spotify.com.": "El enlace de Spotify debe ser de un tema en open.spotify.com.", "The Excel file couldn't be made. Try again.": "No se pudo crear el archivo Excel. Inténtalo de nuevo.", "1 track added. Check it.": "1 tema añadido. Revísalo."}};
  const main = document.getElementById("setMain"), title = document.getElementById("setTitle"), back = document.getElementById("setBack"), say = document.getElementById("setSay");
  let state = { lists: [], gigs: [], reminders: true, performer: "" }, editing = null, dirty = false, busy = false;
  function language() {
    let saved = ""; try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    return [saved, document.documentElement.lang, ...(navigator.languages || [])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => code === "en" || WORDS[code]) || "en";
  }
  const t = (text, values = {}) => String(WORDS[language()]?.[text] || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", () => run(node)); return node; };
  const link = (className, text, href) => { const node = el("a", className, text); node.href = href; if (/^https:/.test(href)) { node.target = "_blank"; node.rel = "noopener noreferrer"; } return node; };
  const icon = name => { const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), use = document.createElementNS("http://www.w3.org/2000/svg", "use"); svg.setAttribute("class", "ds-icon"); svg.setAttribute("aria-hidden", "true"); use.setAttribute("href", `assets/icons.svg#${name}`); svg.append(use); return svg; };
  const dateLabel = (value, options = { day: "numeric", month: "short", year: "numeric" }) => { try { return new Intl.DateTimeFormat(language(), { ...options, timeZone: "UTC" }).format(new Date(value)); } catch { return value; } };
  const countryName = code => { try { return new Intl.DisplayNames([language()], { type: "region" }).of(code) || code; } catch { return code; } };
  const COUNTRIES = "AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KM KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NZ OM PA PE PG PH PK PL PR PS PT PY QA RO RS RU RW SA SC SD SE SG SI SK SL SM SN SO SR ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW".split(" ");
  const blank = () => ({ event: "", date: "", venue: "", address: "", city: "", country: "", performer: state.performer || "", act: "dj", gig: "", society: "", tracks: [{ title: "", artist: "", writers: "", spotify: "" }] });
  let hush = 0; const tell = text => { clearTimeout(hush); say.textContent = text || ""; if (text) hush = setTimeout(() => { say.textContent = ""; }, 8000); };
  const countOf = list => list.tracks.length === 1 ? t("1 track") : t("{count} tracks", { count: list.tracks.length });
  const STATUS = { draft: "Draft", ready: "Ready", exported: "Exported", submitted: "Submitted" };
  const pill = status => el("span", `set-pill set-pill--${status}`, t(STATUS[status] || "Draft"));

  async function ask(body) {
    if (busy) return null;
    busy = true; main.setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`${API}/set-lists`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
      const data = await response?.json().catch(() => null);
      if (response?.ok && data) return data;
      if (response?.status === 401) { signIn(); return null; }
      const known = data?.error && (WORDS.it[data.error] ? t(data.error) : language() === "en" ? data.error : "");
      tell(data?.missing ? needs(data.missing) : known || t("That didn't save. Check your connection and try again."));
      return null;
    } finally { busy = false; main.removeAttribute("aria-busy"); }
  }
  const NEEDS = { event: "Event name", date: "Date", venue: "Venue", city: "City", country: "Country", performer: "Performer (DJ, band or act name)", tracks: "Tracks", trackNames: "a title and artist for every track", future: "a date that has passed" };
  const needs = missing => t("Still needed: {list}", { list: missing.map(field => t(NEEDS[field] || field)).join(", ") });
  const keep = list => { state.lists = [list, ...state.lists.filter(entry => entry.id !== list.id)].sort((a, b) => (b.date || "9999").localeCompare(a.date || "9999")); if (list.gig) state.gigs = state.gigs.filter(gig => gig.gig !== list.gig); };
  function screen(heading, ...nodes) { title.textContent = heading; document.title = `${heading} | DanzStak`; main.replaceChildren(...nodes.filter(Boolean)); window.scrollTo(0, 0); }
  // Every screen past the first is one step in the history, so the phone's Back returns to the lists.
  function go(view) { tell(""); if (history.state?.setList) history.replaceState({ setList: true }, ""); else history.pushState({ setList: true }, "", "setlists.html"); view(); }

  function signIn() {
    screen(t("Track lists"), el("p", "set-note", t("Sign in to see your track lists.")), link("ds-btn ds-btn--go", t("Log In"), `${API}/auth/login?next=${encodeURIComponent(location.pathname + location.search)}`));
    main.querySelector("a").removeAttribute("target");
  }

  // ---- The lists ----
  function home() {
    editing = null; dirty = false;
    const parts = [el("p", "set-note", t("Write down what you played, so it can be filed for royalties. Free. A list only, never audio.")), button("ds-btn ds-btn--go", t("New track list"), () => go(() => edit(blank())))];
    if (state.gigs.length) {
      const section = el("section", "set-section"); section.append(el("h2", "", t("Gigs that need a track list")));
      for (const gig of state.gigs) {
        const row = el("article", "set-row"), copy = el("div", "set-row__copy"), actions = el("div", "set-actions");
        copy.append(el("h3", "", gig.venue), el("p", "", [dateLabel(gig.date), gig.city].filter(Boolean).join(" · ")));
        actions.append(button("ds-btn ds-btn--go", t("Add track list"), () => go(() => edit(fromGig(gig)))), button("ds-btn ds-btn--quiet", t("Not needed"), async () => { if (await ask({ op: "skip", gig: gig.gig })) { state.gigs = state.gigs.filter(entry => entry !== gig); home(); } }));
        row.append(copy, actions); section.append(row);
      }
      parts.push(section);
    }
    const mine = el("section", "set-section"); mine.append(el("h2", "", t("Your track lists")));
    if (!state.lists.length) mine.append(el("p", "set-note", t("No track lists yet.")));
    for (const list of state.lists) {
      const row = button("set-row set-row--open", "", () => go(() => open(list))), copy = el("span", "set-row__copy");
      copy.append(el("strong", "", list.event || list.venue || t("Untitled list")), el("span", "", [list.date && dateLabel(list.date), list.venue, countOf(list)].filter(Boolean).join(" · ")));
      row.append(copy, pill(list.status)); mine.append(row);
    }
    const remind = el("label", "set-switch"), box = el("input"); box.type = "checkbox"; box.checked = state.reminders;
    box.addEventListener("change", async () => { const done = await ask({ op: "reminders", on: box.checked }); if (done) state.reminders = done.reminders; else box.checked = state.reminders; });
    remind.append(el("span", "", t("Remind me the day after a gig")), box);
    screen(t("Track lists"), ...parts, mine, remind);
  }
  const fromGig = gig => ({ ...blank(), event: gig.venue, date: gig.date, venue: gig.venue, address: gig.address || "", city: gig.city, country: gig.country, gig: gig.gig });
  const open = list => list.status === "draft" ? edit(list) : review(list);

  // ---- Writing a list ----
  function field(label, value, set, { type = "text", max = 200, extra = {} } = {}) {
    const wrap = el("label", "set-field"), input = el("input"); input.type = type; input.value = value || ""; input.maxLength = max; Object.assign(input, extra);
    if (type === "date") input.removeAttribute("maxlength");
    input.addEventListener("input", () => { set(input.value); dirty = true; });
    wrap.append(el("span", "", label), input); return wrap;
  }
  function choose(label, options, value, set) {
    const group = el("fieldset", "set-choice"); group.append(el("legend", "", label)); const row = el("div", "set-choice__row");
    for (const [id, text] of options) { const chip = button("set-chip", text, () => { set(id); row.querySelectorAll("button").forEach(node => node.setAttribute("aria-pressed", String(node === chip))); }); chip.setAttribute("aria-pressed", String(id === value)); row.append(chip); }
    group.append(row); return group;
  }
  function edit(source) {
    const list = { ...source, tracks: source.tracks.map(track => ({ ...track })) }; editing = list;
    if (!list.tracks.length) list.tracks.push({ title: "", artist: "", writers: "", spotify: "" });
    const show = el("section", "set-section"); show.append(el("h2", "", t("The show")));
    const country = el("label", "set-field"), select = el("select"); select.append(new Option(t("Choose a country"), ""));
    COUNTRIES.map(code => [code, countryName(code)]).sort((a, b) => a[1].localeCompare(b[1], language())).forEach(([code, name]) => select.append(new Option(name, code)));
    select.value = list.country; select.addEventListener("change", () => { list.country = select.value; dirty = true; }); country.append(el("span", "", t("Country")), select);
    show.append(field(t("Event name"), list.event, value => { list.event = value; }, { max: 160 }), field(t("Date"), list.date, value => { list.date = value; }, { type: "date" }), field(t("Venue"), list.venue, value => { list.venue = value; }, { max: 160 }), field(t("City"), list.city, value => { list.city = value; }, { max: 120 }), country,
      field(t("Performer (DJ, band or act name)"), list.performer, value => { list.performer = value; }, { max: 160 }), choose(t("You played as"), [["dj", t("DJ")], ["band", t("Band")], ["live", t("Live act")]], list.act, value => { list.act = value; dirty = true; }));

    const tracks = el("section", "set-section"), rows = el("ol", "set-tracks"), tools = el("div", "set-actions"), slot = el("div", "set-slot");
    tracks.append(el("h2", "", t("Tracks")), tools, slot, rows);
    const drawTracks = focus => {
      rows.replaceChildren(...list.tracks.map((track, index) => {
        const item = el("li", "set-track"), head = el("div", "set-track__head"), remove = button("ds-icon-btn", "", () => { list.tracks.splice(index, 1); dirty = true; drawTracks(); });
        remove.setAttribute("aria-label", t("Remove track {n}", { n: index + 1 })); remove.append(icon("x")); head.append(el("h3", "", t("Track {n}", { n: index + 1 })), remove);
        item.append(head, field(t("Track title"), track.title, value => { track.title = value; }), field(t("Artist"), track.artist, value => { track.artist = value; }), field(t("Writers, if you know them"), track.writers, value => { track.writers = value; }, { max: 300 }), field(t("Spotify link (optional)"), track.spotify, value => { track.spotify = value; }, { max: 300, extra: { inputMode: "url", autocapitalize: "none", spellcheck: false } }));
        return item;
      }));
      if (focus) rows.lastElementChild?.querySelector("input").focus();
    };
    const addTracks = found => {
      if (!found.length) { tell(t("No tracks found in there.")); return false; }
      const kept = list.tracks.filter(track => track.title || track.artist || track.writers || track.spotify);
      list.tracks = [...kept, ...found].slice(0, 200); dirty = true; drawTracks(); return true;
    };
    const past = state.lists.filter(entry => entry.id !== list.id && entry.tracks.length);
    if (past.length) tools.append(button("ds-btn ds-btn--quiet", t("Copy a past track list"), () => {
      slot.replaceChildren(...past.slice(0, 30).map(entry => button("set-row set-row--open", [entry.event || entry.venue || t("Untitled list"), entry.date && dateLabel(entry.date), countOf(entry)].filter(Boolean).join(" · "), () => { if (addTracks(entry.tracks.map(track => ({ ...track })))) tell(t("Copied. Check the show and the tracks.")); slot.replaceChildren(); })), button("ds-btn ds-btn--quiet", t("Cancel"), () => slot.replaceChildren()));
    }));
    tools.append(button("ds-btn ds-btn--quiet", t("Paste a track list"), () => {
      const wrap = el("label", "set-field"), box = el("textarea"), pick = el("label", "ds-btn ds-btn--quiet set-file"), file = el("input"), row = el("div", "set-actions"); box.rows = 6; box.maxLength = 100000;
      wrap.append(el("span", "", t("One track per line: Artist - Title")), box); file.type = "file"; file.accept = ".txt,.csv,.tsv,.m3u,.m3u8,text/plain,text/csv"; pick.append(el("span", "", t("Choose a text or CSV file")), file);
      file.addEventListener("change", async () => { const chosen = file.files[0]; file.value = ""; if (!chosen) return; if (chosen.size > 1000000) { tell(t("That file is too big. Use a text or CSV track list.")); return; } box.value = core.decode(await chosen.arrayBuffer()).slice(0, 100000); });
      row.append(button("ds-btn ds-btn--go", t("Add these tracks"), () => { const found = core.readTracks(box.value); if (addTracks(found)) { tell(found.length === 1 ? t("1 track added. Check it.") : t("{count} tracks added. Check them.", { count: found.length })); slot.replaceChildren(); } }), button("ds-btn ds-btn--quiet", t("Cancel"), () => slot.replaceChildren()));
      slot.replaceChildren(wrap, pick, row); box.focus();
    }));
    drawTracks();
    tracks.append(button("ds-btn ds-btn--quiet", t("Add a track"), () => { if (list.tracks.length < 200) { list.tracks.push({ title: "", artist: "", writers: "", spotify: "" }); dirty = true; drawTracks(true); } }));

    const save = async () => { tell(""); const done = await ask({ op: "save", ...(list.id ? { id: list.id, revision: list.revision } : {}), list: { ...list, society: core.societyFor(list.country)?.id || "" } }); if (!done?.list) return null; keep(done.list); Object.assign(list, { id: done.list.id, revision: done.list.revision, status: "draft" }); dirty = false; return done.list; };
    const foot = el("div", "set-foot");
    foot.append(button("ds-btn ds-btn--quiet", t("Save draft"), async () => { if (await save()) tell(t("Saved.")); }), button("ds-btn ds-btn--go", t("It's ready"), async () => {
      const saved = await save(); if (!saved) return;
      const done = await ask({ op: "status", id: saved.id, revision: saved.revision, status: "ready" }); if (!done?.list) return;
      keep(done.list); review(done.list);
    }));
    screen(list.event || t("New track list"), show, tracks, foot, list.id ? removal(list) : null);
  }
  const removal = list => button("ds-btn ds-btn--quiet set-delete", t("Delete"), async () => { if (!window.confirm(t("Delete this track list?"))) return; if (await ask({ op: "delete", id: list.id })) { dirty = false; await load(); } });

  // ---- A finished list: export, the society's portal, and the member's own word that it was submitted ----
  const step = async (list, status, extra = {}) => { const done = await ask({ op: "status", id: list.id, revision: list.revision, status, ...extra }); if (done?.list) keep(done.list); return done?.list || null; };
  function loadZip() { return window.fflate ? Promise.resolve(window.fflate) : new Promise((resolve, reject) => { const script = el("script"); script.src = "assets/vendor/fflate-0.8.3.js"; script.onload = () => resolve(window.fflate); script.onerror = reject; document.head.append(script); }); }
  async function download(list, mapping) {
    try {
      const bytes = core.toXlsx({ ...list, country: countryName(list.country) }, mapping, await loadZip()), url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })), save = el("a");
      save.href = url; save.download = core.fileName(list, mapping); document.body.append(save); save.click(); save.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); return true;
    } catch { tell(t("The Excel file couldn't be made. Try again.")); return false; }
  }
  function review(list) {
    editing = null; dirty = false;
    const society = core.societyFor(list.country), names = society ? { society: society.name, portal: society.portalName, section: society.portalSection } : {};
    const top = el("section", "set-section"), without = core.missingWriters(list), works = el("ol", "set-works");
    top.append(pill(list.status), el("p", "set-note", [dateLabel(list.date), list.venue, list.city, countryName(list.country)].filter(Boolean).join(" · ")), el("p", "set-note", list.performer));
    for (const track of list.tracks) { const item = el("li"); item.append(el("strong", "", track.title), el("span", "", [track.artist, track.writers].filter(Boolean).join(" · "))); works.append(item); }
    if (without) top.append(el("p", "set-tip", without === 1 ? t("1 track has no writers. You can still submit: add them if you know them.") : t("{count} tracks have no writers. You can still submit: add them if you know them.", { count: without })));
    top.append(works);

    const send = el("section", "set-section set-society"), mapping = society?.excel || core.PLAIN;
    if (list.status === "submitted") send.append(el("p", "set-note", t("You marked this list as submitted on {date}.", { date: dateLabel(list.submittedAt) })));
    else {
      send.append(el("h2", "", society ? t("Submit to {society}", names) : t("Society")));
      if (society) {
        send.append(el("p", "set-note", t("This show was in the Netherlands, so {society} is the society to use. You submit in your own {portal} account.", names)));
        const answer = el("div"), tellMember = value => answer.replaceChildren(...(value === "no" ? [el("p", "set-tip", t("You can still submit. You need a free {portal} account. It does not make you a {society} member.", names))] : []));
        send.append(choose(t("Are you a {society} member?", names), [["yes", t("Yes")], ["no", t("No")]], remembered(), value => { remember(value); tellMember(value); }), answer); tellMember(remembered());
        send.append(el("p", "set-note", t("In {portal}, open {section}. Enter the works one by one, or upload {society}'s own Excel file.", names)), el("p", "set-note", t("Find the deadline in your {portal} account, under Calendar (Kalender).", names)));
      } else send.append(el("p", "set-note", t("DanzStak doesn't have the society for {country} yet. Your list is kept, and you can download it.", { country: countryName(list.country) })));
      send.append(el("p", "set-note", t("Royalties go to the writers of the works played, not to whoever submits the list. DanzStak can't promise that a list leads to a payment.")));
      const actions = el("div", "set-actions");
      if (society) actions.append(link("ds-btn ds-btn--go", t("Open {portal}", names), society.portal));
      actions.append(button("ds-btn ds-btn--quiet", t("Download Excel"), async () => { tell(""); if (await download(list, mapping)) { const next = await step(list, "exported"); if (next) review(next); } }));
      if (document.documentElement.dataset.sigmundExtension) actions.append(button("ds-btn ds-btn--quiet", t("Send to the Sigmund extension"), () => { window.postMessage({ type: "danzstak:track-list", list: JSON.parse(JSON.stringify(list)) }, location.origin); tell(t("Sigmund's extension has your list. Open {portal}, then the extension.", { portal: names.portal || "" })); }));
      send.append(actions);
      if (society && !society.excel) send.append(el("p", "set-tip", t("This Excel is DanzStak's layout, to copy from. Don't upload it: {society}'s own file isn't built in yet.", names)));
      const confirm = el("div", "set-confirm");
      const askDone = () => confirm.replaceChildren(button("ds-btn ds-btn--quiet", t("I submitted it"), () => {
        const row = el("div", "set-actions"); row.append(button("ds-btn ds-btn--go", t("Yes, I submitted it"), async () => { const next = await step(list, "submitted", { confirmed: true }); if (next) review(next); }), button("ds-btn ds-btn--quiet", t("Not yet"), askDone));
        confirm.replaceChildren(el("p", "set-note", t("Did you submit this list yourself, in the society's own portal?")), row);
      }));
      askDone(); send.append(confirm);
      if (society) { const small = el("p", "set-small", `${t("DanzStak is not a partner of {society}.", names)} `); small.append(link("", t("Read {society}'s page", names), society.about)); send.append(small); }
    }
    const foot = el("div", "set-actions");
    foot.append(button("ds-btn ds-btn--quiet", t(list.status === "submitted" ? "Reopen" : "Edit"), async () => { const next = await step(list, "draft"); if (next) edit(next); }), button("ds-btn ds-btn--quiet", t("Use it for another show"), () => { const { id, revision, status, exportedAt, submittedAt, updatedAt, ...rest } = list; edit({ ...blank(), performer: rest.performer, act: rest.act, tracks: rest.tracks }); dirty = true; tell(t("Copied. Check the show and the tracks.")); }), removal(list));
    screen(list.event, top, send, foot);
  }
  // Member or not is this device's answer about the member, asked once and never sent anywhere.
  function remembered() { try { return localStorage.getItem("danzstak_bumastemra_member") || ""; } catch { return ""; } }
  function remember(value) { try { localStorage.setItem("danzstak_bumastemra_member", value); } catch {} }

  async function load() {
    back.setAttribute("aria-label", t("Back"));
    const response = await fetch(`${API}/set-lists`, { credentials: "include", cache: "no-store" }).catch(() => null);
    if (response?.status === 401) { signIn(); return; }
    const data = response?.ok ? await response.json().catch(() => null) : null;
    if (!Array.isArray(data?.lists)) { screen(t("Track lists"), el("p", "set-note", t("Your track lists didn't load.")), button("ds-btn ds-btn--go", t("Try again"), load)); return; }
    state = data;
    const wanted = new URLSearchParams(location.search).get("gig");
    if (!wanted) { home(); return; }
    // From the reminder: that gig's own list, prefilled, or the list it already has.
    const have = state.lists.find(list => list.gig === wanted), gig = state.gigs.find(entry => entry.gig === wanted);
    history.replaceState(null, "", "setlists.html"); home();
    if (have) go(() => open(have)); else if (gig) go(() => edit(fromGig(gig))); else tell(t("That gig isn't waiting for a track list any more."));
  }
  const leave = () => !dirty || window.confirm(t("Leave without saving?"));
  back.addEventListener("click", event => { if (history.state?.setList) { event.preventDefault(); history.back(); } });
  window.addEventListener("popstate", () => { if (editing && !leave()) { history.pushState({ setList: true }, "", "setlists.html"); return; } if (!history.state?.setList) { tell(""); home(); } });
  window.addEventListener("beforeunload", event => { if (dirty) event.preventDefault(); });
  document.addEventListener("DOMContentLoaded", load);
})();
