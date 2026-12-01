"use strict";
// Every route family the after-deploy check calls with GET must be registered for GET in the deploy script, or API
// Gateway answers 404 before our code runs. Deploy run #61 (1 Dec): /hometown-look was registered for POST only, so the
// check failed although the function was fine.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const smoke = fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
const block = smoke.slice(smoke.indexOf("One signed-out route per route family"));
const paths = [...block.slice(0, block.indexOf(".map(")).matchAll(/\["[^"]+", "(\/[^"?]+)/g)].map(match => match[1]);
assert.ok(paths.length >= 8, `smoke route families found: ${paths.length}`);
for (const path of paths) assert.ok(deploy.includes(`"GET ${path}"`), `${path}: the deploy script must register GET ${path} (the after-deploy check calls it with GET)`);
console.log(`Smoke routes registered: all ${paths.length} route families the after-deploy check calls have a GET route in the deploy script.`);
