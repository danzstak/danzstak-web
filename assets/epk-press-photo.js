"use strict";
// The press photo the act already uses (owner 2026-12-03: "Ai should find the press foto I use"). An act puts the same
// press photo on Bandcamp, Spotify, Resident Advisor, its label's page, articles. This device makes a small fingerprint
// of each photo (a 9x8 difference hash: it survives resizing, cropping by a few pixels and recompression) and groups the
// same picture together. The picture found on the most different sites is the one the act uses: it starts chosen,
// first, with a badge, and copies of it are left out so it goes in once. When no picture repeats, the AI picks the best
// press photo from them (POST /epk/best-photo, epk-best-photo.js). Nothing is uploaded to find the repeats.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.danzstakEpkPressPhoto = api;
})(typeof self !== "undefined" ? self : this, () => {
  const SAME = 10; // bits out of 64 that may differ and still be the same picture

  // 64-bit difference hash from 72 grey values (9 wide, 8 high), as a string of 0/1.
  function hashFromGrey(grey) {
    let bits = "";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += grey[y * 9 + x] > grey[y * 9 + x + 1] ? "1" : "0";
    return bits;
  }
  const distance = (a, b) => { let d = 0; for (let i = 0; i < 64; i++) if (a[i] !== b[i]) d++; return d; };

  // items: [{ hash, site, pixels }] -> groups of indexes that are the same picture.
  function groups(items) {
    const out = [];
    items.forEach((item, index) => {
      if (!item.hash) return;
      const home = out.find(group => group.some(other => distance(items[other].hash, item.hash) <= SAME));
      if (home) home.push(index); else out.push([index]);
    });
    return out;
  }
  // The picture used on the most different sites (at least two). Returns { best, copies, sites } or null.
  function mostUsed(items) {
    let top = null;
    for (const group of groups(items)) {
      const sites = [...new Set(group.map(index => items[index].site).filter(Boolean))];
      if (sites.length < 2) continue;
      if (!top || sites.length > top.sites.length) {
        // The sharpest copy goes in; the others are the same picture again.
        const best = group.reduce((a, b) => ((items[b].pixels || 0) > (items[a].pixels || 0) ? b : a));
        top = { best, copies: group.filter(index => index !== best), sites };
      }
    }
    return top;
  }

  // In the browser: a Blob -> { hash, pixels }.
  async function fingerprint(blob) {
    const bitmap = await createImageBitmap(blob);
    const canvas = document.createElement("canvas"); canvas.width = 9; canvas.height = 8;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bitmap, 0, 0, 9, 8);
    const pixels = bitmap.width * bitmap.height; bitmap.close?.();
    const data = ctx.getImageData(0, 0, 9, 8).data, grey = [];
    for (let i = 0; i < data.length; i += 4) grey.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    return { hash: hashFromGrey(grey), pixels };
  }

  // tiles: [{ blob, site }] (photos only). Returns { best, copies, sites, how: "used" | "ai" | "" , reason }.
  async function find(tiles, { rank = (typeof window !== "undefined" && window.danzstakEpkBestPhoto?.rank) || null } = {}) {
    const items = [];
    for (const tile of tiles) { try { items.push({ ...(await fingerprint(tile.blob)), site: tile.site }); } catch { items.push({ hash: "", site: tile.site, pixels: 0 }); } }
    const used = mostUsed(items);
    if (used) return { ...used, how: "used", reason: "" };
    // Copies of one picture on a single site still go in once.
    const copies = groups(items).flatMap(group => group.slice(1));
    if (tiles.length >= 2 && rank) {
      const answer = await rank(tiles.map(tile => tile.blob));
      if (!answer.error && answer.best >= 0) return { best: answer.best, copies: copies.filter(index => index !== answer.best), sites: [], how: "ai", reason: answer.reason || "" };
    }
    return { best: -1, copies, sites: [], how: "", reason: "" };
  }
  return { hashFromGrey, distance, groups, mostUsed, find, SAME };
});
