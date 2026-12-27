"use strict";
// Owner dashboard, part 1: Watch (spec 49). Opens ops.html at 320/360/390/430 (touch) and 1280, in Day and Night,
// English and Italian, with the API answered by fixtures, and checks:
// - the owner sees the health strip and every section; tiles sit inside the screen, two or more across, 44px chips;
// - an unknown number shows "--" (never 0), a counted one its number, with ▲/▼ against last week;
// - nothing overflows sideways, Refresh reloads on a centre tap, and the page holds no email or phone number;
// - a member who isn't the owner meets "Not found" and no numbers; a signed-out visitor meets "Sign in";
// - Mix's Menu shows the Admin row only when /ops/me says owner.
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");

const base = "https://review.danzstak.test";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".woff2": "font/woff2" };
const output = path.resolve("docs/screenshots/ops");
const launch = () => chromium.launch(process.env.DANZSTAK_BROWSER_CHANNEL === "bundled" ? { headless: true } : { channel: process.env.DANZSTAK_BROWSER_CHANNEL || "msedge", headless: true });

const days = Array.from({ length: 14 }, (_, index) => new Date(Date.parse("2026-12-06T12:00:00Z") - (13 - index) * 86400000).toISOString().slice(0, 10));
const sum = values => values.some(v => v !== null) ? values.reduce((a, b) => a + (b || 0), 0) : null;
// The same rules as ops.mjs summarise(): a week with no counts is unknown; last week only when all seven days were counted.
const counted = (series) => ({ today: series[13], week: sum(series.slice(7)), prevWeek: series.slice(0, 7).every(v => v !== null) ? sum(series.slice(0, 7)) : null, series });
const none = Array(14).fill(null);
const SUMMARY = {
  generatedAt: "2026-12-06T18:30:00Z", days,
  doors: { taken: 31, cap: 250, waitlist: 4 },
  totals: { epksPublished: 9, syncDevices: null, tribes: null, events: null, listings: null },
  counts: {
    signups: counted([null, null, null, null, null, null, 0, 1, 0, 2, 0, 1, 0, 3]),
    posts: counted([3, 5, 2, 6, 4, 3, 4, 6, 3, 8, 2, 5, 7, 12]),
    photos: counted([null, null, null, null, null, null, 2, 3, 1, 4, 1, 2, 3, 6]),
    videos: counted([null, null, null, null, null, null, 0, 1, 0, 1, 0, 0, 1, 2]),
    dailies: counted(none), roll: counted(none), epks: counted(none), smsSent: counted(none), smsFailed: counted(none), reports: counted(none),
    visitsLanding: counted([null, null, null, null, null, null, 40, 52, 38, 61, 47, 55, 49, 72]), buildsStarted: counted([null, null, null, null, null, null, null, null, null, null, null, null, 2, 5]), buildsFinished: counted([null, null, null, null, null, null, null, null, null, null, null, null, 2, 4]), visitsUk: counted(none)
  },
  active: { today: 14, busiestDayThisWeek: 17, series: [null, null, null, null, null, null, 9, 11, 8, 17, 10, 12, 13, 14] },
  sources: { signup: { week: { shop: 2, direct: 1 }, month: { shop: 5, tiktok: 3, direct: 4 } }, waitlist: { week: {}, month: { "xmas-card": 2, other: 1 } } },
  assets: {
    kinds: {
      club: { total: 1102, today: 2, week: 102, removedWeek: 1, series: [null, null, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1100, 1100, 1100, 1102], flat: false },
      promoter: { total: 80, today: 0, week: 0, removedWeek: 0, series: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80], flat: true },
      record_shop: { total: 40, today: 40, week: 40, removedWeek: 0, series: [...Array(13).fill(null), 40], flat: false },
      radio: { total: null, today: 0, week: 0, removedWeek: 0, series: Array(14).fill(null), flat: false },
      outlet: { total: null, today: 0, week: 0, removedWeek: 0, series: Array(14).fill(null), flat: false },
      lodging: { total: 12, today: 3, week: 12, removedWeek: 0, series: [...Array(12).fill(null), 9, 12], flat: false }
    },
    clubs: { verified: 3, withEmail: 200, websiteOnly: 700, payToPlay: 2 }, countedAt: "2026-12-06T10:00:00.000Z",
    business: { members: 31, waitlist: 4, epksPublished: 9, epksVerified: 2, shopItems: 30, shops: 5, fans: 40, tribes: 7 }
  },
  // A tight database (owner 13 Dec: "make a tight dbase"): the last count, its lines, one that grew this week.
  tight: {
    countedAt: "2026-12-06T11:02:00.000Z", rows: 15386, verified: 5414,
    lines: [["duplicates", "merge", 141, true], ["unchecked", "verify", 1262, false], ["closed", "closed", 106, false], ["unverified", "recheck", 380, false], ["freeMail", "recheck", 132, false], ["held", "lawyer", 137, false], ["noCountry", "country", 5523, false], ["listing", "ownSite", 167, false], ["stale", "verify", 0, false]]
      .map(([id, job, count, grew]) => ({ id, job, count, grew, series: [...Array(12).fill(null), grew ? count - 9 : count, count] })),
    detail: { duplicates: { groups: 128, extra: 141, sure: { groups: 112, extra: 119 }, look: { groups: 16, extra: 22, twoOwnSites: 12, twoVerified: 1, twoStreets: 3 }, otherTowns: 10, marked: 0 }, unchecked: { noWebsite: 1033, withWebsite: 229 }, addresses: { moveOut: { total: 279, "free-mail": 132, "maybe-person": 0, "not-on-site": 144, "none-on-site": 3, "site-down": 0, "no-mx": 0, bounced: 0 }, recheck: { withSite: 13, noSite: 56 }, blocked: 24, held: 8, sent: 0, other: {} }, noCountry: { fillable: 2847, byCountry: { US: 2331, IT: 100 } } }
  },
  money: null,
  health: { lambda: { authApi: { errors: 2, invocations: 1800, throttles: 0, p95Ms: 420 }, callSignaling: { errors: 0, invocations: 600, throttles: 0, p95Ms: 120 } }, mail: { sent24h: 612, bounceRate: 0.002, complaintRate: 0 }, deploy: { number: 64, status: "completed", conclusion: "success", at: "2026-12-06T10:00:00Z", url: "https://github.com/danzstak/danzstak-web/actions/runs/1" }, liveCheck: null, alarms: { total: 9, firing: ["DanzStak-Api-5xx-Rate", "DanzStak-Sms-Failures"] } }
};

const MEMBERS = [
  { id: "33333333-3333-4333-8333-333333333333", name: "Night Shift With A Very Long Band Name Indeed", handle: "nightshift", joined: "2026-12-01T10:00:00.000Z", active: true },
  ...Array.from({ length: 12 }, (_, index) => ({ id: `4444444${index.toString(16)}-4444-4444-8444-444444444444`.slice(0, 36), name: `Member ${index + 1}`, handle: `member${index + 1}`, joined: "2026-11-20T10:00:00.000Z", active: true, paused: index === 0 })),
  // A sign-up that never entered its email code (owner 25 Dec 2026: "Another account didn't make it through sign up").
  { id: "55555555-5555-4555-8555-555555555555", name: "", handle: "", joined: "2026-11-10T10:00:00.000Z", active: true, codePending: true }
];
const REPORTS = { open: 2, reports: [
  { id: "aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaaa", status: "open", overdue: true, reason: "spam", details: "Fake tickets, a scam", at: "2026-12-04T10:00:00.000Z", target: { type: "post", postId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", text: "Cheap tickets for every show this weekend, DM me now and pay by gift card before they're gone", mediaType: "image", mediaUrl: "", reports: 2 }, author: { id: "33333333-3333-4333-8333-333333333333", name: "Night Shift", handle: "nightshift" } },
  { id: "aaaaaaa4-aaaa-4aaa-8aaa-aaaaaaaaaaaa", status: "open", overdue: false, reason: "other", details: "This Tribe is all ads", at: "2026-12-06T10:00:00.000Z", target: { type: "tribe", groupId: "default-1" }, author: null },
  { id: "aaaaaaa5-aaaa-4aaa-8aaa-aaaaaaaaaaaa", status: "closed", outcome: "taken_down", overdue: false, reason: "harassment", details: "", at: "2026-12-01T10:00:00.000Z", target: { type: "post", postId: "c", text: "", reports: 0 }, author: { id: "33333333-3333-4333-8333-333333333333", name: "Night Shift", handle: "nightshift" } }
] };
const WAITLIST = { waiting: [
  { id: "a".repeat(64), email: "a-very-long-address-for-a-small-phone@example.test", language: "it", at: "2026-12-01T10:00:00.000Z" },
  { id: "b".repeat(64), email: "second@example.test", language: "en", at: "2026-12-02T10:00:00.000Z" }
], letIn: [{ id: "c".repeat(64), email: "old@example.test", language: "fr", at: "2026-11-30T10:00:00.000Z", letInAt: "2026-12-05T10:00:00.000Z" }] };
const CODES = { unused: 1, redeemed: 1, kinds: ["aiEpk", "aiShop", "translation", "aiProfile"], codes: [
  { id: "d".repeat(64), kind: "aiEpk", tail: "7K2Q", state: "unused", createdAt: "2026-12-06T10:00:00.000Z", expiresAt: "2027-02-04T10:00:00.000Z", redeemedAt: "", redeemedBy: null },
  { id: "e".repeat(64), kind: "translation", tail: "M4XP", state: "redeemed", createdAt: "2026-12-05T10:00:00.000Z", expiresAt: "2027-02-03T10:00:00.000Z", redeemedAt: "2026-12-06T09:00:00.000Z", redeemedBy: { id: "33333333-3333-4333-8333-333333333333", name: "Night Shift With A Very Long Band Name Indeed", handle: "nightshift" } }
] };
const ASSET_ROWS = [
  { kind: "record_shop", name: "Amoeba Music", locality: "San Francisco", address: "1855 Haight St", website: "https://www.amoeba.com/", email: "", phone: "", sourceName: "OpenStreetMap", firstSeenAt: "2026-12-06T10:00:00.000Z", lastSeenAt: "2026-12-06T10:00:00.000Z", tier: "found", venueKey: "osm-node-1" },
  { kind: "record_shop", name: "Rasputin Music", locality: "Berkeley", address: "2401 Telegraph Ave", website: "https://www.rasputinmusic.com", email: "", phone: "", sourceName: "AWS Places", firstSeenAt: "2026-12-05T10:00:00.000Z", lastSeenAt: "2026-12-06T10:00:00.000Z", tier: "found", venueKey: "aws-2" },
  { kind: "record_shop", name: "=Formula Records, \"Quoted\"", locality: "Oakland", address: "", website: "", email: "", phone: "", sourceName: "", firstSeenAt: "2026-12-04T10:00:00.000Z", lastSeenAt: "", tier: "found", venueKey: "aws-3" }
];
const MADE = ["AB12-CD34-EF56-GH78", "JK90-MN12-PQ34-RS56"];
const BALANCES = { aiEpk: 0, aiProfile: 0, aiShop: 0, bookingEmails: 2, translationMinutes: 10, signalSends: 0 };

// Press release results (OPS-PRESS): one release with two waves, an outlet of each grade group.
const DAYS14 = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 11, 12) - (13 - i) * 86400000).toISOString().slice(0, 10));
const PRESS = {
  releases: [{ id: "2026-12-24", title: "DanzStak launch", distributedBy: "The Signal", distributedOn: "2026-12-11", releaseDate: "2026-12-24", sent: 180, yes: 6, no: 2, noAnswer: 172, published: 3, bounced: 4, complaints: 0, good: 7, notGood: 9, notYet: 164, waves: [{ wave: 1, sent: 108, format: "held", firstCheck: "2026-12-27", secondCheck: "2026-12-31" }, { wave: 2, sent: 72, format: "immediate", firstCheck: "2026-12-15", secondCheck: "2026-12-19" }], campaigns: [{ kind: "signal", title: "DanzStak launch", sent: 108, yes: 6, published: 3, bounced: 1, firstSentAt: "2026-12-11T23:00:00Z", waves: [] }, { kind: "press", title: "DanzStak Debuts Tour Booking Network", sent: 72, yes: 0, published: 0, bounced: 3, firstSentAt: "2026-12-12T15:00:00Z", waves: [] }], days: DAYS14, yesSeries: [...Array(12).fill(0), 2, 4], publishedSeries: [...Array(12).fill(0), 1, 2], wire: { sent: 180, deliveredPct: 97.8, bounced: 4, yes: 6, published: 3, pickupPct: 1.7, mirror: 1, updatedAt: "2026-12-12T12:00:00Z", pickupFirstLeft: 2281, pickupSecondLeft: 2340 } }]
};
const PRESS_OUTLETS = [
  { host: "albumism.com", name: "Albumism", language: "en", region: "New York", sentAt: "2026-12-11T23:00:00Z", wave: 1, answer: "yes", answeredAt: "2026-12-12T08:00:00Z", published: { url: "https://albumism.com/news/danzstak", publishedAt: "2026-12-12T09:00:00Z" }, grade: "publisher", group: "good", gradeWhy: "Ran the story on 12 Dec", bounced: false, complaint: false },
  { host: "rumore-with-a-very-long-name-for-the-smallest-screens.it", name: "Rumore Magazine With A Very Long Name For The Smallest Screens", language: "it", region: "Italia", sentAt: "2026-12-12T13:00:00Z", wave: 2, answer: "none", answeredAt: "", published: null, grade: "silent", group: "not_yet", gradeWhy: "", bounced: false, complaint: false },
  { host: "gone.example", name: "Gone Mag", language: "en", region: "", sentAt: "2026-12-12T13:01:00Z", wave: 2, answer: "none", answeredAt: "", published: null, grade: "dead", group: "not_good", gradeWhy: "Address bounced", bounced: true, complaint: false }
];
const OUTLETS = [
  { key: "outlet:noisemag.example", host: "noisemag.example", name: "Noise Mag", website: "https://noisemag.example/", kind: "blog", channel: "email", status: "candidate", contactEmail: "music@noisemag.example", submissionUrl: "", genres: ["techno", "punk"], regions: ["bay area"], languages: ["en"], checkedAt: "2026-12-08T10:00:00.000Z", firstSeenAt: "2026-12-08T10:00:00.000Z", recheckDue: false },
  { key: "outlet:radiofuori.example", host: "radiofuori.example", name: "Radio Fuori Onda With A Very Long Name For The Smallest Screens", website: "https://radiofuori.example/", kind: "radio_station", channel: "form_only", status: "joined", contactEmail: "", submissionUrl: "https://radiofuori.example/invia", genres: ["metal"], regions: ["italy"], languages: ["it"], checkedAt: "2026-09-01T10:00:00.000Z", firstSeenAt: "2026-12-01T10:00:00.000Z", recheckDue: true }
];
// Waits until no CSS transition moves the element or anything around it: a tapped kit button springs back from scale(.97)
// for 150ms, so a 44px button read mid-spring measures about 43px.
async function stopped(locator) {
  await locator.evaluate(node => new Promise(resolve => {
    const until = Date.now() + 5000;
    const moving = () => document.getAnimations().some(a => a instanceof CSSTransition && a.playState === "running" && a.effect?.target?.contains(node));
    const check = () => (moving() && Date.now() < until ? requestAnimationFrame(check) : resolve());
    check();
  }));
}

