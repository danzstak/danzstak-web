// A first booking is news, only with the artist's yes (LAUNCH-KIT part 4; owner 17 Dec, the launch plan: "make the plan and
// give it to code to empliment"). The first small piece of F15i.
//
// When a booking first reaches Confirmed, the artist's page asks "Tell DanzStak you're booked?" (Yes / Not now). Yes asks
// POST /booked-news; the server reads the saved booking itself and refuses unless it is Confirmed and was never answered
// before. Then, in one write:
//   - the answer, kept once:           <artistId> / BOOKED_NEWS#<booking>      (never asked twice, never posted twice)
//   - one Mix post from DanzStak's own account: "<Act> booked <Club>, <City> · <date>. Booked through The Stage." and the
//     act's EPK link (Claude's choice: no picture of the act's own is copied into DanzStak's account; the EPK link's
//     preview card carries the act's photo, and it goes when the act takes their EPK down)
//   - a Signal draft for the owner:   booked-news-draft / <draftId>            (headline, town, story, link; he reviews
//     every word and publishes it himself from The Signal's writer; nothing is published for him)
//   - a bell notice for each owner account, opening that draft.
// Not now keeps the answer and posts nothing. Never before Confirmed, never the fee, the deal or the club's contact.
import { createHash } from "node:crypto";

export const BOOKED_SLOT = bookingId => `BOOKED_NEWS#${bookingId}`;
export const DRAFT_PARTITION = "booked-news-draft";
export const BOOKED_NOTICE_TYPE = "booked-news";
export const ANSWERS = Object.freeze(["yes", "no"]);
const ACCOUNT = /^[a-f0-9-]{36}$/;
const DRAFT_ID = /^[a-f0-9]{24}$/;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// One booking's id: the workspace's own venue id (venueKey, or name|address), hashed so it fits a key.
export const bookingIdOf = venueId => createHash("sha256").update(String(venueId || "")).digest("hex").slice(0, 24);
// "2026-12-31" → "Dec 31, 2026"; anything else → "".
export function dateLabel(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match || Number(match[2]) < 1 || Number(match[2]) > 12) return "";
  return `${MONTHS[Number(match[2]) - 1]} ${Number(match[3])}, ${match[1]}`;
}
// The town from a club's address: the part before the country, without a postcode ("Torstr. 1, 10119 Berlin, Germany"
// → "Berlin"). An address of one part gives "".
export function cityOf(address) {
  const parts = String(address || "").split(",").map(part => part.trim()).filter(Boolean);
  if (parts.length < 2) return "";
  const pick = parts.length >= 3 ? parts[parts.length - 2] : parts[parts.length - 1];
  const town = pick.split(/\s+/).filter(word => !/\d/.test(word) && !/^[A-Z]{2}$/.test(word)).join(" ").trim();
  return town.slice(0, 60);
}
const plain = (value, max) => String(value || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);

// The words: only the act, the club, its town and the date. Nothing from the deal. The post line and the draft's headline
// and story are Claude's wording (owner's OK in the PR).
export function bookedPost({ act, club, city, date, link }) {
  const where = city ? `${club}, ${city}` : club, when = dateLabel(date);
  const line = `${act} booked ${where}${when ? ` · ${when}` : ""}. Booked through The Stage.`;
  return link ? `${line}\n${link}` : line;
}
export function bookedDraft({ act, club, city, date, link, hometown }) {
  const when = dateLabel(date);
  return {
    kind: "tour",
    headline: plain(`${act} booked at ${club}${city ? `, ${city}` : ""}`, 120),
    city: plain(city, 60),
    body: plain(`${act}${hometown ? ` from ${hometown}` : ""} is booked to play ${club}${city ? ` in ${city}` : ""}${when ? ` on ${when}` : ""}. The show was booked through The Stage on DanzStak.`, 3000),
    link: /^https:\/\//.test(String(link || "")) ? link : ""
  };
}

