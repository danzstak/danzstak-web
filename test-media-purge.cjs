"use strict";
// Owner 14 Dec 2026: "make sure that users items dont get deleted unless that user deletes the items" and "delete
// everywhere means delete thier shit. its gone". The media bucket keeps versions (versioning is on). Checks: every stored version and delete marker of exactly the deleted file goes, a
// longer name that shares the prefix stays, other folders are never touched, a failed removal throws (so the caller's
// cleanup stays pending), and the wiring: every media delete in the Auth API runs the purge, SYNC's own deletes are
// covered by the bucket's one-day backstop, and live files are never expired.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

class ListObjectVersionsCommand { constructor(input) { this.input = input; } }
class DeleteObjectsCommand { constructor(input) { this.input = input; } }

function bucketWith(entries, { pageSize = 1000, failDelete = false } = {}) {
  const store = entries.map(entry => ({ ...entry }));
  const calls = [];
  const send = async command => {
    calls.push(command);
    if (command instanceof ListObjectVersionsCommand) {
      const { Prefix, KeyMarker, VersionIdMarker } = command.input;
      const all = store.filter(item => item.Key.startsWith(Prefix)).sort((a, b) => a.Key.localeCompare(b.Key) || a.VersionId.localeCompare(b.VersionId));
      let start = 0;
      if (KeyMarker) start = all.findIndex(item => item.Key === KeyMarker && item.VersionId === VersionIdMarker) + 1;
      const page = all.slice(start, start + pageSize), truncated = start + pageSize < all.length, last = page[page.length - 1];
      return {
        Versions: page.filter(item => !item.marker).map(({ Key, VersionId }) => ({ Key, VersionId })),
        DeleteMarkers: page.filter(item => item.marker).map(({ Key, VersionId }) => ({ Key, VersionId })),
        IsTruncated: truncated,
        ...(truncated ? { NextKeyMarker: last.Key, NextVersionIdMarker: last.VersionId } : {})
      };
    }
    if (command instanceof DeleteObjectsCommand) {
      if (failDelete) return { Errors: [{ Key: command.input.Delete.Objects[0].Key, Code: "AccessDenied" }] };
      for (const doomed of command.input.Delete.Objects) {
        const index = store.findIndex(item => item.Key === doomed.Key && item.VersionId === doomed.VersionId);
        if (index >= 0) store.splice(index, 1);
      }
      return {};
    }
    throw new Error("unexpected command");
  };
  return { store, calls, send };
}

