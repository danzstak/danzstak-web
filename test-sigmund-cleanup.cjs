"use strict";
// "Clean up my profile": what he suggests, and above all what he must never call a copy.
const assert = require("node:assert/strict");
const C = require("./assets/sigmund-cleanup-core.js");
const me = "me", day = "2024-03-01T12:00:00.000Z"; let n = 0;
const post = (content, more = {}) => ({ postId: `p${String(++n).padStart(2, "0")}`, userId: me, isOwner: true, content, createdAt: day, audience: "public", mediaType: "", mediaUrl: "", ...more });
const ids = list => list.map(item => item.post.postId);

// Copies.
const a = post("Our single is out"), b = post("Our  single is out "), c = post("Our single is out", { createdAt: "2024-03-02T12:00:00.000Z" }), d = post("Our single is out", { isOwner: false, userId: "x" }), g = post("Our single is out", { groupId: "tribe" });
assert.deepEqual(ids(C.copies([a, b, c, d, g])), [b.postId], "same words, same moment; not another day, member or Tribe");
assert.deepEqual(ids(C.copies([a, b], { liked: new Map([[b.postId, 2]]) })), [a.postId], "the one people answered stays");
assert.deepEqual(ids(C.copies([a, b], { liked: new Map([[a.postId, 1], [b.postId, 2]]) })), [], "two that people answered are both left to the member");
const album = [1, 2, 3].map(i => post("Tour photos", { mediaType: "image", mediaUrl: `https://m/${i}` })), again = post("Tour photos", { mediaType: "image", mediaUrl: "https://m/9" });
assert.deepEqual(C.copies([...album, again]), [], "pictures nobody compared are never copies");
const prints = new Map([[album[0].postId, "A"], [album[1].postId, "B"], [album[2].postId, "C"], [again.postId, "B"]]);
assert.deepEqual(ids(C.copies([...album, again], { prints })), [again.postId], "one post's three photos stay; the photo brought in twice goes");

// Posts he'd let go, with the reason.
const mom = post("My mom is in the hospital"), quiet = post("My mom is in the hospital", { audience: "private" }), link = post("Shared source: https://example.com/a"), empty = post("Imported photo"), old = post("Tonight! Doors at 8"), fresh = post("Tonight! Doors at 8", { createdAt: "2026-12-22T12:00:00.000Z" }), flyer = post("Tonight! Doors at 8", { mediaType: "image", mediaUrl: "https://m/f" }), good = post("New LP on 180 gram vinyl https://nightshift.example"), pinned = post("Shared source: https://example.com/b", { pinnedUntil: "2027-01-20" });
const found = C.letGo([mom, quiet, link, empty, old, fresh, flyer, good, pinned], { now: Date.parse("2026-12-23T12:00:00Z") });
assert.deepEqual(found.map(item => [item.post.postId, item.reason, item.act]), [[mom.postId, "private", "private"], [link.postId, "link", "delete"], [empty.postId, "empty", "delete"], [old.postId, "oldShow", "delete"]], "private life is made Just me, never deleted for them; a flyer, a new show and a real post stay");
assert.equal(C.letGo([link], { kept: new Set([link.postId]) }).length, 0, "kept once, never suggested again");

// The profile and the words for the AI.
assert.deepEqual(C.missing({ name: "Night Shift", bio: "night-shift", location: "Oakland" }), ["photo", "cover", "bioName", "link"]);
assert.deepEqual(C.missing({ name: "N", bio: "Punk", location: "Oakland", website: "https://n.example", picture: "x", cover: "y" }), []);
const words = C.digest({ name: "Night Shift" }, [good, mom, quiet, d]);
assert.equal(words.posts, 1); assert.match(words.text, /180 gram/); assert.doesNotMatch(words.text, /hospital/, "private life and Just me posts never reach the AI");
assert.deepEqual(C.photos([flyer, mom, { ...flyer, postId: "z", audience: "private" }]).map(item => item.postId), [flyer.postId]);
console.log("Sigmund's clean-up: exact copies only (pictures compared), reasons for the rest, private life made Just me, nothing private to the AI.");
