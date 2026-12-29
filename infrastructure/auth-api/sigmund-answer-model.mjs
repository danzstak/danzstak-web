// The model that writes Sigmund's answers (owner 27 Dec 2026, after a blind test of four: "sonnet 5.6"): Sonnet 5.6 at medium effort passed 44 of 49,
// the one before it 33, for about half a cent more. Only his answers in the chat and the connector: sorting, checks, posts, EPKs and profiles stay as
// they were. Thinking counts against the length limit, so it gets more room. If it fails or is slow, the model before it answers, so nobody waits in vain.
export const ANSWER_MODEL = Object.freeze({ writeModel: "claude-sonnet-5-6", writeEffort: "medium", timeoutMs: 15000 });
// The model that writes a post and the story of a video, only while his course on imagination is on (SIGMUND#IMAGINES). Blind test of four, 29 Dec 2026, judged by his teacher before
// the key was opened: this one 15 of 17, the same at medium effort 14 and twice as slow, Sonnet 5.5 with the course 8, today's 4. About 3 cents a post, today's 1.
export const POST_MODEL = Object.freeze({ writeModel: "claude-opus-5-6", writeEffort: "low", timeoutMs: 15000 });
export const THINKING_ROOM = 3000;
export function answerBrain({ before, next, log = () => {} }) {
  if (!next) return before;
  return { ...before, complete: async request => {
    if (request.purpose !== "write") return before.complete(request);
    try { return await next.complete({ ...request, maxTokens: request.maxTokens + THINKING_ROOM }); }
    catch (error) { log("sigmund answered with the model before", { reason: error?.name === "AbortError" ? "slow" : String(error?.message || "error").slice(0, 80) }); return before.complete(request); }
  } };
}
