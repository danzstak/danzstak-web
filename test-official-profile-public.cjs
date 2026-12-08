"use strict";
// Owner 8 Dec: "the danzstak profile should always be public". The official DanzStak account (the Cognito group
// danzstak-owner) can be opened by every signed-in member, friend or not; a block still hides it; nobody else's profile opens up.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const t = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8");
assert.match(t, /ListUsersInGroupCommand\(\{UserPoolId:process\.env\.USER_POOL_ID,GroupName:'danzstak-owner'/, "call-signaling reads the danzstak-owner group");
assert.match(t, /Action: \[cognito-idp:ListUsers, cognito-idp:ListUsersInGroup\]/, "call-signaling role may list the owner group");
const helper = /async function canSeeProfile\(viewer,owner\)\{([^\n]+)\}/.exec(t);
assert.ok(helper, "canSeeProfile exists");
assert.match(helper[1], /canContact\(viewer,owner\)/, "friends and Tribe members still see each other");
assert.match(helper[1], /officialEmails\(\)\)\.has\(owner\)/, "only the official account opens to everyone");
assert.match(helper[1], /blockedStatus\(mine\.Item\?\.status\?\.S\)&&!blockedStatus\(theirs/, "a block still hides it");
for (const fn of ["getProfile", "profilePictures", "friendsOf"]) {
  const line = t.split("\n").find(l => l.includes(`async function ${fn}(`));
  assert.ok(line && line.includes("canSeeProfile(user.email,email)") && !line.includes("canContact(user.email,email)"), `${fn} uses canSeeProfile`);
}
const a = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
const gate = a.slice(a.indexOf("async function canViewProfileMedia"), a.indexOf("async function getProfileVideo"));
assert.ok(gate.indexOf("blocked") < gate.indexOf("ops.isOwner"), "Auth API checks a block before opening the official profile");
assert.match(gate, /ops\.isOwner\(await subForEmail\(profileEmail\)/, "Auth API opens only the official account's media");
console.log("The official DanzStak profile opens for every member; blocks hold; other profiles unchanged.");
