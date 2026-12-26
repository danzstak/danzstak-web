"use strict";
// SIGMUND-NOW (owner 24 Dec 2026: "sigmund needs to know everyuthing that happens on the site"; "Both"): public news for
// anyone who asks, the site's numbers only for an owner. No member count in the news, nobody's private words in either.
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const N = await import("./infrastructure/auth-api/sigmund-now.mjs"), S = await import("./infrastructure/auth-api/sigmund.mjs");
  for (const question of ["What's happening on DanzStak?", "whats new on the site", "what's going on here", "What happened today?", "any news on danzstak", "did anything happen, what did I miss?", "Cosa succede su DanzStak?", "Quoi de neuf sur DanzStak ?", "¿Qué hay de nuevo en DanzStak?"]) assert.equal(N.asksWhatsNew(question), true, question);
  for (const question of ["what's new in music licensing", "How do I post news about my band?", "What happens if the show is canceled?", "What is a rider?", "what's going on with vinyl prices"]) assert.equal(N.asksWhatsNew(question), false, question);
  for (const question of ["how many signed up today", "any sales this week?", "is anything broken?", "any new reports"]) assert.equal(N.asksForNumbers(question), true, question);
  for (const question of ["How do I price merch?", "write my bio"]) assert.equal(N.asksForNumbers(question), false, question);

  const clock = Date.parse("2026-12-24T22:00:00Z"), owner = "owner-id", member = "member-id", ago = days => new Date(clock - days * 86400000).toISOString();
  let reads = 0, broken = false;
  const make = () => N.createSigmundNow({
    shows: async () => [{ eventId: "e1", title: "Basement Night", startsAt: "2027-01-10T04:00:00Z", timezone: "America/Los_Angeles", venueName: "The Vault", venueAddress: "Seattle" }],
    stories: async () => [{ headline: "The Moles sign", act: "The Moles", deck: "A new deal.", createdAt: ago(2), url: "https://danzstak.com/signal/x" }, { headline: "Old one", createdAt: ago(40), url: "https://danzstak.com/signal/y" }],
    epks: async () => [{ id: "moles", name: "The Moles", updatedAt: ago(1) }], calls: async () => ({ calls: [{ title: "Rock Fest", town: "Lille", country: "France", applyBy: "2027-01-20", foundAt: ago(1) }] }),
    posts: async () => [{ id: "p1", authorEmail: "b", author: "Night Shift", text: "New single out", at: ago(1) }, { id: "p2", authorEmail: "blocked", author: "Someone", text: "secret", at: ago(1) }],
    hidden: async (viewer, post) => { if (post.authorEmail === "blocked") return true; return false; }, isOwner: async id => id === owner,
    summary: async () => { reads += 1; if (broken) throw new Error("no"); return { doors: { taken: 187, cap: 250, waitlist: 3 }, counts: { signups: { today: 2, week: 9 }, posts: { today: null, week: 4 } }, health: { alarms: { firing: ["DanzStak-Errors"] }, deploy: { conclusion: "success", at: ago(1) } } }; },
    sales: async () => [{ at: ago(0.5), cents: 4770 }, { at: ago(3), cents: 1000 }], tickets: async () => [{}], reports: async () => [{ status: "open" }, { status: "closed" }], safety: async () => [{ status: "waiting" }], connector: async () => [{ day: "2026-12-24", uses: { find_clubs__claude: 2, ask_sigmund__chatgpt: 1 } }, { day: "2026-12-01", uses: { find_clubs__claude: 9 } }], clock: () => clock
  });
  const now = make(), news = await now.news({ userId: member });
  assert.deepEqual(news.map(item => item.kind), ["show", "story", "epk", "call", "post", "new", "new", "new"]);
  assert.match(news[0].facts, /Jan 9 at The Vault, Seattle/, "the show's own time zone");
  assert.ok(!JSON.stringify(news).includes("secret"), "a blocked member's post stays out");
  assert.ok(!/187|250|sign-?ups/i.test(JSON.stringify(news)), "no member count in the news");
  assert.ok(!(await now.news(null)).some(item => item.kind === "post"), "the connector, signed out, gets no members' posts");
  assert.equal(await now.office(member), null);
  assert.equal(await now.office(null), null);
  assert.equal(reads, 0, "a member's question never even reads the numbers");
  const office = await now.office(owner);
  assert.match(office.facts, /Accounts: 187 of 250\. Waitlist: 3\./);
  assert.match(office.facts, /Sign-ups: 2 today, 9 in 7 days\./);
  assert.match(office.facts, /Posts: not counted today, 4 in 7 days\./, "a count nobody has is never a zero");
  assert.match(office.facts, /Paid orders: 1 in the last 24 hours \(\$47\.70\), 2 in 7 days \(\$57\.70\)/);
  assert.match(office.facts, /Alarms going off now: DanzStak-Errors/);
  assert.match(office.facts, /Member reports waiting: 1\./);
  assert.match(office.facts, /other AI apps: 3 in 7 days \(Claude 2, ChatGPT 1\)\. Who used it isn't recorded\./);
  broken = true;
  assert.match((await make().office(owner)).facts, /Couldn't be read just now: the site's counts and alarms/);
  broken = false;

  // Through Ask Sigmund: no web search for it, news for a member, numbers only for the owner.
  const asked = [], searched = [], saved = new Map();
  const db = { send: async command => { const id = JSON.stringify(command.input.Key); if (command.kind === "get") return { Item: saved.get(id) }; return { Attributes: { asks: { N: "1" }, count: { N: "1" }, cents: { N: "1" } } }; } };
  const commands = { GetItemCommand: class { constructor(input) { this.kind = "get"; this.input = input; } }, UpdateItemCommand: class { constructor(input) { this.kind = "update"; this.input = input; } } };
  let sorted = {};
  const handler = S.createSigmund({
    db, commands, tableName: "t", corsHeaders: () => ({ "access-control-allow-origin": "x" }), authenticate: async event => event.who, siteNow: make(), clock: () => clock,
    llm: { complete: async request => { asked.push(request); return { model: "m", usage: { input: 1, output: 1 }, json: request.purpose === "extract" ? { music: false, search: "danzstak news", site: { kind: "none", query: "", place: "" }, notes: [], help: [], courses: [], now: false, ...sorted } : { answer: "Basement Night is coming up.", sources: [1, 2, 3, 4], confidence: "checked" } }; } },
    search: { search: async query => { searched.push(query); return []; } }
  });
  const ask = async (who, question) => { asked.length = 0; const out = await handler({ who, headers: { origin: "x" }, requestContext: { http: { method: "POST" } }, rawPath: "/sigmund/chat", body: JSON.stringify({ question, language: "en" }) }); return { status: out.statusCode, data: JSON.parse(out.body), prompt: String(asked.at(-1)?.user || "") }; };
  let out = await ask(member, "What's happening on DanzStak?");
  assert.equal(out.status, 200);
  assert.match(out.prompt, /show: Basement Night/);
  assert.ok(!/office:|Sign-ups|Paid orders/.test(out.prompt), "a member's question carries no numbers");
  assert.equal(out.data.cards.find(card => card.kind === "show").url, "https://danzstak.com/event.html?id=e1");
  out = await ask(member, "how many signed up today on the site");
  assert.ok(!/office:|Paid orders/.test(out.prompt), "nor when they ask for them");
  searched.length = 0;
  out = await ask(owner, "What happened today?");
  assert.match(out.prompt, /office: Admin\n[\s\S]*Sign-ups: 2 today/);
  assert.match(out.prompt, /show: Basement Night/);
  assert.equal(searched.length, 0, "no web search for DanzStak's own news");
  sorted = { now: true };
  out = await ask(member, "anything good lately?");
  assert.match(out.prompt, /show: Basement Night/, "the sorter catches other wordings");
  sorted = {};

  // Open calls (26 Dec 2026: "there are two", of 22): ten of them, the true number, the place they asked about first.
  for (const question of ["which open calls for bands are open now and when do they close", "any festivals looking for bands?", "gigs I can apply for", "quali bandi aperti ci sono per band?", "quali call aperte ci sono adesso?", "quels appels à candidatures sont ouverts ?", "¿Qué convocatorias hay abiertas?"]) assert.equal(N.asksForCalls(question), true, question);
  for (const question of ["how do I post an open call", "post a gig", "how long should my set be at a festival", "how do i get more gigs", "should I call the club"]) assert.equal(N.asksForCalls(question), false, question);
  const many = Array.from({ length: 22 }, (_, n) => ({ title: `Call ${n + 1}`, organiser: `Host ${n + 1}`, town: n === 21 ? "Lyon" : `Town${n + 1}`, country: n > 17 && n < 21 ? "Canada" : n === 21 ? "France" : "Germany", genres: n === 9 ? ["techno"] : ["rock"], applyBy: n < 20 ? `2027-01-${String(n + 1).padStart(2, "0")}` : "", fee: n === 0 ? "yes" : "no", feeWords: n === 0 ? "15 euro" : "", foundAt: ago(9) }));
  const lists = N.createSigmundNow({ shows: async () => [], stories: async () => [], epks: async () => [], calls: async () => ({ calls: many }), posts: async () => [], clock: () => clock }), rows = item => item.facts.split("\n").slice(1).map(line => line.split(" | ")[0].slice(2));
  let item = await lists.openCallsFor("which open calls are open now?"); assert.equal(rows(item).length, 10); assert.match(item.facts, /^22 open calls[^\n]*10 of the 22/); assert.equal(rows(item)[0], "Call 1"); assert.match(item.facts, /Call 1 \|.*closes: 2027-01-01 \| the act pays a fee \(15 euro\)/);
  for (const [question, language] of [["any open calls in Canada?", "en"], ["bandi aperti in Canada?", "it"], ["appels à candidatures au Canada", "fr"]]) { item = await lists.openCallsFor(question, language); assert.deepEqual(rows(item).slice(0, 4), ["Call 19", "Call 20", "Call 21", "Call 1"], question); assert.match(item.facts, /3 of them fit the place/); } assert.match(item.facts, /Call 21 \|.*closes: not stated/);
  item = await lists.openCallsFor("call aperte in Francia", "it"); assert.equal(rows(item)[0], "Call 22"); assert.match(item.facts, /Lyon, Francia/); assert.match((await lists.openCallsFor("open calls in Japan")).facts, /None of them is in Japan\./); assert.equal(rows(await lists.openCallsFor("techno open calls"))[0], "Call 10"); assert.ok(rows(await lists.openCallsFor("tell us which open calls are open")).every((name, n) => name === `Call ${n + 1}`), "\"us\" isn't the US");
  // Who may apply goes with every call; asked for bands, a theatre or opera call goes last; the fee is the one for today.
  const kinds = N.createSigmundNow({ calls: async () => ({ calls: [{ title: "Opera School", genres: ["opera"], kind: "contest", applyBy: "2027-01-02", who: [] }, { title: "Mannheim", genres: ["rock"], kind: "coaching", applyBy: "2027-01-03", who: ["zwischen 14 und 27 Jahren alt", "Rhein-Neckar"] }] }), clock: () => clock }); item = await kinds.openCallsFor("which open calls for bands are open?"); assert.deepEqual(rows(item), ["Mannheim", "Opera School"]); assert.match(item.facts, /Mannheim \|.*a coaching programme, not a gig \| who may apply: zwischen 14 und 27 Jahren alt; Rhein-Neckar/); assert.match(item.facts, /Opera School \|.*who may apply: not read/); assert.match(item.facts, /Today is 20\d\d-\d\d-\d\d\. A fee/); assert.equal(rows(await kinds.openCallsFor("which open calls are open?"))[0], "Opera School");
  const { gigFacts } = await import("./infrastructure/auth-api/sigmund-page.mjs"); assert.match(gigFacts([{ title: "Mannheim", kind: "coaching", who: ["14 bis 27"] }]), /a coaching programme, not a gig \| who may apply: 14 bis 27\nAny words about one of these calls say who may apply/);
  assert.equal(await N.createSigmundNow({ calls: async () => ({ calls: [] }), clock: () => clock }).openCallsFor("open calls"), null);
  assert.match(news.find(found => found.kind === "call").facts, /An open call you found .* one of 1 open now/);
  searched.length = 0; out = await ask(member, "which open calls are open now?"); assert.match(out.prompt, /call: Open calls\n1 open call is open/); assert.equal(searched.length, 0); assert.match(String(S.RULES), /never give the part as the total/); assert.match(String(S.RULES), /names no country/);

  // Every new kind has its word on the card, in all four languages.
  const page = fs.readFileSync("assets/sigmund.js", "utf8");
  for (const kind of ["show", "story", "call", "post", "new", "office"]) assert.equal((page.match(new RegExp(`kinds: \\{[^}]*\\b${kind}: "`, "g")) || []).length, 4, kind);
  // The sources: public posts only, never a message, a friends-only post or a test payment.
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), wiring = index.slice(index.indexOf("const sigmundNow = ()"), index.indexOf("const sigmundHandler = ()"));
  assert.match(wiring, /\\\(test\\\)\/i\.test\(item\.name\)/, "an EPK marked (TEST) isn't news");
  assert.match(wiring, /audience = :public/); assert.match(wiring, /publicPostPreview\(item\)/); assert.match(wiring, /isBlockedPair/); assert.match(wiring, /!== "test"/);
  assert.ok(!/message/i.test(wiring.replace(/\(message, details\)|\bmessage, details/g, "")), "no message is read");
  console.log("Sigmund knows what's happening: ok");
})().catch(error => { console.error(error); process.exit(1); });
