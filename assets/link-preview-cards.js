"use strict";
// Link previews (owner 2026-11-16): an outside link in a post shows the image and title the source publishes
// (YouTube, Mixcloud, Bandcamp, Facebook, news...). Tapping the card opens the original on that site.
(() => {
  const API = "https://api.danzstak.com/link-preview?url=";
  const TEXT = ".post-content, .profile-post-content";
  const cache = new Map();
  const fetchPreview = href => {
    if (!cache.has(href)) cache.set(href, fetch(API + encodeURIComponent(href), { credentials: "include" }).then(r => r.ok ? r.json() : null).then(d => d?.preview || null).catch(() => null));
    return cache.get(href);
  };
  const ownMedia = post => post.querySelector(".post-media, .profile-post-media, iframe, video, img.post-image");

  // Strip tracking parameters (owner 2026-11-16): members see and share the clean link only.
  const TRACKING = /^(utm_|fbclid$|gclid$|dclid$|msclkid$|yclid$|si$|igsh$|igshid$|mibextid$|ref_src$|ref_url$|_ga$|mc_cid$|mc_eid$|share_id$|rdid$|__cft__|__tn__|feature$|pp$|app$|wtsrc$)/i;
  function cleanUrl(href) {
    try { const u = new URL(href); for (const key of [...u.searchParams.keys()]) if (TRACKING.test(key)) u.searchParams.delete(key); u.hash = u.hash && /^#?(_=_)?$/.test(u.hash) ? "" : u.hash; return u.href.replace(/\?$/, ""); } catch { return href; }
  }
  const displayUrl = href => { try { const u = new URL(href); const path = (u.pathname + u.search).replace(/\/$/, ""); return u.hostname.replace(/^www\./, "") + (path.length > 40 ? path.slice(0, 39) + "…" : path); } catch { return href; } };

  // A picture on every card (owner 27 Dec 2026, "no preview or placeholder"): a DanzStak page that sets no preview image
  // shows the house share card; any other site that shares none, or whose image fails, shows the DanzStak logo panel.
  const HOUSE_CARD = "/assets/danzstak-share-card.jpg";
  const ownSite = host => /^(www\.)?danzstak\.com$/i.test(String(host || ""));
  function fallbackFrame(frame, host) {
    frame.replaceChildren(); frame.classList.remove("link-preview-skeleton");
    if (ownSite(host)) {
      const img = document.createElement("img"); img.src = HOUSE_CARD; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      img.addEventListener("error", () => { img.remove(); frame.classList.add("link-preview-fallback"); }, { once: true });
      frame.append(img);
    } else frame.classList.add("link-preview-fallback");
  }

// A DanzStak page (a Signal story, an EPK, a shop) opens in the same window, so the phone's Back returns to the Mix (owner
// 31 Dec 2026, on a Signal story opened from the Mix: "when I click back it exits the app it should return to the mix"). In
// the installed app a new-window link opened a second app window, and Back closed it. Other sites still open on their own.
  function ourPage(href) { try { return new URL(href, location.href).origin === location.origin; } catch { return false; } }

  // Card = the source's preview image, with the clean link under it. No scraped text.
  function card(preview) {
    const href = cleanUrl(preview.url);
    const link = document.createElement("a");
    link.className = "link-preview-card" + (preview.video ? " is-video" : "") + (preview.image ? "" : " is-fallback");
    link.href = href;
    if (ourPage(href)) link.rel = "noopener";
    else { link.target = "_blank"; link.rel = "noopener noreferrer nofollow ugc"; }
    link.setAttribute("aria-label", (preview.title || preview.host) + " — opens on " + preview.host);
    const frame = document.createElement("span"); frame.className = "link-preview-image";
    if (preview.image) {
      const img = document.createElement("img"); img.src = preview.image; img.alt = ""; img.loading = "lazy"; img.decoding = "async"; img.referrerPolicy = "no-referrer";
      img.addEventListener("error", () => { link.classList.add("is-fallback"); fallbackFrame(frame, preview.host); }, { once: true });
      frame.append(img);
    } else fallbackFrame(frame, preview.host);
    link.append(frame);
    // Under the image: the source's own title (e.g. "NoonSesh 14 by Eroticon"), then the clean source link.
    const meta = document.createElement("span"); meta.className = "link-preview-meta";
    const cleanTitle = String(preview.title || "").trim();
    if (cleanTitle && cleanTitle.toLowerCase() !== String(preview.host || "").toLowerCase()) { const title = document.createElement("span"); title.className = "link-preview-title"; title.textContent = cleanTitle; meta.append(title); }
    // Fix-it 18 (owner 2026-11-17): never print the link under the card, just the source name.
    const url = document.createElement("span"); url.className = "link-preview-url"; url.textContent = String(preview.host || "").replace(/^www\./, "") || displayUrl(href).split("/")[0];
    meta.append(url); link.append(meta);
    return link;
  }

  // The raw link leaves the post text once the card shows it; a post that was only a link shows only the card.
  function hideRawLink(text, anchor) {
    const rest = text.textContent.replace(anchor.textContent, "").trim();
    if (!rest) { text.classList.add("link-only"); text.hidden = true; return; }
    const prev = anchor.previousSibling, next = anchor.nextSibling;
    anchor.remove();
    if (prev?.nodeType === 3) prev.nodeValue = prev.nodeValue.replace(/\s+$/, next ? " " : "");
    if (next?.nodeType === 3 && !prev) next.nodeValue = next.nodeValue.replace(/^\s+/, "");
  }

  async function enhance(text) {
    if (!text || text.dataset.linkPreview) return;
    const anchor = text.querySelector("a.user-content-link[href^='https://'], a.user-content-link[href^='http://']");
    if (!anchor) return;
    const post = text.closest(".post, .profile-post-card, article") || text.parentElement;
    if (!post || ownMedia(post) || post.querySelector(".link-preview-card")) return;
    text.dataset.linkPreview = "1";
    let href = anchor.href; if (href.startsWith("http://")) href = "https://" + href.slice(7);
    // Fix-it 18 (owner 2026-11-17): no raw URL and no jump. A fixed-size placeholder card takes the link's place at once;
    // the source's preview fills it when it arrives, or a clean link card stays if the source shares no preview.
    let host = ""; try { host = new URL(href).hostname.replace(/^www\./, ""); } catch {}
    const placeholder = card({ url: href, host, image: "", title: "​" }); // an invisible title keeps the title line reserved
    const frame = placeholder.querySelector(".link-preview-image"); frame.replaceChildren(); frame.classList.remove("link-preview-fallback");
    frame.classList.add("link-preview-skeleton"); frame.setAttribute("aria-hidden", "true");
    placeholder.classList.remove("is-fallback"); placeholder.classList.add("is-loading");
    text.after(placeholder);
    hideRawLink(text, anchor);
    // Asked for near the screen only (assets/when-near.js): a profile full of links used to ask for every one at once.
    const near = window.danzstakWhenNear;
    const preview = await (near ? new Promise(done => near(placeholder, () => fetchPreview(href).then(done))) : fetchPreview(href));
    if (!placeholder.isConnected) return;
    if (!preview) { fallbackFrame(frame, host); frame.removeAttribute("aria-hidden"); placeholder.classList.remove("is-loading"); placeholder.classList.add("is-fallback"); return; }
    // The server never sees a link's #fragment, so its preview comes back without it. A private EPK review link keeps its
    // #token that way (owner 2026-11-23): the card opens the link exactly as it was posted.
    const same = (() => { try { const posted = new URL(href); posted.hash = ""; return posted.href === new URL(preview.url).href; } catch { return false; } })();
    placeholder.replaceWith(card(same ? { ...preview, url: href } : preview));
  }

  const scan = root => {
    if (root?.nodeType !== 1) return;
    if (root.matches(TEXT)) enhance(root);
    root.querySelectorAll(TEXT).forEach(enhance);
  };
  const start = () => {
    scan(document.body);
    new MutationObserver(records => { for (const r of records) { if (r.type === "childList") r.addedNodes.forEach(scan); scan(r.target.closest?.(TEXT)); } })
      .observe(document.body, { childList: true, subtree: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  globalThis.danzstakLinkPreviewCard = card; globalThis.danzstakCleanUrl = cleanUrl;
})();
