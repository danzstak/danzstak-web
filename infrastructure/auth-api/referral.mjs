// REFERRAL (owner 2026-12-17: "bring a 1 friend get 1 credit bring 3 get 5 credits. make a invite code"; queue row
// REFERRAL). He chose: booking email credits; 5 in all (1 at the first friend, 4 more at the third); a friend counts once
// their profile is 75% done (profile-progress.js's 8 parts, checked here on the server).
//
// Records, all in the tours table:
//   refcode / code#<CODE>              the code's owner (accountId). Made only if new, so a code is never shared.
//   <accountId> / REFERRAL#CODE        the member's own code, how many friends counted, credits earned.
//   referral / by#<friendId>           who brought this account (inviterId, code). Written once at sign-up, never changed.
//                                      Also the owner's who-brought-whom list (one query).
//   referral#<inviterId> / friend#<id> the inviter's friends, so the inviter's page re-checks the ones not counted yet.
//
// A friend is counted once (conditional writes on both friend records), in one transaction with the inviter's count, the
// booking email credits (the same gifted balance Give credits adds to), a booking ledger line "referral", the bell notice
// and one admin-log line. Rewards stop at 3 friends: more friends are welcome and counted, with no more credits.
// A paused or removed friend never counts; a paused inviter gets no new friends and no counts while paused.
// The log keeps counts only: never an address or a name.
export const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0, O, 1 or I
export const REF_CODE_LENGTH = 6;
export const REF_CODE = /^[A-HJ-NP-Z2-9]{6}$/;
export const REF_CODE_PARTITION = "refcode";
export const REF_BY_PARTITION = "referral";
export const REF_ME_SLOT = "REFERRAL#CODE";
export const REF_NOTICE_TYPE = "referral";
export const REF_SOURCE = "ref";
export const REF_LINK = code => `https://danzstak.com/?ref=${code}`;
export const REWARD_FRIENDS = 3;
export const REWARDS = Object.freeze({ 1: 1, 3: 4 });
export const REWARD_TOTAL = 5;
export const COUNT_AT = 75;
export const PENDING_CHECKS = 10;
export const PROFILE_PARTS = Object.freeze(["picture", "cover", "name", "handle", "bio", "location", "story", "website"]);
export const codeKey = code => ({ userId: { S: REF_CODE_PARTITION }, tourId: { S: `code#${code}` } });
export const meKey = accountId => ({ userId: { S: accountId }, tourId: { S: REF_ME_SLOT } });
export const byKey = friendId => ({ userId: { S: REF_BY_PARTITION }, tourId: { S: `by#${friendId}` } });
export const friendKey = (inviterId, friendId) => ({ userId: { S: `referral#${inviterId}` }, tourId: { S: `friend#${friendId}` } });
const ACCOUNT = /^[a-f0-9-]{36}$/;

// A typed or linked code: spaces and dashes dropped, upper case; anything else is no code.
export function cleanCode(value) {
  const code = String(value ?? "").trim().toUpperCase().replace(/[\s-]/g, "");
  return REF_CODE.test(code) ? code : "";
}
// 32 letters and digits: each random byte picks one evenly (256 is 8 x 32).
export function makeCode(randomBytes) {
  let code = "";
  for (const byte of randomBytes(REF_CODE_LENGTH)) code += REF_ALPHABET[byte % REF_ALPHABET.length];
  return code;
}
// Credits at the nth friend counted: 1 at the first, 4 more at the third, nothing else.
export const rewardFor = nth => (Number.isInteger(nth) && nth <= REWARD_FRIENDS ? REWARDS[nth] || 0 : 0);
export function progressOf(counted) {
  const friends = Math.max(0, Number(counted) || 0);
  let credits = 0;
  for (let nth = 1; nth <= Math.min(friends, REWARD_FRIENDS); nth++) credits += rewardFor(nth);
  const nextAt = [1, 2, 3].find(nth => nth > friends && rewardFor(nth) > 0) || null;
  return { friends, credits, goal: REWARD_FRIENDS, nextAt, nextCredits: nextAt ? rewardFor(nextAt) : 0, done: friends >= REWARD_FRIENDS };
}
// The same eight parts and the same rule as profile-progress.js, on the values GET /profiles would answer with.
export function profileFilled(profile, key) {
  const value = String(profile?.[key] ?? "").trim();
  if (key === "name") return value.length >= 2 && !/^danzstak member$/i.test(value);
  return Boolean(value);
}
export function profilePercent(profile) {
  const done = PROFILE_PARTS.filter(key => profileFilled(profile, key)).length;
  return Math.round((done / PROFILE_PARTS.length) * 100);
}

