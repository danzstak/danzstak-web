"use strict";
// DanzStak looks (owner 2026-12-02: "make a couple different looks to danzstak that users can choose when signing up",
// "all original danzstak looks"). Four: Backstage (today's), Afterhours (neon night), Zine (photocopied punk flyer) and
// Studio (light, frosted, Mac-like). Loaded in <head> without defer, so the page paints in the member's look first time.
// The choice is kept on this phone; sign-up asks once, Settings changes it any time.
(() => {
  const KEY = "danzstak_look";
  const LOOKS = [
    { id: "backstage", name: "Backstage", line: "Black, silver, hazard orange", swatch: ["#0B0B0C", "#151517", "#FF5A1F", "#C9CCD1"] },
    { id: "afterhours", name: "Afterhours", line: "Neon at 3 a.m.", swatch: ["#0E0B1F", "#17122E", "#FF3EA5", "#29E6FF"] },
    { id: "zine", name: "Zine", line: "Photocopied punk flyer", swatch: ["#EFE8DA", "#F7F2E7", "#121110", "#E5452E"] },
    { id: "studio", name: "Studio", line: "Light and frosted, Mac-like", swatch: ["#F5F5F7", "#FFFFFF", "#FF5A1F", "#34C759"] }
  ];
  const ids = LOOKS.map(look => look.id);
  let current = "backstage";
  try { const saved = localStorage.getItem(KEY); if (ids.includes(saved)) current = saved; } catch { /* the default look */ }
  // Backstage is white paper in Day and black at Night, following the phone (owner 1 Jan 2027). .look-night lets an
  // older page take the Night colours once it has moved to the magazine look (data-look-night on its <html>); a page
  // that hasn't moved stays Day, so it never goes half dark. Kit pages follow the phone in their own tokens.
  // epk.html is the builder and every shared EPK. Opened with one of the names in data-look-artist, it is an artist's own
  // EPK and keeps the look they chose (owner 1 Jan 2027): the page stops being a moved one before anything is painted, and is
  // drawn as Backstage for every visitor. A visitor's own Afterhours, Zine or Studio had replaced the artist's page colour,
  // town pattern and headline lettering (2 Jan 2027). Their choice stays saved for the rest of the site.
  const artist = (document.documentElement.dataset.lookArtist || "").split(" ").filter(Boolean), query = new URLSearchParams(location.search);
  const shared = artist.some(name => query.get(name));
  if (shared) document.documentElement.removeAttribute("data-look-night");
  const dark = window.matchMedia?.("(prefers-color-scheme: dark)");
  const moved = document.documentElement.hasAttribute("data-look-night");
  // Afterhours is a dark look whatever the phone says, so a moved page wears its dark-page colours there all day: without them
  // SYNC, Support and the Pipeline had white words on white (2 Jan 2027). html[data-theme], where it is set, wins over the phone.
  const night = () => { const theme = document.documentElement.dataset.theme; document.documentElement.classList.toggle("look-night", moved && (current === "afterhours" || (current === "backstage" && (theme === "dark" || (theme !== "light" && Boolean(dark?.matches)))))); };
  const wear = () => { document.documentElement.dataset.look = shared ? "backstage" : current; night(); };
  wear(); dark?.addEventListener?.("change", night);
  const say = value => window.danzstakTranslate?.(value) || value;

  function set(id) {
    if (!ids.includes(id)) return;
    current = id; wear();
    try { localStorage.setItem(KEY, id); } catch { /* this visit only */ }
    window.dispatchEvent(new CustomEvent("danzstak:look", { detail: { look: id } }));
  }
  // A row of four tiles, each a small drawing of the look; a tap puts it on at once.
  function picker({ onPick } = {}) {
    const group = document.createElement("div"); group.className = "ds-look-picker"; group.setAttribute("role", "radiogroup"); group.setAttribute("aria-label", say("Pick your look"));
    const paint = () => group.querySelectorAll(".ds-look-tile").forEach(tile => tile.setAttribute("aria-checked", String(tile.dataset.look === current)));
    for (const look of LOOKS) {
      const tile = document.createElement("button"); tile.type = "button"; tile.className = "ds-look-tile"; tile.dataset.look = look.id; tile.setAttribute("role", "radio");
      const art = document.createElement("span"); art.className = "ds-look-art"; art.setAttribute("aria-hidden", "true");
      const [ground, surface, accent, second] = look.swatch;
      art.style.setProperty("--g", ground); art.style.setProperty("--s", surface); art.style.setProperty("--a", accent); art.style.setProperty("--b", second);
      art.innerHTML = "<i></i><b></b><em></em><u></u>";
      const name = document.createElement("strong"); name.textContent = say(look.name);
      const line = document.createElement("small"); line.textContent = say(look.line);
      tile.append(art, name, line);
      tile.setAttribute("aria-label", `${say(look.name)}: ${say(look.line)}`);
      tile.addEventListener("click", () => { set(look.id); paint(); onPick?.(look.id); });
      group.append(tile);
    }
    paint();
    window.addEventListener("danzstak:look", paint); // every picker on the page shows the same choice
    return group;
  }
  window.danzstakLooks = { LOOKS, current: () => current, set, picker };
})();
