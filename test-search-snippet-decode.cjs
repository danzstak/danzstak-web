"use strict";
// Owner 2026-12-06, a phone screenshot of the club finder: "There are some typos in the club discriptions". Search
// snippets came through with HTML codes ("We&#x27;re", "Tacoma&#x27;s"). The server decodes them where search results
// come in (club web leads, promoters, the AI EPK's search); the browser reads leads saved before as plain text.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const dir = path.join(__dirname, "infrastructure/auth-api");
  const { decodeHtml } = await import(pathToFileURL(path.join(dir, "ai-epk.mjs")).href);
  const { promoterLead } = await import(pathToFileURL(path.join(dir, "promoter-research.mjs")).href);
  assert.equal(decodeHtml("We&#x27;re honored to feature some of Tacoma&#x27;s best live bands"), "We're honored to feature some of Tacoma's best live bands");
  assert.equal(decodeHtml("Rock &amp; Roll &quot;live&quot; &#39;now&#39;"), "Rock & Roll \"live\" 'now'");
  const lead = promoterLead({ url: "https://joes-presents.example.com/", title: "Joe&#x27;s Booking Collective", description: "Tacoma&#x27;s <strong>best</strong> rock &amp; punk shows" }, { label: "Tacoma, Washington", position: [-122.44, 47.25] }, "promoters Tacoma");
  assert.ok(lead, "the fixture is a promoter lead");
  assert.equal(lead.name, "Joe's Booking Collective");
  assert.equal(lead.activityEvidence, "Tacoma's best rock & punk shows");
  const index = fs.readFileSync(path.join(dir, "index.mjs"), "utf8");
  assert.match(index, /const description = decodeHtml\(String\(result\.description/, "club web leads decode their snippets");
  assert.match(index, /const title = decodeHtml\(String\(result\.title/, "club web leads decode their titles");
  const browser = fs.readFileSync(path.join(__dirname, "assets/booking-discovery.js"), "utf8");
  assert.match(browser, /copy\.textContent = plainText\(lead\.description\)/, "saved leads read as plain text in the browser");
  assert.doesNotMatch(browser, /innerHTML\s*=\s*[^;]*lead\./, "a lead is never put on the page as HTML");
  console.log("Search snippet checks passed: HTML codes decoded in club, promoter and AI EPK search results.");
})().catch(error => { console.error(error); process.exitCode = 1; });
