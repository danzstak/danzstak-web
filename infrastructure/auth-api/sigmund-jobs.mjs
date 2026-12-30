// Several jobs in one message (docs/tasks/101-sigmund-does-the-office-work.md, piece 1; owner, 30 Dec 2026: "I should be able to give many commands and the server does the office work").
// The list is kept first. Then each job runs by itself on the server, through the same door as a message typed alone (sigmund-bench.mjs), so the phone may be in a pocket. Nothing goes
// out from here: a post, a message or a press release waits for their tap, exactly like one they asked for alone. When the last one has ended, one notice, never one for each.
//   SIGMUND#JOB#<when>-<list>#<nn>    one job: its line, where it stands, and what came out
//   SIGMUND#JOBLIST#<when>-<list>     the list has been told: written once
import { hideSecrets } from "./sigmund-safety.mjs";

export const JOB = "SIGMUND#JOB#", TOLD = "SIGMUND#JOBLIST#", JOBS_RUN = "danzstak.sigmund-jobs", LINES_MOST = 10, DAY_MOST = 30, LINE_MOST = 300;
const DAY = 86400000, KEPT = 7 * DAY, LEASE = 45000, LOST = 10 * 60000, OPEN = ["wait", "doing"];
export const isJobsInvoke = event => event?.source === JOBS_RUN && !event?.requestContext && !event?.rawPath;
export const cleanLines = list => (Array.isArray(list) ? list : []).map(one => ({ line: hideSecrets(String(one?.line || "")).replace(/\s+/g, " ").trim().slice(0, LINE_MOST), picture: one?.picture === true })).filter(one => one.line.length > 2).slice(0, LINES_MOST);

// What came out, in one word for the list: ready to look at, or something only they can answer.
export function stateOf({ status, data }) {
  if (status !== 200 || !data) return "stuck"; const { next } = data;
  if (["ask", "connect", "yes", "jobs"].includes(next) || data.lost || data.heavy || data.bring) return "ask";
  if (next === "tell") return data.draft ? "ready" : "ask"; if (next === "film") return data.story || data.making ? "ready" : "ask"; return "ready";
}

