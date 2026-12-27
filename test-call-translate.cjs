"use strict";
// Task 21 (owner 2026-11-25: "Need to make the real time translations up and working with sync"; "my cousin who speaks
// French … shows up on my side in English"). Runs the real call-translate.mjs routes and the browser's event-stream code:
// - the SigV4 presigner reproduces AWS's own published example, and the Transcribe address is a wss:// signed for
//   transcribestreaming on :8443 with the member's language, PCM 16 kHz and the session token;
// - French → English goes through Translate; same language never calls it; the free daily minutes and characters stop;
// - no AWS error ever reaches the member; signed-out callers get 401; no credentials = "unavailable";
// - the event-stream framing the phone sends (AudioEvent) round-trips with valid CRCs;
// - chat.js, the More sheet, both SYNC pages, CSP and the deploy script are wired.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

(async () => {
  const mod = await import("./infrastructure/auth-api/call-translate.mjs");
  const { presignUrl, transcribeStreamUrl, createCallTranslate, LANGUAGES, FREE_TRIAL_MINUTES, languageOf, streamingRegion, TRANSCRIBE_STREAMING_REGIONS } = mod;

  // AWS's published query-string signing example (S3 GET test.txt, 2013-05-24).
  const example = presignUrl({ host: "examplebucket.s3.amazonaws.com", path: "/test.txt", service: "s3", region: "us-east-1", expires: 86400, now: new Date("2013-05-24T00:00:00Z"), payloadHash: "UNSIGNED-PAYLOAD", credentials: { accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" } });
  assert.match(example, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/, "SigV4 matches AWS's own example");

  const creds = { accessKeyId: "ASIAEXAMPLE", secretAccessKey: "secret", sessionToken: "token/with+chars=" };
  const url = new URL(transcribeStreamUrl({ region: "us-west-1", credentials: creds, language: languageOf("fr-FR"), now: new Date("2026-11-25T18:00:00Z") }));
  assert.equal(url.protocol, "wss:");
  assert.equal(url.host, "transcribestreaming.us-west-1.amazonaws.com:8443");
  assert.equal(url.pathname, "/stream-transcription-websocket");
  assert.equal(url.searchParams.get("language-code"), "fr-FR");
  assert.equal(url.searchParams.get("media-encoding"), "pcm");
  assert.equal(url.searchParams.get("sample-rate"), "16000");
  assert.equal(url.searchParams.get("X-Amz-Security-Token"), creds.sessionToken);
  assert.equal(url.searchParams.get("X-Amz-Credential"), "ASIAEXAMPLE/20261125/us-west-1/transcribe/aws4_request");
  assert.ok(!url.href.includes("secret"), "the secret key never leaves the server");
  for (const code of ["en", "it", "fr", "de", "es", "he"]) assert.ok(LANGUAGES.some(language => language.code === code), `${code} is offered`);
  assert.equal(languageOf("he").rtl, true);

  // Routes against an in-memory table.
  class GetItemCommand { constructor(input) { this.input = input; } }
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const table = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  const db = { send: async command => {
    const input = command.input, k = keyOf(input.Key);
    if (command instanceof GetItemCommand) return { Item: table.get(k) };
    if (/^SET starter/.test(input.UpdateExpression)) { table.set(k, { starter: input.ExpressionAttributeValues[":starter"], expiresAt: input.ExpressionAttributeValues[":expires"] }); return {}; }
    const item = table.get(k) || {}, field = input.ExpressionAttributeNames["#field"], amount = Number(input.ExpressionAttributeValues[":amount"].N), room = Number(input.ExpressionAttributeValues[":room"].N);
    if (item[field] && Number(item[field].N) > room) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" });
    item[field] = { N: String(Number(item[field]?.N || 0) + amount) };
    if (/expiresAt/.test(input.UpdateExpression)) item.expiresAt = input.ExpressionAttributeValues[":expires"];
    table.set(k, item); return {};
  } };
  const translated = [], logs = [];
  let signedIn = "member-1", translateFails = false, now = Date.parse("2026-11-25T18:00:00Z");
  const service = createCallTranslate({
    db, commands: { GetItemCommand, UpdateItemCommand }, tableName: "tours", authenticate: async () => signedIn,
    corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), originAllowed: origin => origin === "https://danzstak.com",
    credentials: () => creds, region: "us-west-1", clock: () => now, log: (...args) => logs.push(args),
    translate: async ({ text, from, to }) => { if (translateFails) throw Object.assign(new Error("User: arn:aws:sts::123456789012:assumed-role/x is not authorized"), { name: "AccessDeniedException" }); translated.push({ text, from, to }); return `[${to}] ${text}`; }
  });
  const call = async (method, route, body) => {
    const response = await service.handle({ headers: { origin: "https://danzstak.com" }, body: body ? JSON.stringify(body) : undefined }, method, route);
    return { status: response.statusCode, data: JSON.parse(response.body), raw: response.body };
  };

  let result = await call("GET", "/call-translate");
  assert.equal(result.status, 200);
  assert.equal(FREE_TRIAL_MINUTES, 10, "owner 2026-12-01: 10 free test minutes");
  assert.equal(result.data.minutesLeft, FREE_TRIAL_MINUTES);
  assert.ok(result.data.languages.find(language => language.code === "fr"));
  result = await call("POST", "/call-translate/stream", { language: "fr" });
  assert.equal(result.status, 200);
  assert.match(result.data.url, /^wss:\/\/transcribestreaming\.us-west-2\.amazonaws\.com:8443\/stream-transcription-websocket\?.*language-code=fr-FR/);
  // Owner 2026-11-26 ("It starts up but crashes right away"): Transcribe has no streaming in us-west-1, so the phone is
  // sent to a region that has it, and the signature is made for that region.
  assert.match(new URL(result.data.url).searchParams.get("X-Amz-Credential"), /\/us-west-2\/transcribe\/aws4_request$/);
  // The same screenshot: the Italian phone's prompt said "Allow". The word is translated wherever "Not now" is.
  { const words = require("node:fs").readFileSync(require("node:path").join(__dirname, "assets", "i18n-sync.js"), "utf8");
    for (const word of ["Consenti", "Autoriser", "Permitir", "Erlauben"]) assert.ok(words.includes(`"Allow": "${word}"`), `Allow is translated (${word})`); }
  assert.equal(streamingRegion("us-west-1"), "us-west-2");
  assert.equal(streamingRegion("eu-central-1"), "eu-central-1");
  assert.ok(!TRANSCRIBE_STREAMING_REGIONS.includes("us-west-1"));
  assert.equal((await call("POST", "/call-translate/stream", { language: "klingon" })).status, 400);

  // The cousin speaks French; Shawn reads English.
  result = await call("POST", "/call-translate/text", { texts: ["On se voit à Paris le 12 décembre"], from: "fr", to: "en" });
  assert.equal(result.status, 200);
  assert.deepEqual(result.data.texts, ["[en] On se voit à Paris le 12 décembre"]);
  assert.deepEqual(translated.at(-1), { text: "On se voit à Paris le 12 décembre", from: "fr", to: "en" });
  const count = translated.length;
  result = await call("POST", "/call-translate/text", { texts: ["hello"], from: "en", to: "en-US" });
  assert.deepEqual(result.data.texts, ["hello"]);
  assert.equal(translated.length, count, "same language never calls Translate");
  assert.equal((await call("POST", "/call-translate/text", { texts: [""], from: "fr", to: "en" })).status, 400);
  assert.equal((await call("POST", "/call-translate/text", { texts: "x", from: "fr", to: "en" })).status, 400);

  // An AWS refusal never reaches the member's screen.
  translateFails = true;
  result = await call("POST", "/call-translate/text", { texts: ["bonjour"], from: "fr", to: "en" });
  assert.equal(result.status, 503);
  assert.equal(result.data.code, "unavailable");
  assert.ok(!/arn:|not authorized|123456789012/.test(result.raw), "no raw AWS error");
  assert.equal(logs.at(-1)[1].name, "AccessDeniedException", "the details stay in the logs");
  translateFails = false;

  // Owner 2026-12-01: "Users can get 10 test minutes then it stops working and only 1 time use".
  for (let i = 0; i < FREE_TRIAL_MINUTES; i += 1) assert.equal((await call("POST", "/call-translate/minute", {})).status, 200, `minute ${i + 1}`);
  result = await call("POST", "/call-translate/minute", {});
  assert.equal(result.status, 429);
  assert.equal(result.data.code, "minutes");
  assert.doesNotMatch(result.data.error, /tomorrow/, "the trial does not come back");
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr" })).status, 429, "no new stream once the trial is used");
  result = await call("POST", "/call-translate/text", { texts: ["Bonjour"], from: "fr", to: "en" });
  assert.equal(result.status, 429, "no more captions once the trial is used");
  assert.equal(result.data.code, "minutes");
  assert.equal((await call("GET", "/call-translate")).data.minutesLeft, 0);
  now += 3 * 86400 * 1000; // days later: still used up
  assert.equal((await call("GET", "/call-translate")).data.minutesLeft, 0, "the 10 minutes never come back");
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr" })).status, 429);
  const trialItem = [...table.entries()].find(([k]) => k.endsWith("|trial"));
  assert.ok(trialItem && !trialItem[1].expiresAt, "the trial counter never expires");

  // Owner 2026-12-26: "both users dont need translation minutes". The starter pays; the person who allows spends nothing.
  signedIn = "member-1"; // no minutes left: can't start
  assert.equal((await call("POST", "/call-translate/pass", {})).data.code, "minutes", "a starter with no minutes gets no pass");
  signedIn = "starter";
  result = await call("POST", "/call-translate/pass", {});
  assert.equal(result.status, 200);
  const pass = result.data.pass;
  assert.match(pass, /^[a-f0-9]{32}$/);
  signedIn = "member-1"; // the other person, with no minutes of their own
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr" })).status, 429, "without the pass their own minutes count");
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr", pass })).status, 200, "with the starter's pass they can stream");
  assert.equal((await call("POST", "/call-translate/text", { texts: ["Hello"], from: "en", to: "fr", pass })).status, 200, "and read captions");
  for (let i = 0; i < 3; i += 1) assert.equal((await call("POST", "/call-translate/minute", { pass })).status, 200);
  signedIn = "starter";
  assert.equal((await call("GET", "/call-translate")).data.minutesLeft, FREE_TRIAL_MINUTES, "the other phone's minute calls spend nothing");
  for (let i = 0; i < FREE_TRIAL_MINUTES; i += 1) await call("POST", "/call-translate/minute", {});
  signedIn = "member-1";
  assert.equal((await call("POST", "/call-translate/minute", { pass })).data.code, "minutes", "when the starter runs out, it stops for both");
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr", pass: "0".repeat(32) })).data.code, "pass", "an unknown pass is refused");
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr", pass: "not-a-pass" })).data.code, "pass", "a malformed pass is refused");
  signedIn = "starter2";
  const pass2 = (await call("POST", "/call-translate/pass", {})).data.pass;
  now += 4 * 3600 * 1000;
  signedIn = "member-1";
  assert.equal((await call("POST", "/call-translate/stream", { language: "fr", pass: pass2 })).data.code, "pass", "a pass ends after 3 hours");
  // Characters too.
  signedIn = "member-2";
  const long = "a".repeat(500);
  let refused = false;
  for (let i = 0; i < 500 && !refused; i += 1) { const r = await call("POST", "/call-translate/text", { texts: [long, long, long, long], from: "fr", to: "en" }); if (r.status === 429) { refused = true; assert.equal(r.data.code, "daily", "a daily cap says so, not 'minutes used up'"); } }
  assert.ok(refused, "the daily character allowance stops translation");

  // Signed out, wrong origin, no credentials.
  signedIn = "";
  assert.equal((await call("GET", "/call-translate")).status, 401);
  signedIn = "member-3";
  assert.equal((await service.handle({ headers: { origin: "https://evil.example" } }, "GET", "/call-translate")).statusCode, 403);
  const off = createCallTranslate({ db, commands: { GetItemCommand, UpdateItemCommand }, tableName: "tours", authenticate: async () => "m", corsHeaders: () => ({}), originAllowed: () => true, credentials: () => ({ accessKeyId: "", secretAccessKey: "" }), translate: async () => "" });
  const offReply = await off.handle({ headers: { origin: "x" } }, "GET", "/call-translate");
  assert.equal(offReply.statusCode, 503);

  // The phone's event-stream framing.
  const source = fs.readFileSync(path.join(__dirname, "assets/call-translate.js"), "utf8");
  const window = {};
  const context = vm.createContext({ window, document: { readyState: "complete", documentElement: { lang: "en" }, getElementById: () => null, querySelector: () => null }, navigator: { language: "en" }, TextEncoder, TextDecoder, MutationObserver: class { observe() {} }, localStorage: { getItem: () => null, setItem() {} }, setTimeout, clearTimeout, setInterval, clearInterval, console, URL, Uint8Array, Uint32Array, DataView, JSON, Math, Date, Map, String, Number, Object, Boolean, Array, Error });
  context.window = window; context.addEventListener = () => {};
  vm.runInContext(source.replace("window.addEventListener(\"resize\"", "(window.addEventListener||(()=>{}))(\"resize\""), context);
  const { encodeEvent, decodeEvent, crc32 } = window.danzstakCallTranslate._eventStream;
  assert.equal(crc32(new TextEncoder().encode("123456789")), 0xcbf43926, "CRC-32 check value");
  const pcm = new Uint8Array([1, 2, 3, 4, 250, 251]);
  const frame = encodeEvent({ ":content-type": "application/octet-stream", ":event-type": "AudioEvent", ":message-type": "event" }, pcm);
  const back = decodeEvent(frame.buffer);
  assert.equal(back.headers[":event-type"], "AudioEvent");
  assert.equal(back.headers[":message-type"], "event");
  assert.deepEqual([...back.payload], [...pcm]);
  frame[frame.length - 6] ^= 1;
  assert.throws(() => decodeEvent(frame.buffer), "a damaged frame is refused");
  const transcript = encodeEvent({ ":event-type": "TranscriptEvent", ":message-type": "event", ":content-type": "application/json" }, new TextEncoder().encode(JSON.stringify({ Transcript: { Results: [{ ResultId: "r1", IsPartial: false, Alternatives: [{ Transcript: "Salut" }] }] } })));
  assert.equal(JSON.parse(new TextDecoder().decode(decodeEvent(transcript.buffer).payload)).Transcript.Results[0].Alternatives[0].Transcript, "Salut");

  // Wiring.
  const chat = fs.readFileSync(path.join(__dirname, "assets/chat.js"), "utf8");
  assert.match(chat, /startsWith\('\{"type":"call-translate'\)\)\{window\.danzstakCallTranslate\?\.receive\(event\.data,contactName\);return;\}/, "translation messages never show in the chat");
  assert.match(fs.readFileSync(path.join(__dirname, "assets/sync-call-ui.js"), "utf8"), /danzstakCallTranslate\?\.menuItem/, "More offers Live translation");
  for (const page of ["messages.html", "sync/index.html"]) {
    const html = fs.readFileSync(path.join(__dirname, page), "utf8");
    assert.match(html, /connect-src [^;]*wss:\/\/transcribestreaming\.us-west-2\.amazonaws\.com:8443/, `${page}: CSP allows the Transcribe stream`);
    assert.match(html, /assets\/call-translate\.js\?v=\d+/);
    assert.match(html, /assets\/call-translate\.css\?v=\d+/);
  }
  const deploy = fs.readFileSync(path.join(__dirname, "aws-deploy-auth-api.ps1"), "utf8");
  assert.match(deploy, /"POST \/call-translate\/stream", "POST \/call-translate\/minute", "POST \/call-translate\/text"/);
  assert.match(deploy, /transcribe:StartStreamTranscriptionWebSocket/);
  assert.match(deploy, /translate:TranslateText/);
  assert.match(fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/index.mjs"), "utf8"), /path === "\/call-translate" \|\| path\.startsWith\("\/call-translate\/"\)/);
  console.log("Call translation checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
