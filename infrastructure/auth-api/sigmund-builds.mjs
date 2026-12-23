// "Sigmund builds the AI products" (SIGMUND-BUILDS part 2, spec 66): the owner's switch (Admin → Sigmund → Connectors,
// `builds`, on unless he turned it off) and the day's counts (started, finished, stopped, undone; counts only, never who or
// what). The counts come in as POST /sigmund/chat { build: "started" }: the HTTP API is at its route limit, so there is no
// route of their own; they are taken before Ask Sigmund, so they never use one of the member's 30 questions.
// Switch unread: off for that answer, so the member gets today's own screens instead.
import { connectorKey, connectorStates } from "./sigmund-connectors.mjs";
import { epkPlan, listingPlan, newsPlan, profilePlan, shopPlan } from "./sigmund-plan.mjs";

export const BUILDS_CONNECTOR = "builds";
export const BUILD_COUNTS = Object.freeze({ started: "buildsStarted", finished: "buildsFinished", stopped: "buildsStopped", undone: "buildsUndone" });

export function createSigmundBuilds({ db, commands, memoryTable = "DANZSTAK-Sigmund", enabled = true, authenticate, corsHeaders, bump, clock = Date.now, log = () => {} }) {
  const { GetItemCommand } = commands;
  let kept = null; // one minute, so a build's polling doesn't read the switch each time
  async function on() {
    if (!enabled) return false; // Sigmund is off altogether (SIGMUND_ENABLED)
    if (kept && clock() - kept.at < 60000) return kept.on;
    const { pk, sk } = connectorKey(BUILDS_CONNECTOR);
    try {
      const item = (await db.send(new GetItemCommand({ TableName: memoryTable, Key: { pk: { S: pk }, sk: { S: sk } } }))).Item;
      const state = connectorStates({ [BUILDS_CONNECTOR]: item?.on ? { on: item.on.BOOL } : undefined }).find(entry => entry.name === BUILDS_CONNECTOR);
      kept = { at: clock(), on: state?.on === true };
      return kept.on;
    } catch (error) { log("Sigmund builds switch unread", { errorName: error?.name || "Error" }); return false; }
  }
  async function handle(event, method, path) {
    if (method !== "POST" || path !== "/sigmund/chat") return null;
    let body = null;
    try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; }
    if (typeof body?.build !== "string") return null; // a question: Ask Sigmund answers it
    const headers = corsHeaders(event.headers?.origin || event.headers?.Origin);
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (!headers?.["access-control-allow-origin"]) return { statusCode: 403, headers: {}, body: JSON.stringify({ error: "Forbidden origin" }) };
    if (!await authenticate(event)) return reply(401, { error: "Authentication required." });
    if (!Object.hasOwn(BUILD_COUNTS, body.build)) return reply(400, { error: "Unknown event." });
    await bump({ [BUILD_COUNTS[body.build]]: 1 });
    return reply(200, { ok: true });
  }
  // An AI route's own answer, with the switch and, where it holds a finished draft, the plan beside it. Prices, limits,
  // drafts and errors pass through untouched; with the switch off the answer is exactly what the route sent.
  async function decorate(path, response) {
    if (response?.statusCode !== 200 || !await on()) return response;
    try {
      const data = JSON.parse(response.body);
      if (path === "/profile/ai/draft") data.plan = profilePlan(data.draft);
      else if (path === "/shop/ai/setup") data.plan = shopPlan(data.draft);
      else if (path === "/shop/ai/listing") data.plan = listingPlan(data.draft);
      else if (path === "/fans/newsletter/ai") data.plan = newsPlan(data.draft);
      else if (path === "/fans/newsletter" && data.ai) data.ai.sigmundBuilds = true;
      else if (path.startsWith("/epk/ai") && data.job?.draft) data.job.plan = epkPlan(data.job.draft, { redesign: data.job.kind === "redesign" });
      if (["/profile/ai", "/shop/ai", "/epk/ai"].includes(path)) data.sigmundBuilds = true;
      return { ...response, body: JSON.stringify(data) };
    } catch (error) { log("Sigmund plan not added", { errorName: error?.name || "Error" }); return response; }
  }
  return { on, handle, decorate };
}
