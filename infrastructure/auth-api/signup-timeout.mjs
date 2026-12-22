// SIGNUP-TIMEOUT (owner 2026-12-21: "Need to put a time out in accounts like this. That clear the table is they can
// sign up again"). A sign-up that never entered its email code stays UNCONFIRMED in Cognito, and the address then
// answers "User already exists" for good. Each hour this clears those sign-ups once they are older than 24 hours, the
// life of the email code, so the person can sign up again from the start.
//
// Safe by design:
//   - only UNCONFIRMED users created more than 24 hours ago are touched; the status is read again (AdminGetUser) right
//     before each delete, so one that was confirmed in the meantime stays;
//   - a user with any member data under their sub is skipped and counted, never deleted. The places checked are the
//     member's own keys the account eraser uses (account-eraser.mjs): their partition in the Tours table, their seat
//     record in the sessions table and their devices in the session-devices table. An unconfirmed user has never
//     signed in, so none of these should exist;
//   - at most 200 deletes a run;
//   - logs and the stored summary are counts only, never an address or a sub;
//   - the switch is the sessions-table record "ops#signup-timeout": missing or on:true runs, on:false stops it.
export const TIMEOUT_HOURS = 24;
export const MAX_DELETES = 200;
export const SWITCH_ID = "ops#signup-timeout";

const S = value => ({ S: String(value) });

// deps: listUnconfirmed() → [{ username, sub, createdAt(ms) }]; getStatus(username) → "UNCONFIRMED" | ...;
//       deleteUser(username); hasData(sub) → boolean; readSwitch() → item | null; writeSummary(summary);
//       now(); log(message, counts)
export function createSignupTimeout({ listUnconfirmed, getStatus, deleteUser, hasData, readSwitch, writeSummary, now = () => Date.now(), log = () => {}, maxDeletes = MAX_DELETES, timeoutHours = TIMEOUT_HOURS }) {
  async function run({ deadline = Infinity } = {}) {
    const at = new Date(now()).toISOString();
    const item = await readSwitch().catch(() => null);
    if (item?.on?.BOOL === false) { log("Sign-up timeout is switched off", {}); return { at, off: true }; }
    const cutoff = now() - timeoutHours * 3600 * 1000;
    const counts = { at, found: 0, old: 0, deleted: 0, keptHasData: 0, keptNowConfirmed: 0, errors: 0, capped: false };
    let users = [];
    try { users = await listUnconfirmed(); }
    catch (error) { counts.errors += 1; log("Sign-up timeout could not list sign-ups", { errorName: error?.name || "Error" }); await writeSummary(counts).catch(() => {}); return counts; }
    counts.found = users.length;
    for (const user of users) {
      if (!(Number(user.createdAt) < cutoff)) continue;
      counts.old += 1;
      if (counts.deleted >= maxDeletes) { counts.capped = true; continue; }
      if (Date.now() > deadline) { counts.capped = true; continue; }
      try {
        if (await hasData(user.sub)) { counts.keptHasData += 1; continue; }
        if (await getStatus(user.username) !== "UNCONFIRMED") { counts.keptNowConfirmed += 1; continue; }
        await deleteUser(user.username);
        counts.deleted += 1;
      } catch (error) {
        counts.errors += 1;
        log("Sign-up timeout could not clear one sign-up", { errorName: error?.name || "Error" });
      }
    }
    log("Sign-up timeout ran", { found: counts.found, old: counts.old, deleted: counts.deleted, keptHasData: counts.keptHasData, keptNowConfirmed: counts.keptNowConfirmed, errors: counts.errors, capped: counts.capped });
    await writeSummary(counts).catch(() => {});
    return counts;
  }
  return { run };
}

// The AWS side, kept here so index.mjs only wires it. cognito/db are SDK clients; commands carries the SDK commands.
export function awsSignupTimeoutDeps({ cognito, db, commands, userPoolId, toursTable, sessionsTable, sessionDevicesTable, seatKeyFor }) {
  const { ListUsersCommand, AdminGetUserCommand, AdminDeleteUserCommand, QueryCommand, GetItemCommand, PutItemCommand } = commands;
  return {
    async listUnconfirmed() {
      const users = []; let token;
      do {
        const page = await cognito.send(new ListUsersCommand({ UserPoolId: userPoolId, Filter: 'cognito:user_status = "UNCONFIRMED"', Limit: 60, ...(token ? { PaginationToken: token } : {}) }));
        for (const user of page.Users || []) {
          const sub = (user.Attributes || []).find(attribute => attribute.Name === "sub")?.Value || "";
          if (sub) users.push({ username: user.Username, sub, createdAt: new Date(user.UserCreateDate).getTime() });
        }
        token = page.PaginationToken;
      } while (token);
      return users;
    },
    async getStatus(username) { return (await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: username }))).UserStatus; },
    async deleteUser(username) { await cognito.send(new AdminDeleteUserCommand({ UserPoolId: userPoolId, Username: username })); },
    async hasData(sub) {
      const own = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": S(sub) }, Limit: 1, ConsistentRead: true }));
      if ((own.Items || []).length) return true;
      const seat = await db.send(new GetItemCommand({ TableName: sessionsTable, Key: { sessionId: S(seatKeyFor(sub)) }, ConsistentRead: true }));
      if (seat.Item) return true;
      const devices = await db.send(new QueryCommand({ TableName: sessionDevicesTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": S(sub) }, Limit: 1, ConsistentRead: true }));
      return (devices.Items || []).length > 0;
    },
    async readSwitch() { return (await db.send(new GetItemCommand({ TableName: sessionsTable, Key: { sessionId: S(SWITCH_ID) }, ConsistentRead: true }))).Item || null; },
    async writeSummary(counts) {
      const old = (await db.send(new GetItemCommand({ TableName: sessionsTable, Key: { sessionId: S(SWITCH_ID) }, ConsistentRead: true }))).Item || {};
      const item = { ...old, sessionId: S(SWITCH_ID), type: S("ops_signup_timeout"), lastRun: S(JSON.stringify(counts)) };
      await db.send(new PutItemCommand({ TableName: sessionsTable, Item: item }));
    }
  };
}
