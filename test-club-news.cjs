// DanzStak News for clubs (owner 26 Dec 2026, "yes you are approved to send"): who gets it, once each, 100 a day,
// the brakes, the unsubscribe, and the approved words.
const assert = require("node:assert/strict");
(async () => {
  const m = await import("./infrastructure/auth-api/club-news.mjs");
  const club = (to, checkedAt, extra = {}) => ({ kind: "club", verdict: "verified", to, host: to.split("@")[1], checkedAt, ...extra });
  const assets = {
    a: club("booking@a.com", "2026-12-20"), b: club("info@b.de", "2026-12-25"), c: club("x@c.com", "2026-12-01", { verdict: "maybe-person" }),
    d: club("x@d.com", "2026-12-02", { heldWhy: "google-terms-hold" }), e: club("booking@a.com", "2026-12-24"), f: { kind: "outlet", verdict: "verified", to: "n@f.com" },
    g: club("off@g.com", "2026-12-23")
  };
  let p = m.pickClubs({ assets, suppressed: new Set(["off@g.com"]) });
  assert.deepEqual(p.today.map(c => c.id), ["b", "e"], "verified clubs, newest first, one per address, no outlet, held, maybe or suppressed");
  assert.equal(p.skipped.sameAddress, 1); assert.equal(p.skipped.held, 1); assert.equal(p.skipped.suppressed, 1);
  p = m.pickClubs({ assets, sent: new Set(["b"]), sentTo: new Set(["booking@a.com"]) });
  assert.deepEqual(p.today.map(c => c.id), ["g"], "an address already sent never gets it again, under any id");
  const many = Object.fromEntries(Array.from({ length: 130 }, (_, i) => [`k${i}`, club(`b${i}@x${i}.com`, new Date(Date.UTC(2026, 7, 1) + i * 86400000).toISOString().slice(0, 10))]));
  assert.equal(m.pickClubs({ assets: many }).today.length, 100, "100 a day");
  assert.equal(m.pickClubs({ assets: many, sentToday: 97 }).today.length, 3);
  assert.equal(m.clubBrake({ complaints: 1, sent: 3 }), "COMPLAINT");
  assert.equal(m.clubBrake({ bounces: 1, sent: 20 }), "");
  assert.equal(m.clubBrake({ bounces: 3, sent: 19 }), "", "too few sent to judge");
  assert.equal(m.clubBrake({ bounces: 2, sent: 20 }), "BOUNCES");
  assert.throws(() => m.clubMail({ to: "a@b.com", unsubscribeLink: "" }), /unsubscribe/);
  const link = "https://api.danzstak.com/outreach/unsubscribe/p." + "A".repeat(60);
  const mail = m.clubMail({ to: "booking@a.com", unsubscribeLink: link });

  // Calls past their closing day drop out of the email (San Francisco day).
  { const dec = m.clubMail({ to: "booking@a.com", unsubscribeLink: link, day: "2026-12-26" }).text;
    assert.match(dec, /NXNE 2027/);
    for (const gone of [/Mannheim/, /Oslo Impro/, /NBG SOUNDS/]) assert.doesNotMatch(dec, gone, "taken off 26 Dec");
    const feb = m.clubMail({ to: "booking@a.com", unsubscribeLink: link, day: "2027-01-01" }).text;
    assert.doesNotMatch(feb, /On the list now/); assert.doesNotMatch(m.clubMail({ to: "booking@a.com", unsubscribeLink: link, day: "2027-01-01" }).html, /ON THE LIST NOW/); assert.match(feb, /See every open call/);
    assert.deepEqual(m.openCalls("2027-01-01"), []); }
  assert.match(mail.raw, /^From: DanzStak <press@danzstak\.com>/m);
  assert.match(mail.raw, /^Subject: Are you booking bands or DJs\?/m);
  assert.match(mail.raw, /^List-Unsubscribe-Post: List-Unsubscribe=One-Click/m);
  for (const words of ["Got an open call? We'll post it free.", "https://danzstak.com/post-gig.html", "https://danzstak.com/gigs.html", "NXNE 2027", "2063 Main St. #237, Oakley, CA 94561", "We won't write again unless you reply.", "Shawn Finkelstein"]) assert.ok(mail.text.includes(words), words);
  assert.ok(!/<img/i.test(mail.html), "no remote picture in a first email");

  // runClubNews: switch, claim before send, one each, a refused send gives the slot back, a sent one never does.
  const makeStore = (over = {}) => {
    const ledger = new Map(); let day = 0;
    return { ledger, clubNewsOn: async () => true, counts: async () => ({ sent: 0, bounces: 0, complaints: 0 }), assets: async () => assets,
      sent: async () => new Set(ledger.keys()), sentTo: async () => new Set(), suppressed: async () => new Set(), sentToday: async () => day,
      claim: async id => ledger.has(id) ? false : (ledger.set(id, "claimed"), true), sentOk: async id => { ledger.set(id, "sent"); day++; },
      release: async id => { if (ledger.get(id) === "claimed") ledger.delete(id); }, unsubscribeLink: async () => link, ...over };
  };
  let st = makeStore({ clubNewsOn: async () => false });
  assert.equal((await m.runClubNews({ store: st, send: async () => { throw new Error("must not send"); } })).stopped, "OFF");
  st = makeStore({ counts: async () => ({ sent: 5, bounces: 0, complaints: 1 }) });
  assert.equal((await m.runClubNews({ store: st, send: async () => { throw new Error("must not send"); } })).stopped, "COMPLAINT");
  st = makeStore(); const sentTo = [];
  let r = await m.runClubNews({ store: st, send: async raw => sentTo.push(/^To: (.+)$/m.exec(raw)[1]) });
  assert.equal(r.sent, 3); assert.deepEqual(sentTo, ["info@b.de", "booking@a.com", "off@g.com"]);
  r = await m.runClubNews({ store: st, send: async () => { throw new Error("twice"); } });
  assert.equal(r.sent, 0, "a second run sends nobody twice");
  st = makeStore(); let n = 0;
  r = await m.runClubNews({ store: st, send: async () => { if (n++ === 0) throw new Error("ses said no"); } });
  assert.equal(r.failed, 1); assert.equal(r.sent, 2); assert.equal(st.ledger.size, 2, "the refused one's slot is given back");
  st = makeStore({ sentOk: async () => { throw new Error("db down"); } });
  r = await m.runClubNews({ store: st, send: async () => {} });
  assert.equal(r.unrecorded, 3); assert.equal([...st.ledger.values()].filter(v => v === "claimed").length, 3, "sent but unrecorded stays claimed");
  st = makeStore();
  r = await m.runClubNews({ store: st, send: async () => { throw new Error("must not send"); }, countOnly: true });
  assert.equal(r.stopped, "COUNT_ONLY"); assert.equal(r.wouldSendToday, 3);

  // 100 a day: a complaint that lands mid-run stops it at the next check; so does the clock.
  let complaints = 0, sends = 0;
  st = makeStore({ assets: async () => many, counts: async () => ({ sent: sends, bounces: 0, complaints }) });
  r = await m.runClubNews({ store: st, send: async () => { if (++sends === 25) complaints = 1; } });
  assert.equal(r.stopped, "COMPLAINT"); assert.equal(r.sent, 40, "stops at the check after the complaint (every 20)");
  st = makeStore({ assets: async () => many }); let clock = 0;
  r = await m.runClubNews({ store: st, now: () => clock, send: async () => { clock += 10_000; } });
  assert.equal(r.stopped, "OUT_OF_TIME"); assert.ok(r.sent >= 24 && r.sent <= 26, "stops before the Lambda's 300 s: " + r.sent);
  st = makeStore({ assets: async () => many });
  r = await m.runClubNews({ store: st, send: async () => {} });
  assert.equal(r.sent, 100); assert.equal(r.stopped, "DONE");

  const fs = require("node:fs");
  const lambda = fs.readFileSync("infrastructure/auth-api/press-autosend-lambda.mjs", "utf8");
  assert.match(lambda, /event\?\.clubNews/); assert.match(lambda, /LEDGER_CLUBS = `press#\$\{CLUB_NEWS\.id\}`/);
  const t = fs.readFileSync("infrastructure/sigmund-press/template.yaml", "utf8");
  assert.match(t, /LeadingKeys: \[.settings., .press#\*.\]/); // the club ledger must sit inside the keys the role may write
  assert.match(t, /contacts\/assets\.json/); assert.match(t, /cron\(5 17 \? \* \* \*\)/); assert.match(t, /\{"clubNews":true\}/);
  console.log("club news tests passed");
})().catch(error => { console.error(error); process.exit(1); });
