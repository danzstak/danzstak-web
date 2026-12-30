"use strict";
// A list of clubs ends with the offer to write the first one, and a number nobody gave stays out of his line (real model and his teacher, 30 Dec 2026).
const assert = require("node:assert/strict"), at = name => import(`./infrastructure/auth-api/${name}.mjs`);
(async () => {
  const { offersFirst } = await at("sigmund"), { givenCounts } = await at("sigmund-turn"), found = "club: No Requests\nPortland, techno [2] REΛLM (realm.example) The Get Down";
  const list = "Two say techno on their own sites:\n- No Requests, 326 SW Broadway, downtown. House and techno.\n- REΛLM. Calls itself a venue for techno.\n\nHours change, so check the calendar.";
  assert.equal(offersFirst(list, found), `${list}\n\nWant me to write No Requests?`); assert.equal(offersFirst(offersFirst(list, found), found), offersFirst(list, found), "never twice");
  assert.match(offersFirst(list, found, "it"), /Vuoi che scriva a No Requests\?$/); assert.match(offersFirst(list, found, "fr"), /j'écrive à No Requests \?$/); assert.match(offersFirst(list, found, "es"), /¿Quieres que le escriba a No Requests\?$/);
  assert.match(offersFirst("- **The Get Down** (checked Dec 1)", found), /write The Get Down\?$/); assert.equal(offersFirst("- Club Nowhere, techno", found), "- Club Nowhere, techno", "a name that wasn't found"); assert.equal(offersFirst("Nothing fits there yet.", found), "Nothing fits there yet.");
  const given = "seven judges sit in the underworld and every track is one of them. new ep. Seven Judges";
  assert.equal(givenCounts("Seven judges, seven tracks, all hardware. Here's the post.", given), "Here's the post."); assert.equal(givenCounts("Seven Judges, all hardware. Here's the post.", given), "Seven Judges, all hardware. Here's the post."); assert.equal(givenCounts("On it.", given), "On it."); assert.equal(givenCounts("Sette tracce. Ecco il post.", given), "Ecco il post.");
  console.log("PASS a club list ends with the offer by name, and a number nobody gave stays out of his line");
})().catch(error => { console.error(error); process.exitCode = 1; });
