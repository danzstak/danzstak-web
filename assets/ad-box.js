"use strict";
// Ad spaces (spec 59; owner 9 Dec 2026: "build a place for adverising in the zine and the stores", "never on the mix
// or profiles will adds be", "i dont want it like fb ads"). One box for every space in The Signal and the Bazaar:
//   <aside class="ad-box" data-ad-place="bazaar-banner" data-ad-section="vinyl"></aside>
// The box has a fixed size in its CSS, so it never pushes the page: a DanzStak house ad is drawn at once and an
// advertiser's ad (GET /ads) takes its place in the same box. No cookie, no tracking, nothing about the reader is sent:
// a box that was half on screen adds one to its ad's "shown" count (POST /ads/seen, batched, credentials omitted);
// a tap goes through /ads/go/<id> to the ad's own link.
(() => {
  const API = "https://api.danzstak.com";
  const WORDS = {
    it: { "Advertisement": "Pubblicità", "Sponsored": "Sponsorizzato",
      "Your band here.": "Il tuo gruppo qui.", "Advertise in The Signal: one spot per section, seen by the scene, never tracked.": "Fai pubblicità su The Signal: uno spazio per sezione, visto dalla scena, mai tracciato.", "Advertise with us": "Fai pubblicità",
      "Record shops, labels, gear.": "Negozi di dischi, etichette, strumenti.", "Put your shop in front of the people who still buy wax. Ads in The Signal and the Bazaar only.": "Metti il tuo negozio davanti a chi compra ancora vinili. Pubblicità solo su The Signal e nel Bazaar.", "See ad sizes": "Vedi i formati",
      "The Signal distribution": "La distribuzione di The Signal", "Opening soon: send your news to the outlets that joined The Signal, matched to your genre and region.": "In arrivo: manda le tue notizie alle testate che hanno aderito a The Signal, per genere e regione.", "Find out more": "Scopri di più",
      "Dig the Bazaar.": "Scava nel Bazaar.", "Vinyl, tapes and tees straight from the people who make them. Fixed prices, no bidding.": "Vinili, cassette e magliette direttamente da chi li fa. Prezzi fissi, niente aste.", "Open the Bazaar": "Apri il Bazaar",
      "Your shop here.": "Il tuo negozio qui.", "Advertise in the Bazaar: a flat price a month, the same for every reader, never tracked.": "Fai pubblicità nel Bazaar: un prezzo fisso al mese, uguale per tutti, mai tracciato.",
      "Read The Signal.": "Leggi The Signal.", "Music news told by the people making it. No algorithm picks winners.": "Notizie musicali raccontate da chi fa la musica. Nessun algoritmo sceglie i vincitori.", "Read it": "Leggilo",
      "Sell in the Bazaar.": "Vendi nel Bazaar.", "Open your shop free. Buyers see one all-in price; you keep your full price.": "Apri il tuo negozio gratis. Chi compra vede un solo prezzo finale; tu tieni il tuo prezzo pieno.", "Open my shop": "Apri il mio negozio" },
    fr: { "Advertisement": "Publicité", "Sponsored": "Sponsorisé",
      "Your band here.": "Ton groupe ici.", "Advertise in The Signal: one spot per section, seen by the scene, never tracked.": "Fais de la pub dans The Signal : un espace par rubrique, vu par la scène, jamais pisté.", "Advertise with us": "Faire de la pub",
      "Record shops, labels, gear.": "Disquaires, labels, matos.", "Put your shop in front of the people who still buy wax. Ads in The Signal and the Bazaar only.": "Mets ta boutique devant ceux qui achètent encore du vinyle. Pubs uniquement dans The Signal et le Bazaar.", "See ad sizes": "Voir les formats",
      "The Signal distribution": "La diffusion The Signal", "Opening soon: send your news to the outlets that joined The Signal, matched to your genre and region.": "Bientôt : envoie tes news aux médias qui ont rejoint The Signal, selon ton genre et ta région.", "Find out more": "En savoir plus",
      "Dig the Bazaar.": "Fouille le Bazaar.", "Vinyl, tapes and tees straight from the people who make them. Fixed prices, no bidding.": "Vinyles, cassettes et t-shirts vendus par ceux qui les font. Prix fixes, pas d'enchères.", "Open the Bazaar": "Ouvrir le Bazaar",
      "Your shop here.": "Ta boutique ici.", "Advertise in the Bazaar: a flat price a month, the same for every reader, never tracked.": "Fais de la pub dans le Bazaar : un prix fixe par mois, le même pour tous, jamais pisté.",
      "Read The Signal.": "Lis The Signal.", "Music news told by the people making it. No algorithm picks winners.": "L'actu musicale racontée par ceux qui font la musique. Aucun algorithme ne choisit les gagnants.", "Read it": "Le lire",
      "Sell in the Bazaar.": "Vends dans le Bazaar.", "Open your shop free. Buyers see one all-in price; you keep your full price.": "Ouvre ta boutique gratuitement. L'acheteur voit un seul prix tout compris ; tu gardes ton prix entier.", "Open my shop": "Ouvrir ma boutique" },
    es: { "Advertisement": "Publicidad", "Sponsored": "Patrocinado",
      "Your band here.": "Tu banda aquí.", "Advertise in The Signal: one spot per section, seen by the scene, never tracked.": "Anúnciate en The Signal: un espacio por sección, visto por la escena, nunca rastreado.", "Advertise with us": "Anúnciate",
      "Record shops, labels, gear.": "Tiendas de discos, sellos, equipo.", "Put your shop in front of the people who still buy wax. Ads in The Signal and the Bazaar only.": "Pon tu tienda frente a quienes aún compran vinilo. Anuncios solo en The Signal y el Bazaar.", "See ad sizes": "Ver formatos",
      "The Signal distribution": "La distribución de The Signal", "Opening soon: send your news to the outlets that joined The Signal, matched to your genre and region.": "Muy pronto: envía tus noticias a los medios que se unieron a The Signal, según tu género y región.", "Find out more": "Saber más",
      "Dig the Bazaar.": "Rebusca en el Bazaar.", "Vinyl, tapes and tees straight from the people who make them. Fixed prices, no bidding.": "Vinilos, casetes y camisetas directos de quienes los hacen. Precios fijos, sin pujas.", "Open the Bazaar": "Abrir el Bazaar",
      "Your shop here.": "Tu tienda aquí.", "Advertise in the Bazaar: a flat price a month, the same for every reader, never tracked.": "Anúnciate en el Bazaar: un precio fijo al mes, igual para todos, nunca rastreado.",
      "Read The Signal.": "Lee The Signal.", "Music news told by the people making it. No algorithm picks winners.": "Noticias musicales contadas por quienes hacen la música. Ningún algoritmo elige ganadores.", "Read it": "Leerlo",
      "Sell in the Bazaar.": "Vende en el Bazaar.", "Open your shop free. Buyers see one all-in price; you keep your full price.": "Abre tu tienda gratis. Quien compra ve un solo precio final; tú te quedas tu precio completo.", "Open my shop": "Abrir mi tienda" },
    de: { "Advertisement": "Anzeige", "Sponsored": "Gesponsert",
      "Your band here.": "Deine Band hier.", "Advertise in The Signal: one spot per section, seen by the scene, never tracked.": "Wirb in The Signal: ein Platz pro Rubrik, von der Szene gesehen, nie getrackt.", "Advertise with us": "Hier werben",
      "Record shops, labels, gear.": "Plattenläden, Labels, Equipment.", "Put your shop in front of the people who still buy wax. Ads in The Signal and the Bazaar only.": "Zeig deinen Laden den Leuten, die noch Vinyl kaufen. Anzeigen nur in The Signal und im Bazaar.", "See ad sizes": "Anzeigenformate",
      "The Signal distribution": "Die Signal-Verteilung", "Opening soon: send your news to the outlets that joined The Signal, matched to your genre and region.": "Bald: Schick deine News an die Medien, die The Signal beigetreten sind, passend zu Genre und Region.", "Find out more": "Mehr erfahren",
      "Dig the Bazaar.": "Stöbere im Bazaar.", "Vinyl, tapes and tees straight from the people who make them. Fixed prices, no bidding.": "Vinyl, Tapes und Shirts direkt von denen, die sie machen. Festpreise, keine Auktionen.", "Open the Bazaar": "Zum Bazaar",
      "Your shop here.": "Dein Laden hier.", "Advertise in the Bazaar: a flat price a month, the same for every reader, never tracked.": "Wirb im Bazaar: ein fester Preis pro Monat, gleich für alle, nie getrackt.",
      "Read The Signal.": "Lies The Signal.", "Music news told by the people making it. No algorithm picks winners.": "Musiknews, erzählt von denen, die die Musik machen. Kein Algorithmus kürt Gewinner.", "Read it": "Lesen",
      "Sell in the Bazaar.": "Verkauf im Bazaar.", "Open your shop free. Buyers see one all-in price; you keep your full price.": "Eröffne deinen Shop kostenlos. Käufer sehen einen Endpreis; du behältst deinen vollen Preis.", "Open my shop": "Meinen Shop öffnen" }
  };
  // DanzStak's own house ads (Claude's words, spec 59): they fill every space no advertiser has today. Each carries the
  // logo of the product it names (owner 19 Dec 2026: "Always have the logo when mentioning products"): The Signal's mast
  // for The Signal, the stall for the Bazaar (owner 19 Dec: "Make a logo for the bazaar", picked "The tent looking").
  const LOGOS = { signal: { src: "/assets/signal/the-signal-mark.png", alt: "The Signal" }, bazaar: { src: "/assets/bazaar/the-bazaar-mark.svg", alt: "The Bazaar" } };
  const HOUSE = {
    signal: [
      { logo: "signal", headline: "Your band here.", line: "Advertise in The Signal: one spot per section, seen by the scene, never tracked.", button: "Advertise with us", href: "advertise.html" },
      { logo: "signal", headline: "Record shops, labels, gear.", line: "Put your shop in front of the people who still buy wax. Ads in The Signal and the Bazaar only.", button: "See ad sizes", href: "advertise.html#sizes" },
      { logo: "signal", headline: "The Signal distribution", line: "Opening soon: send your news to the outlets that joined The Signal, matched to your genre and region.", button: "Find out more", href: "signal.html" },
      { logo: "bazaar", headline: "Dig the Bazaar.", line: "Vinyl, tapes and tees straight from the people who make them. Fixed prices, no bidding.", button: "Open the Bazaar", href: "bazaar.html" }
    ],
    bazaar: [
      { logo: "bazaar", headline: "Your shop here.", line: "Advertise in the Bazaar: a flat price a month, the same for every reader, never tracked.", button: "Advertise with us", href: "advertise.html" },
      { logo: "signal", headline: "Read The Signal.", line: "Music news told by the people making it. No algorithm picks winners.", button: "Read it", href: "signal.html" },
      { logo: "bazaar", headline: "Sell in the Bazaar.", line: "Open your shop free. Buyers see one all-in price; you keep your full price.", button: "Open my shop", href: "store.html?manage=1" }
    ]
  };
  const GO = /^https:\/\/api\.danzstak\.com\/ads\/go\/ad-[a-f0-9]{12}$/;
  const PLACES = ["signal-front", "signal-article", "signal-email", "bazaar-banner", "bazaar-tile"];
  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch { /* private mode */ }
    for (const tag of [saved, ...(navigator.languages || [navigator.language || ""])]) {
      const base = String(tag || "").toLowerCase().slice(0, 2);
      if (base === "en") return "en";
      if (WORDS[base]) return base;
    }
    return "en";
  }
  const lang = language();
  const t = text => WORDS[lang]?.[text] || text;
  const node = (tag, className, text) => { const value = document.createElement(tag); if (className) value.className = className; if (text !== undefined) value.textContent = text; return value; };
  const dayIndex = Math.floor(Date.now() / 86400000);

  // One request per place and section on a page.
  const asked = new Map();
  function adsFor(place, section) {
    const key = `${place}|${section}`;
    if (!asked.has(key)) {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 6000);
      asked.set(key, fetch(`${API}/ads?place=${encodeURIComponent(place)}${section ? `&section=${encodeURIComponent(section)}` : ""}`, { credentials: "omit", signal: controller.signal })
        .then(response => response.ok ? response.json() : { ads: [] }).then(data => Array.isArray(data.ads) ? data.ads : []).catch(() => []).finally(() => clearTimeout(timer)));
    }
    return asked.get(key);
  }

  // Shown counts: once per ad per page view, when at least half the box is on screen; sent in one batch.
  const seen = new Set(), queue = new Set();
  let flushTimer = 0;
  function flush() {
    clearTimeout(flushTimer);
    if (!queue.size) return;
    const shown = [...queue]; queue.clear();
    fetch(`${API}/ads/seen`, { method: "POST", credentials: "omit", keepalive: true, headers: { "content-type": "text/plain" }, body: JSON.stringify({ shown }) }).catch(() => {});
  }
  const watcher = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      const id = entry.target.dataset.adId;
      if (!entry.isIntersecting || !id || seen.has(id)) continue;
      seen.add(id); queue.add(id);
      clearTimeout(flushTimer); flushTimer = setTimeout(flush, 2000);
    }
  }, { threshold: 0.5 }) : null;
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  addEventListener("pagehide", flush);

  function draw(box, ad) {
    const tile = box.dataset.adPlace === "bazaar-tile", house = !ad.id;
    box.replaceChildren();
    box.dataset.adId = ad.id || "";
    box.dataset.house = String(house || Boolean(ad.house));
    box.setAttribute("aria-label", t(tile ? "Sponsored" : "Advertisement"));
    const words = house ? { headline: t(ad.headline), line: t(ad.line), button: t(ad.button) } : ad;
    const link = (className, text) => {
      const anchor = node("a", className, text);
      anchor.href = ad.href;
      // An advertiser's link leaves DanzStak in a new tab; a house ad stays on DanzStak.
      if (!house) { anchor.target = "_blank"; anchor.rel = "noopener sponsored"; anchor.referrerPolicy = "no-referrer"; }
      return anchor;
    };
    const picture = () => {
      const logo = house && LOGOS[ad.logo];
      if (logo) {
        // The product's logo, whole (never cropped), on its own colour; its name is the picture's alt.
        const image = document.createElement("img"); image.src = logo.src; image.alt = logo.alt; image.decoding = "async"; image.width = 84; image.height = 84;
        image.className = `ad-box__logo ad-box__logo--${ad.logo}`;
        return image;
      }
      if (!ad.imageUrl) return null;
      const image = document.createElement("img"); image.src = ad.imageUrl; image.alt = ""; image.decoding = "async"; image.referrerPolicy = "no-referrer";
      return image;
    };
    if (tile) {
      // The same shape as an item tile (picture square, title, one line where the price goes, one small line), so the
      // grid never jumps; the whole tile is the one link. No shop name and no fee line: never mistaken for an item.
      const whole = link("ad-tile__link");
      const frame = node("span", "ad-tile__frame bazaar-image-frame");
      const image = picture();
      if (image) { frame.append(image); if (image.classList.contains("ad-box__logo")) frame.classList.add("ad-box__pic--logo", `ad-box__pic--${ad.logo}`); } else frame.append(node("span", "ad-tile__poster", words.headline));
      const copy = node("span", "ad-tile__copy bazaar-card-copy");
      copy.append(node("strong", "ad-tile__head bazaar-title", words.headline), node("span", "ad-box__label ad-tile__label bazaar-price", t("Sponsored")), node("span", "ad-tile__line bazaar-seller", words.button));
      whole.setAttribute("aria-label", `${t("Sponsored")}: ${words.headline}. ${words.button}`);
      whole.append(frame, copy);
      box.append(whole);
    } else {
      box.append(node("span", "ad-box__label", t("Advertisement")));
      const image = picture();
      if (image) { const frame = link(`ad-box__pic${image.classList.contains("ad-box__logo") ? ` ad-box__pic--logo ad-box__pic--${ad.logo}` : ""}`); frame.tabIndex = -1; frame.setAttribute("aria-hidden", "true"); frame.append(image); box.append(frame); }
      box.classList.toggle("ad-box--pic", Boolean(image));
      const copy = node("div", "ad-box__words");
      copy.append(node("b", "ad-box__head", words.headline));
      if (words.line) copy.append(node("p", "ad-box__line", words.line));
      box.append(copy, link("ad-box__go", words.button));
    }
    if (ad.id && watcher) watcher.observe(box);
  }

  // Fill one box: the house ad now, the day's advertiser ad (if any) in the same box when it arrives.
  async function fill(box) {
    const place = box.dataset.adPlace, section = box.dataset.adSection || "", slot = Number(box.dataset.adSlot) || 0;
    if (!PLACES.includes(place)) return;
    const family = place.startsWith("bazaar") ? "bazaar" : "signal", list = HOUSE[family];
    box.classList.add("ad-box", place === "bazaar-tile" ? "ad-tile" : "ad-band", `ad-box--${family}`);
    const token = String(Math.random()); box.dataset.adToken = token;
    draw(box, list[(dayIndex + slot + (place === "signal-article" ? 1 : 0)) % list.length]);
    const ads = await adsFor(place, section);
    if (box.dataset.adToken !== token || !box.isConnected) return;
    const ad = ads[slot];
    // Only the API's own tap link and an https picture: an answer can never point a box anywhere else.
    if (ad && GO.test(String(ad.href || "")) && ad.headline && (!ad.imageUrl || /^https:\/\//.test(ad.imageUrl))) draw(box, ad);
  }

  window.danzstakAds = { fill, language: lang, t };
  const start = () => document.querySelectorAll("[data-ad-place]").forEach(box => { if (!box.dataset.adManual) fill(box); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
