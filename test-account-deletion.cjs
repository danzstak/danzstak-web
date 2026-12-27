"use strict";
// ACCT part 1 (owner 2026-11-30): Delete my account, the request. Runs the real module against an in-memory table:
// a request sets the erase day 7 days out, asking twice keeps the first day, the member is in the hidden set, the
// keep pass works once and only for 15 minutes, keeping removes the request, and only overdue requests are due.
// Then the wiring: routes, the sign-in lock, Mix hiding, the deploy list, the smoke line, the screen and the words.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8");

const tables = { tours: new Map(), sessions: new Map() };
const fail = name => Object.assign(new Error(name), { name });
const db = { async send(command) {
  const input = command.input, table = tables[input.TableName];
  const key = input.Key ? Object.values(input.Key).map(v => v.S).join("|") : input.Item ? (input.Item.sessionId ? input.Item.sessionId.S : `${input.Item.userId.S}|${input.Item.tourId.S}`) : "";
  if (command.kind === "Get") return { Item: table.get(key) };
  if (command.kind === "Put") { if (input.ConditionExpression && table.has(key)) throw fail("ConditionalCheckFailedException"); table.set(key, JSON.parse(JSON.stringify(input.Item))); return {}; }
  if (command.kind === "Delete") {
    const item = table.get(key);
    if (input.ConditionExpression === "attribute_not_exists(#step)") { if (item?.step) throw fail("ConditionalCheckFailedException"); }
    else if (input.ConditionExpression && !(item && item.type?.S === input.ExpressionAttributeValues[":type"].S && Number(item.expiresAt.N) > Number(input.ExpressionAttributeValues[":now"].N))) throw fail("ConditionalCheckFailedException");
    table.delete(key); return { Attributes: item };
  }
  if (command.kind === "Query") return { Items: [...table.values()].filter(item => item.userId?.S === input.ExpressionAttributeValues[":p"].S) };
  throw new Error("unexpected command");
} };
const command = kind => class { constructor(input) { this.input = input; this.kind = kind; } };

