"use strict";
// The Signal by DanzStak, a monthly music magazine (spec 58; owner 9 Dec 2026: "the signal should be like an online
// magazine like a spin and rollingstone cross", "the signal is a once a month magazine"). Claude's design
// (docs/tasks/58-signal-look-mockup.html): this month's issue with its cover and contents, the platform between the
// stories, Watch, News, the public newsletters, "Around the scene" (headlines from other outlets, until members fill the
// issue), back issues. Any signed-in member publishes a story: write, preview every word, Publish (free); their own
// stories are listed with Take down. Owners pick the cover on the Editor's desk. Reads in the visitor's language
// (it/fr/es/de); a story stays in the language it was written in.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { translatedFrom: "Tradotto da: {language}", justIn: "Appena arrivate", seeAll: "Vedi tutte", sections: "Sezioni", onDanzStak: "Su DanzStak", home: "DanzStak", needName: "Prima scegli il tuo nome in Modifica profilo: The Signal firma ogni notizia con un nome.", openProfile: "Modifica profilo", rssCopied: "Indirizzo del feed copiato. Incollalo nella tua app di notizie (Feedly, Inoreader, NetNewsWire…) per seguire The Signal.", rssHow: "Per seguire The Signal, aggiungi questo indirizzo alla tua app di notizie: {url}", write: "Pubblica la tua notizia", join: "Artisti: entrate in DanzStak per pubblicare", rss: "Feed RSS", writeTitle: "Pubblica la tua notizia", writeNote: "La tua notizia esce su The Signal con il tuo nome, o con il nome del tuo progetto, la foto e il logo del tuo EPK se ne hai uno. Gratis. Fino a 3 notizie al giorno.", kindLabel: "Di cosa si tratta?", kind_release: "Uscita", kind_tour: "Tour e concerti", kind_video: "Video", kind_signing: "Contratto", kind_news: "Altre notizie", headline: "Titolo", headlineHint: "Una riga che dice cosa è successo.", city: "Città", cityHint: "Da dove arriva la notizia. Lascia vuoto per la tua città.", body: "Notizia", bodyHint: "Inizia con chi, cosa, quando e dove.", link: "Link (facoltativo)", linkHint: "Dove ascoltare, guardare o comprare i biglietti.", language: "Lingua della notizia", preview: "Anteprima", cancel: "Annulla", previewNote: "Ecco come si leggerà la tua notizia su The Signal. Controlla ogni parola.", publish: "Pubblica su The Signal", edit: "Modifica", mineTitle: "Le tue notizie", contactTitle: "Contatti", contact1: "Segnalazioni, correzioni e domande della stampa:", loading: "Carico le notizie…", empty: "Ancora nessuna notizia in questo numero. La prima può essere la tua.", failed: "Le notizie non si caricano adesso. Riprova tra un minuto.", by: "Di {act}", takeDown: "Togli", takeDownAgain: "Tocca di nuovo per togliere", removed: "Notizia tolta da The Signal.", published: "Pubblicata. Ecco la tua notizia su The Signal.", sending: "Pubblico…", count: "{n} / 3000", headlineShort: "Scrivi un titolo: una riga che dice cosa è successo.", bodyShort: "Scrivi qualche frase: chi, cosa, quando e dove.", linkBad: "Il link deve iniziare con https://.", sorry: "Non è andata. Riprova tra un momento.", none: "Non hai ancora pubblicato notizie.", newsletter: "Newsletter", issueWord: "Numero", publishYour: "Pubblica la tua notizia", byLine: "by DanzStak · musica indipendente, ogni mese", free: "Gratis", freeMonthly: "Gratis ogni mese", navIssue: "Questo numero", navMusic: "Nuova musica", navNews: "Notizie", navTours: "Tour", navWatch: "Video", navNewsletters: "Newsletter", navBack: "Numeri arretrati", coverStory: "Storia di copertina", inThisIssue: "In questo numero", readCover: "Leggi la storia di copertina", distSoon: "Apre presto", distTitle: "La distribuzione di The Signal", distBody: "Manda la tua notizia alle riviste, ai blog, ai giornali e alle radio che hanno aderito a The Signal, scelti per genere e zona.", distOptIn: "Le testate aderiscono da sole. Nessuno riceve posta che non ha chiesto.", distReview: "La scrivi tu, controlli ogni parola, poi tocchi Invia.", distWhere: "Radio, Stampa o Tutto ciò che è adatto.", distJoin: "Mettimi in lista", thisWeek: "Questa settimana sulla piattaforma", watch: "Video", latest: "Notizie", newslettersTitle: "Newsletter", sceneTitle: "Dalla scena", sceneSub: "Titoli di altre testate · tocca per leggerli sul loro sito", backIssues: "Numeri arretrati", deskTitle: "Scrivania della redazione", deskNote: "Lo vede solo la redazione di DanzStak. Scegli la storia di copertina e l'editoriale del mese.", deskCover: "Storia di copertina", deskEditor: "Editoriale", deskSave: "Salva il numero", lede: "La rivista musicale di DanzStak: notizie di artisti, etichette e membri che la fanno, pubblicate da loro, un numero al mese.", aboutLink: "Chi siamo", contactLink: "Contatti", rssLink: "RSS", aboutTitle: "Cos'è The Signal", about1: "The Signal è la rivista musicale mensile di DanzStak, la casa di artisti indipendenti, fan, locali e negozi di dischi. Pubblica le notizie dei membri di DanzStak, con le loro parole, e raccoglie le newsletter che rendono pubbliche. Un nuovo numero apre il primo di ogni mese.", about2: "Ogni notizia è scritta e pubblicata dal membro di cui parla, e lo dice. DanzStak non modifica le notizie dei membri. Un membro può togliere una notizia in qualsiasi momento. Le storie di The Signal e le novità DanzStak sono scritte da DanzStak.", about3: "Correzioni: se una notizia è sbagliata, scrivici e la passeremo al progetto, o la toglieremo se viola le nostre regole.", editors: "Dalla redazione", update: "Novità DanzStak", storyN: "Storia {n}", stories: "{n} notizie", oneStory: "1 notizia", readLetter: "Leggi l'editoriale", readUpdate: "Leggi le novità", distJoined: "Sei iscritto a DanzStak News. Lì ti diremo il giorno in cui apre la distribuzione.", distSignedOut: "Entra in DanzStak per metterti in lista.", onNow: "in edicola", closes: "chiude il {date}", readOn: "Leggi su {outlet}", play: "Riproduci: {title}", deskSaved: "Salvato. Il numero mostra le tue scelte.", deskSignIn: "Accedi di nuovo per salvare", deskNone: "Automatico", issueFailed: "Questo numero non si carica adesso. Riprova tra un minuto." },
    fr: { translatedFrom: "Traduit de : {language}", justIn: "À l'instant", seeAll: "Tout voir", sections: "Rubriques", onDanzStak: "Sur DanzStak", home: "DanzStak", needName: "Choisissez d'abord votre nom dans Modifier le profil : The Signal signe chaque actu d'un nom.", openProfile: "Modifier le profil", rssCopied: "Adresse du flux copiée. Collez-la dans votre lecteur d'actus (Feedly, Inoreader, NetNewsWire…) pour suivre The Signal.", rssHow: "Pour suivre The Signal, ajoutez cette adresse à votre lecteur d'actus : {url}", write: "Publier votre actu", join: "Artistes : rejoignez DanzStak pour publier", rss: "Flux RSS", writeTitle: "Publier votre actu", writeNote: "Votre actu paraît sur The Signal sous votre nom, ou sous le nom de votre projet avec la photo et le logo de votre EPK si vous en avez un. Gratuit. Jusqu'à 3 actus par jour.", kindLabel: "De quoi s'agit-il ?", kind_release: "Sortie", kind_tour: "Tournée et concerts", kind_video: "Vidéo", kind_signing: "Signature", kind_news: "Autre actu", headline: "Titre", headlineHint: "Une ligne qui dit ce qui s'est passé.", city: "Ville", cityHint: "D'où vient la nouvelle. Laissez vide pour votre ville.", body: "Article", bodyHint: "Commencez par qui, quoi, quand et où.", link: "Lien (facultatif)", linkHint: "Où écouter, regarder ou acheter des billets.", language: "Langue de l'article", preview: "Aperçu", cancel: "Annuler", previewNote: "Voici comment votre actu se lira sur The Signal. Vérifiez chaque mot.", publish: "Publier sur The Signal", edit: "Modifier", mineTitle: "Vos actus", contactTitle: "Contact", contact1: "Infos, corrections et questions de presse :", loading: "Chargement des actus…", empty: "Pas encore d'actu dans ce numéro. La première peut être la vôtre.", failed: "Les actus ne se chargent pas pour l'instant. Réessayez dans une minute.", by: "Par {act}", takeDown: "Retirer", takeDownAgain: "Touchez encore pour retirer", removed: "Actu retirée de The Signal.", published: "Publiée. Voici votre actu sur The Signal.", sending: "Publication…", count: "{n} / 3000", headlineShort: "Écrivez un titre : une ligne qui dit ce qui s'est passé.", bodyShort: "Écrivez quelques phrases : qui, quoi, quand et où.", linkBad: "Le lien doit commencer par https://.", sorry: "Ça n'a pas marché. Réessayez dans un instant.", none: "Vous n'avez encore publié aucune actu.", newsletter: "Newsletter", issueWord: "Numéro", publishYour: "Publier votre actu", byLine: "by DanzStak · musique indépendante, chaque mois", free: "Gratuit", freeMonthly: "Gratuit chaque mois", navIssue: "Ce numéro", navMusic: "Nouveautés", navNews: "Actus", navTours: "Tournées", navWatch: "Vidéos", navNewsletters: "Newsletters", navBack: "Anciens numéros", coverStory: "En couverture", inThisIssue: "Dans ce numéro", readCover: "Lire l'article de couverture", distSoon: "Bientôt ouvert", distTitle: "La diffusion The Signal", distBody: "Envoyez votre actu aux magazines, blogs, journaux et radios qui ont rejoint The Signal, choisis selon votre genre et votre région.", distOptIn: "Les médias s'inscrivent eux-mêmes. Personne ne reçoit de mail qu'il n'a pas demandé.", distReview: "Vous l'écrivez, vérifiez chaque mot, puis touchez Envoyer.", distWhere: "Radio, Presse, ou Partout où ça colle.", distJoin: "M'inscrire sur la liste", thisWeek: "Cette semaine sur la plateforme", watch: "Vidéos", latest: "Actus", newslettersTitle: "Newsletters", sceneTitle: "Dans la scène", sceneSub: "Titres d'autres médias · touchez pour lire sur leur site", backIssues: "Anciens numéros", deskTitle: "Bureau de la rédaction", deskNote: "Seule la rédaction de DanzStak voit ceci. Choisissez l'article de couverture et l'édito du mois.", deskCover: "En couverture", deskEditor: "Édito", deskSave: "Enregistrer le numéro", lede: "Le magazine musical de DanzStak : les actus des artistes, labels et membres qui le font, publiées par eux, un numéro par mois.", aboutLink: "À propos", contactLink: "Contact", rssLink: "RSS", aboutTitle: "À propos de The Signal", about1: "The Signal est le magazine musical mensuel de DanzStak, la maison des artistes indépendants, des fans, des salles et des disquaires. Il publie les actus des membres de DanzStak, avec leurs mots, et réunit les newsletters qu'ils rendent publiques. Un nouveau numéro ouvre le premier de chaque mois.", about2: "Chaque actu est écrite et publiée par le membre dont elle parle, et le dit. DanzStak ne modifie pas les actus des membres. Un membre peut retirer une actu à tout moment. Les articles de The Signal et les nouveautés DanzStak sont écrits par DanzStak.", about3: "Corrections : si une actu est fausse, écrivez-nous et nous la transmettrons au projet, ou la retirerons si elle enfreint nos règles.", editors: "L'édito", update: "Nouveautés DanzStak", storyN: "Article {n}", stories: "{n} articles", oneStory: "1 article", readLetter: "Lire l'édito", readUpdate: "Lire les nouveautés", distJoined: "Vous êtes inscrit à DanzStak News. On vous y dira le jour où la diffusion ouvre.", distSignedOut: "Rejoignez DanzStak pour vous inscrire sur la liste.", onNow: "en kiosque", closes: "ferme le {date}", readOn: "Lire sur {outlet}", play: "Lire : {title}", deskSaved: "Enregistré. Le numéro montre vos choix.", deskSignIn: "Reconnectez-vous pour enregistrer", deskNone: "Automatique", issueFailed: "Ce numéro ne se charge pas pour l'instant. Réessayez dans une minute." },
    es: { translatedFrom: "Traducido de: {language}", justIn: "Recién llegadas", seeAll: "Ver todas", sections: "Secciones", onDanzStak: "En DanzStak", home: "DanzStak", needName: "Primero elige tu nombre en Editar perfil: The Signal firma cada noticia con un nombre.", openProfile: "Editar perfil", rssCopied: "Dirección del feed copiada. Pégala en tu app de noticias (Feedly, Inoreader, NetNewsWire…) para seguir The Signal.", rssHow: "Para seguir The Signal, añade esta dirección a tu app de noticias: {url}", write: "Publica tu noticia", join: "Artistas: únete a DanzStak para publicar", rss: "Feed RSS", writeTitle: "Publica tu noticia", writeNote: "Tu noticia sale en The Signal con tu nombre, o con el nombre de tu proyecto, la foto y el logo de tu EPK si tienes uno. Gratis. Hasta 3 noticias al día.", kindLabel: "¿De qué trata?", kind_release: "Lanzamiento", kind_tour: "Gira y conciertos", kind_video: "Vídeo", kind_signing: "Fichaje", kind_news: "Otra noticia", headline: "Titular", headlineHint: "Una línea que diga qué pasó.", city: "Ciudad", cityHint: "De dónde es la noticia. Déjalo vacío para tu ciudad.", body: "Noticia", bodyHint: "Empieza por quién, qué, cuándo y dónde.", link: "Enlace (opcional)", linkHint: "Dónde escuchar, ver o comprar entradas.", language: "Idioma de la noticia", preview: "Vista previa", cancel: "Cancelar", previewNote: "Así se leerá tu noticia en The Signal. Revisa cada palabra.", publish: "Publicar en The Signal", edit: "Editar", mineTitle: "Tus noticias", contactTitle: "Contacto", contact1: "Avisos, correcciones y preguntas de prensa:", loading: "Cargando noticias…", empty: "Aún no hay noticias en este número. La primera puede ser la tuya.", failed: "Las noticias no cargan ahora. Inténtalo en un minuto.", by: "Por {act}", takeDown: "Retirar", takeDownAgain: "Toca otra vez para retirar", removed: "Noticia retirada de The Signal.", published: "Publicada. Aquí está tu noticia en The Signal.", sending: "Publicando…", count: "{n} / 3000", headlineShort: "Escribe un titular: una línea que diga qué pasó.", bodyShort: "Escribe unas frases: quién, qué, cuándo y dónde.", linkBad: "El enlace tiene que empezar por https://.", sorry: "No ha salido. Inténtalo en un momento.", none: "Aún no has publicado noticias.", newsletter: "Boletín", issueWord: "Número", publishYour: "Publica tu noticia", byLine: "by DanzStak · música independiente, cada mes", free: "Gratis", freeMonthly: "Gratis cada mes", navIssue: "Este número", navMusic: "Música nueva", navNews: "Noticias", navTours: "Giras", navWatch: "Vídeos", navNewsletters: "Boletines", navBack: "Números anteriores", coverStory: "Portada", inThisIssue: "En este número", readCover: "Lee la historia de portada", distSoon: "Abre pronto", distTitle: "La distribución de The Signal", distBody: "Envía tu noticia a las revistas, blogs, periódicos y radios que se unieron a The Signal, según tu género y tu zona.", distOptIn: "Los medios se apuntan ellos mismos. Nadie recibe correo que no pidió.", distReview: "Tú lo escribes, revisas cada palabra y tocas Enviar.", distWhere: "Radio, Prensa o Todo lo que encaje.", distJoin: "Apúntame a la lista", thisWeek: "Esta semana en la plataforma", watch: "Vídeos", latest: "Noticias", newslettersTitle: "Boletines", sceneTitle: "En la escena", sceneSub: "Titulares de otros medios · toca para leerlos en su web", backIssues: "Números anteriores", deskTitle: "Mesa de redacción", deskNote: "Solo la redacción de DanzStak ve esto. Elige la portada y el editorial del mes.", deskCover: "Portada", deskEditor: "Editorial", deskSave: "Guardar el número", lede: "La revista musical de DanzStak: noticias de los artistas, sellos y miembros que la hacen, publicadas por ellos, un número al mes.", aboutLink: "Quiénes somos", contactLink: "Contacto", rssLink: "RSS", aboutTitle: "Qué es The Signal", about1: "The Signal es la revista musical mensual de DanzStak, la casa de artistas independientes, fans, salas y tiendas de discos. Publica las noticias de los miembros de DanzStak, con sus palabras, y reúne los boletines que hacen públicos. Un número nuevo abre el primero de cada mes.", about2: "Cada noticia la escribe y la publica el miembro del que habla, y lo dice. DanzStak no edita las noticias de los miembros. Un miembro puede retirar una noticia cuando quiera. Las historias de The Signal y las novedades de DanzStak las escribe DanzStak.", about3: "Correcciones: si una noticia está mal, escríbenos y se la pasaremos al proyecto, o la retiraremos si rompe nuestras reglas.", editors: "De la redacción", update: "Novedades de DanzStak", storyN: "Historia {n}", stories: "{n} noticias", oneStory: "1 noticia", readLetter: "Lee el editorial", readUpdate: "Lee las novedades", distJoined: "Estás en DanzStak News. Allí te diremos el día que abra la distribución.", distSignedOut: "Únete a DanzStak para apuntarte a la lista.", onNow: "a la venta", closes: "cierra el {date}", readOn: "Leer en {outlet}", play: "Reproducir: {title}", deskSaved: "Guardado. El número muestra lo que elegiste.", deskSignIn: "Vuelve a entrar para guardar", deskNone: "Automático", issueFailed: "Este número no carga ahora. Inténtalo en un minuto." },
    de: { translatedFrom: "Übersetzt aus: {language}", justIn: "Gerade reingekommen", seeAll: "Alle ansehen", sections: "Rubriken", onDanzStak: "Auf DanzStak", home: "DanzStak", needName: "Wähle zuerst deinen Namen unter Profil bearbeiten: The Signal nennt bei jeder News einen Namen.", openProfile: "Profil bearbeiten", rssCopied: "Feed-Adresse kopiert. Füge sie in deine News-App ein (Feedly, Inoreader, NetNewsWire…), um The Signal zu folgen.", rssHow: "Um The Signal zu folgen, füge diese Adresse in deine News-App ein: {url}", write: "Deine News veröffentlichen", join: "Artists: bei DanzStak mitmachen und veröffentlichen", rss: "RSS-Feed", writeTitle: "Deine News veröffentlichen", writeNote: "Deine News erscheint auf The Signal unter deinem Namen, oder unter dem Namen deines Acts mit Foto und Logo aus deinem EPK, wenn du eins hast. Kostenlos. Bis zu 3 News am Tag.", kindLabel: "Worum geht es?", kind_release: "Release", kind_tour: "Tour und Konzerte", kind_video: "Video", kind_signing: "Signing", kind_news: "Andere News", headline: "Überschrift", headlineHint: "Eine Zeile, die sagt, was passiert ist.", city: "Stadt", cityHint: "Woher die News kommt. Leer lassen für deine Heimatstadt.", body: "Text", bodyHint: "Beginne mit wer, was, wann und wo.", link: "Link (optional)", linkHint: "Wo man hören, schauen oder Tickets kaufen kann.", language: "Sprache des Textes", preview: "Vorschau", cancel: "Abbrechen", previewNote: "So liest sich deine News auf The Signal. Prüfe jedes Wort.", publish: "Auf The Signal veröffentlichen", edit: "Bearbeiten", mineTitle: "Deine News", contactTitle: "Kontakt", contact1: "Hinweise, Korrekturen und Presseanfragen:", loading: "News werden geladen…", empty: "Noch keine Storys in dieser Ausgabe. Die erste kann deine sein.", failed: "Die News laden gerade nicht. Versuch es in einer Minute.", by: "Von {act}", takeDown: "Herunternehmen", takeDownAgain: "Nochmal tippen zum Herunternehmen", removed: "News von The Signal genommen.", published: "Veröffentlicht. Hier ist deine News auf The Signal.", sending: "Wird veröffentlicht…", count: "{n} / 3000", headlineShort: "Schreib eine Überschrift: eine Zeile, die sagt, was passiert ist.", bodyShort: "Schreib ein paar Sätze: wer, was, wann und wo.", linkBad: "Der Link muss mit https:// beginnen.", sorry: "Das hat nicht geklappt. Versuch es gleich nochmal.", none: "Du hast noch keine News veröffentlicht.", newsletter: "Newsletter", issueWord: "Ausgabe", publishYour: "Deine News veröffentlichen", byLine: "by DanzStak · unabhängige Musik, monatlich", free: "Kostenlos", freeMonthly: "Jeden Monat gratis", navIssue: "Diese Ausgabe", navMusic: "Neue Musik", navNews: "News", navTours: "Touren", navWatch: "Videos", navNewsletters: "Newsletter", navBack: "Frühere Ausgaben", coverStory: "Titelgeschichte", inThisIssue: "In dieser Ausgabe", readCover: "Titelgeschichte lesen", distSoon: "Bald geöffnet", distTitle: "Die Signal-Verteilung", distBody: "Schick deine News an die Magazine, Blogs, Zeitungen und Radios, die The Signal beigetreten sind, passend zu Genre und Region.", distOptIn: "Medien tragen sich selbst ein. Niemand bekommt Mails, die er nicht wollte.", distReview: "Du schreibst sie, prüfst jedes Wort und tippst auf Senden.", distWhere: "Radio, Presse oder Überall, wo es passt.", distJoin: "Auf die Liste", thisWeek: "Diese Woche auf der Plattform", watch: "Videos", latest: "News", newslettersTitle: "Newsletter", sceneTitle: "Aus der Szene", sceneSub: "Schlagzeilen anderer Medien · tippen, um sie auf deren Seite zu lesen", backIssues: "Frühere Ausgaben", deskTitle: "Redaktionstisch", deskNote: "Nur die Redaktion von DanzStak sieht das. Wähle die Titelgeschichte und das Editorial des Monats.", deskCover: "Titelgeschichte", deskEditor: "Editorial", deskSave: "Ausgabe speichern", lede: "Das Musikmagazin von DanzStak: News der Artists, Labels und Mitglieder, die es machen, von ihnen veröffentlicht, eine Ausgabe im Monat.", aboutLink: "Über uns", contactLink: "Kontakt", rssLink: "RSS", aboutTitle: "Über The Signal", about1: "The Signal ist das monatliche Musikmagazin von DanzStak, dem Zuhause für unabhängige Artists, Fans, Clubs und Plattenläden. Es veröffentlicht News von DanzStak-Mitgliedern in ihren eigenen Worten und sammelt die Newsletter, die sie öffentlich machen. Jeden Monatsersten erscheint eine neue Ausgabe.", about2: "Jede News wird von dem Mitglied geschrieben und veröffentlicht, um das es geht, und sagt das. DanzStak bearbeitet keine News von Mitgliedern. Ein Mitglied kann eine News jederzeit zurückziehen. Storys von The Signal und DanzStak-Updates schreibt DanzStak.", about3: "Korrekturen: Wenn eine News falsch ist, schreib uns, wir geben es an den Act weiter oder nehmen sie herunter, wenn sie gegen unsere Regeln verstößt.", editors: "Von der Redaktion", update: "DanzStak-Update", storyN: "Story {n}", stories: "{n} Storys", oneStory: "1 Story", readLetter: "Editorial lesen", readUpdate: "Update lesen", distJoined: "Du bist bei DanzStak News. Dort sagen wir dir, an welchem Tag die Verteilung startet.", distSignedOut: "Tritt DanzStak bei, um auf die Liste zu kommen.", onNow: "aktuell", closes: "schließt am {date}", readOn: "Auf {outlet} lesen", play: "Abspielen: {title}", deskSaved: "Gespeichert. Die Ausgabe zeigt deine Wahl.", deskSignIn: "Neu anmelden zum Speichern", deskNone: "Automatisch", issueFailed: "Diese Ausgabe lädt gerade nicht. Versuch es in einer Minute." },
    pt: { translatedFrom: "Traduzido de: {language}", justIn: "Acabou de chegar", seeAll: "Ver todas", sections: "Seções", onDanzStak: "No DanzStak", home: "DanzStak", needName: "Primeiro escolha seu nome em Editar perfil: a The Signal assina cada notícia com um nome.", openProfile: "Editar perfil", rssCopied: "Endereço do feed copiado. Cole no seu app de notícias (Feedly, Inoreader, NetNewsWire…) para seguir a The Signal.", rssHow: "Para seguir a The Signal, adicione este endereço ao seu app de notícias: {url}", write: "Publique sua notícia", join: "Artistas: entrem no DanzStak para publicar", rss: "Feed RSS", writeTitle: "Publique sua notícia", writeNote: "Sua notícia sai na The Signal com seu nome, ou com o nome do seu projeto, a foto e o logo do seu EPK se você tiver um. Grátis. Até 3 notícias por dia.", kindLabel: "Sobre o que é?", kind_release: "Lançamento", kind_tour: "Turnê e shows", kind_video: "Vídeo", kind_signing: "Contrato", kind_news: "Outra notícia", headline: "Manchete", headlineHint: "Uma linha que diga o que aconteceu.", city: "Cidade", cityHint: "De onde é a notícia. Deixe vazio para a sua cidade.", body: "Notícia", bodyHint: "Comece por quem, o quê, quando e onde.", link: "Link (opcional)", linkHint: "Onde ouvir, assistir ou comprar ingressos.", language: "Idioma da notícia", preview: "Pré-visualizar", cancel: "Cancelar", previewNote: "É assim que sua notícia vai aparecer na The Signal. Confira cada palavra.", publish: "Publicar na The Signal", edit: "Editar", mineTitle: "Suas notícias", contactTitle: "Contato", contact1: "Avisos, correções e perguntas da imprensa:", loading: "Carregando notícias…", empty: "Ainda não há notícias nesta edição. A primeira pode ser a sua.", failed: "As notícias não carregam agora. Tente de novo em um minuto.", by: "Por {act}", takeDown: "Retirar", takeDownAgain: "Toque de novo para retirar", removed: "Notícia retirada da The Signal.", published: "Publicada. Aqui está sua notícia na The Signal.", sending: "Publicando…", count: "{n} / 3000", headlineShort: "Escreva uma manchete: uma linha que diga o que aconteceu.", bodyShort: "Escreva algumas frases: quem, o quê, quando e onde.", linkBad: "O link tem que começar com https://.", sorry: "Não deu certo. Tente de novo daqui a pouco.", none: "Você ainda não publicou notícias.", newsletter: "Newsletter", issueWord: "Edição", publishYour: "Publique sua notícia", byLine: "by DanzStak · música independente, todo mês", free: "Grátis", freeMonthly: "Grátis todo mês", navIssue: "Esta edição", navMusic: "Música nova", navNews: "Notícias", navTours: "Turnês", navWatch: "Vídeos", navNewsletters: "Newsletters", navBack: "Edições anteriores", coverStory: "Capa", inThisIssue: "Nesta edição", readCover: "Leia a matéria de capa", distSoon: "Abre em breve", distTitle: "A distribuição da The Signal", distBody: "Envie sua notícia às revistas, blogs, jornais e rádios que entraram na The Signal, de acordo com seu gênero e sua região.", distOptIn: "Os veículos se inscrevem por conta própria. Ninguém recebe e-mail que não pediu.", distReview: "Você escreve, confere cada palavra e toca em Enviar.", distWhere: "Rádio, Imprensa ou Tudo o que combinar.", distJoin: "Me coloque na lista", thisWeek: "Esta semana na plataforma", watch: "Vídeos", latest: "Notícias", newslettersTitle: "Newsletters", sceneTitle: "Pela cena", sceneSub: "Manchetes de outros veículos · toque para ler no site deles", backIssues: "Edições anteriores", deskTitle: "Mesa de redação", deskNote: "Só a redação do DanzStak vê isto. Escolha a capa e o editorial do mês.", deskCover: "Capa", deskEditor: "Editorial", deskSave: "Salvar a edição", lede: "A revista de música do DanzStak: notícias dos artistas, selos e membros que a fazem, publicadas por eles, uma edição por mês.", aboutLink: "Quem somos", contactLink: "Contato", rssLink: "RSS", aboutTitle: "O que é a The Signal", about1: "A The Signal é a revista mensal de música do DanzStak, a casa de artistas independentes, fãs, casas de show e lojas de discos. Publica as notícias dos membros do DanzStak, com as palavras deles, e reúne as newsletters que eles tornam públicas. Uma nova edição abre no primeiro dia de cada mês.", about2: "Cada notícia é escrita e publicada pelo membro de quem ela fala, e diz isso. O DanzStak não edita as notícias dos membros. Um membro pode retirar uma notícia quando quiser. As matérias da The Signal e as novidades do DanzStak são escritas pelo DanzStak.", about3: "Correções: se uma notícia estiver errada, escreva para nós e repassaremos ao projeto, ou a retiraremos se quebrar nossas regras.", editors: "Da redação", update: "Novidades do DanzStak", storyN: "Matéria {n}", stories: "{n} notícias", oneStory: "1 notícia", readLetter: "Leia o editorial", readUpdate: "Leia as novidades", distJoined: "Você está na DanzStak News. Vamos avisar lá no dia em que a distribuição abrir.", distSignedOut: "Entre no DanzStak para entrar na lista.", onNow: "nas bancas", closes: "fecha em {date}", readOn: "Ler em {outlet}", play: "Tocar: {title}", deskSaved: "Salvo. A edição mostra o que você escolheu.", deskSignIn: "Entre de novo para salvar", deskNone: "Automático", issueFailed: "Esta edição não carrega agora. Tente de novo em um minuto." }
  };
  const EN = { translatedFrom: "Translated from {language}", justIn: "Just in", seeAll: "See all", sections: "Sections", onDanzStak: "On DanzStak", needName: "Choose your name in Edit profile first: The Signal credits every story by name.", openProfile: "Edit profile", rssCopied: "Feed address copied. Paste it into your news reader app (Feedly, Inoreader, NetNewsWire…) to follow The Signal.", rssHow: "To follow The Signal, add this address to your news reader app: {url}", loading: "Loading stories…", empty: "No stories in this issue yet. The first one could be yours.", failed: "The stories won't load just now. Try again in a minute.", by: "By {act}", takeDown: "Take down", takeDownAgain: "Tap again to take it down", removed: "Story taken off The Signal.", published: "Published. Here's your story on The Signal.", sending: "Publishing…", count: "{n} / 3000", headlineShort: "Write a headline: one line that says what happened.", bodyShort: "Write a few sentences: who, what, when and where.", linkBad: "The link has to start with https://.", sorry: "That didn't go through. Try again in a moment.", none: "You haven't published any stories yet.", newsletter: "Newsletter", kind_release: "Release", kind_tour: "Tour and shows", kind_video: "Video", kind_signing: "Signing", kind_news: "News", issueWord: "Issue", publishYour: "Publish your story", byLine: "by DanzStak · independent music, monthly", free: "Free", freeMonthly: "Free every month", navIssue: "This issue", navMusic: "New Music", navNews: "News", navTours: "Tours", navWatch: "Watch", navNewsletters: "Newsletters", navBack: "Back issues", coverStory: "Cover story", inThisIssue: "In this issue", readCover: "Read the cover story", distSoon: "Opening soon", distTitle: "The Signal distribution", distBody: "Send your news to the magazines, blogs, papers and radio shows that joined The Signal, matched to your genre and region.", distOptIn: "Outlets opt in. Nobody gets mail they didn't ask for.", distReview: "You write it, preview every word, then tap Send.", distWhere: "Radio, Press, or Everywhere that fits.", distJoin: "Get on the list", thisWeek: "This week on the platform", watch: "Watch", latest: "News", newslettersTitle: "Newsletters", sceneTitle: "Around the scene", sceneSub: "Headlines from other outlets · tap to read on their site", backIssues: "Back issues", deskTitle: "Editor's desk", deskNote: "Only DanzStak's editors see this. Pick this month's cover story and editor's letter.", deskCover: "Cover story", deskEditor: "Editor's letter", deskSave: "Save the issue", lede: "The music magazine of DanzStak: news from the artists, labels and members who make it, published by them, one issue a month.", aboutLink: "About", contactLink: "Contact", rssLink: "RSS", home: "DanzStak", aboutTitle: "About The Signal", about1: "The Signal is the monthly music magazine of DanzStak, the home for independent artists, fans, venues and record shops. It publishes news from DanzStak members, in their own words, and gathers the newsletters they make public. A new issue opens on the first of every month.", about2: "Every story is written and published by the member it is about, and says so. DanzStak does not edit members' stories. A member can take a story down at any time. Stories by The Signal and DanzStak updates are written by DanzStak.", about3: "Corrections: if a story is wrong, write to us and we'll pass it to the act, or take it down when it breaks our rules.", editors: "From the editors", update: "DanzStak update", storyN: "Story {n}", stories: "{n} stories", oneStory: "1 story", readLetter: "Read the full letter", readUpdate: "Read the update", distJoined: "You're on DanzStak News. We'll tell you there the day distribution opens.", distSignedOut: "Join DanzStak to get on the list.", onNow: "on now", closes: "closes {date}", readOn: "Read on {outlet}", play: "Play: {title}", deskSaved: "Saved. The issue shows your picks.", deskSignIn: "Sign in again to save", deskNone: "Automatic", issueFailed: "This issue won't load just now. Try again in a minute." };
  const LOCALES = { en: "en-GB", it: "it-IT", fr: "fr-FR", es: "es-ES", de: "de-DE", pt: "pt-BR" };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  // Music news videos (news-videos.mjs; owner 11 Dec 2026: "Both"): the words for the strip under Watch.
  const VIDEO_WORDS = {
    en: { share: "Share", shareIssue: "Share The Signal", copyLink: "Copy link", copied: "Link copied", email: "Email", shareThis: "Share: {title}", newsVideos: "Music news videos", moreVideos: "More videos", videoKind_news: "News", videoKind_interview: "Interview", videoKind_gear: "Gear", videoKind_lesson: "Lesson", videoKind_making: "Making music", videoKind_business: "Music business" },
    it: { share: "Condividi", shareIssue: "Condividi The Signal", copyLink: "Copia link", copied: "Link copiato", email: "Email", shareThis: "Condividi: {title}", newsVideos: "Video di notizie musicali", moreVideos: "Altri video", videoKind_news: "Notizie", videoKind_interview: "Intervista", videoKind_gear: "Strumenti", videoKind_lesson: "Lezione", videoKind_making: "Fare musica", videoKind_business: "Business musicale" },
    fr: { share: "Partager", shareIssue: "Partager The Signal", copyLink: "Copier le lien", copied: "Lien copié", email: "E-mail", shareThis: "Partager : {title}", newsVideos: "Vidéos d'actu musicale", moreVideos: "Plus de vidéos", videoKind_news: "Actu", videoKind_interview: "Interview", videoKind_gear: "Matériel", videoKind_lesson: "Cours", videoKind_making: "Faire de la musique", videoKind_business: "Business de la musique" },
    es: { share: "Compartir", shareIssue: "Comparte The Signal", copyLink: "Copiar enlace", copied: "Enlace copiado", email: "Correo", shareThis: "Compartir: {title}", newsVideos: "Vídeos de noticias musicales", moreVideos: "Más vídeos", videoKind_news: "Noticias", videoKind_interview: "Entrevista", videoKind_gear: "Equipo", videoKind_lesson: "Clase", videoKind_making: "Hacer música", videoKind_business: "Negocio musical" },
    de: { share: "Teilen", shareIssue: "The Signal teilen", copyLink: "Link kopieren", copied: "Link kopiert", email: "E-Mail", shareThis: "Teilen: {title}", newsVideos: "Musik-News-Videos", moreVideos: "Mehr Videos", videoKind_news: "News", videoKind_interview: "Interview", videoKind_gear: "Equipment", videoKind_lesson: "Lektion", videoKind_making: "Musik machen", videoKind_business: "Musikbusiness" },
    pt: { share: "Compartilhar", shareIssue: "Compartilhe a The Signal", copyLink: "Copiar link", copied: "Link copiado", email: "E-mail", shareThis: "Compartilhar: {title}", newsVideos: "Vídeos de notícias de música", moreVideos: "Mais vídeos", videoKind_news: "Notícias", videoKind_interview: "Entrevista", videoKind_gear: "Equipamento", videoKind_lesson: "Aula", videoKind_making: "Fazer música", videoKind_business: "Negócio da música" }
  };
  // A story's own picture (owner 11 Dec: the Seven Judges cover on its story).
  const PICTURE_WORDS = {
    en: { pictureLabel: "Picture for this story", pictureHint: "A cover, a flyer or a photo. JPEG, PNG or WebP, up to 10 MB. Without one, your EPK photo is used.", addPicture: "Add a picture", changePicture: "Change picture", removePicture: "Remove", pictureType: "Pictures can be JPEG, PNG or WebP.", pictureBig: "That picture is over 10 MB. Pick a smaller one.", pictureFailed: "The picture didn't upload. Try again.", pictureUploading: "Uploading the picture…", pictureChanged: "Picture changed." },
    it: { pictureLabel: "Immagine della notizia", pictureHint: "Una copertina, un flyer o una foto. JPEG, PNG o WebP, fino a 10 MB. Senza, si usa la foto del tuo EPK.", addPicture: "Aggiungi un'immagine", changePicture: "Cambia immagine", removePicture: "Rimuovi", pictureType: "Le immagini possono essere JPEG, PNG o WebP.", pictureBig: "L'immagine supera i 10 MB. Scegline una più leggera.", pictureFailed: "L'immagine non è stata caricata. Riprova.", pictureUploading: "Caricamento dell'immagine…", pictureChanged: "Immagine cambiata." },
    fr: { pictureLabel: "Image de l'actu", pictureHint: "Une pochette, un flyer ou une photo. JPEG, PNG ou WebP, jusqu'à 10 Mo. Sans image, la photo de ton EPK est utilisée.", addPicture: "Ajouter une image", changePicture: "Changer l'image", removePicture: "Retirer", pictureType: "Les images peuvent être en JPEG, PNG ou WebP.", pictureBig: "Cette image dépasse 10 Mo. Choisis-en une plus légère.", pictureFailed: "L'image n'a pas été envoyée. Réessaie.", pictureUploading: "Envoi de l'image…", pictureChanged: "Image changée." },
    es: { pictureLabel: "Imagen de la noticia", pictureHint: "Una portada, un flyer o una foto. JPEG, PNG o WebP, hasta 10 MB. Sin imagen, se usa la foto de tu EPK.", addPicture: "Añadir una imagen", changePicture: "Cambiar imagen", removePicture: "Quitar", pictureType: "Las imágenes pueden ser JPEG, PNG o WebP.", pictureBig: "Esa imagen pesa más de 10 MB. Elige una más ligera.", pictureFailed: "La imagen no se subió. Inténtalo de nuevo.", pictureUploading: "Subiendo la imagen…", pictureChanged: "Imagen cambiada." },
    de: { pictureLabel: "Bild zur Meldung", pictureHint: "Ein Cover, ein Flyer oder ein Foto. JPEG, PNG oder WebP, bis 10 MB. Ohne Bild wird dein EPK-Foto verwendet.", addPicture: "Bild hinzufügen", changePicture: "Bild ändern", removePicture: "Entfernen", pictureType: "Bilder können JPEG, PNG oder WebP sein.", pictureBig: "Das Bild ist größer als 10 MB. Wähle ein kleineres.", pictureFailed: "Das Bild wurde nicht hochgeladen. Versuch es noch einmal.", pictureUploading: "Bild wird hochgeladen…", pictureChanged: "Bild geändert." },
    pt: { pictureLabel: "Imagem da notícia", pictureHint: "Uma capa, um flyer ou uma foto. JPEG, PNG ou WebP, até 10 MB. Sem imagem, usamos a foto do seu EPK.", addPicture: "Adicionar uma imagem", changePicture: "Trocar imagem", removePicture: "Remover", pictureType: "As imagens podem ser JPEG, PNG ou WebP.", pictureBig: "Essa imagem tem mais de 10 MB. Escolha uma mais leve.", pictureFailed: "A imagem não subiu. Tente de novo.", pictureUploading: "Enviando a imagem…", pictureChanged: "Imagem trocada." }
  };
  const words = { ...EN, ...VIDEO_WORDS.en, ...PICTURE_WORDS.en, ...(WORDS[language] || {}), ...(VIDEO_WORDS[language] || {}), ...(PICTURE_WORDS[language] || {}) };
  const say = (key, values = {}) => String(words[key] || key).replace(/\{(\w+)\}/g, (all, name) => name in values ? String(values[name]) : all);
  if (WORDS[language]) {
    document.documentElement.lang = language;
    for (const node of document.querySelectorAll("[data-t]")) if (words[node.dataset.t]) node.textContent = words[node.dataset.t];
    for (const node of document.querySelectorAll("[data-ta]")) if (words[node.dataset.ta]) node.setAttribute("aria-label", words[node.dataset.ta]);
  }
  const byId = id => document.getElementById(id);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const locale = LOCALES[language] || "en-GB";
  const day = iso => { try { return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; } };
  const monthName = month => { try { const [y, m] = month.split("-").map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(locale, { month: "long", year: "numeric", timeZone: "UTC" }); } catch { return month; } };
  const shortDate = date => { try { const [y, m, d] = date.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" }); } catch { return date; } };
  const two = n => String(n).padStart(2, "0");
  const ago = iso => {
    const seconds = (Date.parse(iso) - Date.now()) / 1000;
    if (!Number.isFinite(seconds)) return "";
    try {
      const format = new Intl.RelativeTimeFormat(language, { numeric: "auto" });
      for (const [unit, size] of [["year", 31536000], ["month", 2592000], ["week", 604800], ["day", 86400], ["hour", 3600], ["minute", 60]]) if (Math.abs(seconds) >= size) return format.format(Math.round(seconds / size), unit);
      return format.format(0, "minute");
    } catch { return day(iso); }
  };
  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status, data });
    return data;
  }
  const status = byId("signalStatus");
  // The feed is for news reader apps; opened in a browser it is raw code (owner 9 Dec: "When I hit the RSS").
  // A tap copies its address and says what to do with it; readers still find it through <link rel="alternate">.
  for (const rss of document.querySelectorAll(".signal-rss")) rss.addEventListener("click", async event => {
    event.preventDefault();
    const url = rss.href, note = byId("signalRssNote");
    try { await navigator.clipboard.writeText(url); note.textContent = say("rssCopied"); }
    catch { note.textContent = say("rssHow", { url }); }
    note.hidden = false;
    note.scrollIntoView({ block: "nearest" });
  });

  // ---- The issue (spec 58): cover, contents, the platform between the stories, Watch, News, Around the scene.
  let issue = null, filter = "", who = { known: false, signedIn: false, canWrite: false };
  let picked = false; // a section picked in the nav
  const kindLabel = kind => say(`kind_${kind}`) === `kind_${kind}` ? say("kind_news") : say(`kind_${kind}`);
  const kicker = (story, { cover = false } = {}) => [cover ? say("coverStory") : "", story.byline === "danzstak" ? say("update") : issue && story.id === issue.editorId ? say("editors") : kindLabel(story.kind)].filter(Boolean).join(" · ");
  const byline = story => [say("by", { act: story.act }), story.city].filter(Boolean).join(" · ");
  const picture = (url, className) => {
    const img = el("img", className); img.src = url; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
    img.addEventListener("error", () => { img.replaceWith(posterTile(className)); });
    return img;
  };
  // A tile with no picture of its own still gets one: The Signal's mark on one of four poster grounds.
  let posters = 0;
  function posterTile(className, label) {
    const tile = el("span", `${className} sg-poster sg-poster--${posters++ % 4}`);
    const mark = el("img", "sg-poster__mark"); mark.src = "/assets/signal/the-signal-mark.png"; mark.alt = ""; mark.decoding = "async";
    tile.append(mark);
    if (label) tile.append(el("span", "sg-poster__label", label));
    return tile;
  }
  const text = (tag, className, value, lang) => { const node = el(tag, className, value); if (lang) node.lang = lang; return node; };

  // A cover line is short: the part of the headline before its colon, when that part says enough on its own.
  const coverLine = headline => { const head = String(headline || "").split(/:\s/)[0]; return head.length >= 8 && head.length < String(headline).length ? head : String(headline || ""); };
  function paintCover() {
    const { cover, contents } = issue;
    const mag = byId("sgMag"), pic = byId("sgMagPic");
    mag.href = cover ? cover.url : "#sgNews";
    // A DanzStak or Signal story wears the small mark, unless it has its own photo: then the photo fills the cover
    // (owner 1 Jan 2027: "make sure you get an image of sigmund in the window").
    mag.classList.toggle("sg-mag--mark", Boolean(cover && cover.byline && !cover.photo));
    // Issue 1 without a cover photo shows its printed cover; later issues fall back to the type cover.
    const poster = !(cover && cover.photo) && issue.issue?.number === 1;
    mag.classList.toggle("sg-mag--poster", poster);
    mag.classList.toggle("sg-mag--type", !poster && (!cover || !cover.photo));
    if (cover && cover.photo) { pic.src = cover.photo; pic.hidden = false; pic.onerror = () => { pic.hidden = true; mag.classList.add(issue.issue?.number === 1 ? "sg-mag--poster" : "sg-mag--type"); }; } else pic.hidden = true;
    byId("sgMagKicker").textContent = cover ? kicker(cover, { cover: true }) : say("coverStory");
    const headline = byId("sgMagHeadline"), title = cover ? coverLine(cover.headline) : say("empty");
    headline.textContent = title; headline.lang = cover?.language || ""; headline.classList.toggle("sg-mag__h--long", title.length > 28);
    const deck = byId("sgMagDeck"); deck.textContent = cover?.deck || ""; deck.lang = cover?.language || "";
    // A cover photo stays clear: no cover lines over it (owner 1 Jan 2027: "take the words off his face"); the stories
    // are listed beside the cover in In this issue.
    const side = byId("sgMagSide"); side.replaceChildren(); side.hidden = Boolean(cover && cover.photo);
    contents.filter(story => !cover || story.id !== cover.id).slice(0, 2).forEach((story, index) => { const line = el("span", "sg-mag__line"); line.append(el("b", "", two(index + 2)), text("span", "", coverLine(story.headline), story.language)); side.append(line); });
    const toc = byId("sgToc"); toc.replaceChildren();
    contents.forEach((story, index) => {
      const item = el("li"), link = el("a", "sg-toc__link"); link.href = story.url;
      // The story's own picture for the cards (cut and paste look); never a stand-in logo (owner 1 Jan 2027: "fill the placeholder").
      const picture = story.photo || story.video || story.logo;
      if (picture) { const shot = el("img", "sg-toc__pic"); shot.src = picture; shot.alt = ""; shot.loading = "lazy"; shot.decoding = "async"; shot.addEventListener("error", () => shot.remove()); link.append(shot); }
      link.append(el("span", "sg-toc__n", two(index + 1)));
      const words = el("span", "sg-toc__words");
      words.append(el("span", "sg-k", kicker(story, { cover: Boolean(cover) && story.id === cover.id })), text("span", "sg-toc__h", story.headline, story.language));
      if (story.deck) words.append(text("span", "sg-toc__d", story.deck, story.language));
      words.append(el("span", "sg-b", [byline(story), trNote(story)].filter(Boolean).join(" · ")));
      link.append(words); item.append(link); toc.append(item);
    });
    const count = contents.length;
    byId("sgTocSub").textContent = [count === 1 ? say("oneStory") : say("stories", { n: count }), `${say("issueWord")} ${two(issue.issue.number)}`, monthName(issue.issue.month)].join(" · ");
    const read = byId("sgReadCover"); read.hidden = !cover; if (cover) read.href = cover.url;
  }
  function ledeStory(box, story, number, readKey) {
    box.replaceChildren();
    box.hidden = !story;
    if (!story) return;
    box.append(el("p", "sg-k", `${kicker(story)} · ${say("storyN", { n: two(number) })}`));
    const h = el("h3", "sg-lede__h"); const a = text("a", "", story.headline, story.language); a.href = story.url; h.append(a); box.append(h);
    if (story.summary || story.deck) box.append(text("p", "sg-lede__p", story.summary || story.deck, story.language));
    const more = el("a", "sg-b sg-more-link", `${byline(story)} · ${say(readKey)} →`); more.href = story.url; box.append(more);
  }
  function paintLedes() {
    const { contents, editorId } = issue;
    const letter = contents.find(story => story.id === editorId) || contents[1] || null;
    const same = (a, b) => Boolean(a && b) && a.id === b.id;
    const update = contents.find(story => story.byline === "danzstak" && !same(story, letter)) || contents.find(story => !same(story, letter) && !same(story, issue.cover)) || null;
    ledeStory(byId("sgLetter"), letter, letter ? contents.indexOf(letter) + 1 : 0, letter && letter.id === editorId ? "readLetter" : "readUpdate");
    byId("sgLede1").hidden = false;
    ledeStory(byId("sgUpdate"), update, update ? contents.indexOf(update) + 1 : 0, update && update.byline === "danzstak" ? "readUpdate" : "readLetter");
    const points = update && Array.isArray(update.points) ? update.points : [];
    byId("sgWeekList").replaceChildren(...points.map(point => text("li", "", point, update.language)));
    byId("sgWeek").hidden = !points.length;
    byId("sgLede2").hidden = !update;
  }
  // Watch: only stories that carry a YouTube or Vimeo link; the provider's own player loads only after a tap.
  // Owner 11 Dec ("it also keeps playing when you scroll away"): a playing video goes back to its picture, and its sound
  // stops, when it scrolls half out of view, when another video starts, or when the page is hidden. One player at a time.
  let playing = null;
  function playUntilGone(holder, tile) {
    if (playing) playing();
    let seen = false, observer = null;
    const stop = () => { if (playing !== stop) return; playing = null; observer?.disconnect(); document.removeEventListener("visibilitychange", hidden); removeEventListener("danzstak:feed-sound", stop); dispatchEvent(new CustomEvent("danzstak:outside-player", { detail: { playing: false } })); if (holder.isConnected) holder.replaceWith(tile); };
    const hidden = () => { if (document.hidden) stop(); };
    playing = stop;
    document.addEventListener("visibilitychange", hidden);
    // A member's video turned up with sound stops this one; starting this one quiets every member video.
    addEventListener("danzstak:feed-sound", stop);
    dispatchEvent(new CustomEvent("danzstak:outside-player", { detail: { playing: true } }));
    if ("IntersectionObserver" in window) {
      observer = new IntersectionObserver(entries => { for (const entry of entries) { if (entry.intersectionRatio >= 0.5) seen = true; else if (seen) stop(); } }, { threshold: [0, 0.5] });
      observer.observe(holder);
    }
  }
  function videoOf(link) {
    try {
      const url = new URL(link), host = url.hostname.replace(/^www\.|^m\./, "");
      // YouTube's standard player (its privacy-mode player showed a "sign in to confirm you're not a bot" wall on
      // phones), and the video's own frame as the picture until the tap.
      const youtube = id => /^[\w-]{11}$/.test(id || "") ? { src: `https://www.youtube.com/embed/${id}?autoplay=1&playsinline=1&rel=0`, frame: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` } : null;
      if (host === "youtu.be") return youtube(url.pathname.slice(1).split("/")[0]);
      if (host === "youtube.com" || host === "music.youtube.com") return youtube(url.searchParams.get("v") || (url.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/) || [])[1]);
      if (host === "vimeo.com") { const id = (url.pathname.match(/^\/(\d{4,12})/) || [])[1]; if (id) return { src: `https://player.vimeo.com/video/${id}?autoplay=1` }; }
    } catch { /* not a link */ }
    return null;
  }
  function paintWatch() {
    const videos = issue.stories.map(story => ({ story, video: story.link ? videoOf(story.link) : null })).filter(entry => entry.video).slice(0, 4);
    const box = byId("sgVids"); box.replaceChildren();
    for (const { story, video } of videos) {
      const tile = el("button", "sg-vid"); tile.type = "button"; tile.setAttribute("aria-label", say("play", { title: story.headline }));
      tile.append(picture(video.frame || story.video || story.picture, "sg-vid__pic"), el("span", "sg-vid__play"), text("span", "sg-vid__t", story.headline, story.language));
      tile.addEventListener("click", () => {
        const frame = el("iframe", "sg-vid__frame"); frame.src = video.src; frame.title = story.headline; frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; frame.allowFullscreen = true; frame.referrerPolicy = "strict-origin-when-cross-origin";
        const holder = el("div", "sg-vid sg-vid--on"); holder.append(frame); tile.replaceWith(holder); playUntilGone(holder, tile);
      });
      box.append(tile);
    }
    paintNewsVideos(true);
    byId("sgWatch").hidden = !videos.length && !newsQueue.length;
  }
  // Music news videos from the checked YouTube channels: one per channel at a time, the channels in a new order each
  // visit, so the strip never shows two from the same channel in a row. YouTube's own player loads only after a tap, with
  // captions in the reader's language when the video has them.
  let newsVideos = [], newsQueue = [], newsShown = 0, paintedQueue = null;
  function queueNewsVideos() {
    const byChannel = new Map();
    for (const video of newsVideos) if (/^[\w-]{11}$/.test(video?.id || "") && video.title) (byChannel.get(video.channelId) || byChannel.set(video.channelId, []).get(video.channelId)).push(video);
    const channels = [...byChannel.values()];
    for (let i = channels.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [channels[i], channels[j]] = [channels[j], channels[i]]; }
    newsQueue = [];
    for (let round = 0; channels.some(list => list[round]); round += 1) for (const list of channels) if (list[round]) newsQueue.push(list[round]);
  }
  function newsVideoTile(video) {
    const tile = el("button", "sg-vid sg-vid--news"); tile.type = "button"; tile.setAttribute("aria-label", say("play", { title: video.title }));
    const pic = el("img", "sg-vid__pic"); pic.src = `https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`; pic.alt = ""; pic.loading = "lazy"; pic.decoding = "async"; pic.referrerPolicy = "no-referrer";
    const meta = el("span", "sg-vid__meta", [video.channel, say(`videoKind_${video.kind}`), ago(video.at)].filter(Boolean).join(" · "));
    const title = el("span", "sg-vid__t", video.title); title.translate = false;
    tile.append(pic, el("span", "sg-vid__play"), meta, title);
    tile.addEventListener("click", () => {
      const params = new URLSearchParams({ autoplay: "1", rel: "0", playsinline: "1", cc_load_policy: "1", cc_lang_pref: language, hl: language });
      const frame = el("iframe", "sg-vid__frame"); frame.src = `https://www.youtube.com/embed/${video.id}?${params}`; frame.title = video.title;
      frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; frame.allowFullscreen = true; frame.referrerPolicy = "strict-origin-when-cross-origin";
      const holder = el("div", "sg-vid sg-vid--on sg-vid--news"); holder.append(frame, meta.cloneNode(true), title.cloneNode(true)); tile.replaceWith(holder); playUntilGone(holder, tile);
    });
    return tile;
  }
  function paintNewsVideos(reset) {
    const box = byId("sgNewsVids"); if (!box) return;
    // Redrawing the issue keeps what is already shown (More, a playing video); only a new list starts again.
    if (reset && paintedQueue === newsQueue) return;
    if (reset) { box.replaceChildren(); newsShown = 0; paintedQueue = newsQueue; }
    const next = newsQueue.slice(newsShown, newsShown + 8);
    box.append(...next.map(newsVideoTile)); newsShown += next.length;
    byId("sgNewsVidsTitle").hidden = !newsShown;
    byId("sgMoreVids").hidden = newsShown >= newsQueue.length;
  }
  byId("sgMoreVids")?.addEventListener("click", () => paintNewsVideos(false));
  async function loadNewsVideos() {
    try { const data = await api("/signal/videos"); newsVideos = Array.isArray(data?.videos) ? data.videos : []; } catch { newsVideos = []; }
    queueNewsVideos();
    if (issue) paintWatch();
  }
  // Sharing (owner 11 Dec: "make it public and easy to share this needs to spread around"): the phone's own share sheet
  // where there is one, otherwise the link is copied. Nothing from other sites is loaded.
  async function shareUrl(url, title, button) {
    if (navigator.share) { try { await navigator.share({ title, url }); } catch {} return; }
    try { await navigator.clipboard.writeText(url); } catch { window.prompt(say("copyLink"), url); return; }
    if (!button) return;
    const before = button.textContent; button.textContent = say("copied");
    setTimeout(() => { button.textContent = before; }, 2000);
  }
  const SIGNAL_HOME = "https://danzstak.com/signal", SIGNAL_TITLE = "The Signal by DanzStak: independent music news, from the people who make it";
  if (navigator.share) byId("sgShareNative").hidden = false;
  byId("sgShareNative")?.addEventListener("click", event => shareUrl(SIGNAL_HOME, SIGNAL_TITLE, event.currentTarget));
  byId("sgShareCopy")?.addEventListener("click", async event => {
    const button = event.currentTarget, before = button.textContent;
    try { await navigator.clipboard.writeText(SIGNAL_HOME); button.textContent = say("copied"); setTimeout(() => { button.textContent = before; }, 2000); }
    catch { window.prompt(say("copyLink"), SIGNAL_HOME); }
  });
  function shareButton(url, title) {
    const button = el("button", "sg-row__share", say("share")); button.type = "button";
    button.setAttribute("aria-label", say("shareThis", { title }));
    button.addEventListener("click", () => shareUrl(url, title, button));
    return button;
  }
  // A member's story translated into the reader's language by the server (owner 11 Dec: "members articles translated").
  function trNote(story) {
    if (!story || !story.translatedFrom) return "";
    let name = story.translatedFrom;
    try { name = new Intl.DisplayNames([language], { type: "language" }).of(story.translatedFrom) || name; } catch { /* the code */ }
    return say("translatedFrom", { language: name });
  }
  function riverRow(story, { newsletter = false } = {}) {
    const row = el("article", "sg-row"), link = el("a", "sg-row__link"); link.href = story.url;
    link.append(story.picture ? picture(story.picture, "sg-row__pic") : posterTile("sg-row__pic", newsletter ? say("newsletter") : kicker(story)));
    const words = el("span", "sg-row__words");
    words.append(el("span", "sg-k", [newsletter ? say("newsletter") : kicker(story, { cover: issue?.cover?.id === story.id }), ago(story.createdAt)].filter(Boolean).join(" · ")));
    words.append(text("span", "sg-row__h", story.headline, story.language));
    if (story.deck || story.summary) words.append(text("span", "sg-row__d", story.deck || story.summary, story.language));
    words.append(el("span", "sg-b", [byline(story), trNote(story)].filter(Boolean).join(" · ")));
    link.append(words); row.append(link);
    if (story.url && /^https:\/\//.test(story.url)) row.append(shareButton(story.url, story.headline));
    return row;
  }
  // The issue as a music magazine (owner 20 Dec: "Make the signal layout for the next issue more like SPIN"; "Build this
  // layout"): the lead story across the page, "Just in" (the newest headlines, numbered), the next three as top stories,
  // then a block for each section with one big story and a short list. Every story shows once. A section (Tours, New
  // Music, Watch) or a short issue keeps the plain grid. "Just in" is the newest, never "most read": no reads are counted.
  const BLOCKS = [["release", "navMusic", "release"], ["news", "latest", ""], ["signing", "kind_signing", ""], ["tour", "navTours", "tour"], ["video", "navWatch", "watch"]];
  function justIn(stories) {
    const box = el("aside", "sg-justin"); box.setAttribute("aria-labelledby", "sgJustInTitle");
    const title = el("h3", "sg-justin__h", say("justIn")); title.id = "sgJustInTitle"; box.append(title);
    const list = el("ol", "sg-justin__list");
    [...stories].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || ""))).slice(0, 5).forEach((story, index) => {
      const item = el("li", "sg-justin__item"), link = el("a", "sg-justin__link"); link.href = story.url;
      link.append(el("span", "sg-justin__n", two(index + 1)), text("span", "sg-justin__t", story.headline, story.language));
      item.append(link); list.append(item);
    });
    box.append(list);
    return box;
  }
  function sectionBlock(kind, titleKey, go, stories) {
    const block = el("section", `sg-block sg-block--${kind}`), head = el("div", "sg-block__head");
    head.append(el("h3", "sg-block__h", say(titleKey)));
    if (go) { const all = el("button", "sg-block__all", `${say("seeAll")} →`); all.type = "button"; all.addEventListener("click", () => window.dispatchEvent(new CustomEvent("sg-go", { detail: go }))); head.append(all); }
    const body = el("div", "sg-block__body"), side = el("div", "sg-block__list");
    stories.forEach((story, index) => { const row = riverRow(story); if (index === 0) { row.classList.add("sg-row--big"); body.append(row); } else { row.classList.add("sg-row--small"); side.append(row); } });
    if (side.children.length) body.append(side); else body.classList.add("sg-block__body--solo");
    block.append(head, body);
    return block;
  }
  function paintRiver() {
    const list = byId("signalList"); list.replaceChildren();
    const shown = issue.stories.filter(story => !filter || story.kind === filter);
    byId("signalLatest").textContent = filter === "release" ? say("navMusic") : filter === "tour" ? say("navTours") : filter === "video" ? say("navWatch") : say("latest");
    // Cut and paste: the cards above are the front page, so this list repeats them and stays out until a section is picked.
    const cards = document.documentElement.dataset.sgLook === "cutpaste";
    byId("sgNews").classList.toggle("sg-sec--repeat", cards && !picked);
    const magazine = !cards && !filter && shown.length >= 4;
    if (magazine) byId("signalLatest").textContent = say("navIssue");
    list.classList.toggle("sg-river--mag", magazine);
    if (!shown.length) { list.append(el("p", "signal-empty", say("empty"))); return; }
    if (!magazine) { for (const story of shown) list.append(riverRow(story)); return; }
    const [lead, ...rest] = shown;
    const leadRow = riverRow(lead); leadRow.classList.add("sg-row--lead"); list.append(leadRow, justIn(shown));
    const top = el("div", "sg-topgrid"); rest.slice(0, 3).forEach(story => top.append(riverRow(story))); list.append(top);
    const more = rest.slice(3), known = BLOCKS.map(([kind]) => kind);
    for (const [kind, titleKey, go] of BLOCKS) {
      const stories = more.filter(story => (known.includes(story.kind) ? story.kind : "news") === kind);
      if (stories.length) list.append(sectionBlock(kind, titleKey, go, stories));
    }
  }
  // Around the scene as photo cards (owner 11 Dec: "get the previews to the articles", "look dope as spin"): each card is the
  // outlet's own article with the picture its feed or page gives, the outlet tag on the picture, the headline in display
  // type and a link out. No picture: a type poster of the outlet's name. The whole card opens the outlet's page.
  // From the tenth card on a phone, a small picture beside the headline, so a full page of news stays easy to scroll.
  function sceneCard(row, index) {
    const card = el("a", `sg-scard${index === 0 ? " sg-scard--lead" : index >= 9 ? " sg-scard--small" : ""}`); card.href = row.link; card.target = "_blank"; card.rel = "noopener";
    const frame = el("span", "sg-scard__frame");
    const poster = () => posterTile(`sg-scard__poster sg-scard__poster--${index % 4}`, row.outlet || "");
    if (/^https:\/\//.test(row.picture || "")) {
      const img = el("img", "sg-scard__pic"); img.src = row.picture; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => img.replaceWith(poster()));
      frame.append(img);
    } else frame.append(poster());
    frame.append(el("span", "sg-scard__tag", row.outlet || ""));
    card.append(frame);
    const words = el("span", "sg-scard__words");
    words.append(el("span", "sg-k sg-k--grey", ago(row.at)), el("span", "sg-scard__h", row.headline), el("span", "sg-wire__out", `${say("readOn", { outlet: row.outlet })} ↗`));
    card.append(words);
    const item = el("li", "sg-wire__row"); item.append(card);
    return item;
  }
  function paintScene() {
    const rows = Array.isArray(issue.scene) ? issue.scene : [];
    const list = byId("sgSceneList"); list.replaceChildren();
    rows.forEach((row, index) => list.append(sceneCard(row, index)));
    byId("sgScene").hidden = !rows.length;
  }
  // A new look each issue (owner 1 Jan 2027: "the signal needs to change it up each issue"): Issue 1 keeps the house
  // look, then the looks take turns from Issue 2: cut and paste first (owner 1 Jan: "use that for the issue 2"), then
  // riot (signal-looks.css). ?look=riot or ?look=cutpaste previews one.
  const LOOKS = ["cutpaste", "riot"];
  function lookFor(n) {
    const asked = new URLSearchParams(location.search).get("look");
    if (asked === "house") return "";
    if (LOOKS.includes(asked)) return asked;
    return n >= 2 ? LOOKS[(n - 2) % LOOKS.length] : "";
  }
  function paintIssueLine() {
    const n = issue.issue.number;
    const look = lookFor(n);
    if (look) document.documentElement.dataset.sgLook = look; else delete document.documentElement.dataset.sgLook;
    for (const node of document.querySelectorAll(".sgIssueN")) node.textContent = String(n);
    for (const node of document.querySelectorAll(".sgIssueNN")) node.textContent = two(n);
    byId("sgIssueNo").textContent = two(n);
    for (const node of document.querySelectorAll(".sgIssueMonth")) node.textContent = monthName(issue.issue.month);
  }
  async function loadIssue() {
    status.textContent = say("loading");
    try {
      const data = await api(`/signal/issue/current?lang=${language}`);
      if (!data || !data.issue || !Number(data.issue.number)) throw new Error("no issue");
      issue = data;
      for (const key of ["contents", "stories", "scene"]) if (!Array.isArray(issue[key])) issue[key] = [];
      status.textContent = "";
      paintIssueLine(); paintCover(); paintLedes(); paintWatch(); paintRiver(); paintScene(); paintDesk();
    } catch {
      status.textContent = say("issueFailed");
      byId("sgLede1").hidden = false;
    }
  }
  async function loadNewsletters() {
    try {
      const data = await api("/signal/stories");
      const month = issue?.issue?.month || "";
      const news = (Array.isArray(data.newsletters) ? data.newsletters : []).filter(item => !month || String(item.createdAt || "").slice(0, 7) === month || String(item.createdAt || "").slice(0, 7) >= month)
        .map(item => ({ kind: "newsletter", headline: item.subject, summary: item.preheader, picture: item.picture, act: item.act, url: item.url, createdAt: item.createdAt, genres: [] }));
      byId("sgNewsletterList").replaceChildren(...news.map(item => riverRow(item, { newsletter: true })));
      byId("sgNewsletters").hidden = !news.length;
      document.querySelector('[data-go="newsletters"]').hidden = !news.length;
    } catch { document.querySelector('[data-go="newsletters"]').hidden = true; }
  }
  // Back issues: only months that are over (owner 11 Dec: "There wont be any back issues yet"). Until Issue 1 closes, the
  // section and its tab stay hidden.
  async function loadShelf() {
    const shelf = byId("sgShelf");
    let issues = [];
    try { issues = (await api("/signal/issues")).issues || []; } catch { issues = []; }
    const past = issues.filter(entry => !entry.open && entry.url);
    byId("back").hidden = !past.length;
    const tab = document.querySelector('.sg-nav__item[data-go="back"]'); if (tab) tab.hidden = !past.length;
    shelf.replaceChildren();
    for (const entry of past) {
      const link = el("a", "sg-iss"); link.href = entry.url;
      const face = el("span", "sg-iss__c");
      if (entry.drawnCover) face.append(picture(entry.drawnCover, "sg-iss__pic"));
      else { face.append(el("span", "", say("issueWord")), el("br"), el("span", "", two(entry.number))); face.append(el("span", "sg-dot", ".")); }
      link.append(face, el("span", "sg-iss__l", monthName(entry.month)));
      shelf.append(link);
      // The back issue as a downloadable zine (owner 16 Dec): signal.html?pdf=<n>.
      const pdf = el("a", "sg-iss__pdf", "PDF"); pdf.href = `/signal.html?pdf=${Number(entry.number)}`; pdf.setAttribute("aria-label", `${say("issueWord")} ${two(entry.number)} PDF`);
      shelf.append(pdf);
    }
  }

  // Every platform spot opens with a picture: Sigmund's face, or the spot's own drawing (vector, in colour, with a little motion).
  const SPOT_ART = new Set(["epk", "ai-epk", "booking", "newsletters", "sync", "bazaar", "gigs"]);
  function spotArt(spot) {
    const art = el("span", "sg-spot__art");
    const src = spot.id === "sigmund" ? "/assets/sigmund-face.jpg" : SPOT_ART.has(spot.id) ? `/assets/signal/spots/${spot.id}.svg?v=1` : "";
    if (src) { const img = el("img", "sg-spot__face"); img.src = src; img.alt = ""; img.setAttribute("aria-hidden", "true"); img.loading = "lazy"; img.decoding = "async"; art.append(img); }
    return art;
  }

  // ---- The platform between the stories (spec 58 v2): spots from signal-spots.json, never a price (owner 16 Dec: "no prices in ads").
  async function loadSpots() {
    let data;
    try { data = await (await fetch("/assets/signal-spots.json?v=4", { cache: "no-cache" })).json(); } catch { return; }
    const pick = map => (map && (map[language] || map.en)) || "";
    const card = spot => {
      const words = pick(spot.words);
      const box = el("div", "sg-spot");
      // The tile's words sit over its picture, like a magazine card.
      const art = spotArt(spot), over = el("span", "sg-spot__over");
      over.append(el("span", "sg-spot__tag", words.tag || pick(data.tag)), el("b", "sg-spot__name", String(words.name || "")));
      // The logo on every ad (owner 26 Dec 2026: "on any ad on any post always use the logo").
      const logo = el("img", "sg-spot__logo"); logo.src = "/assets/danzstak-logo-192.png"; logo.alt = "DanzStak"; logo.width = 48; logo.height = 48; logo.loading = "lazy"; logo.decoding = "async";
      art.append(over, logo); box.append(art);
      box.append(el("p", "sg-spot__copy", words.copy || ""));
      const go = el("a", "sg-spot__go", `${words.go} →`); go.href = spot.link; box.append(go);
      return box;
    };
    const shown = data.spots || [];
    byId("sgSpots1").replaceChildren(...shown.slice(0, 4).map(card));
    byId("sgSpots2").replaceChildren(...shown.slice(4, 8).map(card));

  }

  // "Get on the list": until distribution opens, a member joins DanzStak News, where the opening is announced.
  byId("sgDistJoin").addEventListener("click", async () => {
    const note = byId("sgDistNote"), button = byId("sgDistJoin");
    if (who.known && !who.signedIn) { location.assign("https://danzstak.com/?src=signal"); return; }
    button.disabled = true;
    try { await api("/fans/join", { method: "POST", body: JSON.stringify({ member: "danzstak", language }) }); note.textContent = say("distJoined"); }
    catch (error) { note.textContent = error?.status === 401 ? say("distSignedOut") : say("sorry"); }
    finally { note.hidden = false; button.disabled = false; }
  });

  // ---- The section nav: sticky; a tap goes to its part of the issue (New Music and Tours narrow the News list).
  const nav = byId("signalSections");
  function go(where) {
    for (const item of nav.querySelectorAll(".sg-nav__item")) { const on = item.dataset.go === where; item.classList.toggle("on", on); if (on) item.setAttribute("aria-current", "true"); else item.removeAttribute("aria-current"); }
    const offset = () => nav.getBoundingClientRect().height + 4;
    const to = target => { if (!target) return; window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset(), behavior: "instant" in document.documentElement.style ? "instant" : "auto" }); };
    if (where === "issue") { filter = ""; picked = false; if (issue) paintRiver(); to(byId("sgTop")); return; }
    if (where === "watch" && !byId("sgWatch").hidden) { to(byId("sgWatch")); return; }
    if (where === "newsletters") { to(byId("sgNewsletters")); return; }
    if (where === "back") { to(byId("back")); return; }
    filter = where === "release" ? "release" : where === "tour" ? "tour" : where === "watch" ? "video" : "";
    picked = true;
    if (issue) paintRiver();
    to(byId("sgNews"));
  }
  nav.addEventListener("click", event => { const item = event.target.closest(".sg-nav__item"); if (item) go(item.dataset.go); });
  window.addEventListener("sg-go", event => go(event.detail));

  // ---- The editor's desk (owners only; the server checks): this month's cover and editor's letter.
  function paintDesk() {
    if (!who.editor || !issue || !issue.issue.open) { byId("sgDesk").hidden = true; return; }
    const fill = (select, chosen) => {
      select.replaceChildren(el("option", "", say("deskNone")));
      select.firstChild.value = "";
      for (const story of issue.stories) { const option = el("option", "", `${story.act}: ${story.headline}`); option.value = story.id; option.selected = story.id === chosen; select.append(option); }
    };
    fill(byId("sgDeskCover"), issue.cover?.id || ""); fill(byId("sgDeskEditor"), issue.editorId || "");
    byId("sgDesk").hidden = false;
  }
  byId("sgDeskSave").addEventListener("click", async () => {
    const note = byId("sgDeskNote"); note.replaceChildren();
    try {
      await api("/ops/signal-issue", { method: "POST", body: JSON.stringify({ number: issue.issue.number, cover: byId("sgDeskCover").value, editor: byId("sgDeskEditor").value }) });
      note.textContent = say("deskSaved"); await loadIssue();
    } catch (error) {
      if (error?.data?.reauthenticationRequired) { const again = el("a", "", say("deskSignIn")); again.href = `${API}/auth/reauth?next=signal`; note.append(again); }
      else note.textContent = error?.data?.error || say("sorry");
    }
  });
  // ---- The writer: any signed-in member with a name (a published EPK adds the act's photo and logo).
  const form = byId("signalForm"), writeBox = byId("signalWrite"), errorLine = byId("signalError");
  function fail(text) { errorLine.textContent = text; errorLine.hidden = !text; }
  function draft() {
    const kind = form.querySelector("input[name=kind]:checked")?.value || "news";
    return { kind, headline: byId("signalHeadline").value.trim(), city: byId("signalCity").value.trim(), body: byId("signalBody").value.trim(), link: byId("signalLink").value.trim(), language: byId("signalLanguage").value, ...(storyPicture ? { pictureKey: storyPicture.key } : {}) };
  }
  // The story's own picture: uploaded to the member's own media (the same ticket newsletters use), kept as a key.
  let storyPicture = null;
  async function uploadPicture(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(say("pictureType"));
    if (file.size > 10 * 1024 * 1024) throw new Error(say("pictureBig"));
    try {
      const ticket = await api("/stories", { method: "POST", body: JSON.stringify({ contentType: file.type, purpose: "epk" }) });
      if (!ticket?.uploadUrl || !ticket?.mediaKey) throw new Error("");
      const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!put.ok) throw new Error("");
      return { key: ticket.mediaKey, preview: URL.createObjectURL(file) };
    } catch { throw new Error(say("pictureFailed")); }
  }
  function paintPicture() {
    const thumb = byId("signalPictureThumb");
    thumb.hidden = !storyPicture; if (storyPicture) thumb.src = storyPicture.preview;
    byId("signalPictureRemove").hidden = !storyPicture;
    byId("signalPictureAdd").textContent = say(storyPicture ? "changePicture" : "addPicture");
  }
  byId("signalPictureAdd").addEventListener("click", () => byId("signalPictureFile").click());
  byId("signalPictureRemove").addEventListener("click", () => { storyPicture = null; paintPicture(); });
  byId("signalPictureFile").addEventListener("change", async () => {
    const input = byId("signalPictureFile"), file = input.files?.[0]; input.value = "";
    if (!file) return;
    const note = byId("signalPictureNote"); note.textContent = say("pictureUploading"); fail("");
    try { storyPicture = await uploadPicture(file); note.textContent = ""; paintPicture(); }
    catch (error) { note.textContent = ""; fail(error.message); }
  });
  function check(story) {
    if (story.headline.length < 8) return say("headlineShort");
    if (story.body.length < 40) return say("bodyShort");
    if (story.link && !/^https:\/\/\S{4,}$/i.test(story.link)) return say("linkBad");
    return "";
  }
  let act = "", actPhoto = "", actLogo = "";
  // The preview is the article page itself, as readers will see it in the zine (owner 9 Dec: "show users what their
  // article looks like in an online zine"): the masthead, kind, headline, the act's logo and byline, the EPK photo,
  // the dateline and the story with its drop cap, then the link.
  function showPreview(story) {
    const page = byId("signalPreviewCard"); page.replaceChildren();
    const mast = el("div", "signal-zine__mast");
    const logo = el("img", "signal-zine__logo"); logo.src = "/assets/signal/the-signal-masthead.png"; logo.alt = "The Signal by DanzStak"; logo.width = 966; logo.height = 358;
    mast.append(logo, el("span", "signal-zine__date", new Date().toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" })));
    const article = el("div", "signal-zine__article");
    article.append(el("p", "signal-kicker", say(`kind_${story.kind}`)));
    const n = String(story.headline || "").length;
    const headline = el("h2", `signal-headline${n > 90 ? " signal-headline--longer" : n > 55 ? " signal-headline--long" : ""}`, story.headline); headline.lang = story.language; article.append(headline);
    const meta = el("p", "signal-meta");
    if (actLogo) { const img = el("img", "signal-meta__logo"); img.src = actLogo; img.alt = ""; img.width = 40; img.height = 40; img.addEventListener("error", () => img.remove()); meta.append(img); }
    meta.append(el("span", "signal-meta__by", say("by", { act })));
    article.append(meta);
    const shownPhoto = storyPicture?.preview || actPhoto;
    if (shownPhoto) { const figure = el("figure", "signal-photo"); const img = el("img"); img.src = shownPhoto; img.alt = act; img.addEventListener("error", () => figure.remove()); figure.append(img); article.append(figure); }
    const body = el("div", "signal-body"); body.lang = story.language;
    story.body.split(/\n{2,}/).forEach((part, index) => {
      const p = el("p");
      if (index === 0 && story.city) { p.append(el("span", "signal-dateline", story.city.toUpperCase()), " — "); }
      // As on the article page: each web address is a link.
      part.split(/(https:\/\/[^\s<>"']+)/).forEach((piece, at) => {
        if (at % 2 === 0) { p.append(piece); return; }
        const tail = (piece.match(piece.includes("(") ? /[.,;:!?\]]+$/ : /[.,;:!?)\]]+$/) || [""])[0], url = piece.slice(0, piece.length - tail.length), a = el("a");
        a.href = url; a.target = "_blank"; a.rel = "noopener";
        url.replace(/^https:\/\//i, "").split("/").forEach((part, n) => { if (n) a.append("/", el("wbr")); a.append(part); });
        p.append(a, tail);
      });
      body.append(p);
    });
    article.append(body);
    if (story.link) { const links = el("p", "signal-links"); const a = el("a", "signal-button signal-button--quiet", story.link.replace(/^https:\/\//, "").slice(0, 60)); a.href = story.link; a.target = "_blank"; a.rel = "noopener"; links.append(a); article.append(links); }
    page.append(mast, article);
    form.hidden = true; byId("signalPreview").hidden = false;
    byId("signalPreview").scrollIntoView({ block: "start" });
    byId("signalPublish").focus({ preventScroll: true });
  }
  form.addEventListener("submit", event => {
    event.preventDefault();
    const story = draft(), problem = check(story);
    fail(problem);
    if (!problem) showPreview(story);
  });
  byId("signalBody").addEventListener("input", () => { byId("signalCount").textContent = say("count", { n: byId("signalBody").value.length }); });
  byId("signalEdit").addEventListener("click", () => { byId("signalPreview").hidden = true; form.hidden = false; byId("signalHeadline").focus(); });
  byId("signalCancel").addEventListener("click", () => { writeBox.hidden = true; byId("signalWriteOpen").hidden = false; });
  function openWriter() {
    writeBox.hidden = false; byId("signalWriteOpen").hidden = true; form.hidden = false; byId("signalPreview").hidden = true;
    writeBox.scrollIntoView({ block: "start" });
    byId("signalHeadline").focus({ preventScroll: true });
  }
  byId("signalWriteOpen").addEventListener("click", openWriter);
  // "Publish your story" at the top: the writer for a member, DanzStak's sign-up for a visitor.
  byId("signalWriteTop").addEventListener("click", event => {
    if (who.canWrite) { event.preventDefault(); openWriter(); }
    else if (who.known && !who.signedIn) { event.preventDefault(); location.assign("https://danzstak.com/?src=signal"); }
  });
  byId("signalPublish").addEventListener("click", async () => {
    const button = byId("signalPublish"); button.disabled = true; const label = button.textContent; button.textContent = say("sending");
    try {
      const { story } = await api("/signal/stories", { method: "POST", body: JSON.stringify(draft()) });
      form.reset(); storyPicture = null; paintPicture(); byId("signalCount").textContent = say("count", { n: 0 }); byId("signalLanguage").value = WORDS[language] || language === "en" ? language : "en";
      byId("signalPreview").hidden = true; form.hidden = false; writeBox.hidden = true; byId("signalWriteOpen").hidden = false;
      status.textContent = say("published");
      if (story) location.assign(story.url);
    } catch (error) {
      byId("signalPreview").hidden = true; form.hidden = false;
      fail(error?.data?.error || say("sorry"));
    } finally { button.disabled = false; button.textContent = label; }
  });

  function mineRow(story) {
    const row = el("li", "signal-mine__row");
    const link = el("a", "signal-mine__headline", story.headline); link.href = story.url; link.lang = story.language || "";
    const thumb = el("img", "signal-mine__pic"); thumb.alt = ""; thumb.loading = "lazy"; thumb.addEventListener("error", () => { if (!thumb.src.endsWith("/the-signal-mark.png")) thumb.src = "/assets/signal/the-signal-mark.png"; }); if (story.picture) thumb.src = story.picture; else thumb.hidden = true;
    row.append(thumb, link, el("span", "signal-mine__date", day(story.createdAt)));
    const file = el("input"); file.type = "file"; file.accept = "image/jpeg,image/png,image/webp"; file.hidden = true;
    const change = el("button", "signal-button signal-button--quiet signal-button--small signal-mine__change", say("changePicture")); change.type = "button";
    change.addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      const picked = file.files?.[0]; file.value = "";
      if (!picked) return;
      change.disabled = true; status.textContent = say("pictureUploading");
      try {
        const { key, preview } = await uploadPicture(picked);
        const answer = await api(`/signal/stories/${encodeURIComponent(story.id)}`, { method: "POST", body: JSON.stringify({ pictureKey: key }) });
        thumb.src = preview; thumb.hidden = false;
        if (answer?.story) Object.assign(story, answer.story);
        await loadIssue().catch(() => {});
        status.textContent = say("pictureChanged");
      } catch (error) { status.textContent = error?.data?.error || error?.message || say("sorry"); }
      finally { change.disabled = false; }
    });
    const acts = el("div", "signal-mine__acts"); acts.append(change);
    row.append(acts, file);
    const button = el("button", "signal-button signal-button--quiet signal-button--small signal-mine__down", say("takeDown")); button.type = "button";
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = say("takeDownAgain"); return; }
      button.disabled = true;
      try { await api(`/signal/stories/${encodeURIComponent(story.id)}`, { method: "DELETE" }); row.remove(); status.textContent = say("removed"); loadIssue(); }
      catch (error) { status.textContent = error?.data?.error || say("sorry"); button.disabled = false; armed = false; button.textContent = say("takeDown"); }
    });
    acts.append(button);
    const extension = window.danzstakSigmundExtension?.release(story, "signal-button signal-button--quiet signal-button--small signal-mine__extension", text => { status.textContent = text; });
    if (extension) acts.append(extension);
    return row;
  }
  async function member() {
    try {
      const data = await api("/signal/mine");
      who = { known: true, signedIn: true, canWrite: Boolean(data.act), editor: Boolean(data.editor) };
      act = data.act || ""; actPhoto = data.photo || ""; actLogo = data.logo || "";
      paintDesk();
      if (!act) {
        const note = byId("signalWriteNote"); note.textContent = say("needName") + " ";
        const open = el("a", "", say("openProfile")); open.href = "/profile.html"; note.append(open);
        byId("signalForm").hidden = true; writeBox.hidden = false; return;
      }
      byId("signalWriteOpen").hidden = false;
      byId("signalLanguage").value = WORDS[language] || language === "en" ? language : "en";
      const stories = Array.isArray(data.stories) ? data.stories : [];
      byId("signalMine").hidden = false;
      byId("signalMineList").replaceChildren(...(stories.length ? stories.map(mineRow) : [el("li", "signal-empty", say("none"))]));
    } catch (error) {
      if (error?.status === 401) { who = { known: true, signedIn: false, canWrite: false }; byId("signalJoin").hidden = false; }
    }
  }
  const memberLoad = member();
  loadIssue().then(() => Promise.all([loadNewsletters(), loadShelf()]));
  loadNewsVideos();
  memberLoad.finally(loadSpots);
})();
