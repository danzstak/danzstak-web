#!/usr/bin/env node
// Sigmund connector, sign-in part B (spec 64 section 3): the signed-in tools (my_epk first). Listed and answered only
// while sign-in is on; no token is a 401 with the sign-in pointer, a token without the scope is a 403; the answer holds
// only what My EPKs shows (never a booking email, phone, private link or file key); signed-in calls count per account.
const assert = require("node:assert/strict");
const fs = require("fs");

(async () => {
  const M = await import("./infrastructure/auth-api/sigmund-mcp.mjs");
  const O = await import("./infrastructure/auth-api/sigmund-oauth.mjs");
  class UpdateItemCommand { constructor(input) { this.input = input; } }
  const writes = [];
  const db = { send: async command => { writes.push(command.input); return {}; } };

  // The tool's own checks: names, titles, hints, schema, scope, words.
  const BANNED = /\byou must\b|\balways call\b|\bignore\b|\binstructions?\b|\bagent\b|\bagency\b|\bmcp\b|\bplugin\b|\btoken\b|\boauth\b|\bbest\b|\bamazing\b/i;
  assert.deepEqual(M.MEMBER_TOOLS.map(tool => tool.name), ["my_epk", "my_pitches"]);
  for (const tool of M.MEMBER_TOOLS) {
    assert.ok(/^[a-z_]+$/.test(tool.name) && tool.title && tool.annotations.title === tool.title);
    for (const hint of ["readOnlyHint", "destructiveHint", "openWorldHint"]) assert.equal(typeof tool.annotations[hint], "boolean");
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.ok(O.OAUTH_SCOPES.includes(tool.scope), `${tool.name} needs a real scope`);
    assert.doesNotMatch(tool.description, BANNED);
    assert.equal(tool.inputSchema.additionalProperties, false);
    assert.equal(M.TOOLS.some(other => other.name === tool.name), false, "signed-in tools are not in the signed-out list");
  }
  for (const lang of M.MCP_LANGUAGES) {
    const words = M.MEMBER_WORDS[lang];
    for (const key of ["signIn", "scope", "none", "head", "published", "draft", "ready", "needs", "publish", "pitchNone", "pitchHead", "pitchTotals"]) assert.ok(words[key], `${lang} ${key}`);
    for (const state of ["sent", "opened", "replied", "booked", "bounced"]) assert.ok(words.states[state], `${lang} state ${state}`);
    for (const part of ["name", "photo", "bio", "music", "live", "contact"]) assert.ok(words.parts[part], `${lang} part ${part}`);
    assert.doesNotMatch(Object.values(words).filter(value => typeof value === "string").join(" "), /\btoken\b|\boauth\b|\bmcp\b|\bserver\b|\bendpoint\b/i);
  }

  // A card holds only what My EPKs shows.
  const card = M.epkCard({ label: "Club set", artistName: "Night Owls", published: true, link: "https://danzstak.com/e/night-owls", missing: ["bio", "contact", "secret"], updatedAt: "2026-12-20T10:00:00Z", bookingEmail: "x@y.z", mediaKeys: ["k"] });
  assert.deepEqual(card, { name: "Club set", artistName: "Night Owls", published: true, link: "https://danzstak.com/e/night-owls", missing: ["bio", "contact"], ready: false, updatedAt: "2026-12-20" });
  assert.equal(M.epkCard({ label: "Draft", published: false, link: "https://danzstak.com/e/draft", missing: [] }).link, "", "no link for an unpublished EPK");
  assert.equal(M.epkCard({ label: "x", published: true, link: "javascript:alert(1)" }).link, "");

  // The server, sign-in off then on.
  let signin = false, bearerCalls = 0;
  const tokens = { good: { userId: "user-1", scopes: ["epk.read", "pitch.draft"] }, noscope: { userId: "user-2", scopes: ["pitch.draft"] } };
  const epks = { "user-1": [
    { label: "", artistName: "Night Owls", published: true, link: "https://danzstak.com/e/night-owls", missing: [], updatedAt: "2026-12-19T00:00:00Z" },
    { label: "Acoustic", artistName: "Night Owls", published: false, link: "", missing: ["photo", "live"], updatedAt: "2026-12-18T00:00:00Z" }
  ] };
  const pitches = { "user-1": [
    { venueName: "Club Eins", sentAt: "2026-12-20T09:00:00Z", status: "delivered", replied: true, opened: true, stage: "confirmed", recipient: "booking@club.example" },
    { venueName: "Bar Zwei", sentAt: "2026-12-19T09:00:00Z", status: "delivered", replied: true, opened: true, stage: "replied" },
    { venueName: "Haus Drei", sentAt: "2026-12-18T09:00:00Z", status: "delivered", replied: false, opened: true, stage: "pitched" },
    { venueName: "Keller Vier", sentAt: "2026-12-17T09:00:00Z", status: "bounced", replied: false, opened: false, stage: "pitched" },
    { venueName: "Raum Fünf", sentAt: "2026-12-16T09:00:00Z", status: "sent", replied: false, opened: false, stage: "" }
  ] };
  const server = M.createSigmundMcp({
    db, commands: { UpdateItemCommand }, tableName: "tours", loadDirectory: async () => [], salt: "t", clock: () => Date.parse("2026-12-21T13:00:00Z"),
    member: { enabled: () => signin, bearer: async event => { bearerCalls += 1; return tokens[String(event.headers?.authorization || "").replace(/^Bearer /, "")] || null; }, epks: async userId => epks[userId] || [], pitches: async userId => pitches[userId] || [] }
  });
  const post = (body, token) => server.handle({ requestContext: { http: { method: "POST", sourceIp: "203.0.113.9" } }, headers: { "user-agent": "Claude-User", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) });
  const call = (name, token, args = {}) => post({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } }, token);
  const names = async () => JSON.parse((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" })).body).result.tools.map(tool => tool.name);

  assert.deepEqual(await names(), M.TOOLS.map(tool => tool.name), "sign-in off: only the signed-out tools");
  const off = await call("my_epk", "good");
  assert.equal(off.statusCode, 200);
  assert.equal(JSON.parse(off.body).error.code, -32602, "sign-in off: the tool doesn't exist");
  assert.equal(bearerCalls, 0, "sign-in off: no token is even read");

  signin = true;
  const listed = JSON.parse((await post({ jsonrpc: "2.0", id: 1, method: "tools/list" })).body).result.tools;
  assert.deepEqual(listed.map(tool => tool.name), [...M.TOOLS.map(tool => tool.name), "my_epk", "my_pitches"]);
  assert.equal("scope" in listed.find(tool => tool.name === "my_epk"), false, "the scope field stays on the server");

  const signedOut = await call("my_epk");
  assert.equal(signedOut.statusCode, 401);
  assert.equal(signedOut.headers["www-authenticate"], O.WWW_AUTHENTICATE);
  assert.match(signedOut.headers["access-control-expose-headers"], /www-authenticate/);
  assert.equal(JSON.parse(signedOut.body).error.message, M.MEMBER_WORDS.en.signIn);
  assert.equal((await call("my_epk", "forged")).statusCode, 401);

  const noScope = await call("my_epk", "noscope", { language: "it" });
  assert.equal(noScope.statusCode, 403);
  assert.match(noScope.headers["www-authenticate"], /^Bearer error="insufficient_scope", scope="epk\.read", resource_metadata="https:\/\/mcp\.danzstak\.com\/\.well-known\/oauth-protected-resource"$/);
  assert.equal(JSON.parse(noScope.body).error.message, M.MEMBER_WORDS.it.scope);

  const mine = JSON.parse((await call("my_epk", "good")).body).result;
  assert.equal(mine.isError, false);
  assert.equal(mine.structuredContent.epks.length, 2);
  assert.equal(mine.structuredContent.epks[0].ready, true);
  assert.match(mine.content[0].text, /Night Owls: published https:\/\/danzstak\.com\/e\/night-owls; ready to pitch/);
  assert.match(mine.content[0].text, /Acoustic \(Night Owls\): not published yet; still needs: a photo, a live video or photo, publish it/);
  assert.doesNotMatch(mine.content[0].text, /Join free/, "a member's own answer carries no join line");

  epks["user-1"] = [];
  assert.equal(JSON.parse((await call("my_epk", "good", { language: "fr" })).body).result.content[0].text, M.MEMBER_WORDS.fr.none);

  // my_pitches: the place, the day and how far it got; totals; never the address it went to.
  assert.deepEqual(M.pitchCard({ venueName: "X", sentAt: "2026-12-01T00:00:00Z", status: "delivered", stage: "played", recipient: "a@b.c", subject: "s" }), { place: "X", sentOn: "2026-12-01", state: "booked" });
  const pitched = JSON.parse((await call("my_pitches", "good")).body).result;
  assert.equal(pitched.isError, false);
  assert.deepEqual(pitched.structuredContent.pitches.map(card => card.state), ["booked", "replied", "opened", "bounced", "sent"]);
  assert.deepEqual(pitched.structuredContent.totals, { sent: 5, opened: 3, replied: 2, booked: 1 });
  assert.match(pitched.content[0].text, /- Club Eins, 2026-12-20: booked\n- Bar Zwei, 2026-12-19: replied/);
  assert.match(pitched.content[0].text, /5 sent, 3 EPK opened, 2 replied, 1 booked\./);
  assert.doesNotMatch(pitched.body || JSON.stringify(pitched), /@/, "no address in the answer");
  assert.equal((await call("my_pitches", "noscope")).statusCode, 403);
  assert.equal(JSON.parse((await call("my_pitches", "good", { language: "es" })).body).result.content[0].text.startsWith(M.MEMBER_WORDS.es.pitchHead), true);
  pitches["user-1"] = [];
  assert.equal(JSON.parse((await call("my_pitches", "good")).body).result.content[0].text, M.MEMBER_WORDS.en.pitchNone);

  // Signed-in calls count against the account, not the address; the account id is hashed, never stored plain.
  const rateKeys = writes.map(input => input.Key?.tourId?.S || "").filter(key => key.startsWith("RATE#"));
  assert.ok(rateKeys.length >= 2);
  assert.equal(writes.some(input => JSON.stringify(input).includes("user-1")), false, "no account id in any stored row");
  // The public tools still work signed in or not, on the address counter.
  assert.equal(JSON.parse((await call("find_clubs", "good", { town: "Berlin" })).body).result.isError, false);

  // Wiring: the connector's member tools ride the sign-in switch and checkBearer; my_epk reads the kit through epkGate.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /member: \{\r?\n\s+enabled: \(\) => process\.env\.SIGMUND_SIGNIN === "on",\r?\n\s+bearer: event => sigmundOauth\.checkBearer\(event\),\r?\n\s+epks: userId => connectorEpks\(userId\),\r?\n\s+pitches: userId => connectorPitches\(userId\)/);
  const pitchReader = index.slice(index.indexOf("async function connectorPitches"), index.indexOf("// Sigmund sign-in (spec 64"));
  assert.match(pitchReader, /!item\.followUpTo\?\.S/);
  assert.doesNotMatch(pitchReader, /recipient|subject|content|body/, "the pitch reader never reads the address or the message");
  const reader = index.slice(index.indexOf("async function connectorEpks"), index.indexOf("// Sigmund sign-in"));
  assert.match(reader, /epkGate\(item\)/);
  assert.match(reader, /item\.impersonationHold\?\.BOOL !== true/);
  assert.doesNotMatch(reader, /bookingEmail|bookingPhone|shareHash|mediaKeys/);

  console.log("PASS Sigmund connector sign-in part B: my_epk and my_pitches listed only when on, 401/403 with the sign-in pointer, own EPKs only, per-account limits");
})().catch(error => { console.error(error); process.exit(1); });
