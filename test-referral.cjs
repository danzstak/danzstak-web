"use strict";
// REFERRAL (owner 2026-12-17: "bring a 1 friend get 1 credit bring 3 get 5 credits. make a invite code"). One invite code
// per member; a new account keeps who brought it (once, never yourself); a friend counts once their profile is 75% done
// (checked on the server); 1 booking email credit at the first friend, 4 more at the third, nothing after; a paused or
// removed friend never counts. Plus the wiring: sign-up carries the code, the bell, Admin, Watch's "ref", it/fr/es words.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r\n/g, "\n");

// ---- a small DynamoDB stand-in: the condition and update forms referral.mjs and the gift writes use ----
function fakeDb() {
  const rows = new Map();
  const keyOf = (table, item) => `${table}|${item.userId?.S ?? item.userEmail?.S}|${item.tourId?.S ?? item.eventId?.S}`;
  const has = (item, name) => item && item[name] !== undefined;
  function condition(expression, item, values = {}, names = {}) {
    if (!expression) return true;
    return expression.split(" AND ").every(part => {
      let found;
      if ((found = /^attribute_not_exists\((\w+)\)$/.exec(part))) return !has(item, found[1]);
      if ((found = /^attribute_exists\((\w+)\)$/.exec(part))) return has(item, found[1]);
      if ((found = /^(\w+) = (:\w+)$/.exec(part))) return item?.[found[1]]?.N === values[found[2]].N;
      throw new Error(`fake db: unknown condition ${part}`);
    });
  }
  function update(item, expression, values = {}, names = {}) {
    const next = { ...item };
    const name = token => names[token] || token;
    const [setPart = "", addPart = ""] = (() => { const at = expression.indexOf(" ADD "); return at < 0 ? [expression, ""] : [expression.slice(0, at), expression.slice(at + 5)]; })();
    if (setPart.startsWith("SET ")) for (const clause of setPart.slice(4).split(/,\s*(?![^()]*\))/)) {
      const [left, right] = clause.split(" = ").map(text => text.trim());
      const ifNot = /^if_not_exists\((\w+), (:\w+)\)$/.exec(right);
      next[name(left)] = ifNot ? (next[name(ifNot[1])] ?? values[ifNot[2]]) : values[right];
    }
    else if (setPart.startsWith("ADD ")) return update(item, `SET updatedAt = :__ ADD ${setPart.slice(4)}`, { ...values, ":__": { S: "" } }, names);
    if (addPart) for (const clause of addPart.split(",")) {
      const [left, right] = clause.trim().split(" ");
      next[name(left)] = { N: String(Number(next[name(left)]?.N || 0) + Number(values[right].N)) };
    }
    return next;
  }
  async function transact(items) {
    const reasons = items.map(entry => {
      const op = entry.Put || entry.Update;
      const key = entry.Put ? keyOf(op.TableName, op.Item) : keyOf(op.TableName, op.Key);
      const ok = condition(op.ConditionExpression, rows.get(key), op.ExpressionAttributeValues, op.ExpressionAttributeNames);
      return { Code: ok ? "None" : "ConditionalCheckFailed" };
    });
    if (reasons.some(reason => reason.Code !== "None")) throw Object.assign(new Error("Transaction cancelled"), { name: "TransactionCanceledException", CancellationReasons: reasons });
    for (const entry of items) {
      if (entry.Put) rows.set(keyOf(entry.Put.TableName, entry.Put.Item), entry.Put.Item);
      else { const key = keyOf(entry.Update.TableName, entry.Update.Key); rows.set(key, update(rows.get(key) || { ...entry.Update.Key }, entry.Update.UpdateExpression, entry.Update.ExpressionAttributeValues, entry.Update.ExpressionAttributeNames)); }
    }
  }
  return {
    rows, transact,
    get: (table, key) => rows.get(keyOf(table, key)) || null,
    query: (table, partition) => [...rows.entries()].filter(([key]) => key.startsWith(`${table}|${partition}|`)).map(([, item]) => item)
  };
}

