// danzstak.com/p/<postId> is answered by the Auth API (the post's link preview, then the post). When that answer isn't
// there (an older deploy, the service worker's offline copy, a local preview) the address falls back to this page:
// open the post (post.html: the post for anyone, Mix for a member) instead of leaving the visitor on the landing page.
// danzstak.com/@username (owner 8 Dec 2026, scanning a code: "Opens this page"): Amplify can't match "@" in a path, so
// the address lands here; send it on to the profile's real link, danzstak.com/u/username.
(() => {
  const match = location.pathname.match(/^\/p\/([a-f0-9-]{36})\/?$/);
  if (match) { location.replace(`/post.html?id=${match[1]}`); return; }
  const handle = decodeURIComponent(location.pathname).match(/^\/@([A-Za-z0-9._]{3,24})\/?$/);
  if (handle) location.replace(`/u/${encodeURIComponent(handle[1])}`);
})();
