"use strict";
// the calls directory and the friends list run from the call-signaling template against
// in-memory fakes. A member's email goes only to people who can already message them by email (accepted friends and
// Tribe co-members); a stranger who is merely online, or someone they sent a request to, gets a memberId, never an email.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const template = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8").replace(/\r\n/g, "\n");
const line = name => {
  const found = template.split("\n").find(text => text.startsWith(`          async function ${name}(`));
  assert.ok(found, `${name} must stay a one-line function in the template`);
  return found.slice(10);
};

const me = "me@example.com", friend = "friend@example.com", tribe = "tribe@example.com", stranger = "stranger@example.com", asked = "asked@example.com", asker = "asker@example.com";
const ids = { [friend]: "11111111-1111-4111-8111-111111111111", [tribe]: "22222222-2222-4222-8222-222222222222", [stranger]: "33333333-3333-4333-8333-333333333333", [asked]: "44444444-4444-4444-8444-444444444444", [asker]: "55555555-5555-4555-8555-555555555555" };
const links = [
  { userEmail: { S: me }, friendEmail: { S: friend }, status: { S: "friends" } },
  { userEmail: { S: me }, friendEmail: { S: asked }, status: { S: "outgoing" } },
  { userEmail: { S: me }, friendEmail: { S: asker }, status: { S: "incoming" } }
];
class Cmd { constructor(input) { this.input = input; } }
class GetItemCommand extends Cmd {} class ListUsersCommand extends Cmd {}
const context = vm.createContext({
  process: { env: { PRESENCE_TABLE: "presence", FRIENDS_TABLE: "friends", GROUPS_TABLE: "groups", SETTINGS_TABLE: "settings", USER_POOL_ID: "pool" } },
  GetItemCommand, ListUsersCommand, Promise, Object, Set, Map, String, Number, Date, JSON,
  now: () => 1_800_000_000,
  json: (statusCode, body) => ({ statusCode, body }),
  // Everyone with a page open is in Presence.
  scanAll: async input => input.TableName === "presence" ? [friend, tribe, stranger, asked].map(email => ({ email: { S: email } })) : [{ groupId: { S: "tribe-1" }, userEmail: { S: tribe } }, { groupId: { S: "tribe-1" }, userEmail: { S: me } }],
  queryAll: async () => links.map(item => structuredClone(item)),
  groupIds: async email => new Set(email === me || email === tribe ? ["tribe-1"] : []),
  groupExists: async () => true,
  sharesValidGroup: async (mine, theirs) => [...theirs].some(id => mine.has(id)),
  blockedStatus: status => status === "blocked" || status === "blocked-by",
  presenceVisibleTo: () => ({ online: true, lastSeen: false }),
  publicProfile: async email => ({ memberId: ids[email], name: email.split("@")[0], picture: "" }),
  mapLimit: async (items, limit, fn) => Promise.all(items.map(fn)),
  db: { send: async () => ({ Item: {} }) },
  cognito: { send: async () => ({ Users: [{}] }) }
});
vm.runInContext(`${line("directory")}\n${line("getFriends")}\nthis.directory = directory; this.getFriends = getFriends;`, context);

(async () => {
  const user = { email: me };
  const { users } = (await context.directory(user)).body;
  const byId = Object.fromEntries(users.map(entry => [entry.memberId, entry]));
  assert.equal(byId[ids[friend]].email, friend, "an accepted friend keeps the email SYNC addresses them by");
  assert.equal(byId[ids[tribe]].email, tribe, "a Tribe co-member keeps it too (SYNC can message them)");
  assert.ok(byId[ids[stranger]], "a stranger who is online is still listed, for presence");
  assert.equal(byId[ids[stranger]].email, undefined, "but never with their email");
  assert.equal(byId[ids[asked]].email, undefined, "someone I only asked to be friends gets no email either");
  assert.ok(!JSON.stringify(users).includes(stranger) && !JSON.stringify(users).includes(asked), "no stranger's address anywhere in the answer");

  const friends = (await context.getFriends(user)).body;
  assert.equal(friends.friends[0].email, friend, "friends keep their email");
  assert.equal(friends.outgoing.length, 1);
  assert.equal(friends.outgoing[0].memberId, ids[asked], "a sent request is named by memberId (cancel uses it)");
  assert.equal(friends.outgoing[0].email, undefined, "and never returns the other member's email");
  assert.ok(!JSON.stringify(friends.outgoing).includes(asked));

  // The app never needs the email of a sent request: cancel and the Requested state go by memberId.
  assert.match(fs.readFileSync("assets/friends-screen.js", "utf8").replace(/\r\n/g, "\n"), /\/friends\/cancel", \{ method: "POST", body: JSON\.stringify\(\{ memberId: person\.memberId \}\)/);
  assert.match(fs.readFileSync("assets/profile-friend.js", "utf8").replace(/\r\n/g, "\n"), /has\(data\.outgoing\)/);
  console.log("SYNC email privacy checks passed: the directory gives emails only to friends and Tribe co-members, and a sent friend request never returns the other member's email.");
})().catch(error => { console.error(error); process.exit(1); });
