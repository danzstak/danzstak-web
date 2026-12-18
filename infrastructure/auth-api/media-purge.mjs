// Owner, 14 Dec 2026: "make sure that users items dont get deleted unless that user deletes the items" and
// "delete everywhere means delete thier shit. its gone".
// The media bucket keeps versions (versioning is on, so nothing is lost by mistake). When a member deletes something,
// purgeKeyVersions removes every stored version and delete marker of exactly that file, at once. Only the members' own
// folders are touched (the same four the account eraser may clear); anything else is left alone. A failure throws, so
// the caller keeps the delete pending and tries again.
// sigmund/art/: Sigmund's pictures and members' framed photos (SIGMUND-ART, sigmund-art.mjs).
export const MEMBER_MEDIA_PREFIXES = Object.freeze(["users/", "stories/", "messages/", "epk/", "sigmund/art/"]);

export function purgeableMediaKey(key) {
  return typeof key === "string" && key.length <= 1024 && !key.includes("..") && !key.endsWith("/")
    && MEMBER_MEDIA_PREFIXES.some(prefix => key.startsWith(prefix) && key.length > prefix.length);
}

export async function purgeKeyVersions({ send, bucket, key, ListObjectVersionsCommand, DeleteObjectsCommand, maxPages = 20 }) {
  if (!bucket || !purgeableMediaKey(key)) return { removed: 0, skipped: true };
  let removed = 0, keyMarker, versionMarker;
  for (let page = 0; page < maxPages; page += 1) {
    const listed = await send(new ListObjectVersionsCommand({ Bucket: bucket, Prefix: key, MaxKeys: 1000, ...(keyMarker ? { KeyMarker: keyMarker, VersionIdMarker: versionMarker } : {}) }));
    // The prefix also matches longer names (photo.jpg matches photo.jpg2); only this exact file goes.
    const doomed = [...(listed.Versions || []), ...(listed.DeleteMarkers || [])]
      .filter(item => item.Key === key && item.VersionId)
      .map(item => ({ Key: item.Key, VersionId: item.VersionId }));
    for (let offset = 0; offset < doomed.length; offset += 1000) {
      const result = await send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: doomed.slice(offset, offset + 1000), Quiet: true } }));
      if (result?.Errors?.length) throw new Error("Some stored copies of a deleted file could not be removed.");
    }
    removed += doomed.length;
    if (!listed.IsTruncated) return { removed, skipped: false };
    keyMarker = listed.NextKeyMarker; versionMarker = listed.NextVersionIdMarker;
  }
  throw new Error("A deleted file still has stored copies; the next try carries on.");
}
