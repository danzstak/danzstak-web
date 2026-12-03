"use strict";
// Record covers from the artist's own release links (owner 2026-12-01, his EPK's Releases showing drawn records: "Need
// to pull those album covers"; "Need to check Spotify and tidal all those streaming platforms"). Under Releases in the
// builder: DanzStak reads the release pages already listed under Listen (Bandcamp, Spotify, Apple Music, Tidal, Deezer,
// YouTube Music, Amazon Music, SoundCloud, Beatport, Traxsource, Juno, Audiomack) and shows each record's cover with
// its name. Nothing is added until the artist ticks that the covers are theirs to use; then this browser uploads the
// chosen ones as Record jackets named after their record, so each lands on its release. Free; runs by itself once when
// releases have no covers yet.
(() => {
  if (document.body.classList.contains("public-mode") || new URLSearchParams(location.search).has("id")) return;
  const API = "https://api.danzstak.com", t = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className = "", textContent = "") => Object.assign(document.createElement(tag), className ? { className } : {}, textContent ? { textContent } : {});
  const field = id => document.getElementById(id);
  const links = () => ["musicLinks", "videoLinks", "socialLinks"].flatMap(id => (field(id)?.value || "").match(/https:\/\/[^\s|]+/gi) || []);
  const player = () => window.danzstakEpkReleasePlayer;
  const releaseNames = () => (field("releases")?.value || "").split("\n").map(line => (player()?.releaseName?.(line) ?? line.split(/\s+[—–-]\s+/)[0]).trim().toLowerCase()).filter(Boolean);
  // Each release still without a cover is also looked for on the act's own Bandcamp (<act>.bandcamp.com/album/<name>, then
  // /track/<name>): owner 2026-12-01, Releases still drawn after Find covers: "Still not pulling all the images".
  const guessed = list => { const have = jackets(), items = list.map(url => ({ url })); return releaseNames().filter(name => !have.some(other => same(other, name))).flatMap(name => player()?.guesses?.(name, items) || []).sort((a, b) => Number(a.includes("/track/")) - Number(b.includes("/track/"))); }; // every album address before any track address
  const jackets = () => (window.danzstakEpkBuilder?.media?.() || []).filter(item => item.role === "artwork").map(item => String(item.name || "").toLowerCase());
  const same = (a, b) => { const x = a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""), y = b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ""); return Boolean(x && y) && (x === y || x.includes(y) || y.includes(x)); };

  let panel = null, running = false, autoRan = false;
  function mount() {
    const releases = field("releases"); if (!releases || panel) return;
    panel = el("div", "epk-covers");
    const find = el("button", "epk-covers-find", t("Find covers on my links"));
    find.type = "button";
    const status = el("p", "epk-covers-status"); status.setAttribute("role", "status");
    const body = el("div", "epk-covers-body");
    panel.append(find, status, body);
    (releases.closest("label") || releases).insertAdjacentElement("afterend", panel);
    find.addEventListener("click", () => run(true));
  }

  async function run(asked) {
    if (running || !panel) return;
    const status = panel.querySelector(".epk-covers-status"), body = panel.querySelector(".epk-covers-body"), find = panel.querySelector(".epk-covers-find");
    const list = links();
    if (!list.length) { if (asked) status.textContent = t("Add your Bandcamp, Spotify, Apple Music, Tidal, Deezer or other release links under Listen, then try again."); return; }
    running = true; find.disabled = true; body.replaceChildren(); status.textContent = t("Looking for your covers…");
    try {
      const response = await fetch(`${API}/epk/covers`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ links: [...list, ...guessed(list)] }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = asked ? t(data.error || "Covers couldn't be looked up right now. Try again in a minute.") : ""; return; }
      const have = jackets(), covers = (data.covers || []).filter(cover => !have.some(name => same(name, cover.title)));
      if (!covers.length) { status.textContent = asked ? t((data.covers || []).length ? "Your releases already have these covers." : (data.note || "No covers were found on those pages. Add your own in Press files.")) : ""; return; }
      status.textContent = "";
      show(covers, body, status);
      // Found by itself while Releases isn't on screen (the builder's guide is on another step): say where they are.
      if (!asked && !panel.offsetParent) { const line = field("epkStatus"); if (line) line.textContent = t("Covers found for your releases. See Releases to add them."); }
    } catch { if (asked) status.textContent = t("Covers couldn't be looked up right now. Try again in a minute."); }
    finally { running = false; find.disabled = false; }
  }

  function show(covers, body, status) {
    const releases = releaseNames(), grid = el("div", "epk-covers-grid"), tiles = [];
    const mine = el("label", "epk-covers-mine"), tick = Object.assign(el("input"), { type: "checkbox" });
    mine.append(tick, el("span", "", t("These covers are mine to use.")));
    const add = el("button", "epk-covers-add primary", t("Add covers")); add.type = "button";
    const chosen = () => tiles.filter(tile => tile.blob && tile.node.getAttribute("aria-pressed") === "true");
    const refresh = () => { const count = chosen().length; add.disabled = !count || !tick.checked; add.textContent = count ? `${t("Add covers")} (${count})` : t("Add covers"); };
    for (const cover of covers) {
      const node = el("button", "epk-covers-tile"), image = el("img"), name = el("span", "epk-covers-name", cover.title), tile = { cover, node, blob: null };
      node.type = "button"; node.disabled = true;
      // A cover whose record is listed under Releases starts chosen; others wait for a tap.
      node.setAttribute("aria-pressed", String(!releases.length || releases.some(release => same(release, cover.title))));
      node.setAttribute("aria-label", cover.title); name.dataset.noTranslate = ""; image.alt = "";
      node.append(image, name); grid.append(node); tiles.push(tile);
      node.addEventListener("click", () => { node.setAttribute("aria-pressed", String(node.getAttribute("aria-pressed") !== "true")); refresh(); });
      fetch(`${API}/epk/covers/picture?u=${encodeURIComponent(cover.url)}`, { credentials: "include" }).then(response => response.ok ? response.blob() : null).catch(() => null).then(blob => {
        if (!blob || !/^image\/(jpeg|png|webp)$/.test(blob.type)) { node.remove(); if (!grid.children.length) { body.replaceChildren(); status.textContent = t("No covers were found on those pages. Add your own in Press files."); } return; }
        tile.blob = blob; image.src = URL.createObjectURL(blob); node.disabled = false; refresh();
      });
    }
    tick.addEventListener("change", refresh);
    add.addEventListener("click", async () => {
      const picked = chosen(), builder = window.danzstakEpkBuilder; if (!picked.length || !tick.checked || !builder?.addPicture) return;
      add.disabled = true; let done = 0;
      for (const tile of picked) {
        status.textContent = `${t("Adding your covers…")} ${done + 1} / ${picked.length}`;
        const ending = tile.blob.type === "image/png" ? "png" : tile.blob.type === "image/webp" ? "webp" : "jpg";
        if (await builder.addPicture(new File([tile.blob], `${tile.cover.title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "cover"}.${ending}`, { type: tile.blob.type }), "artwork", tile.cover.title)) done += 1;
      }
      tiles.forEach(tile => { const src = tile.node.querySelector("img")?.src; if (src?.startsWith("blob:")) URL.revokeObjectURL(src); });
      body.replaceChildren();
      status.textContent = done ? t("Covers added to your releases. Save to keep them.") : t("The covers couldn't be added. Add your own in Press files.");
    });
    body.append(grid, mine, add);
    refresh();
  }

  // Once, after the builder has filled its fields: only when there are releases and fewer covers than releases.
  function autoRun() {
    if (autoRan) return; autoRan = true;
    // Also when a Listen track has no jacket yet (owner 2026-12-03: "6 links to tracks here with the preview of the track jackets").
    const listenNames = (field("musicLinks")?.value || "").split("\n").map(line => line.split("|")[0].trim()).filter(Boolean).slice(0, 6);
    const bare = listenNames.filter(name => !jackets().some(have => same(have, name)));
    if ((releaseNames().length > jackets().length || bare.length) && links().length) run(false);
  }
  const start = () => { mount(); setTimeout(autoRun, 1500); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
  window.danzstakEpkCovers = { run, mount };
})();
