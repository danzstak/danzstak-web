"use strict";
// Owner 9 Dec 2026: "Users should be able to create their own template that they can save". POST
// /fans/newsletter/templates saves the writer's own template (same name replaces it, 12 at most, pictures only their
// own uploads, links https), deletes one, and GET /fans/newsletter lists them. The writer's own, whichever list they
// write for. Also checks the six fill-in templates (owner: "users can just plug the info & assets into and send it").
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const N = await import("./infrastructure/auth-api/newsletter.mjs");
  const origin = "https://danzstak.com", me = "11111111-1111-4111-8111-111111111111", artist = "22222222-2222-4222-8222-222222222222";
  const kept = new Map(); let id = 0;
  const store = {
    templates: async userId => structuredClone(kept.get(userId) || []),
    saveTemplates: async (userId, list) => { kept.set(userId, structuredClone(list)); },
    fanCount: async () => 3, latest: async () => null, dueWaiting: async () => []
  };
  const letter = N.createNewsletter({
    authenticate: async () => ({ userId: me }), accountEmail: async () => "", actOf: async () => "Eroticon",
    corsHeaders: () => ({}), allowedOrigins: new Set([origin]), unsubscribeLink: () => "", newId: () => `tmpl-${String(++id).padStart(4, "0")}`,
    imagePrefix: async () => "a".repeat(24), canSendFor: async (sender, owner) => owner === artist, store, mail: { send: async () => {} }
  });
  const call = async (method, path, body, query) => {
    const res = await letter.handle({ headers: { origin }, body: body ? JSON.stringify(body) : undefined, queryStringParameters: query }, method, path);
    return { status: res.statusCode, body: JSON.parse(res.body || "{}") };
  };
  const picture = `epk/${"a".repeat(24)}/11111111-1111-4111-8111-111111111111.jpg`;

  let res = await call("POST", "/fans/newsletter/templates", { action: "save", name: "Monthly update", subject: "This month", text: "News.", images: [{ key: picture, caption: "Studio" }], button: { label: "Shop", url: "https://shop.example.test/" }, video: { url: "https://youtu.be/x" } });
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.templates.length, 1);
  const first = res.body.templates[0];
  assert.deepEqual({ name: first.name, subject: first.subject, text: first.text, images: first.images, button: first.button, video: first.video }, { name: "Monthly update", subject: "This month", text: "News.", images: [{ key: picture, caption: "Studio" }], button: { label: "Shop", url: "https://shop.example.test/" }, video: { url: "https://youtu.be/x" } });
  // Same name (any case) replaces it, keeping its id.
  res = await call("POST", "/fans/newsletter/templates", { action: "save", name: "monthly UPDATE", subject: "This month, again", text: "More news." });
  assert.equal(res.body.templates.length, 1); assert.equal(res.body.templates[0].id, first.id); assert.equal(res.body.templates[0].subject, "This month, again");
  // Refusals: no name, nothing written, someone else's picture, a link that isn't https, a bad action.
  assert.equal((await call("POST", "/fans/newsletter/templates", { action: "save", name: " ", subject: "x" })).status, 400);
  assert.equal((await call("POST", "/fans/newsletter/templates", { action: "save", name: "Empty" })).status, 400);
  assert.equal((await call("POST", "/fans/newsletter/templates", { action: "save", name: "Theirs", subject: "x", images: [{ key: `epk/${"b".repeat(24)}/11111111-1111-4111-8111-111111111111.jpg` }] })).status, 400);
  assert.equal((await call("POST", "/fans/newsletter/templates", { action: "save", name: "Http", subject: "x", button: { label: "Go", url: "http://example.test" } })).status, 400);
  assert.equal((await call("POST", "/fans/newsletter/templates", { action: "nope" })).status, 400);
  assert.equal((await call("GET", "/fans/newsletter/templates")).status, 405);
  // 12 at most.
  for (let n = 2; n <= N.TEMPLATES_MAX; n += 1) assert.equal((await call("POST", "/fans/newsletter/templates", { action: "save", name: `T${n}`, subject: `S${n}` })).status, 200);
  res = await call("POST", "/fans/newsletter/templates", { action: "save", name: "One too many", subject: "x" });
  assert.equal(res.status, 409); assert.match(res.body.error, /12 templates/);
  // The list comes with the newsletter screen, for your own list and for an artist you send for.
  assert.equal((await call("GET", "/fans/newsletter")).body.templates.length, N.TEMPLATES_MAX);
  assert.equal((await call("GET", "/fans/newsletter", null, { for: artist })).body.templates.length, N.TEMPLATES_MAX, "a label sees its own templates on an artist's list");
  // Delete.
  res = await call("POST", "/fans/newsletter/templates", { action: "delete", id: first.id });
  assert.equal(res.status, 200); assert.equal(res.body.templates.length, N.TEMPLATES_MAX - 1); assert.ok(!res.body.templates.some(item => item.id === first.id));
  assert.equal((await call("POST", "/fans/newsletter/templates", { action: "delete", id: first.id })).status, 404);
  // Only from DanzStak's own pages.
  const foreign = await letter.handle({ headers: { origin: "https://evil.example" }, body: JSON.stringify({ action: "save", name: "x", subject: "x" }) }, "POST", "/fans/newsletter/templates");
  assert.equal(foreign.statusCode, 403);

  // Wiring: the deploy route, the store record, and the browser's six fill-in templates and saved chips.
  assert.match(fs.readFileSync("aws-deploy-auth-api.ps1", "utf8"), /"POST \/fans\/newsletter\/templates"/);
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /tourId: \{ S: "NEWS#TEMPLATES" \}/, "kept in the writer's own tours partition (erased with the account)");
  const browser = fs.readFileSync("assets/fan-join.js", "utf8");
  for (const template of ["release", "show", "tour", "merch", "video", "thanks"]) assert.match(browser, new RegExp(`\\{ id: "${template}", look: "[a-z]+", name: "[^"]+", fields: \\[`), `${template} is a fill-in template`);
  assert.match(browser, /\/fans\/newsletter\/templates/);
  const i18n = fs.readFileSync("assets/i18n-people.js", "utf8");
  for (const words of ["Use these", "Save as my template", "Your templates", "Release title", "Fill these in and DanzStak writes the newsletter. You can change any of it before you send.", "{title} is out {date}.", "We're playing {venue} in {city} on {date}."]) {
    assert.equal(i18n.split(JSON.stringify(words) + ":").length - 1, 3, `${words} in it, fr and es`);
  }
  console.log("Newsletter templates: six fill-in templates; your own saved (same name replaces, 12 at most, own pictures, https), listed, deleted");
})().catch(error => { console.error(error); process.exit(1); });
