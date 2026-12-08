"use strict";
// The artist's own EPK PDF fills the builder (owner 2026-12-02: "upload their own epk to use in the booking agent"):
// the PDF goes to the AI as a document (both providers), only what it states comes back, in the builder's own shape,
// past dates, bad links, bad emails and long quotes dropped; only the member's own uploaded PDF, 4.5 MB, 3 every 24 hours.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
// A stand-in for ai-limits.mjs: next() gives the use number; over 3 is refused, as the real one does.
const limitOf = (next, back = () => {}) => ({ take: async () => { const n = await next(); return n > 3 ? { ok: false, usesLeft: 0, nextAt: Date.now() + 3600000 } : { ok: true, usedAt: n, usesLeft: 3 - n, nextAt: 0 }; }, giveBack: async () => { back(); return true; }, refusal: at => ({ error: "You've used this 3 times in 24 hours. The next one opens in 1 h 0 min.", limited: true, usesLeft: 0, nextAt: new Date(at).toISOString() }) });
(async () => {
  const m = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/epk-import.mjs")).href);
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  const raw = {
    artistName: "Cold Harbour", hometown: "Leeds", genres: ["alt-rock"], shortPitch: "Loud rooms, big choruses.", shortBio: "A four-piece from Leeds.", bio: "Long story.",
    lineup: ["Ellis Hart - vocals"], releases: ["Salt in the Wires, LP, 2026, Northline"], notableShows: ["The Lantern Rooms, Manchester - 2026"], achievements: [],
    pressQuotes: [{ quote: "Sold 900 tickets in eleven days.", source: "The Lantern Rooms" }, { quote: "word ".repeat(30), source: "Too long" }],
    stats: [{ value: "650+", label: "Average headline draw" }, { value: "lots", label: "no number" }], fansOf: ["Wolf Alice"], liveFacts: [{ label: "Set length", text: "60–90 minutes" }],
    formats: [{ name: "Full band", detail: "4-piece" }], upcomingShows: [{ date: "2099-03-05", event: "EU tour", venue: "Noorderzaal", city: "Amsterdam", time: "8:00 PM", tickets: "https://t.example/a" }, { date: "2001-01-01", event: "Old", venue: "Gone", city: "", time: "", tickets: "" }, { date: "2099-02-30", event: "", venue: "Not a day", city: "", time: "", tickets: "" }],
    teamContacts: [{ role: "Agent", name: "Tom Reyes", email: "TOM@Example.com" }, { role: "Press", name: "", email: "nope" }], availableFor: ["Spring tour"],
    bookingName: "Tom", bookingEmail: "book@example.com", links: [{ label: "Bandcamp", url: "https://coldharbour.bandcamp.com" }, { label: "Live", url: "https://www.youtube.com/watch?v=abc" }, { label: "Instagram", url: "https://instagram.com/coldharbour" }, { label: "bad", url: "javascript:alert(1)" }],
    techRequirements: "18 inputs", hospitalityRequirements: ""
  };
  const kit = m.cleanImport(raw, { today: "2026-12-02" });
  assert.equal(kit.artistName, "Cold Harbour");
  assert.deepEqual(kit.stats, [{ value: "650+", label: "Average headline draw" }], "numbers need a number");
  assert.deepEqual(kit.upcomingShows.map(show => show.venue), ["Noorderzaal"], "only real days still to come");
  assert.equal(kit.pressQuotes.length, 1, "quotes of 25 words at most");
  assert.deepEqual(kit.teamContacts, [{ role: "Agent", name: "Tom Reyes", email: "tom@example.com" }]);
  assert.deepEqual(kit.musicLinks.map(link => link.label), ["Bandcamp"]); assert.deepEqual(kit.videoLinks.map(link => link.label), ["Live"]); assert.deepEqual(kit.socialLinks.map(link => link.label), ["Instagram"]);
  assert.ok(!("achievements" in kit) && !("hospitalityRequirements" in kit), "empty fields are left out");

  // The route: own PDF only, the limit, the document block, errors without detail.
  const origin = "https://danzstak.com", corsHeaders = o => o === origin ? { "access-control-allow-origin": o } : {};
  let count = 0, asked = null;
  const llm = { complete: async request => { asked = request; return { json: raw }; } };
  const svc = (over = {}) => m.createEpkImport({ authenticate: async () => "u1", corsHeaders, ownPdf: async (user, key) => key === "epk/own/x.pdf" ? { bytes: Buffer.from("%PDF-1.7 test") } : { error: "Choose a PDF you uploaded to this EPK.", status: 400 }, limit: limitOf(async () => ++count, () => { count -= 1; }), llm, today: () => "2026-12-02", ...over });
  const call = (handler, body, extra = {}) => handler({ requestContext: { http: { method: "POST" } }, rawPath: "/epk/import", headers: { origin }, body: JSON.stringify(body), ...extra }).then(res => ({ status: res.statusCode, data: JSON.parse(res.body) }));
  let res = await call(svc(), { mediaKey: "epk/someone-else/y.pdf" });
  assert.equal(res.status, 400, "another member's file is refused"); assert.equal(count, 0, "a refused file isn't counted");
  res = await call(svc(), { mediaKey: "epk/own/x.pdf" });
  assert.equal(res.status, 200); assert.equal(res.data.kit.artistName, "Cold Harbour");
  assert.equal(asked.purpose, "extract"); assert.equal(asked.user[0].type, "document"); assert.equal(asked.user[0].source.media_type, "application/pdf");
  assert.equal(Buffer.from(asked.user[0].source.data, "base64").toString(), "%PDF-1.7 test");
  count = 3; res = await call(svc(), { mediaKey: "epk/own/x.pdf" });
  assert.equal(res.status, 429, "3 every 24 hours"); assert.match(res.data.error, /The next one opens in/);
  count = 0; res = await call(svc({ llm: { complete: async () => { throw new Error("AI provider returned 500 arn:aws:secret"); } } }), { mediaKey: "epk/own/x.pdf" });
  assert.equal(res.status, 502); assert.equal(count, 0, "a failed read isn't counted"); assert.doesNotMatch(JSON.stringify(res.data), /arn:|500/, "no provider detail to members");
  res = await call(svc({ llm: null }), { mediaKey: "epk/own/x.pdf" }); assert.equal(res.status, 503);
  res = await call(svc({ authenticate: async () => "" }), {}); assert.equal(res.status, 401);
  res = await call(svc(), {}, { headers: { origin: "https://evil.example" } }); assert.equal(res.status, 403);

  // Bedrock gets the PDF as a document block.
  const content = ai.bedrockContent([{ type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from("%PDF").toString("base64") } }, { type: "text", text: "go" }]);
  assert.equal(content[0].document.format, "pdf"); assert.equal(Buffer.from(content[0].document.source.bytes).toString(), "%PDF"); assert.equal(content[1].text, "go");

  // Wiring: the member's own key pattern and size checked on the server; route deployed and smoke-checked.
  const server = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(server, /async function ownEpkPdf[^]*epkMediaPattern\(sha256\(accountEmail\)\.slice\(0, 24\)\)\.test\(key\)[^]*IMPORT_MAX_BYTES/);
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"POST \/epk\/import", "GET \/epk\/import"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /\["EPK import", "\/epk\/import"\]/);
  console.log("EPK import: the member's own PDF (their files only, 4.5 MB, 3 every 24 hours, a failed read not counted) read as a document by either AI provider; only what it states, in the builder's shape; no provider detail to members.");
})().catch(error => { console.error(error); process.exit(1); });
