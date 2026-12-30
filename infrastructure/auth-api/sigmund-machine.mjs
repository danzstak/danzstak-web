// Sigmund Server, step 2: the link and Stop (docs/tasks/88-sigmund-server-link.md; owner 28 Dec 2026: "Start the Windows app").
// A band's laptop is paired once from the phone, asks here what to do every few seconds and opens no door of its own. Stop works from both ends and always
// wins. "This isn't the band" stops everything for that act; only a person at DanzStak lifts it. What happened is a list nobody can change.
//   phone, signed in:  GET /machine   POST /machine { action: code | stop | start | remove }
//   laptop, its token: POST /machine/pair { code, name, version }   POST /machine/beat { version, boot, stop | start }
//   the held posts:    POST /machine { action: posts-back | posts-leave } (posts-held.mjs, spec 90)
//   both, step 3:     POST /machine { action: setup, do, step, turn, value }   POST /machine/setup { do, step, turn, value } (sigmund-setup.mjs, spec 89)
//   his work:         POST /machine/work { do, ... } from the laptop, POST /machine { action: work, job } from the phone (sigmund-bench.mjs, spec 92)
//   files:            POST /machine { action: file, do: open | sent, name, size, id } from the phone; the laptop hears of them at its beat and says { got: [ids] } (sigmund-files.mjs)
//   DanzStak only:     GET /ops/sigmund?view=machines   POST /ops/sigmund { action: act-hold | act-lift, act }
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { DOES, LOOKS, WORK } from "./sigmund-bench.mjs";
import { POST_MOST } from "./sigmund-files.mjs";
import { NOTE_ROW } from "./sigmund-note-core.mjs";
import { OPEN_ROW, PAGES } from "./sigmund-opens.mjs";
import { createSigmundSetup } from "./sigmund-setup.mjs";

