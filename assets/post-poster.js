"use strict";
// A video post's poster frame (owner 2026-11-30, his shared video showing the general DanzStak card on Facebook:
// "thats not the post"). A link preview needs a picture, and a video has none, so the author's own phone takes one
// frame from the video and keeps it with the post: right after posting, and, for a video posted before this existed,
// the first time its author sees it in Mix. Nothing is shown and nothing is asked; if it can't be done, the post is
// exactly as it was.
(() => {
  const API = "https://api.danzstak.com";
  const LONGEST = 1280, QUALITY = 0.82, MAX_PER_VISIT = 3, MAX_FETCH_BYTES = 200 * 1024 * 1024;
  const json = { "Content-Type": "application/json" };
  const tried = new Set(), published = new Set();
  let busy = false, done = 0;
  const queue = [];

  const remembered = () => { try { return new Set(JSON.parse(sessionStorage.getItem("danzstak_poster_tried") || "[]")); } catch { return new Set(); } };
  const remember = id => { try { const all = remembered(); all.add(id); sessionStorage.setItem("danzstak_poster_tried", JSON.stringify([...all].slice(-200))); } catch { /* private window */ } };

  // One frame of the video at src (a blob: address or a CORS-readable one), as a JPEG no longer than 1280px a side.
  function frameOf(src, timeoutMs = 20000) {
    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      let settled = false;
      const finish = (error, blob) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        video.removeAttribute("src"); try { video.load(); } catch { /* already gone */ }
        if (error) reject(error); else resolve(blob);
      };
      const timer = setTimeout(() => finish(new Error("poster timeout")), timeoutMs);
      const draw = () => {
        try {
          const width = video.videoWidth, height = video.videoHeight;
          if (!width || !height) return finish(new Error("no frame"));
          const scale = Math.min(1, LONGEST / Math.max(width, height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(2, Math.round(width * scale)); canvas.height = Math.max(2, Math.round(height * scale));
          canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(blob => blob && blob.size > 500 ? finish(null, blob) : finish(new Error("empty frame")), "image/jpeg", QUALITY);
        } catch (error) { finish(error); }
      };
      video.muted = true; video.playsInline = true; video.preload = "auto"; video.crossOrigin = "anonymous";
      video.addEventListener("error", () => finish(new Error("video unreadable")), { once: true });
      video.addEventListener("loadeddata", () => {
        // A second in (or a tenth of a short clip): the very first frame is often black.
        const at = Math.min(1, (Number.isFinite(video.duration) ? video.duration : 0) / 10);
        if (at <= 0.01) return draw();
        video.addEventListener("seeked", draw, { once: true });
        try { video.currentTime = at; } catch { draw(); }
      }, { once: true });
      video.src = src;
    });
  }

  // From a stored video: read it straight when the browser lets the page see its pixels; when an earlier plain copy in
  // the browser's cache gets in the way, fetch a fresh one and read that.
  async function frameOfStored(url) {
    if (url.startsWith("blob:")) return frameOf(url);
    try { return await frameOf(url); } catch { /* try a fresh copy below */ }
    const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "reload" });
    if (!response.ok || Number(response.headers.get("content-length") || 0) > MAX_FETCH_BYTES) throw new Error("video unavailable");
    const local = URL.createObjectURL(await response.blob());
    try { return await frameOf(local); } finally { URL.revokeObjectURL(local); }
  }

  const discard = key => fetch(API + "/stories", { method: "POST", credentials: "include", keepalive: true, headers: json, body: JSON.stringify({ action: "discard", mediaKey: key }) }).catch(() => {});

  async function upload(blob) {
    const ticketResponse = await fetch(API + "/stories", { method: "POST", credentials: "include", headers: json, body: JSON.stringify({ contentType: "image/jpeg", purpose: "post" }) });
    const ticket = await ticketResponse.json().catch(() => ({}));
    if (!ticketResponse.ok || !ticket.uploadUrl || !ticket.mediaKey || ticket.mediaType !== "image") throw new Error("poster upload could not start");
    const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "Content-Type": "image/jpeg" }, body: blob });
    if (!put.ok) { discard(ticket.mediaKey); throw new Error("poster upload failed"); }
    return ticket.mediaKey;
  }

  async function give(post) {
    const blob = await frameOfStored(String(post.mediaUrl));
    const key = await upload(blob);
    const saved = await fetch(`${API}/secure-posts/${encodeURIComponent(post.postId)}`, { method: "PATCH", credentials: "include", headers: json, body: JSON.stringify({ posterKey: key }) }).catch(() => null);
    const answer = saved ? await saved.json().catch(() => ({})) : {};
    // Kept only when the server says so; anything else (an older server, a post that already has one) gives it back.
    if (!saved?.ok || answer.updated !== true) { discard(key); return false; }
    post.posterUrl = URL.createObjectURL(blob);
    return true;
  }

  async function work() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length && done < MAX_PER_VISIT) {
        const post = queue.shift();
        done++; remember(post.postId);
        try { await give(post); } catch { /* the post stays as it was */ }
      }
    } finally { busy = false; }
  }

  const wants = post => post && /^[a-f0-9-]{36}$/.test(String(post.postId || "")) && post.mediaType === "video" && post.mediaUrl && !post.posterUrl && !post.sharedPostId
    && (post.isOwner === true || published.has(post.postId));

  function consider(posts) {
    if (!Array.isArray(posts) || navigator.connection?.saveData === true) return;
    const before = remembered();
    for (const post of posts) {
      if (!wants(post) || tried.has(post.postId)) continue;
      tried.add(post.postId);
      // A video just posted is always done; an older one is tried once per visit.
      if (before.has(post.postId) && !published.has(post.postId)) continue;
      if (published.has(post.postId)) queue.unshift(post); else queue.push(post);
    }
    if (queue.length) (window.requestIdleCallback || (run => setTimeout(run, 800)))(() => { void work(); });
  }

  window.addEventListener("danzstak:post-published", event => { const id = event.detail?.postId; if (id) { published.add(id); done = Math.min(done, MAX_PER_VISIT - 1); } });
  window.addEventListener("danzstak:posts-loaded", event => consider(event.detail?.posts));
  if (Array.isArray(window.danzstakLoadedPosts)) consider(window.danzstakLoadedPosts);
  window.danzstakPostPoster = { frameOf, consider };
})();
