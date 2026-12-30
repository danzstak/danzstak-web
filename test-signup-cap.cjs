"use strict";
// Doors open for 250 accounts (owner 2026-11-29: "open danzstak up for 250 users"; anyone may join until the places
// are gone, then "Testing is full" with a waitlist). Checks the rule itself with an in-memory table, then the wiring:
// sign-up and sign-in both ask it, and the landing page has no waitlist (owner 29 Dec 2026).
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");

(async () => {
  const { createSignupCap, SIGNUP_CAP, GIFT_ON, validWaitlistEmail, waitlistLanguage } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/signup-cap.mjs")).href);
  assert.equal(SIGNUP_CAP, null, "owner 26 Dec 2026: remove the 250 limit"); assert.equal(GIFT_ON, true, "same day: keep the gift on until the owner says take it off");

  const conditional = () => Object.assign(new Error("condition"), { name: "ConditionalCheckFailedException" });
  function world({ existing = 0, cap = 3, created = {}, clock = { now: Date.parse("2026-12-01T10:00:00Z") } } = {}) {
    const table = new Map(), calls = { list: 0 };
    const deps = {
      sha256: value => `h(${value})`, cap, now: () => clock.now, log: () => {},
      getItem: async id => table.get(id) || null,
      putItem: async (id, fields, { onlyIfNew = false } = {}) => { if (onlyIfNew && table.has(id)) throw conditional(); table.set(id, { ...fields }); },
      addOne: async (id, limit) => { const item = table.get(id); if (!item || item.count >= limit) throw conditional(); item.count += 1; },
      removeOne: async id => { table.get(id).count -= 1; },
      listAccounts: async () => { calls.list++; return existing; },
      accountCreatedAt: async sub => created[sub] || ""
    };
    return { table, calls, clock, deps, capRule: createSignupCap(deps) };
  }

  // Seeded once from the accounts that already exist; they keep their places without being counted twice.
  let w = world({ existing: 2, cap: 4, created: { old1: "2026-11-01T00:00:00.000Z", new1: "2026-12-02T00:00:00.000Z", new2: "2026-12-02T01:00:00.000Z", new3: "2026-12-02T02:00:00.000Z" } });
  assert.deepEqual(await w.capRule.status(), { open: true, cap: 4, taken: 2, gift: true, left: 2 }, "and says how many places are left");
  assert.equal(w.table.get("signup-seats").count, 2);
  assert.deepEqual(await w.capRule.claim("old1"), { ok: true, existing: true }, "an account from before the limit is let in");
  assert.equal(w.table.get("signup-seats").count, 2, "and not counted again");
  assert.deepEqual(await w.capRule.claim("new1"), { ok: true, existing: false });
  assert.deepEqual(await w.capRule.claim("new1"), { ok: true, existing: true }, "a second sign-in takes no second place");
  assert.deepEqual(await w.capRule.claim("new2"), { ok: true, existing: false });
  assert.equal(w.table.get("signup-seats").count, 4);
  assert.deepEqual(await w.capRule.claim("new3"), { ok: false }, "the place after the last one is refused");
  assert.equal(w.table.get("signup-seats").count, 4, "a refusal takes nothing");
  assert.equal(w.table.has("h(seat:new3)"), false);
  assert.deepEqual(await w.capRule.status({ fresh: true }), { open: false, cap: 4, taken: 4, gift: true, left: 0 });
  assert.deepEqual(await w.capRule.claim("new1"), { ok: true, existing: true }, "members still get in when it is full");
  assert.deepEqual(await w.capRule.claim("old1"), { ok: true, existing: true });
  assert.equal(w.calls.list, 1, "the directory is counted once");

  // No limit: everyone gets in, nobody meets the waitlist, and everyone gets the gift until it is switched off.
  w = world({ existing: 260, cap: null }); assert.deepEqual(await w.capRule.status(), { open: true, cap: null, taken: 260, gift: true });
  assert.deepEqual(await Promise.all(["n1", "n2"].map(id => w.capRule.claim(id))), [{ ok: true, existing: false }, { ok: true, existing: false }]); assert.equal(w.table.get("signup-seats").count, 262); assert.deepEqual(await w.capRule.claim("n2"), { ok: true, existing: true });
  assert.deepEqual(await createSignupCap({ ...w.deps, gift: false }).claim("n3"), { ok: true, existing: false, gift: false });

  // Many people at once: never more places than the limit.
  w = world({ existing: 0, cap: 5 });
  const results = await Promise.all(Array.from({ length: 12 }, (_, n) => w.capRule.claim(`p${n}`)));
  assert.equal(results.filter(result => result.ok).length, 5);
  assert.equal(w.table.get("signup-seats").count, 5);

  // A place whose mark can't be written is given back.
  w = world({ existing: 0, cap: 2 });
  await w.capRule.status();
  const put = w.deps.putItem;
  w.deps.putItem = async (id, fields, options) => { if (id.startsWith("h(seat:")) throw new Error("write failed"); return put(id, fields, options); };
  let rule = createSignupCap(w.deps);
  assert.deepEqual(await rule.claim("x"), { ok: true, unchecked: true }, "our own failure never locks a person out");
  assert.equal(w.table.get("signup-seats").count, 0, "and the place is free again");

  // The table being down: let people in, say the doors are open, never throw.
  rule = createSignupCap({ ...w.deps, getItem: async () => { throw new Error("down"); } });
  assert.deepEqual(await rule.claim("y"), { ok: true, unchecked: true });
  assert.deepEqual(await rule.status(), { open: true, cap: 2 });

  // The landing page asks often: the answer is kept for 30 seconds, and a full house is seen at once after a refusal.
  w = world({ existing: 1, cap: 2, created: { a: "2026-12-05T00:00:00.000Z", b: "2026-12-05T00:00:00.000Z" } });
  let reads = 0; const get = w.deps.getItem; w.deps.getItem = async id => { reads++; return get(id); };
  rule = createSignupCap(w.deps);
  await rule.status(); const afterFirst = reads; await rule.status(); await rule.status();
  assert.equal(reads, afterFirst, "no table read while the answer is fresh");
  await rule.claim("a");
  assert.deepEqual(await rule.status(), { open: false, cap: 2, taken: 2, gift: true, left: 0 }, "a place taken shows straight away");

  assert.ok(validWaitlistEmail("ana@example.com")); assert.ok(!validWaitlistEmail("ana@")); assert.ok(!validWaitlistEmail("a b@example.com")); assert.ok(!validWaitlistEmail(`${"a".repeat(250)}@example.com`));
  assert.equal(waitlistLanguage("it-IT"), "it"); assert.equal(waitlistLanguage(""), "en"); assert.equal(waitlistLanguage("1x"), "en");

  // ---- wiring.
  const api = read("infrastructure/auth-api/index.mjs");
  const signup = api.slice(api.indexOf("async function startSignup("), api.indexOf("// COMPLETE SECURE LOGIN"));
  assert.match(signup, /if \(!passed && !\(await signupCap\.status\(\{ fresh: true \}\)\)\.open\) return redirect\(siteUrl \+ "\/\?signup=full"\);/, "Sign Up asks before sending anyone to create an account (a valid let-in pass aside)");
  assert.match(signup, /const passed = validPassCode\(passCode\) && await waitlistPassValid\(passCode\);/, "only a real, unexpired pass skips the full check");
  const login = api.slice(api.indexOf("async function completeLogin("));
  const claimAt = login.indexOf("signupCap.claim(user.sub"), sessionAt = login.indexOf('type: { S: "user_session" }');
  assert.ok(claimAt > login.indexOf("await verifyIdToken(") && claimAt < sessionAt, "the place is claimed after the identity is proven and before any session exists");
  assert.match(api, /method === "GET" && path === "\/signup\/status"/); assert.match(api, /method === "POST" && path === "\/waitlist"/);
  const waitlist = api.slice(api.indexOf("async function joinWaitlist("), api.indexOf("async function acceptLegalTerms("));
  assert.match(waitlist, /allowedOrigins\.has/); assert.match(waitlist, /validWaitlistEmail\(email\)/); assert.match(waitlist, /WAITLIST_MAX/);
  assert.doesNotMatch(waitlist, /console\.\w+\([^)]*email/, "no address in the logs");
  assert.match(read("aws-deploy-auth-api.ps1"), /"GET \/signup\/status", "POST \/waitlist"/);
  assert.match(read("scripts/deploy-smoke.cjs"), /path: "\/signup\/status"/);

  // ---- the landing page: no waitlist (owner 29 Dec 2026: "there should be no wait-list"). Sign Up is always offered;
  // the server's waitlist stays dormant behind SIGNUP_CAP = null.
  const page = read("index.html"), script = read("assets/home.js");
  assert.doesNotMatch(page, /id="waitlist|Testing is full|Join the waitlist/, "no waitlist box on the landing page");
  assert.doesNotMatch(script, /showWaitlist|homeFetch\("\/waitlist"|params\.get\("signup"\) === "full"/, "nothing on the landing page turns Sign Up into a waitlist");
  assert.match(script, /homeFetch\("\/signup\/status"/, "still asks the door, for the founding gift line");
  const i18n = read("assets/i18n.js");
  for (const word of ["That didn't save. Check your connection and try again.", "Enter a valid email address.", "Email"]) assert.ok(i18n.split(JSON.stringify(word) + ":").length - 1 >= 3, `"${word}" is translated (it/fr/es)`);
  for (const word of ["Testing is full", "Join the waitlist", "You're on the list. We'll write once when places open.", "Already a member? Log In still works."]) assert.ok(!i18n.includes(JSON.stringify(word) + ":"), `"${word}" is gone from the site's words`);
  for (const lang of ["en", "it", "fr", "es"]) assert.doesNotMatch(read(`assets/help-content.${lang}.js`), /Testing is full|limited number of accounts|numero limitato di account|nombre limité de comptes|número limitado de cuentas/, "Help says anyone can join");
  console.log("signup cap: ok");
})().catch(error => { console.error(error); process.exit(1); });
