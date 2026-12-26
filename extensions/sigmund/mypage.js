"use strict";
// Fill my EPK from this page (docs/tasks/67-sigmund-browser.md, B4): reads the open page once, on a tap, and picks out the bio, the
// links and the release titles, in the page's own words. Links and embeds only, never a music file. It doesn't read what is typed,
// changes nothing, and nothing a page says is an instruction. The artist ticks what to keep, on My EPK.
(root => {
  const tidy = (value, most) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]+/g, " ").replace(/[ \u00a0]+/g, " ").trim().slice(0, most).trim(), line = (value, most = 200) => tidy(String(value ?? "").replace(/\s+/g, " "), most);
  const ABOUT = /^(about( us| me| the (band|artist))?|(short |full |long )?bio(graphy)?|biografia|chi siamo|su di noi|biographie|à propos|qui sommes-nous|biografía|sobre (nosotros|mí|la banda)|our story|the story)\s*:?$/i, RELEASES = /^(releases?|discography|albums?( (&|and) (eps|singles))?|discografia|uscite|discographie|sorties|discografía|lanzamientos)\s*:?$/i;
  const HOSTS = [["music", /(^|\.)(open\.spotify\.com|music\.apple\.com|bandcamp\.com|soundcloud\.com|mixcloud\.com|deezer\.com|tidal\.com|beatport\.com|music\.youtube\.com|audiomack\.com)$/], ["video", /(^|\.)(youtube\.com|youtube-nocookie\.com|youtu\.be|vimeo\.com)$/], ["social", /(^|\.)(instagram\.com|facebook\.com|tiktok\.com|twitter\.com|x\.com|threads\.net|threads\.com|bsky\.app|discogs\.com|linktr\.ee|mastodon\.social|ra\.co|songkick\.com|bandsintown\.com)$/]];
  const SHARE = /\/(sharer?|intent|share|dialog|login|signup|legal|policies|help|about|privacy|terms)(\/|\.|\?|$)/i, SOUND = /\.(mp3|wav|flac|aiff?|ogg|m4a|aac|wma)(\?|$)/i;
  // An embedded player is the same song as its page.
  function linkOf(address) {
    let url; try { url = new URL(address); } catch { return null; }
    if (url.protocol !== "https:" || url.username || url.password || SOUND.test(url.pathname) || SHARE.test(url.pathname)) return null;
    const host = url.hostname.toLowerCase(); let m;
    if (/(^|\.)spotify\.com$/.test(host) && (m = /^\/embed\/(\w+\/\w+)/.exec(url.pathname))) url = new URL(`https://open.spotify.com/${m[1]}`);
    else if (/(^|\.)youtube(-nocookie)?\.com$/.test(host) && (m = /^\/embed\/([\w-]{11})/.exec(url.pathname))) url = new URL(`https://www.youtube.com/watch?v=${m[1]}`);
    else if (host === "player.vimeo.com" && (m = /^\/video\/(\d+)/.exec(url.pathname))) url = new URL(`https://vimeo.com/${m[1]}`);
    else if (host === "w.soundcloud.com") { let inner; try { inner = new URL(url.searchParams.get("url") || ""); } catch { return null; } if (inner.hostname !== "soundcloud.com") return null; url = new URL(`https://soundcloud.com${inner.pathname}`); }
    else if (/(^|\.)embed\.music\.apple\.com$/.test(host)) url.hostname = "music.apple.com";
    if (url.pathname.length < 2 && !/bandcamp\.com$/.test(url.hostname)) return null; // the site's own front page, not the act's
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|si$|fbclid$|gclid$|igsh|feature$)/i.test(name)) url.searchParams.delete(name);
    url.hash = ""; const kind = HOSTS.find(([, test]) => test.test(url.hostname.toLowerCase()))?.[0];
    return kind && url.href.length <= 600 ? { kind, url: url.href } : null;
  }
  const things = blocks => { const found = [], walk = (value, depth) => { if (!value || typeof value !== "object" || depth > 6 || found.length > 200) return; if (Array.isArray(value)) { value.slice(0, 200).forEach(item => walk(item, depth + 1)); return; } if (value["@type"]) found.push(value); for (const key of ["@graph", "album", "albums", "track", "itemListElement", "item", "byArtist", "mainEntity"]) walk(value[key], depth + 1); }; for (const block of blocks || []) { try { walk(JSON.parse(block), 0); } catch { /* a broken block says nothing */ } } return found; };
  const is = (item, test) => [item["@type"]].flat().some(type => test.test(String(type)));
  // page: { text, blocks, links: [{ href, text }], description, url } → what it says about the act.
  function find(page) {
    const lines = String(page.text || "").slice(0, 200000).split("\n").map(part => tidy(part, 6000)), all = things(page.blocks), act = all.find(item => is(item, /^MusicGroup$/)) || {};
    const under = test => { const at = lines.findIndex(part => part.length < 40 && test.test(part)); return at < 0 ? [] : lines.slice(at + 1); };
    // The bio: what stands under the page's own "About" heading, up to the next short heading. Without one, the page's longest paragraphs in a row.
    const from = under(ABOUT), told = []; for (const part of from) { if (!part) continue; if (part.length < 60 && told.length && !/[.!?…”"]$/.test(part)) break; if (part.length < 40 && !told.length) continue; told.push(part); if (told.join("\n\n").length > 5000) break; }
    if (!told.length) { let run = [], best = []; for (const part of [...lines, "end"]) { if (part.length >= 140) run.push(part); else if (part) { if (run.join("").length > best.join("").length) best = run; run = []; } } if (best.join("").length >= 200 && !best.some(part => /cookie|privacy policy|all rights reserved/i.test(part))) told.push(...best); }
    const bio = tidy(told.join("\n\n") || (typeof act.description === "string" ? act.description : ""), 5000), out = { musicLinks: [], videoLinks: [], socialLinks: [] }, seen = new Set(), releases = new Map();
    const add = (name, most = 160) => { const title = line(name, most), key = title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); if (key.length > 1 && title.length <= 120 && !releases.has(key) && releases.size < 20) releases.set(key, title); };
    for (const item of all) if (is(item, /^MusicAlbum$/) && typeof item.name === "string") add([item.name, /^\d{4}/.exec(String(item.datePublished || ""))?.[0]].filter(Boolean).join(", "));
    for (const link of page.links || []) {
      const found = linkOf(link.href); if (!found || seen.has(found.url)) continue; const label = line(link.text, 100);
      if (/\/album\//.test(found.url) && label && !/^(buy|listen|play|stream|spotify|bandcamp|apple music|here|link)\b/i.test(label)) add(label);
      seen.add(found.url); const list = out[`${found.kind}Links`]; if (list.length < 20) list.push({ label, url: found.url });
    }
    let blank = 0; for (const part of under(RELEASES).slice(0, 60)) { if (!part) { blank += 1; if (blank > 3 && releases.size) break; continue; } blank = 0; if (part.length > 90 || ABOUT.test(part) || /^(contact|shows?|tour|press|videos?|photos?|contatti|concerti|dates|contacto|conciertos)\s*:?$/i.test(part)) break; if (!/^(buy|listen|play|stream|more|view all|load more|©.*)$/i.test(part)) add(part); }
    return { bio, releases: [...releases.values()], ...out, from: page.url };
  }
  function read() {
    const main = document.querySelector("main,[role=main]"), words = main?.innerText || "", link = new URL(location.href); link.hash = ""; link.search = "";
    return find({ text: words.trim().length > 200 ? words : document.body?.innerText || "", blocks: [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0, 20).map(node => node.textContent.slice(0, 200000)), links: [...[...document.querySelectorAll("a[href]")].slice(0, 2000).map(node => ({ href: node.href, text: node.innerText || node.getAttribute("aria-label") || node.title || "" })), ...[...document.querySelectorAll("iframe[src]")].slice(0, 60).map(node => ({ href: node.src, text: node.title || "" }))], url: link.href });
  }
  const api = { find, linkOf, read };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundMyPage = api;
})(typeof self === "undefined" ? this : self);
