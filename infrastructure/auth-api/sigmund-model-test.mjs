// Sigmund's exam on other writing models (owner 26 Dec 2026: "Test newer models"). Members keep today's model: a setup here is used for the
// one exam question of that call and nowhere else, and changing his model for members is a separate step on the owner's yes.
//
// One question per direct call to the function ({ source: "danzstak.modeltest", run, setup, id }); the site can't reach it. The search, the
// helpers and the rules are the ones members get, so only the writing model differs. Nothing is graded here.
//   sigmund-eval/models/<run>/<setup>.json   { run, setup, cents, answers: [{ id, question, pass_if, answer, ms, cents, model, ... }] }
// One lane per setup, one question at a time in it: two calls in the same lane at once could lose an answer.
import { SIGMUND_EVAL, SIGMUND_EVAL_NEXT } from "./sigmund-eval-questions.mjs";
import { evalRecord } from "./sigmund-eval.mjs";

export const MODEL_TEST_PREFIX = "sigmund-eval/models/";
// Each lane has its own stop, 15 dollars for all of them together.
export const MODEL_SETUPS = Object.freeze({
  today: { writeModel: "", writeEffort: "", stopCents: 300 },
  "sonnet-medium": { writeModel: "claude-sonnet-5-6", writeEffort: "medium", stopCents: 300 },
  "opus-low": { writeModel: "claude-opus-5-6", writeEffort: "low", stopCents: 450 },
  "opus-medium": { writeModel: "claude-opus-5-6", writeEffort: "medium", stopCents: 450 }
});
// Put aside before a question starts, so one that never comes back is still paid for in the count.
export const MODEL_TEST_RESERVE = 15;
// Thinking counts against an answer's length limit, so a model that thinks more gets this much more room; his rules keep the answer short.
export const MODEL_THINKING_ROOM = 3000;
export const isModelTestInvoke = event => event?.source === "danzstak.modeltest" && !event?.requestContext && !event?.rawPath;
const round = cents => Math.round(cents * 100) / 100;

export function createModelTest({ answer, brainFor, putObject, getObject, questions, clock = Date.now, log = () => {} }) {
  const byId = new Map((questions || [SIGMUND_EVAL, ...SIGMUND_EVAL_NEXT].flatMap(set => set.questions)).map(question => [String(question.id), question]));
  return async function run(event) {
    const { run: name, setup, id } = event, chosen = Object.hasOwn(MODEL_SETUPS, String(setup)) ? MODEL_SETUPS[setup] : null, question = byId.get(String(id));
    if (!chosen || !question || !/^[a-z0-9-]{1,40}$/.test(String(name))) return { stopped: "unknown" };
    const key = `${MODEL_TEST_PREFIX}${name}/${setup}.json`;
    // Not there yet reads as NoSuchKey, or AccessDenied without the right to list. Any other fault stops: an unread file is never written over.
    let lane = { run: name, setup, cents: 0, answers: [] };
    try { lane = JSON.parse(await getObject(key)); } catch (error) { if (!["NoSuchKey", "AccessDenied"].includes(error?.name)) throw error; }
    if (lane.answers.some(item => String(item.id) === String(id))) return { stopped: "done" };
    if (lane.cents + MODEL_TEST_RESERVE > chosen.stopCents) return { stopped: "cost" };
    const brain = chosen.writeModel ? await brainFor({ writeModel: chosen.writeModel, writeEffort: chosen.writeEffort }) : await brainFor({});
    if (!brain) return { stopped: "no model" };
    const counted = lane.cents, entry = { id: question.id, area: question.area, question: question.question, pass_if: question.pass_if, status: 0, answer: "", result: "unfinished", cents: MODEL_TEST_RESERVE };
    lane.answers.push(entry); lane.cents = round(counted + MODEL_TEST_RESERVE); await putObject(key, JSON.stringify(lane, null, 1));

    const started = clock(), wrote = { model: "", ms: 0, input: 0, output: 0, why: "" }; let spent = 0;
    const watched = { complete: async request => {
      const from = clock();
      try { const result = await brain.complete(request.purpose === "write" && chosen.writeModel ? { ...request, maxTokens: request.maxTokens + MODEL_THINKING_ROOM } : request); if (request.purpose === "write") Object.assign(wrote, { model: result.model, input: result.usage?.input || 0, output: result.usage?.output || 0 }); return result; }
      catch (error) { if (request.purpose === "write") wrote.why = String(error?.message || "error").slice(0, 120); throw error; }
      finally { if (request.purpose === "write") wrote.ms += clock() - from; }
    } };
    let out; try { out = await answer({ question: question.question, language: "en", signedIn: true, charge: async cents => { spent += cents; }, brain: watched }); } catch { out = { status: 502, data: {} }; }
    const said = evalRecord(question, out, new Date(clock()).toISOString()), good = said.status === 200 && Boolean(said.answer);
    // An answer that failed may have been paid for all the same: it keeps what was put aside.
    Object.assign(entry, said, { result: good ? "answered" : "no answer", ms: clock() - started, writeMs: wrote.ms, model: wrote.model, input: wrote.input, output: wrote.output, ...(wrote.why ? { why: wrote.why } : {}), cents: round(good ? spent : Math.max(spent, MODEL_TEST_RESERVE)) });
    lane.cents = round(counted + entry.cents); await putObject(key, JSON.stringify(lane, null, 1));
    log("sigmund model test", { setup, id: question.id, result: entry.result, ms: entry.ms, cents: entry.cents, lane: lane.cents });
    return { setup, id: question.id, result: entry.result, ms: entry.ms, cents: entry.cents, lane: lane.cents };
  };
}
