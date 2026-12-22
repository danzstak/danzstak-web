"use strict";
// The owner's CloudShell script for mcp.danzstak.com (spec 64, section 11 step 1): only that name changes, nothing is
// deleted, nothing secret is printed, and it can run twice.
const assert = require("node:assert/strict");
const fs = require("fs");
const { execFileSync } = require("child_process");

const file = "scripts/configure-mcp-domain.sh";
const script = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
execFileSync("bash", ["-n", file]);

assert.match(script, /^#!\/usr\/bin\/env bash\n/);
assert.match(script, /set -euo pipefail/);
assert.match(script, /NAME=mcp\.danzstak\.com; SOURCE=api\.danzstak\.com/);
assert.doesNotMatch(script, /\b\d{12}\b/, "no account number");
assert.doesNotMatch(script, /arn:aws:/, "no ARN written in");
assert.doesNotMatch(script, /"Action":"(DELETE|CREATE)"/, "DNS changes are UPSERTs only");
assert.doesNotMatch(script, /\b(delete-|remove-)/, "nothing is deleted");
assert.doesNotMatch(script, /echo[^\n]*\$(CERT|API|ZONE|TARGET_ZONE)\b/, "the certificate, API and zone ids are never printed");

// Every DNS record it writes is the certificate's own check record or mcp.danzstak.com itself.
const names = [...script.matchAll(/"ResourceRecordSet":\{"Name":"([^"]+)"/g)].map(match => match[1]);
assert.deepEqual(names, ["$RNAME", "$NAME"]);
assert.equal((script.match(/change-resource-record-sets/g) || []).length, 2);

// Run twice safely: each thing it adds is looked up first.
assert.match(script, /list-certificates[\s\S]*request-certificate/);
assert.match(script, /get-domain-name[\s\S]*create-domain-name/);
assert.match(script, /get-api-mappings --region "\$REGION" --domain-name "\$NAME"[\s\S]*create-api-mapping/);
assert.match(script, /--validation-method DNS/);
assert.match(script, /SecurityPolicy=TLS_1_2/);
assert.match(script, /EndpointType=REGIONAL/);

// After every Auth API deploy the smoke checks visit the connector at its own address (made 19 Dec).
const smoke = require("fs").readFileSync("scripts/deploy-smoke.cjs", "utf8").replace(/\r\n/g, "\n");
assert.match(smoke, /url: "https:\/\/mcp\.danzstak\.com\/mcp",\n    status: 405,/);
assert.match(smoke, /fetch\(check\.url \|\| `\$\{apiBase\}\$\{check\.path\}`/);

console.log("mcp.danzstak.com script: one name, UPSERTs only, nothing deleted or printed that's private, safe to run twice; the deploy's smoke checks visit it.");
