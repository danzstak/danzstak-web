"use strict";
// Sigmund sorts a Facebook download (SIGMUND-BUILDS part 3, spec 66; owner 23 Dec 2026: "So if a user imports FB data Sigmund
// chooses what should go into danzstak profiles or epk or the shops"). Plain functions, no DOM and no network: they take what
// epk-facebook-core.js read on this device (private kinds are never opened) and say where each thing goes: profile, epk,
// shop (unpublished drafts), mix (Just me, original dates) or left (private life, other people's posts). The member can move
// or leave out any item before anything is filled. Tested in Node (test-sigmund-sort.cjs).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakSigmundSort = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  const PHOTOS_IN = 12; // the EPK takes these many of the posts' photos to start with; the member can add more
  const PLACES = Object.freeze(["profile", "epk", "shop", "mix", "left"]);
  // Where each kind of thing may go at all: a Marketplace item never becomes a biography, a gig never a shop item.
  const MAY = Object.freeze({
    name: ["profile"], bio: ["profile", "epk"], town: ["profile", "epk"], website: ["profile", "epk"],
    portrait: ["profile", "epk"], cover: ["profile", "epk"], photo: ["epk", "profile"], video: ["epk"],
    story: ["epk"], show: ["epk"], release: ["epk"], quote: ["epk"], detail: ["epk"], music: ["epk"], clip: ["epk"], social: ["epk"],
    item: ["shop"], post: ["mix"]
  });
  const may = item => [...(MAY[item.kind] || []), "left"];

  // Private life stays out: family, health, relationships, politics, religion, money, addresses, phone numbers (en, it, fr, es).
  const PRIVATE_LIFE = new RegExp([
    "my (?:mom|mum|mother|dad|father|wife|husband|son|daughter|kids?|children|baby|sister|brother|family|boyfriend|girlfriend|ex)", "mia (?:madre|moglie|figlia|sorella|famiglia)", "mio (?:padre|marito|figlio|fratello)", "ma (?:mère|femme|fille|sœur|famille)", "mon (?:père|mari|fils|frère)", "mi (?:madre|padre|esposa|marido|hij[oa]|herman[oa]|familia)",
    "funeral|passed away|rest in peace|rip\\b|condolences|funerale|condoglianze|enterrement|condoléances|funeral|pésame",
    "hospital|surgery|cancer|diagnos\\w+|doctor|therapy|depress\\w+|anxiety|pregnan\\w+|covid|ospedale|intervento chirurgico|incinta|hôpital|opération|enceinte|cirugía|embaraza\\w+|cáncer",
    "divorc\\w+|engaged|wedding|married|anniversary|in a relationship|breakup|matrimonio|fidanzat\\w+|mariage|fiancé\\w*|boda|casad[oa]s?",
    "trump|biden|election|vote|republican|democrat|abortion|immigra\\w+|elezioni|votare|élections?|voter|elecciones|votar",
    "church|jesus|god bless|pray\\w*|bible|mosque|synagogue|chiesa|preghiera|église|prière|iglesia|rezar|oraci[oó]n",
    "my rent|mortgage|salary|debt|paycheck|bankrupt\\w*|affitto|stipendio|mutuo|loyer|salaire|alquiler|sueldo|hipoteca"
  ].map(part => `\\b(?:${part})`).join("|"), "i");
  const PHONE = /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{2,4}\)[\s.-]?|\d{2,4}[\s.-])\d{3,4}[\s.-]?\d{3,4}\b/;
  const ADDRESS = /\b\d{1,5}\s+(?:[A-Z][\w'.-]*\s+){1,4}(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Lane|Ln|Drive|Dr|Court|Ct|Way)\b\.?|\b(?:via|viale|piazza|rue|calle|avenida)\s+[A-ZÀ-Ý][\wà-ÿ'.-]+(?:\s+[\wà-ÿ'.-]+){0,3},?\s+\d{1,4}\b/;
  const isPrivate = value => { const text = String(value || ""); return PRIVATE_LIFE.test(text) || PHONE.test(text) || ADDRESS.test(text); };
  // Someone else's: a share of their post, or a post Facebook says somebody else wrote on the member's page.
  const isOthers = post => Boolean(post.others);

  const clip = (value, max) => String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
  const words = value => clip(value, 90);

  // scanned: epk-facebook-core's scan(); kit and picks: the AI's answer from /epk/facebook when it ran (null: links, photos
  // and events only). Photos and videos carry their path in the download, never their bytes.
  function sort(scanned, { kit = null, picks = {} } = {}) {
    const items = []; let count = 0;
    const add = (kind, to, value, title, extra = {}) => { items.push({ id: `s${++count}`, kind, to: MAY[kind].includes(to) ? to : "left", title: words(title), value, ...extra }); };
    const { profile = {}, market = [], timeline = [] } = scanned;
    if (profile.name) add("name", "profile", profile.name, profile.name);
    const bio = clip(profile.bio, 160); if (bio) add("bio", isPrivate(bio) ? "left" : "profile", bio, bio);
    const town = profile.city || profile.hometown; if (town) add("town", "profile", town, town);
    if (scanned.website) add("website", "profile", scanned.website, scanned.website);
    const photos = scanned.photos || [];
    for (const role of ["profile", "cover"]) {
      photos.filter(photo => photo.role === role).forEach((photo, index) => add(role === "profile" ? "portrait" : "cover", index ? "epk" : "profile", photo.path, photo.title || photo.date, { path: photo.path, date: photo.date || "" }));
    }
    let taken = 0;
    for (const photo of photos.filter(photo => !photo.role)) add("photo", isPrivate(photo.title) || ++taken > PHOTOS_IN ? "left" : "epk", photo.path, photo.title || photo.date, { path: photo.path, date: photo.date || "" });
    // The AI's words for the EPK, one thing at a time, so each can be left out.
    if (kit) {
      for (const field of ["shortPitch", "shortBio", "bio"]) if (kit[field]) add("story", "epk", kit[field], kit[field], { field });
      if (kit.hometown && !town) add("town", "epk", kit.hometown, kit.hometown, { field: "hometown" });
      const lists = { notableShows: "show", upcomingShows: "show", releases: "release", pressQuotes: "quote" };
      for (const [field, value] of Object.entries(kit)) {
        if (!Array.isArray(value) || ["musicLinks", "videoLinks", "socialLinks"].includes(field)) continue;
        value.forEach((entry, index) => { if (!picks[field] || picks[field].includes(index)) add(lists[field] || "detail", "epk", entry, typeof entry === "string" ? entry : [entry.date, entry.quote, entry.value, entry.event, entry.label, entry.name, entry.venue, entry.city, entry.text].filter(Boolean).join(" · "), { field }); });
      }
    }
    const linked = (list, kind, field) => { (list || []).forEach((link, index) => add(kind, picks[field] && !picks[field].includes(index) ? "left" : "epk", { label: clip(link.title, 120), url: link.url }, link.title || link.url, { field })); };
    linked(scanned.music, "music", "musicLinks"); linked(scanned.video, "clip", "videoLinks"); linked(scanned.social, "social", "socialLinks");
    // Videos: only the gigs the AI picked by caption and date (at most 6); the rest wait in Left out.
    for (const [index, video] of (scanned.videos || []).entries()) add("video", !isPrivate(video.title) && (picks.files || []).slice(0, 6).includes(index) ? "epk" : "left", video.path, video.title || video.date, { path: video.path, date: video.date || "" });
    // What the member sold or offered on Marketplace, always as a draft; never anyone else's listing.
    for (const thing of market) if (thing.title) add("item", "shop", { title: clip(thing.title, 120), description: clip(thing.description, 2000), price: thing.price || "" }, `${thing.title}${thing.price ? ` · ${thing.price}` : ""}`, { photos: thing.photos || [] });
    for (const post of timeline) add("post", isOthers(post) || isPrivate(post.text) ? "left" : "mix", post.text, post.text || post.date, { date: post.date });
    return items;
  }
  const counts = items => Object.fromEntries(PLACES.map(place => [place, items.filter(item => item.to === place).length]));
  // One tap: to another place this kind may go, or out. Anything else is refused and nothing changes.
  function move(items, id, to) { const item = items.find(entry => entry.id === id); if (!item || !may(item).includes(to)) return false; item.to = to; return true; }

  // What goes into each page, in the driver's own actions (assets/sigmund-driver.js), from where the items are now.
  const line = value => String(value || "").replace(/\s*[\r\n]+\s*/g, " ").trim();
  function plans(items) {
    const at = (place, kind) => items.filter(item => item.to === place && (!kind || item.kind === kind)), first = (place, kind) => at(place, kind)[0]?.value || "";
    const fill = (field, value) => line(value) ? [{ do: "fill", field, text: String(value).trim().slice(0, 5000) }] : [];
    const profile = [...fill("name", first("profile", "name")), ...fill("bio", first("profile", "bio")), ...fill("location", first("profile", "town")), ...fill("website", first("profile", "website"))];
    const rowOf = { notableShows: line, achievements: line, releases: line, lineup: line, upcomingShows: item => [item.date, item.event, item.venue, item.city, item.time, item.tickets].map(line).join(" | "), pressQuotes: item => [item.quote, item.source, item.url].map(line).join(" | "), musicLinks: item => `${line(item.label)} | ${item.url}`, videoLinks: item => `${line(item.label)} | ${item.url}`, socialLinks: item => `${line(item.label)} | ${item.url}` };
    const epk = [];
    for (const item of at("epk")) {
      if (item.kind === "story") epk.push(...fill(item.field, item.value));
      else if (item.kind === "town") epk.push(...fill("hometown", item.value));
      else if (item.kind === "bio") epk.push(...fill("shortBio", item.value));
      else if (item.kind === "website") epk.push({ do: "addRow", list: "socialLinks", row: `Website | ${item.value}` });
      else if (item.field && rowOf[item.field]) { const row = rowOf[item.field](item.value).replace(/(\s\|\s*)+$/, "").replace(/^ \| /, "").slice(0, 600); if (row) epk.push({ do: "addRow", list: item.field, row }); }
    }
    return {
      profile, epk,
      // Drafts only: the word "published" can't get in here.
      shop: at("shop", "item").map(item => ({ ...item.value, status: "draft", photos: item.photos })),
      media: Object.fromEntries(["profile", "epk"].map(place => [place, at(place).filter(item => item.path).map(item => ({ path: item.path, kind: item.kind, title: item.title, date: item.date }))])),
      mix: at("mix", "post").length
    };
  }
  return { PLACES, sort, counts, move, may, plans, isPrivate };
});
