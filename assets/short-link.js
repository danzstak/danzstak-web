// danzstak.com/p/<postId> is answered by the Auth API (the post's link preview, then the post). When that answer isn't
// there (an older deploy, the service worker's offline copy, a local preview) the address falls back to this page:
// open the post in Mix instead of leaving the visitor on the landing page.
(() => {
  const match = location.pathname.match(/^\/p\/([a-f0-9-]{36})\/?$/);
  if (match) location.replace(`/feed.html#post-${match[1]}`);
})();