// deps:
//   tableName (tours), postsTable, noticeTable
//   transact(items), getItem(table, key)
//   readBookings(userId) → [{ id, name, address, status, showDate }]   (the saved workspace, the server's own copy)
//   epkOf(userId) → { epkId, act, hometown } | null                      (the member's published EPK)
//   nameOf(userId) → the member's profile name
//   officialAccount() → { id, email } | null                            (DanzStak's own account)
//   owners() → [email]                                                   (the owner group's accounts)
//   isOwner(userId) → boolean
//   authenticate(event), corsHeaders(origin), allowedOrigins, paused(userId), newId(), now(), log
export function createBookedNews({
  tableName, postsTable, noticeTable, transact, getItem, readBookings, epkOf = async () => null, nameOf = async () => "",
  officialAccount = async () => null, owners = async () => [], isOwner = async () => false, authenticate = async () => null,
  corsHeaders = () => ({}), allowedOrigins = new Set(), paused = async () => false, newId, now = () => Date.now(), log = () => {}
}) {
  const iso = () => new Date(now()).toISOString();
  const cancelled = error => error?.name === "ConditionalCheckFailedException" || error?.name === "TransactionCanceledException";

  // answer(userId, venueId, "yes" | "no") → "posted" | "kept" | "already" | "not-confirmed" | "unknown" | "no-name" | "no-account"
  async function answer(userId, venueId, choice) {
    if (!ACCOUNT.test(String(userId || "")) || !ANSWERS.includes(choice)) return "unknown";
    const booking = (await readBookings(userId)).find(item => item && item.id === venueId);
    if (!booking) return "unknown";
    if (booking.status !== "Confirmed") return "not-confirmed";
    const bookingId = bookingIdOf(venueId), at = iso();
    const record = { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)",
      Item: { userId: { S: userId }, tourId: { S: BOOKED_SLOT(bookingId) }, answer: { S: choice }, createdAt: { S: at } } } };
    if (choice === "no") {
      try { await transact([record]); return "kept"; } catch (error) { if (cancelled(error)) return "already"; throw error; }
    }
    const epk = await epkOf(userId).catch(() => null);
    const act = plain(epk?.act || await nameOf(userId).catch(() => ""), 100), club = plain(booking.name, 160);
    if (!act || !club) return "no-name";
    const official = await officialAccount();
    if (!official?.id || !official?.email) return "no-account";
    const link = epk?.epkId ? `https://danzstak.com/e/${encodeURIComponent(epk.epkId)}` : "";
    const city = cityOf(booking.address), date = booking.showDate;
    const postId = newId(), draftId = createHash("sha256").update(`${userId}|${bookingId}`).digest("hex").slice(0, 24);
    const draft = bookedDraft({ act, club, city, date, link, hometown: plain(epk?.hometown, 80) });
    const items = [
      { ...record, Put: { ...record.Put, Item: { ...record.Put.Item, postId: { S: postId }, draftId: { S: draftId } } } },
      { Put: { TableName: postsTable, ConditionExpression: "attribute_not_exists(postId)", Item: {
        postId: { S: postId }, userId: { S: official.id }, userEmail: { S: official.email }, content: { S: bookedPost({ act, club, city, date, link }) },
        createdAt: { S: at }, audience: { S: "public" }, bookedNewsFor: { S: userId } } } },
      { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: {
        userId: { S: DRAFT_PARTITION }, tourId: { S: draftId }, artistId: { S: userId }, postId: { S: postId }, createdAt: { S: at },
        kind: { S: draft.kind }, headline: { S: draft.headline }, city: { S: draft.city }, body: { S: draft.body }, link: { S: draft.link } } } }
    ];
    for (const email of [...new Set((await owners().catch(() => [])).filter(Boolean))].slice(0, 20)) {
      items.push({ Put: { TableName: noticeTable, ConditionExpression: "attribute_not_exists(eventId)", Item: {
        userEmail: { S: email }, eventId: { S: `booked-news#${draftId}` }, type: { S: BOOKED_NOTICE_TYPE }, draftId: { S: draftId },
        preview: { S: draft.headline }, createdAt: { S: at }, read: { BOOL: false } } } });
    }
    try { await transact(items); return "posted"; } catch (error) { if (cancelled(error)) return "already"; throw error; }
  }

  async function draftFor(userId, draftId) {
    if (!DRAFT_ID.test(String(draftId || "")) || !(await isOwner(userId))) return null;
    const item = await getItem(tableName, { userId: { S: DRAFT_PARTITION }, tourId: { S: draftId } });
    if (!item) return null;
    return { kind: item.kind?.S || "tour", headline: item.headline?.S || "", city: item.city?.S || "", body: item.body?.S || "", link: item.link?.S || "" };
  }

  // POST /booked-news { venue, answer }; GET /booked-news/draft?id= (owner only).
  async function handle(event, method, path) {
    if (path !== "/booked-news" && path !== "/booked-news/draft") return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (path === "/booked-news" && method !== "POST") return reply(405, { error: "Method not allowed." });
    if (path === "/booked-news/draft" && method !== "GET") return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    try {
      if (path === "/booked-news/draft") {
        const draft = await draftFor(session.userId, event.queryStringParameters?.id);
        return draft ? reply(200, draft) : reply(404, { error: "Not found" });
      }
      if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
      if (await paused(session.userId)) return reply(403, { error: "Your account is paused.", code: "ACCOUNT_PAUSED" });
      let body = {}; try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { body = {}; }
      const result = await answer(session.userId, String(body.venue || "").slice(0, 600), String(body.answer || ""));
      const status = { posted: 200, kept: 200, already: 200, "not-confirmed": 409, unknown: 404, "no-name": 409, "no-account": 503 }[result] || 400;
      return reply(status, { result });
    } catch (error) { log("Booked news failed", error?.name || "Error"); return reply(503, { error: "Couldn't send. Try again." }); }
  }

  return { answer, draftFor, handle };
}

// What the bell list sends the browser for a booked-news row: the draft to open and its headline.
export function bookedNoticeFields(item) {
  if (item?.type?.S !== BOOKED_NOTICE_TYPE) return {};
  return { draftId: DRAFT_ID.test(item.draftId?.S || "") ? item.draftId.S : "", preview: String(item.preview?.S || "").slice(0, 160) };
}
