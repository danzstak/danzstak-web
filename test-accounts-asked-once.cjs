"use strict";
// The sign-in service answers only so many account lookups a second for the whole site (2026-12-23: Mix answered 500 with
// TooManyRequestsException). An answer is kept five minutes; "too many requests" is asked again twice; nothing found is not kept.
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const source = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
const from = source.indexOf("const accountEmails = new Map();"), code = source.slice(from, source.indexOf("// READ POSTS WITH SERVER", from));
let calls = 0, answers = [], now = 1000;
const busy = () => Object.assign(new Error("Too many requests"), { name: "TooManyRequestsException" });
const box = vm.createContext({ Map, Math, String, Promise, Date: { now: () => now }, setTimeout: fn => fn(), userPoolId: "pool", ListUsersCommand: class { constructor(input) { this.input = input; } },
  cognito: { send: async () => { calls += 1; const answer = answers.shift(); if (answer instanceof Error) throw answer; return { Users: answer ? [{ Attributes: [{ Name: "email", Value: answer }] }] : [] }; } } });
vm.runInContext(`${code}; globalThis.ask = accountForSub;`, box);
(async () => {
  answers = [busy(), busy(), " Ana@Example.test "];
  assert.equal(await box.ask("a"), "ana@example.test"); assert.equal(calls, 3);
  assert.equal(await box.ask("a"), "ana@example.test"); assert.equal(calls, 3, "kept");
  now += 300001; answers = ["new@example.test"];
  assert.equal(await box.ask("a"), "new@example.test", "asked again after five minutes");
  answers = ["", "late@example.test"];
  assert.equal(await box.ask("b"), ""); assert.equal(await box.ask("b"), "late@example.test", "nothing found is not kept");
  answers = [busy(), busy(), busy()]; await assert.rejects(box.ask("c"), { name: "TooManyRequestsException" });
  answers = [new Error("down")]; const before = calls; await assert.rejects(box.ask("d")); assert.equal(calls, before + 1, "other errors are not repeated");
  console.log("Accounts asked once: kept five minutes, busy answers asked again, nothing else repeated.");
})().catch(error => { console.error(error); process.exit(1); });
