"use strict";
// GOOGLE-SWITCH part 2 (owner 2026-12-07: "just keep the mix private and users should be able to turn on or off privacy
// from google search", chose Profile and EPK; profiles off by default). Checks:
// - danzstak.com/u/<username> stays noindex unless the member turned on "Let Google show my profile" AND their link preview;
// - with both on, the page may be listed (index,follow), shows only the card, name, @username, one-line bio and town,
//   offers Join DanzStak (?src=share), sends a signed-in member on to the profile and nobody else, in the visitor's language;
// - the save takes only true/false, the owner reads it back, and Edit profile → Privacy has the switch, off by default.
const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const template = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8");
const line = start => { const at = template.indexOf("          " + start); assert.ok(at > 0, `found ${start}`); return template.slice(at, template.indexOf("\n", at)).trim(); };
const helpers = ["const securityHeaders=", "const profileString=", "const normalizeProfileClaim=", "const foldSearch=", "const looksPrivate=", "const shareSite=", "const shareCardOn=", "const searchWords=", "function searchableProfile(", "async function shareProfile("].map(line).join("\n");
class GetItemCommand { constructor(input) { this.input = input; } }
const MEMBER = "22222222-2222-4222-a222-222222222222";
const CARD = "users/aaaaaaaaaaaaaaaaaaaaaaaa/11111111-1111-4111-a111-111111111111.jpg";
const base = { profileHandle: { S: "Eroticon" }, profileName: { S: "Eroticon" }, profileBio: { S: "Electro & techno since 1988" }, profileLocation: { S: "San Francisco" }, profileStory: { S: "Private long story" }, profileShareCard: { BOOL: true }, profileShareCardKey: { S: CARD }, profileShareCardSig: { S: "abcdef0123456789" }, profileShareMember: { S: MEMBER } };
const people = {
  "on@x.test": { ...base, profileSearchable: { BOOL: true } },
  "off@x.test": { ...base, profileHandle: { S: "offguy" } },
  "nocard@x.test": { ...base, profileHandle: { S: "nocard" }, profileShareCard: { BOOL: false }, profileSearchable: { BOOL: true } }
};
const claims = { "handle#eroticon": "on@x.test", "handle#offguy": "off@x.test", "handle#nocard": "nocard@x.test" };
const context = vm.createContext({
  process: { env: { SETTINGS_TABLE: "settings", PROFILE_NAMES_TABLE: "names", MEDIA_BUCKET: "media" } },
  GetItemCommand, Buffer, JSON, String, Number, Boolean, Object, encodeURIComponent, decodeURIComponent,
  db: { send: async ({ input: { TableName, Key } }) => TableName === "names" ? (claims[Key.claim.S] ? { Item: { userEmail: { S: claims[Key.claim.S] } } } : {}) : (people[Key.userEmail.S] ? { Item: JSON.parse(JSON.stringify(people[Key.userEmail.S])) } : {}) },
  s3: { send: async () => { throw new Error("no card read here"); } }
});
vm.runInContext(helpers, context);
const get = (path, language = "") => { context.event = { rawPath: path, headers: { "user-agent": "Googlebot/2.1", "accept-language": language }, requestContext: { http: { method: "GET" } } }; return vm.runInContext("shareProfile(event)", context); };
const robots = html => (/<meta name="robots" content="([^"]*)">/.exec(html) || [])[1];

(async () => {
  const on = await get("/share/profile/eroticon");
  assert.equal(on.statusCode, 200);
  assert.equal(robots(on.body), "index,follow", "switch on: Google may list it");
  assert.match(on.body, /<h1>Eroticon<\/h1>/);
  assert.match(on.body, /@Eroticon/);
  assert.match(on.body, /Electro &amp; techno since 1988/);
  assert.match(on.body, /San Francisco/);
  assert.doesNotMatch(on.body, /Private long story/, "only the card, name, bio and town");
  assert.match(on.body, /href="\/\?src=share">Join DanzStak</);
  assert.match(on.body, /og:title" content="Eroticon on DanzStak"/, "link preview unchanged");
  assert.doesNotMatch(on.body, /<script>location\.replace/, "visitors and Google are not sent away");
  assert.match(on.body, /auth\/session[\s\S]*authenticated\)location\.replace\("\/profile\.html\?member=/, "a signed-in member goes on to the profile");
  assert.match(on.headers["content-security-policy"], /connect-src https:\/\/api\.danzstak\.com/);
  assert.match(on.headers["content-security-policy"], /img-src 'self'/);
  assert.match(on.headers.vary, /accept-language/);
  const italian = await get("/share/profile/eroticon", "it-IT,it;q=0.9");
  assert.match(italian.body, /<html lang="it">/); assert.match(italian.body, /Unisciti a DanzStak/);
  for (const [lang, word] of [["fr-FR", "Rejoins DanzStak"], ["es", "Únete a DanzStak"]]) assert.match((await get("/share/profile/eroticon", lang)).body, new RegExp(word));

  for (const handle of ["offguy", "nocard", "nobody"]) {
    const page = await get("/share/profile/" + handle);
    assert.equal(robots(page.body), "noindex", `${handle}: off by default, needs the link preview too`);
    assert.match(page.body, /location\.replace/);
  }

  // Save: only true/false; the owner reads it back.
  assert.match(template, /if\(Object\.prototype\.hasOwnProperty\.call\(body,'searchable'\)\)\{if\(typeof body\.searchable!=='boolean'\)return json\(400/);
  assert.match(template, /searchable:isOwner\?item\?\.profileSearchable\?\.BOOL===true:undefined/);

  // Edit profile → Privacy: the switch, off unless saved on; turning it on draws the link preview if it was off.
  const editor = fs.readFileSync("assets/profile-editor.js", "utf8");
  assert.match(editor, /<input name="searchable" type="checkbox">/);
  assert.match(editor, /panel\.elements\.searchable\.checked = profile\.searchable === true;/);
  assert.match(editor, /profile\.searchable = panel\.elements\.searchable\.checked;/);
  assert.match(editor, /danzstakShareCard\?\.ready/);
  for (const file of ["assets/i18n.js"]) { const text = fs.readFileSync(file, "utf8"); assert.ok(text.includes('"Let Google show my profile in search results"'), `${file} translates the switch`); }
  console.log("Profile Google switch checks passed: off by default, needs the link preview, public page shows only card/name/bio/town with Join, members go on to the profile, it/fr/es.");
})().catch(error => { console.error(error); process.exitCode = 1; });
