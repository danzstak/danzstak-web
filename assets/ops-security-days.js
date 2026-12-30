// Admin → Watch → Security by day (docs/tasks/102-security-by-day.md; server infrastructure/auth-api/security-days.mjs). Every saved morning
// check, a day at a time, with the owner's own note on a red or yellow line, and a PDF of the days they pick. A day keeps its colour, a day
// without a report says so, and the PDF leaves out the names of things. Loaded only when opened. Owner only, checked on the server.
(() => {
  "use strict";
  const API = "https://api.danzstak.com", byId = id => document.getElementById(id), LANGS = ["en", "it", "fr", "es"];
  // Every line in English, Italian, French and Spanish, in that order.
  const W = {
    title: ["Security by day", "Sicurezza giorno per giorno", "Sécurité jour par jour", "Seguridad día a día"],
    intro: ["Every morning check, kept as it was. Tap a day to open it.", "Ogni controllo del mattino, tenuto com'era. Tocca un giorno per aprirlo.", "Chaque contrôle du matin, gardé tel quel. Touchez un jour pour l'ouvrir.", "Cada control de la mañana, guardado como estaba. Toca un día para abrirlo."],
    show: ["Show the days", "Mostra i giorni", "Voir les jours", "Ver los días"],
    loading: ["Loading…", "Carico…", "Chargement…", "Cargando…"],
    failed: ["That didn't work. Try again.", "Non ha funzionato. Riprova.", "Ça n'a pas marché. Réessayez.", "No ha funcionado. Inténtalo de nuevo."],
    streak: ["Green mornings in a row: {n}", "Mattine verdi di fila: {n}", "Matins verts d'affilée : {n}", "Mañanas verdes seguidas: {n}"],
    streakNote: ["A morning counts only when every check is green. A missing morning starts the count again.", "Una mattina conta solo se ogni controllo è verde. Una mattina mancante fa ripartire il conto.", "Un matin ne compte que si chaque contrôle est vert. Un matin manquant remet le compte à zéro.", "Una mañana cuenta solo si todos los controles están en verde. Si falta una mañana, la cuenta vuelve a empezar."],
    empty: ["No report has been saved yet.", "Nessun rapporto salvato finora.", "Aucun rapport enregistré pour l'instant.", "Todavía no hay ningún informe guardado."],
    green: ["All green", "Tutto verde", "Tout est vert", "Todo en verde"],
    red: ["Red: {n}", "Rossi: {n}", "Rouges : {n}", "Rojos: {n}"],
    amber: ["Yellow: {n}", "Gialli: {n}", "Jaunes : {n}", "Amarillos: {n}"],
    fine: ["Green: {n}", "Verdi: {n}", "Verts : {n}", "Verdes: {n}"],
    redLine: ["Red", "Rosso", "Rouge", "Rojo"], amberLine: ["Yellow", "Giallo", "Jaune", "Amarillo"], greenLine: ["Green", "Verde", "Vert", "Verde"],
    missing: ["Missing: no report was saved", "Manca: nessun rapporto salvato", "Manquant : aucun rapport enregistré", "Falta: no se guardó ningún informe"],
    unread: ["This report couldn't be read", "Questo rapporto non si legge", "Ce rapport est illisible", "Este informe no se puede leer"],
    waiting: ["This morning's check isn't in yet", "Il controllo di stamattina non c'è ancora", "Le contrôle de ce matin n'est pas encore là", "El control de esta mañana aún no ha llegado"],
    checked: ["Checked {time}", "Controllato {time}", "Contrôlé {time}", "Comprobado {time}"],
    same: ["Nothing changed color since the check before.", "Nessun colore è cambiato dal controllo precedente.", "Aucune couleur n'a changé depuis le contrôle précédent.", "Ningún color ha cambiado desde el control anterior."],
    worse: ["Worse than the check before: {list}", "Peggio del controllo precedente: {list}", "Moins bien qu'au contrôle précédent : {list}", "Peor que en el control anterior: {list}"],
    better: ["Better than the check before: {list}", "Meglio del controllo precedente: {list}", "Mieux qu'au contrôle précédent : {list}", "Mejor que en el control anterior: {list}"],
    own: ["Your note, {time}: {text}", "La tua nota, {time}: {text}", "Votre note, {time} : {text}", "Tu nota, {time}: {text}"],
    add: ["Add a note", "Aggiungi una nota", "Ajouter une note", "Añadir una nota"], change: ["Change the note", "Cambia la nota", "Modifier la note", "Cambiar la nota"],
    label: ["Your note on “{check}”", "La tua nota su “{check}”", "Votre note sur « {check} »", "Tu nota sobre «{check}»"],
    hint: ["It goes in the PDF. The color stays.", "Finisce nel PDF. Il colore resta.", "Elle va dans le PDF. La couleur reste.", "Va en el PDF. El color se queda."],
    save: ["Save", "Salva", "Enregistrer", "Guardar"], cancel: ["Cancel", "Annulla", "Annuler", "Cancelar"],
    long: ["Keep the note under 300 characters.", "Tieni la nota sotto i 300 caratteri.", "Gardez la note sous 300 caractères.", "Que la nota no pase de 300 caracteres."],
    leave: ["Leave out email addresses, keys and IP addresses.", "Togli indirizzi email, chiavi e indirizzi IP.", "Retirez les adresses e-mail, les clés et les adresses IP.", "Quita correos, claves y direcciones IP."],
    older: ["Older days", "Giorni precedenti", "Jours plus anciens", "Días anteriores"],
    what: ["What we check", "Cosa controlliamo", "Ce que nous contrôlons", "Qué comprobamos"],
    pdfTitle: ["Download as PDF", "Scarica in PDF", "Télécharger en PDF", "Descargar en PDF"],
    from: ["From", "Dal", "Du", "Desde"], to: ["To", "Al", "Au", "Hasta"],
    pdfNote: ["Every day you pick goes in, red ones and missing ones too. Up to 62 days.", "Ogni giorno scelto entra, anche rosso o mancante. Fino a 62 giorni.", "Chaque jour choisi y figure, même rouge ou manquant. Jusqu'à 62 jours.", "Entran todos los días que elijas, también los rojos y los que faltan. Hasta 62 días."],
    range: ["Pick up to 62 days.", "Scegli fino a 62 giorni.", "Choisissez jusqu'à 62 jours.", "Elige hasta 62 días."],
    ready: ["Your PDF is ready.", "Il tuo PDF è pronto.", "Votre PDF est prêt.", "Tu PDF está listo."],
    docTitle: ["DanzStak morning security checks", "DanzStak: controlli di sicurezza del mattino", "DanzStak : contrôles de sécurité du matin", "DanzStak: controles de seguridad de la mañana"],
    docRange: ["{from} to {to}. Made {time}.", "Dal {from} al {to}. Creato {time}.", "Du {from} au {to}. Créé {time}.", "Del {from} al {to}. Creado {time}."],
    docOwn: ["This is DanzStak's own record, not an outside audit.", "Questo è un registro di DanzStak, non una verifica esterna.", "Ceci est le registre de DanzStak, pas un audit externe.", "Este es el registro de DanzStak, no una auditoría externa."],
    docHow: ["The check runs by itself every morning and only reads. A report is saved the same morning. Colors are never changed afterwards; the owner's notes are added later and carry their date.", "Il controllo parte da solo ogni mattina e legge soltanto. Il rapporto si salva la stessa mattina. I colori non cambiano mai dopo; le note del titolare si aggiungono più tardi e portano la loro data.", "Le contrôle se lance seul chaque matin et ne fait que lire. Le rapport est enregistré le matin même. Les couleurs ne changent jamais ensuite ; les notes du propriétaire sont ajoutées plus tard et portent leur date.", "El control se ejecuta solo cada mañana y únicamente lee. El informe se guarda esa misma mañana. Los colores no se cambian después; las notas del propietario se añaden más tarde y llevan su fecha."],
    docCount: ["Days: {days}. All green: {green}. With yellow and no red: {amber}. With red: {red}. No report: {none}.", "Giorni: {days}. Tutti verdi: {green}. Con giallo e senza rosso: {amber}. Con rosso: {red}. Senza rapporto: {none}.", "Jours : {days}. Tout verts : {green}. Avec du jaune, sans rouge : {amber}. Avec du rouge : {red}. Sans rapport : {none}.", "Días: {days}. Todo en verde: {green}. Con amarillo y sin rojo: {amber}. Con rojo: {red}. Sin informe: {none}."],
    docNote: ["Owner's note, {time}: {text}", "Nota del titolare, {time}: {text}", "Note du propriétaire, {time} : {text}", "Nota del propietario, {time}: {text}"],
    docFine: ["Checks that were green: {n} of {of}.", "Controlli verdi: {n} su {of}.", "Contrôles verts : {n} sur {of}.", "Controles en verde: {n} de {of}."],
    page: ["Page {n} of {of}", "Pagina {n} di {of}", "Page {n} sur {of}", "Página {n} de {of}"]
  };
  // What each check looks at, in plain words, in the same order of languages. The names come from assets/ops-sigmund.js.
  const LOOKS = {
    "iam-users": ["Looks for a new user on the hosting account.", "Cerca un nuovo utente nell'account di hosting.", "Cherche un nouvel utilisateur sur le compte d'hébergement.", "Busca un usuario nuevo en la cuenta de alojamiento."],
    "access-keys": ["Looks for a new key that opens the hosting account.", "Cerca una nuova chiave che apre l'account di hosting.", "Cherche une nouvelle clé qui ouvre le compte d'hébergement.", "Busca una clave nueva que abra la cuenta de alojamiento."],
    "iam-roles": ["Looks for new sets of permissions.", "Cerca nuovi gruppi di permessi.", "Cherche de nouveaux ensembles de droits.", "Busca nuevos conjuntos de permisos."],
    "role-policies": ["Looks for changes to what the servers may do.", "Cerca cambiamenti in ciò che i server possono fare.", "Cherche des changements dans ce que les serveurs peuvent faire.", "Busca cambios en lo que pueden hacer los servidores."],
    "root-sign-in": ["Asks the owner about every sign-in with the main account.", "Chiede al titolare di ogni accesso con l'account principale.", "Demande au propriétaire de confirmer chaque connexion au compte principal.", "Pregunta al propietario por cada acceso con la cuenta principal."],
    "sign-in-places": ["Asks the owner about a sign-in from a new place.", "Chiede al titolare di un accesso da un posto nuovo.", "Demande au propriétaire de confirmer une connexion depuis un nouvel endroit.", "Pregunta al propietario por un acceso desde un lugar nuevo."],
    cloudtrail: ["Makes sure every action on the hosting account is written down.", "Verifica che ogni azione sull'account di hosting sia registrata.", "Vérifie que chaque action sur le compte d'hébergement est notée.", "Se asegura de que se anote cada acción en la cuenta de alojamiento."],
    "block-public-access": ["Makes sure stored files can't be opened to everyone by mistake.", "Verifica che i file salvati non si possano aprire a tutti per errore.", "Vérifie que les fichiers ne peuvent pas être ouverts à tous par erreur.", "Se asegura de que los archivos no se puedan abrir a todos por error."],
    "public-buckets": ["Looks for file stores that anyone could open.", "Cerca archivi di file che chiunque potrebbe aprire.", "Cherche des espaces de fichiers que n'importe qui pourrait ouvrir.", "Busca almacenes de archivos que cualquiera podría abrir."],
    secrets: ["Asks the owner about every key added or changed. It never reads a key.", "Chiede al titolare di ogni chiave aggiunta o cambiata. Non legge mai una chiave.", "Demande au propriétaire de confirmer chaque clé ajoutée ou modifiée. Ne lit jamais une clé.", "Pregunta al propietario por cada clave añadida o cambiada. Nunca lee una clave."],
    refusals: ["Compares how many requests were turned away with a normal day.", "Confronta quante richieste sono state respinte con un giorno normale.", "Compare le nombre de demandes refusées à un jour normal.", "Compara cuántas peticiones se rechazaron con un día normal."],
    "owner-group": ["Makes sure the list of owners is the same.", "Verifica che l'elenco dei titolari sia lo stesso.", "Vérifie que la liste des propriétaires est la même.", "Se asegura de que la lista de propietarios sea la misma."],
    "admin-log": ["Looks for Admin actions that weren't the owner's.", "Cerca azioni in Admin che non sono del titolare.", "Cherche des actions dans Admin qui ne viennent pas du propriétaire.", "Busca acciones en Admin que no sean del propietario."],
    lockdown: ["Reminds the owner while the site is locked.", "Lo ricorda al titolare finché il sito è bloccato.", "Le rappelle au propriétaire tant que le site est verrouillé.", "Se lo recuerda al propietario mientras el sitio está bloqueado."],
    mx: ["Makes sure DanzStak's mail goes to its own mailbox.", "Verifica che la posta di DanzStak arrivi alla sua casella.", "Vérifie que le courrier de DanzStak arrive dans sa boîte.", "Se asegura de que el correo de DanzStak llegue a su buzón."],
    spf: ["Makes sure the list of who may send mail as DanzStak is the same.", "Verifica che l'elenco di chi può spedire come DanzStak sia lo stesso.", "Vérifie que la liste de ceux qui peuvent écrire au nom de DanzStak est la même.", "Se asegura de que la lista de quién puede enviar como DanzStak sea la misma."],
    dmarc: ["Makes sure the rule against fake DanzStak mail is the same.", "Verifica che la regola contro la posta falsa a nome DanzStak sia la stessa.", "Vérifie que la règle contre les faux e-mails DanzStak est la même.", "Se asegura de que la regla contra correos falsos de DanzStak sea la misma."],
    dkim: ["Makes sure the signature on DanzStak's mail is the same.", "Verifica che la firma sulla posta di DanzStak sia la stessa.", "Vérifie que la signature du courrier de DanzStak est la même.", "Se asegura de que la firma del correo de DanzStak sea la misma."],
    "ses-domains": ["Looks for a new domain that can send DanzStak's mail.", "Cerca un nuovo dominio che può spedire la posta di DanzStak.", "Cherche un nouveau domaine pouvant envoyer le courrier de DanzStak.", "Busca un dominio nuevo que pueda enviar el correo de DanzStak."],
    "ses-addresses": ["Looks for a new address that can send DanzStak's mail.", "Cerca un nuovo indirizzo che può spedire la posta di DanzStak.", "Cherche une nouvelle adresse pouvant envoyer le courrier de DanzStak.", "Busca una dirección nueva que pueda enviar el correo de DanzStak."],
    "ses-dkim": ["Makes sure sent mail is signed.", "Verifica che la posta inviata sia firmata.", "Vérifie que le courrier envoyé est signé.", "Se asegura de que el correo enviado vaya firmado."],
    mode: ["Makes sure payments are in the mode the owner chose.", "Verifica che i pagamenti siano nella modalità scelta dal titolare.", "Vérifie que les paiements sont dans le mode choisi par le propriétaire.", "Se asegura de que los pagos estén en el modo que eligió el propietario."],
    webhooks: ["Makes sure payment news goes only where it should.", "Verifica che gli avvisi di pagamento vadano solo dove devono.", "Vérifie que les avis de paiement n'arrivent qu'au bon endroit.", "Se asegura de que los avisos de pago lleguen solo a donde deben."],
    "security-groups": ["Looks for doors open to the whole internet.", "Cerca porte aperte a tutto internet.", "Cherche des portes ouvertes à tout internet.", "Busca puertas abiertas a todo internet."],
    "own-hosts": ["Knocks on DanzStak's own addresses to see that only the web doors answer.", "Bussa agli indirizzi di DanzStak: devono rispondere solo le porte del web.", "Frappe aux adresses de DanzStak : seules les portes du web doivent répondre.", "Llama a las direcciones de DanzStak: solo deben responder las puertas de la web."],
    "lambda-settings": ["Looks for keys left in the servers' settings.", "Cerca chiavi rimaste nelle impostazioni dei server.", "Cherche des clés oubliées dans les réglages des serveurs.", "Busca claves olvidadas en los ajustes de los servidores."],
    logs: ["Looks for keys that slipped into the logs.", "Cerca chiavi finite nei registri.", "Cherche des clés tombées dans les journaux.", "Busca claves que se hayan colado en los registros."],
    served: ["Looks for keys in what the website sends out.", "Cerca chiavi in ciò che il sito invia.", "Cherche des clés dans ce que le site envoie.", "Busca claves en lo que envía el sitio web."],
    cookies: ["Makes sure sign-in cookies are protected.", "Verifica che i cookie di accesso siano protetti.", "Vérifie que les cookies de connexion sont protégés.", "Se asegura de que las cookies de acceso estén protegidas."],
    "repo-alerts": ["Looks for alerts about keys in the code.", "Cerca avvisi di chiavi nel codice.", "Cherche des alertes sur des clés dans le code.", "Busca avisos de claves en el código."],
    "secret-scanning": ["Makes sure the code store keeps looking for keys and blocks them.", "Verifica che l'archivio del codice cerchi le chiavi e le blocchi.", "Vérifie que le dépôt de code cherche les clés et les bloque.", "Se asegura de que el almacén de código busque claves y las bloquee."],
    collaborators: ["Looks for new people who can change the code.", "Cerca nuove persone che possono cambiare il codice.", "Cherche de nouvelles personnes pouvant modifier le code.", "Busca personas nuevas que puedan cambiar el código."],
    "deploy-keys": ["Looks for new keys that open the code store.", "Cerca nuove chiavi che aprono l'archivio del codice.", "Cherche de nouvelles clés qui ouvrent le dépôt de code.", "Busca claves nuevas que abran el almacén de código."],
    committers: ["Asks the owner about anyone new who changed the code.", "Chiede al titolare di chiunque di nuovo abbia cambiato il codice.", "Demande au propriétaire de confirmer toute nouvelle personne ayant modifié le code.", "Pregunta al propietario por cualquier persona nueva que haya cambiado el código."],
    backup: ["Makes sure last night's backup worked.", "Verifica che il backup di stanotte sia riuscito.", "Vérifie que la sauvegarde de la nuit a marché.", "Se asegura de que la copia de seguridad de anoche funcionara."],
    copy: ["Makes sure the backup was copied to a second place.", "Verifica che il backup sia stato copiato in un secondo posto.", "Vérifie que la sauvegarde a été copiée à un second endroit.", "Se asegura de que la copia se guardara también en otro lugar."]
  };
  // A line's reason. These are written for a reader who isn't the owner too, because they go in the PDF.
  const NOTES = {
    CONNECTOR_OFF: ["Switched off, so not checked.", "Spento, quindi non controllato.", "Éteint, donc pas contrôlé.", "Apagado, así que no se comprobó."],
    NO_KEY: ["No key in place yet, so not checked.", "Manca ancora la chiave, quindi non controllato.", "Pas encore de clé, donc pas contrôlé.", "Aún falta la clave, así que no se comprobó."],
    NO_ROLE: ["No access that morning, so not checked.", "Nessun accesso quella mattina, quindi non controllato.", "Pas d'accès ce matin-là, donc pas contrôlé.", "Sin acceso esa mañana, así que no se comprobó."],
    UNREAD: ["Couldn't be read that morning.", "Quella mattina non si leggeva.", "Illisible ce matin-là.", "No se pudo leer esa mañana."],
    LEARNED: ["First look: learning what is normal.", "Primo sguardo: impara cos'è normale.", "Premier regard : apprend ce qui est normal.", "Primera vez: aprende qué es normal."],
    CHANGED: ["Changed since the check before.", "Cambiato dal controllo precedente.", "Modifié depuis le contrôle précédent.", "Cambió desde el control anterior."],
    NOT_ZOHO: ["Mail wasn't all going to the right mailbox.", "Non tutta la posta andava alla casella giusta.", "Tout le courrier n'allait pas dans la bonne boîte.", "No todo el correo iba al buzón correcto."],
    LOCKED: ["The site was locked.", "Il sito era bloccato.", "Le site était verrouillé.", "El sitio estaba bloqueado."],
    MANY: ["More than one found.", "Ne ha trovato più di uno.", "Plus d'un trouvé.", "Se encontró más de uno."],
    MISSING: ["Missing.", "Manca.", "Manquant.", "Falta."],
    LIVE_EARLY: ["Live before the planned day.", "Attivo prima del giorno previsto.", "En service avant le jour prévu.", "En marcha antes del día previsto."],
    STILL_TEST: ["Still in test mode.", "Ancora in modalità di prova.", "Toujours en mode test.", "Todavía en modo de prueba."],
    TEST_KEY: ["The check had a test key, so real payments weren't checked.", "Il controllo aveva una chiave di prova: i pagamenti veri non sono stati controllati.", "Le contrôle avait une clé de test : les vrais paiements n'ont pas été contrôlés.", "El control tenía una clave de prueba: los pagos reales no se comprobaron."],
    HIGH: ["Higher than usual.", "Più del solito.", "Plus élevé que d'habitude.", "Más de lo habitual."],
    FAILED: ["One failed.", "Uno è fallito.", "Un échec.", "Uno falló."],
    NONE: ["None ran.", "Nessuno eseguito.", "Aucun n'a tourné.", "No se hizo ninguno."],
    NONE_SET: ["No cookie seen, so not checked.", "Nessun cookie visto, quindi non controllato.", "Aucun cookie vu, donc pas contrôlé.", "No se vio ninguna cookie, así que no se comprobó."],
    ASK: ["Waiting for the owner to say whether it was them.", "In attesa che il titolare dica se era lui.", "En attente : le propriétaire doit dire si c'était lui.", "A la espera de que el propietario diga si fue él."],
    NOT_YOU: ["The owner said it wasn't them.", "Il titolare ha detto che non era lui.", "Le propriétaire a dit que ce n'était pas lui.", "El propietario dijo que no fue él."],
    YOU: ["The owner said it was them.", "Il titolare ha detto che era lui.", "Le propriétaire a dit que c'était lui.", "El propietario dijo que fue él."],
    NEW_OWN_ROLE: ["A new one of DanzStak's own.", "Uno nuovo, di DanzStak.", "Un nouveau, de DanzStak.", "Uno nuevo, de DanzStak."],
    NO_TRAIL: ["Nothing was being written down.", "Non si registrava nulla.", "Rien n'était noté.", "No se estaba anotando nada."],
    CHECKING: ["Still being set up.", "Ancora in preparazione.", "Encore en préparation.", "Todavía en preparación."]
  };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    return [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2)).find(code => LANGS.includes(code)) || "en";
  }
  const lang = language(), at = LANGS.indexOf(lang), fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const t = (key, values = {}) => fill(W[key][at], values);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (label, run, main = false) => { const node = el("button", main ? "ds-btn ds-btn--go" : "ds-btn ds-btn--quiet", label); node.type = "button"; node.addEventListener("click", run); return node; };
  const day = date => new Intl.DateTimeFormat(lang, { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
  const when = iso => new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso));
  const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
  let nameOf = check => check; const name = check => nameOf(check);
  const reason = line => line.state === "green" ? "" : (NOTES[line.note] || (line.check === "refusals" ? NOTES.HIGH : null))?.[at] || "";
  const stateWord = line => t({ red: "redLine", amber: "amberLine", green: "greenLine" }[line.state]);
  const headOf = item => item.missing ? t("missing") : item.unread ? t("unread") : item.waiting ? t("waiting") : item.red || item.amber ? [item.red ? t("red", { n: item.red }) : "", item.amber ? t("amber", { n: item.amber }) : ""].filter(Boolean).join(" · ") : t("green");
  const colour = item => item.lines ? (item.red ? "red" : item.amber ? "amber" : "green") : "none";
  const changed = item => item.changes.worse.length || item.changes.better.length ? ["worse", "better"].filter(key => item.changes[key].length).map(key => t(key, { list: item.changes[key].map(name).join(", ") })) : [t("same")];
  async function call(query, body) {
    const response = await fetch(`${API}/ops/sigmund${query}`, { credentials: "include", cache: "no-store", ...(body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error("days"), { words: data.error });
    return data;
  }
  const rid = () => `note-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const known = { "Keep the note under 300 characters.": "long", "Leave out email addresses, keys and IP addresses.": "leave", "Pick up to 62 days.": "range" };
  const sorry = error => t(known[error?.words] || "failed");

  let built = false, state = null;

  function lineRow(item, line) {
    const row = el("li", `ops-sig__mention ops-sig__sec${line.state === "red" ? " ops-sig__sec--red" : ""}`), status = el("p", "ops-codes__status"), own = el("div");
    status.setAttribute("role", "status");
    row.append(el("span", "ops-sig__sec-head", `${stateWord(line)} · ${name(line.check)}`));
    const text = [reason(line), (line.names || []).join(", ")].filter(Boolean).join(" · ");
    if (text) row.append(el("span", "ops-sig__line", text));
    const show = () => {
      const open = button(t(line.own ? "change" : "add"), edit);
      open.setAttribute("aria-label", `${t(line.own ? "change" : "add")}: ${name(line.check)}, ${day(item.date)}`);
      own.replaceChildren(...(line.own ? [el("span", "ops-sig__line", t("own", { time: when(line.own.at), text: line.own.text }))] : []), open);
      return open;
    };
    function edit() {
      const label = el("label", "ops-give__field"), box = el("textarea", "ops-secdays__note"), keep = button(t("save"), async () => {
        keep.disabled = true; status.textContent = "";
        try { const saved = await call("", { action: "security-note", date: item.date, check: line.check, note: box.value, requestId: rid() }); if (saved.own) line.own = saved.own; else delete line.own; show().focus(); }
        catch (error) { status.textContent = sorry(error); keep.disabled = false; }
      }, true);
      box.maxLength = 300; box.rows = 3; box.value = line.own?.text || "";
      label.append(el("span", "ops-give__label", t("label", { check: name(line.check) })), box);
      own.replaceChildren(label, el("p", "ops-product__note", t("hint")), keep, button(t("cancel"), () => { status.textContent = ""; show().focus(); }));
      box.focus();
    }
    if (line.state !== "green") { show(); row.append(own, status); }
    return row;
  }
  function dayRow(item) {
    const head = el("span", "ops-secdays__head"), dot = el("span", `ops-secdays__dot ops-secdays__dot--${colour(item)}`), words = el("span", "ops-secdays__words");
    dot.setAttribute("aria-hidden", "true");
    words.append(el("strong", "", day(item.date)), el("span", "", headOf(item))); head.append(dot, words);
    if (!item.lines) { const row = el("div", "ops-secdays__day ops-secdays__day--none"); row.append(head); return row; }
    const box = el("details", "ops-secdays__day"), summary = el("summary"); summary.append(head); box.append(summary);
    box.addEventListener("toggle", () => {
      if (!box.open || box.children.length > 1) return;
      const list = el("ul", "ops-sig__mentionlist"), rank = { red: 0, amber: 1, green: 2 };
      list.append(...[...item.lines].sort((a, b) => rank[a.state] - rank[b.state]).map(line => lineRow(item, line)));
      box.append(el("p", "ops-sig__line", `${t("checked", { time: when(item.at) })} · ${headOf(item)}${item.red || item.amber ? ` · ${t("fine", { n: item.green })}` : ""}`), ...changed(item).map(text => el("p", "ops-sig__line", text)), list);
    });
    return box;
  }
  function draw() {
    const list = byId("opsSecDaysList"), older = byId("opsSecDaysOlder");
    byId("opsSecDaysStreak").textContent = state.first ? t("streak", { n: state.streak }) : t("empty");
    byId("opsSecDaysStreakNote").hidden = byId("opsSecDaysPdf").hidden = !state.first;
    list.replaceChildren(...state.days.map(dayRow));
    older.hidden = !state.first || state.from <= state.first;
    if (!state.first) return;
    const from = byId("opsSecDaysFrom"), to = byId("opsSecDaysTo");
    for (const box of [from, to]) { box.min = state.first; box.max = state.today; }
    if (!to.value) { to.value = state.days.find(item => item.lines)?.date || state.today; const start = addDays(to.value, -13); from.value = start < state.first ? state.first : start; }
  }
  async function load(more) {
    const status = byId("opsSecDaysStatus"), old = state;
    status.textContent = t("loading");
    try {
      const got = await call(more ? `?view=security-days&from=${addDays(old.from, -30)}&to=${addDays(old.from, -1)}` : "?view=security-days");
      state = more ? { ...old, from: got.from, days: [...old.days, ...got.days] } : got;
      status.textContent = ""; draw(); byId("opsSecDaysShow").hidden = true; byId("opsSecDaysBody").hidden = false;
    } catch (error) { status.textContent = sorry(error); }
  }

  // --- The PDF: plain text pages made here in the browser, US Letter, in the PDF's own Helvetica ------------------------------------------
  const WIDTHS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
  const EXTRA = { "€": 0x80, "…": 0x85, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "–": 0x96, "—": 0x97 };
  const plain = text => [...String(text).normalize("NFC").replace(/[\u2000-\u200a\u202f\u00a0]/g, " ")].map(char => (char.charCodeAt(0) >= 32 && char.length === 1 && (char.charCodeAt(0) < 127 || (char.charCodeAt(0) > 160 && char.charCodeAt(0) < 256) || EXTRA[char]) ? char : "?")).join("");
  const widthOf = (text, size, bold) => [...text].reduce((sum, char) => sum + (WIDTHS[(char.normalize("NFD").charCodeAt(0)) - 32] || 600), 0) * size / 1000 * (bold ? 1.08 : 1);
  function wrap(text, size, bold, room) {
    const out = []; let line = "";
    for (let word of plain(text).split(" ")) {
      while (widthOf(word, size, bold) > room) { let n = word.length; while (widthOf(word.slice(0, n), size, bold) > room) n -= 1; if (line) { out.push(line); line = ""; } out.push(word.slice(0, n)); word = word.slice(n); }
      const next = line ? `${line} ${word}` : word;
      if (widthOf(next, size, bold) > room) { out.push(line); line = word; } else line = next;
    }
    return [...out, line];
  }
  const INK = { ink: "0.09 0.09 0.10", soft: "0.36 0.38 0.42", red: "0.75 0.10 0.10", amber: "0.72 0.48 0.00", green: "0.10 0.50 0.25", none: "0.55 0.56 0.60" };
  function pdf({ days, from, to, logo }) {
    const W0 = 612, H0 = 792, M = 54, pages = []; let ops = [], y = 0;
    const next = () => { ops = []; pages.push(ops); y = H0 - M; }, literal = text => `(${text.replace(/[\\()]/g, char => `\\${char}`)})`;
    const say = (text, { size = 10, bold = false, ink = "ink", left = 0, after = 3, keep = 0 } = {}) => {
      const lines = wrap(text, size, bold, W0 - 2 * M - left), step = size * 1.35;
      if (y - Math.min(lines.length, 3) * step - keep < M + 14) next();
      for (const line of lines) { if (y - step < M + 14) next(); y -= step; ops.push(`BT /${bold ? "F2" : "F1"} ${size} Tf ${INK[ink]} rg ${(M + left).toFixed(1)} ${y.toFixed(1)} Td ${literal(line)} Tj ET`); }
      y -= after;
    };
    next();
    if (logo) { const h = 44, w = h * logo.width / logo.height; y -= h; ops.push(`q ${w.toFixed(1)} 0 0 ${h} ${M} ${y.toFixed(1)} cm /Im0 Do Q`); y -= 10; }
    say(t("docTitle"), { size: 19, bold: true, after: 6 });
    say(t("docRange", { from: day(from), to: day(to), time: when(new Date().toISOString()) }), { ink: "soft" });
    say(t("docOwn"), { bold: true }); say(t("docHow"), { after: 8 });
    const count = kind => days.filter(item => colour(item) === kind).length;
    say(t("docCount", { days: days.length, green: count("green"), amber: count("amber"), red: count("red"), none: count("none") }), { size: 11, bold: true, after: 12 });
    for (const item of days) {
      const kind = colour(item);
      say(`${day(item.date)}: ${headOf(item)}`, { size: 12, bold: true, ink: kind === "none" ? "soft" : kind, after: 2, keep: 40 });
      if (item.lines) {
        say(`${t("checked", { time: when(item.at) })} · ${changed(item).join(" · ")}`, { size: 9, ink: "soft" });
        for (const line of item.lines.filter(one => one.state !== "green")) {
          say(`${stateWord(line)}: ${name(line.check)}${reason(line) ? `. ${reason(line)}` : ""}`, { left: 12, ink: line.state });
          if (line.own) say(t("docNote", { time: when(line.own.at), text: line.own.text }), { left: 24, size: 9.5 });
        }
        say(t("docFine", { n: item.green, of: item.lines.length }), { left: 12, size: 9, ink: "soft" });
      }
      y -= 9;
    }
    say(t("what"), { size: 15, bold: true, after: 5, keep: 60 });
    const seen = new Set(days.flatMap(item => (item.lines || []).map(line => line.check)));
    for (const [check, words] of Object.entries(LOOKS)) if (seen.has(check)) say(`${name(check)}: ${words[at]}`, { size: 9.5 });
    pages.forEach((page, index) => page.push(`BT /F1 8 Tf ${INK.soft} rg ${M} 32 Td ${literal(plain(`${t("docOwn")} ${t("page", { n: index + 1, of: pages.length })}`))} Tj ET`));

    const latin = text => Uint8Array.from([...text], char => EXTRA[char] || char.charCodeAt(0)), parts = [], offsets = []; let length = 0;
    const push = chunk => { const bytes = typeof chunk === "string" ? latin(chunk) : chunk; parts.push(bytes); length += bytes.length; };
    const obj = (n, head, stream) => { offsets[n] = length; push(`${n} 0 obj\n${head}\n`); if (stream) { push("stream\n"); push(stream); push("\nendstream\n"); } push("endobj\n"); };
    const firstPage = 6, total = firstPage + pages.length * 2;
    push("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, `<< /Type /Pages /Kids [${pages.map((_, index) => `${firstPage + index * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`);
    obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    if (logo) obj(5, `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.bytes.length} >>`, logo.bytes);
    else obj(5, "<< >>");
    pages.forEach((page, index) => {
      const stream = latin(page.join("\n")), n = firstPage + index * 2;
      obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W0} ${H0}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${logo ? " /XObject << /Im0 5 0 R >>" : ""} >> /Contents ${n + 1} 0 R >>`);
      obj(n + 1, `<< /Length ${stream.length} >>`, stream);
    });
    const xref = length;
    push(`xref\n0 ${total}\n0000000000 65535 f \n${offsets.slice(1).map(place => `${String(place).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }
  // DanzStak's logo as a JPEG on white. Without it the PDF still comes.
  async function logoPicture() {
    try {
      const image = new Image(); image.src = "assets/danzstak-logo-640.webp"; await image.decode();
      const canvas = el("canvas"), ink = canvas.getContext("2d"); canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
      ink.fillStyle = "#fff"; ink.fillRect(0, 0, canvas.width, canvas.height); ink.drawImage(image, 0, 0);
      const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", 0.92));
      return { width: canvas.width, height: canvas.height, bytes: new Uint8Array(await blob.arrayBuffer()) };
    } catch { return null; }
  }
  async function download() {
    const from = byId("opsSecDaysFrom").value, to = byId("opsSecDaysTo").value, status = byId("opsSecDaysPdfStatus"), go = byId("opsSecDaysPdfGo");
    if (!from || !to || from > to || addDays(from, 62) <= to) { status.textContent = t("range"); return; }
    go.disabled = true; status.textContent = t("loading");
    try {
      const [got, logo] = await Promise.all([call(`?view=security-days&from=${from}&to=${to}`), logoPicture()]);
      if (!got.days.length) { status.textContent = t("empty"); return; }
      const link = el("a"); link.href = URL.createObjectURL(pdf({ days: [...got.days].reverse(), from: got.from, to: got.to, logo })); link.download = `danzstak-security-${got.from}-${got.to}.pdf`;
      document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      status.textContent = t("ready");
    } catch (error) { status.textContent = sorry(error); } finally { go.disabled = false; }
  }

  function build() {
    if (built) return; built = true;
    const box = byId("opsSecDays"), id = (node, value) => { node.id = value; return node; }, body = id(el("div"), "opsSecDaysBody"), status = id(el("p", "ops-give__status"), "opsSecDaysStatus");
    status.setAttribute("aria-live", "polite"); body.hidden = true;
    const what = el("details", "ops-secdays__what"), list = el("ul", "ops-sig__mentionlist");
    list.append(...Object.entries(LOOKS).map(([check, words]) => { const row = el("li", "ops-sig__mention"); row.append(el("span", "ops-sig__sec-head", name(check)), el("span", "ops-sig__line", words[at])); return row; }));
    what.append(el("summary", "", t("what")), list);
    const pdfBox = id(el("div", "ops-secdays__pdf"), "opsSecDaysPdf"), dates = el("div", "ops-secdays__dates");
    for (const [key, name0] of [["from", "opsSecDaysFrom"], ["to", "opsSecDaysTo"]]) { const label = el("label", "ops-give__field"), input = id(el("input"), name0); input.type = "date"; label.append(el("span", "ops-give__label", t(key)), input); dates.append(label); }
    const pdfStatus = id(el("p", "ops-give__status"), "opsSecDaysPdfStatus"); pdfStatus.setAttribute("aria-live", "polite");
    pdfBox.append(el("h3", "ops-sig__out-head", t("pdfTitle")), dates, el("p", "ops-product__note", t("pdfNote")), id(button(t("pdfTitle"), download, true), "opsSecDaysPdfGo"), pdfStatus);
    body.append(id(el("p", "ops-secdays__streak"), "opsSecDaysStreak"), id(el("p", "ops-product__note", t("streakNote")), "opsSecDaysStreakNote"), id(el("div"), "opsSecDaysList"), id(button(t("older"), () => load(true)), "opsSecDaysOlder"), what, pdfBox);
    byId("opsSecDaysTitle").textContent = t("title");
    box.append(el("p", "ops-sig__line", t("intro")), id(button(t("show"), () => load(false)), "opsSecDaysShow"), status, body);
  }
  // assets/ops-sigmund.js shows it with the security check, so only an owner whose page has a check sees it.
  window.danzstakSecurityDays = { show(on, names) { const box = byId("opsSecDays"); if (!box) return; if (names) nameOf = names; if (on) build(); box.hidden = !on; } };
})();
