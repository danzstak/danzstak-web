"use strict";
// GROWTH part 1 (owner 2026-12-06): shared links work for a visitor who isn't signed in. The server half (what a public
// post may show), the wiring (post.html, the Join bar on every public page, old Mix links) and the deploy pieces.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(file, "utf8");

(async () => {
  const { publicPostPreview, publicPostData } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/post-share-preview.mjs")).href);
  const id = "11111111-2222-4333-8444-555555555555";
  const item = { postId: { S: id }, audience: { S: "public" }, content: { S: "See you Friday" }, mediaKey: { S: "users/abc/x.jpg" }, mediaType: { S: "image" }, userEmail: { S: "a@example.com" }, createdAt: { S: "2026-12-06T10:00:00Z" } };
  const data = publicPostData(id, publicPostPreview(item, "Eroticon"));
  assert.deepEqual(Object.keys(data).sort(), ["authorName", "id", "photo", "text", "video"], "only what the preview already shows");
  assert.equal(data.photo, `https://danzstak.com/p/${id}/card.jpg?v=20261206100000`);
  assert.doesNotMatch(JSON.stringify(data), /example\.com|users\/abc|public/, "no email, storage key or audience");
  for (const hidden of [{ audience: { S: "friends" } }, { groupId: { S: "g" } }, { placementRemoved: { BOOL: true } }]) {
    assert.equal(publicPostData(id, publicPostPreview({ ...item, ...hidden }, "Eroticon")), null, `not shown: ${JSON.stringify(hidden)}`);
  }

  const index = read("infrastructure/auth-api/index.mjs");
  assert.match(index, /\\\/share\\\/post\\\/\(\[a-f0-9-\]\{36\}\)\\\/data/, "the /data route is matched before the preview route");
  assert.ok(index.indexOf("postDataMatch") < index.indexOf("postPreviewMatch"));
  assert.match(index, /async function postShareData[\s\S]{0,1200}if \(!publicPostPreview\(item\)\) return missing;/, "the same rule as the preview");
  assert.match(read("aws-deploy-auth-api.ps1"), /"GET \/share\/post\/\{postId\}\/data"/, "the route is deployed");
  assert.match(read("scripts/deploy-smoke.cjs"), /\/share\/post\/00000000-0000-4000-8000-00000000000a\/data/, "and checked after each deploy");

  const post = read("post.html");
  assert.match(post, /<html lang="en" data-join-bar="hold"[^>]*>/);
  assert.doesNotMatch(post, /<script>|style="/, "no inline script or style under the page's CSP");
  assert.match(post, /<meta name="robots" content="noindex">/);
  for (const page of ["post.html", "epk.html", "product.html", "event.html", "shop.html"]) {
    assert.match(read(page), /assets\/join-bar\.js\?v=\d+/, `${page} has the Join bar`);
    assert.match(read(page), /assets\/join-bar\.css\?v=\d+/, `${page} has its style`);
  }
  assert.match(read("epk.html"), /data-join-bar="inline"/, "the EPK keeps its Book bar at the foot");

  const bar = read("assets/join-bar.js");
  for (const language of ["it", "fr", "es"]) for (const key of ["line", "join", "close"]) assert.match(bar, new RegExp(`${language}: \\{[^\\n]*\\b${key}: "`), `${language} ${key}`);
  assert.doesNotMatch(bar, /waitlist|\bwait: "|signup\/status/i, "no waitlist: the bar always says Join (owner 29 Dec 2026)");
  const words = read("assets/public-post.js");
  for (const key of [...post.matchAll(/data-t="([a-z]+)"/g)].map(match => match[1])) for (const language of ["it", "fr", "es"]) assert.match(words, new RegExp(`${language}: \\{[^\\n]*\\b${key}: "`), `${language} ${key}`);

  // Old Mix links (feed.html#post-<id>) opened signed out land on the public post.
  const page = (pathname, hash, search = "") => { const window = {}; new Function("window", "location", "URLSearchParams", read("assets/signed-out.js"))(window, { pathname, hash, search }, URLSearchParams); return window.danzstakSignedOutPage(); };
  assert.equal(page("/feed.html", `#post-${id}`), `post.html?id=${id}`);
  assert.equal(page("/feed.html", "#notifications"), "./");
  assert.equal(page("/profile.html", "", `?member=${id}`), `shop.html?member=${id}`);
  assert.match(read("feed.html"), /<script src="assets\/signed-out\.js\?v=\d+"><\/script>/);
  assert.doesNotMatch(read("feed.html"), /location\.replace\("\.\/"\)/, "Mix's signed-out exits go through danzstakSignedOutPage");
  console.log("Shared links signed out: public post data, post.html, the Join bar on every public page, old Mix links, deploy pieces.");
})().catch(error => { console.error(error); process.exit(1); });
