"use strict";
// Google Places for the club finder (owner 2026-12-01: "i will pay for google places"). The key lives only in Secrets
// Manager; the Auth API may read that one secret; the repository never holds a key.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8"), deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
assert.match(api, /const googlePlacesSecretName = process\.env\.GOOGLE_PLACES_SECRET_NAME \|\| "danzstak\/places\/google-key";/);
assert.match(api, /async function googlePlacesSearch[^{]*\{\s*if \(!GOOGLE_PLACES_ON\) return \{ skipped: true, places: \[\] \};\s*const apiKey = await googlePlacesKey\(\);\s*if \(!apiKey\) return \{ skipped: true, places: \[\] \};/, "off (google-keep.mjs) or no key: Google is skipped, the search still works");
assert.match(api, /googlePlacesKeyCache = \{ value: String\(value \|\| ""\)\.trim\(\), at: Date\.now\(\) \}/, "the key is read at most every 10 minutes");
assert.match(deploy, /\$placesPolicyName = "DanzStakGooglePlacesKeyRead"/);
assert.match(deploy, /Action = @\("secretsmanager:GetSecretValue"\); Resource = "arn:aws:secretsmanager:us-west-1:\$\(\$identity\.Account\):secret:danzstak\/places\/google-key-\*"/, "only that one secret");
assert.match(deploy, /aws iam attach-role-policy --role-name \$RoleName --policy-arn \$placesPolicyArn/);
for (const file of ["infrastructure/auth-api/index.mjs", "aws-deploy-auth-api.ps1"]) assert.doesNotMatch(fs.readFileSync(file, "utf8"), /AIza[0-9A-Za-z_-]{35}/, `${file}: no Google API key in the repository`);
console.log("Google Places key: read from Secrets Manager danzstak/places/google-key through its own one-secret policy, cached 10 minutes, skipped quietly without it; no key in the repository.");