const ROW = "SIGMUND#MACHINE"; // every row of the link starts with this, so one read has the whole state
export const MACHINE_KEYS = Object.freeze({ laptop: ROW, seen: `${ROW}-SEEN`, on: `${ROW}-ON`, code: `${ROW}-CODE`, held: `${ROW}-HELD`, setup: `${ROW}-SETUP`, posts: `${ROW}-POSTS`, note: NOTE_ROW, open: OPEN_ROW });
export const DID = "SIGMUND#DID#", CODES = "sigmund-machine-code", ACTS = "sigmund-acts";
export const CODE_MS = 10 * 60000, CHECKING_MS = 25000, OFFLINE_MS = 60000, QUIET_MS = 10 * 60000, BEAT_S = 10, LIST_MOST = 50, RETRY_MS = 30000;
export const ACT_ACTIONS = Object.freeze(["act-hold", "act-lift"]);
const LETTERS = "ABCDEFGHJKMNPQRSTVWXYZ23456789", CODE = /^[A-HJKMNP-TV-Z2-9]{8}$/, USER = /^[A-Za-z0-9-]{8,64}$/; // no 0 O 1 I L U
const sha = value => createHash("sha256").update(String(value)).digest("hex");
const same = (a, b) => { const one = Buffer.from(String(a)), two = Buffer.from(String(b)); return one.length === two.length && timingSafeEqual(one, two); };
export const cleanName = value => String(value ?? "").normalize("NFC").replace(/[^\p{L}\p{N} ._'()-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
export const cleanCode = value => String(value ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
const cleanVersion = value => /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(String(value)) ? String(value) : "", cleanBoot = value => /^[A-Za-z0-9-]{8,40}$/.test(String(value)) ? String(value) : "";
// The laptop's key says whose it is and holds a secret. Only its one-way print is kept, in that member's own row.
const makeToken = userId => `sgm1.${Buffer.from(userId).toString("base64url")}.${randomBytes(32).toString("base64url")}`;
const ownerOf = token => { const [kind, who, secret, more] = String(token || "").split("."); if (kind !== "sgm1" || more !== undefined || !/^[\w-]{43}$/.test(secret || "")) return ""; const userId = Buffer.from(who || "", "base64url").toString("utf8"); return USER.test(userId) ? userId : ""; };

// One row = { data: JSON, rev }. swap() writes only over the revision it read, so a Start can never land on top of a newer Stop.
export function createMachineStore({ db, commands, tableName }) {
  const { DeleteItemCommand, PutItemCommand, QueryCommand, UpdateItemCommand } = commands, Key = (userId, key) => ({ userId: { S: userId }, tourId: { S: key } });
  const read = item => { try { return item ? { key: item.tourId?.S || "", ...JSON.parse(item.data?.S || "{}"), rev: Number(item.rev?.N || 0), ...(item.saidBand ? { saidBand: item.saidBand.S } : {}), ...(item.saidStop ? { saidStop: item.saidStop.S } : {}) } : null; } catch { return null; } };
  const missed = error => { if (error?.name === "ConditionalCheckFailedException") return false; throw error; };
  return {
    list: async (userId, prefix, { newest = false, limit = 100, fresh = true } = {}) => ((await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: `userId = :user${prefix ? " AND begins_with(tourId, :prefix)" : ""}`, ExpressionAttributeValues: { ":user": { S: userId }, ...(prefix ? { ":prefix": { S: prefix } } : {}) }, ConsistentRead: fresh, ScanIndexForward: !newest, Limit: limit }))).Items || []).map(read).filter(Boolean),
    put: (userId, key, data) => db.send(new PutItemCommand({ TableName: tableName, Item: { ...Key(userId, key), data: { S: JSON.stringify(data) } } })),
    add: (userId, key, data) => db.send(new PutItemCommand({ TableName: tableName, Item: { ...Key(userId, key), data: { S: JSON.stringify(data) } }, ConditionExpression: "attribute_not_exists(tourId)" })).then(() => true, missed),
    swap: (userId, key, data, rev) => db.send(new PutItemCommand({ TableName: tableName, Item: { ...Key(userId, key), data: { S: JSON.stringify(data) }, rev: { N: String(rev + 1) } }, ...(rev ? { ConditionExpression: "rev = :rev", ExpressionAttributeValues: { ":rev": { N: String(rev) } } } : { ConditionExpression: "attribute_not_exists(tourId)" }) })).then(() => true, missed),
    // The band's answer to the setup note is a mark on the note's row (booking-inbound/note.mjs). Taken off once it was done, unless a newer one came in.
    heeded: (userId, key, mark, at) => db.send(new UpdateItemCommand({ TableName: tableName, Key: Key(userId, key), UpdateExpression: "REMOVE #said", ConditionExpression: "#said = :at", ExpressionAttributeNames: { "#said": mark }, ExpressionAttributeValues: { ":at": { S: at } } })).then(() => true, missed),
    take: async (userId, key) => read((await db.send(new DeleteItemCommand({ TableName: tableName, Key: Key(userId, key), ReturnValues: "ALL_OLD" }))).Attributes)
  };
}

// Pure: what the phone and the laptop show. Stopped himself comes before everything; a Stop the laptop hasn't heard yet says so.
export function machineState({ laptop, seen, on, held }, now) {
  if (held) return "held"; if (!laptop) return "none";
  const quiet = seen ? now - Date.parse(seen.at) : Infinity;
  // Two calls missed: the phone says he is checking, rather than "On." for a laptop that may just be restarting. What may go out doesn't change (`work` in told).
  if (!(quiet < OFFLINE_MS)) return "offline"; if (on?.on) return quiet < CHECKING_MS ? "on" : "checking";
  return Number(seen.heard) >= Number(on?.rev || 0) ? "stopped" : "stopping";
}