// Campaign results (CAMPAIGN-RESULTS): two campaigns, all of them together, one newsletter, a breakdown with a clear lesson.
const CAMPAIGN_TOTALS = (sends, delivered, clicked, extra = {}) => ({ sends, delivered, bounced: sends - delivered, complained: 0, opened: clicked === null ? null : clicked * 2, clicked, replied: 3, yes: 2, published: 1, interacted: 6, rates: { delivered: Math.round(delivered / sends * 1000) / 10, bounced: Math.round((sends - delivered) / sends * 1000) / 10, complained: 0, opened: clicked === null ? null : 40, clicked: clicked === null ? null : 20, replied: 5, yes: 3.3, published: 1.7, interacted: 10 }, ...extra });
const CAMPAIGNS = {
  campaigns: [
    { id: "press-2027-01-holiday", title: "Holiday release", kind: "press", tracked: true, firstSentAt: "2027-01-05T17:00:00Z", lastSentAt: "2027-01-05T19:00:00Z", ...CAMPAIGN_TOTALS(120, 110, 22) },
    { id: "press-2026-12-24", title: "DanzStak launch", kind: "press", tracked: false, firstSentAt: "2026-12-11T23:00:00Z", lastSentAt: "2026-12-15T20:00:00Z", ...CAMPAIGN_TOTALS(729, 700, null) }
  ],
  all: { id: "all", title: "", kind: "", tracked: false, firstSentAt: "2026-12-11T23:00:00Z", lastSentAt: "2027-01-05T19:00:00Z", ...CAMPAIGN_TOTALS(849, 810, null) },
  newsletters: [{ id: "n1", subject: "December news", sentAt: "2026-12-10T19:00:00Z", sent: 120, bounced: 1, complained: 0, opens: 40, unsubs: 2, tapped: 9 }],
  minGroup: 30
};
const CAMPAIGN_BREAKDOWN = {
  summary: CAMPAIGNS.campaigns[0],
  breakdowns: {
    version: [{ value: "v1", ...CAMPAIGN_TOTALS(60, 58, 16) }, { value: "v2", ...CAMPAIGN_TOTALS(55, 48, 5) }, { value: "v3", ...CAMPAIGN_TOTALS(5, 4, 1) }],
    language: [{ value: "it", ...CAMPAIGN_TOTALS(70, 66, 14) }, { value: "", ...CAMPAIGN_TOTALS(50, 44, 8) }],
    kind: [], region: [], audience: [], wave: [], hour: [], weekday: []
  },
  cross: null,
  lessons: [{ about: "interaction", dimension: "version", value: "v1", rate: 27.6, rest: 11.5, size: 58, z: 2.3, clear: true }, { about: "interaction", dimension: "language", value: "it", rate: 21.2, rest: 18.2, size: 66, z: 0.4, clear: false }],
  next: { version: "v1", enough: true, delivered: 110, minGroup: 30, waitsForOwner: true },
  minGroup: 30
};
const CAMPAIGN_CROSS = { ...CAMPAIGN_BREAKDOWN, cross: { first: "version", second: "language", cells: [{ version: "v1", language: "it", ...CAMPAIGN_TOTALS(40, 39, 12) }, { version: "v2", language: "", ...CAMPAIGN_TOTALS(30, 26, 3) }] } };

async function centreTap(page, selector) {
  const target = page.locator(selector).first();
  await target.scrollIntoViewIfNeeded();
  await stopped(target);
  const box = await target.boundingBox();
  assert.ok(box && box.width >= 44 && box.height >= 44, `${selector} is at least 44px`);
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  assert.ok(await page.evaluate(([px, py, sel]) => Boolean(document.elementFromPoint(px, py)?.closest(sel)), [x, y, selector]), `the centre of ${selector} reaches it`);
  if (page.viewportSize().width < 900) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y);
}

