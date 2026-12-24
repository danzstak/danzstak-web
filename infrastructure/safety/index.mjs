// The DANZSTAK-Safety function (MEDIA-SAFETY): media-check.mjs and words-check.mjs on AWS. It is started by the media
// bucket's own "Object Created" events, by its schedules (words every hour, the whole bucket every night) and by the Auth
// API when the owner decides in Admin. Never by the web: there is no route and no function URL.
import { DynamoDBClient, GetItemCommand, PutItemCommand, QueryCommand, ScanCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { S3Client, CopyObjectCommand, DeleteObjectsCommand, GetObjectCommand, HeadObjectCommand, ListObjectVersionsCommand, ListObjectsV2Command, PutObjectCommand } from "@aws-sdk/client-s3";
import { RekognitionClient, DetectFacesCommand, DetectModerationLabelsCommand } from "@aws-sdk/client-rekognition";
import { CloudFrontClient, CreateInvalidationCommand } from "@aws-sdk/client-cloudfront";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { CognitoIdentityProviderClient, ListUsersInGroupCommand } from "@aws-sdk/client-cognito-identity-provider";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createMediaCheck, DAY_CAP, idOf, MARK, QUARANTINE, RECORD_PARTITION, SEEN_PARTITION } from "./media-check.mjs";
import { badOffer, commentWords, itemWords, postWords } from "./words-check.mjs";
import { stills } from "./stills.mjs";

const region = process.env.AWS_REGION || "us-west-1", Bucket = process.env.MEDIA_BUCKET, TableName = "DANZSTAK-Tours";
const db = new DynamoDBClient({ region }), s3 = new S3Client({ region }), eyes = new RekognitionClient({ region });
const log = (message, name = "") => console.error(message, { errorName: name });
const key = (partition, id) => ({ userId: { S: partition }, tourId: { S: id } });
const values = item => item ? Object.fromEntries(Object.entries(item).map(([name, value]) => [name, value.S ?? (value.N !== undefined ? Number(value.N) : value.BOOL)])) : null;
const attributes = row => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined && value !== "").map(([name, value]) => [name, typeof value === "boolean" ? { BOOL: value } : typeof value === "number" ? { N: String(value) } : { S: String(value) }]));
const get = async (partition, id) => values((await db.send(new GetItemCommand({ TableName, Key: key(partition, id), ConsistentRead: true }))).Item);
const put = (partition, id, row) => db.send(new PutItemCommand({ TableName, Item: { ...attributes(row), ...key(partition, id) } }));
const source = name => `${Bucket}/${name.split("/").map(encodeURIComponent).join("/")}`;
const missing = error => ["NotFound", "NoSuchKey"].includes(error?.name) || error?.$metadata?.httpStatusCode === 404;

const store = {
  seen: id => get(SEEN_PARTITION, id), note: (id, row) => put(SEEN_PARTITION, id, row),
  record: (id, row) => put(RECORD_PARTITION, id, row), get: id => get(RECORD_PARTITION, id),
  decide: (id, { status, by, decidedAt }) => db.send(new UpdateItemCommand({ TableName, Key: key(RECORD_PARTITION, id), UpdateExpression: "SET #status = :status, decidedBy = :by, decidedAt = :at", ConditionExpression: "#status = :waiting", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: status }, ":by": { S: String(by || "") }, ":at": { S: decidedAt }, ":waiting": { S: "waiting" } } })),
  async spend(pictures) {
    const day = `day#${new Date().toISOString().slice(0, 10)}`;
    try { await db.send(new UpdateItemCommand({ TableName, Key: key(SEEN_PARTITION, day), UpdateExpression: "ADD pictures :n", ConditionExpression: "attribute_not_exists(pictures) OR pictures < :cap", ExpressionAttributeValues: { ":n": { N: String(pictures) }, ":cap": { N: String(DAY_CAP) } } })); return true; }
    catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
  }
};

