// Owner 2026-11-30: "in writing the thing you use the same words in many places", "put a hyphen in the headline
// between happiness and love", "these are things that ai should know", "little things count".
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
(async () => {
  const ai = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs")).href);
  const source = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/ai-epk.mjs"), "utf8");

  // The headline: paired phrases get a spaced hyphen; lines that already have one, or are not pairs, stay.
  assert.equal(ai.hyphenPairs("Peace & Happiness Love & Friendliness"), "Peace & Happiness - Love & Friendliness");
  assert.equal(ai.hyphenPairs("Peace & Happiness - Love & Friendliness"), "Peace & Happiness - Love & Friendliness");
  assert.equal(ai.hyphenPairs("Drum & Bass Rock & Roll Sweat & Smoke"), "Drum & Bass - Rock & Roll - Sweat & Smoke");
  assert.equal(ai.hyphenPairs("Drum & Bass from Bristol"), "Drum & Bass from Bristol");
  assert.equal(ai.hyphenPairs("Techno since 1988 & still going"), "Techno since 1988 & still going");

  // Doubled words and punctuation go.
  assert.equal(ai.tidyText("The the band played  in in Berlin ,, twice.."), "The band played in Berlin, twice.");
  assert.equal(ai.tidyText("Wait... what"), "Wait... what");

  // A sentence the bio says again is dropped; a bio that would be gutted is left alone.
  const shortBio = "Eroticon has made techno since 1988. The records come out on Sleeping Dragon.";
  const filler = "Vinyl came first in 1996 with a twelve inch cut in Berlin. Sets moved from Seattle warehouses to clubs across Europe and Asia over three decades. Mastering is done at Room 5 in San Francisco by Mark Pistel, and every sleeve is designed in house. New music still arrives each year on wax before anything reaches a streaming service.";
  const bio = `Eroticon has made techno since 1988. ${filler} The records come out on Sleeping Dragon.`;
  const kept = ai.dropRepeatedSentences(bio, shortBio);
  assert.equal(kept, filler);
  assert.equal(ai.dropRepeatedSentences(shortBio, shortBio), shortBio, "a bio that only repeats is kept, not emptied");
  assert.equal(ai.dropRepeatedSentences(`${filler} ${filler}`, ""), filler, "a bio does not say itself twice");

  // What gets sent back for one more pass.
  const bad = { shortPitch: "Raw techno from the Seattle warehouse days", shortBio: "Eroticon plays raw techno from the Seattle warehouse days. Eroticon runs Sleeping Dragon.", bio: "Since 1988 the sound has been raw techno from the Seattle warehouse days and nothing else." };
  const issues = ai.writingIssues(bad, "Eroticon");
  assert.ok(issues.some(issue => /repeats wording/.test(issue)), issues.join(" | "));
  assert.ok(issues.some(issue => /start with the act's name/.test(issue)), issues.join(" | "));
  const good = { shortPitch: "Peace & Happiness - Love & Friendliness", shortBio: "Techno out of Seattle since 1988. Sleeping Dragon presses the vinyl.", bio: filler };
  assert.deepEqual(ai.writingIssues(good, "Eroticon"), []);
  // The act's own name may repeat: it is not a repeated phrase.
  assert.deepEqual(ai.writingIssues({ shortBio: "DJ Night Shift Crew play hard.", bio: "In 2020 DJ Night Shift Crew moved to Turin." }, "DJ Night Shift Crew"), []);

  // validateWriting applies all of it.
  const out = ai.validateWriting({ shortPitch: "Peace & Happiness Love & Friendliness", shortBio, bio, bookingPitch: "Book  us us.", checklist: [], look: "techno", factIds: [] }, []);
  assert.equal(out.shortPitch, "Peace & Happiness - Love & Friendliness");
  assert.equal(out.bio, filler);
  assert.equal(out.bookingPitch, "Book us.");

  // The model is told, in both prompts, and a repeating draft goes back once.
  assert.ok(/hyphen/.test(ai.WRITING_CRAFT) && /same phrase/.test(ai.WRITING_CRAFT) && /act's name/.test(ai.WRITING_CRAFT));
  assert.equal((source.match(/^\s*WRITING_CRAFT$/gm) || []).length, 2, "both the write and the rewrite prompt carry the craft rules");
  assert.match(source, /<editor-notes>/);

  // Owner 2026-11-30, his printed EPK: the bio talked about the press kit instead of the act. Those sentences go.
  const meta = "Eroticon is an electronic act based in San Francisco. This press kit is built from what the artist has supplied and what is on record. Further details such as live history, collaborators and press quotes are left out until they can be confirmed and added. The first album came out in 2019.";
  assert.equal(ai.dropMetaSentences(meta), "Eroticon is an electronic act based in San Francisco. The first album came out in 2019.");
  assert.equal(ai.validateWriting({ shortPitch: "x", shortBio: "Techno from Seattle.", bio: meta, bookingPitch: "p", checklist: [], look: "techno", factIds: [] }, []).bio, "Eroticon is an electronic act based in San Francisco. The first album came out in 2019.");
  assert.match(ai.WRITING_CRAFT, /Never write about the press kit itself/);
  assert.match(ai.WRITING_CRAFT, /home town at the top: name it at most once/, "the town is shown once at the top of the page (owner 2026-12-01)");
  // The profile bio is tidied too.
  const profile = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-profile.mjs")).href);
  assert.equal(profile.validateProfileDraft({ bio: "Punk drummer drummer from Turin", location: "", work: "", website: "", handles: [] }, []).bio, "Punk drummer from Turin");
  console.log("ai writing craft: ok");
})().catch(error => { console.error(error); process.exit(1); });
