"use strict";
// the call-signaling pause gate runs from the template. A paused account can't message,
// post Dailies, ask for friends, send text over a call signal, make or edit Plans, or create call invites. Only a real
// top-level "delete" of a message is let through, decided on the parsed body.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const template = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8").replace(/\r\n/g, "\n");
const lines = template.split("\n");
const grab = prefix => { const found = lines.find(text => text.startsWith("          " + prefix)); assert.ok(found, `${prefix} must stay one line`); return found.slice(10); };
const routes = grab("const pausedRoutes=").split(";const pausedCopy=")[0] + ";";
const context = vm.createContext({ JSON, String, Array, Set });
vm.runInContext(`${routes}\n${grab("function parsedBody(")}\n${grab("function heldWhenPaused(")}\nthis.held = heldWhenPaused;`, context);
const held = (key, body) => context.held(key, { body: typeof body === "string" ? body : JSON.stringify(body) });

// a delete hidden anywhere but the top level is a normal message, so it is held.
assert.equal(held("POST /messages", { recipientEmail: "friend@example.com", content: "hi", z: { action: "delete" } }), true, "a send is held whatever else the body carries");
assert.equal(held("POST /messages", '{"action":"delete","recipientEmail":"friend@example.com","content":"hi","action":"send"}'), true, "a duplicate key: the value sendMessage reads decides");
assert.equal(held("POST /messages", { recipientEmail: "friend@example.com", content: "hi", note: '"action":"delete"' }), true, "the words inside a message don't count");
assert.equal(held("POST /messages", { action: "delete", messageId: "1700000000000#11111111-1111-4111-8111-111111111111" }), false, "a paused member can still delete their own message");
assert.equal(held("POST /messages", { action: "edit", messageId: "x", content: "new words" }), true, "editing writes new words, so it is held");
assert.equal(held("POST /messages", "not json"), true, "a body that doesn't parse is held");

// text over a call signal, Plans and call invites are held; hanging up is not.
assert.equal(held("POST /calls/signal", { mode: "text", signalType: "offer", recipientEmail: "friend@example.com" }), true, "text signals carry messages");
assert.equal(held("POST /calls/signal", { mode: "text", signalType: "hangup" }), false, "a paused member can always end a text session");
// Owner 19 Dec 2026: "Block paused calls". A paused member can't place a voice or video call; answering, hanging up and
// keeping a running call going are not held.
assert.equal(held("POST /calls/signal", { mode: "video", signalType: "offer" }), true, "a paused member can't place a video call");
assert.equal(held("POST /calls/signal", { mode: "phone", signalType: "offer" }), true, "a paused member can't place a voice call");
for (const mode of ["phone", "video"]) for (const signalType of ["answer", "hangup", "restart", "restart-answer"]) assert.equal(held("POST /calls/signal", { mode, signalType }), false, `${mode} ${signalType} is not held`);
// Owner 19 Dec 2026: "Add calls to message". The pause message names calls in every language (the Auth API's copy is the
// same word for word: test-admin-actions.cjs).
for (const words of ["posting, messages, calls and selling are off", "inviare messaggi, fare chiamate o vendere", "envoyer des messages, appeler et vendre", "enviar mensajes, hacer llamadas ni vender"]) assert.ok(template.includes(words), `the pause message says: ${words}`);
assert.ok(fs.readFileSync("assets/ops.js", "utf8").replace(/\r\n/g, "\n").includes("can't post, message, call or sell."), "the Ops page says calls are off too");
assert.equal(held("POST /plans", { title: "x" }), true, "making a Plan is held");
assert.equal(held("POST /calls/invites", { kind: "audio" }), true, "a call invite (it makes a friendship) is held");
assert.equal(held("POST /stories", {}), true);
assert.equal(held("POST /friends/request", {}), true);
assert.equal(held("GET /messages", {}), false, "reading is never held");
assert.equal(held("POST /friends/cancel", {}), false);

// Wiring: the core routes, the Plans wrapper (create and edit) and the call-invite wrapper all ask the same rule.
assert.match(template, /if\(heldWhenPaused\(key,event\)&&await accountPaused\(user\)\)return pausedReply\(event\);/);
assert.match(template, /if\(\(heldWhenPaused\(method\+' '\+event\.rawPath,event\)\|\|\(method==='PATCH'&&\/\^\\\/plans\\\/\[a-f0-9\]\{32\}\$\/\.test\(event\.rawPath\)\)\)&&await accountPaused\(user\)\)return pausedReply\(event\);\n\s+if\(method==='GET'&&event\.rawPath==='\/plans'\)/, "Plans: create and edit are held, before any Plan route");
assert.match(template, /if\(heldWhenPaused\(method\+' '\+path,event\)&&await accountPaused\(user\)\)return pausedReply\(event\);\n\s+if\(method==='POST'&&path==='\/calls\/invites'\)/, "call invites: held before the invite routes");
assert.ok(!/"action"\\s\*:\\s\*"delete"/.test(template), "no raw-text test of the body is left");
console.log("SYNC pause gate checks passed: only a top-level message delete skips the pause; text call signals, Plans and call invites are held.");
