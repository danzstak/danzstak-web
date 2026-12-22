// SIGMUND-BRAND part 1: lookalike web addresses (docs/sigmund-training/finder.md Part 13 point 5: "each day Sigmund
// reads the public certificate logs at crt.sh for new certificates whose names carry DanzStak or a name on the list.
// DanzStak's own addresses are skipped").
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const B = await import("./infrastructure/auth-api/sigmund-brand.mjs");
  const DAY = 86400000;
  const NOW = Date.parse("2026-12-17T10:00:00Z");

  // --- The patterns: letters and digits, every gap a wildcard; too short, nothing.
  assert.equal(B.crtshPattern("DanzStak"), "%danzstak%");
  assert.equal(B.crtshPattern("Sleeping Dragon Records"), "%sleeping%dragon%records%");
  assert.equal(B.crtshPattern("DJ  Eroticon!"), "%dj%eroticon%");
  assert.equal(B.crtshPattern("Zi"), "");
  assert.equal(B.crtshPattern(""), "");

  // --- The day's lookups: DanzStak first, then the owner's names, no repeats, at most 9 (Claude's choice).
  assert.deepEqual(B.brandQueries([]).map(q => q.pattern), ["%danzstak%"], "until the owner gives his names, only DanzStak");
  const queries = B.brandQueries(["Sleeping Dragon Records", "danz stak", "DANZSTAK", "Zi", "Cyber Punx"]);
  assert.deepEqual(queries.map(q => q.pattern), ["%danzstak%", "%sleeping%dragon%records%", "%danz%stak%", "%cyber%punx%"], "in the list's order, a repeat of DanzStak dropped");
  assert.deepEqual(queries.map(q => q.kind), ["danzstak", "name", "name", "name"], "only DanzStak's own lookup says danzstak; a name stays a name");
  assert.equal(B.brandQueries(Array.from({ length: 20 }, (_, i) => `Name number ${i}`)).length, B.BRAND_CAPS.lookups);
  assert.equal(B.BRAND_CAPS.lookups, 9);
  assert.equal(B.crtshUrl("%danzstak%"), "https://crt.sh/?q=%25danzstak%25&output=json&exclude=expired&deduplicate=Y");

  // --- crt.sh's answer: hosts from every certificate's names, wildcards folded, each with its first logged day.
  const answer = JSON.stringify([
    { name_value: "danzstak-login.example\nwww.danzstak-login.example", common_name: "danzstak-login.example", entry_timestamp: "2026-12-16T08:01:02.123", not_before: "2026-12-16T07:00:00" },
    { name_value: "*.danzstak-login.example", common_name: "danzstak-login.example", entry_timestamp: "2026-12-10T08:01:02" },
    { name_value: "danzstak.com\nwww.danzstak.com\napi.danzstak.com", common_name: "danzstak.com", entry_timestamp: "2026-12-01T00:00:00" },
    { name_value: "not a host\n10.0.0.1\nx", common_name: "", entry_timestamp: "" },
    { name_value: "danzstakshop.example", common_name: "", entry_timestamp: "", not_before: "2026-11-30T12:00:00" }
  ]);
  const hosts = B.crtshHosts(answer);
  const byHost = Object.fromEntries(hosts.map(row => [row.host, row.seenAt]));
  assert.equal(byHost["danzstak-login.example"], "2026-12-10", "a wildcard counts as the name under it, and the earliest day wins");
  assert.equal(byHost["www.danzstak-login.example"], "2026-12-16");
  assert.equal(byHost["danzstakshop.example"], "2026-11-30", "no logged day: the certificate's own start day");
  assert.ok(!Object.keys(byHost).some(host => /\s|^10\.|^x$/.test(host)), "only plain host names");
  assert.equal(B.crtshHosts("<html>502</html>"), null, "a page that isn't JSON is no answer");
  assert.equal(B.crtshHosts("{}"), null);

  // --- The finds: the name's letters in the host, never DanzStak's own.
  const finds = B.lookalikeFinds(hosts, queries[0]);
  assert.deepEqual(finds.map(row => row.host).sort(), ["danzstak-login.example", "danzstakshop.example", "www.danzstak-login.example"]);
  assert.ok(finds.every(row => row.kind === "danzstak"));
  const nameFinds = B.lookalikeFinds([{ host: "sleeping-dragon-records.example", seenAt: "2026-12-12" }, { host: "sleeping.example", seenAt: "" }], queries[1]);
  assert.deepEqual(nameFinds, [{ host: "sleeping-dragon-records.example", seenAt: "2026-12-12", kind: "name" }], "the whole name has to be there, and the name itself is never kept");

  // --- Kept: one row per host, its earliest days, newest first, at most cap.
  const merged = B.mergeBrandFinds([{ host: "a.example", seenAt: "2026-12-01", foundAt: "2026-12-02T10:00:00.000Z", kind: "name" }], [{ host: "A.example", seenAt: "2026-11-30", foundAt: "2026-12-17T10:00:00.000Z", kind: "danzstak" }, { host: "b.example", seenAt: "2026-12-16", foundAt: "2026-12-17T10:00:00.000Z", kind: "danzstak" }, { host: "bad host", foundAt: "x" }]);
  assert.deepEqual(merged, [{ host: "b.example", seenAt: "2026-12-16", foundAt: "2026-12-17T10:00:00.000Z", kind: "danzstak" }, { host: "a.example", seenAt: "2026-11-30", foundAt: "2026-12-02T10:00:00.000Z", kind: "name" }]);
  assert.equal(B.mergeBrandFinds([], Array.from({ length: 300 }, (_, i) => ({ host: `h${i}.example`, foundAt: "2026-12-17" }))).length, 200);

  // --- Daily.
  assert.equal(B.brandDue("", NOW), true);
  assert.equal(B.brandDue(new Date(NOW - DAY / 2).toISOString(), NOW), false);
  assert.equal(B.brandDue(new Date(NOW - DAY).toISOString(), NOW), true);

  // --- The step.
  const store = (over = {}) => {
    const state = { saved: null, checkedAt: "", finds: [{ host: "www.danzstak-login.example", seenAt: "2026-12-16", foundAt: "2026-12-16T10:00:00.000Z", kind: "danzstak" }], ...over };
    return { state, ownerNames: async () => ["Sleeping Dragon Records"], brandCheckedAt: async () => state.checkedAt, brandFinds: async () => state.finds, saveBrandFinds: async value => { state.saved = value; } };
  };
  const urls = [];
  const fetchJson = async url => { urls.push(url); return url.includes("%25danzstak%25") ? { ok: true, body: answer } : { ok: true, body: "[]" }; };

  // A live day: DanzStak and each name looked up once, from the run's budget; the finds kept, counts only in the report.
  let taken = 0;
  const live = store();
  const report = await B.createBrandStep({ fetchJson, store: live, clock: () => NOW })({ take: kind => { assert.equal(kind, "fetches"); taken += 1; return true; }, dryRun: false });
  assert.deepEqual(report, { stopped: "DONE", lookups: 2, answered: 2, hosts: 6, finds: 3, newFinds: 2 });
  assert.equal(taken, 2, "each lookup is one fetch from the run's budget");
  assert.deepEqual(urls, [B.crtshUrl("%danzstak%"), B.crtshUrl("%sleeping%dragon%records%")]);
  assert.equal(live.state.saved.at, new Date(NOW).toISOString());
  assert.deepEqual(live.state.saved.finds.map(row => row.host), ["danzstak-login.example", "danzstakshop.example", "www.danzstak-login.example"]);
  assert.equal(live.state.saved.finds.find(row => row.host === "www.danzstak-login.example").foundAt, "2026-12-16T10:00:00.000Z", "a host he already had keeps the day he first found it");
  assert.ok(!JSON.stringify(live.state.saved).includes("Sleeping"), "the owner's names are never kept with the finds");

  // Checked less than a day ago: nothing looked up.
  urls.length = 0;
  assert.equal((await B.createBrandStep({ fetchJson, store: store({ checkedAt: new Date(NOW - 3600000).toISOString() }), clock: () => NOW })({ dryRun: false })).stopped, "NOT_DUE");
  assert.equal(urls.length, 0);

  // The budget says no: no lookup.
  assert.deepEqual(await B.createBrandStep({ fetchJson, store: store(), clock: () => NOW })({ take: () => false, dryRun: false }), { stopped: "CAP", lookups: 0, answered: 0, hosts: 0, finds: 0, newFinds: 0 });

  // crt.sh refuses (or its robots.txt says no): the check stops there, and the next run tries again.
  const refusedStore = store();
  const refused = await B.createBrandStep({ fetchJson: async () => ({ ok: false, reason: "refused", status: 429 }), store: refusedStore, clock: () => NOW })({ dryRun: false });
  assert.equal(refused.stopped, "REFUSED");
  assert.equal(refused.lookups, 1, "no second lookup after a refusal");
  assert.equal(refusedStore.state.saved, null, "nothing kept, so the day isn't marked done");

  // crt.sh is down (it often answers 502): every lookup tried, nothing kept, tried again next run.
  const downStore = store();
  const down = await B.createBrandStep({ fetchJson: async () => ({ ok: false, reason: "unreachable", status: 502 }), store: downStore, clock: () => NOW })({ dryRun: false });
  assert.equal(down.stopped, "NO_ANSWER");
  assert.equal(down.lookups, 2);
  assert.equal(downStore.state.saved, null);

  // A practice run looks up and keeps nothing.
  const practice = store();
  const dry = await B.createBrandStep({ fetchJson, store: practice, clock: () => NOW })({ dryRun: true });
  assert.equal(dry.stopped, "DONE");
  assert.equal(practice.state.saved, null);

  // Out of time: it stops.
  let tick = NOW;
  const slow = await B.createBrandStep({ fetchJson: async url => { tick += 4 * 60000; return fetchJson(url); }, store: store(), clock: () => tick })({ dryRun: false });
  assert.equal(slow.stopped, "TIME");
  assert.equal(slow.lookups, 1);

  // --- The finder runs it from its own budget, after the web search; built only with brand-watch and the web on.
  const finderSrc = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/sigmund-finder.mjs"), "utf8");
  assert.match(finderSrc, /if \(off\.has\("brand-watch"\) \|\| off\.has\("web"\)\) brandWatch = null;/);
  assert.match(finderSrc, /brandWatch\(\{ take: kind => budget\.take\(kind\), dryRun: Boolean\(dryRun\), endMs \}\)/, "lookups come out of the run's budget");
  assert.ok(finderSrc.indexOf("brandWatch({ take") > finderSrc.indexOf("const budget = createBudget("), "after the budget is made");
  const lambdaSrc = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/sigmund-finder-lambda.mjs"), "utf8");
  assert.match(lambdaSrc, /const brandWatch = on\("brand-watch"\) && on\("web"\) && typeof built\.brandPage === "function" \? createBrandStep\(/, "built only with its switch and the web's on");
  assert.match(lambdaSrc, /brandPage: finderPageReader\(\{ timeoutMs: 30000, maxBytes: 3000000 \}\)/, "the same reader rules (robots.txt, public https, refusals)");

  // --- The day's check is kept apart from the last run (17 Dec 2026): it runs once a day, at 2 a.m., and the 3, 4 and
  // 5 a.m. runs find it NOT_DUE, which on its own would hide the morning's check from Admin. Only a run that really
  // looked keeps it, with its time and counts only; a switched-off finder keeps nothing.
  {
    const F = await import("./infrastructure/auth-api/sigmund-finder.mjs");
    const brain = { cities: [{ name: "Paris", country: "France", cc: "FR" }], lanes: { club: { queries: ["techno club {city}"] } } };
    const finderRun = async (brandWatch, { enabled = true, dryRun = false } = {}) => {
      const kept = { lastRuns: [], brandRuns: [] };
      const fake = {
        enabled: async () => enabled, brain: async () => brain, dayUsage: async () => ({ brave: 0, usd: 0 }), addDayUsage: async () => {},
        seen: async () => null, markSeen: async () => {}, exists: async () => false, saveRow: async () => true, saveContact: async () => {},
        bump: async () => {}, saveCursor: async () => {}, writeRun: async () => {}, saveLastRun: async summary => { kept.lastRuns.push(summary); },
        saveBrandRun: async summary => { kept.brandRuns.push(summary); }
      };
      await F.createSigmundFinder({ search: { search: async () => [] }, fetchPage: async () => null, judge: async () => ({ code: "NONE" }), mx: async () => "ok", suppressed: async () => new Set(), store: fake, connectors: { off: [] }, brandWatch, clock: () => NOW, dryRun }).run();
      return kept;
    };
    const looked = await finderRun(async () => ({ stopped: "DONE", lookups: 9, answered: 9, hosts: 41, finds: 2, newFinds: 1, extra: "never" }));
    assert.deepEqual(looked.brandRuns, [{ at: new Date(NOW).toISOString(), dryRun: false, stopped: "DONE", lookups: 9, answered: 9, hosts: 41, finds: 2, newFinds: 1 }], "the run that looked keeps the day's check");
    assert.deepEqual(looked.lastRuns[0].brand, { stopped: "DONE", lookups: 9, answered: 9, hosts: 41, finds: 2, newFinds: 1 }, "and the last run still carries it");
    const later = await finderRun(async () => ({ stopped: "NOT_DUE", lookups: 0, answered: 0, hosts: 0, finds: 0, newFinds: 0 }));
    assert.deepEqual(later.brandRuns, [], "a later run of the night (not due) never overwrites the day's check");
    assert.equal(later.lastRuns[0].brand.stopped, "NOT_DUE");
    const practice = await finderRun(async () => ({ stopped: "NO_ANSWER", lookups: 9, answered: 0, hosts: 0, finds: 0, newFinds: 0 }), { dryRun: true });
    assert.deepEqual(practice.brandRuns.map(run => [run.dryRun, run.stopped]), [[true, "NO_ANSWER"]], "a practice run says so, and a day crt.sh didn't answer shows too");
    const failed = await finderRun(async () => { throw new Error("boom"); });
    assert.deepEqual(failed.brandRuns.map(run => run.stopped), ["BRAND_ERROR"], "a failed check shows as failed");
    const switchedOff = await finderRun(async () => ({ stopped: "DONE", lookups: 9 }), { enabled: false });
    assert.deepEqual([switchedOff.brandRuns, switchedOff.lastRuns], [[], []], "a switched-off finder keeps nothing");
    const none = await finderRun(null);
    assert.deepEqual(none.brandRuns, [], "no check this run (switched off): nothing kept");
    assert.match(lambdaSrc, /async saveBrandRun\(summary\) \{\s+await db\.send\(new UpdateItemCommand\(\{ TableName: tables\.ops, Key: \{ sessionId: S\(SETTINGS_ID\) \}, UpdateExpression: "SET brandRun = :r", ExpressionAttributeValues: \{ ":r": S\(JSON\.stringify\(summary\)\) \} \}\)\);/, "one attribute on Sigmund's own record");
  }

  // The reader's JSON mode: robots.txt obeyed, a refusal is a refusal.
  const L = await import("./infrastructure/auth-api/sigmund-finder-lambda.mjs");
  const calls = [];
  const fetcher = async url => {
    calls.push(url);
    if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow: /blocked\n", { status: 200, headers: { "content-type": "text/plain" } });
    if (url.includes("/blocked")) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    if (url.includes("busy")) return new Response("slow down", { status: 429, headers: { "content-type": "text/plain" } });
    return new Response(answer, { status: 200, headers: { "content-type": "application/json" } });
  };
  const reader = L.finderPageReader({ fetcher, resolver: async () => [{ address: "93.184.216.34", family: 4 }] });
  const ok = await reader("https://crt.sh/?q=%25danzstak%25&output=json", { json: true });
  assert.equal(ok.ok, true);
  assert.equal(B.crtshHosts(ok.body).length, 6);
  assert.deepEqual(await reader("https://crt.sh/blocked?q=x", { json: true }), { ok: false, reason: "robots" });
  assert.equal((await reader("https://crt.sh/?q=busy", { json: true })).reason, "refused");
  assert.equal((await reader("https://crt.sh/?q=%25danzstak%25&output=json")).ok, false, "without json: true, a JSON answer isn't a page");

  // The store keeps hosts and days only, on ops#sigmund (brandAt, brandFinds).
  assert.match(lambdaSrc, /UpdateExpression: "SET brandAt = :a, brandFinds = :f"/);

  console.log("test-sigmund-brand: all checks passed");
})().catch(error => { console.error(error); process.exit(1); });
