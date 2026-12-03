"use strict";
// Write it with AI on the profile reads the member's own Facebook download (owner 2026-12-03: "Ai should be able to import
// the data from Facebook when a user chooses ai profile", "Ai should pick and chose what comes from the Facebook json into
// danzstak"). Fake DynamoDB and a fake model:
//   - a download alone is enough to draft (no questions answered); without either, still 400;
//   - the download's text reaches the model inside <my-facebook>, capped, and the prompt tells it to pick and leave out
//     private life; the model's "picked" notes come back (at most 5, no links or emails);
//   - a website from the download (its profile's Websites line or a link it posted) may be used; any other link may not;
//   - nothing changes for a draft without a download.
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

class Command { constructor(input) { this.input = input; } }
class GetItemCommand extends Command {}
class UpdateItemCommand extends Command {}
const commands = { GetItemCommand, UpdateItemCommand };

function fakeDb() {
  const records = new Map(), keyOf = key => `${key.userId.S}|${key.tourId.S}`;
  return {
    records,
    async send(command) {
      const k = keyOf(command.input.Key);
      if (command instanceof GetItemCommand) return { Item: records.get(k) };
      const item = { ...(records.get(k) || {}) }, vals = command.input.ExpressionAttributeValues || {};
      const add = command.input.UpdateExpression.match(/ADD (\w+) (:\w+)/);
      if (command.input.ConditionExpression && add && item[add[1]] && Number(item[add[1]].N) >= Number(vals[":cap"].N)) throw Object.assign(new Error("cond"), { name: "ConditionalCheckFailedException" });
      if (add) item[add[1]] = { N: String(Number(item[add[1]]?.N || 0) + Number(vals[add[2]].N)) };
      records.set(k, item); return {};
    }
  };
}

(async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/ai-profile.mjs")).href);
  const { createAiProfile, cleanAnswers, validateProfileDraft, PROFILE_SOCIAL_MAX, PROFILE_SCHEMA } = mod;
  const db = fakeDb(), user = "u-1";
  db.records.set(`${user}|AI_PROFILE#CREDITS`, { purchased: { N: "1" } });
  const calls = [];
  let answer = {};
  const llm = { async complete(request) { calls.push(request); return { json: answer, usage: { input: 10, output: 10 } }; } };
  const handler = createAiProfile({ db, commands, tableName: "T", llm, authenticate: async () => user, corsHeaders: () => ({ "access-control-allow-origin": "https://danzstak.com" }), log: () => {} });
  const post = body => handler({ requestContext: { http: { method: "POST" } }, rawPath: "/profile/ai/draft", headers: { origin: "https://danzstak.com" }, body: JSON.stringify(body) }).then(r => ({ status: r.statusCode, data: JSON.parse(r.body) }));

  // The questions are optional once a download is given.
  assert.equal(cleanAnswers(undefined), null);
  assert.ok(cleanAnswers(undefined, { hasSocial: true }));
  assert.equal(cleanAnswers({ role: "", oneLine: "" }), null);
  assert.equal((await post({ answers: {} })).status, 400, "nothing to go on");

  const digest = "Name: Ana Rossi\nAbout: Bass in Night Shift. Mum of two.\nLives in: Oakland; from: Bologna\nWebsites: https://nightshift.bandcamp.com\n\nPOSTS\n2026-11-01 | timeline | New 7-inch out on Sleeping Dragon " + "x".repeat(PROFILE_SOCIAL_MAX + 5000);
  answer = { bio: "Bass in Night Shift, Oakland punk by way of Bologna.", location: "Oakland", work: "Bass in Night Shift", website: "https://nightshift.bandcamp.com", handles: ["anarossi", "ana.bass"], picked: ["Current city: Oakland", "Bass in Night Shift", "Email ana@example.com", "From Bologna", "New 7-inch on Sleeping Dragon", "One too many", "Six"] };
  const res = await post({ answers: {}, social: { digest, music: [{ url: "https://soundcloud.com/nightshift/live", title: "Live" }], video: [], other: [] } });
  assert.equal(res.status, 200, JSON.stringify(res.data));
  const sent = calls.at(-1);
  assert.match(sent.user, /<my-facebook>\nName: Ana Rossi/);
  const inside = sent.user.split("<my-facebook>\n")[1].split("\n</my-facebook>")[0];
  assert.ok(inside.length <= PROFILE_SOCIAL_MAX, "download text capped");
  assert.match(sent.system, /Pick from it only what belongs on a public music profile/);
  assert.match(sent.system, /Leave out private life/);
  assert.ok(PROFILE_SCHEMA.required.includes("picked"));
  assert.equal(res.data.draft.website, "https://nightshift.bandcamp.com", "the download's own website may be used");
  assert.equal(res.data.draft.picked.length, 5, "at most 5 notes");
  assert.ok(res.data.draft.picked.every(note => !/@/.test(note)), "no email in the notes");
  assert.ok(sent.user.includes("https://soundcloud.com/nightshift/live"), "links the member posted are offered");

  // A link from nowhere is still dropped.
  answer = { ...answer, website: "https://elsewhere.example.com", picked: [] };
  const other = await post({ answers: { role: "band", oneLine: "Fast." }, social: { digest: "Name: Ana Rossi\nAbout: Bass.", music: [], video: [], other: [] } });
  assert.equal(other.data.draft.website, "");

  // Without a download nothing changes: no <my-facebook>, no picked notes unless the model invents them (dropped to []).
  answer = { bio: "Fast punk from Oakland.", location: "", work: "", website: "", handles: [], picked: [] };
  const plain = await post({ answers: { role: "band", oneLine: "We play fast.", city: "Oakland" } });
  assert.equal(plain.status, 200);
  assert.ok(!calls.at(-1).user.includes("<my-facebook>"));
  assert.deepEqual(plain.data.draft.picked, []);
  assert.equal(plain.data.draft.location, "Oakland");
  assert.deepEqual(validateProfileDraft({ bio: "x", picked: ["See https://a.example.com", ""] }, []).picked, ["See"]);

  console.log("AI profile Facebook checks passed: a download alone drafts, its text is capped inside <my-facebook>, the AI is told to pick and leave private life out, picked notes come back (5 at most, no emails), the download's own links may be used and no other.");
})().catch(error => { console.error(error); process.exit(1); });