async function eraseVersions(name) {
  let next = {};
  do {
    const page = await s3.send(new ListObjectVersionsCommand({ Bucket, Prefix: name, ...next }));
    const doomed = [...(page.Versions || []), ...(page.DeleteMarkers || [])].filter(item => item.Key === name).map(item => ({ Key: item.Key, VersionId: item.VersionId }));
    if (doomed.length) { const done = await s3.send(new DeleteObjectsCommand({ Bucket, Delete: { Objects: doomed, Quiet: true } })); if (done.Errors?.length) throw new Error("Not every copy could be removed."); }
    next = page.IsTruncated ? { KeyMarker: page.NextKeyMarker, VersionIdMarker: page.NextVersionIdMarker } : null;
  } while (next);
}
const media = {
  quarantine: (name, etag) => s3.send(new CopyObjectCommand({ Bucket, Key: QUARANTINE + name, CopySource: source(name), CopySourceIfMatch: etag })),
  // The grey picture stands in for the file. A video's player finds no video in it and shows nothing.
  cover: name => s3.send(new PutObjectCommand({ Bucket, Key: name, Body: readFileSync(new URL("./hidden.jpg", import.meta.url)), ContentType: "image/jpeg", CacheControl: "private, max-age=60", Metadata: { [MARK]: "hidden" } })),
  restore: (name, type) => s3.send(new CopyObjectCommand({ Bucket, Key: name, CopySource: source(QUARANTINE + name), MetadataDirective: "REPLACE", ContentType: type || "application/octet-stream", CacheControl: "private, max-age=31536000, immutable", Metadata: { [MARK]: "restored" } })),
  erase: eraseVersions,
  async refresh(name) {
    if (!process.env.MEDIA_DISTRIBUTION) return;
    await new CloudFrontClient({ region: "us-east-1" }).send(new CreateInvalidationCommand({ DistributionId: process.env.MEDIA_DISTRIBUTION, InvalidationBatch: { CallerReference: randomUUID(), Paths: { Quantity: 1, Items: [`/${name.split("/").map(encodeURIComponent).join("/")}`] } } }));
  }
};

// One email an hour at most: "something is waiting", never what it is. Admin has the rest.
async function tell() {
  const now = new Date(), hourAgo = new Date(now - 3600000).toISOString();
  try { await db.send(new UpdateItemCommand({ TableName, Key: key(SEEN_PARTITION, "told"), UpdateExpression: "SET toldAt = :now", ConditionExpression: "attribute_not_exists(toldAt) OR toldAt < :ago", ExpressionAttributeValues: { ":now": { S: now.toISOString() }, ":ago": { S: hourAgo } } })); }
  catch (error) { if (error?.name === "ConditionalCheckFailedException") return; throw error; }
  const pool = process.env.USER_POOL_ID, users = (await new CognitoIdentityProviderClient({ region: pool.split("_")[0] }).send(new ListUsersInGroupCommand({ UserPoolId: pool, GroupName: "danzstak-owner", Limit: 20 }))).Users || [];
  const to = [...new Set(users.map(user => user.Attributes?.find(item => item.Name === "email")?.Value).filter(Boolean))];
  if (to.length) await new SESv2Client({ region: "us-east-1" }).send(new SendEmailCommand({ FromEmailAddress: "DanzStak <support@danzstak.com>", Destination: { ToAddresses: to }, Content: { Simple: { Subject: { Data: "Sigmund found something for you to look at" }, Body: { Text: { Data: "Something on DanzStak may break the rules. It's waiting for you in Admin, Reports:\n\nhttps://danzstak.com/ops.html#reports\n\nNobody else has been told.\n\nSigmund" } } } } }));
}

