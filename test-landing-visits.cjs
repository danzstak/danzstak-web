"use strict";
// Owner 2026-12-09: "how many landing page hits", "put that in the admin panel". The landing, UK and EU pages count one
// visit per browser tab through /signup/status?visit=<page>; Admin → Watch shows them under Visitors. Only a known page
// name adds to a known counter; nothing about the visitor is kept.
const fs = require("node:fs");
const assert = require("node:assert/strict");
(async () => {
  const O = await import("./infrastructure/auth-api/ops.mjs");
  assert.equal(O.visitField("landing"), "visitsLanding");
  assert.equal(O.visitField("uk"), "visitsUk");
  assert.equal(O.visitField("eu"), "visitsEu");
  for (const bad of ["", "constructor", "__proto__", "LANDING", "signups", undefined, null]) assert.equal(O.visitField(bad), "", `"${bad}" counts nothing`);
  for (const field of Object.values(O.VISIT_FIELDS)) assert.ok(O.COUNTER_FIELDS.includes(field), `${field} is a counter`);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const status = index.slice(index.indexOf("async function signupStatus"), index.indexOf("async function signupStatus") + 600);
  assert.match(status, /visitField\(event\.queryStringParameters\?\.visit\)/, "the status route reads ?visit");
  assert.match(status, /ops\.bump\(\{ \[visit\]: 1 \}\)/, "and adds one");
  assert.match(fs.readFileSync("assets/home.js", "utf8"), /"\/signup\/status" \+ visitQuery\("landing"\)/, "landing page counts itself");
  for (const page of ["uk", "eu"]) assert.match(fs.readFileSync(`assets/${page}.js`, "utf8"), new RegExp(`danzstak_visit_${page}.*\\?visit=${page}`), `${page} page counts itself once per tab`);
  const ops = fs.readFileSync("assets/ops.js", "utf8");
  for (const field of ["visitsLanding", "visitsUk", "visitsEu"]) assert.ok(ops.includes(`c.${field}`), `Admin shows ${field}`);
  for (const lang of ["it", "fr", "es"]) assert.match(ops, new RegExp(`${lang}: \\{ "Visitors": "[^"]+", "Landing page"`), `${lang} words`);
  console.log("Landing, UK and EU page visits are counted once per tab and shown in Admin → Watch.");
})().catch(error => { console.error(error); process.exit(1); });
