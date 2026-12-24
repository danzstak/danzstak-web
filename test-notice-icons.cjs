"use strict";
// A notification waits for its icon and badge to load before it shows, for up to a minute and more. A call can't wait on
// the network: the worker carries both pictures itself, and they stay the same as the files.
const assert = require("node:assert/strict"), fs = require("node:fs");
const worker = fs.readFileSync("service-worker.js", "utf8");
for (const [name, file] of [["NOTICE_ICON", "assets/favicon-192.png"], ["NOTICE_BADGE", "assets/notification-badge.png"]]) {
  const data = new RegExp(`const ${name} = "data:image/png;base64,([^"]+)";`).exec(worker);
  assert.ok(data, `${name} is inside the worker`); assert.ok(Buffer.from(data[1], "base64").equals(fs.readFileSync(file)), `${name} is ${file}: embed it again after changing the picture`);
}
const used = [...worker.matchAll(/^\s*(icon|badge|image): ([^,\n]+)/gm)].map(match => match[2].trim());
assert.ok(used.length >= 4); assert.deepEqual([...new Set(used)].sort(), ["NOTICE_BADGE", "NOTICE_ICON"], "no notification picture comes over the network");
console.log("Notifications show at once: their pictures are inside the service worker.");
