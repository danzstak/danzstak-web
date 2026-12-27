// Sigmund's exam on other writing models (owner 26 Dec 2026: "Test newer models"). Members keep today's model: the others are used for the
// exam question of that call and nowhere else, and changing his model for members is a separate step on the owner's yes.
//
// One question per direct call to the function ({ source: "danzstak.modeltest", run, id }); the site can't reach it. He searches, reads and
// gathers once, as he does for a member, and the finished request then goes to every setup at the same moment: same pages, same sources, same
// rules (his teacher's ask), so only the writing model differs. What is kept is each model's own first draft, before the checks that
// follow it for members. Nothing is graded here.
//   sigmund-eval/models/<run>.json   { run, cents, questions: [{ id, question, pass_if, sources, drafts: { <setup>: { answer, ms, cents, ... } } }] }
// One call at a time: two at once could lose an answer.
import { SIGMUND_EVAL, SIGMUND_EVAL_NEXT } from "./sigmund-eval-questions.mjs";

export const MODEL_TEST_PREFIX = "sigmund-eval/models/";
export const MODEL_SETUPS = Object.freeze({
  today: {}, // Sonnet 5.5, low: what members had until 27 Dec 2026
  "sonnet-medium": { writeModel: "claude-sonnet-5-6", writeEffort: "medium" },
  "opus-low": { writeModel: "claude-opus-5-6", writeEffort: "low" },
  "opus-medium": { writeModel: "claude-opus-5-6", writeEffort: "medium" }
});
// The stop for a whole run: 15 dollars. Put aside before a question starts, so one that never comes back is still paid for in the count.
export const MODEL_TEST_CENTS = 1500, MODEL_TEST_RESERVE = 45;
// Thinking counts against an answer's length limit, so a model that thinks more gets this much more room; his rules keep the answer short.
export const MODEL_THINKING_ROOM = 3000;
// The function stops at 30 seconds: what isn't back by then is a draft too slow for a member, and is saved as that.
export const MODEL_TEST_BY_MS = 27000;
export const isModelTestInvoke = event => event?.source === "danzstak.modeltest" && !event?.requestContext && !event?.rawPath;
const round = cents => Math.round(cents * 100) / 100, words = (value, max) => String(value ?? "").trim().slice(0, max);
const DONE = new Error("every setup has answered");

export function createModelTest({ answer, brainFor, costCents, putObject, getObject, questions, clock = Date.now, byMs = MODEL_TEST_BY_MS, log = () => {} }) {
  const byId = new Map((questions || [SIGMUND_EVAL, ...SIGMUND_EVAL_NEXT].flatMap(set => set.questions)).map(question => [String(question.id), question]));
  return async function run(event) {
    const { run: name, id } = event, question = byId.get(String(id)), started = clock();
    if (!question || !/^[a-z0-9-]{1,40}$/.test(String(name))) return { stopped: "unknown" };
    const key = `${MODEL_TEST_PREFIX}${name}.json`;
    // Not there yet reads as NoSuchKey, or AccessDenied without the right to list. Any other fault stops: an unread file is never written over.
    let kept = { run: name, cents: 0, questions: [] };
    try { kept = JSON.parse(await getObject(key)); } catch (error) { if (!["NoSuchKey", "AccessDenied"].includes(error?.name)) throw error; }
    if (kept.questions.some(item => String(item.id) === String(id))) return { stopped: "done" };
    if (kept.cents + MODEL_TEST_RESERVE > MODEL_TEST_CENTS) return { stopped: "cost" };
    const brains = Object.fromEntries(await Promise.all(Object.entries(MODEL_SETUPS).map(async ([setup, chosen]) => [setup, await brainFor(chosen)])));
    if (Object.values(brains).some(brain => !brain)) return { stopped: "no model" };
    const counted = kept.cents, entry = { id: question.id, area: question.area, question: question.question, pass_if: question.pass_if, result: "unfinished", cents: MODEL_TEST_RESERVE, drafts: {} };
    kept.questions.push(entry); kept.cents = round(counted + MODEL_TEST_RESERVE); await putObject(key, JSON.stringify(kept, null, 1));

    let spent = 0, unsure = 0, asked = "";
    const drafts = entry.drafts, draft = async (setup, request) => {
      const from = clock(), one = drafts[setup] = { result: "too slow", answer: "" };
      try {
        const result = await brains[setup].complete(MODEL_SETUPS[setup].writeModel ? { ...request, maxTokens: request.maxTokens + MODEL_THINKING_ROOM } : request), cents = costCents(result);
        spent += cents; Object.assign(one, { result: words(result.json?.answer, 1) ? "answered" : "empty", answer: words(result.json?.answer, 4000), confidence: words(result.json?.confidence, 10), cited: (Array.isArray(result.json?.sources) ? result.json.sources : []).slice(0, 8).map(Number), model: result.model, input: result.usage?.input || 0, output: result.usage?.output || 0, cents: round(cents) });
      } catch (error) { Object.assign(one, { result: "failed", why: words(error?.message || "error", 120) }); }
      one.ms = clock() - from;
    };
    const brain = { complete: async request => {
      if (request.purpose !== "write") { const result = await brains.today.complete(request); spent += costCents(result); return result; }
      asked = String(request.user || ""); let timer; const late = new Promise(resolve => { timer = setTimeout(resolve, Math.max(0, byMs - (clock() - started))); });
      await Promise.race([Promise.all(Object.keys(MODEL_SETUPS).map(setup => draft(setup, request))), late]); clearTimeout(timer);
      throw DONE;
    } };
    await answer({ question: question.question, language: "en", signedIn: true, charge: async () => {}, brain }).catch(() => {});
    const all = structuredClone(drafts), list = Object.values(all); unsure = list.filter(one => one.result === "too slow" || one.result === "failed").length;
    // What he was given, so a grader can check the numbers a draft cites. A draft that failed may have been paid for all the same.
    Object.assign(entry, { at: new Date(clock()).toISOString(), result: list.length ? "asked" : "no draft", given: words(asked, 60000), drafts: all, cents: round(spent + unsure * 10) });
    kept.cents = round(counted + entry.cents); await putObject(key, JSON.stringify(kept, null, 1));
    log("sigmund model test", { id: question.id, result: entry.result, answered: list.filter(one => one.result === "answered").length, ms: clock() - started, cents: entry.cents, run: kept.cents });
    return { id: question.id, result: entry.result, drafts: Object.fromEntries(Object.entries(all).map(([setup, one]) => [setup, one.result])), cents: entry.cents, run: kept.cents };
  };
}
