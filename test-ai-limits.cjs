"use strict";
// AI limits (owner 2026-12-07: "make them all 3", "or wait 24 hours", "yes"): every AI feature allows 3 uses; each opens
// again 24 hours after it was made (rolling, not at midnight); the answer says when; a failed try gives its use back;
// two taps at once can't both take the last use. One shared limiter (infrastructure/auth-api/ai-limits.mjs).
const assert = require("node:assert/strict");
const fs = require("node:fs");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class UpdateItemCommand extends Command {}

(async () => {
  const L = await import("./infrastructure/auth-api/ai-limits.mjs");
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  let writes = 0, raceOnce = false;
  const db = { async send(command) {
    const input = command.input, k = keyOf(input.Key), item = records.get(k);
    if (command instanceof GetItemCommand) return { Item: item && structuredClone(item) };
    // Another tap lands between this read and write: the version check must catch it.
    if (raceOnce) { raceOnce = false; records.set(k, { ...(item || input.Key), uses: { S: JSON.stringify([...JSON.parse(item?.uses?.S || "[]"), clock - 5]) }, v: { N: String(Number(item?.v?.N || 0) + 1) } }); }
    const now = records.get(k), cond = input.ConditionExpression;
    const ok = cond === "attribute_not_exists(userId)" ? !now : cond === "v = :v" ? now?.v?.N === input.ExpressionAttributeValues[":v"].N : false;
    if (!ok) throw Object.assign(new Error("no"), { name: "ConditionalCheckFailedException" });
    const vals = input.ExpressionAttributeValues;
    records.set(k, { ...input.Key, uses: vals[":uses"], v: vals[":next"], expiresAt: vals[":ttl"] }); writes += 1;
    return {};
  } };
  let clock = Date.UTC(2026, 11, 8, 10);
  const limit = L.createAiLimit({ db, commands: { GetItemCommand, UpdateItemCommand }, tableName: "Tours", clock: () => clock });
  const day = 86400000;

  assert.equal(L.AI_USES, 3); assert.equal(L.AI_WINDOW_MS, day);
  await assert.rejects(limit.take("u1", "made-up"), /Unknown AI limit/, "only the listed features");
  assert.deepEqual(await limit.status("u1", "epk-redesign"), { usesLeft: 3, nextAt: 0 });
  const first = await limit.take("u1", "epk-redesign");
  assert.deepEqual(first, { ok: true, usedAt: clock, usesLeft: 2, nextAt: 0 });
  clock += 3600000; assert.equal((await limit.take("u1", "epk-redesign")).usesLeft, 1);
  clock += 3600000; const third = await limit.take("u1", "epk-redesign");
  assert.equal(third.usesLeft, 0); assert.equal(third.nextAt, first.usedAt + day, "the first one opens again 24 hours after it was made");
  const refused = await limit.take("u1", "epk-redesign");
  assert.equal(refused.ok, false); assert.equal(refused.nextAt, first.usedAt + day);
  assert.deepEqual(limit.refusal(refused.nextAt), { error: "You've used this 3 times in 24 hours. The next one opens in 22 h 0 min.", limited: true, usesLeft: 0, nextAt: "2026-12-09T10:00:00.000Z" });
  assert.equal(L.limitMessage(clock + 30 * 60000, clock), "You've used this 3 times in 24 hours. The next one opens in 30 min.");
  assert.equal(L.limitMessage(clock + 1000, clock), "You've used this 3 times in 24 hours. The next one opens in 1 min.", "never 0 min");
  // Features and members are counted apart.
  assert.equal((await limit.take("u1", "best-photo")).ok, true); assert.equal((await limit.take("u2", "epk-redesign")).ok, true);
  // Rolling, not at midnight: midnight passes and nothing opens; at 10:00 the next day the first one does.
  clock = Date.UTC(2026, 11, 9, 0, 30); assert.equal((await limit.status("u1", "epk-redesign")).usesLeft, 0, "midnight opens nothing");
  clock = first.usedAt + day; assert.equal((await limit.status("u1", "epk-redesign")).usesLeft, 1);
  // A failed try gives exactly its own use back.
  const tried = await limit.take("u1", "epk-redesign");
  assert.equal(tried.usesLeft, 0);
  assert.equal(await limit.giveBack("u1", "epk-redesign", tried.usedAt), true);
  assert.equal((await limit.status("u1", "epk-redesign")).usesLeft, 1);
  assert.equal(await limit.giveBack("u1", "epk-redesign", tried.usedAt), false, "never twice");
  assert.equal(await limit.giveBack("u1", "epk-redesign", undefined), false);
  // Two taps at the same moment get two different times; a write that lost the race tries again and still counts once.
  const a = await limit.take("u3", "hometown"), b = await limit.take("u3", "hometown");
  assert.notEqual(a.usedAt, b.usedAt);
  raceOnce = true;
  const c = await limit.take("u3", "hometown");
  assert.equal(c.ok, false, "the other tap took the last use, so this one waits");
  assert.equal(JSON.parse(records.get("u3|AI_LIMIT#hometown").uses.S).length, 3);
  // The record keeps only times, and goes away by itself a day after its last use.
  const record = records.get("u1|AI_LIMIT#epk-redesign");
  assert.deepEqual(Object.keys(record).sort(), ["expiresAt", "tourId", "userId", "uses", "v"]);
  assert.ok(Number(record.expiresAt.N) * 1000 > clock + day);

  // Every AI feature the owner named uses it; the AI shop and Sigmund keep their own daily caps.
  const src = file => fs.readFileSync(`infrastructure/auth-api/${file}`, "utf8");
  assert.match(src("ai-epk.mjs"), /limits\.take\(userId, "epk-start"\)/); assert.match(src("ai-epk.mjs"), /limits\.take\(userId, "epk-redesign"\)/);
  assert.match(src("ai-profile.mjs"), /limits\.take\(userId, "profile-draft"\)/);
  assert.match(src("epk-import.mjs"), /limit\.take\(userId, "epk-import"\)/); assert.match(src("epk-import.mjs"), /limit\.take\(userId, "facebook-read"\)/);
  assert.match(src("epk-photo.mjs"), /limit\.take\(userId, "best-photo"\)/);
  assert.match(src("hometown-look.mjs"), /limits\.take\(userId, "hometown"\)/);
  for (const file of ["ai-epk.mjs", "ai-profile.mjs", "epk-import.mjs", "epk-photo.mjs", "hometown-look.mjs"]) assert.doesNotMatch(src(file), /Try again tomorrow/, `${file}: no "tomorrow" (it's rolling)`);
  assert.match(src("ai-shop.mjs"), /AI_SHOP_DAILY_CALLS = 20/);
  console.log("AI limits: 3 uses per feature and member, each opening again 24 hours after it was made (not at midnight), the wait said in hours and minutes, failed tries given back once, two taps at once counted once, only times kept, every named AI feature wired, AI shop and Sigmund apart.");
})().catch(error => { console.error(error); process.exitCode = 1; });
