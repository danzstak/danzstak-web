"use strict";
// OpenAI's check that mcp.danzstak.com is ours, for Sigmund in ChatGPT's directory (owner 24 Dec 2026): the Auth API's
// real handler answers the public code as plain text to anyone, and the connector's other addresses answer as before.
const assert = require("node:assert/strict");
const fs = require("node:fs");
Object.assign(process.env, { AWS_REGION: "us-west-1", AWS_ACCESS_KEY_ID: "test", AWS_SECRET_ACCESS_KEY: "test" });
delete process.env.SIGMUND_SIGNIN;

const TOKEN = "duXdasngdOvf2JpbBa_shUV3b7v-75LiYVhhSE8Nee4", PATH = "/.well-known/openai-apps-challenge";

(async () => {
  const { handler } = await import("./infrastructure/auth-api/index.mjs");
  const ask = (method, rawPath, headers = {}) => handler({ rawPath, headers, requestContext: { http: { method, sourceIp: "192.0.2.1" } } });

  // No sign-in, no cookie, any origin or none: the same exact answer, and no cookie or redirect in it.
  for (const headers of [{}, { origin: "https://example.com" }, { cookie: "danzstak_session=nope" }]) {
    assert.deepEqual(await ask("GET", PATH, headers), {
      statusCode: 200,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      body: TOKEN
    });
  }
  // Only that address, only to read.
  assert.equal((await ask("GET", `${PATH}/x`)).statusCode, 404);
  assert.notEqual((await ask("POST", PATH)).body, TOKEN);

  // The connector and its sign-in addresses answer as before (sign-in is off, so those are our own 404).
  const mcp = await ask("GET", "/mcp");
  assert.equal(mcp.statusCode, 405);
  assert.match(JSON.parse(mcp.body).error, /Add https:\/\/mcp\.danzstak\.com\/mcp as a connector/);
  for (const path of ["/.well-known/oauth-protected-resource", "/.well-known/oauth-protected-resource/mcp", "/.well-known/oauth-authorization-server"]) {
    const answer = await ask("GET", path);
    assert.equal(answer.statusCode, 404, path);
    assert.deepEqual(JSON.parse(answer.body), { error: "Not found" }, path);
  }

  // One constant in the server. After a deploy the smoke check reads the full address, without following a redirect.
  const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  assert.equal(read("infrastructure/auth-api/index.mjs").split(TOKEN).length, 2);
  const smoke = read("scripts/deploy-smoke.cjs");
  assert.ok(smoke.includes(`url: "https://mcp.danzstak.com${PATH}",\n    redirect: "manual",\n    status: 200,`));
  assert.ok(smoke.includes(`text === "${TOKEN}"`));
  // "GET /{proxy+}" brings the address here; it has no route of its own.
  const deploy = read("aws-deploy-auth-api.ps1");
  assert.match(deploy, /"GET \/\{proxy\+\}"/);
  assert.ok(!deploy.includes(PATH), "no route of its own");
  console.log("OpenAI's domain check: the exact code as plain text, no sign-in; /mcp and the sign-in addresses as before.");
  process.exit(0);
})().catch(error => { console.error(error); process.exit(1); });
