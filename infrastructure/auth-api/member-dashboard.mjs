// Your dashboard (spec 60, queue MEMBER-DASH part a; owner 2026-12-12: "on the users profile there should be a members
// dashboard so they can see their data as well", "manage how they use danzstak").
//
// Every member sees their own presence: counts kept as things happen, one small record a day per member in the tours
// table (userId "medash#<member>", tourId "YYYY-MM-DD"), read back with one Query for the whole period and the one
// before it. Counts only: never who reacted, viewed or followed. A count DanzStak doesn't keep yet is null, shown "--".

export const DASH_PARTITION = "medash#";
export const DASH_PERIODS = Object.freeze([7, 30, 90]);
export const DASH_KEEP_DAYS = 200;
// What is counted, and who it is counted for: the author of a post, the owner of a post that got a reaction, comment or
// view from someone else, and the member who got a new follower.
export const DASH_COUNTERS = Object.freeze(["posts", "photos", "videos", "reactions", "comments", "postViews", "followers"]);
// Not kept yet (profile views are served by another service; link taps start with the share links work).
export const DASH_NOT_COUNTED = Object.freeze(["profileViews", "linkTaps"]);
const MEMBER = /^[a-f0-9-]{36}$/;

// Your Control Panel (CP part f; owner 2026-12-12: "i dont get to decide how they use the site sooner or later the site
// will become the users site", "and not mine"). The member owns the layout: which panels show, in what order, which are
// pinned, which are hidden. It is saved on the account (all devices) as one record in the same partition, keyed "~cp",
// which sorts after "since", so the days Query never reads it. Only known panel names are kept; "manage" (how you use
// DanzStak) can be moved but never hidden. Nothing here changes a limit: a layout is only an order of panels.
// stories, epks and news (owner 12 Dec: "there should be 1 published news letter in the control panel", "should have
// th published epk as well") each read a route that already answers with the member's own items only.
export const CP_PANELS = Object.freeze(["presence", "campaigns", "stories", "epks", "news", "manage"]);
export const CP_LOCKED = Object.freeze(["manage"]);
export const CP_KEY = "~cp";
export function cleanLayout(input) {
  const pick = list => [...new Set((Array.isArray(list) ? list : []).filter(name => CP_PANELS.includes(name)))];
  const hidden = pick(input?.hidden).filter(name => !CP_LOCKED.includes(name));
  const order = pick(input?.order).filter(name => !hidden.includes(name));
  for (const name of CP_LOCKED) if (!order.includes(name)) order.push(name);
  const pinned = pick(input?.pinned).filter(name => order.includes(name));
  const seen = [...new Set([...pick(input?.seen), ...order, ...hidden])];
  return { order, hidden, pinned, seen };
}

export const dashDay = time => new Date(time).toISOString().slice(0, 10);
export function periodDays(now, days) {
  const end = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
  const day = offset => new Date(end - offset * 86400000).toISOString().slice(0, 10);
  return { from: day(days - 1), to: day(0), prevFrom: day(days * 2 - 1), prevTo: day(days) };
}
export function cleanCounts(counts) {
  const out = {};
  for (const [name, value] of Object.entries(counts || {})) if (DASH_COUNTERS.includes(name) && Number.isInteger(value) && value > 0 && value <= 1000) out[name] = value;
  return out;
}
// The record that says from which day this member's counts run ("since"). It sorts after every day ("s" > "2"), so one
// Query from the first day wanted to "since" reads the days and it together.
export const SINCE_KEY = "since";
// Sum each counter over the period and the one before it. The day counting began (since) tells the page from when the
// numbers run; a previous period that started before that day is unknown (null), never 0.
export function presenceOf(items, period, since = "") {
  const sum = (from, to) => Object.fromEntries(DASH_COUNTERS.map(name => [name, items.filter(item => item.day >= from && item.day <= to).reduce((total, item) => total + (Number(item.counts[name]) || 0), 0)]));
  const now = sum(period.from, period.to), prev = sum(period.prevFrom, period.prevTo);
  const prevKnown = Boolean(since) && since <= period.prevFrom;
  return Object.fromEntries(DASH_COUNTERS.map(name => [name, { value: now[name], prev: prevKnown ? prev[name] : null }]));
}