async function open(browser, { width, height, lang, scheme, who, file = "ops.html", touch = width < 900 }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: touch, hasTouch: touch, locale: lang, colorScheme: scheme, serviceWorkers: "block" });
  await context.addInitScript(l => { try { Object.defineProperty(navigator, "languages", { get: () => [l] }); } catch {} }, lang);
  const page = await context.newPage(), errors = [], calls = { summary: 0, gifts: [], actions: [], reports: [], waits: [], codes: [], press: [], campaigns: [], fills: [] };
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.hostname === "api.danzstak.com") {
      const cors = { "access-control-allow-origin": base, "access-control-allow-credentials": "true", "content-type": "application/json" };
      if (url.pathname === "/ops/summary") { calls.summary += 1; return route.fulfill(who === "owner" ? { status: 200, headers: cors, body: JSON.stringify(SUMMARY) } : who === "member" ? { status: 403, headers: cors, body: '{"error":"Not found"}' } : { status: 401, headers: cors, body: '{"error":"Authentication required."}' }); }
      if (url.pathname === "/ops/members" && who === "owner") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ members: MEMBERS, total: MEMBERS.length }) });
      if (url.pathname === "/ops/account" && who === "owner") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ account: MEMBERS[0], balances: BALANCES, products: { aiEpk: { max: 10 }, aiProfile: { max: 1 }, aiShop: { max: 10 }, bookingEmails: { max: 100 }, translationMinutes: { max: 600 } } }) });
      if (url.pathname === "/ops/credits" && who === "owner") { calls.gifts.push(JSON.parse(route.request().postData() || "{}")); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ given: { product: "translationMinutes", quantity: 30 }, balances: { ...BALANCES, translationMinutes: 40 } }) }); }
      if (url.pathname === "/ops/action" && who === "owner") {
        const body = JSON.parse(route.request().postData() || "{}");
        calls.actions.push(body);
        // The first action meets a stale sign-in; the next ones go through.
        if (calls.actions.length === 1) return route.fulfill({ status: 403, headers: cors, body: JSON.stringify({ error: "Sign in again to do this.", reauthenticationRequired: true }) });
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ done: body.action, paused: body.action === "pause", ...(body.action === "signout" ? { devices: 2 } : {}), ...(body.action === "remove" ? { erased: true } : {}) }) });
      }
      if (url.pathname === "/ops/log" && who === "owner") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ entries: [{ action: "pause", reason: "spam", note: "Fake tickets", at: "2026-12-06T19:00:00.000Z", account: { id: MEMBERS[0].id, name: MEMBERS[0].name, handle: "nightshift" }, by: "Owner" }, { action: "give_credits", product: "aiEpk", quantity: 1, reason: "", note: "Tester", at: "2026-12-06T18:00:00.000Z", account: { id: MEMBERS[1].id, name: "Member 1", handle: "member1" }, by: "Owner" }] }) });
      if (url.pathname === "/ops/reports" && who === "owner") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(REPORTS) });
      if (url.pathname === "/ops/report" && who === "owner") { const body = JSON.parse(route.request().postData() || "{}"); calls.reports.push(body); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ done: body.action, closed: 2 }) }); }
      if (url.pathname === "/ops/waitlist" && who === "owner") {
        if (route.request().method() === "GET") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(WAITLIST) });
        const body = JSON.parse(route.request().postData() || "{}"); calls.waits.push(body);
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ done: body.action }) });
      }
      if (url.pathname === "/ops/codes" && who === "owner") {
        if (route.request().method() === "GET") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(CODES) });
        const body = JSON.parse(route.request().postData() || "{}"); calls.codes.push(body);
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(body.action === "make" ? { made: MADE.length, kind: body.kind, expiresAt: "2027-02-04T10:00:00.000Z", codes: MADE.map((code, index) => ({ id: String(index).repeat(64), code, link: `https://danzstak.com/?gift=${code}` })) } : { done: "cancel" }) });
      }
      if (url.pathname === "/ops/tight" && who === "owner") {
        const body = JSON.parse(route.request().postData() || "{}");
        calls.fills.push(body);
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(body.action === "mark-doubles" ? { done: 100, changed: 0, failed: 0, left: 19, sure: 119, look: 22 } : body.action === "move-out-addresses" ? { done: 279, changed: 0, failed: 0, left: 0, moveOut: 279, recheck: 69, blocked: 24 } : { filled: 2000, changed: 0, failed: 0, left: 847, fillable: 2847, byCountry: { US: 2000 } }) });
      }
      if (url.pathname === "/ops/assets" && who === "owner") {
        if (route.request().method() === "POST") { calls.counts = (calls.counts || 0) + 1; return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ counted: { totals: {} } }) }); }
        calls.lists = [...(calls.lists || []), url.searchParams.get("kind")];
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ kind: url.searchParams.get("kind"), total: ASSET_ROWS.length, rows: ASSET_ROWS, more: false }) });
      }
      if (url.pathname === "/ops/outlets" && who === "owner") {
        if (route.request().method() === "GET") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ total: OUTLETS.length, outlets: OUTLETS, more: false }) });
        const body = JSON.parse(route.request().postData() || "{}"); calls.outlets = [...(calls.outlets || []), body];
        if (body.action === "read") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ found: body.website.includes("gone") ? { readable: false, reason: "robots" } : { readable: true, host: "noisemag.example", name: "Noise Mag", website: "https://noisemag.example/", contactEmail: "music@noisemag.example", channel: "email", submissionUrl: "", sourceUrl: "https://noisemag.example/contact" } }) });
        if (body.action === "invite") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ invited: true, invitedAt: "2026-12-10T10:00:00.000Z", language: "en" }) });
        if (body.action === "paste") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ pastesLeft: 19 }) });
        if (body.action === "names") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ results: body.names.map(name => /^Kept/.test(name) ? { status: "kept", outlet: { name } } : { status: /^Old/.test(name) ? "inactive" : "not_found" }) }) });
        if (body.action === "recheck") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ found: { readable: true }, outlet: OUTLETS[0] }) });
        return route.fulfill({ status: 200, headers: cors, body: JSON.stringify({ outlet: { name: body.outlet.name } }) });
      }
      if (url.pathname === "/ops/press" && who === "owner") { const release = url.searchParams.get("release"); calls.press.push(release || "list"); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(release ? { summary: PRESS.releases[0], outlets: PRESS_OUTLETS } : PRESS) }); }
      if (url.pathname === "/ops/campaigns" && who === "owner") { const id = url.searchParams.get("id"), cross = url.searchParams.get("cross"); calls.campaigns.push(`${id || "list"}${cross ? `:${cross}` : ""}`); return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(!id ? CAMPAIGNS : cross ? CAMPAIGN_CROSS : CAMPAIGN_BREAKDOWN) }); }
      if (url.pathname === "/ops/me") return route.fulfill(who ? { status: 200, headers: cors, body: JSON.stringify({ owner: who === "owner" }) } : { status: 401, headers: cors, body: "{}" });
      if (file !== "ops.html") return route.fulfill({ status: 200, headers: cors, body: JSON.stringify(url.pathname === "/auth/session" ? { authenticated: true, user: { email: "a@example.test" } } : url.pathname === "/profiles" ? { profile: { memberId: "m1", name: "Night Shift", handle: "nightshift", isOwner: true, cloudProfile: true } } : url.pathname === "/secure-posts" ? { posts: [] } : url.pathname === "/stories" ? { stories: [], reels: [] } : {}) });
      return route.fulfill({ status: 401, headers: cors, body: '{"error":"Authentication required."}' });
    }
    if (url.origin !== base) return route.abort();
    const local = path.join(process.cwd(), decodeURIComponent(url.pathname));
    if (!local.startsWith(process.cwd()) || !fs.existsSync(local) || fs.statSync(local).isDirectory()) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ status: 200, contentType: types[path.extname(local)] || "application/octet-stream", body: fs.readFileSync(local) });
  });
  await page.goto(`${base}/${file}`, { waitUntil: "domcontentloaded" });
  return { context, page, errors, calls };
}

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const browser = await launch();
  const failures = [];
  try {
    for (const lang of ["en-US", "it-IT"]) for (const scheme of ["light", "dark"]) for (const [width, height] of [[320, 700], [360, 800], [390, 844], [430, 932], [1280, 900]]) {
      const name = `owner ${lang} ${scheme} ${width}px`, italian = lang === "it-IT";
      const { context, page, errors, calls } = await open(browser, { width, height, lang, scheme, who: "owner" });
      try {
        await page.waitForSelector(".ops-health .ops-chip", { timeout: 15000 });
        await page.evaluate(() => document.fonts?.ready);
        assert.equal(await page.locator("#opsTitle").textContent(), italian ? "Amministrazione" : "Admin");
        assert.equal(await page.locator(".ops-section").count(), 13, "Our assets, Tight database, Press releases, Campaign results, Doors, Visitors, Sigmund's builds, Where people come from, People, Content, SYNC, Money, Reports");
        // GROWTH part 3: sign-ups and waitlist joins by source, most first, 7 and 30 days, inside the screen.
        const sources = await page.evaluate(() => {
          const rows = [...document.querySelectorAll(".ops-sources__table tbody tr")].map(row => [...row.children].map(cell => cell.textContent.trim()));
          const box = document.querySelector(".ops-sources__scroll").getBoundingClientRect(), table = document.querySelector(".ops-sources__table");
          return { rows, out: box.left < 0 || box.right > document.documentElement.clientWidth + 0.5, scrolls: table.scrollWidth > table.parentElement.clientWidth + 1 };
        });
        assert.deepEqual(sources.rows[0], [italian ? "Negozi di dischi" : "Record shops", "2", "5", "0", "0"], "the source with most first");
        assert.deepEqual(sources.rows.map(row => row[0]), italian ? ["Negozi di dischi", "Nessun link", "TikTok", "Biglietto di Natale", "Altri link"] : ["Record shops", "No link", "TikTok", "Christmas card", "Other links"]);
        assert.equal(sources.out, false, "the sources table sits inside the screen");
        assert.equal(sources.scrolls, false, `the sources table fits without scrolling at ${width}px`);
        const layout = await page.evaluate(() => {
          const view = document.documentElement.clientWidth;
          const tiles = [...document.querySelectorAll(".ops-tile")].map(node => node.getBoundingClientRect());
          const firstRow = tiles.filter(box => Math.abs(box.top - tiles[0].top) < 1).length;
          const chips = [...document.querySelectorAll(".ops-chip")].map(node => node.getBoundingClientRect());
          return { overflow: document.documentElement.scrollWidth - view, outside: tiles.filter(box => box.left < 0 || box.right > view + 0.5).length, firstRow, chipsLow: chips.filter(box => box.height < 44).length, chipsOut: chips.filter(box => box.left < 0 || box.right > view + 0.5).length };
        });
        assert.ok(layout.overflow <= 0, `nothing overflows sideways (${layout.overflow}px)`);
        assert.equal(layout.outside, 0, "every tile inside the screen");
        assert.ok(layout.firstRow >= 2, `tiles two or more across (got ${layout.firstRow})`);
        assert.equal(layout.chipsLow, 0, "health chips are 44px tall");
        assert.equal(layout.chipsOut, 0, "health chips inside the screen");
        const tiles = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".ops-tile")].map(node => [node.querySelector(".ops-tile__label").textContent, { value: node.querySelector(".ops-tile__value").textContent, change: node.querySelector(".ops-change")?.textContent || "", spark: Boolean(node.querySelector(".ops-spark polyline")) }])));
        const label = (en, it) => italian ? it : en;
        assert.equal(tiles[label("Places taken", "Posti presi")].value, "31");
        assert.equal(tiles[label("SYNC devices", "Dispositivi SYNC")].value, "--", "an unmeasured number is --, never 0");
        assert.equal(tiles[label("Calls", "Chiamate")].value, "--");
        assert.equal(tiles[label("Landing page", "Pagina iniziale")].value, "72", "landing page visits today");
        assert.ok(tiles[label("Landing page", "Pagina iniziale")].spark, "and a 14-day line");
        assert.equal(tiles[label("UK page", "Pagina UK")].value, "--", "not counted yet: --");
        assert.equal(tiles[label("Europe page", "Pagina Europa")].value, "--", "missing from the summary: --");
        assert.equal(tiles[label("Posts", "Post")].value, "12");
        assert.match(tiles[label("Posts", "Post")].change, /^▲ \d+%$/, "posts compared with last week");
        assert.ok(tiles[label("Posts", "Post")].spark, "posts have a 14-day line");
        assert.equal(tiles[label("Codes texted", "Codici inviati")].value, "--", "no counts yet: --");
        assert.equal(tiles[label("Codes texted", "Codici inviati")].spark, false, "and no line drawn from nothing");
        assert.equal(tiles[label("Photos", "Foto")].change, "", "a part week is never compared");
        assert.equal(await page.evaluate(() => [...document.querySelectorAll(".ops-tile")].filter(node => node.querySelector(".is-unknown") && /\d/.test(node.querySelector(".ops-tile__sub")?.textContent || "")).length), 0, "an unknown tile never shows a week's number");
        const chips = await page.locator(".ops-chip").allTextContents();
        assert.ok(chips.some(text => /#64/.test(text)), "the last deploy shows its run");
        // Alarms (spec 49 part 5): the first chip, red while any go off, with their names in plain words.
        assert.match(chips[0], italian ? /Allarmi.*2 attivi/ : /Alarms.*2 going off/);
        assert.ok(await page.locator(".ops-chip--red").first().evaluate(node => /Allarmi|Alarms/.test(node.textContent)));
        assert.equal(await page.locator(".ops-alarm-line").textContent(), italian ? "Attivi: Errori del server oltre l'1%, SMS che non partono" : "Going off: Server errors over 1%, Texts failing");
        assert.ok(await page.locator(".ops-chip--unknown").count() >= 1, "the live check nobody read is grey --");
        const text = await page.locator("body").innerText();
        assert.ok(!/@[a-z]|\+\d{6,}/i.test(text), "no email or phone number on the page");
        if (italian) assert.ok(!/\b(Places taken|Waitlist|Posts reported|Errors)\b/.test(text), "Italian page has no English labels");
        // Our assets (spec 49 Part 6): first, each directory kind with its total, what came in, a line; amber when flat.
        const assets = await page.evaluate(() => {
          const view = document.documentElement.clientWidth, section = document.querySelector(".ops-section");
          return {
            first: section.querySelector(".ops-section__title").textContent,
            tiles: [...section.querySelectorAll(".ops-asset")].map(node => ({ label: node.querySelector(".ops-tile__label").textContent, value: node.querySelector(".ops-tile__value").textContent, moves: node.querySelector(".ops-asset__moves")?.textContent || "", split: node.querySelector(".ops-asset__split")?.textContent || "", flat: node.classList.contains("is-flat"), flatWords: node.querySelector(".ops-asset__flat")?.textContent || "", spark: Boolean(node.querySelector(".ops-spark polyline")), button: (() => { const box = node.querySelector(".ops-asset__open").getBoundingClientRect(), tile = node.getBoundingClientRect(); return [Math.round(box.width), Math.round(tile.width), Math.round(box.height), getComputedStyle(node.querySelector(".ops-asset__open")).position]; })(), inside: node.getBoundingClientRect().right <= view + 0.5 })),
            business: [...section.querySelectorAll(".ops-tile:not(.ops-asset)")].map(node => [node.querySelector(".ops-tile__label").textContent, node.querySelector(".ops-tile__value").textContent]),
            counted: section.querySelector(".ops-asset__foot .ops-note").textContent
          };
        });
        assert.equal(assets.first, label("Our assets", "I nostri asset"), "Our assets comes first");
        assert.deepEqual(assets.tiles.map(tile => tile.label), italian ? ["Club", "Promoter", "Negozi di dischi", "Stazioni radio", "Testate"] : ["Clubs", "Promoters", "Record shops", "Radio stations", "News outlets"], "no lodging tile, even when an older server still sends a lodging total (owner 2026-12-12)");
        assert.deepEqual(assets.tiles.map(tile => tile.value), italian ? ["1102", "80", "40", "--", "--"] : ["1,102", "80", "40", "--", "--"], "totals, and -- for a kind nothing has counted");
        assert.match(assets.tiles[0].moves, italian ? /\+2 oggi.*\+102 questa settimana.*1 tolti/ : /\+2 today.*\+102 this week.*1 removed/);
        assert.match(assets.tiles[0].split, italian ? /Verificati 3.*Con email di booking 200.*Solo sito 700.*Pay-to-play 2/ : /Verified 3.*With a booking email 200.*Website only 700.*Pay-to-play 2/, "clubs split, pay-to-play kept apart");
        assert.ok(assets.tiles[0].spark, "clubs have a 14-day line");
        assert.deepEqual(assets.tiles.map(tile => tile.flat), [false, true, false, false, false], "only the kind that didn't grow in 7 days is amber");
        assert.equal(assets.tiles[1].flatWords, label("No growth in 7 days", "Nessuna crescita in 7 giorni"));
        assert.equal(assets.tiles[3].moves, "", "an unknown kind shows no week's number");
        assert.ok(assets.tiles.every(tile => tile.button[0] >= tile.button[1] - 2 && tile.button[2] >= 44 && tile.inside), `every directory tile is one 44px+ tap target inside the screen ${JSON.stringify(assets.tiles.map(x => [x.button, x.inside]))}`);
        assert.deepEqual(Object.fromEntries(assets.business), Object.fromEntries(italian ? [["Membri", "31"], ["Artisti con un EPK", "9"], ["Artisti verificati", "2"], ["Articoli in vendita", "30"], ["Negozi", "5"], ["Fan nelle liste", "40"], ["Tribes", "7"]] : [["Members", "31"], ["Artists with an EPK", "9"], ["Verified artists", "2"], ["Shop items", "30"], ["Shops", "5"], ["Fans on lists", "40"], ["Tribes", "7"]]));
        assert.match(assets.counted, italian ? /^Contati il / : /^Counted /);
        // A tight database: right after Our assets, nine counts each with the job that cleans it, amber when it grew.
        const tight = await page.evaluate(() => {
          const view = document.documentElement.clientWidth, section = document.querySelectorAll(".ops-section")[1];
          return {
            title: section.querySelector(".ops-section__title").textContent,
            tiles: [...section.querySelectorAll(".ops-tile")].map(node => ({ label: node.querySelector(".ops-tile__label").textContent, value: node.querySelector(".ops-tile__value").textContent, job: node.querySelector(".ops-tight__job")?.textContent || "", sub: node.querySelector(".ops-asset__split")?.textContent || "", grew: node.classList.contains("ops-tight--grew"), inside: node.getBoundingClientRect().right <= view + 0.5 })),
            note: section.querySelector(".ops-tight__note").textContent,
            fill: [...section.querySelectorAll(".ops-tight__fill")].map(node => { const box = node.getBoundingClientRect(); return { text: node.textContent, height: box.height, inside: box.left >= 0 && box.right <= view + 0.5 }; }),
            move: [...section.querySelectorAll(".ops-tight__move")].map(node => { const box = node.getBoundingClientRect(); return { text: node.textContent, height: box.height, inside: box.left >= 0 && box.right <= view + 0.5, tile: node.closest(".ops-tile") === section.querySelectorAll(".ops-tile")[3] }; }),
            mark: [...section.querySelectorAll(".ops-tight__mark")].map(node => { const box = node.getBoundingClientRect(); return { text: node.textContent, height: box.height, inside: box.left >= 0 && box.right <= view + 0.5, tile: node.closest(".ops-tile") === section.querySelectorAll(".ops-tile")[0] }; })
          };
        });
        assert.equal(tight.title, label("Tight database", "Database in ordine"));
        assert.equal(tight.tiles.length, 9);
        assert.deepEqual(tight.tiles.map(tile => tile.value), italian ? ["141", "1262", "106", "380", "132", "137", "5523", "167", "0"] : ["141", "1,262", "106", "380", "132", "137", "5,523", "167", "0"]);
        assert.ok(tight.tiles.every(tile => tile.job.startsWith(italian ? "Lavoro: " : "Job: ") && tile.inside), "every count names its job, inside the screen");
        assert.deepEqual(tight.tiles.map(tile => tile.grew), [true, false, false, false, false, false, false, false, false], "amber only where it grew this week");
        // Listed twice: what is left to mark, what needs a look, what is marked, and one Mark button on that tile only.
        assert.match(tight.tiles[0].sub, italian ? /Da segnare 119.*Da guardare 22.*Segnati 0/ : /To mark 119.*For a look 22.*Marked 0/);
        assert.equal(tight.mark.length, 1, "one Mark button, on Listed twice");
        assert.equal(tight.mark[0].text, label("Mark 119 doubles", "Segna 119 doppi"));
        assert.ok(tight.mark[0].tile && tight.mark[0].height >= 44 && tight.mark[0].inside, `the Mark button is 44px+ inside the screen ${JSON.stringify(tight.mark[0])}`);
        assert.match(tight.tiles[1].sub, italian ? /Senza sito 1033.*Con sito 229/ : /No website 1,033.*With a website 229/);
        // Addresses not verified: what moves out on your tap, what Sigmund re-checks, what is blocked; one Move out button.
        assert.match(tight.tiles[3].sub, italian ? /Da spostare 279.*Da ricontrollare 69.*Bloccati 24/ : /Move out 279.*Re-check 69.*Blocked 24/);
        assert.equal(tight.move.length, 1, "one Move out button, on Addresses not verified");
        assert.equal(tight.move[0].text, label("Move out 279 addresses", "Sposta fuori 279 indirizzi"));
        assert.ok(tight.move[0].tile && tight.move[0].height >= 44 && tight.move[0].inside, `the Move out button is 44px+ inside the screen ${JSON.stringify(tight.move[0])}`);
        assert.match(tight.note, italian ? /^Contati il .*5414 righe su 15\.386 hanno un contatto verificato.*Solo conteggi\. Non cambia nulla finché non tocchi una correzione\./ : /^Counted .*5,414 of 15,386 rows have a verified contact.*Counts only\. Nothing changes until you tap a fix\./);
        // No country: how many the rows' own addresses can fill, and one Fill button on that tile only.
        assert.match(tight.tiles[6].sub, italian ? /Dagli indirizzi 2847/ : /From addresses 2,847/);
        assert.equal(tight.fill.length, 1, "one fix button, on No country");
        assert.equal(tight.fill[0].text, label("Fill 2,847 countries", "Completa 2847 paesi"));
        assert.ok(tight.fill[0].height >= 44 && tight.fill[0].inside, `the Fill button is 44px+ inside the screen ${JSON.stringify(tight.fill[0])}`);
        if (width === 320 || width === 1280) {
          // A tile opens its list: search narrows it, CSV downloads it (a cell starting = is kept as text), Esc closes.
          await centreTap(page, ".ops-asset:nth-child(3) .ops-asset__open");
          await page.waitForSelector("#opsList:not([hidden]) .ops-list__row", { timeout: 5000 });
          assert.deepEqual(calls.lists, ["record_shop"], "the record shop tile asks for record shops only");
          assert.equal(await page.locator("#opsListTitle").textContent(), label("Record shops", "Negozi di dischi"));
          assert.equal(await page.locator(".ops-list__row").count(), 3);
          assert.ok(await page.evaluate(() => { const box = document.querySelector(".ops-list__sheet").getBoundingClientRect(); return box.left >= 0 && box.right <= document.documentElement.clientWidth + 0.5; }), "the list sits inside the screen");
          await page.fill("#opsListSearch", "berk");
          await page.waitForFunction(() => document.querySelectorAll(".ops-list__row").length === 1);
          assert.match(await page.locator(".ops-list__row").textContent(), /Rasputin Music.*Berkeley.*rasputinmusic\.com/);
          await page.fill("#opsListSearch", "");
          await page.waitForFunction(() => document.querySelectorAll(".ops-list__row").length === 3);
          const [download] = await Promise.all([page.waitForEvent("download"), centreTap(page, "#opsListCsv")]);
          const csv = fs.readFileSync(await download.path(), "utf8").split("\n");
          assert.equal(csv[0], "kind,name,locality,address,website,email,phone,sourceName,firstSeenAt,lastSeenAt,tier");
          assert.equal(csv.length, 4, "every row in the CSV");
          const formula = 'record_shop,"\'=Formula Records, ""Quoted""",Oakland';
          assert.ok(csv[3].startsWith(formula), `a cell that starts like a formula stays text, quotes escaped (${csv[3]})`);
          assert.match(download.suggestedFilename(), /^danzstak-record_shop-\d{4}-\d{2}-\d{2}\.csv$/);
          await page.keyboard.press("Escape");
          assert.ok(await page.locator("#opsList").isHidden(), "Esc closes the list");
          const reloads = calls.summary;
          await centreTap(page, ".ops-asset__count");
          await page.waitForFunction(() => !document.querySelector(".ops-asset__count") || !document.querySelector(".ops-asset__count").disabled);
          for (let i = 0; i < 50 && calls.summary === reloads; i += 1) await page.waitForTimeout(100);
          assert.equal(calls.counts, 1, "Count again asks the server to count once");
          assert.ok(calls.summary > reloads, "and the page loads the new totals");
          await page.waitForSelector(".ops-asset", { timeout: 5000 });
        }
        // Press releases (OPS-PRESS): one card with both waves, the counts and the grade groups; its outlets in a sheet
        // with the wire numbers and a Good / Not good / Not yet filter. No email address anywhere.
        await page.waitForSelector(".ops-press__card", { timeout: 5000 });
        const press = await page.evaluate(() => {
          const view = document.documentElement.clientWidth, card = document.querySelector(".ops-press__card"), box = card.getBoundingClientRect();
          return { title: document.querySelector("#ops-press-releases").textContent, waves: card.querySelector(".ops-press__waves").textContent, campaigns: [...card.querySelectorAll(".ops-press__campaign")].map(node => node.textContent), checks: card.querySelector(".ops-press__checks")?.textContent || "", stats: [...card.querySelectorAll(".ops-press__stat-value")].map(node => node.textContent), inside: box.left >= 0 && box.right <= view + 0.5, wide: card.scrollWidth <= card.clientWidth + 1, text: card.textContent };
        });
        assert.equal(press.title, label("Press releases", "Comunicati stampa"));
        assert.match(press.waves, italian ? /Ondata 1: 108 · Ondata 2: 72/ : /Wave 1: 108 · Wave 2: 72/, "both waves under the one release");
        assert.deepEqual(press.campaigns, italian ? ["Invio Signal: 108 testate · 6 sì · 3 pubblicati", "Comunicato stampa: 72 testate · 0 sì · 0 pubblicati"] : ["Signal send: 108 outlets · 6 Yes · 3 published", "Press release: 72 outlets · 0 Yes · 0 published"], "the Signal send and the press release counted apart");
        assert.deepEqual(press.stats, ["180", "6", "2", "172", "3", "4", "0"]);
        assert.match(press.checks, italian ? /^Controlli: ondata 1 il 27 dic e il 31 dic · ondata 2 il 15 dic e il 19 dic$/ : /^Checks: wave 1 on Dec 27 and Dec 31 · wave 2 on Dec 15 and Dec 19$/, "when the published search runs, per wave");
        assert.ok(press.inside && press.wide, "the press card fits the screen");
        assert.ok(!press.text.includes("@"), "no email address");
        if (width === 320 || width === 390 || width === 1280) {
          await centreTap(page, ".ops-press__open");
          await page.waitForSelector("#opsPress:not([hidden]) .ops-press__row", { timeout: 5000 });
          assert.equal(calls.press.filter(item => item === "2026-12-24").length >= 1, true, "the release's outlets are asked for");
          assert.equal(await page.locator(".ops-press__row").count(), 3);
          assert.match(await page.locator("#opsPressWire").textContent(), italian ? /Consegnati.*97,8%/ : /Delivered.*97\.8%/, "the wire numbers above the list");
          assert.match(await page.locator("#opsPressWire").textContent(), italian ? /Controlli rimasti: 2[.,]?281 primi, 2[.,]?340 secondi/ : /Checks left: 2,?281 first, 2,?340 second/, "how many checks are left");
          assert.match(await page.locator(".ops-press__row").first().textContent(), italian ? /Albumism.*Buone · Ha pubblicato.*Ran the story/ : /Albumism.*Good · Publisher.*Ran the story/);
          assert.equal(await page.locator(".ops-press__piece").first().getAttribute("href"), "https://albumism.com/news/danzstak");
          await centreTap(page, '.ops-press__filter[data-filter="not_good"]');
          await page.waitForFunction(() => document.querySelectorAll(".ops-press__row").length === 1);
          assert.match(await page.locator(".ops-press__row").textContent(), /Gone Mag/);
          await centreTap(page, '.ops-press__filter[data-filter="good"]');
          await page.waitForFunction(() => document.querySelectorAll(".ops-press__row").length === 1 && document.querySelector(".ops-press__row").textContent.includes("Albumism"));
          await centreTap(page, '.ops-press__filter[data-filter="all"]');
          await page.waitForFunction(() => document.querySelectorAll(".ops-press__row").length === 3);
          const sheet = await page.evaluate(() => {
            const view = document.documentElement.clientWidth, box = document.querySelector("#opsPress .ops-give__sheet").getBoundingClientRect();
            const small = [...document.querySelectorAll("#opsPress button, .ops-press__piece")].filter(node => { const r = node.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map(node => node.className);
            return { inside: box.left >= 0 && box.right <= view + 0.5, small, text: document.querySelector("#opsPress").textContent };
          });
          assert.ok(sheet.inside, "the outlets sheet sits inside the screen");
          assert.deepEqual(sheet.small, [], "every button in the sheet is 44px or more");
          assert.ok(!sheet.text.includes("@"), "no email address in the sheet");
          await page.keyboard.press("Escape");
          assert.ok(await page.locator("#opsPress").isHidden(), "Esc closes the outlets");
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        // Campaign results (CAMPAIGN-RESULTS): All campaigns first, a card per campaign with its rates, the newsletters as
        // counters; a tap opens the breakdown with Sigmund's lessons, a variable to group by and one to cross with.
        await page.waitForSelector(".ops-camp__card", { timeout: 5000 });
        const camp = await page.evaluate(() => {
          const view = document.documentElement.clientWidth, cards = [...document.querySelectorAll(".ops-camp__card")];
          return { title: document.querySelector("#ops-campaign-results").textContent, titles: cards.map(card => card.querySelector(".ops-press__title").textContent), meta: cards.map(card => card.querySelector(".ops-press__meta")?.textContent || ""), stats: [...cards[1].querySelectorAll(".ops-press__stat-value")].map(node => node.textContent), inside: cards.every(card => { const box = card.getBoundingClientRect(); return box.left >= 0 && box.right <= view + 0.5 && card.scrollWidth <= card.clientWidth + 1; }), text: document.querySelector(".ops-camp").textContent };
        });
        assert.equal(camp.title, label("Campaign results", "Risultati delle campagne"));
        assert.deepEqual(camp.titles, [label("All campaigns", "Tutte le campagne"), "Holiday release", "DanzStak launch", label("DanzStak's own newsletters", "Le newsletter di DanzStak")]);
        assert.match(camp.meta[1], italian ? /^Comunicato stampa · Inviata il 5 gen · Aperture e clic tracciati$/ : /^Press release · Sent Jan 5 · Opens and clicks tracked$/, "San Francisco date, tracked");
        assert.match(camp.meta[2], italian ? /Aperture e clic non tracciati/ : /Opens and clicks not tracked on this one/);
        assert.equal(camp.stats[0], "120");
        assert.ok(camp.inside, "every campaign card fits the screen");
        assert.ok(!camp.text.includes("@"), "no email address");
        if (width === 320 || width === 390 || width === 1280) {
          await centreTap(page, ".ops-camp__card:nth-child(2) .ops-camp__open");
          await page.waitForSelector("#opsCampaigns:not([hidden]) .ops-camp__row", { timeout: 5000 });
          assert.ok(calls.campaigns.includes("press-2027-01-holiday"), "the campaign's breakdown is asked for");
          assert.equal(await page.locator("#opsCampaignsTitle").textContent(), "Holiday release");
          assert.equal(await page.locator("#opsCampaigns .ops-camp__row").count(), 3, "one row per version");
          assert.match(await page.locator(".ops-camp__lesson--clear").textContent(), italian ? /^Versione v1: 27,6% di interazioni, 11,5% per gli altri \(58 consegnati\)\./ : /^Version v1: 27\.6% interacted, 11\.5% for the rest \(58 delivered\)\./);
          assert.equal(await page.locator(".ops-camp__lesson").count(), 2);
          assert.match(await page.locator(".ops-camp__next").textContent(), italian ? /Versione v1.*il tuo sì/ : /Version v1\. Every send still waits for your yes\./, "a suggestion that waits for the owner");
          assert.match(await page.locator("#opsCampaigns .ops-camp__row").last().textContent(), italian ? /Gruppo piccolo/ : /Small group, under 30 delivered/);
          await centreTap(page, '#opsCampaignsByPills [data-key="language"]');
          await page.waitForFunction(() => document.querySelectorAll("#opsCampaigns .ops-camp__row").length === 2);
          assert.match(await page.locator("#opsCampaigns .ops-camp__row").first().textContent(), italian ? /^italiano/i : /^Italian/, "a language code shown as its name");
          assert.match(await page.locator("#opsCampaigns .ops-camp__row").last().textContent(), italian ? /^Non noto/ : /^Not known/);
          await centreTap(page, '#opsCampaignsCrossPills [data-key="version"]');
          await page.waitForFunction(() => document.querySelectorAll("#opsCampaigns .ops-camp__row").length === 2 && document.querySelector("#opsCampaigns .ops-camp__row").textContent.includes(" · "));
          assert.ok(calls.campaigns.includes("press-2027-01-holiday:language,version"), "two variables crossed");
          const sheet = await page.evaluate(() => {
            const view = document.documentElement.clientWidth, box = document.querySelector("#opsCampaigns .ops-give__sheet").getBoundingClientRect();
            const small = [...document.querySelectorAll("#opsCampaigns button")].filter(node => { const r = node.getBoundingClientRect(); return r.width && (r.height < 44 || r.width < 44); }).map(node => node.className);
            return { inside: box.left >= 0 && box.right <= view + 0.5, wide: document.querySelector("#opsCampaigns .ops-give__sheet").scrollWidth <= document.querySelector("#opsCampaigns .ops-give__sheet").clientWidth + 1, small, text: document.querySelector("#opsCampaigns").textContent };
          });
          assert.ok(sheet.inside && sheet.wide, "the breakdown sits inside the screen");
          assert.deepEqual(sheet.small, [], "every button in the breakdown is 44px or more");
          assert.ok(!sheet.text.includes("@"), "no email address in the breakdown");
          if (width < 900) await page.screenshot({ path: path.join(output, `campaigns-${italian ? "it" : "en"}-${scheme}-${width}.png`) });
          await page.keyboard.press("Escape");
          assert.ok(await page.locator("#opsCampaigns").isHidden(), "Esc closes the breakdown");
          await page.evaluate(() => window.scrollTo(0, 0));
        }
        const before = calls.summary;
        await centreTap(page, "#opsRefresh");
        await page.waitForFunction(n => document.querySelector("#opsMain").getAttribute("aria-busy") === "false", before);
        assert.ok(calls.summary > before, "Refresh loads again");
        await page.screenshot({ path: path.join(output, `watch-${italian ? "it" : "en"}-${scheme}-${width}.png`), fullPage: true });
        if (width === 320 || width === 1280) {
          // Fill countries: the first tap only asks; the second sends the one action and says what is left.
          await centreTap(page, ".ops-tight__fill");
          assert.equal(await page.locator(".ops-tight__fill").textContent(), label("Tap again to fill 2,847 countries", "Tocca di nuovo per completare 2847 paesi"));
          assert.deepEqual(calls.fills, [], "nothing sent on the first tap");
          await centreTap(page, ".ops-tight__fill");
          await page.waitForFunction(() => /\d/.test(document.querySelector(".ops-tight__fill ~ .ops-tight__status")?.textContent || ""));
          assert.deepEqual(calls.fills, [{ action: "fill-countries" }]);
          assert.equal(await page.locator(".ops-tight__fill ~ .ops-tight__status").textContent(), label("Filled 2,000. 847 to go: tap Fill again.", "Completati 2000. Ne restano 847: tocca di nuovo Completa."));
          assert.equal(await page.locator(".ops-tight__fill").textContent(), label("Fill 847 countries", "Completa 847 paesi"));
          // Mark doubles: the same two taps; the second sends the one action and says what is left.
          await centreTap(page, ".ops-tight__mark");
          assert.equal(await page.locator(".ops-tight__mark").textContent(), label("Tap again to mark 119 doubles", "Tocca di nuovo per segnare 119 doppi"));
          assert.equal(calls.fills.length, 1, "nothing sent on the first tap");
          await centreTap(page, ".ops-tight__mark");
          await page.waitForFunction(() => /\d/.test(document.querySelector(".ops-tight__mark ~ .ops-tight__status")?.textContent || ""));
          assert.deepEqual(calls.fills, [{ action: "fill-countries" }, { action: "mark-doubles" }]);
          assert.equal(await page.locator(".ops-tight__mark ~ .ops-tight__status").textContent(), label("Marked 100. 19 to go: tap Mark again.", "Segnati 100. Ne restano 19: tocca di nuovo Segna."));
          assert.equal(await page.locator(".ops-tight__mark").textContent(), label("Mark 19 doubles", "Segna 19 doppi"));
          // Move out addresses: the same two taps.
          await centreTap(page, ".ops-tight__move");
          assert.equal(await page.locator(".ops-tight__move").textContent(), label("Tap again to move out 279 addresses", "Tocca di nuovo per spostare fuori 279 indirizzi"));
          assert.equal(calls.fills.length, 2, "nothing sent on the first tap");
          await centreTap(page, ".ops-tight__move");
          await page.waitForFunction(() => /\d/.test(document.querySelector(".ops-tight__move ~ .ops-tight__status")?.textContent || ""));
          assert.deepEqual(calls.fills, [{ action: "fill-countries" }, { action: "mark-doubles" }, { action: "move-out-addresses" }]);
          assert.equal(await page.locator(".ops-tight__move ~ .ops-tight__status").textContent(), label("Moved out 279.", "Spostati 279."));
          assert.equal(await page.locator(".ops-tight__move").textContent(), label("Move out 0 addresses", "Sposta fuori 0 indirizzi"));
          await page.evaluate(() => window.scrollTo(0, 0));
        }

        // Members: every member listed, the name opens the profile, Give credits sends what was picked.
        await centreTap(page, "#opsTabMembers");
        await page.waitForSelector(".ops-member", { timeout: 5000 });
        assert.equal(await page.locator(".ops-member").count(), MEMBERS.length, "every member listed");
        const pending = page.locator(".ops-member").last(), noCode = italian ? "Codice email non inserito" : "Email code not entered";
        assert.equal(await pending.locator(".ops-member__name").textContent(), noCode, "a sign-up without its email code says so, not an empty @"); assert.ok(!(await pending.textContent()).includes("@"));
        assert.ok(await pending.locator(".ops-member__name").evaluate(node => node.scrollWidth <= node.clientWidth), "the label is read whole"); assert.equal(await page.locator(".ops-member__name", { hasText: noCode }).count(), 1);
        if (width === 360) await pending.screenshot({ path: path.join(output, `member-code-${italian ? "it" : "en"}-${scheme}.png`) });
        assert.ok(await page.locator("#opsBody").isHidden(), "Watch hides while Members shows");
        assert.equal(await page.locator(".ops-member__link").first().getAttribute("href"), `profile.html?member=${MEMBERS[0].id}`, "the name opens the member's profile");
        const rows = await page.evaluate(() => {
          const view = document.documentElement.clientWidth;
          return [...document.querySelectorAll(".ops-member")].map(row => { const link = row.querySelector(".ops-member__link").getBoundingClientRect(), give = row.querySelector(".ops-member__give").getBoundingClientRect(), more = row.querySelector(".ops-member__more").getBoundingClientRect(); return { inside: more.right <= view + 0.5 && link.left >= 0, apart: link.right <= give.left + 0.5 && give.right <= more.left + 0.5, tall: link.height >= 44 && give.height >= 44 && more.height >= 44 && more.width >= 44 }; });
        });
        assert.ok(rows.every(row => row.inside && row.apart && row.tall), "each row: the name, Give credits and Account side by side, 44px, inside the screen");
        assert.equal(await page.locator(".ops-member:nth-child(2) .ops-paused").textContent(), italian ? "In pausa" : "Paused", "a paused member is marked");
        assert.equal(await page.locator(".ops-paused").count(), 1, "only the paused member");
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), "no sideways scroll with a long name");
        await page.fill("#opsMemberSearch", "member1");
        assert.equal(await page.locator(".ops-member").count(), 4, "typing narrows the list (member1, member10-12)");
        await page.fill("#opsMemberSearch", "");
        await centreTap(page, ".ops-member__give");
        await page.waitForSelector('#opsGive:not([hidden]) .ops-product__has', { timeout: 5000 });
        assert.equal(await page.inputValue("#opsQty"), "1", "an AI EPK starts at 1");
        assert.equal(await page.locator('.ops-product:has(input[value="signalSends"])').count(), 1, "press release sends can be given");
        await centreTap(page, '.ops-product:has(input[value="translationMinutes"])');
        assert.equal(await page.inputValue("#opsQty"), "30", "translation starts at 30 minutes, what a gift code gives (owner 6 Dec: 1 meant one minute)");
        assert.equal(await page.locator("#opsQtyLabel").textContent(), italian ? "Minuti" : "Minutes", "the box says minutes");
        await centreTap(page, "#opsQtyPlus");
        assert.equal(await page.inputValue("#opsQty"), "60", "+ adds 30 minutes");
        await centreTap(page, "#opsQtyMinus");
        assert.equal(await page.inputValue("#opsQty"), "30", "− takes 30 off");
        await centreTap(page, "#opsGiveSend");
        assert.equal(await page.locator("#opsGiveStatus").textContent(), italian ? "Aggiungi un motivo." : "Add a reason.", "a reason is needed");
        assert.equal(calls.gifts.length, 0, "nothing sent without a reason");
        await page.fill("#opsNote", "Tester");
        const sheet = await page.evaluate(() => { const box = document.querySelector(".ops-give__sheet").getBoundingClientRect(); return box.left >= 0 && box.right <= document.documentElement.clientWidth + 0.5 && box.bottom <= innerHeight + 0.5; });
        assert.ok(sheet, "the sheet sits inside the screen");
        await centreTap(page, "#opsGiveSend");
        await page.waitForFunction(() => /30/.test(document.querySelector("#opsGiveStatus").textContent));
        assert.equal(calls.gifts.length, 1);
        assert.deepEqual([calls.gifts[0].accountId, calls.gifts[0].product, calls.gifts[0].quantity, calls.gifts[0].note], [MEMBERS[0].id, "translationMinutes", 30, "Tester"], "it sends the member, product, amount and reason");
        assert.match(calls.gifts[0].requestId, /^[a-f0-9-]{36}$/, "with a request id, so a double tap gives once");
        assert.match(await page.locator('.ops-product:has(input[value="translationMinutes"]) .ops-product__has').textContent(), /40/, "the new balance shows");
        if (width < 900) await page.screenshot({ path: path.join(output, `give-${italian ? "it" : "en"}-${scheme}-${width}.png`) });
        await centreTap(page, "#opsGiveClose");
        assert.ok(await page.locator("#opsGive").isHidden(), "Close shuts the sheet");

        // Account: pause needs a reason, a stale sign-in asks to sign in again, then it pauses and marks the row.
        await centreTap(page, ".ops-member__more");
        await page.waitForSelector("#opsAct:not([hidden]) .ops-reason", { timeout: 5000 });
        assert.equal(await page.locator('#opsActions input[value="remove"]').isDisabled(), false, "Remove works now that the eraser exists");
        assert.equal(await page.locator("#opsActSend").textContent(), italian ? "Metti in pausa" : "Pause account");
        await centreTap(page, "#opsActSend");
        assert.equal(await page.locator("#opsActStatus").textContent(), italian ? "Scegli un motivo." : "Pick a reason.", "a reason is needed");
        assert.equal(calls.actions.length, 0, "nothing sent without a reason");
        await centreTap(page, '.ops-reason:has(input[value="scam"])');
        await page.fill("#opsActNote", "Fake tickets");
        const actBox = await page.evaluate(() => { const box = document.querySelector("#opsAct .ops-give__sheet").getBoundingClientRect(), chips = [...document.querySelectorAll(".ops-reason span")].map(node => node.getBoundingClientRect()); return { inside: box.left >= 0 && box.right <= document.documentElement.clientWidth + 0.5, chipsTall: chips.every(chip => chip.height >= 44), chipsIn: chips.every(chip => chip.right <= box.right + 0.5) }; });
        assert.ok(actBox.inside && actBox.chipsTall && actBox.chipsIn, "the sheet and its 44px reason chips sit inside the screen");
        await centreTap(page, "#opsActSend");
        await page.waitForSelector("#opsActStatus .ops-reauth", { timeout: 5000 });
        assert.equal(await page.locator("#opsActStatus .ops-reauth").getAttribute("href"), "https://api.danzstak.com/auth/reauth?next=ops", "sign in again comes back here");
        await centreTap(page, "#opsActSend");
        await page.waitForFunction(t => document.querySelector("#opsActStatus").textContent === t, italian ? "In pausa." : "Paused.");
        assert.deepEqual([calls.actions[1].action, calls.actions[1].reason, calls.actions[1].note, calls.actions[1].accountId], ["pause", "scam", "Fake tickets", MEMBERS[0].id], "it sends the action, reason, note and member");
        assert.equal(await page.locator("#opsActSend").textContent(), italian ? "Riattiva l'account" : "Resume account", "a paused account offers Resume");
        assert.equal(await page.locator(".ops-member:first-child .ops-paused").count(), 1, "the row is marked paused");
        if (width < 900) await page.screenshot({ path: path.join(output, `account-${italian ? "it" : "en"}-${scheme}-${width}.png`) });
        await centreTap(page, "#opsActClose");
        assert.ok(await page.locator("#opsAct").isHidden());

        // Remove: erases at once, so it needs a reason and a second tap, then the member leaves the list.
        const membersBefore = await page.locator(".ops-member").count();
        await centreTap(page, ".ops-member:nth-child(2) .ops-member__more");
        await page.waitForSelector("#opsAct:not([hidden]) .ops-reason", { timeout: 5000 });
        await centreTap(page, '.ops-product:has(input[value="remove"])');
        assert.equal(await page.locator("#opsActSend").textContent(), italian ? "Rimuovi da DanzStak" : "Remove from DanzStak");
        await centreTap(page, '.ops-reason:has(input[value="requested"])');
        const sent = calls.actions.length;
        await centreTap(page, "#opsActSend");
        assert.equal(calls.actions.length, sent, "the first tap only asks");
        assert.equal(await page.locator("#opsActSend").textContent(), italian ? "Tocca di nuovo per cancellare" : "Tap again to erase");
        await centreTap(page, "#opsActSend");
        await page.waitForFunction(t => document.querySelector("#opsActStatus").textContent === t, italian ? "Rimosso. È stato cancellato tutto." : "Removed. Everything is erased.");
        assert.equal(calls.actions.at(-1).action, "remove");
        assert.equal(await page.locator(".ops-member").count(), membersBefore - 1, "the removed member leaves the list");
        assert.ok(await page.locator("#opsActSend").isHidden(), "nothing left to send");
        await centreTap(page, "#opsActClose");

        // Log: newest first, with who, why and the note.
        await centreTap(page, "#opsTabLog");
        await page.waitForSelector(".ops-log__item", { timeout: 5000 });
        assert.ok(await page.locator("#opsMembers").isHidden(), "Members hides while the Log shows");
        const log = await page.locator(".ops-log__item").allInnerTexts();
        assert.equal(log.length, 2);
        assert.match(log[0], italian ? /Messo in pausa Night Shift/ : /Paused Night Shift/);
        assert.match(log[0], italian ? /Truffa|Spam/ : /Spam/);
        assert.match(log[1], italian ? /Dati 1 × EPK con AI a Member 1/ : /Gave 1 × AI EPK to Member 1/);
        if (width < 900) await page.screenshot({ path: path.join(output, `log-${italian ? "it" : "en"}-${scheme}-${width}.png`) });

        // Reports: the open count on the tab, overdue first in red, Close and a two-tap Take down.
        assert.equal(await page.locator("#opsReportBadge").textContent(), "2", "the tab shows how many reports are open");
        await centreTap(page, "#opsTabReports");
        await page.waitForSelector(".ops-report", { timeout: 5000 });
        assert.ok(await page.locator("#opsLog").isHidden(), "the Log hides while Reports shows");
        assert.equal(await page.locator(".ops-report").count(), 3);
        assert.ok(await page.locator(".ops-report").first().evaluate(node => node.classList.contains("is-overdue")), "a report waiting over a day is marked");
        assert.match(await page.locator(".ops-report").first().innerText(), italian ? /In attesa da più di un giorno/ : /Waiting over a day/);
        assert.equal(await page.locator(".ops-report").nth(1).locator(".ops-report__down").count(), 0, "a Tribe report has no Take down here");
        assert.equal(await page.locator(".ops-report").nth(2).locator("button").count(), 0, "a closed report has no buttons");
        const queue = await page.evaluate(() => { const view = document.documentElement.clientWidth; return { overflow: document.documentElement.scrollWidth - view, buttons: [...document.querySelectorAll(".ops-report__actions button")].every(button => { const box = button.getBoundingClientRect(); return box.height >= 44 && box.right <= view + 0.5; }) }; });
        assert.ok(queue.overflow <= 0, "nothing overflows sideways");
        assert.ok(queue.buttons, "report buttons are 44px and inside the screen");
        const down = page.locator(".ops-report").first().locator(".ops-report__down");
        await centreTap(page, ".ops-report:first-child .ops-report__down");
        assert.equal(calls.reports.length, 0, "the first tap only asks to confirm");
        assert.equal(await down.textContent(), italian ? "Tocca di nuovo per rimuoverlo ovunque" : "Tap again to take it down everywhere");
        if (width < 900) await page.screenshot({ path: path.join(output, `reports-${italian ? "it" : "en"}-${scheme}-${width}.png`) });
        await centreTap(page, ".ops-report:first-child .ops-report__down");
        await page.waitForFunction(() => /author|autore|auteur|autor/i.test(document.querySelector(".ops-report:first-child .ops-report__status")?.textContent || ""));
        assert.deepEqual([calls.reports[0].action, calls.reports[0].reportId], ["takedown", REPORTS.reports[0].id]);
        await page.waitForTimeout(1300);
        await centreTap(page, ".ops-report:nth-child(2) .ops-report__close");
        await page.waitForFunction(() => /Closed\.|Chiusa\./.test(document.body.innerText));
        assert.equal(calls.reports[1].action, "close");

        // Waitlist: oldest first, Let in at once, Remove on a second tap; people let in listed apart without buttons.
        await centreTap(page, "#opsTabWaitlist");
        await page.waitForSelector("#opsWaitRows .ops-wait", { timeout: 5000 });
        assert.ok(await page.locator("#opsReports").isHidden(), "Reports hides while the Waitlist shows");
        assert.equal(await page.locator("#opsWaitRows .ops-wait").count(), 2);
        assert.match(await page.locator("#opsWaitCount").textContent(), italian ? /2 in attesa/ : /2 waiting/);
        assert.equal(await page.locator("#opsWaitDone .ops-wait button").count(), 0, "someone already let in has no buttons");
        assert.ok(await page.locator("#opsWaitDoneTitle").isVisible());
        const waitLayout = await page.evaluate(() => { const view = document.documentElement.clientWidth; return { overflow: document.documentElement.scrollWidth - view, buttons: [...document.querySelectorAll(".ops-wait__actions button")].every(button => { const box = button.getBoundingClientRect(); return box.height >= 44 && box.right <= view + 0.5; }) }; });
        assert.ok(waitLayout.overflow <= 0, "a long address never pushes the page sideways");
        assert.ok(waitLayout.buttons, "waitlist buttons are 44px and inside the screen");
        await centreTap(page, "#opsWaitRows .ops-wait:nth-child(2) .ops-wait__out");
        assert.equal(calls.waits.length, 0, "the first Remove tap only asks to confirm");
        if (width < 900) await page.screenshot({ path: path.join(output, `waitlist-${italian ? "it" : "en"}-${scheme}-${width}.png`) });
        await centreTap(page, "#opsWaitRows .ops-wait:first-child .ops-wait__in");
        await page.waitForFunction(() => /30/.test(document.querySelector("#opsWaitRows .ops-wait:first-child .ops-wait__status")?.textContent || ""));
        assert.deepEqual([calls.waits[0].action, calls.waits[0].id], ["letin", WAITLIST.waiting[0].id]);
        await centreTap(page, "#opsWaitRows .ops-wait:nth-child(2) .ops-wait__out");
        await page.waitForFunction(() => /Removed\.|Tolto\./.test(document.querySelector("#opsWaitRows .ops-wait:nth-child(2) .ops-wait__status")?.textContent || ""));
        assert.equal(calls.waits[1].action, "remove");

        // Codes: pick a product, how many, make them; the new codes show once; every code's state; a two-tap Cancel.
        await centreTap(page, "#opsTabCodes");
        await page.waitForSelector("#opsCodeList .ops-code", { timeout: 5000 });
        assert.ok(await page.locator("#opsWaitlist").isHidden(), "the Waitlist hides while Codes shows");
        assert.equal(await page.locator('input[name="opsCodeKind"]').count(), 5, "five products");
        assert.match(await page.locator("#opsCodeKinds").innerText(), italian ? /EPK con AI[\s\S]*Traduzione SYNC, 30 minuti[\s\S]*Sigmund, 20 domande/ : /AI EPK[\s\S]*SYNC Translation, 30 minutes[\s\S]*Sigmund, 20 questions/);
        await centreTap(page, "#opsCodeKinds .ops-product:nth-child(3)");
        await centreTap(page, "#opsCodeMinus");
        assert.equal(await page.locator("#opsCodeCount").inputValue(), "9");
        assert.ok(await page.locator("#opsCodeNew").isHidden(), "no new codes before Make");
        await centreTap(page, "#opsCodeMake");
        await page.waitForSelector("#opsCodeNew:not([hidden])", { timeout: 5000 });
        assert.deepEqual([calls.codes[0].action, calls.codes[0].kind, calls.codes[0].count, calls.codes[0].days], ["make", "translation", 9, 60]);
        assert.deepEqual(await page.locator("#opsCodeNewList li").allInnerTexts(), MADE, "the new codes are listed once");
        assert.equal(await page.locator("#opsCodeList .ops-code").count(), 2);
        assert.equal(await page.locator("#opsCodeList .ops-code:nth-child(2) .ops-code__cancel").count(), 0, "a used code can't be cancelled");
        assert.match(await page.locator("#opsCodeList .ops-code:nth-child(2)").innerText(), italian ? /Usato da Night Shift/ : /Used by Night Shift/);
        const codeLayout = await page.evaluate(() => { const view = document.documentElement.clientWidth; return { overflow: document.documentElement.scrollWidth - view, buttons: [...document.querySelectorAll("#opsCodes button")].filter(button => button.offsetParent).every(button => { const box = button.getBoundingClientRect(); return box.height >= 44 && box.right <= view + 0.5; }) }; });
        assert.ok(codeLayout.overflow <= 0, "nothing overflows sideways");
        assert.ok(codeLayout.buttons, "every Codes button is 44px and inside the screen");
        if (width < 900) await page.screenshot({ path: path.join(output, `codes-${italian ? "it" : "en"}-${scheme}-${width}.png`), fullPage: true });
        await centreTap(page, "#opsCodeList .ops-code:first-child .ops-code__cancel");
        assert.equal(calls.codes.length, 1, "the first Cancel tap only asks to confirm");
        await centreTap(page, "#opsCodeList .ops-code:first-child .ops-code__cancel");
        await page.waitForFunction(() => /Cancelled\.|Annullato\./.test(document.querySelector("#opsCodeList .ops-code:first-child .ops-code__status")?.textContent || ""));
        assert.deepEqual([calls.codes[1].action, calls.codes[1].id], ["cancel", CODES.codes[0].id]);
        // Outlets (spec 53 part 1): read a site, check and save it as a candidate; filter; re-check. Nothing is sent.
        await centreTap(page, "#opsTabOutlets");
        await page.waitForSelector("#opsOutletList .ops-outlet", { timeout: 5000 });
        assert.ok(await page.locator("#opsCodes").isHidden(), "Codes hides while Outlets shows");
        assert.ok(await page.locator("#opsOutletForm").isHidden(), "no form before a site is read");
        assert.equal(await page.locator("#opsOutletList .ops-outlet").count(), 2);
        assert.match(await page.locator("#opsOutletList .ops-outlet:nth-child(2)").innerText(), italian ? /Da ricontrollare/ : /Re-check due/);
        // The invite (spec 53 part 2): only the candidate with a news address has it; the first tap only asks.
        assert.equal(await page.locator("#opsOutletList .ops-outlet__invite").count(), 1, "only a candidate with an email gets Invite");
        await centreTap(page, "#opsOutletList .ops-outlet:first-child .ops-outlet__invite");
        assert.equal((calls.outlets || []).filter(body => body.action === "invite").length, 0, "the first Invite tap sends nothing");
        assert.match(await page.locator("#opsOutletList .ops-outlet:first-child .ops-outlet__invite").innerText(), italian ? /Tocca di nuovo/ : /Tap again/);
        await stopped(page.locator("#opsOutletList .ops-outlet:first-child .ops-outlet__invite"));
        const inviteBox = await page.locator("#opsOutletList .ops-outlet:first-child .ops-outlet__invite").boundingBox();
        assert.ok(inviteBox.height >= 44 && inviteBox.x + inviteBox.width <= width + 0.5, "Invite is 44px and inside the screen");
        await centreTap(page, "#opsOutletList .ops-outlet:first-child .ops-outlet__invite");
        await page.waitForTimeout(150);
        const invited = calls.outlets.filter(body => body.action === "invite");
        assert.deepEqual(invited.map(body => body.key), ["outlet:noisemag.example"], "the second tap sends one invite for that outlet");
        await page.fill("#opsOutletSite", "gone.example");
        await centreTap(page, "#opsOutletReadGo");
        await page.waitForFunction(() => /robots|robot/.test(document.querySelector("#opsOutletReadStatus")?.textContent || ""));
        assert.ok(await page.locator("#opsOutletForm").isHidden(), "a site that can't be read opens no form");
        await page.fill("#opsOutletSite", "noisemag.example");
        await centreTap(page, "#opsOutletReadGo");
        await page.waitForSelector("#opsOutletForm:not([hidden])", { timeout: 5000 });
        assert.equal(await page.locator("#opsOutletName").inputValue(), "Noise Mag");
        assert.equal(await page.locator("#opsOutletEmail").inputValue(), "music@noisemag.example");
        assert.equal(await page.locator('input[name="opsOutletChannel"]:checked').getAttribute("value"), "email");
        assert.equal(await page.locator('input[name="opsOutletKind"]:checked').getAttribute("value"), "blog", "a known outlet keeps its kind");
        await centreTap(page, '#opsOutletKinds .ops-pill:nth-child(3)');
        await page.fill("#opsOutletGenres", "techno, punk");
        assert.equal(calls.outlets.filter(body => body.action === "save").length, 0, "a read saves nothing");
        await centreTap(page, "#opsOutletSave");
        await page.waitForFunction(() => /Noise Mag/.test(document.querySelector("#opsOutletSaveStatus")?.textContent || ""));
        const saved = calls.outlets.find(body => body.action === "save");
        assert.deepEqual([saved.outlet.website, saved.outlet.outletKind, saved.outlet.channel, saved.outlet.genres], ["https://noisemag.example/", "regional", "email", "techno, punk"]);
        await centreTap(page, '#opsOutletFilters .ops-outlet__filter:nth-child(3) .ops-pill:nth-child(4)');
        assert.equal(await page.locator("#opsOutletList .ops-outlet").count(), 1, "the Joined filter shows one");
        await centreTap(page, '#opsOutletFilters .ops-outlet__filter:nth-child(3) .ops-pill:nth-child(1)');
        await page.fill("#opsOutletSearch", "metal");
        assert.equal(await page.locator("#opsOutletList .ops-outlet").count(), 1, "search reads genres");
        await page.fill("#opsOutletSearch", "");
        await centreTap(page, "#opsOutletList .ops-outlet:first-child .ops-wait__actions button:nth-child(2)");
        // The list already shows two outlets before the tap, so wait for the request itself, not the list.
        const rechecked = () => (calls.outlets || []).some(body => body.action === "recheck" && body.outlet?.website === "https://noisemag.example/");
        for (const until = Date.now() + 5000; !rechecked() && Date.now() < until;) await page.waitForTimeout(50);
        assert.ok(rechecked(), "Re-check sends that outlet");
        await page.waitForFunction(() => document.querySelectorAll("#opsOutletList .ops-outlet").length === 2);
        // Add by name: the list stays on this device, goes out 10 at a time, and shows what was kept and why the rest weren't.
        await page.fill("#opsPasteGenre", "techno");
        await centreTap(page, "#opsPasteKinds .ops-pill:nth-child(2)");
        await page.fill("#opsPasteNames", ["Kept One", "Old Zine", "Nobody", "Kept Two", "Kept One", ...Array.from({ length: 10 }, (_, index) => `Nobody ${index}`)].join("\n"));
        await centreTap(page, "#opsPasteGo");
        await page.waitForFunction(() => /14/.test(document.querySelector("#opsPasteProgress")?.textContent || "") && /(Done|Fatto)\./.test(document.querySelector("#opsPasteProgress")?.textContent || ""), null, { timeout: 8000 });
        const pastes = calls.outlets.filter(body => body.action === "paste"), batches = calls.outlets.filter(body => body.action === "names");
        assert.deepEqual([pastes.length, pastes[0].count, pastes[0].kind, pastes[0].genre], [1, 14, "blog", "techno"], "one paste of 14 names (a repeat counts once)");
        assert.deepEqual(batches.map(body => body.names.length), [10, 4], "ten at a time");
        assert.match(await page.locator("#opsPasteProgress").innerText(), italian ? /tenuti 2 · scartati 12/ : /kept 2 · not kept 12/);
        assert.match(await page.locator("#opsPasteDropped").textContent(), italian ? /Old Zine · Niente di nuovo da 6 mesi/ : /Old Zine · Nothing new in 6 months/);
        assert.equal(await page.locator("#opsPasteNames").inputValue(), "", "the box empties once the list is taken");
        await centreTap(page, "#opsPasteStop");
        assert.ok(await page.locator("#opsPasteRun").isHidden());
        assert.equal(await page.evaluate(() => localStorage.getItem("danzstak_outlet_paste")), null, "Clear leaves nothing on the device");
        // Upload files: two at once (a .txt and a .csv with a header row and a second column) land in the box together,
        // repeats once; a list over 500 goes out as a first paste of 500 and the rest waits as the next paste.
        const callsBefore = calls.outlets.length;
        await page.setInputFiles("#opsPasteFile", [
          { name: "papers.txt", mimeType: "text/plain", buffer: Buffer.from("\uFEFFLe Monde\nLibération\nLe Monde\n") },
          { name: "channels.csv", mimeType: "text/csv", buffer: Buffer.from('name,country\n"Euronews, Lyon",FR\nFrance 24,FR\n') }
        ]);
        await page.waitForFunction(() => /4/.test(document.querySelector("#opsPasteStatus")?.textContent || ""));
        assert.equal(await page.locator("#opsPasteNames").inputValue(), "Le Monde\nLibération\nEuronews, Lyon\nFrance 24", "both files' names, header and repeats left out");
        assert.equal(calls.outlets.length, callsBefore, "picking files sends nothing");
        await page.fill("#opsPasteGenre", "");
        await centreTap(page, "#opsPasteKinds .ops-pill:nth-child(5)");
        await page.fill("#opsPasteNames", Array.from({ length: 503 }, (_, index) => `Nobody ${index}`).join("\n"));
        await centreTap(page, "#opsPasteGo");
        await page.waitForFunction(() => /503 .*503|503\D+503/.test(document.querySelector("#opsPasteProgress")?.textContent || "") && /(Done|Fatto)\./.test(document.querySelector("#opsPasteProgress")?.textContent || ""), null, { timeout: 60000 });
        const bigPastes = calls.outlets.slice(callsBefore).filter(body => body.action === "paste");
        assert.deepEqual(bigPastes.map(body => body.count), [500, 3], "over 500: one paste of 500, then the rest");
        assert.deepEqual([bigPastes[0].kind, bigPastes[0].genre], ["news", ""], "News outlet with no genre goes through");
        await centreTap(page, "#opsPasteStop");
        const outletLayout = await page.evaluate(() => { const view = document.documentElement.clientWidth; return { overflow: document.documentElement.scrollWidth - view, targets: [...document.querySelectorAll("#opsOutlets button, #opsOutlets .ops-pill span, #opsOutlets input:not([type=radio])")].filter(node => node.offsetParent && !node.closest(".ops-outlet__filter")).filter(node => { const box = node.getBoundingClientRect(); return box.height < 44 || box.right > view + 0.5; }).map(node => node.id || node.textContent) }; });
        assert.ok(outletLayout.overflow <= 0, "nothing overflows sideways on Outlets");
        assert.deepEqual(outletLayout.targets, [], "every Outlets target is 44px and inside the screen");
        if (width < 900) await page.screenshot({ path: path.join(output, `outlets-${italian ? "it" : "en"}-${scheme}-${width}.png`), fullPage: true });
        await centreTap(page, "#opsTabWatch");
        assert.deepEqual(errors, [], "no page errors");
      } catch (error) { failures.push(`${name}: ${error.message}`); }
      await context.close();
    }

    for (const who of ["member", null]) for (const width of [360, 1280]) {
      const name = `${who || "signed out"} ${width}px`;
      const { context, page, errors } = await open(browser, { width, height: 800, lang: "en-US", scheme: "light", who });
      try {
        await page.waitForSelector(".ops-message", { timeout: 15000 });
        assert.equal(await page.locator(".ops-tile").count(), 0, "no numbers");
        assert.equal(await page.locator(".ops-message__title").textContent(), who ? "Not found" : "Sign in");
        assert.ok(await page.locator("#opsRefresh").isHidden(), "nothing to refresh");
        const action = page.locator(".ops-message a").first();
        assert.equal(await action.getAttribute("href"), who ? "feed.html" : "https://api.danzstak.com/auth/login?next=%2Fops.html");
        const box = await action.boundingBox();
        assert.ok(box.height >= 44, "the way out is 44px");
        assert.deepEqual(errors, []);
      } catch (error) { failures.push(`${name}: ${error.message}`); }
      await context.close();
    }

    // Mix's Menu: the Admin row only for the owner.
    for (const who of ["owner", "member"]) {
      const { context, page } = await open(browser, { width: 390, height: 844, lang: "en-US", scheme: "light", who, file: "feed.html?view=feed" });
      try {
        await page.waitForFunction(() => window.danzstakIcons || document.readyState === "complete", null, { timeout: 15000 });
        if (who === "owner") await page.waitForFunction(() => document.getElementById("menuAdminLink")?.hidden === false, null, { timeout: 10000 });
        else await page.waitForTimeout(1500);
        assert.equal(await page.evaluate(() => document.getElementById("menuAdminLink").hidden), who !== "owner", `Admin row ${who === "owner" ? "shown" : "hidden"} for the ${who}`);
        assert.equal(await page.locator("#menuAdminLink").getAttribute("href"), "ops.html");
        // The attribute alone isn't enough: a menu rule with its own display would still draw the row (owner 8 Dec: "users
        // that are not danzstak should not see the admin button"). What counts is what the page paints.
        const shown = await page.evaluate(() => { const row = document.getElementById("menuAdminLink"); return getComputedStyle(row).display !== "none"; });
        assert.equal(shown, who === "owner", `Admin row ${who === "owner" ? "drawn" : "never drawn"} for the ${who}`);
      } catch (error) { failures.push(`menu ${who}: ${error.message}`); }
      await context.close();
    }
  } finally { await browser.close(); }
  if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
  console.log("PASS browser-checks/ops-page.cjs");
})();
