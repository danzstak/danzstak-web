process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// The Signal's outlet invite (spec 53 Part 2, queue SIGNAL-INVITE part 3): one Yes/No email per outlet, ever; links that
// change nothing on a GET; Yes joins, No suppresses for good; Germany and Austria never get email.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const mod = await import("./infrastructure/auth-api/signal-invite.mjs");
  const { createSignalInvite, inviteBlocked, inviteMail, inviteLanguage, inviteTokenHash, validInviteToken, INVITE_DAYS, POSTAL_ADDRESS } = mod;

  const base = { key: "outlet:noise.example", host: "noise.example", name: "Noise Mag", status: "candidate", channel: "email", contactEmail: "news@noise.example", sourceUrl: "https://noise.example/submit", languages: [] };

  // Who can be invited.
  assert.equal(inviteBlocked(base), "");
  assert.match(inviteBlocked({ ...base, status: "invited" }), /Already invited/);
  assert.match(inviteBlocked({ ...base, invitedAt: "2026-12-01T00:00:00Z" }), /Already invited/);
  assert.match(inviteBlocked({ ...base, status: "joined" }), /Only a candidate/);
  assert.match(inviteBlocked({ ...base, host: "laut.de" }), /Germany or Austria/);
  assert.match(inviteBlocked({ ...base, host: "musik.at" }), /Germany or Austria/);
  assert.match(inviteBlocked({ ...base, channel: "form_only" }), /Use their form/);
  assert.match(inviteBlocked({ ...base, contactEmail: "" }), /Use their form/);
  assert.match(inviteBlocked({ ...base, sourceUrl: "" }), /Read their site first/);

  // Language: the outlet's own, else its country, else English.
  assert.equal(inviteLanguage({ ...base, languages: ["it"] }), "it");
  assert.equal(inviteLanguage({ ...base, host: "rock.fr" }), "fr");
  assert.equal(inviteLanguage({ ...base, host: "rock.es" }), "es");
  assert.equal(inviteLanguage(base), "en");

  // The email: two buttons, the one line, where the address came from, the postal address, the outlet's own token only.
  const token = "a".repeat(96);
  const mail = inviteMail({ outlet: base, token, language: "en" });
  assert.equal(mail.subject, "Want news from independent artists, Noise Mag?");
  assert.ok(mail.html.includes(`https://api.danzstak.com/signal-invite/yes/${token}`));
  assert.ok(mail.html.includes(`https://api.danzstak.com/signal-invite/no/${token}`));
  assert.ok(mail.html.includes("Yes, send us news") && mail.html.includes("No thanks"));
  assert.ok(mail.html.includes(POSTAL_ADDRESS) && mail.text.includes(POSTAL_ADDRESS));
  assert.ok(mail.html.includes("https://noise.example/submit") && mail.text.includes("https://noise.example/submit"));
  assert.ok(mail.html.includes("One email, once."));
  assert.equal(mail.unsubscribeLink, `https://api.danzstak.com/signal-invite/no/${token}`);
  assert.equal((mail.html.match(/<a href=/g) || []).length, 6, "logo, Yes, No, source page, Unsubscribe, Privacy and nothing else");
  assert.ok(!/<script/i.test(mail.html));
  const hostile = inviteMail({ outlet: { ...base, name: "<b>Bad</b>\r\nBcc: x@y" }, token, language: "en" });
  assert.ok(!/<b>Bad/.test(hostile.html) && !/\r\n/.test(hostile.subject));
  for (const language of ["it", "fr", "es"]) {
    const other = inviteMail({ outlet: base, token, language });
    assert.notEqual(other.subject, mail.subject, `${language} subject is translated`);
    assert.ok(!other.html.includes("Yes, send us news"), `${language} buttons are translated`);
  }

  // The service, on an in-memory store.
  function harness({ outlet = { ...base }, suppressed = false, failSend = false, now = Date.UTC(2026, 11, 10) } = {}) {
    const state = { outlet: { ...outlet }, tokens: new Map(), sent: [], suppressedList: new Set(suppressed ? [outlet.contactEmail] : []), clock: now };
    const store = {
      async getOutlet(key) { return key === state.outlet.key ? { ...state.outlet } : null; },
      async markInvited(key, at, by) { if (state.outlet.invitedAt || state.outlet.status !== "candidate") return false; Object.assign(state.outlet, { status: "invited", invitedAt: at, invitedBy: by }); return true; },
      async unmarkInvited() { state.outlet.status = "candidate"; delete state.outlet.invitedAt; },
      async getToken(hash) { return state.tokens.get(hash) || null; },
      async putToken(row) { state.tokens.set(row.hash, { outletKey: row.outletKey, state: row.state, expiresAt: row.expiresAt }); },
      async setToken(hash, value) { const row = state.tokens.get(hash); if (row) row.state = value; },
      async join(key, at) { if (state.outlet.status === "left") throw Object.assign(new Error("left"), { name: "ConditionalCheckFailedException" }); Object.assign(state.outlet, { status: "joined", joinedAt: at }); },
      async leave(key, at) { Object.assign(state.outlet, { status: "left", leftAt: at }); },
      async suppressed(email) { return state.suppressedList.has(email); },
      async suppress(email) { state.suppressedList.add(email); }
    };
    let next = 0;
    const service = createSignalInvite({
      store, clock: () => state.clock,
      randomToken: () => String(++next).padStart(96, "0"),
      async send(message) { if (failSend) throw Object.assign(new Error("ses"), { name: "TooManyRequestsException" }); state.sent.push(message); }
    });
    return { state, service };
  }
  const get = (service, kind, tok) => service.handle({ headers: { "accept-language": "en" } }, "GET", `/signal-invite/${kind}/${tok}`);
  const post = (service, kind, tok) => service.handle({ headers: { "accept-language": "en" } }, "POST", `/signal-invite/${kind}/${tok}`);

  {
    const { state, service } = harness();
    const first = await service.invite(base.key, "owner-1");
    assert.equal(first.status, 200);
    assert.equal(state.sent.length, 1);
    assert.equal(state.sent[0].to, "news@noise.example");
    assert.equal(state.outlet.status, "invited");
    const tok = String(1).padStart(96, "0");
    assert.ok(validInviteToken(tok));
    const stored = state.tokens.get(inviteTokenHash(tok));
    assert.ok(stored && !state.tokens.has(tok), "only the hash is stored");
    assert.equal(stored.expiresAt, Math.floor(state.clock / 1000) + INVITE_DAYS * 86400);
    // One invite, ever.
    const second = await service.invite(base.key, "owner-1");
    assert.equal(second.status, 409);
    assert.equal(state.sent.length, 1);

    // Opening the links (mail scanners) changes nothing.
    const yesPage = await get(service, "yes", tok);
    assert.equal(yesPage.statusCode, 200);
    assert.match(yesPage.body, /Start my channel/);
    assert.match(yesPage.body, /<form method="post" action="\/signal-invite\/yes\//);
    const noPage = await get(service, "no", tok);
    assert.match(noPage.body, /Remove/);
    assert.match(noPage.body, /Changed your mind\? Yes, send us news/);
    assert.equal(state.outlet.status, "invited");
    assert.equal(state.suppressedList.size, 0);
    assert.match(yesPage.headers["content-security-policy"], /default-src 'none'/);

    // Yes joins; a second Yes just says so.
    const joined = await post(service, "yes", tok);
    assert.match(joined.body, /channel is on/);
    assert.equal(state.outlet.status, "joined");
    assert.match((await get(service, "yes", tok)).body, /channel is on/);
    // No after Yes: leaves and suppresses.
    await post(service, "no", tok);
    assert.equal(state.outlet.status, "left");
    assert.ok(state.suppressedList.has("news@noise.example"));
    // Yes after Remove does nothing.
    const after = await post(service, "yes", tok);
    assert.match(after.body, /won&#39;t write to this address again/);
    assert.equal(state.outlet.status, "left");
  }

  {
    // No first (or the one-click unsubscribe POST): suppressed for good, no "changed your mind" link after.
    const { state, service } = harness();
    await service.invite(base.key, "owner-1");
    const tok = String(1).padStart(96, "0");
    const removed = await post(service, "no", tok);
    assert.match(removed.body, /won&#39;t write to this address again/);
    assert.ok(state.suppressedList.has("news@noise.example"));
    assert.equal(state.outlet.status, "left");
    const again = await get(service, "no", tok);
    assert.doesNotMatch(again.body, /Changed your mind/);
    assert.doesNotMatch(again.body, /<form/);
  }

  {
    // Expired, unknown and malformed links: our own page, nothing changed.
    const { state, service } = harness();
    await service.invite(base.key, "owner-1");
    const tok = String(1).padStart(96, "0");
    state.clock += (INVITE_DAYS + 1) * 86400000;
    const expired = await post(service, "yes", tok);
    assert.match(expired.body, /expired/);
    assert.equal(state.outlet.status, "invited");
    assert.match((await get(service, "no", "f".repeat(96))).body, /expired/);
    assert.match((await get(service, "no", "nope")).body, /expired/);
    assert.equal((await service.handle({ headers: {} }, "DELETE", `/signal-invite/no/${tok}`)).statusCode, 405);
    assert.equal(await service.handle({ headers: {} }, "GET", "/signal-invite/other/x"), null);
  }

  {
    // A suppressed address is never invited; a failed send gives the invite back.
    const blocked = harness({ suppressed: true });
    assert.equal((await blocked.service.invite(base.key, "owner-1")).status, 409);
    assert.equal(blocked.state.sent.length, 0);
    assert.equal(blocked.state.outlet.status, "candidate");
    const failed = harness({ failSend: true });
    const result = await failed.service.invite(base.key, "owner-1");
    assert.equal(result.status, 503);
    assert.equal(failed.state.outlet.status, "candidate");
    assert.ok(!failed.state.outlet.invitedAt);
    assert.equal([...failed.state.tokens.values()][0].state, "void");
    const german = harness({ outlet: { ...base, key: "outlet:laut.de", host: "laut.de" } });
    assert.equal((await german.service.invite("outlet:laut.de", "owner-1")).status, 409);
    assert.equal(german.state.sent.length, 0);
  }

  // Wiring: owner-only action, routes deployed, the SES identity granted, the suppression list shared with booking mail,
  // the one-click unsubscribe headers, a smoke check.
  const ops = fs.readFileSync("infrastructure/auth-api/ops.mjs", "utf8");
  assert.match(ops, /action === "invite"/);
  assert.ok(ops.indexOf('action === "invite"') > ops.indexOf('if (path === "/ops/outlets") {'));
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /path\?\.startsWith\("\/signal-invite\/"\)/);
  assert.match(index, /TOUR_MANAGER#GLOBAL_SUPPRESSION/);
  assert.match(index, /List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
  assert.match(index, /Reply-To: \$\{INVITE_REPLY_TO\}/);
  // Owner 17 Dec: "Switch invites to press": outlets reply to the press desk.
  assert.match(fs.readFileSync("infrastructure/auth-api/signal-invite.mjs", "utf8"), /INVITE_REPLY_TO = "press@danzstak\.com"/);
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.ok(deploy.includes('"GET /signal-invite/{kind}/{token}", "POST /signal-invite/{kind}/{token}"'));
  assert.match(deploy, /identity\/signal\.danzstak\.com"/);
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /Signal invite link page/);
  const ui = fs.readFileSync("assets/ops.js", "utf8");
  assert.match(ui, /action: "invite", key: row\.key/);
  assert.match(ui, /Tap again to send the invite/);

  console.log("PASS test-signal-invite");
})().catch(error => { console.error(error); process.exit(1); });
