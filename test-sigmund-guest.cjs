"use strict";
// Sigmund's open page (sigmund-guest.mjs): a visitor asks or has a press kit roasted with no account. Limits hold on the server,
// a member's own question passes by, nothing asked is written down, and the roast is about the kit, never the people.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const G = await import("./infrastructure/auth-api/sigmund-guest.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  const rows = new Map(), writes = [];
  const db = { send: async ({ input }) => { writes.push(JSON.stringify(input)); const id = input.Key.tourId.S, n = rows.get(id) || 0; if (n >= Number(input.ExpressionAttributeValues[":cap"].N)) throw Object.assign(new Error("full"), { name: "ConditionalCheckFailedException" }); rows.set(id, n + 1); return {}; } };
  const asked = []; let next = null;
  const guest = G.createSigmundGuest({ db, commands: { UpdateItemCommand: class { constructor(input) { this.input = input; } } }, tableName: "t", salt: "s", clock: () => Date.UTC(2026, 11, 24, 1),
    corsHeaders: origin => origin === "https://danzstak.com" ? { "access-control-allow-origin": origin } : {},
    answer: async request => { asked.push(["ask", request]); return next || { status: 200, data: { answer: "Take the guarantee.", sources: [{ title: "Help", url: "https://danzstak.com/help.html" }], asksLeftToday: null } }; },
    draft: async request => { asked.push(["roast", request]); return next || { status: 200, data: { text: "Forty words before the genre." } }; } });
  const send = (body, { ip = "203.0.113.9", origin = "https://danzstak.com", method = "POST", path = "/sigmund/chat" } = {}) => guest.handle({ headers: { origin }, requestContext: { http: { sourceIp: ip } }, body: JSON.stringify(body) }, method, path);
  const data = r => JSON.parse(r.body);
  assert.equal(await send({ question: "How do I get booked?" }), null, "a member's question passes by");
  assert.equal(await send({ guest: true, question: "hi" }, { path: "/sigmund" }), null); assert.equal(await send({ guest: true }, { method: "GET" }), null);
  assert.equal((await send({ guest: true, question: "hi" }, { origin: "https://evil.example" })).statusCode, 403);
  let r = await send({ guest: true, question: "Is a door deal any good?", language: "it", files: ["x"], history: ["y"] });
  assert.equal(r.statusCode, 200); assert.equal(data(r).answer, "Take the guarantee."); assert.equal(data(r).sources.length, 1);
  assert.deepEqual(Object.keys(asked[0][1]).sort(), ["language", "question", "timeZone"], "no files, history or account go through");
  r = await send({ guest: true, epk: "https://danzstak.com/e/some-act" });
  assert.equal(data(r).answer, "Forty words before the genre."); assert.equal(asked[1][1].task, "epk_roast");
  const before = writes.length;
  for (const epk of ["", "not a link", "javascript:alert(1)", "https://user:pass@example.com/"]) assert.equal((await send({ guest: true, epk })).statusCode, 400, epk);
  assert.equal((await send({ guest: true, question: "  " })).statusCode, 400); assert.equal(writes.length, before, "a bad ask uses nothing up");
  next = { status: 422, data: { unreadable: true } }; assert.match(data(await send({ guest: true, epk: "https://example.com/a", language: "es" })).error, /pública/);
  next = { status: 502, data: { error: "AccessDenied arn:aws:x" } }; assert.doesNotMatch((await send({ guest: true, question: "x y" })).body, /arn:/, "no server detail"); next = null;
  for (let i = 4; i < G.GUEST_ADDRESS; i++) assert.equal((await send({ guest: true, question: "more" })).statusCode, 200);
  r = await send({ guest: true, question: "one too many" }); assert.equal(r.statusCode, 429); assert.equal(data(r).full, true);
  let ok = 0, rested = 0; for (let i = 0; i < 250; i++) { const at = await send({ guest: true, question: "x" }, { ip: `198.51.100.${i}` }); at.statusCode === 200 ? ok++ : (assert.equal(at.statusCode, 503), rested++); }
  assert.equal(ok, G.GUEST_TOTAL - G.GUEST_ADDRESS); assert.ok(rested > 0, "all visitors together stop, so members keep their share");
  assert.ok(!writes.join("").includes("203.0.113.9") && !writes.join("").includes("door deal"), "neither the address nor the question is kept");
  for (const lang of ["it", "fr", "es"]) assert.deepEqual(Object.keys(G.GUEST_WORDS[lang]), Object.keys(G.GUEST_WORDS.en));
  assert.ok(S.SIGMUND_DAILY_CENTS - G.GUEST_TOTAL * 6 >= 1000, "visitors at about 6 cents each leave members two thirds of the day"); assert.equal(S.SIGMUND_DAILY_CENTS, 1500, "owner 23 Dec: keep it $15"); assert.equal(S.SIGMUND_DAILY_ASKS, 30);
  assert.match(S.DRAFT_TASKS.epk_roast, /Joke about the kit only/); assert.match(S.DRAFT_TASKS.epk_roast, /Never joke about anyone's looks/);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.indexOf("sigmundGuest().handle(event, method, path)") < index.indexOf("await sigmundBuilds.handle(event, method, path)"), "a visitor is answered before the member's handler asks for a sign-in");
  const page = fs.readFileSync("sigmund.html", "utf8"), js = fs.readFileSync("assets/sigmund-open.js", "utf8");
  assert.doesNotMatch(page, /<script>|style="|social network/i); assert.doesNotMatch(js, /social network|innerHTML/i);
  for (const key of new Set([...page.matchAll(/data-so="(\w+)"/g)].map(m => m[1]))) assert.equal((js.slice(0, js.indexOf("const language")).match(new RegExp(`\\b${key}: "`, "g")) || []).length, 4, `${key} in four languages`);
  const en = js.slice(js.indexOf("const EN"), js.indexOf("const WORDS")); for (const [, key, text] of page.matchAll(/data-so="(\w+)">([^<]+)</g)) assert.ok(en.includes(`"${text}"`), `the page and its script say the same: ${key}`);
  assert.match(page, /og:image" content="https:\/\/danzstak\.com\/assets\/danzstak-sigmund-card\.jpg/); assert.match(page, /so-face" src="\/assets\/sigmund-face\.jpg/, "his face, not the logo"); assert.ok(fs.statSync("assets/danzstak-sigmund-card.jpg").size < 300000);
  assert.match(fs.readFileSync("sitemap.xml", "utf8"), /danzstak\.com\/sigmund\.html/);
  console.log("Sigmund's open page: visitors asked and roasted within limits, members' share kept, nothing kept, four languages.");
})().catch(error => { console.error(error); process.exit(1); });
