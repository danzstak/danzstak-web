// "Book a show yourself": a picture book in Help (owner 2026-12-13: "the screenshots in the how to book yourself", then
// "make one"; docs/tasks/48-how-to-guides.md). One step per page: a phone screenshot from the DanzStak test booking of
// 13 Dec 2026 (a made-up band and club, both marked TEST; the email addresses on screen are blurred), the button to tap
// ringed in orange and one line in the member's language.
//
// ring: [left, top, width, height] in % of the picture, around the button the line names.
// The pictures are 600px wide WebP files beside this one. A changed picture gets a new ?v= here.
(() => {
  "use strict";
  const guides = window.danzstakGuides || (window.danzstakGuides = {});
  guides["book-a-show"] = {
    id: "book-a-show",
    icon: "map-pin",
    version: 1,
    taken: "2026-12-13",
    title: {
      en: "Book a show yourself",
      it: "Prenota un concerto in autonomia",
      fr: "Décroche une date toi-même",
      es: "Consigue un concierto por tu cuenta"
    },
    sub: {
      en: "From your EPK to a confirmed show",
      it: "Dal tuo EPK a un concerto confermato",
      fr: "De ton EPK à un concert confirmé",
      es: "De tu EPK a un concierto confirmado"
    },
    steps: [
      { image: "01.webp", ring: [4, 35.5, 92, 49], line: {
        en: "Open the EPK Builder and start with four things: act name, home town, booking contact and booking email.",
        it: "Apri Crea EPK e parti da quattro cose: nome del progetto, città, contatto booking ed email di booking.",
        fr: "Ouvre le Créateur d'EPK et commence par quatre choses : nom du projet, ville, contact booking et e-mail de booking.",
        es: "Abre el Creador de EPK y empieza por cuatro cosas: nombre del proyecto, ciudad, contacto y correo de contratación." } },
      { image: "02.webp", ring: [3, 30.5, 94, 31], line: {
        en: "Fill in the five essentials: name, pitch or bio, a music link, a press photo and a contact.",
        it: "Completa i cinque punti essenziali: nome, presentazione o bio, un link alla musica, una foto stampa e un contatto.",
        fr: "Remplis les cinq essentiels : nom, accroche ou bio, un lien musique, une photo de presse et un contact.",
        es: "Rellena los cinco básicos: nombre, propuesta o bio, un enlace de música, una foto de prensa y un contacto." } },
      { image: "03.webp", ring: [8.5, 75.3, 57, 7.2], line: {
        en: "Open the Booking Agent. Your act and home city come from your EPK. Tap Find clubs near home.",
        it: "Apri il Booking Agent. Il tuo progetto e la tua città arrivano dall'EPK. Tocca Trova locali vicino a casa.",
        fr: "Ouvre le Booking Agent. Ton projet et ta ville viennent de ton EPK. Touche Trouver des clubs près de chez toi.",
        es: "Abre el Booking Agent. Tu proyecto y tu ciudad vienen de tu EPK. Toca Buscar salas cerca de casa." } },
      { image: "04.webp", ring: [7, 75.6, 86, 6.2], line: {
        en: "Pick clubs on the map for your booking list. Is a club missing? Add it here.",
        it: "Scegli i locali sulla mappa per la tua lista di booking. Manca un locale? Aggiungilo qui.",
        fr: "Choisis des clubs sur la carte pour ta liste de booking. Il manque un club ? Ajoute-le ici.",
        es: "Elige salas en el mapa para tu lista de contratación. ¿Falta una sala? Añádela aquí." } },
      { image: "05.webp", ring: [6, 66.3, 79.5, 6.6], line: {
        en: "Open the club's card. If its booking email is hidden, tap Unlock booking contact.",
        it: "Apri la scheda del locale. Se l'email di booking è nascosta, tocca Sblocca il contatto di booking.",
        fr: "Ouvre la fiche du club. Si son e-mail de booking est masqué, touche Débloquer le contact booking.",
        es: "Abre la ficha de la sala. Si su correo está oculto, toca Desbloquear el contacto de contratación." } },
      { image: "06.webp", ring: [9.5, 57.8, 82, 15.3], line: {
        en: "Read the price, tick the box, then tap Continue to payment.",
        it: "Leggi il prezzo, spunta la casella e tocca Vai al pagamento.",
        fr: "Lis le prix, coche la case, puis touche Continuer vers le paiement.",
        es: "Lee el precio, marca la casilla y toca Continuar al pago." } },
      { image: "07.webp", ring: [3, 75.3, 94, 7.4], line: {
        en: "Tap Buy credits and choose how many. One credit sends one booking email.",
        it: "Tocca Compra crediti e scegli quanti. Un credito invia un'email di booking.",
        fr: "Touche Acheter des crédits et choisis combien. Un crédit envoie un e-mail de booking.",
        es: "Toca Comprar créditos y elige cuántos. Un crédito envía un correo de contratación." } },
      { image: "08.webp", ring: [5.5, 27, 89, 18], line: {
        en: "Verify your act before you publish. Pick one way: a code on a public page, your own website or an editor review.",
        it: "Verifica il tuo progetto prima di pubblicare. Scegli un modo: un codice su una pagina pubblica, il tuo sito o il controllo di un editor.",
        fr: "Fais vérifier ton projet avant de publier. Choisis une méthode : un code sur une page publique, ton site ou un éditeur.",
        es: "Verifica tu proyecto antes de publicar. Elige una forma: un código en una página pública, tu sitio web o la revisión de un editor." } },
      { image: "09.webp", ring: [50.3, 62.7, 44.3, 6.6], line: {
        en: "Tap Publish EPK. Clubs only ever see what you publish.",
        it: "Tocca Pubblica EPK. I locali vedono solo quello che pubblichi.",
        fr: "Touche Publier l'EPK. Les clubs ne voient que ce que tu publies.",
        es: "Toca Publicar EPK. Las salas solo ven lo que publicas." } },
      { image: "10.webp", ring: [5.2, 59.3, 89.6, 6.4], line: {
        en: "Then tap Use this EPK for booking.",
        it: "Poi tocca Usa questo EPK per il booking.",
        fr: "Puis touche Utiliser cet EPK pour le booking.",
        es: "Después toca Usar este EPK para contratación." } },
      { image: "11.webp", ring: [5.7, 40.5, 88.4, 9], line: {
        en: "On the club's card, set the date you want to play.",
        it: "Nella scheda del locale, imposta la data in cui vuoi suonare.",
        fr: "Sur la fiche du club, choisis la date où tu veux jouer.",
        es: "En la ficha de la sala, pon la fecha en la que quieres tocar." } },
      { image: "12.webp", ring: [5.9, 59, 88.2, 6.6], line: {
        en: "Apply the template, edit the subject and the message, then tap Preview exact email.",
        it: "Applica il modello, modifica oggetto e messaggio, poi tocca Anteprima dell'email esatta.",
        fr: "Applique le modèle, modifie l'objet et le message, puis touche Aperçu exact de l'e-mail.",
        es: "Aplica la plantilla, edita el asunto y el mensaje, y toca Vista previa del correo exacto." } },
      { image: "13.webp", ring: [8.2, 77.5, 85, 6.5], line: {
        en: "Read the exact email. Tick the box, then tap Approve and send. It uses one credit.",
        it: "Leggi l'email esatta. Spunta la casella, poi tocca Approva e invia. Usa un credito.",
        fr: "Lis l'e-mail exact. Coche la case, puis touche Approuver et envoyer. Cela utilise un crédit.",
        es: "Lee el correo exacto. Marca la casilla y toca Aprobar y enviar. Usa un crédito." } },
      { image: "14.webp", ring: [5.5, 22, 89, 20.5], line: {
        en: "The club answers on a private page, with no account needed. Here it confirms a date.",
        it: "Il locale risponde da una pagina privata, senza bisogno di un account. Qui conferma una data.",
        fr: "Le club répond sur une page privée, sans compte. Ici, il confirme une date.",
        es: "La sala responde en una página privada, sin necesidad de cuenta. Aquí confirma una fecha." } },
      { image: "15.webp", ring: [6.4, 43.7, 50.5, 6.6], line: {
        en: "The reply arrives in SYNC, under Bookings. Tap the button under the confirmed date.",
        it: "La risposta arriva in SYNC, sotto Booking. Tocca il pulsante sotto la data confermata.",
        fr: "La réponse arrive dans SYNC, sous Booking. Touche le bouton sous la date confirmée.",
        es: "La respuesta llega a SYNC, en Contrataciones. Toca el botón bajo la fecha confirmada." } },
      { image: "16.webp", ring: [44.6, 54.4, 46.4, 6.6], line: {
        en: "Add the confirmed show. The club's written reply is kept as proof.",
        it: "Aggiungi il concerto confermato. La risposta scritta del locale resta come prova.",
        fr: "Ajoute le concert confirmé. La réponse écrite du club est gardée comme preuve.",
        es: "Añade el concierto confirmado. La respuesta escrita de la sala se guarda como prueba." } },
      { image: "17.webp", ring: [2, 87.2, 82, 7.3], line: {
        en: "Done: the show is on your Tour Manager calendar.",
        it: "Fatto: il concerto è nel calendario del tour, nel Tour Manager.",
        fr: "C'est fait : le concert est dans le calendrier de la tournée, dans le Tour Manager.",
        es: "Listo: el concierto está en el calendario de la gira, en el Tour Manager." } }
    ]
  };
})();