const labelsOf = async picture => (await eyes.send(new DetectModerationLabelsCommand({ Image: image(picture), MinConfidence: 50 }))).ModerationLabels || [];
const image = picture => picture.key ? { S3Object: { Bucket, Name: picture.key } } : { Bytes: picture.bytes };
const service = createMediaCheck({
  async head(name) {
    try { const file = await s3.send(new HeadObjectCommand({ Bucket, Key: name })); return { etag: file.ETag, size: Number(file.ContentLength || 0), mark: file.Metadata?.[MARK] || "", type: file.ContentType || "" }; }
    catch (error) { if (missing(error)) return null; throw error; }
  },
  bytes: async name => Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket, Key: name }))).Body.transformToByteArray()),
  // A file whose name says .jpg but isn't one: Rekognition refuses it, so it is opened as a still instead.
  async labels(picture) {
    try { return await labelsOf(picture); }
    catch (error) {
      if (!picture.key || !["InvalidImageFormatException", "ImageTooLargeException"].includes(error?.name)) throw error;
      const [still] = await stills(Buffer.from(await (await s3.send(new GetObjectCommand({ Bucket, Key: picture.key }))).Body.transformToByteArray()), "", 1);
      if (!still) throw error;
      delete picture.key; picture.bytes = still;
      return labelsOf(picture);
    }
  },
  faces: async picture => (await eyes.send(new DetectFacesCommand({ Image: image(picture), Attributes: ["AGE_RANGE"] }))).FaceDetails || [],
  stills, store, media, tell, log
});

async function* everything() {
  let next;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket, ...(next ? { ContinuationToken: next } : {}) }));
    for (const file of page.Contents || []) yield file.Key;
    next = page.NextContinuationToken;
  } while (next);
}
async function rows(input) {
  const found = [], query = Boolean(input.KeyConditionExpression); let start;
  do {
    const page = await db.send(new (query ? QueryCommand : ScanCommand)({ ...input, ...(start ? { ExclusiveStartKey: start } : {}) }));
    found.push(...(page.Items || [])); start = page.LastEvaluatedKey;
  } while (start);
  return found;
}
async function words() {
  const [posts, comments, items] = await Promise.all([
    rows({ TableName: "DANZSTAK-Posts", ProjectionExpression: "postId, userId, audience, groupId, sharedPostId, content" }),
    rows({ TableName: "DANZSTAK-Comments", ProjectionExpression: "postId, commentId, userId, content" }),
    rows({ TableName: "DANZSTAK-Marketplace", KeyConditionExpression: "pk = :pk", ExpressionAttributeValues: { ":pk": { S: "BAZAAR" } } })
  ]);
  const open = posts.map(postWords).filter(Boolean), publicPosts = new Set(posts.filter(row => row.audience?.S === "public" && !row.groupId?.S).map(row => row.postId.S));
  let found = 0;
  for (const one of [...open, ...comments.map(row => commentWords(row, publicPosts)).filter(Boolean), ...items.map(itemWords).filter(Boolean)]) {
    const what = badOffer(one.text);
    if (!what) continue;
    const id = idOf(one.id), etag = createHash("sha256").update(one.text).digest("hex").slice(0, 32);
    if ((await store.seen(id))?.etag === etag) continue; // told once for the same words
    await store.record(id, { kind: "words", hidden: false, minor: false, place: one.kind, postId: one.postId, commentId: one.commentId, memberId: one.userId, label: what, text: one.text.slice(0, 300), at: new Date().toISOString(), status: "waiting" });
    await store.note(id, { etag, at: new Date().toISOString(), result: "shown" });
    found += 1;
  }
  if (found) await tell().catch(error => log("Safety check: the owner wasn't told", error?.name || "Error"));
  return { found };
}

export const handler = async (event, context) => {
  if (event?.source === "aws.s3" && event.detail?.object?.key) return { result: await service.check(event.detail.object.key) };
  if (event?.job === "words") return await words();
  if (event?.job === "sweep") { const counts = await service.sweep(everything(), Date.now() + context.getRemainingTimeInMillis() - 60000); console.log("Safety sweep", counts); return counts; }
  if (event?.job === "decide") return await service.decide(event);
  return { error: "bad" };
};
