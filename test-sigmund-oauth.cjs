"use strict";
// Sigmund sign-in, part A (spec 64 section 5): the OAuth server an AI app uses to connect to a member's account.
// Off unless SIGMUND_SIGNIN=on; metadata; public-client registration and its limit; authorize (registered redirect
// only, PKCE S256 required, sign-in first, the connect screen); the connect screen's checks (site origin, signed in,
// same browser, used once); the code (once, PKCE, same app); tokens that are never a web session; refresh that
// changes on use and disconnects on reuse; revoke; Settings → Connected apps; logs with no token or code; the owner's
// approved connect-screen words; and the wiring in index.mjs, the page and the Settings list.
const assert = require("node:assert/strict");
const fs = require("fs");
const crypto = require("crypto");

class Conditional extends Error { constructor() { super("conditional"); this.name = "ConditionalCheckFailedException"; } }
const command = name => class { constructor(input) { this.input = input; this.kind = name; } };
const commands = Object.fromEntries(["GetItemCommand", "PutItemCommand", "DeleteItemCommand", "UpdateItemCommand", "QueryCommand"].map(name => [name, command(name)]));

// A small DynamoDB stand-in for the two tables, interpreting the expressions sigmund-oauth.mjs uses.
function fakeDb() {
  const tables = { S: new Map(), T: new Map() };
  const tableOf = name => name === "Sessions" ? tables.S : tables.T;
  const idOf = key => key.sessionId ? key.sessionId.S : `${key.userId.S}|${key.tourId.S}`;
  const clone = value => JSON.parse(JSON.stringify(value));
  return {
    tables,
    async send(cmd) {
      const input = cmd.input, table = tableOf(input.TableName);
      if (cmd.kind === "GetItemCommand") { const item = table.get(idOf(input.Key)); return item ? { Item: clone(item) } : {}; }
      if (cmd.kind === "PutItemCommand") {
        const id = idOf(input.Item);
        if (/attribute_not_exists/.test(input.ConditionExpression || "") && table.has(id)) throw new Conditional();
        table.set(id, clone(input.Item)); return {};
      }
      if (cmd.kind === "DeleteItemCommand") {
        const id = idOf(input.Key), item = table.get(id);
        if (input.ConditionExpression) { if (!item || item.type?.S !== input.ExpressionAttributeValues[":t"].S) throw new Conditional(); }
        table.delete(id); return input.ReturnValues === "ALL_OLD" && item ? { Attributes: clone(item) } : {};
      }
      if (cmd.kind === "UpdateItemCommand") {
        const id = idOf(input.Key), item = table.get(id) || { ...clone(input.Key) }, values = input.ExpressionAttributeValues || {};
        if (/ADD calls/.test(input.UpdateExpression)) {
          const calls = Number(item.calls?.N || 0);
          if (calls >= Number(values[":cap"].N)) throw new Conditional();
          item.calls = { N: String(calls + 1) }; item.type = values[":t"]; item.expiresAt = values[":ttl"];
        } else {
          if (/refreshHash = :old/.test(input.ConditionExpression || "") && (!table.has(id) || item.refreshHash?.S !== values[":old"].S)) throw new Conditional();
          if (!table.has(id)) return {}; // SET on a row that isn't there: ignore in the stand-in
          if (values[":ttl"]) item.expiresAt = values[":ttl"];
          if (values[":new"]) item.refreshHash = values[":new"];
          if (values[":at"]) item.lastUsedAt = values[":at"];
          if (/prevRefreshHash = :old/.test(input.UpdateExpression)) { item.prevRefreshHash = values[":old"]; item.rotatedAt = values[":at"]; }
        }
        table.set(id, item); return {};
      }
      if (cmd.kind === "QueryCommand") {
        const user = input.ExpressionAttributeValues[":u"].S;
        return { Items: [...table.values()].filter(item => item.userId?.S === user).map(clone) };
      }
      throw new Error(`unexpected ${cmd.kind}`);
    }
  };
}

