"use strict";
// Ask Sigmund (spec 51 part 1, owner 2026-12-03: "to the right of the search have a ask sigmund music related").
// Sigmund's face right of the search in the top bar (owner 2026-12-07: "it could just be sigmunds face and opens to a
// text box saying ask sigmund") opens a panel: beside the page on a computer, the whole screen on a phone. One question at a time to
// POST /sigmund/chat; the answer comes with its sources as links. Esc, the ✕, device Back or a swipe down closes it.
// A visitor who isn't signed in gets "Sign up free to ask Sigmund". The conversation lives only in this tab.
// SIGMUND-DOCS part 1 (owner 18 and 21 Dec): with the server's `files` in his state (his docs connector on), a 44px
// paperclip beside the box attaches up to 3 files (PDF, text, CSV, photos; 4.5 MB and 10 pages each) to one question.
// They go straight to the member's own private folder with a signed upload; the question carries only their keys.
(() => {
  if (window.danzstakSigmund) return;
  const API = "https://api.danzstak.com";
  const EN = {
    driveWhich: "What should I build?", driveOn: "On it. Watch the page.", driveHint: "Type “you drive” and I build it: your profile, EPK, shop or newsletter.", driveNames: {"profile": "Profile", "epk": "EPK", "shop": "Shop", "newsletter": "Newsletter"},
    formAsk: "Write the text for this box on a form I'm filling in, from what you know about my act: \"{q}\" Give me only the text to paste. Need something from me? Ask first.", copy: "Copy", copied: "Copied", ask: "Ask Sigmund", title: "Sigmund", role: "Your guide to doing it indie", close: "Close", send: "Send",
     note: "Sigmund can be wrong. Check prices, dates and deals.", thinking: "Sigmund is thinking…", sources: "Sources", onDanzStak: "On DanzStak", sure: { likely: "Likely, from what I know. Not checked against a source.", guess: "A guess. Check it before you rely on it." },
    kinds: { club: "Club", promoter: "Promoter", "record shop": "Record shop", radio: "Radio", press: "Press", epk: "EPK", shop: "For sale", show: "Show", story: "The Signal", call: "Open call", post: "Post", new: "New", office: "Admin", numbers: "My Numbers" },
    left: n => (n === 1 ? "1 question left today" : `${n} questions left today`), leftMonth: n => (n === 1 ? "1 question left this month" : `${n} questions left this month`), leftAll: n => (n === 1 ? "1 question left" : `${n} questions left`),
    soon: "Sigmund is coming soon.", down: "Sigmund isn't available right now. Try again later.", offline: "No connection. Try again when you're online.",
    teaser: "Sigmund is an artist through and through: music, art, crafts, books, film and live shows of every sort.", signup: "Sign up free to ask Sigmund",
    memory: "What Sigmund remembers", memoryIntro: "Your chats with Sigmund and these notes are kept for you only, on any device.", memoryEmpty: "Nothing yet. Tell Sigmund about your music and he keeps the main points here.", forgetNote: "Forget this", fixCost: "Uses 1 AI redesign.", fixPaid: "I make the fixes for members with a paid AI EPK. Each one uses 1 of its AI redesigns.", fixSee: "See the AI EPK", profilePaid: "I fix profiles for members with the AI profile. Each time uses 1 of its 3 drafts every 24 hours.", profileSee: "See the AI profile", profileOn: "Opening your profile. Watch me fix it.", checkOn: "Let me look through your profile and your posts.", facebookOn: "Let's look at your social pages.", gigOn: "Let's post your gig.", flyerOn: "Three flyers coming up. Pick the one you like.", packOn: "Your show pack: the contract, the show-day sheet, the flyer and the posts.", helperOpen: "Open my browser helper", nameSearch: "Copy the name and open the USPTO search", nameSheet: "Open the trademark sheet", helperPosts: "Tap the button and I open beside this page. I can plan your page's posts there and tidy your Page. For a form, paste its link here and ask me to fill it in.", helperForm: "Tap the button and I open beside this page. When you say start, I go to that form and fill it in from your EPK. You check it and press Submit.", helperJob: "I can do that in your browser: I open the right page and do the work beside this chat. You check it before anything is saved, posted or sent.", helperDo: "Do it for me", helperNone: "I can't open my browser helper from here. If you have it, tap the puzzle piece at the top of Chrome, then tap my face. If not, add me to Chrome.", firstStart: "Start my EPK", firstOpen: "Open my EPK", chromeAdd: "Add to Chrome", helperElse: "My browser helper works in Chrome on a computer. Ask me there and I'll open it.", helperFailed: "It didn't open. Reload this page and try again.", fixNow: "Make these fixes", fixWhich: "Which one should I fix?", fixOn: "{name}: opening it. Watch me fix it.", roastWhich: "Which one should I roast?", roastNone: "You haven't saved an EPK yet. Make one, then ask me again.", roastMake: "Make my EPK", roastOut: "Published", roastDraft: "Not published yet", roastMine: "Roast my EPK", saveFirst: "Save it first", savedNow: "Saved. The notebook button up top opens it.", saveEmpty: "There's nothing to save yet.", saveFull: "You have 20 saved chats, the most there is room for. Delete one in the notebook, then ask me again.", savedChats: "Saved chats", savedDelete: "Delete this chat", savedAgain: "Tap again to delete it", clearAsk: "This erases every message in this chat, on all your devices. What I remember about you stays.", clearNow: "Clear the chat", runTap: "Tap the clubs you want.", runWrite: "Write these", runPlan: "Plan my run", runCost: "Uses one question. You read every email before it goes out.", runChecked: "checked", runNone: "No booking email yet", cleared: "Chat cleared.", forgetAll: "Forget my chats and notes", forgetAgain: "Tap again to forget everything", forgotten: "Sigmund has forgotten your chats and notes.", backToChat: "Back to the chat",
    attach: "Attach a file", remove: "Remove", sending: "Sending your files…", fileType: "Sigmund reads PDF, text, CSV and photos (JPEG, PNG, WebP).", fileAudio: "Sigmund doesn't take music or video files.", fileBig: "That file is too big. Up to 4.5 MB and 10 pages each.", fileMany: "Up to 3 files a question.", fileFailed: "That file didn't send. Try again."
  };
  const WORDS = {
    it: {
      driveWhich: "Cosa costruisco?", driveOn: "Ci penso io. Guarda la pagina.", driveHint: "Scrivi “guida tu” e lo costruisco io: profilo, EPK, negozio o newsletter.", driveNames: {"profile": "Profilo", "epk": "EPK", "shop": "Negozio", "newsletter": "Newsletter"},
      formAsk: "Scrivi il messaggio per questa casella di un modulo, con quello che sai del mio progetto: \"{q}\" Dammi solo il testo da incollare. Ti serve qualcosa da me? Chiedi prima.", copy: "Copia", copied: "Copiato", ask: "Chiedi a Sigmund", title: "Sigmund", role: "La tua guida per fare da indipendente", close: "Chiudi", send: "Invia",
       note: "Sigmund può sbagliare. Controlla prezzi, date e accordi.", thinking: "Sigmund sta pensando…", sources: "Fonti", onDanzStak: "Su DanzStak", sure: { likely: "Probabile, da ciò che so. Non verificato con una fonte.", guess: "È un'ipotesi. Controllala prima di fidarti." },
      kinds: { club: "Locale", promoter: "Promoter", "record shop": "Negozio di dischi", radio: "Radio", press: "Stampa", epk: "EPK", shop: "In vendita", show: "Concerto", story: "The Signal", call: "Bando", post: "Post", new: "Novità", office: "Admin", numbers: "I miei numeri" },
      left: n => (n === 1 ? "1 domanda rimasta oggi" : `${n} domande rimaste oggi`), leftMonth: n => (n === 1 ? "1 domanda rimasta questo mese" : `${n} domande rimaste questo mese`), leftAll: n => (n === 1 ? "1 domanda rimasta" : `${n} domande rimaste`),
      soon: "Sigmund arriva presto.", down: "Sigmund non è disponibile ora. Riprova più tardi.", offline: "Nessuna connessione. Riprova quando sei online.",
      teaser: "Sigmund è un artista fino al midollo: musica, arte, artigianato, libri, film e spettacoli dal vivo di ogni tipo.", signup: "Iscriviti gratis per chiedere a Sigmund",
      memory: "Cosa ricorda Sigmund", memoryIntro: "Le tue chat con Sigmund e queste note sono conservate solo per te, su ogni dispositivo.", memoryEmpty: "Ancora niente. Racconta a Sigmund della tua musica e lui terrà qui i punti principali.", forgetNote: "Dimentica questa", fixCost: "Usa 1 restyling IA.", fixPaid: "Faccio le correzioni per chi ha un EPK IA pagato. Ognuna usa 1 dei suoi restyling IA.", fixSee: "Vedi l'EPK IA", profilePaid: "Sistemo i profili di chi ha il profilo IA. Ogni volta usa 1 delle sue 3 bozze ogni 24 ore.", profileSee: "Vedi il profilo IA", profileOn: "Apro il tuo profilo. Guardami mentre lo sistemo.", checkOn: "Do un'occhiata al tuo profilo e ai tuoi post.", facebookOn: "Guardiamo le tue pagine social.", gigOn: "Pubblichiamo il tuo concerto.", flyerOn: "Arrivano tre volantini. Scegli quello che ti piace.", packOn: "Ecco il pacchetto concerto: contratto, foglio della serata, volantino e post.", helperOpen: "Apri il mio aiutante nel browser", nameSearch: "Copia il nome e apri la ricerca USPTO", nameSheet: "Apri la scheda del marchio", helperPosts: "Tocca il pulsante e mi apro accanto a questa pagina. Lì posso programmare i post della tua pagina e sistemare la tua Pagina. Per un modulo, incolla qui il link e chiedimi di compilarlo.", helperForm: "Tocca il pulsante e mi apro accanto a questa pagina. Quando dai il via, vado su quel modulo e lo compilo dal tuo EPK. Tu controlli e premi Invia.", helperJob: "Posso farlo nel tuo browser: apro la pagina giusta e faccio il lavoro accanto a questa chat. Tu controlli prima che qualcosa venga salvato, pubblicato o inviato.", helperDo: "Fallo tu per me", helperNone: "Da qui non riesco ad aprire il mio aiutante nel browser. Se ce l'hai, tocca il pezzo di puzzle in alto in Chrome, poi la mia faccia. Se non ce l'hai, aggiungimi a Chrome.", firstStart: "Inizia il mio EPK", firstOpen: "Apri il mio EPK", chromeAdd: "Aggiungi a Chrome", helperElse: "Il mio aiutante nel browser funziona con Chrome su un computer. Chiedimelo lì e lo apro.", helperFailed: "Non si è aperto. Ricarica la pagina e riprova.", fixNow: "Fai tu queste correzioni", fixWhich: "Quale devo sistemare?", fixOn: "{name}: lo apro. Guardami mentre lo sistemo.", roastWhich: "Quale devo fare a pezzi?", roastNone: "Non hai ancora salvato un EPK. Creane uno, poi chiedimelo di nuovo.", roastMake: "Crea il mio EPK", roastOut: "Pubblicato", roastDraft: "Non ancora pubblicato", roastMine: "Fai a pezzi il mio EPK", saveFirst: "Prima salvala", savedNow: "Salvata. La apri dal taccuino in alto.", saveEmpty: "Non c'è ancora niente da salvare.", saveFull: "Hai 20 chat salvate, il massimo. Eliminane una dal taccuino, poi chiedimelo di nuovo.", savedChats: "Chat salvate", savedDelete: "Elimina questa chat", savedAgain: "Tocca di nuovo per eliminarla", clearAsk: "Così cancelli tutti i messaggi di questa chat, su ogni tuo dispositivo. Quello che ricordo di te resta.", clearNow: "Cancella la chat", runTap: "Tocca i locali che vuoi.", runWrite: "Scrivi a questi", runPlan: "Pianifica il mio giro", runCost: "Usa una domanda. Leggi ogni email prima che parta.", runChecked: "controllato", runNone: "Ancora nessuna email per il booking", cleared: "Chat cancellata.", forgetAll: "Dimentica chat e note", forgetAgain: "Tocca di nuovo per dimenticare tutto", forgotten: "Sigmund ha dimenticato le tue chat e le tue note.", backToChat: "Torna alla chat",
      attach: "Allega un file", remove: "Rimuovi", sending: "Invio dei file…", fileType: "Sigmund legge PDF, testo, CSV e foto (JPEG, PNG, WebP).", fileAudio: "Sigmund non accetta file musicali o video.", fileBig: "Il file è troppo grande. Fino a 4,5 MB e 10 pagine ciascuno.", fileMany: "Fino a 3 file per domanda.", fileFailed: "Il file non è partito. Riprova."
    },
    fr: {
      driveWhich: "Je construis quoi ?", driveOn: "Je m'en occupe. Regarde la page.", driveHint: "Écris « tu conduis » et je le construis : ton profil, ton EPK, ta boutique ou ta newsletter.", driveNames: {"profile": "Profil", "epk": "EPK", "shop": "Boutique", "newsletter": "Newsletter"},
      formAsk: "Écris le message pour ce champ d'un formulaire, avec ce que tu sais de mon projet : \"{q}\" Donne-moi seulement le texte à coller. Il te manque quelque chose ? Demande d'abord.", copy: "Copier", copied: "Copié", ask: "Demande à Sigmund", title: "Sigmund", role: "Ton guide pour tout faire en indé", close: "Fermer", send: "Envoyer",
       note: "Sigmund peut se tromper. Vérifie les prix, les dates et les accords.", thinking: "Sigmund réfléchit…", sources: "Sources", onDanzStak: "Sur DanzStak", sure: { likely: "Probable, d'après ce que je sais. Pas vérifié avec une source.", guess: "C'est une supposition. Vérifie avant de t'y fier." },
      kinds: { club: "Club", promoter: "Promoteur", "record shop": "Disquaire", radio: "Radio", press: "Presse", epk: "EPK", shop: "À vendre", show: "Concert", story: "The Signal", call: "Appel", post: "Post", new: "Nouveau", office: "Admin", numbers: "Mes chiffres" },
      left: n => (n === 1 ? "1 question restante aujourd'hui" : `${n} questions restantes aujourd'hui`), leftMonth: n => (n === 1 ? "1 question restante ce mois-ci" : `${n} questions restantes ce mois-ci`), leftAll: n => (n === 1 ? "1 question restante" : `${n} questions restantes`),
      soon: "Sigmund arrive bientôt.", down: "Sigmund n'est pas disponible pour le moment. Réessaie plus tard.", offline: "Pas de connexion. Réessaie une fois en ligne.",
      teaser: "Sigmund est artiste jusqu'au bout des ongles : musique, art, artisanat, livres, cinéma et spectacles de toutes sortes.", signup: "Inscris-toi gratuitement pour demander à Sigmund",
      memory: "Ce dont Sigmund se souvient", memoryIntro: "Tes conversations avec Sigmund et ces notes sont gardées pour toi seul, sur tous tes appareils.", memoryEmpty: "Rien pour l'instant. Parle de ta musique à Sigmund et il garde ici l'essentiel.", forgetNote: "Oublier", fixCost: "Utilise 1 refonte IA.", fixPaid: "Je fais les corrections pour les membres qui ont un EPK IA payé. Chacune utilise 1 de ses refontes IA.", fixSee: "Voir l'EPK IA", profilePaid: "Je corrige les profils des membres qui ont le profil IA. Chaque fois utilise 1 de ses 3 brouillons par 24 heures.", profileSee: "Voir le profil IA", profileOn: "J'ouvre ton profil. Regarde-moi le corriger.", checkOn: "Je regarde ton profil et tes publications.", facebookOn: "Regardons tes pages sociales.", gigOn: "On publie ta date.", flyerOn: "Trois flyers arrivent. Choisis celui que tu préfères.", packOn: "Voici ton pack concert : le contrat, la feuille de route, le flyer et les posts.", helperOpen: "Ouvrir mon assistant de navigateur", nameSearch: "Copier le nom et ouvrir la recherche USPTO", nameSheet: "Ouvrir la fiche de marque", helperPosts: "Touche le bouton et je m'ouvre à côté de cette page. Là, je peux programmer les posts de ta page et ranger ta Page. Pour un formulaire, colle son lien ici et demande-moi de le remplir.", helperForm: "Touche le bouton et je m'ouvre à côté de cette page. Quand tu donnes le départ, je vais sur ce formulaire et je le remplis avec ton EPK. Tu vérifies et tu appuies sur Envoyer.", helperJob: "Je peux le faire dans ton navigateur : j'ouvre la bonne page et je fais le travail à côté de ce chat. Tu vérifies avant que quoi que ce soit soit enregistré, publié ou envoyé.", helperDo: "Fais-le pour moi", helperNone: "Je ne peux pas ouvrir mon assistant de navigateur d'ici. Si tu l'as, touche la pièce de puzzle en haut de Chrome, puis mon visage. Sinon, ajoute-moi à Chrome.", firstStart: "Commencer mon EPK", firstOpen: "Ouvrir mon EPK", chromeAdd: "Ajouter à Chrome", helperElse: "Mon assistant de navigateur marche dans Chrome sur un ordinateur. Demande-moi là-bas et je l'ouvre.", helperFailed: "Il ne s'est pas ouvert. Recharge la page et réessaie.", fixNow: "Fais ces corrections", fixWhich: "Je corrige lequel ?", fixOn: "{name} : je l'ouvre. Regarde-moi le corriger.", roastWhich: "Je charrie lequel ?", roastNone: "Tu n'as pas encore enregistré d'EPK. Fais-en un, puis redemande-moi.", roastMake: "Créer mon EPK", roastOut: "Publié", roastDraft: "Pas encore publié", roastMine: "Charrie mon EPK", saveFirst: "L'enregistrer d'abord", savedNow: "C'est enregistré. Le bouton carnet en haut l'ouvre.", saveEmpty: "Il n'y a rien à enregistrer pour l'instant.", saveFull: "Tu as 20 conversations enregistrées, le maximum. Supprimes-en une dans le carnet, puis redemande-moi.", savedChats: "Conversations enregistrées", savedDelete: "Supprimer cette conversation", savedAgain: "Touche encore pour la supprimer", clearAsk: "Cela efface tous les messages de cette conversation, sur tous tes appareils. Ce dont je me souviens de toi reste.", clearNow: "Effacer la conversation", runTap: "Touche les clubs que tu veux.", runWrite: "Écrire à ceux-là", runPlan: "Planifier ma tournée", runCost: "Utilise une question. Tu lis chaque e-mail avant l'envoi.", runChecked: "vérifié", runNone: "Pas encore d'e-mail de booking", cleared: "Conversation effacée.", forgetAll: "Oublier mes conversations et notes", forgetAgain: "Touche encore pour tout oublier", forgotten: "Sigmund a oublié tes conversations et tes notes.", backToChat: "Retour à la conversation",
      attach: "Joindre un fichier", remove: "Retirer", sending: "Envoi de tes fichiers…", fileType: "Sigmund lit les PDF, le texte, les CSV et les photos (JPEG, PNG, WebP).", fileAudio: "Sigmund ne prend pas les fichiers de musique ou de vidéo.", fileBig: "Ce fichier est trop lourd. Jusqu'à 4,5 Mo et 10 pages chacun.", fileMany: "Jusqu'à 3 fichiers par question.", fileFailed: "Ce fichier n'est pas parti. Réessaie."
    },
    es: {
      driveWhich: "¿Qué construyo?", driveOn: "Voy yo. Mira la página.", driveHint: "Escribe “conduce tú” y lo construyo yo: tu perfil, EPK, tienda o newsletter.", driveNames: {"profile": "Perfil", "epk": "EPK", "shop": "Tienda", "newsletter": "Newsletter"},
      formAsk: "Escribe el mensaje para esta casilla de un formulario, con lo que sabes de mi proyecto: \"{q}\" Dame solo el texto para pegar. ¿Te falta algo de mí? Pregunta antes.", copy: "Copiar", copied: "Copiado", ask: "Pregunta a Sigmund", title: "Sigmund", role: "Tu guía para hacerlo independiente", close: "Cerrar", send: "Enviar",
       note: "Sigmund puede equivocarse. Comprueba precios, fechas y acuerdos.", thinking: "Sigmund está pensando…", sources: "Fuentes", onDanzStak: "En DanzStak", sure: { likely: "Probable, por lo que sé. Sin comprobar con una fuente.", guess: "Es una suposición. Compruébalo antes de fiarte." },
      kinds: { club: "Sala", promoter: "Promotor", "record shop": "Tienda de discos", radio: "Radio", press: "Prensa", epk: "EPK", shop: "En venta", show: "Concierto", story: "The Signal", call: "Convocatoria", post: "Publicación", new: "Nuevo", office: "Admin", numbers: "Mis números" },
      left: n => (n === 1 ? "Te queda 1 pregunta hoy" : `Te quedan ${n} preguntas hoy`), leftMonth: n => (n === 1 ? "Te queda 1 pregunta este mes" : `Te quedan ${n} preguntas este mes`), leftAll: n => (n === 1 ? "Te queda 1 pregunta" : `Te quedan ${n} preguntas`),
      soon: "Sigmund llega pronto.", down: "Sigmund no está disponible ahora. Inténtalo más tarde.", offline: "Sin conexión. Inténtalo cuando tengas conexión.",
      teaser: "Sigmund es artista hasta la médula: música, arte, artesanía, libros, cine y espectáculos en vivo de todo tipo.", signup: "Regístrate gratis para preguntar a Sigmund",
      memory: "Lo que recuerda Sigmund", memoryIntro: "Tus chats con Sigmund y estas notas se guardan solo para ti, en cualquier dispositivo.", memoryEmpty: "Nada todavía. Cuéntale a Sigmund sobre tu música y él guardará aquí lo principal.", forgetNote: "Olvidar esto", fixCost: "Usa 1 rediseño con IA.", fixPaid: "Hago los arreglos a quien tiene un EPK con IA pagado. Cada uno usa 1 de sus rediseños con IA.", fixSee: "Ver el EPK con IA", profilePaid: "Arreglo los perfiles de quien tiene el perfil con IA. Cada vez usa 1 de sus 3 borradores cada 24 horas.", profileSee: "Ver el perfil con IA", profileOn: "Abro tu perfil. Mira cómo lo arreglo.", checkOn: "Voy a mirar tu perfil y tus publicaciones.", facebookOn: "Vamos a ver tus páginas sociales.", gigOn: "Vamos a publicar tu concierto.", flyerOn: "Aquí vienen tres flyers. Elige el que más te guste.", packOn: "Aquí está tu pack del concierto: el contrato, la hoja del día, el flyer y las publicaciones.", helperOpen: "Abrir mi ayudante del navegador", nameSearch: "Copiar el nombre y abrir la búsqueda de la USPTO", nameSheet: "Abrir la ficha de marca", helperPosts: "Toca el botón y me abro junto a esta página. Ahí puedo programar las publicaciones de tu página y ordenar tu Página. Para un formulario, pega aquí su enlace y pídeme que lo rellene.", helperForm: "Toca el botón y me abro junto a esta página. Cuando me digas que empiece, voy a ese formulario y lo relleno con tu EPK. Tú lo revisas y pulsas Enviar.", helperJob: "Puedo hacerlo en tu navegador: abro la página correcta y hago el trabajo junto a este chat. Tú lo revisas antes de que algo se guarde, se publique o se envíe.", helperDo: "Hazlo por mí", helperNone: "No puedo abrir mi ayudante del navegador desde aquí. Si lo tienes, toca la pieza de puzle arriba en Chrome y luego mi cara. Si no, añádeme a Chrome.", firstStart: "Empezar mi EPK", firstOpen: "Abrir mi EPK", chromeAdd: "Añadir a Chrome", helperElse: "Mi ayudante del navegador funciona en Chrome en un ordenador. Pídemelo ahí y lo abro.", helperFailed: "No se abrió. Recarga la página e inténtalo de nuevo.", fixNow: "Haz tú estos arreglos", fixWhich: "¿Cuál arreglo?", fixOn: "{name}: lo abro. Mira cómo lo arreglo.", roastWhich: "¿Cuál critico con humor?", roastNone: "Todavía no has guardado un EPK. Haz uno y pídemelo otra vez.", roastMake: "Crear mi EPK", roastOut: "Publicado", roastDraft: "Sin publicar", roastMine: "Critica mi EPK con humor", saveFirst: "Guardarlo primero", savedNow: "Guardado. Lo abres con el botón de la libreta, arriba.", saveEmpty: "Todavía no hay nada que guardar.", saveFull: "Tienes 20 chats guardados, el máximo. Borra uno en la libreta y pídemelo otra vez.", savedChats: "Chats guardados", savedDelete: "Borrar este chat", savedAgain: "Toca otra vez para borrarlo", clearAsk: "Esto borra todos los mensajes de este chat, en todos tus dispositivos. Lo que recuerdo de ti se queda.", clearNow: "Borrar el chat", runTap: "Toca los locales que quieras.", runWrite: "Escribir a estos", runPlan: "Planificar mi gira", runCost: "Usa una pregunta. Lees cada correo antes de que salga.", runChecked: "comprobado", runNone: "Aún sin correo de booking", cleared: "Chat borrado.", forgetAll: "Olvidar mis chats y notas", forgetAgain: "Toca otra vez para olvidarlo todo", forgotten: "Sigmund ha olvidado tus chats y notas.", backToChat: "Volver al chat",
      attach: "Adjuntar un archivo", remove: "Quitar", sending: "Enviando tus archivos…", fileType: "Sigmund lee PDF, texto, CSV y fotos (JPEG, PNG, WebP).", fileAudio: "Sigmund no acepta archivos de música ni de vídeo.", fileBig: "Ese archivo es demasiado grande. Hasta 4,5 MB y 10 páginas cada uno.", fileMany: "Hasta 3 archivos por pregunta.", fileFailed: "Ese archivo no se envió. Inténtalo de nuevo."
    }
  };
  const language = () => {
    const tags = [document.documentElement.lang, ...(navigator.languages || [navigator.language || ""])];
    for (const tag of tags) { const base = String(tag || "").slice(0, 2).toLowerCase(); if (WORDS[base]) return base; if (base === "en") return "en"; }
    return "en";
  };
  const say = () => WORDS[language()] || EN;
  // Sigmund's face is one picture file, so it can be swapped for the owner's own picture without touching this code.
  const FACE = '<img class="sigmund-face" src="/assets/sigmund-face.jpg" alt="" width="44" height="44" decoding="async">';
  const CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L10.6 13.4 4.3 19.7l-1.4-1.4L9.2 12 2.9 5.7l1.4-1.4 6.3 6.3 6.3-6.3z"/></svg>';
  const MEMORY = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M6 2h11a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm0 2v16h11V4H6Zm2 3h7v2H8V7Zm0 4h7v2H8v-2Zm0 4h5v2H8v-2Z"/></svg>';
  const CLIP = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="m21.4 11.6-8.9 8.9a6 6 0 0 1-8.5-8.5l9.6-9.6a4 4 0 0 1 5.7 5.7l-9.6 9.6a2 2 0 1 1-2.8-2.8l8.9-8.9"/></svg>';
  const SEND = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M3 20.5 21.5 12 3 3.5 3 10l13 2-13 2z"/></svg>';

  const history = []; // { role: "member" | "sigmund", text }; with memory on the server it is the member's kept chat
  let dialog = null, list = null, input = null, sendButton = null, status = null, state = null, busy = false, pushed = false;
  let picked = [], attachBox = null, fileInput = null, chips = null; // SIGMUND-DOCS: the files for the next question

  // The files Sigmund reads (sigmund-docs.mjs DOC_TYPES). A browser that doesn't know a type goes by the name's ending.
  const FILE_TYPES = { pdf: "application/pdf", txt: "text/plain", md: "text/markdown", markdown: "text/markdown", csv: "text/csv", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };
  const MEDIA_ENDINGS = /\.(mp3|wav|aiff?|flac|m4a|aac|ogg|oga|opus|wma|mid|midi|mp4|m4v|mov|avi|mkv|webm|wmv|3gp)$/i;
  const MAX_BYTES = 4.5 * 1024 * 1024, PHOTO_BYTES = 4 * 1024 * 1024, PHOTO_SIDE = 2400;
  function fileType(file) {
    const ending = String(file.name || "").toLowerCase().split(".").pop();
    const type = String(file.type || "").toLowerCase();
    if (/^(audio|video)\//.test(type) || MEDIA_ENDINGS.test(file.name || "")) return { problem: "fileAudio" };
    const known = Object.values(FILE_TYPES).includes(type) ? type : FILE_TYPES[ending];
    return known ? { type: known } : { problem: "fileType" };
  }
  // A big photo is made smaller here before it goes (the reader takes a picture up to 5 MB).
  async function smaller(file, type) {
    if (!type.startsWith("image/")) return file;
    try {
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, PHOTO_SIDE / Math.max(bitmap.width, bitmap.height));
      if (scale === 1 && file.size <= PHOTO_BYTES) { bitmap.close?.(); return file; }
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale); canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close?.();
      const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", 0.85));
      return blob ? new File([blob], String(file.name || "photo").replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
    } catch { return file; }
  }
  function renderChips() {
    if (!chips) return;
    const words = say();
    chips.replaceChildren();
    chips.hidden = !picked.length;
    for (const entry of picked) {
      const chip = el("li", "sigmund-chip"), name = el("span", "sigmund-chip-name", entry.file.name || "file");
      const remove = el("button", "sigmund-close sigmund-chip-remove"); remove.type = "button"; remove.innerHTML = CLOSE;
      remove.setAttribute("aria-label", `${words.remove}: ${entry.file.name || "file"}`); remove.title = words.remove;
      remove.addEventListener("click", () => { picked = picked.filter(other => other !== entry); renderChips(); input.focus(); });
      chip.append(name, remove); chips.append(chip);
    }
  }
  async function pick(files) {
    const words = say();
    setStatus("");
    for (const file of files) {
      if (picked.length >= 3) { setStatus(words.fileMany); break; }
      const kind = fileType(file);
      if (kind.problem) { setStatus(words[kind.problem]); continue; }
      const ready = await smaller(file, kind.type), type = ready === file ? kind.type : "image/jpeg";
      if (!ready.size || ready.size > MAX_BYTES) { setStatus(words.fileBig); continue; }
      picked.push({ file: ready, type });
    }
    renderChips();
  }
  // Signed uploads, then the files straight to the member's private folder. Returns their keys, or an error to show.
  async function upload(words) {
    const signed = await call("/sigmund/upload", { method: "POST", body: JSON.stringify({ language: language(), files: picked.map(entry => ({ type: entry.type, size: entry.file.size })) }) });
    if (signed.status !== 200 || !Array.isArray(signed.data.uploads) || signed.data.uploads.length !== picked.length) return { error: signed.data.error || (signed.status === 0 ? words.offline : words.fileFailed), status: signed.status };
    for (let index = 0; index < picked.length; index += 1) {
      const target = signed.data.uploads[index];
      try {
        const response = await fetch(target.url, { method: "PUT", body: picked[index].file, headers: { "content-type": picked[index].type } });
        if (!response.ok) return { error: words.fileFailed };
      } catch { return { error: words.fileFailed }; }
    }
    return { keys: signed.data.uploads.map(target => target.key) };
  }

  async function call(path, options = {}) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), options.timeout || 45000);
    try {
      const response = await fetch(API + path, { credentials: "include", cache: "no-store", signal: controller.signal, ...options, headers: { "content-type": "application/json", ...(options.headers || {}) } });
      return { status: response.status, data: await response.json().catch(() => ({})) };
    } catch { return { status: 0, data: {} }; }
    finally { clearTimeout(timer); }
  }

  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // Part 2: the DanzStak listings he named (clubs, promoters, record shops, radio, press, EPKs, shop items) as cards under his answer. DanzStak's own
  // pages open here; a club's own website opens in a new tab.
  function cardList(cards) {
    const words = say(), box = el("div", "sigmund-cards");
    box.append(el("p", "sigmund-sources-title", words.onDanzStak));
    const rows = el("ul");
    for (const card of cards) {
      if (!card?.title) continue;
      const url = /^https:\/\//.test(card.url || "") ? card.url : "";
      const own = url && new URL(url).hostname === "danzstak.com";
      const node = el(url ? "a" : "div", "sigmund-card");
      if (url) { node.href = own ? new URL(url).pathname + new URL(url).search : url; if (!own) { node.target = "_blank"; node.rel = "noopener noreferrer"; } }
      const art = el("span", "sigmund-card-art");
      if (/^https:\/\//.test(card.picture || "")) {
        const img = el("img"); img.src = card.picture; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
        img.addEventListener("error", () => { img.remove(); art.textContent = card.title.slice(0, 1).toUpperCase(); });
        art.append(img);
      } else art.textContent = card.title.slice(0, 1).toUpperCase();
      const body = el("span", "sigmund-card-body");
      body.append(el("span", "sigmund-card-kind", (words.kinds || EN.kinds)[card.kind] || ""), el("span", "sigmund-card-title", card.title));
      if (card.subtitle) body.append(el("span", "sigmund-card-sub", card.subtitle));
      node.append(art, body);
      const row = el("li"); row.append(node); rows.append(row);
    }
    box.append(rows);
    return box;
  }
  function bubble(role, text, sources, cards, confidence) {
    const item = el("li", `sigmund-msg sigmund-msg-${role}`);
    item.append(el("p", "sigmund-text", text));
    // How sure he is (no Dunning-Kruger): a likely answer or a guess says so under the words.
    if (role === "sigmund" && (confidence === "likely" || confidence === "guess")) item.append(el("p", `sigmund-sure sigmund-sure-${confidence}`, say().sure[confidence]));
    if (cards?.length) item.append(cardList(cards));
    if (sources?.length) {
      const box = el("div", "sigmund-sources");
      box.append(el("p", "sigmund-sources-title", say().sources));
      const links = el("ul");
      for (const source of sources) {
        if (!/^https:\/\//.test(source?.url || "")) continue;
        const row = el("li"), link = el("a", "", source.title || new URL(source.url).hostname);
        link.href = source.url; link.target = "_blank"; link.rel = "noopener noreferrer";
        row.append(link); links.append(row);
      }
      box.append(links); item.append(box);
    }
    list.append(item);
    item.scrollIntoView({ block: "end", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    return item;
  }
  const setStatus = text => { status.textContent = text || ""; };

  function renderStart() {
    const words = say();
    list.replaceChildren();
    dialog.classList.remove("sigmund-memory-on");
    dialog.querySelector(".sigmund-server-link").hidden = state?.server !== true; // Sigmund on the band's laptop (spec 88), for who has it
    const remember = dialog.querySelector(".sigmund-memory-button"); remember.hidden = !state?.memory; remember.setAttribute("aria-pressed", "false");
    if (state?.signedOut) {
      bubble("sigmund", words.teaser);
      const join = el("a", "sigmund-join", words.signup); join.href = "/?src=sigmund";
      const row = el("li", "sigmund-join-row"); row.append(join); list.append(row);
      input.disabled = true; sendButton.disabled = true; if (attachBox) attachBox.hidden = true; return;
    }
    if (window.danzstakSigmundDrive && !history.length && state?.enabled) list.append(el("li", "sigmund-drive-hint", words.driveHint || EN.driveHint));
    for (const turn of history) fixButton(bubble(turn.role, turn.text, turn.sources, turn.cards, turn.confidence), turn.role === "sigmund" && turn.epk);
    if (guided) drawGuide();
    const off = state && (!state.enabled || !state.available);
    input.disabled = Boolean(off); sendButton.disabled = Boolean(off);
    if (attachBox) { attachBox.hidden = Boolean(off || !state?.files); fileInput.disabled = attachBox.hidden; if (attachBox.hidden) { picked = []; renderChips(); } }
    setStatus(off ? (state.enabled ? words.down : words.soon) : state?.asksLeftToday != null ? leftWords(state.asksLeftToday) : "");
  }

  const leftWords = n => (state?.asksGift ? say().leftAll : state?.asksPeriod === "month" ? say().leftMonth : say().left)(n); // a gift has no end date, so no "today" with one

  // Words a page gives him to say (Royalties: how his extension works), with its own buttons. Nothing is asked or counted.
  let guided = null;
  function drawGuide() {
    guided.lines.forEach(line => bubble("sigmund", line));
    const row = el("li", "sigmund-join-row");
    for (const [text, run] of guided.actions) { const node = el("button", "sigmund-join", text); node.type = "button"; node.addEventListener("click", run); row.append(node); }
    list.append(row); list.querySelector(".sigmund-msg:nth-last-child(" + (guided.lines.length + 1) + ")")?.scrollIntoView({ block: "start" });
  }
  function guide(lines, actions = []) { guided = { lines, actions }; if (dialog?.open) renderStart(); else open(); }

  // Part 3: what Sigmund remembers about the member. Each note can be forgotten; a second tap forgets every chat and note.
  function renderMemory() {
    const words = say();
    dialog.classList.add("sigmund-memory-on");
    dialog.querySelector(".sigmund-memory-button").setAttribute("aria-pressed", "true");
    list.replaceChildren();
    const box = el("li", "sigmund-memory");
    box.append(el("h3", "sigmund-memory-title", words.memory), el("p", "sigmund-memory-intro", words.memoryIntro));
    const notes = Array.isArray(state?.notes) ? state.notes : [];
    if (!notes.length) box.append(el("p", "sigmund-memory-intro", words.memoryEmpty));
    const rows = el("ul", "sigmund-notes");
    for (const note of notes) {
      const row = el("li", "sigmund-note-row"), forget = el("button", "sigmund-close sigmund-note-forget"); forget.type = "button";
      forget.innerHTML = CLOSE; forget.setAttribute("aria-label", `${words.forgetNote}: ${note.text}`); forget.title = words.forgetNote;
      forget.addEventListener("click", async () => {
        forget.disabled = true;
        const { status: code, data } = await call("/sigmund/forget", { method: "POST", body: JSON.stringify({ note: note.id }) });
        if (code === 200) { state.notes = data.notes || []; renderMemory(); } else { forget.disabled = false; setStatus(code === 0 ? words.offline : words.down); }
      });
      row.append(el("span", "sigmund-note-text", note.text), forget);
      rows.append(row);
    }
    if (notes.length) box.append(rows);
    const saved = Array.isArray(state?.saved) ? state.saved : [];
    if (saved.length) {
      const chats = el("ul", "sigmund-notes");
      for (const chat of saved) {
        const row = el("li"), open = el("button", "sigmund-saved-open", chat.title); open.type = "button";
        const when = new Date(chat.at); if (!Number.isNaN(when.getTime())) open.append(el("span", "sigmund-saved-date", when.toLocaleDateString(language(), { day: "numeric", month: "short", year: "numeric" })));
        open.addEventListener("click", () => openSaved(chat)); row.append(open); chats.append(row);
      }
      box.append(el("h3", "sigmund-memory-title", words.savedChats), chats);
    }
    const all = el("button", "sigmund-forget-all", words.forgetAll); all.type = "button";
    let armed = false;
    all.addEventListener("click", async () => {
      if (!armed) { armed = true; all.textContent = words.forgetAgain; return; }
      all.disabled = true;
      const { status: code } = await call("/sigmund/forget", { method: "POST", body: JSON.stringify({ all: true }) });
      if (code === 200) { history.length = 0; told = null; state.notes = []; state.saved = []; renderStart(); setStatus(words.forgotten); }
      else { all.disabled = false; armed = false; all.textContent = words.forgetAll; setStatus(code === 0 ? words.offline : words.down); }
    });
    const back = el("button", "sigmund-back", words.backToChat); back.type = "button";
    back.addEventListener("click", () => { renderStart(); input.focus(); });
    if (history.length || notes.length || saved.length) box.append(all);
    box.append(back);
    list.append(box);
    back.focus();
  }

  async function loadState() {
    // A busy second is not "not available": ask twice more before saying so.
    let { status: code, data } = await call("/sigmund", { timeout: 8000 });
    for (const wait of [700, 2000]) {
      if (code !== 429 && code < 500) break;
      await new Promise(done => setTimeout(done, wait));
      ({ status: code, data } = await call("/sigmund", { timeout: 8000 }));
    }
    if (code === 401) state = { signedOut: true };
    else if (code === 200) {
      state = data;
      // Part 3: his memory of this member's chats, on any device.
      if (data.memory && !history.length) for (const turn of Array.isArray(data.history) ? data.history : []) if (turn?.text) history.push({ role: turn.role === "sigmund" ? "sigmund" : "member", text: turn.text, confidence: turn.confidence || "", sources: turn.sources || [], cards: turn.cards || [], ...(turn.epk?.id ? { epk: turn.epk } : {}) });
    }
    else state = { enabled: true, available: false };
    renderStart();
  }

  // "Clear this chat" (owner 23 Dec 2026: "Sigmund should know to erase the chat") isn't a question: nothing is sent and none of the
  // day's questions is used. The whole message has to be the ask, and one tap erases. His notes have their own buttons.
  const CLEAR_ASK = new RegExp("^(?:(?:ok|okay|hey|please|sigmund|can|could|you|puoi|peux|tu|puedes|per favore|s il te plait|por favor) )*(?:"
    + "(?:clear|erase|delete|wipe|reset|empty|remove)(?: (?:out|this|the|my|our|all|whole|entire|of))* (?:chats?(?: ?box)?|conversations?)(?: (?:history|log|messages))?"
    + "|(?:cancella|cancellare|elimina|eliminare|svuota|svuotare|pulisci|azzera)(?: (?:questa|la|mia|nostra|tutta))* (?:chat|conversazione)"
    + "|(?:efface|effacer|supprime|supprimer|vide|vider)(?: (?:cette|ce|la|le|ma|mon|notre|toute|tout))* (?:chat|conversation|discussion)"
    + "|(?:borra|borrar|elimina|eliminar|limpia|limpiar|vacia|vaciar)(?: (?:este|esta|el|la|mi|nuestro|nuestra|todo|toda))* (?:chat|conversacion)"
    + ")(?: (?:please|now|sigmund|per favore|ora|s il te plait|maintenant|por favor|ahora))*$");
  const plainAsk = text => String(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  const asksToClear = text => CLEAR_ASK.test(plainAsk(text));
  const SAVE_ASK = new RegExp("^(?:(?:ok|okay|hey|please|sigmund|can|could|you|puoi|peux|tu|puedes|per favore|s il te plait|por favor) )*(?:"
    + "(?:save|keep|store)(?: (?:this|the|my|our|all|whole|entire|of))* (?:chat|conversation)(?: (?:history|log))?"
    + "|(?:salva|salvare|conserva|conservare)(?: (?:questa|la|mia|nostra|tutta))* (?:chat|conversazione)"
    + "|(?:enregistre|enregistrer|sauvegarde|sauvegarder|garde|garder)(?: (?:cette|ce|la|le|ma|mon|notre|toute|tout))* (?:chat|conversation|discussion)"
    + "|(?:guarda|guardar|salva|salvar)(?: (?:este|esta|el|la|mi|nuestro|nuestra|todo|toda))* (?:chat|conversacion)"
    + ")(?: (?:please|now|for me|for later|sigmund|per favore|ora|s il te plait|maintenant|por favor|ahora))*$");
  const asksToSave = text => SAVE_ASK.test(plainAsk(text));
  // "or save a chat" (owner, same evening): a copy he keeps until the member deletes it, opened from the notebook.
  async function saveChat() {
    if (busy) return;
    const words = say(); busy = true;
    const { status: code, data } = await call("/sigmund/chat", { method: "POST", body: JSON.stringify({ save: true }) });
    busy = false;
    if (code === 200 && Array.isArray(data.saved)) { state.saved = data.saved; bubble("sigmund", words.savedNow); }
    else if (code === 200) bubble("sigmund", data.full ? words.saveFull : words.saveEmpty);
    else bubble("sigmund", code === 0 ? words.offline : words.down).classList.add("sigmund-error");
  }
  async function openSaved(chat) {
    const words = say(), { status: code, data } = await call(`/sigmund?saved=${chat.id}`);
    if (code !== 200 || !Array.isArray(data.turns)) { setStatus(code === 0 ? words.offline : words.down); return; }
    setStatus(""); list.replaceChildren();
    for (const turn of data.turns) if (turn?.text) bubble(turn.role === "sigmund" ? "sigmund" : "member", turn.text, turn.sources, turn.cards, turn.confidence);
    const row = el("li", "sigmund-memory"), back = el("button", "sigmund-back", words.backToChat), remove = el("button", "sigmund-forget-all sigmund-saved-delete", words.savedDelete);
    back.type = remove.type = "button"; let armed = false;
    back.addEventListener("click", () => { renderStart(); input.focus(); });
    remove.addEventListener("click", async () => {
      if (!armed) { armed = true; remove.textContent = words.savedAgain; return; }
      remove.disabled = true;
      const { status: done, data: left } = await call("/sigmund/forget", { method: "POST", body: JSON.stringify({ saved: chat.id }) });
      if (done === 200) { state.saved = left.saved || []; renderMemory(); }
      else { remove.disabled = false; armed = false; remove.textContent = words.savedDelete; setStatus(done === 0 ? words.offline : words.down); }
    });
    row.append(remove, back); list.append(row); list.scrollTop = 0; back.focus({ preventScroll: true });
  }
  // "Roast this EPK" (owner 23 Dec 2026): he opens the member's saved EPKs and roasts the one tapped. Choosing costs no question.
  const ROAST_ASK = new RegExp("^(?:(?:ok|okay|hey|please|sigmund|can|could|will|you|puoi|peux|tu|puedes|per favore|s il te plait|por favor) )*(?:"
    + "roast(?: (?:this|the|my|our|an|a|one|of|saved))* (?:epks?\\d*|press ?kits?)"
    + "|(?:fai a pezzi|stronca|critica)(?: (?:questo|il|un|mio|nostro))* (?:epk|press ?kit)"
    + "|(?:charrie|clashe|critique)(?: (?:cet|ce|l|le|un|mon|notre))* (?:epk|press ?kit|dossier de presse)"
    + "|(?:critica|destroza)(?: (?:este|el|un|mi|nuestro))* (?:epk|press ?kit|dossier)(?: con humor)?"
    + ")(?: (?:please|now|for me|sigmund|per favore|ora|s il te plait|maintenant|por favor|ahora))*$");
  const asksToRoast = text => ROAST_ASK.test(plainAsk(text));
  // "Fix my EPK" (owner 23 Dec 2026: "It should know what epk to fix or at least open the building epks and do the fixes it
  // suggests."): the one named, else the one he just roasted, else the only one, else the member picks. assets/sigmund-fix.js does it.
  const LEAD = "^(?:(?:ok|okay|yes|hey|please|sigmund|can|could|will|would|you|now|just|go|ahead|and|then|si|puoi|ora|oui|peux|tu|puedes|ahora|per favore|s il te plait|por favor) )*";
  const FIX_EPK = new RegExp(`${LEAD}(?:fix|repair|improve|correct|update|change|edit|rewrite|sistema|sistemare|correggi|correggere|migliora|corrige|corriger|ameliore|arregla|arreglar|corregir|mejora)\\b.*\\b(?:epks?\\d*|press ?kits?|dossier de presse)\\b`);
  const FIX_THAT = new RegExp(`${LEAD}(?:(?:fix|do|make|apply)(?: (?:it|this|that|them|these|those|the|all|your|suggested|suggest|you|for|me|fix|fixes|changes|suggestions|please|now))+|(?:sistemalo|correggilo|fallo|(?:fai|applica)(?: (?:tu|queste|le|tutte|correzioni|modifiche))+)|(?:corrige le|fais le|(?:fais|applique)(?: (?:ces|les|toutes|corrections|changements))+)|(?:arreglalo|corrigelo|hazlo|(?:haz|aplica)(?: (?:tu|estos|los|todos|arreglos|cambios))+))$`);
  const lastRoasted = () => [...history].reverse().find(turn => turn.role === "sigmund" && turn.epk?.id)?.epk || null;
  const asksToFix = text => { const said = plainAsk(text); return said.length <= 200 && !/\b(?:look|photos?|pictures?|logo|template|colou?rs?|qr|publish|delete|foto|colore|couleur|color|video|videos)\b/.test(said) && !/^(?:how|what|why|where|when|come|cosa|perche|comment|pourquoi|como|que)\b/.test(said) && (FIX_EPK.test(said) || (FIX_THAT.test(said) && Boolean(history.at(-1)?.epk))); };
  // "Can you fix my profile" (owner 23 Dec 2026, his phone: "Same with profiles"): his bio, story, town and work, in Edit
  // profile. An EPK named in the same breath stays an EPK fix; pictures, settings, how-to questions and deletes stay questions.
  const MY_PROFILE = "(?:my|our|the|this|il mio|il nostro|la mia|la nostra|mon|ma|notre|mi|nuestro|nuestra) (?:whole |entire |danzstak |artist |band )?(?:profile|bio|about page|about|story|profilo|biografia|storia|profil|biographie|histoire|perfil|historia)(?: page)?";
  const PROFILE_VERB = "(?:fix|repair|improve|correct|update|edit|rewrite|redo|polish|sistema(?:mi|re)?|correggi|migliora|riscrivi|corrige|corriger|ameliore|reecris|arregla|arreglar|corregir|mejora|mejorar|reescribe)";
  const FIX_PROFILE = new RegExp(`${LEAD}(?:${PROFILE_VERB} (?:up )?${MY_PROFILE}|make ${MY_PROFILE} (?:look |sound |much |way |a lot |even )*(?:better|dope|good|great|nice|nicer|pro|professional|cool|shorter|stronger|clearer))(?= |$)`);
  const NOT_WORDS = /\b(?:epks?\d*|press ?kits?|dossier de presse|photos?|pictures?|pics?|image|cover|banner|avatar|logo|colou?rs?|settings?|privacy|password|email|username|name|qr|shop|posts?|delete|remove|foto|copertina|nome|impostazioni|image|couverture|nom|reglages|portada|nombre|ajustes|videos?)\b/;
  function asksToFixProfile(text) {
    const said = plainAsk(text); if (said.length > 200) return false;
    if (FIX_PROFILE.test(said)) return !NOT_WORDS.test(said);
    const last = [...history].reverse().find(turn => turn.role === "member"); // "do it", right after talking about the profile
    return FIX_THAT.test(said) && !history.at(-1)?.epk && Boolean(last) && new RegExp(`\\b${MY_PROFILE}\\b`).test(plainAsk(last.text)) && !NOT_WORDS.test(plainAsk(last.text));
  }
  // "Clean up my profile", and "fix my profile" as he asked it on 23 Dec 2026 ("It should scan my profile and suggest things like
  // double posts"): the free check first (assets/profile-check.js). Asking for the bio, the story or a rewrite goes straight to the words.
  const CLEAN = "(?:clean(?: up)?|tidy(?: up)?|scan|check(?: over)?|go over|review|ripulisci|ripulire|pulisci|controlla|nettoie|nettoyer|verifie|limpia|limpiar|revisa|revisar)";
  const CLEAN_PROFILE = new RegExp(`${LEAD}(?:${CLEAN} (?:${MY_PROFILE}|(?:a|un) (?:profile|profilo|profil|perfil))|(?:find|remove|delete|check|clean up|scan|trova|togli|trouve|retire|busca|quita)(?: \\w+){0,3} (?:(?:double|duplicate) posts|post doppi|doublons|publicaciones repetidas))(?= |$)`);
  const ABOUT_WORDS = /\b(?:bio|about|story|rewrite|redo|polish|biografia|storia|riscrivi|biographie|histoire|reecris|historia|reescribe)\b/;
  function asksToCheckProfile(text) {
    const said = plainAsk(text); if (said.length > 200 || ABOUT_WORDS.test(said)) return false;
    return CLEAN_PROFILE.test(said) ? !/\b(?:epks?\d*|press ?kits?|shop|settings?|privacy)\b/.test(said) : FIX_PROFILE.test(said) && !NOT_WORDS.test(said);
  }
  // "i should able tp type clean up my page" (owner 26 Dec 2026): their Facebook Page, in facebook-page.html. "DanzStak page" stays the profile.
  const MY_PAGE = "(?:my|our|the|la mia|la nostra|ma|notre|mi|nuestra) (?:(?:facebook|fb|meta|band|artist|music) )*(?:page|pagina|fan ?page)|(?:my|our|il mio|mon|mi) (?:facebook|fb)", FACEBOOK_PAGE = new RegExp(`${LEAD}(?:(?:${CLEAN}|${PROFILE_VERB}|redesign) (?:up )?(?:${MY_PAGE})|make (?:${MY_PAGE}) (?:look |sound |much |a lot )*(?:better|dope|good|great|nice|nicer|pro|professional))(?= |$)`);
  const asksForFacebook = text => { const said = plainAsk(text); return said.length <= 200 && FACEBOOK_PAGE.test(said) && !/\b(?:danzstak|about page|landing|web ?site|sito|site|shop|epks?\d*|press ?kits?)\b/.test(said); };
  // "anybody should be able to post a gig in sigmund" (owner 26 Dec 2026): someone who needs an act, never an act looking for a gig.
  const ACT = "(?:(?:[a-z]+ ){0,2}(?:bands?|djs?|singers?|musicians?|live acts?|gruppo|cantante|musicisti|groupe|chanteur|chanteuse|musiciens|banda|musicos))", POST_GIG = new RegExp(`^(?:please |can you |i want to |i d like to |id like to |per favore |voglio |vorrei |je veux |je voudrais |quiero )?(?:(?:post|add|list|publish|pubblica|pubblicare|publier|publie|publica|publicar) (?:a|an|my|our|un|una|une|il mio|ma|mon|mi) (?:gig|show|open call|concerto|serata|bando|concert|date|concierto|convocatoria)|(?:i|we) (?:need|want|(?:am|are|m|re) looking for) (?:to (?:book|hire) )?(?:a |an |some )?${ACT} (?:for|to play|on|at|in)|(?:looking for|need) (?:a |an |some )?${ACT} (?:for (?:my|our|a|the)|to play)|(?:cerco|cerchiamo|mi serve|ci serve) (?:un |una |dei )?${ACT} (?:per|a|il)|(?:je cherche|on cherche|il me faut|il nous faut) (?:un |une |des )?${ACT} (?:pour|a|le)|(?:busco|buscamos|necesito|necesitamos) (?:un |una )?${ACT} (?:para|en|el))(?= |$)`);
  // "Make me a flyer for tonight": his flyer page (flyer.html) shows three, for who has the paid Sigmund; for the rest it is a question and he writes the words. Never a question about flyers, nor posting one.
  const FLYER = /^(?:(?:hey )?sigmund )?(?:(?:hey |hi |ciao |salut |hola )?(?:sigmund )?(?:please |per favore |s il te plait |por favor )?(?:can|could|will|would) (?:you|u) (?:please )?|(?:hey )?(?:sigmund )?(?:please )?(?:i|we) (?:need|want|d like|would like)(?: you)?(?: to)? |puoi |potresti |mi |peux tu |tu peux |pourrais tu |puedes |podrias |(?:voglio|vorrei|mi serve|je veux|je voudrais|il me faut|quiero|necesito) |please |per favore |por favor )*(?:(?:make|draw|design|create|do|build|give|fammi|fai|fare|farmi|crea|creare|crearmi|disegna|disegnami|disegnare|fais|faire|cree|creer|dessine|dessiner|haz|hazme|hacer|hacerme|crear|disena|disename|disenar)(?: me| us| moi| nous)? )?(?:(?:a|an|the|my|our|some|new|three|3|un|uno|una|une|des|il|mio|mon|mi|gig|show|concert|event|band|party|tour|cool|nice) )*(?:fl[iy]+e?a?rs?|volantin[oi]|locandin[ae]|affiches?|folletos?|carteles?|cartel|(?:gig|show|concert|event) posters?|posters?)(?: (?:for|per|pour|para|with|con|avec|at|tonight|stasera|please|now)(?: |$)|$)/;
  // "Make a contract for my show", "show pack": his show pack page (spec 82), for who has the paid Sigmund.
  const PACK = /^(?:(?:hey |hi |ciao |salut |hola )?(?:sigmund )?(?:please |per favore |s il te plait |por favor )?(?:(?:can|could|will|would) (?:you|u) (?:please )?|(?:i|we) (?:need|want|d like|would like)(?: you)?(?: to)? |puoi |potresti |peux tu |tu peux |puedes |mi serve |vorrei |je veux |il me faut |necesito |quiero )?(?:(?:make|write|draw up|draft|create|do|build|get|open|fammi|scrivi|scrivimi|crea|creami|apri|fais|ecris|cree|ouvre|haz|hazme|escribe|crea|abre)(?: me| us| moi| nous)? )?)(?:(?:a|an|the|my|our|un|uno|una|une|il|lo|la|le|el|mio|mon|mi) )*(?:show ?packs?|gig ?packs?|pacchetto concerto|pack concert|pack del concierto|(?:(?:gig|show|venue|performance) )?(?:contract|agreement)(?: (?:for|with) .*)?|contratto (?:per|con) .*|contrat (?:pour|avec) .*|contrato (?:para|con) .*|(?:show day|day|show) sheet(?: for .*)?|foglio della serata(?: .*)?|feuille de route(?: .*)?|hoja del dia(?: .*)?)(?: (?:please|now))?$/;
  const asksForPack = text => { const said = plainAsk(text); return said.length <= 300 && PACK.test(said) && !/\b(?:label|record deal|management|manager|publishing|publisher|distribution|sync|agent|etichetta|maison|sello|read|check)\b/.test(said); };
  // "can sigmund open the ext if its installed" (owner 27 Dec 2026): one button opens his extension beside this page. Planning posts and a pasted
  // form link offer it only where the extension is; elsewhere they stay questions.
  const HELPER = "(?:(?:your|the|my|sigmund s|sigmund|il tuo|la tua|l|il|la|ton|ta|tu|le|el) )*(?:(?:sigmund|chrome|browser) )*(?:ext|extension|browser helper|browser panel|side panel|estensione|aiutante(?: nel browser)?|assistant de navigateur|extension du navigateur|ayudante del navegador|extension del navegador)", OPENS = "(?:open|start|launch|show|use|apri|avvia|usa|ouvre|lance|utilise|abre|inicia)";
  const OPEN_HELPER = new RegExp(`${LEAD}${OPENS}(?: up)? ${HELPER}(?: (?:please|now|for me|per favore|ora|s il te plait|maintenant|por favor|ahora))*$`);
  const PLAN_POSTS = new RegExp(`${LEAD}(?:(?:plan|schedule|programma|pianifica|programme|planifie|programa|planifica) (?:[a-z0-9]+ ){0,4}?(?:posts?|post|publications|publicaciones)(?= |$)).*\\b(?:facebook|fb|instagram|insta|ig)\\b`);
  const FILL_FORM = new RegExp(`${LEAD}(?:fill|complete|do|compila|compilami|remplis|rellena|completa)(?= )`);
  // Work on DanzStak or the web he can do himself in the browser (owner 27 Dec 2026: "users should be able to drive a lot of the functions of danzstak from
  // the sigmund chatbot"). Offered under his answer, never in its place.
  const DO_IT = new RegExp(`${LEAD}(?:do (?:it|this|that)|fallo tu|fallo|fais le|hazlo)(?: (?:for me|now|please|per me|ora|pour moi|maintenant|por mi|ahora))*$`);
  const DO_JOB = new RegExp(`${LEAD}(?:i (?:want|need) (?:you )?to |help me )?(?:add|put|set up|create|make|build|update|change|edit|fill|apply|enter|plan|list|sell|register|find|open|go to|aggiungi|metti|crea|prepara|aggiorna|cambia|modifica|compila|candidami|pianifica|vendi|trova|apri|vai|ajoute|mets|cree|prepare|modifie|remplis|postule|planifie|vends|trouve|ouvre|va|anade|pon|haz|actualiza|edita|rellena|solicita|planifica|vende|encuentra|busca|abre|ve) .*\\b(?:gigs?|shows?|calendar|epk|profile|shop|store|merch|flyer|track ?list|set ?list|run|tour|festivals?|clubs?|application|form|newsletter|press release|story|royalt(?:y|ies)|trademark|page|site|concerto|concerti|calendario|profilo|negozio|locandina|scaletta|festival|modulo|candidatura|comunicato|pagina|sito|concert|concerts|calendrier|profil|boutique|affiche|candidature|formulaire|communique|site|concierto|conciertos|perfil|tienda|cartel|solicitud|formulario|comunicado|sitio)\\b`);
  const jobFor = said => { const plain = plainAsk(said); if (plain.length > 300) return ""; if (DO_IT.test(plain)) return [...history].reverse().find(turn => turn.role === "member" && !DO_IT.test(plainAsk(turn.text)))?.text.slice(0, 300) || ""; return DO_JOB.test(plain) ? String(said).slice(0, 300) : ""; };
  // His page in the Chrome Web Store (public since 27 Dec 2026; the address is sigmund-store.js's). Under an answer that names the store, and only where Chrome can add it.
  const CHROME_STORE = "https://chromewebstore.google.com/detail/sigmund-by-danzstak/ceoclppblknajicldpimkajbgdodogon", chromeHere = () => /Chrome\//.test(navigator.userAgent) && !/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  function storeButton(item) { const row = el("div", "sigmund-drive-pick"), go = el("a", "sigmund-drive-button sigmund-chrome-add", say().chromeAdd); go.href = CHROME_STORE; go.target = "_blank"; go.rel = "noopener noreferrer"; row.append(go); item.append(row); list.scrollTop = list.scrollHeight; }
  // The one next job, under an answer about getting started (sigmund-first-job.mjs): start the EPK, or open it at what is missing.
  function firstButton(item, next) {
    const start = next.job === "start"; if (!start && !["draft", "finish"].includes(next.job)) return;
    const row = el("div", "sigmund-drive-pick"), go = el(start ? "button" : "a", "sigmund-drive-button sigmund-first-job", start ? say().firstStart : say().firstOpen);
    if (start) { go.type = "button"; go.addEventListener("click", () => { if (!busy) { go.disabled = true; driveNow("epk"); } }); }
    else go.href = next.job === "draft" ? "/epk.html" : `/epk.html?${/^[a-f0-9]{10}$/.test(next.epk || "") ? `epk=${next.epk}&` : ""}next=${/^[a-z]+$/.test(next.missing || "") ? next.missing : "publish"}`;
    row.append(go); item.append(row); list.scrollTop = list.scrollHeight;
  }
  const helperHere = () => Boolean(document.documentElement.dataset.sigmundOpens);
  function helperJob(text) {
    const link = /https:\/\/[^\s<>"]+/.exec(String(text))?.[0].replace(/[),.;!?]+$/, "") || "", said = plainAsk(String(text).replace(link, " ")); if (said.length > 200) return null;
    if (link) return helperHere() && !/^https:\/\/(?:www\.)?danzstak\.com\//i.test(link) && (FILL_FORM.test(`${said} `) || OPEN_HELPER.test(said)) ? { job: "form", to: link } : null;
    return OPEN_HELPER.test(said) || helperHere() && PLAN_POSTS.test(said) ? { job: "posts", to: "" } : null;
  }
  function offerHelper({ job, to, found = false, ask = "" }) {
    const words = say();
    if (!helperHere()) { const can = chromeHere(), item = bubble("sigmund", can ? words.helperNone : words.helperElse); if (can) storeButton(item); return; }
    const item = bubble("sigmund", job === "do" ? words.helperJob : job === "form" ? words.helperForm : words.helperPosts), row = el("div", "sigmund-drive-pick"), go = el("button", "sigmund-drive-button sigmund-helper", job === "do" ? words.helperDo : words.helperOpen); go.type = "button";
    // Straight from the tap, with nothing waited for: Chrome opens the panel for a real tap only.
    go.addEventListener("click", () => {
      const done = ok => { clearTimeout(timer); window.removeEventListener("message", heard); setStatus(ok ? "" : words.helperFailed); if (ok && job === "do") shut(false); }, timer = setTimeout(() => done(false), 4000);
      const heard = event => { if (event.source === window && event.origin === location.origin && event.data?.type === "danzstak:sigmund-opened") done(event.data.ok === true); };
      window.addEventListener("message", heard); window.postMessage({ type: "danzstak:sigmund-open", job, to, ask }, location.origin);
    });
    if (found) item.append(el("p", "sigmund-sure", new URL(to).hostname.replace(/^www\./, ""))); // which site, before the tap
    row.append(go); item.append(row); list.scrollTop = list.scrollHeight;
  }
  // "sigmund should open uspto and search the name" (owner 26 Dec 2026): their page takes no name in its address, so the tap copies it and opens the search.
  function offerNameSearch(name) {
    const item = bubble("sigmund", `\u201c${name}\u201d`), row = el("div", "sigmund-drive-pick"), go = el("a", "sigmund-drive-button sigmund-name-search", say().nameSearch);
    go.href = "https://tmsearch.uspto.gov/search/search-information"; go.target = "_blank"; go.rel = "noopener noreferrer";
    go.addEventListener("click", () => { navigator.clipboard?.writeText(name).catch(() => {}); }); // no clipboard: the name stands above the button
    const sheet = el("a", "sigmund-drive-button sigmund-name-search sigmund-name-sheet", say().nameSheet); sheet.href = `/trademark.html#name=${encodeURIComponent(name)}`; // to file: their answers, to copy (spec 85)
    row.append(go, sheet); item.append(row); list.scrollTop = list.scrollHeight;
  }
  const asksForFlyer = text => { const said = plainAsk(text); return said.length <= 600 && FLYER.test(said); };
  const asksToPostGig = text => { const said = plainAsk(text); return said.length <= 2000 && POST_GIG.test(said) && !/\b(?:calendar|calendario|calendrier|agenda|diary)\b/.test(said); }; // their own calendar is not a call for bands
  // This panel's own Back step has to finish before his working panel opens with one.
  function leaveFor(go) {
    let gone = false; const once = () => { if (gone) return; gone = true; go(); };
    setTimeout(() => { window.addEventListener("popstate", () => setTimeout(once, 0), { once: true }); shut(false); setTimeout(once, 400); }, 700);
  }
  const startsFix = (id, asked, address) => leaveFor(() => {
    if (window.danzstakSigmundFix) { window.danzstakSigmundFix.start(id, asked); return; }
    try { sessionStorage.setItem("danzstakSigmundFix", JSON.stringify({ id, ask: asked })); } catch { /* the chat says which fixes */ }
    location.assign(address);
  });
  const outOfTurns = fixes => { const words = say(), wait = window.danzstakAiWait?.(fixes.nextAt) || ""; bubble("sigmund", window.danzstakTranslate?.(wait) || wait || words.down); };
  const paidFirst = (line, label, href) => { const item = bubble("sigmund", line), row = el("div", "sigmund-roast-pick"), see = el("a", "sigmund-join", label); see.href = href; row.append(see); item.append(row); list.scrollTop = list.scrollHeight; };
  async function fixProfile(question) {
    const words = say(); busy = true; sendButton.disabled = true; picking = null;
    const { status: code, data } = await call("/sigmund?profile=1", { timeout: 15000 });
    busy = false; sendButton.disabled = false;
    if (code !== 200 || !data.fixes) { bubble("sigmund", code === 0 ? words.offline : words.down).classList.add("sigmund-error"); return; }
    if (!data.fixes.owned) { paidFirst(words.profilePaid, words.profileSee, "/profile.html?sigmund=drive"); return; }
    if (data.fixes.usesLeft === 0) { outOfTurns(data.fixes); return; }
    bubble("sigmund", words.profileOn); startsFix("profile", question, "/profile.html?sigmund=fix");
  }
  const epkName = epk => epk.artistName && epk.label && epk.label !== epk.artistName ? `${epk.artistName}: ${epk.label}` : epk.label || epk.artistName || "EPK";
  // The EPK the words name ("epk2", "the festival one"): only when they fit exactly one.
  const FILLER = new Set("the and for this that these those can you please fix roast make epk epks press kit kits with from into sigmund now edit change update rewrite improve correct bio".split(" "));
  function namedEpk(text, epks) {
    const squash = value => plainAsk(value).replace(/ /g, "");
    for (const word of plainAsk(text).split(" ")) {
      if (word.length < 3 || FILLER.has(word)) continue;
      const fits = epks.filter(epk => squash(`${epk.label || ""} ${epk.link || ""}`).includes(word));
      if (fits.length === 1) return fits[0];
    }
    return null;
  }
  let picking = null; // the list on screen: { kind, epks, ask }, so its name can be typed instead of tapped
  function startFix(epk, asked) {
    const words = say(); picking = null;
    bubble("sigmund", words.fixOn.replace("{name}", epk.name || epkName(epk)));
    startsFix(epk.id, asked, `/epk.html?epk=${encodeURIComponent(epk.id)}&sigmund=fix`);
  }
  const chooseEpk = (kind, epk, asked) => { picking = null; if (kind === "fix") startFix(epk, asked); else void send(`${say().roastMine}: ${epkName(epk)}`, { roast: epk.id }); };
  async function offerEpks(kind, question) {
    const words = say(), roasted = kind === "fix" ? lastRoasted() : null; busy = true; sendButton.disabled = true;
    const { status: code, data } = await call("/sigmund?epks=1", { timeout: 15000 });
    busy = false; sendButton.disabled = false;
    if (code !== 200 || !Array.isArray(data.epks)) { bubble("sigmund", code === 0 ? words.offline : words.down).classList.add("sigmund-error"); return; }
    if (kind === "fix" && data.epks.length && !data.fixes?.owned) { // it comes with the paid AI EPK: say so, with the way there
      paidFirst(words.fixPaid, words.fixSee, "/epk.html?sigmund=drive"); return;
    }
    if (kind === "fix" && data.fixes?.usesLeft === 0) { outOfTurns(data.fixes); return; }
    const epks = data.epks, known = namedEpk(question, epks) || (roasted && epks.find(epk => epk.id === roasted.id)) || (kind === "fix" && epks.length === 1 ? epks[0] : null);
    if (known) { chooseEpk(kind, known, question); return; }
    const item = bubble("sigmund", !epks.length ? words.roastNone : kind === "fix" ? words.fixWhich : words.roastWhich), rows = el("div", "sigmund-roast-pick");
    if (!epks.length) { const make = el("a", "sigmund-join", words.roastMake); make.href = "/epk.html"; rows.append(make); }
    picking = epks.length ? { kind, epks, ask: question } : null;
    for (const epk of epks) {
      const pick = el("button", "sigmund-saved-open", epkName(epk));
      pick.type = "button"; const when = new Date(epk.updatedAt), date = Number.isNaN(when.getTime()) ? "" : ` · ${when.toLocaleDateString(language(), { day: "numeric", month: "short", year: "numeric" })}`;
      pick.append(el("span", "sigmund-saved-date", `${epk.published ? words.roastOut : words.roastDraft}${date}`));
      pick.addEventListener("click", () => { if (!busy) chooseEpk(kind, epk, question); });
      rows.append(pick);
    }
    item.append(rows); list.scrollTop = list.scrollHeight;
  }
  // Under a roast: he makes the fixes himself.
  function fixButton(item, epk) {
    if (!epk?.id || !epk.canFix || epk.fixed) return item; // owner: only with a paid AI EPK
    const row = el("div", "sigmund-drive-pick"), go = el("button", "sigmund-drive-button sigmund-fix-now", say().fixNow); go.type = "button";
    go.addEventListener("click", () => { if (!busy) { go.disabled = true; startFix(epk, ""); } }); row.append(go, el("span", "sigmund-fix-cost", say().fixCost)); item.append(row); return item;
  }
  function offerClear() {
    const words = say(), item = bubble("sigmund", words.clearAsk), row = el("div", "sigmund-drive-pick"), clear = el("button", "sigmund-drive-button sigmund-clear", words.clearNow);
    clear.type = "button";
    clear.addEventListener("click", async () => {
      if (busy) return;
      busy = true; clear.disabled = true;
      const { status: code } = state?.memory ? await call("/sigmund/forget", { method: "POST", body: JSON.stringify({ chat: true }) }) : { status: 200 };
      busy = false;
      if (code === 200) { history.length = 0; told = null; renderStart(); if (!input.disabled) { setStatus(words.cleared); input.focus(); } }
      else { clear.disabled = false; setStatus(code === 0 ? words.offline : words.down); }
    });
    const save = el("button", "sigmund-drive-button sigmund-save", words.saveFirst); save.type = "button";
    save.addEventListener("click", async () => { save.disabled = true; await saveChat(); if (state?.saved?.length) item.scrollIntoView({ block: "nearest" }); else save.disabled = false; });
    row.append(clear); if (state?.memory && history.length) row.append(save);
    item.append(row); list.scrollTop = list.scrollHeight;
  }

  // A message to one person (sigmund-tell-chat.mjs on the server): who it went to, and what waits for a tap. Send it, or the one they mean, goes out as it stands there.
  let told = null; const newOrder = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  function tellButtons(item, tell) {
    told = tell.last || null; const go = Array.isArray(tell.go) ? tell.go : [], places = Array.isArray(tell.places) ? tell.places : []; if (!go.length && !places.length && !tell.open) return;
    const row = el("div", "sigmund-drive-pick"), order = newOrder(), all = [];
    for (const { id, name, label, text } of go) {
      const one = el("button", "sigmund-drive-button sigmund-tell-go", label); one.type = "button"; all.push(one);
      one.addEventListener("click", async () => { if (busy) return; for (const other of all) other.disabled = true; bubble("member", label); await send(label, { sendTo: { id, text, said: `${label}${label.includes(name) ? "" : ` (${name})`}` }, order }); });
      row.append(one);
    }
    for (const place of places) { const one = el("button", "sigmund-drive-button sigmund-tell-go", place); one.type = "button"; all.push(one); one.addEventListener("click", async () => { if (busy) return; for (const other of all) other.disabled = true; bubble("member", place); await send(place); }); row.append(one); }
    if (tell.open) { const link = el("a", "sigmund-drive-button", tell.open); link.href = "/messages.html"; row.append(link); }
    item.append(row); list.scrollTop = list.scrollHeight;
  }

  // The clubs he found, as rows they tap (sigmund-run.mjs on the server). "Write these" opens The Stage with exactly those, their towns and their days;
  // "Plan my run" opens the tour planner filled in. Nothing is sent from here.
  let runNow = null;
  const WRITE_THESE = /^(?:(?:ok|okay|yes|yeah|go|si|oui|vale) )?(?:write|scrivi|ecris|ecrire|escribe|escribir)(?: (?:to|a|aux?))? (?:these|them|those|questi|loro|ceux la|ceux ci|estos|ellos)$/;
  function runList(item, run) {
    const words = say(), clubs = Array.isArray(run?.clubs) ? run.clubs : [], towns = Array.isArray(run?.towns) ? run.towns : [], days = { ...(run?.from ? { from: run.from, to: run.to } : {}) }; if (!clubs.length && !towns.length) return;
    if (run.from) try { sessionStorage.setItem("danzstak_run_told", JSON.stringify({ towns, ...days })); } catch { /* the links carry it */ }
    const box = el("div", "sigmund-run"), rows = el("ul", "sigmund-run-list"), chosen = new Set(), foot = el("div", "sigmund-drive-pick"), write = el("button", "sigmund-drive-button sigmund-run-write", words.runWrite); write.type = "button"; write.disabled = true;
    const paint = () => { write.disabled = !chosen.size; write.textContent = chosen.size ? `${words.runWrite} (${chosen.size})` : words.runWrite; };
    for (const club of clubs) {
      const row = el("li"), pick = el("button", "sigmund-run-club"), text = el("span", "sigmund-run-words"); pick.type = "button"; pick.dataset.noTranslate = ""; pick.setAttribute("aria-pressed", "false"); pick.disabled = !club.mail;
      text.append(el("strong", "", club.name), el("small", "", [club.town, club.books, club.mail ? club.checked ? words.runChecked : "" : words.runNone].filter(Boolean).join(" · "))); pick.append(el("span", "sigmund-run-tick"), text);
      pick.addEventListener("click", () => { const on = !chosen.has(club.key); if (on) chosen.add(club.key); else chosen.delete(club.key); pick.setAttribute("aria-pressed", String(on)); paint(); }); row.append(pick); rows.append(row);
    }
    const go = address => leaveFor(() => { location.assign(address); }), some = clubs.some(club => club.mail);
    write.addEventListener("click", () => { if (busy || !chosen.size) return; write.disabled = true; go(`/booking-selections.html#${new URLSearchParams({ run: [...chosen].join(","), ...(towns[0] ? { start: towns[0] } : {}), ...days })}`); });
    if (some) foot.append(write);
    if (towns.length && (run.from || towns.length > 1)) { const plan = el("button", "sigmund-saved-open sigmund-run-plan", words.runPlan); plan.type = "button"; plan.addEventListener("click", () => { if (!busy) go(`/booking.html#${new URLSearchParams({ plan: towns.join("|"), ...days })}`); }); foot.append(plan); }
    if (some) box.append(el("p", "sigmund-run-tap", words.runTap)); if (clubs.length) box.append(rows); box.append(foot); if (some) box.append(el("p", "sigmund-run-tap", words.runCost));
    item.append(box); runNow = { write, chosen }; list.scrollTop = Math.max(0, item.offsetTop - 12);
  }

  let askedWhich = false;
  function driveNow(product) {
    const words = say(), names = words.driveNames || EN.driveNames;
    askedWhich = !product;
    if (!product) {
      const item = bubble("sigmund", words.driveWhich || EN.driveWhich), row = el("div", "sigmund-drive-pick");
      for (const name of window.danzstakSigmundDrive.products) { const pick = el("button", "sigmund-drive-button", names[name]); pick.type = "button"; pick.addEventListener("click", () => driveNow(name)); row.append(pick); }
      item.append(row); list.scrollTop = list.scrollHeight; return;
    }
    bubble("sigmund", `${names[product]}. ${words.driveOn || EN.driveOn}`);
    // This panel's own Back step has to finish before his building panel opens with one.
    let gone = false; const go = () => { if (gone) return; gone = true; window.danzstakSigmundDrive.go(product); };
    setTimeout(() => { window.addEventListener("popstate", () => setTimeout(go, 0), { once: true }); shut(false); setTimeout(go, 400); }, 500);
  }
  async function ask() {
    const question = input.value.trim();
    if (!question || busy) return;
    const words = say(), wanted = formAsk; formAsk = "";
    if (wanted && question.startsWith(wanted.slice(0, 40)) && !picked.length) { await send(question, {}, true); return; } // a box of a form: never read as a job for one of his tools
    if (runNow?.chosen.size && !picked.length && WRITE_THESE.test(plainAsk(question))) { input.value = ""; resize(); runNow.write.click(); return; }
    // "You drive" isn't a question: he builds the product, and none of the day's questions is used (sigmund-drive.js).
    const drive = picked.length ? null : window.danzstakSigmundDrive?.read(question, { waiting: askedWhich });
    if (drive) { input.value = ""; resize(); bubble("member", question); driveNow(drive.product); return; }
    if (!picked.length && state?.memory && asksToSave(question)) { input.value = ""; resize(); bubble("member", question); await saveChat(); return; }
    if (!picked.length && asksToClear(question)) { input.value = ""; resize(); bubble("member", question); offerClear(); return; }
    if (!picked.length && asksToRoast(question)) { input.value = ""; resize(); bubble("member", question); await offerEpks("roast", question); return; }
    const helper = picked.length ? null : helperJob(question); if (helper) { input.value = ""; resize(); bubble("member", question); offerHelper(helper); return; }
    if (!picked.length && helperHere() && DO_IT.test(plainAsk(question)) && jobFor(question)) { const wanted = jobFor(question); input.value = ""; resize(); bubble("member", question); offerHelper({ job: "do", to: "", ask: wanted }); return; }
    if (!picked.length && state?.flyers === true && asksForPack(question)) { input.value = ""; resize(); bubble("member", question); bubble("sigmund", say().packOn); leaveFor(() => location.assign("/show-pack.html")); return; }
    if (!picked.length && state?.flyers === true && asksForFlyer(question)) { try { sessionStorage.setItem("danzstak_flyer_words", question.slice(0, 600)); } catch { /* they fill it in */ } input.value = ""; resize(); bubble("member", question); bubble("sigmund", say().flyerOn); leaveFor(() => location.assign("/flyer.html")); return; }
    if (!picked.length && asksToPostGig(question)) { try { if (question.trim().split(/\s+/).length > 5) sessionStorage.setItem("danzstak_gig_words", question.slice(0, 2000)); } catch { /* they type it again */ } input.value = ""; resize(); bubble("member", question); bubble("sigmund", say().gigOn); leaveFor(() => location.assign("/post-gig.html")); return; }
    if (!picked.length && asksForFacebook(question)) { input.value = ""; resize(); bubble("member", question); bubble("sigmund", say().facebookOn); leaveFor(() => location.assign("/social-pages.html")); return; }
    if (!picked.length && asksToCheckProfile(question)) { input.value = ""; resize(); bubble("member", question); bubble("sigmund", say().checkOn); leaveFor(() => { if (window.danzstakProfileCheck && /^\/profile(\.html)?\/?$/.test(location.pathname) && !new URLSearchParams(location.search).get("member")) window.danzstakProfileCheck.start(); else location.assign("/profile.html?sigmund=check"); }); return; }
    if (!picked.length && asksToFixProfile(question)) { input.value = ""; resize(); bubble("member", question); await fixProfile(question); return; }
    if (!picked.length && asksToFix(question)) { input.value = ""; resize(); bubble("member", question); await offerEpks("fix", question); return; }
    const picks = !picked.length && picking && question.length <= 60 ? namedEpk(question, picking.epks) : null;
    if (picks) { input.value = ""; resize(); bubble("member", question); chooseEpk(picking.kind, picks, picking.ask); return; }
    await send(question);
  }
  let formAsk = "";
  async function send(question, extra = {}, toPaste = false) {
    const words = say();
    askedWhich = false; picking = null;
    busy = true; input.value = ""; sendButton.disabled = true; resize();
    const attached = extra.roast ? [] : picked.slice();
    bubble("member", attached.length ? `${question}\n📎 ${attached.map(entry => entry.file.name || "file").join(", ")}` : question);
    const thinking = bubble("sigmund", words.thinking); thinking.classList.add("sigmund-thinking"); thinking.setAttribute("aria-busy", "true");
    setStatus("");
    let keys = [];
    if (attached.length) {
      thinking.querySelector(".sigmund-text").textContent = words.sending;
      const sent = await upload(words);
      if (sent.error) {
        thinking.remove(); busy = false; sendButton.disabled = false; input.value = question;
        bubble("sigmund", sent.error).classList.add("sigmund-error");
        if (sent.status === 403) { if (state) state.files = null; renderChipsOff(); }
        input.focus(); return;
      }
      keys = sent.keys; picked = []; renderChips();
      thinking.querySelector(".sigmund-text").textContent = words.thinking;
    }
    const { status: code, data } = await call("/sigmund/chat", { method: "POST", timeout: attached.length ? 90000 : 45000, body: JSON.stringify({ ...(keys.length ? { files: keys } : {}), order: newOrder(), ...(told ? { told } : {}), ...extra, question, history: history.slice(-8).map(({ role, text }) => ({ role, text })), language: language(), timeZone: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch { return ""; } })() }) });
    thinking.remove();
    busy = false; sendButton.disabled = false;
    if (code === 200 && data.answer) {
      history.push({ role: "member", text: question }, { role: "sigmund", text: data.answer, confidence: data.confidence || "", sources: data.sources || [], cards: data.cards || [], ...(data.epk?.id ? { epk: data.epk } : {}) });
      const said = bubble("sigmund", data.answer, data.sources, data.cards, data.confidence); fixButton(said, data.epk);
      if (toPaste) { const copy = el("button", "sigmund-drive-button", words.copy); copy.type = "button"; copy.addEventListener("click", async () => { try { await navigator.clipboard.writeText(data.answer); copy.textContent = words.copied; } catch { copy.textContent = words.copy; } }); said.append(copy); }
      if (/Chrome Web Store/i.test(data.answer) && chromeHere()) storeButton(said);
      if (data.tell) tellButtons(said, data.tell); else if (told?.wait) told = null; if (data.first) firstButton(said, data.first);
      runNow = null; if (data.run) runList(said, data.run);
      if (helperHere() && /^https:\/\//.test(data.form || "")) offerHelper({ job: "form", to: data.form, found: true }); // the form he found himself
      else if (helperHere() && !data.mark && !data.first && !data.tell && !data.run && jobFor(question)) offerHelper({ job: "do", to: "", ask: jobFor(question) });
      if (data.mark) offerNameSearch(String(data.mark));
      if (state) { state.asksLeftToday = data.asksLeftToday; if (Array.isArray(data.notes)) state.notes = data.notes; if (state.files && keys.length) state.files.leftToday = Math.max(0, (state.files.leftToday || 0) - keys.length); }
      setStatus(Number.isFinite(data.asksLeftToday) ? leftWords(data.asksLeftToday) : "");
    } else {
      if (code === 401) { state = { signedOut: true }; renderStart(); return; }
      bubble("sigmund", data.error || (code === 0 ? words.offline : words.down)).classList.add("sigmund-error");
      if (code === 429) { input.disabled = true; sendButton.disabled = true; setStatus(leftWords(0)); }
      else if (!extra.roast) input.value = question;
      if (keys.length && code !== 429) { picked = attached; renderChips(); } // the files are there still: ask again with them
    }
    if (!input.disabled) input.focus();
  }

  function renderChipsOff() { picked = []; renderChips(); if (attachBox) { attachBox.hidden = true; fileInput.disabled = true; } }

  function resize() { input.style.height = "auto"; input.style.height = `${Math.min(input.scrollHeight, 140)}px`; }

  function build() {
    const words = say();
    dialog = el("dialog", "sigmund-panel");
    dialog.setAttribute("aria-labelledby", "sigmundTitle");
    dialog.innerHTML = `<div class="sigmund-head"><span class="sigmund-avatar">${FACE}</span><div class="sigmund-who"><h2 id="sigmundTitle"></h2><p></p></div><a class="sigmund-close sigmund-server-link" href="/sigmund-server.html" aria-label="Sigmund Server" title="Sigmund Server" hidden><svg width="22" height="22" viewBox="0 0 256 256" aria-hidden="true"><path fill="currentColor" d="M232 168h-8V72a24 24 0 0 0-24-24H56a24 24 0 0 0-24 24v96h-8a8 8 0 0 0-8 8v16a24 24 0 0 0 24 24h176a24 24 0 0 0 24-24v-16a8 8 0 0 0-8-8ZM48 72a8 8 0 0 1 8-8h144a8 8 0 0 1 8 8v96H48Zm176 120a8 8 0 0 1-8 8H40a8 8 0 0 1-8-8v-8h192Z"/></svg></a><button type="button" class="sigmund-close sigmund-memory-button" hidden>${MEMORY}</button><button type="button" class="sigmund-close sigmund-close-x">${CLOSE}</button></div><ol class="sigmund-list" aria-live="polite"></ol><ul class="sigmund-chips" hidden></ul><form class="sigmund-form"><label class="sigmund-attach" hidden>${CLIP}<input type="file" class="sigmund-file" multiple accept=".pdf,.txt,.md,.markdown,.csv,.jpg,.jpeg,.png,.webp,application/pdf,text/plain,text/markdown,text/csv,image/jpeg,image/png,image/webp" disabled></label><label class="sigmund-hidden" for="sigmundInput"></label><textarea id="sigmundInput" rows="1" maxlength="1000" enterkeyhint="send"></textarea><button type="submit" class="sigmund-send">${SEND}</button></form><p class="sigmund-status" role="status"></p><p class="sigmund-note"></p>`;
    dialog.querySelector("h2").textContent = words.title;
    dialog.querySelector(".sigmund-who p").textContent = words.role;
    const close = dialog.querySelector(".sigmund-close-x");
    const remember = dialog.querySelector(".sigmund-memory-button"); remember.setAttribute("aria-label", words.memory); remember.title = words.memory;
    remember.addEventListener("click", () => (dialog.classList.contains("sigmund-memory-on") ? renderStart() : renderMemory())); close.setAttribute("aria-label", words.close); close.title = words.close;
    list = dialog.querySelector(".sigmund-list"); input = dialog.querySelector("textarea"); sendButton = dialog.querySelector(".sigmund-send"); status = dialog.querySelector(".sigmund-status");
    input.placeholder = words.ask; dialog.querySelector("label.sigmund-hidden").textContent = words.ask;
    sendButton.setAttribute("aria-label", words.send); sendButton.title = words.send;
    dialog.querySelector(".sigmund-note").textContent = words.note;
    attachBox = dialog.querySelector(".sigmund-attach"); fileInput = dialog.querySelector(".sigmund-file"); chips = dialog.querySelector(".sigmund-chips");
    attachBox.setAttribute("aria-label", words.attach); attachBox.title = words.attach; fileInput.setAttribute("aria-label", words.attach);
    fileInput.addEventListener("change", () => { const files = [...(fileInput.files || [])]; fileInput.value = ""; void pick(files); });
    dialog.querySelector("form").addEventListener("submit", event => { event.preventDefault(); void ask(); });
    input.addEventListener("input", resize);
    input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing && matchMedia("(hover: hover)").matches) { event.preventDefault(); void ask(); } });
    close.addEventListener("click", () => shut(false));
    // A file picker the member backs out of sends its own "cancel" up here: only the panel's own one (Escape, Back) closes it.
    dialog.addEventListener("cancel", event => { if (event.target !== dialog) return; event.preventDefault(); shut(false); });
    dialog.addEventListener("click", event => { if (event.target === dialog) shut(false); }); // the dimmed page beside the panel
    // A swipe down from the panel's head closes it on a phone.
    const head = dialog.querySelector(".sigmund-head");
    let startY = null;
    head.addEventListener("touchstart", event => { startY = event.touches[0].clientY; }, { passive: true });
    head.addEventListener("touchend", event => { if (startY != null && event.changedTouches[0].clientY - startY > 70) shut(false); startY = null; }, { passive: true });
    window.addEventListener("popstate", () => shut(true));
    document.body.append(dialog);
  }

  let opener = null;
  function open(from) {
    if (!dialog) build();
    if (dialog.open) return;
    opener = from || document.activeElement;
    dialog.showModal();
    document.documentElement.classList.add("sigmund-open");
    renderStart();
    void loadState();
    if (!input.disabled) input.focus();
    try { window.history.pushState({ dsSigmund: true }, ""); pushed = true; } catch { pushed = false; }
  }
  function shut(fromHistory) {
    if (!dialog?.open) return;
    dialog.close();
    document.documentElement.classList.remove("sigmund-open");
    opener?.focus?.();
    if (!fromHistory && pushed) { pushed = false; window.history.back(); }
    pushed = false;
  }

  function button() {
    const words = say(), node = el("button", "sigmund-button");
    node.type = "button";
    node.innerHTML = FACE;
    node.setAttribute("aria-label", words.ask); node.title = words.ask;
    node.addEventListener("click", () => open(node));
    return node;
  }

  // Right of the search: Mix's box, the profile's box, or the search every other bar gets (top-search.js).
  // Where his face goes: just before the top bar's SYNC (phones hide that SYNC, the bottom tabs hold it: sigmund.css);
  // on the profile after the search box (on phones sigmund.css moves him to the far right, after the bell). Anywhere else, after the search box.
  function place() {
    if (document.querySelector(".sigmund-button")) return true;
    const mark = () => { document.body.classList.add("ds-has-sigmund"); return true; };
    const sync = document.querySelector("header.topbar > .ds-app-bar-sync, body > header.ds-app-bar .ds-app-bar-sync");
    if (sync) { sync.before(button()); return mark(); }
    const profile = document.querySelector("header.profile-app-header");
    const profileSearch = profile?.querySelector(":scope > .profile-header-search");
    if (profileSearch) { profileSearch.after(button()); return mark(); }
    return false;
  }
  // "Ask Sigmund" in his browser helper opens this page in a small window with #ask-sigmund: the chat is what the member came for.
  // With a box's question behind it ("Write it with Sigmund"), the ask is typed in for them and they press Send. The question leaves the address at once.
  const asked = () => {
    const found = /^#ask-sigmund(?:=(.{1,2000}))?$/.exec(location.hash); if (!found) return;
    let about = ""; try { about = decodeURIComponent(found[1] || "").replace(/["<>\s]+/g, " ").trim().slice(0, 200); } catch { /* not ours */ }
    if (about) window.history.replaceState(window.history.state, "", "#ask-sigmund");
    open(); if (about) { formAsk = say().formAsk.replace("{q}", () => about); input.value = formAsk; resize(); }
  };
  window.addEventListener("hashchange", asked);
  const start = () => {
    asked();
    if (place()) return;
    const observer = new MutationObserver(() => { if (place()) observer.disconnect(); });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 15000);
  };
  window.danzstakSigmund = { guide, open: () => { guided = null; open(); }, close: () => shut(false) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
