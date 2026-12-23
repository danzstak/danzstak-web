"use strict";
// Work for a post waits until the post is near the screen, and at most four go to the server at once. Mix and a profile used to
// ask for the likes and comments of every post the moment it opened: over a hundred requests in one second from one phone, so the
// server turned others away, Sigmund among them (owner's phone, 2026-12-23: "Sigmund isn't available right now").
(() => {
  const AT_ONCE = 4, jobs = new WeakMap(), queue = [];
  let running = 0;
  const next = () => {
    while (running < AT_ONCE && queue.length) {
      running += 1;
      Promise.resolve().then(queue.shift()).catch(() => {}).finally(() => { running -= 1; next(); });
    }
  };
  const add = job => { queue.push(job); next(); };
  const seen = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) if (isIntersecting) { seen.unobserve(target); const job = jobs.get(target); jobs.delete(target); if (job) add(job); }
  }, { rootMargin: "700px 0px" }) : null;
  window.danzstakWhenNear = (node, job) => { if (!seen) { add(job); return; } jobs.set(node, job); seen.observe(node); };
})();