const SITE = "https://danzstak.com", ORIGINS = new Set(["https://danzstak.com", "https://www.danzstak.com", "https://review.danzstak.com"]);
const verifier = "v".repeat(20) + crypto.randomBytes(24).toString("hex");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const REDIRECT = "https://claude.ai/api/mcp/auth_callback";

(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-oauth.mjs");
  const db = fakeDb(), logs = [];
  let on = true, clock = Date.parse("2026-12-21T10:00:00Z");
  // web1 signed in just now (whatever the clock says); old signed in long ago.
  const sessions = { web1: () => ({ userId: "member-1", authenticatedAt: Math.floor(clock / 1000) - 5 }), old: () => ({ userId: "member-1", authenticatedAt: Math.floor(clock / 1000) - 3600 }) };
  const blockedIds = new Set();
  const oauth = M.createSigmundOauth({
    db, commands, sessionsTable: "Sessions", grantsTable: "Tours",
    sessionOf: async event => sessions[event.headers?.["x-test-session"]]?.() || null,
    blocked: async userId => blockedIds.has(userId),
    cors: origin => ({ "content-type": "application/json", ...(ORIGINS.has(origin) ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {}) }),
    siteUrl: SITE, enabled: () => on, salt: "t", clock: () => clock, log: (message, details) => logs.push(JSON.stringify([message, details]))
  });
  const call = (method, path, { query, body, headers = {}, json = false, ip = "203.0.113.9" } = {}) => oauth.handle({
    requestContext: { http: { method, sourceIp: ip } }, rawPath: path, queryStringParameters: query,
    headers: { ...(json ? { "content-type": "application/json" } : body ? { "content-type": "application/x-www-form-urlencoded" } : {}), ...headers },
    body: body === undefined ? undefined : json ? JSON.stringify(body) : new URLSearchParams(body).toString()
  }, method, path);
  const parse = response => JSON.parse(response.body || "{}");
  const cookieValue = response => /__Host-danzstak_mcpauth=([a-f0-9]{64})/.exec((response.cookies || []).join(";"))?.[1];
  const site = (extra = {}) => ({ origin: "https://danzstak.com", "x-test-session": "web1", ...extra });

  // Off by default: nothing answers, so the 24 Dec submissions go out without sign-in.
  on = false;
  for (const path of M.OAUTH_PATHS) assert.equal(await call("GET", path), null, `${path} answers nothing while sign-in is off`);
  assert.equal(await oauth.checkBearer({ headers: { authorization: `Bearer dsa_${"a".repeat(64)}` } }), null);
  on = true;
  assert.equal(await call("GET", "/oauth/elsewhere"), null, "only the listed paths");

  // Metadata.
  const as = parse(await call("GET", "/.well-known/oauth-authorization-server"));
  assert.equal(as.issuer, "https://api.danzstak.com");
  assert.deepEqual(as.code_challenge_methods_supported, ["S256"]);
  assert.deepEqual(as.token_endpoint_auth_methods_supported, ["none"]);
  assert.deepEqual(as.scopes_supported, ["epk.read", "pitch.draft", "pitch.send", "replies.read"]);
  for (const field of ["authorization_endpoint", "token_endpoint", "registration_endpoint", "revocation_endpoint"]) assert.match(as[field], /^https:\/\/api\.danzstak\.com\/oauth\//);
  for (const path of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp"]) {
    const pr = parse(await call("GET", path));
    assert.equal(pr.resource, "https://mcp.danzstak.com/mcp");
    assert.deepEqual(pr.authorization_servers, ["https://api.danzstak.com"]);
  }
  assert.match(M.WWW_AUTHENTICATE, /resource_metadata="https:\/\/mcp\.danzstak\.com\/\.well-known\/oauth-protected-resource"/);

  // Registration: public clients, safe redirect addresses only.
  assert.equal(M.validRedirect(REDIRECT), true);
  assert.equal(M.validRedirect("http://localhost:6274/cb"), true);
  for (const bad of ["http://evil.example/cb", "javascript:alert(1)", "https://a.example/cb#x", "https://u:p@a.example/cb", "https://intranet/cb", "x".repeat(600)]) assert.equal(M.validRedirect(bad), false, bad);
  assert.equal((await call("POST", "/oauth/register", { json: true, body: { redirect_uris: ["http://evil.example/cb"] } })).statusCode, 400);
  assert.equal((await call("POST", "/oauth/register", { json: true, body: { redirect_uris: [REDIRECT], token_endpoint_auth_method: "client_secret_basic" } })).statusCode, 400);
  const registered = await call("POST", "/oauth/register", { json: true, body: { client_name: "Claude <b>", redirect_uris: [REDIRECT] } });
  assert.equal(registered.statusCode, 201);
  const client = parse(registered);
  assert.match(client.client_id, /^[a-f0-9]{32}$/);
  assert.equal(client.client_name, "Claude b", "markup is stripped from an app's name");
  assert.equal(client.token_endpoint_auth_method, "none");
  assert.equal(client.client_secret, undefined);
  let limited = 0;
  for (let i = 0; i < M.OAUTH_REGISTER_PER_HOUR + 2; i++) if ((await call("POST", "/oauth/register", { json: true, body: { redirect_uris: [REDIRECT] }, ip: "198.51.100.4" })).statusCode === 429) limited++;
  assert.equal(limited, 2, "twenty registrations an hour from one address");

  // Authorize.
  const ask = extra => ({ client_id: client.client_id, redirect_uri: REDIRECT, response_type: "code", code_challenge: challenge, code_challenge_method: "S256", state: "st8", scope: "epk.read pitch.draft", resource: "https://mcp.danzstak.com/mcp", ...extra });
  const problem = `${SITE}/connect.html?problem=app`;
  assert.equal((await call("GET", "/oauth/authorize", { query: ask({ client_id: "f".repeat(32) }) })).headers.location, problem, "unknown app: never sent back anywhere");
  assert.equal((await call("GET", "/oauth/authorize", { query: ask({ redirect_uri: "https://evil.example/cb" }) })).headers.location, problem, "unregistered redirect: never sent there");
  // Anything wrong stays on DanzStak: the app's address is visited only after the member answers (no open redirect).
  for (const bad of [{ code_challenge_method: "plain" }, { code_challenge: "" }, { scope: "admin" }, { resource: "https://evil.example/mcp" }, { response_type: "token" }, { response_type: "x" }, { state: "s".repeat(501) }]) {
    assert.equal((await call("GET", "/oauth/authorize", { query: ask(bad) })).headers.location, problem, JSON.stringify(bad));
  }
  assert.deepEqual(M.scopesOf(""), ["epk.read", "pitch.draft", "replies.read"], "asked for nothing: never sending, which spends credits");
  assert.deepEqual(M.scopesOf("pitch.send"), ["pitch.send"]);

  const signedOut = await call("GET", "/oauth/authorize", { query: ask() });
  const login = new URL(signedOut.headers.location);
  assert.equal(login.origin + login.pathname, "https://api.danzstak.com/auth/login", "signed out: DanzStak sign-in first");
  assert.match(login.searchParams.get("next"), /^\/connect\.html\?req=[A-Za-z0-9_-]{43}$/);
  assert.ok(cookieValue(signedOut), "the request is bound to this browser");
  assert.match(signedOut.cookies[0], /; Secure; HttpOnly; SameSite=Lax; Max-Age=900$/, "as long as DanzStak's sign-in hand-off");
  const stale = new URL((await call("GET", "/oauth/authorize", { query: ask(), headers: { "x-test-session": "old" } })).headers.location);
  assert.equal(stale.origin + stale.pathname, "https://api.danzstak.com/auth/reauth", "signed in long ago: sign in again first");
  assert.match(stale.searchParams.get("next"), /^\/connect\.html\?req=[A-Za-z0-9_-]{43}$/);

  async function start(extra = {}) {
    const response = await call("GET", "/oauth/authorize", { query: ask(extra), headers: { "x-test-session": "web1" } });
    const location = new URL(response.headers.location);
    assert.equal(location.origin + location.pathname, `${SITE}/connect.html`);
    return { req: location.searchParams.get("req"), browser: cookieValue(response) };
  }
  const first = await start();
  const cookie = browser => `__Host-danzstak_mcpauth=${browser}`;

  // The connect screen's checks.
  assert.equal((await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ origin: "https://evil.example", cookie: cookie(first.browser) }) })).statusCode, 403);
  assert.equal((await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ origin: "https://review.danzstak.com", cookie: cookie(first.browser) }) })).statusCode, 403, "never the review site");
  assert.equal((await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ "x-test-session": "", cookie: cookie(first.browser) }) })).statusCode, 401);
  const reauth = await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ "x-test-session": "old", cookie: cookie(first.browser) }) });
  assert.equal(reauth.statusCode, 401);
  assert.equal(parse(reauth).code, "reauth", "a sign-in from the last ten minutes");
  blockedIds.add("member-1");
  assert.equal(parse(await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ cookie: cookie(first.browser) }) })).code, "blocked", "paused or leaving: no connecting");
  blockedIds.delete("member-1");
  assert.equal((await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ cookie: cookie("0".repeat(64)) }) })).statusCode, 404, "another browser can't answer it");
  const shown = parse(await call("GET", "/oauth/consent", { query: { req: first.req }, headers: site({ cookie: cookie(first.browser) }) }));
  assert.deepEqual(shown, { app: "Claude b", host: "claude.ai", scopes: ["epk.read", "pitch.draft"] });
  assert.equal((await call("POST", "/oauth/consent", { body: { req: first.req, allow: "true" }, headers: site({ cookie: cookie(first.browser) }) })).statusCode, 415, "JSON only (a plain form can't post it)");
  const allowed = await call("POST", "/oauth/consent", { json: true, body: { req: first.req, allow: true }, headers: site({ cookie: cookie(first.browser) }) });
  assert.equal(allowed.statusCode, 200);
  assert.match(allowed.cookies[0], /Max-Age=0$/);
  const back = new URL(parse(allowed).redirect);
  assert.equal(back.origin + back.pathname, REDIRECT);
  assert.equal(back.searchParams.get("state"), "st8");
  assert.equal(back.searchParams.get("iss"), "https://api.danzstak.com");
  const code = back.searchParams.get("code");
  assert.match(code, /^[a-f0-9]{64}$/);
  assert.equal((await call("POST", "/oauth/consent", { json: true, body: { req: first.req, allow: true }, headers: site({ cookie: cookie(first.browser) }) })).statusCode, 404, "answered once");

  const denied = await start();
  const no = new URL(parse(await call("POST", "/oauth/consent", { json: true, body: { req: denied.req, allow: false }, headers: site({ cookie: cookie(denied.browser) }) })).redirect);
  assert.equal(no.searchParams.get("error"), "access_denied");
  assert.equal(no.searchParams.get("code"), null);

  // The code: PKCE, same app, once.
  const tokenCall = body => call("POST", "/oauth/token", { body });
  assert.equal(parse(await tokenCall({ grant_type: "authorization_code", code, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: "w".repeat(50) })).error, "invalid_grant", "wrong verifier");
  assert.equal(parse(await tokenCall({ grant_type: "authorization_code", code, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier })).error, "invalid_grant", "a code is spent by any try");
  async function connect() {
    const run = await start();
    const answer = parse(await call("POST", "/oauth/consent", { json: true, body: { req: run.req, allow: true }, headers: site({ cookie: cookie(run.browser) }) }));
    return new URL(answer.redirect).searchParams.get("code");
  }
  const other = await connect();
  assert.equal(parse(await tokenCall({ grant_type: "authorization_code", code: other, client_id: "e".repeat(32), redirect_uri: REDIRECT, code_verifier: verifier })).error, "invalid_grant", "another app can't use it");
  const late = await connect();
  clock += 61 * 1000;
  assert.equal(parse(await tokenCall({ grant_type: "authorization_code", code: late, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier })).error, "invalid_grant", "a minute only");
  async function codeFor(extra = {}) {
    const run = await start(extra);
    return new URL(parse(await call("POST", "/oauth/consent", { json: true, body: { req: run.req, allow: true }, headers: site({ cookie: cookie(run.browser) }) })).redirect).searchParams.get("code");
  }
  assert.equal(parse(await tokenCall({ grant_type: "authorization_code", code: await codeFor(), client_id: client.client_id, code_verifier: verifier })).error, "invalid_grant", "redirect_uri must come back when it was sent");
  assert.equal((await tokenCall({ grant_type: "authorization_code", code: await codeFor({ redirect_uri: undefined }), client_id: client.client_id, code_verifier: verifier })).statusCode, 200, "and may be left out when it wasn't");
  const good = await connect();
  const issued = await tokenCall({ grant_type: "authorization_code", code: good, client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier });
  assert.equal(issued.statusCode, 200);
  assert.equal(issued.headers["cache-control"], "no-store");
  const pair = parse(issued);
  assert.match(pair.access_token, /^dsa_[a-f0-9]{64}$/);
  assert.match(pair.refresh_token, /^dsr_[a-f0-9]{64}$/);
  assert.equal(pair.token_type, "Bearer");
  assert.equal(pair.expires_in, 3600);
  assert.equal(pair.scope, "epk.read pitch.draft");

  // Stored as hashes only; never a web session.
  const stored = JSON.stringify([...db.tables.S.values(), ...db.tables.T.values()]);
  for (const secret of [pair.access_token, pair.refresh_token, good, verifier, first.browser]) assert.ok(!stored.includes(secret), "no token, code, verifier or browser secret stored plain");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /const bearer = \/\^Bearer\\s\+\(\[a-f0-9\]\{64\}\)\$\/i/, "web sessions take only 64 bare hex, so dsa_ tokens never pass as one");
  assert.ok(!/^[a-f0-9]{64}$/i.test(pair.access_token));

  const bearer = token => oauth.checkBearer({ headers: { authorization: `Bearer ${token}` } });
  assert.deepEqual(await bearer(pair.access_token), { userId: "member-1", grantId: (await bearer(pair.access_token)).grantId, clientId: client.client_id, scopes: ["epk.read", "pitch.draft"] });
  assert.equal(await bearer(`dsa_${"0".repeat(64)}`), null);
  assert.equal(await bearer(pair.refresh_token), null, "a refresh token is not an access token");

  // Refresh changes on use; a reused one disconnects the app.
  const refreshed = parse(await tokenCall({ grant_type: "refresh_token", refresh_token: pair.refresh_token, client_id: client.client_id }));
  assert.match(refreshed.access_token, /^dsa_/);
  assert.notEqual(refreshed.refresh_token, pair.refresh_token);
  assert.equal(parse(await tokenCall({ grant_type: "refresh_token", refresh_token: refreshed.refresh_token, client_id: "e".repeat(32) })).error, "invalid_grant", "another app can't refresh it");
  const narrowed = parse(await tokenCall({ grant_type: "refresh_token", refresh_token: refreshed.refresh_token, client_id: client.client_id, scope: "epk.read pitch.send" }));
  assert.equal(narrowed.scope, "epk.read", "never more than was given");
  const retry = parse(await tokenCall({ grant_type: "refresh_token", refresh_token: refreshed.refresh_token, client_id: client.client_id }));
  assert.equal(retry.error, "invalid_grant", "the token just replaced is refused…");
  assert.ok(await bearer(narrowed.access_token), "…but a retry within seconds doesn't end the connection");
  const reused = await tokenCall({ grant_type: "refresh_token", refresh_token: pair.refresh_token, client_id: client.client_id });
  assert.equal(parse(reused).error, "invalid_grant");
  assert.equal(await bearer(narrowed.access_token), null, "reuse ends the whole connection");
  assert.equal(parse(await tokenCall({ grant_type: "refresh_token", refresh_token: narrowed.refresh_token, client_id: client.client_id })).error, "invalid_grant");
  assert.equal(parse(await tokenCall({ grant_type: "password", username: "x" })).error, "unsupported_grant_type");

  // Access tokens last an hour.
  const fresh = parse(await tokenCall({ grant_type: "authorization_code", code: await connect(), client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
  assert.ok(await bearer(fresh.access_token));
  assert.ok(await oauth.checkBearer({ headers: { authorization: `bearer ${fresh.access_token}` } }), "the scheme in any case");
  blockedIds.add("member-1");
  assert.equal(await bearer(fresh.access_token), null, "a paused or leaving account's tokens stop working");
  assert.equal(parse(await tokenCall({ grant_type: "refresh_token", refresh_token: fresh.refresh_token, client_id: client.client_id })).error, "invalid_grant");
  blockedIds.delete("member-1");
  clock += 3601 * 1000;
  assert.equal(await bearer(fresh.access_token), null, "an hour");
  const again = parse(await tokenCall({ grant_type: "refresh_token", refresh_token: fresh.refresh_token, client_id: client.client_id }));
  assert.ok(await bearer(again.access_token));

  // Settings → Connected apps.
  const list = await call("GET", "/auth/connected-apps", { headers: site() });
  assert.equal(list.statusCode, 200);
  const apps = parse(list).apps;
  assert.equal(apps.length, 1);
  assert.equal(apps[0].app, "Claude b");
  assert.equal(apps[0].host, "claude.ai");
  assert.ok(!JSON.stringify(apps).includes("refresh"), "no token material in the list");
  assert.equal((await call("GET", "/auth/connected-apps", { headers: site({ origin: "https://evil.example" }) })).statusCode, 403);
  assert.equal((await call("GET", "/auth/connected-apps", { headers: site({ "x-test-session": "" }) })).statusCode, 401);
  sessions.web2 = () => ({ userId: "member-2", authenticatedAt: Math.floor(clock / 1000) });
  assert.deepEqual(parse(await call("GET", "/auth/connected-apps", { headers: site({ "x-test-session": "web2" }) })).apps, [], "only your own");
  await call("POST", "/auth/connected-apps/revoke", { json: true, body: { id: apps[0].id }, headers: site({ "x-test-session": "web2" }) });
  assert.ok(await bearer(again.access_token), "another member can't disconnect your app");
  assert.equal((await call("POST", "/auth/connected-apps/revoke", { json: true, body: { id: apps[0].id }, headers: site() })).statusCode, 200);
  assert.equal(await bearer(again.access_token), null, "Disconnect ends access at once");
  assert.equal(parse(await tokenCall({ grant_type: "refresh_token", refresh_token: again.refresh_token, client_id: client.client_id })).error, "invalid_grant");

  assert.ok(![...db.tables.T.values()].some(row => row.userId.S === "member-1"), "grants never sit in the member's workspace partition");

  // Reconnecting the same app replaces its connection; disconnectAll (sign out other devices, sign out everywhere,
  // pause, account deletion) ends every one.
  const one = parse(await tokenCall({ grant_type: "authorization_code", code: await connect(), client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
  const two = parse(await tokenCall({ grant_type: "authorization_code", code: await connect(), client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
  assert.equal(await bearer(one.access_token), null, "the older connection of the same app is replaced");
  assert.equal(parse(await call("GET", "/auth/connected-apps", { headers: site() })).apps.length, 1);
  assert.equal(await oauth.disconnectAll("member-1"), 1);
  assert.equal(await bearer(two.access_token), null);
  on = false;
  assert.equal(await oauth.disconnectAll("member-1"), 0, "works with sign-in switched off too");
  on = true;

  // Names: borrowed or look-alike names show the app's address instead.
  assert.equal(M.shownName("Claude", "claude.ai"), "Claude");
  assert.equal(M.shownName("ChatGPT", "chatgpt.com"), "ChatGPT");
  assert.equal(M.shownName("Claude", "claude-connect.example"), "claude-connect.example");
  assert.equal(M.shownName("DanzStak official", "evil.example"), "evil.example");
  assert.equal(M.shownName("\u0421laude", "evil.example"), "evil.example", "Cyrillic look-alike");
  assert.equal(M.shownName("My \u202Eppa", "tool.example"), "My ppa", "direction tricks are stripped");
  assert.equal(M.shownName("Gig Helper", "gig.example"), "Gig Helper");

  // Revoke (RFC 7009): the same answer whatever was sent.
  const last = parse(await tokenCall({ grant_type: "authorization_code", code: await connect(), client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
  assert.equal((await call("POST", "/oauth/revoke", { body: { token: "nonsense" } })).statusCode, 200);
  assert.equal((await call("POST", "/oauth/revoke", { body: { token: last.access_token } })).statusCode, 200);
  assert.equal(await bearer(last.access_token), null);
  await call("POST", "/oauth/revoke", { body: { token: last.refresh_token } });
  assert.equal(parse(await tokenCall({ grant_type: "refresh_token", refresh_token: last.refresh_token, client_id: client.client_id })).error, "invalid_grant");

  // A connection lasts at most 180 days, then the member allows it again.
  const long = parse(await tokenCall({ grant_type: "authorization_code", code: await connect(), client_id: client.client_id, redirect_uri: REDIRECT, code_verifier: verifier }));
  let current = long.refresh_token;
  for (let day = 0; day < 7; day++) { clock += 29 * 86400 * 1000; const next = parse(await tokenCall({ grant_type: "refresh_token", refresh_token: current, client_id: client.client_id })); if (next.error) { current = null; break; } current = next.refresh_token; }
  assert.equal(current, null, "refreshing can't keep it alive past 180 days");

  // Logs: route, outcome, a short client id. Never a token, code or verifier, and never the member's id.
  const logged = logs.join("\n");
  for (const secret of [pair.access_token, pair.refresh_token, refreshed.refresh_token, good, verifier, "member-1", "203.0.113.9"]) assert.ok(!logged.includes(secret), "nothing secret in the logs");
  assert.ok(!logged.includes(client.client_id), "only a prefix of the client id");

  // Wiring.
  assert.match(index, /import \{ createSigmundOauth \} from "\.\/sigmund-oauth\.mjs";/);
  assert.match(index, /enabled: \(\) => process\.env\.SIGMUND_SIGNIN === "on"/, "off unless switched on");
  assert.match(index, /sessionsTable: tableName, grantsTable: toursTable/);
  assert.match(index, /sessionOf: async event => \(session => session \? \{ userId: session\.userId, authenticatedAt: Number\(session\.authenticatedAt\) \|\| 0 \}/);
  assert.match(index, /blocked: async userId => Boolean\(await accountRestriction\(userId\)\) \|\| Boolean\(\(await accountDeletion\.status\(userId\)\)\?\.pending\)/);
  assert.match(index, /async function revokeEverySession\(userId\) \{\r?\n  await sigmundOauth\.disconnectAll\(userId\);/, "account deletion ends connections");
  assert.match(index, /async signOutEverywhere\(entry\) \{\r?\n    await db\.send\(new PutItemCommand\(opsLogLine\(entry\)\.Put\)\);\r?\n    await sigmundOauth\.disconnectAll\(entry\.accountId\);/);
  assert.match(index, /if \(entry\.paused\) await sigmundOauth\.disconnectAll\(entry\.accountId\);/);
  assert.match(index, /await sigmundOauth\.disconnectAll\(authenticated\.userId\); \/\/ "Sign out other devices"/);
  assert.match(index, /\/\^\\\/connect\\\.html\\\?req=\/\.test\(String\(next \|\| ""\)\) \? next/, "a fresh sign-in comes back to the connect screen");
  assert.match(fs.readFileSync("infrastructure/auth-api/account-eraser.mjs", "utf8"), /if \(!\(await wipe\(`mcp-grants#\$\{m\.userId\}`\)\)\) return false;/, "erasure removes the grants partition");
  assert.match(index, /path\?\.startsWith\("\/\.well-known\/oauth-"\) \|\| path\?\.startsWith\("\/oauth\/"\) \|\| path\?\.startsWith\("\/auth\/connected-apps"\)\) \{ const oauthResponse = await sigmundOauth\.handle\(event, method, path\)/);
  assert.match(index, /if \(\/\^\\\/connect\\\.html\\\?req=\[A-Za-z0-9_-\]\{43\}\$\/\.test\(path\)\) return path;/, "sign-in comes back to the connect screen, only that shape");
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.ok(!/SIGMUND_SIGNIN/.test(deploy), "the switch is not turned on in this change");

  // The connect screen: the owner's approved words (21 Dec), no third-party scripts, never framed.
  const page = fs.readFileSync("connect.html", "utf8"), script = fs.readFileSync("assets/connect.js", "utf8"), headers = fs.readFileSync("customHttp.yml", "utf8");
  assert.match(page, /Connect <span class="connect-app"><\/span> to your DanzStak account\?/);
  assert.match(page, /Sigmund in <span class="connect-app"><\/span> will be able to:/);
  assert.match(page, /<span class="connect-app"><\/span> never sees your password\. You can disconnect it any time in Settings, under Connected apps\./);
  assert.match(page, />Allow<\/button>/);
  assert.match(page, />Not now<\/button>/);
  assert.match(page, /src="\/assets\/danzstak-logo\.png"/, "the logo is on the screen");
  for (const words of ["See your EPKs and pitches", "Draft pitches for you", "Send a pitch you approve (this uses your credits)", "Read your booking replies"]) assert.ok(script.includes(`"${words}"`), words);
  assert.ok(!/rampify|https:\/\/(?!api\.danzstak\.com)[^"' ]+\.js/.test(page), "no third-party scripts on the connect screen");
  assert.match(page, /frame-ancestors 'none'/);
  assert.match(headers, /pattern: '\/connect\.html'\r?\n    headers:\r?\n      - key: 'X-Frame-Options'\r?\n        value: 'DENY'/);
  assert.match(script, /textContent = String\(data\.app/, "the app's name is only ever text");
  assert.ok(!/connectAllow"\)\.focus\(\)/.test(script), "Allow is never focused for the member");
  assert.match(page, /id="connectAllow" class="ds-btn ds-btn--go" disabled>/, "Allow starts asleep");
  assert.match(script, /armTimer = setTimeout\(\(\) => \{ for \(const id of \["connectAllow", "connectDeny"\]\) byId\(id\)\.disabled = false; \}, 1000\);/);
  assert.ok(!/innerHTML/.test(script));
  assert.match(script, /url\.protocol === "https:" \|\| \(url\.protocol === "http:" && \["localhost", "127\.0\.0\.1", "\[::1\]"\]/, "the page only follows an https or same-computer address");

  // Settings → Connected apps.
  const settings = fs.readFileSync("assets/feed-enhancements.js", "utf8");
  assert.match(settings, /feedTranslate\("Connected apps"\)/);
  assert.match(settings, /if \(response\.status === 404\) \{ appsSection\.hidden = true; return; \}/, "hidden while sign-in is off");
  assert.match(settings, /accountSecurityFetch\("\/auth\/connected-apps\/revoke"/);
  assert.match(settings, /if \(!securityPanel\.hidden\) \{ loadAccountSessions\(\); loadConnectedApps\(\); \}/);

  console.log("Sigmund sign-in part A: OK");
})().catch(error => { console.error(error); process.exit(1); });
