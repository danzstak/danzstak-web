// DANZSTAK-Sigmund-Press: sends the press release to every verified outlet (press-autosend.mjs has the rules; owner
// 25 Dec 2026). Runs every hour from its own rule. Its role can send only From press@danzstak.com.
//
// Two switches, both in Sigmund's own table (pk "settings", sk "press"): enabled must be true, and storyId must name
// the published Signal story. The story is read from The Signal's public page (api.danzstak.com/signal/story/<id>), so
// a story that isn't public yet sends nothing. Addresses come only from the private contact store
// (contacts/outlets.json); the ledger keeps a hash of each address, never the address.
import { addressHash, newUnsubKey, OFF_PREFIX, PRESS_UNSUBSCRIBE, pressToken, UNSUB_KEY } from "./press-unsub.mjs";
import { RELEASE, runPress, runPressTest, withFoundClubs, withFoundOutlets } from "./press-autosend.mjs";
import { CLUB_NEWS, runClubNews } from "./club-news.mjs";

// Sigmund's nightly finds (sigmund-finder-lambda.mjs FOUND_CONTACTS_KEY). Missing before his first find: nothing extra.
export const FOUND_KEY = "contacts/sigmund-found.json";
export async function readFound(s3, S3, bucket) {
  try { return JSON.parse(await (await s3.send(new S3.GetObjectCommand({ Bucket: bucket, Key: FOUND_KEY }))).Body.transformToString()) || {}; }
  catch (error) { if (error?.name === "NoSuchKey") return {}; throw error; }
}

const SIGNAL_API = "https://api.danzstak.com";
const LEDGER = `press#${RELEASE.id}`;
export { addressHash };

