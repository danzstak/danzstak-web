"use strict";
// The act's music on the streaming sites, to pick from (owner 2026-12-01: "it still not pulling up any mixcloud mixes",
// "and spotify as well and other streaming services", "should find all these to select"). Under Music links in the
// builder: DanzStak looks up the act's mixes on Mixcloud and its releases on Spotify, Apple Music, Deezer, SoundCloud
// and Bandcamp (from the links already listed, else by the act's exact name), grouped by site. Each record is chosen
// once (its first site); a tap changes that. The chosen ones are added to Music links as "Name | its page". Links only,
// never audio. Free; looks once by itself when Music links has no record or mix of its own yet.
(() => {
  if (document.body.classList.contains("public-mode") || new URLSearchParams(location.search).has("id")) return;
  const API = "https://api.danzstak.com", t = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className = "", textContent = "") => Object.assign(document.createElement(tag), className ? { className } : {}, textContent ? { textContent } : {});
  const field = id => document.getElementById(id);
  const links = () => ["musicLinks", "socialLinks"].flatMap(id => (field(id)?.value || "").match(/https:\/\/[^\s|]+/gi) || []);
  const isShow = url => /^https:\/\/(www\.|m\.)?mixcloud\.com\/[^/]+\/[^/]+\/?$/i.test(url) || /\/(album|track|sets)\//i.test(url);
  const squash = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
  const same = url => String(url).toLowerCase().replace(/^https:\/\/(www\.|m\.)?/, "").replace(/\/$/, "");
  let panel = null, running = false, autoRan = false;

  function mount() {
    const music = field("musicLinks"); if (!music || panel) return;
    panel = el("div", "epk-mixes");
    const find = el("button", "epk-mixes-find", t("Find my music")); find.type = "button";
    const status = el("p", "epk-mixes-status"); status.setAttribute("role", "status");
    const body = el("div", "epk-mixes-body");
    panel.append(find, status, body);
    (music.closest("label") || music).insertAdjacentElement("afterend", panel);
    find.addEventListener("click", () => run(true));
  }

  async function run(asked) {
    if (running || !panel) return;
    const status = panel.querySelector(".epk-mixes-status"), body = panel.querySelector(".epk-mixes-body"), find = panel.querySelector(".epk-mixes-find");
    const name = (field("artistName")?.value || "").trim();
    if (!name && !links().length) { if (asked) status.textContent = t("Add your act's name first."); return; }
    running = true; find.disabled = true; body.replaceChildren(); status.textContent = t("Looking on Mixcloud, Spotify, Apple Music, Deezer, SoundCloud and Bandcamp…");
    try {
      const response = await fetch(`${API}/epk/mixes`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ links: links(), name }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = asked ? t(data.error || "Mixcloud couldn't be reached right now. Try again in a minute.") : ""; return; }
      const all = [...(data.mixes || []).map(mix => ({ ...mix, site: "Mixcloud", kind: "mix" })), ...(data.releases || [])];
      const have = links().map(same), items = all.filter(item => !have.includes(same(item.url)));
      if (!items.length) { status.textContent = asked || all.length ? t(all.length ? "Your music is already in Music links." : data.note || "No music was found.") : ""; return; }
      status.textContent = "";
      show(items, body, status);
    } catch { if (asked) status.textContent = t("Mixcloud couldn't be reached right now. Try again in a minute."); }
    finally { running = false; find.disabled = false; }
  }

  // Nothing starts chosen: a tap chooses (owner 2026-12-03: "when I only select five it adds all these songs"), at most
  // MAX, the songs an EPK plays. The chosen records' covers come with them as Record jackets.
  const MAX = 6;
  const decode = value => { const box = document.createElement("textarea"); let out = String(value || ""); for (let i = 0; i < 2 && /&(#\d+|#x[\da-f]+|[a-z]+);/i.test(out); i++) { box.innerHTML = out; out = box.value; } return out; };
  function show(items, body, status) {
    items = items.map(item => ({ ...item, title: decode(item.title) }));
    const wrap = el("div", "epk-mixes-groups"), rows = [];
    const add = el("button", "epk-mixes-add primary"); add.type = "button";
    const note = el("p", "epk-mixes-note hint"); note.setAttribute("aria-live", "polite");
    const chosenCount = () => rows.filter(row => row.node.getAttribute("aria-pressed") === "true").length;
    const refresh = () => { const count = chosenCount(); add.disabled = !count; add.textContent = count ? `${t("Add to Music links")} (${count})` : t("Add to Music links"); note.textContent = count ? `${t("Chosen: {n} of {max}").replace("{n}", count).replace("{max}", MAX)}` : t("Tap the songs to put on your EPK, up to {max}.").replace("{max}", MAX); };
    const coversLabel = el("label", "epk-mixes-covers"), coversTick = el("input"); coversTick.type = "checkbox"; coversTick.checked = true;
    coversLabel.append(coversTick, el("span", "", t("Add their covers too (these covers are mine to use).")));
    const sites = [...new Set(items.map(item => item.site))];
    for (const site of sites) {
      const group = el("section", "epk-mixes-group"), list = el("ul", "epk-mixes-list"), heading = el("h4", "", site);
      heading.dataset.noTranslate = ""; group.dataset.site = site;
      for (const item of items.filter(entry => entry.site === site)) {
        const li = el("li"), node = el("button", "epk-mixes-row"), image = el("img"), copy = el("span", "epk-mixes-copy"), title = el("strong", "", item.title);
        const when = el("small", "", [item.year || (item.created ? item.created.slice(0, 4) : ""), item.format, item.seconds ? `${Math.round(item.seconds / 60)} min` : ""].filter(Boolean).join(" · "));
        node.type = "button"; node.setAttribute("aria-pressed", "false"); node.setAttribute("aria-label", `${item.title} · ${site}`);
        title.dataset.noTranslate = ""; when.dataset.noTranslate = ""; image.alt = ""; image.loading = "lazy"; if (item.picture) image.src = item.picture; else image.hidden = true;
        copy.append(title, when); node.append(image, copy); li.append(node); list.append(li); rows.push({ item, node });
        node.addEventListener("click", () => {
          const on = node.getAttribute("aria-pressed") === "true";
          if (!on && chosenCount() >= MAX) { note.textContent = t("Up to {max} songs: your EPK plays {max}. Tap one to leave it out first.").replace(/\{max\}/g, MAX); return; }
          node.setAttribute("aria-pressed", String(!on)); refresh();
        });
      }
      group.append(heading, list); wrap.append(group);
    }
    add.addEventListener("click", async () => {
      const picked = rows.filter(row => row.node.getAttribute("aria-pressed") === "true").map(row => row.item); if (!picked.length) return;
      const music = field("musicLinks"), lines = picked.map(item => `${item.title.replace(/\|/g, "/")} | ${item.url}`);
      music.value = [music.value.trim(), ...lines].filter(Boolean).join("\n");
      music.dispatchEvent(new Event("input", { bubbles: true }));
      add.disabled = true;
      // Each chosen record's cover, fetched through DanzStak (only from the music sites' own picture servers) and filed as
      // a Record jacket named after its record, so it lands on that release's sleeve.
      let covers = 0; const builder = window.danzstakEpkBuilder, seen = new Set();
      if (coversTick.checked && builder?.addPicture) for (const item of picked) {
        const key = squash(item.title); if (!item.picture || seen.has(key)) continue; seen.add(key);
        status.textContent = t("Adding covers… {n}").replace("{n}", covers + 1);
        try {
          const response = await fetch(`${API}/epk/covers/picture?u=${encodeURIComponent(item.picture)}`, { credentials: "include" });
          const blob = response.ok ? await response.blob() : null; if (!blob || !/^image\//.test(blob.type)) continue;
          const ending = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
          if (await builder.addPicture(new File([blob], `${item.title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "cover"}.${ending}`, { type: blob.type }), "artwork", item.title)) covers += 1;
        } catch { /* a cover that can't be fetched is left out */ }
      }
      body.replaceChildren();
      status.textContent = (covers ? t("Added {n} songs and {c} covers. Save to keep them.") : t("Added {n} songs to Music links. Save to keep them.")).replace("{n}", picked.length).replace("{c}", covers);
    });
    body.append(note, wrap, coversLabel, add);
    refresh();
  }

  // Once, after the builder has filled its fields: only when Music links has no Mixcloud show yet.
  function autoRun() {
    if (autoRan) return; autoRan = true;
    if ((field("artistName")?.value || "").trim() && !links().some(isShow)) run(false);
  }
  const start = () => { mount(); setTimeout(autoRun, 1800); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
  window.danzstakEpkMixes = { run, mount };
})();
