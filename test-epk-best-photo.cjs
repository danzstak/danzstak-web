"use strict";
// The best press photo (owner 2026-12-03: "Claude should also find a users best picture for the press foto", "For bands
// or DJs the ai should know the best foto for the press kit", "Logo images and many others will be in the Facebook data").
// POST /epk/best-photo: small JPEGs from the member's device, the act's kind; the AI ranks them and says what each is.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

// A stand-in for ai-limits.mjs: next() gives the use number; over 3 is refused, as the real one does.
const limitOf = (next, back = () => {}) => ({ take: async () => { const n = await next(); return n > 3 ? { ok: false, usesLeft: 0, nextAt: Date.now() + 3600000 } : { ok: true, usedAt: n, usesLeft: 3 - n, nextAt: 0 }; }, giveBack: async () => { back(); return true; }, refusal: at => ({ error: "You've used this 3 times in 24 hours. The next one opens in 1 h 0 min.", limited: true, usesLeft: 0, nextAt: new Date(at).toISOString() }) });
(async () => {
  const m = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-photo.mjs")).href);
  const origin = "https://danzstak.com", jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]).toString("base64");
  const calls = []; let count = 0, answer = { ranked: [2, 2, 0, 9, -1], best: 2, reason: "The whole band, sharp, on stage.", kinds: ["logo", "flyer", "photo", "bogus"] };
  const svc = m.createEpkBestPhoto({ authenticate: async event => event.headers.cookie ? "u1" : "", corsHeaders: o => o === origin ? { "access-control-allow-origin": o } : {}, limit: limitOf(async () => ++count), llm: { complete: async request => { calls.push(request); return { json: answer }; } } });
  const call = (body, { cookie = "s=1", method = "POST", from = origin } = {}) => svc({ rawPath: "/epk/best-photo", requestContext: { http: { method } }, headers: { origin: from, ...(cookie ? { cookie } : {}) }, body: JSON.stringify(body) });
  const four = [jpeg, jpeg, jpeg, jpeg];

  assert.equal(await svc({ rawPath: "/epk/other", requestContext: { http: { method: "POST" } }, headers: { origin } }), null, "other paths pass through");
  assert.equal((await call({ photos: four }, { from: "https://evil.example" })).statusCode, 403);
  assert.equal((await call({ photos: four }, { cookie: "" })).statusCode, 401);
  assert.equal((await call({ photos: [jpeg] })).statusCode, 400, "two photos at least");
  assert.equal((await call({ photos: Array(m.BEST_PHOTO_MAX + 1).fill(jpeg) })).statusCode, 413);
  assert.equal((await call({ photos: [jpeg, Buffer.from("GIF89a").toString("base64")] })).statusCode, 400, "JPEG only");
  assert.equal((await call({ photos: [jpeg, "/9j/" + "A".repeat(m.BEST_PHOTO_BYTES * 2)] })).statusCode, 400, "small pictures only");
  assert.equal(count, 0, "a refused request isn't counted");

  const res = await call({ photos: four, act: "Night Shift", kind: "band" });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(JSON.parse(res.body), { best: 2, ranked: [2, 0], reason: "The whole band, sharp, on stage.", kinds: ["logo", "flyer", "photo", "other"] }, "picks in range, once each; one kind per picture");
  const request = calls[0];
  assert.equal(request.user.filter(block => block.type === "image").length, 4, "each picture goes to the AI");
  assert.equal(request.user[1].source.media_type, "image/jpeg");
  assert.match(request.user.at(-1).text, /for "Night Shift", which is a band/, "the AI is told the act and its kind");
  assert.match(request.system, /a band: the whole line-up in one frame/); assert.match(request.system, /A DJ or producer: the DJ at the decks/);
  assert.match(request.system, /logo \(the act's name or mark/, "logos are sorted out");
  assert.match(request.system, /photo \(a real camera photograph[^)]*never a drawing[^)]*3D render/, "a drawing or a render is never a photo of the act (owner: \"a picture of me on here not a drawing\")");
  assert.match(request.system, /Never a drawing, painting, 3D render/, "a drawing is never the best press photo");
  await call({ photos: four, kind: "dj" }); assert.match(calls[1].user.at(-1).text, /a DJ or producer/);
  await call({ photos: four, kind: "<script>" }); assert.doesNotMatch(calls[2].user.at(-1).text, /script/, "an unknown kind is left out");

  count = 0; // a new 24 hours
  answer = { ranked: [], best: -1, reason: "Nothing", kinds: [] };
  assert.deepEqual(JSON.parse((await call({ photos: four })).body), { best: -1, ranked: [], reason: "", kinds: ["other", "other", "other", "other"] }, "none could be a press photo");

  count = m.BEST_PHOTO_PER_DAY;
  const limited = await call({ photos: four });
  assert.equal(limited.statusCode, 429, "3 every 24 hours"); assert.match(limited.body, /The next one opens in/, "says when the next one opens");
  let givenBack = 0;
  const failing = m.createEpkBestPhoto({ authenticate: async () => "u1", corsHeaders: o => ({ "access-control-allow-origin": o }), limit: limitOf(async () => 1, () => { givenBack++; }), llm: { complete: async () => { throw new Error("boom arn:aws:iam::1:role/x"); } } });
  const failed = await failing({ rawPath: "/epk/best-photo", requestContext: { http: { method: "POST" } }, headers: { origin }, body: JSON.stringify({ photos: four }) });
  assert.equal(failed.statusCode, 502); assert.doesNotMatch(failed.body, /arn:|boom/, "no provider detail"); assert.equal(givenBack, 1, "a failed look isn't counted");
  const noAi = m.createEpkBestPhoto({ authenticate: async () => "u1", corsHeaders: o => ({ "access-control-allow-origin": o }), limit: limitOf(async () => 1), llm: null });
  assert.equal((await noAi({ rawPath: "/epk/best-photo", requestContext: { http: { method: "POST" } }, headers: { origin }, body: "{}" })).statusCode, 503);
  // Wired, deployed and smoke-checked.
  const fs = require("node:fs");
  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /path === "\/epk\/best-photo"/);
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"POST \/epk\/best-photo", "GET \/epk\/best-photo"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /"\/epk\/best-photo"/);
  console.log("EPK best photo: own small JPEGs only, 2-24, act and kind told to the AI (band, DJ), ranked and sorted (logo, flyer, cover…), 3 every 24 hours, a failed one not counted, no provider detail.");
})().catch(error => { console.error(error); process.exit(1); });
