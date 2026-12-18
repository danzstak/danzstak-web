// Admin → Sigmund (owner 13 Dec 2026: "i will need a place to prompt sigmund", "that should be in the admin ops"). The
// owner tells Sigmund, DanzStak's finder, what to do in plain words. The server reads the words into a task card (job,
// kinds of place, cities or countries, genres, how many) with what it will cost; the owner can change any of it, and
// nothing runs before Start. The one exception is the short go (owner 13 Dec 2026, "all 3", yes to "go gather assets"
// starting with no card): when the server says the words were only that, the page starts the default task at once,
// with the same fresh sign-in and request id as Start, and it shows in the list with its cost. Above it: the finder's on/off switch (a second tap confirms), his last run and today's
// spend against his day caps. Below it: the tasks, each with Pause, Resume and Cancel. Every change asks the server,
// which checks the owner group and a fresh sign-in and writes an admin-log line with it. Jobs: find new places, check
// saved ones, follow links, or find the own websites of places saved without one (docs/sigmund-training/finder.md Part 4c).
// Under the switch: his connectors (finder.md Part 8), each outside service with its own switch, Allow or Take back.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Logs": "Registri", "{red} red": "rossi: {red}", "{on} on": "accesi: {on}", "{off} off": "spenti: {off}", "{locked} locked": "bloccati: {locked}", "Waiting on you: {names}": "Aspettano te: {names}", "open": "aperto", "closed": "chiuso", "Night shift": "Turno di notte", "Night of {day}: runs {ran} of {of} · found: {found} · verified: {verified} · held back: {held} · added: {added}.": "Notte del {day}: giri {ran} su {of} · trovati: {found} · verificati: {verified} · trattenuti: {held} · aggiunti: {added}.", "Only verified finds go into the database; the rest stay candidates and are never mailed.": "Nel database entrano solo i luoghi verificati; gli altri restano candidati e non ricevono mai email.", "The night isn't over yet.": "La notte non è ancora finita.", "Run: {time}": "Giro: {time}", "It didn't run.": "Non è partito.", "He was switched off or couldn't start.": "Era spento o non è riuscito a partire.", "Practice run: nothing went in.": "Giro di prova: non è entrato nulla.", "Verify and database: no run worked, so nothing was checked or added.": "Verifica e database: nessun giro ha funzionato, quindi nulla è stato controllato o aggiunto.", "AWS security check": "Controllo sicurezza AWS", "Reads DanzStak's AWS settings each morning, read only: new users, keys and roles, sign-ins, open ports, keys left in view.": "Legge ogni mattina le impostazioni AWS di DanzStak, in sola lettura: nuovi utenti, chiavi e ruoli, accessi, porte aperte, chiavi lasciate in vista.", "Backups and the save": "Backup e salvataggio", "Checks last night's backups and saves the day's report to his private store.": "Controlla i backup della notte e salva il rapporto del giorno nel suo archivio privato.", "GitHub watch": "Controllo GitHub", "Reads the code store's security settings, alerts, who can change it and who committed. Never writes.": "Legge le impostazioni di sicurezza dell'archivio del codice, gli avvisi, chi può modificarlo e chi ha fatto commit. Non scrive mai.", "Mail records": "Record di posta", "Looks up danzstak.com's public mail records (MX, SPF, DKIM, DMARC).": "Controlla i record di posta pubblici di danzstak.com (MX, SPF, DKIM, DMARC).", "Stripe check": "Controllo Stripe", "Sees whether Stripe is in test or live mode and lists the webhooks. Never a customer, card or payout.": "Vede se Stripe è in modalità test o live ed elenca i webhook. Mai un cliente, una carta o un pagamento.", "May I read DanzStak's AWS settings each morning, read only, to look for anything that shouldn't be there?": "Posso leggere ogni mattina le impostazioni AWS di DanzStak, in sola lettura, per cercare qualcosa che non dovrebbe esserci?", "May I check last night's backups each morning and save the day's report?": "Posso controllare ogni mattina i backup della notte e salvare il rapporto del giorno?", "May I read the code store's security settings each morning with the read-only key you made? I never change anything.": "Posso leggere ogni mattina le impostazioni di sicurezza dell'archivio del codice con la chiave di sola lettura che hai creato? Non cambio mai nulla.", "May I check each morning that Stripe is in the mode you chose, with the read-only key you made? I never see a customer or a card.": "Posso controllare ogni mattina che Stripe sia nella modalità che hai scelto, con la chiave di sola lettura che hai creato? Non vedo mai un cliente o una carta.", "Security check": "Controllo di sicurezza", "{day}: {red} red, {amber} to look at, {green} fine.": "{day}: rossi {red}, da guardare {amber}, a posto {green}.", "Saved to his private store.": "Salvato nel suo archivio privato.", "Not saved: the save is switched off or didn't go through.": "Non salvato: il salvataggio è spento o non è andato a buon fine.", "Red": "Rosso", "To look at": "Da guardare", "{count} found": "trovati: {count}", "New IAM users": "Nuovi utenti IAM", "New access keys": "Nuove chiavi di accesso", "New roles": "Nuovi ruoli", "Policies on the watched roles": "Policy dei ruoli sorvegliati", "Root sign-in": "Accesso root", "Console sign-ins from somewhere new": "Accessi alla console da un luogo nuovo", "CloudTrail is logging": "CloudTrail sta registrando", "Block Public Access": "Blocco dell'accesso pubblico", "Public buckets": "Bucket pubblici", "Secrets added or changed": "Segreti aggiunti o cambiati", "Refused requests (401 and 403)": "Richieste rifiutate (401 e 403)", "The owner group": "Il gruppo del proprietario", "Admin log actions not by you": "Azioni nel registro admin non tue", "Mail goes to Zoho (MX)": "La posta va a Zoho (MX)", "SPF record": "Record SPF", "DMARC record": "Record DMARC", "DKIM record": "Record DKIM", "SES domains": "Domini SES", "SES single addresses": "Indirizzi singoli SES", "DKIM on the SES domains": "DKIM sui domini SES", "Stripe mode": "Modalità Stripe", "Stripe webhooks": "Webhook Stripe", "Ports open to the internet (security groups)": "Porte aperte a internet (gruppi di sicurezza)", "Open ports on DanzStak's own hosts": "Porte aperte sugli host di DanzStak", "Keys in function settings": "Chiavi nelle impostazioni delle funzioni", "Keys in the last day's logs": "Chiavi nei log dell'ultimo giorno", "Keys in the site's pages and scripts": "Chiavi nelle pagine e negli script del sito", "Cookie flags": "Flag dei cookie", "Secret-scanning alerts on the code": "Avvisi di secret scanning sul codice", "Secret scanning and push protection": "Secret scanning e push protection", "Who can change the code": "Chi può modificare il codice", "Deploy keys": "Chiavi di deploy", "Who committed": "Chi ha fatto commit", "Last night's backup": "Il backup della notte", "The copy to the other region": "La copia nell'altra regione", "Users, keys and roles": "Utenti, chiavi e ruoli", "Sign-ins": "Accessi", "Public access": "Accesso pubblico", "SES identities": "Identità SES", "Its switch is off.": "Il suo interruttore è spento.", "Switched on, but its key isn't in yet.": "Acceso, ma la sua chiave non c'è ancora.", "Switched on, but he couldn't take his audit role.": "Acceso, ma non ha potuto prendere il suo ruolo di controllo.", "Couldn't be read this morning.": "Non è stato possibile leggerlo stamattina.", "First look: he learned what's normal.": "Primo sguardo: ha imparato cosa è normale.", "Changed since the last check.": "Cambiato dall'ultimo controllo.", "Not all Zoho.": "Non tutto Zoho.", "More than one.": "Più di uno.", "Missing.": "Manca.", "Live before the planned switch.": "Live prima del passaggio previsto.", "Still in test mode after the switch.": "Ancora in modalità test dopo il passaggio.", "Live mode.": "Modalità live.", "Test mode.": "Modalità test.", "Higher than usual.": "Più alto del solito.", "One failed.": "Uno è fallito.", "None ran.": "Nessuno è partito.", "No cookie on a plain visit.": "Nessun cookie in una visita semplice.", "A new DanzStak role.": "Un nuovo ruolo DanzStak.", "Names held back from the report.": "Nomi tenuti fuori dal rapporto.", "No trail.": "Nessun trail.", "Sigmund, the finder": "Sigmund, il cercatore", "Switched on.": "Acceso.", "Switched off. He doesn't run.": "Spento. Non lavora.", "Switch on": "Accendi", "Switch off": "Spegni", "Tap again to switch on": "Tocca di nuovo per accendere", "Tap again to switch off": "Tocca di nuovo per spegnere", "No run yet.": "Ancora nessun giro.", "He couldn't search: the search key is missing.": "Non ha potuto cercare: manca la chiave di ricerca.", "He stopped: the do-not-email list is missing or too old.": "Si è fermato: la lista di chi non va scritto manca o è troppo vecchia.", "He stopped: his search plan is missing.": "Si è fermato: manca il suo piano di ricerca.", "He stopped: today's spend couldn't be read.": "Si è fermato: la spesa di oggi non si è potuta leggere.", "He stopped on an error.": "Si è fermato per un errore.", "Run now": "Avvia ora", "Tap again to run now": "Tocca di nuovo per avviare ora", "Started. His run log shows here in a few minutes.": "Avviato. Il suo registro appare qui tra qualche minuto.", "Switch Sigmund on first.": "Prima accendi Sigmund.", "He started a run in the last 15 minutes. Try again later.": "Ha avviato un giro negli ultimi 15 minuti. Riprova più tardi.",
      "Last run {when}: {searches} searches, {saved} saved, {verified} checked, US${usd}.": "Ultimo giro {when}: {searches} ricerche, {saved} salvati, {verified} verificati, US${usd}.", "Last practice run {when}: {searches} searches, {saved} found, {verified} checked, US${usd}.": "Ultimo giro di prova {when}: {searches} ricerche, {saved} trovati, {verified} verificati, US${usd}.", "Today: {searches} of {cap} searches, US${usd} of US${capUsd}.": "Oggi: {searches} di {cap} ricerche, US${usd} di US${capUsd}.",
      "Ask Sigmund": "Chiedi a Sigmund", "What should Sigmund do?": "Cosa deve fare Sigmund?", "Find 50 techno clubs in Lisbon and Porto": "Trova 50 club techno a Lisbona e Porto", "He finds places on their own websites and checks them. He never sends anything. Short is fine: “go gather assets” covers every kind in Our assets, everywhere, and starts straight away.": "Trova i posti sui loro siti e li verifica. Non invia mai niente. Basta poco: “go gather assets” copre ogni tipo di I nostri asset, ovunque, e parte subito.", "Make the task": "Prepara il compito", "Reading…": "Leggo…", "Type what Sigmund should do.": "Scrivi cosa deve fare Sigmund.",
      "The task": "Il compito", "Job": "Lavoro", "Find new places": "Trova posti nuovi", "Check places already saved": "Verifica i posti già salvati", "Follow links from places he found": "Segui i link dei posti che ha trovato", "Kinds of place": "Tipi di posto", "Clubs": "Club", "Promoters": "Promoter", "Record shops": "Negozi di dischi", "Radio": "Radio", "Outlets (magazines, blogs, zines)": "Testate (riviste, blog, fanzine)",
      "Cities or countries (one a line; none: everywhere)": "Città o paesi (uno per riga; nessuno: ovunque)", "Genres (one a line, or none)": "Generi (uno per riga, o nessuno)", "How many places (1 to 500)": "Quanti posti (da 1 a 500)",
      "About {searches} searches and {calls} model reads, about US${usd}.": "Circa {searches} ricerche e {calls} letture del modello, circa US${usd}.", "Checks {pages} saved places again. No searches, no cost.": "Riverifica {pages} posti salvati. Nessuna ricerca, nessun costo.", "Follows links from {pages} places, about US${usd}.": "Segue i link di {pages} posti, circa US${usd}.",
      "Done in one finder run.": "Basta un giro del cercatore.", "Takes about {runs} finder runs.": "Servono circa {runs} giri del cercatore.", "Start": "Avvia", "Cancel": "Annulla", "Starting…": "Avvio…", "Started. Sigmund takes it on his next run.": "Avviato. Sigmund lo prende al prossimo giro.", "Pick at least one kind of place.": "Scegli almeno un tipo di posto.",
      "No tasks yet.": "Ancora nessun compito.", "1 task": "1 compito", "{n} tasks": "{n} compiti", "Waiting": "In attesa", "Running": "In corso", "Paused": "In pausa", "Done": "Fatto", "Used up": "Esaurito", "Stopped": "Fermato", "Cancelled": "Annullato",
      "See what he found": "Vedi cosa ha trovato", "What he found": "Cosa ha trovato", "Pause": "Pausa", "Resume": "Riprendi", "Cancel the task": "Annulla il compito", "Tap again to cancel": "Tocca di nuovo per annullare", "{searched} searched · {kept} kept · {verified} checked": "{searched} cercati · {kept} tenuti · {verified} verificati", "Started {when}": "Avviato {when}", "Find": "Trova", "Check": "Verifica", "Follow links": "Segui i link", "Find websites": "Trova siti", "Find the websites of saved places": "Trova i siti dei posti salvati", "Looks for the websites of {pages} saved places: {searches} searches, about US${usd}.": "Cerca i siti di {pages} posti salvati: {searches} ricerche, circa US${usd}.", "{searched} searched · {kept} sites found · {verified} checked": "{searched} cercati · {kept} siti trovati · {verified} verificati", "Everywhere": "Ovunque", "Up to {n}": "Fino a {n}",
      "Couldn't load. Try again.": "Impossibile caricare. Riprova.", "That didn't work. Try again.": "Non ha funzionato. Riprova.", "Already done.": "Già fatto.", "That task can't do that now.": "Quel compito ora non può farlo.", "No such task.": "Compito non trovato.",
      "Sigmund never sends anything. He finds places and checks them; sending waits for your yes.": "Sigmund non invia mai niente. Trova i posti e li verifica; l'invio aspetta il tuo sì.", "Sigmund keeps only a place's own desk address, never a person's name, address or phone.": "Sigmund tiene solo l'indirizzo generico del posto, mai nome, indirizzo o telefono di una persona.", "Sigmund never uses a listing site or a paid list. He reads each place's own website.": "Sigmund non usa mai siti di elenchi o liste a pagamento. Legge il sito di ogni posto.", "No email addresses in Germany, Austria, Switzerland or Liechtenstein: places there are saved with the address held until the lawyer says yes.": "Nessun indirizzo email in Germania, Austria, Svizzera o Liechtenstein: i posti lì vengono salvati con l'indirizzo trattenuto finché l'avvocato non dice sì.", "Sigmund doesn't look for places to stay.": "Sigmund non cerca posti dove dormire.",
      "Gave Sigmund a task": "Ha dato un compito a Sigmund", "Paused a Sigmund task": "Ha messo in pausa un compito di Sigmund", "Resumed a Sigmund task": "Ha ripreso un compito di Sigmund", "Cancelled a Sigmund task": "Ha annullato un compito di Sigmund", "Switched Sigmund on": "Ha acceso Sigmund", "Switched Sigmund off": "Ha spento Sigmund",
      "May I read the replies to DanzStak's press releases and other releases? You answer every reply yourself.": "Posso leggere le risposte ai comunicati stampa e agli altri comunicati di DanzStak? Ogni risposta la dai tu.", "Inbox replies": "Risposte nella posta", "Reads the replies to DanzStak's releases in the press@ and support@ mailbox. Read-only: it never sends, deletes or marks anything read.": "Legge le risposte ai comunicati di DanzStak nella casella press@ e support@. Solo lettura: non invia, non cancella e non segna mai nulla come letto.", "Inbox: {read} replies read, {suppressed} taken off the mailing list, {flagged} for you.": "Posta: {read} risposte lette, {suppressed} tolti dalla lista d'invio, {flagged} per te.", "Inbox (practice): {read} replies read, {suppressed} to take off the mailing list, {flagged} for you.": "Posta (prova): {read} risposte lette, {suppressed} da togliere dalla lista d'invio, {flagged} per te.", "For you: {places}.": "Per te: {places}.", "He couldn't read the inbox: its key isn't saved yet.": "Non ha potuto leggere la posta: la chiave non è ancora salvata.", "He couldn't read the inbox: Zoho refused the key.": "Non ha potuto leggere la posta: Zoho ha rifiutato la chiave.", "He couldn't read the inbox: Zoho didn't answer.": "Non ha potuto leggere la posta: Zoho non ha risposto.", "bounced": "respinta", "remove me": "toglietemi", "address no longer used": "indirizzo non più in uso", "auto-reply": "risposta automatica", "closed": "chiuso", "new contact": "nuovo contatto", "published": "pubblicato", "interested": "interessato", "other": "altro", "Connectors": "Connettori", "Every service Sigmund goes out to has its own switch. Off, he doesn't go. Keys stay in AWS, never here.": "Ogni servizio esterno che Sigmund usa ha il suo interruttore. Spento, lui non ci va. Le chiavi restano in AWS, mai qui.", "Websites": "Siti web", "Reads places' own websites. Obeys robots.txt and stops at any refusal.": "Legge i siti dei posti. Rispetta robots.txt e si ferma a ogni rifiuto.", "Web search": "Ricerca web", "Searches the web (Brave) for new places.": "Cerca posti nuovi sul web (Brave).", "AI reader": "Lettore IA", "The AI models that read a page for him.": "I modelli IA che leggono una pagina per lui.", "Radio station list": "Elenco delle radio", "The public list of radio stations he searches.": "L'elenco pubblico delle stazioni radio in cui cerca.", "Map leads for places with no website.": "Indizi dalla mappa per i posti senza sito.", "Off while Google's terms bar it.": "Spento finché i termini di Google lo vietano.", "On since {when}": "Acceso dal {when}", "On from the start": "Acceso dall'inizio", "Off since {when}": "Spento dal {when}", "Off": "Spento", "Stays off.": "Resta spento.", "Allow": "Consenti", "Take back": "Revoca", "Tap again to allow": "Tocca di nuovo per consentire", "Tap again to take back": "Tocca di nuovo per revocare", "This one stays off.": "Questo resta spento.", "He stopped: his connector switches couldn't be read.": "Si è fermato: non ha potuto leggere gli interruttori dei connettori.", "He stopped: Websites is switched off.": "Si è fermato: Siti web è spento.", "He made no web search: Web search is switched off.": "Nessuna ricerca web: Ricerca web è spenta.", "He read no new places: the AI reader is switched off.": "Nessun posto nuovo letto: il Lettore IA è spento.", "Allowed Sigmund's {name}": "Ha consentito a Sigmund: {name}", "Took back Sigmund's {name}": "Ha revocato a Sigmund: {name}", "Site watch": "Controllo dei siti", "Re-reads the sites DanzStak has touched, and their feeds, for mentions of DanzStak and your names. Same web rules as Websites.": "Rilegge i siti con cui DanzStak ha avuto contatti, e i loro feed, per trovare menzioni di DanzStak e dei tuoi nomi. Stesse regole web di Siti web.", "May I re-read the sites DanzStak has touched each night, to find where they mention DanzStak and your names?": "Posso rileggere ogni notte i siti con cui DanzStak ha avuto contatti, per trovare dove citano DanzStak e i tuoi nomi?", "The watch didn't run: the touched-sites list is missing.": "Il controllo non è partito: manca l'elenco dei siti con cui DanzStak ha avuto contatti.", "The watch didn't run: his notes on the sites couldn't be read.": "Il controllo non è partito: non ha potuto leggere i suoi appunti sui siti.", "The watch stopped on an error.": "Il controllo si è fermato per un errore.", "Site watch: {read} sites read, {fresh} new mentions. {behind} not read for over a week.": "Controllo dei siti: {read} siti letti, {fresh} nuove menzioni. {behind} non letti da oltre una settimana.", "Site watch (practice): {read} sites read, {mentions} mentions found, nothing kept.": "Controllo dei siti (prova): {read} siti letti, {mentions} menzioni trovate, nulla salvato.", "{blocked} turned him away, {down} didn't answer, {moved} moved.": "{blocked} l'hanno respinto, {down} non hanno risposto, {moved} si sono spostati.", "{changed} changed (moved, closed or a different desk) and wait for a fresh check.": "{changed} sono cambiati (trasferiti, chiusi o con un altro contatto) e aspettano un nuovo controllo.", "New mentions": "Nuove menzioni", "Lookalike addresses": "Indirizzi somiglianti", "Names and brands": "Nomi e marchi", "Web addresses that carry DanzStak or your names, from the public certificate logs. Your own sites show up here too, until you can mark them as yours. Open the certificate, not the address.": "Indirizzi web che portano DanzStak o i tuoi nomi, dai registri pubblici dei certificati. Anche i tuoi siti compaiono qui, finché non potrai segnarli come tuoi. Apri il certificato, non l'indirizzo.", "See the certificate": "Vedi il certificato", "DanzStak": "DanzStak", "One of your names": "Uno dei tuoi nomi", "{kind} · first certificate {day} · found {when}": "{kind} · primo certificato {day} · trovato {when}", "{kind} · found {when}": "{kind} · trovato {when}", "Lookalike check: {lookups} lookups, {finds} addresses found, {fresh} new.": "Indirizzi somiglianti: {lookups} ricerche, {finds} indirizzi trovati, {fresh} nuovi.", "Lookalike check (practice): {lookups} lookups, {finds} addresses found, nothing kept.": "Indirizzi somiglianti (prova): {lookups} ricerche, {finds} indirizzi trovati, nulla salvato.", "crt.sh answered {answered} of them and listed {hosts} addresses.": "crt.sh ha risposto a {answered} e ha elencato {hosts} indirizzi.", "The day's check ran {when}.": "Il controllo del giorno è stato fatto il {when}.", "crt.sh turned him away. He tries again in the next run.": "crt.sh l'ha respinto. Riprova al prossimo giro.", "crt.sh didn't answer. He tries again in the next run.": "crt.sh non ha risposto. Riprova al prossimo giro.", "The finds couldn't be saved. He tries again in the next run.": "Non ha potuto salvare quello che ha trovato. Riprova al prossimo giro.", "The lookalike check stopped on an error.": "Il controllo degli indirizzi somiglianti si è fermato per un errore.", "Reads the public certificate logs (crt.sh) once a day for new web addresses that carry DanzStak or your names. Reads no page and sends nothing.": "Legge una volta al giorno i registri pubblici dei certificati (crt.sh) per trovare nuovi indirizzi web che contengono DanzStak o i tuoi nomi. Non legge pagine e non invia nulla.", "May I look up DanzStak and your names in the public certificate logs once a day, to find web addresses made to look like yours?": "Posso cercare DanzStak e i tuoi nomi nei registri pubblici dei certificati una volta al giorno, per trovare indirizzi web fatti per sembrare i tuoi?" },
    fr: { "Logs": "Journaux", "{red} red": "rouges : {red}", "{on} on": "activés : {on}", "{off} off": "désactivés : {off}", "{locked} locked": "verrouillés : {locked}", "Waiting on you: {names}": "En attente de vous : {names}", "open": "ouvert", "closed": "fermé", "Night shift": "Travail de nuit", "Night of {day}: runs {ran} of {of} · found: {found} · verified: {verified} · held back: {held} · added: {added}.": "Nuit du {day} : passages {ran} sur {of} · trouvés : {found} · vérifiés : {verified} · retenus : {held} · ajoutés : {added}.", "Only verified finds go into the database; the rest stay candidates and are never mailed.": "Seules les trouvailles vérifiées entrent dans la base ; les autres restent des candidats et ne reçoivent jamais d'e-mail.", "The night isn't over yet.": "La nuit n'est pas encore finie.", "Run: {time}": "Passage : {time}", "It didn't run.": "Il n'a pas eu lieu.", "He was switched off or couldn't start.": "Il était éteint ou n'a pas pu démarrer.", "Practice run: nothing went in.": "Passage d'essai : rien n'est entré.", "Verify and database: no run worked, so nothing was checked or added.": "Vérification et base : aucun passage n'a fonctionné, donc rien n'a été vérifié ni ajouté.", "AWS security check": "Contrôle de sécurité AWS", "Reads DanzStak's AWS settings each morning, read only: new users, keys and roles, sign-ins, open ports, keys left in view.": "Lit chaque matin les réglages AWS de DanzStak, en lecture seule : nouveaux utilisateurs, clés et rôles, connexions, ports ouverts, clés laissées en vue.", "Backups and the save": "Sauvegardes et enregistrement", "Checks last night's backups and saves the day's report to his private store.": "Vérifie les sauvegardes de la nuit et enregistre le rapport du jour dans son espace privé.", "GitHub watch": "Veille GitHub", "Reads the code store's security settings, alerts, who can change it and who committed. Never writes.": "Lit les réglages de sécurité du dépôt de code, les alertes, qui peut le modifier et qui a fait des commits. N'écrit jamais.", "Mail records": "Enregistrements mail", "Looks up danzstak.com's public mail records (MX, SPF, DKIM, DMARC).": "Consulte les enregistrements mail publics de danzstak.com (MX, SPF, DKIM, DMARC).", "Stripe check": "Contrôle Stripe", "Sees whether Stripe is in test or live mode and lists the webhooks. Never a customer, card or payout.": "Vérifie si Stripe est en mode test ou live et liste les webhooks. Jamais un client, une carte ou un virement.", "May I read DanzStak's AWS settings each morning, read only, to look for anything that shouldn't be there?": "Puis-je lire chaque matin les réglages AWS de DanzStak, en lecture seule, pour chercher ce qui ne devrait pas y être ?", "May I check last night's backups each morning and save the day's report?": "Puis-je vérifier chaque matin les sauvegardes de la nuit et enregistrer le rapport du jour ?", "May I read the code store's security settings each morning with the read-only key you made? I never change anything.": "Puis-je lire chaque matin les réglages de sécurité du dépôt de code avec la clé en lecture seule que tu as créée ? Je ne change jamais rien.", "May I check each morning that Stripe is in the mode you chose, with the read-only key you made? I never see a customer or a card.": "Puis-je vérifier chaque matin que Stripe est dans le mode que tu as choisi, avec la clé en lecture seule que tu as créée ? Je ne vois jamais un client ni une carte.", "Security check": "Contrôle de sécurité", "{day}: {red} red, {amber} to look at, {green} fine.": "{day} : {red} en rouge, {amber} à regarder, {green} en ordre.", "Saved to his private store.": "Enregistré dans son espace privé.", "Not saved: the save is switched off or didn't go through.": "Pas enregistré : l'enregistrement est éteint ou n'a pas abouti.", "Red": "Rouge", "To look at": "À regarder", "{count} found": "trouvés : {count}", "New IAM users": "Nouveaux utilisateurs IAM", "New access keys": "Nouvelles clés d'accès", "New roles": "Nouveaux rôles", "Policies on the watched roles": "Politiques des rôles surveillés", "Root sign-in": "Connexion root", "Console sign-ins from somewhere new": "Connexions à la console depuis un nouvel endroit", "CloudTrail is logging": "CloudTrail enregistre", "Block Public Access": "Blocage de l'accès public", "Public buckets": "Buckets publics", "Secrets added or changed": "Secrets ajoutés ou modifiés", "Refused requests (401 and 403)": "Requêtes refusées (401 et 403)", "The owner group": "Le groupe du propriétaire", "Admin log actions not by you": "Actions du journal admin qui ne viennent pas de toi", "Mail goes to Zoho (MX)": "Le courrier va à Zoho (MX)", "SPF record": "Enregistrement SPF", "DMARC record": "Enregistrement DMARC", "DKIM record": "Enregistrement DKIM", "SES domains": "Domaines SES", "SES single addresses": "Adresses seules SES", "DKIM on the SES domains": "DKIM sur les domaines SES", "Stripe mode": "Mode Stripe", "Stripe webhooks": "Webhooks Stripe", "Ports open to the internet (security groups)": "Ports ouverts à internet (groupes de sécurité)", "Open ports on DanzStak's own hosts": "Ports ouverts sur les hôtes de DanzStak", "Keys in function settings": "Clés dans les réglages des fonctions", "Keys in the last day's logs": "Clés dans les journaux du dernier jour", "Keys in the site's pages and scripts": "Clés dans les pages et scripts du site", "Cookie flags": "Attributs des cookies", "Secret-scanning alerts on the code": "Alertes de détection de secrets sur le code", "Secret scanning and push protection": "Détection de secrets et protection des envois", "Who can change the code": "Qui peut modifier le code", "Deploy keys": "Clés de déploiement", "Who committed": "Qui a fait des commits", "Last night's backup": "La sauvegarde de la nuit", "The copy to the other region": "La copie dans l'autre région", "Users, keys and roles": "Utilisateurs, clés et rôles", "Sign-ins": "Connexions", "Public access": "Accès public", "SES identities": "Identités SES", "Its switch is off.": "Son interrupteur est éteint.", "Switched on, but its key isn't in yet.": "Allumé, mais sa clé n'est pas encore là.", "Switched on, but he couldn't take his audit role.": "Allumé, mais il n'a pas pu prendre son rôle de contrôle.", "Couldn't be read this morning.": "Impossible à lire ce matin.", "First look: he learned what's normal.": "Premier regard : il a appris ce qui est normal.", "Changed since the last check.": "Changé depuis le dernier contrôle.", "Not all Zoho.": "Pas tout Zoho.", "More than one.": "Plus d'un.", "Missing.": "Manquant.", "Live before the planned switch.": "En live avant le passage prévu.", "Still in test mode after the switch.": "Toujours en mode test après le passage.", "Live mode.": "Mode live.", "Test mode.": "Mode test.", "Higher than usual.": "Plus élevé que d'habitude.", "One failed.": "Un a échoué.", "None ran.": "Aucun n'a tourné.", "No cookie on a plain visit.": "Aucun cookie lors d'une simple visite.", "A new DanzStak role.": "Un nouveau rôle DanzStak.", "Names held back from the report.": "Noms retenus hors du rapport.", "No trail.": "Aucun trail.", "Sigmund, the finder": "Sigmund, le chercheur", "Switched on.": "Activé.", "Switched off. He doesn't run.": "Désactivé. Il ne tourne pas.", "Switch on": "Activer", "Switch off": "Désactiver", "Tap again to switch on": "Touche encore pour activer", "Tap again to switch off": "Touche encore pour désactiver", "No run yet.": "Pas encore de passage.", "He couldn't search: the search key is missing.": "Il n'a pas pu chercher : la clé de recherche manque.", "He stopped: the do-not-email list is missing or too old.": "Il s'est arrêté : la liste des adresses à ne pas écrire manque ou est trop ancienne.", "He stopped: his search plan is missing.": "Il s'est arrêté : son plan de recherche manque.", "He stopped: today's spend couldn't be read.": "Il s'est arrêté : la dépense du jour n'a pas pu être lue.", "He stopped on an error.": "Il s'est arrêté sur une erreur.", "Run now": "Lancer maintenant", "Tap again to run now": "Touche encore pour lancer maintenant", "Started. His run log shows here in a few minutes.": "Lancé. Son journal s'affiche ici dans quelques minutes.", "Switch Sigmund on first.": "Active d'abord Sigmund.", "He started a run in the last 15 minutes. Try again later.": "Il a lancé un passage dans les 15 dernières minutes. Réessaie plus tard.",
      "Last run {when}: {searches} searches, {saved} saved, {verified} checked, US${usd}.": "Dernier passage {when} : {searches} recherches, {saved} enregistrés, {verified} vérifiés, US${usd}.", "Last practice run {when}: {searches} searches, {saved} found, {verified} checked, US${usd}.": "Dernier passage d'essai {when} : {searches} recherches, {saved} trouvés, {verified} vérifiés, US${usd}.", "Today: {searches} of {cap} searches, US${usd} of US${capUsd}.": "Aujourd'hui : {searches} sur {cap} recherches, US${usd} sur US${capUsd}.",
      "Ask Sigmund": "Demander à Sigmund", "What should Sigmund do?": "Que doit faire Sigmund ?", "Find 50 techno clubs in Lisbon and Porto": "Trouve 50 clubs techno à Lisbonne et Porto", "He finds places on their own websites and checks them. He never sends anything. Short is fine: “go gather assets” covers every kind in Our assets, everywhere, and starts straight away.": "Il trouve les lieux sur leurs propres sites et les vérifie. Il n'envoie jamais rien. Court suffit : « go gather assets » couvre chaque type de Nos actifs, partout, et part tout de suite.", "Make the task": "Préparer la tâche", "Reading…": "Lecture…", "Type what Sigmund should do.": "Écris ce que Sigmund doit faire.",
      "The task": "La tâche", "Job": "Travail", "Find new places": "Trouver de nouveaux lieux", "Check places already saved": "Vérifier les lieux déjà enregistrés", "Follow links from places he found": "Suivre les liens des lieux trouvés", "Kinds of place": "Types de lieu", "Clubs": "Clubs", "Promoters": "Promoteurs", "Record shops": "Disquaires", "Radio": "Radio", "Outlets (magazines, blogs, zines)": "Médias (magazines, blogs, zines)",
      "Cities or countries (one a line; none: everywhere)": "Villes ou pays (un par ligne ; aucun : partout)", "Genres (one a line, or none)": "Genres (un par ligne, ou aucun)", "How many places (1 to 500)": "Combien de lieux (1 à 500)",
      "About {searches} searches and {calls} model reads, about US${usd}.": "Environ {searches} recherches et {calls} lectures du modèle, environ US${usd}.", "Checks {pages} saved places again. No searches, no cost.": "Revérifie {pages} lieux enregistrés. Aucune recherche, aucun coût.", "Follows links from {pages} places, about US${usd}.": "Suit les liens de {pages} lieux, environ US${usd}.",
      "Done in one finder run.": "Un seul passage du chercheur.", "Takes about {runs} finder runs.": "Environ {runs} passages du chercheur.", "Start": "Lancer", "Cancel": "Annuler", "Starting…": "Lancement…", "Started. Sigmund takes it on his next run.": "Lancé. Sigmund s'y met à son prochain passage.", "Pick at least one kind of place.": "Choisis au moins un type de lieu.",
      "No tasks yet.": "Pas encore de tâche.", "1 task": "1 tâche", "{n} tasks": "{n} tâches", "Waiting": "En attente", "Running": "En cours", "Paused": "En pause", "Done": "Terminé", "Used up": "Épuisé", "Stopped": "Arrêté", "Cancelled": "Annulé",
      "See what he found": "Voir ce qu'il a trouvé", "What he found": "Ce qu'il a trouvé", "Pause": "Pause", "Resume": "Reprendre", "Cancel the task": "Annuler la tâche", "Tap again to cancel": "Touche encore pour annuler", "{searched} searched · {kept} kept · {verified} checked": "{searched} cherchés · {kept} gardés · {verified} vérifiés", "Started {when}": "Lancé {when}", "Find": "Trouver", "Check": "Vérifier", "Follow links": "Suivre les liens", "Find websites": "Trouver les sites", "Find the websites of saved places": "Trouver les sites des lieux enregistrés", "Looks for the websites of {pages} saved places: {searches} searches, about US${usd}.": "Cherche les sites de {pages} lieux enregistrés : {searches} recherches, environ US${usd}.", "{searched} searched · {kept} sites found · {verified} checked": "{searched} cherchés · {kept} sites trouvés · {verified} vérifiés", "Everywhere": "Partout", "Up to {n}": "Jusqu'à {n}",
      "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.", "Already done.": "Déjà fait.", "That task can't do that now.": "Cette tâche ne peut pas faire ça maintenant.", "No such task.": "Tâche introuvable.",
      "Sigmund never sends anything. He finds places and checks them; sending waits for your yes.": "Sigmund n'envoie jamais rien. Il trouve les lieux et les vérifie ; l'envoi attend ton oui.", "Sigmund keeps only a place's own desk address, never a person's name, address or phone.": "Sigmund ne garde que l'adresse générale du lieu, jamais le nom, l'adresse ou le téléphone d'une personne.", "Sigmund never uses a listing site or a paid list. He reads each place's own website.": "Sigmund n'utilise jamais d'annuaire ni de liste payante. Il lit le site de chaque lieu.", "No email addresses in Germany, Austria, Switzerland or Liechtenstein: places there are saved with the address held until the lawyer says yes.": "Pas d'adresse e-mail en Allemagne, Autriche, Suisse ou Liechtenstein : les lieux y sont enregistrés avec l'adresse retenue jusqu'au oui de l'avocat.", "Sigmund doesn't look for places to stay.": "Sigmund ne cherche pas d'hébergement.",
      "Gave Sigmund a task": "A donné une tâche à Sigmund", "Paused a Sigmund task": "A mis en pause une tâche de Sigmund", "Resumed a Sigmund task": "A repris une tâche de Sigmund", "Cancelled a Sigmund task": "A annulé une tâche de Sigmund", "Switched Sigmund on": "A activé Sigmund", "Switched Sigmund off": "A désactivé Sigmund",
      "May I read the replies to DanzStak's press releases and other releases? You answer every reply yourself.": "Puis-je lire les réponses aux communiqués de presse et aux autres communiqués de DanzStak ? Chaque réponse, c'est toi qui y réponds.", "Inbox replies": "Réponses dans la boîte", "Reads the replies to DanzStak's releases in the press@ and support@ mailbox. Read-only: it never sends, deletes or marks anything read.": "Lit les réponses aux communiqués de DanzStak dans la boîte press@ et support@. Lecture seule : n'envoie, n'efface et ne marque jamais rien comme lu.", "Inbox: {read} replies read, {suppressed} taken off the mailing list, {flagged} for you.": "Boîte : {read} réponses lues, {suppressed} retirés de la liste d'envoi, {flagged} pour toi.", "Inbox (practice): {read} replies read, {suppressed} to take off the mailing list, {flagged} for you.": "Boîte (essai) : {read} réponses lues, {suppressed} à retirer de la liste d'envoi, {flagged} pour toi.", "For you: {places}.": "Pour toi : {places}.", "He couldn't read the inbox: its key isn't saved yet.": "Il n'a pas pu lire la boîte : sa clé n'est pas encore enregistrée.", "He couldn't read the inbox: Zoho refused the key.": "Il n'a pas pu lire la boîte : Zoho a refusé la clé.", "He couldn't read the inbox: Zoho didn't answer.": "Il n'a pas pu lire la boîte : Zoho n'a pas répondu.", "bounced": "rejeté", "remove me": "retirez-moi", "address no longer used": "adresse plus utilisée", "auto-reply": "réponse automatique", "closed": "fermé", "new contact": "nouveau contact", "published": "publié", "interested": "intéressé", "other": "autre", "Connectors": "Connecteurs", "Every service Sigmund goes out to has its own switch. Off, he doesn't go. Keys stay in AWS, never here.": "Chaque service extérieur qu'utilise Sigmund a son interrupteur. Coupé, il n'y va pas. Les clés restent dans AWS, jamais ici.", "Websites": "Sites web", "Reads places' own websites. Obeys robots.txt and stops at any refusal.": "Lit les sites des lieux. Respecte robots.txt et s'arrête à tout refus.", "Web search": "Recherche web", "Searches the web (Brave) for new places.": "Cherche de nouveaux lieux sur le web (Brave).", "AI reader": "Lecteur IA", "The AI models that read a page for him.": "Les modèles d'IA qui lisent une page pour lui.", "Radio station list": "Liste des radios", "The public list of radio stations he searches.": "La liste publique des stations de radio où il cherche.", "Map leads for places with no website.": "Des pistes sur la carte pour les lieux sans site.", "Off while Google's terms bar it.": "Coupé tant que les conditions de Google l'interdisent.", "On since {when}": "Activé depuis le {when}", "On from the start": "Activé depuis le début", "Off since {when}": "Coupé depuis le {when}", "Off": "Coupé", "Stays off.": "Reste coupé.", "Allow": "Autoriser", "Take back": "Retirer", "Tap again to allow": "Touche encore pour autoriser", "Tap again to take back": "Touche encore pour retirer", "This one stays off.": "Celui-ci reste coupé.", "He stopped: his connector switches couldn't be read.": "Il s'est arrêté : les interrupteurs des connecteurs n'ont pas pu être lus.", "He stopped: Websites is switched off.": "Il s'est arrêté : Sites web est coupé.", "He made no web search: Web search is switched off.": "Aucune recherche web : Recherche web est coupée.", "He read no new places: the AI reader is switched off.": "Aucun nouveau lieu lu : le Lecteur IA est coupé.", "Allowed Sigmund's {name}": "A autorisé pour Sigmund : {name}", "Took back Sigmund's {name}": "A retiré à Sigmund : {name}", "Site watch": "Veille des sites", "Re-reads the sites DanzStak has touched, and their feeds, for mentions of DanzStak and your names. Same web rules as Websites.": "Relit les sites avec lesquels DanzStak a été en contact, et leurs flux, pour trouver les mentions de DanzStak et de tes noms. Mêmes règles web que Sites web.", "May I re-read the sites DanzStak has touched each night, to find where they mention DanzStak and your names?": "Puis-je relire chaque nuit les sites avec lesquels DanzStak a été en contact, pour trouver où ils citent DanzStak et tes noms ?", "The watch didn't run: the touched-sites list is missing.": "La veille n'a pas tourné : la liste des sites contactés manque.", "The watch didn't run: his notes on the sites couldn't be read.": "La veille n'a pas tourné : ses notes sur les sites n'ont pas pu être lues.", "The watch stopped on an error.": "La veille s'est arrêtée sur une erreur.", "Site watch: {read} sites read, {fresh} new mentions. {behind} not read for over a week.": "Veille des sites : {read} sites lus, {fresh} nouvelles mentions. {behind} non lus depuis plus d'une semaine.", "Site watch (practice): {read} sites read, {mentions} mentions found, nothing kept.": "Veille des sites (essai) : {read} sites lus, {mentions} mentions trouvées, rien gardé.", "{blocked} turned him away, {down} didn't answer, {moved} moved.": "{blocked} l'ont refusé, {down} n'ont pas répondu, {moved} ont déménagé.", "{changed} changed (moved, closed or a different desk) and wait for a fresh check.": "{changed} ont changé (déménagés, fermés ou un autre contact) et attendent une nouvelle vérification.", "New mentions": "Nouvelles mentions", "Lookalike addresses": "Adresses sosies", "Names and brands": "Noms et marques", "Web addresses that carry DanzStak or your names, from the public certificate logs. Your own sites show up here too, until you can mark them as yours. Open the certificate, not the address.": "Des adresses web qui portent DanzStak ou tes noms, tirées des registres publics de certificats. Tes propres sites apparaissent ici aussi, jusqu'à ce que tu puisses les marquer comme les tiens. Ouvre le certificat, pas l'adresse.", "See the certificate": "Voir le certificat", "DanzStak": "DanzStak", "One of your names": "Un de tes noms", "{kind} · first certificate {day} · found {when}": "{kind} · premier certificat {day} · trouvée {when}", "{kind} · found {when}": "{kind} · trouvée {when}", "Lookalike check: {lookups} lookups, {finds} addresses found, {fresh} new.": "Adresses sosies : {lookups} recherches, {finds} adresses trouvées, {fresh} nouvelles.", "Lookalike check (practice): {lookups} lookups, {finds} addresses found, nothing kept.": "Adresses sosies (essai) : {lookups} recherches, {finds} adresses trouvées, rien de gardé.", "crt.sh answered {answered} of them and listed {hosts} addresses.": "crt.sh a répondu à {answered} et a listé {hosts} adresses.", "The day's check ran {when}.": "La vérification du jour a eu lieu le {when}.", "crt.sh turned him away. He tries again in the next run.": "crt.sh l'a refusé. Il réessaie au prochain passage.", "crt.sh didn't answer. He tries again in the next run.": "crt.sh n'a pas répondu. Il réessaie au prochain passage.", "The finds couldn't be saved. He tries again in the next run.": "Ce qu'il a trouvé n'a pas pu être enregistré. Il réessaie au prochain passage.", "The lookalike check stopped on an error.": "La recherche d'adresses sosies s'est arrêtée sur une erreur.", "Reads the public certificate logs (crt.sh) once a day for new web addresses that carry DanzStak or your names. Reads no page and sends nothing.": "Lit une fois par jour les registres publics de certificats (crt.sh) pour trouver de nouvelles adresses web qui contiennent DanzStak ou tes noms. Ne lit aucune page et n'envoie rien.", "May I look up DanzStak and your names in the public certificate logs once a day, to find web addresses made to look like yours?": "Puis-je chercher DanzStak et tes noms une fois par jour dans les registres publics de certificats, pour trouver des adresses web faites pour ressembler aux tiennes ?" },
    es: { "Logs": "Registros", "{red} red": "rojos: {red}", "{on} on": "activados: {on}", "{off} off": "desactivados: {off}", "{locked} locked": "bloqueados: {locked}", "Waiting on you: {names}": "Esperan por ti: {names}", "open": "abierto", "closed": "cerrado", "Night shift": "Turno de noche", "Night of {day}: runs {ran} of {of} · found: {found} · verified: {verified} · held back: {held} · added: {added}.": "Noche del {day}: pasadas {ran} de {of} · encontrados: {found} · verificados: {verified} · retenidos: {held} · añadidos: {added}.", "Only verified finds go into the database; the rest stay candidates and are never mailed.": "Solo los hallazgos verificados entran en la base de datos; los demás siguen como candidatos y nunca reciben correos.", "The night isn't over yet.": "La noche aún no ha terminado.", "Run: {time}": "Pasada: {time}", "It didn't run.": "No se ejecutó.", "He was switched off or couldn't start.": "Estaba apagado o no pudo empezar.", "Practice run: nothing went in.": "Pasada de prueba: no entró nada.", "Verify and database: no run worked, so nothing was checked or added.": "Verificación y base de datos: ninguna pasada funcionó, así que no se comprobó ni se añadió nada.", "AWS security check": "Control de seguridad de AWS", "Reads DanzStak's AWS settings each morning, read only: new users, keys and roles, sign-ins, open ports, keys left in view.": "Lee cada mañana los ajustes de AWS de DanzStak, solo lectura: nuevos usuarios, claves y roles, inicios de sesión, puertos abiertos, claves a la vista.", "Backups and the save": "Copias de seguridad y guardado", "Checks last night's backups and saves the day's report to his private store.": "Revisa las copias de seguridad de la noche y guarda el informe del día en su almacén privado.", "GitHub watch": "Vigilancia de GitHub", "Reads the code store's security settings, alerts, who can change it and who committed. Never writes.": "Lee los ajustes de seguridad del repositorio de código, las alertas, quién puede cambiarlo y quién hizo commits. Nunca escribe.", "Mail records": "Registros de correo", "Looks up danzstak.com's public mail records (MX, SPF, DKIM, DMARC).": "Consulta los registros de correo públicos de danzstak.com (MX, SPF, DKIM, DMARC).", "Stripe check": "Control de Stripe", "Sees whether Stripe is in test or live mode and lists the webhooks. Never a customer, card or payout.": "Ve si Stripe está en modo de prueba o en vivo y lista los webhooks. Nunca un cliente, una tarjeta ni un pago.", "May I read DanzStak's AWS settings each morning, read only, to look for anything that shouldn't be there?": "¿Puedo leer cada mañana los ajustes de AWS de DanzStak, solo lectura, para buscar algo que no debería estar ahí?", "May I check last night's backups each morning and save the day's report?": "¿Puedo revisar cada mañana las copias de seguridad de la noche y guardar el informe del día?", "May I read the code store's security settings each morning with the read-only key you made? I never change anything.": "¿Puedo leer cada mañana los ajustes de seguridad del repositorio de código con la clave de solo lectura que creaste? Nunca cambio nada.", "May I check each morning that Stripe is in the mode you chose, with the read-only key you made? I never see a customer or a card.": "¿Puedo comprobar cada mañana que Stripe está en el modo que elegiste, con la clave de solo lectura que creaste? Nunca veo un cliente ni una tarjeta.", "Security check": "Control de seguridad", "{day}: {red} red, {amber} to look at, {green} fine.": "{day}: {red} en rojo, {amber} para revisar, {green} en orden.", "Saved to his private store.": "Guardado en su almacén privado.", "Not saved: the save is switched off or didn't go through.": "No guardado: el guardado está apagado o no salió bien.", "Red": "Rojo", "To look at": "Para revisar", "{count} found": "encontrados: {count}", "New IAM users": "Nuevos usuarios de IAM", "New access keys": "Nuevas claves de acceso", "New roles": "Nuevos roles", "Policies on the watched roles": "Políticas de los roles vigilados", "Root sign-in": "Inicio de sesión root", "Console sign-ins from somewhere new": "Inicios de sesión en la consola desde un lugar nuevo", "CloudTrail is logging": "CloudTrail está registrando", "Block Public Access": "Bloqueo de acceso público", "Public buckets": "Buckets públicos", "Secrets added or changed": "Secretos añadidos o cambiados", "Refused requests (401 and 403)": "Solicitudes rechazadas (401 y 403)", "The owner group": "El grupo del propietario", "Admin log actions not by you": "Acciones del registro de admin que no son tuyas", "Mail goes to Zoho (MX)": "El correo va a Zoho (MX)", "SPF record": "Registro SPF", "DMARC record": "Registro DMARC", "DKIM record": "Registro DKIM", "SES domains": "Dominios de SES", "SES single addresses": "Direcciones sueltas de SES", "DKIM on the SES domains": "DKIM en los dominios de SES", "Stripe mode": "Modo de Stripe", "Stripe webhooks": "Webhooks de Stripe", "Ports open to the internet (security groups)": "Puertos abiertos a internet (grupos de seguridad)", "Open ports on DanzStak's own hosts": "Puertos abiertos en los hosts de DanzStak", "Keys in function settings": "Claves en los ajustes de las funciones", "Keys in the last day's logs": "Claves en los registros del último día", "Keys in the site's pages and scripts": "Claves en las páginas y scripts del sitio", "Cookie flags": "Atributos de las cookies", "Secret-scanning alerts on the code": "Alertas de detección de secretos en el código", "Secret scanning and push protection": "Detección de secretos y protección de envíos", "Who can change the code": "Quién puede cambiar el código", "Deploy keys": "Claves de despliegue", "Who committed": "Quién hizo commits", "Last night's backup": "La copia de seguridad de la noche", "The copy to the other region": "La copia en la otra región", "Users, keys and roles": "Usuarios, claves y roles", "Sign-ins": "Inicios de sesión", "Public access": "Acceso público", "SES identities": "Identidades de SES", "Its switch is off.": "Su interruptor está apagado.", "Switched on, but its key isn't in yet.": "Encendido, pero su clave aún no está.", "Switched on, but he couldn't take his audit role.": "Encendido, pero no pudo tomar su rol de control.", "Couldn't be read this morning.": "No se pudo leer esta mañana.", "First look: he learned what's normal.": "Primera mirada: aprendió lo que es normal.", "Changed since the last check.": "Cambió desde el último control.", "Not all Zoho.": "No todo es Zoho.", "More than one.": "Más de uno.", "Missing.": "Falta.", "Live before the planned switch.": "En vivo antes del cambio previsto.", "Still in test mode after the switch.": "Sigue en modo de prueba después del cambio.", "Live mode.": "Modo en vivo.", "Test mode.": "Modo de prueba.", "Higher than usual.": "Más alto de lo habitual.", "One failed.": "Uno falló.", "None ran.": "No se ejecutó ninguno.", "No cookie on a plain visit.": "Ninguna cookie en una visita simple.", "A new DanzStak role.": "Un nuevo rol de DanzStak.", "Names held back from the report.": "Nombres retenidos fuera del informe.", "No trail.": "Ningún trail.", "Sigmund, the finder": "Sigmund, el buscador", "Switched on.": "Encendido.", "Switched off. He doesn't run.": "Apagado. No trabaja.", "Switch on": "Encender", "Switch off": "Apagar", "Tap again to switch on": "Toca otra vez para encender", "Tap again to switch off": "Toca otra vez para apagar", "No run yet.": "Aún no hay pasadas.", "He couldn't search: the search key is missing.": "No pudo buscar: falta la clave de búsqueda.", "He stopped: the do-not-email list is missing or too old.": "Se detuvo: la lista de direcciones a las que no escribir falta o es demasiado antigua.", "He stopped: his search plan is missing.": "Se detuvo: falta su plan de búsqueda.", "He stopped: today's spend couldn't be read.": "Se detuvo: no se pudo leer el gasto de hoy.", "He stopped on an error.": "Se detuvo por un error.", "Run now": "Ejecutar ahora", "Tap again to run now": "Toca otra vez para ejecutar ahora", "Started. His run log shows here in a few minutes.": "Iniciado. Su registro aparece aquí en unos minutos.", "Switch Sigmund on first.": "Primero enciende a Sigmund.", "He started a run in the last 15 minutes. Try again later.": "Inició una pasada en los últimos 15 minutos. Inténtalo más tarde.",
      "Last run {when}: {searches} searches, {saved} saved, {verified} checked, US${usd}.": "Última pasada {when}: {searches} búsquedas, {saved} guardados, {verified} verificados, US${usd}.", "Last practice run {when}: {searches} searches, {saved} found, {verified} checked, US${usd}.": "Última pasada de prueba {when}: {searches} búsquedas, {saved} encontrados, {verified} verificados, US${usd}.", "Today: {searches} of {cap} searches, US${usd} of US${capUsd}.": "Hoy: {searches} de {cap} búsquedas, US${usd} de US${capUsd}.",
      "Ask Sigmund": "Pedir a Sigmund", "What should Sigmund do?": "¿Qué debe hacer Sigmund?", "Find 50 techno clubs in Lisbon and Porto": "Encuentra 50 clubs de techno en Lisboa y Oporto", "He finds places on their own websites and checks them. He never sends anything. Short is fine: “go gather assets” covers every kind in Our assets, everywhere, and starts straight away.": "Encuentra los sitios en sus propias webs y los verifica. Nunca envía nada. Basta con poco: «go gather assets» cubre cada tipo de Nuestros activos, en todas partes, y empieza enseguida.", "Make the task": "Preparar la tarea", "Reading…": "Leyendo…", "Type what Sigmund should do.": "Escribe qué debe hacer Sigmund.",
      "The task": "La tarea", "Job": "Trabajo", "Find new places": "Encontrar sitios nuevos", "Check places already saved": "Verificar sitios ya guardados", "Follow links from places he found": "Seguir enlaces de los sitios que encontró", "Kinds of place": "Tipos de sitio", "Clubs": "Clubs", "Promoters": "Promotores", "Record shops": "Tiendas de discos", "Radio": "Radio", "Outlets (magazines, blogs, zines)": "Medios (revistas, blogs, fanzines)",
      "Cities or countries (one a line; none: everywhere)": "Ciudades o países (uno por línea; ninguno: en todas partes)", "Genres (one a line, or none)": "Géneros (uno por línea, o ninguno)", "How many places (1 to 500)": "Cuántos sitios (de 1 a 500)",
      "About {searches} searches and {calls} model reads, about US${usd}.": "Unas {searches} búsquedas y {calls} lecturas del modelo, unos US${usd}.", "Checks {pages} saved places again. No searches, no cost.": "Vuelve a verificar {pages} sitios guardados. Sin búsquedas, sin coste.", "Follows links from {pages} places, about US${usd}.": "Sigue los enlaces de {pages} sitios, unos US${usd}.",
      "Done in one finder run.": "Basta una pasada del buscador.", "Takes about {runs} finder runs.": "Unas {runs} pasadas del buscador.", "Start": "Empezar", "Cancel": "Cancelar", "Starting…": "Empezando…", "Started. Sigmund takes it on his next run.": "Empezada. Sigmund la toma en su próxima pasada.", "Pick at least one kind of place.": "Elige al menos un tipo de sitio.",
      "No tasks yet.": "Aún no hay tareas.", "1 task": "1 tarea", "{n} tasks": "{n} tareas", "Waiting": "En espera", "Running": "En marcha", "Paused": "En pausa", "Done": "Hecha", "Used up": "Agotada", "Stopped": "Detenida", "Cancelled": "Cancelada",
      "See what he found": "Ver lo que encontró", "What he found": "Lo que encontró", "Pause": "Pausar", "Resume": "Reanudar", "Cancel the task": "Cancelar la tarea", "Tap again to cancel": "Toca otra vez para cancelar", "{searched} searched · {kept} kept · {verified} checked": "{searched} buscados · {kept} guardados · {verified} verificados", "Started {when}": "Empezada {when}", "Find": "Encontrar", "Check": "Verificar", "Follow links": "Seguir enlaces", "Find websites": "Encontrar webs", "Find the websites of saved places": "Encontrar las webs de los sitios guardados", "Looks for the websites of {pages} saved places: {searches} searches, about US${usd}.": "Busca las webs de {pages} sitios guardados: {searches} búsquedas, unos US${usd}.", "{searched} searched · {kept} sites found · {verified} checked": "{searched} buscados · {kept} webs encontradas · {verified} verificados", "Everywhere": "En todas partes", "Up to {n}": "Hasta {n}",
      "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.", "Already done.": "Ya está hecho.", "That task can't do that now.": "Esa tarea no puede hacer eso ahora.", "No such task.": "No existe esa tarea.",
      "Sigmund never sends anything. He finds places and checks them; sending waits for your yes.": "Sigmund nunca envía nada. Encuentra los sitios y los verifica; el envío espera tu sí.", "Sigmund keeps only a place's own desk address, never a person's name, address or phone.": "Sigmund solo guarda la dirección general del sitio, nunca el nombre, la dirección o el teléfono de una persona.", "Sigmund never uses a listing site or a paid list. He reads each place's own website.": "Sigmund nunca usa directorios ni listas de pago. Lee la web de cada sitio.", "No email addresses in Germany, Austria, Switzerland or Liechtenstein: places there are saved with the address held until the lawyer says yes.": "Sin direcciones de email en Alemania, Austria, Suiza o Liechtenstein: los sitios de allí se guardan con la dirección retenida hasta que el abogado diga que sí.", "Sigmund doesn't look for places to stay.": "Sigmund no busca alojamiento.",
      "Gave Sigmund a task": "Dio una tarea a Sigmund", "Paused a Sigmund task": "Pausó una tarea de Sigmund", "Resumed a Sigmund task": "Reanudó una tarea de Sigmund", "Cancelled a Sigmund task": "Canceló una tarea de Sigmund", "Switched Sigmund on": "Encendió Sigmund", "Switched Sigmund off": "Apagó Sigmund",
      "May I read the replies to DanzStak's press releases and other releases? You answer every reply yourself.": "¿Puedo leer las respuestas a los comunicados de prensa y demás comunicados de DanzStak? Cada respuesta la contestas tú.", "Inbox replies": "Respuestas en el correo", "Reads the replies to DanzStak's releases in the press@ and support@ mailbox. Read-only: it never sends, deletes or marks anything read.": "Lee las respuestas a los comunicados de DanzStak en el buzón press@ y support@. Solo lectura: nunca envía, borra ni marca nada como leído.", "Inbox: {read} replies read, {suppressed} taken off the mailing list, {flagged} for you.": "Correo: {read} respuestas leídas, {suppressed} quitados de la lista de envío, {flagged} para ti.", "Inbox (practice): {read} replies read, {suppressed} to take off the mailing list, {flagged} for you.": "Correo (prueba): {read} respuestas leídas, {suppressed} por quitar de la lista de envío, {flagged} para ti.", "For you: {places}.": "Para ti: {places}.", "He couldn't read the inbox: its key isn't saved yet.": "No pudo leer el correo: su clave aún no está guardada.", "He couldn't read the inbox: Zoho refused the key.": "No pudo leer el correo: Zoho rechazó la clave.", "He couldn't read the inbox: Zoho didn't answer.": "No pudo leer el correo: Zoho no respondió.", "bounced": "rebotado", "remove me": "quítenme", "address no longer used": "dirección ya no usada", "auto-reply": "respuesta automática", "closed": "cerrado", "new contact": "nuevo contacto", "published": "publicado", "interested": "interesado", "other": "otro", "Connectors": "Conectores", "Every service Sigmund goes out to has its own switch. Off, he doesn't go. Keys stay in AWS, never here.": "Cada servicio externo que usa Sigmund tiene su propio interruptor. Apagado, no va. Las claves se quedan en AWS, nunca aquí.", "Websites": "Sitios web", "Reads places' own websites. Obeys robots.txt and stops at any refusal.": "Lee los sitios web de los lugares. Respeta robots.txt y se detiene ante cualquier rechazo.", "Web search": "Búsqueda web", "Searches the web (Brave) for new places.": "Busca sitios nuevos en la web (Brave).", "AI reader": "Lector IA", "The AI models that read a page for him.": "Los modelos de IA que leen una página por él.", "Radio station list": "Lista de radios", "The public list of radio stations he searches.": "La lista pública de emisoras de radio en la que busca.", "Map leads for places with no website.": "Pistas del mapa para sitios sin web.", "Off while Google's terms bar it.": "Apagado mientras los términos de Google lo prohíban.", "On since {when}": "Encendido desde el {when}", "On from the start": "Encendido desde el principio", "Off since {when}": "Apagado desde el {when}", "Off": "Apagado", "Stays off.": "Sigue apagado.", "Allow": "Permitir", "Take back": "Retirar", "Tap again to allow": "Toca otra vez para permitir", "Tap again to take back": "Toca otra vez para retirar", "This one stays off.": "Este sigue apagado.", "He stopped: his connector switches couldn't be read.": "Se detuvo: no pudo leer los interruptores de los conectores.", "He stopped: Websites is switched off.": "Se detuvo: Sitios web está apagado.", "He made no web search: Web search is switched off.": "Ninguna búsqueda web: Búsqueda web está apagada.", "He read no new places: the AI reader is switched off.": "Ningún sitio nuevo leído: el Lector IA está apagado.", "Allowed Sigmund's {name}": "Permitió a Sigmund: {name}", "Took back Sigmund's {name}": "Retiró a Sigmund: {name}", "Site watch": "Vigilancia de sitios", "Re-reads the sites DanzStak has touched, and their feeds, for mentions of DanzStak and your names. Same web rules as Websites.": "Relee los sitios con los que DanzStak ha tenido contacto, y sus feeds, para encontrar menciones de DanzStak y de tus nombres. Las mismas reglas web que Sitios web.", "May I re-read the sites DanzStak has touched each night, to find where they mention DanzStak and your names?": "¿Puedo releer cada noche los sitios con los que DanzStak ha tenido contacto, para ver dónde mencionan a DanzStak y tus nombres?", "The watch didn't run: the touched-sites list is missing.": "La vigilancia no se hizo: falta la lista de sitios contactados.", "The watch didn't run: his notes on the sites couldn't be read.": "La vigilancia no se hizo: no pudo leer sus notas sobre los sitios.", "The watch stopped on an error.": "La vigilancia se detuvo por un error.", "Site watch: {read} sites read, {fresh} new mentions. {behind} not read for over a week.": "Vigilancia de sitios: {read} sitios leídos, {fresh} menciones nuevas. {behind} sin leer desde hace más de una semana.", "Site watch (practice): {read} sites read, {mentions} mentions found, nothing kept.": "Vigilancia de sitios (prueba): {read} sitios leídos, {mentions} menciones encontradas, nada guardado.", "{blocked} turned him away, {down} didn't answer, {moved} moved.": "{blocked} lo rechazaron, {down} no respondieron, {moved} se mudaron.", "{changed} changed (moved, closed or a different desk) and wait for a fresh check.": "{changed} cambiaron (se mudaron, cerraron o tienen otro contacto) y esperan una nueva comprobación.", "New mentions": "Menciones nuevas", "Lookalike addresses": "Direcciones parecidas", "Names and brands": "Nombres y marcas", "Web addresses that carry DanzStak or your names, from the public certificate logs. Your own sites show up here too, until you can mark them as yours. Open the certificate, not the address.": "Direcciones web que llevan DanzStak o tus nombres, sacadas de los registros públicos de certificados. Tus propios sitios también aparecen aquí, hasta que puedas marcarlos como tuyos. Abre el certificado, no la dirección.", "See the certificate": "Ver el certificado", "DanzStak": "DanzStak", "One of your names": "Uno de tus nombres", "{kind} · first certificate {day} · found {when}": "{kind} · primer certificado {day} · encontrada {when}", "{kind} · found {when}": "{kind} · encontrada {when}", "Lookalike check: {lookups} lookups, {finds} addresses found, {fresh} new.": "Direcciones parecidas: {lookups} búsquedas, {finds} direcciones encontradas, {fresh} nuevas.", "Lookalike check (practice): {lookups} lookups, {finds} addresses found, nothing kept.": "Direcciones parecidas (prueba): {lookups} búsquedas, {finds} direcciones encontradas, nada guardado.", "crt.sh answered {answered} of them and listed {hosts} addresses.": "crt.sh respondió a {answered} y listó {hosts} direcciones.", "The day's check ran {when}.": "La comprobación del día se hizo el {when}.", "crt.sh turned him away. He tries again in the next run.": "crt.sh lo rechazó. Lo intenta de nuevo en la próxima pasada.", "crt.sh didn't answer. He tries again in the next run.": "crt.sh no respondió. Lo intenta de nuevo en la próxima pasada.", "The finds couldn't be saved. He tries again in the next run.": "No pudo guardar lo que encontró. Lo intenta de nuevo en la próxima pasada.", "The lookalike check stopped on an error.": "La búsqueda de direcciones parecidas se detuvo por un error.", "Reads the public certificate logs (crt.sh) once a day for new web addresses that carry DanzStak or your names. Reads no page and sends nothing.": "Lee una vez al día los registros públicos de certificados (crt.sh) para encontrar direcciones web nuevas que contengan DanzStak o tus nombres. No lee ninguna página ni envía nada.", "May I look up DanzStak and your names in the public certificate logs once a day, to find web addresses made to look like yours?": "¿Puedo buscar DanzStak y tus nombres una vez al día en los registros públicos de certificados, para encontrar direcciones web hechas para parecerse a las tuyas?" }
  };
  const JOBS = [["find", "Find new places", "Find"], ["check", "Check places already saved", "Check"], ["links", "Follow links from places he found", "Follow links"], ["site", "Find the websites of saved places", "Find websites"]];
  const KINDS = [["club", "Clubs"], ["promoter", "Promoters"], ["record_shop", "Record shops"], ["radio", "Radio"], ["outlet", "Outlets (magazines, blogs, zines)"]];
  // Why his last run stopped, when it wasn't the plain end of a run or a cap (sigmund-finder.mjs): a line under it.
  const STOP_WHY = { NO_SEARCH_KEY: "He couldn't search: the search key is missing.", CONNECTORS_UNREAD: "He stopped: his connector switches couldn't be read.", "CONNECTOR_OFF:web": "He stopped: Websites is switched off.", "CONNECTOR_OFF:web-search": "He made no web search: Web search is switched off.", "CONNECTOR_OFF:judge": "He read no new places: the AI reader is switched off.", NO_INBOX_KEY: "He couldn't read the inbox: its key isn't saved yet.", INBOX_AUTH: "He couldn't read the inbox: Zoho refused the key.", INBOX_ERROR: "He couldn't read the inbox: Zoho didn't answer.", NO_SUPPRESSION_LIST: "He stopped: the do-not-email list is missing or too old.", NO_BRAIN: "He stopped: his search plan is missing.", NO_LEDGER: "He stopped: today's spend couldn't be read.", NO_TOUCHED_LIST: "The watch didn't run: the touched-sites list is missing.", NO_SITE_READS: "The watch didn't run: his notes on the sites couldn't be read.", WATCH_ERROR: "The watch stopped on an error.", ERROR: "He stopped on an error." };
  // Why the lookalike check stopped short (sigmund-brand.mjs): crt.sh often answers 502, and he tries again next run.
  const BRAND_WHY = { REFUSED: "crt.sh turned him away. He tries again in the next run.", NO_ANSWER: "crt.sh didn't answer. He tries again in the next run.", NO_SAVE: "The finds couldn't be saved. He tries again in the next run.", BRAND_ERROR: "The lookalike check stopped on an error." };
  const STATUS = { waiting: "Waiting", running: "Running", paused: "Paused", done: "Done", used_up: "Used up", stopped: "Stopped", cancelled: "Cancelled" };
  // His connectors (finder.md Part 8; sigmund-connectors.mjs): the name and what each lets him do. The server sends the
  // list, its order and which are locked; a name not here shows as it comes.
  const CONNECTOR_WORDS = { "aws-audit": ["AWS security check", "Reads DanzStak's AWS settings each morning, read only: new users, keys and roles, sign-ins, open ports, keys left in view."], backups: ["Backups and the save", "Checks last night's backups and saves the day's report to his private store."], "github-watch": ["GitHub watch", "Reads the code store's security settings, alerts, who can change it and who committed. Never writes."], dns: ["Mail records", "Looks up danzstak.com's public mail records (MX, SPF, DKIM, DMARC)."], "stripe-read": ["Stripe check", "Sees whether Stripe is in test or live mode and lists the webhooks. Never a customer, card or payout."], web: ["Websites", "Reads places' own websites. Obeys robots.txt and stops at any refusal."], "web-search": ["Web search", "Searches the web (Brave) for new places."], judge: ["AI reader", "The AI models that read a page for him."], "radio-browser": ["Radio station list", "The public list of radio stations he searches."], openstreetmap: ["OpenStreetMap", "Map leads for places with no website."], "google-places": ["Google Places", "Off while Google's terms bar it."], inbox: ["Inbox replies", "Reads the replies to DanzStak's releases in the press@ and support@ mailbox. Read-only: it never sends, deletes or marks anything read."], watch: ["Site watch", "Re-reads the sites DanzStak has touched, and their feeds, for mentions of DanzStak and your names. Same web rules as Websites."], "brand-watch": ["Lookalike addresses", "Reads the public certificate logs (crt.sh) once a day for new web addresses that carry DanzStak or your names. Reads no page and sends nothing."] };
  // A connector that reads something of the owner's own asks first (finder.md Part 8): its ask shows on its card while
  // it is off.
  const CONNECTOR_ASK = { inbox: "May I read the replies to DanzStak's press releases and other releases? You answer every reply yourself.", watch: "May I re-read the sites DanzStak has touched each night, to find where they mention DanzStak and your names?", "brand-watch": "May I look up DanzStak and your names in the public certificate logs once a day, to find web addresses made to look like yours?" };
  // The kinds of answer the inbox tells apart (sigmund-inbox.mjs ANSWERS), in words.
  const ANSWER_WORDS = { bounce: "bounced", unsubscribe: "remove me", gone: "address no longer used", "auto-reply": "auto-reply", closed: "closed", "new-desk": "new contact", published: "published", interested: "interested", other: "other" };
  // The morning security check (SIGMUND-SECURITY, sigmund-security.mjs): each check and note in words.
  const SECURITY_CHECKS = { "iam-users": "New IAM users", "access-keys": "New access keys", "iam-roles": "New roles", "role-policies": "Policies on the watched roles", "root-sign-in": "Root sign-in", "sign-in-places": "Console sign-ins from somewhere new", cloudtrail: "CloudTrail is logging", "block-public-access": "Block Public Access", "public-buckets": "Public buckets", secrets: "Secrets added or changed", refusals: "Refused requests (401 and 403)", "owner-group": "The owner group", "admin-log": "Admin log actions not by you", mx: "Mail goes to Zoho (MX)", spf: "SPF record", dmarc: "DMARC record", dkim: "DKIM record", "ses-domains": "SES domains", "ses-addresses": "SES single addresses", "ses-dkim": "DKIM on the SES domains", mode: "Stripe mode", webhooks: "Stripe webhooks", "security-groups": "Ports open to the internet (security groups)", "own-hosts": "Open ports on DanzStak's own hosts", "lambda-settings": "Keys in function settings", logs: "Keys in the last day's logs", served: "Keys in the site's pages and scripts", cookies: "Cookie flags", "repo-alerts": "Secret-scanning alerts on the code", "secret-scanning": "Secret scanning and push protection", collaborators: "Who can change the code", "deploy-keys": "Deploy keys", committers: "Who committed", backup: "Last night's backup", copy: "The copy to the other region", iam: "Users, keys and roles", "sign-ins": "Sign-ins", "public-access": "Public access", records: "Mail records", ses: "SES identities", stripe: "Stripe check", github: "GitHub watch", backups: "Backups and the save" };
  const SECURITY_NOTES = { CONNECTOR_OFF: "Its switch is off.", NO_KEY: "Switched on, but its key isn't in yet.", NO_ROLE: "Switched on, but he couldn't take his audit role.", UNREAD: "Couldn't be read this morning.", LEARNED: "First look: he learned what's normal.", CHANGED: "Changed since the last check.", NOT_ZOHO: "Not all Zoho.", MANY: "More than one.", MISSING: "Missing.", LIVE_EARLY: "Live before the planned switch.", STILL_TEST: "Still in test mode after the switch.", LIVE: "Live mode.", TEST: "Test mode.", HIGH: "Higher than usual.", FAILED: "One failed.", NONE: "None ran.", NONE_SET: "No cookie on a plain visit.", NEW_OWN_ROLE: "A new DanzStak role.", NAMES_HELD: "Names held back from the report.", NO_TRAIL: "No trail." };
  const connectorName = name => t(CONNECTOR_WORDS[name]?.[0] || String(name || ""));
  const LOG = { sigmund_connector_on: "Allowed Sigmund's {name}", sigmund_connector_off: "Took back Sigmund's {name}", sigmund_task_start: "Gave Sigmund a task", sigmund_task_pause: "Paused a Sigmund task", sigmund_task_resume: "Resumed a Sigmund task", sigmund_task_cancel: "Cancelled a Sigmund task", sigmund_on: "Switched Sigmund on", sigmund_off: "Switched Sigmund off" };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const api = (path, options = {}) => fetch(`${API}${path}`, { credentials: "include", cache: "no-store", ...options , "aws-audit": "May I read DanzStak's AWS settings each morning, read only, to look for anything that shouldn't be there?", backups: "May I check last night's backups each morning and save the day's report?", "github-watch": "May I read the code store's security settings each morning with the read-only key you made? I never change anything.", "stripe-read": "May I check each morning that Stripe is in the mode you chose, with the read-only key you made? I never see a customer or a card." });
  const requestId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
  const number = value => new Intl.NumberFormat(lang).format(Number(value) || 0);
  const money = value => new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0);
  // Times are San Francisco time, wherever the owner is (CLAUDE.md: "its always san francisco time").
  const when = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso)) : "";
  const day = text => text ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${text}T00:00:00Z`)) : "";
  const lines = value => String(value || "").split(/\n+/).map(line => line.trim()).filter(Boolean);
  let hooks = {};
  let askReauth = status => { status.textContent = t("That didn't work. Try again."); }, built = false, busy = false, state = null, asked = "", priceTimer = 0, armed = null;

  function build() {
    if (built) return; built = true;
    const words = { opsSigTitle: "Sigmund, the finder", opsSigAskTitle: "Ask Sigmund", opsSigAskLabel: "What should Sigmund do?", opsSigAskNote: "He finds places on their own websites and checks them. He never sends anything. Short is fine: “go gather assets” covers every kind in Our assets, everywhere, and starts straight away.", opsSigAskGo: "Make the task", opsSigCardTitle: "The task", opsSigJobLegend: "Job", opsSigKindLegend: "Kinds of place", opsSigPlacesLabel: "Cities or countries (one a line; none: everywhere)", opsSigGenresLabel: "Genres (one a line, or none)", opsSigCountLabel: "How many places (1 to 500)", opsSigStart: "Start", opsSigCardCancel: "Cancel" };
    words.opsSigConTitle = "Connectors";
    words.opsSigMentionTitle = "New mentions";
    words.opsSigBrandTitle = "Names and brands";
    words.opsSigSecurityTitle = "Security check";
    words.opsSigNightTitle = "Night shift";
    words.opsSigLogTitle = "Logs";
    words.opsSigBrandNote = "Web addresses that carry DanzStak or your names, from the public certificate logs. Your own sites show up here too, until you can mark them as yours. Open the certificate, not the address.";
    words.opsSigConNote = "Every service Sigmund goes out to has its own switch. Off, he doesn't go. Keys stay in AWS, never here.";
    for (const [id, text] of Object.entries(words)) byId(id).textContent = t(text);
    byId("opsSigAsk").placeholder = t("Find 50 techno clubs in Lisbon and Porto");
    const choice = (type, name, value, label) => {
      const row = el("label", "ops-product"), box = el("input"), text = el("span", "ops-product__text");
      box.type = type; box.name = name; box.value = value;
      text.append(el("span", "ops-product__name", t(label)));
      row.append(box, text);
      return row;
    };
    byId("opsSigJobs").replaceChildren(...JOBS.map(([key, label]) => choice("radio", "opsSigJob", key, label)));
    byId("opsSigKinds").replaceChildren(...KINDS.map(([key, label]) => choice("checkbox", "opsSigKind", key, label)));
    byId("opsSigAskForm").addEventListener("submit", ask);
    byId("opsSigCard").addEventListener("submit", start);
    byId("opsSigCard").addEventListener("input", () => { clearTimeout(priceTimer); priceTimer = setTimeout(price, 400); });
    byId("opsSigCard").addEventListener("change", () => { clearTimeout(priceTimer); priceTimer = setTimeout(price, 150); });
    byId("opsSigCardCancel").addEventListener("click", closeCard);
    byId("opsSigSwitch").addEventListener("click", flip);
    byId("opsSigRun").addEventListener("click", runNow);
  }

  async function post(body, status) {
    const response = await api("/ops/sigmund", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (data.reauthenticationRequired) { askReauth(status); return null; }
    if (data.rule && data.words) { status.textContent = t(data.words); return null; }
    if (!response.ok) { status.textContent = t(data.error || "That didn't work. Try again."); return null; }
    return data;
  }

  // The card as the owner left it.
  function readCard() {
    return {
      job: document.querySelector('input[name="opsSigJob"]:checked')?.value || "find",
      kinds: [...document.querySelectorAll('input[name="opsSigKind"]:checked')].map(box => box.value),
      places: lines(byId("opsSigPlaces").value), genres: lines(byId("opsSigGenres").value),
      count: Number(byId("opsSigCount").value) || 0
    };
  }
  function fillCard(card) {
    for (const box of document.querySelectorAll('input[name="opsSigJob"]')) box.checked = box.value === card.job;
    for (const box of document.querySelectorAll('input[name="opsSigKind"]')) box.checked = card.kinds.includes(box.value);
    byId("opsSigPlaces").value = card.places.join("\n");
    byId("opsSigGenres").value = card.genres.join("\n");
    byId("opsSigCount").value = String(card.count);
  }
  function costText(card, cost) {
    const what = card.job === "check" ? t("Checks {pages} saved places again. No searches, no cost.", { pages: number(cost.pages) })
      : card.job === "links" ? t("Follows links from {pages} places, about US${usd}.", { pages: number(cost.pages), usd: money(cost.usd) })
      : card.job === "site" ? t("Looks for the websites of {pages} saved places: {searches} searches, about US${usd}.", { pages: number(cost.pages), searches: number(cost.searches), usd: money(cost.usd) })
      : t("About {searches} searches and {calls} model reads, about US${usd}.", { searches: number(cost.searches), calls: number(cost.calls), usd: money(cost.usd) });
    return `${what} ${Number(cost.runs) > 1 ? t("Takes about {runs} finder runs.", { runs: number(cost.runs) }) : t("Done in one finder run.")}`;
  }
  function showCost(card, cost) { byId("opsSigCost").textContent = costText(card, cost); }

  async function ask(event) {
    event.preventDefault();
    if (busy) return;
    const status = byId("opsSigAskStatus"), text = byId("opsSigAsk").value.trim();
    if (!text) { status.textContent = t("Type what Sigmund should do."); return; }
    busy = true; status.textContent = t("Reading…"); byId("opsSigAskGo").disabled = true;
    try {
      const data = await post({ action: "ask", text }, status);
      if (!data?.card) return;
      // The short go: no card, the task starts now.
      if (data.go) {
        byId("opsSigCard").hidden = true;
        status.textContent = t("Starting…");
        const started = await post({ action: "start", card: data.card, text, requestId: requestId() }, status);
        if (!started?.task) return;
        byId("opsSigAsk").value = ""; asked = "";
        status.textContent = t("Started. Sigmund takes it on his next run.");
        await load();
        return;
      }
      asked = text; status.textContent = "";
      fillCard(data.card); showCost(data.card, data.cost);
      byId("opsSigCardStatus").textContent = "";
      byId("opsSigCard").hidden = false;
      byId("opsSigCardTitle").focus?.();
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; byId("opsSigAskGo").disabled = false; }
  }

  // The cost line follows the card as the owner changes it; the server prices it with the finder's own numbers.
  async function price() {
    if (byId("opsSigCard").hidden) return;
    try {
      const response = await api("/ops/sigmund", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "price", card: readCard() }) });
      if (!response.ok) return;
      const data = await response.json();
      showCost(data.card, data.cost);
    } catch {}
  }

  function closeCard() {
    byId("opsSigCard").hidden = true;
    byId("opsSigCardStatus").textContent = "";
    byId("opsSigAsk").focus();
  }

  async function start(event) {
    event.preventDefault();
    if (busy) return;
    const status = byId("opsSigCardStatus"), card = readCard();
    if (!card.kinds.length) { status.textContent = t("Pick at least one kind of place."); return; }
    busy = true; status.textContent = t("Starting…"); byId("opsSigStart").disabled = true;
    try {
      const data = await post({ action: "start", card, text: asked, requestId: requestId() }, status);
      if (!data?.task) return;
      byId("opsSigCard").hidden = true;
      byId("opsSigAsk").value = ""; asked = "";
      byId("opsSigAskStatus").textContent = t("Started. Sigmund takes it on his next run.");
      await load();
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; byId("opsSigStart").disabled = false; }
  }

  // A second tap within five seconds confirms a switch or a Cancel.
  function arm(key, button, words, then) {
    if (armed?.key === key && Date.now() - armed.at < 5000) { armed = null; then(); return; }
    armed = { key, at: Date.now() };
    const before = button.textContent;
    button.textContent = t(words);
    setTimeout(() => { if (armed?.key === key) { armed = null; button.textContent = before; } }, 5000);
  }

  function flip() {
    if (!state || busy) return;
    const on = !state.enabled, button = byId("opsSigSwitch"), status = byId("opsSigSwitchStatus");
    arm("switch", button, on ? "Tap again to switch on" : "Tap again to switch off", async () => {
      busy = true; button.disabled = true; status.textContent = "";
      try { if (await post({ action: "switch", on, requestId: requestId() }, status)) await load(); }
      catch { status.textContent = t("That didn't work. Try again."); }
      finally { busy = false; button.disabled = false; }
    });
  }

  // Run now (finder.md Part 4): one run at once, the same caps; only while he is switched on.
  function runNow() {
    if (!state || busy || !state.enabled) return;
    const button = byId("opsSigRun"), status = byId("opsSigSwitchStatus");
    arm("run", button, "Tap again to run now", async () => {
      busy = true; button.disabled = true; status.textContent = "";
      try { if (await post({ action: "run", requestId: requestId() }, status)) status.textContent = t("Started. His run log shows here in a few minutes."); }
      catch { status.textContent = t("That didn't work. Try again."); }
      finally { busy = false; button.disabled = false; }
    });
  }

  // The connectors' folder (CONNECTORS-FOLDER; owner 17 Dec: "put all the connecters in a folder"): one row, closed when
  // the page opens, with the counts of the same switches. Open or closed is kept on this device only. A connector that
  // needs the owner shows by name on the closed row: off and never allowed (it waits for his Allow), or on but answering
  // that its key or role isn't in (the last run or the morning's security check says so).
  const FOLD_KEY = "danzstak_ops_connectors_open";
  const foldOpen = () => { try { return localStorage.getItem(FOLD_KEY) === "1"; } catch { return false; } };
  function connectorsWaiting(connectors) {
    const failing = new Set();
    if (state?.lastRun?.stopped === "NO_SEARCH_KEY") failing.add("web-search");
    if (state?.lastRun?.inbox?.stopped === "NO_INBOX_KEY") failing.add("inbox");
    for (const line of Array.isArray(state?.security?.lines) ? state.security.lines : []) if (line?.connector && ["NO_KEY", "NO_ROLE", "UNREAD"].includes(line.note)) failing.add(line.connector);
    return connectors.filter(connector => !connector.locked && ((!connector.on && !connector.at) || (connector.on && failing.has(connector.name)))).map(connector => connectorName(connector.name));
  }
  function foldConnectors(connectors) {
    const on = connectors.filter(connector => connector.on).length, locked = connectors.filter(connector => connector.locked).length, off = connectors.length - on - locked;
    const summary = [t("{on} on", { on: number(on) }), off ? t("{off} off", { off: number(off) }) : "", locked ? t("{locked} locked", { locked: number(locked) }) : ""].filter(Boolean).join(" · ");
    const waiting = connectorsWaiting(connectors), wait = byId("opsSigConWaiting");
    byId("opsSigConSummary").textContent = summary;
    wait.textContent = waiting.length ? t("Waiting on you: {names}", { names: waiting.join(", ") }) : "";
    const toggle = byId("opsSigConToggle"), body = byId("opsSigConBody");
    const show = open => {
      toggle.setAttribute("aria-expanded", String(open));
      body.hidden = !open;
      wait.hidden = open || !waiting.length;
      toggle.setAttribute("aria-label", [`${t("Connectors")}: ${t(open ? "open" : "closed")}`, summary, open ? "" : wait.textContent].filter(Boolean).join(". "));
    };
    show(foldOpen());
    toggle.onclick = () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      try { localStorage.setItem(FOLD_KEY, open ? "1" : "0"); } catch {}
      show(open);
    };
  }

  // The logs' folder (owner 18 Dec: "the logs need a folder", "Dump those in folders"): new mentions, names and brands, the
  // night shift and the security check in one row, closed when the page opens, open or closed kept on this device. The
  // closed row names what is inside and says how many red lines there are, so a red never hides behind the fold.
  const LOG_KEY = "danzstak_ops_logs_open";
  const LOG_PARTS = [["opsSigNight", "Night shift"], ["opsSigSecurity", "Security check"], ["opsSigMentions", "New mentions"], ["opsSigBrand", "Names and brands"]];
  function foldLogs() {
    const shown = LOG_PARTS.filter(([id]) => !byId(id).hidden);
    byId("opsSigLogs").hidden = !shown.length;
    const red = byId("opsSigLogBody").querySelectorAll(".ops-sig__sec--red").length;
    const summary = shown.map(([, name]) => t(name)).join(" · ");
    const redLine = byId("opsSigLogRed"), toggle = byId("opsSigLogToggle"), body = byId("opsSigLogBody");
    byId("opsSigLogSummary").textContent = summary;
    redLine.textContent = red ? t("{red} red", { red: number(red) }) : "";
    const show = open => {
      toggle.setAttribute("aria-expanded", String(open));
      body.hidden = !open;
      redLine.hidden = open || !red;
      toggle.setAttribute("aria-label", [`${t("Logs")}: ${t(open ? "open" : "closed")}`, summary, open ? "" : redLine.textContent].filter(Boolean).join(". "));
    };
    let open = false;
    try { open = localStorage.getItem(LOG_KEY) === "1"; } catch {}
    show(open);
    toggle.onclick = () => {
      const next = toggle.getAttribute("aria-expanded") !== "true";
      try { localStorage.setItem(LOG_KEY, next ? "1" : "0"); } catch {}
      show(next);
    };
  }

  // One connector (finder.md Part 8): Allow or Take back, a second tap confirms; a locked one has no button.
  function connectorRow(connector) {
    const item = el("li", "ops-sig__con"), text = el("div", "ops-sig__con-text");
    const words = CONNECTOR_WORDS[connector.name];
    text.append(el("span", "ops-sig__con-name", connectorName(connector.name)));
    if (words) text.append(el("span", "ops-sig__line", t(words[1])));
    const stateLine = connector.locked ? t("Stays off.") : connector.on ? (connector.at ? t("On since {when}", { when: when(connector.at) }) : t("On from the start")) : (connector.at ? t("Off since {when}", { when: when(connector.at) }) : t("Off"));
    text.append(el("span", `ops-sig__line ops-sig__con-state ${connector.on ? "is-on" : "is-off"}`, stateLine));
    if (!connector.on && !connector.locked && CONNECTOR_ASK[connector.name]) text.append(el("span", "ops-sig__line ops-sig__con-ask", t(CONNECTOR_ASK[connector.name])));
    item.append(text);
    if (!connector.locked) {
      const button = el("button", "ds-btn ds-btn--quiet", t(connector.on ? "Take back" : "Allow"));
      button.type = "button";
      button.setAttribute("aria-label", `${t(connector.on ? "Take back" : "Allow")}: ${connectorName(connector.name)}`);
      button.addEventListener("click", () => {
        if (busy) return;
        const on = !connector.on, status = byId("opsSigConStatus");
        arm(`connector-${connector.name}`, button, on ? "Tap again to allow" : "Tap again to take back", async () => {
          busy = true; button.disabled = true; status.textContent = "";
          try { if (await post({ action: "connector", name: connector.name, on, requestId: requestId() }, status)) await load(); }
          catch { status.textContent = t("That didn't work. Try again."); }
          finally { busy = false; button.disabled = false; }
        });
      });
      item.append(button);
    }
    return item;
  }

  async function change(action, task, status) {
    if (busy) return;
    busy = true;
    try { if (await post({ action, id: task.id, requestId: requestId() }, status)) await load(); }
    catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; }
  }

  function row(task) {
    const item = el("li", "ops-member ops-sig__task");
    const job = JOBS.find(([key]) => key === task.job || key === task.card?.job) || JOBS[0];
    const card = task.card || {};
    const kinds = (card.kinds || []).map(kind => t((KINDS.find(([key]) => key === kind) || [kind, kind])[1]).replace(/\s*\(.*\)$/, ""));
    const head = el("div", "ops-sig__head");
    head.append(el("span", "ops-member__name", task.text || `${t(job[2])}: ${kinds.join(", ")}`), el("span", `ops-sig__chip ops-sig__chip--${task.status}`, t(STATUS[task.status] || task.status)));
    const what = [t(job[2]), kinds.join(", "), (card.places || []).join(", ") || t("Everywhere"), (card.genres || []).join(", "), t("Up to {n}", { n: number(card.count) })].filter(Boolean).join(" · ");
    const counts = task.counts || {};
    item.append(head, el("span", "ops-sig__line", what), el("span", "ops-sig__line", [t("Started {when}", { when: when(task.at) }), t(card.job === "site" ? "{searched} searched · {kept} sites found · {verified} checked" : "{searched} searched · {kept} kept · {verified} checked", { searched: number(counts.searched), kept: number(counts.kept), verified: number(counts.verified) })].join(" · ")));
    if (task.cost) item.append(el("span", "ops-sig__line", costText(card, task.cost)));
    const status = el("p", "ops-give__status");
    status.setAttribute("aria-live", "polite");
    const buttons = el("div", "ops-sig__buttons");
    // What he saved for this task (finder.md Part 4): the Our assets list, every kind, only rows still in use.
    if (Number(counts.kept) > 0 && typeof hooks.openTaskList === "function") {
      const found = el("button", "ds-btn ds-btn--quiet", t("See what he found")); found.type = "button";
      found.addEventListener("click", () => hooks.openTaskList(task.id, t("What he found")));
      buttons.append(found);
    }
    if (["waiting", "running"].includes(task.status)) {
      const pause = el("button", "ds-btn ds-btn--quiet", t("Pause")); pause.type = "button";
      pause.addEventListener("click", () => change("pause", task, status));
      buttons.append(pause);
    }
    if (task.status === "paused") {
      const resume = el("button", "ds-btn ds-btn--quiet", t("Resume")); resume.type = "button";
      resume.addEventListener("click", () => change("resume", task, status));
      buttons.append(resume);
    }
    if (["waiting", "running", "paused"].includes(task.status)) {
      const cancel = el("button", "ds-btn ds-btn--quiet", t("Cancel the task")); cancel.type = "button";
      cancel.addEventListener("click", () => arm(`cancel-${task.id}`, cancel, "Tap again to cancel", () => change("cancel", task, status)));
      buttons.append(cancel);
    }
    if (buttons.childElementCount) item.append(buttons, status);
    return item;
  }

  function draw() {
    const last = state.lastRun, today = state.today || { searches: 0, usd: 0, caps: { brave: 0, usd: 0 } };
    byId("opsSigState").textContent = t(state.enabled ? "Switched on." : "Switched off. He doesn't run.");
    byId("opsSigState").className = `ops-sig__line ops-sig__state ${state.enabled ? "is-on" : "is-off"}`;
    const button = byId("opsSigSwitch");
    button.hidden = false; button.textContent = t(state.enabled ? "Switch off" : "Switch on");
    const run = byId("opsSigRun");
    run.hidden = !state.enabled; run.textContent = t("Run now");
    byId("opsSigLast").textContent = !last ? t("No run yet.")
      : t(last.dryRun ? "Last practice run {when}: {searches} searches, {saved} found, {verified} checked, US${usd}." : "Last run {when}: {searches} searches, {saved} saved, {verified} checked, US${usd}.", { when: when(last.at), searches: number(last.searches), saved: number(last.saved), verified: number(last.verified), usd: money(last.usd) }) + (last && STOP_WHY[last.stopped] ? " " + t(STOP_WHY[last.stopped]) : "");
    byId("opsSigToday").textContent = t("Today: {searches} of {cap} searches, US${usd} of US${capUsd}.", { searches: number(today.searches), cap: number(today.caps.brave), usd: money(today.usd), capUsd: money(today.caps.usd) });
    // The inbox's part of the last run (finder.md Part 8): its counts, why it stopped short, and the places DanzStak has
    // whose replies wait for the owner. Nothing while the inbox is switched off or hasn't run.
    const box = last?.inbox, inboxLine = byId("opsSigInbox");
    inboxLine.hidden = !box || !box.stopped || box.stopped === "CONNECTOR_OFF:inbox";
    if (!inboxLine.hidden) {
      const places = (Array.isArray(box.places) ? box.places : []).map(item => `${item.place} (${t(ANSWER_WORDS[item.answer] || "other")})`).join(", ");
      inboxLine.textContent = [
        t(last.dryRun ? "Inbox (practice): {read} replies read, {suppressed} to take off the mailing list, {flagged} for you." : "Inbox: {read} replies read, {suppressed} taken off the mailing list, {flagged} for you.", { read: number(box.read), suppressed: number(box.suppressed), flagged: number(box.flagged) }),
        STOP_WHY[box.stopped] ? t(STOP_WHY[box.stopped]) : "",
        places ? t("For you: {places}.", { places }) : ""
      ].filter(Boolean).join(" ");
    }
    // The watch's part of the last run (finder.md Part 13, points 2-4): sites read, new mentions, sites a week behind,
    // the sites that turned him away, didn't answer or moved, and the sites flagged as changed (moved, closed or a
    // different desk), which wait for the four-part test. Nothing while the watch is switched off or hasn't run.
    const watch = last?.watch, watchLine = byId("opsSigWatch");
    watchLine.hidden = !watch || !watch.stopped || watch.stopped === "CONNECTOR_OFF:watch";
    if (!watchLine.hidden) {
      watchLine.textContent = [
        t(last.dryRun ? "Site watch (practice): {read} sites read, {mentions} mentions found, nothing kept." : "Site watch: {read} sites read, {fresh} new mentions. {behind} not read for over a week.", { read: number(watch.read), mentions: number(watch.mentions), fresh: number(watch.newMentions), behind: number(watch.behind) }),
        watch.blocked || watch.down || watch.moved ? t("{blocked} turned him away, {down} didn't answer, {moved} moved.", { blocked: number(watch.blocked), down: number(watch.down), moved: number(watch.moved) }) : "",
        watch.changed ? t("{changed} changed (moved, closed or a different desk) and wait for a fresh check.", { changed: number(watch.changed) }) : "",
        STOP_WHY[watch.stopped] ? t(STOP_WHY[watch.stopped]) : ""
      ].filter(Boolean).join(" ");
    }
    // The lookalike check (finder.md Part 13 point 5): lookups, addresses found, new ones, and why it stopped short. It
    // runs once a day, so when the last run found it not due, the line shows the day's check (state.brandRun, the run
    // that really looked) and says when. Nothing while it is switched off or hasn't run.
    const dayCheck = last?.brand?.stopped === "NOT_DUE" && state.brandRun?.stopped ? state.brandRun : null;
    const brand = dayCheck || last?.brand, brandLine = byId("opsSigBrandLine");
    brandLine.hidden = !brand || !brand.stopped || brand.stopped === "NOT_DUE";
    if (!brandLine.hidden) {
      brandLine.textContent = [
        t((dayCheck ? dayCheck.dryRun : last.dryRun) ? "Lookalike check (practice): {lookups} lookups, {finds} addresses found, nothing kept." : "Lookalike check: {lookups} lookups, {finds} addresses found, {fresh} new.", { lookups: number(brand.lookups), finds: number(brand.finds), fresh: number(brand.newFinds) }),
        // Only runs that kept the counts (an older one has none, and never reads as "answered 0").
        typeof brand.answered === "number" ? t("crt.sh answered {answered} of them and listed {hosts} addresses.", { answered: number(brand.answered), hosts: number(brand.hosts) }) : "",
        BRAND_WHY[brand.stopped] ? t(BRAND_WHY[brand.stopped]) : "",
        dayCheck ? t("The day's check ran {when}.", { when: when(dayCheck.at) }) : ""
      ].filter(Boolean).join(" ");
    }
    // The lookalike finds, newest first: the address as text (never a link to it), a link to its certificate on crt.sh,
    // which kind it carries (DanzStak or one of his names, never which name), the day of its first certificate and when
    // he found it.
    const lookalikes = Array.isArray(state.lookalikes) ? state.lookalikes : [];
    byId("opsSigBrand").hidden = !lookalikes.length;
    byId("opsSigBrandList").replaceChildren(...lookalikes.map(find => {
      const item = el("li", "ops-sig__mention"), host = el("span", "ops-sig__brand-host", find.host), link = el("a", "ops-sig__mention-link", t("See the certificate"));
      link.href = `https://crt.sh/?q=${encodeURIComponent(find.host)}`; link.target = "_blank"; link.rel = "noopener noreferrer";
      const kind = t(find.kind === "danzstak" ? "DanzStak" : "One of your names");
      const line = find.seenAt ? t("{kind} · first certificate {day} · found {when}", { kind, day: day(find.seenAt), when: when(find.foundAt) }) : t("{kind} · found {when}", { kind, when: when(find.foundAt) });
      item.append(host, el("span", "ops-sig__line", line), link);
      return item;
    }));
    // The night shift (SIGMUND-NIGHT-SHIFT): last night's runs, what was found, verified, held back and added. Only a
    // verified find goes into the database. A run that didn't happen, or ran with him switched off, is red at the top.
    const night = state.night && typeof state.night === "object" && Array.isArray(state.night.lines) ? state.night : null;
    byId("opsSigNight").hidden = !night;
    if (night) {
      const [stalk, check, put] = ["stalk", "verify", "insert"].map(step => night.lines.find(line => line && line.step === step) || {});
      byId("opsSigNightLine").textContent = [
        t("Night of {day}: runs {ran} of {of} · found: {found} · verified: {verified} · held back: {held} · added: {added}.", { day: day(night.night), ran: number(stalk.ran), of: number(stalk.of), found: number(check.found), verified: number(check.verified), held: number(check.held), added: number(put.added) }),
        stalk.state === "running" ? t("The night isn't over yet.") : "",
        t("Only verified finds go into the database; the rest stay candidates and are never mailed.")
      ].filter(Boolean).join(" ");
      const rows = [];
      for (const run of Array.isArray(stalk.runs) ? stalk.runs : []) {
        if (run.state === "missed" || run.state === "off") rows.push({ red: true, head: t("Run: {time}", { time: when(run.at) }), detail: t(run.state === "missed" ? "It didn't run." : "He was switched off or couldn't start.") });
        else if (run.state === "practice") rows.push({ red: false, head: t("Run: {time}", { time: when(run.at) }), detail: t("Practice run: nothing went in.") });
      }
      if (check.state === "red") rows.push({ red: true, head: t("Night shift"), detail: t("Verify and database: no run worked, so nothing was checked or added.") });
      rows.sort((a, b) => Number(b.red) - Number(a.red));
      byId("opsSigNightList").replaceChildren(...rows.map(row => {
        const item = el("li", `ops-sig__mention ops-sig__sec${row.red ? " ops-sig__sec--red" : ""}`);
        item.append(el("span", "ops-sig__sec-head", `${t(row.red ? "Red" : "To look at")} · ${row.head}`), el("span", "ops-sig__line", row.detail));
        return item;
      }));
    }
    // The morning security check (SIGMUND-SECURITY): the day's counts, whether it was saved, and the lines to look at,
    // red first. A fine line is only counted. Names are things (a role, a bucket, a setting's name, a port), never a value.
    const security = state.security && typeof state.security === "object" ? state.security : null;
    byId("opsSigSecurity").hidden = !security;
    if (security) {
      byId("opsSigSecurityLine").textContent = [
        t("{day}: {red} red, {amber} to look at, {green} fine.", { day: day(security.date), red: number(security.red), amber: number(security.amber), green: number(security.green) }),
        t(security.saved ? "Saved to his private store." : "Not saved: the save is switched off or didn't go through.")
      ].join(" ");
      const shown = (Array.isArray(security.lines) ? security.lines : []).filter(row => row && (row.state === "red" || row.state === "amber"));
      byId("opsSigSecurityList").replaceChildren(...shown.map(row => {
        const red = row.state === "red", item = el("li", `ops-sig__mention ops-sig__sec${red ? " ops-sig__sec--red" : ""}`);
        item.append(el("span", "ops-sig__sec-head", `${t(red ? "Red" : "To look at")} · ${t(SECURITY_CHECKS[row.check] || String(row.check || ""))}`));
        const detail = [
          SECURITY_NOTES[row.note] ? t(SECURITY_NOTES[row.note]) : "",
          red && typeof row.count === "number" && row.count > 0 ? t("{count} found", { count: number(row.count) }) : "",
          (Array.isArray(row.names) ? row.names : []).map(String).join(", ")
        ].filter(Boolean).join(" · ");
        if (detail) item.append(el("span", "ops-sig__line", detail));
        return item;
      }));
    }
    // The newest mentions he kept, each a link to the page on the site's own address, its own title and when.
    const mentions = Array.isArray(state.mentions) ? state.mentions : [];
    byId("opsSigMentions").hidden = !mentions.length;
    byId("opsSigMentionList").replaceChildren(...mentions.map(mention => {
      const item = el("li", "ops-sig__mention"), link = el("a", "ops-sig__mention-link", mention.title || mention.host);
      link.href = mention.page; link.target = "_blank"; link.rel = "noopener noreferrer";
      item.append(link, el("span", "ops-sig__line", `${mention.host} · ${when(mention.foundAt)}`));
      return item;
    }));
    const connectors = Array.isArray(state.connectors) ? state.connectors : [];
    byId("opsSigConnectors").hidden = !connectors.length;
    byId("opsSigConList").replaceChildren(...connectors.map(connectorRow));
    foldConnectors(connectors);
    foldLogs();
    const tasks = state.tasks || [];
    byId("opsSigTaskCount").textContent = !tasks.length ? t("No tasks yet.") : t(tasks.length === 1 ? "1 task" : "{n} tasks", { n: number(tasks.length) });
    byId("opsSigList").replaceChildren(...tasks.map(row));
  }

  async function load() {
    const count = byId("opsSigTaskCount");
    try {
      const response = await api("/ops/sigmund");
      if (!response.ok) throw new Error("sigmund");
      state = await response.json();
      draw();
    } catch { count.textContent = t("Couldn't load. Try again."); }
  }

  window.danzstakOpsSigmund = {
    t,
    logWords: (action, note) => LOG[action] ? t(LOG[action], { name: connectorName(note) }) : "",
    open(reauth, given = {}) { if (typeof reauth === "function") askReauth = reauth; if (given && typeof given === "object") hooks = given; build(); load(); }
  };
})();
