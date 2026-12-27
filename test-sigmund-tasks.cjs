"use strict";
process.env.DANZSTAK_DACH_HOLD = "on"; // these checks cover the DACH hold, off by default since the lawyer said yes (19 Dec 2026); test-dach-open.cjs covers it off
// Admin → Sigmund (owner 13 Dec 2026: "i will need a place to prompt sigmund", "that should be in the admin ops"):
// - plain words become a task card (job, kinds, places, genres, count) without the model, and the model can't take a
//   rule away: an ask to send, to keep a person's details, to use a listing site or paid list, to collect email
//   addresses in Germany, Austria, Switzerland or Liechtenstein, or to find places to stay gets the rule and no card;
// - the cost line follows the finder's own prices and caps;
// - the short go (owner 13 Dec 2026, "all 3", yes to "go gather assets" starting with no card): words that say no more
//   than "go gather assets" come back marked go, without the model, and anything more gets the card; "verify all"
//   means 500 (owner 13 Dec 2026: "need to verify all assets");
// - /ops/sigmund: signed out 401, another site's page or a non-owner 403, a stale sign-in must sign in again before
//   Start, Pause, Resume, Cancel or the switch (reading words and pricing a card change nothing);
// - Start, Pause, Resume, Cancel and the switch each write an admin-log line in the same transaction; a repeat of the
//   same request is "Already done."; no more than 20 open tasks;
// - no answer carries an email address; the page, the router, the deploy and the smoke check are wired.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const S = await import("./infrastructure/auth-api/sigmund-tasks.mjs");
  const ORIGIN = "https://danzstak.com", OWNER = "11111111-1111-4111-8111-111111111111", MEMBER = "22222222-2222-4222-8222-222222222222";
  const NOW = Date.parse("2026-12-13T12:00:00Z");

  // --- The rules come first, whatever else the words say.
  const rules = {
    send: ["Send the release to 50 techno clubs in Lisbon", "email them all", "pitch every radio station in Ireland", "invite the promoters in Leeds"],
    person: ["find the bookers' names at clubs in Paris", "get the personal emails of editors in Rome", "who runs the record shops in Osaka"],
    list: ["copy the Indie Bible radio list", "use Duotrope for magazines", "buy a list of clubs in Spain", "scrape the Submission Grinder", "members-only list of outlets"],
    dach: ["find email addresses for clubs in Berlin", "collect contacts for radio in Austria", "get emails of record shops in Zürich"],
    lodging: ["find hotels near clubs in Madrid", "hostels in Lisbon", "places to stay in Porto"]
  };
  for (const [rule, asks] of Object.entries(rules)) for (const ask of asks) assert.equal(S.askRule(ask), rule, `"${ask}" breaks the ${rule} rule`);
  for (const ask of ["techno clubs in Lisbon", "50 record shops in Osaka", "check every radio row in Ireland again", "follow links from the clubs you found in Mexico City", "find clubs in Berlin", "promoters who invite guest DJs in Leeds", "pitch-black techno clubs in Turin", "Blast Radio and other stations in Cork"]) assert.equal(S.askRule(ask), "", `"${ask}" breaks no rule`);
  for (const rule of Object.keys(rules)) assert.match(S.RULES[rule], /\w/, `the ${rule} rule has words`);

  // --- The plain reader: the spec's examples.
  assert.deepEqual(S.readAsk("techno clubs in Lisbon"), { job: "find", kinds: ["club"], places: ["Lisbon"], genres: ["techno"], count: 50 });
  assert.deepEqual(S.readAsk("50 record shops in Osaka"), { job: "find", kinds: ["record_shop"], places: ["Osaka"], genres: [], count: 50 });
  assert.deepEqual(S.readAsk("check every radio row in Ireland again"), { job: "check", kinds: ["radio"], places: ["Ireland"], genres: [], count: 500 }, "every: the most a check takes");
  assert.deepEqual(S.readAsk("follow links from the clubs you found in Mexico City"), { job: "links", kinds: ["club"], places: ["Mexico City"], genres: [], count: 30 });
  assert.deepEqual(S.readAsk("Find 120 house and disco promoters and clubs in Lisbon, Porto and Madrid"), { job: "find", kinds: ["promoter", "club"].sort((a, b) => S.TASK_KINDS.indexOf(a) - S.TASK_KINDS.indexOf(b)), places: ["Lisbon", "Porto", "Madrid"], genres: ["house", "disco"], count: 120 });
  assert.deepEqual(S.readAsk("zines and blogs in Glasgow that cover drum and bass").genres, ["drum and bass"]);
  assert.deepEqual(S.readAsk("radio stations in Leeds").kinds, ["radio"]);
  assert.deepEqual(S.readAsk("find places").kinds, S.TASK_KINDS, "no kind named: every kind");
  assert.equal(S.readAsk("find 9999 clubs in Oslo").count, 500, "a count over 500 is cut to 500");

  // Short asks (owner 13 Dec 2026: "go gather assets" gets what's in the asset row in Admin): every kind on the Our
  // assets row, everywhere, the default count. Words that say no more than that are the short go: no card, it starts.
  const totals = await import("./infrastructure/auth-api/asset-totals.mjs");
  assert.deepEqual([...S.TASK_KINDS], [...totals.ASSET_KINDS], "the task kinds are the Our assets row");
  const gather = { job: "find", kinds: [...S.TASK_KINDS], places: [], genres: [], count: 50 };
  for (const ask of ["go gather assets", "Go gather assets.", "gather assets", "go get assets", "collect assets", "hunt for assets", "go gather assets again", "gather assets around the world", "gather assets everywhere"]) assert.deepEqual(S.readAsk(ask), gather, `"${ask}" is every kind, everywhere`);
  assert.equal(S.askRule("go gather assets"), "", "a short ask breaks no rule");
  assert.deepEqual(S.readAsk("gather 200 assets in Spain and Portugal"), { ...gather, places: ["Spain", "Portugal"], count: 200 });
  assert.deepEqual(S.readAsk("go gather record shop assets").kinds, ["record_shop"], "a kind named narrows it");
  for (const ask of ["go gather assets", "Go gather assets.", "gather assets", "go get assets", "collect assets", "hunt for assets", "go gather assets again", "gather assets around the world", "gather assets everywhere", "Sigmund, go gather assets!", "ok go gather all the assets now"]) assert.equal(S.isGoAsk(ask), true, `"${ask}" starts at once`);
  for (const ask of ["go gather assets in Lisbon", "go gather record shop assets", "go gather 20 assets", "go gather techno assets", "go gather assets but skip the UK", "go gather assets and send them", "go gather assets and keep the bookers' emails", "check assets", "follow links from assets", "", "assets"]) assert.equal(S.isGoAsk(ask), false, `"${ask}" gets the card`);
  // "Verify all" (owner 13 Dec 2026: "need to verify all assets"): a check of the most a task takes; a number still wins.
  assert.deepEqual(S.readAsk("verify all assets"), { job: "check", kinds: [...S.TASK_KINDS], places: [], genres: [], count: S.TASK_LIMITS.countMax });
  assert.equal(S.readAsk("check every promoter in Ireland").count, S.TASK_LIMITS.countMax);
  assert.equal(S.readAsk("verify all 30 radio rows").count, 30, "a number named wins over all");
  assert.equal(S.readAsk("check the clubs").count, S.DEFAULT_COUNT.check, "no all: the default check");
  assert.equal(S.readAsk("find all clubs in Oslo").count, S.DEFAULT_COUNT.find, "all only widens a check, never a search");
  // Places saved with no website (docs/sigmund-training/finder.md Part 4c): a site task, 5 deep searches a place (owner
  // 13 Dec 2026: "do deep searches", "atleast 5 of the,", "dig deep").
  assert.deepEqual(S.readAsk("find the websites of the clubs in Oslo"), { job: "site", kinds: ["club"], places: ["Oslo"], genres: [], count: S.DEFAULT_COUNT.site });
  assert.deepEqual(S.readAsk("find websites for all places without one"), { job: "site", kinds: [...S.TASK_KINDS], places: [], genres: [], count: S.SITE_COUNT_MAX }, "all: 120 places, 600 searches");
  assert.deepEqual(S.readAsk("clubs in Lisbon with no website").places, ["Lisbon"], "the words after the town are not a place");
  assert.equal(S.readAsk("check clubs in Oslo without a website").job, "site", "a row with no website is given one first");
  assert.equal(S.readAsk("find clubs with websites in Oslo").job, "find", "places that have websites: a find");
  assert.equal(S.isGoAsk("go find the websites"), false, "a site task always gets the card");

  // --- Cards: anything odd is cleaned; a place can't carry an address or a link.
  const card = S.normalizeCard({ job: "send", kinds: ["club", "hotel", "club"], places: ["Lisbon", "bookings@club.example", "https://club.example", " Porto ", "Lisbon"], genres: ["Techno", "<b>x</b>"], count: -4 });
  assert.equal(card.job, "find"); assert.deepEqual(card.kinds, ["club"]); assert.deepEqual(card.places, ["Lisbon", "Porto"]); assert.equal(card.count, 50);
  assert.ok(card.genres.every(genre => !/[<>]/.test(genre)), "no markup in a genre");
  assert.equal(S.normalizeCard({ places: Array.from({ length: 40 }, (_, i) => `City ${i}`) }).places.length, S.TASK_LIMITS.places);
  assert.equal(S.normalizeCard({ places: ["x".repeat(200)] }).places[0].length, S.TASK_LIMITS.place);
  // A word for everywhere is not a place (17 Dec: the model's card had places ["everywhere"], and the task searched
  // "music magazine everywhere" 3 times and was used up). No places means everywhere, by the finder's lanes and towns.
  for (const word of ["everywhere", "Everywhere.", "worldwide", "the world", "the whole world", "all over the world", "around the world", "Global", "internationally", "anywhere", "every country", "all cities", "every where"]) assert.equal(S.isEverywhere(word), true, `"${word}" means everywhere`);
  for (const place of ["Lisbon", "Paris", "World's End", "Globe Theatre", "Everywhere Records"]) assert.equal(S.isEverywhere(place), false, `"${place}" is a place`);
  assert.deepEqual(S.normalizeCard({ places: ["everywhere", "Paris", "worldwide", "Everywhere."] }).places, ["Paris"]);
  const everywhereCard = S.normalizeCard({ job: "find", kinds: ["outlet"], places: ["everywhere"], genres: [], count: 5 });
  assert.deepEqual(everywhereCard.places, [], "the 17 Dec card: no places");
  assert.equal(S.taskCost(everywhereCard).searches, 5, "priced as everywhere (one search for each place asked for), not as one town named \"everywhere\" (3)");
  assert.deepEqual(S.readAsk("find 20 radio stations worldwide").places, [], "the plain reader keeps no place for \"worldwide\" either");

  // --- Cost: the finder's own prices; a check costs nothing but runs.
  assert.deepEqual(S.taskCost({ job: "find", kinds: ["club"], places: ["Lisbon"], genres: ["techno"], count: 50 }), { searches: 3, calls: 15, pages: 0, usd: 0.05, runs: 1 });
  assert.deepEqual(S.taskCost({ job: "find", kinds: ["club", "promoter"], places: ["Lisbon", "Porto", "Madrid"], genres: [], count: 50 }), { searches: 18, calls: 90, pages: 0, usd: 0.27, runs: 1 });
  assert.deepEqual(S.taskCost({ job: "check", kinds: ["radio"], places: ["Ireland"], genres: [], count: 100 }), { searches: 0, calls: 0, pages: 100, usd: 0, runs: 5 });
  assert.deepEqual(S.taskCost({ job: "links", kinds: ["club"], places: [], genres: [], count: 30 }), { searches: 0, calls: 30, pages: 30, usd: 0.06, runs: 2 });
  assert.deepEqual(S.taskCost({ job: "site", kinds: ["club"], places: ["Oslo"], genres: [], count: 100 }), { searches: 500, calls: 0, pages: 100, usd: 2.5, runs: 17 }, "a site task: 5 searches a place, no model call");
  assert.equal(S.normalizeCard({ job: "site", count: 500 }).count, S.SITE_COUNT_MAX, "one site task never searches more than 600 times");
  assert.deepEqual(S.taskCost(gather), { searches: 50, calls: 250, pages: 0, usd: 0.75, runs: 2 }, "everywhere: one search for each place asked for");
  assert.deepEqual(S.taskCost({ ...gather, count: 5 }).searches, 15, "at least three searches a kind");
  assert.equal(S.taskCost({ job: "find", kinds: [...S.TASK_KINDS], places: Array.from({ length: 20 }, (_, i) => `c${i}`), genres: Array.from({ length: 10 }, (_, i) => `g${i}`), count: 500 }).searches, S.TASK_LIMITS.searches, "a huge card is capped");
  assert.ok(S.TASK_RUN.searches * 2 <= 60 && S.TASK_RUN.verify * 2 <= 40 && S.TASK_RUN.links * 2 <= 30, "a task takes at most half a finder run");
  assert.deepEqual(S.DAY_CAPS, { brave: 400, usd: 3 }, "the finder's day caps");

  // --- An in-memory sessions table (sessionId) and Tours table (userId, tourId), enough for Get and TransactWrite.
  const sessions = new Map(), tours = new Map(), memory = new Map(), sent = []; // memory: his own table, DANZSTAK-Sigmund
  class GetItemCommand { constructor(input) { this.input = input; this.kind = "get"; } }
  class TransactWriteItemsCommand { constructor(input) { this.input = input; this.kind = "transact"; } }
  const keyOf = (table, item) => table === "DANZSTAK-Sessions" ? item.sessionId.S : table === "DANZSTAK-Sigmund" ? `${item.pk.S}|${item.sk.S}` : `${item.userId.S}|${item.tourId.S}`;
  const store = table => table === "DANZSTAK-Sessions" ? sessions : table === "DANZSTAK-Sigmund" ? memory : tours;
  let failNext = null;
  const db = {
    async send(command) {
      sent.push(command);
      if (failNext && (!failNext.on || failNext.on === command.kind)) { const error = failNext; failNext = null; throw error; }
      if (command.kind === "get") return { Item: store(command.input.TableName).get(keyOf(command.input.TableName, command.input.Key)) };
      const reasons = command.input.TransactItems.map(entry => {
        if (entry.Put) {
          const { TableName, Item, ConditionExpression } = entry.Put, found = store(TableName).get(keyOf(TableName, Item));
          if (ConditionExpression === "attribute_not_exists(tourId)" || ConditionExpression === "attribute_not_exists(sessionId)") return found ? "ConditionalCheckFailed" : "None";
          if (ConditionExpression === "attribute_not_exists(sessionId) OR #at < :since") return found && !(found.at.S < entry.Put.ExpressionAttributeValues[":since"].S) ? "ConditionalCheckFailed" : "None";
          if (ConditionExpression === "version = :v") return found?.version?.N === entry.Put.ExpressionAttributeValues[":v"].N ? "None" : "ConditionalCheckFailed";
        }
        if (entry.Update?.ConditionExpression?.includes("securityAnswers")) {
          const kept = store(entry.Update.TableName).get(keyOf(entry.Update.TableName, entry.Update.Key))?.securityAnswers?.S, was = entry.Update.ExpressionAttributeValues[":b"]?.S;
          return kept === was ? "None" : "ConditionalCheckFailed";
        }
        return "None";
      });
      if (reasons.some(reason => reason !== "None")) { const error = new Error("cancelled"); error.name = "TransactionCanceledException"; error.CancellationReasons = reasons.map(Code => ({ Code })); throw error; }
      for (const entry of command.input.TransactItems) {
        if (entry.Put) store(entry.Put.TableName).set(keyOf(entry.Put.TableName, entry.Put.Item), entry.Put.Item);
        if (entry.Update) {
          const id = keyOf(entry.Update.TableName, entry.Update.Key), item = { ...(store(entry.Update.TableName).get(id) || entry.Update.Key) }, values = entry.Update.ExpressionAttributeValues;
          if (/securityAnswers = :a/.test(entry.Update.UpdateExpression)) { item.securityAnswers = values[":a"]; store(entry.Update.TableName).set(id, item); continue; }
          item.finderEnabled = values[":on"]; item.switchedAt = values[":at"]; item.switchedBy = values[":by"];
          store(entry.Update.TableName).set(id, item);
        }
      }
      return {};
    }
  };
  let session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 }, clock = NOW, n = 0, model = null, modelCalls = 0, runFails = false;
  const runs = []; // Run now: the events handed to the finder's function
  const tasks = S.createSigmundTasks({
    db, commands: { GetItemCommand, TransactWriteItemsCommand }, tableName: "DANZSTAK-Sessions", logTable: "DANZSTAK-Tours",
    authenticate: async () => session, isOwner: async userId => userId === OWNER,
    corsHeaders: origin => ({ "content-type": "application/json", ...(origin === ORIGIN ? { "access-control-allow-origin": origin } : {}) }),
    allowedOrigins: new Set([ORIGIN]), llm: async () => model, runFinder: async event => { if (runFails) throw new Error("throttled"); runs.push(event); }, randomId: () => (++n).toString(16).padStart(12, "a"), clock: () => clock
  });
  const event = (method, { body, origin = ORIGIN } = {}) => ({ requestContext: { http: { method } }, rawPath: "/ops/sigmund", headers: { origin }, body: body === undefined ? undefined : JSON.stringify(body) });
  const call = (method, options) => tasks.handle(event(method, options), method, "/ops/sigmund");
  const json = response => JSON.parse(response.body || "{}");
  const noAddress = response => assert.ok(!/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(response.body || ""), "no answer carries an email address");
  let req = 0;
  const rid = () => `req-${String(++req).padStart(8, "0")}`;

  assert.equal(await tasks.handle(event("GET"), "GET", "/ops/ads"), null, "other paths are not this module's");

  // --- Who may use it.
  session = null;
  assert.equal((await call("GET")).statusCode, 401, "signed out: 401");
  session = { userId: MEMBER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("GET")).statusCode, 403, "a member: 403");
  assert.equal((await call("POST", { body: { action: "ask", text: "clubs in Lisbon" } })).statusCode, 403, "a member can't ask");
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("GET", { origin: "https://evil.example" })).statusCode, 403, "another site's page: 403");
  assert.equal((await call("DELETE")).statusCode, 405);

  // --- Empty state.
  let status = await call("GET");
  assert.equal(status.statusCode, 200);
  assert.equal(status.headers["cache-control"], "no-store");
  let data = json(status);
  assert.equal(data.enabled, false, "the finder starts switched off");
  assert.equal(data.lastRun, null);
  assert.equal(data.brandRun, null, "no lookalike check yet");
  assert.deepEqual(data.today, { searches: 0, usd: 0, caps: { brave: 400, usd: 3 } });
  assert.deepEqual(data.tasks, []);

  // --- Ask: the plain reader without a model; the rules without a card.
  let answer = await call("POST", { body: { action: "ask", text: "Find 50 techno clubs in Lisbon and Porto" } });
  assert.equal(answer.statusCode, 200);
  data = json(answer);
  assert.deepEqual(data.card, { job: "find", kinds: ["club"], places: ["Lisbon", "Porto"], genres: ["techno"], count: 50 });
  assert.equal(data.by, "reader");
  assert.deepEqual(data.cost, S.taskCost(data.card));
  answer = await call("POST", { body: { action: "ask", text: "Send the release to clubs in Lisbon" } });
  assert.equal(answer.statusCode, 200); assert.equal(json(answer).rule, "send"); assert.equal(json(answer).card, undefined, "a broken rule gets no card");
  assert.equal((await call("POST", { body: { action: "ask", text: "   " } })).statusCode, 400, "an empty ask");
  // The short go: marked go, priced, and no model read even when one is there.
  model = { async complete() { modelCalls += 1; return { json: { job: "find", kinds: ["club"], places: ["Oslo"], genres: [], count: 3, rule: "none" } }; } };
  const callsBefore = modelCalls;
  data = json(await call("POST", { body: { action: "ask", text: "go gather assets" } }));
  assert.equal(data.go, true, "the short go is marked go");
  assert.deepEqual(data.card, { job: "find", kinds: [...S.TASK_KINDS], places: [], genres: [], count: 50 });
  assert.deepEqual(data.cost, S.taskCost(data.card));
  assert.equal(modelCalls, callsBefore, "the short go needs no model");
  data = json(await call("POST", { body: { action: "ask", text: "go gather assets in Oslo" } }));
  assert.equal(data.go, undefined, "anything more gets the card"); assert.equal(modelCalls, callsBefore + 1);
  model = null; modelCalls = 0;

  // The model reads when it can, but its card is cleaned and it can only add a rule.
  model = { async complete(request) { modelCalls += 1; assert.match(request.user, /<ask>/); assert.equal(request.purpose, "extract"); return { json: { job: "find", kinds: ["club", "promoter"], places: ["Lisbon", "x@y.example"], genres: [], count: 0, rule: "none" } }; } };
  data = json(await call("POST", { body: { action: "ask", text: "techno clubs and crews in Lisbon" } }));
  assert.equal(modelCalls, 1); assert.equal(data.by, "model");
  assert.deepEqual(data.card.places, ["Lisbon"], "an address the model left in a place is dropped");
  assert.deepEqual(data.card.genres, ["techno"], "the reader fills what the model left empty");
  assert.equal(data.card.count, 50);
  model = { async complete() { return { json: { job: "find", kinds: ["outlet"], places: ["everywhere"], genres: [], count: 5, rule: "none" } }; } };
  data = json(await call("POST", { body: { action: "ask", text: "go find news outlets to add to the dbase" } }));
  assert.deepEqual(data.card, { job: "find", kinds: ["outlet"], places: [], genres: [], count: 5 }, "\"everywhere\" from the model is no place");
  assert.equal(data.cost.searches, 5);
  model = { async complete() { return { json: { job: "find", kinds: ["club"], places: ["Lisbon"], genres: [], count: 10, rule: "send" } }; } };
  data = json(await call("POST", { body: { action: "ask", text: "clubs in Lisbon, write to each" } }));
  assert.equal(data.rule, "send", "the model can add a rule");
  model = { async complete() { throw new Error("down"); } };
  data = json(await call("POST", { body: { action: "ask", text: "50 record shops in Osaka" } }));
  assert.equal(data.by, "reader", "the reader stands in when the model fails");
  model = { async complete() { modelCalls += 1; return { json: { job: "find", kinds: ["club"], places: ["Berlin"], genres: [], count: 5, rule: "none" } }; } };
  const before = modelCalls;
  data = json(await call("POST", { body: { action: "ask", text: "email addresses for clubs in Berlin" } }));
  assert.equal(data.rule, "dach"); assert.equal(modelCalls, before, "a rule found in the words never reaches the model");
  model = null;

  // Price changes nothing and needs no fresh sign-in.
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 3600 };
  data = json(await call("POST", { body: { action: "price", card: { job: "check", kinds: ["radio"], places: ["Ireland"], count: 100 } } }));
  assert.deepEqual(data.cost, { searches: 0, calls: 0, pages: 100, usd: 0, runs: 5 });
  const writes = sent.filter(command => command.kind === "transact").length;
  assert.equal(writes, 0, "asking and pricing write nothing");

  // --- Owner 18 Dec 2026: Admin works until he signs out: an older sign-in (still signed in) is never asked to sign in again; a bad request id still stops every action.
  const good = { job: "find", kinds: ["club"], places: ["Lisbon"], genres: ["techno"], count: 50 };
  for (const body of [{ action: "start", card: good }, { action: "pause", id: "aaaaaaaaaaa1" }, { action: "switch", on: true }, { action: "connector", name: "web-search", on: false }]) {
    const answer = await call("POST", { body: { ...body, requestId: "bad id" } });
    assert.notEqual(json(answer).reauthenticationRequired, true, body.action); assert.notEqual(answer.statusCode, 403, body.action);
  }
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("POST", { body: { action: "start", card: good, requestId: "bad id" } })).statusCode, 400, "a request id is required");
  let refused = await call("POST", { body: { action: "start", card: { ...good, places: ["Lisbon hotels"] }, requestId: rid() } });
  assert.equal(refused.statusCode, 422, "a rule in the card's own places is refused at Start"); assert.equal(json(refused).rule, "lodging");

  // --- Start: the task and its log line in one transaction.
  const startId = rid();
  let started = await call("POST", { body: { action: "start", card: good, text: "Find 50 techno clubs in Lisbon", requestId: startId } });
  assert.equal(started.statusCode, 200, started.body);
  const task = json(started).task;
  assert.match(task.id, /^[a-f0-9]{12}$/); assert.equal(task.status, "waiting"); assert.deepEqual(task.card, good); assert.deepEqual(task.cost, S.taskCost(good));
  let last = sent[sent.length - 1];
  assert.equal(last.kind, "transact"); assert.equal(last.input.TransactItems.length, 2, "task and log line together");
  const line = tours.get(`ops-log|sigmund#${startId}`);
  assert.equal(line.action.S, "sigmund_task_start"); assert.equal(line.product.S, task.id); assert.equal(line.by.S, OWNER); assert.equal(line.note.S, "Find 50 techno clubs in Lisbon");
  assert.equal(json(await call("POST", { body: { action: "start", card: good, requestId: startId } })).error, "Already done.", "the same request twice: one task");
  data = json(await call("GET"));
  assert.equal(data.tasks.length, 1); assert.equal(data.tasks[0].id, task.id);

  // --- Pause, Resume, Cancel; a finished task can't change.
  const act = async (action, id = task.id) => call("POST", { body: { action, id, requestId: rid() } });
  assert.equal(json(await act("pause")).task.status, "paused");
  assert.equal((await act("pause")).statusCode, 409, "a paused task can't pause");
  assert.equal(json(await act("resume")).task.status, "waiting");
  assert.equal((await act("resume", "bbbbbbbbbbbb")).statusCode, 404);
  assert.equal((await act("resume", "../../x")).statusCode, 400);
  assert.equal(json(await act("cancel")).task.status, "cancelled");
  assert.equal((await act("resume")).statusCode, 409, "a cancelled task stays cancelled");
  const actions = [...tours.values()].map(item => item.action.S).sort();
  assert.deepEqual(actions, ["sigmund_task_cancel", "sigmund_task_pause", "sigmund_task_resume", "sigmund_task_start"]);

  // --- Someone else changed the tasks in between: the version guard reads again once.
  const stored = sessions.get(S.TASKS_ID);
  failNext = Object.assign(new Error("cancelled"), { on: "transact", name: "TransactionCanceledException", CancellationReasons: [{ Code: "ConditionalCheckFailed" }, { Code: "None" }] });
  started = await call("POST", { body: { action: "start", card: json(await call("POST", { body: { action: "ask", text: "go gather assets" } })).card, text: "go gather assets", requestId: rid() } });
  assert.equal(started.statusCode, 200, "a version clash is read again and tried once more");
  assert.deepEqual(json(started).task.card, gather, "\"go gather assets\" starts as asked: every kind, everywhere");
  assert.equal(Number(sessions.get(S.TASKS_ID).version.N), Number(stored.version.N) + 1);

  // --- No more than 20 open tasks.
  for (let i = 0; i < S.TASK_LIMITS.open - 1; i += 1) assert.equal((await call("POST", { body: { action: "start", card: { ...good, places: [`City ${i}`] }, requestId: rid() } })).statusCode, 200);
  const full = await call("POST", { body: { action: "start", card: good, requestId: rid() } });
  assert.equal(full.statusCode, 409); assert.match(json(full).error, /20 open tasks/);

  // --- Finished tasks are trimmed to the newest; open ones always stay.
  const openNow = json(await call("GET")).tasks.filter(item => S.OPEN_STATUSES.includes(item.status)).length;
  await act("cancel", json(await call("GET")).tasks[0].id);
  for (let i = 0; i < S.TASK_LIMITS.kept; i += 1) {
    clock += 1000;
    const made = json(await call("POST", { body: { action: "start", card: { ...good, places: [`Town ${i}`] }, requestId: rid() } })).task;
    await act("cancel", made.id);
  }
  data = json(await call("GET"));
  assert.equal(data.tasks.length, S.TASK_LIMITS.kept, "no more than 60 tasks are kept");
  assert.equal(data.tasks.filter(item => S.OPEN_STATUSES.includes(item.status)).length, openNow - 1, "every open task stays");
  assert.equal(data.tasks[0].card.places[0], `Town ${S.TASK_LIMITS.kept - 1}`, "the newest finished task stays");

  // --- "Was this you?" (SIGMUND-CHECK-HONEST): only a line the last check asked about, by its own marks; the answer shows at once and is logged.
  {
    const id = "a".repeat(32), before = sessions.get(S.SETTINGS_ID), ask = body => call("POST", { body: { action: "security_answer", requestId: rid(), ...body } });
    sessions.set(S.SETTINGS_ID, { sessionId: { S: S.SETTINGS_ID }, securityLast: { S: JSON.stringify({ date: "2026-12-27", at: "2026-12-27T15:20:00Z", red: 0, amber: 1, green: 5, lines: [{ area: "aws", check: "secrets", state: "amber", note: "ASK", count: 1, names: ["danzstak/meta/app-key"], ids: [id] }] }) } });
    for (const body of [{ check: "secrets", ids: ["b".repeat(32)], yes: true }, { check: "iam-users", ids: [id], yes: true }, { check: "secrets", ids: [id], yes: "yes" }, { check: "secrets", ids: [id, id], yes: true }]) assert.equal((await ask(body)).statusCode, 400, JSON.stringify(body));
    assert.equal((await ask({ check: "secrets", ids: [id], yes: true })).statusCode, 200);
    const security = json(await call("GET")).security; assert.equal(security.lines[0].state, "green"); assert.equal(security.lines[0].note, "YOU"); assert.equal(security.amber, 0); assert.equal(security.green, 6);
    assert.ok([...tours.values()].some(item => item.action.S === "sigmund_security_yes" && item.note.S === "secrets"));
    assert.equal((await ask({ check: "secrets", ids: [id], yes: false })).statusCode, 200); assert.equal(json(await call("GET")).security.red, 1, "a changed mind counts");
    if (before) sessions.set(S.SETTINGS_ID, before); else sessions.delete(S.SETTINGS_ID);
  }

  // --- The switch: the finder's own setting, with a log line.
  const switched = await call("POST", { body: { action: "switch", on: true, requestId: rid() } });
  assert.equal(switched.statusCode, 200); assert.equal(json(switched).enabled, true);
  // Part 3b: the switch is settings / switch in his own table, written whole; who did it is a role there, and the
  // account only in the admin log. Nothing is written on ops#sigmund any more.
  const M = await import("./infrastructure/auth-api/sigmund-memory-table.mjs");
  assert.equal(S.MEMORY_TABLE, M.MEMORY_TABLE, "the same table as his memory's");
  assert.deepEqual(S.SWITCH_KEY, M.keys.settingsSwitch(), "the same key as his memory's switch");
  const onItem = memory.get("settings|switch");
  assert.equal(onItem.finderEnabled.BOOL, true);
  assert.equal(onItem.by.S, "owner", "a role, never a person's account, in his memory");
  assert.ok(!JSON.stringify(onItem).includes(OWNER));
  assert.doesNotThrow(() => M.guardItem(M.unmarshal(onItem)), "the switch passes his memory's guard");
  assert.deepEqual(M.unmarshal(onItem), M.switchItem({ enabled: true, at: M.unmarshal(onItem).at, by: "owner" }), "the same item his memory builds");
  assert.ok(!sessions.has(S.SETTINGS_ID), "nothing written on the old switch");
  assert.equal(json(await call("GET")).enabled, true, "status reads the new switch");
  assert.ok([...tours.values()].some(item => item.action.S === "sigmund_on"));
  assert.equal((await call("POST", { body: { action: "switch", on: "yes", requestId: rid() } })).statusCode, 400);
  await call("POST", { body: { action: "switch", on: false, requestId: rid() } });
  assert.equal(memory.get("settings|switch").finderEnabled.BOOL, false);
  sessions.set(S.SETTINGS_ID, { sessionId: { S: S.SETTINGS_ID }, finderEnabled: { BOOL: true } });
  assert.equal(json(await call("GET")).enabled, false, "the old switch on ops#sigmund turns nothing on");

  // --- His connectors (finder.md Part 8): status shows each one; the owner switches one at a time, logged, in his table.
  const C = await import("./infrastructure/auth-api/sigmund-connectors.mjs");
  const conShown = json(await call("GET")).connectors;
  assert.deepEqual(conShown, C.connectorStates(), "nothing written yet: every connector at its start value");
  assert.deepEqual(conShown.map(item => item.name), C.CONNECTOR_NAMES);
  const conOff = await call("POST", { body: { action: "connector", name: "web-search", on: false, requestId: rid() } });
  assert.equal(conOff.statusCode, 200);
  assert.deepEqual(json(conOff).connector, { name: "web-search", on: false, at: json(conOff).connector.at, locked: false });
  const conItem = memory.get("settings|connector#web-search");
  assert.equal(conItem.on.BOOL, false);
  assert.equal(conItem.by.S, "owner", "a role in his memory, never the account");
  assert.ok(!JSON.stringify(conItem).includes(OWNER));
  assert.deepEqual(Object.keys(conItem).sort(), ["at", "by", "on", "pk", "sk"], "on, when and who: never a key");
  assert.deepEqual(M.unmarshal(conItem), M.connectorItem({ name: "web-search", on: false, at: M.unmarshal(conItem).at, by: "owner" }), "the same item his memory builds");
  assert.doesNotThrow(() => M.guardItem(M.unmarshal(conItem)));
  const conLog = [...tours.values()].find(item => item.action.S === "sigmund_connector_off");
  assert.ok(conLog, "the admin log keeps who and when");
  assert.equal(conLog.note.S, "web-search", "and which connector");
  const afterOff = json(await call("GET")).connectors.find(item => item.name === "web-search");
  assert.equal(afterOff.on, false); assert.equal(afterOff.at, json(conOff).connector.at);
  const conOn = await call("POST", { body: { action: "connector", name: "web-search", on: true, requestId: rid() } });
  assert.equal(json(conOn).connector.on, true);
  assert.ok([...tours.values()].some(item => item.action.S === "sigmund_connector_on" && item.note.S === "web-search"));
  assert.equal(json(await call("GET")).connectors.find(item => item.name === "web-search").on, true);
  const locked = await call("POST", { body: { action: "connector", name: "google-places", on: true, requestId: rid() } });
  assert.equal(locked.statusCode, 409); assert.equal(json(locked).error, "This one stays off.");
  assert.ok(!memory.has("settings|connector#google-places"), "a locked connector is never written");
  for (const body of [{ name: "gmail", on: true }, { name: "web", on: "yes" }, { name: "", on: true }, { on: false }]) {
    assert.equal((await call("POST", { body: { action: "connector", ...body, requestId: rid() } })).statusCode, 400, JSON.stringify(body));
  }
  const repeatId = rid();
  await call("POST", { body: { action: "connector", name: "judge", on: false, requestId: repeatId } });
  const repeat = await call("POST", { body: { action: "connector", name: "judge", on: true, requestId: repeatId } });
  assert.equal(repeat.statusCode, 409, "the same request twice is done once");
  assert.equal(memory.get("settings|connector#judge").on.BOOL, false, "and the second never lands");
  await call("POST", { body: { action: "connector", name: "judge", on: true, requestId: rid() } });
  session = { userId: MEMBER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("POST", { body: { action: "connector", name: "web", on: false, requestId: rid() } })).statusCode, 403, "only the owner");
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.ok(!memory.has("settings|connector#web"));
  // The Auth API may read and write that one item in his table and the outreach partition (SIGMUND-BACKLINKS), and
  // nothing else there (aws-deploy-auth-api.ps1).
  const deployScript = require("node:fs").readFileSync("aws-deploy-auth-api.ps1", "utf8").replace(/\r\n/g, "\n");
  const grant = (deployScript.split('Sid = "SigmundSwitch"')[1] || "").split("\n      }")[0];
  assert.match(grant, /Action = @\("dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query", "dynamodb:TransactWriteItems"\)/, "read the switch, write it whole in the logged transaction; the outreach drafts and counts");
  assert.match(grant, /Resource = "arn:aws:dynamodb:us-west-1:\$\(\$identity\.Account\):table\/DANZSTAK-Sigmund"\n/);
  assert.match(grant, /Condition = @\{ "ForAllValues:StringEquals" = @\{ "dynamodb:LeadingKeys" = @\("settings", "outreach"\) \} \}/, "only the settings and outreach partitions");
  assert.ok(!/DeleteItem|Scan|BatchGetItem|BatchWriteItem/.test(grant), "no other way into his memory");
  // The one delete: a failed outreach send gives its asked marker back, in the outreach partition only.
  const putBack = (deployScript.split('Sid = "SigmundOutreachPutBack"')[1] || "").split("\n      }")[0];
  assert.match(putBack, /Action = @\("dynamodb:DeleteItem"\)/);
  assert.match(putBack, /"dynamodb:LeadingKeys" = @\("outreach"\)/, "deletes only in the outreach partition, never settings or his memory");

  // --- Run now (finder.md Part 4): one run at once, the manual event, only while he is switched on, at most once in 15
  // minutes, with an admin-log line. The finder keeps its own run and day caps.
  const runNow = () => call("POST", { body: { action: "run", requestId: rid() } });
  let ran = await runNow();
  assert.equal(ran.statusCode, 409, "switched off: no run");
  assert.equal(json(ran).error, "Switch Sigmund on first.");
  assert.equal(runs.length, 0);
  await call("POST", { body: { action: "switch", on: true, requestId: rid() } });
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 3600 };
  assert.notEqual(json(await call("POST", { body: { action: "run", requestId: "x" } })).reauthenticationRequired, true, "an older sign-in isn't asked again (owner 18 Dec 2026: Admin works until he signs out)");
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  assert.equal((await call("POST", { body: { action: "run", requestId: "x" } })).statusCode, 400, "a request id is needed");
  assert.equal(runs.length, 0);
  ran = await runNow();
  assert.equal(ran.statusCode, 200);
  assert.deepEqual(json(ran), { started: true, at: new Date(clock).toISOString() });
  assert.deepEqual(runs, [{ source: "danzstak.manual", by: "owner-run-now" }], "the manual event the finder already takes");
  assert.equal(S.MANUAL_EVENT.source, "danzstak.manual");
  assert.equal(sessions.get(S.RUN_NOW_ID).at.S, new Date(clock).toISOString());
  assert.ok([...tours.values()].some(item => item.action.S === "sigmund_run_now"), "the admin log says who started it");
  ran = await runNow();
  assert.equal(ran.statusCode, 409, "a second tap inside 15 minutes starts nothing");
  assert.equal(json(ran).error, "He started a run in the last 15 minutes. Try again later.");
  assert.equal(runs.length, 1);
  clock += S.RUN_NOW_GAP_MS + 1000;
  session = { userId: OWNER, authenticatedAt: Math.floor(clock / 1000) - 60 };
  assert.equal((await runNow()).statusCode, 200, "after 15 minutes he can be started again");
  assert.equal(runs.length, 2);
  clock += S.RUN_NOW_GAP_MS + 1000;
  session = { userId: OWNER, authenticatedAt: Math.floor(clock / 1000) - 60 };
  runFails = true;
  ran = await runNow();
  assert.equal(ran.statusCode, 503, "the function couldn't be called: say so");
  assert.equal(json(ran).error, "That didn't work. Try again.");
  runFails = false;
  await call("POST", { body: { action: "switch", on: false, requestId: rid() } });
  clock = NOW;
  session = { userId: OWNER, authenticatedAt: Math.floor(NOW / 1000) - 60 };
  // The Auth API may call only his function (aws-deploy-auth-api.ps1), from the runtime's SDK (index.mjs).
  const runGrant = (deployScript.split('Sid = "SigmundRunNow"')[1] || "").split("\n      }")[0];
  assert.match(runGrant, /Action = @\("lambda:InvokeFunction"\)\n/);
  assert.match(runGrant, /Resource = "arn:aws:lambda:us-west-1:\$\(\$identity\.Account\):function:DANZSTAK-Sigmund-Finder"$/, "only the finder");
  const indexSource = require("node:fs").readFileSync("infrastructure/auth-api/index.mjs", "utf8").replace(/\r\n/g, "\n");
  assert.match(indexSource, /runFinder: startSigmundFinder,/);
  assert.match(indexSource, /createRequire\(import\.meta\.url\)\("@aws-sdk\/client-lambda"\)/, "no new package");
  assert.match(indexSource, /InvocationType: "Event"/, "the page doesn't wait for the run");

  // --- Status reads the finder's last run and today's spend.
  sessions.set(S.SETTINGS_ID, { sessionId: { S: S.SETTINGS_ID }, lastRun: { S: JSON.stringify({ at: "2026-12-13T09:51:00Z", dryRun: true, searches: 40, saved: 12, verified: 7, usd: 0.61, stopped: "", email: "x@y.example" }) } });
  sessions.set(`${S.DAY_PREFIX}2026-12-13`, { sessionId: { S: `${S.DAY_PREFIX}2026-12-13` }, brave: { N: "120" }, usd: { N: "0.9" } });
  status = await call("GET");
  data = json(status);
  assert.deepEqual(data.lastRun, { at: "2026-12-13T09:51:00Z", dryRun: true, searches: 40, saved: 12, verified: 7, usd: 0.61, stopped: "" }, "only the counts, never anything else on the record");
  assert.deepEqual(data.today, { searches: 120, usd: 0.9, caps: { brave: 400, usd: 3 } });
  // The night shift: a run's finds and the ones held back show with the run; the night's record shows as its steps.
  sessions.set(S.SETTINGS_ID, { sessionId: { S: S.SETTINGS_ID }, lastRun: { S: JSON.stringify({ at: "2026-12-13T12:00:00Z", dryRun: false, searches: 40, saved: 2, verified: 2, found: 5, held: 3, usd: 0.4, stopped: "DONE" }) },
    nightShift: { S: JSON.stringify({ night: "2026-12-13", runs: [{ at: "2026-12-13T10:00:01.000Z", stopped: "DONE", dryRun: false, found: 5, verified: 2, held: 3, added: 2, byKind: { club: 2 } }] }) } });
  data = json(await call("GET"));
  assert.equal(data.lastRun.found, 5);
  assert.equal(data.lastRun.held, 3);
  assert.equal(typeof data.night?.night, "string", "the night shows on Admin → Sigmund");
  assert.deepEqual(data.night.lines.map(line => line.step), ["stalk", "verify", "insert"]);
  noAddress(status);
  assert.deepEqual(data.mentions, [], "no watch yet: no mentions");
  assert.deepEqual(data.lookalikes, [], "no lookalike check yet: no finds");
  // The watch's part (SIGMUND-WATCH): counts only on the last run, and the newest mentions, each on its own site's https page.
  sessions.set(S.SETTINGS_ID, { sessionId: { S: S.SETTINGS_ID }, lastRun: { S: JSON.stringify({ at: "2026-12-13T09:51:00Z", dryRun: false, searches: 1, saved: 0, verified: 0, usd: 0, stopped: "", watch: { stopped: "DONE", read: 3, newMentions: 1, behind: -4, page: "https://x.example/", email: "x@y.example" } }) },
    watch: { S: JSON.stringify({ read: 3, recent: [
      { host: "zine.example", page: "https://news.zine.example/a", title: "DanzStak <b>opens</b>", term: "DanzStak", foundAt: "2026-12-15T10:00:00Z", quote: "never" },
      { host: "zine.example", page: "https://evil.example/a", title: "Off site", term: "DanzStak", foundAt: "2026-12-15T10:00:00Z" },
      { host: "zine.example", page: "javascript:alert(1)", title: "Script", term: "DanzStak", foundAt: "2026-12-15T10:00:00Z" },
      { host: "desk@zine.example", page: "https://zine.example/b", title: "Address", term: "DanzStak", foundAt: "2026-12-15T10:00:00Z" }
    ] }) } });
  status = await call("GET");
  data = json(status);
  assert.deepEqual(data.lastRun.watch, { stopped: "DONE", listed: 0, picked: 0, read: 3, blocked: 0, down: 0, moved: 0, behind: 0, mentions: 0, newMentions: 1, pickups: 0, readThisWeek: 0, changed: 0, newChanges: 0 }, "counts only, never a page or an address");
  assert.deepEqual(data.mentions, [{ host: "zine.example", page: "https://news.zine.example/a", title: "DanzStak  b opens /b", term: "DanzStak", foundAt: "2026-12-15T10:00:00.000Z" }].map(row => ({ ...row, title: row.title.replace(/\s+/g, " ") })), "only a page on its own site, https, with no markup");
  noAddress(status);
  // The lookalike check's part (SIGMUND-BRAND part 2): counts only on the last run, and each find as its host, the day of
  // its first certificate, the day found and which kind it carries; never the name, and a bad row never reaches Admin.
  sessions.set(S.SETTINGS_ID, { sessionId: { S: S.SETTINGS_ID }, lastRun: { S: JSON.stringify({ at: "2026-12-17T10:20:00Z", dryRun: false, searches: 1, saved: 0, verified: 0, usd: 0, stopped: "", brand: { stopped: "NO_ANSWER", lookups: 2, finds: 3, newFinds: 1, name: "Someone", hosts: ["x.example"] } }) },
    brandRun: { S: JSON.stringify({ at: "2026-12-17T10:00:37Z", dryRun: false, stopped: "DONE", lookups: 9, answered: 9, hosts: 41, finds: 2, newFinds: 1, name: "Someone", list: ["x.example"] }) },
    brandFinds: { S: JSON.stringify([
      { host: "danzstak-login.example", seenAt: "2026-12-10", foundAt: "2026-12-17T10:20:00Z", kind: "danzstak", name: "never" },
      { host: "shop.example", seenAt: "", foundAt: "2026-12-16T10:20:00Z", kind: "other" },
      { host: "bad host.example", seenAt: "2026-12-10", foundAt: "2026-12-17T10:20:00Z", kind: "name" },
      { host: "x@y.example", seenAt: "2026-12-10", foundAt: "2026-12-17T10:20:00Z", kind: "name" },
      { host: "soon.example", seenAt: "soon", foundAt: "2026-12-17T10:20:00Z", kind: "name" },
      { host: "nofound.example", seenAt: "2026-12-10", kind: "name" }
    ]) } });
  status = await call("GET");
  data = json(status);
  assert.deepEqual(data.lastRun.brand, { stopped: "NO_ANSWER", lookups: 2, finds: 3, newFinds: 1 }, "counts only, never a name or a host");
  assert.deepEqual(data.brandRun, { at: "2026-12-17T10:00:37.000Z", dryRun: false, stopped: "DONE", lookups: 9, finds: 2, newFinds: 1, answered: 9, hosts: 41 }, "the day's check apart from the last run: its time and counts, never a name or a host");
  assert.deepEqual(data.lookalikes, [
    { host: "danzstak-login.example", seenAt: "2026-12-10", foundAt: "2026-12-17T10:20:00.000Z", kind: "danzstak" },
    { host: "shop.example", seenAt: "", foundAt: "2026-12-16T10:20:00.000Z", kind: "name" }
  ], "a host, two days and a kind; nothing else");
  noAddress(status);
  assert.equal(S.lookalikeFinds(JSON.stringify(Array.from({ length: 60 }, (_, i) => ({ host: `d${i}.example`, seenAt: "2026-12-10", foundAt: "2026-12-17T10:20:00Z", kind: "name" })))).length, S.BRAND_SHOWN, "at most BRAND_SHOWN reach Admin");
  assert.deepEqual(S.lookalikeFinds("not json"), []);
  // GitHub is never a mention (owner 17 Dec): stored GitHub rows never reach Admin.
  assert.deepEqual(S.recentMentions(JSON.stringify({ recent: [
    { host: "github.com", page: "https://github.com/danzstak/danzstak-web/issues/30", title: "An issue", term: "SYNC", foundAt: "2026-12-17T10:02:25Z" },
    { host: "zine.example", page: "https://zine.example/a", title: "DanzStak opens", term: "DanzStak", foundAt: "2026-12-17T10:02:25Z" }
  ] })).map(row => row.host), ["zine.example"]);
  // answered and hosts (17 Dec 2026): counts that tell "nothing out there" from "crt.sh didn't say"; only from runs that
  // kept them, and hosts is a count, never a list of addresses.
  assert.deepEqual(S.brandSummary({ stopped: "DONE", lookups: 9, answered: 9, hosts: 41, finds: 0, newFinds: 0 }), { stopped: "DONE", lookups: 9, finds: 0, newFinds: 0, answered: 9, hosts: 41 });
  assert.deepEqual(S.brandSummary({ stopped: "DONE", lookups: 9, answered: 0, hosts: ["x.example"], finds: 0, newFinds: 0 }), { stopped: "DONE", lookups: 9, finds: 0, newFinds: 0, answered: 0, hosts: 0 }, "a list of hosts never passes as a count");
  assert.deepEqual(S.brandSummary({ stopped: "DONE", lookups: 9, answered: "7", hosts: [41] }), { stopped: "DONE", lookups: 9, finds: 0, newFinds: 0, answered: 7, hosts: 0 }, "a one-item list never passes as a count");
  assert.equal("answered" in S.brandSummary({ stopped: "DONE", lookups: 9, finds: 0, newFinds: 0 }), false, "an older run has no answered count, so Admin never shows 0 answered");
  // The day's check (settings `brandRun`, 17 Dec 2026): the 3, 4 and 5 a.m. runs find it not due, so Admin shows the run
  // that looked. Only a run that looked, with a time that parses; a practice run only when it says so.
  assert.deepEqual(S.brandRunSummary(JSON.stringify({ at: "2026-12-18T10:00:37Z", dryRun: true, stopped: "NO_ANSWER", lookups: 9, answered: 0, hosts: 0 })), { at: "2026-12-18T10:00:37.000Z", dryRun: true, stopped: "NO_ANSWER", lookups: 9, finds: 0, newFinds: 0, answered: 0, hosts: 0 });
  assert.equal(S.brandRunSummary(JSON.stringify({ at: "2026-12-18T10:00:37Z", dryRun: "yes", stopped: "DONE", lookups: 1 })).dryRun, false, "only true is a practice run");
  assert.equal(S.brandRunSummary(JSON.stringify({ at: "2026-12-18T11:00:37Z", stopped: "NOT_DUE" })), null, "a run that didn't look is never the day's check");
  assert.equal(S.brandRunSummary(JSON.stringify({ stopped: "DONE", lookups: 9 })), null, "no time, not shown");
  assert.equal(S.brandRunSummary(JSON.stringify({ at: "soon", stopped: "DONE" })), null);
  assert.equal(S.brandRunSummary(JSON.stringify([{ at: "2026-12-18T10:00:37Z", stopped: "DONE" }])), null);
  assert.equal(S.brandRunSummary("not json"), null);
  assert.equal(S.brandRunSummary(""), null);
  assert.equal(data.tasks[0].card.places[0], `Town ${S.TASK_LIMITS.kept - 1}`, "newest first");

  // --- A failure answers plainly and logs only the error's name.
  failNext = Object.assign(new Error("boom with secrets"), { name: "ProvisionedThroughputExceededException" });
  const logged = [];
  const quiet = S.createSigmundTasks({ db, commands: { GetItemCommand, TransactWriteItemsCommand }, tableName: "DANZSTAK-Sessions", logTable: "DANZSTAK-Tours", authenticate: async () => session, isOwner: async () => true, corsHeaders: () => ({}), allowedOrigins: new Set([ORIGIN]), randomId: () => "cccccccccccc", clock: () => clock, log: (...args) => logged.push(args) });
  const failed = await quiet.handle(event("GET"), "GET", "/ops/sigmund");
  assert.equal(failed.statusCode, 503); assert.ok(!JSON.stringify(logged).includes("secrets"), "the log carries the error's name only");

  // --- The page and the wiring.
  // Read as LF: the Windows runners check files out with CRLF.
  const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const html = read("ops.html"), page = read("assets/ops-sigmund.js"), ops = read("assets/ops.js");
  // Owner 18 Dec 2026: "Watch, outlets, Sigmund, members": the first four Admin tabs, in that order.
  assert.deepEqual([...html.matchAll(/role="tab" id="(opsTab\w+)"/g)].map(match => match[1]).slice(0, 4), ["opsTabWatch", "opsTabOutlets", "opsTabSigmund", "opsTabMembers"], "Admin tabs: Watch, Outlets, Sigmund, Members");
  for (const id of ["opsTabSigmund", "opsSigmund", "opsSigAsk", "opsSigAskForm", "opsSigCard", "opsSigSwitch", "opsSigList", "opsSigTaskCount", "opsSigCost", "opsSigStart"]) assert.ok(html.includes(`id="${id}"`), `ops.html has #${id}`);
  assert.match(html, /<script src="assets\/ops-sigmund\.js\?v=\d+" defer><\/script>\s*(?:<script src="assets\/ops-press\.js[^"]*" defer><\/script>\s*)?(?:<script src="assets\/ops-campaigns\.js[^"]*" defer><\/script>\s*)?<script src="assets\/ops\.js/, "the Sigmund script loads before ops.js");
  assert.match(html, /<textarea id="opsSigAsk"[^>]*maxlength="500"/, "the ask box takes 500 characters, as the server does");
  assert.match(ops, /if \(name === "sigmund"\) window\.danzstakOpsSigmund\?\.open\(askReauth(?:, \{ openTaskList: \(task, title\) => openList\("", title, task\) \})?\)/);
  assert.match(ops, /location\.hash === "#sigmund"/);
  assert.match(ops, /sigmund_\(task_\(start\|pause\|resume\|cancel\)\|on\|off\|connector_\(on\|off\)\)/, "the admin log names Sigmund's actions, his connectors' too");
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(page), "the page never writes HTML from text");
  assert.deepEqual([...new Set([...page.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map(match => match[1]))], ["api.danzstak.com", "crt.sh"], "the page talks only to DanzStak; crt.sh is only a link the owner opens");
  assert.equal([...page.matchAll(/https:\/\/crt\.sh/g)].length, 1, "crt.sh once");
  assert.match(page, /link\.href = `https:\/\/crt\.sh\/\?q=\$\{encodeURIComponent\(find\.host\)\}`; link\.target = "_blank"; link\.rel = "noopener noreferrer";/, "crt.sh only as the link to a find's certificate, opened apart; the find's own address is never a link");
  // Every word the page shows has Italian, French and Spanish.
  const vm = require("node:vm");
  const words = vm.runInNewContext(`(${page.slice(page.indexOf("const WORDS = ") + 14, page.indexOf(";\n  const JOBS"))})`);
  const tables = vm.runInNewContext(`(() => { ${page.slice(page.indexOf("  const JOBS"), page.indexOf("  function language"))} return { JOBS, KINDS, STATUS, LOG }; })()`);
  const shown = new Set([...page.matchAll(/t\("([^"]+)"/g)].map(match => match[1]));
  for (const text of [...Object.values(S.RULES), ...tables.JOBS.flatMap(([, long, short]) => [long, short]), ...tables.KINDS.map(([, label]) => label), ...Object.values(tables.STATUS), ...Object.values(tables.LOG)]) shown.add(text);
  for (const text of [...page.matchAll(/ops\w+: "([^"]+)"/g)].map(match => match[1])) shown.add(text);
  for (const text of ["Start", "Tap again to switch on", "Tap again to switch off", "Tap again to cancel", "Already done.", "No such task.", "That task can't do that now."]) shown.add(text);
  for (const code of ["it", "fr", "es"]) for (const text of shown) assert.ok(words[code][text], `"${text}" in ${code}`);
  assert.deepEqual(Object.keys(words.fr).sort(), Object.keys(words.it).sort(), "French has every Italian line");
  assert.deepEqual(Object.keys(words.es).sort(), Object.keys(words.it).sort(), "Spanish has every Italian line");
  const worker = fs.readFileSync("service-worker.js", "utf8");
  assert.ok(worker.includes('"/assets/ops-sigmund.js"'), "the app keeps the Sigmund script offline like the rest of Admin");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.ok(index.indexOf("sigmundTasks.handle(event, method, path)") > 0 && index.indexOf("sigmundTasks.handle(event, method, path)") < index.indexOf("ops.handle(event, method, path)"), "/ops/sigmund is answered before the other admin routes");
  assert.match(index, /createSigmundTasks\(\{[\s\S]{0,200}tableName, logTable: toursTable/, "tasks in the sessions table, log lines in Tours");
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8");
  for (const route of ["GET /ops/sigmund", "POST /ops/sigmund"]) assert.ok(deploy.includes(`"${route}"`), `deploy creates ${route}`);
  assert.ok(smoke.includes('["Admin Sigmund", "/ops/sigmund"]'), "the smoke check reaches /ops/sigmund signed out");
  console.log("Admin → Sigmund: plain words to a task card, rules before any card, owner-only with a log line, no sign-in-again (owner 18 Dec 2026).");
})().catch(error => { console.error(error); process.exit(1); });
