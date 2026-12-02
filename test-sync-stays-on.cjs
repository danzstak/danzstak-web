"use strict";
// SYNC stays on (owner 2026-12-02: "make sync stay on … sync stays awake on its own. user would have to sign out to close
// sync and the app should ask close sync as well", "make it clear when signing up to export sync to its own app and let it
// stay awake"). A sign-in renews itself to 30 days from the last use (at most once a day, only a live session of this
// member, the cookie re-sent); logging out says SYNC closes too when SYNC has its own icon here; sign-up says SYNC becomes
// its own app and stays on. Every new line in it/fr/es.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8");
const server = read("infrastructure/auth-api/index.mjs");
const renew = server.slice(server.indexOf("async function renewSession"), server.indexOf("async function checkSession"));
assert.match(renew, /sessionLifetimeSeconds - sessionRenewAfterSeconds/, "at most once a day");
assert.match(renew, /expiresAt = renewedAt \+ sessionLifetimeSeconds/, "30 days from the last use");
assert.match(renew, /ConditionExpression: "#type = :sessionType AND userId = :userId AND expiresAt > :now"/, "only a live session of this member");
assert.match(renew, /secureCookie\(sessionCookieName, sessionId, sessionLifetimeSeconds\)/, "the cookie is re-sent with the new life");
assert.match(server, /const sessionRenewAfterSeconds = 24 \* 60 \* 60;/);
const check = server.slice(server.indexOf("async function checkSession"), server.indexOf("// RESOLVE THE CURRENT ACCOUNT"));
assert.match(check, /renewSession\(event, session\)/); assert.match(check, /cookies: \[renewed\]/);
const logout = read("assets/logout.js");
assert.match(logout, /danzstak_sync_app_installed/); assert.match(logout, /Log out of DanzStak and close SYNC\?/); assert.match(logout, /SYNC closes too: calls and messages stop ringing on this phone until you sign in again\./);
const onboarding = read("assets/signup-onboarding.js");
assert.match(onboarding, /SYNC becomes its own app with its own icon\. It stays on/); assert.match(onboarding, /\.ds-stays-on/);
const people = read("assets/i18n-people.js");
for (const words of ["Log out of DanzStak and close SYNC?", "Log out and close SYNC", "SYNC closes too: calls and messages stop ringing on this phone until you sign in again.", "SYNC becomes its own app with its own icon. It stays on: signed in and ringing for calls and messages, even when it's closed, until you log out."]) {
  assert.equal(people.split(JSON.stringify(words) + ":").length - 1, 3, `${words} in it/fr/es`);
}
console.log("SYNC stays on: the sign-in renews to 30 days from the last use (once a day, live session only, cookie re-sent); Log out says SYNC closes too where SYNC has its icon; sign-up says SYNC is its own app and stays on; translated.");
