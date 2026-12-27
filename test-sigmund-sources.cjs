"use strict";
// Which pages Sigmund reads and cites first, and a list he ran together (his teacher's 7 p.m. run, 26 Dec 2026, checks deal-1 to deal-4).
const assert = require("node:assert/strict");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), page = url => ({ url, title: url }), hosts = items => items.map(item => new URL(item.url).hostname);
  const found = ["https://grokipedia.com/page/Radius_clause", "https://www.sellmerch.example/blog/merch-cut", "https://blog.tool.example/deals", "https://someband.example/tour", "https://www.pollstar.com/x", "https://law.vanderbilt.edu/review", "https://www.copyright.gov/x"].map(page);
  assert.deepEqual(hosts(S.betterPages(found)), ["law.vanderbilt.edu", "www.copyright.gov", "www.pollstar.com", "someband.example", "www.sellmerch.example", "blog.tool.example"]);
  assert.deepEqual(hosts(S.betterPages([found[0]])), ["grokipedia.com"], "alone, it is still something to read"); assert.deepEqual(S.betterPages([]), []);
  const plain = ["https://a.example/1", "https://b.example/2", "https://c.example/3"].map(page); assert.deepEqual(S.betterPages(plain), plain, "the search's own order otherwise");
  assert.equal(S.betterPages([page("https://notgrokipedia.com/x"), page("https://fakeascap.com/x")]).length, 2); assert.equal(hosts(S.betterPages([plain[0], page("https://fakebmi.com/x")]))[0], "a.example", "a name that only ends the same is no official body");

  const item = "chiedi quali città copre la clausola e per quanti giorni vale", run = `Prima di firmare: 1) ${item} 2) ${item} 3) ${item}. Poi scrivi.`;
  assert.equal(S.splitListed(run), `Prima di firmare:\n1) ${item}\n2) ${item}\n3) ${item}. Poi scrivi.`); assert.equal(S.splitListed(S.splitListed(run)), S.splitListed(run), "twice changes nothing");
  assert.equal(S.splitListed("Do this. 1. Ask which towns the radius clause covers now. 2. Ask how many days it lasts after the show. 3. Get it in writing before you sign.").split("\n").length, 4);
  for (const kept of ["Two ways: 1) by post 2) online.", "The set runs 1. 2. and 3. as before.", "In 2027 the rate is 13.6 cents. Doors at 8. Show at 9.", `1) ${item}\n2) ${item}`, "Class 41) and class 25) are both listed."]) assert.equal(S.splitListed(kept), kept);
  assert.equal(S.cleanAnswer({ answer: run, sources: [], confidence: "likely" }, 0).answer.split("\n").length, 4, "the connector gets it the same way");
  console.log("PASS sources: official bodies and trade press first, blogs last, the AI encyclopedia only when alone; a run-together list gets its lines");
})().catch(error => { console.error(error); process.exitCode = 1; });
