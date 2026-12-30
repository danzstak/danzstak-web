"use strict";
// Royalty services (docs/tasks/98-royalty-find-log-claim-join.md, step 1): the list, its two made copies, and which services fit.
const assert = require("assert");
const fs = require("fs");
const { execFileSync } = require("child_process");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const source = JSON.parse(read("data/royalty-services.json")), list = require("./assets/royalty-services.js"), R = require("./assets/royalties-core.js");
  const server = await import("./infrastructure/auth-api/royalty-services.mjs"), { cleanSheet } = await import("./infrastructure/auth-api/royalty-sheet.mjs");

  // The list: every id once, known groups and states, only https links on the page, nothing unsettled in the public copy.
  const ids = source.map(service => service.id), GROUPS = ["society", "neighbouring", "everything", "administrator", "mechanical", "platform", "union"], STATES = ["open", "check", "closed", "via", "invite", "notyet"];
  assert.equal(new Set(ids).size, ids.length, "every id once"); assert.ok(ids.length >= 190, `${ids.length} services`);
  for (const service of source) {
    assert.ok(GROUPS.includes(service.group), `${service.id} group`); assert.ok(STATES.includes(service.status), `${service.id} status`); assert.ok(["song", "recording", "both"].includes(service.side), `${service.id} side`);
    assert.ok(Array.isArray(service.who) && service.who.length && service.who.every(as => ["writer", "performer", "owner", "session"].includes(as)), `${service.id} who`);
    assert.ok(!("gaps" in service), `${service.id}: gaps stay out of the repo`);
  }
  for (const service of list) assert.ok(service.join_url === "" || /^https:\/\//.test(service.join_url), `${service.id}: only https gets a button`);
  for (const id of ["musicautor", "pam-cg", "filscap", "sodav"]) { const service = list.find(item => item.id === id); if (service) assert.equal(service.join_url, "", `${id}: http, no button`); }
  assert.equal(list.find(item => item.id === "mcsk").join_url, "", "MCSK: no link"); assert.equal(list.find(item => item.id === "mcsk").status, "check");
  assert.doesNotMatch(read("data/royalty-services.json") + read("assets/royalty-services.js"), /"gaps"/);

  // Both made copies match the source, and the page's copy is loaded only when Services opens (not precached).
  execFileSync(process.execPath, ["scripts/make-royalty-services.cjs", "--check"], { stdio: "pipe" });
  assert.deepEqual(server.ROYALTY_SERVICES.map(service => service.id), ids); assert.deepEqual(list.map(service => service.id), ids);
  assert.ok(!read("service-worker.js").includes("royalty-services.js"), "not precached"); assert.ok(!read("royalties.html").includes("royalty-services.js"), "loaded on demand");
  assert.match(read("assets/royalties.js"), /assets\/royalty-services\.js\?v=\d+/);

  // The server keeps the new answers, checks them against the list, and reads an older "in the US" answer as US.
  const keep = answers => cleanSheet({ answers, songs: [] }).sheet?.answers;
  assert.deepEqual(keep({ us: "yes" }), { us: "yes", country: "US" }); assert.deepEqual(keep({ us: "no" }), { us: "no" });
  assert.deepEqual(keep({ country: "DE", recorded: "many", part: "session", listed: "unsure", society: "gema", joined: ["gema", "gvl", "made-up", "gema"] }), { part: "session", listed: "unsure", country: "DE", recorded: "many", society: "gema", joined: ["gema", "gvl"] });
  assert.deepEqual(keep({ country: "Germany", recorded: "xx", part: "drummer", society: "soundexchange", listed: "maybe" }), {}, "nothing that isn't on the lists");
  assert.ok(cleanSheet({ answers: { joined: ids.slice(0, 61) }, songs: [] }).error, "at most 60 joined");
  assert.ok(cleanSheet({ answers: { joined: "bmi" }, songs: [] }).error);
  assert.deepEqual(keep({ listed: "yes", passport: "FR", citizen: "FR", citizenship: "FR" }), { listed: "yes" }, "only the answer, never which passport");

  // fits(): never a closed or not-yet service; at most one songwriters' society joined; ASCAP and BMI side by side, never one picked.
  const fit = answers => R.fits(answers, list), state = (rows, id) => rows.find(row => row.id === id)?.state, part = (rows, id) => rows.find(row => row.id === id)?.part;
  const societies = new Set(list.filter(service => service.group === "society").map(service => service.id));
  const artists = {
    usBmi: { wrote: "yes", role: "both", part: "act", country: "US", recorded: "US", pro: "bmi", society: "bmi", admin: "no", way: "self" },
    usNone: { wrote: "yes", role: "both", part: "act", country: "US", recorded: "US", pro: "none", admin: "no", way: "self" },
    usPublisher: { wrote: "yes", role: "none", country: "US", pro: "ascap", admin: "yes" },
    usSession: { wrote: "no", role: "performer", part: "session", country: "US", recorded: "US" },
    deDj: { wrote: "yes", role: "owner", country: "DE", recorded: "DE", pro: "none", admin: "no", way: "self" },
    frSinger: { wrote: "no", role: "performer", part: "act", country: "FR", recorded: "FR" },
    itWriter: { wrote: "yes", role: "both", part: "act", country: "IT", recorded: "IT", pro: "none", admin: "no", way: "self" },
    keWriter: { wrote: "yes", role: "none", country: "KE", pro: "none", admin: "no", way: "self" }
  };
  for (const [who, answers] of Object.entries(artists)) {
    const rows = fit(answers);
    assert.ok(R.ready(answers), `${who} answered everything`);
    for (const row of rows) { const service = list.find(item => item.id === row.id); assert.ok(!["closed", "notyet"].includes(service.status), `${who}: ${row.id} is ${service.status}`); }
    assert.ok(rows.filter(row => row.state === "joined" && societies.has(row.id) && list.find(item => item.id === row.id).who.includes("writer") && list.find(item => item.id === row.id).side === "song").length <= 1, `${who}: one society`);
    assert.equal(new Set(rows.map(row => row.id)).size, rows.length, `${who}: each service once`);
    assert.ok(!rows.some(row => row.state === "check" && list.find(item => item.id === row.id).iso !== answers.country), `${who}: "check" only at home`);
    const claiming = rows.filter(row => ["songtrust", "hfa", "tunecore-publishing", "distrokid-publishing", "symphonic-publishing"].includes(row.id) && row.state === "fits");
    assert.ok(claiming.length <= 1, `${who}: never two administrators on the same songs`);
  }
  // US duo: the BMI writer sees BMI joined and no other society; their partner with none sees ASCAP and BMI, A to Z, AllTrack under them.
  let rows = fit(artists.usBmi);
  assert.equal(state(rows, "bmi"), "joined"); for (const id of ["ascap", "sesac", "gmr", "alltrack"]) assert.equal(state(rows, id), undefined, `BMI writer: no ${id}`);
  assert.equal(state(rows, "mlc"), "fits"); assert.equal(state(rows, "soundexchange"), "fits");
  rows = fit(artists.usNone);
  assert.equal(state(rows, "ascap"), "fits"); assert.equal(state(rows, "bmi"), "fits"); assert.ok(rows.findIndex(row => row.id === "ascap") < rows.findIndex(row => row.id === "bmi"));
  assert.equal(state(rows, "sesac"), "invite"); assert.equal(state(rows, "gmr"), "invite"); assert.ok(rows.findIndex(row => row.id === "alltrack") > rows.findIndex(row => row.id === "bmi"));
  assert.equal(rows.find(row => row.id === "ascap").why, rows.find(row => row.id === "bmi").why, "the same words for both: never picks one");
  assert.equal(state(rows, "songtrust"), "notnow"); assert.equal(state(rows, "ppl-uk"), "maybe"); assert.equal(part(rows, "ppl-uk"), "abroad");
  // US writer with a publisher: The MLC and the administrators are for the publisher; ask them first.
  rows = fit(artists.usPublisher);
  assert.equal(state(rows, "ascap"), "joined"); assert.equal(state(rows, "mlc"), "notnow"); assert.match(rows.find(row => row.id === "mlc").why, /Ask them first/);
  for (const id of ["songtrust", "hfa", "tunecore-publishing", "distrokid-publishing", "symphonic-publishing"]) assert.equal(state(rows, id), "notnow", id);
  // US session bassist: the AFM & SAG-AFTRA Fund, not SoundExchange; no songs side.
  rows = fit(artists.usSession);
  assert.equal(state(rows, "afm-sagaftra-fund"), "fits"); assert.equal(state(rows, "soundexchange"), undefined); assert.ok(!rows.some(row => row.part === "song"));
  // German DJ who writes and owns: GEMA for the songs, GVL and SoundExchange for the recordings, The MLC through the society.
  rows = fit(artists.deDj);
  assert.equal(state(rows, "gema"), "fits"); assert.equal(state(rows, "gvl"), "fits"); assert.equal(state(rows, "soundexchange"), "fits"); assert.equal(state(rows, "c3s"), undefined, "not open yet");
  assert.match(rows.find(row => row.id === "mlc").why, /Ask your society first/); assert.equal(state(rows, "ppl-uk"), "maybe");
  // French singer who wrote nothing and owns nothing: performers' bodies only; PPL only with a tie to its list.
  rows = fit(artists.frSinger);
  assert.ok(!rows.some(row => row.part === "song")); assert.equal(state(rows, "adami"), "fits"); assert.equal(state(rows, "sacem"), undefined); assert.equal(state(rows, "ppl-uk"), undefined);
  assert.equal(state(fit({ ...artists.frSinger, listed: "yes" }), "ppl-uk"), "maybe"); assert.ok(R.asksListed(artists.frSinger)); assert.ok(!R.asksListed(artists.usSession));
  // Italian self-releasing writer: Soundreef open, SIAE under "Check these first".
  rows = fit(artists.itWriter);
  assert.equal(state(rows, "soundreef"), "fits"); assert.equal(state(rows, "siae"), "check"); assert.equal(part(rows, "siae"), "check");
  // Kenyan writer: MCSK under "Check these first", with no link.
  rows = fit(artists.keWriter);
  assert.equal(state(rows, "mcsk"), "check"); assert.equal(list.find(item => item.id === "mcsk").join_url, "");
  // Joined services show as joined; an older sheet that said only "in the US" counts as US.
  assert.equal(state(fit({ ...artists.deDj, joined: ["gvl"] }), "gvl"), "joined");
  assert.equal(R.normal({ us: "yes" }).country, "US"); assert.equal(R.normal({ us: "no" }).country, undefined); assert.ok(R.questions({ us: "no" }).includes("country"));

  // Copy: no amounts owed, no member numbers, no Facebook, no inline script or style on the page.
  const page = read("assets/royalties.js"), core = read("assets/royalties-core.js");
  assert.doesNotMatch(page + core, /they owe you|you are owed|Facebook/i); assert.doesNotMatch(page + core, /innerHTML|style=|onclick=/);
  for (const words of ["Streams and downloads. Ask if it also claims your music on YouTube.", "One place collects for each country, so pick one.", "Details in English", "Ready from your sheet", "Only you do this part", "I've joined"]) assert.ok(page.includes(words), words);
  console.log(`PASS royalty services: ${ids.length} services, two copies in step, only https links, never a closed one, one society at a time, eight test artists`);
})().catch(error => { console.error(error); process.exitCode = 1; });