(async () => {
  const m = await import("./infrastructure/auth-api/account-deletion.mjs");
  let clock = Date.parse("2026-12-01T10:00:00.000Z");
  const service = m.createAccountDeletion({ db, commands: { GetItemCommand: command("Get"), PutItemCommand: command("Put"), DeleteItemCommand: command("Delete"), QueryCommand: command("Query") }, toursTable: "tours", sessionsTable: "sessions", now: () => clock, cacheSeconds: 60 });
  const ANA = "00000000-0000-4000-8000-00000000000a", BO = "00000000-0000-4000-8000-00000000000b";

  assert.equal(await service.status(ANA), null);
  await assert.rejects(() => service.request(ANA), /email/, "the email is kept for the eraser");
  const first = await service.request(ANA, { email: "Ana@Example.test" });
  assert.deepEqual(first, { pending: true, requestedAt: "2026-12-01T10:00:00.000Z", eraseAfter: "2026-12-08T10:00:00.000Z" }, "erased 7 days later");
  assert.equal(tables.tours.get(`ACCOUNT_DELETION|${ANA}`).email.S, "ana@example.test");
  assert.equal((await service.status(ANA)).erasing, false);
  assert.equal(m.WAIT_DAYS, 7);
  clock += 2 * 86400000;
  assert.equal((await service.request(ANA, { email: "ana@example.test" })).eraseAfter, "2026-12-08T10:00:00.000Z", "asking again never moves the day later");
  assert.ok((await service.pendingIds()).has(ANA) && !(await service.pendingIds()).has(BO), "the leaving member is in the hidden set");
  await assert.rejects(() => service.request("nope", { email: "x@example.test" }));

  // The keep pass: once, within 15 minutes, and only a real one.
  const pass = await service.issueKeepPass(ANA);
  assert.match(pass, /^[a-f0-9]{64}$/);
  assert.ok(![...tables.sessions.keys()].some(k => k.includes(pass)), "the pass itself is never stored, only its hash");
  assert.equal(await service.redeemKeepPass("f".repeat(64)), "");
  assert.equal(await service.redeemKeepPass("not a pass"), "");
  assert.equal(await service.redeemKeepPass(pass), ANA);
  assert.equal(await service.redeemKeepPass(pass), "", "a pass works once");
  const late = await service.issueKeepPass(ANA);
  clock += (m.KEEP_PASS_SECONDS + 1) * 1000;
  assert.equal(await service.redeemKeepPass(late), "", "a pass is good for 15 minutes");

  // Due only after the 7 days.
  await service.request(BO, { email: "bo@example.test" });
  assert.deepEqual(await service.due(), []);
  clock = Date.parse("2026-12-08T10:00:01.000Z");
  assert.deepEqual(await service.due(), [ANA], "only the request whose 7 days are over");
  await service.cancel(ANA);
  assert.equal(await service.status(ANA), null);
  assert.ok(!(await service.pendingIds()).has(ANA), "keeping the account brings the posts back at once");
  assert.deepEqual(await service.due(), []);

  // The owner's Remove: due at once. Once the eraser has a step, the account can't be kept.
  const now0 = await service.request(BO, { email: "bo@example.test" });
  assert.ok(now0.pending);
  const CY = "00000000-0000-4000-8000-00000000000c";
  await service.request(CY, { email: "cy@example.test", waitDays: 0, by: "owner" });
  assert.ok((await service.due()).includes(CY), "the owner's Remove is due on the next run");
  tables.tours.get(`ACCOUNT_DELETION|${CY}`).step = { S: "posts" };
  assert.equal((await service.status(CY)).erasing, true);
  assert.equal(await service.cancel(CY), false, "erasing has started: nothing to keep");
  assert.ok(await service.status(CY));

  // ---------- wiring ----------
  const index = read("infrastructure/auth-api/index.mjs"), deploy = read("aws-deploy-auth-api.ps1");
  assert.match(index, /import \{ createAccountDeletion, CONFIRM_WORD as deleteConfirmWord \} from "\.\/account-deletion\.mjs";/);
  for (const route of ['method === "GET" && path === "/account/deletion"', 'method === "POST" && path === "/account/deletion"', 'method === "POST" && path === "/account/deletion/keep"']) assert.ok(index.includes(route), route);
  const request = index.slice(index.indexOf("async function requestAccountDeletion("), index.indexOf("async function keepAccount("));
  assert.match(request, /accountSecurityOriginAllowed\(event\)/);
  assert.match(request, /authenticatedAt > now\(\) - recentAuthenticationSeconds/, "a recent sign-in is required");
  assert.match(request, /!== deleteConfirmWord/, "the member types DELETE");
  assert.ok(request.indexOf("accountDeletion.request(") < request.indexOf("revokeEverySession("), "the request is stored before the sessions go");
  assert.match(request, /cookies: \[clearCookie\(sessionCookieName\)\]/);
  assert.match(request, /console\.info\("Account deletion requested", \{ member: sha256\(authenticated\.userId\)\.slice\(0, 12\) \}\)/, "the log carries a hash, never the id or email");
  const login = index.slice(index.indexOf("async function completeLogin("));
  assert.ok(login.indexOf("accountDeletion.status(user.sub)") > 0 && login.indexOf("accountDeletion.status(user.sub)") < login.indexOf('type: { S: "user_session" }'), "a leaving member gets no session at sign-in");
  assert.match(login, /\?account=leaving&on=\$\{leavingAccount\.eraseAfter\.slice\(0, 10\)\}#keep=\$\{leavingAccount\.erasing \? "" : await accountDeletion\.issueKeepPass/, "the pass travels after #, never in a query string, and not once erasing started");
  assert.ok(login.indexOf("accountDeletion.status(user.sub)") < login.indexOf("signupCap.claim"), "a leaving member never takes a new place");
  const keep = index.slice(index.indexOf("async function keepAccount("), index.indexOf("async function keepAccount(") + 900);
  assert.match(keep, /statusCode: 409/, "keeping after erasing started answers 409");
  assert.match(request, /accountDeletion\.request\(authenticated\.userId, \{ email \}\)/, "the email is stored with the request");
  // The eraser runs from the hourly schedule, never from a web request.
  assert.match(index, /const isEraserSchedule = event => event\?\.source === "aws\.events" && event\?\.\["detail-type"\] === "Scheduled Event" && !event\?\.requestContext;/);
  assert.match(index, /isEraserSchedule\(event\) \? await hourly\(\)/);
  assert.match(index, /const erase = paused \|\| await accountEraser\.eraseDue\(\{ deadline: start \+ 12000 \}\)/, "the eraser runs first, inside its own budget (it waits while the site is read only)");
  assert.match(index, /removeAccount: entry => removeAccountNow\(entry\)/, "the admin Remove erases");
  assert.match(deploy, /DanzStakAccountEraser/, "the deploy grants the eraser its own policy");
  assert.match(index, /leaving\.has\(item\.userId\?\.S\) && item\.userId\?\.S !== userId/, "a leaving member's posts leave Mix");
  for (const route of ["GET /account/deletion", "POST /account/deletion", "POST /account/deletion/keep"]) assert.ok(deploy.includes(`"${route}"`), `the deploy creates ${route}`);
  assert.ok(read("scripts/deploy-smoke.cjs").includes('["Delete my account", "/account/deletion"]'));

  const sheet = read("assets/account-delete.js"), home = read("assets/home.js"), page = read("index.html");
  assert.match(sheet, /confirm: "DELETE"/); assert.match(sheet, /location\.replace\(`\/\?account=requested&on=/);
  assert.match(read("feed.html"), /assets\/account-delete\.js\?v=\d+" defer/);
  assert.match(read("profile.html"), /assets\/account-delete\.js\?v=\d+" defer/);
  assert.match(read("assets/profile-editor.js"), /data-profile-delete/);
  assert.match(home, /response\.status === 409/, "the landing page says when erasing already started");
  assert.ok(read("service-worker.js").includes('"/assets/account-delete.js"'));
  assert.match(read("assets/feed-enhancements.js"), /settingRow\("trash", "Delete my account", deleteAccountButton\)/);
  assert.match(page, /id="accountLeaving"[^>]*hidden/); assert.match(page, /id="accountKeep"[^>]*hidden/);
  assert.match(home, /history\.replaceState\(null, "", location\.pathname \+ location\.search\)/, "the pass leaves the address bar at once");
  const i18n = read("assets/i18n.js");
  for (const word of ["Elimina il mio account", "Supprimer mon compte", "Eliminar mi cuenta", "Tieni il mio account", "Garder mon compte", "Conservar mi cuenta"]) assert.ok(i18n.includes(`"${word}"`), word);
  global.window = {};
  for (const code of ["en", "it", "fr", "es"]) require(`./assets/help-content.${code}.js`);
  const answer = JSON.stringify(global.window.danzstakHelp.en.sections.find(section => section.id === "data").articles.find(item => item.id === "delete").a);
  assert.match(answer, /7 days/); assert.doesNotMatch(answer, /not open yet/);
  console.log("account deletion (request): ok");
})().catch(error => { console.error(error); process.exit(1); });
