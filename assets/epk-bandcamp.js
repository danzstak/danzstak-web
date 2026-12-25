"use strict";
// Bandcamp's own player on the EPK (owner 2026-12-25, asked whether to stop reading Bandcamp's pages and add a box where
// artists paste Bandcamp's player code: "yes paste"). Under Music links in the builder: the artist pastes the code Bandcamp
// gives for a record. Only the record's number, its link and its name are taken from it, on this device; the code itself is
// never put on a page. The number travels at the end of the link (#bandcamp=album-123), where epk-release-player.js finds it.
(root => {
  // The pasted code -> { label, url }, or null. Read as text, never as a page: nothing in it can load or run.
  function read(code) {
    const text = String(code || "").slice(0, 4000);
    const player = (text.match(/https:\/\/bandcamp\.com\/EmbeddedPlayer\/[^"'\s<>]*/i) || [])[0] || "";
    const link = text.match(/<a\s[^>]*?href\s*=\s*["'](https:\/\/[^"'\s<>]+)["'][^>]*>([^<]*)<\/a>/i);
    if (!player || !link) return null;
    let url; try { url = new URL(link[1].replace(/&amp;/g, "&")); } catch { return null; }
    if (url.username || url.password || url.port) return null;
    const kind = /\/track\//i.test(url.pathname) ? "track" : "album", other = kind === "track" ? "album" : "track";
    const number = type => (player.match(new RegExp(`/${type}=([1-9]\\d{0,14})(?=/|$)`, "i")) || [])[1];
    const type = number(kind) ? kind : number(other) ? other : ""; if (!type) return null;
    const plain = value => value.replace(/&(#39|#x27|apos|quot|amp|lt|gt);/gi, (all, name) => ({ "#39": "'", "#x27": "'", apos: "'", quot: '"', amp: "&", lt: "<", gt: ">" })[name.toLowerCase()]);
    // "Latch On by Eroticon" -> "Latch On" (the last "by": "Stand by Me by Eroticon" keeps its name).
    const label = plain(link[2]).replace(/\|/g, "/").replace(/\s+/g, " ").trim().replace(/^(.+)\s+by\s+.+$/i, "$1").slice(0, 100);
    return { label: label || "Bandcamp", url: `https://${url.hostname}${url.pathname.replace(/\/$/, "")}#bandcamp=${type}-${number(type)}` };
  }
  // The Music links box with this record in it: its line takes the player where the link is already listed, else it goes first.
  function place(value, found) {
    const same = line => { try { const a = new URL(line.split("|").slice(1).join("|").trim()), b = new URL(found.url); return a.hostname === b.hostname && a.pathname.replace(/\/$/, "") === b.pathname; } catch { return false; } };
    const lines = String(value || "").split("\n").filter(line => line.trim()), at = lines.findIndex(same);
    if (at < 0) return [`${found.label} | ${found.url}`, ...lines].join("\n");
    const own = lines[at].split("|")[0].trim();
    lines[at] = `${own && own.toLowerCase() !== "bandcamp" ? own : found.label} | ${found.url}`;
    return lines.join("\n");
  }
  if (typeof module === "object" && module.exports) { module.exports = { read, place }; return; }
  if (document.body.classList.contains("public-mode") || new URLSearchParams(location.search).has("id")) return;
  const t = value => root.danzstakTranslate?.(value) || value;
  function mount() {
    const music = document.getElementById("musicLinks"); if (!music || document.querySelector(".epk-bandcamp")) return;
    const el = (tag, className, textContent) => Object.assign(document.createElement(tag), { className, textContent: textContent ? t(textContent) : "" });
    const box = el("div", "epk-bandcamp"), label = el("label", "", "Bandcamp player code"), code = el("textarea", ""), hint = el("p", "hint", "On your record's Bandcamp page, choose Share / Embed, then Embed, copy the whole code and paste it here. Your record then plays on your EPK.");
    const add = el("button", "epk-bandcamp-add", "Add player"), status = el("p", "epk-bandcamp-status");
    Object.assign(code, { rows: 2, id: "bandcampCode", placeholder: "<iframe …", spellcheck: false, autocomplete: "off" }); code.dataset.noEmoji = ""; label.append(code); hint.id = "bandcampCodeHint"; code.setAttribute("aria-describedby", hint.id);
    add.type = "button"; status.setAttribute("role", "status");
    box.append(label, hint, add, status);
    (music.closest("label") || music).parentElement.insertBefore(box, document.getElementById("musicLinksHint")?.nextSibling || (music.closest("label") || music).nextSibling);
    // Not one of the EPK's own fields: typing here is not an unsaved change.
    code.addEventListener("input", event => { event.stopPropagation(); status.textContent = ""; });
    add.addEventListener("click", () => {
      if (!code.value.trim()) { status.textContent = t("Paste the player code first."); code.focus(); return; }
      const found = read(code.value);
      if (!found) { status.textContent = t("That isn't Bandcamp's player code. Copy the whole code, from <iframe to the end."); return; }
      music.value = place(music.value, found); music.dispatchEvent(new Event("input", { bubbles: true }));
      code.value = ""; status.textContent = t("The player is in your music links. Save to keep it.");
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount, { once: true }); else mount();
})(typeof window === "undefined" ? globalThis : window);