export function createPressStore({ db, s3, ses, D, S3, SES, env, fetcher = fetch }) {
  const memory = env.MEMORY_TABLE, directory = env.DIRECTORY_TABLE, contacts = env.CONTACTS_BUCKET;
  let settings = null, outletsCache = null;
  const readSettings = async () => settings ||= ((await db.send(new D.GetItemCommand({ TableName: memory, Key: { pk: { S: "settings" }, sk: { S: "press" } }, ConsistentRead: true }))).Item || {});
  const ledgerItems = async () => {
    const items = []; let start;
    do {
      const page = await db.send(new D.QueryCommand({ TableName: memory, KeyConditionExpression: "pk = :pk", ExpressionAttributeValues: { ":pk": { S: LEDGER } }, ExclusiveStartKey: start }));
      items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start);
    return items;
  };
  let ledger = null;
  const getLedger = async () => ledger ||= await ledgerItems();
  const suppressedList = async () => {
    const all = new Map(); let token;
    do {
      const page = await ses.send(new SES.ListSuppressedDestinationsCommand({ PageSize: 1000, NextToken: token }));
      for (const row of page.SuppressedDestinationSummaries || []) all.set(String(row.EmailAddress).toLowerCase(), row.Reason || "");
      token = page.NextToken;
    } while (token);
    return all;
  };
  let suppression = null;
  const getSuppression = async () => suppression ||= await suppressedList();
  const outletsJson = async () => {
    if (outletsCache) return outletsCache;
    const object = await s3.send(new S3.GetObjectCommand({ Bucket: contacts, Key: "contacts/outlets.json" }));
    return outletsCache = withFoundOutlets(JSON.parse(await object.Body.transformToString()), await readFound(s3, S3, contacts));
  };
  // One key for every link, made once: an old email's link keeps working after later runs.
  let unsubKey = "";
  const getUnsubKey = async () => {
    if (unsubKey) return unsubKey;
    const Key = { pk: { S: "settings" }, sk: { S: UNSUB_KEY } }, read = async () => (await db.send(new D.GetItemCommand({ TableName: memory, Key, ConsistentRead: true }))).Item?.key?.S || "";
    let key = await read();
    if (!key) { try { await db.send(new D.PutItemCommand({ TableName: memory, Item: { ...Key, key: { S: newUnsubKey() } }, ConditionExpression: "attribute_not_exists(pk)" })); } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; } key = await read(); }
    return unsubKey = key;
  };
  const toByHost = new Map();
  return {
    async story() {
      const s = await readSettings();
      if (s.enabled?.BOOL !== true || !/^[a-z0-9]{8,12}-[a-f0-9]{8}$/.test(s.storyId?.S || "")) return null;
      const response = await fetcher(`${SIGNAL_API}/signal/story/${s.storyId.S}?original=1`, { headers: { accept: "application/json", "user-agent": "DanzStakSigmund/1.0 (+https://danzstak.com)" } });
      if (!response.ok) return null;
      const story = (await response.json())?.story;
      return story && story.headline && story.body ? { ...story, link: story.url } : null;
    },
    async counts() {
      const items = await getLedger(), supp = await getSuppression();
      const hashes = new Map([...supp].map(([email, reason]) => [addressHash(email), reason]));
      let sent = 0, bounces = 0, complaints = 0;
      for (const item of items) {
        if (item.state?.S !== "sent") continue;
        sent++;
        const reason = hashes.get(item.toHash?.S || "");
        if (reason === "COMPLAINT") complaints++; else if (reason) bounces++;
      }
      return { sent, bounces, complaints };
    },
    outlets: outletsJson,
    async rows() {
      const hosts = Object.keys(await outletsJson());
      const rows = new Map();
      for (let i = 0; i < hosts.length; i += 100) {
        let keys = hosts.slice(i, i + 100).map(host => ({ venueKey: { S: `outlet:${host}` } }));
        for (let tries = 0; keys.length && tries < 5; tries++) {
          const out = await db.send(new D.BatchGetItemCommand({ RequestItems: { [directory]: { Keys: keys, ProjectionExpression: "venueKey, contactVerdict, #s, outletStatus, verifiedAt, #n", ExpressionAttributeNames: { "#s": "status", "#n": "name" } } } }));
          for (const item of out.Responses?.[directory] || []) rows.set(item.venueKey.S.slice(7), { verdict: item.contactVerdict?.S || "", status: item.status?.S || "", outletStatus: item.outletStatus?.S || "", verifiedAt: item.verifiedAt?.S || "", name: item.name?.S || "" });
          keys = out.UnprocessedKeys?.[directory]?.Keys || [];
        }
      }
      return rows;
    },
    async sent() { return new Set((await getLedger()).map(item => item.sk.S).filter(sk => !sk.startsWith("#"))); },
    // Addresses already sent (or claimed) this release: the ledger keeps only hashes, matched to the contact store.
    async sentTo() {
      const hashes = new Set((await getLedger()).filter(item => !item.sk.S.startsWith("#")).map(item => item.toHash?.S).filter(Boolean));
      const out = new Set();
      for (const outlet of Object.values(await outletsJson())) { const to = String(outlet?.to || "").trim().toLowerCase(); if (to && hashes.has(addressHash(to))) out.add(to); }
      return out;
    },
    // SES's list, and every outlet that pressed Unsubscribe (kept as a hash, matched to the addresses in the contact store).
    async suppressed(also = []) {
      const off = new Set(); let start;
      do {
        const page = await db.send(new D.QueryCommand({ TableName: memory, KeyConditionExpression: "pk = :pk AND begins_with(sk, :off)", ExpressionAttributeValues: { ":pk": { S: "settings" }, ":off": { S: OFF_PREFIX } }, ExclusiveStartKey: start, ConsistentRead: true }));
        for (const item of page.Items || []) off.add(item.sk.S.slice(OFF_PREFIX.length)); start = page.LastEvaluatedKey;
      } while (start);
      const all = new Set((await getSuppression()).keys());
      for (const outlet of [...Object.values(await outletsJson()), ...also.map(to => ({ to }))]) { const to = String(outlet?.to || "").trim().toLowerCase(); if (to && off.has(addressHash(to))) all.add(to); }
      return all;
    },
    async suppressedSes() { return [...(await getSuppression())]; },
    async unsubscribeLink(to) { return `${PRESS_UNSUBSCRIBE}${pressToken(to, await getUnsubKey())}`; },
    async sentToday(day) {
      const item = (await db.send(new D.GetItemCommand({ TableName: memory, Key: { pk: { S: LEDGER }, sk: { S: `#day#${day}` } }, ConsistentRead: true }))).Item;
      return Number(item?.backlog?.N || 0);
    },
    async claim(host, lane, day) {
      const outlets = await outletsJson();
      const to = String(outlets[host]?.to || "").trim().toLowerCase();
      toByHost.set(host, { lane, day });
      try {
        await db.send(new D.PutItemCommand({ TableName: memory, Item: { pk: { S: LEDGER }, sk: { S: host }, state: { S: "claimed" }, lane: { S: lane }, day: { S: day }, toHash: { S: addressHash(to) }, at: { S: new Date().toISOString() } }, ConditionExpression: "attribute_not_exists(sk)" }));
        return true;
      } catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    },
    async sentOk(host) {
      const { lane, day } = toByHost.get(host) || {};
      await db.send(new D.UpdateItemCommand({ TableName: memory, Key: { pk: { S: LEDGER }, sk: { S: host } }, UpdateExpression: "SET #st = :sent, sentAt = :at", ExpressionAttributeNames: { "#st": "state" }, ExpressionAttributeValues: { ":sent": { S: "sent" }, ":at": { S: new Date().toISOString() } } }));
      await db.send(new D.UpdateItemCommand({ TableName: memory, Key: { pk: { S: LEDGER }, sk: { S: `#day#${day}` } }, UpdateExpression: "ADD #lane :one, #total :one", ExpressionAttributeNames: { "#lane": lane === "fresh" ? "fresh" : "backlog", "#total": "total" }, ExpressionAttributeValues: { ":one": { N: "1" } } }));
    },
    async release(host) {
      await db.send(new D.DeleteItemCommand({ TableName: memory, Key: { pk: { S: LEDGER }, sk: { S: host } }, ConditionExpression: "#st = :claimed", ExpressionAttributeNames: { "#st": "state" }, ExpressionAttributeValues: { ":claimed": { S: "claimed" } } })).catch(() => {});
    }
  };
}

