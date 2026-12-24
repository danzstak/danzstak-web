"use strict";
// The Sigmund connector page, sigmund-connector.html, with llms.txt and server.json (docs/tasks/64-sigmund-connector.md
// sections 7, 9 and 9c; owner 21 Dec: "Submit without sign-in"). Plain words, no tech words but the address, no
// numbers in print, the DanzStak logo and Sigmund's logo, every tool the live server lists, and the same address and name
// everywhere.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const page = fs.readFileSync("sigmund-connector.html", "utf8");
  const words = page.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<head>[\s\S]*?<\/head>/, "").replace(/<code>[^<]*<\/code>/g, "").replace(/<[^>]+>/g, " ");
  const M = await import(pathToFileURL(path.resolve("infrastructure/auth-api/sigmund-mcp.mjs")).href);

  assert.match(page, /<link rel="canonical" href="https:\/\/danzstak\.com\/sigmund-connector\.html">/);
  assert.equal((page.match(/<h1/g) || []).length, 1, "one heading");
  assert.match(page, /<img class="howto-logo" src="\/assets\/danzstak-logo\.png"[^>]*alt="DanzStak">/, "the DanzStak logo is on the page");
  assert.match(page, /src="\/assets\/sigmund-connector\/logo-512\.png"[^>]*alt="Sigmund"/, "Sigmund's logo is on the page");
  assert.doesNotMatch(words, /\$|€|£|\d/, "no prices or numbers in the words");
  assert.doesNotMatch(words, /\b(MCP|server|OAuth|token|endpoint|plugin|agent|agency)\b/i, "no tech words, never agent or agency");
  assert.doesNotMatch(page, /<script>|style="/, "no inline script or style under the page's CSP");
  for (const m of page.matchAll(/(?:href|src)="([^"]+)"/g)) assert.ok(/^(\/|https:|#|mailto:support@danzstak\.com$)/.test(m[1]), `"${m[1]}" is linked from the site root`);
  assert.ok(fs.existsSync("assets/sigmund-connector/logo-512.png") && fs.existsSync("assets/sigmund-connector.css"));

  // The address, the name and every tool match the live server's own.
  const address = `https://mcp.danzstak.com${M.MCP_PATH}`;
  assert.match(page, new RegExp(`<code>${address.replace(/[./]/g, "\\$&")}</code>`));
  assert.match(words, new RegExp(M.MCP_SERVER.title));
  const titles = { ask_sigmund: "Ask Sigmund", find_clubs: "Find clubs", find_outlets: "Find press, radio and record shops", review_epk: "Review an EPK", plan_run: "Plan a run", write_press_release: "Write a press release", plan_promo: "Plan the promo" };
  const listed = M.TOOLS.map(tool => tool.name);
  assert.deepEqual([...listed].sort(), Object.keys(titles).sort(), "the page covers exactly the tools the server lists");
  for (const title of Object.values(titles)) assert.match(page, new RegExp(`<strong>${title}</strong>`), title);
  // What it keeps, as the code keeps it: counts only, for about four months; the address hashed with the day's random key.
  assert.match(page, /keeps only those counts, for about four months/);
  const mcpCode = fs.readFileSync("infrastructure/auth-api/sigmund-mcp.mjs", "utf8");
  assert.match(mcpCode, /expiresAt = :ttl"[\s\S]{0,400}ttl\(120 \* 86400\)/, "counts live about four months");
  assert.match(mcpCode, /hashed with the day's random key and never stored/);
  assert.match(page, /support@danzstak\.com/);

  // Reached by its plain address and its slash forms; in the sitemap.
  const rules = JSON.parse(fs.readFileSync("infrastructure/amplify-custom-rules.json", "utf8"));
  for (const source of ["/sigmund-connector", "/sigmund-connector/", "/sigmund-connector.html/"])
    assert.deepEqual(rules.find(rule => rule.source === source), { source, target: "/sigmund-connector.html", status: "301" }, source);
  assert.match(fs.readFileSync("sitemap.xml", "utf8"), /<loc>https:\/\/danzstak\.com\/sigmund-connector\.html<\/loc>/);

  // llms.txt and server.json say the same.
  const llms = fs.readFileSync("llms.txt", "utf8");
  assert.match(llms, /^# DanzStak\r?\n/, "llms.txt starts with its title (any line ending: CI checks out on Windows)");
  assert.ok(llms.includes(address) && llms.includes("https://danzstak.com/sigmund-connector.html"));
  const server = JSON.parse(fs.readFileSync("server.json", "utf8"));
  assert.equal(server.name, M.MCP_SERVER.name);
  assert.equal(server.title, M.MCP_SERVER.title);
  assert.equal(server.version, M.MCP_SERVER.version);
  assert.ok(server.description.length <= 100, "the registry allows a description of at most a hundred characters");
  assert.deepEqual(server.remotes, [{ type: "streamable-http", url: address }]);

  // Sigmund points people to this page.
  const S = await import(pathToFileURL(path.resolve("infrastructure/auth-api/sigmund.mjs")).href);
  assert.match(String(S.RULES), /danzstak\.com\/sigmund-connector\.html shows how/);

  console.log("sigmund connector page: ok");
})().catch(error => { console.error(error); process.exit(1); });
