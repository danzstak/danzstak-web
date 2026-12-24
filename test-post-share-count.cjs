"use strict";
// Owner 13 Dec 2026: "I have shared this a couple of times and the share count doesn't go up". Nothing counted a share:
// the Share button read a data-share-count that nothing ever set, and the server never counted or sent one.
// Checks:
// - POST /post-views with "share" counts a share outside DanzStak once per member, post, place and day, on Public posts
//   only, with a hashed member key and a 90-day expiry; an unknown place is refused; a plain view still counts a view;
// - a share inside DanzStak adds one to the original post, after the share itself is written, and never fails the share;
// - the post list sends shareCount, the feed, Tribe and profile renderers keep it on the post, and the Share button's
//   number follows it;
// - the share sheet records each place (every network, Email, Copy link, More; the link-copying outbound button as a
//   copied link, so the server never names that app) and shows the server's count.
const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict"), crypto = require("node:crypto");
// The runner may check files out with CRLF line ends: every file is read with LF ends, as the browser and node see the code.
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n?/g, "\n");
const source = read("infrastructure/auth-api/index.mjs");

let viewer = "viewer", post = { userId: { S: "owner" }, audience: { S: "public" } }, shares = 0, views = 0;
const seen = new Map(), updates = [];
class TransactWriteItemsCommand { constructor(input) { this.input = input; } }
class GetItemCommand { constructor(input) { this.input = input; } }
const context = vm.createContext({
  memberDash: { bump: async () => {} }, Date, Set, process: { env: { POST_VIEWS_TABLE: "views" } },
  allowedOrigins: new Set(["https://danzstak.com"]), corsHeaders: () => ({}), getAuthenticatedUser: async () => viewer,
  parseJsonBody: event => JSON.parse(event.body), postForEngagement: async () => post ? { post } : { statusCode: 403, error: "Private" },
  postsTable: "posts", sha256: value => crypto.createHash("sha256").update(value).digest("hex"), now: () => 1000,
  TransactWriteItemsCommand, GetItemCommand,
  db: { send: async command => {
    const input = command.input;
    if (command instanceof TransactWriteItemsCommand) {
      const item = input.TransactItems[0].Put.Item, update = input.TransactItems[1].Update;
      assert.equal(update.ConditionExpression, "attribute_exists(postId)");
      assert.equal(item.expiresAt.N, String(1000 + 90 * 86400));
      assert.ok(!item.viewerKey.S.includes(viewer), "the member's id is never stored as the key");
      updates.push(update.UpdateExpression);
      if (seen.has(item.viewerKey.S)) throw Object.assign(Error("duplicate"), { name: "TransactionCanceledException", CancellationReasons: [{ Code: "ConditionalCheckFailed" }, { Code: "None" }] });
      seen.set(item.viewerKey.S, item);
      if (/shareCount/.test(update.UpdateExpression)) shares++; else views++;
      return {};
    }
    return input.TableName === "views" ? { Item: seen.get(input.Key.viewerKey.S) } : { Item: { shareCount: { N: String(shares) }, viewCount: { N: String(views) } } };
  } }
});
vm.runInContext(source.slice(source.indexOf("// Owner 13 Dec 2026: \"I have shared this"), source.indexOf("async function setReaction(")), context);
vm.runInContext(source.slice(source.indexOf("async function recordPostView("), source.indexOf("// Owner 13 Dec 2026: \"I have shared this")), context);
const call = body => context.recordPostView({ headers: { origin: "https://danzstak.com" }, body: JSON.stringify(body) });
const json = async body => { const response = await call(body); return { status: response.statusCode, ...JSON.parse(response.body) }; };

