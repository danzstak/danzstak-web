// Sigmund Server, step 3: the band sets him up (docs/tasks/89-sigmund-server-setup.md; owner 28 Dec 2026: "Yes to both"). Nine screens, one question each, the
// same on the phone and the laptop. This file keeps the answers and decides the next screen; sigmund-machine.mjs decides who may call it.
//   1 name  2 is this you  3 reading  4 press kit  5 socials  6 what I found  7 connect  8 how he works  9 done
// Nothing is posted here. The only thing that leaves is one note to the band's own public email, at the end.
import { randomBytes } from "node:crypto";
import { squash } from "./sigmund-setup-find.mjs";
import { NOTE_DAYS } from "./sigmund-note-core.mjs";

export const PARTS = Object.freeze(["music", "pages", "facts", "email"]), FIELDS = Object.freeze({ band: 80, town: 80, sound: 80, members: 600, latest: 140, email: 254, bio: 1000, links: 6000, videos: 2400 });
const LEASE_MS = 28000, DAY = 86400000, MOST = { looks: 30, reads: 12, notes: 5 }, NOTE_AGAIN = 30 * DAY;
// What may be answered on which screen. A press from another screen, or from an older look at this one, changes nothing.
const ASKS = { 1: ["name"], 2: ["yes", "no", "link", "back"], 3: ["next", "back"], 4: ["epk", "back"], 5: ["socials", "back"], 6: ["facts", "back"], 7: ["next", "back"], 8: ["mode", "back"], 9: ["mode", "open"] };
const line = (value, max) => String(value ?? "").normalize("NFC").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max), lines = (value, max) => String(value ?? "").normalize("NFC").replace(/\r/g, "").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").split("\n").map(row => row.trim()).filter(Boolean).join("\n").slice(0, max);
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i, web = value => { try { const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`); url.protocol = "https:"; return url.hostname.includes(".") && !url.username && url.href.length <= 400 ? url.href : ""; } catch { return ""; } };
const links = value => [...new Set(lines(value, 8000).split("\n").map(web).filter(Boolean))].slice(0, 40), host = value => { try { return new URL(value).hostname.replace(/^www\./, ""); } catch { return ""; } };

export const noteWords = band => ({ subject: `Sigmund is set up for ${band}`, text: [`Hi ${band},`, "I'm Sigmund, an AI manager from DanzStak. Someone set me up to work for your band: posts, press and writing to clubs.", "If that was you, there's nothing to do.", "If it wasn't, reply \"this isn't the band\". I stop all work at once, and a person at DanzStak looks into it.", "Want me to stop for any other reason? Reply \"stop\".", "Sigmund, AI manager, DanzStak"].join("\n\n") });
export const NOTE_THANKS = "Thanks for telling me. I've stopped all work for this band. A person at DanzStak will look into it.";

// The press kit the band picked on screen 4 comes first (teacher's finding, 28 Dec 2026: he asked them to choose one, then showed as missing what it says). The
// band's own words win over a store's; what they typed on screen 6 wins over both. What the web found is added after it.
const sameLink = url => { try { const at = new URL(url); return `${at.hostname.replace(/^(www|m)\./, "")}${at.pathname.replace(/\/+$/, "")}${at.search}`.toLowerCase(); } catch { return url; } };
// A book author's page at Apple is no music link; the same number has a page on Apple Music.
const oneEach = (...urls) => { const seen = new Set(); return urls.flat().map(url => web(url).replace(/^https:\/\/books\.apple\.com\/.*\/id(\d+).*$/, "https://music.apple.com/artist/$1")).filter(url => url && !seen.has(sameLink(url)) && seen.add(sameLink(url))); };
const whole = (parts, max) => parts.reduce((all, part) => { const more = all ? `${all}, ${part}` : part; return more.length <= max ? more : all; }, ""), urls = list => (list || []).map(one => one?.url).filter(Boolean);
export function withKit({ facts, from = {}, fromKit = [] }, kit, no = []) {
  const own = { town: line(kit.hometown, FIELDS.town), sound: whole((kit.genres || []).map(one => line(one, 60)).filter(Boolean), FIELDS.sound), members: lines((kit.lineup || []).join("\n"), FIELDS.members), email: EMAIL.test(kit.bookingEmail || "") ? kit.bookingEmail : "", bio: line(kit.shortBio || kit.shortPitch, FIELDS.bio) };
  const next = { ...facts }, where = { ...from }, mine = new Set(fromKit), refused = new Set(no.map(sameLink));
  for (const [field, value] of Object.entries(own)) if (value && (!next[field] || where[field] || mine.has(field))) { next[field] = value; delete where[field]; mine.add(field); }
  next.links = oneEach([kit.website], urls(kit.musicLinks), urls(kit.socialLinks), lines(facts.links, 8000).split("\n")).filter(url => !refused.has(sameLink(url))).slice(0, 40).join("\n"); next.videos = oneEach(urls(kit.videoLinks), lines(facts.videos, 8000).split("\n")).slice(0, 12).join("\n");
  return { facts: next, from: where, fromKit: [...mine] };
}
const kitShows = kit => (kit.upcomingShows || []).filter(show => show?.date).map(show => ({ date: show.date, venue: line(show.venue || show.event, 120), city: line(show.city, 120) }));
const allShows = row => [...(row.kitShows || []), ...(row.shows || []).filter(show => !(row.kitShows || []).some(one => one.date === show.date))];

// The next month, only from real things: records that came out, shows a page named, pages that are connected. A quiet month gets no press release.
export function planOf({ records = [], shows = [], town = "", connected = {}, epk = null }, now) {
  const at = days => new Date(now + days * DAY).toISOString().slice(0, 10), today = at(0), end = at(30), out = [], next = weekday => (weekday - new Date(now).getUTCDay() + 7) % 7 || 7;
  if (epk?.made) out.push({ at: at(1), kind: "epk" }); const fresh = records.find(one => one.date > at(-45) && one.date <= end), latest = records.find(one => one.date && one.date <= today) || records[0];
  // Months old is no news: then he asks the band what's coming up instead of naming it.
  if (latest) out.push(latest.date > at(-120) ? { at: at(next(2)), kind: connected.facebook || connected.instagram ? "posts" : "ready", name: latest.title } : { at: at(next(2)), kind: "coming" }); if (town) out.push({ at: at(next(3)), kind: "clubs", name: town });
  if (fresh) out.push({ at: fresh.date > today ? fresh.date : at(next(1)), kind: "press", name: fresh.title });
  for (const show of shows) if (show.date > today && show.date <= end && out.filter(one => one.kind === "show").length < 6) out.push({ at: show.date, kind: "show", name: [show.venue, show.city].filter(Boolean).join(", ") });
  return [...out.sort((a, b) => a.at.localeCompare(b.at)), { at: end, kind: "report" }];
}

// "Run it for me" opens with step 7 of the plan. Until then it is shown but can't be picked, and he asks first.
export const RUN_OPEN = false;

export function createSigmundSetup({ store, key, find, epks, kit: kitById = async () => null, startEpk, connected, sendNote, did = async () => {}, runOpen = RUN_OPEN, clock = Date.now, log = () => {} }) {
  const iso = () => new Date(clock()).toISOString(), get = async userId => (await store.list(userId, key)).find(row => row.key === key) || null, blank = () => ({ step: 1, turn: 0, days: {} });
  const strip = ({ key: _key, rev: _rev, ...data }) => data, save = async (userId, row, change) => { const data = { ...strip(row), ...change }; return await store.swap(userId, key, data, row.rev || 0) ? { ...data, key, rev: (row.rev || 0) + 1 } : null; };
  // Changes made by him, not by a press: put on top of whatever is there now, unless the band has gone back to another name meanwhile.
  const add = async (userId, run, change) => { for (let n = 0; n < 6; n += 1) { const row = await get(userId); if (!row || row.run !== run) return null; const now = await save(userId, row, change(row)); if (now) return now; } return null; };
  const today = () => iso().slice(0, 10), count = (row, what) => { const day = today(), used = row.days?.day === day ? row.days : { day }; return (used[what] || 0) >= MOST[what] ? null : { ...used, [what]: (used[what] || 0) + 1 }; };
  const card = act => act && ({ site: act.site, name: act.name, genre: act.genre || "", place: act.place || "", url: act.links[0], count: act.records.length, mixes: act.mixes || 0, latest: act.records[0] ? { title: act.records[0].title, kind: act.records[0].kind, date: act.records[0].date } : null });
  const readDone = row => PARTS.every(part => row.read?.[part]?.done);

  // What both ends show. Only what this screen needs; an address appears only where the band typed it or a public page shows it.
  async function shown(userId, row, band = "") {
    const now = row || blank(), { step } = now, out = { step, turn: now.turn, done: Boolean(now.doneAt), seen: now.seen === true, name: now.name || (step === 1 ? band : "") };
    if (step === 2) { const act = (now.acts || [])[now.at || 0]; Object.assign(out, act ? { card: card(act), again: (now.at || 0) > 0 } : { paste: (now.acts || []).length ? "more" : "none" }); if (now.bad) out.bad = true; }
    if (step === 3) { const read = now.read || {}, n = (part, what) => read[part]?.done ? { n: read[part][what] || 0, ...(read[part].failed ? { failed: true } : {}) } : {}; Object.assign(out, { ready: readDone(now), rows: [{ kind: "music", ...n("music", "n") }, { kind: "social", ...n("pages", "socials") }, { kind: "videos", ...n("pages", "videos") }, { kind: "press", ...n("pages", "press") }, { kind: "shows", ...n("facts", "shows") }] });
      // What his press kits already say counts as found (owner 28 Dec 2026, "None found" beside Videos: "there is one in the eroticon epk").
      if (out.ready) { const kits = (await Promise.all((await epks(userId).catch(() => [])).slice(0, 5).map(one => Promise.resolve(kitById(userId, one.id)).catch(() => null)))).filter(Boolean), row = kind => out.rows.find(one => one.kind === kind), count = (kind, all) => { const many = new Set(all).size; if (many > (row(kind).n || 0)) { row(kind).n = many; delete row(kind).failed; } }; count("videos", [...(now.pages?.videos || []).map(one => one.url), ...kits.flatMap(kit => urls(kit.videoLinks))].map(web).filter(Boolean).map(sameLink)); count("shows", [...(now.shows || []), ...kits.flatMap(kitShows)].map(one => one.date)); }
    }
    if (step === 4) out.have = (await epks(userId)).slice(0, 5).map(({ id, name, label, published }) => ({ id, name, label, published }));
    if (step === 5) out.socials = (now.socials || []).map(({ site, handle, mine }) => ({ site, handle, mine: mine ?? null }));
    if (step === 6) Object.assign(out, { facts: now.facts || {}, from: Object.fromEntries(Object.entries(now.from || {}).map(([field, url]) => [field, host(url)])), kit: now.fromKit || [] });
    if (step === 7) out.connected = await connected(userId).catch(() => ({}));
    if (step >= 8) Object.assign(out, { mode: runOpen && now.mode === "run" ? "run" : "ask", runOpen });
    if (step === 9) Object.assign(out, { at: now.doneAt, plan: now.plan || [], epk: now.epk?.made ? "made" : now.epk?.failed ? "failed" : "", note: { state: now.note?.state === "sending" && clock() - Date.parse(now.doneAt) > 60000 ? "failed" : now.note?.state || "none", ...(now.note?.state === "sent" ? { to: now.note.to, ...noteWords(now.note.band) } : {}) } });
    return out;
  }

  // One part of the reading at a time, asked for by whichever screen is open. The lease keeps two screens from reading the same thing twice.
  async function read(userId, row) {
    if (row?.step !== 3 || readDone(row) || row.lease > clock()) return; const part = PARTS.find(one => !row.read?.[one]?.done), run = row.run;
    const mine = await save(userId, row, { lease: clock() + LEASE_MS }); if (!mine) return;
    const known = { place: row.act?.place || "", genre: row.act?.genre || "", links: row.act?.links || [], records: row.act?.records || [] }, tries = (row.read?.[part]?.tries || 0) + 1; let got = null;
    try {
      if (part === "music") { const more = row.act?.pasted ? await find.records(known.links, row.name).catch(() => []) : known.records; got = { change: { act: { ...row.act, records: more } }, n: more.length }; }
      if (part === "pages") { const pages = await find.pages(row.name, known); got = { change: { pages, socials: pages.socials }, socials: pages.socials.length, videos: pages.videos.length, press: pages.press.length }; }
      if (part === "facts") { const site = row.pages?.site || "", said = await find.facts(row.name, { ...known, links: [...known.links, site].filter(Boolean) }, [...new Set([...(row.act?.pasted ? known.links : []), ...(row.pages?.read || [])])], today()); got = { change: { said: said.facts, shows: said.shows }, shows: said.shows.length }; }
      if (part === "email") { const mail = await find.email(row.pages?.site || ""); got = { change: { mail } }; }
    } catch (error) { log("setup reading failed", { part, reason: error?.name || "Error" }); }
    // Twice is enough: a page that can't be read is told as such, and setup goes on.
    await add(userId, run, now => ({ lease: 0, ...(got ? got.change : {}), read: { ...now.read, [part]: got ? { done: true, ...Object.fromEntries(Object.entries(got).filter(([name]) => name !== "change")) } : { tries, ...(tries >= 2 ? { done: true, failed: true } : {}) } } }));
  }

  const factsOf = row => {
    const yes = (row.socials || []).filter(one => one.mine === true).map(one => one.url), latest = (row.act?.records || [])[0], said = row.said || {}, facts = { band: row.name, town: said.town?.text || row.act?.place || "", sound: said.sound?.text || row.act?.genre || "", members: said.members?.text || "", latest: latest?.title || "", email: row.mail?.email || "", bio: said.bio?.text || "", links: [...new Set([...(row.act?.links || []), row.pages?.site, ...yes].filter(Boolean))].join("\n"), videos: (row.pages?.videos || []).map(one => one.url).join("\n") };
    const from = { town: said.town?.from || row.act?.place && row.act.links[0], sound: said.sound?.from || row.act?.genre && row.act.links.at(-1), members: said.members?.from, latest: latest && (latest.url || row.act.links[0]), email: row.mail?.from, bio: said.bio?.from }; return { facts, from: Object.fromEntries(Object.entries(from).filter(([, url]) => url)) };
  };
  const kitOf = row => { const f = row.facts, label = url => host(url), all = links(f.links), music = /(deezer|apple|spotify|soundcloud|bandcamp|mixcloud|tidal|beatport)\.com$/, social = /(instagram|facebook|tiktok|threads|twitter|x|youtube)\.(com|net)$|bsky\.app$/; return { artistName: f.band, hometown: f.town, genres: f.sound.split(/[,/]/).map(one => one.trim()).filter(Boolean), shortBio: f.bio, lineup: f.members.split("\n").filter(Boolean), releases: (row.act?.records || []).slice(0, 20).map(one => [one.title, one.date?.slice(0, 4)].filter(Boolean).join(" - ")), musicLinks: all.filter(url => music.test(host(url))).map(url => ({ label: label(url), url })), socialLinks: all.filter(url => social.test(host(url))).map(url => ({ label: label(url), url })), videoLinks: links(f.videos).map(url => ({ label: (row.pages?.videos || []).find(one => one.url === url)?.title.slice(0, 100) || label(url), url })), website: row.pages?.site && all.includes(row.pages.site) ? row.pages.site : "", bookingEmail: f.email, pressMentions: (row.pages?.press || []).map(one => ({ headline: one.title, outlet: one.outlet, url: one.url })), upcomingShows: (row.shows || []).filter(show => show.date >= today()).map(show => ({ date: show.date, venue: show.venue, city: show.city })), notableShows: (row.shows || []).filter(show => show.date < today()).slice(0, 10).map(show => [show.venue, show.city, show.date.slice(0, 4)].filter(Boolean).join(", ")) }; };

  // The picked press kit goes in once. One that can't be opened now is tried again: here on the next press, or within the hour once setup is over.
  async function kitIn(userId, row, no = []) {
    const pick = row.epk?.pick; if (!pick || pick === "new" || row.kitRead === pick || !row.facts) return {};
    const kit = await kitById(userId, pick).catch(error => { log("setup press kit not read", { reason: error?.name || "Error" }); return undefined; }); if (kit === undefined) return {};
    return { kitRead: pick, ...(kit ? { ...withKit(row, kit, no), kitShows: kitShows(kit) } : {}) };
  }

  // Setup is over the moment the last answer is kept. The press kit and the note come after that, once, by the press that got there first.
  async function finish(userId, row, mode) {
    const joined = await connected(userId).catch(() => ({})), now = clock(), to = row.mail?.email || "", band = row.facts?.band || row.name, before = (row.sent || []).find(one => one.to === to && now - Date.parse(one.at) < NOTE_AGAIN), days = to && !before ? count(row, "notes") : null;
    const done = await save(userId, row, { step: 9, turn: row.turn + 1, mode, doneAt: iso(), plan: planOf({ records: row.act?.records, shows: allShows(row), town: row.facts?.town, connected: joined, epk: row.epk?.pick === "new" ? { made: true } : null }, now), note: { state: !to ? "none" : before ? "sent" : days ? "sending" : "failed", ...(to ? { to, band } : {}) }, ...(days ? { days } : {}) });
    if (!done) return "CHANGED"; const change = {};
    if (row.epk?.pick === "new") change.epk = await startEpk(userId, kitOf(row)).then(id => id ? { ...row.epk, id, made: true } : { ...row.epk, failed: true }, error => { log("setup press kit not made", { reason: error?.name || "Error" }); return { ...row.epk, failed: true }; });
    await did(userId, "setup"); if (days) { const sent = await sendNote({ userId, to, ...noteWords(band), until: now + NOTE_DAYS * DAY }).catch(error => { log("setup note not sent", { reason: error?.name || "Error" }); return false; }); change.note = { state: sent ? "sent" : "failed", to, band, tries: 1 }; if (sent) await did(userId, "note"); if (sent) change.sent = [...(row.sent || []), { to, at: iso() }].slice(-20); }
    if (Object.keys(change).length) await add(userId, row.run, old => ({ ...change, ...(change.epk?.failed ? { plan: old.plan.filter(one => one.kind !== "epk") } : {}) })); return "";
  }

  // One press on a screen. Returns "" or why not.
  async function act(userId, body, band = "") {
    const row = await get(userId) || blank(), ask = String(body.do || "");
    if (ask === "read") { await read(userId, row); return ""; }
    if (ask === "again") { if (body.turn !== row.turn) return "CHANGED"; return await save(userId, { key, rev: row.rev }, { ...blank(), name: row.name || "", turn: row.turn + 1, days: row.days || {}, sent: row.sent || [], again: true }) ? "" : "CHANGED"; }
    if (body.turn !== row.turn || body.step !== row.step) return "CHANGED"; if (!ASKS[row.step]?.includes(ask)) return "BAD";
    const go = async change => await save(userId, row, { bad: false, ...change, turn: row.turn + 1 }) ? "" : "CHANGED";
    if (ask === "back") return go(row.step === 2 && row.at > 0 ? { at: row.at - 1 } : { step: row.step - 1, ...(row.step === 3 ? { lease: 0 } : {}) });
    if (ask === "name") {
      const name = line(body.value, 80); if (squash(name).length < 1) return "EMPTY"; if (row.acts && row.name === name) return go({ step: 2, at: 0 });
      const days = count(row, "looks"); if (!days) return "ENOUGH"; const acts = await find.acts(name).catch(() => []);
      return go({ step: 2, name, acts, at: 0, act: null, run: "", days });
    }
    if (ask === "no") return go({ at: (row.at || 0) + 1 });
    if (ask === "yes" || ask === "link") {
      let chosen = row.acts?.[row.at || 0]; if (ask === "yes" && !chosen) return "CHANGED";
      if (ask === "link") { const url = web(line(body.value, 400)); if (!url) return "LINK"; chosen = { site: host(url), name: row.name, links: [url], records: [], pasted: true }; }
      if (row.act && row.run && JSON.stringify(row.act.links) === JSON.stringify(chosen.links)) return go({ step: 3 });
      const days = count(row, "reads"); if (!days) return "ENOUGH"; return go({ step: 3, act: chosen, run: randomBytes(6).toString("hex"), read: {}, lease: 0, pages: null, socials: [], said: {}, shows: [], mail: null, facts: null, from: null, fromKit: [], kitRead: "", kitShows: [], days });
    }
    if (ask === "next" && row.step === 3) return readDone(row) ? go({ step: 4 }) : "CHANGED";
    if (ask === "epk") { const pick = String(body.value || ""), have = await epks(userId); if (pick !== "new" && !have.some(one => one.id === pick)) return "BAD"; return go({ step: 5, epk: { pick } }); }
    if (ask === "socials") { const said = Array.isArray(body.value) ? body.value : [], socials = (row.socials || []).map((one, n) => ({ ...one, mine: said[n] === true })), next = { ...row, socials }, no = new Set(socials.filter(one => !one.mine).map(one => sameLink(one.url)));
      // Been here before: what the band wrote stays, only the links follow the new yes and no.
      const base = !row.facts ? factsOf(next) : { facts: { ...row.facts, links: oneEach(links(row.facts.links).filter(url => !no.has(sameLink(url))), socials.filter(one => one.mine).map(one => one.url)).join("\n") }, from: row.from || {} };
      return go({ step: 6, socials, ...base, ...await kitIn(userId, { ...row, ...base }, socials.filter(one => !one.mine).map(one => one.url)) }); }
    if (ask === "facts") {
      const given = body.value && typeof body.value === "object" ? body.value : {}, facts = Object.fromEntries(Object.entries(FIELDS).map(([field, max]) => [field, (["members", "links", "videos"].includes(field) ? lines : line)(given[field], max)])); if (!squash(facts.band)) return "EMPTY"; if (facts.email && !EMAIL.test(facts.email)) return "EMAIL";
      facts.links = links(facts.links).join("\n"); facts.videos = links(facts.videos).join("\n"); return go({ step: 7, facts, from: Object.fromEntries(Object.entries(row.from || {}).filter(([field]) => facts[field] === row.facts?.[field])), fromKit: (row.fromKit || []).filter(field => facts[field] === row.facts?.[field]) });
    }
    if (ask === "open") return await save(userId, row, { seen: true }) ? "" : "CHANGED";
    if (ask === "next") return go({ step: 8 });
    if (ask === "mode") { const mode = body.value === "run" && runOpen ? "run" : body.value === "ask" ? "ask" : ""; if (!mode) return "BAD"; return row.step === 9 ? await save(userId, row, { mode }) ? "" : "CHANGED" : finish(userId, row, mode); }
    return "BAD";
  }
  // A setup that ended before he read the kit: what's missing is filled in and the plan made anew, without asking the band to do it over.
  async function late(userId) {
    const row = await get(userId); if (row?.step !== 9 || !row.doneAt) return; const change = await kitIn(userId, row, (row.socials || []).filter(one => one.mine === false).map(one => one.url)); if (!change.kitRead) return;
    const now = { ...row, ...change }; await save(userId, row, { ...change, plan: planOf({ records: now.act?.records, shows: allShows(now), town: now.facts?.town, connected: await connected(userId).catch(() => ({})) }, Date.parse(row.doneAt)) });
  }
  // A note that couldn't go out is tried again, a few times and no more. One that may have gone out is left alone: nobody gets it twice.
  async function again(userId) {
    await late(userId); const row = await get(userId), note = row?.note; if (row?.step !== 9 || note?.state !== "failed" || !note.to || (note.tries || 0) >= MOST.notes) return; const days = count(row, "notes"); if (!days) return;
    if (!await save(userId, row, { days, note: { ...note, state: "sending", tries: (note.tries || 0) + 1 } })) return;
    const sent = await sendNote({ userId, to: note.to, ...noteWords(note.band), until: clock() + NOTE_DAYS * DAY }).catch(error => { log("setup note not sent", { reason: error?.name || "Error" }); return false; });
    if (sent) await did(userId, "note"); await add(userId, row.run, old => ({ note: { ...old.note, state: sent ? "sent" : "failed" }, ...(sent ? { sent: [...(old.sent || []), { to: note.to, at: iso() }].slice(-20) } : {}) }));
  }
  return { get, act, again, shown };
}
