// Sigmund's open page, sigmund.html (owner 2026-12-23: "sooner or later they need to be fans of sigmund", "he knows the biz").
// Anyone can ask him or have a press kit roasted before joining: POST /sigmund/chat { guest: true, question } or
// { guest: true, epk: "https://..." }. No account, no memory, no files; nothing asked is kept.
// Limits, all three on the server: GUEST_ADDRESS asks a day from one network address (hashed with the day, never stored plain;
// phones on one carrier share an address, so it is above the 3 the page gives each visitor), GUEST_TOTAL a day for all
// visitors, so strangers can never use up the members' share of his daily spending cap, and that cap itself.
import { createHash } from "node:crypto";
import { epkUrl } from "./sigmund-mcp.mjs";
import { cleanQuestion, sigmundLanguage } from "./sigmund.mjs";

export const GUEST_ADDRESS = 12, GUEST_TOTAL = 240, GUEST_QUESTION_MAX = 400;
const PARTITION = "sigmund-guest";
export const GUEST_WORDS = Object.freeze({
  en: { ask: "Ask him something, or paste the full link to your press kit.", link: "Paste the full link to the press kit, starting with https://.", full: "That's all the free ones for today. Join DanzStak and keep going, or come back tomorrow.", resting: "Sigmund's had a long day. Join DanzStak to keep talking, or come back tomorrow.", unread: "Sigmund couldn't open that page. Is it public? Try your press kit's own link.", failed: "Sigmund lost his train of thought. Try again." },
  it: { ask: "Chiedigli qualcosa o incolla il link completo del tuo press kit.", link: "Incolla il link completo del press kit, che inizia con https://.", full: "Per oggi quelle gratis sono finite. Iscriviti a DanzStak e continua, o torna domani.", resting: "Sigmund ha avuto una giornata lunga. Iscriviti a DanzStak per continuare, o torna domani.", unread: "Sigmund non è riuscito ad aprire la pagina. È pubblica? Prova con il link del tuo press kit.", failed: "Sigmund ha perso il filo. Riprova." },
  fr: { ask: "Pose-lui une question ou colle le lien complet de ton press kit.", link: "Colle le lien complet du press kit, qui commence par https://.", full: "C'est tout pour les gratuites aujourd'hui. Rejoins DanzStak et continue, ou reviens demain.", resting: "Sigmund a eu une longue journée. Rejoins DanzStak pour continuer, ou reviens demain.", unread: "Sigmund n'a pas pu ouvrir cette page. Elle est publique ? Essaie avec le lien de ton press kit.", failed: "Sigmund a perdu le fil. Réessaie." },
  es: { ask: "Pregúntale algo o pega el enlace completo de tu press kit.", link: "Pega el enlace completo del press kit, que empieza por https://.", full: "Se acabaron las gratis por hoy. Únete a DanzStak y sigue, o vuelve mañana.", resting: "Sigmund ha tenido un día largo. Únete a DanzStak para seguir, o vuelve mañana.", unread: "Sigmund no pudo abrir esa página. ¿Es pública? Prueba con el enlace de tu press kit.", failed: "Sigmund ha perdido el hilo. Inténtalo otra vez." }
});

export function createSigmundGuest({ db, commands, tableName, corsHeaders, answer, draft, salt = "", clock = Date.now, log = () => {} }) {
  const { UpdateItemCommand } = commands;
  const day = () => new Date(clock()).toISOString().slice(0, 10);
  const parse = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return {}; } };
  async function take(name, cap) {
    try {
      await db.send(new UpdateItemCommand({ TableName: tableName, Key: { userId: { S: PARTITION }, tourId: { S: name } }, UpdateExpression: "ADD asks :one SET expiresAt = :ttl", ConditionExpression: "attribute_not_exists(asks) OR asks < :cap", ExpressionAttributeValues: { ":one": { N: "1" }, ":cap": { N: String(cap) }, ":ttl": { N: String(Math.floor(clock() / 1000) + 2 * 86400) } } }));
      return true;
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
  }
  // null: not a visitor's ask (a member's question goes on to Ask Sigmund as before).
  async function handle(event, method, path) {
    if (method !== "POST" || path !== "/sigmund/chat") return null;
    const body = parse(event);
    if (body.guest !== true) return null;
    const headers = corsHeaders(event.headers?.origin || event.headers?.Origin);
    if (!headers?.["access-control-allow-origin"]) return { statusCode: 403, headers: {}, body: JSON.stringify({ error: "Forbidden origin" }) };
    const language = sigmundLanguage(body.language), say = GUEST_WORDS[language] || GUEST_WORDS.en;
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    const roast = body.epk !== undefined, url = roast ? epkUrl(body.epk) : "", question = roast ? "" : cleanQuestion(body.question).slice(0, GUEST_QUESTION_MAX);
    if (roast ? !url : !question) return reply(400, { error: roast ? say.link : say.ask });
    const address = event.requestContext?.http?.sourceIp || "unknown";
    const who = createHash("sha256").update(`${salt}|guest|${day()}|${address}`).digest("hex").slice(0, 24);
    if (!await take(`ADDRESS#${day()}#${who}`, GUEST_ADDRESS)) return reply(429, { error: say.full, full: true });
    if (!await take(`TOTAL#${day()}`, GUEST_TOTAL)) return reply(503, { error: say.resting, resting: true });
    const result = roast
      ? await draft({ task: "epk_roast", url, brief: { link: url }, language, timeZone: body.timeZone })
      : await answer({ question, language, timeZone: body.timeZone });
    log("sigmund guest", { kind: roast ? "roast" : "ask", status: result.status });
    if (result.status === 200) return reply(200, roast ? { answer: result.data.text } : { answer: result.data.answer, sources: result.data.sources || [], cards: result.data.cards || [], confidence: result.data.confidence || "" });
    if (result.data?.unreadable) return reply(422, { error: say.unread });
    return reply(result.status === 503 ? 503 : 502, { error: result.data?.resting ? say.resting : say.failed });
  }
  return { handle };
}
