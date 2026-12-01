"use strict";
// Mixcloud mixes in Listen (owner 2026-12-01: "it still not pulling up any mixcloud mixes"). Under Music links in the
// builder: DanzStak asks Mixcloud's own public API for the act's shows (from a Mixcloud link already listed, else by the
// act's name) and lists them; the chosen ones are added to Music links as "Show name | its Mixcloud page". Links only,
// never audio. Free; looks once by itself when Music links has no Mixcloud show yet.
(() => {
  if (document.body.classList.contains("public-mode") || new URLSearchParams(location.search).has("id")) return;
  const API = "https://api.danzstak.com", t = value => window.danzstakTranslate?.(value) || value;
  const el = (tag, className = "", textContent = "") => Object.assign(document.createElement(tag), className ? { className } : {}, textContent ? { textContent } : {});
  const field = id => document.getElementById(id);
  const links = () => ["musicLinks", "socialLinks"].flatMap(id => (field(id)?.value || "").match(/https:\/\/[^\s|]+/gi) || []);
  const isShow = url => /^https:\/\/(www\.|m\.)?mixcloud\.com\/[^/]+\/[^/]+\/?$/i.test(url);
  const same = url => String(url).toLowerCase().replace(/^https:\/\/(www\.|m\.)?/, "").replace(/\/$/, "");
  let panel = null, running = false, autoRan = false;

  function mount() {
    const music = field("musicLinks"); if (!music || panel) return;
    panel = el("div", "epk-mixes");
    const find = el("button", "epk-mixes-find", t("Find my Mixcloud mixes")); find.type = "button";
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
    running = true; find.disabled = true; body.replaceChildren(); status.textContent = t("Looking for your mixes…");
    try {
      const response = await fetch(`${API}/epk/mixes`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ links: links(), name }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { status.textContent = asked ? t(data.error || "Mixcloud couldn't be reached right now. Try again in a minute.") : ""; return; }
      const have = links().map(same), mixes = (data.mixes || []).filter(mix => !have.includes(same(mix.url)));
      if (!mixes.length) { status.textContent = asked || (data.mixes || []).length ? t((data.mixes || []).length ? "Your mixes are already in Music links." : data.note || "No mixes were found.") : ""; return; }
      status.textContent = "";
      show(mixes, body, status);
    } catch { if (asked) status.textContent = t("Mixcloud couldn't be reached right now. Try again in a minute."); }
    finally { running = false; find.disabled = false; }
  }

  function show(mixes, body, status) {
    const list = el("ul", "epk-mixes-list"), rows = [];
    const add = el("button", "epk-mixes-add primary"); add.type = "button";
    const refresh = () => { const count = rows.filter(row => row.node.getAttribute("aria-pressed") === "true").length; add.disabled = !count; add.textContent = count ? `${t("Add to Music links")} (${count})` : t("Add to Music links"); };
    for (const mix of mixes) {
      const li = el("li"), node = el("button", "epk-mixes-row"), image = el("img"), copy = el("span", "epk-mixes-copy"), title = el("strong", "", mix.title), when = el("small", "", [mix.created ? mix.created.slice(0, 4) : "", mix.seconds ? `${Math.round(mix.seconds / 60)} min` : ""].filter(Boolean).join(" · "));
      node.type = "button"; node.setAttribute("aria-pressed", "true"); node.setAttribute("aria-label", mix.title);
      title.dataset.noTranslate = ""; when.dataset.noTranslate = ""; image.alt = ""; image.loading = "lazy"; if (mix.picture) image.src = mix.picture; else image.hidden = true;
      copy.append(title, when); node.append(image, copy); li.append(node); list.append(li); rows.push({ mix, node });
      node.addEventListener("click", () => { node.setAttribute("aria-pressed", String(node.getAttribute("aria-pressed") !== "true")); refresh(); });
    }
    add.addEventListener("click", () => {
      const picked = rows.filter(row => row.node.getAttribute("aria-pressed") === "true").map(row => row.mix); if (!picked.length) return;
      const music = field("musicLinks"), lines = picked.map(mix => `${mix.title.replace(/\|/g, "/")} | ${mix.url}`);
      music.value = [music.value.trim(), ...lines].filter(Boolean).join("\n");
      music.dispatchEvent(new Event("input", { bubbles: true }));
      body.replaceChildren();
      status.textContent = `${t("Mixes added to Music links. Save to keep them.")} (${picked.length})`;
    });
    body.append(list, add);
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
