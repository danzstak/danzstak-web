#!/usr/bin/env node
"use strict";
// Royalty services (spec 98 step 1): data/royalty-services.json is the source, with where each fact came from.
// This makes the two copies that ship:
//   assets/royalty-services.js                 for the Royalties page, loaded only when Services opens
//   infrastructure/auth-api/royalty-services.mjs for the server, which checks the ids a member saves
// Run after any change to the source:  node scripts/make-royalty-services.cjs   (--check fails when a copy is out of date)
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const SOURCE = path.join(ROOT, "data", "royalty-services.json");
const PAGE = path.join(ROOT, "assets", "royalty-services.js");
const SERVER = path.join(ROOT, "infrastructure", "auth-api", "royalty-services.mjs");
const PAGE_FIELDS = ["id", "name", "country", "iso", "side", "group", "who", "status", "pays", "join", "cost", "join_url", "residents_only", "read", "read_on"];
const SERVER_FIELDS = ["id", "name", "country", "iso", "group", "who", "status"];
// A Windows checkout turns every \n into \r\n; read every file as the site serves it.
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const pick = (service, fields) => Object.fromEntries(fields.map(field => [field, service[field]]));
// Only an https address gets a button on the page; any other is kept out of the page's copy.
const safe = service => ({ ...service, join_url: /^https:\/\//.test(service.join_url || "") ? service.join_url : "" });

function make() {
  const all = JSON.parse(read(SOURCE)).map(service => { const { gaps, ...rest } = service; return rest; }); // gaps stay out of the public repo
  const page = all.map(service => pick(safe(service), PAGE_FIELDS)), server = all.map(service => pick(service, SERVER_FIELDS));
  const head = "// Made by scripts/make-royalty-services.cjs from data/royalty-services.json. Don't edit by hand.\n";
  return {
    page: `${head}"use strict";\n((root, list) => { if (typeof module === "object" && module.exports) module.exports = list; else root.danzstakRoyaltyServices = list; })(typeof self === "undefined" ? this : self, ${JSON.stringify(page)});\n`,
    server: `${head}export const ROYALTY_SERVICES = ${JSON.stringify(server)};\nexport const SERVICE_IDS = new Set(ROYALTY_SERVICES.map(service => service.id));\nexport const SOCIETY_IDS = new Set(ROYALTY_SERVICES.filter(service => service.group === "society").map(service => service.id));\n`
  };
}

const made = make();
if (process.argv.includes("--check")) {
  const stale = [[PAGE, made.page], [SERVER, made.server]].filter(([file, text]) => !fs.existsSync(file) || read(file) !== text).map(([file]) => path.relative(ROOT, file));
  if (stale.length) { console.error(`Out of date: ${stale.join(", ")}. Run node scripts/make-royalty-services.cjs`); process.exit(1); }
  console.log("Royalty services up to date.");
} else {
  fs.writeFileSync(PAGE, made.page); fs.writeFileSync(SERVER, made.server);
  console.log(`Wrote ${path.relative(ROOT, PAGE)} (${made.page.length} bytes) and ${path.relative(ROOT, SERVER)} (${made.server.length} bytes).`);
}
