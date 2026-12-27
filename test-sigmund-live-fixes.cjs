"use strict";
// What his teacher found live on 27 Dec 2026 (run 281): no inside names, the ETA page in any language, giveaways with the promoter first,
// today's price, the press quotes box, and no lost answers when Bedrock is full (test-ai-epk.cjs has the switch itself).
const assert = require("node:assert/strict"), fs = require("node:fs");
(async () => {
  const s = await import("./infrastructure/auth-api/sigmund.mjs"), p = await import("./infrastructure/auth-api/sigmund-publicist.mjs"), code = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8"), index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.equal(s.dropInsideNames("Here are the words.\nNo <flyers> item shows open for you. Friday at 8."), "Here are the words.\n Friday at 8.".replace("\n ", "\n") ); assert.equal(s.dropInsideNames("See <help>"), "See"); assert.equal(s.dropInsideNames("Use <b> and 3 < 5."), "Use <b> and 3 < 5.");
  assert.match(code, /dropInventedPlaces\(dropInsideNames\(out\.answer\)/);
  const eta = question => s.withUkVisaPages(question, []).some(item => item.url === "https://www.gov.uk/eta");
  for (const ask of ["siamo una band italiana, ci serve il visto per suonare a Londra?", "Che documenti servono per suonare nel Regno Unito?", "faut-il un visa pour jouer au Royaume-Uni ?", "necesitamos permiso de trabajo para tocar en Inglaterra", "do we need papers to play in Leeds", "do i need a visa for the uk"]) assert.ok(eta(ask), ask);
  for (const ask of ["we have a gig in London, how do we get press", "abbiamo visto un bel locale", "do we need a visa for canada"]) assert.ok(!eta(ask), ask);
  assert.ok(p.asksAboutPress("how do radio ticket giveaways work")); assert.match(p.PUBLICIST_RULE, /agree the tickets with the promoter: how many and for which show; only then the station/);
  for (const rule of [/name that box, \\"Press quotes, one per line\\", in your first sentence/, /which one holds today and give that one/, /never write one to a member/, /"tponights\\" is|tponights/, /don't say what is or isn't open for them/]) assert.match(code, rule);
  assert.match(index, /bedrockAdapter\(anthropic\)/); console.log("PASS Sigmund's live fixes: a full Bedrock, inside names, the ETA page, giveaways, press quotes, today's price");
})().catch(error => { console.error(error); process.exitCode = 1; });
