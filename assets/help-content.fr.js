// DanzStak Help: French translation of help-content.en.js (same section ids, article ids and blocks).
(function () {
  "use strict";
  const sections = [
    { id: "products", title: "Comment marche DanzStak", articles: [
      { id: "epk", q: "C'est quoi le créateur d'EPK ?", a: [
        { price: "Gratuit" },
        "Crée ton dossier de presse électronique étape par étape : bio, photos, vidéo, sorties, concerts, plan de scène et fiche technique. Publie-le et partage son lien et son code QR. Le créer, le modifier et l'envoyer toi-même, c'est gratuit, pour toujours." ] },
      { id: "aiEpk", q: "C'est quoi l'EPK par IA ?", a: [
        { price: "6,30 $" },
        "L'IA de DanzStak trouve tes propres pages (Discogs, YouTube, streaming et plus), te demande « C'est toi ? » pour que tu coches seulement les tiennes, et rédige un brouillon d'EPK à partir de toute ta carrière. Tu vérifies chaque mot avant que quoi que ce soit soit publié. Autant de refontes par IA que tu veux sont incluses, 3 toutes les 24 heures." ] },
      { id: "aiRedesign", q: "C'est quoi la refonte par IA ?", a: [
        { price: "Gratuit" },
        "L'IA réécrit et remet en forme un EPK qu'elle a créé pour toi. Rien ne change avant que tu l'aies vérifié. C'est inclus avec ton EPK par IA : autant que tu veux, 3 toutes les 24 heures. Chacune se rouvre 24 heures après l'avoir utilisée, et l'écran dit quand la prochaine s'ouvre. Ça ne se vend pas seul." ] },
      { id: "aiProfile", q: "C'est quoi le profil par IA ?", a: [
        { price: "6,30 $" },
        "L'IA prépare ton profil DanzStak (couverture, photo, nom, à propos, bandeau boutique) à partir des pages que tu confirmes. Tu le vérifies d'abord. Tu paies une fois, puis tu fais autant de brouillons que tu veux, 3 toutes les 24 heures." ] },
      { id: "aiShop", q: "C'est quoi la boutique par IA ?", a: [
        { price: "6,30 $" },
        "L'IA prépare ta boutique et rédige jusqu'à 10 annonces à partir de tes photos et de tes pages. Tu vérifies chaque annonce avant sa mise en ligne." ] },
      { id: "shopManager", q: "C'est quoi Shop Manager AI ?", a: [
        { price: "21,20 $" },
        "Comme la boutique par IA, pour 250 annonces maximum d'un coup.",
        { soon: "Shop Manager AI n'est pas encore en vente." } ] },
      { id: "email", q: "Combien coûte un e-mail de booking ?", a: [
        { price: "3,65 $" },
        "Depuis la Scène, tu choisis des salles, des disquaires, des radios ou la presse, et chacun reçoit un e-mail personnel avec un lien privé vers ton EPK. Les réponses te reviennent dans SYNC.",
        "Un e-mail, c'est un crédit. Le crédit n'est utilisé que quand la salle ouvre ton EPK ; s'il n'est pas ouvert sous 30 jours, il te revient." ] },
      { id: "packs", q: "C'est quoi les packs Starter, Club et Tour ?", a: [
        { price: "22,20 $+" },
        { list: ["Starter Pack : un EPK par IA et 11 e-mails de booking, 22,20 $.", "Club Pack : un EPK par IA et 21 e-mails de booking, 34,98 $.", "Tour Pack : un EPK par IA, 31 e-mails de booking et le Tour Itinerary, 45,05 $."] },
        "Les e-mails restent sur ton compte jusqu'à ce que tu les envoies.",
        { soon: "Les packs ne sont pas encore en vente. Les e-mails de booking à l'unité, si." } ] },
      { id: "trackLists", q: "Comment fonctionnent les listes de titres pour les droits ?", a: [
        { price: "Gratuit" },
        "Menu → Listes de titres. Note la date et ce que tu as joué : titre, artiste, et les auteurs si tu les connais. Une liste, jamais d'audio.",
        "Tu peux coller une liste, choisir un fichier texte ou CSV, ou copier une ancienne liste.",
        "Pour une date aux Pays-Bas, DanzStak propose BumaStemra. Tu te connectes à ton propre compte MijnBumaStemra et tu y déposes la liste. DanzStak ne la dépose pas pour toi.",
        "Pas besoin d'être membre de BumaStemra. Il faut un compte MijnBumaStemra gratuit, qui ne fait pas de toi un membre. Les droits vont aux auteurs des œuvres jouées, et DanzStak ne peut pas promettre de paiement.",
        "Pour une date aux États-Unis, DanzStak propose BMI. BMI Live est réservé aux auteurs BMI qui ont joué ce soir-là, et tu saisis toi-même la date. Avec ASCAP, SESAC ou une autre société, déclare-la chez elle.",
        "Envoie la liste de ton logiciel DJ : rekordbox, Serato, Traktor, Engine DJ, VirtualDJ, djay ou Mixxx (TXT, CSV, M3U, M3U8, NML, XML, JSON, HTML ou PLS), ou un fichier Excel (XLSX). Le fichier est lu sur ton appareil et les fichiers audio sont refusés.",
        "Enregistre une fois tes morceaux dans Mes titres. Les auteurs BMI peuvent utiliser le fichier de catalogue de leur compte BMI (Works Catalog, Reports, Export All to CSV). Après une date, touche les titres que tu as joués et DanzStak les met dans l'ordre demandé par BMI Live. DanzStak n'a jamais besoin de ton accès BMI.",
        "Le lendemain d'une date de ton calendrier, DanzStak te le rappelle une fois, puis une autre le troisième jour s'il n'y a pas de liste. Tu peux le désactiver en bas de Listes de titres.",
        "Listes de titres → Mes titres → Vérifier mes droits compare la liste de tes œuvres auprès de ta société avec Mes titres. Tu télécharges ou copies cette liste toi-même ; elle est lue sur ton appareil et n'est pas gardée. Tu vois ce qui n'y est pas, les titres presque pareils et ceux que tu peux ajouter. Seuls les titres sont comparés, et rien ne change auprès de ta société."
      ] },
      { id: "royalties", q: "Comment m'inscrire pour mes royalties ?", a: [
        "Music HQ → Royalties (dans le Menu). Quelques questions montrent les inscriptions qu'il te faut : ASCAP ou BMI, SoundExchange, The MLC, Songtrust ou la Harry Fox Agency, ou la société de ton pays.",
        "Écris une fois tes infos et tes chansons, avec chaque auteur et sa part. La page de chaque organisme te donne le lien du formulaire, tes réponses à copier et ce que toi seul peux faire.",
        "Avec l'extension de Sigmund, il met noms, titres et codes dans les formulaires de SoundExchange et de The MLC avec toi. Les règles des autres sites ne l'autorisent pas, ou il n'a pas pu les lire : là, tu copies.",
        "Pièce d'identité, impôts, banque, signature et Envoyer restent toujours à toi. DanzStak ne demande jamais de numéro de sécurité sociale, de compte ou de mot de passe. Les royalties ne sont jamais promises : l'inscription te permet de toucher ce qui t'est dû.",
        "Une fois par jour, Sigmund cherche tes nouvelles sorties sur Deezer et Apple Music, d'après ton EPK publié. Quand il en trouve une, une notification ouvre sa conversation et il te montre comment remplir les formulaires. Tu peux la couper sur la page Royalties.",
        "Royalties n'est pas ouvert sur tous les comptes." ] },
      { id: "postGig", q: "Comment publier une date ?", a: [
        { price: "Gratuit" },
        "Écris « publier une date » à Sigmund, ou va dans La Scène → Appels ouverts → Publier une date. Toute personne avec un compte gratuit peut le faire : un bar, un festival, un promoteur, un mariage.",
        "Dis ce qu'il te faut avec tes mots et Sigmund remplit le formulaire, ou remplis-le toi-même. Tu dis combien l'artiste est payé et s'il doit payer quelque chose. Sigmund vérifie, puis la date rejoint les appels ouverts, aussi sur la liste publique danzstak.com/gigs.html.",
        "Les groupes te répondent sur DanzStak. Ta cloche te prévient et tu lis les propositions dans Publier une date. Ton nom, ton e-mail et ton téléphone ne sont jamais montrés. Ferme-la quand tu veux ; elle se ferme seule après le dernier jour.",
        "Une date publiée par un membre est indiquée, car DanzStak n'a pas vérifié qui est derrière. N'envoie jamais d'argent ni de coordonnées bancaires pour jouer. Si quelque chose cloche, touche Signaler." ] },
      { id: "facebookPage", q: "Sigmund peut-il arranger mes pages sociales ?", a: [
        { price: "Gratuit" },
        "Music HQ → Pages sociales (dans le Menu). Choisis ce que la Page doit t'apporter, puis montre-la à Sigmund : colle ce qu'elle dit, ajoute des captures d'écran quand c'est proposé, ou utilise ton EPK. Il la regarde comme un attaché de presse : ce qu'on voit en premier, quoi garder, quoi changer.",
        "Il écrit la ligne sous ton nom et ton À propos. Lis-les et change ce que tu veux. Pour une publication, envoie-lui d'abord une photo, dans Ta semaine de publications.",
        "Avec son extension, ouvre ta Page dans Chrome sur un ordinateur, touche la zone à changer, puis touche Sigmund. Il met les mots et peut annuler. C'est toi qui touches Enregistrer ou Publier. Sans extension, copie chaque partie.",
        "Si tu vois Connecter ta page, tu peux appuyer une fois sur Autoriser. Sigmund regarde ta Page, montre chaque changement et les fait après ton oui. Sans cela, il ne lit pas ta Page et ne publie pas pour toi. Chaque fois utilise une de tes questions du jour." ] },
      { id: "social", q: "Sigmund peut-il écrire aux gens sur les réseaux sociaux ?", a: [
        { price: "Gratuit" },
        "Music HQ → Messages sur les réseaux (dans le Menu). Dis pour qui c'est et de quoi ça parle. Sigmund écrit un court message avec tes mots et ton EPK, et tu peux tout changer.",
        "C'est toi qui l'envoies, une personne à la fois. Avec l'extension de Sigmund, ouvre la conversation d'une personne sur TikTok, Bluesky ou une autre appli sociale, écris son nom et il met le message dans la zone de texte. Sur les autres réseaux, il le copie. Pour Telegram, un lien ouvre la conversation avec les mots prêts.",
        "Sigmund ne touche jamais Envoyer, ne lit pas tes conversations et n'écrit pas à toute une page. Il s'arrête à 20 par jour, car les réseaux bloquent les comptes qui ressemblent à du spam. Pour tous tes fans d'un coup, envoie une newsletter.",
        "Chaque message qu'il écrit utilise une de tes questions du jour. DanzStak ne garde ni le message ni les noms." ] },
      { id: "beforeSign", q: "Comment vérifier un contrat avant de signer ?", a: [
        { price: "Gratuit" },
        "Demande à Sigmund pour chaque partie qui te fait douter : colle le texte, 1 000 caractères à la fois au plus. Il t'explique simplement et propose quoi demander. Chaque fois utilise une de tes questions du jour.",
        "Regarde cinq choses : les frais, payer pour jouer, qui garde les droits, combien de temps ça dure et comment en sortir.",
        "Ce sont des suggestions, pas un avis juridique, et il ne te dit jamais de signer ou de ne pas signer. Il peut rater des choses. Avant de signer, fais tout lire par un avocat spécialisé en musique.",
        "Lui donner le contrat entier en fichier fait partie du Sigmund payant. Il n'est pas encore en vente." ] },
      { id: "numbers", q: "Comment fonctionne Mes chiffres ?", a: [
        { price: "Gratuit" },
        "Music HQ → Mes chiffres montre les disques vendus sur 7, 30 ou 90 jours, par sortie, par format et par jour.",
        "Les deux comptes sont côte à côte et ne sont jamais additionnés. Bazaar compte les commandes payées ; les commandes de test ne comptent pas et un remboursement complet retire la vente. Aux concerts, c'est ce que tu écris après une date, indiqué comme déclaré par l'artiste.",
        "Ajoute tes sorties, puis associe chaque annonce du Bazaar à l'une d'elles. DanzStak peut proposer une association, et c'est toi qui dis oui. Une annonce pas encore associée n'est pas comptée.",
        "Un compte que personne n'a donné s'affiche --, pas 0. Toi seul vois tes chiffres, sauf si tu mets une sortie au DanzStak Chart - Weekly.",
        "DanzStak Chart - Weekly est dans The Signal. Il est désactivé pour chaque sortie tant que tu n'ouvres pas la sortie dans Mes chiffres pour l'activer. Il classe les disques vendus au Bazaar du vendredi au jeudi, 4 au plus par acheteur. Les ventes que tu déclares à tes concerts sont à côté et ne changent pas la place. Quand trop peu de sorties remplissent les conditions, il n'y a pas de classement cette semaine-là. Tu peux retirer une sortie à tout moment, et elle quitte aussi les semaines passées.",
        "Pour les écoutes, ajoute ton propre rapport : télécharge-le depuis Spotify for Artists, DistroKid, TuneCore, CD Baby ou un autre distributeur avec le bouton du site, puis choisis le fichier. Il est lu sur ton appareil. Les colonnes d'argent ne sont jamais envoyées, gardées ni montrées. Tu vérifies avant d'ajouter, les mois restent des mois, et le même rapport deux fois ne compte pas deux fois. Chaque source reste à part.",
        "Ajoute le lien de tes vidéos YouTube pour voir les vues que YouTube affiche en ce moment. DanzStak ne garde pas ces chiffres, ne les additionne pas et ne les compare pas. Quand un disque se vend bien plus que d'habitude sur le Bazaar, tu reçois une alerte, une par jour au plus ; l'interrupteur est sur Mes chiffres. Une fois connecté, tu peux demander tes propres chiffres à Sigmund. Personne d'autre ne le peut." ] },
      { id: "signal", q: "Qu'est-ce que The Signal ?", a: [
        { price: "Gratuit" },
        "The Signal est le magazine musical de DanzStak : des infos sur les disques, les tournées et les clips, racontées par celles et ceux qui les font.",
        "Ouvre-le depuis Menu → The Signal, ou sur danzstak.com/signal. Chaque membre peut y publier un article gratuitement, avec sa propre page à partager." ] },
      { id: "newsletter", q: "Comment fonctionnent les newsletters ?", a: [
        { price: "Gratuit" },
        "Tout le monde sur DanzStak peut avoir une liste et envoyer des newsletters, avec ou sans EPK : vœux du Nouvel An, un concert, n'importe quelle actu. Les fans rejoignent votre liste d'e-mails avec le bouton courrier de votre profil, ou disent oui juste après vous avoir suivi. Dans Music HQ → Newsletters, vous leur écrivez : partez d'un modèle (nouvelle sortie, concert, dates de tournée, merch, merci) ou d'une page vide, ajoutez une ligne d'aperçu, jusqu'à 4 photos, jusqu'à 4 liens de morceaux, une vidéo et un bouton, envoyez-vous un test, puis envoyez. Elle part en e-mail mis en page de « <votre projet> via DanzStak », avec un numéro et le lien de désabonnement de chaque fan. Écrire et envoyer est gratuit, une newsletter par jour.",
        "Partez d'un modèle : Nouvelle sortie, Concert à venir, Dates de tournée, Nouveau merch, Nouvelle vidéo ou Merci. Remplissez quelques champs (titre, date, lien, pochette ou flyer) et DanzStak écrit l'objet, la ligne d'aperçu, le message, les images et le bouton ; vous pouvez tout changer avant d'envoyer. Enregistrer comme mon modèle garde les vôtres (jusqu'à 12) pour la prochaine fois. Choisissez le design de l'e-mail : Backstage, Affiche, Fanzine, Studio, Néon ou Festival.",
        "Laissez Sigmund l'écrire pour 6,30 $ la newsletter (gratuit si vous avez un EPK IA), avec autant de nouvelles versions que vous voulez, 3 toutes les 24 heures. Un label, un manager ou une agence que vous ajoutez par son @nom peut envoyer pour vous, et vous voyez qui a envoyé chacune.",
        "Vous ne voyez que des nombres (envoyés, rejetés, signalés comme spam), jamais l'adresse d'un fan." ] },
      { id: "tour", q: "Que font le Tour Manager et le Tour Itinerary ?", a: [
        { price: "Gratuit" },
        "Une fois tes propositions envoyées, le Tour Manager affiche les dates proposées, en attente et confirmées sur un calendrier, aligne les concerts sur la carte et additionne les coûts. C'est gratuit.",
        "Le Tour Itinerary (6,30 $) est le livret de tournée à imprimer, avec l'itinéraire et une feuille de route pour chaque concert, pour tout le groupe. Il est gratuit pour les tournées de 20 concerts confirmés ou plus.",
        { soon: "Le Tour Itinerary n'est pas encore en vente." } ] },
      { id: "unlock", q: "C'est quoi le déblocage du contact d'une salle ?", a: [
        { price: "1,80 $" },
        "Il affiche le contact de booking d'une salle, pour que tu puisses lui écrire directement." ] },
      { id: "sync", q: "C'est quoi SYNC ?", a: [
        { price: "Gratuit" },
        "Messages, appels vocaux et appels vidéo entre membres, comme la messagerie de ton téléphone. Les messages marchent sur tous les appareils. Les appels et les messages vocaux demandent de vérifier cet appareil une fois, avec un code par SMS sur ton téléphone ou un numéro DS." ] },
      { id: "ds", q: "C'est quoi un numéro DS ?", a: [
        { price: "4,18 $" },
        "Pour les membres qui ne veulent pas donner leur numéro : un numéro propre à DanzStak qui vérifie cet appareil pour les appels SYNC. Ce n'est pas un vrai numéro de téléphone : pas de SMS, pas d'appels vers l'extérieur, pas d'appels d'urgence." ] },
      { id: "translate", q: "Combien coûte la traduction SYNC ?", a: [
        { price: "6,30 $+" },
        "Des sous-titres en direct dans ta langue pendant un appel SYNC. Chaque compte a 10 minutes d'essai gratuites, une seule fois. Ensuite : 30 minutes pour 6,30 $, 90 minutes pour 11,60 $ ou 240 minutes pour 22,20 $. Les minutes servent pour tous tes appels et n'expirent jamais.",
        "Les sous-titres sont une traduction automatique et peuvent se tromper : confirme par écrit les prix, les dates et les accords. DanzStak ne vérifie pas ce que dit une traduction.",
        { soon: "Les minutes de traduction ne sont pas encore en vente : après les 10 minutes gratuites, la traduction en direct s'arrête." } ] },
      { id: "bazaar", q: "Comment marchent le Bazaar et les boutiques ?", a: [
        { price: "6 %" },
        "Chaque membre peut ouvrir une boutique sur son profil, et ses articles apparaissent aussi dans le Bazaar. L'acheteur paie le prix plus les frais DanzStak (6 %, plus 1 $ pour les commandes de moins de 30 $). Le vendeur reçoit son prix complet plus les frais de port une fois l'article arrivé.",
        "Les paiements sont réels : l'acheteur paie par carte via Stripe." ] },
      { id: "tickets", q: "Comment marchent les billets d'événements ?", a: [
        { price: "6 %" },
        "Un organisateur publie un événement avec un flyer ou une vidéo de 15 secondes et vend les billets sur DanzStak, ou met un lien vers une billetterie extérieure. Chaque billet porte le nom de l'acheteur, sauf si l'organisateur le désactive. L'argent des billets est gardé jusqu'après le concert. L'organisateur reçoit le prix complet du billet ; l'acheteur paie le prix plus les frais DanzStak (6 %, plus 1 $ pour les commandes de moins de 30 $).",
        "Les paiements sont réels : l'acheteur paie par carte via Stripe." ] },
      { id: "pivot", q: "C'est quoi Pivot ?", a: [
        { price: "Gratuit" },
        "Ramène tes posts, photos et vidéos d'autres plateformes grâce à tes propres données téléchargées, invite tes proches, et exporte ou supprime tout quand tu veux." ] }
    ] },
    { id: "start", title: "Pour commencer", articles: [
      { id: "what", q: "C'est quoi, DanzStak ?", a: [
        "DanzStak est un clubhouse numérique pour la musique : les artistes créent un dossier de presse (un EPK), l'envoient aux clubs et décrochent des dates. Autour de ça, il y a un fil (Mix), des messages et des appels (SYNC), les Tribes, des événements et les boutiques des membres.",
        "Tes posts s'affichent dans l'ordre chronologique. Rien n'est classé, il n'y a pas de pub dans Mix, et tu peux télécharger tes données quand tu veux." ] },
      { id: "join", q: "Comment m'inscrire ?", a: [
        { steps: ["Ouvre danzstak.com et coche la case pour accepter les Conditions d'utilisation et la Politique de confidentialité.", "Touche S'inscrire et crée ton compte avec un e-mail et un mot de passe.", "Choisis ton nom et ton @nom d'utilisateur. Tout le monde les choisit avant d'utiliser DanzStak ; les deux doivent être uniques.", "DanzStak te propose ensuite de configurer SYNC sur cet appareil. Tu peux le faire tout de suite ou toucher « Plus tard — messages seulement »."] },
        "Tout le monde peut s'inscrire." ] },
      { id: "founding", q: "Qu'est-ce que le cadeau des membres fondateurs ?", a: [
        "Les membres fondateurs reçoivent un EPK IA et un profil IA gratuits. Inscription gratuite.",
        "Il arrive tout seul quand tu t'inscris, et les membres déjà inscrits le reçoivent aussi. La cloche te le dit, et Mix affiche une carte jusqu'à ce que tu crées ton EPK IA ou que tu fermes la carte.",
        "L'EPK IA inclut ce qu'inclut un EPK IA acheté : ses refontes IA et un e-mail de booking." ] },
      { id: "install", q: "Comment mettre DanzStak sur mon téléphone ?", a: [
        { list: ["Android : ouvre danzstak.com dans Chrome et touche Installer pour Android (ou le menu ⋮ de Chrome, puis Installer l'application).", "iPhone et iPad : ouvre danzstak.com dans Safari, touche Partager, puis Sur l'écran d'accueil."] },
        "DuckDuckGo et les navigateurs intégrés aux applis sociales comme Instagram ou TikTok ne peuvent pas installer l'app. DanzStak affiche Ouvrir dans Chrome (Android) ou Copier le lien (iPhone, puis colle-le dans Safari).",
        "L'app se met à jour toute seule ; il n'y a rien à télécharger depuis une boutique d'applications." ] },
      { id: "language", q: "Comment changer la langue ?", a: [
        "Menu → Réglages → Langue. DanzStak démarre dans la langue de ton téléphone quand elle est disponible." ] },
      { id: "alerts", q: "Comment recevoir les notifications ?", a: [
        "DanzStak te le demande une fois (« Ne manque aucun appel DanzStak »). Touche Activer les alertes et autorise les notifications quand ton téléphone te le demande.",
        "Si tu les as bloquées, autorise les notifications pour danzstak.com dans les réglages de site de ton navigateur. Sans elles, les appels ne peuvent pas sonner quand l'app est fermée." ] }
    ] },
    { id: "mix", title: "Mix, Dailies et The Roll", articles: [
      { id: "post", q: "Comment publier ?", a: [
        { steps: ["Ouvre Mix et touche la zone qui dit « Quoi de neuf ? ».", "Écris jusqu'à 5 000 caractères. Touche Photo pour ajouter jusqu'à 20 photos, ou Vidéo pour une vidéo (MP4, WebM ou MOV, moins de 100 Mo).", "Choisis qui le voit : Public, Amis ou Moi uniquement. Tu peux ajouter un lieu.", "Touche Publier."] },
        "Publie seulement ce que tu as fait toi-même. Une vidéo peut contenir ta propre musique ; les fichiers audio seuls ne peuvent pas être envoyés." ] },
      { id: "dailies", q: "C'est quoi, les Dailies ?", a: [
        "Chaque photo ou vidéo que tu publies va aussi dans tes Dailies pendant 24 heures. Il n'y a pas d'envoi séparé.",
        "Ta vignette est la première de la bande en haut de Mix. Touche-la pour regarder tes Dailies en plein écran et balaie vers la gauche ou la droite. Le clap affiche TAKE et un nombre : tous les Dailies que tu as publiés depuis le début. Il ne baisse jamais." ] },
      { id: "roll", q: "C'est quoi, The Roll ?", a: [
        "The Roll est la bande de vidéos dans Mix. Chaque vidéo que tu publies y entre automatiquement et y reste jusqu'à ce que tu la supprimes.",
        "Touche une vidéo pour l'ouvrir en plein écran, puis balaie vers le haut ou le bas. Les vidéos démarrent sans le son ; une fois le son activé, les vidéos suivantes le gardent." ] },
      { id: "cards", q: "Que sont les cartes entre les posts ?", a: [
        "Après chaque série de quatre posts, une carte à tour de rôle : un article en vente au Bazaar, un nouvel EPK ou un artiste tout juste vérifié, avec la page qui l'a vérifié.",
        "Elles changent à chaque retour. Seulement les articles et pages des membres : jamais payant, jamais de pub." ] },
      { id: "viewer", q: "Comment voir une photo ou une vidéo en plein écran ?", a: [
        "Touche-la. Balaie vers le haut ou le bas pour parcourir les autres photos (depuis une photo) ou vidéos (depuis une vidéo) de ce membre. Pince pour zoomer sur une photo. Touche ✕, balaie vers le bas ou appuie sur Retour pour fermer." ] },
      { id: "react", q: "Comment marchent les réactions, les commentaires et l'enregistrement ?", a: [
        "Sous chaque post, tu peux réagir (J'aime, Je n'aime pas, J'adore, Haha, Wow, Triste, Feu), commenter (jusqu'à 2 000 caractères) et répondre à un commentaire. Les commentaires s'affichent du plus récent au plus ancien ou l'inverse, jamais classés.",
        "Enregistrer garde un post pour toi. Les vidéos enregistrées vont dans le dossier Vidéos enregistrées de l'onglet Vidéos de ton profil, les photos dans Photos enregistrées de l'onglet Photos. Toi seul vois ces dossiers. Menu → Enregistré ouvre Vidéos enregistrées. Touche de nouveau Enregistré sur un post pour le retirer." ] },
      { id: "share", q: "Comment partager un post ?", a: [
        "Touche Partager sur le post. Tu peux le partager dans ton Mix ou dans une Tribe que tu as rejointe, ou copier son lien et l'envoyer sur SFScoop, WhatsApp, Facebook et d'autres apps.",
        "Seuls les posts Public peuvent être partagés en dehors de DanzStak. L'auteur d'origine reste toujours crédité." ] },
      { id: "editpost", q: "Comment modifier, masquer ou supprimer mon post ?", a: [
        "Touche ⋯ sur ton post : Modifier le post, Supprimer le post, Modifier la confidentialité, Qui peut commenter ?, Épingler le post, Archiver.",
        "Si un post a été partagé, la suppression propose Retirer d'ici (seulement cet endroit) ou Supprimer partout (l'original et tous les partages dans DanzStak). Les captures d'écran et les copies en dehors de DanzStak ne peuvent pas être récupérées." ] },
      { id: "tag", q: "Comment identifier des amis ?", a: [
        "Sur ton propre post photo ou vidéo, touche ⋯ → Identifier des personnes ou un lieu. Tu peux identifier jusqu'à 10 amis qui autorisent l'identification. Chacun peut retirer sa propre identification." ] },
      { id: "order", q: "Pourquoi les posts sont-ils dans cet ordre ?", a: [
        "Mix est dans l'ordre chronologique, le plus récent en premier. D'autres posts se chargent quand tu fais défiler, et à la fin il indique « Vous êtes à jour ». DanzStak ne classe pas les posts et n'en suggère pas pour te faire défiler plus longtemps." ] }
    ] },
    { id: "profile", title: "Ton profil et tes amis", articles: [
      { id: "edit", q: "Comment modifier mon profil ?", a: [
        "Ouvre ton profil et touche Modifier. Tu peux changer ton nom, ton @nom d'utilisateur, ta bio (160 caractères), ton histoire, ton lieu, ton travail et ton site web, puis touche Enregistrer.",
        "Touche ta photo de couverture ou ta photo de profil pour la changer. Les photos peuvent être en JPG, PNG, WebP ou GIF, jusqu'à 15 Mo." ] },
      { id: "fit", q: "Ma photo est coupée. Comment la corriger ?", a: [
        "Utilise Déplacer pour ajuster : fais glisser la photo avec ton doigt et pince ou utilise le curseur pour zoomer, puis Enregistrer. Ça marche pour la couverture, la photo de profil et la photo sous ton nom." ] },
      { id: "albums", q: "Comment marchent les albums ?", a: [
        "Les photos et vidéos que tu publies arrivent toutes seules dans Envois depuis le mobile ou Envois depuis l'ordinateur. Dans les onglets Photos et Vidéos, tu peux créer tes propres albums, les renommer, déplacer des photos de l'un à l'autre et choisir qui voit chaque album." ] },
      { id: "shareprofile", q: "Comment partager mon profil ?", a: [
        "Ouvre ton profil → Partager. Touche une app (Facebook, WhatsApp, X et d'autres), ou copie le lien et envoie-le où tu veux. C'est toi qui décides si ta photo et ton nom apparaissent dans l'aperçu du lien." ] },
      { id: "cleanup", q: "Comment nettoyer mon profil ?", a: [
        "Touche Nettoyer mon profil dans Modifier le profil, ou écris à Sigmund « nettoie mon profil ». Il parcourt tes posts et ton profil et te montre ce qui vaut la peine d'être corrigé : les posts publiés deux fois ou plus, les posts sans image (que des mots, ou un lien qui ne montre rien), un commentaire qui attend une réponse, ce qui manque à ton profil, un post de musique que seuls tes amis voient et un concert dont tu n'as pas encore parlé. Chaque ligne montre le post concerné.",
        "C'est gratuit. Sigmund ne supprime, ne publie et ne rend rien public tout seul : tu touches chaque changement, et Retirer te demande d'abord, même quand tu en retires plusieurs d'un coup. Quand la liste est finie, il te propose de partager ton profil. Lui faire réécrire ta bio et ton histoire, c'est le profil par IA, et ça utilise 1 de ses 3 brouillons toutes les 24 heures." ] },
      { id: "aiprofile", q: "C'est quoi, « L'écrire avec l'IA » ?", a: [
        "Ça rédige un brouillon de ta bio et des détails de ton profil à partir de quelques questions. Tu vérifies chaque mot avant d'enregistrer. Tu paies une fois, puis autant de brouillons que tu veux, 3 toutes les 24 heures.",
        "Ça coûte 6,30 $ une seule fois (5 $ + frais). Les paiements sont réels : ta carte est débitée." ] },
      { id: "friends", q: "Comment ajouter des amis ?", a: [
        { steps: ["Touche la recherche dans la barre du haut, ou Amis → Rechercher des personnes, et tape un nom ou un @nom d'utilisateur.", "Ouvre le profil et touche Ajouter comme ami.", "La personne accepte ou refuse. Les demandes que tu reçois sont en haut de ton écran Amis."] },
        "Pour inviter quelqu'un qui n'est pas sur DanzStak, utilise l'icône de personne sur ton écran Amis." ] },
      { id: "follow", q: "Comment suivre quelqu'un ?", a: [
        "Ouvrez son profil et touchez l'icône radio. Vous le suivez tout de suite. L'icône devient des barres de son orange ; touchez-les pour arrêter.",
        "Un profil affiche un casque avec le nombre d'abonnés et une radio avec le nombre d'abonnements. Touchez-les pour voir les listes.",
        "Suivre va dans un seul sens, l'amitié dans les deux. Suivre quelqu'un ne vous montre pas ses publications réservées aux amis, et Mix reste du plus récent au plus ancien." ] },
      { id: "block", q: "Comment bloquer ou signaler quelqu'un ?", a: [
        "Sur son profil ou dans ta discussion avec cette personne, choisis Bloquer. Elle ne peut plus te trouver ni te contacter, et elle n'est pas prévenue. Tu peux la débloquer dans Réglages → Membres bloqués.",
        "Pour signaler un post, touche ⋯ dessus → Signaler le post. Pour tout le reste, passe par Menu → Assistance." ] }
    ] },
    { id: "tribes", title: "Tribes", articles: [
      { id: "whatis", q: "C'est quoi, une Tribe ?", a: [
        "Une Tribe est une communauté autour d'une scène, d'un groupe de musique, d'une salle ou d'une cause. Les membres s'appellent The Crew ; les personnes qui la gèrent sont les Elders." ] },
      { id: "joinTribe", q: "Comment rejoindre ou quitter une Tribe ?", a: [
        "Menu → Tribes → Découvrir, ouvre une Tribe et touche Rejoindre. Pour partir, touche la pastille Membre → Quitter la Tribe. Tu peux la rejoindre à nouveau quand tu veux." ] },
      { id: "create", q: "Comment créer une Tribe ?", a: [
        { steps: ["Menu → Tribes → Créer une Tribe.", "Donne-lui un nom (3 à 75 caractères) et choisis une catégorie.", "Ajoute une courte description si tu veux et accepte les Standards de la communauté.", "Touche Créer. Tu es son premier Elder."] },
        { soon: "Les Tribes privées et masquées ne sont pas encore ouvertes : pour l'instant, toutes les Tribes sont publiques." } ] },
      { id: "postTribe", q: "Comment publier dans une Tribe ?", a: [
        "Rejoins-la, puis utilise la zone « Écris quelque chose à… » sur la page de la Tribe. Les photos et les vidéos marchent comme dans Mix." ] }
    ] },
    { id: "sync", title: "SYNC : messages et appels", articles: [
      { id: "chat", q: "À qui puis-je écrire ?", a: [
        "À tes amis, et aux membres qui partagent une Tribe avec toi. Ouvre SYNC et touche Démarrer une nouvelle discussion.",
        "Tu peux envoyer du texte (2 000 caractères), des photos et des vidéos, répondre à un message, réagir, transférer, modifier un message pendant 15 minutes et le supprimer pour toi ou pour tout le monde." ] },
      { id: "verify", q: "Pourquoi dois-je vérifier mon téléphone ?", a: [
        "Les messages marchent tout de suite. Les appels vocaux et vidéo demandent que cet appareil soit vérifié une fois, pour que personne ne puisse appeler ou répondre à ta place depuis un autre appareil.",
        { steps: ["Dans SYNC, touche Vérifier.", "Saisis ton numéro de mobile et touche Envoyer le code.", "Tape le code à 6 chiffres reçu par SMS. Sur Android, il peut se remplir tout seul."] },
        "Le code est valable 10 minutes. Tu peux le renvoyer une fois après 60 secondes. Ton numéro reste privé : personne sur DanzStak ne peut le voir ni le rechercher." ] },
      { id: "calls", q: "Comment passer un appel ?", a: [
        "Ouvre la discussion et touche Appel vocal ou Appel vidéo. Pendant l'appel, tu as Haut-parleur, Vidéo, Couper le micro, Plus, Partager et Raccrocher. Tu peux réduire l'appel pour continuer à utiliser DanzStak." ] },
      { id: "ring", q: "Pourquoi mon téléphone n'a-t-il pas sonné ?", a: [
        { list: ["Les notifications doivent être autorisées pour DanzStak. SYNC affiche « Activer les alertes d'appel » quand elles sont désactivées.", "Cet appareil doit être vérifié.", "DuckDuckGo et les navigateurs intégrés à d'autres apps ne peuvent pas sonner quand SYNC est fermé. Utilise Chrome sur Android ou Safari sur iPhone.", "Quand SYNC est fermé, ton téléphone joue son son de notification, pas une sonnerie."] } ] },
      { id: "translate", q: "Comment marche la traduction en direct pendant les appels ?", a: [
        { steps: ["Pendant un appel, touche Plus → Traduction en direct.", "Choisis ta langue et touche Commencer.", "L'autre personne doit l'autoriser. Ensuite, chacun lit ce que dit l'autre, dans sa propre langue."] },
        "Ça marche dans 13 langues. Rien de ce qui est dit n'est conservé. Chaque compte a 10 minutes gratuites, une seule fois ; ensuite elle s'arrête jusqu'à ce que les minutes soient en vente.",
        "Les sous-titres sont une traduction automatique et peuvent se tromper : confirme par écrit les prix, les dates et les accords. DanzStak ne vérifie pas ce que dit une traduction." ] },
      { id: "note", q: "C'est quoi, le mot écrit pendant un appel ?", a: [
        "Plus → Mot écrit envoie un petit mot (280 caractères) qui s'affiche sur l'écran d'appel de l'autre personne. Il disparaît quand l'appel se termine." ] },
      { id: "syncapp", q: "SYNC peut-il être une app à part ?", a: [
        { steps: ["Sur Android : appuie longuement sur l'icône DanzStak de ton écran d'accueil.", "SYNC apparaît dans la liste. Garde le doigt dessus et fais-le glisser sur ton écran d'accueil.", "L'icône SYNC ouvre directement tes discussions, avec le même compte."] },
        "Ou, dans SYNC, choisis « SYNC en app séparée »." ] },
      { id: "several", q: "Puis-je utiliser un seul téléphone pour plusieurs comptes ?", a: [
        "Oui. Un numéro de mobile peut vérifier jusqu'à 10 comptes DanzStak. Quand tu te connectes avec un autre compte sur un téléphone vérifié, SYNC te demande s'il faut utiliser ce téléphone pour ce compte aussi." ] },
      { id: "inviteCall", q: "Puis-je appeler quelqu'un qui n'est pas sur DanzStak ?", a: [
        "Utilise Inviter un ami pour envoyer un lien d'appel. Il marche une seule fois, pendant 24 heures. Ton ami touche Répondre, rejoint DanzStak, vérifie son téléphone et est mis en relation." ] },
      { id: "voice", q: "Puis-je envoyer des messages vocaux ?", a: [
        { soon: "Les messages vocaux ne sont pas encore ouverts." } ] }
    ] },
    { id: "epk", title: "Ton EPK (dossier de presse)", articles: [
      { id: "whatEpk", q: "C'est quoi, un EPK ?", a: [
        "Un dossier de presse électronique : une page qu'un club ou un promoteur ouvre pour voir qui tu es, t'écouter et te regarder, et savoir comment te booker. En créer un sur DanzStak est gratuit." ] },
      { id: "build", q: "Comment créer mon EPK ?", a: [
        { steps: ["Menu → Créateur d'EPK. Le guide se fait en cinq étapes : nom, accroche ou bio, un lien musique, une photo de presse, un contact booking.", "Ajoute ce que tu as d'autre : sorties, concerts, liens vidéo, fichiers de presse, plan de scène et riders.", "Choisis un look : Techno, Punk, Metal, House / EDM, ou un look de fêtes et de saisons (Saisonnier, qui change avec le calendrier, Noël, Réveillon, Saint-Valentin et d'autres). Changer de look ne change jamais tes textes.", "Touche Enregistrer le brouillon privé quand tu veux. Personne ne voit un brouillon."] },
        "DanzStak n'héberge pas de musique : ajoute des liens vers Bandcamp, SoundCloud, Spotify, YouTube et d'autres.",
        "Sous Sorties, Trouver les pochettes sur mes liens récupère la pochette de chaque disque depuis tes liens Spotify, Apple Music, Tidal, Deezer et autres. Confirme qu'elles sont à toi et elles vont sur leurs sorties.", "Une sortie qui porte le même nom qu'un de tes liens Écouter a un bouton lecture sur sa pochette : il ouvre le lecteur du site (Bandcamp, Spotify, Apple Music, SoundCloud, Deezer, Tidal). DanzStak ne garde jamais ta musique.",
        "Pour Bandcamp, colle le code de son lecteur sous Liens musique : sur la page du disque, choisis Share / Embed, puis Embed, et copie tout le code. Sans lui, ton disque Bandcamp apparaît comme un lien. Ajoute sa pochette toi-même dans Fichiers presse.",
        "La presse a parlé de toi ? Dans le Créateur d'EPK, mets chaque citation sur sa ligne sous Citations presse : la citation, la source et le lien, séparés par |. Copie-la mot pour mot." ] },
      { id: "verifyAct", q: "Pourquoi je ne peux pas encore publier ?", a: [
        "Un projet doit être vérifié avant que son EPK devienne public, pour que personne ne puisse publier sous ton nom. Choisis une méthode :",
        { list: ["Ton propre site web : ajoute la petite balise que DanzStak te donne.", "Un code sur une page publique : colle le code dans ta bio SoundCloud, Instagram ou YouTube.", "Vérification par un éditeur : envoie un lien vers une annonce de concert, une page de label ou une mention dans la presse."] },
        "DanzStak ne demande jamais de pièce d'identité ni de selfie. Un EPK vérifié affiche « Artiste vérifié sur DanzStak »." ] },
      { id: "publish", q: "Comment le publier et le partager ?", a: [
        "Touche Publier l'EPK. Tu obtiens un lien public à copier. Sur la page publique, tu as aussi PDF presse, PDF complet et un code QR.",
        "Après la publication, tes modifications redeviennent un brouillon : les salles continuent de voir la dernière version publiée jusqu'à ce que tu publies à nouveau. Versions publiées en donne la liste, et tu peux en reprendre une." ] },
      { id: "private", q: "Puis-je le montrer à quelqu'un avant de publier ?", a: [
        "Oui. Créer un lien privé te donne un lien secret. Toute personne qui l'a voit le dossier complet, y compris les fichiers privés. Copie-le quand il s'affiche ; tu peux le remplacer ou le révoquer à tout moment." ] },
      { id: "several", q: "Puis-je avoir plusieurs EPK ?", a: [
        "Oui : jusqu'à 5 pour un même nom d'artiste (par exemple un live et un DJ set). Utilise Mes EPK → + Nouvel EPK. Chacun a son propre lien." ] },
      { id: "fromFacebook", q: "Puis-je remplir mon EPK depuis mon téléchargement social ?", a: [
        { steps: ["Touche Pivot dans la barre du haut : Moving Day montre où télécharger tes informations. Choisis 3 à 5 ans, ou moins si tu publies beaucoup, et le format JSON (HTML marche aussi). Chaque fichier doit faire moins de 2 Go. Puis télécharge tous les fichiers .zip quand ils sont prêts.", "Dans le Builder EPK, Commencer ici → Importer mes données sociales → Remplir depuis mon téléchargement social. Choisis tous les fichiers .zip d'un coup, sur ton téléphone ou ton ordinateur.", "Ton appareil lit le téléchargement (2,5 Go prennent environ une minute) et reconnaît ce que contient chaque fichier : profil, publications sur ton journal, sur une Page que tu gères, dans des communautés, albums photo et événements.", "L'IA lit un court texte de ces publications et événements et relève tes concerts, dates à venir, sorties, line-up, bio et citations presse. Les liens musique et vidéo et les photos de tes publications sont trouvés sur ton appareil.", "L'IA ne coche que les liens et vidéos qui te montrent le mieux, pour un kit sans fouillis ; les autres attendent sous Afficher plus. Coche ce qui va dans ton EPK et touche Ajouter à mon EPK. Les cases vides se remplissent, les listes ne reçoivent que les nouvelles lignes et rien de ce que tu as écrit ne change. Les photos n'entrent que si tu confirmes que tu peux les utiliser. Puis vérifie et Enregistre.", "Les vidéos que tu as publiées de tes concerts, de ton propre sound system ou de toi en train de faire un morceau : l'IA les coche aussi (jusqu'à 6) et elles se lisent dans ton EPK sous Regarder. Seules leurs légendes vont à l'IA ; les vidéos passent de ton appareil directement dans ton EPK.", "L'IA regarde aussi tes photos : elle choisit ta meilleure photo de presse (pour un groupe tout le line-up, pour un DJ toi aux platines) et la met en haut de ton EPK, et elle reconnaît logos, pochettes et flyers pour que chacun aille à sa place. Dans Fichiers presse, Choisir ma meilleure photo de presse fait pareil avec les photos déjà dans ton EPK."] },
        "Le téléchargement n'est jamais envoyé. Messages, amis, commentaires, recherches, connexions, publicités et localisation ne sont jamais ouverts. C'est gratuit, 3 fois par jour." ] },
      { id: "plot", q: "Puis-je ajouter un plan de scène et un rider technique ?", a: [
        "Oui. Envoie un PDF ou une photo, ou crée le plan et la liste des entrées sur la page. Les DJ ont un plan de cabine. Les riders restent privés sauf si tu choisis de les montrer." ] },
      { id: "aiEpk", q: "Que fait « Laisser l'IA le faire » ?", a: [
        "Tu donnes le nom de ton projet et ta ville. L'IA cherche sur le web, ouvre et lit les pages qu'elle trouve et les liens de tes publications sociales, décide quelles pages sont vraiment les tiennes (pas celles d'un autre projet du même nom) et rédige tout le dossier. Ajoute aussi ton téléchargement social et elle utilisera tes publications et événements. Tu n'as rien à cocher ; chaque section écrite par l'IA est signalée pour que tu corriges ce qui est faux avant de publier.",
        "Ça comprend 3 réécritures, autant de refontes que tu veux (3 toutes les 24 heures) et un e-mail de booking.",
        "Il montre aussi les images trouvées sur tes pages : pochettes de disques, photos et ton logo. Touche celles que tu ne veux pas, confirme que tu as le droit de les utiliser, et elles entrent dans ton dossier. Tu peux les changer plus tard dans Fichiers presse.",
        "Il creuse au-delà de la première page : chaque disque, morceau et mix vers lequel tes pages pointent (SoundCloud, Mixcloud, Spotify, Apple Music, Deezer, Tidal, Beatport) donne sa pochette, et chaque vidéo cochée donne une image.",
        "Il cherche aussi sur YouTube et Vimeo tes live sets, tes vidéos et ta chaîne. Celles qui sont à toi remplissent la section Vidéo de ton EPK, les live sets d'abord.",
        "Il cherche aussi sur Mixcloud et de nombreuses boutiques et sites de streaming. Pour retirer une page fausse, touche Quelque chose cloche ? Vérifie les pages avant la création.",
        "Ça coûte 6,30 $ (5 $ + frais). Les paiements sont réels : ta carte est débitée." ] }
    ] },
    { id: "booking", title: "La Scène", articles: [
      { id: "how", q: "Comment marche le booking ?", a: [
        { steps: ["Menu → La Scène. Dis où tu veux jouer, en une phrase, et touche Planifier ma tournée.", "Touche Trouver des clubs et ajoute ceux qui te plaisent à ta liste de booking.", "Ouvre Vérifier les clubs choisis. Pour chaque club, applique une proposition, complète-la et touche Aperçu exact de l'e-mail.", "Touche Approuver et envoyer. Chaque e-mail contient un lien privé vers ton EPK pour ce club."] },
        "Il te faut un EPK publié avec un nom, une photo, une bio, un lien musique, une vidéo ou une photo live et un contact booking. Rien n'est jamais envoyé sans ton accord." ] },
      { id: "opencalls", q: "Où trouver des concerts où postuler ?", a: [
        "Music HQ → Appels ouverts, ou Menu → La Scène → Appels ouverts. Chaque nuit, Sigmund cherche les festivals, salles, scènes ouvertes et concours qui cherchent des groupes et des DJ, et lit chacun sur la page de l'organisateur. Tu vois la date limite et, en rouge, quand il faut payer. Ta liste est en haut : touche Ajouter un concert, ou lis-en un sur la page d'un festival avec l'extension de Sigmund, vérifie-le et enregistre-le. Toi seul la vois.",
        "Postuler ouvre la page de l'organisateur, et tu postules là-bas. C'est gratuit : Se proposer gratuitement écrit une courte proposition avec le lien de ton EPK, tu changes ce que tu veux, et elle est copiée pour le formulaire de l'organisateur. DanzStak n'envoie rien à ta place. Un appel quitte la liste quand sa date passe ou que sa page ne le montre plus." ] },
      { id: "credits", q: "Combien coûte un e-mail de booking ?", a: [
        "Un e-mail de booking utilise un crédit. Un crédit coûte 3,65 $ tout compris (2,50 $ plus les frais DanzStak). Touche Acheter des crédits en haut de la Scène ou de ton tableau de bord booking pour en acheter 1, 5, 10 ou 20.",
        "Si le club n'ouvre pas ton EPK dans les 30 jours, ou si l'adresse renvoie une erreur, le crédit revient sur ton solde." ] },
      { id: "limits", q: "Y a-t-il des limites d'envoi ?", a: [
        { list: ["Au maximum 20 nouvelles propositions en 24 heures.", "Le même contact ne peut pas recevoir de nouvelle proposition pendant 30 jours.", "Une seule relance par proposition, après 10 jours sans réponse. Toi seul peux l'envoyer."] },
        "Ça évite aux e-mails de DanzStak de finir dans les spams, ce qui aide tous les artistes." ] },
      { id: "replies", q: "Où arrivent les réponses ?", a: [
        "Dans SYNC, sous Booking. Music HQ affiche aussi combien de réponses attendent. Les salles peuvent répondre sans avoir de compte DanzStak." ] },
      { id: "opened", q: "Comment savoir si un club a regardé mon EPK ?", a: [
        "La fiche de chaque club indique combien de fois son lien privé vers l'EPK a été ouvert. DanzStak compte seulement les ouvertures du lien ; il ne suit pas si un e-mail a été ouvert." ] },
      { id: "unlock", q: "C'est quoi, débloquer un contact ?", a: [
        "L'e-mail et le téléphone directs de certains clubs sont masqués. Débloquer le contact de booking les affiche pour 1,80 $ tout compris. Ce n'est plus remboursable une fois affiché. Tu peux débloquer jusqu'à 20 clubs en une commande : les frais se paient une fois par commande, donc 10 clubs coûtent 8,95 $." ] },
      { id: "stores", q: "Puis-je contacter des disquaires ?", a: [
        "Menu → Disquaires trouve des boutiques indépendantes près de chez toi ou sur ta route et t'aide à leur écrire. Ces e-mails partent de ta propre app de messagerie, donc il n'y a pas de frais DanzStak." ] }
    ] },
    { id: "tour", title: "Tour Manager et Music HQ", articles: [
      { id: "tm", q: "Que fait le Tour Manager ?", a: [
        "Il garde ta tournée au même endroit : le statut de chaque club, de Pas contacté à Confirmé et Joué, un calendrier des concerts datés avec une alerte pour les soirs libres, et un budget (carburant, hôtels, repas, équipe) comparé aux cachets confirmés.",
        "Quand les réponses sont arrivées, Suggérer des dates propose un ordre qui limite la route. Rien ne change tant que tu n'as pas touché Accepter ces dates." ] },
      { id: "hq", q: "C'est quoi, Music HQ ?", a: [
        "Ton tableau de bord : prochains concerts, réponses de booking en attente, ouvertures de l'EPK, crédits d'e-mail et relances à faire. Son bouton principal est toujours ta prochaine étape : Créer l'EPK, Publier l'EPK ou Envoyer une proposition. Son calendrier montre tes concerts : une réservation DanzStak y apparaît seule dès qu'elle a une date et qu'elle est proposée ou confirmée. Touche Ajouter un concert pour y mettre aussi tes propres dates (date, salle, horaires, cachet, lien billetterie) ; elles sont marquées Réservé hors DanzStak et rien n'est envoyé à la salle. Ajouter au calendrier les enregistre sur ton téléphone. Depuis Événements (l'onglet calendrier), Mon calendrier l'ouvre." ] }
    ] },
    { id: "events", title: "Événements et billets", articles: [
      { id: "createEvent", q: "Comment publier un événement ?", a: [
        { steps: ["Ouvre Événements et touche +.", "Ajoute le flyer : une image, ou une vidéo de 15 secondes maximum.", "Saisis le nom, la date et l'heure de début et la salle. La programmation, l'heure de fin et l'adresse sont facultatives.", "Choisis qui peut le voir et touche Créer un événement. Il est aussi publié dans Mix."] } ] },
      { id: "sell", q: "Comment vendre des billets ?", a: [
        "Active Vends les billets sur DanzStak et fixe un prix et un nombre de billets pour chaque section. Tu gardes le prix complet du billet ; l'acheteur paie les frais. Les événements avec billetterie doivent être Public.",
        "Ou colle un lien de billetterie externe (Eventbrite, Resident Advisor, etc.). Ces ventes suivent les conditions de ce service.",
        "La vente de billets est réelle : l'acheteur paie par carte via Stripe." ] },
      { id: "named", q: "C'est quoi, les billets nominatifs ?", a: [
        "Par défaut, chaque billet porte le nom légal du participant et ne peut pas être cédé, pour empêcher la revente abusive. Apporte une pièce d'identité avec photo qui correspond. Le promoteur peut désactiver ça pour un événement." ] },
      { id: "door", q: "Comment ça se passe à l'entrée ?", a: [
        "Les acheteurs reçoivent un e-mail avec un code QR et un code court qu'ils peuvent dire à voix haute. Le promoteur a une liste d'entrée sur la page de l'événement : cherche un nom ou un code, touche Valider l'entrée, ou imprime la liste." ] }
    ] },
    { id: "bazaar", title: "Bazaar et ta boutique", articles: [
      { id: "open", q: "Comment ouvrir une boutique ?", a: [
        { steps: ["Ouvre le Bazaar et touche Ma boutique.", "Donne un nom à ta boutique et enregistre. Elle démarre en brouillon privé.", "Ajoute une photo de vitrine et tes produits.", "Règle « Qui peut le voir ? » sur Publié sur mon profil quand tu es prêt."] },
        "Ta boutique apparaît sur ton profil et ses articles dans le Bazaar." ] },
      { id: "list", q: "Comment mettre un article en vente ?", a: [
        "Ajoute un produit : nom, description, une photo, prix (0,50 $ ou plus), livraison et quantité disponible. Pendant que tu tapes, tu vois ce que paie l'acheteur et ce que tu reçois.",
        "Seuls les objets physiques peuvent être mis en vente. La livraison ne peut pas dépasser le prix. DanzStak n'héberge jamais de fichiers de musique." ] },
      { id: "buy", q: "Puis-je acheter et vendre dès maintenant ?", a: [
        "Oui. Les paiements sont réels : l'acheteur paie par carte via Stripe. Pour vendre, touche d'abord Être payé avec Stripe dans Ma boutique." ] },
      { id: "paid", q: "Comment serai-je payé ?", a: [
        "Par Stripe. Touche Être payé avec Stripe dans Ma boutique ; Stripe vérifie ton identité et tes coordonnées bancaires, et DanzStak ne les voit jamais. Tu reçois ton prix complet plus ta livraison." ] },
      { id: "movein", q: "Puis-je apporter mon stock d'une autre boutique ?", a: [
        "Oui. Moving Day importe un export Discogs, eBay ou Shopify, ou ta propre liste, 100 articles à la fois, en brouillons ou publiés. C'est gratuit." ] },
      { id: "shopicon", q: "Ma boutique peut-elle avoir sa propre icône ?", a: [
        { steps: ["Sur Android : appuie longuement sur l'icône DanzStak de ton écran d'accueil.", "Ma boutique apparaît dans la liste. Garde le doigt dessus et fais-la glisser sur ton écran d'accueil.", "L'icône Ma boutique ouvre directement la gestion de ta boutique."] } ] },
      { id: "aiShop", q: "Que fait « Brouillon avec l'IA » ?", a: [
        "Ça rédige le nom et la description de ta boutique et 10 annonces à partir de tes photos. Tu vérifies chaque mot et tu fixes chaque prix.",
        "Ça coûte 6,30 $ (5 $ + frais). Les paiements sont réels : ta carte est débitée." ] }
    ] },
    { id: "money", title: "Frais, paiements et remboursements", articles: [
      { id: "fee", q: "C'est quoi, les frais DanzStak ?", a: [
        "6 % du prix, plus 1 $ quand la commande est inférieure à 30 $. C'est l'acheteur qui les paie, et il voit toujours le total avant de payer. Ils ne sont jamais appliqués à la livraison. Les vendeurs et les promoteurs gardent leur prix complet." ] },
      { id: "pay", q: "Comment payer ?", a: [
        "Par carte, via Stripe. Avant que tu paies, DanzStak affiche le prix, les frais, le total et la règle de remboursement, et tu coches une case pour continuer." ] },
      { id: "refund", q: "Puis-je être remboursé ?", a: [
        "Ce que tu n'as pas utilisé est remboursé au prix payé moins les frais de traitement de Stripe. DanzStak affiche d'abord le montant exact et ne l'envoie qu'après ton accord. Une fois que tu as utilisé ton achat (un e-mail de booking est envoyé, un contact est affiché, un brouillon IA est créé), il n'y a pas de remboursement.",
        "Crédits de booking non utilisés : Tour Manager → Demander un remboursement. Pour tout le reste, écris à l'Assistance." ] },
      { id: "test", q: "De l'argent réel est-il prélevé aujourd'hui ?", a: [
        "Oui. Les paiements sont réels : tout ce que tu achètes sur DanzStak est débité sur ta carte via Stripe." ] }
    ] },
    { id: "pivot", title: "Pivot : apporte tes affaires", articles: [
      { id: "whatPivot", q: "C'est quoi, Pivot ?", a: [
        "Pivot déplace tes posts et tes photos d'une autre plateforme vers DanzStak, à partir du fichier d'export que cette plateforme te donne. DanzStak ne te demande jamais ton mot de passe de là-bas et ne s'y connecte jamais à ta place." ] },
      { id: "facebook", q: "Comment importer mes données sociales ?", a: [
        { steps: ["Touche Pivot dans la barre du haut : Moving Day montre comment télécharger tes informations au format JSON. Demande 3 à 5 ans, ou moins si tu publies beaucoup. Chaque fichier doit faire moins de 2 Go.", "Puis, dans Moving Day, choisis ton export.", "Sélectionne le fichier. DanzStak le lit sur ton téléphone et te montre ce qu'il contient.", "Choisis ce que tu veux apporter. Si certains posts ont été partagés depuis un autre site, inclus-les ou laisse-les de côté d'un seul geste. Puis touche Importer la sélection."] },
        "Les posts importés gardent leur date d'origine et démarrent en Moi uniquement. Les fichiers audio ne sont jamais importés. Tes autres comptes ne sont pas modifiés." ] },
      { id: "others", q: "Et Instagram et les autres plateformes ?", a: [
        { soon: "Seuls les posts sociaux (via Pivot) et Discogs, eBay et Shopify (stock de boutique) marchent aujourd'hui. Instagram et les autres ne sont pas encore ouverts." } ] }
    ] },
    { id: "data", title: "Tes données, ta vie privée et ta sécurité", articles: [
      { id: "own", q: "À qui appartient ce que je publie ?", a: [
        "À toi. DanzStak a seulement l'autorisation dont il a besoin pour afficher ton contenu, et elle prend fin quand tu le supprimes." ] },
      { id: "download", q: "Comment télécharger mes données ?", a: [
        "Menu → Réglages → Télécharger mes données te donne un fichier avec tes posts, commentaires, réactions et messages. Garde aussi tes photos et vidéos d'origine dans ta propre sauvegarde." ] },
      { id: "delete", q: "Comment supprimer mon compte ?", a: [
        "Menu → Réglages → Supprimer mon compte, ou Modifier le profil → Tes données. Écris DELETE pour confirmer : tu es déconnecté partout et le compte est effacé après 7 jours.",
        "Connecte-toi dans ces 7 jours et touche Garder mon compte pour le garder. Ensuite tes posts, photos, vidéos, messages (pour l'autre personne aussi), EPK et boutique sont effacés ; une Tribe que tu as fondée passe à un autre Elder ; les traces de billets et de ventes restent sans ton nom. Télécharge d'abord tes données si tu veux une copie." ] },
      { id: "privacy", q: "Qu'est-ce que je peux contrôler ?", a: [
        { list: ["Qui voit chaque post, chaque album et chaque événement.", "Qui peut publier sur ton profil et si tes amis peuvent t'identifier.", "Si tu apparais en ligne, et les confirmations de lecture dans SYNC.", "Les membres bloqués, l'économiseur de données et la réduction des animations."] },
        "Tout ça se trouve dans Menu → Réglages et dans les réglages propres à SYNC." ] },
      { id: "music", q: "Pourquoi je ne peux pas envoyer un morceau ?", a: [
        "DanzStak n'héberge jamais de fichiers de musique, pour protéger les droits des artistes. Mets un lien vers l'endroit où se trouve ta musique. Les vidéos que tu as faites toi-même ne posent pas de problème." ] },
      { id: "support", q: "Comment obtenir l'aide d'une personne ?", a: [
        "Menu → Assistance. Choisis une catégorie, explique ce qui s'est passé et envoie. Tu reçois un numéro de ticket. N'indique jamais de mots de passe, de codes ni de données de carte." ] }
    ] }
  ];
  const ui = {
    title: "Aide", search: "Rechercher dans l'Aide", back: "Retour", empty: "Rien trouvé. Essaie un autre mot, ou écris à l'Assistance.", support: "Écrire à l'Assistance",
    soon: "Pas encore ouvert", topics: "Sujets", results: "Résultats", checked: "Vérifié dans l'app le 29 nov. 2026",
    euroNote: "Prix en dollars US : DanzStak débite en dollars et votre banque convertit. Les montants en euros sont indicatifs, au taux du {date}.",
    share: "Partager Comment marche DanzStak", shareText: "Chaque produit DanzStak et son prix tout compris.", copied: "Lien copié. Collez-le où vous voulez.",
    showMe: "Montre-moi comment", guideSteps: "{n} étapes", guidePrev: "Étape précédente", guideNext: "Étape suivante", guideStep: "Étape {n} sur {total}",
    guideNote: "Images d'un booking de test sur DanzStak, avec un groupe et un club inventés. Les adresses e-mail sont floutées."
  };
  window.danzstakHelp = window.danzstakHelp || {};
  window.danzstakHelp.fr = { ui, sections };
})();
