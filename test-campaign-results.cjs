"use strict";
// Campaign results on Admin → Watch (queue CAMPAIGN-RESULTS): SES events of the DanzStakCampaigns set land on their
// send's row (idempotent, never a new row, no address, IP, user agent or link stored); every campaign broken down by
// kind, version, language, region, audience, wave and the San Francisco hour and weekday; two variables crossed;
// Sigmund's lessons only past MIN_GROUP delivered and a clear z; the owner says yes to every send.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");

(async () => {
  const C = await import("./infrastructure/auth-api/campaign-results.mjs");
  const O = await import("./infrastructure/auth-api/ops.mjs");
  const S = value => ({ S: value }), N = value => ({ N: String(value) });

  // ---- SES events ---------------------------------------------------------------------------------------------------
  const sesRecord = ({ type = "Open", set = C.CAMPAIGN_SET, campaign = "press-2027-01-holiday", send = "rumore_it", snsId = "11111111-aaaa-bbbb-cccc-000000000001", messageId = "0100-msg-1", detail = {} } = {}) => {
    const tags = { "ses:configuration-set": [set], "ses:source-ip": ["203.0.113.9"] };
    if (campaign !== null) tags[C.CAMPAIGN_TAG] = [campaign];
    if (send !== null) tags[C.SEND_TAG] = [send];
    const key = { Delivery: "delivery", Bounce: "bounce", Complaint: "complaint", Reject: "reject", Open: "open", Click: "click", Send: "send" }[type];
    return { EventSource: "aws:sns", Sns: { MessageId: snsId, Message: JSON.stringify({ eventType: type, mail: { timestamp: "2027-01-05T17:00:00.000Z", messageId, destination: ["desk@outlet.example"], source: "news@danzstak.com", tags }, [key]: { timestamp: "2027-01-05T18:30:00.000Z", ipAddress: "198.51.100.4", userAgent: "Mozilla/5.0 Secret", ...detail } }) } };
  };

  let event = C.eventOf(sesRecord());
  assert.deepEqual(event, { campaign: "press-2027-01-holiday", send: "rumore.it", type: "opened", at: "2027-01-05T18:30:00.000Z", snsId: "11111111-aaaa-bbbb-cccc-000000000001", messageId: "0100-msg-1" }, "an open: the host's underscores back to dots, no address, IP or user agent kept");
  assert.equal(C.eventOf(sesRecord({ set: "DanzStakTourManager" })), null, "booking mail on the other set isn't ours");
  assert.equal(C.eventOf(sesRecord({ campaign: null })), null, "no campaign tag");
  assert.equal(C.eventOf(sesRecord({ send: null })), null, "no send tag");
  assert.equal(C.eventOf(sesRecord({ campaign: "holiday-2027" })), null, "a campaign id with no known kind");
  assert.equal(C.eventOf(sesRecord({ send: "not a host" })), null, "a send key that is neither a host nor r-<hash>");
  assert.equal(C.eventOf(sesRecord({ type: "Send" })), null, "a type we don't count");
  assert.equal(C.eventOf(sesRecord({ snsId: "x" })), null, "no SNS message id: can't be made idempotent");
  assert.equal(C.eventOf({ Sns: { MessageId: "11111111-aaaa", Message: "not json" } }), null);
  assert.equal(C.eventOf(sesRecord({ send: "r-0123456789abcdef0123" })).send, "r-0123456789abcdef0123", "a person's send key is a hash");
  assert.equal(C.eventOf(sesRecord({ campaign: "press-2026-12-24" })).campaign, "press-2026-12-24", "the launch release's id");
  const click = C.eventOf(sesRecord({ type: "Click", detail: { link: "https://danzstak.com/signal?who=editor%40rumore.it", linkTags: { "ses:click": ["x"], Join: ["true"] } } }));
  assert.equal(click.type, "clicked");
  assert.equal(click.link, "join", "a click keeps only its own link tag, lower case");
  assert.ok(!("url" in click) && !JSON.stringify(click).includes("danzstak.com/signal"), "never the link itself");
  assert.equal(C.eventOf(sesRecord({ type: "Click", detail: { linkTags: { "ses:click": ["x"] } } })).link, "", "SES's own tags aren't a link tag");
  assert.equal(C.eventOf(sesRecord({ type: "Bounce", detail: { bounceType: "Permanent" } })).permanent, true);
  assert.equal(C.eventOf(sesRecord({ type: "Bounce", detail: { bounceType: "Transient" } })).permanent, false);
  assert.equal(C.isCampaignRecord(sesRecord()), true);
  assert.equal(C.isCampaignRecord(sesRecord({ set: "DanzStakNewsletter" })), false);
  assert.equal(C.sendTag("rumore.it"), "rumore_it");
  assert.equal(C.sendKeyOf(C.sendTag("www.example.co.uk")), "www.example.co.uk");

  // The UpdateItem: first-time stamps, counters, the SNS id in "seen", conditions; nothing personal.
  let update = C.updateFor(event);
  assert.deepEqual(update.Key, { userId: S("press-2027-01-holiday"), tourId: S("rumore.it") });
  assert.match(update.UpdateExpression, /^SET #at = :at, #openedAt = if_not_exists\(#openedAt, :at\) ADD #seen :sid, #opens :one$/);
  assert.match(update.ConditionExpression, /^attribute_exists\(userId\) AND \(attribute_not_exists\(#seen\) OR \(NOT contains\(#seen, :sidS\) AND size\(#seen\) < :max\)\) AND \(attribute_not_exists\(#mid\) OR #mid = :mid\)$/, "only a row that exists, a new SNS message and the message the row was sent as");
  assert.deepEqual(update.ExpressionAttributeValues[":sid"], { SS: ["11111111-aaaa-bbbb-cccc-000000000001"] });
  assert.equal(update.ExpressionAttributeValues[":max"].N, String(C.MAX_SEEN));
  update = C.updateFor(click);
  assert.match(update.UpdateExpression, /#clickedAt = if_not_exists\(#clickedAt, :at\)/);
  assert.match(update.UpdateExpression, /ADD #seen :sid, #clicks :one, #link :one$/);
  assert.equal(update.ExpressionAttributeNames["#link"], "click_join");
  update = C.updateFor(C.eventOf(sesRecord({ type: "Bounce", detail: { bounceType: "Permanent" } })));
  assert.match(update.UpdateExpression, /#bouncedAt = if_not_exists\(#bouncedAt, :at\), #state = :bounced/);
  update = C.updateFor(C.eventOf(sesRecord({ type: "Bounce", detail: { bounceType: "Transient" } })));
  assert.match(update.UpdateExpression, /#softBouncedAt = if_not_exists/);
  assert.ok(!/#state/.test(update.UpdateExpression), "a soft bounce doesn't mark the send bounced");
  update = C.updateFor(C.eventOf(sesRecord({ type: "Complaint" })));
  assert.match(update.UpdateExpression, /#complainedAt = if_not_exists\(#complainedAt, :at\), #state = :complained/);
  update = C.updateFor(C.eventOf(sesRecord({ type: "Delivery" })));
  assert.match(update.UpdateExpression, /^SET #at = :at, #deliveredAt = if_not_exists\(#deliveredAt, :at\) ADD #seen :sid$/);
  for (const type of ["Delivery", "Bounce", "Complaint", "Reject", "Open", "Click"]) {
    const text = JSON.stringify(C.updateFor(C.eventOf(sesRecord({ type, detail: { bounceType: "Permanent", link: "https://danzstak.com/x", linkTags: { join: ["1"] } } }))));
    assert.ok(!/@|203\.0\.113|198\.51\.100|Mozilla|https?:/.test(text), `${type}: no address, IP, user agent or link written`);
  }

  // events(): applied, a repeat, another message's event, a send with no row, a failed write.
  const store = new Map([["press-2027-01-holiday|rumore.it", { messageId: "0100-msg-1", seen: new Set() }]]);
  const applied = [], logs = [];
  const apply = async params => {
    const key = `${params.Key.userId.S}|${params.Key.tourId.S}`, row = store.get(key);
    if (params.Key.tourId.S === "broken.example") throw Object.assign(new Error("throttled"), { name: "ProvisionedThroughputExceededException" });
    const sid = params.ExpressionAttributeValues[":sidS"].S, mid = params.ExpressionAttributeValues[":mid"]?.S;
    if (!row || row.seen.has(sid) || (mid && row.messageId && row.messageId !== mid)) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" });
    row.seen.add(sid); applied.push(params);
  };
  const readSend = async (campaign, send) => { const row = store.get(`${campaign}|${send}`); return row ? { userId: S(campaign), messageId: S(row.messageId) } : null; };
  const events = C.createCampaignResults({ readIndex: async () => [], readPartition: async () => [], readOutlets: async () => ({}), readSend, apply, log: (...line) => logs.push(line.join(" ")) });
  store.set("press-2027-01-holiday|broken.example", { messageId: "", seen: new Set() });
  const tally = await events.events([
    sesRecord(),
    sesRecord(),
    sesRecord({ snsId: "11111111-aaaa-bbbb-cccc-000000000002", messageId: "0100-other" }),
    sesRecord({ send: "nobody_example", snsId: "11111111-aaaa-bbbb-cccc-000000000003" }),
    sesRecord({ send: "broken_example", snsId: "11111111-aaaa-bbbb-cccc-000000000004" }),
    sesRecord({ set: "DanzStakTourManager", snsId: "11111111-aaaa-bbbb-cccc-000000000005" })
  ]);
  assert.deepEqual(tally, { applied: 1, duplicate: 1, mismatch: 1, unmatched: 1, failed: 1 }, "booking mail is skipped, never counted");
  assert.equal(applied.length, 1);
  assert.ok(!logs.join("\n").match(/@|rumore|nobody|0100-/), "logs carry no address, host or message id");

  // ---- breakdowns -------------------------------------------------------------------------------------------------
  assert.equal(C.sfHour("2027-01-05T17:00:00Z"), "09:00", "San Francisco hour (owner: \"its always san francisco time\")");
  assert.equal(C.sfWeekday("2027-01-05T17:00:00Z"), "Tue");
  assert.equal(C.sfHour("2027-07-05T17:00:00Z"), "10:00", "summer time");
  assert.equal(C.regionOf("US Midwest (Michigan)"), "United States");
  assert.equal(C.regionOf("U.K. · London"), "United Kingdom");
  assert.equal(C.regionOf("Ethiopia · Addis Ababa"), "Ethiopia");
  assert.equal(C.regionOf(""), "");

  const holiday = { id: "press-2027-01-holiday", title: "Holiday", kind: "press", tracked: true };
  const legacy = C.LEGACY[0];
  let row = C.sendOf({ tourId: S("rumore.it"), version: S("v1"), language: S("IT"), sentAt: S("2027-01-05T17:00:00Z"), deliveredAt: S("2027-01-05T17:00:05Z"), clickedAt: S("2027-01-05T18:00:00Z"), openedAt: S("2027-01-05T17:30:00Z"), opens: N(3), clicks: N(1), wave: N(2) }, holiday, { regions: S("Italy · Rome"), outletKind: S("magazine"), outletStatus: S("invited") });
  assert.deepEqual([row.kind, row.version, row.language, row.region, row.audience, row.wave, row.hour, row.weekday], ["press", "v1", "it", "Italy", "magazine", "2", "09:00", "Tue"]);
  assert.deepEqual([row.delivered, row.opened, row.clicked, row.replied, row.yes, row.interacted], [true, true, true, false, false, true]);
  row = C.sendOf({ tourId: S("zine.example"), sentAt: S("2027-01-05T17:00:00Z") }, holiday, { zine: { BOOL: true }, outletKind: S("blog"), outletStatus: S("joined") });
  assert.deepEqual([row.audience, row.delivered, row.opened, row.clicked, row.yes, row.replied, row.interacted], ["zine", false, false, false, true, true, true], "a joined outlet is a yes; tracked rows need deliveredAt");
  row = C.sendOf({ tourId: S("albumism.com"), title: S("DanzStak launch"), sentAt: S("2026-12-11T23:00:00Z"), state: S("sent") }, legacy, null, true);
  assert.deepEqual([row.kind, row.version, row.delivered, row.opened, row.clicked, row.published, row.interacted], ["signal", "DanzStak launch", true, null, null, true, true], "the launch release: held wave as the Signal send, delivered = not bounced, no opens or clicks");
  row = C.sendOf({ tourId: S("x.example"), format: S("immediate"), state: S("bounced") }, legacy);
  assert.deepEqual([row.kind, row.delivered, row.bounced], ["press", false, true]);

  // totals: rates over delivered, bounces over sends, opens and clicks only when every send was tracked.
  const make = (count, fields) => Array.from({ length: count }, () => ({ campaign: "press-x", kind: "press", version: "", language: "", region: "", audience: "", wave: "", hour: "", weekday: "", sentAt: "", tracked: true, delivered: true, bounced: false, complained: false, rejected: false, opened: false, clicked: false, opens: 0, clicks: 0, replied: false, yes: false, published: false, interacted: false, ...fields }));
  let totals = C.totalsOf([...make(8, {}), ...make(2, { delivered: false, bounced: true }), ...make(2, { clicked: true, opened: true, interacted: true })]);
  assert.deepEqual([totals.sends, totals.delivered, totals.bounced, totals.clicked, totals.opened], [12, 10, 2, 2, 2]);
  assert.deepEqual([totals.rates.delivered, totals.rates.bounced, totals.rates.clicked, totals.rates.interacted], [83.3, 16.7, 20, 20]);
  totals = C.totalsOf([...make(3, {}), ...make(1, { tracked: false, opened: null, clicked: null })]);
  assert.deepEqual([totals.opened, totals.clicked, totals.rates.opened, totals.rates.clicked], [null, null, null, null], "a group with an untracked send shows no open or click rate");
  assert.deepEqual(C.totalsOf([]).rates.delivered, null);

  const rows = [
    ...make(40, { version: "v1", language: "it", hour: "09:00", weekday: "Tue" }),
    ...make(20, { version: "v1", language: "it", hour: "09:00", weekday: "Tue", clicked: true, opened: true, interacted: true }),
    ...make(55, { version: "v2", language: "en", hour: "15:00", weekday: "Wed" }),
    ...make(5, { version: "v2", language: "en", hour: "15:00", weekday: "Wed", clicked: true, interacted: true }),
    ...make(10, { version: "v2", language: "en", hour: "15:00", weekday: "Wed", delivered: false, bounced: true }),
    ...make(4, { version: "v3", language: "fr", hour: "11:00", weekday: "Thu", clicked: true, interacted: true })
  ];
  const groups = C.groupsOf(rows, "version");
  assert.deepEqual(groups.map(group => [group.value, group.sends, group.delivered, group.clicked]), [["v2", 70, 60, 5], ["v1", 60, 60, 20], ["v3", 4, 4, 4]], "biggest first");
  assert.deepEqual(C.groupsOf(rows, "nonsense"), []);
  const cross = C.crossOf(rows, "version", "language");
  assert.deepEqual(cross.cells.map(cell => [cell.version, cell.language, cell.sends]), [["v2", "en", 70], ["v1", "it", 60], ["v3", "fr", 4]]);
  assert.equal(C.crossOf(rows, "version", "version"), null);
  assert.equal(C.crossOf(rows, "version", "email"), null, "only the known variables");

  assert.equal(C.zOf(0, 0, 5, 10), 0);
  assert.equal(C.zOf(5, 10, 5, 10), 0);
  assert.ok(C.zOf(20, 60, 5, 60) > 3);

  // Lessons: v1 beats the rest clearly; v3 has 4 sends, too few to compare; v2 bounces more.
  const lessons = C.lessonsOf(rows);
  const versionWin = lessons.find(item => item.about === "interaction" && item.dimension === "version");
  assert.deepEqual([versionWin.value, versionWin.rate, versionWin.rest, versionWin.size, versionWin.clear], ["v1", 33.3, 8.3, 60, true]);
  assert.ok(!lessons.some(item => item.value === "v3"), `a group under ${C.MIN_GROUP} delivered is never compared`);
  const bounce = lessons.find(item => item.about === "bounces" && item.dimension === "version");
  assert.deepEqual([bounce.value, bounce.clear], ["v2", true]);
  assert.ok(lessons.every((item, at) => at === 0 || Number(lessons[at - 1].clear) >= Number(item.clear)), "clear lessons first");
  const next = C.nextOf(lessons, rows);
  assert.deepEqual([next.version, next.hour, next.weekday, next.enough, next.waitsForOwner, next.minGroup], ["v1", "09:00", "Tue", true, true, C.MIN_GROUP], "a suggestion, and every send still waits for the owner");
  // A small difference is "may be chance", not a winner.
  const close = [...make(40, { version: "a" }), ...make(10, { version: "a", clicked: true, interacted: true }), ...make(41, { version: "b" }), ...make(9, { version: "b", clicked: true, interacted: true })];
  const closeLessons = C.lessonsOf(close);
  assert.equal(closeLessons.find(item => item.dimension === "version").clear, false);
  assert.equal(C.nextOf(closeLessons, close).enough, false);
  assert.equal(C.nextOf(closeLessons, close).version, undefined);
  assert.deepEqual(C.lessonsOf(make(20, { version: "a" }).concat(make(20, { version: "b", clicked: true, interacted: true }))), [], "nothing under MIN_GROUP");

  // ---- the route ----------------------------------------------------------------------------------------------------
  const tours = {
    campaigns: [
      { userId: S("campaigns"), tourId: S("press-2027-01-holiday"), title: S("Holiday"), kind: S("press"), startedAt: S("2027-01-05") },
      { userId: S("campaigns"), tourId: S("NOT AN ID"), title: S("junk") }
    ],
    "press-2027-01-holiday": [
      { userId: S("press-2027-01-holiday"), tourId: S("rumore.it"), version: S("v1"), language: S("it"), sentAt: S("2027-01-05T17:00:00Z"), deliveredAt: S("2027-01-05T17:00:05Z"), clickedAt: S("2027-01-05T18:00:00Z"), click_join: N(1), seen: { SS: ["11111111-aaaa"] }, messageId: S("0100-secret-id") },
      { userId: S("press-2027-01-holiday"), tourId: S("r-0123456789abcdef0123"), version: S("v2"), language: S("en"), sentAt: S("2027-01-05T17:00:00Z"), deliveredAt: S("2027-01-05T17:00:05Z"), audience: S("fan") }
    ],
    "press-2026-12-24": [
      { userId: S("press-2026-12-24"), tourId: S("albumism.com"), title: S("DanzStak launch"), sentAt: S("2026-12-11T23:00:00Z"), state: S("sent"), language: S("en"), messageId: S("0100-launch") },
      { userId: S("press-2026-12-24"), tourId: S("gone.example"), version: S("v6"), format: S("immediate"), sentAt: S("2026-12-12T13:00:00Z"), state: S("bounced"), wave: N(2) }
    ],
    "press-2026-12-24-published": [{ userId: S("press-2026-12-24-published"), tourId: S("albumism.com"), url: S("https://albumism.com/news/danzstak") }]
  };
  const outlets = {
    "rumore.it": { regions: S("Italy · Bologna"), outletKind: S("magazine"), outletStatus: S("invited"), contactEmail: S("desk@outlet.example"), inviteToken: S("tok-secret") },
    "albumism.com": { regions: S("US · New York"), outletKind: S("blog"), outletStatus: S("joined"), contactEmail: S("desk@outlet.example") }
  };
  const reads = [];
  const results = C.createCampaignResults({
    readIndex: async () => { reads.push("campaigns"); return tours.campaigns; },
    readPartition: async partition => { reads.push(partition); return tours[partition] || []; },
    readOutlets: async hosts => { reads.push(`outlets:${hosts.length}`); return Object.fromEntries(hosts.filter(host => outlets[host]).map(host => [host, outlets[host]])); },
    readSend: async () => null, apply: async () => {},
    readNewsletters: async () => [{ id: "n1", subject: "December news", sentAt: "2026-12-10T19:00:00Z", sent: 120, bounced: 1, complained: 0, opens: 40, unsubs: 2, tapped: 9 }]
  });
  const makeOps = owner => O.createOps({
    authenticate: async () => ({ userId: owner ? "owner" : "member" }), ownerSubs: async () => ["owner"],
    corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), sha256: text => crypto.createHash("sha256").update(text).digest("hex"),
    clock: () => Date.parse("2027-01-06T14:00:00Z"), getDay: async () => null, addToDay: async () => {}, markActive: async () => {},
    places: async () => null, waitlist: async () => null, epksPublished: async () => null, lambdaHealth: async () => null, emailHealth: async () => null, githubRuns: async () => null,
    campaignResults: results
  });
  const call = (ops, method, query, origin = "https://danzstak.com") => ops.handle({ headers: { origin }, queryStringParameters: query }, method, "/ops/campaigns");
  const ops = makeOps(true);

  let answer = await call(ops, "GET");
  assert.equal(answer.statusCode, 200);
  const list = JSON.parse(answer.body);
  assert.deepEqual(list.campaigns.map(item => [item.id, item.kind, item.tracked, item.sends, item.delivered]), [["press-2027-01-holiday", "press", true, 2, 2], ["press-2026-12-24", "press", false, 2, 1]], "newest first, the launch release added, a bad index row left out");
  assert.deepEqual([list.all.sends, list.all.delivered, list.all.opened], [4, 3, null], "all campaigns together; no open rate while one is untracked");
  assert.equal(list.newsletters[0].sent, 120, "DanzStak's own newsletters as counters");
  assert.equal(list.minGroup, C.MIN_GROUP);

  answer = await call(ops, "GET", { id: "press-2026-12-24", cross: "version,region" });
  assert.equal(answer.statusCode, 200);
  const one = JSON.parse(answer.body);
  assert.equal(one.summary.title, "DanzStak launch");
  assert.deepEqual(one.breakdowns.kind.map(group => [group.value, group.sends]), [["press", 1], ["signal", 1]].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])));
  assert.deepEqual(one.breakdowns.region.map(group => group.value).sort(), ["", "United States"]);
  assert.deepEqual(one.breakdowns.audience.map(group => group.value).sort(), ["", "blog"]);
  assert.equal(one.summary.published, 1, "the published partition counts");
  assert.equal(one.summary.yes, 1, "a joined outlet counts as yes");
  assert.ok(!("campaign" in one.breakdowns), "one campaign isn't broken down by campaign");
  assert.deepEqual(one.cross.cells.map(cell => [cell.version, cell.region]).sort(), [["DanzStak launch", "United States"], ["v6", ""]]);
  assert.equal(one.next.waitsForOwner, true);

  answer = await call(ops, "GET", { id: "all" });
  const all = JSON.parse(answer.body);
  assert.deepEqual(all.breakdowns.campaign.map(group => group.value).sort(), ["press-2026-12-24", "press-2027-01-holiday"]);
  assert.deepEqual(all.breakdowns.audience.map(group => group.value).sort(), ["", "blog", "fan", "magazine"]);

  for (const body of [JSON.stringify(list), JSON.stringify(one), JSON.stringify(all)]) {
    assert.ok(!/@/.test(body), "no email address in any answer");
    assert.ok(!/tok-secret|0100-|contactEmail|inviteToken|messageId|"seen"|click_join|albumism\.com\/news/.test(body), "no token, message id, SNS id, link tag or link");
  }
  assert.equal((await call(ops, "GET", { id: "press-1999-01-gone" })).statusCode, 404);
  assert.equal((await call(ops, "GET", { id: "../../etc" })).statusCode, 400);
  assert.equal((await call(ops, "GET", { id: "a" })).statusCode, 400);
  assert.equal((await call(makeOps(false), "GET")).statusCode, 403, "a member who isn't the owner gets Not found");
  assert.equal(JSON.parse((await call(makeOps(false), "GET", { id: "all" })).body).error, "Not found");
  assert.equal((await call(ops, "GET", undefined, "https://evil.example")).statusCode, 403);
  assert.equal((await call(ops, "POST")).statusCode, 405);
  assert.ok(reads.every(read => read === "campaigns" || read.startsWith("press-") || read.startsWith("outlets:")), "only the index, the campaigns' partitions and their outlets are read");
  {
    const failing = C.createCampaignResults({ readIndex: async () => { throw Object.assign(new Error("x"), { name: "ResourceNotFoundException" }); }, readPartition: async () => [], readOutlets: async () => ({}), readSend: async () => null, apply: async () => {}, log: () => {} });
    assert.deepEqual((await failing.campaigns()).map(item => item.id), ["press-2026-12-24"], "a failed index read still shows the launch release");
    const off = O.createOps({ authenticate: async () => ({ userId: "owner" }), ownerSubs: async () => ["owner"], corsHeaders: () => ({}), allowedOrigins: new Set(["https://danzstak.com"]), sha256: text => text, clock: () => 0, getDay: async () => null, addToDay: async () => {}, markActive: async () => {} });
    assert.equal((await call(off, "GET")).statusCode, 503, "not wired: 503, never a crash");
  }

  // ---- wiring -------------------------------------------------------------------------------------------------------
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  const wiring = index.slice(index.indexOf("const campaignResults = createCampaignResults"), index.indexOf("const ops = createOps("));
  assert.ok(wiring.length > 200, "campaign results are wired before ops");
  assert.ok(!/ScanCommand|scanAll/.test(wiring), "never a table scan");
  assert.match(wiring, /ProjectionExpression: "regions, outletStatus, outletKind, zine"/, "outlets are read without their address or token");
  assert.match(wiring, /ProjectionExpression: "userId, messageId"/);
  assert.ok(!/contactEmail|inviteToken/.test(wiring));
  const sns = index.slice(index.indexOf('record?.EventSource === "aws:sns"'), index.indexOf("A paused account can't post"));
  assert.ok(sns.indexOf("campaignResults.events") > 0 && sns.indexOf("campaignResults.events") < sns.indexOf("newsletter.events") && sns.indexOf("newsletter.events") < sns.indexOf("tourManagerBilling"), "campaign events first, then newsletter, then booking mail");
  assert.match(sns, /others = event\.Records\.filter\(record => !isCampaignRecord\(record\)\)/, "a campaign event never reaches booking mail");
  assert.match(index, /campaignResults,\r?\n/, "ops gets campaign results");

  // Deploy route, smoke check, page words, page loaded and cached.
  assert.ok(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8").includes('"GET /ops/campaigns"'));
  assert.ok(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8").includes('["Campaign results", "/ops/campaigns"]'));
  const page = fs.readFileSync("assets/ops-campaigns.js", "utf8");
  for (const code of ["it", "fr", "es"]) assert.match(page, new RegExp(`${code}: \\{[^\\n]*"Campaign results"`), `${code} words`);
  const english = [...page.matchAll(/\bt\("([^"]+)"/g)].map(match => match[1]);
  const words = code => page.slice(page.indexOf(`${code}: {`), page.indexOf("\n", page.indexOf(`${code}: {`)));
  for (const code of ["it", "fr", "es"]) for (const text of new Set(english)) assert.ok(words(code).includes(JSON.stringify(text) + ":"), `${code} has "${text}"`);
  assert.ok([...page.matchAll(/innerHTML\s*=\s*([^;\n]+)/g)].every(match => /^'[^'$`]*'$/.test(match[1].trim())), "innerHTML only for a fixed icon, never data");
  assert.match(fs.readFileSync("ops.html", "utf8"), /<script src="assets\/ops-campaigns\.js\?v=\d+" defer><\/script>/);
  assert.ok(fs.readFileSync("service-worker.js", "utf8").includes('"/assets/ops-campaigns.js"'));
  assert.match(fs.readFileSync("assets/ops.js", "utf8"), /danzstakOpsCampaigns/);
  console.log("Campaign results: SES events idempotent on their own row, no address, IP, user agent or link; breakdowns by every variable, two crossed; lessons past 30 delivered and a clear z; owner only; the owner says yes to every send.");
})().catch(error => { console.error(error); process.exit(1); });
