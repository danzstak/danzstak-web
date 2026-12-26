// DanzStak Help: Italian translation of help-content.en.js (same section and article ids, same blocks).
(function () {
  "use strict";
  const sections = [
    { id: "products", title: "Come funziona DanzStak", articles: [
      { id: "epk", q: "Cos'è il generatore di EPK?", a: [
        { price: "Gratis" },
        "Crea passo dopo passo il tuo press kit elettronico: bio, foto, video, uscite, concerti, stage plot e rider. Pubblicalo e condividi il link e il codice QR. Crearlo, modificarlo e inviarlo da solo è gratis, sempre." ] },
      { id: "aiEpk", q: "Cos'è l'EPK con l'AI?", a: [
        { price: "$6.30" },
        "L'AI di DanzStak trova le tue pagine (Discogs, YouTube, streaming e altro), ti chiede \"Sei tu?\" così spunti solo le tue, e scrive una bozza di EPK da tutta la tua carriera. Controlli ogni parola prima che venga pubblicato qualcosa. Include tutti i restyling con l'AI che vuoi, 3 ogni 24 ore." ] },
      { id: "aiRedesign", q: "Cos'è il restyling con l'AI?", a: [
        { price: "Gratis" },
        "L'AI riscrive e ridisegna un EPK che ha creato per te. Non cambia niente finché non l'hai controllato. È incluso nel tuo EPK con l'AI: quanti ne vuoi, 3 ogni 24 ore. Ognuno si riapre 24 ore dopo che l'hai usato, e la schermata dice quando si apre il prossimo. Non si vende da solo." ] },
      { id: "aiProfile", q: "Cos'è il profilo con l'AI?", a: [
        { price: "$6.30" },
        "L'AI prepara il tuo profilo DanzStak (copertina, foto, nome, info, fascia del negozio) dalle pagine che confermi. Prima lo controlli tu. Paghi una volta, poi fai tutte le bozze che vuoi, 3 ogni 24 ore." ] },
      { id: "aiShop", q: "Cos'è il negozio con l'AI?", a: [
        { price: "$6.30" },
        "L'AI prepara il tuo negozio e scrive fino a 10 annunci dalle tue foto e pagine. Controlli ogni annuncio prima che vada online." ] },
      { id: "shopManager", q: "Cos'è Shop Manager AI?", a: [
        { price: "$21.20" },
        "Come il negozio con l'AI, per un massimo di 250 annunci in una volta.",
        { soon: "Shop Manager AI non è ancora in vendita." } ] },
      { id: "email", q: "Quanto costa un'email di booking?", a: [
        { price: "$3.65" },
        "Dal Palco scegli locali, negozi di dischi, radio o stampa, e ognuno riceve un'email personale con un link privato al tuo EPK. Le risposte ti arrivano in SYNC.",
        "Un'email è un credito. Il credito viene usato solo quando il locale apre il tuo EPK; se non lo apre entro 30 giorni, ti torna indietro." ] },
      { id: "packs", q: "Cosa sono i pacchetti Starter, Club e Tour?", a: [
        { price: "$22.20+" },
        { list: ["Starter Pack: un EPK con l'AI e 11 email di booking, $22.20.", "Club Pack: un EPK con l'AI e 21 email di booking, $34.98.", "Tour Pack: un EPK con l'AI, 31 email di booking e il Tour Itinerary, $45.05."] },
        "Le email restano sul tuo account finché non le invii.",
        { soon: "I pacchetti non sono ancora in vendita. Le singole email di booking sì." } ] },
      { id: "trackLists", q: "Come funzionano le liste brani per i diritti?", a: [
        { price: "Gratis" },
        "Menu → Liste brani. Scrivi la serata e cosa hai suonato: titolo, artista e gli autori se li conosci. Solo una lista, mai audio.",
        "Puoi incollare una lista, scegliere un file di testo o CSV, o copiare una lista passata.",
        "Per una serata nei Paesi Bassi, DanzStak suggerisce BumaStemra. Accedi al tuo account MijnBumaStemra e invii lì la lista. DanzStak non la invia per te.",
        "Non devi essere membro di BumaStemra. Serve un account MijnBumaStemra gratuito, che non ti rende membro. I diritti vanno agli autori dei brani suonati, e DanzStak non può promettere un pagamento.",
        "Per una serata negli Stati Uniti, DanzStak suggerisce BMI. BMI Live è solo per gli autori BMI che hanno suonato alla serata, e inserisci tu i dati. Se sei con ASCAP, SESAC o un'altra società, segnalala lì.",
        "Carica la lista dal tuo software DJ: rekordbox, Serato, Traktor, Engine DJ, VirtualDJ, djay o Mixxx (TXT, CSV, M3U, M3U8, NML, XML, JSON, HTML o PLS), oppure un file Excel (XLSX). Il file viene letto sul tuo dispositivo e i file audio sono rifiutati.",
        "Salva una volta i tuoi brani in Le mie canzoni. Gli autori BMI possono usare il file del catalogo dal loro account BMI (Works Catalog, Reports, Export All to CSV). Dopo una serata tocca le canzoni che hai suonato e DanzStak le mette nell'ordine chiesto da BMI Live. A DanzStak non serve mai il tuo accesso BMI.",
        "Il giorno dopo una serata nel tuo calendario, DanzStak te lo ricorda una volta, e un'altra il terzo giorno se la lista manca. Puoi disattivarlo in fondo a Liste brani.",
        "Liste brani → Le mie canzoni → Controllo royalty confronta la lista delle tue opere presso la tua società con Le mie canzoni. La lista la scarichi o la copi tu, si legge sul tuo dispositivo e non si conserva. Vedi cosa manca, i titoli quasi uguali e i brani che puoi aggiungere. Confronta solo i titoli e non cambia niente presso la tua società."
      ] },
      { id: "royalties", q: "Come mi iscrivo per le royalty?", a: [
        { price: "Gratis" },
        "Music HQ → Royalty (è nel Menu). Qualche domanda ti mostra quali iscrizioni ti servono: ASCAP o BMI, SoundExchange, The MLC, Songtrust o la Harry Fox Agency, oppure la società del tuo Paese.",
        "Scrivi una volta i tuoi dati e le tue canzoni, con ogni autore e la sua quota. La pagina di ogni organizzazione ti dà il link al modulo, le risposte da copiare e ciò che puoi fare solo tu.",
        "Con l'estensione di Sigmund, lui mette nomi, titoli e codici nei moduli di SoundExchange e The MLC insieme a te. Le regole degli altri siti non lo permettono, o non ha potuto leggerle, quindi lì copi tu.",
        "Documento, tasse, banca, firma e Invia sono sempre tuoi. DanzStak non chiede mai codici fiscali, numeri di conto o password. Le royalty non sono mai promesse: l'iscrizione ti permette di incassare ciò che ti spetta.",
        "Una volta al giorno Sigmund cerca le tue nuove uscite su Deezer e Apple Music, dal tuo EPK pubblicato. Quando ne trova una, un avviso apre la sua chat e lui ti mostra come compilare i moduli. Puoi spegnerlo nella pagina Royalty." ] },
      { id: "postGig", q: "Come pubblico un concerto?", a: [
        { price: "Gratis" },
        "Scrivi \"pubblica un concerto\" a Sigmund, o vai su Il Palco → Bandi aperti → Pubblica un concerto. Può farlo chiunque abbia un account gratuito: un bar, un festival, un promoter, un matrimonio.",
        "Di' cosa ti serve con parole tue e Sigmund compila il modulo, oppure compilalo tu. Indichi quanto viene pagato l'artista e se deve pagare qualcosa. Sigmund lo controlla, poi entra nei bandi aperti, anche nella lista pubblica su danzstak.com/gigs.html.",
        "Le band si propongono su DanzStak. La campanella ti avvisa e leggi le proposte in Pubblica un concerto. Il tuo nome, la tua email e il telefono non si vedono mai. Chiudilo quando vuoi; dopo l'ultimo giorno si chiude da solo.",
        "Un concerto pubblicato da un membro è segnato, perché DanzStak non ha verificato chi c'è dietro. Non mandare mai soldi o dati bancari per avere una data. Se qualcosa non va, tocca Segnala." ] },
      { id: "facebookPage", q: "Sigmund può sistemare la mia Pagina Facebook?", a: [
        { price: "Gratis" },
        "Music HQ → La tua Pagina Facebook (è nel Menu). Scegli cosa deve fare la Pagina per te, poi mostrala a Sigmund: incolla quello che dice, aggiungi screenshot quando è possibile, o usa il tuo EPK. La guarda come un addetto stampa: cosa si vede per primo, cosa tenere e cosa cambiare.",
        "Scrive la riga sotto il nome, le Informazioni, un post da fissare e altri tre post. Leggili e cambia ciò che vuoi.",
        "Con la sua estensione, apri la Pagina in Chrome su un computer, tocca la casella da cambiare, poi tocca Sigmund. Lui mette le parole e può annullare. Salva o Pubblica lo tocchi tu. Senza estensione, copia ogni parte.",
        "Se vedi Collega Facebook, puoi premere Consenti una volta su Facebook. Sigmund guarda la Pagina, ti mostra ogni modifica e le fa dopo il tuo sì. Senza questo non legge la Pagina e non pubblica per te. Ogni volta usa una delle tue domande del giorno." ] },
      { id: "social", q: "Sigmund può scrivere alle persone sui social?", a: [
        { price: "Gratis" },
        "Music HQ → Messaggi social (è nel Menu). Di' per chi è e di cosa parla. Sigmund scrive un messaggio breve con le tue parole e il tuo EPK, e puoi cambiare tutto.",
        "Lo mandi tu, una persona alla volta. Con l'estensione di Sigmund, apri la chat di una persona su Facebook, TikTok o Bluesky, scrivi il suo nome e lui mette il messaggio nella casella. Sulle altre reti lo copia. Per Telegram, un link apre la chat con le parole pronte.",
        "Sigmund non tocca mai Invia, non legge le tue chat e non scrive a tutti quelli di una pagina. Si ferma a 20 al giorno, perché i social bloccano gli account che sembrano spam. Per tutti i tuoi fan insieme, manda una newsletter.",
        "Ogni messaggio che scrive usa una delle tue domande del giorno. DanzStak non conserva il messaggio né i nomi." ] },
      { id: "beforeSign", q: "Come controllo un accordo prima di firmare?", a: [
        { price: "Gratis" },
        "Chiedi a Sigmund di ogni parte che non ti convince: incolla il testo, fino a 1.000 caratteri alla volta. Te lo spiega con parole semplici e suggerisce cosa chiedere. Ogni volta usa una delle tue domande del giorno.",
        "Guarda cinque cose: costi, pagare per suonare, a chi restano i diritti, quanto dura e come uscirne.",
        "Sono suggerimenti, non un parere legale, e non ti dice mai di firmare o di non firmare. Può sfuggirgli qualcosa. Prima di firmare, fai leggere tutto a un avvocato musicale.",
        "Dargli l'intero accordo come file fa parte del Sigmund a pagamento. Non è ancora in vendita." ] },
      { id: "numbers", q: "Come funziona I miei numeri?", a: [
        { price: "Gratis" },
        "Music HQ → I miei numeri mostra i dischi venduti in 7, 30 o 90 giorni, per uscita, per formato e per giorno.",
        "I due conteggi stanno fianco a fianco e non vengono mai sommati. Bazaar conta gli ordini pagati; gli ordini di prova non contano e un rimborso completo toglie la vendita. Ai concerti è quello che scrivi tu dopo una serata, segnato come dichiarato dall'artista.",
        "Aggiungi le tue uscite, poi abbina ogni annuncio del Bazaar a una di esse. DanzStak può suggerire un abbinamento e tu dici sì. Un annuncio non ancora abbinato non viene contato.",
        "Un conteggio che nessuno ha dato appare come --, non 0. Solo tu vedi i tuoi numeri, a meno che tu metta un'uscita nella DanzStak Chart - Weekly.",
        "DanzStak Chart - Weekly è su The Signal. È spenta per ogni uscita finché non apri l'uscita in I miei numeri e la attivi. Classifica i dischi venduti nel Bazaar da venerdì a giovedì, al massimo 4 per acquirente. Le vendite che dichiari ai concerti stanno accanto e non cambiano il posto. Se in una settimana le uscite valide sono troppo poche, non c'è classifica. Puoi togliere un'uscita quando vuoi, e sparisce anche dalle settimane passate.",
        "Per gli ascolti aggiungi il tuo report: scaricalo da Spotify for Artists, DistroKid, TuneCore, CD Baby o un altro distributore con il pulsante del sito, poi scegli il file. Viene letto sul tuo dispositivo. Le colonne dei soldi non vengono mai inviate, conservate o mostrate. Controlli tutto prima di aggiungerlo, i mesi restano mesi e lo stesso report due volte non conta due volte. Ogni fonte sta per conto suo.",
        "Aggiungi il link dei tuoi video YouTube per vedere le visualizzazioni che YouTube mostra adesso. DanzStak non conserva quei numeri, non li somma e non li confronta. Quando un disco vende sul Bazaar molto più della sua settimana normale ricevi un avviso, al massimo uno al giorno; l'interruttore è su I miei numeri. Dopo l'accesso puoi chiedere a Sigmund dei tuoi numeri. Nessun altro può farlo." ] },
      { id: "signal", q: "Cos'è The Signal?", a: [
        { price: "Gratis" },
        "The Signal è la rivista musicale di DanzStak: notizie su dischi, tour e video, raccontate da chi li fa.",
        "Aprila da Menu → The Signal, o su danzstak.com/signal. Ogni membro può pubblicare gratis un articolo, che ha una sua pagina da condividere." ] },
      { id: "newsletter", q: "Come funzionano le newsletter?", a: [
        { price: "Gratis" },
        "Chiunque su DanzStak può avere una lista e mandare newsletter, con o senza EPK: gli auguri di Capodanno, un concerto, qualsiasi notizia. I fan si iscrivono alla tua lista email dal pulsante della posta sul tuo profilo, o dicono sì subito dopo averti seguito. In Music HQ → Newsletter scrivi a loro: parti da un modello (nuova uscita, concerto, date del tour, merch, grazie) o da una pagina vuota, aggiungi una riga di anteprima, fino a 4 foto, fino a 4 link ai brani, un video e un pulsante, mandati una prova e poi invia. Parte come email impaginata da \"<il tuo progetto> via DanzStak\", con il numero dell'uscita e il link di ogni fan per annullare l'iscrizione. Scrivere e inviare è gratis, una newsletter al giorno.",
        "Parti da un modello: Nuova uscita, Prossimo concerto, Date del tour, Nuovo merch, Nuovo video o Grazie. Compila qualche campo (titolo, data, link, copertina o volantino) e DanzStak scrive oggetto, riga di anteprima, messaggio, immagini e pulsante; puoi cambiare tutto prima di inviare. Salva come mio modello conserva i tuoi (fino a 12) per la prossima volta. Scegli la grafica dell'email: Backstage, Poster, Fanzine, Studio, Neon o Festival.",
        "Fattela scrivere da Sigmund per $6.30 a newsletter (gratis se hai un EPK AI), con tutte le nuove versioni che vuoi, 3 ogni 24 ore. Un'etichetta, un manager o un'agenzia che aggiungi con il suo @nomeutente può inviare per te, e vedi chi ha inviato ognuna.",
        "Vedi solo i numeri (inviate, rimbalzate, segnalate come spam), mai l'indirizzo di un fan." ] },
      { id: "tour", q: "Cosa fanno il Tour Manager e il Tour Itinerary?", a: [
        { price: "Gratis" },
        "Quando le tue proposte sono partite, il Tour Manager mostra le date offerte, in sospeso e confermate su un calendario, mette i concerti in fila sulla mappa e somma i costi. È gratis.",
        "Il Tour Itinerary ($6.30) è il libro del tour da stampare con il percorso e un foglio del giorno per ogni concerto, per tutta la band. È gratis per i tour con 20 o più concerti confermati.",
        { soon: "Il Tour Itinerary non è ancora in vendita." } ] },
      { id: "unlock", q: "Cos'è lo sblocco del contatto di un locale?", a: [
        { price: "$1.80" },
        "Mostra il contatto di booking di un locale, così puoi scrivergli direttamente." ] },
      { id: "sync", q: "Cos'è SYNC?", a: [
        { price: "Gratis" },
        "Messaggi, chiamate vocali e videochiamate tra membri, come il messenger del tuo telefono. I messaggi funzionano su qualsiasi dispositivo. Chiamate e messaggi vocali richiedono di verificare questo dispositivo una volta, con un codice via SMS al tuo telefono o un numero DS." ] },
      { id: "ds", q: "Cos'è un numero DS?", a: [
        { price: "$4.18" },
        "Per chi non vuole dare il proprio numero: un numero solo di DanzStak che verifica questo dispositivo per le chiamate SYNC. Non è un vero numero di telefono: niente SMS, niente chiamate esterne, niente chiamate di emergenza." ] },
      { id: "translate", q: "Quanto costa la traduzione di SYNC?", a: [
        { price: "$6.30+" },
        "Sottotitoli dal vivo nella tua lingua durante una chiamata SYNC. Ogni account ha 10 minuti di prova gratuiti, una sola volta. Poi: 30 minuti a $6.30, 90 minuti a $11.60 o 240 minuti a $22.20. I minuti valgono per tutte le chiamate e non scadono.",
        "I sottotitoli sono una traduzione automatica e possono sbagliare: conferma per iscritto prezzi, date e accordi. DanzStak non controlla cosa dice una traduzione.",
        { soon: "I minuti di traduzione non sono ancora in vendita, quindi dopo i 10 minuti gratuiti la traduzione dal vivo si ferma." } ] },
      { id: "bazaar", q: "Come funzionano il Bazaar e i negozi?", a: [
        { price: "6%" },
        "Ogni membro può aprire un negozio sul suo profilo, e gli articoli compaiono anche nel Bazaar. Chi compra paga il prezzo più la commissione di DanzStak (6%, più $1 sugli ordini sotto i $30). Chi vende riceve il prezzo pieno più la spedizione quando l'articolo arriva.",
        "I pagamenti sono reali: chi compra paga con carta tramite Stripe." ] },
      { id: "tickets", q: "Come funzionano i biglietti degli eventi?", a: [
        { price: "6%" },
        "Un promoter pubblica un evento con un flyer o un video di 15 secondi e vende i biglietti su DanzStak, oppure mette il link a un sito di biglietti esterno. Ogni biglietto porta il nome di chi lo compra, a meno che il promoter non lo disattivi. I soldi dei biglietti restano fermi fino a dopo il concerto. Il promoter riceve il prezzo pieno del biglietto; chi compra paga il prezzo più la commissione di DanzStak (6%, più $1 sugli ordini sotto i $30).",
        "I pagamenti sono reali: chi compra paga con carta tramite Stripe." ] },
      { id: "pivot", q: "Cos'è Pivot?", a: [
        { price: "Gratis" },
        "Porta qui post, foto e video da Facebook e da altre piattaforme con i tuoi dati scaricati, invita le tue persone, ed esporta o cancella tutto quando vuoi." ] }
    ] },
    { id: "start", title: "Per iniziare", articles: [
      { id: "what", q: "Che cos'è DanzStak?", a: [
        "DanzStak è una clubhouse digitale per la musica: gli artisti creano un press kit (un EPK), lo mandano ai locali e vengono ingaggiati. Intorno a questo ci sono un feed (Mix), messaggi e chiamate (SYNC), le Tribes, gli eventi e i negozi dei membri.",
        "I tuoi post sono mostrati in ordine di tempo. Niente viene messo in classifica, in Mix non c'è pubblicità e puoi scaricare i tuoi dati quando vuoi." ] },
      { id: "join", q: "Come mi iscrivo?", a: [
        { steps: ["Apri danzstak.com e spunta la casella per accettare i Termini di servizio e l'Informativa sulla privacy.", "Tocca Registrati e crea il tuo account con un'email e una password.", "Scegli il tuo nome e il tuo @username. Tutti li scelgono prima di usare DanzStak; devono essere unici tutti e due.", "DanzStak ti propone poi di configurare SYNC su questo dispositivo. Puoi farlo subito o toccare \"Più tardi — solo messaggi\"."] },
        "Chiunque può iscriversi. DanzStak è ancora in prova, quindi qualcosa può cambiare." ] },
      { id: "founding", q: "Cos'è il regalo per i membri fondatori?", a: [
        "I membri fondatori ricevono gratis un AI EPK e un profilo AI. Iscriviti gratis.",
        "Arriva da solo quando ti iscrivi, e lo ricevono anche i membri che erano già dentro. Te lo dice la campanella, e Mix mostra una scheda finché non crei il tuo AI EPK o chiudi la scheda.",
        "L'AI EPK include quello che include uno acquistato: i suoi restyling AI e un'email di booking." ] },
      { id: "install", q: "Come metto DanzStak sul telefono?", a: [
        { list: ["Android: apri danzstak.com in Chrome e tocca Installa per Android (oppure il menu ⋮ di Chrome, poi Installa app).", "iPhone e iPad: apri danzstak.com in Safari, tocca Condividi, poi Aggiungi alla schermata Home."] },
        "DuckDuckGo e i browser dentro Facebook, Instagram o TikTok non possono installare l'app. DanzStak mostra Apri in Chrome (Android) o Copia link (iPhone, poi incollalo in Safari).",
        "L'app si aggiorna da sola; non c'è niente da scaricare da uno store." ] },
      { id: "language", q: "Come cambio la lingua?", a: [
        "Menu → Impostazioni → Lingua. DanzStak parte nella lingua del tuo telefono, quando ce l'ha." ] },
      { id: "alerts", q: "Come ricevo le notifiche?", a: [
        "DanzStak te lo chiede una volta (\"Non perdere nessuna chiamata DanzStak\"). Tocca Attiva avvisi e consenti le notifiche quando il telefono te lo chiede.",
        "Se le hai bloccate, consenti le notifiche per danzstak.com nelle impostazioni dei siti del tuo browser. Senza notifiche, le chiamate non possono squillare quando l'app è chiusa." ] }
    ] },
    { id: "mix", title: "Mix, Dailies e The Roll", articles: [
      { id: "post", q: "Come pubblico un post?", a: [
        { steps: ["Apri Mix e tocca la casella con scritto \"A cosa stai pensando?\".", "Scrivi fino a 5.000 caratteri. Tocca Foto per aggiungere fino a 20 foto, oppure Video per un video (MP4, WebM o MOV, sotto i 100 MB).", "Scegli chi lo vede: Pubblico, Amici o Solo io. Puoi aggiungere un luogo.", "Tocca Pubblica."] },
        "Pubblica solo quello che hai fatto tu. Un video può contenere la tua musica; i file audio da soli non si possono caricare." ] },
      { id: "dailies", q: "Cosa sono i Dailies?", a: [
        "Ogni foto o video che pubblichi finisce anche nei tuoi Dailies per 24 ore. Non c'è un caricamento separato.",
        "Il tuo riquadro è il primo della striscia in cima a Mix. Toccalo per guardare i tuoi Dailies a schermo intero e scorri a sinistra o a destra. Il ciak mostra TAKE e un numero: tutti i Daily che hai pubblicato da sempre. Non scende mai." ] },
      { id: "roll", q: "Che cos'è The Roll?", a: [
        "The Roll è la striscia di video in Mix. Ogni video che pubblichi ci entra da solo e ci resta finché non lo elimini.",
        "Tocca un video per aprirlo a schermo intero, poi scorri in su o in giù. I video partono senza audio; una volta attivato l'audio, i video successivi lo tengono attivo." ] },
      { id: "cards", q: "Cosa sono le schede tra i post?", a: [
        "Dopo ogni quattro post, una scheda a turno: un articolo in vendita nel Bazaar, un nuovo EPK o un artista appena verificato, con la pagina con cui si è verificato.",
        "Cambiano ogni volta che torni. Solo articoli e pagine dei membri: mai a pagamento, mai pubblicità." ] },
      { id: "viewer", q: "Come vedo una foto o un video a schermo intero?", a: [
        "Toccalo. Scorri in su o in giù per passare alle altre foto di quel membro (da una foto) o ai suoi video (da un video). Pizzica per ingrandire una foto. Tocca ✕, scorri in giù o premi Indietro per chiudere." ] },
      { id: "react", q: "Come funzionano reazioni, commenti e salvataggi?", a: [
        "Sotto ogni post puoi reagire (Mi piace, Non mi piace, Adoro, Risata, Wow, Triste, Fuoco), commentare (fino a 2.000 caratteri) e rispondere a un commento. I commenti si vedono dal più recente o dal più vecchio, mai in classifica.",
        "Salva conserva un post per te. I video salvati vanno nella cartella Video salvati nella scheda Video del tuo profilo, le foto salvate in Foto salvate nella scheda Foto. Solo tu vedi queste cartelle. Menu → Salvati apre Video salvati. Tocca di nuovo Salvato su un post per toglierlo." ] },
      { id: "share", q: "Come condivido un post?", a: [
        "Tocca Condividi sul post. Puoi condividerlo nel tuo Mix o in una Tribe di cui fai parte, oppure copiare il link e mandarlo su SFScoop, WhatsApp, Facebook e altre app.",
        "Solo i post con visibilità Pubblico si possono condividere fuori da DanzStak. L'autore originale resta sempre indicato." ] },
      { id: "editpost", q: "Come modifico, nascondo o elimino un mio post?", a: [
        "Tocca ⋯ sul tuo post: Modifica post, Elimina post, Modifica privacy, Chi può commentare?, Fissa post, Sposta nell'archivio.",
        "Se un post è stato condiviso, quando lo elimini puoi scegliere Rimuovi da qui (solo questo posto) o Elimina ovunque (l'originale e tutte le condivisioni dentro DanzStak). Screenshot e copie fuori da DanzStak non si possono ritirare." ] },
      { id: "tag", q: "Come taggo gli amici?", a: [
        "Su un tuo post con foto o video tocca ⋯ → Tagga persone o luogo. Puoi taggare fino a 10 amici che consentono i tag. Chiunque può togliere il proprio tag." ] },
      { id: "order", q: "Perché vedo i post in quest'ordine?", a: [
        "Mix è in ordine di tempo, dal più recente. Scorrendo si caricano altri post e alla fine c'è scritto \"Sei in pari\". DanzStak non mette i post in classifica e non ti suggerisce post per farti continuare a scorrere." ] }
    ] },
    { id: "profile", title: "Il tuo profilo e gli amici", articles: [
      { id: "edit", q: "Come modifico il mio profilo?", a: [
        "Apri il tuo profilo e tocca Modifica. Puoi cambiare nome, @username, bio (160 caratteri), la tua storia, luogo, lavoro e sito web, poi tocca Salva.",
        "Tocca la copertina o la tua foto per cambiarla. Le foto possono essere JPG, PNG, WebP o GIF, fino a 15 MB." ] },
      { id: "fit", q: "La mia foto è tagliata. Come la sistemo?", a: [
        "Usa Sposta per adattare: trascina la foto con il dito e pizzica o usa il cursore per ingrandire, poi Salva. Funziona per la copertina, la foto del profilo e la foto sotto il tuo nome." ] },
      { id: "albums", q: "Come funzionano gli album?", a: [
        "Le foto e i video che pubblichi finiscono da soli in Caricamenti da cellulare o Caricamenti da computer. Nelle schede Foto e Video puoi creare i tuoi album, rinominarli, spostare le foto da uno all'altro e scegliere chi vede ogni album." ] },
      { id: "shareprofile", q: "Come condivido il mio profilo?", a: [
        "Apri il tuo profilo → Condividi. Tocca un'app (Facebook, WhatsApp, X e altre), oppure copia il link e mandalo dove vuoi. Decidi tu se la tua foto e il tuo nome compaiono nell'anteprima del link." ] },
      { id: "cleanup", q: "Come ripulisco il mio profilo?", a: [
        "Tocca Ripulisci il mio profilo in Modifica profilo, o scrivi a Sigmund \"ripulisci il mio profilo\". Guarda i tuoi post e il tuo profilo e ti mostra cosa vale la pena sistemare: i post pubblicati due o più volte, i post senza immagine (solo parole, o un link che non mostra niente), un commento che aspetta una risposta, cosa manca al tuo profilo, un post di musica che vedono solo gli amici e un concerto di cui non hai ancora parlato. Ogni voce mostra il post di cui parla.",
        "È gratis. Sigmund non elimina, non pubblica e non rende pubblico niente da solo: ogni modifica la tocchi tu, e Rimuovi ti chiede prima, anche quando ne togli diversi insieme. Finita la lista, ti propone di condividere il profilo. Fargli riscrivere bio e storia è il profilo con l'AI, e usa 1 delle sue 3 bozze ogni 24 ore." ] },
      { id: "aiprofile", q: "Che cos'è \"Scrivilo con l'AI\"?", a: [
        "Prepara una bozza della tua bio e dei dati del profilo partendo da poche domande. Controlli ogni parola prima di salvare. Paghi una volta, poi fai tutte le bozze che vuoi, 3 ogni 24 ore.",
        "Costa $6.30 una volta sola ($5 + commissione). I pagamenti sono reali: l'importo viene addebitato sulla tua carta." ] },
      { id: "friends", q: "Come aggiungo amici?", a: [
        { steps: ["Tocca la ricerca nella barra in alto, oppure Amici → Trova persone, e scrivi un nome o un @username.", "Apri il profilo e tocca Aggiungi amico.", "L'altra persona accetta o rifiuta. Le richieste che ricevi sono in cima alla tua schermata Amici."] },
        "Per invitare qualcuno che non è su DanzStak, usa l'icona della persona nella tua schermata Amici." ] },
      { id: "follow", q: "Come seguo qualcuno?", a: [
        "Apri il suo profilo e tocca l'icona della radio. Lo segui subito. L'icona diventa barre audio arancioni; toccale per smettere.",
        "Un profilo mostra le cuffie con quanti lo seguono e una radio con quanti ne segue. Toccale per vedere le liste.",
        "Seguire vale in una sola direzione, l'amicizia in due. Seguire qualcuno non ti mostra i suoi post riservati agli amici, e Mix resta in ordine dal più recente." ] },
      { id: "block", q: "Come blocco o segnalo qualcuno?", a: [
        "Sul suo profilo o nella vostra chat, scegli Blocca. Non potrà trovarti né contattarti e non viene avvisato. Puoi sbloccarlo in Impostazioni → Membri bloccati.",
        "Per segnalare un post, tocca ⋯ sul post → Segnala il post. Per tutto il resto, usa Menu → Assistenza." ] }
    ] },
    { id: "tribes", title: "Tribes", articles: [
      { id: "whatis", q: "Che cos'è una Tribe?", a: [
        "Una Tribe è una comunità intorno a una scena, una band, un locale o una causa. I membri si chiamano The Crew; chi la gestisce sono gli Elders." ] },
      { id: "joinTribe", q: "Come entro in una Tribe o la lascio?", a: [
        "Menu → Tribes → Scopri, apri una Tribe e tocca Unisciti. Per uscire, tocca l'etichetta Iscritto → Lascia la Tribe. Puoi rientrare quando vuoi." ] },
      { id: "create", q: "Come creo una Tribe?", a: [
        { steps: ["Menu → Tribes → Crea Tribe.", "Dalle un nome (da 3 a 75 caratteri) e scegli una categoria.", "Se vuoi aggiungi una breve descrizione e accetta le Regole della community.", "Tocca Crea. Sei il suo primo Elder."] },
        { soon: "Le Tribes private e nascoste non sono ancora aperte: per ora ogni Tribe è pubblica." } ] },
      { id: "postTribe", q: "Come pubblico in una Tribe?", a: [
        "Entra nella Tribe, poi usa la casella \"Scrivi qualcosa a…\" nella pagina della Tribe. Foto e video funzionano come in Mix." ] }
    ] },
    { id: "sync", title: "SYNC: messaggi e chiamate", articles: [
      { id: "chat", q: "A chi posso scrivere?", a: [
        "Ai tuoi amici e ai membri che hanno una Tribe in comune con te. Apri SYNC e tocca Avvia una nuova chat.",
        "Puoi mandare testo (2.000 caratteri), foto e video, rispondere a un messaggio, reagire, inoltrare, modificare un messaggio per 15 minuti ed eliminarlo per te o per tutti." ] },
      { id: "verify", q: "Perché devo verificare il telefono?", a: [
        "I messaggi funzionano subito. Per le chiamate vocali e le videochiamate questo dispositivo va verificato una volta, così nessuno può chiamare o rispondere al posto tuo da un altro dispositivo.",
        { steps: ["In SYNC tocca Verifica.", "Inserisci il tuo numero di cellulare e tocca Invia codice.", "Scrivi il codice di 6 cifre arrivato via SMS. Su Android può inserirsi da solo."] },
        "Il codice vale 10 minuti. Puoi chiederne un altro una volta sola, dopo 60 secondi. Il tuo numero resta privato: nessuno su DanzStak può vederlo o cercarlo." ] },
      { id: "calls", q: "Come faccio una chiamata?", a: [
        "Apri la chat e tocca Chiamata vocale o Videochiamata. Durante la chiamata hai Altoparlante, Video, Disattiva audio, Altro, Condividi e Chiudi. Puoi rimpicciolire la chiamata per continuare a usare DanzStak." ] },
      { id: "ring", q: "Perché il mio telefono non ha squillato?", a: [
        { list: ["Le notifiche devono essere consentite per DanzStak. Quando sono spente, SYNC mostra \"Attiva gli avvisi di chiamata\".", "Questo dispositivo deve essere verificato.", "DuckDuckGo e i browser dentro altre app non possono squillare quando SYNC è chiuso. Usa Chrome su Android o Safari su iPhone.", "Quando SYNC è chiuso, il telefono fa il suono delle notifiche, non una suoneria."] } ] },
      { id: "translate", q: "Come funziona la traduzione dal vivo nelle chiamate?", a: [
        { steps: ["Durante una chiamata tocca Altro → Traduzione dal vivo.", "Scegli la tua lingua e tocca Inizia.", "All'altra persona viene chiesto di consentirla. Poi ognuno legge quello che dice l'altro, nella propria lingua."] },
        "Funziona in 13 lingue. Niente di quello che viene detto viene conservato. Ogni account ha 10 minuti gratuiti, una sola volta; dopo si ferma finché i minuti non saranno in vendita.",
        "I sottotitoli sono una traduzione automatica e possono sbagliare: conferma per iscritto prezzi, date e accordi. DanzStak non controlla cosa dice una traduzione." ] },
      { id: "note", q: "Che cos'è la nota scritta in una chiamata?", a: [
        "Altro → Nota scritta manda una breve nota (280 caratteri) che compare sulla schermata di chiamata dell'altra persona. Sparisce quando la chiamata finisce." ] },
      { id: "syncapp", q: "SYNC può essere un'app a sé?", a: [
        { steps: ["Su Android: tieni premuta l'icona di DanzStak nella schermata Home.", "Nell'elenco compare SYNC. Tienilo premuto e trascinalo nella schermata Home.", "L'icona SYNC apre subito le tue chat, con lo stesso account."] },
        "Oppure, in SYNC, scegli \"SYNC come app a sé\"." ] },
      { id: "several", q: "Posso usare un solo telefono per più account?", a: [
        "Sì. Un numero di cellulare può verificare fino a 10 account DanzStak. Quando accedi con un altro account su un telefono verificato, SYNC ti chiede se usare questo telefono anche per quell'account." ] },
      { id: "inviteCall", q: "Posso chiamare qualcuno che non è su DanzStak?", a: [
        "Usa Invita un amico per mandare un link di chiamata. Funziona una volta sola, per 24 ore. Il tuo amico tocca Rispondi, si iscrive a DanzStak, verifica il telefono e viene collegato." ] },
      { id: "voice", q: "Posso mandare messaggi vocali?", a: [
        { soon: "I messaggi vocali non sono ancora aperti." } ] }
    ] },
    { id: "epk", title: "Il tuo EPK (press kit)", articles: [
      { id: "whatEpk", q: "Che cos'è un EPK?", a: [
        "Un press kit elettronico: una pagina che un locale o un promoter apre per vedere chi sei, ascoltarti e guardarti, e capire come ingaggiarti. Crearne uno su DanzStak è gratis." ] },
      { id: "build", q: "Come creo il mio EPK?", a: [
        { steps: ["Menu → Crea EPK. La guida ha cinque passi: nome, presentazione o bio, un link alla musica, una foto stampa, un contatto booking.", "Aggiungi il resto che hai: uscite, concerti, link video, file stampa, stage plot e rider.", "Scegli uno stile: Techno, Punk, Metal, House / EDM, o uno stile per feste e stagioni (Stagionale, che cambia con il calendario, Natale, Capodanno, San Valentino e altri). Cambiare stile non cambia mai le tue parole.", "Tocca Salva bozza privata quando vuoi. Una bozza non la vede nessuno."] },
        "DanzStak non ospita musica: aggiungi link a Bandcamp, SoundCloud, Spotify, YouTube e altri.",
        "Sotto Uscite, Trova le copertine dai miei link prende la copertina di ogni disco dai tuoi link di Spotify, Apple Music, Tidal, Deezer e altri. Conferma che sono tue e finiscono sulle loro uscite.", "Un'uscita con lo stesso nome di uno dei tuoi link in Ascolta ha un tasto play sulla copertina: apre il lettore del sito (Bandcamp, Spotify, Apple Music, SoundCloud, Deezer, Tidal). DanzStak non conserva mai la tua musica.",
        "Per Bandcamp, incolla il codice del suo lettore sotto Link musicali: nella pagina del disco scegli Share / Embed, poi Embed, e copia tutto il codice. Senza, il disco su Bandcamp appare come link. La copertina la aggiungi tu in File stampa.",
        "La stampa ha parlato di te? In Crea EPK, scrivi ogni citazione su una riga sotto Citazioni stampa: la citazione, la fonte e il link, separati da |. Copiala parola per parola." ] },
      { id: "verifyAct", q: "Perché non posso ancora pubblicare?", a: [
        "Un artista o una band vanno verificati prima che l'EPK diventi pubblico, così nessuno può pubblicare a tuo nome. Scegli un modo:",
        { list: ["Il tuo sito web: aggiungi il breve tag che ti dà DanzStak.", "Un codice su una pagina pubblica: incolla il codice nella bio di SoundCloud, Instagram o YouTube.", "Controllo di un editor: manda un link a un concerto in programma, alla pagina di un'etichetta o a un articolo che parla di te."] },
        "DanzStak non chiede mai un documento o un selfie. Un EPK verificato mostra \"Artista verificato su DanzStak\"." ] },
      { id: "publish", q: "Come lo pubblico e lo condivido?", a: [
        "Tocca Pubblica EPK. Ricevi un link pubblico da copiare. Nella pagina pubblica hai anche PDF stampa, PDF completo e un codice QR.",
        "Dopo la pubblicazione, le tue modifiche tornano a essere una bozza: i locali continuano a vedere l'ultima versione pubblicata finché non pubblichi di nuovo. Versioni pubblicate le elenca, e puoi ripristinarne una." ] },
      { id: "private", q: "Posso farlo vedere a qualcuno prima di pubblicarlo?", a: [
        "Sì. Crea link privato ti dà un link segreto. Chi lo ha vede tutto il kit, compresi i file privati. Copialo quando viene mostrato; puoi sostituirlo o revocarlo in qualsiasi momento." ] },
      { id: "several", q: "Posso avere più di un EPK?", a: [
        "Sì: fino a 5 per lo stesso nome d'artista (per esempio un live set e un DJ set). Usa I miei EPK → + Nuovo EPK. Ognuno ha il suo link." ] },
      { id: "fromFacebook", q: "Posso compilare il mio EPK dal download di Facebook?", a: [
        { steps: ["Su Facebook: Impostazioni → Scarica le tue informazioni. Scegli da 3 a 5 anni, o meno se pubblichi molto, e il formato JSON (va bene anche HTML, quello predefinito). Ogni file deve essere più piccolo di 2 GB. Poi scarica tutti i file .zip quando Facebook ti scrive.", "Nel Builder EPK, Inizia qui → Portalo da Facebook → Compila dal mio download di Facebook. Scegli tutti i file .zip insieme, dal telefono o dal computer.", "Il tuo dispositivo legge il download (2,5 GB richiedono circa un minuto) e capisce cosa c'è in ogni file: profilo, post sul tuo diario, post su una Pagina che gestisci, post nelle community di Facebook, album di foto ed eventi.", "L'AI legge un breve testo di quei post ed eventi e trova concerti, date in arrivo, uscite, formazione, biografia e citazioni stampa. Link musicali e video e le foto dei tuoi post li trova il tuo dispositivo.", "L'AI spunta solo i link e i video che ti rappresentano meglio, così il kit resta pulito; gli altri sono sotto Mostra altri. Spunta cosa va nel tuo EPK e tocca Aggiungi al mio EPK. Le caselle vuote si riempiono, gli elenchi ricevono solo le righe nuove e niente di quello che hai scritto cambia. Le foto entrano solo se confermi che puoi usarle. Poi controlla e Salva.", "I video che hai pubblicato dei tuoi live, del tuo sound system o di te che crei un brano: l'AI spunta anche quelli (fino a 6) e si guardano nel tuo EPK sotto Guarda. All'AI vanno solo le didascalie; i video passano dal tuo dispositivo direttamente al tuo EPK.", "L'AI guarda anche le tue foto: sceglie la tua foto stampa migliore (per una band tutta la formazione, per un DJ tu alla console) e la mette in alto nel tuo EPK, e riconosce loghi, copertine e flyer perché ognuno vada al suo posto. In File stampa, Scegli la mia foto stampa migliore fa lo stesso con le foto già nel tuo EPK."] },
        "Il download non viene mai caricato. Messaggi, amici, commenti, ricerche, accessi, pubblicità e posizione non vengono mai aperti. È gratis, 3 volte al giorno." ] },
      { id: "plot", q: "Posso aggiungere stage plot e rider tecnico?", a: [
        "Sì. Carica un PDF o una foto, oppure crea la pianta e la lista ingressi nella pagina. I DJ hanno una pianta della consolle. I rider restano privati, a meno che tu scelga di mostrarli." ] },
      { id: "aiEpk", q: "Cosa fa \"Fallo con l'AI\"?", a: [
        "Dai il nome del tuo progetto e la tua città. L'AI cerca sul web, apre e legge le pagine che trova e i link dei tuoi post di Facebook, decide quali pagine sono davvero tue (non di un altro progetto con lo stesso nome) e scrive tutto il kit. Aggiungi anche il tuo download di Facebook e userà i tuoi post ed eventi. Non devi spuntare niente; ogni sezione fatta dall'AI è segnata, così correggi ciò che è sbagliato prima di pubblicare.",
        "Include 3 riscritture, tutti i restyling che vuoi (3 ogni 24 ore) e un'email di booking.",
        "Ti mostra anche le immagini trovate sulle tue pagine: copertine dei dischi, foto e il tuo logo. Tocca quelle che non vuoi, conferma che puoi usarle, ed entrano nel tuo kit. Puoi cambiarle più tardi in File stampa.",
        "Va oltre la prima pagina: ogni disco, brano e mix a cui rimandano le tue pagine (SoundCloud, Mixcloud, Spotify, Apple Music, Deezer, Tidal, Beatport) dà la sua copertina, e ogni video che spunti dà un fotogramma.",
        "Cerca anche su YouTube e Vimeo i tuoi live set, video e canale. Quelli tuoi riempiono la sezione Video del tuo EPK, prima i live set.",
        "Cerca anche su Mixcloud e su molti negozi e siti di streaming. Per togliere una pagina sbagliata, tocca Qualcosa non va? Controlla le pagine prima della creazione.",
        "Costa $6.30 ($5 + commissione). I pagamenti sono reali: l'importo viene addebitato sulla tua carta." ] }
    ] },
    { id: "booking", title: "Il Palco", articles: [
      { id: "how", q: "Come funziona il booking?", a: [
        { steps: ["Menu → Il Palco. Scrivi dove vuoi suonare, in una frase, e tocca Pianifica il giro.", "Tocca Trova locali e aggiungi alla tua lista di booking quelli che ti piacciono.", "Apri Controlla i locali scelti. Per ogni locale applica una proposta, completala e tocca Anteprima dell'email esatta.", "Tocca Approva e invia. Ogni email contiene un link privato al tuo EPK per quel locale."] },
        "Ti serve un EPK pubblicato con un nome, una foto, una bio, un link alla musica, un video o una foto dal vivo e un contatto booking. Niente viene mai inviato senza la tua approvazione." ] },
      { id: "opencalls", q: "Dove trovo concerti a cui candidarmi?", a: [
        "Music HQ → Bandi aperti, oppure Menu → Il Palco → Bandi aperti. Ogni notte Sigmund cerca festival, locali, open mic e concorsi che cercano band e DJ, e legge ciascuno sulla pagina dell'organizzatore. Vedi la scadenza e, in rosso, quando bisogna pagare. In cima c'è la tua lista: tocca Aggiungi un concerto, o leggine uno dalla pagina di un festival con l'estensione di Sigmund, controllalo e salvalo. La vedi solo tu.",
        "Iscriviti apre la pagina dell'organizzatore, e ti candidi lì. Proporsi è gratis: Proponiti gratis scrive una breve proposta con il link del tuo EPK, la cambi come vuoi e la copia per il modulo dell'organizzatore. DanzStak non invia niente al posto tuo. Un bando esce dall'elenco quando scade o quando la sua pagina non lo mostra più." ] },
      { id: "credits", q: "Quanto costa un'email di booking?", a: [
        "Un'email di booking usa un credito. Un credito costa $3.65 tutto incluso ($2.50 più la commissione DanzStak). Tocca Compra crediti in alto nel Palco o nella tua dashboard di booking per comprarne 1, 5, 10 o 20.",
        "Se il locale non apre il tuo EPK entro 30 giorni, o l'indirizzo non è raggiungibile, il credito torna nel tuo saldo." ] },
      { id: "limits", q: "Ci sono limiti agli invii?", a: [
        { list: ["Al massimo 20 nuove proposte in 24 ore.", "Lo stesso contatto non può ricevere una nuova proposta per 30 giorni.", "Un solo sollecito per proposta, dopo 5 giorni senza risposta. Solo tu puoi inviarlo."] },
        "Così le email di DanzStak restano fuori dalle cartelle spam, e questo aiuta ogni artista." ] },
      { id: "replies", q: "Dove arrivano le risposte?", a: [
        "In SYNC, sotto Booking. Anche Music HQ mostra quante risposte sono in attesa. I locali possono rispondere senza avere un account DanzStak." ] },
      { id: "opened", q: "Come so se un locale ha guardato il mio EPK?", a: [
        "La scheda di ogni locale mostra quante volte è stato aperto il suo link privato all'EPK. DanzStak conta solo le aperture del link; non traccia se un'email è stata aperta." ] },
      { id: "unlock", q: "Che cos'è lo sblocco di un contatto?", a: [
        "L'email diretta e il telefono di alcuni locali sono nascosti. Sblocca il contatto di booking li mostra per $1.80 tutto incluso. Una volta mostrati, non è rimborsabile. Puoi sbloccare fino a 20 club in un solo ordine: la commissione si paga una volta per ordine, quindi 10 club costano $8.95." ] },
      { id: "stores", q: "Posso contattare i negozi di dischi?", a: [
        "Menu → Negozi di dischi trova i negozi indipendenti vicino a casa o lungo il tuo percorso e ti aiuta a scrivere loro. Quelle email partono dalla tua app di posta, quindi non c'è nessuna commissione DanzStak." ] }
    ] },
    { id: "tour", title: "Tour Manager e Music HQ", articles: [
      { id: "tm", q: "Cosa fa il Tour Manager?", a: [
        "Tiene il tuo giro in un posto solo: lo stato di ogni locale da Non contattato a Confermato e Suonato, un calendario dei concerti con data che ti avvisa delle serate libere, e un budget (carburante, hotel, pasti, crew) messo a confronto con i cachet confermati.",
        "Quando sono arrivate le risposte, Suggerisci date propone un ordine che tiene corti i viaggi in auto. Niente cambia finché non tocchi Accetta queste date." ] },
      { id: "hq", q: "Che cos'è Music HQ?", a: [
        "La tua dashboard: prossimi concerti, risposte di booking che aspettano una tua risposta, aperture dell'EPK, crediti email e solleciti da fare. Il pulsante principale è sempre il tuo prossimo passo: Crea EPK, Pubblica EPK o Invia una proposta. Il suo calendario mostra i tuoi concerti: un booking DanzStak appare da solo quando ha una data ed è offerto o confermato. Tocca Aggiungi un concerto per mettere anche le tue date (data, locale, orari, compenso, link biglietti); sono segnate come Prenotato fuori da DanzStak e al locale non viene inviato nulla. Aggiungi al calendario le salva sul telefono. Da Eventi (la scheda del calendario), Il mio calendario lo apre." ] }
    ] },
    { id: "events", title: "Eventi e biglietti", articles: [
      { id: "createEvent", q: "Come pubblico un evento?", a: [
        { steps: ["Apri Eventi e tocca +.", "Aggiungi il flyer: un'immagine, oppure un video di 15 secondi o meno.", "Inserisci il nome, la data e l'ora di inizio e il locale. Lineup, ora di fine e indirizzo sono facoltativi.", "Scegli chi può vederlo e tocca Crea evento. Viene pubblicato anche in Mix."] } ] },
      { id: "sell", q: "Come vendo i biglietti?", a: [
        "Attiva Vendi i biglietti su DanzStak e imposta un prezzo e un numero di biglietti per ogni settore. Tieni l'intero prezzo del biglietto; la commissione la paga chi compra. Gli eventi con biglietti devono essere pubblici.",
        "Oppure incolla un link a una biglietteria esterna (Eventbrite, Resident Advisor e così via). Quelle vendite seguono le condizioni di quel servizio.",
        "La vendita dei biglietti è reale: chi compra paga con carta tramite Stripe." ] },
      { id: "named", q: "Cosa sono i biglietti nominativi?", a: [
        "Di norma ogni biglietto riporta il nome legale di chi partecipa e non si può cedere, per fermare il bagarinaggio. Porta un documento con foto che corrisponda. Il promoter può disattivare questa regola per un evento." ] },
      { id: "door", q: "Come funziona l'ingresso?", a: [
        "Chi compra riceve un'email con un codice QR e un codice breve che può dire a voce. Il promoter ha una lista all'ingresso nella pagina dell'evento: cerca un nome o un codice, tocca Fai entrare, oppure stampa la lista." ] }
    ] },
    { id: "bazaar", title: "Bazaar e il tuo negozio", articles: [
      { id: "open", q: "Come apro un negozio?", a: [
        { steps: ["Apri il Bazaar e tocca Il mio negozio.", "Dai un nome al negozio e salva. Parte come bozza privata.", "Aggiungi una foto per la vetrina e i tuoi prodotti.", "Quando sei pronto, imposta \"Chi può vederlo?\" su Pubblicato sul mio profilo."] },
        "Il tuo negozio compare sul tuo profilo e i suoi articoli nel Bazaar." ] },
      { id: "list", q: "Come metto in vendita un articolo?", a: [
        "Aggiungi un prodotto: nome, descrizione, una foto, prezzo ($0.50 o più), spedizione e quanti ne hai. Mentre scrivi vedi quanto paga chi compra e quanto ricevi tu.",
        "Si possono mettere in vendita solo oggetti fisici. La spedizione non può costare più del prezzo. DanzStak non ospita mai file musicali." ] },
      { id: "buy", q: "Posso comprare e vendere adesso?", a: [
        "Sì. I pagamenti sono reali: chi compra paga con carta tramite Stripe. Per vendere, prima tocca Ricevi pagamenti con Stripe in Il mio negozio." ] },
      { id: "paid", q: "Come verrò pagato?", a: [
        "Tramite Stripe. Tocca Ricevi pagamenti con Stripe in Il mio negozio; Stripe controlla il tuo documento e i dati bancari e DanzStak non li vede mai. Ricevi il tuo prezzo intero più la tua spedizione." ] },
      { id: "movein", q: "Posso portare il mio stock da un altro negozio?", a: [
        "Sì. Moving Day importa un'esportazione di Discogs, eBay o Shopify, oppure una tua lista, 100 articoli alla volta, come bozze o già pubblicati. È gratis." ] },
      { id: "shopicon", q: "Il mio negozio può avere una sua icona?", a: [
        { steps: ["Su Android: tieni premuta l'icona di DanzStak nella schermata Home.", "Nell'elenco compare Il mio negozio. Tienilo premuto e trascinalo nella schermata Home.", "L'icona Il mio negozio apre subito la gestione del tuo negozio."] } ] },
      { id: "aiShop", q: "Cosa fa \"Fai la bozza con l'AI\"?", a: [
        "Prepara una bozza del nome e della descrizione del negozio e di 10 inserzioni partendo dalle tue foto. Controlli ogni parola e imposti ogni prezzo.",
        "Costa $6.30 ($5 + commissione). I pagamenti sono reali: l'importo viene addebitato sulla tua carta." ] }
    ] },
    { id: "money", title: "Commissioni, pagamenti e rimborsi", articles: [
      { id: "fee", q: "Qual è la commissione DanzStak?", a: [
        "Il 6% del prezzo, più $1 quando l'ordine è sotto i $30. La paga chi compra, che vede sempre il totale prima di pagare. Non si applica mai alla spedizione. Venditori e promoter tengono il loro prezzo intero." ] },
      { id: "pay", q: "Come pago?", a: [
        "Con carta tramite Stripe. Prima di pagare, DanzStak mostra il prezzo, la commissione, il totale e la regola sui rimborsi, e spunti una casella per continuare." ] },
      { id: "refund", q: "Posso avere un rimborso?", a: [
        "Quello che non hai usato viene rimborsato al prezzo meno la commissione di elaborazione di Stripe. DanzStak mostra prima l'importo esatto e lo invia solo dopo che lo accetti. Una volta usato quello che hai comprato (un'email di booking è stata inviata, un contatto è stato mostrato, una bozza AI è stata creata) non c'è rimborso.",
        "Crediti di booking non usati: Tour Manager → Richiedi rimborso. Per tutto il resto, scrivi all'Assistenza." ] },
      { id: "test", q: "Oggi viene preso denaro vero?", a: [
        "Sì. I pagamenti sono reali: tutto ciò che compri su DanzStak viene addebitato sulla tua carta tramite Stripe." ] }
    ] },
    { id: "pivot", title: "Pivot: porta qui le tue cose", articles: [
      { id: "whatPivot", q: "Che cos'è Pivot?", a: [
        "Pivot sposta i tuoi post e le tue foto da un'altra piattaforma a DanzStak, usando il file di esportazione che quella piattaforma ti dà. DanzStak non ti chiede mai la password di quella piattaforma e non accede mai al posto tuo." ] },
      { id: "facebook", q: "Come porto qui i miei post di Facebook?", a: [
        { steps: ["Su Facebook, scarica le tue informazioni in formato JSON. Chiedi da 3 a 5 anni, o meno se pubblichi molto. Ogni file deve essere più piccolo di 2 GB.", "Su DanzStak tocca l'icona Pivot nella barra in alto e scegli Esportazione di Facebook.", "Scegli il file. DanzStak lo legge sul tuo telefono e ti mostra cosa c'è dentro.", "Scegli cosa portare. Se alcuni post sono stati condivisi da un altro sito, includili o lasciali fuori con un tocco. Poi tocca Importa selezionati."] },
        "I post importati tengono le date originali e partono come Solo io. I file audio non vengono mai importati. Il tuo account Facebook non viene modificato." ] },
      { id: "others", q: "E Instagram e le altre piattaforme?", a: [
        { soon: "Oggi funzionano solo Facebook (post) e Discogs, eBay e Shopify (stock del negozio). Instagram e le altre non sono ancora aperte." } ] }
    ] },
    { id: "data", title: "I tuoi dati, privacy e sicurezza", articles: [
      { id: "own", q: "Di chi è quello che pubblico?", a: [
        "È tuo. DanzStak ha solo il permesso che serve per mostrare i tuoi contenuti, e finisce quando li elimini." ] },
      { id: "download", q: "Come scarico i miei dati?", a: [
        "Menu → Impostazioni → Scarica i miei dati ti dà un unico file con i tuoi post, commenti, reazioni e messaggi. Tieni anche le foto e i video originali in un tuo backup." ] },
      { id: "delete", q: "Come elimino il mio account?", a: [
        "Menu → Impostazioni → Elimina il mio account, oppure Modifica profilo → I tuoi dati. Scrivi DELETE per confermare: vieni disconnesso ovunque e l'account viene cancellato dopo 7 giorni.",
        "Accedi entro quei 7 giorni e tocca Tieni il mio account per tenerlo. Dopo, post, foto, video, messaggi (anche per l'altra persona), EPK e negozio vengono cancellati; una Tribe che hai fondato passa a un altro Elder; i registri di biglietti e vendite restano senza il tuo nome. Scarica prima i tuoi dati se vuoi una copia." ] },
      { id: "privacy", q: "Cosa posso controllare?", a: [
        { list: ["Chi vede ogni post, ogni album e ogni evento.", "Chi può pubblicare sul tuo profilo e se gli amici possono taggarti.", "Se risulti online, e le conferme di lettura in SYNC.", "Membri bloccati, risparmio dati e movimento ridotto."] },
        "Si trovano in Menu → Impostazioni e nelle impostazioni di SYNC." ] },
      { id: "music", q: "Perché non posso caricare una canzone?", a: [
        "DanzStak non ospita mai file musicali, per proteggere i diritti degli artisti. Metti un link al posto dove sta la tua musica. I video che hai fatto tu vanno bene." ] },
      { id: "support", q: "Come ricevo aiuto da una persona?", a: [
        "Menu → Assistenza. Scegli una categoria, spiega cosa è successo e invia. Ricevi un numero di ticket. Non inserire mai password, codici o dati della carta." ] }
    ] }
  ];
  const ui = {
    title: "Aiuto", search: "Cerca nell'Aiuto", back: "Indietro", empty: "Nessun risultato. Prova un'altra parola, oppure scrivi all'Assistenza.", support: "Scrivi all'Assistenza",
    soon: "Non ancora aperto", topics: "Argomenti", results: "Risultati", checked: "Verificato sull'app il 29 nov 2026",
    euroNote: "Prezzi in dollari USA: è la valuta con cui DanzStak addebita, e la tua banca converte. Gli importi in euro sono indicativi, al cambio del {date}.",
    share: "Condividi Come funziona DanzStak", shareText: "Ogni prodotto DanzStak con il suo prezzo tutto compreso.", copied: "Link copiato. Incollalo dove vuoi.",
    showMe: "Fammi vedere come", guideSteps: "{n} passi", guidePrev: "Passo precedente", guideNext: "Passo successivo", guideStep: "Passo {n} di {total}",
    guideNote: "Immagini da un booking di prova su DanzStak, con una band e un locale inventati. Gli indirizzi email sono sfocati."
  };
  window.danzstakHelp = window.danzstakHelp || {};
  window.danzstakHelp.it = { ui, sections };
})();
