"use strict";
// Sigmund sends the press release to every verified outlet (owner 25 Dec 2026), infrastructure/auth-api/press-autosend.mjs.
const assert = require("node:assert/strict");

(async () => {
  const P = await import("./infrastructure/auth-api/press-autosend.mjs");
  const NOW = Date.parse("2026-12-31T18:00:00.000Z");

  // Desk addresses: role only, never free mail or a person.
  assert.equal(P.deskAddress("News@Example.com"), "news@example.com");
  assert.equal(P.deskAddress("info@example.org"), "info@example.org");
  assert.equal(P.deskAddress("jane.smith@example.com"), "");
  assert.equal(P.deskAddress("news@gmail.com"), "");
  assert.equal(P.deskAddress("bad\n@x.com"), "");

  // Picking.
  const outlets = {
    "a.com": { to: "news@a.com", verdict: "verified" },
    "b.com": { to: "press@b.com", verdict: "verified" },
    "c.com": { to: "editor@c.com", verdict: "maybe-person" },
    "d.com": { to: "news@d.com", verdict: "verified" },
    "e.com": { to: "news@e.com", verdict: "verified" },
    "f.com": { to: "news@f.com", verdict: "verified" },
    "g.com": { to: "news@g.com", verdict: "verified" },
    "h.com": { to: "john@h.com", verdict: "verified" },
    "i.com": { to: "news@i.com", verdict: "verified" }
  };
  const row = (extra = {}) => ({ verdict: "verified", verifiedAt: "2026-12-20T00:00:00.000Z", ...extra });
  const rows = new Map([
    ["a.com", row({ verifiedAt: "2026-12-31T10:00:00.000Z" })], ["b.com", row()], ["c.com", row()],
    ["d.com", row({ verdict: "held" })], ["e.com", row({ status: "rejected" })], ["f.com", row()], ["g.com", row()], ["h.com", row()]
  ]);
  const picked = P.pickRecipients({ outlets, rows, sent: new Set(["g.com"]), suppressed: new Set(["news@f.com"]), held: new Set(), now: NOW });
  assert.deepEqual(picked.fresh.map(o => o.host), ["a.com"]);
  assert.deepEqual(picked.backlog.map(o => o.host), ["b.com"]);
  assert.deepEqual(picked.skipped, { notVerified: 1, rowNotVerified: 2, rowOut: 1, suppressed: 1, sent: 1, notDesk: 1 });
  // Held (stored DACH addresses) never go.
  assert.ok(!P.pickRecipients({ outlets, rows, held: new Set(["b.com"]), now: NOW }).backlog.some(o => o.host === "b.com"));
  // Daily backlog cap; new outlets aren't held back by it.
  const many = {}, manyRows = new Map();
  for (let i = 0; i < 350; i++) { many[`o${i}.com`] = { to: `news@o${i}.com`, verdict: "verified" }; manyRows.set(`o${i}.com`, row()); }
  many["new.com"] = { to: "news@new.com", verdict: "verified" }; manyRows.set("new.com", row({ verifiedAt: "2026-12-31T17:00:00.000Z" }));
  const capped = P.pickRecipients({ outlets: many, rows: manyRows, sentToday: 250, now: NOW });
  assert.equal(capped.backlog.length, 50); assert.equal(capped.waiting, 300); assert.equal(capped.fresh.length, 1);
  assert.equal(P.pickRecipients({ outlets: many, rows: manyRows, sentToday: 300, now: NOW }).backlog.length, 0);

  // Brakes.
  assert.equal(P.brakeReason({ complaints: 1, sent: 5 }), "COMPLAINT");
  assert.equal(P.brakeReason({ bounces: 2, sent: 19 }), "");
  assert.equal(P.brakeReason({ bounces: 2, sent: 25 }), "");
  assert.equal(P.brakeReason({ bounces: 3, sent: 25 }), "BOUNCES");

  // Not before the story is published and not before 30 Dec 9:25 a.m. PT.
  const story = { headline: "DanzStak test headline for the Signal", body: "First paragraph.\n\nSecond paragraph.", status: "published", link: "https://danzstak.com/signal/abc" };
  assert.equal(P.releaseOpen(null, NOW), false);
  assert.equal(P.releaseOpen({ ...story, status: "draft" }, NOW), false);
  assert.equal(P.releaseOpen(story, Date.parse("2026-12-30T17:00:00.000Z")), false);
  assert.equal(P.releaseOpen(story, NOW), true);

  // The email.
  const mail = P.releaseMail({ story, link: story.link, to: "news@a.com", outletName: "A <b>" });
  assert.match(mail.raw, /^From: DanzStak Press <press@danzstak\.com>\r\n/);
  assert.match(mail.raw, /\r\nList-Unsubscribe: <mailto:press@danzstak\.com\?subject=unsubscribe>\r\n/);
  assert.match(mail.raw, /\r\nList-Unsubscribe-Post: List-Unsubscribe=One-Click\r\n/);
  assert.match(mail.raw, /\r\nPrecedence: bulk\r\n/);
  assert.match(mail.text, /2063 Main St/);
  assert.match(mail.html, /A &lt;b&gt;/);
  assert.doesNotMatch(mail.html, /<img/);

  // A pass: nothing before publish; brakes stop it; one claim per outlet; a failed send gives the slot back.
  function fakeStore(over = {}) {
    const claimed = new Set(), ok = new Set();
    return Object.assign({
      claimed, ok,
      story: async () => story, counts: async () => ({ complaints: 0, bounces: 0, sent: 0 }),
      outlets: async () => outlets, rows: async () => rows, sent: async () => new Set(), suppressed: async () => new Set(), held: async () => new Set(),
      sentToday: async () => 0,
      claim: async host => claimed.has(host) ? false : (claimed.add(host), true),
      sentOk: async host => { ok.add(host); }, release: async host => { claimed.delete(host); }
    }, over);
  }
  const sentMail = [];
  const send = async (raw, meta) => { if (meta.host === "b.com") throw Object.assign(new Error("x"), { name: "Throttling" }); sentMail.push(meta.host); };
  let report = await P.runPress({ store: fakeStore({ story: async () => null }), send, now: () => NOW });
  assert.equal(report.stopped, "NOT_PUBLISHED"); assert.equal(sentMail.length, 0);
  report = await P.runPress({ store: fakeStore({ counts: async () => ({ complaints: 1, bounces: 0, sent: 10 }) }), send, now: () => NOW });
  assert.equal(report.stopped, "COMPLAINT"); assert.equal(sentMail.length, 0);
  const s = fakeStore();
  report = await P.runPress({ store: s, send, now: () => NOW });
  assert.deepEqual(sentMail, ["a.com", "f.com", "g.com"]); assert.equal(report.sent, 3); assert.equal(report.fresh, 1); assert.equal(report.backlog, 2); assert.equal(report.failed, 1);
  assert.ok(!s.claimed.has("b.com"), "a failed send gives the slot back");
  console.log("press autosend: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
