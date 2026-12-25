// Saved gigs (owner 2026-12-25: "one tap on a club, festival or open-call page picks up the name, place, dates, apply-by date, fee
// and link. The artist checks it and saves it to their own list"; docs/tasks/67-sigmund-browser.md, B3). The member's own list on
// The Stage -> Open calls, typed in or brought over by Sigmund's browser extension and always checked by them first. One record of
// its own in their tours partition, so saving venues or shows never touches it and Delete my account takes it. What a page
// didn't say is "" here and "Not stated" on the screen. Nothing is sent to anyone.
//   POST /booking-pipeline { action: "saved_gig", op: "add" | "update" | "delete", gig, id }; GET /booking-pipeline has savedGigs.
export const SAVED_GIGS_KEY = "SAVEDGIGS", MAX_SAVED_GIGS = 200;
const S = value => ({ S: String(value) });
const words = (value, most) => typeof value === "string" ? value.normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, most) : "";
const day = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : "";
const https = value => { try { const url = new URL(words(value, 600)); return url.protocol === "https:" && !url.username && !url.password ? url.href : ""; } catch { return ""; } };
const GIG_ID = /^gig_[a-f0-9]{12}$/;
// The same page is the same gig: www, a closing slash and what follows # make no difference.
const pageOf = url => { try { const at = new URL(url); return `${at.hostname.replace(/^www\./, "")}${at.pathname.replace(/\/+$/, "")}${at.search}`.toLowerCase(); } catch { return ""; } };

export function cleanGig(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Add the gig's name." };
  const name = words(input.name, 160), url = https(input.url);
  if (!name) return { error: "Add the gig's name." };
  if (words(input.url, 600) && !url) return { error: "The link must start with https://." };
  if (words(input.applyBy, 20) && !day(input.applyBy)) return { error: "Check the apply-by date." };
  return { gig: { name, place: words(input.place, 160), when: words(input.when, 160), applyBy: day(input.applyBy), applyByWords: words(input.applyByWords, 200), fee: words(input.fee, 200), url, note: words(input.note, 500) } };
}

export function createSavedGigs({ db, commands, tableName, newId, clock = Date.now }) {
  const { GetItemCommand, PutItemCommand } = commands, Key = userId => ({ userId: S(userId), tourId: S(SAVED_GIGS_KEY) });
  async function load(userId) {
    const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: Key(userId), ConsistentRead: true }))).Item;
    return { gigs: item ? JSON.parse(item.plan.S) : [], revision: item?.revision?.S || "" };
  }
  const list = async userId => (await load(userId)).gigs;
  async function change(userId, data) {
    const op = String(data?.op || ""), today = new Date(clock()).toISOString().slice(0, 10);
    if (!["add", "update", "delete"].includes(op)) return { status: 400, error: "Choose add, update or delete." };
    const { gig, error } = op === "delete" ? {} : cleanGig(data.gig); if (error) return { status: 400, error };
    for (let tries = 0; tries < 4; tries += 1) {
      const { gigs, revision } = await load(userId), id = GIG_ID.test(String(data.id || "")) ? data.id : "";
      const page = op === "add" && pageOf(gig.url), at = gigs.findIndex(entry => op === "add" ? page && pageOf(entry.url) === page : entry.id === id);
      if (op !== "add" && at < 0) return { status: 404, error: "That gig is already gone." };
      if (op === "add" && at < 0 && gigs.length >= MAX_SAVED_GIGS) return { status: 400, error: "Your list is full. Delete an old gig first." };
      // The same page again brings that gig up to date, and the artist's own note stays.
      const saved = gig && { ...gig, note: gig.note || (op === "add" ? gigs[at]?.note || "" : ""), id: gigs[at]?.id || `gig_${newId(12)}`, addedOn: gigs[at]?.addedOn || today, checkedOn: today }, next = gigs.slice();
      if (op === "delete") next.splice(at, 1); else if (at < 0) next.push(saved); else next[at] = saved;
      try {
        await db.send(new PutItemCommand({ TableName: tableName, Item: { ...Key(userId), name: S("Saved gigs"), plan: S(JSON.stringify(next)), revision: S(newId(16)), updatedAt: S(new Date(clock()).toISOString()) }, ...(revision ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(revision) } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
        return { savedGigs: next, ...(saved ? { id: saved.id, known: op === "add" && at >= 0 } : {}) };
      } catch (failure) { if (failure?.name !== "ConditionalCheckFailedException") throw failure; }
    }
    return { status: 409, error: "Your list changed on another device. Reload, then try again." };
  }
  return { list, change };
}
