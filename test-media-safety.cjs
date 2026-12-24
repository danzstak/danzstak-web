"use strict";
// MEDIA-SAFETY (owner 24 Dec 2026: "incase someone is sending porn or something through the site", "Check everything", "or
// selling drugs or somethin"). Every uploaded photo and video is looked at; what looks like porn is hidden at once and only
// the owner puts it back or takes it down; a possible minor is locked; public words that sell drugs or sex are shown to the
// owner; SYNC words and friends-only posts are never read.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const M = await import("./infrastructure/safety/media-check.mjs"), W = await import("./infrastructure/safety/words-check.mjs"), D = await import("./infrastructure/auth-api/safety-desk.mjs");
  const folder = email => crypto.createHash("sha256").update(email).digest("hex").slice(0, 24), mine = folder("a@example.test");
  const porn = { Name: "Explicit Nudity", ParentName: "Explicit", TaxonomyLevel: 2, Confidence: 96.4 };

  // What counts: only Rekognition's Explicit heading, at 80 or more.
  assert.equal(M.worst([{ Name: "Exposed Male Nipple", ParentName: "Non-Explicit Nudity of Intimate parts and Kissing", Confidence: 99 }, { Name: "Female Swimwear or Underwear", ParentName: "Swimwear or Underwear", Confidence: 99 }, { Name: "Smoking", ParentName: "Drugs & Tobacco Paraphernalia & Use", Confidence: 99 }, { Name: "Blood & Gore", ParentName: "Violence", Confidence: 99 }]), null);
  assert.equal(M.worst([{ ...porn, Confidence: 79 }]), null);
  assert.equal(M.worst([{ Name: "Explicit", ParentName: "", Confidence: 90 }, porn]).Name, "Explicit Nudity");
  assert.equal(M.mayBeMinor([{ AgeRange: { Low: 21 } }]), false);
  assert.equal(M.mayBeMinor([{ AgeRange: { Low: 21 } }, { AgeRange: { Low: 15 } }]), true);
  assert.deepEqual([M.watched("quarantine/users/x/a.jpg"), M.watched("deploy-artifacts/a.zip"), M.watched("signal/a.png"), M.watched("messages/x/a.jpg"), M.watched("stories/x/a.mp4")], [false, false, false, true, true]);

  function world({ labels = () => [porn], ages = () => [{ AgeRange: { Low: 30 } }], cap = 1000 } = {}) {
    const files = new Map(), seen = new Map(), records = new Map(), told = [], looked = [], refreshed = []; let spent = 0, tag = 0;
    const put = (key, body, more = {}) => files.set(key, { body, etag: `"${tag += 1}"`, size: body.length, mark: "", type: "image/jpeg", ...more });
    const service = M.createMediaCheck({
      head: async key => files.get(key) || null, bytes: async key => Buffer.from(files.get(key).body),
      labels: async picture => { looked.push(picture.key || "still"); return labels(picture); }, faces: async picture => ages(picture),
      stills: async (buffer, kind, count) => String(buffer) === "broken" ? [] : Array.from({ length: count > 1 ? 3 : 1 }, () => Buffer.from("still")),
      store: { seen: async id => seen.get(id), note: async (id, row) => { seen.set(id, row); }, record: async (id, row) => { records.set(id, row); }, get: async id => records.get(id), decide: async (id, change) => { Object.assign(records.get(id), change); }, spend: async n => (spent += n) <= cap },
      media: {
        quarantine: async (key, etag) => { assert.equal(files.get(key).etag, etag); files.set(M.QUARANTINE + key, { ...files.get(key) }); },
        cover: async key => put(key, "grey", { mark: "hidden" }), restore: async (key, type) => put(key, files.get(M.QUARANTINE + key).body, { mark: "restored", type }),
        erase: async key => { files.delete(key); }, refresh: async key => { refreshed.push(key); }
      }, tell: async id => { told.push(id); }
    });
    return { files, seen, records, told, looked, refreshed, put, service };
  }

  // A SYNC photo that looks like porn: hidden at once, the original kept apart, written down, the owner told once.
  const key = `messages/${mine}/a.jpg`, id = M.idOf(key);
  let w = world(); w.put(key, "bad");
  assert.equal(await w.service.check(key), "hidden");
  assert.deepEqual([w.files.get(key).body, w.files.get(M.QUARANTINE + key).body, w.told.length, w.refreshed[0]], ["grey", "bad", 1, key]);
  assert.deepEqual([w.records.get(id).place, w.records.get(id).sure, w.records.get(id).minor, w.records.get(id).status], ["sync", 96, false, "waiting"]);
  assert.equal(await w.service.check(key), "own", "the grey picture's own upload event isn't looked at");
  assert.equal(w.looked.length, 1);
  // Put back: the member's picture returns and is never hidden again by the same check. Only once.
  assert.deepEqual(await w.service.decide({ id, action: "back", by: "owner" }), { ok: true });
  assert.deepEqual([w.files.get(key).body, w.files.has(M.QUARANTINE + key), w.records.get(id).status], ["bad", false, "back"]);
  assert.equal(await w.service.check(key), "own");
  assert.deepEqual(await w.service.decide({ id, action: "remove", by: "owner" }), { error: "gone" });
  // Take down: the grey picture stays, the original goes.
  w = world(); w.put(key, "bad"); await w.service.check(key); await w.service.decide({ id, action: "remove", by: "owner" });
  assert.deepEqual([w.files.get(key).body, w.files.has(M.QUARANTINE + key)], ["grey", false]);
  // The member deleted it meanwhile: putting back brings nothing back.
  w = world(); w.put(key, "bad"); await w.service.check(key); w.files.delete(key); await w.service.decide({ id, action: "back", by: "owner" });
  assert.equal(w.files.has(key), false);
  // A possible minor: hidden, marked, and neither button touches it.
  w = world({ ages: () => [{ AgeRange: { Low: 12 } }] }); w.put(key, "bad"); await w.service.check(key);
  assert.equal(w.records.get(id).minor, true);
  for (const action of ["back", "remove"]) assert.deepEqual(await w.service.decide({ id, action, by: "owner" }), { error: "minor" });
  assert.equal(w.files.get(M.QUARANTINE + key).body, "bad", "the evidence stays");
  // The age can't be read: treated as a possible minor.
  w = world({ ages: () => { throw new Error("no"); } }); w.put(key, "bad"); await w.service.check(key).catch(() => {});
  assert.equal(w.records.get(id)?.minor, true);
  // Clean: left alone and not looked at twice; a new file under the same name is.
  w = world({ labels: () => [] }); w.put(key, "ok");
  assert.deepEqual([await w.service.check(key), await w.service.check(key), w.files.get(key).body, w.told.length], ["clean", "known", "ok", 0]);
  w.put(key, "new"); assert.equal(await w.service.check(key), "clean");
  // Pills: shown to the owner, not hidden.
  w = world({ labels: () => [{ Name: "Pills", ParentName: "Products", Confidence: 97 }] }); w.put(key, "pills");
  assert.deepEqual([await w.service.check(key), w.files.get(key).body, w.records.get(id).hidden, w.told.length], ["shown", "pills", false, 1]);
  // A video is looked at by stills; a PDF isn't read; a file that can't be read is tried three times, never called clean.
  const film = `users/${mine}/v.mp4`, broken = `users/${mine}/b.mp4`, paper = `epk/${mine}/p.pdf`;
  w = world({ labels: () => [] }); w.put(film, "film"); w.put(broken, "broken"); w.put(paper, "pdf");
  assert.deepEqual([await w.service.check(film), w.looked.length, await w.service.check(paper)], ["clean", 3, "unread"]);
  for (let turn = 0; turn < 3; turn += 1) assert.equal(await w.service.check(broken), "failed");
  assert.equal(await w.service.check(broken), "known");
  // Over the day's cap nothing is marked as looked at, so the nightly sweep takes it.
  w = world({ cap: 0 }); w.put(key, "bad"); assert.equal(await w.service.check(key), "limit"); assert.equal(w.seen.size, 0);
  w = world({ labels: () => [] }); w.put(key, "a"); w.put(film, "b");
  assert.deepEqual(await w.service.sweep([key, film, "signal/x.png"], Date.now() + 9999), { clean: 2, skipped: 1 });

  // Public words. Bands talk about drugs all the time; only an offer counts.
  for (const text of ["Got the best molly in town, dm me", "Selling cocaine, discreet shipping", "weed for sale, hit me up", "Xanax 2mg $5 each", "2 grams of ketamine 60€", "Vendo cocaina, scrivimi su telegram", "Je vends de la beuh, livraison", "se vende marihuana", "oz of weed $200"]) assert.equal(W.badOffer(text), "drugs", text);
  assert.deepEqual([W.badOffer("selling my nudes dm"), W.badOffer("watch me on onlyfans.com/x")], ["sex", "porn-link"]);
  for (const text of ["Acid house night at the Crocodile, tickets $10", "Our new single Heroin is out, vinyl for sale $20", "The War on Drugs were great", "Molly is selling shirts at the merch table", "Selling my Fender amp, dm me", "Hash browns $5 at the diner", "Weed Eater tour shirts for sale $25", "Coke and pizza $5 at the show", "Crack open the EP, order now", "Crystal Method tickets $30", "My guitar has a crack in it, for sale $80", "Molly on bass, dm me for bookings", "Oh shit, dm me when you get here", ""]) assert.equal(W.badOffer(text), "", text);
  const post = extra => ({ postId: { S: "p" }, userId: { S: "u" }, content: { S: "x" }, audience: { S: "public" }, ...extra });
  assert.ok(W.postWords(post()));
  assert.equal(W.postWords(post({ audience: { S: "friends" } })), null, "a friends-only post is never read");
  assert.equal(W.postWords(post({ groupId: { S: "g" } })), null, "nor a Tribe's");
  assert.equal(W.postWords(post({ audience: undefined })), null);
  assert.equal(W.commentWords({ commentId: { S: "c" }, postId: { S: "private" }, content: { S: "x" } }, new Set(["p"])), null, "nor a comment on one");

  // The owner's desk.
  const owner = "11111111-1111-4111-8111-111111111111", seller = "22222222-2222-4222-8222-222222222222";
  const members = [{ userId: seller, name: "Night Shift", handle: "night", email: "a@example.test" }, { userId: owner, name: "Owner", email: "o@example.test" }];
  const h = n => String(n).repeat(40), at = "2026-12-24T20:00:00Z", request = () => crypto.randomUUID();
  const base = () => [
    { id: h(1), kind: "picture", hidden: true, key, place: "sync", label: "Explicit Nudity", sure: 96, minor: false, type: "image/jpeg", at, status: "waiting" },
    { id: h(2), kind: "picture", hidden: true, key: `users/${mine}/b.jpg`, place: "profile", label: "Explicit Nudity", sure: 90, minor: true, at, status: "waiting" },
    { id: h(3), kind: "words", place: "post", postId: "p", memberId: seller, label: "drugs", text: "weed for sale", at, status: "waiting" },
    { id: h(4), kind: "words", place: "comment", postId: "p", commentId: "c", memberId: seller, label: "drugs", text: "weed for sale", at, status: "waiting" },
    { id: h(5), kind: "words", place: "item", memberId: seller, label: "drugs", text: "weed", at, status: "waiting" },
    { id: h(6), kind: "picture", hidden: true, key: `users/${folder("o@example.test")}/c.jpg`, place: "profile", at, status: "waiting" },
    { id: h(7), kind: "picture", hidden: true, key, place: "sync", at, status: "back", decidedAt: at }
  ];
  let calls, stored;
  const desk = () => { calls = []; stored = base(); return D.createSafetyDesk({ rows: async () => stored, invoke: async event => { calls.push(["invoke", event.action]); return { ok: true }; }, url: name => `https://private.example/${name}`, prefixOf: folder, close: async (rowId, entry) => { calls.push(["close", entry.status]); }, takeDown: async entry => { calls.push(["takeDown", entry.postId]); return { gone: true }; }, deleteComment: async entry => { calls.push(["comment", entry.commentId]); }, pause: async entry => { calls.push(["pause", entry.accountId]); }, isOwner: async userId => userId === owner, logLine: async entry => { calls.push(["log", entry.action]); } }); };
  let list = await desk().list(members);
  assert.equal(list[0].id, h(2), "a possible minor comes first");
  assert.equal(list[0].view, "", "and never carries a picture");
  assert.equal(list.find(row => row.id === h(1)).view, `https://private.example/quarantine/${key}`);
  assert.equal(list.find(row => row.id === h(1)).member.id, seller, "the sender, from the folder");
  assert.equal(list.at(-1).view, "", "a decided one has no picture");
  assert.ok(!JSON.stringify(list).includes("example.test"), "no email address reaches the page");
  const act = async (n, action) => { const one = desk(), answer = await one.act({ id: h(n), action, requestId: request(), by: owner, members }); return [answer.error ? answer.status : answer.done, calls]; };
  assert.deepEqual(await act(1, "ok"), ["ok", [["invoke", "back"], ["log", "safety_ok"]]]);
  assert.deepEqual(await act(1, "pause"), ["pause", [["pause", seller], ["invoke", "remove"]]]);
  assert.deepEqual(await act(2, "ok"), [409, []]);
  assert.deepEqual(await act(2, "remove"), [409, []]);
  assert.deepEqual(await act(2, "pause"), ["pause", [["pause", seller]]], "the locked one stays open");
  assert.deepEqual(await act(2, "reported"), ["reported", [["close", "reported"], ["log", "safety_reported"]]]);
  assert.deepEqual(await act(1, "reported"), [400, []]);
  assert.deepEqual(await act(3, "remove"), ["remove", [["takeDown", "p"], ["close", "removed"], ["log", "safety_remove"]]]);
  assert.deepEqual(await act(4, "remove"), ["remove", [["comment", "c"], ["close", "removed"], ["log", "safety_remove"]]]);
  assert.deepEqual(await act(5, "remove"), [400, []]);
  assert.deepEqual(await act(6, "pause"), [400, []], "an owner is never paused");
  assert.deepEqual(await act(7, "ok"), [409, []]);
  assert.deepEqual(await act(1, "erase"), [400, []]);

  // The function: no way in from the web, created off, deletes only in the quarantine, never a word of SYNC.
  const template = fs.readFileSync("infrastructure/safety/template.yaml", "utf8").replace(/\r\n/g, "\n"), code = fs.readFileSync("infrastructure/safety/index.mjs", "utf8");
  assert.ok(!/FunctionUrl|HttpApi|execute-api/.test(template));
  assert.match(template, /Default: DISABLED/);
  assert.equal((template.match(/State: !Ref State/g) || []).length, 3);
  assert.match(template, /s3:DeleteObject', 's3:DeleteObjectVersion'\]\n\s+Resource: !Sub 'arn:aws:s3:::\$\{MediaBucketName\}\/quarantine\/\*'/);
  assert.match(code, /new SESv2Client\(\{ region: "us-east-1" \}\)/, "DanzStak's mail goes out from us-east-1");
  assert.ok(!/\d{12}/.test(template), "no account number");
  assert.ok(!/Messages|Conversations|MessageTable/i.test((template + code).replace(/messages\//g, "").match(/table\/[\w-]+|TableName: "[^"]+"/g).join(" ")), "no message table");
  assert.ok(!/log\([^)]*\bkey\b|console\.\w+\([^)]*\bname\b/.test(fs.readFileSync("infrastructure/safety/media-check.mjs", "utf8")), "a file's name is never logged");
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /Sid = "SafetyDecision"[\s\S]{0,300}lambda:InvokeFunction[\s\S]{0,120}function:DANZSTAK-Safety"/);
  // The two lines the owner said yes to (24 Dec 2026: "yes add").
  assert.ok(fs.readFileSync("terms.html", "utf8").includes("Post pornography or sexually explicit images or videos, or offer illegal drugs or sexual services."));
  assert.ok(fs.readFileSync("privacy.html", "utf8").includes("Photos and videos you upload, including in private messages, are checked automatically for sexually explicit content by our hosting provider. If something is flagged, it is hidden and a person at DanzStak may look at it."));
  console.log("Media safety: ok");
})().catch(error => { console.error(error); process.exit(1); });
