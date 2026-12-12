// The address Google should keep for this page (owner 2026-12-12: "can you get google to stop picking up the github repo
// in the crawl"). For the public pages whose content is chosen by the query (epk.html?id=, event.html?id=,
// product.html?id=, store.html?member=), a fixed canonical tag would fold every EPK or event into one page, so this writes
// it with the page's own query, always on https://danzstak.com, wherever the copy is served. Tracking tags are dropped.
(() => {
  "use strict";
  // A copy served on GitHub Pages (owner 12 Dec: Google should stop picking it up): tell crawlers not to list it and send
  // everyone to the same page and query on danzstak.com. The first path part is the repository's name there. Nothing
  // changes on danzstak.com itself.
  if (/(^|\.)github\.io$/i.test(location.hostname)) {
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.append(robots);
    const rest = location.pathname.replace(/^\/[^/]+/, "") || "/";
    location.replace(`https://danzstak.com${rest}${location.search}${location.hash}`);
    return;
  }
  const page = location.pathname.split("/").pop() || "";
  if (!/^[a-z0-9-]+\.html$/.test(page) || document.querySelector('link[rel="canonical"]')) return;
  const query = new URLSearchParams(location.search);
  for (const name of [...query.keys()]) if (/^(utm_.*|src|from|ref|fbclid|gclid|mc_cid|mc_eid)$/i.test(name)) query.delete(name);
  const url = new URL(`https://danzstak.com/${page}`);
  url.search = query.toString();
  const link = document.createElement("link");
  link.rel = "canonical";
  link.href = url.href;
  document.head.append(link);
})();
