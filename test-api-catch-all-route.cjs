const assert = require("node:assert/strict");
const fs = require("node:fs");

// The Auth HTTP API is capped at 300 routes (10 Dec: deploy run #103 failed at
// the cap). A $default catch-all was tried and broke every cross-site POST:
// it also caught the browser's CORS preflight (OPTIONS), which the Auth API
// answers 404. Now only "POST /{proxy+}" carries POSTs past the cap; OPTIONS
// stays with API Gateway's own CORS answer.
const script = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
assert.doesNotMatch(script, /--route-key '\$default'/, "the deploy never creates a $default route");
assert.doesNotMatch(script, /--route-key ["']?ANY /, "the deploy never creates an ANY route");
assert.match(script, /RouteKey -eq '\$default' -or \$_\.RouteKey -like 'ANY \*'[^\n]*throw/, "a $default or ANY route stops the deploy");
assert.match(script, /foreach \(\$greedyKey in @\("POST \/\{proxy\+\}", "GET \/\{proxy\+\}"\)\)/, "the deploy keeps POST /{proxy+} and GET /{proxy+}");
assert.match(script, /--route-key \$greedyKey --target "integrations\/\$AuthIntegrationId"/, "both point at the Auth API");
assert.match(script, /\$greedyKey points somewhere other than the Auth API/, "a catch-all to another function stops the deploy");
assert.match(script, /if \(\$routeState\.Count -ge 300\) \{[\s\S]*?-like 'POST \*' -or \$routeKey -like 'GET \*'[\s\S]*?::warning::Route limit reached/, "past 300 routes a POST or GET is left to its catch-all and any other route is reported");
assert.match(script, /\$routeState\.Count\+\+/, "each route created counts toward the cap");
const greedy = script.indexOf('foreach ($greedyKey in');
const firstLoop = script.indexOf('foreach ($routeKey in @("GET /club-directory/contacts"');
assert.ok(greedy > 0 && greedy < firstLoop, "POST /{proxy+} exists before named routes are added");

const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
assert.match(index, /errorResponse\(404, "Not found"\)/, "the Auth API answers 404 for an unknown path");
console.log("API route-limit checks passed");