// DanzStak News for clubs (club-news.mjs). Its own ledger (press#<id>, inside the role's press# keys, a hash of each address), its own switch
// (settings / club-news, enabled), the press sender's unsubscribe key and suppression checks.
export function createClubStore({ db, s3, D, S3, env, press }) {
  const memory = env.MEMORY_TABLE, contacts = env.CONTACTS_BUCKET, LEDGER_CLUBS = `press#${CLUB_NEWS.id}`;
  let assetsCache = null, ledgerCache = null;
  const ledgerItems = async () => {
    if (ledgerCache) return ledgerCache;
    const items = []; let start;
    do {
      const page = await db.send(new D.QueryCommand({ TableName: memory, KeyConditionExpression: "pk = :pk", ExpressionAttributeValues: { ":pk": { S: LEDGER_CLUBS } }, ExclusiveStartKey: start, ConsistentRead: true }));
      items.push(...(page.Items || [])); start = page.LastEvaluatedKey;
    } while (start);
    return ledgerCache = items;
  };
  const assets = async () => assetsCache ||= withFoundClubs(JSON.parse(await (await s3.send(new S3.GetObjectCommand({ Bucket: contacts, Key: "contacts/assets.json" }))).Body.transformToString()), await readFound(s3, S3, contacts));
  return {
    assets,
    async clubNewsOn() { return (await db.send(new D.GetItemCommand({ TableName: memory, Key: { pk: { S: "settings" }, sk: { S: "club-news" } }, ConsistentRead: true }))).Item?.enabled?.BOOL === true; },
    async counts() {
      const supp = new Map(); for (const to of await press.suppressedSes()) supp.set(addressHash(to[0]), to[1]);
      let sent = 0, bounces = 0, complaints = 0;
      for (const item of await ledgerItems()) {
        if (item.state?.S !== "sent") continue;
        sent++; const reason = supp.get(item.toHash?.S || "");
        if (reason === "COMPLAINT") complaints++; else if (reason) bounces++;
      }
      return { sent, bounces, complaints };
    },
    async sent() { return new Set((await ledgerItems()).map(item => item.sk.S).filter(sk => !sk.startsWith("#"))); },
    async sentTo() {
      const hashes = new Set((await ledgerItems()).filter(item => !item.sk.S.startsWith("#")).map(item => item.toHash?.S).filter(Boolean));
      const out = new Set();
      for (const entry of Object.values(await assets())) { const to = String(entry?.to || "").trim().toLowerCase(); if (to && hashes.has(addressHash(to))) out.add(to); }
      return out;
    },
    suppressed: also => press.suppressed(also),
    unsubscribeLink: to => press.unsubscribeLink(to),
    async sentToday(day) { return Number((await db.send(new D.GetItemCommand({ TableName: memory, Key: { pk: { S: LEDGER_CLUBS }, sk: { S: `#day#${day}` } }, ConsistentRead: true }))).Item?.total?.N || 0); },
    async claim(id, to, day) {
      try { await db.send(new D.PutItemCommand({ TableName: memory, Item: { pk: { S: LEDGER_CLUBS }, sk: { S: id }, state: { S: "claimed" }, day: { S: day }, toHash: { S: addressHash(to) }, at: { S: new Date().toISOString() } }, ConditionExpression: "attribute_not_exists(sk)" })); return true; }
      catch (error) { if (error?.name === "ConditionalCheckFailedException") return false; throw error; }
    },
    async sentOk(id, day) {
      await db.send(new D.UpdateItemCommand({ TableName: memory, Key: { pk: { S: LEDGER_CLUBS }, sk: { S: id } }, UpdateExpression: "SET #st = :sent, sentAt = :at", ExpressionAttributeNames: { "#st": "state" }, ExpressionAttributeValues: { ":sent": { S: "sent" }, ":at": { S: new Date().toISOString() } } }));
      await db.send(new D.UpdateItemCommand({ TableName: memory, Key: { pk: { S: LEDGER_CLUBS }, sk: { S: `#day#${day}` } }, UpdateExpression: "ADD #total :one", ExpressionAttributeNames: { "#total": "total" }, ExpressionAttributeValues: { ":one": { N: "1" } } }));
    },
    async release(id) { await db.send(new D.DeleteItemCommand({ TableName: memory, Key: { pk: { S: LEDGER_CLUBS }, sk: { S: id } }, ConditionExpression: "#st = :claimed", ExpressionAttributeNames: { "#st": "state" }, ExpressionAttributeValues: { ":claimed": { S: "claimed" } } })).catch(() => {}); }
  };
}

