"use strict";
// Sigmund's fixes after the third graded listing test (19 Dec night): each miss has a check here.
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { pathToFileURL } = require("url");
const load = file => import(pathToFileURL(path.resolve(file)).href);

(async () => {
  const S = await load("infrastructure/auth-api/sigmund.mjs");
  const source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8").replace(/\r\n/g, "\n");

  // #37: a UK visa or work question carries GOV.UK's own pages, first, once each.
  for (const q of ["do i need a visa to play in the uk from the us", "Work permit for a London gig?", "ETA for playing Glasgow", "can i do a paid engagement in england"]) {
    assert.ok(S.UK_VISA_ASK.test(q), q);
  }
  for (const q of ["do i need a visa for germany", "uk record shops that stock vinyl", "how do i get my track on the radio in italy"]) {
    assert.equal(S.UK_VISA_ASK.test(q), false, q);
  }
  const web = [{ url: "https://blog.example.com/visas" }, { url: "https://www.gov.uk/eta" }, { url: "https://a.com/" }, { url: "https://b.com/" }, { url: "https://c.com/" }];
  const withGov = S.withUkVisaPages("do i need a visa to play in the uk from the us", web);
  assert.deepEqual(withGov.slice(0, 3).map(item => item.url), S.UK_VISA_SOURCES.map(item => item.url));
  assert.equal(withGov.filter(item => item.url === "https://www.gov.uk/eta").length, 1, "no page twice");
  assert.ok(withGov.length <= 6);
  assert.equal(S.withUkVisaPages("how do i press vinyl", web), web, "other questions untouched");
  for (const item of S.UK_VISA_SOURCES) {
    assert.ok(S.isOfficialPage(item), item.url);
    assert.match(item.title, /\(GOV\.UK\)$/);
  }
  const ppe = S.UK_VISA_SOURCES[0].snippet;
  assert.match(ppe, /written invitation from a UK-based organisation/);
  assert.match(ppe, /must do the engagement in the first month/);
  assert.match(S.UK_VISA_SOURCES[1].snippet, /certificate of sponsorship/);
  assert.match(S.UK_VISA_SOURCES[1].snippet, /3 months or less, you may be able to use the Creative Worker visa concession/);
  assert.match(S.UK_VISA_SOURCES[2].snippet, /the USA/);
  assert.match(source, /webItems = withUkVisaPages\(question, webItems\);\n\s+if \(reader\) webItems = await readTopPages\(reader, officialFirst\(webItems\)\);/);

  // #13: never tell the member where a rule came from.
  assert.match(S.RULES, /no 'the owner', 'the owner's list'/);
  // #23: genre fit only from the item's own genres.
  assert.match(S.RULES, /call a <danzstak> item a fit for a genre only when its own facts list that genre/);
  // #44 (19 Dec, then 20 Dec): the buyer pays 6% plus $1 under $30, as fees.mjs charges; both parts, with the total worked out.
  assert.match(S.RULES, /the buyer pays 6% of the price plus \$1 when the order is under \$30/);
  assert.match(S.RULES, /\$20 \+ \$1\.20 \+ \$1 = \$22\.20/);
  assert.ok(!/the 6% in Help is the ticket fee/.test(S.RULES), "the 19 Dec rule that dropped the $1 is gone");
  const { buyerFees } = await import(require("url").pathToFileURL(require("path").resolve("infrastructure/auth-api/fees.mjs")).href);
  assert.equal(buyerFees(2000), 220, "the worked example matches fees.mjs: $1.20 + $1 on a $20 ticket");
  // 20 Dec #23/#47 kind fit, #54 one station once and no talk of rows, #42 today's names.
  assert.match(S.RULES, /a hostel, bar, restaurant or hotel listed under radio is not a radio station/);
  assert.match(S.RULES, /count it once\. Never explain an answer with talk of database rows/);
  assert.match(S.RULES, /exactly as the <help> items name them today/);
  // #50: never say a named place is missing unless DanzStak was searched for it; the sorter looks it up by name.
  assert.match(S.RULES, /not on DanzStak only when the <danzstak> items were searched for it and came back empty/);
  assert.match(S.CLASSIFY_SYSTEM, /names one club, promoter, shop or station \(even to ask for its email or booker\), pick its kind and put its name in query/);
  // #41: plain words about other AI apps, and where to find him on DanzStak; the show only when asked. Since 21 Dec
  // (owner: "Submit without sign-in") the answer is how to add him, from the connector page.
  assert.match(S.RULES, /Adding you to Claude, ChatGPT or another AI app.{0,80}danzstak\.com\/sigmund-connector\.html shows how/);
  assert.match(S.RULES, /tap your face beside the search bar at the top/);
  assert.match(S.RULES, /Never say plugin, MCP, server or app store/);
  assert.match(S.RULES, /Mention your show only when asked about you or your show/);
  // The ticket rule agrees with Help.
  const tickets = S.searchHelp("en", "how do event tickets work").find(item => item.id === "products-tickets");
  assert.ok(tickets && /^Price: 6%\./.test(tickets.a) && /You keep the full ticket price; the buyer pays the fee/.test((S.searchHelp("en", "how do i sell tickets").find(item => item.id === "events-sell") || {}).a || ""));

  // #48 (the 8:38 p.m. run): a French question got an English answer that talked about languages. The question's own
  // language wins; the app's setting is only the fallback; he never comments on it.
  assert.match(S.RULES, /Answer in the language the <question> is written in/);
  assert.match(S.RULES, /<language> is only the app's setting, used when the question's own language isn't clear/);
  assert.match(S.RULES, /or that it differs from the app's setting: just answer in it/);
  assert.doesNotMatch(S.RULES, /Answer in the member's language \(given as <language>\)/);

  // Owner 20 Dec: SFScoop is a proof-of-engagement site: artists send pitches to playlist curators and promote there,
  // people earn SFS tokens by engaging with artists. Never part of DanzStak; only in playlist/stream/promotion answers.
  assert.match(S.RULES, /Playlists and streaming[^\n]*people earn SFS tokens by engaging with artists' promotions/);
  assert.match(S.RULES, /artists send pitches to playlist curators and promote their music/);
  assert.match(S.RULES, /Never call SFScoop part of DanzStak[^\n]*leave it out of every answer that isn't about playlists, streams or promotion/);
  assert.match(S.RULES, /Never promise placements or stream counts, and never invent SFScoop prices or token amounts/);
  assert.doesNotMatch(S.RULES, /sfscoop\.com/i);
  assert.match(S.RULES, /members never pay for streams or pay to get tracks on playlists/);
  assert.match(S.RULES, /buying streams or paid playlist placement breaks Spotify's and other outlets' rules, and never suggest either/);

  console.log("sigmund eval fixes 3: ok");
})().catch(error => { console.error(error); process.exit(1); });
