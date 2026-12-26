"use strict";
// Sigmund's open page (sigmund.html): ask him or have a press kit roasted with no account. Three goes a day on this device;
// the server keeps its own limits (sigmund-guest.mjs). Joining comes up only after he has helped.
(() => {
  const API = "https://api.danzstak.com/sigmund/chat", FREE = 3, KEY = "danzstak_sigmund_open";
  const EN = {
    title: "He knows the biz.", lede: "If you're in the biz, you need a guy who knows the biz. Meet Sigmund. Ask him anything, or let him roast your press kit.",
    tabRoast: "Roast my press kit", tabAsk: "Ask him", labelRoast: "Your press kit's link", labelAsk: "Your question", goRoast: "Roast it", goAsk: "Ask Sigmund",
    askHint: "Booking, contracts, royalties, press…", left: "{n} free today", none: "No free ones left today", thinkRoast: "Sigmund is reading your press kit…", thinkAsk: "Sigmund is thinking…",
    offline: "No connection. Try again when you're online.", failed: "Sigmund lost his train of thought. Try again.", full: "That's all the free ones for today. Join DanzStak and keep going, or come back tomorrow.",
    sources: "Where he got it", share: "Share my roast", shareAsk: "Share Sigmund", shared: "Copied", shareText: "Sigmund roasted my press kit. Your turn:", shareAskText: "Sigmund knows the biz. Ask him:",
    paperTitle: "Another set of eyes on the paperwork", paperText: "Members can hand him a contract. He says what it means in plain words and points out what to watch for. It's not legal advice: he'll tell you to see a music lawyer before you sign.",
    joinTitle: "Like him? He works here.", joinText: "On DanzStak he builds your press kit with you, finds the clubs that fit and helps you write to them. You press send.", join: "Join DanzStak free",
    note: "Sigmund is DanzStak's AI. He reads only the page you give him, and DanzStak doesn't keep what you ask here. He can be wrong, so check prices, dates and deals, and have a music lawyer read a contract before you sign.",
    home: "DanzStak, the digital clubhouse for booking and press", privacy: "Privacy",
    try: ["Is a 50/50 door deal any good?", "What does a talent buyer read first?", "Do I need a manager yet?"]
  };
  const WORDS = {
    en: EN,
    it: { title: "Lui conosce il giro.", lede: "Se sei nel giro, ti serve uno che il giro lo conosce. Ecco Sigmund. Chiedigli quello che vuoi, o fagli massacrare il tuo press kit.",
      tabRoast: "Massacra il mio press kit", tabAsk: "Chiedigli", labelRoast: "Il link del tuo press kit", labelAsk: "La tua domanda", goRoast: "Massacralo", goAsk: "Chiedi a Sigmund",
      askHint: "Date, contratti, diritti, stampa…", left: "{n} gratis oggi", none: "Per oggi quelle gratis sono finite", thinkRoast: "Sigmund sta leggendo il tuo press kit…", thinkAsk: "Sigmund ci pensa…",
      offline: "Nessuna connessione. Riprova quando sei online.", failed: "Sigmund ha perso il filo. Riprova.", full: "Per oggi quelle gratis sono finite. Iscriviti a DanzStak e continua, o torna domani.",
      sources: "Da dove l'ha preso", share: "Condividi il massacro", shareAsk: "Condividi Sigmund", shared: "Copiato", shareText: "Sigmund ha massacrato il mio press kit. Tocca a te:", shareAskText: "Sigmund conosce il giro. Chiedigli:",
      paperTitle: "Un altro paio d'occhi sulle carte", paperText: "Chi è iscritto può dargli un contratto. Ti dice cosa significa in parole semplici e a cosa stare attento. Non è consulenza legale: ti dirà di sentire un avvocato musicale prima di firmare.",
      joinTitle: "Ti piace? Lavora qui.", joinText: "Su DanzStak costruisce il press kit con te, trova i club giusti e ti aiuta a scrivere. Tu premi invia.", join: "Iscriviti gratis a DanzStak",
      note: "Sigmund è l'IA di DanzStak. Legge solo la pagina che gli dai, e DanzStak non conserva quello che chiedi qui. Può sbagliare: controlla prezzi, date e accordi, e fai leggere un contratto a un avvocato musicale prima di firmare.",
      home: "DanzStak, la clubhouse digitale per date e stampa", privacy: "Privacy", try: ["Un accordo 50/50 sugli ingressi conviene?", "Cosa legge per primo chi programma un club?", "Mi serve già un manager?"] },
    fr: { title: "Il connaît le métier.", lede: "Si tu es dans le métier, il te faut quelqu'un qui le connaît. Voici Sigmund. Demande-lui ce que tu veux, ou laisse-le démonter ton press kit.",
      tabRoast: "Démonte mon press kit", tabAsk: "Demande-lui", labelRoast: "Le lien de ton press kit", labelAsk: "Ta question", goRoast: "Démonte-le", goAsk: "Demander à Sigmund",
      askHint: "Dates, contrats, droits, presse…", left: "{n} gratuites aujourd'hui", none: "Plus de gratuites aujourd'hui", thinkRoast: "Sigmund lit ton press kit…", thinkAsk: "Sigmund réfléchit…",
      offline: "Pas de connexion. Réessaie quand tu es en ligne.", failed: "Sigmund a perdu le fil. Réessaie.", full: "C'est tout pour les gratuites aujourd'hui. Rejoins DanzStak et continue, ou reviens demain.",
      sources: "D'où il le tient", share: "Partager le verdict", shareAsk: "Partager Sigmund", shared: "Copié", shareText: "Sigmund a démonté mon press kit. À toi :", shareAskText: "Sigmund connaît le métier. Demande-lui :",
      paperTitle: "Une autre paire d'yeux sur les papiers", paperText: "Les membres peuvent lui donner un contrat. Il l'explique avec des mots simples et montre ce qu'il faut surveiller. Ce n'est pas un conseil juridique : il te dira de voir un avocat de la musique avant de signer.",
      joinTitle: "Il te plaît ? Il travaille ici.", joinText: "Sur DanzStak, il monte ton press kit avec toi, trouve les clubs qui collent et t'aide à leur écrire. C'est toi qui envoies.", join: "Rejoindre DanzStak gratuitement",
      note: "Sigmund est l'IA de DanzStak. Il lit seulement la page que tu lui donnes, et DanzStak ne conserve pas ce que tu demandes ici. Il peut se tromper : vérifie les prix, les dates et les accords, et fais lire un contrat par un avocat de la musique avant de signer.",
      home: "DanzStak, le clubhouse numérique pour les dates et la presse", privacy: "Confidentialité", try: ["Un partage 50/50 des entrées, c'est bien ?", "Que lit d'abord un programmateur ?", "Il me faut déjà un manager ?"] },
    es: { title: "Él conoce el negocio.", lede: "Si estás en el negocio, necesitas a alguien que lo conozca. Este es Sigmund. Pregúntale lo que quieras, o deja que destroce tu press kit.",
      tabRoast: "Destroza mi press kit", tabAsk: "Pregúntale", labelRoast: "El enlace de tu press kit", labelAsk: "Tu pregunta", goRoast: "Destrózalo", goAsk: "Preguntar a Sigmund",
      askHint: "Fechas, contratos, derechos, prensa…", left: "{n} gratis hoy", none: "Se acabaron las gratis por hoy", thinkRoast: "Sigmund está leyendo tu press kit…", thinkAsk: "Sigmund está pensando…",
      offline: "Sin conexión. Inténtalo cuando tengas internet.", failed: "Sigmund ha perdido el hilo. Inténtalo otra vez.", full: "Se acabaron las gratis por hoy. Únete a DanzStak y sigue, o vuelve mañana.",
      sources: "De dónde lo sacó", share: "Compartir el destrozo", shareAsk: "Compartir a Sigmund", shared: "Copiado", shareText: "Sigmund destrozó mi press kit. Te toca:", shareAskText: "Sigmund conoce el negocio. Pregúntale:",
      paperTitle: "Otro par de ojos en el papeleo", paperText: "Los miembros pueden darle un contrato. Te dice qué significa con palabras sencillas y en qué fijarte. No es asesoría legal: te dirá que veas a un abogado musical antes de firmar.",
      joinTitle: "¿Te cae bien? Trabaja aquí.", joinText: "En DanzStak monta tu press kit contigo, encuentra los clubes que encajan y te ayuda a escribirles. Tú le das a enviar.", join: "Únete gratis a DanzStak",
      note: "Sigmund es la IA de DanzStak. Lee solo la página que le das, y DanzStak no guarda lo que preguntas aquí. Puede equivocarse: revisa precios, fechas y acuerdos, y que un abogado musical lea el contrato antes de firmar.",
      home: "DanzStak, la casa club digital para fechas y prensa", privacy: "Privacidad", try: ["¿Un trato 50/50 de la puerta está bien?", "¿Qué lee primero un programador?", "¿Ya necesito un mánager?"] }
  };
  const language = [new URLSearchParams(location.search).get("lang"), ...(navigator.languages || [navigator.language])].map(tag => String(tag || "").slice(0, 2).toLowerCase()).find(tag => WORDS[tag]) || "en";
  const words = WORDS[language], $ = id => document.getElementById(id);
  document.documentElement.lang = language;
  const paint = () => document.querySelectorAll("[data-so]").forEach(node => { node.textContent = words[node.dataset.so] || EN[node.dataset.so]; });
  const box = $("soBox"), go = $("soGo"), out = $("soOut"), tries = $("soTry");
  let mode = "roast", busy = false;

  const today = () => new Date().toLocaleDateString("en-CA");
  const used = () => { try { const kept = JSON.parse(localStorage.getItem(KEY) || "{}"); return kept.day === today() ? Number(kept.n) || 0 : 0; } catch { return 0; } };
  const use = n => { try { localStorage.setItem(KEY, JSON.stringify({ day: today(), n })); } catch { /* the server still counts */ } };
  const showLeft = () => { const n = Math.max(0, FREE - used()); $("soLeft").textContent = n ? words.left.replace("{n}", n) : words.none; };

  function choose(next, focus) {
    mode = next;
    for (const [id, name] of [["soTabRoast", "roast"], ["soTabAsk", "ask"]]) { $(id).setAttribute("aria-selected", String(name === mode)); $(id).tabIndex = name === mode ? 0 : -1; }
    $("soLabel").dataset.so = mode === "roast" ? "labelRoast" : "labelAsk"; go.dataset.so = mode === "roast" ? "goRoast" : "goAsk";
    box.placeholder = mode === "roast" ? "https://" : words.askHint; box.inputMode = mode === "roast" ? "url" : "text"; box.maxLength = mode === "roast" ? 500 : 400; box.value = "";
    tries.hidden = mode === "roast"; paint(); if (focus) $(mode === "roast" ? "soTabRoast" : "soTabAsk").focus();
  }
  function say(text, className = "") { const line = document.createElement("p"); line.className = className; line.textContent = text; out.replaceChildren(line); out.hidden = false; return line; }
  async function shareIt(button) {
    const url = "https://danzstak.com/sigmund.html", text = mode === "roast" ? words.shareText : words.shareAskText;
    try { if (navigator.share) { await navigator.share({ title: "Sigmund", text, url }); return; } } catch (error) { if (error?.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(`${text} ${url}`); button.textContent = words.shared; } catch { /* nothing to copy with */ }
  }
  async function ask() {
    let value = box.value.trim(); if (busy || !value) { box.focus(); return; }
    if (used() >= FREE) { say(words.full); $("soJoin").hidden = false; return; }
    if (mode === "roast" && !/^https?:\/\//i.test(value)) value = `https://${value}`;
    busy = true; go.disabled = true; say(mode === "roast" ? words.thinkRoast : words.thinkAsk, "so-think"); out.scrollIntoView({ block: "nearest" });
    const was = mode, stop = new AbortController(), timer = setTimeout(() => stop.abort(), 60000);
    try {
      const response = await fetch(API, { method: "POST", credentials: "omit", signal: stop.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ guest: true, language, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...(was === "roast" ? { epk: value } : { question: value }) }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.answer) { say(data.error || words.failed); if (data.full || data.resting) $("soJoin").hidden = false; return; }
      use(used() + 1); say(data.answer);
      const sources = (data.sources || []).filter(item => /^https:\/\//.test(item?.url || ""));
      if (sources.length) {
        const list = document.createElement("div"), title = document.createElement("strong"); list.className = "so-src"; title.textContent = words.sources; list.append(title);
        for (const item of sources) { const link = document.createElement("a"); link.href = item.url; link.textContent = item.title || item.url; if (!item.url.startsWith("https://danzstak.com/")) { link.target = "_blank"; link.rel = "noopener noreferrer"; } list.append(link); }
        out.append(list);
      }
      const share = document.createElement("button"); share.type = "button"; share.className = "so-share"; share.textContent = was === "roast" ? words.share : words.shareAsk; share.addEventListener("click", () => shareIt(share)); out.append(share);
      $("soJoin").hidden = false;
    } catch { say(navigator.onLine === false ? words.offline : words.failed); }
    finally { clearTimeout(timer); busy = false; go.disabled = false; showLeft(); }
  }
  for (const text of words.try) { const button = document.createElement("button"); button.type = "button"; button.textContent = text; button.addEventListener("click", () => { box.value = text; void ask(); }); tries.append(button); }
  $("soTabRoast").addEventListener("click", () => choose("roast")); $("soTabAsk").addEventListener("click", () => choose("ask"));
  document.querySelector(".so-tabs").addEventListener("keydown", event => { if (["ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); choose(mode === "roast" ? "ask" : "roast", true); } });
  $("soForm").addEventListener("submit", event => { event.preventDefault(); void ask(); });
  box.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void ask(); } });
  choose("roast"); showLeft();
  // A post's own ?src= goes on to sign-up, so Admin can tell them apart.
  const brought = new URLSearchParams(location.search).get("src") || ""; if (/^[a-z0-9-]{1,24}$/.test(brought)) for (const link of document.querySelectorAll('a[href="/?src=sigmund"]')) link.href = `/?src=${brought}`;
})();
