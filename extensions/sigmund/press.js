"use strict";
// Save this article (docs/tasks/67-sigmund-browser.md, B6): reads the open page once, on a tap, for four things only: the headline, the
// outlet, the date and the link. Never the article's text, a photo or a comment. What the page doesn't say stays "". It changes nothing,
// and nothing a page says is an instruction. The artist checks it on My EPK.
(root => {
  const line = (value, most) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most).trim();
  const things = blocks => { const found = [], walk = (value, depth) => { if (!value || typeof value !== "object" || depth > 6 || found.length > 200) return; if (Array.isArray(value)) { value.slice(0, 200).forEach(item => walk(item, depth + 1)); return; } if (value["@type"]) found.push(value); Object.values(value).forEach(item => walk(item, depth + 1)); }; for (const block of blocks || []) { try { walk(JSON.parse(block), 0); } catch { /* not readable */ } } return found; };
  const ARTICLE = /^(News|Blog|Reportage|Review|OpinionNews|AnalysisNews)?(Article|Posting|NewsArticle)$|^(Review|CriticReview)$/;
  // The day as the page writes it, never moved by a time zone. Anything else is left for the artist.
  const dayOf = value => { const m = /^\s*((?:19|20)\d{2})-(\d{2})-(\d{2})(?=$|[T\s])/.exec(String(value || "")); if (!m) return ""; const day = `${m[1]}-${m[2]}-${m[3]}`, at = new Date(`${day}T00:00:00Z`); return Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== day ? "" : day; };
  // page: { url, canonical, blocks, headings: [], meta: { title, site, type, published }, times: [] }
  function find(page) {
    let url; try { url = new URL(page.url); } catch { return null; } if (url.protocol !== "https:") return null;
    // The page's own permanent address, only when it is on the same site and isn't its front page.
    try { const own = new URL(page.canonical); if (own.protocol === "https:" && own.hostname === url.hostname && own.pathname.length > 1) url = own; } catch { /* none */ }
    for (const name of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$|igsh|si$|mc_|ref$)/i.test(name)) url.searchParams.delete(name); url.hash = ""; url.username = ""; url.password = "";
    const articles = things(page.blocks).filter(item => [item["@type"]].flat().some(type => ARTICLE.test(String(type)))), headings = (page.headings || []).map(text => line(text, 300)).filter(Boolean), same = value => line(value, 300).toLowerCase();
    // A page can list other stories too: the article is the one whose headline stands on the page as its title.
    const article = articles.find(item => headings.some(text => same(text) === same(item.headline || item.name))) || (articles.length === 1 ? articles[0] : {}), meta = page.meta || {};
    const site = line(article.publisher?.name || meta.site, 120), host = url.hostname.replace(/^www\./, "");
    let headline = line(article.headline || headings[0] || meta.title || (typeof article.name === "string" ? article.name : ""), 300); if (site) for (const gap of [" | ", " - ", " – ", " — ", " · "]) if (headline.endsWith(gap + site)) headline = headline.slice(0, -(gap + site).length).trim();
    if (!headline || url.pathname.length < 2 || url.href.length > 600) return null;
    const isArticle = Boolean(article["@type"] || /article/i.test(meta.type || "") || meta.published), times = [...new Set((page.times || []).map(dayOf).filter(Boolean))];
    return { headline, outlet: site || host, date: dayOf(article.datePublished) || dayOf(meta.published) || (times.length === 1 ? times[0] : ""), url: url.href, article: isArticle };
  }
  function read() {
    const meta = name => document.querySelector(`meta[property="${name}"],meta[name="${name}"]`)?.content || "";
    return find({ url: location.href, canonical: document.querySelector('link[rel="canonical"]')?.href || "", blocks: [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0, 20).map(node => node.textContent.slice(0, 200000)), headings: [...document.querySelectorAll("h1")].slice(0, 5).map(node => node.innerText), times: [...document.querySelectorAll("article time[datetime],main time[datetime]")].slice(0, 20).map(node => node.getAttribute("datetime")), meta: { title: meta("og:title"), site: meta("og:site_name"), type: meta("og:type"), published: meta("article:published_time") } });
  }
  const api = { find, dayOf, read };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundPress = api;
})(typeof self === "undefined" ? this : self);
