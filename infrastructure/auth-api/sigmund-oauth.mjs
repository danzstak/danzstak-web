// Sigmund, the connector: sign-in (queue row SIGMUND-MCP, docs/tasks/64-sigmund-connector.md section 5). Part A: the
// OAuth 2.1 server an AI app uses to connect to a member's DanzStak account. Owner 21 Dec: "Build sign-in now"; the
// connect screen's words approved 21 Dec ("Approve screen words OK"). Off until SIGMUND_SIGNIN=on: the 24 Dec directory
// submissions go out without sign-in, and the switch waits for the owner's yes.
//
// How it fits:
// - mcp.danzstak.com/mcp is the resource. It publishes /.well-known/oauth-protected-resource naming api.danzstak.com
//   as its authorization server, because the member's session cookie (__Host-danzstak_session) lives only there.
// - An app registers itself (POST /oauth/register, public clients only, no secret), sends the member to
//   /oauth/authorize (PKCE S256 required), which sends them to DanzStak sign-in if needed and then to
//   danzstak.com/connect.html, the connect screen. Allow gives the app a one-time code; /oauth/token swaps it for a
//   one-hour access token and a refresh token that changes on every use (a reused one disconnects the app).
// - Each connection is a grant row in the Tours table under mcp-grants#<member> (its own partition, so nothing that
//   reads the member's workspace sees it): Settings → Connected apps lists them and Disconnect deletes the row, which
//   ends every token at once. Sign out other devices, sign out everywhere, a pause and account deletion end them too. Codes and tokens are
//   kept only as sha256 hashes in the Sessions table under their own types and prefixes, so an app's token is never a
//   DanzStak web session (getSessionId takes only 64 bare hex; these tokens start dsa_ / dsr_).
// Logs: route, outcome, client id prefix. Never a token, code, verifier, address or the member's id.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const OAUTH_ISSUER = "https://api.danzstak.com";
export const MCP_RESOURCE = "https://mcp.danzstak.com/mcp";
export const OAUTH_SCOPES = Object.freeze(["epk.read", "pitch.draft", "pitch.send", "replies.read"]);
// Asked for nothing: everything but sending, which spends credits and must be asked for by name.
export const DEFAULT_SCOPES = Object.freeze(["epk.read", "pitch.draft", "replies.read"]);
// pending matches DanzStak's sign-in hand-off (15 minutes); a connection lasts at most 180 days, then the member allows it again.
export const OAUTH_LIFETIMES = Object.freeze({ pending: 900, code: 60, access: 3600, refresh: 30 * 86400, client: 180 * 86400, grant: 180 * 86400, recentSignIn: 600, refreshGrace: 30 });
export const OAUTH_REGISTER_PER_HOUR = 20, OAUTH_AUTHORIZE_PER_HOUR = 300;
// The connect screen and Connected apps answer only the live site (never the review site).
export const CONSENT_ORIGINS = Object.freeze(new Set(["https://danzstak.com", "https://www.danzstak.com"]));
// An app may call itself one of these only if it returns to that company's own site; otherwise its address is shown as its name.
export const KNOWN_APP_HOSTS = Object.freeze({ "claude.ai": /claude|anthropic/i, "chatgpt.com": /chatgpt|openai/i });
const RESERVED_NAME = /claude|chatgpt|openai|anthropic|danzstak|sigmund/i;
export const OAUTH_COOKIE = "__Host-danzstak_mcpauth";
export const grantPartition = userId => `mcp-grants#${userId}`;
export const OAUTH_PATHS = Object.freeze([
  "/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server",
  "/oauth/register", "/oauth/authorize", "/oauth/consent", "/oauth/token", "/oauth/revoke", "/auth/connected-apps", "/auth/connected-apps/revoke"
]);

