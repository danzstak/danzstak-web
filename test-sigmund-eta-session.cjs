// Two facts from Sigmund's teacher (26 Dec 2026), read on GOV.UK and SoundExchange that day, and the scrap before a link in a post.
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const S = await import("./infrastructure/auth-api/sigmund.mjs"), P = await import("./infrastructure/auth-api/sigmund-posts.mjs"), source = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8");
  // An Italian band with paid dates in England gets the ETA as needed, one each, before travel, with GOV.UK's words beside it.
  const question = "We're a band from Italy with 5 paid dates in England, do we need a visa?"; assert.match(question, S.UK_VISA_ASK);
  const eta = S.withUkVisaPages(question, []).find(item => item.url === "https://www.gov.uk/eta"); assert.match(eta.snippet, /Each person travelling needs an ETA/); assert.match(eta.snippet, /British or Irish citizen/);
  const visa = source.split("\n").find(line => line.includes("UK visas and paid gigs:")); assert.match(visa, /never \\"check whether you need one\\"/); assert.match(visa, /Italy, another EU country \(not Ireland\)/); assert.match(visa, /each person in the van needs their own/); assert.match(visa, /3-month Creative Worker concession/);
  // Somebody who only played on the record: AFM and SAG-AFTRA by name.
  const royalties = source.split("\n").find(line => line.includes("US royalty sign-ups")); assert.match(royalties, /SoundExchange: for featured artists and owners/); assert.match(royalties, /session player or back-up singer[\s\S]*AFM and SAG-AFTRA[\s\S]*name both/);
  // The scrap goes, the link and whole sentences stay.
  const url = "https://danzstak.com/gigs.html?src=facebook"; assert.equal(P.bareLinks(`Apply by 31 December. list: ${url}`), `Apply by 31 December. ${url}`);
  for (const whole of [`Apply here: ${url}`, `See the whole list: ${url}`, "Two things to bring: a stage plot and a setlist."]) assert.equal(P.bareLinks(whole), whole);
  console.log("PASS UK ETA, session players, no scrap before a link");
})().catch(error => { console.error(error); process.exit(1); });