(async () => {
  const { purgeKeyVersions, purgeableMediaKey, MEMBER_MEDIA_PREFIXES } = await import(require("node:url").pathToFileURL(path.resolve("infrastructure/auth-api/media-purge.mjs")).href);
  const deps = { ListObjectVersionsCommand, DeleteObjectsCommand };
  const photo = "users/0123456789abcdef01234567/11111111-2222-4333-8444-555555555555.jpg";

  // Only the members' own four folders, only whole file names.
  assert.deepEqual([...MEMBER_MEDIA_PREFIXES], ["users/", "stories/", "messages/", "epk/", "sigmund/art/"]);
  assert.equal(purgeableMediaKey("sigmund/art/danzstak/0000000000000001.png"), true, "Sigmund's pictures are purged on delete too");
  for (const key of [photo, "epk/abc/x.pdf", "messages/abc/y.mp4", "stories/abc/z.webm"]) assert.equal(purgeableMediaKey(key), true, key);
  for (const key of ["deploy-artifacts/site.zip", "signal/a.jpg", "users/", "users/abc/", "users/../deploy-artifacts/x", "", null, undefined, 7]) assert.equal(purgeableMediaKey(key), false, String(key));

  // A deleted photo: two old versions and the delete marker go; a longer name and another member's file stay.
  {
    const bucket = bucketWith([
      { Key: photo, VersionId: "v1" }, { Key: photo, VersionId: "v2" }, { Key: photo, VersionId: "d1", marker: true },
      { Key: photo + "2", VersionId: "keep1" },
      { Key: "users/ffffffffffffffffffffffff/other.jpg", VersionId: "keep2" }
    ]);
    const result = await purgeKeyVersions({ send: bucket.send, bucket: "media", key: photo, ...deps });
    assert.deepEqual(result, { removed: 3, skipped: false });
    assert.deepEqual(bucket.store.map(item => item.VersionId).sort(), ["keep1", "keep2"], "only the deleted file's copies go");
    const listCall = bucket.calls.find(command => command instanceof ListObjectVersionsCommand);
    assert.equal(listCall.input.Prefix, photo, "the listing is scoped to the one file");
    assert.equal(listCall.input.Bucket, "media");
  }

  // Many versions across pages: all of them go.
  {
    const versions = Array.from({ length: 7 }, (_, index) => ({ Key: photo, VersionId: "v" + index }));
    const bucket = bucketWith([...versions, { Key: photo, VersionId: "dm", marker: true }], { pageSize: 3 });
    const result = await purgeKeyVersions({ send: bucket.send, bucket: "media", key: photo, ...deps });
    assert.equal(result.removed, 8);
    assert.equal(bucket.store.length, 0);
  }

  // A file outside the members' folders, or no bucket: nothing is listed or deleted.
  {
    const bucket = bucketWith([{ Key: "deploy-artifacts/site.zip", VersionId: "v1" }]);
    assert.deepEqual(await purgeKeyVersions({ send: bucket.send, bucket: "media", key: "deploy-artifacts/site.zip", ...deps }), { removed: 0, skipped: true });
    assert.deepEqual(await purgeKeyVersions({ send: bucket.send, bucket: "", key: photo, ...deps }), { removed: 0, skipped: true });
    assert.equal(bucket.calls.length, 0, "nothing outside the members' folders is touched");
  }

  // Nothing left to remove: one listing, no delete call.
  {
    const bucket = bucketWith([]);
    assert.deepEqual(await purgeKeyVersions({ send: bucket.send, bucket: "media", key: photo, ...deps }), { removed: 0, skipped: false });
    assert.equal(bucket.calls.filter(command => command instanceof DeleteObjectsCommand).length, 0);
  }

  // A removal S3 refuses throws, so runCleanup and the cleanup loops keep the delete pending and try again.
  {
    const bucket = bucketWith([{ Key: photo, VersionId: "v1" }], { failDelete: true });
    await assert.rejects(purgeKeyVersions({ send: bucket.send, bucket: "media", key: photo, ...deps }), /could not be removed/);
  }

  // A listing that never ends stops with an error rather than looping forever.
  {
    const send = async command => command instanceof ListObjectVersionsCommand ? { Versions: [], DeleteMarkers: [], IsTruncated: true, NextKeyMarker: photo, NextVersionIdMarker: "x" } : {};
    await assert.rejects(purgeKeyVersions({ send, bucket: "media", key: photo, maxPages: 3, ...deps }), /still has stored copies/);
  }

  // Wiring: every DeleteObjectCommand the Auth API sends to the media bucket (posts, albums, EPKs, profile media, Tribe
  // covers, share cards, take-downs) goes through the S3 wrapper, which purges after the delete succeeds.
  const api = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(api, /import \{ purgeKeyVersions \} from "\.\/media-purge\.mjs";/);
  const wrapper = api.slice(api.indexOf("s3.send = async"), api.indexOf("s3.send = async") + 900);
  assert.match(wrapper, /const result = await send\(command, \.\.\.rest\);/, "the purge runs only after the delete itself succeeded");
  assert.match(wrapper, /!command\.input\.VersionId && command\.input\.Bucket && command\.input\.Bucket === process\.env\.MEDIA_BUCKET/, "media bucket only; a delete of one exact version is left as asked");
  assert.match(wrapper, /await purgeKeyVersions\(\{ send, bucket: command\.input\.Bucket, key: command\.input\.Key, ListObjectVersionsCommand, DeleteObjectsCommand \}\)/, "awaited, so a failure keeps the cleanup pending");
  assert.ok(wrapper.indexOf("mediaCdnInvalidate") < wrapper.indexOf("purgeKeyVersions"), "the CDN copy is still dropped");
  const deletes = api.match(/new DeleteObjectCommand\(\{ Bucket: (mediaBucket|process\.env\.MEDIA_BUCKET), Key: \w+ \}\)/g) || [];
  assert.ok(deletes.length >= 8, "the Auth API's media deletes all name the media bucket: " + deletes.length);
  assert.equal((api.match(/new DeleteObjectCommand\(/g) || []).length, deletes.length, "no media delete names another bucket");

  // The IAM the Auth API already has (DanzStakAccountEraser) allows listing and removing versions in these folders.
  const deploy = fs.readFileSync("aws-deploy-auth-api.ps1", "utf8");
  assert.match(deploy, /Action = @\("s3:ListBucketVersions"\); Resource = "arn:aws:s3:::\$eraserBucket"; Condition = @\{ StringLike = @\{ "s3:prefix" = @\("users\/\*", "stories\/\*", "messages\/\*", "epk\/\*", "sigmund\/art\/\*"\) \} \}/);
  assert.match(deploy, /Action = @\("s3:DeleteObject", "s3:DeleteObjectVersion"\); Resource = @\("arn:aws:s3:::\$eraserBucket\/users\/\*", "arn:aws:s3:::\$eraserBucket\/stories\/\*", "arn:aws:s3:::\$eraserBucket\/messages\/\*", "arn:aws:s3:::\$eraserBucket\/epk\/\*", "arn:aws:s3:::\$eraserBucket\/sigmund\/art\/\*"\)/);

  // The bucket's backstop: SYNC's own deletes (messages for everyone, Dailies, SYNC profile media) and any purge still
  // pending lose their old copies after one day. No rule here expires a live file; stories/ keeps its own 2-day rule.
  const template = fs.readFileSync("infrastructure/call-signaling/template.yaml", "utf8");
  const rules = template.slice(template.indexOf("LifecycleConfiguration:"), template.indexOf("CorsConfiguration:"));
  for (const [id, prefix] of [["PurgeDeletedMemberPhotos", "users/"], ["PurgeDeletedMessageMedia", "messages/"], ["PurgeDeletedEpkMedia", "epk/"]]) {
    const block = rules.slice(rules.indexOf(`- Id: ${id}`), rules.indexOf(`- Id: ${id}`) + 220);
    assert.ok(rules.includes(`- Id: ${id}`), id);
    assert.match(block, new RegExp(`Prefix: ${prefix.replace("/", "\\/")}\\s+NoncurrentVersionExpiration:\\s+NoncurrentDays: 1\\s+ExpiredObjectDeleteMarker: true`), id);
    assert.doesNotMatch(block.split("- Id:")[1], /ExpirationInDays/, id + " never expires a live file");
  }
  assert.equal((rules.match(/ExpirationInDays/g) || []).length, 1, "only the Dailies rule expires live files (unchanged)");
  assert.match(template, /VersioningConfiguration: \{Status: Enabled\}/, "versioning stays on: nothing is lost by mistake");
  console.log("Media purge checks passed: every copy of a deleted file goes at once, nothing else is touched, failures stay pending, one-day backstop.");
})().catch(error => { console.error(error); process.exitCode = 1; });
