// Owner dashboard, part 1: Watch (ops.html). One call, GET /ops/summary, answered only for the danzstak-owner group.
// A number the server didn't measure arrives as null and shows as "--", never as 0.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Visitors": "Visitatori", "Landing page": "Pagina iniziale", "UK page": "Pagina UK", "Europe page": "Pagina Europa", "Gig list": "Lista dei bandi", "Sigmund's builds": "Sigmund al lavoro", "Builds started": "Iniziati", "Builds finished": "Finiti", "Builds stopped": "Fermati", "Builds undone": "Annullati", "Members": "Membri", "Find a member": "Trova un membro", "Name, @username or email": "Nome, @username o email", "{n} members": "{n} membri", "Joined {date}": "Iscritto il {date}", "Give credits": "Dai crediti", "Close": "Chiudi", "Product": "Prodotto", "How many": "Quanti", "Minutes": "Minuti", "One less": "Uno in meno", "One more": "Uno in più", "Reason": "Motivo", "Tester, contest winner, apology…": "Tester, vincitore di un concorso, scuse…", "Give": "Dai", "Giving…": "Invio…", "Gave {n} × {product}.": "Dati {n} × {product}.", "Add a reason.": "Aggiungi un motivo.", "That didn't save. Try again.": "Non è stato salvato. Riprova.", "Already given.": "Già dato.", "No account found.": "Nessun account trovato.", "Has {n}": "Ne ha {n}", "AI EPK": "EPK con AI", "AI redesign": "Restyling con AI", "AI profile": "Profilo con AI", "AI shop listings": "Articoli negozio con AI", "Booking emails": "Email di booking", "Translation minutes": "Minuti di traduzione", "Press release sends": "Invii di comunicati stampa", "The Signal distribution; they wait until it opens": "Distribuzione di The Signal; restano in attesa finché apre", "AI shop (10 listings each)": "Negozio con AI (10 articoli l'uno)", "includes AI redesigns and 1 booking email": "include i restyling con AI e 1 email di booking", "Paused": "In pausa", "Searching…": "Cerco…", "Admin": "Amministrazione", "Watch": "Controllo", "Back to Mix": "Torna a Mix", "Refresh": "Aggiorna", "Health": "Stato", "Doors": "Porte", "People": "Persone", "Content": "Contenuti", "SYNC": "SYNC", "Money": "Soldi", "Reports": "Segnalazioni", "Places taken": "Posti presi", "of {n}": "su {n}", "Waitlist": "Lista d'attesa", "Sign-ups today": "Iscrizioni oggi", "Active today": "Attivi oggi", "Busiest day this week": "Giorno più attivo della settimana", "SYNC devices": "Dispositivi SYNC", "Posts": "Post", "Photos": "Foto", "Videos": "Video", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK pubblicati", "EPKs published (all)": "EPK pubblicati (tutti)", "Tribes": "Tribes", "Events": "Eventi", "Shop listings": "Articoli in vendita", "Codes texted": "Codici inviati", "Texts that failed": "SMS non partiti", "Calls": "Chiamate", "Test purchases": "Acquisti di prova", "Posts reported": "Post segnalati", "Errors (24 h)": "Errori (24 h)", "Slowest 5% (24 h)": "5% più lento (24 h)", "Mail bounces": "Email respinte", "Complaints": "Reclami", "Last deploy": "Ultimo deploy", "Live check": "Controllo live", "this week {n}": "questa settimana {n}", "today": "oggi", "Not measured yet": "Non ancora misurato", "Updated {time}": "Aggiornato alle {time}", "Couldn't load. Try again.": "Non si è caricato. Riprova.", "Try again": "Riprova", "Not found": "Pagina non trovata", "This page doesn't exist.": "Questa pagina non esiste.", "Sign in to see this page.": "Accedi per vedere questa pagina.", "Sign in": "Accedi", "OK": "OK", "Running": "In corso", "Failed": "Non riuscito", "Counting started {date}.": "Il conteggio è iniziato il {date}.", "Counts only. No member's email, number, message or post is shown here.": "Solo numeri. Qui non compaiono email, numeri, messaggi o post dei membri.", "up {n}% on last week": "{n}% in più della settimana scorsa", "down {n}% on last week": "{n}% in meno della settimana scorsa", "same as last week": "come la settimana scorsa" },
    fr: { "Visitors": "Visiteurs", "Landing page": "Page d'accueil", "UK page": "Page Royaume-Uni", "Europe page": "Page Europe", "Gig list": "Liste des appels", "Sigmund's builds": "Sigmund au travail", "Builds started": "Commencés", "Builds finished": "Terminés", "Builds stopped": "Arrêtés", "Builds undone": "Annulés", "Members": "Membres", "Find a member": "Trouver un membre", "Name, @username or email": "Nom, @utilisateur ou e-mail", "{n} members": "{n} membres", "Joined {date}": "Inscrit le {date}", "Give credits": "Donner des crédits", "Close": "Fermer", "Product": "Produit", "How many": "Combien", "Minutes": "Minutes", "One less": "Un de moins", "One more": "Un de plus", "Reason": "Motif", "Tester, contest winner, apology…": "Testeur, gagnant d'un concours, excuses…", "Give": "Donner", "Giving…": "Envoi…", "Gave {n} × {product}.": "Donné {n} × {product}.", "Add a reason.": "Ajoute un motif.", "That didn't save. Try again.": "L'enregistrement a échoué. Réessaie.", "Already given.": "Déjà donné.", "No account found.": "Aucun compte trouvé.", "Has {n}": "En a {n}", "AI EPK": "EPK par IA", "AI redesign": "Refonte par IA", "AI profile": "Profil par IA", "AI shop listings": "Articles boutique par IA", "Booking emails": "E-mails de booking", "Translation minutes": "Minutes de traduction", "Press release sends": "Envois de communiqués de presse", "The Signal distribution; they wait until it opens": "Distribution de The Signal ; ils attendent son ouverture", "AI shop (10 listings each)": "Boutique par IA (10 articles chacun)", "includes AI redesigns and 1 booking email": "avec les refontes par IA et 1 e-mail de booking", "Paused": "En pause", "Searching…": "Recherche…", "Admin": "Administration", "Watch": "Surveillance", "Back to Mix": "Retour à Mix", "Refresh": "Actualiser", "Health": "Santé", "Doors": "Portes", "People": "Membres", "Content": "Contenus", "SYNC": "SYNC", "Money": "Argent", "Reports": "Signalements", "Places taken": "Places prises", "of {n}": "sur {n}", "Waitlist": "Liste d'attente", "Sign-ups today": "Inscriptions aujourd'hui", "Active today": "Actifs aujourd'hui", "Busiest day this week": "Jour le plus actif de la semaine", "SYNC devices": "Appareils SYNC", "Posts": "Publications", "Photos": "Photos", "Videos": "Vidéos", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK publiés", "EPKs published (all)": "EPK publiés (tous)", "Tribes": "Tribes", "Events": "Événements", "Shop listings": "Articles en vente", "Codes texted": "Codes envoyés", "Texts that failed": "SMS échoués", "Calls": "Appels", "Test purchases": "Achats de test", "Posts reported": "Publications signalées", "Errors (24 h)": "Erreurs (24 h)", "Slowest 5% (24 h)": "5 % les plus lents (24 h)", "Mail bounces": "E-mails rejetés", "Complaints": "Plaintes", "Last deploy": "Dernier déploiement", "Live check": "Vérification en ligne", "this week {n}": "cette semaine {n}", "today": "aujourd'hui", "Not measured yet": "Pas encore mesuré", "Updated {time}": "Mis à jour à {time}", "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "Try again": "Réessayer", "Not found": "Page introuvable", "This page doesn't exist.": "Cette page n'existe pas.", "Sign in to see this page.": "Connecte-toi pour voir cette page.", "Sign in": "Se connecter", "OK": "OK", "Running": "En cours", "Failed": "Échec", "Counting started {date}.": "Comptage commencé le {date}.", "Counts only. No member's email, number, message or post is shown here.": "Des chiffres seulement. Aucun e-mail, numéro, message ni publication de membre ici.", "up {n}% on last week": "{n} % de plus que la semaine dernière", "down {n}% on last week": "{n} % de moins que la semaine dernière", "same as last week": "comme la semaine dernière" },
    es: { "Visitors": "Visitantes", "Landing page": "Página de inicio", "UK page": "Página de Reino Unido", "Europe page": "Página de Europa", "Gig list": "Lista de convocatorias", "Sigmund's builds": "Sigmund trabajando", "Builds started": "Empezados", "Builds finished": "Terminados", "Builds stopped": "Parados", "Builds undone": "Deshechos", "Members": "Miembros", "Find a member": "Buscar un miembro", "Name, @username or email": "Nombre, @usuario o correo", "{n} members": "{n} miembros", "Joined {date}": "Se unió el {date}", "Give credits": "Dar créditos", "Close": "Cerrar", "Product": "Producto", "How many": "Cuántos", "Minutes": "Minutos", "One less": "Uno menos", "One more": "Uno más", "Reason": "Motivo", "Tester, contest winner, apology…": "Probador, ganador de un concurso, disculpas…", "Give": "Dar", "Giving…": "Enviando…", "Gave {n} × {product}.": "Dados {n} × {product}.", "Add a reason.": "Añade un motivo.", "That didn't save. Try again.": "No se guardó. Inténtalo de nuevo.", "Already given.": "Ya se dio.", "No account found.": "No se encontró la cuenta.", "Has {n}": "Tiene {n}", "AI EPK": "EPK con IA", "AI redesign": "Rediseño con IA", "AI profile": "Perfil con IA", "AI shop listings": "Artículos de tienda con IA", "Booking emails": "Correos de booking", "Translation minutes": "Minutos de traducción", "Press release sends": "Envíos de notas de prensa", "The Signal distribution; they wait until it opens": "Distribución de The Signal; esperan hasta que abra", "AI shop (10 listings each)": "Tienda con IA (10 artículos cada una)", "includes AI redesigns and 1 booking email": "incluye los rediseños con IA y 1 correo de booking", "Paused": "En pausa", "Searching…": "Buscando…", "Admin": "Administración", "Watch": "Vigilancia", "Back to Mix": "Volver a Mix", "Refresh": "Actualizar", "Health": "Estado", "Doors": "Puertas", "People": "Personas", "Content": "Contenido", "SYNC": "SYNC", "Money": "Dinero", "Reports": "Denuncias", "Places taken": "Plazas ocupadas", "of {n}": "de {n}", "Waitlist": "Lista de espera", "Sign-ups today": "Altas hoy", "Active today": "Activos hoy", "Busiest day this week": "Día con más actividad de la semana", "SYNC devices": "Dispositivos SYNC", "Posts": "Publicaciones", "Photos": "Fotos", "Videos": "Vídeos", "Dailies": "Dailies", "The Roll": "The Roll", "EPKs published": "EPK publicados", "EPKs published (all)": "EPK publicados (todos)", "Tribes": "Tribes", "Events": "Eventos", "Shop listings": "Artículos en venta", "Codes texted": "Códigos enviados", "Texts that failed": "SMS fallidos", "Calls": "Llamadas", "Test purchases": "Compras de prueba", "Posts reported": "Publicaciones denunciadas", "Errors (24 h)": "Errores (24 h)", "Slowest 5% (24 h)": "5 % más lento (24 h)", "Mail bounces": "Correos rebotados", "Complaints": "Quejas", "Last deploy": "Último despliegue", "Live check": "Comprobación en vivo", "this week {n}": "esta semana {n}", "today": "hoy", "Not measured yet": "Aún sin medir", "Updated {time}": "Actualizado a las {time}", "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "Try again": "Reintentar", "Not found": "Página no encontrada", "This page doesn't exist.": "Esta página no existe.", "Sign in to see this page.": "Inicia sesión para ver esta página.", "Sign in": "Iniciar sesión", "OK": "OK", "Running": "En curso", "Failed": "Falló", "Counting started {date}.": "El recuento empezó el {date}.", "Counts only. No member's email, number, message or post is shown here.": "Solo cifras. Aquí no aparece ningún correo, número, mensaje ni publicación de miembros.", "up {n}% on last week": "{n} % más que la semana pasada", "down {n}% on last week": "{n} % menos que la semana pasada", "same as last week": "igual que la semana pasada" }
  };
  // Account actions and the log (spec 49 part 2).
  const MORE = {
    it: { "Erases the account and everything in it now. It can't be undone.": "Cancella subito l'account e tutto ciò che contiene. Non si può annullare.", "Tap again to erase": "Tocca di nuovo per cancellare", "Removed. Everything is erased.": "Rimosso. È stato cancellato tutto.", "Removed. The rest is erased within the hour.": "Rimosso. Il resto viene cancellato entro un'ora.", "Log": "Registro", "Account": "Account", "Account actions": "Azioni sull'account", "Action": "Azione", "Note (optional)": "Nota (facoltativa)", "Pause account": "Metti in pausa", "Resume account": "Riattiva l'account", "Sign out everywhere": "Disconnetti ovunque", "Remove from DanzStak": "Rimuovi da DanzStak", "Can read and download their data; can't post, message, call or sell.": "Può leggere e scaricare i suoi dati; non può pubblicare, scrivere messaggi, fare chiamate o vendere.", "Lifts the pause.": "Toglie la pausa.", "Ends every signed-in device.": "Chiude l'accesso su ogni dispositivo.", "Spam": "Spam", "Harassment": "Molestie", "Scam": "Truffa", "Impersonation": "Si spaccia per altri", "Copyright": "Copyright", "Under 13": "Sotto i 13 anni", "They asked": "L'ha chiesto", "Other": "Altro", "Pick a reason.": "Scegli un motivo.", "Working…": "In corso…", "Paused.": "In pausa.", "Resumed.": "Riattivato.", "Signed out of {n} devices.": "Disconnesso da {n} dispositivi.", "Already done.": "Già fatto.", "Sign in again to do this.": "Accedi di nuovo per farlo.", "Sign in again": "Accedi di nuovo", "This account is paused since {date}.": "Questo account è in pausa dal {date}.", "This account is active.": "Questo account è attivo.", "That's your own account.": "È il tuo account.", "An owner account can't be paused or signed out from here.": "Un account proprietario non si può mettere in pausa o disconnettere da qui.", "{n} entries": "{n} voci", "Nothing in the log yet.": "Ancora niente nel registro.", "Paused {name}": "Messo in pausa {name}", "Resumed {name}": "Riattivato {name}", "Signed out {name} everywhere": "Disconnesso {name} ovunque", "Gave {n} × {product} to {name}": "Dati {n} × {product} a {name}", "Founding member gift to {name}": "Regalo per i membri fondatori a {name}", "by {name}": "da {name}" },
    fr: { "Erases the account and everything in it now. It can't be undone.": "Efface le compte et tout son contenu maintenant. C'est irréversible.", "Tap again to erase": "Touche encore pour effacer", "Removed. Everything is erased.": "Retiré. Tout est effacé.", "Removed. The rest is erased within the hour.": "Retiré. Le reste est effacé dans l'heure.", "Log": "Journal", "Account": "Compte", "Account actions": "Actions sur le compte", "Action": "Action", "Note (optional)": "Note (facultative)", "Pause account": "Mettre en pause", "Resume account": "Réactiver le compte", "Sign out everywhere": "Déconnecter partout", "Remove from DanzStak": "Retirer de DanzStak", "Can read and download their data; can't post, message, call or sell.": "Peut lire et télécharger ses données ; ne peut ni publier, ni écrire, ni appeler, ni vendre.", "Lifts the pause.": "Lève la pause.", "Ends every signed-in device.": "Ferme la session sur tous les appareils.", "Spam": "Spam", "Harassment": "Harcèlement", "Scam": "Arnaque", "Impersonation": "Usurpation d'identité", "Copyright": "Droit d'auteur", "Under 13": "Moins de 13 ans", "They asked": "À sa demande", "Other": "Autre", "Pick a reason.": "Choisis un motif.", "Working…": "En cours…", "Paused.": "En pause.", "Resumed.": "Réactivé.", "Signed out of {n} devices.": "Déconnecté de {n} appareils.", "Already done.": "Déjà fait.", "Sign in again to do this.": "Reconnecte-toi pour faire ça.", "Sign in again": "Se reconnecter", "This account is paused since {date}.": "Ce compte est en pause depuis le {date}.", "This account is active.": "Ce compte est actif.", "That's your own account.": "C'est ton propre compte.", "An owner account can't be paused or signed out from here.": "Un compte propriétaire ne peut pas être mis en pause ou déconnecté d'ici.", "{n} entries": "{n} entrées", "Nothing in the log yet.": "Rien dans le journal pour l'instant.", "Paused {name}": "{name} mis en pause", "Resumed {name}": "{name} réactivé", "Signed out {name} everywhere": "{name} déconnecté partout", "Gave {n} × {product} to {name}": "{n} × {product} donnés à {name}", "Founding member gift to {name}": "Cadeau des membres fondateurs pour {name}", "by {name}": "par {name}" },
    es: { "Erases the account and everything in it now. It can't be undone.": "Borra la cuenta y todo lo que tiene ahora. No se puede deshacer.", "Tap again to erase": "Toca otra vez para borrar", "Removed. Everything is erased.": "Quitada. Se borró todo.", "Removed. The rest is erased within the hour.": "Quitada. El resto se borra en una hora.", "Log": "Registro", "Account": "Cuenta", "Account actions": "Acciones de la cuenta", "Action": "Acción", "Note (optional)": "Nota (opcional)", "Pause account": "Pausar la cuenta", "Resume account": "Reactivar la cuenta", "Sign out everywhere": "Cerrar sesión en todas partes", "Remove from DanzStak": "Quitar de DanzStak", "Can read and download their data; can't post, message, call or sell.": "Puede leer y descargar sus datos; no puede publicar, escribir mensajes, hacer llamadas ni vender.", "Lifts the pause.": "Quita la pausa.", "Ends every signed-in device.": "Cierra la sesión en todos los dispositivos.", "Spam": "Spam", "Harassment": "Acoso", "Scam": "Estafa", "Impersonation": "Suplantación", "Copyright": "Derechos de autor", "Under 13": "Menor de 13 años", "They asked": "Lo pidió", "Other": "Otro", "Pick a reason.": "Elige un motivo.", "Working…": "En curso…", "Paused.": "En pausa.", "Resumed.": "Reactivada.", "Signed out of {n} devices.": "Sesión cerrada en {n} dispositivos.", "Already done.": "Ya hecho.", "Sign in again to do this.": "Vuelve a iniciar sesión para hacerlo.", "Sign in again": "Iniciar sesión de nuevo", "This account is paused since {date}.": "Esta cuenta está en pausa desde el {date}.", "This account is active.": "Esta cuenta está activa.", "That's your own account.": "Es tu propia cuenta.", "An owner account can't be paused or signed out from here.": "Una cuenta propietaria no se puede pausar ni cerrar desde aquí.", "{n} entries": "{n} entradas", "Nothing in the log yet.": "Aún no hay nada en el registro.", "Paused {name}": "{name} en pausa", "Resumed {name}": "{name} reactivada", "Signed out {name} everywhere": "Sesión de {name} cerrada en todas partes", "Gave {n} × {product} to {name}": "{n} × {product} dados a {name}", "Founding member gift to {name}": "Regalo de miembro fundador para {name}", "by {name}": "por {name}" }
  };
  for (const [code, words] of Object.entries(MORE)) Object.assign(WORDS[code], words);
  Object.assign(WORDS.it, { "Changed the lockdown code": "Ha cambiato il codice di blocco", "Chose the lockdown code": "Ha scelto il codice di blocco", "Lockdown: {level}": "Blocco: {level}", "Signed everyone out": "Ha disconnesso tutti" });
  Object.assign(WORDS.fr, { "Changed the lockdown code": "A changé le code de verrouillage", "Chose the lockdown code": "A choisi le code de verrouillage", "Lockdown: {level}": "Verrouillage : {level}", "Signed everyone out": "A déconnecté tout le monde" });
  Object.assign(WORDS.es, { "Changed the lockdown code": "Cambió el código de bloqueo", "Chose the lockdown code": "Eligió el código de bloqueo", "Lockdown: {level}": "Bloqueo: {level}", "Signed everyone out": "Cerró la sesión de todos" });
  Object.assign(WORDS.it, { "Email code not entered": "Codice email non inserito", "No name yet": "Ancora senza nome" });
  Object.assign(WORDS.fr, { "Email code not entered": "Code e-mail non saisi", "No name yet": "Pas encore de nom" });
  Object.assign(WORDS.es, { "Email code not entered": "Código de correo sin introducir", "No name yet": "Aún sin nombre" });
  const REPORT_WORDS = {"it": {"Gig": "Concerto", "Reports": "Segnalazioni", "{n} open": "{n} aperte", "No reports. All quiet.": "Nessuna segnalazione. Tutto tranquillo.", "Close": "Chiudi", "Close report": "Chiudi segnalazione", "Take down": "Rimuovi", "Tap again to take it down everywhere": "Tocca di nuovo per rimuoverlo ovunque", "Closed.": "Chiusa.", "Taken down. The author was told why.": "Rimosso. L'autore è stato avvisato del motivo.", "Reported {n} times": "Segnalato {n} volte", "Waiting over a day": "In attesa da più di un giorno", "Tribe": "Tribe", "Post": "Post", "The post is already gone.": "Il post non c'è più.", "Photo": "Foto", "Video": "Video", "No words": "Nessun testo", "Hate speech": "Incitamento all'odio", "Violence": "Violenza", "Taken down": "Rimosso", "Closed": "Chiusa", "by {name}": "da {name}", "Took down a post by {name}": "Rimosso un post di {name}", "Closed a report on {name}": "Chiusa una segnalazione su {name}", "Closed a report": "Chiusa una segnalazione", "Open the Tribe": "Apri la Tribe", "Reporter said:": "Chi l'ha segnalato ha scritto:"}, "fr": {"Gig": "Concert", "Reports": "Signalements", "{n} open": "{n} ouverts", "No reports. All quiet.": "Aucun signalement. Tout est calme.", "Close": "Fermer", "Close report": "Classer", "Take down": "Retirer", "Tap again to take it down everywhere": "Touche encore pour le retirer partout", "Closed.": "Classé.", "Taken down. The author was told why.": "Retiré. L'auteur a été prévenu du motif.", "Reported {n} times": "Signalé {n} fois", "Waiting over a day": "En attente depuis plus d'un jour", "Tribe": "Tribe", "Post": "Publication", "The post is already gone.": "La publication n'existe plus.", "Photo": "Photo", "Video": "Vidéo", "No words": "Pas de texte", "Hate speech": "Discours de haine", "Violence": "Violence", "Taken down": "Retiré", "Closed": "Classé", "by {name}": "par {name}", "Took down a post by {name}": "Publication de {name} retirée", "Closed a report on {name}": "Signalement sur {name} classé", "Closed a report": "Signalement classé", "Open the Tribe": "Ouvrir la Tribe", "Reporter said:": "La personne qui signale a écrit :"}, "es": {"Gig": "Concierto", "Reports": "Denuncias", "{n} open": "{n} abiertas", "No reports. All quiet.": "No hay denuncias. Todo tranquilo.", "Close": "Cerrar", "Close report": "Cerrar denuncia", "Take down": "Retirar", "Tap again to take it down everywhere": "Toca otra vez para retirarlo en todas partes", "Closed.": "Cerrada.", "Taken down. The author was told why.": "Retirado. Se avisó al autor del motivo.", "Reported {n} times": "Denunciado {n} veces", "Waiting over a day": "Esperando más de un día", "Tribe": "Tribe", "Post": "Publicación", "The post is already gone.": "La publicación ya no existe.", "Photo": "Foto", "Video": "Vídeo", "No words": "Sin texto", "Hate speech": "Discurso de odio", "Violence": "Violencia", "Taken down": "Retirado", "Closed": "Cerrada", "by {name}": "por {name}", "Took down a post by {name}": "Publicación de {name} retirada", "Closed a report on {name}": "Denuncia sobre {name} cerrada", "Closed a report": "Denuncia cerrada", "Open the Tribe": "Abrir la Tribe", "Reporter said:": "Quien denunció escribió:"}};
  const WAIT_WORDS = {"it": {"Waitlist": "Lista d'attesa", "Let in": "Fai entrare", "Remove": "Togli", "Tap again to remove": "Tocca di nuovo per togliere", "{n} waiting": "{n} in attesa", "Nobody is waiting.": "Nessuno in attesa.", "Joined the list {date}": "In lista dal {date}", "Let in {date}": "Entrato il {date}", "Let in. They have 30 days to sign up.": "Fatto entrare. Ha 30 giorni per iscriversi.", "Removed.": "Tolto.", "Already let in.": "Già fatto entrare.", "Let in {name} from the waitlist": "Fatto entrare {name} dalla lista d'attesa", "Removed {name} from the waitlist": "Tolto {name} dalla lista d'attesa", "Let in recently": "Fatti entrare di recente"}, "fr": {"Waitlist": "Liste d'attente", "Let in": "Faire entrer", "Remove": "Retirer", "Tap again to remove": "Touche encore pour retirer", "{n} waiting": "{n} en attente", "Nobody is waiting.": "Personne n'attend.", "Joined the list {date}": "Sur la liste depuis le {date}", "Let in {date}": "Entré le {date}", "Let in. They have 30 days to sign up.": "Fait entrer. Il a 30 jours pour s'inscrire.", "Removed.": "Retiré.", "Already let in.": "Déjà fait entrer.", "Let in {name} from the waitlist": "{name} entré depuis la liste d'attente", "Removed {name} from the waitlist": "{name} retiré de la liste d'attente", "Let in recently": "Entrés récemment"}, "es": {"Waitlist": "Lista de espera", "Let in": "Dejar entrar", "Remove": "Quitar", "Tap again to remove": "Toca otra vez para quitar", "{n} waiting": "{n} esperando", "Nobody is waiting.": "No hay nadie esperando.", "Joined the list {date}": "En la lista desde el {date}", "Let in {date}": "Entró el {date}", "Let in. They have 30 days to sign up.": "Dejado entrar. Tiene 30 días para registrarse.", "Removed.": "Quitado.", "Already let in.": "Ya se dejó entrar.", "Let in {name} from the waitlist": "{name} entró desde la lista de espera", "Removed {name} from the waitlist": "{name} quitado de la lista de espera", "Let in recently": "Entraron hace poco"}};
  for (const [code, words] of Object.entries(WAIT_WORDS)) Object.assign(WORDS[code], words);
  const CODE_WORDS = {"it": {"Questions for Sigmund": "Domande per Sigmund", "used after the free ones; no end date": "usate dopo quelle gratis; senza scadenza", "Sigmund, 20 questions": "Sigmund, 20 domande", "Used after the free ones; no end date": "Usate dopo quelle gratis; senza scadenza", "Codes": "Codici", "What each code gives": "Cosa dà ogni codice", "How many codes": "Quanti codici", "Good for (days)": "Validi per (giorni)", "Make codes": "Crea i codici", "New codes: copy them now": "Codici nuovi: copiali ora", "They show only this once. DanzStak keeps a fingerprint, not the codes.": "Si vedono solo questa volta. DanzStak tiene un'impronta, non i codici.", "Copy all links": "Copia tutti i link", "Links copied.": "Link copiati.", "Couldn't copy. Select the codes and copy them.": "Non si è potuto copiare. Seleziona i codici e copiali.", "AI EPK": "EPK con AI", "AI Shop Manager": "AI Shop Manager", "SYNC Translation, 30 minutes": "Traduzione SYNC, 30 minuti", "AI profile": "Profilo con AI", "One EPK, with AI redesigns and 1 booking email": "Un EPK, con i restyling con AI e 1 email di booking", "Setup and up to 10 listings": "Configurazione e fino a 10 annunci", "Live captions in calls": "Sottotitoli in diretta nelle chiamate", "One AI-written profile": "Un profilo scritto dall'AI", "Made {n} codes.": "Creati {n} codici.", "Make 1 to 25 codes at a time.": "Crea da 1 a 25 codici alla volta.", "Codes last 1 to 365 days.": "I codici durano da 1 a 365 giorni.", "Choose what the codes give.": "Scegli cosa danno i codici.", "{n} unused · {m} used": "{n} da usare · {m} usati", "No codes yet.": "Ancora nessun codice.", "Unused": "Da usare", "Used": "Usato", "Cancelled": "Annullato", "Expired": "Scaduto", "Made {date} · ends {end}": "Creato il {date} · scade il {end}", "Used by {name} on {date}": "Usato da {name} il {date}", "Cancel": "Annulla", "Tap again to cancel": "Tocca di nuovo per annullare", "Cancelled.": "Annullato.", "That code was already used.": "Quel codice è già stato usato.", "No such code.": "Codice non trovato.", "Made {n} × {product} codes": "Creati {n} codici {product}", "Cancelled a {product} code {tail}": "Annullato un codice {product} {tail}", "{name} used a {product} code {tail}": "{name} ha usato un codice {product} {tail}", "Share": "Condividi"}, "fr": {"Questions for Sigmund": "Questions pour Sigmund", "used after the free ones; no end date": "utilisées après les gratuites ; elles n'expirent pas", "Sigmund, 20 questions": "Sigmund, 20 questions", "Used after the free ones; no end date": "Utilisées après les gratuites ; elles n'expirent pas", "Codes": "Codes", "What each code gives": "Ce que donne chaque code", "How many codes": "Combien de codes", "Good for (days)": "Valables (jours)", "Make codes": "Créer les codes", "New codes: copy them now": "Nouveaux codes : copie-les maintenant", "They show only this once. DanzStak keeps a fingerprint, not the codes.": "Ils ne s'affichent qu'une fois. DanzStak garde une empreinte, pas les codes.", "Copy all links": "Copier tous les liens", "Links copied.": "Liens copiés.", "Couldn't copy. Select the codes and copy them.": "Copie impossible. Sélectionne les codes et copie-les.", "AI EPK": "EPK avec IA", "AI Shop Manager": "AI Shop Manager", "SYNC Translation, 30 minutes": "Traduction SYNC, 30 minutes", "AI profile": "Profil avec IA", "One EPK, with AI redesigns and 1 booking email": "Un EPK, avec les refontes par IA et 1 e-mail de booking", "Setup and up to 10 listings": "Mise en place et jusqu'à 10 annonces", "Live captions in calls": "Sous-titres en direct dans les appels", "One AI-written profile": "Un profil écrit par l'IA", "Made {n} codes.": "{n} codes créés.", "Make 1 to 25 codes at a time.": "Crée de 1 à 25 codes à la fois.", "Codes last 1 to 365 days.": "Les codes durent de 1 à 365 jours.", "Choose what the codes give.": "Choisis ce que donnent les codes.", "{n} unused · {m} used": "{n} à utiliser · {m} utilisés", "No codes yet.": "Pas encore de codes.", "Unused": "À utiliser", "Used": "Utilisé", "Cancelled": "Annulé", "Expired": "Expiré", "Made {date} · ends {end}": "Créé le {date} · expire le {end}", "Used by {name} on {date}": "Utilisé par {name} le {date}", "Cancel": "Annuler", "Tap again to cancel": "Touche encore pour annuler", "Cancelled.": "Annulé.", "That code was already used.": "Ce code a déjà été utilisé.", "No such code.": "Code introuvable.", "Made {n} × {product} codes": "{n} codes {product} créés", "Cancelled a {product} code {tail}": "Code {product} {tail} annulé", "{name} used a {product} code {tail}": "{name} a utilisé un code {product} {tail}", "Share": "Partager"}, "es": {"Questions for Sigmund": "Preguntas para Sigmund", "used after the free ones; no end date": "se usan después de las gratis; no caducan", "Sigmund, 20 questions": "Sigmund, 20 preguntas", "Used after the free ones; no end date": "Se usan después de las gratis; no caducan", "Codes": "Códigos", "What each code gives": "Qué da cada código", "How many codes": "Cuántos códigos", "Good for (days)": "Válidos por (días)", "Make codes": "Crear los códigos", "New codes: copy them now": "Códigos nuevos: cópialos ahora", "They show only this once. DanzStak keeps a fingerprint, not the codes.": "Solo se ven esta vez. DanzStak guarda una huella, no los códigos.", "Copy all links": "Copiar todos los enlaces", "Links copied.": "Enlaces copiados.", "Couldn't copy. Select the codes and copy them.": "No se pudo copiar. Selecciona los códigos y cópialos.", "AI EPK": "EPK con IA", "AI Shop Manager": "AI Shop Manager", "SYNC Translation, 30 minutes": "Traducción SYNC, 30 minutos", "AI profile": "Perfil con IA", "One EPK, with AI redesigns and 1 booking email": "Un EPK, con los rediseños con IA y 1 correo de contratación", "Setup and up to 10 listings": "Configuración y hasta 10 anuncios", "Live captions in calls": "Subtítulos en directo en las llamadas", "One AI-written profile": "Un perfil escrito por la IA", "Made {n} codes.": "{n} códigos creados.", "Make 1 to 25 codes at a time.": "Crea de 1 a 25 códigos a la vez.", "Codes last 1 to 365 days.": "Los códigos duran de 1 a 365 días.", "Choose what the codes give.": "Elige qué dan los códigos.", "{n} unused · {m} used": "{n} sin usar · {m} usados", "No codes yet.": "Todavía no hay códigos.", "Unused": "Sin usar", "Used": "Usado", "Cancelled": "Cancelado", "Expired": "Caducado", "Made {date} · ends {end}": "Creado el {date} · caduca el {end}", "Used by {name} on {date}": "Usado por {name} el {date}", "Cancel": "Cancelar", "Tap again to cancel": "Toca otra vez para cancelar", "Cancelled.": "Cancelado.", "That code was already used.": "Ese código ya se usó.", "No such code.": "No se encontró el código.", "Made {n} × {product} codes": "{n} códigos {product} creados", "Cancelled a {product} code {tail}": "Cancelado un código {product} {tail}", "{name} used a {product} code {tail}": "{name} usó un código {product} {tail}", "Share": "Compartir"}};
  for (const [code, words] of Object.entries(CODE_WORDS)) for (const [key, value] of Object.entries(words)) if (!WORDS[code][key]) WORDS[code][key] = value;
  for (const [code, words] of Object.entries(REPORT_WORDS)) Object.assign(WORDS[code], { ...words, "Close": WORDS[code]["Close"] || words["Close"], "by {name}": WORDS[code]["by {name}"] || words["by {name}"] });
  // Our assets (spec 49 Part 6, owner 2026-12-09: "the dbase is the knowledge of the business").
  const ASSET_WORDS = {"it": {"Club": "Club", "Promoter": "Promoter", "Record shop": "Negozio di dischi", "Radio station": "Radio", "News outlet": "Testata", "Our assets": "I nostri asset", "The directory": "La directory", "On DanzStak": "Su DanzStak", "Clubs": "Club", "Promoters": "Promoter", "Record shops": "Negozi di dischi", "Radio stations": "Stazioni radio", "News outlets": "Testate", "+{n} today": "+{n} oggi", "+{n} this week": "+{n} questa settimana", "{n} removed": "{n} tolti", "No growth in 7 days": "Nessuna crescita in 7 giorni", "Verified {n}": "Verificati {n}", "With a booking email {n}": "Con email di booking {n}", "Website only {n}": "Solo sito {n}", "Pay-to-play {n}": "Pay-to-play {n}", "Counted {date}": "Contati il {date}", "Not counted yet": "Non ancora contati", "Count again": "Conta di nuovo", "Counting…": "Sto contando…", "Counted.": "Contati.", "That didn't count. Try again.": "Il conteggio non è riuscito. Riprova.", "Members": "Membri", "Artists with an EPK": "Artisti con un EPK", "Verified artists": "Artisti verificati", "Shop items": "Articoli in vendita", "Shops": "Negozi", "Fans on lists": "Fan nelle liste", "Tribes": "Tribes", "Search": "Cerca", "Name or town": "Nome o città", "Download CSV": "Scarica CSV", "{n} listed": "{n} in elenco", "Showing {n} of {m}": "{n} di {m} mostrati", "Nothing here yet.": "Ancora niente qui.", "Loading…": "Carico…", "Open the list of {kind}": "Apri l'elenco: {kind}", "Added {date}": "Aggiunto il {date}"}, "fr": {"Club": "Club", "Promoter": "Organisateur", "Record shop": "Disquaire", "Radio station": "Radio", "News outlet": "Média", "Our assets": "Nos actifs", "The directory": "L'annuaire", "On DanzStak": "Sur DanzStak", "Clubs": "Clubs", "Promoters": "Promoteurs", "Record shops": "Disquaires", "Radio stations": "Radios", "News outlets": "Médias", "+{n} today": "+{n} aujourd'hui", "+{n} this week": "+{n} cette semaine", "{n} removed": "{n} retirés", "No growth in 7 days": "Aucune croissance en 7 jours", "Verified {n}": "Vérifiés {n}", "With a booking email {n}": "Avec e-mail de booking {n}", "Website only {n}": "Site seulement {n}", "Pay-to-play {n}": "Pay-to-play {n}", "Counted {date}": "Comptés le {date}", "Not counted yet": "Pas encore comptés", "Count again": "Recompter", "Counting…": "Comptage…", "Counted.": "Comptés.", "That didn't count. Try again.": "Le comptage a échoué. Réessaie.", "Members": "Membres", "Artists with an EPK": "Artistes avec un EPK", "Verified artists": "Artistes vérifiés", "Shop items": "Articles en vente", "Shops": "Boutiques", "Fans on lists": "Fans inscrits", "Tribes": "Tribes", "Search": "Rechercher", "Name or town": "Nom ou ville", "Download CSV": "Télécharger le CSV", "{n} listed": "{n} dans la liste", "Showing {n} of {m}": "{n} sur {m} affichés", "Nothing here yet.": "Rien ici pour l'instant.", "Loading…": "Chargement…", "Open the list of {kind}": "Ouvrir la liste : {kind}", "Added {date}": "Ajouté le {date}"}, "es": {"Club": "Club", "Promoter": "Promotor", "Record shop": "Tienda de discos", "Radio station": "Radio", "News outlet": "Medio", "Our assets": "Nuestros activos", "The directory": "El directorio", "On DanzStak": "En DanzStak", "Clubs": "Clubes", "Promoters": "Promotores", "Record shops": "Tiendas de discos", "Radio stations": "Emisoras de radio", "News outlets": "Medios", "+{n} today": "+{n} hoy", "+{n} this week": "+{n} esta semana", "{n} removed": "{n} quitados", "No growth in 7 days": "Sin crecimiento en 7 días", "Verified {n}": "Verificados {n}", "With a booking email {n}": "Con correo de booking {n}", "Website only {n}": "Solo web {n}", "Pay-to-play {n}": "Pay-to-play {n}", "Counted {date}": "Contados el {date}", "Not counted yet": "Aún sin contar", "Count again": "Contar de nuevo", "Counting…": "Contando…", "Counted.": "Contados.", "That didn't count. Try again.": "No se pudo contar. Inténtalo de nuevo.", "Members": "Miembros", "Artists with an EPK": "Artistas con un EPK", "Verified artists": "Artistas verificados", "Shop items": "Artículos en venta", "Shops": "Tiendas", "Fans on lists": "Fans en listas", "Tribes": "Tribes", "Search": "Buscar", "Name or town": "Nombre o ciudad", "Download CSV": "Descargar CSV", "{n} listed": "{n} en la lista", "Showing {n} of {m}": "Mostrando {n} de {m}", "Nothing here yet.": "Aún no hay nada aquí.", "Loading…": "Cargando…", "Open the list of {kind}": "Abrir la lista: {kind}", "Added {date}": "Añadido el {date}"}};
  for (const [code, list] of Object.entries(ASSET_WORDS)) for (const [key, value] of Object.entries(list)) if (!WORDS[code][key]) WORDS[code][key] = value;
  const OUTLET_WORDS = {"it": {"Outlets": "Testate", "Add an outlet": "Aggiungi una testata", "Type its website. DanzStak reads only that site (its home page and its submit or contact page) and nothing is sent to it.": "Scrivi il suo sito. DanzStak legge solo quel sito (la home e la pagina per inviare o i contatti) e non gli manda niente.", "Website": "Sito", "Read the site": "Leggi il sito", "Check and save": "Controlla e salva", "Name": "Nome", "Kind": "Tipo", "How it takes news": "Come riceve le notizie", "Its news address": "Il suo indirizzo per le notizie", "Submit page": "Pagina per inviare", "Genres": "Generi", "Regions": "Zone", "Languages": "Lingue", "Save as candidate": "Salva come candidata", "Find an outlet": "Trova una testata", "Name, genre or region": "Nome, genere o zona", "Magazine": "Rivista", "Blog": "Blog", "Regional paper": "Giornale locale", "Radio station": "Radio", "Radio show": "Programma radio", "Podcast": "Podcast", "Email": "Email", "Form only": "Solo modulo", "Paid platform": "Piattaforma a pagamento", "None found": "Nessuno trovato", "Candidate": "Candidata", "Invited": "Invitata", "Joined": "Iscritta", "Left": "Uscita", "Maybe closed": "Forse chiusa", "That isn't a website.": "Non è un sito.", "That address isn't a public website.": "Quell'indirizzo non è un sito pubblico.", "The site asks robots not to read it.": "Il sito chiede ai robot di non leggerlo.", "The site didn't answer.": "Il sito non ha risposto.", "It sends visitors to another site. Type that one.": "Manda i visitatori a un altro sito. Scrivi quello.", "Type the outlet's website.": "Scrivi il sito della testata.", "Reading the site…": "Leggo il sito…", "Read. Check it and save.": "Letto. Controlla e salva.", "Read from {page}": "Letto da {page}", "Saved: {name}": "Salvata: {name}", "Checked. Up to date.": "Controllata. È aggiornata.", "Re-check due": "Da ricontrollare", "Checked {date}": "Controllata il {date}", "Edit": "Modifica", "Re-check": "Ricontrolla", "Status": "Stato", "All": "Tutte", "{n} of {total} outlets": "{n} di {total} testate", "No outlets yet. Add the first one above.": "Ancora nessuna testata. Aggiungi la prima qui sopra.", "That site is already in the directory as something else.": "Quel sito è già nell'elenco come altro.", "News outlet": "Testata giornalistica"}, "fr": {"Outlets": "Médias", "Add an outlet": "Ajouter un média", "Type its website. DanzStak reads only that site (its home page and its submit or contact page) and nothing is sent to it.": "Tape son site. DanzStak lit seulement ce site (l'accueil et la page d'envoi ou de contact) et ne lui envoie rien.", "Website": "Site", "Read the site": "Lire le site", "Check and save": "Vérifier et enregistrer", "Name": "Nom", "Kind": "Type", "How it takes news": "Comment il reçoit les infos", "Its news address": "Son adresse pour les infos", "Submit page": "Page d'envoi", "Genres": "Genres", "Regions": "Régions", "Languages": "Langues", "Save as candidate": "Enregistrer comme candidat", "Find an outlet": "Trouver un média", "Name, genre or region": "Nom, genre ou région", "Magazine": "Magazine", "Blog": "Blog", "Regional paper": "Journal régional", "Radio station": "Radio", "Radio show": "Émission de radio", "Podcast": "Podcast", "Email": "E-mail", "Form only": "Formulaire seulement", "Paid platform": "Plateforme payante", "None found": "Rien trouvé", "Candidate": "Candidat", "Invited": "Invité", "Joined": "Inscrit", "Left": "Parti", "Maybe closed": "Peut-être fermé", "That isn't a website.": "Ce n'est pas un site.", "That address isn't a public website.": "Cette adresse n'est pas un site public.", "The site asks robots not to read it.": "Le site demande aux robots de ne pas le lire.", "The site didn't answer.": "Le site n'a pas répondu.", "It sends visitors to another site. Type that one.": "Il envoie les visiteurs vers un autre site. Tape celui-là.", "Type the outlet's website.": "Tape le site du média.", "Reading the site…": "Lecture du site…", "Read. Check it and save.": "Lu. Vérifie et enregistre.", "Read from {page}": "Lu sur {page}", "Saved: {name}": "Enregistré : {name}", "Checked. Up to date.": "Vérifié. À jour.", "Re-check due": "À revérifier", "Checked {date}": "Vérifié le {date}", "Edit": "Modifier", "Re-check": "Revérifier", "Status": "État", "All": "Tous", "{n} of {total} outlets": "{n} sur {total} médias", "No outlets yet. Add the first one above.": "Aucun média pour l'instant. Ajoute le premier ci-dessus.", "That site is already in the directory as something else.": "Ce site est déjà dans l'annuaire sous une autre forme.", "News outlet": "Média d'information"}, "es": {"Outlets": "Medios", "Add an outlet": "Añadir un medio", "Type its website. DanzStak reads only that site (its home page and its submit or contact page) and nothing is sent to it.": "Escribe su web. DanzStak lee solo esa web (la portada y la página de envíos o contacto) y no le envía nada.", "Website": "Web", "Read the site": "Leer la web", "Check and save": "Revisar y guardar", "Name": "Nombre", "Kind": "Tipo", "How it takes news": "Cómo recibe noticias", "Its news address": "Su dirección para noticias", "Submit page": "Página de envíos", "Genres": "Géneros", "Regions": "Zonas", "Languages": "Idiomas", "Save as candidate": "Guardar como candidato", "Find an outlet": "Buscar un medio", "Name, genre or region": "Nombre, género o zona", "Magazine": "Revista", "Blog": "Blog", "Regional paper": "Periódico local", "Radio station": "Radio", "Radio show": "Programa de radio", "Podcast": "Pódcast", "Email": "Correo", "Form only": "Solo formulario", "Paid platform": "Plataforma de pago", "None found": "No se encontró", "Candidate": "Candidato", "Invited": "Invitado", "Joined": "Unido", "Left": "Se fue", "Maybe closed": "Quizá cerrado", "That isn't a website.": "Eso no es una web.", "That address isn't a public website.": "Esa dirección no es una web pública.", "The site asks robots not to read it.": "La web pide a los robots que no la lean.", "The site didn't answer.": "La web no respondió.", "It sends visitors to another site. Type that one.": "Envía a los visitantes a otra web. Escribe esa.", "Type the outlet's website.": "Escribe la web del medio.", "Reading the site…": "Leyendo la web…", "Read. Check it and save.": "Leído. Revisa y guarda.", "Read from {page}": "Leído en {page}", "Saved: {name}": "Guardado: {name}", "Checked. Up to date.": "Revisado. Al día.", "Re-check due": "Toca revisar", "Checked {date}": "Revisado el {date}", "Edit": "Editar", "Re-check": "Revisar de nuevo", "Status": "Estado", "All": "Todos", "{n} of {total} outlets": "{n} de {total} medios", "No outlets yet. Add the first one above.": "Aún no hay medios. Añade el primero arriba.", "That site is already in the directory as something else.": "Esa web ya está en el directorio como otra cosa.", "News outlet": "Medio de noticias"}};
  for (const [code, list] of Object.entries(OUTLET_WORDS)) for (const [key, value] of Object.entries(list)) WORDS[code][key] = value;
  const PASTE_WORDS = {"it": {"Add by name": "Aggiungi per nome", "One genre and kind at a time: paste up to 500 outlet names, one per line. Sigmund looks each one up and keeps only what the outlet's own website says. The names stay on this device.": "Un genere e un tipo alla volta: incolla fino a 500 nomi di testate, uno per riga. Sigmund li cerca uno per uno e tiene solo quello che dice il sito della testata. I nomi restano su questo dispositivo.", "Genre": "Genere", "Outlet names, one per line": "Nomi delle testate, uno per riga", "Check these names": "Controlla questi nomi", "Stop and clear the list": "Ferma e svuota l'elenco", "Clear the list": "Svuota l'elenco", "Pick a genre and a kind.": "Scegli un genere e un tipo.", "Paste 1 to 500 names, one per line.": "Incolla da 1 a 500 nomi, uno per riga.", "{genre}, {kind}: checked {done} of {total} · kept {kept} · not kept {dropped}": "{genre}, {kind}: controllati {done} su {total} · tenuti {kept} · scartati {dropped}", "Done.": "Fatto.", "Not kept ({n})": "Scartati ({n})", "No site found": "Nessun sito trovato", "Takes no submissions": "Non accetta proposte", "Nothing new in 6 months": "Niente di nuovo da 6 mesi", "Not about music or arts": "Non parla di musica o arte", "Sigmund checked 1,000 names today. He carries on tomorrow.": "Oggi Sigmund ha controllato 1.000 nomi. Continua domani.", "That's 20 pastes today. Paste more tomorrow.": "Oggi sono 20 elenchi. Incollane altri domani.", "Web search isn't switched on.": "La ricerca web non è attiva.", "One genre and kind at a time: paste outlet names, one per line, or upload a file. Sigmund looks each one up and keeps only what the outlet's own website says. The names stay on this device.": "Un genere e un tipo alla volta: incolla i nomi delle testate, uno per riga, o carica un file. Sigmund li cerca uno per uno e tiene solo quello che dice il sito della testata. I nomi restano su questo dispositivo.", "Upload files": "Carica file", "One or more .txt or .csv files, one outlet per line. They are read on this device only.": "Uno o più file .txt o .csv, una testata per riga. Vengono letti solo su questo dispositivo.", "{n} names from {files} files": "{n} nomi da {files} file", "That file has no names in it.": "Quel file non contiene nomi.", "Couldn't read that file. Use a .txt or .csv file.": "Impossibile leggere il file. Usa un file .txt o .csv.", "Add 1 to 5,000 names, one per line.": "Aggiungi da 1 a 5.000 nomi, uno per riga.", "{n} more waiting": "altri {n} in attesa", "Genre (optional)": "Genere (facoltativo)", "Pick a kind.": "Scegli un tipo.", "Any genre": "Ogni genere", "One kind at a time, a genre if you like: paste outlet names, one per line, or upload files. Sigmund looks each one up and keeps only what the outlet's own website says. News outlets can cover any kind of news. The names stay on this device.": "Un tipo alla volta, un genere se vuoi: incolla i nomi delle testate, uno per riga, o carica dei file. Sigmund li cerca uno per uno e tiene solo quello che dice il sito della testata. Le testate giornalistiche possono trattare qualsiasi tipo di notizie. I nomi restano su questo dispositivo."}, "fr": {"Add by name": "Ajouter par nom", "One genre and kind at a time: paste up to 500 outlet names, one per line. Sigmund looks each one up and keeps only what the outlet's own website says. The names stay on this device.": "Un genre et un type à la fois : colle jusqu'à 500 noms de médias, un par ligne. Sigmund les cherche un par un et ne garde que ce que dit le site du média. Les noms restent sur cet appareil.", "Genre": "Genre", "Outlet names, one per line": "Noms des médias, un par ligne", "Check these names": "Vérifier ces noms", "Stop and clear the list": "Arrêter et vider la liste", "Clear the list": "Vider la liste", "Pick a genre and a kind.": "Choisis un genre et un type.", "Paste 1 to 500 names, one per line.": "Colle de 1 à 500 noms, un par ligne.", "{genre}, {kind}: checked {done} of {total} · kept {kept} · not kept {dropped}": "{genre}, {kind} : {done} vérifiés sur {total} · {kept} gardés · {dropped} écartés", "Done.": "Terminé.", "Not kept ({n})": "Écartés ({n})", "No site found": "Aucun site trouvé", "Takes no submissions": "N'accepte pas d'envois", "Nothing new in 6 months": "Rien de neuf depuis 6 mois", "Not about music or arts": "Ne parle pas de musique ni d'art", "Sigmund checked 1,000 names today. He carries on tomorrow.": "Sigmund a vérifié 1 000 noms aujourd'hui. Il continue demain.", "That's 20 pastes today. Paste more tomorrow.": "Ça fait 20 listes aujourd'hui. Colle la suite demain.", "Web search isn't switched on.": "La recherche web n'est pas activée.", "One genre and kind at a time: paste outlet names, one per line, or upload a file. Sigmund looks each one up and keeps only what the outlet's own website says. The names stay on this device.": "Un genre et un type à la fois : colle les noms des médias, un par ligne, ou envoie un fichier. Sigmund les cherche un par un et ne garde que ce que dit le site du média. Les noms restent sur cet appareil.", "Upload files": "Envoyer des fichiers", "One or more .txt or .csv files, one outlet per line. They are read on this device only.": "Un ou plusieurs fichiers .txt ou .csv, un média par ligne. Ils sont lus sur cet appareil seulement.", "{n} names from {files} files": "{n} noms depuis {files} fichiers", "That file has no names in it.": "Ce fichier ne contient aucun nom.", "Couldn't read that file. Use a .txt or .csv file.": "Impossible de lire ce fichier. Utilise un fichier .txt ou .csv.", "Add 1 to 5,000 names, one per line.": "Ajoute de 1 à 5 000 noms, un par ligne.", "{n} more waiting": "{n} autres en attente", "Genre (optional)": "Genre (facultatif)", "Pick a kind.": "Choisis un type.", "Any genre": "Tous genres", "One kind at a time, a genre if you like: paste outlet names, one per line, or upload files. Sigmund looks each one up and keeps only what the outlet's own website says. News outlets can cover any kind of news. The names stay on this device.": "Un type à la fois, un genre si tu veux : colle les noms des médias, un par ligne, ou envoie des fichiers. Sigmund les cherche un par un et ne garde que ce que dit le site du média. Les médias d'information peuvent couvrir tout type d'actualité. Les noms restent sur cet appareil."}, "es": {"Add by name": "Añadir por nombre", "One genre and kind at a time: paste up to 500 outlet names, one per line. Sigmund looks each one up and keeps only what the outlet's own website says. The names stay on this device.": "Un género y un tipo cada vez: pega hasta 500 nombres de medios, uno por línea. Sigmund los busca uno a uno y guarda solo lo que dice la web del medio. Los nombres se quedan en este dispositivo.", "Genre": "Género", "Outlet names, one per line": "Nombres de medios, uno por línea", "Check these names": "Revisar estos nombres", "Stop and clear the list": "Parar y vaciar la lista", "Clear the list": "Vaciar la lista", "Pick a genre and a kind.": "Elige un género y un tipo.", "Paste 1 to 500 names, one per line.": "Pega de 1 a 500 nombres, uno por línea.", "{genre}, {kind}: checked {done} of {total} · kept {kept} · not kept {dropped}": "{genre}, {kind}: revisados {done} de {total} · guardados {kept} · descartados {dropped}", "Done.": "Hecho.", "Not kept ({n})": "Descartados ({n})", "No site found": "No se encontró web", "Takes no submissions": "No acepta envíos", "Nothing new in 6 months": "Nada nuevo en 6 meses", "Not about music or arts": "No trata de música ni arte", "Sigmund checked 1,000 names today. He carries on tomorrow.": "Sigmund revisó 1.000 nombres hoy. Sigue mañana.", "That's 20 pastes today. Paste more tomorrow.": "Hoy ya van 20 listas. Pega más mañana.", "Web search isn't switched on.": "La búsqueda web no está activada.", "One genre and kind at a time: paste outlet names, one per line, or upload a file. Sigmund looks each one up and keeps only what the outlet's own website says. The names stay on this device.": "Un género y un tipo cada vez: pega los nombres de los medios, uno por línea, o sube un archivo. Sigmund los busca uno a uno y guarda solo lo que dice la web del medio. Los nombres se quedan en este dispositivo.", "Upload files": "Subir archivos", "One or more .txt or .csv files, one outlet per line. They are read on this device only.": "Uno o más archivos .txt o .csv, un medio por línea. Se leen solo en este dispositivo.", "{n} names from {files} files": "{n} nombres de {files} archivos", "That file has no names in it.": "Ese archivo no tiene nombres.", "Couldn't read that file. Use a .txt or .csv file.": "No se pudo leer el archivo. Usa un archivo .txt o .csv.", "Add 1 to 5,000 names, one per line.": "Añade de 1 a 5.000 nombres, uno por línea.", "{n} more waiting": "{n} más en espera", "Genre (optional)": "Género (opcional)", "Pick a kind.": "Elige un tipo.", "Any genre": "Cualquier género", "One kind at a time, a genre if you like: paste outlet names, one per line, or upload files. Sigmund looks each one up and keeps only what the outlet's own website says. News outlets can cover any kind of news. The names stay on this device.": "Un tipo cada vez, un género si quieres: pega los nombres de los medios, uno por línea, o sube archivos. Sigmund los busca uno a uno y guarda solo lo que dice la web del medio. Los medios de noticias pueden cubrir cualquier tipo de noticias. Los nombres se quedan en este dispositivo."}};
  for (const [code, list] of Object.entries(PASTE_WORDS)) for (const [key, value] of Object.entries(list)) WORDS[code][key] = value;
  const INVITE_WORDS = {"it": {"Invite": "Invita", "Tap again to send the invite": "Tocca di nuovo per mandare l'invito", "Sending the invite…": "Mando l'invito…", "Invite sent.": "Invito mandato.", "Invited {date}": "Invitata il {date}", "Joined {date}": "Iscritta il {date}", "Already invited. One invite per outlet, ever.": "Già invitata. Un solo invito per testata.", "Only a candidate can be invited.": "Si può invitare solo una candidata.", "No email to Germany or Austria. Use their form.": "Niente email in Germania o Austria. Usa il loro modulo.", "No news address on their site. Use their form.": "Nessun indirizzo per le notizie sul sito. Usa il loro modulo.", "Read their site first, so we know where the address came from.": "Prima leggi il sito, così sappiamo da dove viene l'indirizzo.", "That address asked not to be emailed. Use their form.": "Quell'indirizzo ha chiesto di non ricevere email. Usa il loro modulo.", "The invite didn't send. Try again in a minute.": "L'invito non è partito. Riprova tra un minuto.", "That outlet isn't in the directory.": "Quella testata non è nell'elenco."}, "fr": {"Invite": "Inviter", "Tap again to send the invite": "Touche encore pour envoyer l'invitation", "Sending the invite…": "Envoi de l'invitation…", "Invite sent.": "Invitation envoyée.", "Invited {date}": "Invité le {date}", "Joined {date}": "Inscrit le {date}", "Already invited. One invite per outlet, ever.": "Déjà invité. Une seule invitation par média.", "Only a candidate can be invited.": "Seul un candidat peut être invité.", "No email to Germany or Austria. Use their form.": "Pas d'e-mail vers l'Allemagne ou l'Autriche. Utilise leur formulaire.", "No news address on their site. Use their form.": "Pas d'adresse pour les infos sur leur site. Utilise leur formulaire.", "Read their site first, so we know where the address came from.": "Lis d'abord leur site, pour savoir d'où vient l'adresse.", "That address asked not to be emailed. Use their form.": "Cette adresse a demandé à ne plus recevoir d'e-mails. Utilise leur formulaire.", "The invite didn't send. Try again in a minute.": "L'invitation n'est pas partie. Réessaie dans une minute.", "That outlet isn't in the directory.": "Ce média n'est pas dans l'annuaire."}, "es": {"Invite": "Invitar", "Tap again to send the invite": "Toca otra vez para enviar la invitación", "Sending the invite…": "Enviando la invitación…", "Invite sent.": "Invitación enviada.", "Invited {date}": "Invitado el {date}", "Joined {date}": "Unido el {date}", "Already invited. One invite per outlet, ever.": "Ya invitado. Una sola invitación por medio.", "Only a candidate can be invited.": "Solo se puede invitar a un candidato.", "No email to Germany or Austria. Use their form.": "Sin correo a Alemania ni Austria. Usa su formulario.", "No news address on their site. Use their form.": "Sin dirección para noticias en su web. Usa su formulario.", "Read their site first, so we know where the address came from.": "Lee primero su web, para saber de dónde viene la dirección.", "That address asked not to be emailed. Use their form.": "Esa dirección pidió no recibir correos. Usa su formulario.", "The invite didn't send. Try again in a minute.": "La invitación no salió. Inténtalo en un minuto.", "That outlet isn't in the directory.": "Ese medio no está en el directorio."}};
  for (const [code, list] of Object.entries(INVITE_WORDS)) for (const [key, value] of Object.entries(list)) WORDS[code][key] = value;
  // A tight database (owner 2026-12-13: "make a tight dbase").
  const TIGHT_WORDS = {"it": {"Tight database": "Database in ordine", "Listed twice": "Elencati due volte", "Never checked": "Mai controllati", "Closed or dead signs": "Segni di chiusura", "Addresses not verified": "Indirizzi non verificati", "Free-mail addresses": "Indirizzi di webmail", "Held: DE, AT, CH, LI": "In attesa: DE, AT, CH, LI", "No country": "Senza paese", "Social page as website": "Pagina social come sito", "Checked over 90 days ago": "Controllati oltre 90 giorni fa", "Job: marks for you to merge, on your tap": "Lavoro: segni da unire per te, al tuo tocco", "Job: Sigmund's checks": "Lavoro: i controlli di Sigmund", "Job: map check, then your call": "Lavoro: controllo sulla mappa, poi decidi tu", "Job: move out on your tap; Sigmund re-checks the rest": "Lavoro: sposta fuori al tuo tocco; Sigmund ricontrolla il resto", "Job: held until the lawyer says yes": "Lavoro: in attesa del sì dell'avvocato", "Job: country from each address, on your tap": "Lavoro: il paese da ogni indirizzo, al tuo tocco", "Job: Sigmund finds its own site": "Lavoro: Sigmund trova il suo sito", "No website {n}": "Senza sito {n}", "With a website {n}": "Con sito {n}", "Up in 7 days": "In aumento in 7 giorni", "{v} of {n} rows have a verified contact": "{v} righe su {n} hanno un contatto verificato", "Counts only. Nothing changes until you tap a fix.": "Solo conteggi. Non cambia nulla finché non tocchi una correzione.", "From addresses {n}": "Dagli indirizzi {n}", "Fill {n} countries": "Completa {n} paesi", "Tap again to fill {n} countries": "Tocca di nuovo per completare {n} paesi", "Filling…": "Completo…", "Filled {n}.": "Completati {n}.", "Filled {n}. {m} to go: tap Fill again.": "Completati {n}. Ne restano {m}: tocca di nuovo Completa.", "That didn't fill. Try again.": "Non è riuscito. Riprova.", "To mark {n}": "Da segnare {n}", "For a look {n}": "Da guardare {n}", "Marked {n}": "Segnati {n}", "Mark {n} doubles": "Segna {n} doppi", "Tap again to mark {n} doubles": "Tocca di nuovo per segnare {n} doppi", "Marking…": "Segno…", "Marked {n}.": "Segnati {n}.", "Marked {n}. {m} to go: tap Mark again.": "Segnati {n}. Ne restano {m}: tocca di nuovo Segna.", "That didn't mark. Try again.": "Non è riuscito. Riprova.", "Move out {n}": "Da spostare {n}", "Re-check {n}": "Da ricontrollare {n}", "Blocked {n}": "Bloccati {n}", "Move out {n} addresses": "Sposta fuori {n} indirizzi", "Tap again to move out {n} addresses": "Tocca di nuovo per spostare fuori {n} indirizzi", "Moving out…": "Sposto…", "Moved out {n}.": "Spostati {n}.", "Moved out {n}. {m} to go: tap Move out again.": "Spostati {n}. Ne restano {m}: tocca di nuovo Sposta fuori.", "That didn't move out. Try again.": "Non è riuscito. Riprova."}, "fr": {"Tight database": "Base de données propre", "Listed twice": "En double", "Never checked": "Jamais vérifiés", "Closed or dead signs": "Signes de fermeture", "Addresses not verified": "Adresses non vérifiées", "Free-mail addresses": "Adresses de messagerie gratuite", "Held: DE, AT, CH, LI": "En attente : DE, AT, CH, LI", "No country": "Sans pays", "Social page as website": "Page sociale comme site", "Checked over 90 days ago": "Vérifiés il y a plus de 90 jours", "Job: marks for you to merge, on your tap": "Tâche : marques à fusionner pour toi, quand tu touches", "Job: Sigmund's checks": "Tâche : les vérifications de Sigmund", "Job: map check, then your call": "Tâche : vérification sur la carte, puis ta décision", "Job: move out on your tap; Sigmund re-checks the rest": "Tâche : sortir quand tu touches ; Sigmund revérifie le reste", "Job: held until the lawyer says yes": "Tâche : en attente du feu vert de l'avocat", "Job: country from each address, on your tap": "Tâche : le pays d'après chaque adresse, quand tu touches", "Job: Sigmund finds its own site": "Tâche : Sigmund trouve son propre site", "No website {n}": "Sans site {n}", "With a website {n}": "Avec site {n}", "Up in 7 days": "En hausse sur 7 jours", "{v} of {n} rows have a verified contact": "{v} lignes sur {n} ont un contact vérifié", "Counts only. Nothing changes until you tap a fix.": "Des comptes seulement. Rien ne change tant que tu ne touches pas une correction.", "From addresses {n}": "D'après les adresses {n}", "Fill {n} countries": "Compléter {n} pays", "Tap again to fill {n} countries": "Touche encore pour compléter {n} pays", "Filling…": "Je complète…", "Filled {n}.": "{n} complétés.", "Filled {n}. {m} to go: tap Fill again.": "{n} complétés. Il en reste {m} : touche encore Compléter.", "That didn't fill. Try again.": "Ça n'a pas marché. Réessaie.", "To mark {n}": "À marquer {n}", "For a look {n}": "À regarder {n}", "Marked {n}": "Marqués {n}", "Mark {n} doubles": "Marquer {n} doublons", "Tap again to mark {n} doubles": "Touche encore pour marquer {n} doublons", "Marking…": "Marquage…", "Marked {n}.": "{n} marqués.", "Marked {n}. {m} to go: tap Mark again.": "{n} marqués. Il en reste {m} : touche encore Marquer.", "That didn't mark. Try again.": "Ça n'a pas marché. Réessaie.", "Move out {n}": "À sortir {n}", "Re-check {n}": "À revérifier {n}", "Blocked {n}": "Bloqués {n}", "Move out {n} addresses": "Sortir {n} adresses", "Tap again to move out {n} addresses": "Touche encore pour sortir {n} adresses", "Moving out…": "Sortie…", "Moved out {n}.": "{n} sorties.", "Moved out {n}. {m} to go: tap Move out again.": "{n} sorties. Il en reste {m} : touche encore Sortir.", "That didn't move out. Try again.": "Ça n'a pas marché. Réessaie."}, "es": {"Tight database": "Base de datos en orden", "Listed twice": "Duplicados", "Never checked": "Nunca revisados", "Closed or dead signs": "Señales de cierre", "Addresses not verified": "Direcciones sin verificar", "Free-mail addresses": "Direcciones de correo gratuito", "Held: DE, AT, CH, LI": "En espera: DE, AT, CH, LI", "No country": "Sin país", "Social page as website": "Página social como web", "Checked over 90 days ago": "Revisados hace más de 90 días", "Job: marks for you to merge, on your tap": "Tarea: marcas para que las unas, cuando tocas", "Job: Sigmund's checks": "Tarea: las revisiones de Sigmund", "Job: map check, then your call": "Tarea: revisión en el mapa, luego decides tú", "Job: move out on your tap; Sigmund re-checks the rest": "Tarea: sacar cuando tocas; Sigmund revisa el resto", "Job: held until the lawyer says yes": "Tarea: en espera del sí del abogado", "Job: country from each address, on your tap": "Tarea: el país según cada dirección, cuando tocas", "Job: Sigmund finds its own site": "Tarea: Sigmund encuentra su propia web", "No website {n}": "Sin web {n}", "With a website {n}": "Con web {n}", "Up in 7 days": "Sube en 7 días", "{v} of {n} rows have a verified contact": "{v} de {n} filas tienen un contacto verificado", "Counts only. Nothing changes until you tap a fix.": "Solo recuentos. No cambia nada hasta que tocas un arreglo.", "From addresses {n}": "Por las direcciones {n}", "Fill {n} countries": "Completar {n} países", "Tap again to fill {n} countries": "Toca otra vez para completar {n} países", "Filling…": "Completando…", "Filled {n}.": "{n} completados.", "Filled {n}. {m} to go: tap Fill again.": "{n} completados. Faltan {m}: toca Completar otra vez.", "That didn't fill. Try again.": "No se pudo completar. Inténtalo de nuevo.", "To mark {n}": "Por marcar {n}", "For a look {n}": "Para revisar {n}", "Marked {n}": "Marcados {n}", "Mark {n} doubles": "Marcar {n} duplicados", "Tap again to mark {n} doubles": "Toca otra vez para marcar {n} duplicados", "Marking…": "Marcando…", "Marked {n}.": "{n} marcados.", "Marked {n}. {m} to go: tap Mark again.": "{n} marcados. Faltan {m}: toca Marcar otra vez.", "That didn't mark. Try again.": "No se pudo marcar. Inténtalo de nuevo.", "Move out {n}": "Por sacar {n}", "Re-check {n}": "Por revisar {n}", "Blocked {n}": "Bloqueados {n}", "Move out {n} addresses": "Sacar {n} direcciones", "Tap again to move out {n} addresses": "Toca otra vez para sacar {n} direcciones", "Moving out…": "Sacando…", "Moved out {n}.": "{n} sacadas.", "Moved out {n}. {m} to go: tap Move out again.": "{n} sacadas. Faltan {m}: toca Sacar otra vez.", "That didn't move out. Try again.": "No se pudo sacar. Inténtalo de nuevo."}};
  for (const [code, list] of Object.entries(TIGHT_WORDS)) for (const [key, value] of Object.entries(list)) WORDS[code][key] = value;
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const number = value => value === null || value === undefined || !Number.isFinite(Number(value)) ? "--" : new Intl.NumberFormat(lang).format(Number(value));
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

  function translateFrame() {
    document.documentElement.lang = lang;
    byId("opsTitle").textContent = t("Admin");
    document.title = `${t("Admin")} | DanzStak`;
    byId("opsTabWatch").textContent = t("Watch");
    byId("opsTabMembers").textContent = t("Members");
    byId("opsTabLog").textContent = t("Log");
    byId("opsTabReports").firstChild.textContent = t("Reports");
    byId("opsTabWaitlist").textContent = t("Waitlist");
    byId("opsTabCodes").textContent = t("Codes");
    byId("opsTabOutlets").textContent = t("Outlets");
    byId("opsTabAds").textContent = window.danzstakOpsAds?.t("Ads") || "Ads";
    byId("opsTabSigmund").textContent = "Sigmund";
    byId("opsOutletAddTitle").textContent = t("Add an outlet");
    byId("opsOutletAddNote").textContent = t("Type its website. DanzStak reads only that site (its home page and its submit or contact page) and nothing is sent to it.");
    byId("opsOutletSiteLabel").textContent = t("Website");
    byId("opsOutletReadGo").textContent = t("Read the site");
    byId("opsOutletFormTitle").textContent = t("Check and save");
    byId("opsOutletNameLabel").textContent = t("Name");
    byId("opsOutletKindLegend").textContent = t("Kind");
    byId("opsOutletChannelLegend").textContent = t("How it takes news");
    byId("opsOutletEmailLabel").textContent = t("Its news address");
    byId("opsOutletSubmitLabel").textContent = t("Submit page");
    byId("opsOutletGenresLabel").textContent = t("Genres");
    byId("opsOutletRegionsLabel").textContent = t("Regions");
    byId("opsOutletLangsLabel").textContent = t("Languages");
    byId("opsOutletSave").textContent = t("Save as candidate");
    byId("opsOutletSearchLabel").textContent = t("Find an outlet");
    byId("opsOutletSearch").placeholder = t("Name, genre or region");
    byId("opsPasteTitle").textContent = t("Add by name");
    byId("opsPasteNote").textContent = t("One kind at a time, a genre if you like: paste outlet names, one per line, or upload files. Sigmund looks each one up and keeps only what the outlet's own website says. News outlets can cover any kind of news. The names stay on this device.");
    byId("opsPasteFileBtn").textContent = t("Upload files");
    byId("opsPasteFileNote").textContent = t("One or more .txt or .csv files, one outlet per line. They are read on this device only.");
    byId("opsPasteGenreLabel").textContent = t("Genre (optional)");
    byId("opsPasteKindLegend").textContent = t("Kind");
    byId("opsPasteNamesLabel").textContent = t("Outlet names, one per line");
    byId("opsPasteGo").textContent = t("Check these names");
    byId("opsCodeKindLegend").textContent = t("What each code gives");
    byId("opsCodeCountLabel").textContent = t("How many codes");
    byId("opsCodeMinus").setAttribute("aria-label", t("One less"));
    byId("opsCodePlus").setAttribute("aria-label", t("One more"));
    byId("opsCodeDaysLabel").textContent = t("Good for (days)");
    byId("opsCodeMake").textContent = t("Make codes");
    byId("opsCodeNewTitle").textContent = t("New codes: copy them now");
    byId("opsCodeNewNote").textContent = t("They show only this once. DanzStak keeps a fingerprint, not the codes.");
    byId("opsCodeCopy").textContent = t("Copy all links");
    byId("opsCodeShare").textContent = t("Share");
    byId("opsWaitDoneTitle").textContent = t("Let in recently");
    byId("opsActTitle").textContent = t("Account");
    byId("opsActClose").setAttribute("aria-label", t("Close"));
    byId("opsActLegend").textContent = t("Action");
    byId("opsReasonLegend").textContent = t("Reason");
    byId("opsActNoteLabel").textContent = t("Note (optional)");
    byId("opsTab").setAttribute("aria-label", t("Admin"));
    byId("opsMemberSearchLabel").textContent = t("Find a member");
    byId("opsMemberSearch").placeholder = t("Name, @username or email");
    byId("opsGiveTitle").textContent = t("Give credits");
    byId("opsGiveClose").setAttribute("aria-label", t("Close"));
    byId("opsProductLegend").textContent = t("Product");
    byId("opsQtyLabel").textContent = t("How many");
    byId("opsQtyMinus").setAttribute("aria-label", t("One less"));
    byId("opsQtyPlus").setAttribute("aria-label", t("One more"));
    byId("opsNoteLabel").textContent = t("Reason");
    byId("opsNote").placeholder = t("Tester, contest winner, apology…");
    byId("opsGiveSend").textContent = t("Give");
    byId("opsBack").setAttribute("aria-label", t("Back to Mix"));
    byId("opsRefresh").setAttribute("aria-label", t("Refresh"));
    byId("opsListClose").setAttribute("aria-label", t("Close"));
    byId("opsListSearchLabel").textContent = t("Search");
    byId("opsListSearch").placeholder = t("Name or town");
    byId("opsListCsv").textContent = t("Download CSV");
  }

  // A small line of the last 14 days. Unknown days are left out of the line, not drawn as 0.
  function sparkline(series) {
    const known = (series || []).map((value, index) => [index, value]).filter(([, value]) => value !== null);
    if (known.length < 2) return null;
    const max = Math.max(1, ...known.map(([, value]) => value)), width = 100, height = 28;
    const points = known.map(([index, value]) => `${(index / 13 * width).toFixed(1)},${(height - 2 - value / max * (height - 4)).toFixed(1)}`).join(" ");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("preserveAspectRatio", "none"); svg.setAttribute("aria-hidden", "true"); svg.classList.add("ops-spark");
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    line.setAttribute("points", points);
    svg.append(line);
    return svg;
  }
  function change(week, prev) {
    if (week === null || prev === null || prev === undefined || !Number.isFinite(week) || !Number.isFinite(prev) || prev === 0) return null;
    const percent = Math.round((week - prev) / prev * 100);
    if (percent === 0) return { arrow: "=", label: t("same as last week"), kind: "flat" };
    return percent > 0 ? { arrow: `▲ ${percent}%`, label: t("up {n}% on last week", { n: percent }), kind: "up" } : { arrow: `▼ ${-percent}%`, label: t("down {n}% on last week", { n: -percent }), kind: "down" };
  }

  // tile({ label, value, sub, series, week, prev })
  function tile({ label, value, sub, series, week, prev }) {
    const node = el("div", "ops-tile");
    node.setAttribute("role", "group");
    node.append(el("span", "ops-tile__label", label));
    const big = el("strong", "ops-tile__value", number(value));
    if (value === null || value === undefined) { big.classList.add("is-unknown"); big.title = t("Not measured yet"); big.setAttribute("aria-label", t("Not measured yet")); }
    node.append(big);
    const line = el("span", "ops-tile__sub");
    if (sub) line.append(sub);
    const moved = change(week, prev);
    if (moved) { const badge = el("span", `ops-change ops-change--${moved.kind}`, moved.arrow); badge.setAttribute("aria-label", moved.label); badge.title = moved.label; line.append(badge); }
    if (line.childNodes.length) node.append(line);
    const spark = sparkline(series);
    if (spark) node.append(spark);
    return node;
  }
  const counted = (label, data) => tile({ label, value: data?.today ?? null, sub: data?.week !== null && data?.week !== undefined ? `${t("this week {n}", { n: number(data.week) })} ` : "", series: data?.series, week: data?.week ?? null, prev: data?.prevWeek ?? null });

  function section(title, tiles) {
    const wrap = el("section", "ops-section");
    const heading = el("h2", "ops-section__title", title);
    heading.id = `ops-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
    wrap.setAttribute("aria-labelledby", heading.id);
    const grid = el("div", "ops-grid");
    grid.append(...tiles);
    wrap.append(heading, grid);
    return wrap;
  }

  // Health: one row of chips, each green, amber or red, with its number. Unknown readings are grey "--".
  const ALARM_WORDS = {"it": {"Alarms": "Allarmi", "All quiet": "Tutto tranquillo", "{n} going off": "{n} attivi", "Going off: {list}": "Attivi: {list}", "Server errors over 1%": "Errori del server oltre l'1%", "Auth API errors": "Errori dell'Auth API", "Call-signaling errors": "Errori della segnalazione chiamate", "Functions held back": "Funzioni rallentate", "Texts failing": "SMS che non partono", "Sign-up surge": "Ondata di iscrizioni", "Every place is taken": "Tutti i posti sono presi", "Mail complaints": "Reclami sulle email", "Mail bounces high": "Troppe email respinte"}, "fr": {"Alarms": "Alarmes", "All quiet": "Tout est calme", "{n} going off": "{n} déclenchées", "Going off: {list}": "Déclenchées : {list}", "Server errors over 1%": "Erreurs serveur au-dessus de 1 %", "Auth API errors": "Erreurs de l'Auth API", "Call-signaling errors": "Erreurs de la signalisation d'appels", "Functions held back": "Fonctions freinées", "Texts failing": "SMS qui échouent", "Sign-up surge": "Vague d'inscriptions", "Every place is taken": "Toutes les places sont prises", "Mail complaints": "Plaintes sur les e-mails", "Mail bounces high": "Trop d'e-mails rejetés"}, "es": {"Alarms": "Alarmas", "All quiet": "Todo tranquilo", "{n} going off": "{n} activas", "Going off: {list}": "Activas: {list}", "Server errors over 1%": "Errores del servidor por encima del 1 %", "Auth API errors": "Errores de la Auth API", "Call-signaling errors": "Errores de la señalización de llamadas", "Functions held back": "Funciones frenadas", "Texts failing": "SMS que fallan", "Sign-up surge": "Oleada de registros", "Every place is taken": "Todas las plazas están ocupadas", "Mail complaints": "Quejas sobre los correos", "Mail bounces high": "Demasiados correos rebotados"}};
  for (const [code, list] of Object.entries(ALARM_WORDS)) for (const [key, value] of Object.entries(list)) if (!WORDS[code][key]) WORDS[code][key] = value;
  // The alarms set up by infrastructure/monitoring (spec 49 part 5), in plain words.
  const ALARM_LABELS = { "DanzStak-Api-5xx-Rate": "Server errors over 1%", "DanzStak-AuthApi-Errors": "Auth API errors", "DanzStak-CallSignaling-Errors": "Call-signaling errors", "DanzStak-Lambda-Throttles": "Functions held back", "DanzStak-Sms-Failures": "Texts failing", "DanzStak-Signup-Surge": "Sign-up surge", "DanzStak-Doors-Full": "Every place is taken", "DanzStak-Mail-Complaints": "Mail complaints", "DanzStak-Mail-Bounces": "Mail bounces high" };
  function chip(label, value, level, href) {
    const node = el(href ? "a" : "span", `ops-chip ops-chip--${level}`);
    if (href) { node.href = href; node.target = "_blank"; node.rel = "noopener"; }
    node.append(el("span", "ops-chip__dot"), el("span", "ops-chip__label", label), el("strong", "ops-chip__value", value));
    return node;
  }
  function healthStrip(health) {
    const lambda = health?.lambda, mail = health?.mail;
    const errors = lambda ? (lambda.authApi?.errors ?? 0) + (lambda.callSignaling?.errors ?? 0) : null;
    const calls = lambda ? (lambda.authApi?.invocations ?? 0) + (lambda.callSignaling?.invocations ?? 0) : null;
    const rate = errors !== null && calls ? errors / calls : 0;
    const p95 = lambda?.authApi?.p95Ms ?? null;
    const run = (data) => !data ? ["--", "unknown"] : data.status !== "completed" ? [t("Running"), "amber"] : data.conclusion === "success" ? [`#${data.number} ${t("OK")}`, "green"] : [`#${data.number} ${t("Failed")}`, "red"];
    const pct = value => value === null || value === undefined ? "--" : `${(value * 100).toFixed(2)}%`;
    const strip = el("div", "ops-health");
    strip.setAttribute("role", "list");
    const alarms = health?.alarms, firing = alarms?.firing || [];
    const items = [
      chip(t("Alarms"), !alarms || !alarms.total ? "--" : firing.length ? t("{n} going off", { n: number(firing.length) }) : t("All quiet"), !alarms || !alarms.total ? "unknown" : firing.length ? "red" : "green"),
      chip(t("Errors (24 h)"), number(errors), errors === null ? "unknown" : rate > 0.01 ? "red" : errors > 0 ? "amber" : "green"),
      chip(t("Slowest 5% (24 h)"), p95 === null ? "--" : `${number(p95)} ms`, p95 === null ? "unknown" : p95 > 6000 ? "red" : p95 > 3000 ? "amber" : "green"),
      chip(t("Mail bounces"), pct(mail?.bounceRate ?? null), mail?.bounceRate == null ? "unknown" : mail.bounceRate >= 0.05 ? "red" : mail.bounceRate >= 0.02 ? "amber" : "green"),
      chip(t("Complaints"), pct(mail?.complaintRate ?? null), mail?.complaintRate == null ? "unknown" : mail.complaintRate >= 0.001 ? "red" : mail.complaintRate > 0 ? "amber" : "green"),
      chip(t("Last deploy"), ...run(health?.deploy), health?.deploy?.url),
      chip(t("Live check"), ...run(health?.liveCheck).map((part, index) => index === 0 ? part.replace(/^#\d+ /, "") : part), health?.liveCheck?.url)
    ];
    for (const item of items) item.setAttribute("role", "listitem");
    strip.append(...items);
    if (firing.length) {
      const line = el("p", "ops-alarm-line", t("Going off: {list}", { list: firing.map(name => t(ALARM_LABELS[name] || name.replace(/^DanzStak-/, ""))).join(", ") }));
      line.setAttribute("role", "alert");
      strip.append(line);
    }
    return strip;
  }

  // GROWTH part 3: sign-ups and waitlist joins by the link people came from (?src=), 7 and 30 days. Counts only.
  const SOURCE_WORDS = {"it": {"Where people come from": "Da dove arrivano", "Source": "Da dove", "Sign-ups": "Iscrizioni", "Waitlist joins": "In lista d'attesa", "7 days": "7 giorni", "30 days": "30 giorni", "No sign-ups or waitlist joins counted yet.": "Ancora nessuna iscrizione o lista d'attesa contata.", "Launch card": "Card di lancio", "Record shops": "Negozi di dischi", "Press": "Stampa", "Bluesky": "Bluesky", "Mastodon": "Mastodon", "Flyers": "Volantini", "EPK pages": "Pagine EPK", "Pitch emails": "Email di proposta", "Invites": "Inviti", "Shared links": "Link condivisi", "TikTok": "TikTok", "Christmas card": "Biglietto di Natale", "Invite code": "Codice invito", "Brought by {name}": "Portato da {name}", "UK page": "Pagina UK", "Other links": "Altri link", "No link": "Nessun link"}, "fr": {"Where people come from": "D'où viennent les gens", "Source": "Origine", "Sign-ups": "Inscriptions", "Waitlist joins": "Liste d'attente", "7 days": "7 jours", "30 days": "30 jours", "No sign-ups or waitlist joins counted yet.": "Aucune inscription ni liste d'attente comptée pour l'instant.", "Launch card": "Carte de lancement", "Record shops": "Disquaires", "Press": "Presse", "Bluesky": "Bluesky", "Mastodon": "Mastodon", "Flyers": "Flyers", "EPK pages": "Pages EPK", "Pitch emails": "E-mails de démarchage", "Invites": "Invitations", "Shared links": "Liens partagés", "TikTok": "TikTok", "Christmas card": "Carte de Noël", "Invite code": "Code d'invitation", "Brought by {name}": "Amené par {name}", "UK page": "Page Royaume-Uni", "Other links": "Autres liens", "No link": "Sans lien"}, "es": {"Where people come from": "De dónde viene la gente", "Source": "Origen", "Sign-ups": "Altas", "Waitlist joins": "Lista de espera", "7 days": "7 días", "30 days": "30 días", "No sign-ups or waitlist joins counted yet.": "Aún no se ha contado ningún alta ni lista de espera.", "Launch card": "Tarjeta de lanzamiento", "Record shops": "Tiendas de discos", "Press": "Prensa", "Bluesky": "Bluesky", "Mastodon": "Mastodon", "Flyers": "Flyers", "EPK pages": "Páginas EPK", "Pitch emails": "Correos de propuesta", "Invites": "Invitaciones", "Shared links": "Enlaces compartidos", "TikTok": "TikTok", "Christmas card": "Tarjeta de Navidad", "Invite code": "Código de invitación", "Brought by {name}": "Traído por {name}", "UK page": "Página de Reino Unido", "Other links": "Otros enlaces", "No link": "Sin enlace"}};
  for (const [code, list] of Object.entries(SOURCE_WORDS)) for (const [key, value] of Object.entries(list)) if (!WORDS[code][key]) WORDS[code][key] = value;
  const SOURCE_LABELS = { sigmund: "Sigmund's page", card: "Launch card", shop: "Record shops", press: "Press", bsky: "Bluesky", masto: "Mastodon", flyer: "Flyers", epk: "EPK pages", pitch: "Pitch emails", invite: "Invites", share: "Shared links", tiktok: "TikTok", instagram: "Instagram", "xmas-card": "Christmas card", uk: "UK page", eu: "Europe page", prlog: "PRLog", ref: "Invite code", producthunt: "Product Hunt", facebook: "Facebook", signal: "The Signal", gigs: "Gig list", youtube: "YouTube", other: "Other links", direct: "No link" };
  function sourcesSection(sources) {
    const wrap = el("section", "ops-section ops-sources");
    const heading = el("h2", "ops-section__title", t("Where people come from"));
    heading.id = "ops-sources";
    wrap.setAttribute("aria-labelledby", heading.id);
    wrap.append(heading);
    const signup = sources?.signup || {}, waiting = sources?.waitlist || {};
    const tags = [...new Set([...Object.keys(signup.month || {}), ...Object.keys(waiting.month || {})])].filter(tag => SOURCE_LABELS[tag])
      .sort((a, b) => ((signup.month?.[b] || 0) + (waiting.month?.[b] || 0)) - ((signup.month?.[a] || 0) + (waiting.month?.[a] || 0)) || a.localeCompare(b));
    if (!tags.length) { wrap.append(el("p", "ops-note", t("No sign-ups or waitlist joins counted yet."))); return wrap; }
    const table = el("table", "ops-sources__table"), head = el("thead"), top = el("tr"), sub = el("tr");
    const th = (text, attrs = {}) => { const cell = el("th", "", text); for (const [k, v] of Object.entries(attrs)) cell.setAttribute(k, v); return cell; };
    top.append(th(t("Source"), { rowspan: "2", scope: "col" }), th(t("Sign-ups"), { colspan: "2", scope: "colgroup" }), th(t("Waitlist joins"), { colspan: "2", scope: "colgroup" }));
    sub.append(th(t("7 days"), { scope: "col" }), th(t("30 days"), { scope: "col" }), th(t("7 days"), { scope: "col" }), th(t("30 days"), { scope: "col" }));
    head.append(top, sub);
    const rows = el("tbody");
    for (const tag of tags) {
      const row = el("tr");
      row.append(th(t(SOURCE_LABELS[tag]), { scope: "row" }), ...[signup.week, signup.month, waiting.week, waiting.month].map(counts => el("td", "", number(counts?.[tag] || 0))));
      rows.append(row);
    }
    table.append(head, rows);
    const scroller = el("div", "ops-sources__scroll");
    scroller.append(table);
    wrap.append(scroller);
    return wrap;
  }


  // Our assets: what DanzStak knows (the directory, by kind) and what is on DanzStak. A directory tile opens its list.
  const ASSET_KINDS = [["club", "Clubs"], ["promoter", "Promoters"], ["record_shop", "Record shops"], ["radio", "Radio stations"], ["outlet", "News outlets"]];
  const shortDate = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(iso)) : "";
  function assetTile(kind, label, data, clubs) {
    const node = tile({ label: t(label), value: data?.total ?? null, series: data?.series });
    const lines = el("span", "ops-tile__sub ops-asset__moves");
    if (data && data.total !== null) {
      lines.append(el("span", "", t("+{n} today", { n: number(data.today) })), el("span", "", t("+{n} this week", { n: number(data.week) })));
      if (data.removedWeek) lines.append(el("span", "", t("{n} removed", { n: number(data.removedWeek) })));
    }
    if (lines.childNodes.length) node.querySelector(".ops-tile__value").after(lines);
    if (kind === "club" && clubs) {
      const split = el("span", "ops-tile__sub ops-asset__split");
      split.append(...[["Verified {n}", clubs.verified], ["With a booking email {n}", clubs.withEmail], ["Website only {n}", clubs.websiteOnly], ["Pay-to-play {n}", clubs.payToPlay]].map(([words, n]) => el("span", "", t(words, { n: number(n) }))));
      lines.after(split);
    }
    if (data?.flat) { node.classList.add("is-flat"); node.append(el("span", "ops-asset__flat", t("No growth in 7 days"))); }
    const open = el("button", "ops-asset__open");
    open.type = "button";
    open.setAttribute("aria-label", t("Open the list of {kind}", { kind: t(label) }));
    open.addEventListener("click", () => openList(kind, label));
    node.classList.add("ops-asset");
    node.append(open);
    return node;
  }
  function assetsSection(assets) {
    const kinds = assets?.kinds || {}, b = assets?.business || {};
    const wrap = section(t("Our assets"), [
      ...ASSET_KINDS.map(([kind, label]) => assetTile(kind, label, kinds[kind], assets?.clubs)),
      tile({ label: t("Members"), value: b.members ?? null, sub: b.waitlist !== null && b.waitlist !== undefined ? `${t("Waitlist")} ${number(b.waitlist)}` : "" }),
      tile({ label: t("Artists with an EPK"), value: b.epksPublished ?? null }), tile({ label: t("Verified artists"), value: b.epksVerified ?? null }),
      tile({ label: t("Shop items"), value: b.shopItems ?? null }), tile({ label: t("Shops"), value: b.shops ?? null }),
      tile({ label: t("Fans on lists"), value: b.fans ?? null }), tile({ label: t("Tribes"), value: b.tribes ?? null })
    ]);
    const foot = el("div", "ops-asset__foot");
    const when = el("p", "ops-note", assets?.countedAt ? t("Counted {date}", { date: shortDate(assets.countedAt) }) : t("Not counted yet"));
    const again = el("button", "ds-btn ds-btn--quiet ops-asset__count", t("Count again"));
    again.type = "button";
    again.addEventListener("click", async () => {
      again.disabled = true; when.textContent = t("Counting…");
      try { const reply = await api("/ops/assets", { method: "POST" }); if (!reply.ok) throw new Error("count"); when.textContent = t("Counted."); load(); }
      catch { when.textContent = t("That didn't count. Try again."); }
      finally { again.disabled = false; }
    });
    foot.append(when, again);
    wrap.append(foot);
    return wrap;
  }
  // A tight database (owner 2026-12-13: "make a tight dbase"): the last daily count, each with its 14-day line and the
  // job that cleans it; amber when it grew in 7 days. Counts only: no name, address or key reaches this page.
  const TIGHT_LABELS = { duplicates: "Listed twice", unchecked: "Never checked", closed: "Closed or dead signs", unverified: "Addresses not verified", freeMail: "Free-mail addresses", held: "Held: DE, AT, CH, LI", noCountry: "No country", listing: "Social page as website", stale: "Checked over 90 days ago" };
  const TIGHT_JOBS = { merge: "Job: marks for you to merge, on your tap", verify: "Job: Sigmund's checks", closed: "Job: map check, then your call", recheck: "Job: move out on your tap; Sigmund re-checks the rest", lawyer: "Job: held until the lawyer says yes", country: "Job: country from each address, on your tap", ownSite: "Job: Sigmund finds its own site" };
  // Fill countries (spec 49 Part 6b): the country each row's own address names plainly, on rows with none. Two taps.
  function fillButton(fillable) {
    const wrap = el("div", "ops-tight__fix");
    const button = el("button", "ds-btn ds-btn--quiet ops-tight__fill", t("Fill {n} countries", { n: number(fillable) }));
    const status = el("p", "ops-note ops-tight__status");
    status.setAttribute("role", "status");
    button.type = "button";
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = t("Tap again to fill {n} countries", { n: number(fillable) }); return; }
      button.disabled = true; status.textContent = t("Filling…");
      try {
        const response = await api("/ops/tight", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "fill-countries" }) });
        if (!response.ok) throw new Error("fill");
        const done = await response.json();
        status.textContent = done.left > 0 ? t("Filled {n}. {m} to go: tap Fill again.", { n: number(done.filled), m: number(done.left) }) : t("Filled {n}.", { n: number(done.filled) });
        armed = false; button.textContent = t("Fill {n} countries", { n: number(Math.max(0, fillable - (done.filled || 0) - (done.changed || 0))) });
      } catch { status.textContent = t("That didn't fill. Try again."); armed = false; button.textContent = t("Fill {n} countries", { n: number(fillable) }); }
      finally { button.disabled = false; }
    });
    wrap.append(button, status);
    return wrap;
  }
  // Mark doubles (spec 49 Part 6c): each extra row of a place listed twice gets the row that stays; you merge. Two taps.
  function markButton(sure) {
    const wrap = el("div", "ops-tight__fix");
    const button = el("button", "ds-btn ds-btn--quiet ops-tight__mark", t("Mark {n} doubles", { n: number(sure) }));
    const status = el("p", "ops-note ops-tight__status");
    status.setAttribute("role", "status");
    button.type = "button";
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = t("Tap again to mark {n} doubles", { n: number(sure) }); return; }
      button.disabled = true; status.textContent = t("Marking…");
      try {
        const response = await api("/ops/tight", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "mark-doubles" }) });
        if (!response.ok) throw new Error("mark");
        const done = await response.json();
        status.textContent = done.left > 0 ? t("Marked {n}. {m} to go: tap Mark again.", { n: number(done.done), m: number(done.left) }) : t("Marked {n}.", { n: number(done.done) });
        armed = false; button.textContent = t("Mark {n} doubles", { n: number(Math.max(0, sure - (done.done || 0) - (done.changed || 0))) });
      } catch { status.textContent = t("That didn't mark. Try again."); armed = false; button.textContent = t("Mark {n} doubles", { n: number(sure) }); }
      finally { button.disabled = false; }
    });
    wrap.append(button, status);
    return wrap;
  }
  // Move out addresses (spec 49 Part 6d): the addresses your rule already settles leave the rows. Two taps.
  function moveButton(count) {
    const wrap = el("div", "ops-tight__fix");
    const button = el("button", "ds-btn ds-btn--quiet ops-tight__move", t("Move out {n} addresses", { n: number(count) }));
    const status = el("p", "ops-note ops-tight__status");
    status.setAttribute("role", "status");
    button.type = "button";
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = t("Tap again to move out {n} addresses", { n: number(count) }); return; }
      button.disabled = true; status.textContent = t("Moving out…");
      try {
        const response = await api("/ops/tight", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "move-out-addresses" }) });
        if (!response.ok) throw new Error("move");
        const done = await response.json();
        status.textContent = done.left > 0 ? t("Moved out {n}. {m} to go: tap Move out again.", { n: number(done.done), m: number(done.left) }) : t("Moved out {n}.", { n: number(done.done) });
        armed = false; button.textContent = t("Move out {n} addresses", { n: number(Math.max(0, count - (done.done || 0) - (done.changed || 0))) });
      } catch { status.textContent = t("That didn't move out. Try again."); armed = false; button.textContent = t("Move out {n} addresses", { n: number(count) }); }
      finally { button.disabled = false; }
    });
    wrap.append(button, status);
    return wrap;
  }
  function tightSection(tight) {
    const detail = tight?.detail || {};
    const tiles = (tight?.lines || []).filter(line => TIGHT_LABELS[line.id]).map(line => {
      const node = tile({ label: t(TIGHT_LABELS[line.id]), value: line.count, series: line.series });
      const sub = el("span", "ops-tile__sub ops-asset__split");
      const doubles = detail.duplicates;
      if (line.id === "duplicates" && doubles?.sure) sub.append(el("span", "", t("To mark {n}", { n: number(doubles.sure.extra) })), el("span", "", t("For a look {n}", { n: number(doubles.look.extra) })), el("span", "", t("Marked {n}", { n: number(doubles.marked) })));
      const addresses = detail.addresses;
      if (line.id === "unverified" && addresses?.moveOut) sub.append(el("span", "", t("Move out {n}", { n: number(addresses.moveOut.total) })), el("span", "", t("Re-check {n}", { n: number(addresses.recheck.withSite + addresses.recheck.noSite) })), el("span", "", t("Blocked {n}", { n: number(addresses.blocked) })));
      if (line.id === "unchecked" && detail.unchecked) sub.append(el("span", "", t("No website {n}", { n: number(detail.unchecked.noWebsite) })), el("span", "", t("With a website {n}", { n: number(detail.unchecked.withWebsite) })));
      if (line.id === "noCountry" && detail.noCountry) sub.append(el("span", "", t("From addresses {n}", { n: number(detail.noCountry.fillable) })));
      sub.append(el("span", "ops-tight__job", t(TIGHT_JOBS[line.job] || "")));
      node.querySelector(".ops-tile__value").after(sub);
      if (line.id === "noCountry" && detail.noCountry?.fillable > 0) node.append(fillButton(detail.noCountry.fillable));
      if (line.id === "duplicates" && doubles?.sure?.extra > 0) node.append(markButton(doubles.sure.extra));
      if (line.id === "unverified" && addresses?.moveOut?.total > 0) node.append(moveButton(addresses.moveOut.total));
      if (line.grew) { node.classList.add("ops-tight--grew"); node.append(el("span", "ops-asset__flat", t("Up in 7 days"))); }
      return node;
    });
    const wrap = section(t("Tight database"), tiles);
    const facts = [tight?.countedAt ? t("Counted {date}", { date: shortDate(tight.countedAt) }) : t("Not counted yet")];
    if (Number.isFinite(tight?.rows) && Number.isFinite(tight?.verified)) facts.push(t("{v} of {n} rows have a verified contact", { v: number(tight.verified), n: number(tight.rows) }));
    facts.push(t("Counts only. Nothing changes until you tap a fix."));
    wrap.append(el("p", "ops-note ops-tight__note", facts.join(" · ")));
    return wrap;
  }
  let listRows = [], listKind = "", listTimer = 0, listMixed = false;
  const KIND_ONE = { club: "Club", promoter: "Promoter", record_shop: "Record shop", radio: "Radio station", outlet: "News outlet" };
  function drawList() {
    const box = byId("opsListRows"), query = byId("opsListSearch").value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const shown = listRows.filter(row => query.every(word => `${row.name} ${row.locality} ${row.address} ${row.website}`.toLowerCase().includes(word)));
    box.replaceChildren(...shown.slice(0, 300).map(row => {
      const item = el("li", "ops-list__row");
      item.append(el("strong", "ops-list__name", row.name || "--"), el("span", "ops-list__meta", [listMixed && KIND_ONE[row.kind] ? t(KIND_ONE[row.kind]) : "", row.locality, row.website.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""), row.firstSeenAt ? t("Added {date}", { date: shortDate(row.firstSeenAt) }) : ""].filter(Boolean).join(" · ")));
      return item;
    }));
    byId("opsListCount").textContent = !listRows.length ? t("Nothing here yet.") : shown.length > 300 ? t("Showing {n} of {m}", { n: number(300), m: number(shown.length) }) : t("{n} listed", { n: number(shown.length) });
  }
  // A task's list (Admin → Sigmund, "See what he found") passes its id and an already translated title; it holds every kind.
  async function openList(kind, label, task = "") {
    const want = task ? `task-${task}` : kind;
    listKind = want; listRows = []; listMixed = Boolean(task);
    byId("opsListTitle").textContent = task ? label : t(label);
    byId("opsListSearch").value = "";
    byId("opsListRows").replaceChildren();
    byId("opsListCount").textContent = t("Loading…");
    byId("opsList").hidden = false;
    document.body.classList.add("ops-sheet-open");
    byId("opsListClose").focus();
    try {
      const reply = await api(task ? `/ops/assets?task=${encodeURIComponent(task)}` : `/ops/assets?kind=${encodeURIComponent(kind)}`);
      if (!reply.ok) throw new Error("list");
      const data = await reply.json();
      if (listKind !== want) return;
      listRows = Array.isArray(data.rows) ? data.rows : [];
      drawList();
    } catch { byId("opsListCount").textContent = t("Couldn't load. Try again."); }
  }
  function closeList() { byId("opsList").hidden = true; document.body.classList.remove("ops-sheet-open"); listKind = ""; }
  const CSV_COLUMNS = ["kind", "name", "locality", "address", "website", "email", "phone", "sourceName", "firstSeenAt", "lastSeenAt", "tier"];
  function downloadCsv() {
    const cell = value => { const text = String(value ?? ""); const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; };
    const csv = [CSV_COLUMNS.join(","), ...listRows.map(row => CSV_COLUMNS.map(column => cell(row[column])).join(","))].join("\n");
    const link = el("a");
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    link.download = `danzstak-${listKind || "assets"}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  function render(data) {
    const body = byId("opsBody"), c = data.counts || {};
    body.replaceChildren(
      ...(data.assets ? [assetsSection(data.assets)] : []),
      ...(data.tight ? [tightSection(data.tight)] : []),
      ...(window.danzstakOpsPress ? [window.danzstakOpsPress.section()] : []),
      ...(window.danzstakOpsCampaigns ? [window.danzstakOpsCampaigns.section()] : []),
      el("h2", "ds-sr-only", t("Health")), healthStrip(data.health),
      section(t("Doors"), [
        tile({ label: t("Places taken"), value: data.doors?.taken ?? null, sub: data.doors?.cap ? t("of {n}", { n: number(data.doors.cap) }) : "" }),
        tile({ label: t("Waitlist"), value: data.doors?.waitlist ?? null }),
        counted(t("Sign-ups today"), c.signups)
      ]),
      section(t("Visitors"), [counted(t("Landing page"), c.visitsLanding), counted(t("UK page"), c.visitsUk), counted(t("Europe page"), c.visitsEu), counted(t("Gig list"), c.visitsGigs)]),
      section(t("Sigmund's builds"), [counted(t("Builds started"), c.buildsStarted), counted(t("Builds finished"), c.buildsFinished), counted(t("Builds stopped"), c.buildsStopped), counted(t("Builds undone"), c.buildsUndone)]),
      ...(data.sources ? [sourcesSection(data.sources)] : []),
      section(t("People"), [
        tile({ label: t("Active today"), value: data.active?.today ?? null, series: data.active?.series }),
        tile({ label: t("Busiest day this week"), value: data.active?.busiestDayThisWeek ?? null }),
        tile({ label: t("SYNC devices"), value: data.totals?.syncDevices ?? null })
      ]),
      section(t("Content"), [
        counted(t("Posts"), c.posts), counted(t("Photos"), c.photos), counted(t("Videos"), c.videos),
        counted(t("Dailies"), c.dailies), counted(t("The Roll"), c.roll), counted(t("EPKs published"), c.epks),
        tile({ label: t("EPKs published (all)"), value: data.totals?.epksPublished ?? null }),
        tile({ label: t("Tribes"), value: data.totals?.tribes ?? null }), tile({ label: t("Events"), value: data.totals?.events ?? null }), tile({ label: t("Shop listings"), value: data.totals?.listings ?? null })
      ]),
      section(t("SYNC"), [counted(t("Codes texted"), c.smsSent), counted(t("Texts that failed"), c.smsFailed), tile({ label: t("Calls"), value: null })]),
      section(t("Money"), [tile({ label: t("Test purchases"), value: data.money?.testPurchases ?? null })]),
      section(t("Reports"), [counted(t("Posts reported"), c.reports)])
    );
    const first = (data.counts?.posts?.series || []).findIndex(value => value !== null);
    const note = el("p", "ops-note", t("Counts only. No member's email, number, message or post is shown here."));
    if (first > 0 && data.days?.[first]) note.prepend(`${t("Counting started {date}.", { date: new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(`${data.days[first]}T12:00:00Z`)) })} `);
    body.append(note);
    byId("opsUpdated").textContent = t("Updated {time}", { time: new Intl.DateTimeFormat(lang, { hour: "numeric", minute: "2-digit" }).format(new Date(data.generatedAt || Date.now())) });
  }

  function message(title, text, action) {
    const box = el("div", "ops-message");
    box.append(el("h2", "ops-message__title", title), el("p", "", text));
    if (action) box.append(action);
    byId("opsBody").replaceChildren(box);
    byId("opsUpdated").textContent = "";
    byId("opsTab").hidden = true;
    byId("opsRefresh").hidden = true;
  }
  const link = (href, text) => { const a = el("a", "ds-btn ds-btn--go", text); a.href = href; return a; };

  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    byId("opsMain").setAttribute("aria-busy", "true");
    try {
      const response = await fetch(`${API}/ops/summary`, { credentials: "include", cache: "no-store" });
      if (response.status === 401) return message(t("Sign in"), t("Sign in to see this page."), link(`${API}/auth/login?next=${encodeURIComponent("/ops.html")}`, t("Sign in")));
      if (response.status === 403 || response.status === 404) return message(t("Not found"), t("This page doesn't exist."), link("feed.html", t("Back to Mix")));
      if (!response.ok) throw new Error("summary");
      render(await response.json());
      api("/ops/reports").then(reply => reply.ok ? reply.json() : null).then(data => { if (data) reportBadge(data.open || 0); }).catch(() => {});
      // The morning security check, first on Watch (owner 27 Dec 2026: "i dont see security check in the admin").
      window.danzstakOpsSigmund?.watch?.();
    } catch {
      const again = el("button", "ds-btn ds-btn--go", t("Try again"));
      again.type = "button";
      again.addEventListener("click", load);
      byId("opsBody").replaceChildren(Object.assign(el("div", "ops-message"), {}));
      byId("opsBody").firstChild.append(el("p", "", t("Couldn't load. Try again.")), again);
    } finally {
      loading = false;
      byId("opsMain").setAttribute("aria-busy", "false");
    }
  }

  // Members: every account, newest first; type to narrow by name or @username, or an email / @username to look one up.
  // A tap opens Give credits for that member.
  const PRODUCTS = [
    ["aiEpk", "AI EPK", "includes AI redesigns and 1 booking email"], ["aiProfile", "AI profile"],
    ["aiShop", "AI shop (10 listings each)"], ["bookingEmails", "Booking emails"], ["translationMinutes", "Translation minutes"],
    ["signalSends", "Press release sends", "The Signal distribution; they wait until it opens"],
    ["sigmundQuestions", "Questions for Sigmund", "used after the free ones; no end date"]
  ];
  const HAS = { aiEpk: "AI EPK", aiProfile: "AI profile", aiShop: "AI shop listings", bookingEmails: "Booking emails", translationMinutes: "Translation minutes", signalSends: "Press release sends", sigmundQuestions: "Questions for Sigmund" };
  let members = null, chosen = null, sending = false;
  // The same limits the server enforces (ops.mjs GIFT_PRODUCTS); the server's answer replaces them.
  let limits = { aiEpk: { max: 10 }, aiProfile: { max: 1 }, aiShop: { max: 10 }, bookingEmails: { max: 100 }, translationMinutes: { max: 600 }, signalSends: { max: 15 }, sigmundQuestions: { max: 200 } };
  const day = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso)) : "";
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options });

  // Who a row is about. A sign-up that never entered its email code has no name yet, so the row says that instead of an
  // empty "@" (owner 25 Dec 2026: "Add the label"); it goes by itself after 24 hours (signup-timeout.mjs).
  const who = member => [member.name, member.handle ? `@${member.handle}` : ""].filter(Boolean).join(" · ") || (member.codePending ? t("Email code not entered") : t("No name yet"));

  function memberRow(member) {
    const item = el("li", "ops-member");
    // The name opens the member's profile (owner 2026-12-06); Give credits is its own button beside it.
    const link = el("a", "ops-member__link");
    link.href = `profile.html?member=${encodeURIComponent(member.id || member.userId)}`;
    const button = el("button", "ops-member__give", t("Give credits"));
    button.type = "button";
    button.setAttribute("aria-label", `${t("Give credits")}: ${member.name || member.handle || who(member)}`);
    const avatar = el("span", "ops-member__avatar", (member.name || member.handle || "?").trim().charAt(0).toUpperCase());
    avatar.setAttribute("aria-hidden", "true");
    const text = el("span", "ops-member__text");
    text.append(el("strong", `ops-member__name${member.name || member.handle ? "" : " ops-member__name--none"}`, member.name || who(member)));
    // REFERRAL: who brought this member with their invite code.
    const brought = member.broughtBy ? t("Brought by {name}", { name: member.broughtBy.handle ? `@${member.broughtBy.handle}` : member.broughtBy.name || "" }) : "";
    const sub = el("span", "ops-member__sub", [member.handle ? `@${member.handle}` : "", member.joined ? t("Joined {date}", { date: day(member.joined) }) : "", brought].filter(Boolean).join(" · "));
    if (member.codePending && (member.name || member.handle)) sub.prepend(`${t("Email code not entered")} · `);
    if (member.paused) sub.prepend(el("span", "ops-paused", t("Paused")), " ");
    text.append(sub);
    link.append(avatar, text);
    button.addEventListener("click", () => openGive(member));
    const more = el("button", "ds-icon-btn ops-member__more");
    more.type = "button";
    more.setAttribute("aria-label", `${t("Account actions")}: ${member.name || member.handle || who(member)}`);
    more.innerHTML = '<svg class="ds-icon" aria-hidden="true"><use href="assets/icons.svg#shield"></use></svg>';
    more.addEventListener("click", () => openAct(member));
    item.append(link, button, more);
    return item;
  }
  function showMembers() {
    const list = byId("opsMemberList"), query = byId("opsMemberSearch").value.trim().toLowerCase().replace(/^@/, "");
    if (!members) return;
    const shown = query ? members.filter(member => `${member.name} ${member.handle} ${member.name || member.handle ? "" : who(member)}`.toLowerCase().includes(query)) : members;
    list.replaceChildren(...shown.slice(0, 300).map(memberRow));
    byId("opsMemberCount").textContent = t("{n} members", { n: number(shown.length) });
    if (!shown.length && /@|\./.test(byId("opsMemberSearch").value)) lookUp(byId("opsMemberSearch").value.trim());
  }
  let lookTimer = 0;
  function lookUp(query) {
    clearTimeout(lookTimer);
    lookTimer = setTimeout(async () => {
      byId("opsMemberCount").textContent = t("Searching…");
      try {
        const response = await api(`/ops/account?q=${encodeURIComponent(query)}`);
        if (!response.ok) { byId("opsMemberCount").textContent = t("No account found."); return; }
        const data = await response.json();
        byId("opsMemberList").replaceChildren(memberRow({ userId: data.account.id, id: data.account.id, ...data.account }));
        byId("opsMemberCount").textContent = t("{n} members", { n: 1 });
      } catch { byId("opsMemberCount").textContent = t("Couldn't load. Try again."); }
    }, 400);
  }
  async function loadMembers() {
    byId("opsMemberCount").textContent = t("Searching…");
    try {
      const response = await api("/ops/members");
      if (!response.ok) throw new Error("members");
      members = (await response.json()).members || [];
      showMembers();
    } catch { byId("opsMemberCount").textContent = t("Couldn't load. Try again."); }
  }
  function selectTab(name) {
    const watch = name === "watch";
    byId("opsTabWatch").setAttribute("aria-selected", String(watch));
    byId("opsTabMembers").setAttribute("aria-selected", String(name === "members"));
    byId("opsTabLog").setAttribute("aria-selected", String(name === "log"));
    byId("opsTabReports").setAttribute("aria-selected", String(name === "reports"));
    byId("opsReports").hidden = name !== "reports";
    byId("opsTabWaitlist").setAttribute("aria-selected", String(name === "waitlist"));
    byId("opsWaitlist").hidden = name !== "waitlist";
    byId("opsTabCodes").setAttribute("aria-selected", String(name === "codes"));
    byId("opsCodes").hidden = name !== "codes";
    byId("opsTabAds").setAttribute("aria-selected", String(name === "ads"));
    byId("opsAds").hidden = name !== "ads";
    if (name === "ads") window.danzstakOpsAds?.open(askReauth);
    byId("opsTabSigmund").setAttribute("aria-selected", String(name === "sigmund"));
    byId("opsSigmund").hidden = name !== "sigmund";
    if (name === "sigmund") window.danzstakOpsSigmund?.open(askReauth, { openTaskList: (task, title) => openList("", title, task) });
    byId("opsTabOutlets").setAttribute("aria-selected", String(name === "outlets"));
    byId("opsOutlets").hidden = name !== "outlets";
    byId("opsBody").hidden = !watch;
    window.danzstakOpsLockdown?.show(watch);
    byId("opsWatchTop").hidden = !watch;
    byId("opsUpdated").hidden = !watch;
    byId("opsMembers").hidden = name !== "members";
    byId("opsLog").hidden = name !== "log";
    byId("opsRefresh").hidden = !watch;
    if (name === "members" && !members) loadMembers();
    if (name === "log") loadLog();
    if (name === "reports") loadReports();
    if (name === "waitlist") loadWaitlist();
    if (name === "codes") { codeKinds(); loadCodes(); }
    if (name === "outlets") { pasteForm(); if (!outlets) loadOutlets(); runPaste(); }
  }

  // A stale sign-in: the server asks for a fresh one, which comes back to this page.
  function askReauth(status) {
    status.replaceChildren(t("Sign in again to do this."), " ");
    const again = el("a", "ops-reauth", t("Sign in again"));
    again.href = `${API}/auth/reauth?next=ops`;
    status.append(again);
  }

  // Account actions (spec 49 part 2): Pause or Resume, Sign out everywhere, Remove (waits for Delete my account).
  const REASONS = [["spam", "Spam"], ["harassment", "Harassment"], ["scam", "Scam"], ["impersonation", "Impersonation"], ["copyright", "Copyright"], ["underage", "Under 13"], ["requested", "They asked"], ["other", "Other"]];
  let target = null, acting = false;
  const actionKey = () => document.querySelector('input[name="opsAction"]:checked')?.value || "";
  function actionRows(paused) {
    const rows = [[paused ? "resume" : "pause", paused ? "Resume account" : "Pause account", paused ? "Lifts the pause." : "Can read and download their data; can't post, message, call or sell."], ["signout", "Sign out everywhere", "Ends every signed-in device."], ["remove", "Remove from DanzStak", "Erases the account and everything in it now. It can't be undone."]];
    byId("opsActions").replaceChildren(...rows.map(([key, label, note, off], index) => {
      const row = el("label", `ops-product${off ? " is-off" : ""}`);
      const input = el("input");
      input.type = "radio"; input.name = "opsAction"; input.value = key; input.checked = index === 0; input.disabled = Boolean(off);
      const text = el("span", "ops-product__text");
      text.append(el("span", "ops-product__name", t(label)), el("span", "ops-product__note", t(note)));
      row.append(input, text);
      input.addEventListener("change", sendLabel);
      return row;
    }));
    sendLabel();
  }
  function sendLabel() {
    const key = actionKey(), send = byId("opsActSend");
    send.textContent = t({ pause: "Pause account", resume: "Resume account", signout: "Sign out everywhere", remove: "Remove from DanzStak" }[key] || "Pause account");
    send.classList.toggle("is-danger", key === "pause" || key === "signout" || key === "remove");
    send.dataset.confirm = "";
  }
  function stateLine(account) {
    byId("opsActState").textContent = account?.paused ? t("This account is paused since {date}.", { date: day(account.pausedAt) }) : t("This account is active.");
  }
  async function openAct(member) {
    target = member;
    byId("opsActSend").hidden = false;
    byId("opsActWho").textContent = who(member);
    byId("opsActStatus").textContent = "";
    byId("opsActNote").value = "";
    byId("opsReasons").replaceChildren(...REASONS.map(([key, label]) => {
      const chip = el("label", "ops-reason"), input = el("input");
      input.type = "radio"; input.name = "opsReason"; input.value = key;
      chip.append(input, el("span", "", t(label)));
      return chip;
    }));
    actionRows(member.paused === true);
    stateLine(member);
    byId("opsAct").hidden = false;
    document.body.classList.add("ops-sheet-open");
    byId("opsActClose").focus();
    try {
      const response = await api(`/ops/account?q=${encodeURIComponent(member.id || member.userId)}`);
      if (response.ok) { const data = await response.json(); if (data.account?.id === (member.id || member.userId)) { target = { ...member, ...data.account }; actionRows(data.account.paused === true); stateLine(data.account); } }
    } catch {}
  }
  function closeAct() { byId("opsAct").hidden = true; document.body.classList.remove("ops-sheet-open"); target = null; }
  async function act() {
    if (acting || !target) return;
    const action = actionKey(), reason = document.querySelector('input[name="opsReason"]:checked')?.value || "", status = byId("opsActStatus");
    if (!reason) { status.textContent = t("Pick a reason."); byId("opsReasons").querySelector("input")?.focus(); return; }
    // Remove can't be undone: a second tap confirms.
    if (action === "remove" && byId("opsActSend").dataset.confirm !== "yes") { byId("opsActSend").dataset.confirm = "yes"; byId("opsActSend").textContent = t("Tap again to erase"); status.textContent = t("Erases the account and everything in it now. It can't be undone."); return; }
    acting = true;
    byId("opsActSend").disabled = true;
    status.textContent = t("Working…");
    try {
      const id = target.id || target.userId;
      const response = await api("/ops/action", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: id, action, reason, note: byId("opsActNote").value.trim(), requestId: crypto.randomUUID() }) });
      const data = await response.json().catch(() => ({}));
      if (data.reauthenticationRequired) return askReauth(status);
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      if (action === "remove") {
        if (members) members = members.filter(member => member.id !== id);
        showMembers();
        status.textContent = t(data.erased ? "Removed. Everything is erased." : "Removed. The rest is erased within the hour.");
        byId("opsActions").replaceChildren(); byId("opsActSend").hidden = true;
        return;
      }
      status.textContent = action === "signout" ? t("Signed out of {n} devices.", { n: number(data.devices) }) : t(data.paused ? "Paused." : "Resumed.");
      const paused = data.paused === true;
      target = { ...target, paused, pausedAt: paused ? new Date().toISOString() : "" };
      if (members) members = members.map(member => member.id === id ? { ...member, paused } : member);
      showMembers();
      actionRows(paused); stateLine(target);
      document.querySelectorAll('input[name="opsReason"]').forEach(input => { input.checked = false; });
      byId("opsActNote").value = "";
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { acting = false; byId("opsActSend").disabled = false; }
  }

  // Reports queue (spec 49 part 3): waiting over a day first, in red; Close or Take down (a second tap confirms).
  const REPORT_REASONS = { copyright: "Copyright", hate_speech: "Hate speech", harassment: "Harassment", violence: "Violence", spam: "Spam", other: "Other" };
  function reportRow(report) {
    const item = el("li", `ops-report${report.overdue ? " is-overdue" : ""}${report.status !== "open" ? " is-closed" : ""}`);
    const head = el("div", "ops-report__head");
    head.append(el("span", "ops-report__reason", t(REPORT_REASONS[report.reason] || "Other")));
    const who = report.author ? (report.author.name || (report.author.handle ? `@${report.author.handle}` : "")) : "";
    const when = report.at ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(report.at)) : "";
    head.append([t(report.target?.type === "tribe" ? "Tribe" : report.target?.type === "gig" ? "Gig" : "Post"), who, when, report.overdue ? t("Waiting over a day") : "", report.target?.reports > 1 ? t("Reported {n} times", { n: number(report.target.reports) }) : "", report.status !== "open" ? t(report.outcome === "taken_down" ? "Taken down" : "Closed") : ""].filter(Boolean).join(" · "));
    item.append(head);
    if (["post", "gig"].includes(report.target?.type) && report.status === "open") {
      const post = el(report.author?.id ? "a" : "div", "ops-report__post");
      if (report.author?.id) post.href = `profile.html?member=${encodeURIComponent(report.author.id)}`;
      const words = el("p", `ops-report__words${report.target.text ? "" : " is-quiet"}`, report.target.gone ? t("The post is already gone.") : report.target.text || t(report.target.mediaType === "video" ? "Video" : report.target.mediaUrl ? "Photo" : "No words"));
      post.append(words);
      if (report.target.mediaUrl) { const image = el("img"); image.src = report.target.mediaUrl; image.alt = t(report.target.mediaType === "video" ? "Video" : "Photo"); image.loading = "lazy"; post.append(image); }
      item.append(post);
    }
    if (report.target?.type === "tribe" && report.target.groupId) { const open = el("a", "ops-reauth", t("Open the Tribe")); open.href = "feed.html?view=groups#groups"; item.append(open); }
    if (report.details) item.append(el("p", "ops-report__words", `${t("Reporter said:")} ${report.details}`));
    if (report.status === "open") {
      const actions = el("div", "ops-report__actions"), status = el("p", "ops-report__status");
      status.setAttribute("aria-live", "polite");
      const close = el("button", "ds-btn ops-report__close", t("Close report"));
      close.type = "button";
      close.addEventListener("click", () => reportAction(report, "close", status, actions));
      actions.append(close);
      if (["post", "gig"].includes(report.target?.type) && !report.target.gone) {
        const down = el("button", "ds-btn ops-report__down", t("Take down"));
        down.type = "button";
        let armed = false;
        down.addEventListener("click", () => {
          if (!armed) { armed = true; down.textContent = t("Tap again to take it down everywhere"); return; }
          reportAction(report, "takedown", status, actions);
        });
        actions.append(down);
      }
      item.append(actions, status);
    }
    return item;
  }
  let reportBusy = false;
  async function reportAction(report, action, status, actions) {
    if (reportBusy) return;
    reportBusy = true;
    actions.querySelectorAll("button").forEach(button => { button.disabled = true; });
    status.textContent = t("Working…");
    try {
      const response = await api("/ops/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ reportId: report.id, action, requestId: crypto.randomUUID() }) });
      const data = await response.json().catch(() => ({}));
      if (data.reauthenticationRequired) return askReauth(status);
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      status.textContent = t(action === "takedown" ? "Taken down. The author was told why." : "Closed.");
      actions.remove();
      setTimeout(loadReports, 1200);
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { reportBusy = false; actions.querySelectorAll("button").forEach(button => { button.disabled = false; }); }
  }
  function reportBadge(open) {
    const badge = byId("opsReportBadge");
    badge.hidden = !open;
    badge.textContent = open ? number(open) : "";
    byId("opsTabReports").setAttribute("aria-label", open ? `${t("Reports")}: ${t("{n} open", { n: number(open) })}` : t("Reports"));
  }
  async function loadReports() {
    byId("opsReportCount").textContent = t("Searching…");
    try {
      const response = await api("/ops/reports");
      if (!response.ok) throw new Error("reports");
      const data = await response.json(), reports = data.reports || [];
      // MEDIA-SAFETY: what the automatic check found, above the members' reports (assets/ops-safety.js).
      const desk = window.danzstakOpsSafety, found = desk ? (data.safety || []).map(row => [row.status === "waiting", desk.row(row, { reauth: askReauth, changed: loadReports })]) : [];
      const unread = desk && data.safetyUnread ? [el("li", "ops-report", desk.unread())] : [];
      byId("opsReportList").replaceChildren(...unread, ...found.filter(([waiting]) => waiting).map(([, node]) => node), ...reports.map(reportRow), ...found.filter(([waiting]) => !waiting).map(([, node]) => node));
      byId("opsReportCount").textContent = data.open ? t("{n} open", { n: number(data.open) }) : t("No reports. All quiet.");
      reportBadge(data.open || 0);
    } catch { byId("opsReportCount").textContent = t("Couldn't load. Try again."); }
  }

  // Waitlist (spec 49 part 4): oldest first. Let in sends the sign-up link and a 30-day pass; Remove asks twice.
  function waitRow(row, done) {
    const item = el("li", "ops-wait"), text = el("span", "ops-wait__text");
    text.append(el("span", "ops-wait__email", row.email), el("span", "ops-wait__meta", done ? t("Let in {date}", { date: day(row.letInAt) }) : [t("Joined the list {date}", { date: day(row.at) }), String(row.language || "").toUpperCase()].filter(Boolean).join(" · ")));
    item.append(text);
    if (!done) {
      const actions = el("div", "ops-wait__actions"), status = el("p", "ops-wait__status");
      status.setAttribute("aria-live", "polite");
      const letIn = el("button", "ds-btn ops-wait__in", t("Let in")), remove = el("button", "ds-btn ops-wait__out", t("Remove"));
      letIn.type = "button"; remove.type = "button";
      letIn.setAttribute("aria-label", `${t("Let in")}: ${row.email}`);
      remove.setAttribute("aria-label", `${t("Remove")}: ${row.email}`);
      letIn.addEventListener("click", () => waitAction(row, "letin", status, actions));
      let armed = false;
      remove.addEventListener("click", () => { if (!armed) { armed = true; remove.textContent = t("Tap again to remove"); return; } waitAction(row, "remove", status, actions); });
      actions.append(letIn, remove);
      item.append(actions, status);
    }
    return item;
  }
  let waitBusy = false;
  async function waitAction(row, action, status, actions) {
    if (waitBusy) return;
    waitBusy = true;
    actions.querySelectorAll("button").forEach(button => { button.disabled = true; });
    status.textContent = t("Working…");
    try {
      const response = await api("/ops/waitlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id: row.id, action, requestId: crypto.randomUUID() }) });
      const data = await response.json().catch(() => ({}));
      if (data.reauthenticationRequired) return askReauth(status);
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      status.textContent = t(action === "letin" ? "Let in. They have 30 days to sign up." : "Removed.");
      actions.remove();
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { waitBusy = false; actions.querySelectorAll("button").forEach(button => { button.disabled = false; }); }
  }
  async function loadWaitlist() {
    byId("opsWaitCount").textContent = t("Searching…");
    try {
      const response = await api("/ops/waitlist");
      if (!response.ok) throw new Error("waitlist");
      const data = await response.json(), waiting = data.waiting || [], done = data.letIn || [];
      byId("opsWaitRows").replaceChildren(...waiting.map(row => waitRow(row, false)));
      byId("opsWaitDone").replaceChildren(...done.map(row => waitRow(row, true)));
      byId("opsWaitDoneTitle").hidden = !done.length;
      byId("opsWaitCount").textContent = waiting.length ? t("{n} waiting", { n: number(waiting.length) }) : t("Nobody is waiting.");
    } catch { byId("opsWaitCount").textContent = t("Couldn't load. Try again."); }
  }

  // The Signal's outlets (spec 53 part 1): type a site, check what was read, save it as a candidate. Nothing is sent.
  const OUTLET_KIND_LABELS = { magazine: "Magazine", blog: "Blog", regional: "Regional paper", radio_station: "Radio station", radio_show: "Radio show", podcast: "Podcast", news: "News outlet" };
  const OUTLET_CHANNEL_LABELS = { email: "Email", form_only: "Form only", paid_platform: "Paid platform", none: "None found" };
  const OUTLET_STATUS_LABELS = { candidate: "Candidate", invited: "Invited", joined: "Joined", paused: "Paused", left: "Left", "closed?": "Maybe closed" };
  const OUTLET_REASONS = { bad_address: "That isn't a website.", not_public: "That address isn't a public website.", robots: "The site asks robots not to read it.", unreachable: "The site didn't answer.", other_site: "It sends visitors to another site. Type that one." };
  let outlets = null, outletFilter = { kind: "", channel: "", status: "" }, outletSource = "", outletBusy = false;
  function pills(box, name, labels, selected) {
    box.replaceChildren(...Object.entries(labels).map(([value, label]) => {
      const row = el("label", "ops-pill"), input = el("input");
      input.type = "radio"; input.name = name; input.value = value; input.checked = value === selected;
      row.append(input, el("span", "", t(label)));
      return row;
    }));
  }
  const picked = name => document.querySelector(`input[name="${name}"]:checked`)?.value || "";
  function fillOutletForm(outlet) {
    byId("opsOutletForm").hidden = false;
    byId("opsOutletName").value = outlet.name || "";
    pills(byId("opsOutletKinds"), "opsOutletKind", OUTLET_KIND_LABELS, outlet.kind || "magazine");
    pills(byId("opsOutletChannels"), "opsOutletChannel", OUTLET_CHANNEL_LABELS, outlet.channel || "none");
    byId("opsOutletEmail").value = outlet.contactEmail || "";
    byId("opsOutletSubmit").value = outlet.submissionUrl || "";
    byId("opsOutletGenres").value = (outlet.genres || []).join(", ");
    byId("opsOutletRegions").value = (outlet.regions || []).join(", ");
    byId("opsOutletLangs").value = (outlet.languages || []).join(", ");
    outletSource = outlet.sourceUrl || "";
    byId("opsOutletSource").textContent = outletSource ? t("Read from {page}", { page: outletSource.replace(/^https:\/\//, "") }) : "";
    byId("opsOutletSaveStatus").textContent = "";
    byId("opsOutletForm").dataset.site = outlet.website || "";
  }
  async function readOutletSite(event) {
    event.preventDefault();
    if (outletBusy) return;
    const site = byId("opsOutletSite").value.trim(), status = byId("opsOutletReadStatus");
    if (!site) { status.textContent = t("Type the outlet's website."); return; }
    outletBusy = true; byId("opsOutletReadGo").disabled = true; status.textContent = t("Reading the site…");
    try {
      const response = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "read", website: site }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = t(data.error || "Couldn't load. Try again."); return; }
      const found = data.found || {};
      if (!found.readable) { status.textContent = t(OUTLET_REASONS[found.reason] || OUTLET_REASONS.unreachable); return; }
      status.textContent = t("Read. Check it and save.");
      const known = (outlets || []).find(row => row.host === found.host);
      fillOutletForm({ ...(known || {}), ...found, kind: known?.kind });
      byId("opsOutletName").focus();
    } catch { status.textContent = t("Couldn't load. Try again."); }
    finally { outletBusy = false; byId("opsOutletReadGo").disabled = false; }
  }
  const outletInput = () => ({
    website: byId("opsOutletForm").dataset.site, name: byId("opsOutletName").value, outletKind: picked("opsOutletKind"), channel: picked("opsOutletChannel"),
    contactEmail: byId("opsOutletEmail").value, submissionUrl: byId("opsOutletSubmit").value, genres: byId("opsOutletGenres").value, regions: byId("opsOutletRegions").value, languages: byId("opsOutletLangs").value, sourceUrl: outletSource
  });
  async function saveOutletForm(event) {
    event.preventDefault();
    if (outletBusy) return;
    const status = byId("opsOutletSaveStatus");
    outletBusy = true; byId("opsOutletSave").disabled = true; status.textContent = t("Working…");
    try {
      const response = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "save", outlet: outletInput() }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      status.textContent = t("Saved: {name}", { name: data.outlet?.name || "" });
      byId("opsOutletSite").value = ""; byId("opsOutletReadStatus").textContent = "";
      await loadOutlets();
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { outletBusy = false; byId("opsOutletSave").disabled = false; }
  }
  async function recheckOutlet(row, status, button) {
    if (outletBusy) return;
    outletBusy = true; button.disabled = true; status.textContent = t("Reading the site…");
    try {
      const response = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "recheck", outlet: { website: row.website, name: row.name, outletKind: row.kind, contactEmail: row.contactEmail, genres: row.genres, regions: row.regions, languages: row.languages } }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      status.textContent = data.found?.readable ? t("Checked. Up to date.") : t(OUTLET_REASONS[data.found?.reason] || OUTLET_REASONS.unreachable);
      outletBusy = false;
      await loadOutlets(true);
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { outletBusy = false; button.disabled = false; }
  }
  async function inviteOutlet(row, status, button) {
    if (outletBusy) return;
    if (!button.dataset.armed) { button.dataset.armed = "1"; button.textContent = t("Tap again to send the invite"); status.textContent = ""; return; }
    outletBusy = true; button.disabled = true; status.textContent = t("Sending the invite…");
    try {
      const response = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "invite", key: row.key }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = t(data.error || "The invite didn't send. Try again in a minute."); delete button.dataset.armed; button.textContent = t("Invite"); return; }
      status.textContent = t("Invite sent.");
      outletBusy = false;
      await loadOutlets(true);
    } catch { status.textContent = t("The invite didn't send. Try again in a minute."); delete button.dataset.armed; button.textContent = t("Invite"); }
    finally { outletBusy = false; button.disabled = false; }
  }
  function outletRow(row) {
    const item = el("li", "ops-outlet"), text = el("div", "ops-outlet__text"), name = el("a", "ops-outlet__name", row.name || row.host);
    name.href = row.website; name.target = "_blank"; name.rel = "noopener noreferrer";
    const chip = el("span", `ops-outlet__status is-${row.status === "closed?" ? "closed" : row.status}`, t(OUTLET_STATUS_LABELS[row.status] || row.status));
    text.append(name, chip,
      el("span", "ops-outlet__meta", [row.host, t(OUTLET_KIND_LABELS[row.kind] || row.kind), t(OUTLET_CHANNEL_LABELS[row.channel] || row.channel)].join(" · ")));
    if (row.contactEmail) text.append(el("span", "ops-outlet__meta ops-outlet__email", row.contactEmail));
    const tags = [...row.genres, ...row.regions].join(" · ");
    if (tags) text.append(el("span", "ops-outlet__meta", tags));
    text.append(el("span", `ops-outlet__meta${row.recheckDue ? " is-due" : ""}`, row.recheckDue ? t("Re-check due") : t("Checked {date}", { date: day(row.checkedAt) })));
    if (row.joinedAt) text.append(el("span", "ops-outlet__meta", t("Joined {date}", { date: day(row.joinedAt) })));
    else if (row.invitedAt) text.append(el("span", "ops-outlet__meta", t("Invited {date}", { date: day(row.invitedAt) })));
    const actions = el("div", "ops-wait__actions"), status = el("p", "ops-wait__status");
    status.setAttribute("aria-live", "polite");
    const edit = el("button", "ds-btn ops-wait__out", t("Edit")), again = el("button", "ds-btn ops-wait__out", t("Re-check"));
    edit.type = "button"; again.type = "button";
    edit.setAttribute("aria-label", `${t("Edit")}: ${row.name || row.host}`); again.setAttribute("aria-label", `${t("Re-check")}: ${row.name || row.host}`);
    edit.addEventListener("click", () => { fillOutletForm(row); byId("opsOutletForm").scrollIntoView({ block: "start" }); byId("opsOutletName").focus({ preventScroll: true }); });
    again.addEventListener("click", () => recheckOutlet(row, status, again));
    actions.append(edit, again);
    // The one Yes/No invite (spec 53 part 2): candidates with a news address only; a second tap sends it.
    if (row.status === "candidate" && row.channel === "email" && row.contactEmail && !row.invitedAt) {
      const invite = el("button", "ds-btn ds-btn--go ops-outlet__invite", t("Invite"));
      invite.type = "button"; invite.setAttribute("aria-label", `${t("Invite")}: ${row.name || row.host}`);
      invite.addEventListener("click", () => inviteOutlet(row, status, invite));
      actions.append(invite);
    }
    item.append(text, actions, status);
    return item;
  }
  function outletFilters() {
    const box = byId("opsOutletFilters");
    const group = (key, labels) => {
      const row = el("div", "ops-pills ops-outlet__filter"), name = `opsOutletFilter_${key}`;
      row.setAttribute("role", "radiogroup");
      row.setAttribute("aria-label", t({ kind: "Kind", channel: "How it takes news", status: "Status" }[key]));
      for (const [value, label] of [["", "All"], ...Object.entries(labels)]) {
        const pill = el("label", "ops-pill"), input = el("input");
        input.type = "radio"; input.name = name; input.value = value; input.checked = outletFilter[key] === value;
        input.addEventListener("change", () => { outletFilter[key] = value; showOutlets(); });
        pill.append(input, el("span", "", t(label)));
        row.append(pill);
      }
      return row;
    };
    box.replaceChildren(group("kind", OUTLET_KIND_LABELS), group("channel", OUTLET_CHANNEL_LABELS), group("status", OUTLET_STATUS_LABELS));
  }
  function showOutlets() {
    if (!outlets) return;
    const query = byId("opsOutletSearch").value.trim().toLowerCase();
    const rows = outlets.filter(row => (!outletFilter.kind || row.kind === outletFilter.kind) && (!outletFilter.channel || row.channel === outletFilter.channel) && (!outletFilter.status || row.status === outletFilter.status)
      && (!query || [row.name, row.host, ...row.genres, ...row.regions].join(" ").toLowerCase().includes(query)));
    byId("opsOutletList").replaceChildren(...rows.map(outletRow));
    byId("opsOutletCount").textContent = outlets.length ? t("{n} of {total} outlets", { n: number(rows.length), total: number(outlets.length) }) : t("No outlets yet. Add the first one above.");
  }
  async function loadOutlets(keepStatus) {
    if (!keepStatus) byId("opsOutletCount").textContent = t("Searching…");
    try {
      const response = await api("/ops/outlets");
      if (!response.ok) throw new Error("outlets");
      outlets = (await response.json()).outlets || [];
      if (!byId("opsOutletFilters").childElementCount) outletFilters();
      showOutlets();
    } catch { byId("opsOutletCount").textContent = t("Couldn't load. Try again."); }
  }

  // Add by name (spec 53 part 1c): the pasted names stay on this device (this browser only) and go to the server ten at
  // a time. Sigmund keeps only what each outlet's own site says. Checking runs while this page is open and carries on
  // where it left off when it opens again.
  const PASTE_KIND_LABELS = { magazine: "Magazine", blog: "Blog", regional: "Regional paper", radio_station: "Radio station", news: "News outlet" };
  const PASTE_GENRES = ["techno", "house", "electro", "drum & bass", "dubstep", "trance", "ambient", "industrial", "synthwave", "hip hop", "r&b", "soul", "funk", "punk", "hardcore", "metal", "goth", "indie", "rock", "pop", "folk", "country", "blues", "jazz", "reggae", "latin", "world", "classical", "lo-fi"];
  const PASTE_DROP = { not_found: "No site found", no_submissions: "Takes no submissions", inactive: "Nothing new in 6 months", not_music: "Not about music or arts" };
  const PASTE_KEY = "danzstak_outlet_paste";
  // A file can hold more than the server's 500 a paste: the rest waits here and goes as the next paste when one finishes.
  const PASTE_CHUNK = 500, PASTE_MAX = 5000;
  let pasteRunning = false;
  const pasteRead = () => { try { return JSON.parse(localStorage.getItem(PASTE_KEY) || "null"); } catch { return null; } };
  const pasteWrite = job => { try { if (job) localStorage.setItem(PASTE_KEY, JSON.stringify(job)); else localStorage.removeItem(PASTE_KEY); } catch {} };
  function pasteForm() {
    if (!byId("opsPasteKinds").childElementCount) pills(byId("opsPasteKinds"), "opsPasteKind", PASTE_KIND_LABELS, "magazine");
    if (!byId("opsPasteGenres").childElementCount) byId("opsPasteGenres").replaceChildren(...PASTE_GENRES.map(genre => { const option = el("option"); option.value = genre; return option; }));
    showPaste(pasteRead());
  }
  function showPaste(job) {
    byId("opsPasteRun").hidden = !job;
    byId("opsPasteGo").hidden = !!job;
    if (!job) return;
    const done = job.checked, total = job.total;
    byId("opsPasteBar").style.width = `${total ? Math.round(done / total * 100) : 0}%`;
    byId("opsPasteProgress").textContent = t("{genre}, {kind}: checked {done} of {total} · kept {kept} · not kept {dropped}", { genre: job.genre || t("Any genre"), kind: t(PASTE_KIND_LABELS[job.kind]), done: number(done), total: number(total), kept: number(job.kept), dropped: number(job.dropped.length) })
      + (job.queue?.length ? ` · ${t("{n} more waiting", { n: number(job.queue.length) })}` : "")
      + (job.waitingFor ? ` · ${t(job.waitingFor)}` : "") + (!job.names.length && !job.queue?.length ? ` · ${t("Done.")}` : "");
    byId("opsPasteDroppedBox").hidden = !job.dropped.length;
    byId("opsPasteDroppedTitle").textContent = t("Not kept ({n})", { n: number(job.dropped.length) });
    byId("opsPasteDropped").replaceChildren(...job.dropped.slice(-300).map(([name, why]) => el("li", "", `${name} · ${t(PASTE_DROP[why] || PASTE_DROP.not_found)}`)));
    byId("opsPasteStop").textContent = t(job.names.length || job.queue?.length ? "Stop and clear the list" : "Clear the list");
  }
  async function startPaste(event) {
    event.preventDefault();
    if (pasteRunning || pasteRead()) return;
    const status = byId("opsPasteStatus"), genre = byId("opsPasteGenre").value.trim().toLowerCase(), kind = picked("opsPasteKind");
    const names = [...new Set(byId("opsPasteNames").value.split(/\r?\n/).map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean))];
    if (genre.length === 1) { status.textContent = t("Pick a kind."); return; }
    if (!names.length || names.length > PASTE_MAX) { status.textContent = t("Add 1 to 5,000 names, one per line."); return; }
    byId("opsPasteGo").disabled = true; status.textContent = t("Working…");
    try {
      const response = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "paste", genre, kind, count: Math.min(names.length, PASTE_CHUNK) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      status.textContent = "";
      byId("opsPasteNames").value = "";
      const job = { genre, kind, names: names.slice(0, PASTE_CHUNK), queue: names.slice(PASTE_CHUNK), total: names.length, checked: 0, kept: 0, dropped: [], tries: {} };
      pasteWrite(job); showPaste(job); runPaste();
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { byId("opsPasteGo").disabled = false; }
  }
  async function runPaste() {
    if (pasteRunning) return;
    pasteRunning = true;
    try {
      let job = pasteRead();
      while (job && (job.names.length || job.queue?.length) && !byId("opsOutlets").hidden) {
        if (!job.names.length) {
          const next = job.queue.slice(0, PASTE_CHUNK);
          const opened = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "paste", genre: job.genre, kind: job.kind, count: next.length }) }).catch(() => null);
          const said = opened ? await opened.json().catch(() => ({})) : {};
          job = pasteRead();
          if (!job) break;
          if (!opened || !opened.ok) { job.waitingFor = opened?.status === 429 ? (said.error || "That's 20 pastes today. Paste more tomorrow.") : "Couldn't load. Try again."; pasteWrite(job); showPaste(job); break; }
          job.names = next; job.queue = job.queue.slice(next.length); delete job.waitingFor;
          pasteWrite(job); showPaste(job);
          continue;
        }
        const batch = job.names.slice(0, 10);
        const response = await api("/ops/outlets", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "names", genre: job.genre, kind: job.kind, names: batch }) }).catch(() => null);
        const data = response ? await response.json().catch(() => ({})) : {};
        job = pasteRead();
        if (!job) break;
        if (!response || !response.ok) { job.waitingFor = response?.status === 429 ? "Sigmund checked 1,000 names today. He carries on tomorrow." : "Couldn't load. Try again."; pasteWrite(job); showPaste(job); break; }
        delete job.waitingFor;
        let added = false;
        (data.results || []).forEach((result, index) => {
          const name = batch[index];
          job.names = job.names.filter(item => item !== name);
          if (result.status === "later" && (job.tries[name] || 0) < 2) { job.tries[name] = (job.tries[name] || 0) + 1; job.names.push(name); return; }
          delete job.tries[name];
          job.checked += 1;
          if (result.status === "kept") { job.kept += 1; added = true; } else job.dropped.push([name, result.status === "later" ? "not_found" : result.status]);
        });
        pasteWrite(job); showPaste(job);
        if (added) loadOutlets(true);
      }
    } finally { pasteRunning = false; }
  }
  // Upload a file: a .txt or .csv read here, never sent anywhere as a file. A CSV keeps its first column and drops a
  // header row named like "name" or "outlet". The names land in the box, ready for Check these names.
  const PASTE_HEADERS = /^(names?|outlets?|outlet names?|nomi?|testate?|noms?|médias?|medias?|nombres?|medios?|title|titles)$/i;
  function namesFromFile(text, csv) {
    const firstCell = line => {
      const value = line.trim();
      if (!csv) return value;
      if (value.startsWith('"')) { const end = value.indexOf('"', 1); return end > 0 ? value.slice(1, end) : value.slice(1); }
      return value.split(/[,;\t]/)[0];
    };
    const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).map(line => firstCell(line).replace(/\s+/g, " ").trim()).filter(Boolean);
    if (lines.length && PASTE_HEADERS.test(lines[0])) lines.shift();
    return [...new Set(lines)];
  }
  async function readPasteFile() {
    const input = byId("opsPasteFile"), files = [...(input.files || [])], status = byId("opsPasteStatus");
    input.value = "";
    if (!files.length) return;
    try {
      const names = [];
      for (const file of files) {
        if (file.size > 2 * 1024 * 1024) throw new Error("big");
        names.push(...namesFromFile(await file.text(), /\.csv$/i.test(file.name) || /csv/.test(file.type)));
      }
      const all = [...new Set([...byId("opsPasteNames").value.split(/\r?\n/).map(line => line.trim()).filter(Boolean), ...names])];
      if (!names.length) { status.textContent = t("That file has no names in it."); return; }
      byId("opsPasteNames").value = all.join("\n");
      status.textContent = t("{n} names from {files} files", { n: number(all.length), files: number(files.length) });
    } catch { status.textContent = t("Couldn't read that file. Use a .txt or .csv file."); }
  }
  function stopPaste() { pasteWrite(null); showPaste(null); byId("opsPasteStatus").textContent = ""; }

  // The admin log, newest first.
  const LOG_PRODUCTS = Object.fromEntries(PRODUCTS.map(([key, label]) => [key, label]));
  function logLine(entry) {
    const name = entry.account?.name || (entry.account?.handle ? `@${entry.account.handle}` : "--");
    const what = entry.action === "give_credits" ? t("Gave {n} × {product} to {name}", { n: number(entry.quantity), product: t(LOG_PRODUCTS[entry.product] || entry.product), name })
      : entry.action === "lockdown_set" ? t("Lockdown: {level}", { level: entry.note || "--" }) : entry.action === "lockdown_signout" ? t("Signed everyone out") : entry.action === "lockdown_code" ? t(entry.note === "changed" ? "Changed the lockdown code" : "Chose the lockdown code") : entry.action === "waitlist_let_in" ? t("Let in {name} from the waitlist", { name: entry.note || "--" }) : entry.action === "waitlist_remove" ? t("Removed {name} from the waitlist", { name: entry.note || "--" })
      : entry.action === "take_down" ? t("Took down a post by {name}", { name }) : entry.action === "close_report" ? (entry.account?.id ? t("Closed a report on {name}", { name }) : t("Closed a report"))
      : entry.action === "make_codes" ? t("Made {n} × {product} codes", { n: number(entry.quantity), product: t(CODE_KINDS[entry.product]?.[0] || entry.product) })
      : entry.action === "cancel_code" ? t("Cancelled a {product} code {tail}", { product: t(CODE_KINDS[entry.product]?.[0] || entry.product), tail: entry.note || "" })
      : entry.action === "redeem_code" ? t("{name} used a {product} code {tail}", { name, product: t(CODE_KINDS[entry.product]?.[0] || entry.product), tail: entry.note || "" })
      : /^ad_(make|edit|on|off)$/.test(entry.action) ? (window.danzstakOpsAds?.logWords(entry.action) || entry.action)
      : /^sigmund_(task_(start|pause|resume|cancel)|on|off|connector_(on|off))$/.test(entry.action) ? (window.danzstakOpsSigmund?.logWords(entry.action, entry.note) || entry.action)
      // The founding member gift (founding-gift.mjs): given at sign-up or by the one-time pass for members already in.
      : entry.action === "founding_gift" ? t("Founding member gift to {name}", { name })
      : /^sigmund_profile_/.test(entry.action) ? (window.danzstakOpsSigmundProfile?.logWords(entry.action) || entry.action)
      : /^sigmund_act_/.test(entry.action) ? (window.danzstakOpsSigmundActs?.logWords(entry.action) || entry.action)
      : /^sigmund_page_/.test(entry.action) ? (window.danzstakOpsSigmundPage?.logWords(entry.action) || entry.action)
      : /^safety_/.test(entry.action) ? (window.danzstakOpsSafety?.logWords(entry.action) || entry.action)
      : /^publicity_/.test(entry.action) ? (window.danzstakOpsPublicity?.logWords(entry.action) || entry.action)
      : entry.action === "pause" ? t("Paused {name}", { name }) : entry.action === "resume" ? t("Resumed {name}", { name }) : entry.action === "signout" ? t("Signed out {name} everywhere", { name }) : entry.action;
    const reason = REASONS.find(([key]) => key === entry.reason)?.[1] || REPORT_REASONS[entry.reason];
    const when = entry.at ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(new Date(entry.at)) : "";
    const item = el("li", "ops-log__item");
    item.append(el("span", "ops-log__what", what), el("span", "ops-log__meta", [when, entry.by ? t("by {name}", { name: entry.by }) : "", reason ? t(reason) : "", /^sigmund_connector_|^founding_gift$/.test(entry.action) ? "" : entry.note].filter(Boolean).join(" · ")));
    return item;
  }
  // Gift codes (F24): make a batch, see it once, copy or share the links; every code's state; cancel an unused one.
  const CODE_KINDS = { aiEpk: ["AI EPK", "One EPK, with AI redesigns and 1 booking email"], aiShop: ["AI Shop Manager", "Setup and up to 10 listings"], translation: ["SYNC Translation, 30 minutes", "Live captions in calls"], aiProfile: ["AI profile", "One AI-written profile"], sigmund: ["Sigmund, 20 questions", "Used after the free ones; no end date"] };
  let madeLinks = [];
  function codeKinds() {
    const box = byId("opsCodeKinds");
    if (box.childElementCount) return;
    box.replaceChildren(...Object.entries(CODE_KINDS).map(([key, [label, note]], index) => {
      const row = el("label", "ops-product"), input = el("input"), text = el("span", "ops-product__text");
      input.type = "radio"; input.name = "opsCodeKind"; input.value = key; input.checked = index === 0;
      text.append(el("span", "ops-product__name", t(label)), el("span", "ops-product__note", t(note)));
      row.append(input, text);
      return row;
    }));
  }
  let codeBusy = false;
  async function makeCodes(event) {
    event.preventDefault();
    if (codeBusy) return;
    const status = byId("opsCodeStatus"), kind = document.querySelector('input[name="opsCodeKind"]:checked')?.value || "";
    const count = Number(byId("opsCodeCount").value), days = Number(byId("opsCodeDays").value);
    if (!Number.isInteger(count) || count < 1 || count > 25) { status.textContent = t("Make 1 to 25 codes at a time."); return; }
    if (!Number.isInteger(days) || days < 1 || days > 365) { status.textContent = t("Codes last 1 to 365 days."); return; }
    codeBusy = true; byId("opsCodeMake").disabled = true; status.textContent = t("Working…");
    try {
      const response = await api("/ops/codes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "make", kind, count, days, requestId: crypto.randomUUID() }) });
      const data = await response.json().catch(() => ({}));
      if (data.reauthenticationRequired) return askReauth(status);
      if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); return; }
      madeLinks = (data.codes || []).map(item => item.link);
      byId("opsCodeNewList").replaceChildren(...(data.codes || []).map(item => el("li", "", item.code)));
      byId("opsCodeNew").hidden = !madeLinks.length;
      byId("opsCodeShare").hidden = typeof navigator.share !== "function";
      status.textContent = t("Made {n} codes.", { n: number(madeLinks.length) });
      loadCodes();
      byId("opsCodeNew").scrollIntoView({ block: "nearest" });
    } catch { status.textContent = t("That didn't save. Try again."); }
    finally { codeBusy = false; byId("opsCodeMake").disabled = false; }
  }
  async function copyCodes() {
    const status = byId("opsCodeStatus");
    try { await navigator.clipboard.writeText(madeLinks.join("\n")); status.textContent = t("Links copied."); }
    catch { status.textContent = t("Couldn't copy. Select the codes and copy them."); }
  }
  function shareCodes() { navigator.share?.({ text: madeLinks.join("\n") }).catch(() => {}); }
  function codeRow(code) {
    const item = el("li", "ops-code"), text = el("span", "ops-code__text"), name = el("span", "ops-code__name", t(CODE_KINDS[code.kind]?.[0] || code.kind) + " ");
    name.append(el("span", "ops-code__tail", `…${code.tail}`));
    const who = code.redeemedBy ? code.redeemedBy.name || (code.redeemedBy.handle ? `@${code.redeemedBy.handle}` : "--") : "";
    text.append(name, el("span", "ops-code__meta", code.state === "redeemed" ? t("Used by {name} on {date}", { name: who, date: day(code.redeemedAt) }) : t("Made {date} · ends {end}", { date: day(code.createdAt), end: day(code.expiresAt) })));
    const end = el("div", "ops-code__end"), labels = { unused: "Unused", redeemed: "Used", cancelled: "Cancelled", expired: "Expired" };
    end.append(el("span", `ops-code__state ops-code__state--${code.state}`, t(labels[code.state] || code.state)));
    item.append(text, end);
    if (code.state === "unused") {
      const cancel = el("button", "ops-code__cancel", t("Cancel")), status = el("p", "ops-code__status");
      cancel.type = "button"; cancel.setAttribute("aria-label", `${t("Cancel")}: …${code.tail}`);
      status.setAttribute("aria-live", "polite");
      let armed = false;
      cancel.addEventListener("click", async () => {
        if (!armed) { armed = true; cancel.classList.add("is-armed"); cancel.textContent = t("Tap again to cancel"); return; }
        cancel.disabled = true; status.textContent = t("Working…");
        try {
          const response = await api("/ops/codes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "cancel", id: code.id, requestId: crypto.randomUUID() }) });
          const data = await response.json().catch(() => ({}));
          if (data.reauthenticationRequired) { cancel.disabled = false; return askReauth(status); }
          if (!response.ok) { status.textContent = t(data.error || "That didn't save. Try again."); cancel.disabled = false; return; }
          status.textContent = t("Cancelled.");
          cancel.remove();
          end.querySelector(".ops-code__state").className = "ops-code__state ops-code__state--cancelled";
          end.querySelector(".ops-code__state").textContent = t("Cancelled");
        } catch { status.textContent = t("That didn't save. Try again."); cancel.disabled = false; }
      });
      end.append(cancel);
      item.append(status);
    }
    return item;
  }
  async function loadCodes() {
    byId("opsCodeCount2").textContent = t("Searching…");
    try {
      const response = await api("/ops/codes");
      if (!response.ok) throw new Error("codes");
      const data = await response.json(), codes = data.codes || [];
      byId("opsCodeList").replaceChildren(...codes.map(codeRow));
      byId("opsCodeCount2").textContent = codes.length ? t("{n} unused · {m} used", { n: number(data.unused), m: number(data.redeemed) }) : t("No codes yet.");
    } catch { byId("opsCodeCount2").textContent = t("Couldn't load. Try again."); }
  }

  async function loadLog() {
    byId("opsLogCount").textContent = t("Searching…");
    try {
      const response = await api("/ops/log");
      if (!response.ok) throw new Error("log");
      const entries = (await response.json()).entries || [];
      byId("opsLogList").replaceChildren(...entries.map(logLine));
      byId("opsLogCount").textContent = entries.length ? t("{n} entries", { n: number(entries.length) }) : t("Nothing in the log yet.");
    } catch { byId("opsLogCount").textContent = t("Couldn't load. Try again."); }
  }

  function productRows(balances) {
    const box = byId("opsProducts");
    box.replaceChildren(...PRODUCTS.map(([key, label, note], index) => {
      const row = el("label", "ops-product");
      const input = el("input");
      input.type = "radio"; input.name = "opsProduct"; input.value = key; input.checked = index === 0;
      const text = el("span", "ops-product__text");
      text.append(el("span", "ops-product__name", t(label)));
      if (note) text.append(el("span", "ops-product__note", t(note)));
      const has = balances && Number.isFinite(balances[key]) ? el("span", "ops-product__has", t("Has {n}", { n: number(balances[key]) })) : "";
      row.append(input, text);
      if (has) row.append(has);
      input.addEventListener("change", chooseProduct);
      return row;
    }));
  }
  const productKey = () => document.querySelector('input[name="opsProduct"]:checked')?.value || "aiEpk";
  // Translation is given in minutes: it starts at 30 (what a gift code gives) and steps by 30, so 1 never means one minute by mistake.
  const QTY_STEP = { translationMinutes: 30, sigmundQuestions: 20 };
  const qtyStep = () => QTY_STEP[productKey()] || 1;
  function qtyLabel() { byId("opsQtyLabel").textContent = t(productKey() === "translationMinutes" ? "Minutes" : "How many"); }
  function chooseProduct() { byId("opsQty").value = String(qtyStep()); qtyLabel(); clampQty(); }
  function clampQty() {
    const max = limits[productKey()]?.max || 1, input = byId("opsQty");
    input.max = String(max);
    input.value = String(Math.min(max, Math.max(1, Math.round(Number(input.value) || 1))));
  }
  async function openGive(member) {
    chosen = member;
    byId("opsGiveWho").textContent = who(member);
    byId("opsGiveStatus").textContent = "";
    byId("opsNote").value = "";
    productRows(null);
    chooseProduct();
    byId("opsGive").hidden = false;
    document.body.classList.add("ops-sheet-open");
    byId("opsGiveClose").focus();
    try {
      const response = await api(`/ops/account?q=${encodeURIComponent(member.id || member.userId)}`);
      if (response.ok) { const data = await response.json(); if (data.account?.id === (member.id || member.userId)) { limits = data.products || limits; const was = productKey(); productRows(data.balances); const keep = document.querySelector(`input[name="opsProduct"][value="${was}"]`); if (keep) keep.checked = true; qtyLabel(); clampQty(); } }
    } catch {}
  }
  function closeGive() { byId("opsGive").hidden = true; document.body.classList.remove("ops-sheet-open"); chosen = null; }
  async function give() {
    if (sending || !chosen) return;
    const note = byId("opsNote").value.trim();
    if (!note) { byId("opsGiveStatus").textContent = t("Add a reason."); byId("opsNote").focus(); return; }
    clampQty();
    const product = productKey(), quantity = Number(byId("opsQty").value);
    sending = true;
    byId("opsGiveSend").disabled = true;
    byId("opsGiveStatus").textContent = t("Giving…");
    try {
      const response = await api("/ops/credits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ accountId: chosen.id || chosen.userId, product, quantity, note, requestId: crypto.randomUUID() }) });
      const data = await response.json().catch(() => ({}));
      if (data.reauthenticationRequired) return askReauth(byId("opsGiveStatus"));
      if (!response.ok) { byId("opsGiveStatus").textContent = t(data.error || "That didn't save. Try again."); return; }
      const label = PRODUCTS.find(([key]) => key === product)?.[1] || product;
      byId("opsGiveStatus").textContent = t("Gave {n} × {product}.", { n: number(quantity), product: t(label) });
      productRows(data.balances);
      document.querySelector(`input[name="opsProduct"][value="${product}"]`).checked = true;
      chooseProduct();
      byId("opsNote").value = "";
    } catch { byId("opsGiveStatus").textContent = t("That didn't save. Try again."); }
    finally { sending = false; byId("opsGiveSend").disabled = false; }
  }

  translateFrame();
  byId("opsRefresh").addEventListener("click", load);
  byId("opsTabWatch").addEventListener("click", () => selectTab("watch"));
  byId("opsTabMembers").addEventListener("click", () => selectTab("members"));
  byId("opsTabLog").addEventListener("click", () => selectTab("log"));
  byId("opsTabReports").addEventListener("click", () => selectTab("reports"));
  byId("opsTabWaitlist").addEventListener("click", () => selectTab("waitlist"));
  byId("opsTabCodes").addEventListener("click", () => selectTab("codes"));
  byId("opsTabOutlets").addEventListener("click", () => selectTab("outlets"));
  byId("opsTabAds").addEventListener("click", () => selectTab("ads"));
  byId("opsTabSigmund").addEventListener("click", () => selectTab("sigmund"));
  byId("opsOutletRead").addEventListener("submit", readOutletSite);
  byId("opsOutletForm").addEventListener("submit", saveOutletForm);
  byId("opsOutletSearch").addEventListener("input", showOutlets);
  byId("opsOutletPaste").addEventListener("submit", startPaste);
  byId("opsPasteStop").addEventListener("click", stopPaste);
  byId("opsPasteFileBtn").addEventListener("click", () => byId("opsPasteFile").click());
  byId("opsPasteFile").addEventListener("change", readPasteFile);
  byId("opsCodeForm").addEventListener("submit", makeCodes);
  const stepCodes = delta => { const field = byId("opsCodeCount"); field.value = String(Math.min(25, Math.max(1, (Number(field.value) || 0) + delta))); };
  byId("opsCodeMinus").addEventListener("click", () => stepCodes(-1));
  byId("opsCodePlus").addEventListener("click", () => stepCodes(1));
  byId("opsCodeCopy").addEventListener("click", copyCodes);
  byId("opsCodeShare").addEventListener("click", shareCodes);
  byId("opsActClose").addEventListener("click", closeAct);
  byId("opsAct").addEventListener("click", event => { if (event.target === byId("opsAct")) closeAct(); });
  byId("opsActSend").addEventListener("click", act);
  byId("opsMemberSearch").addEventListener("input", showMembers);
  byId("opsGiveClose").addEventListener("click", closeGive);
  byId("opsGive").addEventListener("click", event => { if (event.target === byId("opsGive")) closeGive(); });
  byId("opsListClose").addEventListener("click", closeList);
  byId("opsList").addEventListener("click", event => { if (event.target === byId("opsList")) closeList(); });
  byId("opsListSearch").addEventListener("input", () => { clearTimeout(listTimer); listTimer = setTimeout(drawList, 120); });
  byId("opsListCsv").addEventListener("click", downloadCsv);
  document.addEventListener("keydown", event => { if (event.key !== "Escape") return; if (!byId("opsList").hidden) closeList(); if (!byId("opsGive").hidden) closeGive(); if (!byId("opsAct").hidden) closeAct(); });
  byId("opsQtyMinus").addEventListener("click", () => { byId("opsQty").value = String(Number(byId("opsQty").value) - qtyStep()); clampQty(); });
  byId("opsQtyPlus").addEventListener("click", () => { byId("opsQty").value = String(Number(byId("opsQty").value) + qtyStep()); clampQty(); });
  byId("opsQty").addEventListener("change", clampQty);
  byId("opsGiveSend").addEventListener("click", give);
  if (location.hash === "#members") selectTab("members");
  if (location.hash === "#log") selectTab("log");
  if (location.hash === "#reports") selectTab("reports");
  if (location.hash === "#waitlist") selectTab("waitlist");
  if (location.hash === "#codes") selectTab("codes");
  if (location.hash === "#outlets") selectTab("outlets");
  if (location.hash === "#ads") selectTab("ads");
  if (location.hash === "#sigmund") selectTab("sigmund");
  load();
})();
