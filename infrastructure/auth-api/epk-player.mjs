// GET /epk/player?u=<a Bandcamp album or track page>: it used to read that page for the record's number and cover. Bandcamp's policy (10 June
// 2026) says not to scrape its site, so since 25 Dec 2026 nothing is read (owner: "yes paste"): the artist pastes Bandcamp's own player
// code in the EPK builder instead (assets/epk-bandcamp.js), and the number travels in the link. The answer stays for pages kept open.
export function createEpkPlayer({ corsHeaders }) {
  return async function handler(event) {
    if ((event.rawPath || event.path || "") !== "/epk/player") return null;
    const reply = (statusCode, data) => ({ statusCode, headers: { ...corsHeaders(event.headers?.origin || event.headers?.Origin), ...(statusCode === 200 ? { "cache-control": "public, max-age=86400" } : {}) }, body: JSON.stringify(data) });
    if ((event.requestContext?.http?.method || event.httpMethod) !== "GET") return reply(405, { error: "Not allowed." });
    let record = false; try { const url = new URL(String(event.queryStringParameters?.u || "")); record = url.protocol === "https:" && /(^|\.)bandcamp\.com$/i.test(url.hostname) && /^\/(album|track)\//i.test(url.pathname); } catch { /* not a link */ }
    return record ? reply(200, { player: null, picture: null }) : reply(400, { error: "That isn't a Bandcamp album or track." });
  };
}