// store: sigmund-machine.mjs. work(userId, body): one message done, nothing sent (sigmund-bench.mjs, `aside`). start(event): another run of this function, not waited for.
// again(userId, data, file): a kept post made ready for its Yes once more. may(userId): he is on and nothing is locked. tell(userId, list, ready): the one notice.
export function createSigmundJobs({ store, work, start, renew, may, tell, randomId, clock = Date.now, log = () => {} }) {
  const iso = () => new Date(clock()).toISOString(), listOf = key => key.slice(JOB.length).split("#")[0], startedAt = key => Date.parse(listOf(key).slice(0, 24));
  const rows = async userId => (await store.list(userId, JOB, { newest: true, limit: 100 })).filter(row => Number.isFinite(startedAt(row.key)));
  const find = async (userId, id) => /^[0-9TZ:.-]{24}-[a-f0-9]{8}#\d\d$/.test(id) ? (await store.list(userId, JOB + id, { limit: 1 }))[0] || null : null;
  const save = (userId, row, change) => { const { key, rev, ...data } = row; return store.swap(userId, key, { ...data, ...change }, rev); };
  // One that never came back is said to have failed, not to be still at work.
  const shown = row => ({ id: row.key.slice(JOB.length), n: row.n, line: row.line, state: OPEN.includes(row.state) && clock() - Date.parse(row.at) > LOST ? "stuck" : row.state, ...(row.why ? { why: row.why } : {}) });
  // The newest list, and before it whatever of the last day still wants something from them.
  async function look(userId) {
    const all = await rows(userId); if (!all.length) return []; const newest = listOf(all[0].key);
    return all.filter(row => listOf(row.key) === newest ? clock() - startedAt(row.key) < 3 * DAY : clock() - startedAt(row.key) < DAY && ["wait", "doing", "ready", "ask"].includes(row.state)).sort((a, b) => a.key.localeCompare(b.key)).slice(-20).map((row, i) => ({ ...shown(row), n: i + 1 }));
  }
  async function kick(userId, row) { try { await start({ source: JOBS_RUN, userId, key: row.key }); } catch (error) { log("a job wasn't started", { reason: error?.name || "Error" }); await save(userId, row, { state: "stuck", at: iso() }); } }
  async function add(userId, lines, { zone, language, file = "" }) {
    const had = await rows(userId), today = had.filter(row => clock() - startedAt(row.key) < DAY).length, room = DAY_MOST - today, take = cleanLines(lines).slice(0, Math.max(0, room)); if (!take.length) return { full: true, jobs: await look(userId) };
    for (const row of had) if (clock() - startedAt(row.key) > KEPT) await store.take(userId, row.key); for (const row of await store.list(userId, TOLD, { limit: 100 })) if (clock() - Date.parse(row.at) > KEPT) await store.take(userId, row.key);
    const list = `${iso()}-${randomId().replace(/[^a-f0-9]/g, "").slice(0, 8)}`, made = take.map((one, i) => ({ key: `${JOB}${list}#${String(i + 1).padStart(2, "0")}`, n: i + 1, line: one.line, state: "wait", at: iso(), tries: 0, zone, language, file: one.picture ? String(file || "") : "" }));
    for (const { key, ...data } of made) await store.swap(userId, key, data, 0); // all of them are kept before the first one starts
    await Promise.all(made.map(row => kick(userId, { ...row, rev: 1 }))); return { ...(take.length < cleanLines(lines).length ? { full: true } : {}), jobs: await look(userId) };
  }
  async function finish(userId, key) {
    const list = listOf(key), all = (await store.list(userId, `${JOB}${list}#`, { limit: 20 })); if (!all.length || all.some(row => OPEN.includes(row.state)) || all.every(row => row.state === "off")) return;
    if (!await store.add(userId, TOLD + list, { at: iso() })) return; await tell(userId, list, all.filter(row => ["ready", "ask"].includes(row.state)).length).catch(error => log("a finished list wasn't told", { reason: error?.name || "Error" }));
  }
  // One run, one job. Whoever takes it does it; started a second time while the first is at it, nothing happens. Skipped meanwhile: what came out is dropped.
  async function run({ userId, key }) {
    if (typeof userId !== "string" || !String(key).startsWith(JOB)) return { ran: false }; const row = await find(userId, key.slice(JOB.length)); if (!row || !OPEN.includes(row.state) || row.state === "doing" && clock() - Date.parse(row.at) < LEASE) return { ran: false };
    const settle = async (now, change) => { await save(userId, now, { ...change, at: iso() }); await finish(userId, key); return { ran: true }; };
    if (!await may(userId)) return settle(row, { state: "off" }); if (row.tries >= 2) return settle(row, { state: "stuck" });
    const mine = { ...row, state: "doing", at: iso(), tries: row.tries + 1 }; if (!await save(userId, row, { state: mine.state, at: mine.at, tries: mine.tries })) return { ran: false }; mine.rev = row.rev + 1;
    let out; try { out = await work(userId, { do: "turn", said: row.line, zone: row.zone, language: row.language, talk: [], ...(row.file ? { file: row.file } : {}) }); } catch (error) { log("a job failed", { reason: error?.name || "Error" }); out = { status: 500, data: null }; }
    const state = stateOf(out); return settle(mine, state === "stuck" ? { state, why: String(out.data?.error || "").slice(0, 200) } : { state, result: out.data });
  }
  // They look at one: what he made, with a fresh Yes under it.
  async function show(userId, id) { const row = await find(userId, id); if (!row?.result || !["ready", "ask", "done"].includes(row.state)) return { status: 404, data: { code: "GONE" } }; return { status: 200, data: { line: row.line, result: await renew(userId, row.result, row.file || "", row.language) } }; }
  async function skip(userId, ids) { for (const id of ids) { for (let turn = 0; turn < 3; turn += 1) { const row = await find(userId, id); if (!row || ["off", "done"].includes(row.state)) break; if (await save(userId, row, { state: "off", at: iso() })) { await finish(userId, row.key); break; } } } return look(userId); }
  const stop = async userId => skip(userId, (await look(userId)).filter(one => OPEN.includes(one.state)).map(one => one.id));
  // What they said Yes to is done; the list says so.
  async function done(userId, id) { const row = await find(userId, id); if (row && ["ready", "ask"].includes(row.state)) await save(userId, row, { state: "done" }); return look(userId); }
  async function again(userId, id) { const row = await find(userId, id); if (row && shown(row).state === "stuck") { const next = { state: "wait", at: iso(), tries: 0, why: "" }; if (await save(userId, row, next)) await kick(userId, { ...row, ...next, rev: row.rev + 1 }); } return look(userId); }
  const lines = async userId => (await look(userId)).map(one => `${one.n}. ${one.line} (${{ wait: "waiting", doing: "at it", ready: "ready for them to look at", ask: "needs an answer from them", stuck: "didn't work", off: "skipped", done: "done" }[one.state]})`);
  return { add, look, run, show, skip, stop, done, again, lines };
}
