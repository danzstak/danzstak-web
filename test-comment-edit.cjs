"use strict";
// Edit your own comment or reply (owner 2026-12-02: "needs to be an edit button on replies and comments"). Server: only
// the writer can change the words (a condition on userId, never the post's owner), 1-1000 characters, marked editedAt;
// comments carry canEdit and editedAt; the route is deployed. App: one shared editor (assets/comment-edit.js) used by
// Mix, profile posts and the full-screen viewer, loaded on both pages and kept offline; its words translated.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8");
const server = read("infrastructure/auth-api/index.mjs");
const edit = server.slice(server.indexOf("async function editComment"), server.indexOf("async function deleteComment"));
assert.match(edit, /ConditionExpression: "attribute_exists\(commentId\) AND userId = :u"/, "only the writer");
assert.match(edit, /content\.length > 1000/); assert.match(edit, /SET content = :c, editedAt = :e/);
assert.match(edit, /ConditionalCheckFailedException[^]*403/);
assert.doesNotMatch(edit, /access\.post\.userId/, "the post's owner can't change someone's words");
assert.match(server, /method === "PATCH" && path\.startsWith\("\/comments\/"\)\) return await editComment/);
assert.match(server, /canEdit: item\.userId\?\.S === userId,/); assert.match(server, /item\.editedAt\?\.S \? \{ editedAt: item\.editedAt\.S \}/);
assert.match(read("aws-deploy-auth-api.ps1"), /"PATCH \/comments\/\{commentId\}"/);
for (const file of ["assets/feed-enhancements.js", "assets/profile-interactions.js", "assets/media-actions.js"]) {
  const source = read(file);
  assert.match(source, /danzstakCommentEdit\.button\(/, `${file} uses the shared editor`);
  assert.match(source, /comment\.canEdit === true/, `${file} shows it on your own words only`);
}
for (const page of ["feed.html", "profile.html"]) {
  const html = read(page);
  assert.ok(html.indexOf("assets/comment-edit.js") > 0 && html.indexOf("assets/comment-edit.js") < html.indexOf(page === "feed.html" ? "assets/feed-enhancements.js" : "assets/profile-interactions.js"), `${page} loads the editor first`);
  assert.match(html, /assets\/comment-edit\.css/);
}
assert.match(read("service-worker.js"), /"\/assets\/comment-edit\.js", "\/assets\/comment-edit\.css"/);
const people = read("assets/i18n-people.js");
for (const words of ["Edit comment", "Edited", "Write something, or delete the comment.", "The comment could not be saved."]) assert.equal((people.match(new RegExp(`"${words.replace(/[.]/g, "\\.")}":`, "g")) || []).length, 3, `${words} in it/fr/es`);
console.log("Comment edit: writer only (server condition), 1-1000 characters, marked edited; canEdit/editedAt sent; PATCH route deployed; one shared editor in Mix, profile and viewer; loaded, offline and translated.");
