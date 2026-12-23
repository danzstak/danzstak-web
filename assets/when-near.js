"use strict";
// Work for a post waits until the post is near the screen, and at most four go to the server at once. Mix and a profile used to
// ask for the likes and comments of every post the moment it opened: over a hundred requests in one second from one phone, so the
// server turned others away, Sigmund among them (owner's phone, 2026-12-23: "Sigmund isn't available right now").
// The margin is one screen (owner, same day: "need to set prefetch margin in the scroll to slow the calls to the
// api"), and a post flicked past before its turn doesn't ask: it waits until it is near again.
// Not less than a screen: a post with comments grows about 290px when they arrive, and half a screen let that happen in view, so
// the page moved under the finger (video-rail-comments.cjs: the tap on The Roll landed on the tab bar).
(() => {
  const AT_ONCE = 4, SETTLE = 150, jobs = new Map(), near = new Set();
  let running = 0, timer = 0, moved = -SETTLE;
  addEventListener("scroll", () => { moved = performance.now(); }, { passive: true, capture: true });
  const next = () => {
    timer = 0;
    for (const node of near) {
      if (running >= AT_ONCE) return;
      const job = jobs.get(node);
      near.delete(node); jobs.delete(node); seen?.unobserve(node);
      if (!job || !node.isConnected) continue;
      running += 1;
      Promise.resolve().then(job).catch(() => {}).finally(() => { running -= 1; next(); });
    }
  };
  // While the page is scrolling, wait for it to settle. Standing still, ask at once: a post that fills in late moves what is
  // under it just as someone taps.
  const soon = () => { if (!timer) timer = setTimeout(next, performance.now() - moved < SETTLE ? SETTLE : 0); };
  const seen = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) if (isIntersecting) near.add(target); else near.delete(target);
    if (near.size) soon();
  }, { rootMargin: "100% 0px" }) : null;
  window.danzstakWhenNear = (node, job) => { jobs.set(node, job); if (seen) seen.observe(node); else { near.add(node); soon(); } };
})();
