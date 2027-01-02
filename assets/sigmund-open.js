"use strict";
// Sigmund's public page (sigmund.html): who he is and the way in, in the visitor's language. Asking him is for members only.
(() => {
  const EN = {
    title: "He knows the biz.", lede: "Sigmund is for DanzStak members. Join free, then ask him anything or let him roast your press kit.",
    join: "Join DanzStak free", login: "Already a member? Log in",
    joinTitle: "Like him? He works here.", joinText: "On DanzStak he builds your press kit with you, finds the clubs that fit and helps you write to them. You press send.",
    note: "Sigmund is DanzStak's AI. He can be wrong, so check prices, dates and deals, and have a music lawyer read a contract before you sign.",
    home: "DanzStak, the digital clubhouse for booking and press", privacy: "Privacy"
  };
  const WORDS = {
    en: EN,
    it: { title: "Lui conosce il giro.", lede: "Sigmund è per chi è iscritto a DanzStak. Iscriviti gratis, poi chiedigli quello che vuoi o fagli massacrare il tuo press kit.",
      join: "Iscriviti gratis a DanzStak", login: "Hai già un account? Accedi",
      joinTitle: "Ti piace? Lavora qui.", joinText: "Su DanzStak costruisce il press kit con te, trova i club giusti e ti aiuta a scrivere. Tu premi invia.",
      note: "Sigmund è l'IA di DanzStak. Può sbagliare: controlla prezzi, date e accordi, e fai leggere un contratto a un avvocato musicale prima di firmare.",
      home: "DanzStak, la clubhouse digitale per date e stampa", privacy: "Privacy" },
    fr: { title: "Il connaît le métier.", lede: "Sigmund est pour les membres de DanzStak. Inscris-toi gratuitement, puis demande-lui ce que tu veux ou laisse-le démonter ton press kit.",
      join: "Rejoindre DanzStak gratuitement", login: "Déjà membre ? Connecte-toi",
      joinTitle: "Il te plaît ? Il travaille ici.", joinText: "Sur DanzStak, il monte ton press kit avec toi, trouve les clubs qui collent et t'aide à leur écrire. C'est toi qui envoies.",
      note: "Sigmund est l'IA de DanzStak. Il peut se tromper : vérifie les prix, les dates et les accords, et fais lire un contrat par un avocat de la musique avant de signer.",
      home: "DanzStak, le clubhouse numérique pour les dates et la presse", privacy: "Confidentialité" },
    es: { title: "Él conoce el negocio.", lede: "Sigmund es para miembros de DanzStak. Únete gratis y pregúntale lo que quieras o deja que destroce tu press kit.",
      join: "Únete gratis a DanzStak", login: "¿Ya eres miembro? Entra",
      joinTitle: "¿Te cae bien? Trabaja aquí.", joinText: "En DanzStak monta tu press kit contigo, encuentra los clubes que encajan y te ayuda a escribirles. Tú le das a enviar.",
      note: "Sigmund es la IA de DanzStak. Puede equivocarse: revisa precios, fechas y acuerdos, y que un abogado musical lea el contrato antes de firmar.",
      home: "DanzStak, la casa club digital para fechas y prensa", privacy: "Privacidad" }
  };
  const language = [new URLSearchParams(location.search).get("lang"), ...(navigator.languages || [navigator.language])].map(tag => String(tag || "").slice(0, 2).toLowerCase()).find(tag => WORDS[tag]) || "en";
  document.documentElement.lang = language;
  document.querySelectorAll("[data-so]").forEach(node => { node.textContent = WORDS[language][node.dataset.so] || EN[node.dataset.so]; });
  // A post's own ?src= goes on to sign-up, so Admin can tell them apart.
  const brought = new URLSearchParams(location.search).get("src") || ""; if (/^[a-z0-9-]{1,24}$/.test(brought)) for (const link of document.querySelectorAll('a[href="/?src=sigmund"]')) link.href = `/?src=${brought}`;
})();
