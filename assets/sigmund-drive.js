"use strict";
// "You drive" (owner 23 Dec 2026: "users should be able to type you drive and sigmund biulds the product. profile, epk, shop,
// newsletter any product that uses ai"). Typed in Ask Sigmund it isn't a question: nothing is sent and none of the day's
// questions is used. With a product named ("you drive my epk") or already on the page, he starts it; else he asks which.
// The product opens on its own page and does the rest (assets/sigmund-builds.js); its price and limits are unchanged.
(() => {
  const PRODUCTS = {
    profile: { url: "/profile.html?sigmund=drive", page: /^\/profile(\.html)?\/?$/, said: /\b(profile|bio|profilo|profil|perfil)\b/ },
    epk: { url: "/epk.html?sigmund=drive", page: /^\/epk(\.html)?\/?$/, said: /\b(epk|press ?kit)\b/ },
    shop: { url: "/store.html?manage=1&sigmund=drive", page: /^\/store(\.html)?\/?$/, said: /\b(shop|store|listing|item|negozio|boutique|tienda)\b/ },
    newsletter: { url: "/newsletters.html?sigmund=drive", page: /^\/newsletters(\.html)?\/?$/, said: /\b(newsletters?)\b/ }
  };
  // The whole message has to be the ask: "you drive", then at most what to build. "How far can you drive in a day?" is a question.
  const LEAD = "(?:(?:ok|okay|hey|please|sigmund|dai|allez|vale|venga) )*";
  const PHRASE = "(?:you drive|you can drive|you take the wheel|take the wheel|guida tu|guidi tu|tu conduis|conduis|prends le volant|a toi de conduire|conduce tu|tu conduces|maneja tu|toma el volante)";
  const REST = "(?: (?:sigmund|please|per favore|s il te plait|por favor|for me|and|then|e|et|y|build|make|write|do|on|with|construis|fais|ecris|costruisci|fai|scrivi|crea|haz|escribe|me|my|the|a|an|this|new|il|lo|la|le|el|mio|mia|mon|ma|mi|un|una|une|nuevo|nueva|nuovo|nuova|nouveau|nouvelle|page|profile|bio|profilo|profil|perfil|epk|press|kit|presskit|shop|store|listing|item|negozio|boutique|tienda|newsletters?))*";
  const ASK = new RegExp(`^${LEAD}${PHRASE}${REST}$`);
  // "Clean up my profile" (owner 23 Dec): the whole message is the ask here too.
  const CLEAN = new RegExp(`^${LEAD}(?:can you |could you |puoi |peux tu |puedes )?(?:(?:clean ?up|tidy(?: up)?|clean) (?:my |the )?(?:profile|posts|page)(?: up)?|(?:pulisci|sistema|riordina|pulire|sistemare) (?:il )?(?:mio |miei |i miei )?(?:profilo|post)|(?:nettoie|range|nettoyer|ranger) (?:mon |mes )?(?:profil|posts|page)|(?:limpia|ordena|limpiar|ordenar) (?:mi |mis )?(?:perfil|publicaciones|pagina))(?: sigmund| please| per favore| s il te plait| por favor)?$`);
  const plain = value => String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9?]+/g, " ").trim();
  const named = text => Object.keys(PRODUCTS).find(name => PRODUCTS[name].said.test(text)) || "";
  // null: a question for Ask Sigmund. { product }: what to build, "" when he has to ask.
  function read(message, { waiting = false } = {}) {
    const text = plain(message);
    if (!text || text.length > 90 || text.includes("?")) return null;
    if (CLEAN.test(text)) return { product: "cleanup" };
    if (ASK.test(text)) return { product: named(text) || Object.keys(PRODUCTS).find(name => PRODUCTS[name].page.test(location.pathname)) || "" };
    // His "What should I build?" is answered with the name alone.
    return waiting && text.split(" ").length <= 3 && named(text) ? { product: named(text) } : null;
  }
  // from "facebook": his sort of the member's download starts on that product's own page (sigmund-sort.js).
  function go(product, from = "") {
    if (product === "cleanup") { if (!/[?&](id|member|user|u)=/.test(location.search) && PRODUCTS.profile.page.test(location.pathname) && window.danzstakSigmundCleaner) void window.danzstakSigmundCleaner.open(); else location.assign("/profile.html?sigmund=cleanup"); return; }
    if (product === "sort" || (from === "facebook" && ["profile", "epk", "shop"].includes(product))) {
      const page = PRODUCTS[product] || PRODUCTS.profile;
      if (page.page.test(location.pathname) && !/[?&](id|member|user|u)=/.test(location.search) && window.danzstakSigmundSorter) { void window.danzstakSigmundSorter.ready().then(on => on ? window.danzstakSigmundSorter.open() : location.assign(page.url)); return; }
      location.assign(page.url.replace("sigmund=drive", "sigmund=sort")); return;
    }
    const target = PRODUCTS[product]; if (!target) return;
    if (!window.danzstakSigmundBuilds?.drive(product)) location.assign(target.url);
  }
  window.danzstakSigmundDrive = { read, go, products: Object.keys(PRODUCTS) };
})();
