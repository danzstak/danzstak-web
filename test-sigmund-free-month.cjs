"use strict";
// A free account's 20 questions a month (owner 27 Dec 2026, spec 73): they last the month and come back on the 1st; house accounts keep the day.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs");
  assert.equal(S.SIGMUND_FREE_MONTH.asks, 20); assert.equal(S.SIGMUND_FREE_MONTH.on, true, "on (owner: \"With the next update\")");
  class GetItemCommand { constructor(input) { this.input = input; } } class UpdateItemCommand extends GetItemCommand {}
  const make = more => {
    const box = new Map(), now = { at: Date.UTC(2026, 11, 28, 12) }, fails = { on: false };
    const db = { async send(command) {
      const input = command.input, id = `${input.Key.userId.S}|${input.Key.tourId.S}`; if (!(command instanceof UpdateItemCommand)) return { Item: box.get(id) };
      const values = input.ExpressionAttributeValues, item = { ...(box.get(id) || {}) }, full = () => { throw Object.assign(new Error("full"), { name: "ConditionalCheckFailedException" }); }, add = /ADD (\w+) (:\w+)/.exec(input.UpdateExpression);
      if (values[":cap"] && Number(item.asks?.N || 0) >= Number(values[":cap"].N)) throw Object.assign(new Error("full"), { name: "ConditionalCheckFailedException" });
      if (/used < gifted/.test(input.ConditionExpression || "") && !(item.gifted && Number(item.used?.N || 0) < Number(item.gifted.N))) full();
      if (add) item[add[1]] = { N: String(Number(item[add[1]]?.N || 0) + Number(values[add[2]].N)) }; if (values[":ttl"]) item.expiresAt = values[":ttl"]; box.set(id, item); return {};
    } };
    const llm = { complete: async request => { if (fails.on) throw new Error("down"); return request.purpose === "extract" ? { json: { music: true, search: "", notes: [] }, usage: { input: 1, output: 1 } } : { json: { answer: "Ask for the fee in writing.", confidence: "likely" }, text: "Ask for the fee in writing.", usage: { input: 1, output: 1 } }; } };
    const handle = S.createSigmund({ db, commands: { GetItemCommand, UpdateItemCommand }, authenticate: async event => event.who, corsHeaders: origin => ({ "access-control-allow-origin": origin }), tableName: "T", llm: async () => llm, search: async () => null, clock: () => now.at, log: (...said) => { if (process.env.SHOW) console.log(...said); }, ...more });
    const go = async (method, who, body) => { const out = await handle({ who, requestContext: { http: { method } }, rawPath: method === "GET" ? "/sigmund" : "/sigmund/chat", headers: { origin: "https://danzstak.com" }, body: body && JSON.stringify(body) }); return { status: out.statusCode, ...JSON.parse(out.body) }; };
    return { box, now, fails, state: who => go("GET", who), ask: (who, language = "en") => go("POST", who, { question: "what do i ask a club for a gig", language }) };
  };
  const on = { freeMonth: { asks: 20, on: true }, onPlan: async who => who === "house" };

  assert.equal((await make({}).state("ana")).asksLeftToday, 20, "as it runs: 20 a month"); const off = make({ freeMonth: { asks: 20, on: false } }); assert.equal((await off.state("ana")).asksLeftToday, 30, "switched off: 30 a day"); assert.equal((await off.state("ana")).asksPeriod, undefined);

  const a = make(on); let seen = await a.state("ana"); assert.equal(seen.asksLeftToday, 20); assert.equal(seen.asksPeriod, "month");
  for (let n = 1; n <= 20; n += 1) { if (n === 11) a.now.at += 86400000; const out = await a.ask("ana"); assert.equal(out.status, 200); assert.equal(out.asksLeftToday, 20 - n, "one count across the days"); }
  for (const [language, words] of Object.entries({ en: "That's all 20 of your free questions this month. You get 20 more on the 1st.", it: "questo mese", fr: "du mois", es: "este mes" })) { const out = await a.ask("ana", language); assert.equal(out.status, 429); assert.ok(out.error.includes(words), out.error); }
  assert.equal((await a.ask("bo")).asksLeftToday, 19, "each account its own");
  const kept = a.box.get("ana|SIGMUND#USAGE#2026-12"); assert.ok(Number(kept.expiresAt.N) * 1000 > Date.UTC(2027, 0, 1), "the count outlives the month");
  a.now.at = Date.UTC(2027, 0, 1, 1); assert.equal((await a.state("ana")).asksLeftToday, 20, "back on the 1st");

  a.fails.on = true; assert.notEqual((await a.ask("ana")).status, 200); assert.equal((await a.state("ana")).asksLeftToday, 20, "a failed answer isn't counted"); a.fails.on = false;
  seen = await a.state("house"); assert.equal(seen.asksLeftToday, 30, "a house account keeps the day"); assert.equal(seen.asksPeriod, undefined);
  const broken = make({ ...on, onPlan: async () => { throw new Error("x"); } }); assert.equal((await broken.state("ana")).asksLeftToday, 30, "a plan that can't be read never cuts anyone off");

  // The Artist Manager account (owner 27 Dec 2026: "200 questions"): counted from one payment date to the next.
  const paid = { at: { active: true, periodStart: "2026-12-10T09:00:00Z", periodEnd: "2027-01-10T09:00:00Z" } }, p = make({ ...on, manager: async who => who === "mia" ? paid.at : null });
  assert.equal(S.SIGMUND_MANAGER_MONTH.asks, 200); seen = await p.state("mia"); assert.equal(seen.asksLeftToday, 200); assert.equal(seen.asksPeriod, "month"); assert.equal((await p.state("ana")).asksLeftToday, 20, "others keep the free number");
  await p.ask("mia"); p.now.at = Date.UTC(2027, 0, 2); assert.equal((await p.state("mia")).asksLeftToday, 199, "the 1st changes nothing");
  p.box.set("mia|SIGMUND#USAGE#M#2026-12-10", { asks: { N: "200" } }); for (const [language, words] of Object.entries({ en: "January 10", it: "10 gennaio", fr: "10 janvier", es: "10 de enero" })) { const out = await p.ask("mia", language); assert.equal(out.status, 429); assert.ok(out.error.includes(words) && out.error.includes("200"), out.error); }
  p.now.at = Date.UTC(2027, 0, 11); assert.equal((await p.state("mia")).asksLeftToday, 30, "a renewal still on its way never cuts them off");
  paid.at = { active: true, periodStart: "2027-01-10T09:00:00Z", periodEnd: "2027-02-10T09:00:00Z" }; assert.equal((await p.state("mia")).asksLeftToday, 200, "fresh on the payment date");
  paid.at = { active: false }; assert.equal((await p.state("mia")).asksLeftToday, 20, "ended: back to free");
  assert.equal((await make({ ...on, manager: async () => { throw new Error("x"); } }).state("mia")).asksLeftToday, 30, "can't be read: not cut off");

  // A gift of 20 (owner 27 Dec 2026): used only after the free ones, given back when an answer fails, kept past the month.
  const O = await import("./infrastructure/auth-api/ops.mjs"), G = await import("./infrastructure/auth-api/gift-codes.mjs");
  assert.deepEqual(O.giftPlan(G.GIFT_KINDS.sigmund.product, G.GIFT_KINDS.sigmund.quantity).updates, [{ slot: S.SIGMUND_KEYS.extra, add: { gifted: 20 } }], "a code adds 20 where Sigmund reads them");
  const g = make(on); g.box.set("cy|SIGMUND#EXTRA", { gifted: { N: "20" } }); seen = await g.state("cy"); assert.equal(seen.asksLeftToday, 40); assert.equal(seen.asksGift, true);
  for (let n = 1; n <= 20; n += 1) await g.ask("cy"); assert.equal(g.box.get("cy|SIGMUND#EXTRA").used, undefined, "the free ones go first");
  assert.equal((await g.ask("cy")).asksLeftToday, 19); assert.equal(g.box.get("cy|SIGMUND#EXTRA").used.N, "1");
  g.fails.on = true; await g.ask("cy"); g.fails.on = false; assert.equal(g.box.get("cy|SIGMUND#EXTRA").used.N, "1", "a failed answer goes back to the gift"); assert.equal(g.box.get("cy|SIGMUND#USAGE#2026-12").asks.N, "20");
  g.now.at = Date.UTC(2027, 0, 2); assert.equal((await g.state("cy")).asksLeftToday, 39, "the gift is still there next month");
  for (let n = 1; n <= 39; n += 1) assert.equal((await g.ask("cy")).status, 200); assert.equal((await g.ask("cy")).status, 429, "then it is used up"); assert.equal((await g.state("cy")).asksGift, undefined);

  assert.match(fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), /onPlan: async userId => isHouseAccount\(userId\)/);
  assert.equal((fs.readFileSync("assets/sigmund.js", "utf8").match(/leftMonth: n =>/g) || []).length, 4, "the panel says month in all four languages");
  // The $30 account's price: in his answers only while it is on sale (owner 27 Dec 2026).
  assert.equal(S.managerPriceRule(false).length, 0); assert.match(S.managerPriceRule(true)[0], /\$30 a month in all.*200 questions.*20 questions a month.*never promise/);
  assert.equal([].concat(S.RULES).join(" ").includes("Artist Manager account is $30"), S.SIGMUND_MANAGER_SALE.on, "never quoted before it can be bought");
  console.log("PASS A free account's 20 questions a month: one count for the month, back on the 1st, house accounts keep the day");
})().catch(error => { console.error(error); process.exitCode = 1; });