const sha256 = value => createHash("sha256").update(String(value)).digest("hex");
const hashKey = (kind, value) => sha256(`${kind}:${value}`);
const s256 = verifier => createHash("sha256").update(String(verifier)).digest("base64url");
const same = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const hex = bytes => randomBytes(bytes).toString("hex");
const appName = value => String(value ?? "").normalize("NFKC").replace(/[\u0000-\u001f\u007f-\u009f<>"'`]|\p{Cf}|[\u202a-\u202e\u2066-\u2069]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
// The name the member sees: an app's own name, unless it borrows a known name without returning to that company's
// site (or uses any non-Latin letters, which can imitate one); then its address stands in.
export function shownName(name, host) {
  const clean = appName(name);
  if (!clean) return host || "An AI app";
  if (/[^\p{Script=Latin}\p{N}\p{P}\p{Zs}\p{S}]/u.test(clean)) return host || "An AI app";
  if (RESERVED_NAME.test(clean) && !(KNOWN_APP_HOSTS[host] && KNOWN_APP_HOSTS[host].test(clean))) return host || "An AI app";
  return clean;
}

// A redirect address an app may register: https anywhere, or http only back to the same computer. Never a fragment
// or a name and password in the link.
export function validRedirect(value) {
  if (typeof value !== "string" || value.length > 500) return false;
  let url;
  try { url = new URL(value); } catch { return false; }
  if (url.hash || url.username || url.password) return false;
  if (url.protocol === "https:") return url.hostname.includes(".") || url.hostname === "localhost";
  return url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}
// The scopes asked for, in a fixed order; null when any is unknown. None asked means all four.
export function scopesOf(value) {
  const asked = String(value ?? "").split(/\s+/).filter(Boolean);
  if (!asked.length) return [...DEFAULT_SCOPES];
  return asked.every(scope => OAUTH_SCOPES.includes(scope)) ? OAUTH_SCOPES.filter(scope => asked.includes(scope)) : null;
}
const validResource = value => value === undefined || value === "" || [MCP_RESOURCE, `${MCP_RESOURCE}/`, "https://mcp.danzstak.com", "https://mcp.danzstak.com/"].includes(value);
const validChallenge = value => /^[A-Za-z0-9_-]{43,128}$/.test(String(value || ""));
const validVerifier = value => /^[A-Za-z0-9._~-]{43,128}$/.test(String(value || ""));

export function authorizationServerMetadata() {
  return {
    issuer: OAUTH_ISSUER,
    authorization_endpoint: `${OAUTH_ISSUER}/oauth/authorize`,
    token_endpoint: `${OAUTH_ISSUER}/oauth/token`,
    registration_endpoint: `${OAUTH_ISSUER}/oauth/register`,
    revocation_endpoint: `${OAUTH_ISSUER}/oauth/revoke`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    scopes_supported: [...OAUTH_SCOPES],
    authorization_response_iss_parameter_supported: true,
    service_documentation: "https://danzstak.com/sigmund-connector.html"
  };
}
export function protectedResourceMetadata() {
  return {
    resource: MCP_RESOURCE,
    authorization_servers: [OAUTH_ISSUER],
    scopes_supported: [...OAUTH_SCOPES],
    bearer_methods_supported: ["header"],
    resource_name: "Sigmund by DanzStak",
    resource_documentation: "https://danzstak.com/sigmund-connector.html"
  };
}
export const WWW_AUTHENTICATE = `Bearer resource_metadata="https://mcp.danzstak.com/.well-known/oauth-protected-resource"`;

// db: DynamoDB client. sessionsTable: hashed codes and tokens (TTL on expiresAt). grantsTable: Tours (userId, tourId).
// sessionOf(event): the signed-in member's web session { userId, authenticatedAt } or null. cors(origin): the site's
// credentialed CORS headers. blocked(userId): true while the account is paused or waiting to be deleted.
// siteUrl: https://danzstak.com.
export function createSigmundOauth({ db, commands, sessionsTable, grantsTable, sessionOf, cors, blocked = async () => false, siteUrl, enabled = () => false, salt = "", clock = Date.now, log = () => {} }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, UpdateItemCommand, QueryCommand } = commands;
  const nowSeconds = () => Math.floor(clock() / 1000);
  const security = { "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "x-frame-options": "DENY", "referrer-policy": "no-referrer" };
  const open = { ...security, "content-type": "application/json", "cache-control": "no-store", pragma: "no-cache", "access-control-allow-origin": "*" };
  const json = (statusCode, data, headers = open, cookies) => ({ statusCode, headers, body: JSON.stringify(data), ...(cookies ? { cookies } : {}) });
  const oauthError = (error, description, statusCode = 400) => json(statusCode, { error, ...(description ? { error_description: description } : {}) });
  const redirect = (location, cookies = []) => ({ statusCode: 302, headers: { ...security, location, "cache-control": "no-store" }, cookies });
  const cookie = (value, maxAge) => `${OAUTH_COOKIE}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
  const cookieOf = event => {
    for (const header of [...(Array.isArray(event.cookies) ? event.cookies : []), event.headers?.cookie || ""]) {
      for (const part of String(header).split(";")) { const item = part.trim(); if (item.startsWith(`${OAUTH_COOKIE}=`)) return item.slice(OAUTH_COOKIE.length + 1); }
    }
    return "";
  };
  const bodyOf = event => event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : String(event.body || "");
  const formOf = event => {
    const raw = bodyOf(event), type = String(event.headers?.["content-type"] || event.headers?.["Content-Type"] || "");
    if (/application\/json/i.test(type)) { try { const data = JSON.parse(raw); return data && typeof data === "object" ? data : {}; } catch { return {}; } }
    return Object.fromEntries(new URLSearchParams(raw));
  };
  const getRow = async key => (await db.send(new GetItemCommand({ TableName: sessionsTable, Key: { sessionId: { S: key } }, ConsistentRead: true }))).Item || null;
  const live = (row, type) => row && row.type?.S === type && Number(row.expiresAt?.N) > nowSeconds();
  // Take a one-time row exactly once: a conditional delete, so two requests can't both use it.
  async function consume(key, type) {
    try {
      const out = await db.send(new DeleteItemCommand({ TableName: sessionsTable, Key: { sessionId: { S: key } }, ConditionExpression: "#t = :t", ExpressionAttributeNames: { "#t": "type" }, ExpressionAttributeValues: { ":t": { S: type } }, ReturnValues: "ALL_OLD" }));
      return out.Attributes || null;
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return null; throw error; }
  }
  const grantKey = (userId, grantId) => ({ userId: { S: grantPartition(userId) }, tourId: { S: grantId } });
  const getGrant = async (userId, grantId) => (row => row && row.type?.S === "mcp_grant" && Number(row.expiresAt?.N) > nowSeconds() && Number(row.endsAt?.N) > nowSeconds() ? row : null)((await db.send(new GetItemCommand({ TableName: grantsTable, Key: grantKey(userId, grantId), ConsistentRead: true }))).Item);
  const grantsOf = async userId => (await db.send(new QueryCommand({ TableName: grantsTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": { S: grantPartition(userId) } }, ConsistentRead: true }))).Items || [];
  const recent = session => Number(session?.authenticatedAt) > nowSeconds() - OAUTH_LIFETIMES.recentSignIn;
  const getClient = async clientId => /^[a-f0-9]{32}$/.test(String(clientId || "")) ? (row => live(row, "mcp_client") ? row : null)(await getRow(hashKey("mcpclient", clientId))) : null;
  const redirectsOf = client => (client?.redirectUris?.L || []).map(item => item.S).filter(Boolean);
  const hostOf = value => { try { return new URL(value).host; } catch { return ""; } };
  const back = (redirectUri, params) => { const url = new URL(redirectUri); for (const [name, value] of Object.entries(params)) if (value) url.searchParams.set(name, value); url.searchParams.set("iss", OAUTH_ISSUER); return url.toString(); };

  async function underLimit(kind, address, cap) {
    const hour = new Date(clock()).toISOString().slice(0, 13);
    try {
      await db.send(new UpdateItemCommand({ TableName: sessionsTable, Key: { sessionId: { S: hashKey(`mcp${kind}`, `${salt}|${hour}|${address || "unknown"}`) } }, UpdateExpression: "ADD calls :one SET #t = :t, expiresAt = :ttl", ConditionExpression: "attribute_not_exists(calls) OR calls < :cap", ExpressionAttributeNames: { "#t": "type" }, ExpressionAttributeValues: { ":one": { N: "1" }, ":t": { S: `mcp_${kind}_rate` }, ":cap": { N: String(cap) }, ":ttl": { N: String(nowSeconds() + 2 * 3600) } } }));
      return true;
    } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
  }

  async function register(event) {
    if (!await underLimit("reg", event.requestContext?.http?.sourceIp || "", OAUTH_REGISTER_PER_HOUR)) return oauthError("slow_down", "Too many apps registered from here this hour. Try again later.", 429);
    const data = formOf(event);
    const uris = Array.isArray(data.redirect_uris) ? data.redirect_uris : [];
    if (!uris.length || uris.length > 5 || !uris.every(validRedirect)) return oauthError("invalid_redirect_uri", "Give one to five redirect addresses: https, or http back to this computer.");
    if (data.token_endpoint_auth_method !== undefined && data.token_endpoint_auth_method !== "none") return oauthError("invalid_client_metadata", "Only public clients (token_endpoint_auth_method none) can register.");
    if (data.grant_types !== undefined && (!Array.isArray(data.grant_types) || !data.grant_types.every(grant => ["authorization_code", "refresh_token"].includes(grant)))) return oauthError("invalid_client_metadata", "Only authorization_code and refresh_token are offered.");
    if (data.response_types !== undefined && (!Array.isArray(data.response_types) || !data.response_types.every(type => type === "code"))) return oauthError("invalid_client_metadata", "Only the code response type is offered.");
    const clientId = hex(16), name = appName(data.client_name) || "An AI app", issued = nowSeconds();
    await db.send(new PutItemCommand({ TableName: sessionsTable, Item: { sessionId: { S: hashKey("mcpclient", clientId) }, type: { S: "mcp_client" }, name: { S: name }, redirectUris: { L: uris.map(uri => ({ S: uri })) }, createdAt: { N: String(issued) }, expiresAt: { N: String(issued + OAUTH_LIFETIMES.client) } }, ConditionExpression: "attribute_not_exists(sessionId)" }));
    log("sigmund oauth", { route: "register", outcome: "ok", client: clientId.slice(0, 8) });
    return json(201, { client_id: clientId, client_id_issued_at: issued, client_name: name, redirect_uris: uris, grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none" });
  }

  async function authorize(event) {
    const query = event.queryStringParameters || {};
    // Anything wrong before the member has seen the connect screen stays on DanzStak: an app's address is only ever
    // visited after Allow or Not now, so this endpoint can't bounce people to a site of the app's choosing.
    const problem = redirect(`${siteUrl}/connect.html?problem=app`);
    if (!await underLimit("authz", event.requestContext?.http?.sourceIp || "", OAUTH_AUTHORIZE_PER_HOUR)) return problem;
    const client = await getClient(query.client_id);
    if (!client) return problem;
    const registered = redirectsOf(client);
    const redirectUri = query.redirect_uri || (registered.length === 1 ? registered[0] : "");
    if (!redirectUri || !registered.includes(redirectUri)) return problem;
    const state = String(query.state ?? "");
    if (state.length > 500 || query.response_type !== "code" || query.code_challenge_method !== "S256" || !validChallenge(query.code_challenge)) return problem;
    const scopes = scopesOf(query.scope);
    if (!scopes || !validResource(query.resource)) return problem;
    const request = randomBytes(32).toString("base64url"), browser = hex(32);
    await db.send(new PutItemCommand({ TableName: sessionsTable, Item: {
      sessionId: { S: hashKey("mcpauthz", request) }, type: { S: "mcp_authz" }, clientId: { S: query.client_id }, redirectUri: { S: redirectUri },
      redirectGiven: { BOOL: Boolean(query.redirect_uri) }, challenge: { S: query.code_challenge }, state: { S: state }, scope: { S: scopes.join(" ") },
      browserHash: { S: sha256(browser) }, expiresAt: { N: String(nowSeconds() + OAUTH_LIFETIMES.pending) }
    }, ConditionExpression: "attribute_not_exists(sessionId)" }));
    const connect = `/connect.html?req=${request}`;
    const session = await sessionOf(event);
    // Connecting an app needs a sign-in from the last ten minutes, as deleting the account does.
    const next = session && recent(session) ? `${siteUrl}${connect}` : `${OAUTH_ISSUER}/auth/${session ? "reauth" : "login"}?next=${encodeURIComponent(connect)}`;
    log("sigmund oauth", { route: "authorize", outcome: session ? (recent(session) ? "consent" : "sign_in_again") : "sign_in", client: query.client_id.slice(0, 8) });
    return redirect(next, [cookie(browser, OAUTH_LIFETIMES.pending)]);
  }

  // The connect screen (danzstak.com/connect.html) reads the request and answers it, with the member's cookie.
  async function consent(event, method) {
    const origin = event.headers?.origin || event.headers?.Origin || "";
    const headers = cors(origin);
    if (!CONSENT_ORIGINS.has(origin)) return json(403, { error: "Open this from danzstak.com." }, headers);
    const expired = json(404, { error: "This connect link has expired. Start again from your AI app.", code: "expired" }, headers);
    const request = method === "GET" ? String(event.queryStringParameters?.req || "") : String(formOf(event).req || "");
    if (!/^[A-Za-z0-9_-]{43}$/.test(request)) return expired;
    const session = await sessionOf(event);
    if (!session) return json(401, { error: "Sign in to DanzStak first.", code: "signin" }, headers);
    if (!recent(session)) return json(401, { error: "Sign in again to connect an app.", code: "reauth" }, headers);
    if (await blocked(session.userId)) return json(403, { error: "This account can't connect apps right now.", code: "blocked" }, headers);
    const key = hashKey("mcpauthz", request), browser = cookieOf(event);
    const pending = await getRow(key);
    if (!live(pending, "mcp_authz") || !/^[a-f0-9]{64}$/.test(browser) || !same(pending.browserHash?.S, sha256(browser))) return expired;
    const client = await getClient(pending.clientId.S);
    if (!client) return expired;
    const host = hostOf(pending.redirectUri.S), name = shownName(client.name?.S, host);
    if (method === "GET") return json(200, { app: name, host, scopes: pending.scope.S.split(" ") }, headers);
    if (!/application\/json/i.test(String(event.headers?.["content-type"] || event.headers?.["Content-Type"] || ""))) return json(415, { error: "Send JSON." }, headers);
    const taken = await consume(key, "mcp_authz");
    if (!taken || !same(taken.browserHash?.S, sha256(browser))) return expired;
    const clear = [cookie("", 0)];
    const redirectUri = taken.redirectUri.S, state = taken.state?.S || "";
    if (formOf(event).allow !== true) {
      log("sigmund oauth", { route: "consent", outcome: "denied", client: taken.clientId.S.slice(0, 8) });
      return json(200, { redirect: back(redirectUri, { error: "access_denied", state }) }, headers, clear);
    }
    const code = hex(32);
    await db.send(new PutItemCommand({ TableName: sessionsTable, Item: {
      sessionId: { S: hashKey("mcpcode", code) }, type: { S: "mcp_code" }, userId: { S: session.userId }, clientId: { S: taken.clientId.S }, clientName: { S: name },
      redirectUri: { S: redirectUri }, redirectGiven: { BOOL: taken.redirectGiven?.BOOL !== false }, challenge: { S: taken.challenge.S }, scope: { S: taken.scope.S },
      expiresAt: { N: String(nowSeconds() + OAUTH_LIFETIMES.code) }
    }, ConditionExpression: "attribute_not_exists(sessionId)" }));
    log("sigmund oauth", { route: "consent", outcome: "allowed", client: taken.clientId.S.slice(0, 8) });
    return json(200, { redirect: back(redirectUri, { code, state }) }, headers, clear);
  }

  async function issue({ userId, grantId, clientId, scope }) {
    const access = `dsa_${hex(32)}`, refresh = `dsr_${hex(32)}`, at = nowSeconds();
    const base = { userId: { S: userId }, grantId: { S: grantId }, clientId: { S: clientId }, scope: { S: scope } };
    await db.send(new PutItemCommand({ TableName: sessionsTable, Item: { sessionId: { S: hashKey("mcpaccess", access) }, type: { S: "mcp_access" }, ...base, aud: { S: MCP_RESOURCE }, expiresAt: { N: String(at + OAUTH_LIFETIMES.access) } } }));
    await db.send(new PutItemCommand({ TableName: sessionsTable, Item: { sessionId: { S: hashKey("mcprefresh", refresh) }, type: { S: "mcp_refresh" }, ...base, expiresAt: { N: String(at + OAUTH_LIFETIMES.refresh) } } }));
    return { refreshHash: sha256(refresh), body: { access_token: access, token_type: "Bearer", expires_in: OAUTH_LIFETIMES.access, refresh_token: refresh, scope } };
  }
  const deleteGrant = (userId, grantId) => db.send(new DeleteItemCommand({ TableName: grantsTable, Key: grantKey(userId, grantId) }));

  async function token(event) {
    const form = formOf(event);
    const clientId = String(form.client_id || "");
    if (form.grant_type === "authorization_code") {
      if (!/^[a-f0-9]{64}$/.test(String(form.code || "")) || !validVerifier(form.code_verifier)) return oauthError("invalid_grant", "The code or verifier is not valid.");
      const row = await consume(hashKey("mcpcode", form.code), "mcp_code");
      const redirectOk = row && (row.redirectGiven?.BOOL === false ? (form.redirect_uri === undefined || form.redirect_uri === row.redirectUri?.S) : form.redirect_uri === row.redirectUri?.S);
      if (!row || Number(row.expiresAt?.N) <= nowSeconds() || !same(row.clientId?.S, clientId) || !redirectOk || !same(row.challenge?.S, s256(form.code_verifier))) {
        log("sigmund oauth", { route: "token", outcome: "bad_code", client: clientId.slice(0, 8) });
        return oauthError("invalid_grant", "The code is not valid, was used already, or has expired.");
      }
      const client = await getClient(clientId);
      if (!client) return oauthError("invalid_client", "This app is no longer registered.", 401);
      const userId = row.userId.S;
      if (await blocked(userId)) return oauthError("invalid_grant", "This account can't connect apps right now.");
      // One connection per app and member: connecting again replaces the old one.
      for (const old of await grantsOf(userId)) if (old.clientId?.S === clientId) await deleteGrant(userId, old.tourId.S);
      const grantId = hex(16), at = nowSeconds();
      const pair = await issue({ userId, grantId, clientId, scope: row.scope.S });
      await db.send(new PutItemCommand({ TableName: grantsTable, Item: {
        ...grantKey(userId, grantId), type: { S: "mcp_grant" }, clientId: { S: clientId }, app: { S: row.clientName?.S || "An AI app" }, host: { S: hostOf(row.redirectUri.S) },
        scope: { S: row.scope.S }, refreshHash: { S: pair.refreshHash }, createdAt: { N: String(at) }, lastUsedAt: { N: String(at) },
        endsAt: { N: String(at + OAUTH_LIFETIMES.grant) }, expiresAt: { N: String(at + OAUTH_LIFETIMES.refresh) }
      } }));
      await db.send(new UpdateItemCommand({ TableName: sessionsTable, Key: { sessionId: { S: hashKey("mcpclient", clientId) } }, UpdateExpression: "SET expiresAt = :ttl", ConditionExpression: "attribute_exists(sessionId)", ExpressionAttributeValues: { ":ttl": { N: String(at + OAUTH_LIFETIMES.client) } } })).catch(() => {});
      log("sigmund oauth", { route: "token", outcome: "connected", client: clientId.slice(0, 8) });
      return json(200, pair.body);
    }
    if (form.grant_type === "refresh_token") {
      const presented = String(form.refresh_token || "");
      if (!/^dsr_[a-f0-9]{64}$/.test(presented)) return oauthError("invalid_grant", "The refresh token is not valid.");
      const row = await getRow(hashKey("mcprefresh", presented));
      if (!live(row, "mcp_refresh") || !same(row.clientId?.S, clientId)) return oauthError("invalid_grant", "The refresh token is not valid or has expired.");
      const userId = row.userId.S, grantId = row.grantId.S;
      const grant = await getGrant(userId, grantId);
      if (!grant || grant.clientId?.S !== clientId) return oauthError("invalid_grant", "This app was disconnected. Connect it again.");
      if (await blocked(userId)) return oauthError("invalid_grant", "This account can't use connected apps right now.");
      const narrowed = form.scope === undefined ? row.scope.S : (scopesOf(form.scope) || []).filter(scope => row.scope.S.split(" ").includes(scope)).join(" ");
      if (!narrowed) return oauthError("invalid_scope", "Ask only for what the app was given.");
      const oldHash = sha256(presented), at = nowSeconds();
      if (!same(grant.refreshHash?.S, oldHash)) {
        // The token it just replaced, a moment ago: a retry or two calls at once, not theft. Refused, nothing ended.
        if (same(grant.prevRefreshHash?.S, oldHash) && at - Number(grant.rotatedAt?.N || 0) <= OAUTH_LIFETIMES.refreshGrace) return oauthError("invalid_grant", "This refresh token was just replaced. Use the new one.");
        // Used again later: someone else may hold a copy, so the whole connection ends.
        await deleteGrant(userId, grantId);
        log("sigmund oauth", { route: "token", outcome: "refresh_reused_disconnected", client: clientId.slice(0, 8) });
        return oauthError("invalid_grant", "This refresh token was already used, so the app was disconnected. Connect it again.");
      }
      const pair = await issue({ userId, grantId, clientId, scope: narrowed });
      try {
        await db.send(new UpdateItemCommand({ TableName: grantsTable, Key: grantKey(userId, grantId), UpdateExpression: "SET refreshHash = :new, prevRefreshHash = :old, rotatedAt = :at, lastUsedAt = :at, expiresAt = :ttl", ConditionExpression: "refreshHash = :old", ExpressionAttributeValues: { ":new": { S: pair.refreshHash }, ":old": { S: oldHash }, ":at": { N: String(at) }, ":ttl": { N: String(Math.min(at + OAUTH_LIFETIMES.refresh, Number(grant.endsAt.N))) } } }));
      } catch (error) {
        if (error?.name !== "ConditionalCheckFailedException") throw error;
        return oauthError("invalid_grant", "This refresh token was just replaced. Use the new one."); // the other call won the race
      }
      return json(200, pair.body);
    }
    return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
  }

  async function revoke(event) {
    const presented = String(formOf(event).token || "");
    if (/^dsa_[a-f0-9]{64}$/.test(presented)) {
      await db.send(new DeleteItemCommand({ TableName: sessionsTable, Key: { sessionId: { S: hashKey("mcpaccess", presented) } } }));
    } else if (/^dsr_[a-f0-9]{64}$/.test(presented)) {
      // Any refresh token of a connection, current or already replaced, ends it (as reuse at the token endpoint does).
      const row = await getRow(hashKey("mcprefresh", presented));
      if (live(row, "mcp_refresh")) await deleteGrant(row.userId.S, row.grantId.S);
    }
    return { statusCode: 200, headers: open, body: "" }; // RFC 7009: the same answer whatever the token was
  }

  // Settings → Connected apps.
  async function connectedApps(event, method, path) {
    const origin = event.headers?.origin || event.headers?.Origin || "";
    const headers = cors(origin);
    if (!CONSENT_ORIGINS.has(origin)) return json(403, { error: "Open this from danzstak.com." }, headers);
    const userId = (await sessionOf(event))?.userId;
    if (!userId) return json(401, { error: "Sign in to DanzStak first." }, headers);
    if (method === "GET" && path === "/auth/connected-apps") {
      const apps = (await grantsOf(userId)).filter(item => item.type?.S === "mcp_grant" && Number(item.expiresAt?.N) > nowSeconds() && Number(item.endsAt?.N) > nowSeconds()).map(item => ({
        id: item.tourId.S, app: item.app?.S || "An AI app", host: item.host?.S || "", scopes: String(item.scope?.S || "").split(" ").filter(Boolean),
        connectedAt: new Date(Number(item.createdAt?.N || 0) * 1000).toISOString(), lastUsedAt: new Date(Number(item.lastUsedAt?.N || 0) * 1000).toISOString()
      })).sort((a, b) => b.connectedAt.localeCompare(a.connectedAt));
      return json(200, { apps }, headers);
    }
    if (method === "POST" && path === "/auth/connected-apps/revoke") {
      const id = String(formOf(event).id || "");
      if (!/^[a-f0-9]{32}$/.test(id)) return json(400, { error: "That app isn't connected." }, headers);
      await deleteGrant(userId, id);
      log("sigmund oauth", { route: "disconnect", outcome: "ok" });
      return json(200, { ok: true }, headers);
    }
    return json(405, { error: "Not allowed." }, headers);
  }

  // Ends every connection of an account: sign out other devices, sign out everywhere, a pause, account deletion.
  // Works whether sign-in is switched on or not, so nothing outlives those.
  async function disconnectAll(userId) {
    if (!userId) return 0;
    let ended = 0;
    for (const grant of await grantsOf(userId)) { await deleteGrant(userId, grant.tourId.S); ended += 1; }
    if (ended) log("sigmund oauth", { route: "disconnect_all", outcome: "ok", ended });
    return ended;
  }

  // For the signed-in tools (part B): who an access token belongs to, or null. The grant must still exist and the
  // account must not be paused or waiting to be deleted, so Disconnect and those end a token at once.
  async function checkBearer(event) {
    if (!enabled()) return null;
    const value = /^bearer\s+(dsa_[a-f0-9]{64})$/i.exec(String(event.headers?.authorization || event.headers?.Authorization || ""))?.[1];
    if (!value) return null;
    const row = await getRow(hashKey("mcpaccess", value));
    if (!live(row, "mcp_access") || row.aud?.S !== MCP_RESOURCE) return null;
    const grant = await getGrant(row.userId.S, row.grantId.S);
    if (!grant || grant.clientId?.S !== row.clientId?.S || await blocked(row.userId.S)) return null;
    return { userId: row.userId.S, grantId: row.grantId.S, clientId: row.clientId.S, scopes: row.scope.S.split(" ") };
  }

  async function handle(event, method, path) {
    if (!OAUTH_PATHS.includes(path) || !enabled()) return null;
    try {
      if (method === "GET" && path.startsWith("/.well-known/oauth-protected-resource")) return json(200, protectedResourceMetadata(), { ...open, "cache-control": "public, max-age=3600" });
      if (method === "GET" && path === "/.well-known/oauth-authorization-server") return json(200, authorizationServerMetadata(), { ...open, "cache-control": "public, max-age=3600" });
      if (method === "POST" && path === "/oauth/register") return await register(event);
      if (method === "GET" && path === "/oauth/authorize") return await authorize(event);
      if ((method === "GET" || method === "POST") && path === "/oauth/consent") return await consent(event, method);
      if (method === "POST" && path === "/oauth/token") return await token(event);
      if (method === "POST" && path === "/oauth/revoke") return await revoke(event);
      if (path.startsWith("/auth/connected-apps")) return await connectedApps(event, method, path);
      return oauthError("invalid_request", "That method isn't offered here.", 405);
    } catch (error) {
      log("sigmund oauth failed", { route: path, reason: error?.name || "Error" });
      return oauthError("temporarily_unavailable", "Try again in a minute.", 503);
    }
  }

  return { handle, checkBearer, disconnectAll };
}
