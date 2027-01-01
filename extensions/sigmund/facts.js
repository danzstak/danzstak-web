"use strict";
// What Sigmund may put in a form: one act (the member's own saved EPK) and one release (their own Signal story), as plain
// text and https links, and the photos they ticked. Handed over by DanzStak's page when the member taps; nothing here is ever made up or cut short.
(root => {
  const line = (value, max) => typeof value === "string" && value.trim().length <= max ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim() : "";
  const block = (value, max) => typeof value === "string" && value.trim().length <= max ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim() : "";
  const https = value => { try { const url = new URL(line(value, 600)); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; } };
  const email = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(line(value, 254)) ? line(value, 254) : "";
  const lines = (value, max, each) => Array.isArray(value) ? value.slice(0, max).map(each).filter(Boolean) : [];
  const links = value => lines(value, 60, item => { const url = https(item?.url); return url ? { url } : null; });
  function act(kit, epkUrl) {
    if (!kit || typeof kit !== "object" || Array.isArray(kit) || !line(kit.artistName, 120)) return null;
    return {
      artistName: line(kit.artistName, 120), actType: ["band", "dj", "electronic", "solo", "hybrid"].includes(kit.actType) ? kit.actType : "", hometown: line(kit.hometown, 160), genres: lines(kit.genres, 8, item => line(item, 60)),
      shortPitch: block(kit.shortPitch, 300), shortBio: block(kit.shortBio, 1000), bio: block(kit.bio, 5000),
      lineup: lines(kit.lineup, 16, item => line(item, 160)), releases: lines(kit.releases, 20, item => line(item, 300)), notableShows: lines(kit.notableShows, 20, item => line(item, 240)),
      achievements: lines(kit.achievements, 20, item => line(item, 300)), fansOf: lines(kit.fansOf, 8, item => line(item, 60)),
      pressQuotes: lines(kit.pressQuotes, 8, item => block(item?.quote, 500) && line(item?.source, 160) ? `"${block(item.quote, 500)}" ${line(item.source, 160)}` : ""),
      musicLinks: links(kit.musicLinks), videoLinks: links(kit.videoLinks), socialLinks: links(kit.socialLinks),
      techRequirements: block(kit.techRequirements, 5000), hospitalityRequirements: block(kit.hospitalityRequirements, 3000),
      bookingName: line(kit.bookingName, 120), bookingEmail: email(kit.bookingEmail), bookingPhone: line(kit.bookingPhone, 40), website: https(kit.website), epkUrl: https(epkUrl)
    };
  }
  function release(story) {
    if (!story || typeof story !== "object" || Array.isArray(story)) return null;
    const headline = line(story.headline, 300), body = block(story.body, 20000), deck = block(story.deck, 1000);
    if (!headline || !body) return null;
    // The Signal shortens a long first line with "…": half a sentence is no summary, so it is left out.
    return { headline, body, summary: /(…|\.\.\.)$/.test(deck) ? "" : deck, city: line(story.city, 160), genres: lines(story.genres, 4, item => line(item, 60)), url: https(story.url) };
  }
  // The photos the member ticked on My EPK: JPEG or PNG, three at most, small enough for the browser's session memory.
  const START = { "image/jpeg": "/9j/", "image/png": "iVBORw0KGgo" };
  const photos = value => lines(value, 3, item => Object.hasOwn(START, item?.type) && typeof item.data === "string" && item.data.length <= 3000000 && item.data.startsWith(START[item.type]) && /^[A-Za-z0-9+/]+={0,2}$/.test(item.data) ? { name: `${line(item.name, 100).replace(/\.[A-Za-z0-9]{1,5}$/, "").replace(/[^\p{L}\p{N} _-]+/gu, " ").replace(/ +/g, " ").trim() || "photo"}${item.type === "image/png" ? ".png" : ".jpg"}`, type: item.type, data: item.data } : null);
  // A gig as gig.js read it. Only these fields, only an https link; what the page didn't say stays "".
  function gig(found) {
    if (!found || typeof found !== "object") return null;
    const words = (value, most) => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most) : "";
    let url = ""; try { const at = new URL(words(found.url, 600)); if (at.protocol === "https:") url = at.href; } catch { /* no link */ }
    const out = { name: words(found.name, 160), place: words(found.place, 160), when: words(found.when, 160), applyBy: /^20\d{2}-\d{2}-\d{2}$/.test(found.applyBy) ? found.applyBy : "", applyByWords: words(found.applyByWords, 200), fee: words(found.fee, 200), url };
    return url ? out : null;
  }
  // The act's own page as mypage.js read it: words, https links to pages (never a music file) and release titles.
  function page(found) {
    if (!found || typeof found !== "object") return null;
    const pages = value => (Array.isArray(value) ? value : []).slice(0, 20).map(link => ({ label: line(link?.label, 100), url: https(link?.url) })).filter(link => link.url && !/\.(mp3|wav|flac|aiff?|ogg|m4a|aac|wma)$/i.test(new URL(link.url).pathname)), out = { bio: block(found.bio, 5000), releases: lines(found.releases, 20, item => line(item, 160)), musicLinks: pages(found.musicLinks), videoLinks: pages(found.videoLinks), socialLinks: pages(found.socialLinks), from: https(found.from) };
    return out.from && (out.bio || [out.releases, out.musicLinks, out.videoLinks, out.socialLinks].some(list => list.length)) ? out : null;
  }
  // An article as press.js read it: four things, and whether the page calls itself an article. Never its text.
  function press(found) {
    if (!found || typeof found !== "object") return null;
    const out = { headline: line(found.headline, 300), outlet: line(found.outlet, 120), date: /^(19|20)\d{2}-\d{2}-\d{2}$/.test(found.date) ? found.date : "", url: https(found.url), article: found.article === true };
    return out.headline && out.outlet && out.url ? out : null;
  }
  // The royalty sheet from royalties.html: names, society numbers and songs. There is no field for a tax, bank or ID number.
  function royalty(sheet) {
    if (!sheet || typeof sheet !== "object" || !Array.isArray(sheet.songs)) return null;
    const me = sheet.me && typeof sheet.me === "object" ? sheet.me : {}, digits = value => typeof value === "string" && /^\d{9,11}$/.test(value) ? value : "";
    const out = { me: { first: line(me.first, 100), last: line(me.last, 100), stage: line(me.stage, 300), label: line(me.label, 160), publisher: line(me.publisher, 160), ipi: digits(me.ipi), publisherIpi: digits(me.publisherIpi), isni: (isni => /^\d{15}[\dX]$/.test(isni) ? isni : "")(typeof me.isni === "string" ? me.isni.replace(/[\s-]/g, "").toUpperCase() : "") },
      songs: sheet.songs.slice(0, 500).map(song => ({ title: line(song?.title, 200), artist: line(song?.artist, 200), release: line(song?.release, 200), year: /^\d{4}$/.test(song?.year) ? song.year : "", isrc: /^[A-Z0-9]{12}$/.test(song?.isrc) ? song.isrc : "", iswc: /^T\d{10}$/.test(song?.iswc) ? song.iswc : "",
        writers: (Array.isArray(song?.writers) ? song.writers : []).slice(0, 20).map(writer => ({ first: line(writer?.first, 100), last: line(writer?.last, 100), ipi: digits(writer?.ipi) })) })).filter(song => song.title) };
    return out.songs.length || Object.values(out.me).some(Boolean) ? out : null;
  }
  // A release from its sheet (sigmund-release.mjs): each answer under the form's own label, and the part or song it belongs to.
  function music(found) {
    if (!found || typeof found !== "object") return null;
    const rows = lines(found.rows, 200, item => { const label = line(item?.label, 80), value = block(item?.value, 300); return label && value ? { part: line(item.part, 200), label, value } : null; }), title = rows.find(row => row.label === "Release Title")?.value || "";
    return title ? { id: line(found.form?.id, 20), title, rows } : null;
  }
  // A social message from social.html, and the same words for one person: their name once, a line of their own after the first sentence.
  function message(found) { const text = typeof found?.text === "string" ? found.text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim() : ""; return text && text.length <= 1000 ? { text } : null; }
  function personal(text, name, own) {
    const who = line(name, 60), extra = line(own, 200), words = String(text || "").replace(/\{name\}/g, () => who).replace(/ +([,.!?])/g, "$1").trim(); if (!extra) return words;
    const at = words.search(/[.!?](\s|$)/), cut = at < 0 ? words.length : at + 1;
    return `${words.slice(0, cut).trim()} ${extra} ${words.slice(cut).trim()}`.trim();
  }
  // The words for the member's Facebook Page from facebook-page.html: known parts only, each once.
  function makeover(found) {
    const seen = new Set(), pieces = (Array.isArray(found) ? found : []).filter(piece => ["intro", "about", "pinned", "post1", "post2", "post3"].includes(piece?.id) && typeof piece.text === "string" && !seen.has(piece.id) && seen.add(piece.id)).map(({ id, text }) => ({ id, text: text.replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim().slice(0, 2000) })).filter(piece => piece.text);
    return pieces.length ? pieces : null;
  }
  // What the member filled in here for facebook-page.html: their aim, their wish, the words they marked and the pictures they took. Known parts only.
  function pageask(found) {
    const text = (value, most) => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim().slice(0, most) : "", pick = (value, list) => list.includes(value) ? value : "";
    const ask = { goal: pick(found?.goal, ["book", "listen", "tickets", "merch", "press", "move"]), want: text(found?.want, 1000), now: text(found?.now, 6000), language: pick(found?.language, ["en", "it", "fr", "es"]), pictures: (Array.isArray(found?.pictures) ? found.pictures : []).filter(shot => typeof shot === "string" && shot.length <= 2500000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(shot)).slice(0, 3) };
    return ask.goal || ask.want || ask.now || ask.pictures.length ? ask : null;
  }
  // One song, however it is written.
  const songKey = text => String(text || "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const api = { songKey, pageask, makeover, message, personal, act, release, photos, gig, page, press, royalty, music };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundFacts = api;
})(typeof self === "undefined" ? this : self);