// The hourly rule sends no "test". { test: { to } } sends one test email, only to DanzStak's own press mailbox (runPressTest).
export async function handler(event = {}) {
  const [D, S3, SES] = await Promise.all([import("@aws-sdk/client-dynamodb"), import("@aws-sdk/client-s3"), import("@aws-sdk/client-sesv2")]);
  const db = new D.DynamoDBClient({}), s3 = new S3.S3Client({}), ses = new SES.SESv2Client({ region: "us-east-1" });
  const dry = process.env.DRY_RUN === "1";
  const real = createPressStore({ db, s3, ses, D, S3, SES, env: process.env });
  // A dry run reads everything and writes nothing: no ledger, no day count, no mail.
  const store = dry ? { ...real, claim: async () => true, sentOk: async () => {}, release: async () => {} } : real;
  const send = async (raw, meta) => {
    if (dry) return;
    await ses.send(new SES.SendEmailCommand({ ConfigurationSetName: process.env.CONFIGURATION_SET || undefined, FromEmailAddress: "press@danzstak.com", EmailTags: [{ Name: "DanzStakPress", Value: meta.release.replace(/[^A-Za-z0-9_-]/g, "_") }], Content: { Raw: { Data: Buffer.from(raw) } } }));
  };
  if (event?.clubNews) {
    const club = createClubStore({ db, s3, D, S3, env: process.env, press: real });
    const clubStore = dry ? { ...club, claim: async () => true, sentOk: async () => {}, release: async () => {} } : club;
    const sendClub = async (raw, meta) => { if (dry) return; await ses.send(new SES.SendEmailCommand({ ConfigurationSetName: process.env.CONFIGURATION_SET || undefined, FromEmailAddress: "press@danzstak.com", EmailTags: [{ Name: "DanzStakClubNews", Value: meta.release.replace(/[^A-Za-z0-9_-]/g, "_") }], Content: { Raw: { Data: Buffer.from(raw) } } })); };
    const report = { ...await runClubNews({ store: clubStore, send: sendClub, countOnly: dry, log: (...parts) => console.log(parts.join(" ")) }), dryRun: dry };
    console.log(JSON.stringify(report)); return report;
  }
  if (event?.test) { const report = { ...await runPressTest({ store: real, send, to: event.test.to }), dryRun: dry }; console.log(JSON.stringify(report)); return report; }
  const report = await runPress({ store, send, countOnly: dry, log: (...parts) => console.log(parts.join(" ")) });
  report.dryRun = dry;
  console.log(JSON.stringify(report));
  return report;
}
