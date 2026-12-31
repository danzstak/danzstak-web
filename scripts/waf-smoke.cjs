#!/usr/bin/env node
// Firewall smoke test (infrastructure/waf/README.md): normal use of the live site must never get a web-firewall 403.
// Opens the main pages in a real browser and walks the sign-up and sign-in redirects to the hosted pages, recording
// every response from the two firewalled hosts (the website and the Cognito sign-in domain). Any 403 there fails the run.
// The API (api.danzstak.com) is not behind the web firewall; the last block only shows it answers (401 without a session).
// Read-only: no account is created, nothing is posted, no form is submitted.
//   node scripts/waf-smoke.cjs            (DANZSTAK_BASE_URL / DANZSTAK_API_URL override the hosts)
const { chromium } = require("playwright");

const BASE = (process.env.DANZSTAK_BASE_URL || "https://danzstak.com").replace(/\/$/, "");
const API = (process.env.DANZSTAK_API_URL || "https://api.danzstak.com").replace(/\/$/, "");
const PAGES = [
  ["home", "/"],
  ["home, signed-out return link", "/?next=%2Ffeed.html"],
  ["feed (posting)", "/feed.html"],
  ["new post", "/post.html"],
  ["EPK", "/epk.html"],
  ["EPK builder (save, upload)", "/epk-builder.html"],
  ["SYNC", "/sync.html"],
  ["messages (SYNC text)", "/messages.html"],
  ["profile", "/profile.html?member=smoke-test"],
  ["gigs", "/gigs.html?view=open"],
  ["royalties", "/royalties.html"],
  ["Signal", "/signal.html"],
  ["help", "/help.html"],
];
// /auth/signup first asks for the terms on danzstak.com, then sends the member to the hosted /signup page; the test opens
// that page straight from the log-in redirect (same app, same return address) so the sign-up rule's path is exercised too.
const SIGN_IN = [["sign up (terms step)", "/auth/signup"], ["log in", "/auth/login"]];
const API_PROBES = [["EPK save/load", "GET", "/epk"], ["messages", "GET", "/conversations"], ["notifications", "GET", "/notifications"]];

const firewalled = (u) => { try { const h = new URL(u).hostname; return h === new URL(BASE).hostname || h === "www." + new URL(BASE).hostname || h.endsWith(".amazoncognito.com") || h.startsWith("auth."); } catch { return false; } };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const blocked = []; let seen = 0;
  page.on("response", (r) => { if (!firewalled(r.url())) return; seen++; if (r.status() === 403) blocked.push(`${r.status()} ${r.request().method()} ${r.url().slice(0, 140)}`); });
  const rows = [];
  for (const [name, path] of PAGES) {
    const r = await page.goto(BASE + path, { waitUntil: "load", timeout: 45000 }).catch((e) => ({ status: () => "ERR " + e.message.split("\n")[0] }));
    await page.waitForTimeout(1500);
    rows.push([name, path, r.status()]);
  }
  for (const [name, path] of SIGN_IN) {
    const r = await page.goto(API + path, { waitUntil: "load", timeout: 45000 }).catch((e) => ({ status: () => "ERR " + e.message.split("\n")[0] }));
    const host = (() => { try { const u = new URL(page.url()); return u.hostname.replace(/^[^.]+(?=\.auth\.)/, "<pool>") + u.pathname; } catch { return "?"; } })();
    rows.push([name, `${path} -> ${host}`, r.status()]);
    if (path === "/auth/login" && /\/login$/.test(new URL(page.url()).pathname)) {
      const u = new URL(page.url()); u.pathname = "/signup";
      const s = await page.goto(u.toString(), { waitUntil: "load", timeout: 45000 }).catch((e) => ({ status: () => "ERR " + e.message.split("\n")[0] }));
      rows.push(["sign up (hosted page)", "<pool>.auth.us-east-1.amazoncognito.com/signup", s.status()]);
    }
  }
  for (const [name, method, path] of API_PROBES) {
    const res = await ctx.request.fetch(API + path, { method, headers: { Origin: BASE }, failOnStatusCode: false }).catch(() => null);
    rows.push([`${name} (API, not firewalled)`, `${method} ${path}`, res ? res.status() : "ERR"]);
  }
  await browser.close();
  for (const [a, b, c] of rows) console.log(`${String(c).padEnd(4)} ${a.padEnd(34)} ${b}`);
  console.log(`\n${seen} responses from firewalled hosts; ${blocked.length} were 403.`);
  if (blocked.length) { console.log(blocked.join("\n")); process.exit(1); }
  const bad = rows.filter(([n, , c]) => typeof c !== "number" || c >= 500 || (c === 403 && !n.includes("not firewalled")));
  if (bad.length) { console.log("Failed:", bad.map((r) => r[0]).join(", ")); process.exit(1); }
  console.log("PASS: no web-firewall 403 on normal use.");
})();