export function createSigmundMachine({ store, authenticate, isOwner, isOpen, bandName, lockdownLevel, corsHeaders, allowedOrigin, audit = async () => {}, setup: flowParts = null, posts: out = null, work: bench = null, files = null, opens = null, press = null, film = null, tells = null, said = async () => {}, quiet = async () => {}, clock = Date.now, log = () => {} }) {
  const iso = () => new Date(clock()).toISOString();
  const takes = seen => { const [major, minor] = String(seen?.version || "0.0").split(".").map(Number); return major > 0 || minor >= 4; }; // apps before 0.4.0 can't fetch a file
  const rowsOf = async userId => { const rows = Object.fromEntries((await store.list(userId, ROW)).map(row => [row.key, row])); return Object.fromEntries(Object.entries(MACHINE_KEYS).map(([name, key]) => [name, rows[key] || null])); };
  // Every read of the link starts here, so what the band answered to the note counts before anything else is decided.
  async function load(userId) {
    const now = await rowsOf(userId), { note } = now; if (!note?.saidBand && !note?.saidStop) return now;
    if (note.saidBand) { const first = !now.held && await holdRow(userId); await store.heeded(userId, MACHINE_KEYS.note, "saidBand", note.saidBand); if (first) await said(userId, "band", note.to || "").catch(error => log("the note's answer wasn't passed on", { reason: error?.name || "Error" })); }
    if (note.saidStop) { await stopRow(userId, "email"); await store.heeded(userId, MACHINE_KEYS.note, "saidStop", note.saidStop); await said(userId, "stop", "").catch(error => log("the note's answer wasn't passed on", { reason: error?.name || "Error" })); }
    return rowsOf(userId);
  }
  const did = async (userId, kind) => { for (let n = 0; n < 3; n += 1) if (await store.add(userId, `${DID}${iso()}#${randomBytes(4).toString("hex")}`, { at: iso(), kind })) return; };
  const list = async userId => (await store.list(userId, DID, { newest: true, limit: LIST_MOST, fresh: false })).map(({ at, kind }) => ({ at, kind }));

  // Stop always lands: read again until it does. Already stopped stays as it was, with who did it first.
  async function stopRow(userId, by) {
    for (let n = 0; n < 6; n += 1) { const { on } = await rowsOf(userId); if (on && !on.on) return; if (await store.swap(userId, MACHINE_KEYS.on, { on: false, by, at: iso() }, on?.rev || 0)) { await did(userId, `stop_${by}`); return; } }
    throw new Error("stop didn't land");
  }
  const stop = stopRow;
  // Start only over the Stop that was on the screen, never over a newer one, and never while a person has to look first.
  async function start(userId, by, rev) {
    const now = await load(userId); if (now.held) return "HELD"; if (!now.laptop) return "NONE"; if (now.on?.on) return "";
    if (await lockdownLevel() >= 3) return "LOCKDOWN"; if (Number(rev) !== Number(now.on?.rev || 0)) return "CHANGED";
    if (!await store.swap(userId, MACHINE_KEYS.on, { on: true, by, at: iso() }, now.on?.rev || 0)) return "CHANGED";
    await did(userId, `start_${by}`); return "";
  }
  // Whose posts these are: the band and the press kit picked in the setup (facebook-connect.mjs asks before working on a Page with another name).
  const act = async userId => { const { setup } = await load(userId); return { band: setup?.doneAt && setup.facts?.band || "", kit: setup?.doneAt && (setup.epk?.id || (setup.epk?.pick !== "new" && setup.epk?.pick)) || "" }; };
  const isStopped = now => Boolean(now.held || now.laptop && now.on && !now.on.on);
  // Asked before anything goes out for this member anywhere on DanzStak. No laptop, nobody to stop.
  const stopped = async userId => isStopped(await load(userId));
  // Stop reaches the posts that wait at Facebook and Instagram (posts-held.mjs). Whoever looks next after a Stop does it, from whichever end it came, one at a
  // time; what didn't work is tried again after half a minute. A Stop never waits for it: he is stopped first.
  async function settle(userId, now) {
    if (!out) return null; const row = now.posts, mark = now.held ? `held#${now.held.at}` : `stop#${now.on?.rev || 0}`, told = ({ held = 0, left = 0, done = true }) => ({ held, left, working: !done });
    if (!isStopped(now)) { if (!row?.held) return null; const held = await out.waiting(userId).catch(() => row.held); if (!held) await store.swap(userId, MACHINE_KEYS.posts, { held: 0, done: true }, row.rev); return held ? told({ held }) : null; }
    if (row?.mark === mark && (row.done || clock() - row.tried < RETRY_MS)) return told(row);
    const next = { mark, tried: clock(), held: row?.held || 0, left: row?.left || 0, done: false }; if (!await store.swap(userId, MACHINE_KEYS.posts, next, row?.rev || 0)) return told(next);
    const got = await out.hold(userId).catch(error => { log("posts not held", { reason: error?.name || "Error" }); return null; }), after = got ? { ...next, held: got.held, left: got.left, done: !got.failed } : next; await store.swap(userId, MACHINE_KEYS.posts, after, (row?.rev || 0) + 1); return told(after);
  }
  // "This isn't the band": everything for that act stops at once and stays stopped until a person lifts it. His own switch stays as it was, so lifted he goes
  // on where he was, unless the band pressed Stop meanwhile. Who said it is never kept with the act.
  async function holdRow(userId) {
    if (!await store.add(userId, MACHINE_KEYS.held, { at: iso() })) return false; await store.put(ACTS, userId, {});
    await did(userId, "held"); return true;
  }
  const hold = async userId => (await load(userId)).held ? false : holdRow(userId);
  async function lift(userId) { await load(userId); if (!await store.take(userId, MACHINE_KEYS.held)) return false; await did(userId, "lifted"); return true; }

  const flow = flowParts && createSigmundSetup({ store, key: MACHINE_KEYS.setup, did, clock, log, ...flowParts });
  const bandOf = ({ laptop, setup }) => setup?.facts?.band || (setup?.step > 2 ? setup.name : "") || laptop?.band || "";
  const setupOf = async (userId, now) => flow && now.laptop && !now.held ? flow.shown(userId, now.setup, now.laptop.band) : null;
  // Setting him up goes on only while he's on: Stop keeps every answer and nothing moves until somebody starts him again.
  async function setUp(userId, body) {
    const now = await load(userId); if (!flow || !now.laptop) return "NONE"; if (now.held) return "HELD"; if (await lockdownLevel() >= 3) return "LOCKDOWN"; if (!now.on?.on) return "STOPPED";
    return flow.act(userId, body, now.laptop.band);
  }
  // Once an hour, laptop on or off: an answer to the note is heeded, and a note that couldn't go out is tried again. A laptop that is on and hasn't called for ten minutes is told once.
  async function look() { await tells?.sweep(); for (const { key } of await store.list(ACTS, "")) try { const now = await load(key); await files?.sweep(key); if (isStopped(now)) await settle(key, now); if (!now.laptop || now.held || !now.on?.on) continue; if (now.seen && clock() - Date.parse(now.seen.at) > QUIET_MS) await quiet(key, now.seen.at); if (flow && await lockdownLevel() < 2) await flow.again(key); } catch (error) { log("Sigmund's hourly look failed", { reason: error?.name || "Error" }); } }

  async function view(userId) {
    const [now, done] = await Promise.all([load(userId), list(userId)]), level = await lockdownLevel(), { laptop, seen, on, held, code } = now;
    if (code && !(code.until > clock())) { await store.take(userId, MACHINE_KEYS.code); await store.take(CODES, code.print); }
    return { state: machineState(now, clock()), band: bandOf(now), laptop: laptop?.name || "", at: held?.at || on?.at || "", by: held ? "himself" : on?.by || "", on: Boolean(on?.on) && !held, rev: on?.rev || 0, seenAt: seen?.at || "", closed: level >= 2, list: done, setup: await setupOf(userId, now), posts: await settle(userId, now), ...(files && laptop && !held ? { takes: takes(seen), files: await files.shown(userId) } : {}) };
  }
  async function newCode(userId) {
    const now = await load(userId); if (now.code) await store.take(CODES, now.code.print);
    const code = Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join(""), print = sha(`code:${code}`), until = clock() + CODE_MS;
    if (!await store.add(CODES, print, { owner: userId, until })) throw new Error("code taken"); await store.put(userId, MACHINE_KEYS.code, { print, until }); return { code, until: new Date(until).toISOString() };
  }
  // Used up as it is read, so one code pairs one laptop.
  async function pair(body) {
    const code = cleanCode(body.code), found = CODE.test(code) ? await store.take(CODES, sha(`code:${code}`)) : null;
    if (!found || !(found.until > clock()) || !isOpen(found.owner)) return null;
    const userId = found.owner; let now = await load(userId); await store.take(userId, MACHINE_KEYS.code);
    // The app was taken off and put back (owner, 28 Dec 2026: "No code"), or it is another laptop: the silent one that was stopped makes room as the new one links, never before. One that answers, or is on, stays.
    if (now.laptop) { if (now.held || now.on?.on || machineState(now, clock()) !== "offline") return null; await remove(userId); now = await load(userId); }
    const token = makeToken(userId), band = String(await bandName(userId).catch(() => "") || "").slice(0, 80);
    if (!await store.add(userId, MACHINE_KEYS.laptop, { name: cleanName(body.name), print: sha(token), band, at: iso() })) return null;
    await store.put(ACTS, userId, {}); await did(userId, "paired");
    if (!now.held) for (let n = 0; n < 3; n += 1) { const { on } = await load(userId); if (on?.on || await store.swap(userId, MACHINE_KEYS.on, { on: true, by: "paired", at: iso() }, on?.rev || 0)) break; }
    return { token, band };
  }
  async function remove(userId) { if (!await store.take(userId, MACHINE_KEYS.laptop)) return; await stop(userId, "phone"); await files?.shut(userId); await opens?.shut(userId); await press?.shut(userId); await film?.shut(userId); await store.take(userId, MACHINE_KEYS.seen); await did(userId, "removed"); }

  async function laptopOf(event) {
    const token = String(event.headers?.authorization || event.headers?.Authorization || "").replace(/^Bearer /, ""), userId = ownerOf(token); if (!userId || !isOpen(userId)) return null;
    const before = await load(userId); return before.laptop && same(before.laptop.print, sha(token)) ? { userId, before } : null;
  }
  async function beat(event, body) {
    const known = await laptopOf(event); if (!known) return [401, { code: "REMOVED" }]; const { userId, before } = known;
    let problem = ""; if (body.stop === true) await stop(userId, "laptop"); else if (body.start !== undefined) problem = await start(userId, "laptop", body.start);
    const now = body.stop === true || body.start !== undefined ? await load(userId) : before, boot = cleanBoot(body.boot);
    await store.put(userId, MACHINE_KEYS.seen, { at: iso(), version: cleanVersion(body.version), boot, heard: now.on?.rev || 0 }); if (files && Array.isArray(body.got) && body.got.length) for (let n = await files.got(userId, body.got); n > 0; n -= 1) await did(userId, "file");
    if (files) { if (Array.isArray(body.folder)) await files.folder(userId, body.folder); if (Array.isArray(body.sent) && body.sent.length) await files.came(userId, body.sent); if (Array.isArray(body.lost) && body.lost.length) await files.lost(userId, body.lost); }
    if (opens && typeof body.opened === "string" && await opens.came(userId, body.opened)) await did(userId, "page");
    if (press && typeof body.pressed === "string" && await press.came(userId, body.pressed)) await did(userId, "press");
    if (film && body.filmed && typeof body.filmed === "object" && await film.came(userId, body.filmed, async name => { const one = files && (await files.inside(userId))?.find(file => file.name === name); return one && one.size <= POST_MOST ? files.fetch(userId, name) : null; })) await did(userId, "film");
    if (before.seen?.boot && boot && before.seen.boot !== boot) await did(userId, body.how === "hand" ? "opened" : "back"); // versions before 0.2.1 don't say
    return [200, await told(userId, now, problem, cleanVersion(body.version))];
  }
  async function told(userId, now, problem, version = "") {
    const level = await lockdownLevel(), held = Boolean(now.held), on = Boolean(now.on?.on) && !held;
    // work: the only word that lets anything leave the laptop, good for one minute. Never before the band has set him up.
    const work = on && level < 2 && Boolean(now.setup?.doneAt), coming = work && files && takes(now.seen) ? await files.waiting(userId).catch(() => []) : [], send = work && files ? await files.wanted(userId).catch(() => []) : [], page = work && opens ? await opens.waiting(userId, version).catch(() => null) : null, paper = work && press ? await press.waiting(userId, version).catch(() => null) : null, reel = work && film ? await film.waiting(userId, version).catch(() => null) : null;
    return { band: bandOf(now), on, held, closed: level >= 2, work, ...(coming.length ? { files: coming } : {}), ...(send.length ? { send } : {}), ...(page ? { open: page } : {}), ...(paper ? { press: paper } : {}), ...(reel ? { film: reel } : {}), rev: now.on?.rev || 0, by: held ? "himself" : now.on?.by || "", at: now.held?.at || now.on?.at || "", next: on && flow && !now.setup?.seen ? 3 : BEAT_S, list: await list(userId), setup: await setupOf(userId, now), posts: await settle(userId, now), ...(problem ? { problem } : {}) };
  }
  async function laptopSetup(event, body) { const known = await laptopOf(event); if (!known) return [401, { code: "REMOVED" }]; const problem = await setUp(known.userId, body); return [200, await told(known.userId, await load(known.userId), problem)]; }

  // A job from the window: only on, set up and open. Looking works while he is stopped. What he did goes on the list.
  async function laptopWork(event, body) {
    const known = await laptopOf(event); return known ? job(known.userId, known.before, body) : [401, { code: "REMOVED" }];
  }
  // The same window on the band's phone: signed in there, and only once a laptop is linked.
  const phoneWork = async (userId, body, event) => { const before = await load(userId); return before.laptop ? job(userId, before, body, event) : [409, { code: "NONE" }]; };
  async function job(userId, before, body, event = null) { // event: from the phone, where they are signed in themselves
    const here = Boolean(event);
    if (!bench || !WORK.includes(body.do)) return [400, { code: "BAD" }];
    if (before.held) return [423, { code: "HELD" }]; if (!before.setup?.doneAt) return [409, { code: "SETUP" }];
    if (!LOOKS.includes(body.do)) { if (!before.on?.on) return [409, { code: "STOPPED" }]; if (await lockdownLevel() >= 2) return [503, { code: "LOCKDOWN" }]; }
    const { status, data } = await bench(userId, body, here, event), card = data.cards?.find(one => one.id === body.id); if (status === 200 && DOES[body.do] && !data.stuck && (body.do !== "yes" || card?.state === "up")) await did(userId, DOES[body.do]); return [status, data];
  }

  const bodyOf = event => { try { const body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); return body && typeof body === "object" ? body : {}; } catch { return {}; } };
  const answer = (event, statusCode, data) => ({ statusCode, headers: { ...corsHeaders(event.headers?.origin || event.headers?.Origin), "cache-control": "no-store" }, body: JSON.stringify(statusCode < 400 ? data : { error: "Not possible.", ...data }) });
  const plain = (event, statusCode, data) => ({ statusCode, headers: { ...corsHeaders(event.headers?.origin || event.headers?.Origin), "cache-control": "no-store" }, body: JSON.stringify(data) }); // his work's own words, as they are
  const FAILS = { HELD: 423, LOCKDOWN: 503, CHANGED: 409, NONE: 409, STOPPED: 409, ENOUGH: 429 };
  async function handle(event, method, path) {
    if (path !== "/machine" && !path?.startsWith("/machine/")) return null;
    const reply = (status, data) => answer(event, status, data), body = method === "POST" ? bodyOf(event) : {};
    try {
      // The laptop: no cookie and no browser, only its own code or key.
      if (["/machine/beat", "/machine/pair", "/machine/setup", "/machine/work"].includes(path)) {
        if (method !== "POST") return reply(405, { code: "METHOD" }); if (path === "/machine/beat") return reply(...await beat(event, body));
        if (path === "/machine/setup") return reply(...await laptopSetup(event, body)); if (path === "/machine/work") return plain(event, ...await laptopWork(event, body)); if (await lockdownLevel() >= 3) return reply(503, { code: "LOCKDOWN" }); const made = await pair(body); return made ? reply(200, made) : reply(404, { code: "CODE" });
      }
      if (path !== "/machine" || !["GET", "POST"].includes(method)) return reply(404, { code: "NONE" });
      const userId = await authenticate(event); if (!userId) return reply(401, { code: "SIGN_IN" });
      if (!isOpen(userId)) return reply(403, { code: "NOT_OPEN" }); if (method === "GET") return reply(200, await view(userId));
      if (!allowedOrigin(event.headers?.origin || event.headers?.Origin)) return reply(403, { code: "NOT_OPEN" });
      if (body.action === "work") return plain(event, ...await phoneWork(userId, body.job && typeof body.job === "object" ? body.job : {}, event));
      if (body.action === "file" && files) { const now = await load(userId); if (!now.laptop) return reply(409, { code: "NONE" }); if (now.held) return reply(423, { code: "HELD" }); if (await lockdownLevel() >= 2) return reply(503, { code: "LOCKDOWN" }); if (!takes(now.seen)) return reply(409, { code: "APP" }); return body.do === "open" ? reply(...await files.open(userId, body)) : body.do === "sent" ? reply(...await files.sent(userId, body.id)) : reply(400, { code: "BAD" }); }
      if (body.action === "stop") { await stop(userId, "phone"); return reply(200, await view(userId)); }
      if (body.action === "remove") { await remove(userId); return reply(200, await view(userId)); }
      if (body.action === "start") { const problem = await start(userId, "phone", body.rev), now = await view(userId); return problem ? reply(FAILS[problem], { code: problem, now }) : reply(200, now); }
      if (body.action === "setup") { const problem = await setUp(userId, body), now = await view(userId); return problem ? reply(FAILS[problem] || 400, { code: problem, now }) : reply(200, now); }
      if (out && ["posts-back", "posts-leave"].includes(body.action)) {
        if (body.action === "posts-leave") { await out.leave(userId); return reply(200, await view(userId)); } if (await lockdownLevel() >= 2) return reply(503, { code: "LOCKDOWN" }); if (await stopped(userId)) return reply(409, { code: "STOPPED", now: await view(userId) });
        const told = await out.putBack(event, userId, body.language); return reply(200, { ...await view(userId), told });
      }
      if (body.action === "code") { if (await lockdownLevel() >= 3) return reply(503, { code: "LOCKDOWN" }); const now = await view(userId); if (now.laptop && !(now.state === "offline" && !now.on) || now.state === "held") return reply(409, { code: "CHANGED", now }); return reply(200, { ...now, ...await newCode(userId) }); }
      return reply(400, { code: "BAD" });
    } catch (error) { log("Sigmund's laptop link failed", { path, reason: error?.name || "Error" }); return reply(503, { code: "TRY_AGAIN" }); }
  }

  async function desk(event, method, path) {
    if (path !== "/ops/sigmund") return null; const body = method === "POST" ? bodyOf(event) : {}, action = String(body.action || "");
    if (!(method === "GET" && event.queryStringParameters?.view === "machines") && !(method === "POST" && ACT_ACTIONS.includes(action))) return null;
    const reply = (status, data) => answer(event, status, data), by = await authenticate(event); if (!by) return reply(401, {});
    if (!allowedOrigin(event.headers?.origin || event.headers?.Origin) || !await isOwner(by)) return reply(403, {});
    try {
      if (method === "POST") {
        const act = String(body.act || ""), known = (await store.list(ACTS, "")).some(row => row.key === act); if (!known) return reply(404, {});
        const changed = action === "act-hold" ? await hold(act) : await lift(act); if (changed) await audit({ action: action.replace("-", "_"), by, act, at: iso() });
      }
      const acts = []; for (const { key } of await store.list(ACTS, "")) { const now = await load(key); if (!now.laptop && !now.held && !now.on) { await store.take(ACTS, key); continue; } acts.push({ act: key, band: bandOf(now), laptop: now.laptop?.name || "", state: machineState(now, clock()), at: now.held?.at || now.on?.at || "", seenAt: now.seen?.at || "" }); }
      return reply(200, { acts });
    } catch (error) { log("Sigmund's acts desk failed", { reason: error?.name || "Error" }); return reply(503, { code: "TRY_AGAIN" }); }
  }
  // What he may say in the chat about his own laptop: read now, never guessed, and only the signed-in member's. For everyone else it isn't open.
  async function forSigmund(userId) {
    const url = "https://danzstak.com/sigmund-server.html", item = facts => ({ kind: "danzstak", title: "Sigmund Server", url: userId && isOpen(userId) ? url : "", facts: facts.join(" ") });
    if (!userId || !isOpen(userId)) return item(["Sigmund Server isn't open yet. There is no price and no date to give. Don't describe what it will do."]);
    const now = await load(userId), state = machineState(now, clock()), closed = await lockdownLevel() >= 2, { setup } = now, done = Boolean(setup?.doneAt);
    const say = { none: "No laptop is linked. Next: tap Get a code on the Sigmund Server page on the phone, and type it into the Sigmund app on the laptop.", held: "Someone said this isn't the band, so all work is stopped. A person at DanzStak has to look before it starts again. Never say who said it.", offline: `The laptop is linked but doesn't answer right now${now.on?.on ? "" : ", and he is stopped"}. Next: check that it is plugged in, open and on the wifi. If it restarted, somebody has to sign in to Windows first.`, checking: "The laptop is linked and he is on, but it went quiet a moment ago. It may be restarting. Look again in a minute.", stopping: "Stop was pressed on the phone. The laptop hasn't answered yet.", stopped: "The laptop is linked and he is stopped. Next: press Start him again, on the phone or the laptop.", on: "The laptop is linked and he is on." }[state];
    const lines = ["This is this member's own Sigmund Server, read just now.", say], posts = out && await settle(userId, now).catch(() => null);
    if (posts && isStopped(now)) lines.push(posts.working ? "He is still taking their planned posts off Facebook, so don't say yet that nothing goes out." : `Nothing of his goes out: no planned post, no reminder. ${posts.held ? `${posts.held} planned posts are off and kept with their words.` : ""}${posts.left ? ` ${posts.left} planned posts on their Facebook Page aren't ones he can take off, so those still go up unless they delete them on Facebook.` : ""}`); else if (posts?.held) lines.push(`${posts.held} planned posts are still off from when he was stopped. He asks on the phone page whether to put them back.`); if (closed && state !== "held") lines.push("DanzStak is closed for a while, so nothing goes out.");
    if (!["none", "held"].includes(state)) lines.push(done ? `Setup is done. How he works: ${setup.mode === "run" ? "Run it for me" : "Ask me first"}. His first job there is the week of posts: open him on the laptop, drop a photo on his window, answer his one question, and say yes to the post. Nothing goes out without that yes. Asked in the chat on the phone, he also opens one of these in the laptop's browser: ${Object.values(PAGES).map(page => page.name).join(", ")}. He only opens it: he fills in, signs and pays nothing there. No other job runs there yet: he writes to no club.` : `He has no jobs there yet. Setup comes first: ${Math.max(0, (setup?.step || 1) - 1)} of 9 done. The question is on the laptop and on the phone.`);
    lines.push("Stop is on the phone page and on the laptop."); return item(lines);
  }
  return { handle, desk, act, stopped, hold, lift, look, forSigmund };
}
