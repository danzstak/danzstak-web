"use strict";
// Post link previews (owner 2026-11-29: Facebook showed an empty grey "danzstak.com" box for feed.html#post-<id>: "Shares
// are bad need to fix these as well the preview"). Checks the page danzstak.com/p/<id> serves to link crawlers, what a
// post may show to the open web, the Auth API wiring, the Amplify rewrites and that every Share button uses the link.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

(async () => {
  const { postSharePage, publicPostPreview, validPostId, postShareLink } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/post-share-preview.mjs")).href);
  const id = "523da8a3-6a25-44e4-9891-6b799eb3b48e";
  const item = { postId: { S: id }, audience: { S: "public" }, content: { S: "New   vinyl in the shop\ntoday <b>" }, userEmail: { S: "a@example.com" }, mediaKey: { S: "users/abc/photo.jpg" }, mediaType: { S: "image" }, createdAt: { S: "2026-11-28T10:11:12.000Z" } };

  // A Public photo post: author, words, its own photo.
  let post = publicPostPreview(item, "Eroticon");
  assert.deepEqual(post, { authorName: "Eroticon", text: "New vinyl in the shop today <b>", photoKey: "users/abc/photo.jpg", video: false, version: "20261128101112" });
  let page = postSharePage({ id, post });
  assert.equal(page.statusCode, 200);
  assert.match(page.headers["content-type"], /text\/html/);
  assert.match(page.body, /<meta property="og:title" content="Eroticon on DanzStak">/);
  assert.match(page.body, /<meta property="og:description" content="New vinyl in the shop today &lt;b&gt;">/, "the post's words, escaped");
  assert.match(page.body, new RegExp(`<meta property="og:image" content="https://danzstak\\.com/p/${id}/card\\.jpg\\?v=20261128101112">`), "the post's own photo, versioned");
  assert.match(page.body, new RegExp(`<meta property="og:url" content="https://danzstak\\.com/p/${id}">`));
  assert.match(page.body, /<meta name="twitter:card" content="summary_large_image">/);
  assert.doesNotMatch(page.body, /og:image:width/, "no size is claimed for a photo of unknown shape");
  assert.doesNotMatch(page.body, /a@example\.com|users\/abc/, "no email and no storage key in the page");
  assert.match(page.headers["content-security-policy"], /default-src 'none'; script-src 'unsafe-inline'/);
  const script = page.body.match(/<script>([\s\S]*?)<\/script>/)[1];
  let target = ""; new Function("location", script)({ replace: value => { target = value; } });
  assert.equal(target, `/post.html?id=${id}`, "a person lands on the post (post.html: the post for anyone, Mix for a member)");

  // Text only and video: the general card, the post's words.
  post = publicPostPreview({ ...item, mediaKey: undefined, mediaType: undefined }, "Eroticon");
  assert.equal(post.photoKey, "");
  page = postSharePage({ id, post });
  assert.match(page.body, /<meta property="og:image" content="https:\/\/danzstak\.com\/assets\/danzstak-share-card\.jpg">/);
  assert.match(page.body, /<meta property="og:image:width" content="1200">/);
  post = publicPostPreview({ ...item, mediaType: { S: "video" }, content: { S: "" } }, "");
  assert.equal(post.photoKey, ""); assert.equal(post.video, true);
  page = postSharePage({ id, post });
  assert.match(page.body, /<meta property="og:title" content="A post on DanzStak">/);
  assert.match(page.body, /<meta property="og:description" content="A video on DanzStak/);
  // A video with the poster frame its author's phone took (owner 2026-11-30: "thats not the post"): that frame is the picture.
  const posterKey = "users/0123456789abcdef01234567/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee.jpg";
  post = publicPostPreview({ ...item, mediaKey: { S: "users/0123456789abcdef01234567/11111111-2222-4333-8444-555555555555.mov" }, mediaType: { S: "video" }, posterKey: { S: posterKey } }, "Eroticon");
  assert.equal(post.photoKey, posterKey); assert.equal(post.video, true);
  page = postSharePage({ id, post });
  assert.match(page.body, new RegExp(`<meta property="og:image" content="https://danzstak\\.com/p/${id}/card\\.jpg\\?v=\\d+">`), "a video post's link shows its own frame");
  assert.doesNotMatch(page.body, /danzstak-share-card/);
  assert.equal(publicPostPreview({ ...item, mediaType: { S: "video" }, posterKey: { S: "users/x/../secret.jpg" } }, "").photoKey, "", "a poster key that isn't an upload is ignored");
  assert.equal(publicPostPreview({ ...item, mediaType: { S: "video" }, posterKey: { S: posterKey }, audience: { S: "friends" } }, ""), null, "a Friends video shows nothing");
  assert.equal(publicPostPreview({ ...item, content: { S: "x".repeat(400) } }, "").text.length, 300, "long posts are cut");

  // Anything that isn't Public shows nothing, and looks exactly like a post that doesn't exist.
  for (const hidden of [{ ...item, audience: { S: "friends" } }, { ...item, audience: { S: "private" } }, { ...item, audience: { S: "group" } }, { ...item, groupId: { S: "g1" } }, { ...item, placementRemoved: { BOOL: true } }, { ...item, audience: undefined }, null, undefined, {}]) {
    assert.equal(publicPostPreview(hidden, "Eroticon"), null);
  }
  const missing = postSharePage({ id, post: null });
  assert.match(missing.body, /<meta property="og:title" content="DanzStak \| The Digital Clubhouse">/);
  assert.match(missing.body, /danzstak-share-card\.jpg/);
  assert.doesNotMatch(missing.body, /Eroticon|vinyl|card\.jpg\?v=/);
  assert.equal(postSharePage({ id, post: null }).body, missing.body);

  assert.ok(validPostId(id)); assert.ok(!validPostId("../x")); assert.ok(!validPostId("523DA8A3-6a25-44e4-9891-6b799eb3b48e"));
  assert.equal(postShareLink(id), `https://danzstak.com/p/${id}`);

  // The Auth API: the route, its handler's guards, the deploy script's routes and the smoke check.
  const api = read("infrastructure/auth-api/index.mjs");
  assert.match(api, /path\.match\(\/\^\\\/share\\\/post\\\/\(\[a-f0-9-\]\{36\}\)\(\\\/card\)\?\\\/\?\$\/\)/);
  const handler = api.slice(api.indexOf("async function postSharePreview("), api.indexOf("// Task 20: the small"));
  assert.match(handler, /const post = publicPostPreview\(item\);\s+if \(!post\?\.photoKey\) return notFound;/, "the photo is served only for a post that may show");
  assert.match(handler, /POST_CARD_MAX_BYTES/); assert.match(handler, /image\\\/\(jpeg\|png\|webp\|gif\)/);
  assert.doesNotMatch(handler, /signedMediaUrl|getAuthenticatedUser/, "no signed link is handed out and no session is read");
  // The poster frame on the server: only the author's own upload, only on a video, set once, checked in storage, sent
  // with the post, and removed with it.
  assert.match(api, /if \(posterKey && \(mediaType !== "video" \|\| sharedSource \|\| facebookImport \|\| typeof posterKey !== "string" \|\| ![^\n]*\.test\(posterKey\) \|\| !posterKey\.startsWith\(`users\/\$\{ownerPrefix\}\/`\)\)\)/);
  assert.match(api, /\.\.\.\(posterKey \? \{ posterKey: \{ S: posterKey \} \} : \{\}\)/);
  const edit = api.slice(api.indexOf("async function updateSecurePost("), api.indexOf("async function updateSecurePost(") + 9000);
  const posterEdit = edit.slice(edit.indexOf('hasOwnProperty.call(data, "posterKey")'), edit.indexOf('hasOwnProperty.call(data, "commentPolicy")'));
  assert.ok(edit.indexOf("Only the owner can edit this post.") < edit.indexOf('hasOwnProperty.call(data, "posterKey")'), "only the author reaches the poster change");
  assert.match(posterEdit, /mediaType\?\.S !== "video"/); assert.match(posterEdit, /!data\.posterKey\.startsWith\(`users\/\$\{ownerPrefix\}\/`\)/);
  assert.match(posterEdit, /if \(found\.Item\.posterKey\?\.S\) return \{ statusCode: 200[^\n]*updated: false/, "a post's poster is set once");
  assert.match(posterEdit, /HeadObjectCommand/); assert.match(posterEdit, /POST_CARD_MAX_BYTES/);
  assert.match(api, /posterUrl: [^\n]*\.test\(item\.posterKey\?\.S \|\| ""\) \? signedMediaUrl\(item\.posterKey\.S, 3600\) : ""/);
  assert.match(api, /runCleanup\(\[\.\.\.postMedia, \.\.\.posterMedia\]\.map\(key => \(\) => s3\.send\(new DeleteObjectCommand/, "Delete everywhere removes the poster too");
  // The phone: loaded in Mix, kept by the service worker, acts only on your own video without a poster.
  assert.match(read("feed.html"), /assets\/post-poster\.js\?v=\d+" defer/); assert.ok(read("service-worker.js").includes('"/assets/post-poster.js"'));
  const poster = read("assets/post-poster.js");
  assert.match(poster, /post\.mediaType === "video" && post\.mediaUrl && \(!post\.posterUrl \|\| post\.mediaCrop === undefined\) && !post\.sharedPostId/); assert.match(poster, /post\.isOwner === true \|\| published\.has/);
  assert.match(poster, /answer\.updated !== true\) \{ discard\(key\)/, "a poster the server didn't keep is given back");
  assert.match(poster, /saveData === true/, "not on data saver");
  // The live check keeps the preview from breaking quietly (owner 2026-11-30: "dont mess the preview up again"): it reads
  // post links like Facebook's crawler every 30 minutes and after every push, and judges the real page this module makes.
  const { postVerdict } = require("./scripts/verify-share-preview.cjs");
  const videoPost = publicPostPreview({ ...item, mediaKey: { S: "users/0123456789abcdef01234567/11111111-2222-4333-8444-555555555555.mov" }, mediaType: { S: "video" }, posterKey: { S: posterKey } }, "Eroticon");
  assert.equal(postVerdict(id, postSharePage({ id, post: videoPost }).body).state, "own-picture");
  assert.equal(postVerdict(id, postSharePage({ id, post: publicPostPreview(item, "Eroticon") }).body).state, "own-picture", "a photo post");
  assert.equal(postVerdict(id, postSharePage({ id, post: publicPostPreview({ ...item, mediaType: { S: "video" } }, "Eroticon") }).body).state, "no-picture", "a video without its frame is caught");
  assert.equal(postVerdict(id, postSharePage({ id, post: null }).body).state, "general");
  assert.equal(postVerdict(id, "<html><body>the app page</body></html>").state, "not-served", "a lost Amplify rewrite is caught");
  const reference = JSON.parse(read("scripts/live-preview-posts.json")).posts;
  assert.ok(reference.length >= 1 && reference.every(post => validPostId(post.id)));
  assert.match(read("scripts/verify-share-preview.cjs"), /await checkPostLinks\(robots\);/);
  assert.match(read(".github/workflows/live-check.yml"), /verify-share-preview\.cjs/);
  const deploy = read("aws-deploy-auth-api.ps1");
  assert.match(deploy, /"GET \/share\/post\/\{postId\}", "GET \/share\/post\/\{postId\}\/card"/);
  assert.match(read("scripts/deploy-smoke.cjs"), /\/share\/post\/00000000-0000-4000-8000-00000000000a/);

  // Amplify: /p/<id> before the catch-all.
  const rules = JSON.parse(read("infrastructure/amplify-custom-rules.json"));
  const at = source => rules.findIndex(rule => rule.source === source);
  for (const [source, target] of [["/p/<id>/card.jpg", "https://api.danzstak.com/share/post/<id>/card"], ["/p/<id>", "https://api.danzstak.com/share/post/<id>"], ["/p/<id>/", "https://api.danzstak.com/share/post/<id>"]]) {
    assert.ok(at(source) >= 0 && at(source) < at("/<*>"), `${source} comes before the catch-all`);
    assert.equal(rules[at(source)].target, target); assert.equal(rules[at(source)].status, "200");
  }
  assert.ok(at("/p/<id>/card.jpg") < at("/p/<id>"));

  // The app: every Share button hands out the short link; the landing page forwards it while the rewrite isn't there.
  assert.match(read("assets/post-sharing.js"), /new URL\('\/p\/' \+ encodeURIComponent\(post\.dataset\.postId\), location\.origin\)/);
  assert.match(read("assets/media-actions.js"), /new URL\(`\/p\/\$\{encodeURIComponent\(post\.postId\)\}`, location\.origin\)/);
  for (const file of ["assets/post-sharing.js", "assets/media-actions.js"]) assert.doesNotMatch(read(file).replace(/original\.href = 'feed\.html#post-'/, ""), /url[^;\n]*feed\.html[^;\n]*post-/, `${file}: no fragment link is shared`);
  assert.match(read("index.html"), /<script src="\/assets\/short-link\.js\?v=\d+"><\/script>/, "an absolute path: the page is served at /p/<id>");
  const forward = pathname => { let to = ""; new Function("location", read("assets/short-link.js"))({ pathname, replace: value => { to = value; } }); return to; };
  // danzstak.com/@username lands on this page (Amplify can't match "@"): it goes on to /u/username; anything else stays.
  assert.equal(forward("/@sigmund"), "/u/sigmund");
  assert.equal(forward("/@dj.night_shift/"), "/u/dj.night_shift");
  assert.equal(forward("/%40sigmund"), "/u/sigmund");
  assert.equal(forward("/@a"), "", "too short is not a username");
  assert.equal(forward("/@sig/mund"), "", "one path piece only");
  assert.equal(forward("/@<script>"), "");
  assert.equal(forward(`/p/${id}`), `/post.html?id=${id}`);
  assert.equal(forward(`/p/${id}/`), `/post.html?id=${id}`);
  assert.equal(forward("/"), ""); assert.equal(forward("/p/nope"), "");
  // 5a8 (owner 2026-11-30: "this needs to look more pro"): the Share box is one kit sheet with no browser dropdowns.
  {
    const fs2 = require("node:fs"), sharing = fs2.readFileSync("assets/post-sharing.js", "utf8"), icons = require("./tools/ui-kit/icons.json").icons, sprite = fs2.readFileSync("assets/icons.svg", "utf8");
    assert.match(sharing, /window\.danzstakSheet\.open\(\{ title: t\('Share'\)/); assert.doesNotMatch(sharing, /createElement\('select'\)/, "pills, not dropdowns");
    for (const name of ["link", "mail"]) { assert.ok(icons.includes(name)); assert.ok(sprite.includes(`id="${name}"`), `${name} is in the sprite`); }
    for (const page of ["feed.html", "profile.html"]) assert.match(fs2.readFileSync(page, "utf8"), /assets\/post-share\.css\?v=\d+/);
    assert.ok(fs2.readFileSync("service-worker.js", "utf8").includes('"/assets/post-share.css"'));
    const words = fs2.readFileSync("assets/i18n.js", "utf8");
    for (const word of ["Condividi in Your Mix", "Partager dans Your Mix", "Compartir en Your Mix", "Link copiato"]) assert.ok(words.includes(`"${word}"`), word);
  }
  console.log("post share preview: ok");
})().catch(error => { console.error(error); process.exit(1); });
