// Help page (help.html): topics → questions that open in place, with a search over every question and answer. The
// answers are in help-content.<language>.js; this file only draws them. No API calls.
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const ICONS = { products: "music", start: "house", mix: "square-play", profile: "user-check", tribes: "users", sync: "message-circle", epk: "disc-3", booking: "map-pin", tour: "calendar", events: "ticket", bazaar: "store", money: "wallet", pivot: "refresh-cw", data: "lock" };
  const TRANSLATED = ["it", "fr", "es"];

  function language() {
    let saved = "";
    try { saved = localStorage.getItem("danzstak_language") || ""; } catch {}
    const wanted = [saved, ...(navigator.languages || [navigator.language || ""])].map(tag => String(tag || "").toLowerCase().slice(0, 2));
    return wanted.find(code => code === "en" || TRANSLATED.includes(code)) || "en";
  }
  // The English answers ship with the page; another language is one more file, loaded only when it is the member's.
  function loadContent(code) {
    const all = () => window.danzstakHelp || {};
    if (code === "en" || all()[code]) return Promise.resolve(all()[code] || all().en);
    return new Promise(resolve => {
      const script = document.createElement("script");
      script.src = `assets/help-content.${code}.js?v=14`;
      script.onload = () => resolve(all()[code] || all().en);
      script.onerror = () => resolve(all().en);
      document.head.append(script);
    });
  }

  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  function icon(name, small) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", small ? "ds-icon ds-icon--sm" : "ds-icon"); svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS("http://www.w3.org/2000/svg", "use"); use.setAttribute("href", `assets/icons.svg#${name}`);
    svg.append(use); return svg;
  }
  const plain = block => typeof block === "string" ? block : block.price || block.soon || (block.steps || block.list || []).join(" ");
  // "How DanzStak works": a product's all-in price ({price}) shows on its row, so it can be read without opening it.
  const priceOf = item => (item.a.find(block => block && block.price) || {}).price || "";
  const fold = text => String(text).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

  function answer(blocks, ui) {
    const box = el("div", "help-answer");
    for (const block of blocks) {
      if (block && block.price) continue;
      if (typeof block === "string") box.append(el("p", "", block));
      else if (block.soon) { const note = el("p", "help-soon"); note.append(el("strong", "", ui.soon), document.createTextNode(` ${block.soon}`)); box.append(note); }
      else { const list = el(block.steps ? "ol" : "ul"); for (const item of block.steps || block.list) list.append(el("li", "", item)); box.append(list); }
    }
    return box;
  }
  function article(section, item, ui, open) {
    const details = el("details", "help-q");
    details.id = `${section.id}-${item.id}`;
    details.open = Boolean(open);
    const summary = el("summary", "help-q__title");
    summary.append(el("span", "help-q__text", item.q));
    const price = priceOf(item);
    if (price) {
      // it/fr/es: the dollar price, and under it about how much that is in euros (a guide; DanzStak charges dollars).
      const chip = el("span", "help-price"), euros = ui.euroNote && window.danzstakEuro ? window.danzstakEuro.guide(price) : "";
      chip.append(el("span", "help-price__usd", price));
      if (euros) chip.append(el("span", "help-price__eur", euros));
      summary.append(chip);
    }
    summary.append(icon("chevron-down", true));
    details.append(summary, answer(item.a, ui));
    return details;
  }

  async function start() {
    const content = await loadContent(language());
    if (!content) return;
    const { ui, sections } = content;
    document.documentElement.lang = Object.keys(window.danzstakHelp).find(code => window.danzstakHelp[code] === content) || "en";
    document.title = `${ui.title} | DanzStak`;
    byId("helpTitle").textContent = ui.title;
    byId("helpBack").setAttribute("aria-label", ui.back);
    byId("helpSearchLabel").textContent = ui.search; byId("helpSearch").placeholder = ui.search;
    byId("helpTopicsTitle").textContent = ui.topics;
    byId("helpSupport").textContent = ui.support; byId("helpChecked").textContent = ui.checked;

    // Share "How DanzStak works" (owner 2026-12-01). Always the live address and its #products topic, so a share from a
    // preview or www host still lands on danzstak.com; help.html's own link-preview tags draw the card.
    const shareButton = byId("helpShare"), shareStatus = byId("helpShareStatus");
    shareButton.setAttribute("aria-label", ui.share); shareButton.title = ui.share;
    let statusTimer = 0;
    shareButton.addEventListener("click", async () => {
      // The page in the member's Help language, so the card the link draws is in that language too.
      const lang = document.documentElement.lang, url = `https://danzstak.com/${lang === "en" ? "help" : `help-${lang}`}.html#products`, title = sections[0] ? sections[0].title : ui.title;
      if (navigator.share) {
        try { await navigator.share({ title, text: ui.shareText, url }); return; }
        catch (error) { if (error && error.name === "AbortError") return; }
      }
      let copied = false;
      try { await navigator.clipboard.writeText(url); copied = true; } catch { /* then the line shows the address to copy */ }
      shareStatus.textContent = copied ? ui.copied : url.replace(/^https:\/\//, ""); shareStatus.hidden = false;
      clearTimeout(statusTimer); statusTimer = setTimeout(() => { shareStatus.hidden = true; }, 4000);
    });

    const topics = byId("helpTopics"), topic = byId("helpTopic"), results = byId("helpResults");
    const list = byId("helpTopicList");
    for (const section of sections) {
      const row = el("a", "ds-row ds-row--square help-topic");
      row.href = `#${section.id}`;
      const photo = el("span", "ds-row__photo is-icon"); photo.append(icon(ICONS[section.id] || "search"));
      const avatar = el("span", "ds-row__avatar"); avatar.setAttribute("aria-hidden", "true"); avatar.append(photo);
      const body = el("span", "ds-row__body");
      body.append(el("span", "ds-row__name", section.title), el("span", "ds-row__sub", section.articles.map(item => item.q).slice(0, 2).join(" · ")));
      const chevron = icon("chevron-right", true); chevron.classList.add("ds-row__chev");
      row.append(avatar, body, chevron);
      list.append(row);
    }

    function show(hash) {
      const [sectionId, articleId] = String(hash || "").replace(/^#/, "").split(/-(.+)/);
      const section = sections.find(candidate => candidate.id === sectionId);
      results.hidden = true;
      topics.hidden = Boolean(section); topic.hidden = !section;
      if (!section) return;
      byId("helpTopicName").textContent = section.title;
      const holder = byId("helpArticles"); holder.replaceChildren(...section.articles.map(item => article(section, item, ui, item.id === articleId)));
      if (section.id === "products" && ui.euroNote && window.danzstakEuro) {
        const day = new Date(`${window.danzstakEuro.DATE}T12:00:00Z`).toLocaleDateString(document.documentElement.lang, { day: "numeric", month: "long", year: "numeric" });
        holder.prepend(el("p", "help-euro-note", ui.euroNote.replace("{date}", day)));
      }
      const opened = articleId && byId(`${section.id}-${articleId}`);
      if (opened) opened.scrollIntoView({ block: "start" }); else { scrollTo(0, 0); byId("helpTopicName").focus({ preventScroll: true }); }
    }
    addEventListener("hashchange", () => { byId("helpSearch").value = ""; show(location.hash); });

    byId("helpSearch").addEventListener("input", event => {
      const words = fold(event.target.value).split(/\s+/).filter(word => word.length > 1);
      if (!words.length) { show(location.hash); return; }
      const found = [];
      for (const section of sections) for (const item of section.articles) {
        const title = fold(item.q), body = fold(item.a.map(plain).join(" "));
        if (words.every(word => title.includes(word) || body.includes(word))) found.push({ section, item, score: words.filter(word => title.includes(word)).length });
      }
      found.sort((a, b) => b.score - a.score);
      topics.hidden = true; topic.hidden = true; results.hidden = false;
      byId("helpResultsTitle").textContent = found.length ? `${ui.results} · ${found.length}` : ui.empty;
      byId("helpResultList").replaceChildren(...found.slice(0, 30).map(({ section, item }) => {
        const node = article(section, item, ui, found.length === 1);
        node.querySelector(".help-q__text").before(el("span", "help-q__topic", section.title));
        return node;
      }));
    });

    // Back: out of a topic to the list first, then to where the member came from (Mix when Help was opened directly).
    byId("helpBack").addEventListener("click", () => {
      if (byId("helpSearch").value) { byId("helpSearch").value = ""; show(location.hash); return; }
      if (location.hash) { history.length > 1 ? history.back() : (location.hash = ""); return; }
      if (document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1) history.back(); else location.href = "feed.html";
    });
    show(location.hash);
  }
  if (document.readyState === "loading") addEventListener("DOMContentLoaded", start); else start();
})();
