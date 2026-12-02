"use strict";
// Video framing (owner 2026-12-02, a collage video from Google Photos with black above and below the pictures: "should be
// cropped by the server … looks like a screenshot but its not. danzstak needs to make these edits to maintain the look").
// The author's phone finds flat bars around the picture once (post-poster.js, using photo-trim.js on a few frames) and
// the post keeps the picture's box ("x,y,w,h" as parts of the whole). Here every post video with a box shows only the
// picture: its frame takes the picture's shape (media-fit.js) and the bars fall outside it. The video file is unchanged.
//   danzstakVideoCrop.learn(posts)  remember the boxes of these posts and frame their videos already on the page
//   danzstakVideoCrop.boxFor(video) → { x, y, w, h } | null
//   danzstakVideoCrop.parse("x,y,w,h") → { x, y, w, h } | null
(() => {
  if (globalThis.danzstakVideoCrop) return;
  const boxes = new Map();
  function parse(value) {
    const parts = String(value || "").split(",").map(Number);
    if (parts.length !== 4 || parts.some(n => !Number.isFinite(n) || n < 0 || n > 1)) return null;
    const [x, y, w, h] = parts;
    if (w < 0.2 || h < 0.2 || x + w > 1.0001 || y + h > 1.0001 || (w > 0.999 && h > 0.999)) return null;
    return { x, y, w, h };
  }
  // The stored file's name (users/<owner>/<id>.mp4) is the same in every signed address the app is given.
  const keyOf = src => { try { return decodeURIComponent(new URL(src, location.href).pathname).replace(/^\/+/, ""); } catch { return ""; } };
  function boxFor(video) {
    for (const src of [video.currentSrc, video.getAttribute("src"), video.querySelector("source")?.getAttribute("src")]) {
      const key = src && keyOf(src);
      if (!key) continue;
      for (const [stored, box] of boxes) if (key === stored || key.endsWith("/" + stored)) return box;
    }
    return null;
  }
  // Cover the frame (which has the picture's shape) and slide the bars out of it.
  function frame(video) {
    const box = boxFor(video);
    if (!box) return null;
    const along = (start, size) => size > 0.999 ? 50 : (start / (1 - size)) * 100;
    video.dataset.crop = `${box.x},${box.y},${box.w},${box.h}`;
    video.style.objectFit = "cover";
    video.style.objectPosition = `${along(box.x, box.w).toFixed(2)}% ${along(box.y, box.h).toFixed(2)}%`;
    return box;
  }
  function learn(posts) {
    if (!Array.isArray(posts)) return;
    let added = false;
    for (const post of posts) {
      const box = post?.mediaType === "video" && post.mediaKey ? parse(post.mediaCrop) : null;
      if (box && !boxes.has(post.mediaKey)) { boxes.set(post.mediaKey, box); added = true; }
    }
    if (added) document.querySelectorAll("video[data-fit-watched]").forEach(video => { if (video.readyState >= 1) globalThis.danzstakMediaFit?.refit?.(video); });
  }
  window.addEventListener("danzstak:posts-loaded", event => learn(event.detail?.posts));
  if (Array.isArray(window.danzstakLoadedPosts)) learn(window.danzstakLoadedPosts);
  globalThis.danzstakVideoCrop = { parse, learn, boxFor, frame };
})();
