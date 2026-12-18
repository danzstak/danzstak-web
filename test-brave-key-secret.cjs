"use strict";
// The Brave Search key is read from Secrets Manager (danzstak/ai/brave-search-key), the way the Places key is: every Auth
// API use of Brave (the AI builders' web research, the promoter search, the venue search) reads it through one helper,
// and the deploy lets the Auth API read that one secret.
const assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
// The Windows runners check files out with \r\n line ends: read them the same everywhere.
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r\n/g, "\n");

const api = read("infrastructure/auth-api/index.mjs");

// One place reads the setting: the helper. Every Brave use goes through it.
const settingReads = api.match(/process\??\.env\??\.BRAVE_SEARCH_API_KEY/g) || [];
assert.equal(settingReads.length, 1, "only braveSearchKey reads the BRAVE_SEARCH_API_KEY setting");
const helperAt = api.indexOf("async function braveSearchKey()");
assert.ok(helperAt > 0, "braveSearchKey is there");
const helper = api.slice(helperAt, api.indexOf("\n}\n", helperAt) + 2);
assert.match(helper, /process\??\.env\??\.BRAVE_SEARCH_API_KEY/, "the setting is read inside the helper");
for (const name of ["webPromoterResearch", "webVenueResearch"]) {
  const at = api.indexOf(`async function ${name}(`);
  assert.ok(at > 0, `${name} is there`);
  const body = api.slice(at, api.indexOf("\n}\n", at));
  assert.match(body, /const apiKey = await braveSearchKey\(\);/, `${name} reads the key through braveSearchKey`);
}
const aiAt = api.indexOf("function aiEpkHandler()");
assert.match(api.slice(aiAt, aiAt + 900), /braveSearchKey\(\)/, "the AI builders read the key through braveSearchKey");
assert.match(api, /const braveSecretName = process\.env\.BRAVE_SEARCH_SECRET_NAME \|\| "danzstak\/ai\/brave-search-key";/, "the secret's name");

// The helper's behaviour: a setting, while there, wins; without one the secret is read, once per 10 minutes.
(async () => {
  const run = async ({ setting, secret, steps }) => {
    const calls = [];
    const box = vm.createContext({
      globalThis: {}, Date: { now: () => box.__now },
      optionalAiSecret: async (name, fields) => { calls.push({ name, fields }); return secret; },
      braveSecretName: "danzstak/ai/brave-search-key", __now: 0, result: []
    });
    box.globalThis.process = { env: setting ? { BRAVE_SEARCH_API_KEY: setting } : {} };
    vm.runInContext(`let braveKeyCache = { value: "", at: 0 };\n${helper}\nthis.braveSearchKey = braveSearchKey;`, box);
    const seen = [];
    for (const at of steps) { box.__now = at; seen.push(await box.braveSearchKey()); }
    return JSON.parse(JSON.stringify({ seen, calls }));
  };
  const fromSecret = await run({ secret: " from-secret ", steps: [1e12, 1e12 + 60e3, 1e12 + 11 * 60e3] });
  assert.deepEqual(fromSecret.seen, ["from-secret", "from-secret", "from-secret"], "the secret's key, trimmed");
  assert.equal(fromSecret.calls.length, 2, "read once, then again after 10 minutes");
  assert.deepEqual(fromSecret.calls[0], { name: "danzstak/ai/brave-search-key", fields: ["apiKey", "BRAVE_SEARCH_API_KEY", "key", "value"] });
  const fromSetting = await run({ setting: "from-setting", secret: "from-secret", steps: [1e12] });
  assert.deepEqual(fromSetting, { seen: ["from-setting"], calls: [] }, "a setting, while there, wins and the secret isn't read");
  const none = await run({ secret: "", steps: [1e12, 1e12 + 1000] });
  assert.deepEqual(none.seen, ["", ""], "no key: web search is skipped");
  assert.equal(none.calls.length, 1, "a missing key isn't asked for again within 10 minutes");

  // The deploy lets the Auth API read that one secret, the way it does the Places key.
  const deploy = read("aws-deploy-auth-api.ps1");
  assert.match(deploy, /\$bravePolicyName = "DanzStakBraveKeyRead"/, "the managed policy");
  assert.match(deploy, /Sid = "BraveSearchKey"; Effect = "Allow"; Action = @\("secretsmanager:GetSecretValue"\); Resource = "arn:aws:secretsmanager:us-west-1:\$\(\$identity\.Account\):secret:danzstak\/ai\/brave-search-key-\*"/, "read only, that one secret");
  assert.match(deploy, /aws iam attach-role-policy --role-name \$RoleName --policy-arn \$bravePolicyArn/, "attached to the Auth API role");
  const placesAt = deploy.indexOf('$placesPolicyName = "DanzStakGooglePlacesKeyRead"'), braveAt = deploy.indexOf('$bravePolicyName = "DanzStakBraveKeyRead"');
  assert.ok(placesAt > 0 && braveAt > placesAt, "next to the Places key policy");
  assert.ok(!/BRAVE_SEARCH_API_KEY/.test(deploy), "the deploy never sets the key as a setting");

  console.log("Brave key: one helper, the secret when there's no setting, read once per 10 minutes; the deploy grants read on that one secret.");
})().catch(error => { console.error(error); process.exitCode = 1; });
