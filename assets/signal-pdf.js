// The Signal as a downloadable zine (owner 16 Dec 2026: "Make the signal a downloadable PDF do each month a user can
// download the zine"). "Download this issue (PDF)" lays the month's issue out as a printed zine (a cover, the contents,
// every story in full with its picture, Around the scene) and opens the phone's or computer's print sheet, where
// "Save as PDF" keeps it as a file. The file is named after the issue. No ads and no prices go in the zine.
// signal.html?pdf=<n> opens the button for a back issue. Nothing is uploaded; the PDF is made on the reader's device.
(() => {
  "use strict";
  const API = "https://api.danzstak.com";
  const SITE = "https://danzstak.com";
  const WORDS = {
    en: { button: "Download this issue (PDF)", backButton: "Download Issue {n} (PDF)", making: "Making the zine…", failed: "The zine didn't come together just now. Try again in a minute.", hint: "In the print sheet, choose Save as PDF.", issue: "Issue", contents: "In this issue", scene: "Around the scene", read: "Read it online", by: "By {name}", free: "Free", back: "The Signal by DanzStak · danzstak.com/signal" },
    it: { button: "Scarica questo numero (PDF)", backButton: "Scarica il numero {n} (PDF)", making: "Preparo la zine…", failed: "La zine non è pronta adesso. Riprova tra un minuto.", hint: "Nella finestra di stampa scegli Salva come PDF.", issue: "Numero", contents: "In questo numero", scene: "Dalla scena", read: "Leggi online", by: "Di {name}", free: "Gratis", back: "The Signal di DanzStak · danzstak.com/signal" },
    fr: { button: "Télécharger ce numéro (PDF)", backButton: "Télécharger le numéro {n} (PDF)", making: "Je prépare le zine…", failed: "Le zine n'est pas prêt pour le moment. Réessaie dans une minute.", hint: "Dans la fenêtre d'impression, choisis Enregistrer au format PDF.", issue: "Numéro", contents: "Dans ce numéro", scene: "Autour de la scène", read: "Lire en ligne", by: "Par {name}", free: "Gratuit", back: "The Signal par DanzStak · danzstak.com/signal" },
    es: { button: "Descargar este número (PDF)", backButton: "Descargar el número {n} (PDF)", making: "Preparando el zine…", failed: "El zine no está listo ahora. Inténtalo en un minuto.", hint: "En la ventana de impresión, elige Guardar como PDF.", issue: "Número", contents: "En este número", scene: "En la escena", read: "Léelo en línea", by: "Por {name}", free: "Gratis", back: "The Signal de DanzStak · danzstak.com/signal" },
    de: { button: "Diese Ausgabe herunterladen (PDF)", backButton: "Ausgabe {n} herunterladen (PDF)", making: "Das Zine wird gemacht…", failed: "Das Zine ist gerade nicht fertig geworden. Versuch es in einer Minute noch einmal.", hint: "Wähle im Druckfenster Als PDF speichern.", issue: "Ausgabe", contents: "In dieser Ausgabe", scene: "Aus der Szene", read: "Online lesen", by: "Von {name}", free: "Kostenlos", back: "The Signal von DanzStak · danzstak.com/signal" },
    pt: { button: "Baixar esta edição (PDF)", backButton: "Baixar a edição {n} (PDF)", making: "A preparar o zine…", failed: "O zine não ficou pronto agora. Tente de novo daqui a um minuto.", hint: "Na janela de impressão, escolha Salvar como PDF.", issue: "Edição", contents: "Nesta edição", scene: "Pela cena", read: "Leia online", by: "Por {name}", free: "Grátis", back: "The Signal da DanzStak · danzstak.com/signal" }
  };
  let language = "en";
  try { const saved = localStorage.getItem("danzstak_language"); if (WORDS[saved]) language = saved; } catch { /* private mode */ }
  if (language === "en") for (const tag of navigator.languages || [navigator.language || ""]) { const base = String(tag).slice(0, 2).toLowerCase(); if (WORDS[base]) { language = base; break; } if (base === "en") break; }
  const say = (key, values = {}) => String((WORDS[language] || WORDS.en)[key] || WORDS.en[key]).replace(/\{(\w+)\}/g, (_, name) => values[name] ?? "");
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const two = n => String(n).padStart(2, "0");
  const monthName = month => { try { const [y, m] = String(month).split("-").map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(language, { month: "long", year: "numeric", timeZone: "UTC" }); } catch { return String(month || ""); } };
  const https = value => (/^https:\/\//.test(String(value || "")) ? String(value) : "");
  const get = async path => {
    const response = await fetch(`${API}${path}`, { credentials: "omit", cache: "no-cache" });
    if (!response.ok) throw new Error(String(response.status));
    return response.json();
  };
  const wanted = (() => { const n = Number(new URLSearchParams(location.search).get("pdf")); return Number.isInteger(n) && n >= 1 && n <= 999 ? n : 0; })();

  function picture(src, className) {
    const img = el("img", className); img.src = src; img.alt = ""; img.decoding = "async"; img.referrerPolicy = "no-referrer";
    img.addEventListener("error", () => img.remove());
    return img;
  }
  function author(story) {
    if (story.byline === "signal") return "The Signal";
    if (story.byline === "danzstak") return "DanzStak";
    return story.act || "";
  }
  function paragraphs(text) { return String(text || "").split(/\n{2,}/).map(part => part.trim()).filter(Boolean); }

  // Every picture loaded (or given up on) before the print sheet opens, so the PDF never has holes.
  function settled(root, ms = 8000) {
    const images = [...root.querySelectorAll("img")];
    const one = img => (img.complete ? Promise.resolve() : new Promise(done => { img.addEventListener("load", done, { once: true }); img.addEventListener("error", done, { once: true }); }));
    return Promise.race([Promise.all(images.map(one)), new Promise(done => setTimeout(done, ms))]);
  }

  async function build(number) {
    const data = await get(`/signal/issue/${number || "current"}?lang=${language}`);
    if (!data?.issue || !Number(data.issue.number)) throw new Error("no issue");
    const listed = (Array.isArray(data.stories) ? data.stories : []).slice(0, 40);
    // Each story in full, in the reader's language; one that won't load keeps its short text.
    const full = await Promise.all(listed.map(story => get(`/signal/story/${encodeURIComponent(story.id)}?lang=${language}`).then(answer => ({ ...story, ...(answer.story || {}) })).catch(() => story)));
    const coverId = data.cover?.id || full[0]?.id || "";
    const cover = full.find(story => story.id === coverId) || full[0] || null;
    const ordered = cover ? [cover, ...full.filter(story => story !== cover)] : full;
    const n = data.issue.number, month = monthName(data.issue.month);

    const zine = el("div", "sg-zine"); zine.id = "sgZine"; zine.setAttribute("aria-hidden", "true");
    // Cover.
    const front = el("section", "sg-zine__cover");
    front.append(picture("/assets/signal/the-signal-masthead-still.png", "sg-zine__mast"));
    front.append(el("p", "sg-zine__line", `${say("issue")} ${two(n)} · ${month} · ${say("free")}`));
    if (cover) {
      if (https(cover.picture)) front.append(picture(cover.picture, "sg-zine__coverpic"));
      front.append(el("h1", "sg-zine__coverh", cover.headline || ""));
      if (cover.deck) front.append(el("p", "sg-zine__deck", cover.deck));
    }
    zine.append(front);
    // Contents.
    if (ordered.length) {
      const contents = el("section", "sg-zine__contents");
      contents.append(el("h2", "sg-zine__h2", say("contents")));
      const list = el("ol", "sg-zine__toc");
      for (const story of ordered) {
        const row = el("li"); row.append(el("b", "", story.headline || ""));
        const name = author(story); if (name) row.append(el("span", "", ` · ${name}`));
        list.append(row);
      }
      contents.append(list); zine.append(contents);
    }
    // Every story.
    for (const story of ordered) {
      const page = el("article", "sg-zine__story"); page.lang = story.language || language;
      page.append(el("h2", "sg-zine__h", story.headline || ""));
      const name = author(story); if (name) page.append(el("p", "sg-zine__by", say("by", { name })));
      if (https(story.picture)) page.append(picture(story.picture, "sg-zine__pic"));
      const body = paragraphs(story.body);
      if (body.length) for (const part of body) page.append(el("p", "sg-zine__p", part));
      else if (story.deck || story.summary) page.append(el("p", "sg-zine__p", story.deck || story.summary));
      if (https(story.url)) page.append(el("p", "sg-zine__url", `${say("read")}: ${story.url.replace(/^https:\/\//, "")}`));
      zine.append(page);
    }
    // Around the scene: the outlets' headlines and where to read them.
    const scene = (Array.isArray(data.scene) ? data.scene : []).filter(row => row?.headline).slice(0, 12);
    if (scene.length) {
      const block = el("section", "sg-zine__scene");
      block.append(el("h2", "sg-zine__h2", say("scene")));
      const list = el("ul", "sg-zine__toc");
      for (const row of scene) { const item = el("li"); item.append(el("b", "", row.headline), el("span", "", row.outlet ? ` · ${row.outlet}` : "")); list.append(item); }
      block.append(list); zine.append(block);
    }
    zine.append(el("p", "sg-zine__backpage", say("back")));
    return { zine, title: `The Signal - ${say("issue")} ${two(n)} - ${month}` };
  }

  async function download(button, note, number) {
    if (button.disabled) return;
    button.disabled = true; note.textContent = say("making");
    const before = document.title;
    try {
      const { zine, title } = await build(number);
      document.getElementById("sgZine")?.remove();
      document.body.append(zine);
      await settled(zine);
      note.textContent = say("hint");
      document.title = title; // the saved PDF takes the page's title as its name
      document.body.classList.add("sg-zine-on");
      const done = () => { document.body.classList.remove("sg-zine-on"); document.title = before; window.removeEventListener("afterprint", done); };
      window.addEventListener("afterprint", done);
      window.print();
      setTimeout(done, 60000);
    } catch {
      note.textContent = say("failed");
    } finally { button.disabled = false; }
  }

  function start() {
    const row = document.getElementById("sgPdfRow"), button = document.getElementById("sgPdf"), note = document.getElementById("sgPdfNote");
    if (!row || !button || !note) return;
    button.textContent = wanted ? say("backButton", { n: wanted }) : say("button");
    row.hidden = false;
    // The button lives under Contact at the foot of the page (owner 17 Dec); a back issue's ?pdf= link scrolls down to it.
    if (wanted) requestAnimationFrame(() => row.scrollIntoView({ block: "center" }));
    button.addEventListener("click", () => download(button, note, wanted));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.danzstakSignalPdf = { build };
})();
