// Sigmund never sounds surer than he is (docs/sigmund-training/finder.md Part 21, owner 16 Dec: "no dunning kruger effect").
const assert = require("node:assert/strict");
const fs = require("node:fs");
(async () => {
  const { cleanAnswer, CONFIDENCE, RULES } = await import("./infrastructure/auth-api/sigmund.mjs");
  assert.deepEqual([...CONFIDENCE], ["checked", "likely", "guess"]);
  // "checked" needs a cited source; without one it is at most "likely".
  assert.equal(cleanAnswer({ answer: "A", sources: [1], confidence: "checked" }, 2).confidence, "checked");
  assert.equal(cleanAnswer({ answer: "A", sources: [], confidence: "checked" }, 2).confidence, "likely");
  assert.equal(cleanAnswer({ answer: "A", sources: [9], confidence: "checked" }, 2).confidence, "likely", "a source he wasn't given doesn't count");
  // Missing or unknown: a guess.
  assert.equal(cleanAnswer({ answer: "A", sources: [1] }, 2).confidence, "guess");
  assert.equal(cleanAnswer({ answer: "A", sources: [1], confidence: "certain" }, 2).confidence, "guess");
  assert.equal(cleanAnswer({ answer: "A", sources: [], confidence: "likely" }, 2).confidence, "likely");
  assert.match(RULES, /Never sound surer than you are/);
  assert.match(RULES, /'I don't know' is a good answer/);
  assert.match(RULES, /Everything is subject to change/);
  assert.match(RULES, /There are always workarounds/);
  assert.match(RULES, /Never a workaround around safety, the law, a contract, a union rule/);
  assert.match(RULES, /don't guess \(owner: 'no guessing'\)\. If you would be guessing, say you don't know/);
  // Events expert to the CMP standard (owner 16 Dec), never claiming the certification.
  assert.match(RULES, /Events are your specialty/);
  assert.match(RULES, /from the table read to the final production, for corporate events, concerts and theatre up to Broadway/);
  assert.match(RULES, /the stage itself, every part of it/);
  assert.match(RULES, /Know sound, lights, video and rigging in depth/);
  assert.match(RULES, /never give a load number as safe for a real rig/);
  assert.match(RULES, /Circus and aerial productions too/);
  assert.match(RULES, /Proper rigging, the way pros do it/);
  assert.match(RULES, /never calculate or approve a real rig yourself/);
  assert.match(RULES, /Never say DanzStak or you work with or for Cirque du Soleil/);
  assert.match(RULES, /Never say you hold the CMP or any other certification/);
  assert.match(RULES, /trained by DanzStak's founder, a former CMP; never say he holds it now/);
  // The answer, the kept chat and the panel all carry it.
  const server = fs.readFileSync("infrastructure/auth-api/sigmund.mjs", "utf8");
  assert.match(server, /required: \["answer", "sources", "confidence"\]/);
  assert.match(server, /confidence: out\.confidence/);
  assert.match(fs.readFileSync("infrastructure/auth-api/sigmund-memory.mjs", "utf8"), /confidence: answer\.confidence/);
  const panel = fs.readFileSync("assets/sigmund.js", "utf8");
  assert.equal((panel.match(/sure: \{ likely: "[^"]+", guess: "[^"]+" \}/g) || []).length, 4, "en, it, fr and es say how sure he is");
  console.log("Sigmund says how sure he is, and is never surer than his sources.");
})().catch(error => { console.error(error); process.exit(1); });
