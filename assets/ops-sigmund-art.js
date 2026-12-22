// Admin → Sigmund → Pictures (SIGMUND-ART; owner 17 Dec 2026; the server is infrastructure/auth-api/sigmund-art.mjs).
// Behind Sigmund's `art` connector. Make a picture: a brief and a size; the server checks the brief (never a real
// person, another company's logo or character, or an artist's style; DanzStak's mark is added by the page, never
// drawn), holds the day and month cost caps and marks every AI picture "Made with AI". Nothing is posted. Frame a photo:
// the owner's own photo, cut to size, framed, with words and the DanzStak mark, all on this device's canvas with no AI;
// the server keeps the JPEG in the owner's own folder. Below: the pictures, each with its caption and Delete (a second
// tap confirms), which removes it everywhere. Saved media (owner 18 Dec 2026): a folder closed on load, like
// Connectors, with Upload (pictures and PDFs, through the site's own signed upload) and everything saved, to view or delete.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const WORDS = {
    it: { "Create Logo/Flyer": "Crea logo/volantino", "Saved media": "Media salvati", "Pictures and documents for flyers and such. Only you see them.": "Immagini e documenti per volantini e simili. Li vedi solo tu.", "Upload a picture or a PDF (up to 20 MB)": "Carica un'immagine o un PDF (fino a 20 MB)", "Uploading…": "Caricamento…", "Uploaded.": "Caricato.", "Pictures can be JPEG, PNG or WebP; documents PDF.": "Le immagini possono essere JPEG, PNG o WebP; i documenti PDF.", "That file is over 20 MB.": "Quel file supera i 20 MB.", "The file didn't upload. Try again.": "Il file non è stato caricato. Riprova.", "1 saved": "1 salvato", "{n} saved": "{n} salvati", "Nothing saved yet.": "Ancora niente di salvato.", "Open": "Apri", "open": "aperto", "closed": "chiuso", "Uploaded file": "File caricato", "Pictures": "Immagini", "Make a picture": "Crea un'immagine", "What should it show?": "Cosa deve mostrare?", "Size": "Formato", "Make it": "Creala", "Words on a photo": "Parole su una foto", "Font": "Carattere", "Clean": "Pulito", "Gothic": "Gotico", "Typewriter": "Macchina da scrivere", "Serif": "Con grazie", "Your own photo, cut to size on this device. No AI.": "La tua foto, tagliata a misura su questo dispositivo. Niente IA.", "Photo": "Foto", "Zoom": "Zoom", "Words (optional)": "Parole (facoltative)", "Frame": "Cornice", "DanzStak mark": "Marchio DanzStak", "Save": "Salva",
      "Never a real person, another company's logo or character, or an artist's style. A logo for your own name is fine: Sigmund draws the art and the page sets the name in clean letters. DanzStak's mark is added by the page. Every picture is marked Made with AI and waits here for you.": "Mai una persona reale, il logo o un personaggio di un'altra azienda, o lo stile di un artista. Un logo per il tuo nome va bene: Sigmund disegna l'immagine e la pagina scrive il nome in lettere pulite. Il marchio DanzStak lo aggiunge la pagina. Ogni immagine è segnata Fatta con l'IA e ti aspetta qui.", "Name on it": "Nome sopra", "Name": "Nome", "Profile name (DanzStak)": "Nome del profilo (DanzStak)", "Something else": "Altro", "From what I wrote": "Da quello che ho scritto", "Made, with the name on it. It waits here for you.": "Fatta, con il nome sopra. Ti aspetta qui.", "Made. The name couldn't be added; the art is saved.": "Fatta. Non è stato possibile aggiungere il nome; l'immagine è salvata.", "What name goes on the logo? Write it in the brief or under Name on it.": "Quale nome va sul logo? Scrivilo nella richiesta o sotto Nome sopra.",
      "Post (square)": "Post (quadrato)", "Story": "Storia", "8x10 print": "Stampa 8x10", "Flyer": "Volantino", "Link card": "Scheda link",
      "Pictures are switched off. Allow them under Connectors.": "Le immagini sono spente. Consentile in Connettori.", "On.": "Accese.", "Making pictures waits for you to choose a picture model.": "Creare immagini aspetta che tu scelga un modello per le immagini.",
      "Today US${day} of US${dayCap} · this month US${month} of US${monthCap}.": "Oggi US${day} su US${dayCap} · questo mese US${month} su US${monthCap}.",
      "Made with AI": "Fatta con l'IA", "Your photo": "La tua foto", "Delete": "Elimina", "Tap again to delete": "Tocca di nuovo per eliminare",
      "Making…": "Creazione…", "Saving…": "Salvataggio…", "Saved.": "Salvata.", "Made. It waits here for you.": "Creata. Ti aspetta qui.", "Choose a photo first.": "Prima scegli una foto.", "That photo couldn't be read.": "Impossibile leggere quella foto.",
      "Couldn't load. Try again.": "Impossibile caricare. Riprova.", "That didn't work. Try again.": "Non ha funzionato. Riprova.",
      "Sigmund never draws a real person or anyone's likeness.": "Sigmund non disegna mai una persona reale né le sembianze di qualcuno.", "Sigmund never draws another company's logo, character or artwork.": "Sigmund non disegna mai il logo, il personaggio o l'opera di un'altra azienda.", "Sigmund never copies a named artist's style.": "Sigmund non copia mai lo stile di un artista.", "DanzStak's own mark is added by the page, never drawn. Leave it out of the brief.": "Il marchio DanzStak lo aggiunge la pagina, non viene mai disegnato. Lascialo fuori dalle indicazioni.",
      "Pictures are switched off.": "Le immagini sono spente.", "The picture key isn't in yet.": "La chiave per le immagini non c'è ancora.", "The picture model isn't chosen yet.": "Il modello per le immagini non è ancora scelto.", "That's the most for today or this month.": "È il massimo per oggi o per questo mese.", "No picture this time. Nothing was charged.": "Nessuna immagine questa volta. Nessun addebito.", "That picture is too big.": "Quell'immagine è troppo grande.", "That isn't a JPEG.": "Non è un JPEG.", "No such picture.": "Immagine non trovata.", "Sign in again to do this.": "Accedi di nuovo per farlo." },
    fr: { "Create Logo/Flyer": "Créer logo/flyer", "Saved media": "Médias enregistrés", "Pictures and documents for flyers and such. Only you see them.": "Images et documents pour les flyers et autres. Toi seul les vois.", "Upload a picture or a PDF (up to 20 MB)": "Importer une image ou un PDF (jusqu'à 20 Mo)", "Uploading…": "Importation…", "Uploaded.": "Importé.", "Pictures can be JPEG, PNG or WebP; documents PDF.": "Les images peuvent être en JPEG, PNG ou WebP ; les documents en PDF.", "That file is over 20 MB.": "Ce fichier dépasse 20 Mo.", "The file didn't upload. Try again.": "Le fichier ne s'est pas importé. Réessaie.", "1 saved": "1 enregistré", "{n} saved": "{n} enregistrés", "Nothing saved yet.": "Rien d'enregistré pour l'instant.", "Open": "Ouvrir", "open": "ouvert", "closed": "fermé", "Uploaded file": "Fichier importé", "Pictures": "Images", "Make a picture": "Créer une image", "What should it show?": "Que doit-elle montrer ?", "Size": "Format", "Make it": "La créer", "Words on a photo": "Des mots sur une photo", "Font": "Police", "Clean": "Nette", "Gothic": "Gothique", "Typewriter": "Machine à écrire", "Serif": "Avec empattements", "Your own photo, cut to size on this device. No AI.": "Ta propre photo, coupée au format sur cet appareil. Sans IA.", "Photo": "Photo", "Zoom": "Zoom", "Words (optional)": "Texte (facultatif)", "Frame": "Cadre", "DanzStak mark": "Marque DanzStak", "Save": "Enregistrer",
      "Never a real person, another company's logo or character, or an artist's style. A logo for your own name is fine: Sigmund draws the art and the page sets the name in clean letters. DanzStak's mark is added by the page. Every picture is marked Made with AI and waits here for you.": "Jamais une personne réelle, le logo ou un personnage d'une autre entreprise, ni le style d'un artiste. Un logo pour ton propre nom, c'est bon : Sigmund dessine l'image et la page écrit le nom en lettres nettes. La marque DanzStak est ajoutée par la page. Chaque image porte la mention Fait avec l'IA et t'attend ici.", "Name on it": "Nom dessus", "Name": "Nom", "Profile name (DanzStak)": "Nom du profil (DanzStak)", "Something else": "Autre chose", "From what I wrote": "D'après ce que j'ai écrit", "Made, with the name on it. It waits here for you.": "Faite, avec le nom dessus. Elle t'attend ici.", "Made. The name couldn't be added; the art is saved.": "Faite. Le nom n'a pas pu être ajouté ; l'image est enregistrée.", "What name goes on the logo? Write it in the brief or under Name on it.": "Quel nom va sur le logo ? Écris-le dans la demande ou sous Nom dessus.",
      "Post (square)": "Publication (carrée)", "Story": "Story", "8x10 print": "Tirage 8x10", "Flyer": "Flyer", "Link card": "Carte de lien",
      "Pictures are switched off. Allow them under Connectors.": "Les images sont désactivées. Autorise-les dans Connecteurs.", "On.": "Activées.", "Making pictures waits for you to choose a picture model.": "La création d'images attend que tu choisisses un modèle d'images.",
      "Today US${day} of US${dayCap} · this month US${month} of US${monthCap}.": "Aujourd'hui US${day} sur US${dayCap} · ce mois-ci US${month} sur US${monthCap}.",
      "Made with AI": "Fait avec l'IA", "Your photo": "Ta photo", "Delete": "Supprimer", "Tap again to delete": "Touche encore pour supprimer",
      "Making…": "Création…", "Saving…": "Enregistrement…", "Saved.": "Enregistrée.", "Made. It waits here for you.": "Créée. Elle t'attend ici.", "Choose a photo first.": "Choisis d'abord une photo.", "That photo couldn't be read.": "Impossible de lire cette photo.",
      "Couldn't load. Try again.": "Chargement impossible. Réessaie.", "That didn't work. Try again.": "Ça n'a pas marché. Réessaie.",
      "Sigmund never draws a real person or anyone's likeness.": "Sigmund ne dessine jamais une personne réelle ni les traits de quelqu'un.", "Sigmund never draws another company's logo, character or artwork.": "Sigmund ne dessine jamais le logo, le personnage ou l'œuvre d'une autre entreprise.", "Sigmund never copies a named artist's style.": "Sigmund ne copie jamais le style d'un artiste.", "DanzStak's own mark is added by the page, never drawn. Leave it out of the brief.": "La marque DanzStak est ajoutée par la page, jamais dessinée. Laisse-la hors de la consigne.",
      "Pictures are switched off.": "Les images sont désactivées.", "The picture key isn't in yet.": "La clé pour les images n'est pas encore là.", "The picture model isn't chosen yet.": "Le modèle d'images n'est pas encore choisi.", "That's the most for today or this month.": "C'est le maximum pour aujourd'hui ou ce mois-ci.", "No picture this time. Nothing was charged.": "Pas d'image cette fois. Rien n'a été facturé.", "That picture is too big.": "Cette image est trop lourde.", "That isn't a JPEG.": "Ce n'est pas un JPEG.", "No such picture.": "Image introuvable.", "Sign in again to do this.": "Reconnecte-toi pour faire ça." },
    es: { "Create Logo/Flyer": "Crear logo/flyer", "Saved media": "Medios guardados", "Pictures and documents for flyers and such. Only you see them.": "Imágenes y documentos para flyers y demás. Solo tú los ves.", "Upload a picture or a PDF (up to 20 MB)": "Sube una imagen o un PDF (hasta 20 MB)", "Uploading…": "Subiendo…", "Uploaded.": "Subido.", "Pictures can be JPEG, PNG or WebP; documents PDF.": "Las imágenes pueden ser JPEG, PNG o WebP; los documentos, PDF.", "That file is over 20 MB.": "Ese archivo pasa de 20 MB.", "The file didn't upload. Try again.": "El archivo no se subió. Inténtalo de nuevo.", "1 saved": "1 guardado", "{n} saved": "{n} guardados", "Nothing saved yet.": "Aún no hay nada guardado.", "Open": "Abrir", "open": "abierto", "closed": "cerrado", "Uploaded file": "Archivo subido", "Pictures": "Imágenes", "Make a picture": "Crear una imagen", "What should it show?": "¿Qué debe mostrar?", "Size": "Formato", "Make it": "Crearla", "Words on a photo": "Palabras en una foto", "Font": "Fuente", "Clean": "Limpia", "Gothic": "Gótica", "Typewriter": "Máquina de escribir", "Serif": "Con serifa", "Your own photo, cut to size on this device. No AI.": "Tu propia foto, recortada a medida en este dispositivo. Sin IA.", "Photo": "Foto", "Zoom": "Zoom", "Words (optional)": "Texto (opcional)", "Frame": "Marco", "DanzStak mark": "Marca DanzStak", "Save": "Guardar",
      "Never a real person, another company's logo or character, or an artist's style. A logo for your own name is fine: Sigmund draws the art and the page sets the name in clean letters. DanzStak's mark is added by the page. Every picture is marked Made with AI and waits here for you.": "Nunca una persona real, el logo o un personaje de otra empresa, ni el estilo de un artista. Un logo para tu propio nombre está bien: Sigmund dibuja la imagen y la página pone el nombre en letras limpias. La marca DanzStak la añade la página. Cada imagen lleva la marca Hecho con IA y te espera aquí.", "Name on it": "Nombre encima", "Name": "Nombre", "Profile name (DanzStak)": "Nombre del perfil (DanzStak)", "Something else": "Otro", "From what I wrote": "De lo que escribí", "Made, with the name on it. It waits here for you.": "Hecha, con el nombre encima. Te espera aquí.", "Made. The name couldn't be added; the art is saved.": "Hecha. No se pudo añadir el nombre; la imagen está guardada.", "What name goes on the logo? Write it in the brief or under Name on it.": "¿Qué nombre va en el logo? Escríbelo en la petición o en Nombre encima.",
      "Post (square)": "Publicación (cuadrada)", "Story": "Historia", "8x10 print": "Impresión 8x10", "Flyer": "Flyer", "Link card": "Tarjeta de enlace",
      "Pictures are switched off. Allow them under Connectors.": "Las imágenes están desactivadas. Permítelas en Conectores.", "On.": "Activadas.", "Making pictures waits for you to choose a picture model.": "Crear imágenes espera a que elijas un modelo de imágenes.",
      "Today US${day} of US${dayCap} · this month US${month} of US${monthCap}.": "Hoy US${day} de US${dayCap} · este mes US${month} de US${monthCap}.",
      "Made with AI": "Hecho con IA", "Your photo": "Tu foto", "Delete": "Eliminar", "Tap again to delete": "Toca otra vez para eliminar",
      "Making…": "Creando…", "Saving…": "Guardando…", "Saved.": "Guardada.", "Made. It waits here for you.": "Creada. Te espera aquí.", "Choose a photo first.": "Primero elige una foto.", "That photo couldn't be read.": "No se pudo leer esa foto.",
      "Couldn't load. Try again.": "No se pudo cargar. Inténtalo de nuevo.", "That didn't work. Try again.": "No funcionó. Inténtalo de nuevo.",
      "Sigmund never draws a real person or anyone's likeness.": "Sigmund nunca dibuja a una persona real ni el parecido de nadie.", "Sigmund never draws another company's logo, character or artwork.": "Sigmund nunca dibuja el logo, el personaje ni la obra de otra empresa.", "Sigmund never copies a named artist's style.": "Sigmund nunca copia el estilo de un artista.", "DanzStak's own mark is added by the page, never drawn. Leave it out of the brief.": "La marca DanzStak la añade la página, nunca se dibuja. Déjala fuera de las indicaciones.",
      "Pictures are switched off.": "Las imágenes están desactivadas.", "The picture key isn't in yet.": "La clave para las imágenes aún no está.", "The picture model isn't chosen yet.": "El modelo de imágenes aún no está elegido.", "That's the most for today or this month.": "Es el máximo de hoy o de este mes.", "No picture this time. Nothing was charged.": "Esta vez no hay imagen. No se cobró nada.", "That picture is too big.": "Esa imagen es demasiado grande.", "That isn't a JPEG.": "No es un JPEG.", "No such picture.": "No existe esa imagen.", "Sign in again to do this.": "Vuelve a iniciar sesión para hacerlo." }
  };
  // The server's sizes (sigmund-art.mjs SIZES), in words.
  const SIZE_WORDS = { post: "Post (square)", story: "Story", print: "8x10 print", flyer: "Flyer", card: "Link card" };
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || WORDS[code]) || "en";
  }
  const lang = language();
  const t = (text, values = {}) => (WORDS[lang]?.[text] || text).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const money = cents => new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format((Number(cents) || 0) / 100);
  const when = iso => iso ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Los_Angeles", timeZoneName: "short" }).format(new Date(iso)) : "";
  const requestId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, "");
  let state = null, built = false, busy = false, armed = "", photo = null, mark = null, askReauth = status => { status.textContent = t("That didn't work. Try again."); };

  async function post(body, status) {
    const response = await fetch(`${API}/sigmund/art`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, requestId: requestId() }) });
    const data = await response.json().catch(() => ({}));
    if (data.reauthenticationRequired) { askReauth(status); return null; }
    if (data.rule && data.words) { status.textContent = t(data.words); return null; }
    if (!response.ok) { status.textContent = t(data.error || "That didn't work. Try again."); return null; }
    return data;
  }

  function sizeOptions(select) {
    const sizes = state?.sizes || {};
    select.replaceChildren(...Object.keys(SIZE_WORDS).filter(key => sizes[key]).map(key => {
      const option = el("option", "", `${t(SIZE_WORDS[key])} · ${sizes[key][0]}×${sizes[key][1]}`);
      option.value = key;
      return option;
    }));
  }

  // The photo on the canvas: cut to the size (cover, from the middle, zoomed), the frame, the words, the mark.
  // Fonts for the name on a logo and the words on a photo (owner 18 Dec 2026: "No font selection as well"): the site's own
  // font files, loaded on this device when chosen; the first is the clean default.
  const FONTS = [
    ["clean", "Clean", "", "800"], ["anton", "Anton", "anton.woff2", "400"], ["oswald", "Oswald", "oswald.woff2", "700"],
    ["gothic", "Gothic", "pirata-one.woff2", "400"], ["typewriter", "Typewriter", "special-elite.woff2", "400"],
    ["serif", "Serif", "source-serif-4.woff2", "700"], ["syne", "Syne", "syne.woff2", "800"], ["archivo", "Archivo", "archivo.woff2", "800"]
  ];
  const FONT_KEEP = { opsSigArtFont: "danzstak_ops_art_font", opsSigArtWordsFont: "danzstak_ops_photo_font" }, fontLoads = {};
  function fontOf(selectId) {
    const found = FONTS.find(font => font[0] === byId(selectId)?.value) || FONTS[0];
    return { family: found[2] ? `"DanzStak Art ${found[0]}", system-ui, sans-serif` : "system-ui, sans-serif", weight: found[2] ? found[3] : found[3], key: found[0], file: found[2] };
  }
  function loadFont(key) {
    const found = FONTS.find(font => font[0] === key);
    if (!found?.[2] || typeof FontFace !== "function") return Promise.resolve();
    if (!fontLoads[key]) fontLoads[key] = new FontFace(`DanzStak Art ${key}`, `url(assets/fonts/${found[2]})`).load().then(face => { document.fonts.add(face); }).catch(() => {});
    return fontLoads[key];
  }
  function fontPicker(selectId) {
    const select = byId(selectId);
    select.replaceChildren(...FONTS.map(([key, label]) => { const option = document.createElement("option"); option.value = key; option.textContent = t(label); return option; }));
    try { const kept = localStorage.getItem(FONT_KEEP[selectId]); if (FONTS.some(font => font[0] === kept)) select.value = kept; } catch {}
    select.addEventListener("change", async () => {
      try { localStorage.setItem(FONT_KEEP[selectId], select.value); } catch {}
      await loadFont(select.value);
      if (selectId === "opsSigArtWordsFont") draw();
    });
    loadFont(select.value).then(() => { if (selectId === "opsSigArtWordsFont") draw(); });
  }

  function draw() {
    const canvas = byId("opsSigArtCanvas"), size = state?.sizes?.[byId("opsSigArtPhotoSize").value];
    if (!photo || !size) { canvas.hidden = true; return; }
    const [width, height] = size, context = canvas.getContext("2d");
    canvas.width = width; canvas.height = height; canvas.hidden = false;
    const zoom = Math.min(3, Math.max(1, Number(byId("opsSigArtZoom").value) || 1));
    const scale = Math.max(width / photo.width, height / photo.height) * zoom;
    const w = photo.width * scale, h = photo.height * scale;
    context.fillStyle = "#121418"; context.fillRect(0, 0, width, height);
    context.drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
    const edge = Math.round(Math.min(width, height) * 0.04);
    if (byId("opsSigArtFrame").checked) { context.strokeStyle = "#ffffff"; context.lineWidth = edge; context.strokeRect(edge / 2, edge / 2, width - edge, height - edge); }
    const words = byId("opsSigArtWords").value.trim();
    if (words) {
      const fontSize = Math.round(Math.min(width, height) * 0.07);
      const font = fontOf("opsSigArtWordsFont");
      context.font = `${font.weight} ${fontSize}px ${font.family}`; context.textAlign = "center"; context.textBaseline = "bottom";
      context.lineWidth = Math.max(2, fontSize / 8); context.strokeStyle = "rgba(0,0,0,.65)"; context.fillStyle = "#ffffff";
      const y = height - edge * 2 - (byId("opsSigArtMark").checked ? Math.round(width * 0.12) : 0);
      context.strokeText(words, width / 2, y, width - edge * 4); context.fillText(words, width / 2, y, width - edge * 4);
    }
    if (byId("opsSigArtMark").checked && mark?.complete && mark.naturalWidth) {
      const markWidth = Math.round(width * 0.2), markHeight = Math.round(markWidth * mark.naturalHeight / mark.naturalWidth);
      context.drawImage(mark, width - markWidth - edge * 2, height - markHeight - edge * 2, markWidth, markHeight);
    }
  }

  function readPhoto() {
    const file = byId("opsSigArtFile").files?.[0], status = byId("opsSigArtPhotoStatus");
    status.textContent = "";
    if (!file) { photo = null; draw(); return; }
    const image = new Image(), url = URL.createObjectURL(file);
    image.onload = () => { URL.revokeObjectURL(url); photo = image; draw(); };
    image.onerror = () => { URL.revokeObjectURL(url); photo = null; draw(); status.textContent = t("That photo couldn't be read."); };
    image.src = url;
  }

  // A logo's name in clean letters at the foot of the art (owner 18 Dec 2026: "Art plus page name"), shrunk to fit.
  function nameOn(context, name, width, height) {
    const edge = Math.round(Math.min(width, height) * 0.05), room = width - edge * 2;
    let fontSize = Math.round(Math.min(width, height) * 0.13);
    const font = fontOf("opsSigArtFont");
    context.font = `${font.weight} ${fontSize}px ${font.family}`;
    while (fontSize > 12 && context.measureText(name).width > room) { fontSize -= 2; context.font = `${font.weight} ${fontSize}px ${font.family}`; }
    context.textAlign = "center"; context.textBaseline = "bottom"; context.lineJoin = "round";
    context.lineWidth = Math.max(3, fontSize / 6); context.strokeStyle = "rgba(0,0,0,.8)"; context.fillStyle = "#ffffff";
    context.strokeText(name, width / 2, height - edge, room); context.fillText(name, width / 2, height - edge, room);
  }

  // The art from Make, with its name set on it, saved beside it as a JPEG of the same size.
  async function named(picture, png, status) {
    const image = new Image();
    await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = `data:image/png;base64,${png}`; });
    const canvas = document.createElement("canvas"), width = image.naturalWidth, height = image.naturalHeight, context = canvas.getContext("2d");
    canvas.width = width; canvas.height = height;
    await loadFont(fontOf("opsSigArtFont").key);
    context.drawImage(image, 0, 0, width, height);
    nameOn(context, picture.name, width, height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.94));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
    return post({ action: "named", ref: picture.ref, image: btoa(binary) }, status);
  }

  // The name the page sets on the picture: the one in the brief (Sigmund finds it, as before), DanzStak's profile name,
  // or one typed. null: "Something else" left empty.
  const PROFILE_NAME = "DanzStak", NAME_USE = "danzstak_ops_art_name";
  function nameOnIt() {
    const use = byId("opsSigArtNameUse").value;
    if (use === "profile") return PROFILE_NAME;
    if (use === "other") return byId("opsSigArtName").value.trim() || null;
    return "";
  }
  function nameUse(event) {
    const use = byId("opsSigArtNameUse").value;
    byId("opsSigArtNameField").hidden = use !== "other";
    try { localStorage.setItem(NAME_USE, use); } catch {}
    if (event && use === "other") byId("opsSigArtName").focus();
  }

  async function make(event) {
    event.preventDefault();
    if (busy) return;
    const status = byId("opsSigArtMakeStatus"), brief = byId("opsSigArtBrief").value.trim(), name = nameOnIt();
    if (!brief) { byId("opsSigArtBrief").focus(); return; }
    if (name === null) { byId("opsSigArtName").focus(); return; }
    busy = true; status.textContent = t("Making…");
    try {
      const data = await post({ action: "make", brief, size: byId("opsSigArtSize").value, ...(name ? { name } : {}) }, status);
      if (data) {
        let done = t("Made. It waits here for you.");
        if (data.png && data.picture?.name) {
          try { done = (await named(data.picture, data.png, status)) ? t("Made, with the name on it. It waits here for you.") : t("Made. The name couldn't be added; the art is saved."); }
          catch { done = t("Made. The name couldn't be added; the art is saved."); }
        }
        status.textContent = done; byId("opsSigArtBrief").value = ""; await load();
        newest(state?.made?.[0]?.ref);
      }
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; }
  }

  // The newest picture, right under Make it (owner 18 Dec 2026: "The images are way down the scroll needs to be placed
  // better"): the one just made (with a name, the named copy, which is saved after the art), with its own Delete. It stays
  // in Saved media too. After a delete it is drawn again from the fresh list, or goes if it was the one deleted.
  function newest(ref) {
    const list = byId("opsSigArtNew"), picture = (state?.made || []).find(entry => entry.ref === ref);
    list.dataset.ref = picture ? ref : "";
    list.replaceChildren(...(picture ? [item(picture, true)] : []));
    list.hidden = !picture;
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const status = byId("opsSigArtPhotoStatus");
    if (!photo) { status.textContent = t("Choose a photo first."); return; }
    busy = true; status.textContent = t("Saving…");
    try {
      draw();
      const blob = await new Promise(resolve => byId("opsSigArtCanvas").toBlob(resolve, "image/jpeg", 0.88));
      const bytes = new Uint8Array(await blob.arrayBuffer());
      let binary = "";
      for (let at = 0; at < bytes.length; at += 0x8000) binary += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
      const data = await post({ action: "photo", size: byId("opsSigArtPhotoSize").value, mark: byId("opsSigArtMark").checked, image: btoa(binary) }, status);
      if (data) { status.textContent = t("Saved."); await load(); }
    } catch { status.textContent = t("That didn't work. Try again."); }
    finally { busy = false; }
  }

  async function remove(picture, made, button, status) {
    if (armed !== picture.ref) { armed = picture.ref; button.textContent = t("Tap again to delete"); return; }
    armed = "";
    button.disabled = true;
    try { if (await post({ action: "delete", ref: picture.ref, made }, status)) await load(); }
    catch { status.textContent = t("That didn't work. Try again."); }
    finally { button.disabled = false; }
  }

  function item(picture, made) {
    const row = el("li", "ops-sig__art-item"), status = el("p", "ops-give__status"), view = el("a", "ops-sig__art-view");
    view.href = picture.url; view.target = "_blank"; view.rel = "noopener noreferrer";
    if (picture.contentType === "application/pdf") view.append(el("span", "ops-sig__art-doc", "PDF"), el("span", "ops-sig__art-open", t("Open")));
    else {
      const image = el("img");
      image.src = picture.url; image.alt = picture.brief || picture.name || t("Your photo"); image.loading = "lazy"; image.decoding = "async";
      if (picture.width && picture.height) { image.width = picture.width; image.height = picture.height; }
      view.append(image);
    }
    row.append(view);
    if (picture.ai) row.append(el("span", "ops-sig__art-label", t("Made with AI")));
    row.append(el("span", "ops-sig__line", [picture.brief || picture.name || (picture.kind === "upload" ? t("Uploaded file") : t("Your photo")), when(picture.at)].filter(Boolean).join(" · ")));
    const button = el("button", "ds-btn ds-btn--quiet", t("Delete"));
    button.type = "button";
    button.addEventListener("click", () => remove(picture, made, button, status));
    status.setAttribute("aria-live", "polite");
    row.append(button, status);
    return row;
  }

  function show() {
    const card = byId("opsSigArt");
    card.hidden = false;
    const on = state.on === true;
    byId("opsSigArtState").textContent = on ? (state.model ? t("On.") : t("Making pictures waits for you to choose a picture model.")) : t("Pictures are switched off. Allow them under Connectors.");
    const spend = state.spend, caps = state.caps;
    byId("opsSigArtSpend").textContent = spend && caps ? t("Today US${day} of US${dayCap} · this month US${month} of US${monthCap}.", { day: money(spend.dayCents), dayCap: money(caps.dayCents), month: money(spend.monthCents), monthCap: money(caps.monthCents) }) : "";
    byId("opsSigArtMake").hidden = !on;
    byId("opsSigFrame").hidden = !on;
    byId("opsSigArtMakeGo").disabled = !state.model;
    const pictures = [...(state.made || []).map(picture => item(picture, true)), ...(state.pictures || []).map(picture => item(picture, false))];
    byId("opsSigArtList").replaceChildren(...(pictures.length ? pictures : [el("li", "ops-sig__line", t("Nothing saved yet."))]));
    if (byId("opsSigArtNew").dataset.ref) newest(byId("opsSigArtNew").dataset.ref);
    fold(pictures.length);
  }

  // Saved media: closed on load (its open state kept on this device), like the Connectors folder.
  const MEDIA_KEY = "danzstak_ops_media_open";
  function fold(count) {
    const card = byId("opsSigMedia"), toggle = byId("opsSigMediaToggle"), body = byId("opsSigMediaBody");
    card.hidden = false;
    const summary = count ? t(count === 1 ? "1 saved" : "{n} saved", { n: new Intl.NumberFormat(lang).format(count) }) : t("Nothing saved yet.");
    byId("opsSigMediaSummary").textContent = summary;
    const show = open => { toggle.setAttribute("aria-expanded", String(open)); body.hidden = !open; toggle.setAttribute("aria-label", `${t("Saved media")}: ${t(open ? "open" : "closed")}. ${summary}`); };
    let open = false;
    try { open = localStorage.getItem(MEDIA_KEY) === "1"; } catch {}
    show(open);
    toggle.onclick = () => {
      const next = toggle.getAttribute("aria-expanded") !== "true";
      try { localStorage.setItem(MEDIA_KEY, next ? "1" : "0"); } catch {}
      show(next);
    };
  }

  // Upload: the site's own signed upload (POST /stories, as Admin's ad pictures), then the server checks and keeps it.
  async function upload() {
    const input = byId("opsSigMediaFile"), file = input.files?.[0], status = byId("opsSigMediaStatus");
    input.value = "";
    if (!file || busy) return;
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type)) { status.textContent = t("Pictures can be JPEG, PNG or WebP; documents PDF."); return; }
    if (file.size > 20 * 1024 * 1024) { status.textContent = t("That file is over 20 MB."); return; }
    busy = true; status.textContent = t("Uploading…");
    try {
      const ticketResponse = await fetch(`${API}/stories`, { method: "POST", credentials: "include", cache: "no-store", headers: { "content-type": "application/json" }, body: JSON.stringify({ contentType: file.type, purpose: "epk" }) });
      const ticket = await ticketResponse.json().catch(() => ({}));
      if (!ticketResponse.ok || !ticket.uploadUrl || !ticket.mediaKey) throw new Error("ticket");
      const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
      if (!put.ok) throw new Error("put");
      if (await post({ action: "upload", key: ticket.mediaKey, name: file.name }, status)) { status.textContent = t("Uploaded."); await load(); }
    } catch { status.textContent = t("The file didn't upload. Try again."); }
    finally { busy = false; }
  }

  function build() {
    if (built) return; built = true;
    const words = { opsSigArtTitle: "Create Logo/Flyer", opsSigArtMakeTitle: "Make a picture", opsSigArtBriefLabel: "What should it show?", opsSigArtNameUseLabel: "Name on it", opsSigArtNameLabel: "Name", opsSigArtFontLabel: "Font", opsSigArtWordsFontLabel: "Font", opsSigArtSizeLabel: "Size", opsSigArtMakeGo: "Make it", opsSigArtPhotoTitle: "Words on a photo", opsSigArtPhotoNote: "Your own photo, cut to size on this device. No AI.", opsSigArtFileLabel: "Photo", opsSigArtPhotoSizeLabel: "Size", opsSigArtZoomLabel: "Zoom", opsSigArtWordsLabel: "Words (optional)", opsSigArtFrameLabel: "Frame", opsSigArtMarkLabel: "DanzStak mark", opsSigArtPhotoGo: "Save", opsSigMediaTitle: "Saved media", opsSigMediaNote: "Pictures and documents for flyers and such. Only you see them.", opsSigMediaFileLabel: "Upload a picture or a PDF (up to 20 MB)",
      opsSigArtRules: "Never a real person, another company's logo or character, or an artist's style. A logo for your own name is fine: Sigmund draws the art and the page sets the name in clean letters. DanzStak's mark is added by the page. Every picture is marked Made with AI and waits here for you." };
    for (const [id, text] of Object.entries(words)) byId(id).textContent = t(text);
    for (const option of byId("opsSigArtNameUse").options) option.textContent = t({ profile: "Profile name (DanzStak)", other: "Something else", brief: "From what I wrote" }[option.value]);
    try { const kept = localStorage.getItem(NAME_USE); if (["brief", "profile", "other"].includes(kept)) byId("opsSigArtNameUse").value = kept; } catch {}
    nameUse(); byId("opsSigArtNameUse").addEventListener("change", nameUse);
    fontPicker("opsSigArtFont"); fontPicker("opsSigArtWordsFont");
    mark = new Image(); mark.onload = draw; mark.src = "assets/danzstak-logo.png";
    byId("opsSigArtMake").addEventListener("submit", make);
    byId("opsSigArtPhoto").addEventListener("submit", save);
    // Words on a photo: a folder, closed on load, its open state kept on this device (owner 18 Dec 2026: "Two boxes, rest
    // folded").
    const frameToggle = byId("opsSigFrameToggle"), frameBody = byId("opsSigFrameBody");
    const frame = open => {
      frameToggle.setAttribute("aria-expanded", String(open)); frameBody.hidden = !open;
      frameToggle.setAttribute("aria-label", `${t("Words on a photo")}: ${t(open ? "open" : "closed")}`);
    };
    let frameOpen = false;
    try { frameOpen = localStorage.getItem("danzstak_ops_frame_open") === "1"; } catch {}
    frame(frameOpen);
    frameToggle.addEventListener("click", () => {
      const next = frameToggle.getAttribute("aria-expanded") !== "true";
      try { localStorage.setItem("danzstak_ops_frame_open", next ? "1" : "0"); } catch {}
      frame(next);
    });
    byId("opsSigArtFile").addEventListener("change", readPhoto);
    byId("opsSigMediaFile").addEventListener("change", upload);
    for (const id of ["opsSigArtPhotoSize", "opsSigArtZoom", "opsSigArtWords", "opsSigArtFrame", "opsSigArtMark"]) byId(id).addEventListener("input", draw);
  }

  async function load() {
    try {
      const response = await fetch(`${API}/sigmund/art`, { credentials: "include", cache: "no-store" });
      if (!response.ok) throw new Error("art");
      const first = !state;
      state = await response.json();
      if (first) { sizeOptions(byId("opsSigArtSize")); sizeOptions(byId("opsSigArtPhotoSize")); }
      show();
    } catch {
      // The Pictures card sits in the Saved media folder (owner 18 Dec: "folders for connectors logs and saved Media"), so
      // the folder shows too, with the same words on its closed row.
      byId("opsSigArt").hidden = false;
      byId("opsSigArtState").textContent = t("Couldn't load. Try again.");
      fold(0);
      byId("opsSigMediaSummary").textContent = t("Couldn't load. Try again.");
    }
  }

  window.danzstakOpsSigmundArt = {
    open(reauth) { if (typeof reauth === "function") askReauth = reauth; build(); load(); }
  };
})();
