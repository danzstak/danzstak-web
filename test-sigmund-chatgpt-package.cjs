// Sigmund's package for ChatGPT's directory (docs/tasks/64-sigmund-connector.md): OpenAI's limits, read 25 Dec 2026 at
// developers.openai.com/apps-sdk/deploy/submission, and only tools the connector really has.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

(async () => {
  const dir = path.join(__dirname, "infrastructure/sigmund-connector/openai");
  const plugin = JSON.parse(fs.readFileSync(path.join(dir, "plugin.json"), "utf8"));
  const mcp = JSON.parse(fs.readFileSync(path.join(dir, "mcp.json"), "utf8"));
  const { TOOLS } = await import("./infrastructure/auth-api/sigmund-mcp.mjs");
  const { interface: face, review, publication } = plugin.extensions["com.openai"];
  assert.match(plugin.name, /^[a-z0-9]+(-[a-z0-9]+)*$/);
  assert.match(plugin.version, /^\d+\.\d+\.\d+$/);
  assert.ok(face.displayName.length <= 30 && face.shortDescription.length <= 30 && face.longDescription.length <= 4000);
  assert.equal(face.category, "Business & Operations", "the category OpenAI's checker cleared on 24 Dec 2026");
  assert.ok(face.defaultPrompt.length <= 3 && face.defaultPrompt.every(line => line.length <= 128));
  for (const key of ["websiteURL", "supportURL", "privacyPolicyURL", "termsOfServiceURL"]) {
    assert.match(face[key], /^https:\/\/danzstak\.com\/[a-z-]+\.html$/);
    assert.ok(fs.existsSync(path.join(__dirname, new URL(face[key]).pathname.slice(1))), `${key} is a real page`);
  }
  for (const key of ["logo", "composerIcon"]) assert.ok(fs.existsSync(path.join(dir, face[key])), key);
  const { positive, negative } = review.test_cases;
  assert.equal(positive.length, 5);
  assert.equal(negative.length, 3);
  for (const item of positive) assert.ok(item.description && item.prompt && item.expected_behavior && TOOLS.some(tool => tool.name === item.tools_triggered), item.prompt);
  for (const item of negative) assert.ok(item.description && item.prompt);
  assert.ok(publication.release_notes);
  const words = `${plugin.description} ${face.shortDescription} ${face.longDescription}`;
  assert.doesNotMatch(words, /\$|\bfree\b|\bbest\b|\bgenius\b|\bagent\b|\bagency\b|social network|certified/i, "no prices, offers or claims nobody can check");
  assert.deepEqual(Object.values(mcp.mcpServers), [{ type: "streamable-http", url: "https://mcp.danzstak.com/mcp", extensions: { "com.openai": { auth: { type: "none" } } } }]);
  console.log("Sigmund's ChatGPT package keeps OpenAI's limits");
})().catch(error => { console.error(error); process.exit(1); });
