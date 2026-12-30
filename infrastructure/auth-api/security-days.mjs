// Admin → Watch → Security by day (docs/tasks/102-security-by-day.md): every saved morning check, one day at a time.
// The reports are written once by the morning check (sigmund-security-aws.mjs) and never changed here: a day keeps its
// colour for good. A day with no report says so. The owner may add a note of their own to a red or yellow line; the note
// is kept apart from the report, with the day it was written.
//
//   GET  /ops/sigmund?view=security-days&from=YYYY-MM-DD&to=YYYY-MM-DD   owners only; 62 days at most, the last 30 without dates
//   POST /ops/sigmund { action: "security-note", date, check, note, requestId }   owners only; an empty note takes it off
import { reportIsClean } from "./sigmund-security.mjs";
import { securitySummary } from "./sigmund-tasks.mjs";

export const DAYS_SHOWN = 30, DAYS_MAX = 62, STREAK_MAX = 400, NOTE_MAX = 300, NOTES_PREFIX = "ops#security-notes#";
const DAY_MS = 86400000, DATE = /^\d{4}-\d{2}-\d{2}$/, KEY = /^reports\/(\d{4}-\d{2}-\d{2})\.json$/, CHECK = /^[a-z][a-z-]{1,30}$/, REQUEST_ID = /^[A-Za-z0-9_-]{8,80}$/, RANK = { green: 0, amber: 1, red: 2 };
const realDay = value => DATE.test(String(value || "")) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
export const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const sfDay = ms => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
const cleanNote = value => String(value ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();

// One saved report as Admin shows it, through the same cleaner as the morning's lines. Not a report: null.
export function dayOf(text, date) {
  let saved = null;
  try { saved = JSON.parse(String(text || "")); } catch { return null; }
  const day = saved?.date === date && saved.security ? securitySummary(JSON.stringify({ ...saved.security, date, at: saved.at })) : null;
  return day && day.lines.length ? { date, at: day.at, red: day.red, amber: day.amber, green: day.green, lines: day.lines.map(({ check, state, note, count, names }) => ({ check, state, note, count, names })) } : null;
}
export const allGreen = day => Boolean(day?.lines) && day.red === 0 && day.amber === 0 && day.green > 0 && day.lines.every(line => line.state === "green");
// What got worse and what got better since the report before. A check only one of the two has is left out.
export function changesOf(day, before) {
  const then = new Map((before?.lines || []).map(line => [line.check, RANK[line.state]])), out = { worse: [], better: [] };
  for (const line of day?.lines || []) { const was = then.get(line.check); if (was !== undefined && was !== RANK[line.state]) out[RANK[line.state] > was ? "worse" : "better"].push(line.check); }
  return out;
}
export function notesOf(text) {
  let kept = null;
  try { kept = JSON.parse(String(text || "")); } catch {}
  const out = {};
  for (const [id, note] of Object.entries(kept && typeof kept === "object" && !Array.isArray(kept) ? kept : {})) {
    const [date, check] = id.split("|");
    if (realDay(date) && CHECK.test(String(check || "")) && note?.text && !Number.isNaN(Date.parse(note.at))) (out[date] ||= {})[check] = { text: cleanNote(note.text).slice(0, NOTE_MAX), at: note.at };
  }
  return out;
}

export function createSecurityDays({ db, commands, tableName, logTable, authenticate, isOwner, corsHeaders, allowedOrigins, listReports, getReport, clock = Date.now, log = () => {} }) {
  const { GetItemCommand, TransactWriteItemsCommand } = commands, S = value => ({ S: value });
  const notesText = async month => (await db.send(new GetItemCommand({ TableName: tableName, Key: { sessionId: S(NOTES_PREFIX + month) }, ConsistentRead: true }))).Item?.notes?.S;

  async function view({ from, to }) {
    const today = sfDay(clock()), dates = new Set((await listReports()).map(key => KEY.exec(key)?.[1]).filter(realDay)), first = [...dates].sort()[0] || "";
    const read = new Map(), day = async date => { if (!read.has(date)) read.set(date, dates.has(date) ? dayOf(await getReport(`reports/${date}.json`), date) : null); return read.get(date); };
    const end = to > today ? today : to, start = from < first ? first : from, days = [];
    if (first && start <= end) {
      const wanted = []; for (let date = addDays(start, -1); date <= end; date = addDays(date, 1)) wanted.push(date);
      await Promise.all(wanted.map(day));
      // The report before each day is the last one there is, so a missing morning doesn't hide a change.
      let before = await day([...dates].filter(date => date < start).sort().at(-1) || "");
      for (const date of wanted.slice(1)) {
        const saved = await day(date);
        if (saved) { days.push({ ...saved, changes: changesOf(saved, before) }); before = saved; }
        else days.push(dates.has(date) ? { date, unread: true } : date === today ? { date, waiting: true } : { date, missing: true });
      }
    }
    // Green mornings in a row, back from the newest. A missing or unreadable day ends the row; this morning's own check may still be to come.
    let streak = 0, at = dates.has(today) ? today : addDays(today, -1);
    for (let over = !first; !over && streak < STREAK_MAX;) {
      const batch = Array.from({ length: 10 }, (_, index) => addDays(at, -index)); await Promise.all(batch.map(day));
      for (const date of batch) { if (!allGreen(await day(date)) || streak >= STREAK_MAX) { over = true; break; } streak += 1; }
      at = addDays(at, -10);
    }
    const months = [...new Set(days.map(({ date }) => date.slice(0, 7)))], notes = Object.assign({}, ...(await Promise.all(months.map(notesText))).map(notesOf));
    return { from: start, to: end, first, today, days: days.reverse().map(item => (item.lines ? { ...item, lines: item.lines.map(line => { const note = line.state !== "green" && notes[item.date]?.[line.check]; return note ? { ...line, own: note } : line; }) } : item)), streak };
  }

  async function write({ date, check, note, requestId }, by) {
    const text = cleanNote(note);
    if (!realDay(date) || !CHECK.test(String(check || "")) || !REQUEST_ID.test(String(requestId || "")) || typeof note !== "string") return [400, { error: "Bad request." }];
    if (text.length > NOTE_MAX) return [400, { error: "Keep the note under 300 characters." }];
    // The note goes into a file for outsiders: nothing shaped like a key, an email address or an IP address.
    if (!reportIsClean({ text })) return [400, { error: "Leave out email addresses, keys and IP addresses." }];
    const saved = (await listReports()).includes(`reports/${date}.json`) ? dayOf(await getReport(`reports/${date}.json`), date) : null;
    if (!saved?.lines.some(line => line.check === check && line.state !== "green")) return [404, { error: "Bad request." }];
    const month = date.slice(0, 7), before = await notesText(month), at = new Date(clock()).toISOString();
    let kept = {}; try { kept = JSON.parse(before || "{}"); } catch { throw new Error("NotesUnread"); }
    if (text) kept[`${date}|${check}`] = { text, at }; else delete kept[`${date}|${check}`];
    try {
      await db.send(new TransactWriteItemsCommand({ TransactItems: [
        { Update: { TableName: tableName, Key: { sessionId: S(NOTES_PREFIX + month) }, UpdateExpression: "SET notes = :n", ConditionExpression: before ? "notes = :b" : "attribute_not_exists(notes)", ExpressionAttributeValues: { ":n": S(JSON.stringify(kept)), ...(before ? { ":b": S(before) } : {}) } } },
        { Put: { TableName: logTable, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: S("ops-log"), tourId: S(`sigmund#${requestId}`), action: S("sigmund_security_note"), accountId: S(""), reason: S(""), note: S(`${date} ${check}`), product: S(""), by: S(by), createdAt: S(at) } } }
      ] }));
    } catch (error) {
      if ((error?.CancellationReasons || []).some(reason => reason?.Code === "ConditionalCheckFailed")) return [409, { error: "Already done." }];
      throw error;
    }
    return [200, { date, check, own: text ? { text, at } : null }];
  }

  // Answers only its own part of /ops/sigmund; null hands the request on.
  async function handle(event, method, path) {
    if (path !== "/ops/sigmund") return null;
    let body = null; const query = event.queryStringParameters || {};
    if (method === "POST") { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } }
    if (!(method === "GET" && query.view === "security-days") && !(method === "POST" && body?.action === "security-note")) return null;
    const origin = event.headers?.origin, reply = (statusCode, data) => ({ statusCode, headers: { ...corsHeaders(origin), "cache-control": "no-store" }, body: JSON.stringify(data) });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(origin) || !await isOwner(session.userId)) return reply(403, { error: "Not found" });
    try {
      if (method === "POST") return reply(...await write(body, session.userId));
      const to = query.to || sfDay(clock()), from = query.from || (realDay(to) ? addDays(to, 1 - DAYS_SHOWN) : "");
      if (!realDay(from) || !realDay(to) || from > to || addDays(from, DAYS_MAX) <= to) return reply(400, { error: "Pick up to 62 days." });
      return reply(200, await view({ from, to }));
    } catch (error) {
      log("Security days failed", error?.name || "Error");
      return reply(503, { error: "That didn't work. Try again." });
    }
  }
  return { handle, view };
}