(async () => {
  const referral = await import("./infrastructure/auth-api/referral.mjs");
  const { giftPlan } = await import("./infrastructure/auth-api/ops.mjs");
  const { createReferral, cleanCode, makeCode, rewardFor, progressOf, profilePercent, REF_ALPHABET, REF_CODE, PROFILE_PARTS, REWARD_TOTAL } = referral;

  // ---- the code: 6 letters and digits, never 0, O, 1 or I ----
  assert.equal(REF_ALPHABET.length, 32);
  for (const banned of ["0", "O", "1", "I"]) assert.ok(!REF_ALPHABET.includes(banned), `no ${banned} in invite codes`);
  for (let i = 0; i < 300; i++) assert.match(makeCode(n => require("node:crypto").randomBytes(n)), REF_CODE);
  assert.equal(cleanCode(" k7m4-qx "), "K7M4QX", "spaces and dashes dropped, upper case");
  for (const bad of ["K7M4Q", "K7M4QXX", "K0M4QX", "KIM4QX", "", "<script>", null]) assert.equal(cleanCode(bad), "", `${bad} is no code`);

  // ---- the rewards: 1 at the first friend, 4 more at the third, nothing else; 5 in all ----
  assert.deepEqual([1, 2, 3, 4, 5, 10].map(rewardFor), [1, 0, 4, 0, 0, 0]);
  assert.equal(progressOf(3).credits, REWARD_TOTAL);
  assert.deepEqual([0, 1, 2, 3, 4].map(n => progressOf(n).credits), [0, 1, 1, 5, 5]);
  assert.deepEqual([0, 1, 2, 3].map(n => progressOf(n).nextAt), [1, 3, 3, null]);

  // ---- the 75% rule is profile-progress.js's own: the same eight parts, the same name rule ----
  const progressJs = read("assets/profile-progress.js");
  const pageParts = [...progressJs.match(/const PARTS = \[([\s\S]*?)\];/)[1].matchAll(/\["(\w+)"/g)].map(found => found[1]);
  assert.deepEqual(pageParts, [...PROFILE_PARTS], "the server counts the same eight parts as the page");
  assert.match(progressJs, /LAND_IN_MIX_AT = 75/);
  const full = { picture: "p", cover: "c", name: "Ana Ruiz", handle: "ana", bio: "b", location: "Rome", story: "s", website: "https://a.example" };
  assert.equal(profilePercent(full), 100);
  assert.equal(profilePercent({ ...full, story: "", website: "" }), 75);
  assert.equal(profilePercent({ ...full, story: "", website: "", bio: "" }), 63);
  assert.equal(profilePercent({ ...full, name: "DanzStak member" }), 88, "the default name doesn't count");

  // ---- the whole flow on the stand-in ----
  const db = fakeDb(), TOURS = "tours", NOTICES = "notices";
  const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
  const accounts = new Map(), profiles = new Map(), pausedIds = new Set();
  const addAccount = (n, profile = full) => { accounts.set(id(n), { active: true, email: `member${n}@example.com` }); profiles.set(id(n), profile); };
  const half = { ...full, cover: "", bio: "", story: "", website: "" };
  // Codes come out in a fixed order, the first one twice, so a taken code is shown to be skipped.
  const codeBytes = [[0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5], [6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17], [18, 19, 20, 21, 22, 23]];
  let draw = 0;
  const randomBytes = () => Buffer.from(codeBytes[Math.min(draw++, codeBytes.length - 1)]);
  const { creditItems } = { creditItems: (accountId, plan, at) => plan.updates.map(({ partition = "", slot, add }) => ({ Update: { TableName: TOURS, Key: { userId: { S: partition + accountId }, tourId: { S: slot } },
    UpdateExpression: `SET updatedAt = :at ADD ${Object.keys(add).map((_, i) => `#g${i} :g${i}`).join(", ")}`,
    ExpressionAttributeNames: Object.fromEntries(Object.keys(add).map((name, i) => [`#g${i}`, name])),
    ExpressionAttributeValues: { ":at": { S: at }, ...Object.fromEntries(Object.entries(add).map(([, value], i) => [`:g${i}`, { N: String(value) }])) } } })) };
  const service = createReferral({
    tableName: TOURS, transact: db.transact, getItem: async key => db.get(TOURS, key), queryItems: async partition => db.query(TOURS, partition),
    randomBytes, giftPlan, creditItems, noticeTable: NOTICES,
    account: async accountId => accounts.get(accountId) || null, readProfile: async accountId => profiles.get(accountId) || null,
    paused: async accountId => pausedIds.has(accountId),
    authenticate: async event => event.session || null, corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]),
    now: () => Date.parse("2026-12-20T10:00:00Z")
  });
  const credits = accountId => Number(db.get(TOURS, { userId: { S: accountId }, tourId: { S: "TOUR_MANAGER#BOOKING_EMAIL_CREDITS" } })?.credits?.N || 0);
  const newSeat = { ok: true, existing: false };

  // Codes: made on first ask, kept for good, never shared.
  addAccount(1); addAccount(2);
  const codeA = await service.codeFor(id(1));
  assert.equal(await service.codeFor(id(1)), codeA, "the same code every time");
  const codeB = await service.codeFor(id(2));
  assert.notEqual(codeB, codeA, "a code already taken is never given again");
  assert.equal(await service.inviterOf(codeA.toLowerCase()), id(1));

  // Sign-up: once, never yourself, only a new account, never a paused inviter.
  assert.equal(await service.attach(id(1), codeA, newSeat), "self", "you can't bring yourself");
  assert.equal(await service.attach(id(9), "ZZZZZZ", newSeat), "unknown");
  assert.equal(await service.attach(id(9), codeA, { ok: true, existing: true }), "existing", "an account that already existed isn't brought by anyone");
  addAccount(3, half);
  assert.equal(await service.attach(id(3), codeA, newSeat), "attached");
  assert.equal(await service.attach(id(3), codeB, newSeat), "already", "who brought you never changes");
  assert.equal(db.get(TOURS, referral.byKey(id(3))).inviterId.S, id(1));
  pausedIds.add(id(2)); addAccount(4);
  assert.equal(await service.attach(id(4), codeB, newSeat), "inviter-paused", "a paused inviter brings nobody");
  pausedIds.delete(id(2));

  // Counted at 75%, once: 1 credit at the first friend.
  assert.equal(await service.check(id(3)), "not-yet", "under 75% doesn't count");
  assert.equal(credits(id(1)), 0);
  profiles.set(id(3), { ...half, bio: "b", story: "s" }); // 6 of 8 = 75%
  assert.equal(await service.check(id(3)), "counted");
  assert.equal(await service.check(id(3)), "already", "counted once");
  assert.equal(credits(id(1)), 1, "1 booking email credit at the first friend");
  const balance = db.get(TOURS, { userId: { S: id(1) }, tourId: { S: "TOUR_MANAGER#BOOKING_EMAIL_CREDITS" } });
  assert.equal(balance.giftedCredits.N, "1", "the gifted balance, so a refund never pays it back");
  const ledger = db.query(TOURS, id(1)).filter(item => item.tourId.S.startsWith("TOUR_MANAGER#LEDGER#"));
  assert.equal(ledger.length, 1); assert.equal(ledger[0].entryType.S, "referral", "its own log line: referral");
  const notice = db.get(NOTICES, { userEmail: { S: "member1@example.com" }, eventId: { S: `referral#${id(3)}` } });
  assert.equal(notice.type.S, "referral"); assert.equal(notice.actorEmail.S, "member3@example.com"); assert.equal(notice.quantity.N, "1");
  const opsLine = db.get(TOURS, { userId: { S: "ops-log" }, tourId: { S: `referral#${id(3)}` } });
  assert.equal(opsLine.action.S, "referral"); assert.ok(!JSON.stringify(opsLine).includes("@"), "the admin log keeps no address");

  // A paused friend and a removed friend never count.
  addAccount(5); await service.attach(id(5), codeA, newSeat); pausedIds.add(id(5));
  assert.equal(await service.check(id(5)), "not-yet", "a paused friend gives nothing");
  addAccount(6); await service.attach(id(6), codeA, newSeat); accounts.set(id(6), { active: false, email: "member6@example.com" });
  assert.equal(await service.check(id(6)), "not-yet", "a removed friend gives nothing");
  assert.equal(credits(id(1)), 1);

  // The second friend: no credit. The third: 4 more (5 in all). A fourth: nothing.
  addAccount(7); await service.attach(id(7), codeA, newSeat);
  addAccount(8); await service.attach(id(8), codeA, newSeat);
  addAccount(10); await service.attach(id(10), codeA, newSeat);
  // The inviter's page checks friends not counted yet and answers with the progress.
  const status = await service.status(id(1));
  assert.equal(status.code, codeA); assert.equal(status.link, `https://danzstak.com/?ref=${codeA}`);
  assert.equal(status.friends, 4, "every friend at 75% is counted, the 4th too");
  assert.equal(credits(id(1)), 5, "1 at the first, 4 more at the third, nothing at the 4th");
  assert.equal(status.credits, 5); assert.equal(status.done, true);
  const notices = db.query(NOTICES, "member1@example.com");
  assert.equal(notices.length, 2, "a bell notice only when credits come");
  assert.deepEqual(notices.map(item => item.quantity.N).sort(), ["1", "4"]);
  // A paused friend stays out even after the others are counted.
  assert.equal(await service.check(id(5)), "not-yet");

  // Admin: who brought whom.
  const brought = await service.broughtBy();
  assert.equal(brought.get(id(3)), id(1)); assert.ok(!brought.has(id(4)), "refused sign-ups aren't listed");

  // Routes: GET /referral (signed in), POST /referral/check (our own origin only).
  const ask = (method, pathName, session, origin = "https://danzstak.com") => service.handle({ session, headers: { origin } }, method, pathName);
  assert.equal((await ask("GET", "/referral", null)).statusCode, 401);
  const answer = await ask("GET", "/referral", { userId: id(2) });
  assert.equal(answer.statusCode, 200); assert.equal(JSON.parse(answer.body).code, codeB); assert.equal(JSON.parse(answer.body).friends, 0);
  assert.equal((await ask("POST", "/referral/check", { userId: id(3) }, "https://evil.example")).statusCode, 403);
  assert.equal(JSON.parse((await ask("POST", "/referral/check", { userId: id(3) })).body).result, "already");
  assert.equal((await ask("POST", "/referral", { userId: id(2) })).statusCode, 405);
  pausedIds.add(id(2));
  assert.equal((await ask("GET", "/referral", { userId: id(2) })).statusCode, 403, "a paused member gets no invite code");
  assert.equal(await service.handle({ headers: {} }, "GET", "/somewhere-else"), null);

  // ---- the wiring ----
  const api = read("infrastructure/auth-api/index.mjs");
  assert.match(api, /if \(mode === "signup" && cleanReferralCode\(referral\)\) pendingItem\.referral = \{ S: cleanReferralCode\(referral\) \};/, "sign-up keeps a code that looks like one");
  assert.match(api, /event\.queryStringParameters\?\.src, event\.queryStringParameters\?\.ref\);/, "Sign Up passes ?ref= on");
  assert.match(api, /seat\.existing === false && pending\.referral\?\.S \? await referral\.attach\(user\.sub, pending\.referral\.S, seat\)/, "only a new account is attached");
  assert.match(api, /if \(brought === "attached"\) await ops\.source\("signup", REF_SOURCE\)/, "a sign-up with a code counts as source ref");
  assert.match(api, /path === "\/referral" \|\| path === "\/referral\/check"/);
  assert.match(api, /\.\.\.referralNoticeFields\(item\)/, "the bell list carries the credits");
  assert.match(api, /broughtBy: \(\) => referral\.broughtBy\(\)/, "Admin → Members gets who brought whom");
  const ops = read("infrastructure/auth-api/ops.mjs");
  assert.match(ops, /SOURCE_TAGS = Object\.freeze\(\[[^\]]*"ref"[,\]]/, "Watch counts ref");
  assert.match(ops, /member\.broughtBy = \{ id: inviter\.id, name: inviter\.name, handle: inviter\.handle \}/);
  const opsPage = read("assets/ops.js");
  assert.match(opsPage, /ref: "Invite code"/); assert.match(opsPage, /t\("Brought by \{name\}"/);
  const deploy = read("aws-deploy-auth-api.ps1");
  for (const route of ["GET /referral", "POST /referral/check"]) assert.ok(deploy.includes(`"${route}"`), `${route} is in the deploy's route list`);
  assert.match(read("scripts/deploy-smoke.cjs"), /\["Invite friends", "\/referral"\]/, "the smoke check reaches the route");

  // The landing page: ?ref= kept for the visit, a typed code, both sent with Sign Up.
  const home = read("assets/home.js"), landing = read("index.html");
  assert.match(landing, /<label for="inviteCode">Invite code \(optional\)<\/label><input id="inviteCode"/);
  assert.match(home, /sessionStorage\.setItem\("danzstak_ref", code\)/);
  assert.match(home, /window\.location\.assign\(withInvite\(withSource\(signupBtn\.dataset\.signupUrl\)\)\)/);
  assert.match(home, /\/\^\[A-HJ-NP-Z2-9\]\{6\}\$\//, "the page knows the code's shape");
  // Menu → Invite friends, the Control Panel card, the bell, the friend's own check after a profile save.
  const feed = read("feed.html"), dash = read("dashboard.html"), panel = read("assets/referral.js"), bell = read("assets/feed-enhancements.js");
  assert.match(feed, /id="menuInviteFriends" data-referral-open>.*<span class="menu-label">Invite friends<\/span>/);
  // Owner 18 Dec 2026: "Need to put the invite under how danzstak works": the menu's second row, above Mix.
  assert.match(feed, /<span class="menu-label">How DanzStak works<\/span><\/a>\n(?:\s*<!--[\s\S]*?-->\n)?\s*<button type="button" class="menu-action" id="menuInviteFriends"/, "Invite friends comes right under How DanzStak works");
  assert.ok(feed.indexOf('id="menuInviteFriends"') < feed.indexOf('<p class="menu-section-heading">Mix</p>'), "above Mix");
  assert.match(feed, /assets\/referral\.js\?v=\d+/); assert.match(dash, /assets\/referral\.js\?v=\d+/); assert.match(dash, /id="dashInvite"/);
  assert.match(panel, /navigator\.share\(\{ title: "DanzStak"/); assert.match(panel, /navigator\.clipboard\.writeText\(state\.link\)/);
  assert.match(panel, /"\{n\} of 3 friends · 4 more credits at 3"/, "the owner's progress words");
  assert.match(bell, /kind === "referral" \? say\(/);
  assert.match(read("assets/profile-progress.js"), /\/referral\/check/);
  const sw = read("service-worker.js");
  for (const file of ["/assets/referral.js", "/assets/referral.css"]) assert.ok(sw.includes(`"${file}"`), `${file} works offline`);

  // Every new word in it/fr/es (and de).
  const panelWords = [...panel.matchAll(/\bt\("([^"]+)"/g)].map(found => found[1]);
  assert.ok(panelWords.length >= 12);
  const words = Function(`return ${panel.match(/const WORDS = (\{[\s\S]*?\n  \});/)[1]}`)();
  const cardBlock = panel.match(/const CARD_WORDS = (\{[\s\S]*?\n  \});/); // LAUNCH-KIT's card words sit in their own block
  if (cardBlock) for (const [code, list] of Object.entries(Function(`return ${cardBlock[1]}`)())) Object.assign(words[code], list);
  for (const language of ["it", "fr", "es", "de"]) for (const word of new Set(panelWords)) assert.ok(words[language][word], `${language}: "${word}"`);
  const i18n = read("assets/i18n.js");
  const keys = JSON.parse(i18n.match(/const referralKeys=(\[[^\]]*\]);/)[1]);
  for (const key of ["Invite code (optional)", "Invite friends", "{name} joined with your code: 1 booking email credit", "{name} joined with your code: {count} booking email credits", "That invite code doesn't look right. Check it, or leave it empty."]) assert.ok(keys.includes(key), key);
  const referralWords = Function(`return ${i18n.match(/const referralWords=(\{[\s\S]*?\n \});/)[1]}`)();
  for (const language of ["it", "fr", "es", "de"]) {
    const row = referralWords[language];
    assert.ok(Array.isArray(row) && row.length === keys.length && row.every(Boolean), `i18n ${language} has every referral word`);
  }
  for (const [language, phrase] of [["it", "1 credito email di booking"], ["fr", "1 crédit e-mail de booking"], ["es", "1 crédito de correo de contratación"]]) assert.ok(i18n.includes(phrase), `${language} bell line`);

  console.log("Referral: 6-character codes (no 0/O/1/I), one per member, never shared; once, never yourself, only a new account, never a paused inviter; counted once at 75% (the page's eight parts, on the server); 1 credit then 4 more at the third, nothing at the 4th; paused or removed friends never count; gifted balance, referral log line, bell notice; Admin brought-by, Watch ref; ?ref= and a typed code carried through Sign Up; it/fr/es/de.");
})().catch(error => { console.error(error); process.exit(1); });
