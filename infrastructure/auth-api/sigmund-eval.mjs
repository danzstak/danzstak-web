// The owner's "Run the test" in Admin → Sigmund (finder.md Part 24; spec 64 section 10). Sigmund answers the 55 questions
// of the listing test (sigmund-eval-questions.mjs) the way a signed-in member would be answered, with no memory, and the
// answers are saved in the private bucket at sigmund-eval/<date>.json. Claude grades them in the managing session:
// 50 of 55 on 7 runs in a row is a pass (owner 20 Dec: "make passing 50 of 55 for 7 tests in a row"). Every save is also
// kept as sigmund-eval/runs/<savedAt>.json, so a second run on the same day doesn't erase the first and the streak can be
// counted. Nothing is graded here, and nothing here is ever public.
//
//   POST /ops/sigmund/eval { action: "question", id, date }  one answer, saved as sigmund-eval/<date>/<id>.json
//   POST /ops/sigmund/eval { action: "save", date }           the day's answers gathered into sigmund-eval/<date>.json
//   GET  /ops/sigmund/eval                                    { ids, set, pass, streak, date }
// The sets queue (owner 20 Dec: "and a new test", then "put like 5 test in there"; owner 21 Dec: a course and test every week): set 5 (questions.json) first, then
// sets 6-15 (next-sets.json, in its order: 15 before 12 and 13; 14 is `used`, read in the model test of 27 Dec, and never served). GET serves the first set with no done mark at sigmund-eval/sets/set-<n>.json; a save with
// every question answered writes that mark, so the next tap of Run the test serves the next set. When all are done, the
// last set is served again.
// One question per call keeps each call inside the API's time limit; the page asks them one after another. Owner only.
// The answers share Ask Sigmund's daily cost cap. Logs carry the id and the outcome, never the answer.
import { SIGMUND_EVAL, SIGMUND_EVAL_NEXT } from "./sigmund-eval-questions.mjs";

export const EVAL_PATH = "/ops/sigmund/eval";
export const EVAL_PREFIX = "sigmund-eval/";
export const EVAL_PASS = 50;
export const EVAL_STREAK = 7;
// Bedrock lets this account send Claude Haiku 4.5 10 requests a minute (seen 19 Dec: the first run went faster and was
// throttled). The page waits this long between questions, so the run stays under it with room for members' questions.
export const EVAL_PACE_MS = 8000;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const pacificDay = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));

export const evalKey = (date, id) => `${EVAL_PREFIX}${date}/${id}.json`;
export const evalFile = date => `${EVAL_PREFIX}${date}.json`;
export const evalSetDoneKey = set => `${EVAL_PREFIX}sets/set-${Number(set) || 0}.json`;
export const evalRunFile = savedAt => `${EVAL_PREFIX}runs/${String(savedAt).replace(/[^0-9TZ]/g, "")}.json`;

// The run's date: the one the page started with (so a run past midnight stays in one file), if it is today or yesterday
// in San Francisco; otherwise today.
export function runDate(value, now) {
  const today = pacificDay(now), yesterday = pacificDay(now - 86400000);
  return DATE.test(String(value || "")) && [today, yesterday].includes(value) ? value : today;
}

// What is kept of one answer: the words, how sure he was, and the sources and cards he cited (public fields only).
export function evalRecord(question, out, at) {
  const data = out?.data || {};
  return {
    id: question.id, area: question.area, question: question.question, pass_if: question.pass_if, at,
    status: Number(out?.status) || 0,
    answer: clean(data.answer || data.error, 4000),
    confidence: clean(data.confidence, 10),
    sources: (Array.isArray(data.sources) ? data.sources : []).slice(0, 6).map(source => ({ kind: clean(source?.kind, 10), title: clean(source?.title, 160), url: clean(source?.url, 600) })),
    cards: (Array.isArray(data.cards) ? data.cards : []).slice(0, 5).map(card => ({ kind: clean(card?.kind, 20), title: clean(card?.title, 120), subtitle: clean(card?.subtitle, 120), url: clean(card?.url, 600), facts: clean(card?.facts, 400) }))
  };
}

export function createSigmundEval({ authenticate, isOwner, corsHeaders, allowedOrigins, answer, putObject, getObject, questions, sets, clock = Date.now, log = () => {} }) {
  const allSets = sets || (questions ? [{ set: 0, about: SIGMUND_EVAL.about, questions }] : [SIGMUND_EVAL, ...SIGMUND_EVAL_NEXT]);
  const byId = new Map(allSets.flatMap(item => item.questions.map(question => [question.id, question])));
  const setOf = value => allSets.find(item => item.set === Number(value));
  async function currentSet() {
    for (const item of allSets.filter(one => !one.used)) {
      let done = null;
      try { done = await getObject(evalSetDoneKey(item.set)); } catch { done = null; }
      if (!done) return item;
    }
    return allSets[allSets.length - 1];
  }
  return async function handle(event, method, path) {
    if (path !== EVAL_PATH) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!["GET", "POST"].includes(method)) return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    if (!await isOwner(session.userId)) return reply(403, { error: "Not found" });
    if (method === "GET") {
      const current = await currentSet();
      return reply(200, { ids: current.questions.map(question => question.id), set: current.set, pass: EVAL_PASS, streak: EVAL_STREAK, date: runDate("", clock()), paceMs: EVAL_PACE_MS });
    }
    let body = null;
    try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { body = null; }
    if (!body || typeof body !== "object") return reply(400, { error: "Bad request." });
    const date = runDate(body.date, clock());
    if (body.action === "question") {
      const question = byId.get(Number(body.id));
      if (!question) return reply(400, { error: "Bad request." });
      let out;
      try { out = await answer({ question: question.question, language: "en", signedIn: true }); }
      catch (error) { out = { status: 502, data: { error: "Sigmund couldn't answer." } }; log("sigmund eval answer failed", { id: question.id, reason: error?.name || "Error" }); }
      const record = evalRecord(question, out, new Date(clock()).toISOString());
      await putObject(evalKey(date, question.id), JSON.stringify(record));
      log("sigmund eval answered", { id: question.id, status: record.status });
      return reply(200, { id: question.id, date, answered: record.status === 200 });
    }
    if (body.action === "save") {
      const current = (body.set !== undefined && setOf(body.set)) || await currentSet();
      const answers = [], missing = [];
      for (const question of current.questions) {
        let text = null;
        try { text = await getObject(evalKey(date, question.id)); } catch { text = null; }
        let record = null;
        try { record = text ? JSON.parse(text) : null; } catch { record = null; }
        if (record?.id === question.id) answers.push(record); else missing.push(question.id);
      }
      const file = { about: current.about, set: current.set, date, pass: EVAL_PASS, streakNeeded: EVAL_STREAK, total: current.questions.length, answered: answers.filter(item => item.status === 200).length, missing, savedAt: new Date(clock()).toISOString(), questions: answers };
      await putObject(evalFile(date), JSON.stringify(file, null, 1));
      await putObject(evalRunFile(file.savedAt), JSON.stringify(file, null, 1));
      // Done only when every question has an answer: then the next run serves the next set.
      const done = !missing.length && file.answered === file.total;
      if (done) await putObject(evalSetDoneKey(current.set), JSON.stringify({ set: current.set, run: evalRunFile(file.savedAt), savedAt: file.savedAt, answered: file.answered }));
      log("sigmund eval saved", { date, set: current.set, answered: file.answered, missing: missing.length, done });
      return reply(200, { saved: evalFile(date), run: evalRunFile(file.savedAt), date, set: current.set, done, answered: file.answered, missing });
    }
    return reply(400, { error: "Bad request." });
  };
}
