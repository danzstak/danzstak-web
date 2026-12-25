// My Numbers, part 2: streams from the artist's own report files (owner 2026-12-25; docs/tasks/68-my-numbers.md).
//
//   GET  /me/numbers?view=streams                        each source's months, totals only
//   GET  /me/numbers?view=streams&source=S&bucket=B      one month: tracks, stores, countries (&full=1: every line, for the export)
//   POST /me/numbers { op: "streams-add", source, bucket, rows } | { op: "streams-delete", source, bucket }
//
// The file itself never comes here. The member's own device reads it, drops the money columns and sends only these fields;
// anything else in a row is ignored, so an amount can't be kept by mistake. One line's identity is source, store, ISRC or
// UPC, country, period and the day it was reported: the same report twice replaces its lines and never counts them twice.
// Sources are never added together. Spotify's numbers are for the artist alone, and are never given to an AI model
// (Spotify's User Guidelines, read 2026-12-25).
import { gunzipSync, gzipSync } from "node:zlib";

const S = value => ({ S: String(value) }), N = value => ({ N: String(value) });
const text = (item, name) => item?.[name]?.S || "", count = (item, name) => Number(item?.[name]?.N || 0);
// Its own partition: years of months would crowd the member's saved tours. Delete my account wipes it (account-eraser.mjs).
export const streamsPartition = userId => `streams#${userId}`;
export const SOURCES = Object.freeze(["spotify", "distrokid", "tunecore", "cdbaby", "other"]);
export const STREAM_LIMITS = Object.freeze({ rows: 4000, bucketRows: 30000, bytes: 340000, buckets: 1200, units: 1e10, unpacked: 40000000 });
const day = value => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
const month = value => /^(19[89]\d|20\d{2})-(0[1-9]|1[0-2])$/.test(value);

// A bucket is what one saved record covers: a month of a distributor's report ("2026-10"), a month of Spotify's daily
// numbers ("days-2026-10"), or Spotify's song list for a stretch of days ("songs-28-2026-12-20").
export function bucketOf(source, value) {
  const name = String(value || "");
  if (source !== "spotify") return month(name) ? { name, kind: "month", month: name } : null;
  if (name.startsWith("days-")) return month(name.slice(5)) ? { name, kind: "days", month: name.slice(5) } : null;
  const songs = /^songs-(7|28|365|all)-(\d{4}-\d{2}-\d{2})$/.exec(name);
  return songs && day(songs[2]) ? { name, kind: "songs", window: songs[1], to: songs[2] } : null;
}
const words = (value, max) => typeof value === "string" ? value.normalize("NFC").replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "";
const squash = value => value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Kept as a short list, always in this order.
const FIELDS = ["kind", "period", "reported", "store", "country", "isrc", "upc", "title", "artist", "units"];
const pack = row => FIELDS.map(field => row[field]), unpack = list => Object.fromEntries(FIELDS.map((field, index) => [field, list[index]]));
export const lineKey = row => JSON.stringify([row.kind, row.period, row.reported, squash(row.store), row.country, row.isrc || row.upc || `${squash(row.title)}|${squash(row.artist)}`]);

export function cleanLine(input, bucket, source) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const units = input.units, period = String(input.period || "");
  if (!Number.isSafeInteger(units) || !units || Math.abs(units) > STREAM_LIMITS.units || !["streams", "downloads"].includes(input.kind)) return null;
  if (bucket.kind === "days" ? !day(period) || period.slice(0, 7) !== bucket.month : bucket.kind === "month" ? period !== bucket.month : period !== bucket.to) return null;
  const isrc = String(input.isrc || "").replace(/[\s-]/g, "").toUpperCase(), upc = String(input.upc || "").replace(/[\s-]/g, "");
  const row = { kind: input.kind, period, reported: /^\d{4}-\d{2}(-\d{2})?$/.test(input.reported) ? input.reported : "", store: source === "spotify" ? "Spotify" : words(input.store, 80), country: words(input.country, 40), isrc: /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(isrc) ? isrc : "", upc: /^\d{8,14}$/.test(upc) ? upc : "", title: words(input.title, 200), artist: words(input.artist, 160), units };
  // Spotify's daily file is the artist's total and names no song. Every other line has to say what it is.
  return row.title || row.isrc || row.upc || bucket.kind === "days" ? row : null;
}

