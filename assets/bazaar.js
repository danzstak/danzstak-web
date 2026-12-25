"use strict";
(() => {
  const API = "https://api.danzstak.com";
  const list = document.getElementById("bazaarProducts");
  const status = document.getElementById("bazaarStatus");
  const search = document.getElementById("bazaarQuery");
  let catalog = [], nextOffset = null, total = 0, searchTimer = 0;
  // Owner 2026-11-19: items from every shop mixed up, never the same shop twice in a row (F15f). One seed per visit keeps
  // the server's scrambled pages consistent while "Show more" loads the next page; a new visit gets a new mix.
  const seed = Math.random().toString(36).slice(2, 12);
  const scramble = items => window.danzstakScrambleBySeller(items, seed); // assets/scramble-by-seller.js, shared with the server
  const more = document.createElement("button");
  more.type = "button"; more.className = "bazaar-more"; more.textContent = "Show more"; more.hidden = true;
  list.after(more);

  const money = cents => new Intl.NumberFormat(undefined, { style:"currency", currency:"USD" }).format(Number(cents || 0) / 100);
  const node = (tag, text = "", className = "") => { const value = document.createElement(tag); value.textContent = text; if (className) value.className = className; return value; };
  async function request(offset = 0) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(`${API}/marketplace/bazaar?offset=${offset}&seed=${seed}&q=${encodeURIComponent(search.value.trim())}`, { credentials:"include", cache:"no-store", signal:controller.signal });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "The Bazaar could not be loaded.");
      nextOffset = Number.isInteger(data.nextOffset) ? data.nextOffset : null;
      total = Number(data.total) || 0;
      return Array.isArray(data.products) ? data.products : [];
    } catch (error) {
      if (error.name === "AbortError") throw new Error("The Bazaar took too long to respond. Try again.");
      if (error instanceof TypeError || error.message === "Failed to fetch") throw new Error("The Bazaar is temporarily unavailable. Try again shortly.");
      throw error;
    } finally { clearTimeout(timer); }
  }
  // Until the Bazaar has 24 real items (and only when not searching), labelled examples fill the grid, mixed in with the
  // real items (F15f: appending them after the real items put one shop's items all together at the top).
  let exampleMix = null;
  const scrambledExamples = () => exampleMix || (exampleMix = scramble(Array.isArray(window.danzstakBazaarExamples) ? window.danzstakBazaarExamples : []));
  const examplesFor = (term, realCount) => {
    const limit = Number(window.danzstakBazaarExampleLimit) || 24;
    // A shop that has real items (e.g. Eroticon once it's live) never also appears as an example.
    const realShops = new Set(catalog.map(product => String(product.shopName || "").trim().toLowerCase()).filter(Boolean));
    return term || realCount >= limit ? [] : scrambledExamples().filter(item => !realShops.has(item.shopName.toLowerCase())).slice(0, Math.max(0, limit - realCount));
  };
  function productCard(product) {
    const card = document.createElement("a"); card.className = "bazaar-card"; card.href = `product.html?id=${encodeURIComponent(product.id)}`;
    const frame = node("span", "", "bazaar-image-frame");
    if (product.imageUrl) { const image = document.createElement("img"); image.src = product.imageUrl; image.alt = ""; image.loading = "lazy"; image.decoding = "async"; image.referrerPolicy = "no-referrer"; frame.append(image); }
    else frame.append(node("span", "No image", "image-fallback"));
    const copy = node("span", "", "bazaar-card-copy");
    copy.append(node("strong", product.title, "bazaar-title"), node("span", product.shopName, "bazaar-seller"), node("span", window.DanzStakFees ? window.DanzStakFees.money(window.DanzStakFees.withFees(product.priceCents).totalCents) : money(product.priceCents), "bazaar-price"), node("span", window.DanzStakFees ? `incl. ${window.DanzStakFees.money(window.DanzStakFees.buyerFees(product.priceCents))} fees` : "plus DanzStak fee", "bazaar-fee"), node("span", product.shippingCents ? `+${money(product.shippingCents)} shipping` : "Free shipping", "bazaar-shipping"));
    card.append(frame, copy);
    return card;
  }
  function exampleCard(product) {
    // Not a link and no buy action: examples never reach a product page or checkout.
    const card = document.createElement("article"); card.className = "bazaar-card bazaar-example"; card.dataset.example = "true";
    card.setAttribute("aria-label", `Example: ${product.title}. Not for sale.`);
    const frame = node("span", "", "bazaar-image-frame");
    const image = document.createElement("img"); image.src = product.imageUrl; image.alt = ""; image.decoding = "async"; frame.append(image, node("span", "Example", "bazaar-example-tag")); // eager: a short, fixed set (keeps every visible card fully loaded)
    const copy = node("span", "", "bazaar-card-copy");
    copy.append(node("strong", product.title, "bazaar-title"), node("span", product.shopName, "bazaar-seller"), node("span", money(product.priceCents), "bazaar-price bazaar-example-price"), node("span", "Example · not for sale", "bazaar-shipping bazaar-example-line"));
    card.append(frame, copy);
    return card;
  }
  // Ads sit only in the Bazaar and The Signal; a crate narrows them to that crate (assets/ad-box.js).
  const crateNow = () => document.querySelector('.bazaar-crates [aria-pressed="true"]')?.dataset.crate || "";
  function sponsoredTile(slot) {
    const tile = document.createElement("article");
    tile.dataset.adPlace = "bazaar-tile"; tile.dataset.adSlot = String(slot); tile.dataset.adManual = "true";
    const crate = crateNow(); if (crate) tile.dataset.adSection = crate;
    window.danzstakAds?.fill(tile);
    return tile;
  }
  // One Sponsored tile after every 12 items (spec 59): the same size as an item tile, so the grid never jumps.
  function sponsoredTiles() {
    const cards = [...list.children];
    for (let index = 11; index < cards.length; index += 12) cards[index].after(sponsoredTile((index + 1) / 12 - 1));
  }
  function render() {
    const term = search.value.trim();
    const real = catalog, examples = examplesFor(term, total || real.length);
    const shown = real;
    // On the last page, real items and examples are one mix, dealt out so no shop sits next to itself.
    const mixed = nextOffset === null && examples.length ? scramble([...real, ...examples.map(example => ({ ...example, example: true }))]) : real;
    more.hidden = nextOffset === null;
    list.replaceChildren();
    if (examples.length) {
      // Payments are live (Help, 25 Dec 2026): real items can be bought, so only the tiles marked Example are not for sale.
      const note = node("p", shown.length ? "Items marked Example show what else the Bazaar will carry. Everything else here is for sale." : "The first shops are stocking up. These are examples and are not for sale.", "bazaar-example-note");
      list.before(note); document.querySelectorAll(".bazaar-example-note").forEach(old => { if (old !== note) old.remove(); });
    } else document.querySelectorAll(".bazaar-example-note").forEach(old => old.remove());
    if (!shown.length && examples.length) {
      for (const product of examples) list.append(exampleCard(product));
      sponsoredTiles();
      status.textContent = `${examples.length} example items. Nothing is for sale yet.`;
      return;
    }
    if (!shown.length) {
      list.append(node("p", term ? "No products match that search." : "The community is stocking its shops. Check back soon.", "bazaar-empty"));
      status.textContent = term ? "0 products found." : "No published products are available right now.";
      return;
    }
    for (const product of mixed) list.append(product.example ? exampleCard(product) : productCard(product));
    sponsoredTiles();
    status.textContent = `${total || shown.length} product${(total || shown.length) === 1 ? "" : "s"}. Fixed price, no bidding.`;
  }
  // Search runs on the server so shops with thousands of records are searchable; "Show more" loads the next page (no infinite scroll).
  const load = () => request(0).then(products => { catalog = search.value.trim() ? products : scramble(products); render(); }).catch(error => {
    list.replaceChildren(); more.hidden = true; status.textContent = error.message;
    // Pre-launch: the examples still show what the Bazaar looks like when the live list can't load.
    if (!search.value.trim() && examplesFor("", 0).length) { catalog = []; nextOffset = null; total = 0; render(); status.textContent = error.message; }
  });
  search.form.addEventListener("submit", event => { event.preventDefault(); load(); });
  search.addEventListener("input", () => { clearTimeout(searchTimer); searchTimer = setTimeout(load, 300); });
  more.addEventListener("click", () => { if (nextOffset === null) return; more.disabled = true; request(nextOffset).then(products => { catalog = catalog.concat(search.value.trim() ? products : scramble(products)); render(); }).catch(error => { status.textContent = error.message; }).finally(() => { more.disabled = false; }); });
  // Crates (owner 2026-12-01: "Danzstak bazaar has no soul it needs vibe"): one tap digs one crate, a second tap shows all.
  for (const crate of document.querySelectorAll(".bazaar-crates [data-crate]")) {
    crate.setAttribute("aria-pressed", "false");
    crate.addEventListener("click", () => {
      const on = crate.getAttribute("aria-pressed") !== "true";
      document.querySelectorAll(".bazaar-crates [data-crate]").forEach(other => other.setAttribute("aria-pressed", String(on && other === crate)));
      search.value = on ? crate.dataset.crate : ""; load();
      const banner = document.getElementById("bazaarAd");
      if (banner && window.danzstakAds) { if (on) banner.dataset.adSection = crate.dataset.crate; else delete banner.dataset.adSection; window.danzstakAds.fill(banner); }
    });
  }
  load();
})();