(async () => {
  let result = await json({ postId: "post-one", share: "facebook" });
  assert.deepEqual([result.status, result.shareCount, result.recorded], [200, 1, true], "a Facebook share counts");
  assert.ok([...seen.keys()][0].startsWith("share#") && [...seen.keys()][0].includes("#facebook#"), "the share key names the place, apart from views");
  assert.equal(updates.at(-1), "ADD shareCount :one");
  result = await json({ postId: "post-one", share: "facebook" });
  assert.deepEqual([result.shareCount, result.recorded], [1, false], "a second Facebook tap the same day is not a second share");
  result = await json({ postId: "post-one", share: "whatsapp" });
  assert.deepEqual([result.shareCount, result.recorded], [2, true], "another place counts");
  viewer = "another"; result = await json({ postId: "post-one", share: "facebook" });
  assert.equal(result.shareCount, 3, "another member's share counts");
  viewer = "owner"; result = await json({ postId: "post-one", share: "link" });
  assert.deepEqual([result.shareCount, result.recorded], [4, true], "the poster's own share counts");
  for (const place of ["x", "threads", "bluesky", "telegram", "reddit", "mastodon", "email", "more"]) assert.equal((await call({ postId: "post-one", share: place })).statusCode, 200, place);
  for (const place of ["myspace", "", 7, null]) assert.equal((await call({ postId: "post-one", share: place })).statusCode, 400, `unknown place ${place}`);
  post = { userId: { S: "owner" }, audience: { S: "friends" } };
  assert.equal((await call({ postId: "post-one", share: "facebook" })).statusCode, 403, "a Friends post is not shared outside DanzStak");
  post = { userId: { S: "owner" }, audience: { S: "public" }, groupId: { S: "tribe" } };
  assert.equal((await call({ postId: "post-one", share: "facebook" })).statusCode, 403, "a Tribe post is not shared outside DanzStak");
  post = null; assert.equal((await call({ postId: "post-one", share: "facebook" })).statusCode, 403, "a post the member cannot see");
  result = await json({ postId: "nv-abcdefghijk", share: "facebook" });
  assert.deepEqual([result.status, result.shareCount, result.recorded], [200, 0, false], "a news video is not counted");
  post = { userId: { S: "owner" }, audience: { S: "public" } }; viewer = "viewer";
  const before = views; result = await json({ postId: "post-one" });
  assert.equal(views, before + 1, "a plain view still counts as a view"); assert.equal(updates.at(-1), "ADD viewCount :one");
  viewer = null; assert.equal((await call({ postId: "post-one", share: "facebook" })).statusCode, 401, "signed out");
  assert.equal((await context.recordPostView({ headers: { origin: "https://evil.example" }, body: JSON.stringify({ postId: "post-one", share: "facebook" }) })).statusCode, 403, "another site");

  // A share inside DanzStak adds one to the original, after the share itself is written, and never fails the share.
  const put = source.indexOf("else await db.send(new PutItemCommand(putPost));"), inside = source.indexOf("  if (sharedSource) {\n    try { await db.send(new UpdateItemCommand({ TableName: postsTable, Key: { postId: { S: sharedSource.postId.S } }, UpdateExpression: \"ADD shareCount :one\"");
  assert.ok(put > 0 && inside > put, "the original's count goes up after the share post is written");
  assert.match(source.slice(inside, inside + 700), /catch \(error\) \{ console\.error\("Share count could not be added"/, "a count that cannot be written never fails the share");
  assert.match(source, /viewCount: Math\.max\(0,Number\(item\.viewCount\?\.N \|\| 0\)\),\n {6}shareCount: Math\.max\(0,Number\(item\.shareCount\?\.N \|\| 0\)\),/, "the post list sends shareCount");

  // The renderers keep the count on the post before the Share button is drawn, and the number follows it.
  for (const file of ["feed.html", "assets/feed-enhancements.js", "assets/profile-editor.js"])
    assert.match(read(file), /article\.dataset\.shareCount = String\(Math\.max\(0, Number\(post\.shareCount\) \|\| 0\)\);/, `${file} keeps the server's share count`);
  const enhancements = read("assets/feed-enhancements.js");
  assert.match(enhancements, /new MutationObserver\(\(\) => \{ shareCount\.textContent = String\(Math\.max\(0, Number\(post\.dataset\.shareCount\) \|\| 0\)\); \}\)\.observe\(post, \{ attributes: true, attributeFilter: \["data-share-count"\] \}\)/, "the Share button's number follows data-share-count");

  // The share sheet records every place and shows the server's count.
  const sheet = read("assets/post-sharing.js");
  assert.match(sheet, /shareFetch\('\/post-views', \{ method: 'POST', credentials: 'include', headers: \{ 'Content-Type': 'application\/json' \}, body: JSON\.stringify\(\{ postId, share: place \}\) \}\)/);
  assert.match(sheet, /sfs\.addEventListener\('click', \(\) => \{\n\s+record\('link'\);/, "the link-copying outbound button counts as a copied link");
  assert.match(sheet, /a\.addEventListener\('click', \(\) => record\(name\.toLowerCase\(\)\)\)/);
  assert.match(sheet, /mail\.addEventListener\('click', \(\) => record\('email'\)\)/);
  assert.match(sheet, /navigator\.share\(\{ title: 'DanzStak', text, url: link\(\) \}\)\.then\(\(\) => record\('more'\)\)/, "More counts only when the phone's share went through");
  assert.match(sheet, /recordShare\(post\.dataset\.postId, 'link'\)/);
  assert.match(sheet, /record: place => recordShare\(post\.dataset\.postId, place\)/, "every button in the post's row counts on that post");
  const places = [...source.match(/const POST_SHARE_PLACES = new Set\(\[([^\]]+)\]\)/)[1].matchAll(/"([a-z]+)"/g)].map(m => m[1]);
  const networks = [...sheet.matchAll(/^\s+\['([A-Za-z]+)', '/gm)].map(m => m[1].toLowerCase());
  assert.ok(networks.length >= 8 && networks.every(name => places.includes(name)), `every network button is a place the server counts (${networks})`);
  const rail = read("assets/media-actions.js");
  assert.match(rail, /globalThis\.danzstakRecordShare\?\.\(post\.postId, "more"\)/); assert.match(rail, /globalThis\.danzstakRecordShare\?\.\(post\.postId, "link"\)/);
  console.log("Post share count checks passed: once per member, post, place and day; Public only; inside shares count on the original; the count reaches the Share button.");
})().catch(error => { console.error(error); process.exitCode = 1; });