export function createMyStreams({ db, commands, toursTable, newId, clock = Date.now }) {
  const { GetItemCommand, PutItemCommand, DeleteItemCommand, QueryCommand } = commands;
  const key = (userId, source, bucket) => ({ userId: S(streamsPartition(userId)), tourId: S(`${source}#${bucket}`) });
  const wrong = { status: 400, error: "That report couldn't be read. Check the columns and try again." };
  const linesOf = item => item?.data?.B ? JSON.parse(gunzipSync(Buffer.from(item.data.B), { maxOutputLength: STREAM_LIMITS.unpacked }).toString("utf8")).map(unpack) : [];
  const get = async (userId, source, bucket) => (await db.send(new GetItemCommand({ TableName: toursTable, Key: key(userId, source, bucket), ConsistentRead: true }))).Item || null;

  // Totals sit beside the lines, so the first screen never unpacks them.
  async function summary(userId) {
    const items = []; let from;
    do {
      const page = await db.send(new QueryCommand({ TableName: toursTable, KeyConditionExpression: "userId = :u", ExpressionAttributeValues: { ":u": S(streamsPartition(userId)) }, ProjectionExpression: "tourId, streams, downloads, dayCount, updatedAt", ConsistentRead: true, ...(from ? { ExclusiveStartKey: from } : {}) }));
      items.push(...(page.Items || [])); from = page.LastEvaluatedKey;
    } while (from);
    const sources = new Map();
    for (const item of items) {
      const [source, name] = text(item, "tourId").split("#"), bucket = SOURCES.includes(source) && bucketOf(source, name);
      if (!bucket) continue;
      if (!sources.has(source)) sources.set(source, []);
      sources.get(source).push({ bucket: name, kind: bucket.kind, month: bucket.month || "", window: bucket.window || "", to: bucket.to || "", days: bucket.kind === "days" ? count(item, "dayCount") : null, streams: count(item, "streams"), downloads: count(item, "downloads"), addedOn: text(item, "updatedAt").slice(0, 10) });
    }
    const when = entry => entry.to || entry.month;
    return SOURCES.filter(source => sources.has(source)).map(source => ({ source, buckets: sources.get(source).sort((a, b) => when(b).localeCompare(when(a)) || a.bucket.localeCompare(b.bucket)) }));
  }
  async function detail(userId, source, name, full) {
    const bucket = SOURCES.includes(source) && bucketOf(source, name);
    if (!bucket) return { status: 404, error: "That report is gone." };
    const item = await get(userId, source, name); if (!item) return { status: 404, error: "That report is gone." };
    const lines = linesOf(item);
    if (full) return { source, bucket: name, addedOn: text(item, "updatedAt").slice(0, 10), rows: lines };
    const by = (id, start) => { const found = new Map(); for (const line of lines) { const at = id(line); if (!at) continue; const row = found.get(at) || { ...start(line), streams: 0, downloads: 0 }; row[line.kind] += line.units; found.set(at, row); } return [...found.values()].sort((a, b) => b.streams - a.streams || b.downloads - a.downloads); };
    const tracks = by(line => line.isrc || line.upc || squash(line.title), line => ({ title: line.title, artist: line.artist, isrc: line.isrc, upc: line.upc }));
    return { source, bucket: name, addedOn: text(item, "updatedAt").slice(0, 10), streams: count(item, "streams"), downloads: count(item, "downloads"), tracks: bucket.kind === "days" ? [] : tracks.slice(0, 500), more: Math.max(0, tracks.length - 500), stores: source === "spotify" ? [] : by(line => squash(line.store), line => ({ name: line.store })).slice(0, 60), countries: by(line => line.country, line => ({ name: line.country })).slice(0, 20), days: bucket.kind === "days" ? by(line => line.period, line => ({ date: line.period })).sort((a, b) => a.date.localeCompare(b.date)) : [] };
  }

  async function add(userId, data) {
    const source = String(data.source || ""), bucket = SOURCES.includes(source) && bucketOf(source, data.bucket);
    if (!bucket || !Array.isArray(data.rows) || !data.rows.length || data.rows.length > STREAM_LIMITS.rows) return wrong;
    const fresh = data.rows.map(row => cleanLine(row, bucket, source));
    if (fresh.some(row => !row) || new Set(fresh.map(lineKey)).size !== fresh.length) return wrong;
    // Another phone may be saving the same month: read again and merge, never overwrite.
    for (let tries = 0; tries < 4; tries += 1) {
      const item = await get(userId, source, bucket.name);
      if (!item && (await summary(userId)).reduce((total, entry) => total + entry.buckets.length, 0) >= STREAM_LIMITS.buckets) return { status: 400, error: "That's more than one account can keep." };
      const lines = new Map(linesOf(item).map(row => [lineKey(row), row])); let replaced = 0;
      for (const row of fresh) { const id = lineKey(row); if (lines.has(id)) replaced += 1; lines.set(id, row); }
      const all = [...lines.values()], packed = gzipSync(JSON.stringify(all.map(pack)), { level: 9 });
      if (all.length > STREAM_LIMITS.bucketRows || packed.length > STREAM_LIMITS.bytes) return { status: 400, error: "That's more than one account can keep." };
      const total = kind => all.reduce((sum, row) => sum + (row.kind === kind ? row.units : 0), 0);
      try {
        await db.send(new PutItemCommand({ TableName: toursTable, Item: { ...key(userId, source, bucket.name), name: S("Streams"), data: { B: packed }, streams: N(total("streams")), downloads: N(total("downloads")), dayCount: N(new Set(all.map(row => row.period)).size), revision: S(newId(16)), updatedAt: S(new Date(clock()).toISOString()) }, ...(item ? { ConditionExpression: "revision = :r", ExpressionAttributeValues: { ":r": S(text(item, "revision")) } } : { ConditionExpression: "attribute_not_exists(tourId)" }) }));
        return { added: fresh.length - replaced, replaced };
      } catch (error) { if (error?.name !== "ConditionalCheckFailedException") throw error; }
    }
    return { status: 409, error: "Your numbers changed on another device. Reload, then try again." };
  }
  async function remove(userId, data) {
    const source = String(data.source || ""), bucket = SOURCES.includes(source) && bucketOf(source, data.bucket);
    if (!bucket) return { status: 404, error: "That report is gone." };
    await db.send(new DeleteItemCommand({ TableName: toursTable, Key: key(userId, source, bucket.name) }));
    return { deleted: bucket.name };
  }
  return { summary, detail, add, remove };
}
