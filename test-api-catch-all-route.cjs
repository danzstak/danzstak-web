const assert = require("node:assert/strict");
const fs = require("node:fs");

// The Auth HTTP API is capped at 300 routes (10 Dec: deploy run #103 failed at
// the cap). The deploy script keeps a $default catch-all route to the Auth API
// and, past the cap, lets the catch-all carry new routes instead of failing.
const script = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
assert.match(script, /--route-key '\$default' --target "integrations\/\$AuthIntegrationId"/, "the deploy creates the catch-all route to the Auth API");
assert.match(script, /\$routes\.Items \| Where-Object \{ \$_\.RouteKey -eq '\$default' \}/, "the deploy looks for an existing catch-all first");
assert.match(script, /catch-all route points somewhere other than the Auth API/, "a catch-all to another function stops the deploy");
assert.match(script, /if \(\$routeState\.Count -ge 300\) \{[^}]*catch-all route[^}]*return \}/, "past 300 routes a new route is left to the catch-all");
assert.match(script, /\$routeState\.Count\+\+/, "each route created counts toward the cap");
const catchAll = script.indexOf("'$default' --target");
const firstLoop = script.indexOf('foreach ($routeKey in @("GET /club-directory/contacts"');
assert.ok(catchAll > 0 && catchAll < firstLoop, "the catch-all exists before named routes are added");

// The Lambda answers unknown paths itself, so the catch-all never exposes anything.
const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
assert.match(index, /errorResponse\(404, "Not found"\)/, "the Auth API answers 404 for an unknown path");
console.log("API catch-all route checks passed");