// A transaction stopped only by its "only if new / not counted yet" conditions.
const reasonsOf = error => (Array.isArray(error?.CancellationReasons) ? error.CancellationReasons.map(reason => reason?.Code || "None") : []);
const conditionFailed = error => error?.name === "ConditionalCheckFailedException" || (error?.name === "TransactionCanceledException" && reasonsOf(error).some(code => code === "ConditionalCheckFailed"));

export function createReferral({
  tableName, transact, getItem, queryItems = async () => [], randomBytes, giftPlan, creditItems,
  account = async () => null, // id -> { active, email } or null
  readProfile = async () => null, // (id, the account found above) -> the eight profile fields, as GET /profiles answers them
  paused = async () => false,
  noticeTable = "", authenticate = async () => null, corsHeaders = () => ({}), allowedOrigins = new Set(),
  now = () => Date.now(), log = () => {}
}) {
  const iso = () => new Date(now()).toISOString();

  // The member's own code, made on first ask and kept for good.
  async function codeFor(accountId) {
    if (!ACCOUNT.test(String(accountId || ""))) throw new Error("Bad account.");
    const mine = await getItem(meKey(accountId));
    if (mine?.code?.S) return mine.code.S;
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = makeCode(randomBytes), at = iso();
      try {
        await transact([
          { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: { ...codeKey(code), accountId: { S: accountId }, createdAt: { S: at } } } },
          { Update: { TableName: tableName, Key: meKey(accountId), ConditionExpression: "attribute_not_exists(code)",
            UpdateExpression: "SET code = :code, createdAt = :at, counted = if_not_exists(counted, :zero), credits = if_not_exists(credits, :zero)",
            ExpressionAttributeValues: { ":code": { S: code }, ":at": { S: at }, ":zero": { N: "0" } } } }
        ]);
        return code;
      } catch (error) {
        if (!conditionFailed(error)) throw error;
        const [claim, me] = reasonsOf(error);
        if (me === "ConditionalCheckFailed") { const again = await getItem(meKey(accountId)); if (again?.code?.S) return again.code.S; }
        if (claim !== "ConditionalCheckFailed" && me !== "ConditionalCheckFailed") throw error;
      }
    }
    throw new Error("No free invite code.");
  }

  async function inviterOf(code) {
    const clean = cleanCode(code);
    if (!clean) return "";
    const found = await getItem(codeKey(clean));
    return ACCOUNT.test(String(found?.accountId?.S || "")) ? found.accountId.S : "";
  }

  // Once a new account finishes signing up. Never stops a sign-in: any problem means no inviter.
  // "attached", or why not: "none" (no code), "unknown", "self", "existing", "inviter-paused", "inviter-gone", "already".
  async function attach(friendId, code, seat) {
    try {
      const clean = cleanCode(code);
      if (!clean) return "none";
      if (!seat?.ok || seat.existing !== false) return "existing";
      const inviterId = await inviterOf(clean);
      if (!inviterId) return "unknown";
      if (inviterId === friendId) return "self";
      if (await paused(inviterId)) return "inviter-paused";
      if (!(await account(inviterId))?.active) return "inviter-gone";
      const at = iso();
      await transact([
        { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: { ...byKey(friendId), friendId: { S: friendId }, inviterId: { S: inviterId }, code: { S: clean }, createdAt: { S: at } } } },
        { Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: { ...friendKey(inviterId, friendId), friendId: { S: friendId }, createdAt: { S: at } } } }
      ]);
      return "attached";
    } catch (error) {
      if (conditionFailed(error)) return "already";
      log("Invite code could not be kept", error?.name || "Error");
      return "failed";
    }
  }

  // The friend's profile reached 75%? Then count them for their inviter, once.
  // "counted", "already", "none" (nobody brought them), "not-yet", "held" (a paused inviter).
  async function check(friendId) {
    if (!ACCOUNT.test(String(friendId || ""))) return "none";
    const by = await getItem(byKey(friendId));
    const inviterId = by?.inviterId?.S || "";
    if (!ACCOUNT.test(inviterId)) return "none";
    if (by.countedAt?.S) return "already";
    if (await paused(friendId)) return "not-yet";
    const friend = await account(friendId);
    if (!friend?.active) return "not-yet";
    if (profilePercent(await readProfile(friendId, friend)) < COUNT_AT) return "not-yet";
    if (await paused(inviterId)) return "held";
    const inviter = await account(inviterId);
    if (!inviter?.active) return "held";
    for (let attempt = 0; attempt < 5; attempt++) {
      const me = await getItem(meKey(inviterId));
      const counted = Number(me?.counted?.N || 0), nth = counted + 1, credits = rewardFor(nth), at = iso();
      const plan = credits > 0 ? giftPlan("bookingEmails", credits) : null;
      if (credits > 0 && !plan) throw new Error("Booking email credits are not giftable.");
      const mark = key => ({ Update: { TableName: tableName, Key: key, ConditionExpression: "attribute_exists(tourId) AND attribute_not_exists(countedAt)",
        UpdateExpression: "SET countedAt = :at, credits = :credits", ExpressionAttributeValues: { ":at": { S: at }, ":credits": { N: String(credits) } } } });
      const items = [
        mark(byKey(friendId)),
        mark(friendKey(inviterId, friendId)),
        { Update: { TableName: tableName, Key: meKey(inviterId), ConditionExpression: me ? "counted = :was" : "attribute_not_exists(counted)",
          UpdateExpression: "SET counted = :nth, updatedAt = :at ADD credits :credits",
          ExpressionAttributeValues: { ":nth": { N: String(nth) }, ":at": { S: at }, ":credits": { N: String(credits) }, ...(me ? { ":was": { N: String(counted) } } : {}) } } }
      ];
      if (credits > 0) {
        items.push(...creditItems(inviterId, plan, at));
        items.push({ Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: { userId: { S: inviterId }, tourId: { S: `TOUR_MANAGER#LEDGER#${at}#referral-${friendId}` }, entryType: { S: "referral" }, paymentMethod: { S: "referral" }, delta: { N: String(credits) }, status: { S: "settled" }, description: { S: credits === 1 ? "1 booking email credit for inviting a friend" : `${credits} booking email credits for inviting friends` }, createdAt: { S: at } } } });
        if (noticeTable && inviter.email && friend.email) items.push({ Put: { TableName: noticeTable, ConditionExpression: "attribute_not_exists(eventId)", Item: {
          userEmail: { S: inviter.email }, eventId: { S: `${REF_NOTICE_TYPE}#${friendId}` }, type: { S: REF_NOTICE_TYPE }, actorEmail: { S: friend.email },
          quantity: { N: String(credits) }, createdAt: { S: at }, read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(at) / 1000) + 90 * 86400) } } } });
        items.push({ Put: { TableName: tableName, ConditionExpression: "attribute_not_exists(tourId)", Item: {
          userId: { S: "ops-log" }, tourId: { S: `referral#${friendId}` }, action: { S: "referral" }, product: { S: "bookingEmails" },
          quantity: { N: String(credits) }, accountId: { S: inviterId }, by: { S: "referral" }, note: { S: `friend ${nth}` }, createdAt: { S: at } } } });
      }
      try { await transact(items); return "counted"; }
      catch (error) {
        if (!conditionFailed(error)) throw error;
        const [byCode, friendCode] = reasonsOf(error);
        if (byCode === "ConditionalCheckFailed" || friendCode === "ConditionalCheckFailed") return "already";
        // Another friend was counted at the same moment: read the count again.
      }
    }
    throw new Error("Invite count kept changing.");
  }

  // The inviter's page: the code, the link and how far along. Friends not counted yet are checked first.
  async function status(accountId) {
    const code = await codeFor(accountId);
    const waiting = (await queryItems(`referral#${accountId}`)).filter(item => !item.countedAt?.S).slice(0, PENDING_CHECKS);
    for (const item of waiting) {
      try { await check(item.friendId?.S || ""); } catch (error) { log("Invite friend could not be checked", error?.name || "Error"); }
    }
    const me = await getItem(meKey(accountId));
    return { code, link: REF_LINK(code), ...progressOf(Number(me?.counted?.N || 0)), welcomed: Boolean(me?.welcomeAt?.S) };
  }

  // LAUNCH-KIT (owner 17 Dec): the profile's one-time "Bring the people who come to your shows" card. Either answer
  // (shared, or Not now) is kept on the member's own invite record, once, so the card never comes back on any device.
  async function welcome(accountId, answer) {
    if (!ACCOUNT.test(String(accountId || "")) || !["shared", "later"].includes(answer)) return "bad";
    await codeFor(accountId);
    try {
      await transact([{ Update: { TableName: tableName, Key: meKey(accountId), ConditionExpression: "attribute_exists(code) AND attribute_not_exists(welcomeAt)",
        UpdateExpression: "SET welcomeAt = :at, welcomeAnswer = :answer", ExpressionAttributeValues: { ":at": { S: iso() }, ":answer": { S: answer } } } }]);
      return "saved";
    } catch (error) { if (conditionFailed(error)) return "already"; throw error; }
  }

  // Who brought whom, for the owner's Members list: friendId -> inviterId.
  async function broughtBy() {
    const map = new Map();
    for (const item of await queryItems(REF_BY_PARTITION)) {
      const friendId = item.friendId?.S || "", inviterId = item.inviterId?.S || "";
      if (ACCOUNT.test(friendId) && ACCOUNT.test(inviterId)) map.set(friendId, inviterId);
    }
    return map;
  }

  // GET /referral: the code and progress. POST /referral/check: the friend's own page asks after a profile save.
  async function handle(event, method, path) {
    if (path !== "/referral" && path !== "/referral/check" && path !== "/referral/welcome") return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    if (path === "/referral" && method !== "GET") return reply(405, { error: "Method not allowed." });
    if (path !== "/referral" && method !== "POST") return reply(405, { error: "Method not allowed." });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (method === "POST" && !allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    try {
      if (path === "/referral/check") return reply(200, { result: await check(session.userId) });
      if (path === "/referral/welcome") {
        let body = {}; try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { body = {}; }
        const result = await welcome(session.userId, String(body.answer || ""));
        return result === "bad" ? reply(400, { error: "Answer shared or later." }) : reply(200, { result });
      }
      if (await paused(session.userId)) return reply(403, { error: "Your account is paused.", code: "ACCOUNT_PAUSED" });
      return reply(200, await status(session.userId));
    } catch (error) { log("Invite code could not be read", error?.name || "Error"); return reply(503, { error: "Couldn't load. Try again." }); }
  }

  return { codeFor, inviterOf, attach, check, status, welcome, broughtBy, handle };
}

// What the bell list sends the browser for a referral row: how many credits (the name comes with the row's actor).
export function referralNoticeFields(item) {
  if (item?.type?.S !== REF_NOTICE_TYPE) return {};
  return { quantity: Math.max(1, Number(item.quantity?.N || 1)) };
}