// readDays(member, fromDay) → { days: [{ day, counts }], since } (one Query from fromDay to SINCE_KEY);
// addToDay(member, day, counts, expiresAt) also keeps "since" (set once); followCounts(member) → { followers, following }.
// readLayout(member) → saved layout or null; writeLayout(member, layout) and deleteLayout(member) keep or clear it.
export function createMemberDashboard({ readDays, addToDay, readLayout = async () => null, writeLayout = async () => {}, deleteLayout = async () => {}, followCounts = async () => null, signalCampaigns = async () => [], connects = null, clock = Date.now, log = () => {} }) {
  // Never fails what it counts: a count that can't be written is only logged.
  async function bump(member, counts) {
    if (!MEMBER.test(String(member || ""))) return;
    const clean = cleanCounts(counts);
    if (!Object.keys(clean).length) return;
    const day = dashDay(clock());
    try { await addToDay(member, day, clean, Math.floor(Date.parse(day) / 1000) + DASH_KEEP_DAYS * 86400); }
    catch (error) { log("Dashboard count could not be written", error?.name || "Error"); }
  }
  async function dashboard(member, daysWanted) {
    const days = DASH_PERIODS.includes(Number(daysWanted)) ? Number(daysWanted) : 30;
    const period = periodDays(clock(), days);
    const [read, follows, saved] = await Promise.all([readDays(member, period.prevFrom), followCounts(member).catch(() => null), readLayout(member).catch(() => null)]);
    const items = (read?.days || []).filter(item => item.day <= period.to), since = /^\d{4}-\d{2}-\d{2}$/.test(read?.since || "") ? read.since : "";
    return {
      days, from: period.from, to: period.to,
      countingSince: since,
      presence: presenceOf(items, period, since),
      totals: { followers: Number.isInteger(follows?.followers) ? follows.followers : null, following: Number.isInteger(follows?.following) ? follows.following : null },
      notCounted: [...DASH_NOT_COUNTED],
      layout: saved ? cleanLayout(saved) : null
    };
  }
  // Your campaigns (part b): Signal sends you made, counts only (never an outlet's address). Booking pitches come from
  // the booking pipeline the page already reads.
  const waveOf = wave => ({ wave: wave.wave, sent: wave.sent, format: wave.format, firstCheck: wave.firstCheck, secondCheck: wave.secondCheck });
  async function campaigns(member) {
    let signal = [];
    try { signal = (await signalCampaigns(member)) || []; } catch (error) { log("Signal campaigns unavailable", error?.name || "Error"); }
    return { signal: signal.map(release => ({ id: release.id, title: release.title, distributedOn: release.distributedOn, releaseDate: release.releaseDate, sent: release.sent, yes: release.yes, published: release.published, bounced: release.bounced, waves: (release.waves || []).map(waveOf), ...(Array.isArray(release.campaigns) ? { campaigns: release.campaigns.map(part => ({ kind: part.kind === "press" ? "press" : "signal", title: part.title, sent: part.sent, yes: part.yes, published: part.published, bounced: part.bounced, firstSentAt: part.firstSentAt, waves: (part.waves || []).map(waveOf) })) } : {}) })) };
  }
  // POST /me/dashboard { connects: [ids] } keeps what the member uses (sigmund-connects.mjs).
  // POST /me/dashboard { layout } keeps the member's own layout; { reset: true } goes back to the suggested one.
  async function saveLayout(member, body) {
    if (body?.reset === true) { await deleteLayout(member); return [200, { layout: null }]; }
    if (!body || typeof body.layout !== "object" || Array.isArray(body.layout)) return [400, { error: "Send the panels to keep." }];
    const layout = cleanLayout(body.layout);
    await writeLayout(member, { ...layout, updatedAt: new Date(clock()).toISOString() });
    return [200, { layout }];
  }
  // GET /me/dashboard?days=7|30|90 and GET /me/campaigns: the signed-in member's own numbers. Anyone else's never.
  async function handle({ method, path, member, query, body }) {
    if (path !== "/me/dashboard" && path !== "/me/campaigns") return null;
    if (method === "POST" && path === "/me/dashboard") {
      if (!MEMBER.test(String(member || ""))) return [401, { error: "Authentication required." }];
      if (connects && Array.isArray(body?.connects)) return [200, { connects: await connects.save(member, body.connects) }];
      return await saveLayout(member, body);
    }
    if (method !== "GET") return [405, { error: "Method not allowed." }];
    if (!MEMBER.test(String(member || ""))) return [401, { error: "Authentication required." }];
    if (connects && path === "/me/dashboard" && query?.connects) return [200, { connects: await connects.view(member) }]; // what they use, for Sigmund (sigmund-connects.mjs): read by itself, so the numbers never wait for it
    return [200, path === "/me/campaigns" ? await campaigns(member) : await dashboard(member, query?.days)];
  }
  return { bump, dashboard, campaigns, saveLayout, handle };
}
