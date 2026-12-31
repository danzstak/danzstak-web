// AI limits (owner 2026-12-07: "make them all 3", "or wait 24 hours", "yes"). Every AI feature allows 3 uses, then the
// member waits: each use opens again 24 hours after it was made (rolling, not at midnight), and the answer says when
// the next one opens. A failed try is never counted: the feature gives its use back. Exceptions (not here): the AI shop
// (20 a day) and Ask Sigmund (30 a day).
// One record per member and feature in the tours table: the times of the uses in the last 24 hours, written with a
// version check so two taps at once can't both take the last use.
export const AI_USES = 3;
export const AI_WINDOW_MS = 24 * 60 * 60 * 1000;
export const AI_LIMIT_FEATURES = Object.freeze(["epk-start", "epk-redesign", "profile-draft", "facebook-read", "best-photo", "epk-import", "hometown", "news-ai", "epk-words"]);

// The member's words for a refusal; the time is relative so it reads right in every time zone.
export function limitMessage(nextAt, now = Date.now()) {
  const minutes = Math.max(1, Math.ceil((Number(nextAt) - now) / 60000));
  const hours = Math.floor(minutes / 60), rest = minutes % 60;
  const wait = hours ? `${hours} h ${rest} min` : `${minutes} min`;
  return `You've used this ${AI_USES} times in 24 hours. The next one opens in ${wait}.`;
}

export function createAiLimit({ db, commands, tableName, clock = Date.now, uses = AI_USES, windowMs = AI_WINDOW_MS }) {
  const { GetItemCommand, UpdateItemCommand } = commands;
  const key = (userId, feature) => ({ userId: { S: userId }, tourId: { S: `AI_LIMIT#${feature}` } });
  const known = feature => { if (!AI_LIMIT_FEATURES.includes(feature)) throw new Error(`Unknown AI limit ${feature}`); };
  async function load(userId, feature, now) {
    const item = (await db.send(new GetItemCommand({ TableName: tableName, Key: key(userId, feature), ConsistentRead: true }))).Item || null;
    let list = [];
    try { list = JSON.parse(item?.uses?.S || "[]"); } catch { list = []; }
    const recent = (Array.isArray(list) ? list : []).map(Number).filter(at => Number.isFinite(at) && at > now - windowMs && at <= now + windowMs).sort((a, b) => a - b);
    return { version: Number(item?.v?.N || 0), exists: Boolean(item), recent };
  }
  async function save(userId, feature, state, list) {
    const last = list.length ? list[list.length - 1] : clock();
    await db.send(new UpdateItemCommand({
      TableName: tableName, Key: key(userId, feature),
      UpdateExpression: "SET uses = :uses, v = :next, expiresAt = :ttl",
      ConditionExpression: state.exists ? "v = :v" : "attribute_not_exists(userId)",
      ExpressionAttributeValues: { ":uses": { S: JSON.stringify(list) }, ":next": { N: String(state.version + 1) }, ":ttl": { N: String(Math.floor((last + windowMs) / 1000) + 86400) }, ...(state.exists ? { ":v": { N: String(state.version) } } : {}) }
    }));
  }
  const nextOpen = list => list.length >= uses ? list[list.length - uses] + windowMs : 0;
  const conflict = error => error?.name === "ConditionalCheckFailedException" || error?.name === "TransactionConflictException";

  // { ok, usedAt, usesLeft, nextAt } — nextAt is when the next use opens (0 while uses are left).
  async function take(userId, feature) {
    known(feature);
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const now = clock(), state = await load(userId, feature, now);
      if (state.recent.length >= uses) return { ok: false, usesLeft: 0, nextAt: nextOpen(state.recent) };
      let usedAt = now;
      while (state.recent.includes(usedAt)) usedAt += 1;
      const list = [...state.recent, usedAt].sort((a, b) => a - b);
      try { await save(userId, feature, state, list); } catch (error) { if (conflict(error)) continue; throw error; }
      return { ok: true, usedAt, usesLeft: uses - list.length, nextAt: nextOpen(list) };
    }
    return { ok: false, usesLeft: 0, nextAt: clock() + 60000 };
  }
  // A failed try gives its use back (only that one use; never throws).
  async function giveBack(userId, feature, usedAt) {
    if (!Number.isFinite(Number(usedAt))) return false;
    try {
      known(feature);
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const state = await load(userId, feature, clock());
        if (!state.recent.includes(Number(usedAt))) return false;
        try { await save(userId, feature, state, state.recent.filter(at => at !== Number(usedAt))); return true; } catch (error) { if (!conflict(error)) return false; }
      }
    } catch { /* the use stays counted; never fails the answer */ }
    return false;
  }
  async function status(userId, feature) {
    known(feature);
    const state = await load(userId, feature, clock());
    return { usesLeft: Math.max(0, uses - state.recent.length), nextAt: nextOpen(state.recent) };
  }
  // The 429 body every feature sends when the uses are taken.
  const refusal = nextAt => ({ error: limitMessage(nextAt, clock()), limited: true, usesLeft: 0, nextAt: new Date(nextAt).toISOString() });
  return { take, giveBack, status, refusal };
}
