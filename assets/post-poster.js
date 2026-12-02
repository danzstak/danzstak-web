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
  function frameOf(src, timeoutMs = 20000, box = null) {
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
          const fullWidth = video.videoWidth, fullHeight = video.videoHeight;
          if (!fullWidth || !fullHeight) return finish(new Error("no frame"));
          const sx = box ? Math.round(box.x * fullWidth) : 0, sy = box ? Math.round(box.y * fullHeight) : 0;
          const width = box ? Math.round(box.w * fullWidth) : fullWidth, height = box ? Math.round(box.h * fullHeight) : fullHeight;
          const scale = Math.min(1, LONGEST / Math.max(width, height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(2, Math.round(width * scale)); canvas.height = Math.max(2, Math.round(height * scale));
          canvas.getContext("2d").drawImage(video, sx, sy, width, height, 0, 0, canvas.width, canvas.height);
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

  // Video framing (owner 2026-12-02: "should be cropped … danzstak needs to make these edits to maintain the look"): seven
  // frames across the video; flat bars that every frame with a picture shares (photo-trim.js, the photo rule) are cut.
  // Black frames (fades) are skipped; one frame with a picture to the edge, or too few frames to be sure, means "none".
  function barsOf(src, timeoutMs = 30000) {
    const trim = globalThis.danzstakPhotoTrim;
    if (!trim) return Promise.reject(new Error("no detector"));
    return new Promise((resolve, reject) => {
      const video = document.createElement("video"), boxes = [];
      let settled = false, step = 0, full = false, canvas, context, sw = 0, sh = 0;
      const marks = [0.05, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95];
      const finish = (error, value) => {
        if (settled) return;
        settled = true; clearTimeout(timer);
        video.removeAttribute("src"); try { video.load(); } catch { /* already gone */ }
        if (error) reject(error); else resolve(value);
      };
      const timer = setTimeout(() => finish(new Error("framing timeout")), timeoutMs);
      const decide = () => {
        if (full || boxes.length < 3) return finish(null, "none");
        // With five or more frames one odd frame (a first frame still drawing, a flash) is let go on each side.
        const spare = boxes.length >= 5 ? 1 : 0, low = values => values.sort((m, n) => m - n)[spare], high = values => values.sort((m, n) => n - m)[spare];
        const left = low(boxes.map(b => b.x)), top = low(boxes.map(b => b.y));
        const right = high(boxes.map(b => b.x + b.width)), bottom = high(boxes.map(b => b.y + b.height));
        const cut = v => Math.floor(v * 10000) / 10000, grow = v => Math.ceil(v * 10000) / 10000;
        const x = cut(left / sw), y = cut(top / sh), w = Math.min(1 - x, grow((right - left) / sw)), h = Math.min(1 - y, grow((bottom - top) / sh));
        finish(null, w > 0.97 && h > 0.97 ? "none" : `${x},${y},${+w.toFixed(4)},${+h.toFixed(4)}`);
      };
      const look = () => {
        try {
          context.drawImage(video, 0, 0, sw, sh);
          const rgba = context.getImageData(0, 0, sw, sh).data;
          let low = 255 * 3, high = 0;
          for (let p = 0; p < rgba.length; p += 16) { const v = rgba[p] + rgba[p + 1] + rgba[p + 2]; if (v < low) low = v; if (v > high) high = v; }
          if (high - low > 60) { const box = trim.find(rgba, sw, sh, { screenshot: false }); if (box) boxes.push(box); else full = true; }
        } catch (error) { return finish(error); }
        next();
      };
      const next = () => {
        if (full || step >= marks.length) return decide();
        const at = marks[step++] * (Number.isFinite(video.duration) ? video.duration : 0);
        video.addEventListener("seeked", look, { once: true });
        try { video.currentTime = at; } catch { finish(new Error("cannot seek")); }
      };
      video.muted = true; video.playsInline = true; video.preload = "auto"; video.crossOrigin = "anonymous";
      video.addEventListener("error", () => finish(new Error("video unreadable")), { once: true });
      video.addEventListener("loadeddata", () => {
        if (!video.videoWidth || !video.videoHeight) return finish(new Error("no frame"));
        sw = Math.min(360, video.videoWidth); sh = Math.max(1, Math.round(video.videoHeight * sw / video.videoWidth));
        canvas = document.createElement("canvas"); canvas.width = sw; canvas.height = sh;
        context = canvas.getContext("2d", { willReadFrequently: true });
        // A recording without its length written (some phones, browser recordings): seek far once and the browser learns it.
        if (Number.isFinite(video.duration)) return next();
        video.addEventListener("seeked", () => { if (Number.isFinite(video.duration)) next(); else finish(null, "none"); }, { once: true });
        try { video.currentTime = 1e101; } catch { finish(null, "none"); }
      }, { once: true });
      video.src = src;
    });
  }

  // From a stored video: read it straight when the browser lets the page see its pixels; when an earlier plain copy in
  // the browser's cache gets in the way, fetch a fresh one and read that.
  async function frameOfStored(url, read = frameOf) {
    if (url.startsWith("blob:")) return read(url);
    try { return await read(url); } catch { /* try a fresh copy below */ }
    const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "reload" });
    if (!response.ok || Number(response.headers.get("content-length") || 0) > MAX_FETCH_BYTES) throw new Error("video unavailable");
    const local = URL.createObjectURL(await response.blob());
    try { return await read(local); } finally { URL.revokeObjectURL(local); }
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

  const patch = body => fetch(`${API}/secure-posts/${encodeURIComponent(body.postId)}`, { method: "PATCH", credentials: "include", headers: json, body: JSON.stringify(body.change) }).catch(() => null);

  // The picture's box first (once per video), then the poster frame cut to it.
  async function frameVideo(post) {
    if (post.mediaCrop !== undefined) return;
    const crop = await frameOfStored(String(post.mediaUrl), barsOf);
    const saved = await patch({ postId: post.postId, change: { mediaCrop: crop } });
    const answer = saved ? await saved.json().catch(() => ({})) : {};
    if (!saved?.ok || answer.updated !== true) return;
    post.mediaCrop = crop;
    globalThis.danzstakVideoCrop?.learn([post]);
  }

  async function give(post) {
    try { await frameVideo(post); } catch { /* framing is a nicety: the poster still comes */ }
    if (post.posterUrl) return true;
    const box = globalThis.danzstakVideoCrop?.parse(post.mediaCrop) || null;
    const blob = await frameOfStored(String(post.mediaUrl), src => frameOf(src, 20000, box));
    const key = await upload(blob);
    const saved = await patch({ postId: post.postId, change: { posterKey: key } });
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

  const wants = post => post && /^[a-f0-9-]{36}$/.test(String(post.postId || "")) && post.mediaType === "video" && post.mediaUrl && (!post.posterUrl || post.mediaCrop === undefined) && !post.sharedPostId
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
  window.danzstakPostPoster = { frameOf, barsOf, consider };
})();
