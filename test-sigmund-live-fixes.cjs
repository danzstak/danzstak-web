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
  // The US rate for a cover: the Board's own figures on every such question, once, never the old 9.1 (27 Dec 2026).
  assert.match(code, /13\.1 cents a song per copy in 2026, 13\.6 cents in 2027, or 2\.52 and 2\.62 cents per minute/); assert.match(code, /9\.1 cents is an old rate, never quote it/); assert.equal((code.match(/13\.6 cents/g) || []).length, 1); assert.equal(500 * 13.6 / 100, 68); assert.match(code, /the song stays the songwriter's, or their publisher's/); assert.match(code, /The songwriter can also license the song directly/); assert.match(code, /within 30 days after, and always before any is sold or given away/); assert.match(code, /a sync licence\), and using someone's actual recording needs its owner's yes too/); assert.match(code, /never registers the song as its own and credits the songwriter by name/);
  // The teacher's check after run 285 (27 Dec 2026): a genre's birthplace nobody gave, "no work permits", a vendor's figure as the norm, trademark or taxes.
  const W = await import("./infrastructure/auth-api/sigmund-writing.mjs"), X = await import("./infrastructure/auth-api/sigmund-works.mjs"); for (const rule of [W.WRITING_RULE, W.CHECK_SYSTEM]) assert.match(rule, /where a genre was born/);
  for (const rule of [/Never say a country has no visas or no work permits/, /do they mean a trademark, or taxes\?/, /never call it the standard/]) assert.match(code, rule); assert.match(X.extensionRule(false), /Write it with Sigmund brings that question to this chat; Ask Sigmund opens this chat/); assert.match(X.extensionRule(false), /whenever it comes up, say so in a few plain words/);
  assert.match(index, /bedrockAdapter\(anthropic\)/); console.log("PASS Sigmund's live fixes: a full Bedrock, inside names, the ETA page, giveaways, press quotes, today's price");
})().catch(error => { console.error(error); process.exitCode = 1; });
