// Our assets (spec 49 Part 6; owner 2026-12-09: "i should see what our assets are as far as business goes. the dbase is
// the knowledge of the business", "finders need to save all they find").
//
// Every place a finder shows is saved to the venue directory with its kind (clubs, promoters, record shops, radio, news
// outlets). Lodging is not an asset (owner 2026-12-12: "we got apps for that"). A running total per kind lives in one record ("ops#assets", sessions table): it goes up by
// one when a finder saves a place it had never seen and down by one when a row is deleted. Each day's record keeps what
// was added and removed that day plus the total as it stood, so the page draws a 14-day line without reading the
// directory. Nothing here scans a table on page load: only the owner's "Count again" does (and the one backfill).
// Counts only: no member's name or private data, and the lists show public business listings only.

export const ASSET_KINDS = Object.freeze(["club", "promoter", "record_shop", "radio", "outlet"]);
export const ASSETS_ID = "ops#assets";
export const FLAT_DAYS = 7;
export const LIST_LIMIT = 2000;
export const assetKind = value => ASSET_KINDS.includes(String(value || "")) ? String(value) : "";
export const totalField = kind => `total_${kind}`;
export const addedField = kind => `add_${kind}`;
export const removedField = kind => `del_${kind}`;

// A finder's place becomes a directory kind: promoters and clubs keep their own kind, every other finder names its kind.
export function kindOfPlace(place, finderKind = "") {
  if (finderKind === "lodging") return "lodging"; // not an asset: clubFromPlace refuses it, so it is never saved as a club
  const named = assetKind(finderKind);
  if (named && named !== "club") return named;
  return place?.kind === "promoter" ? "promoter" : "club";
}

// What the running totals look like over the days the page shows. A day without a record keeps the last known total;
// days before the first known total are unknown (null), never 0.
export function assetsOf(days, records, totals) {
  const out = {};
  for (const kind of ASSET_KINDS) {
    let last = null;
    const series = days.map(day => {
      const value = records[day]?.[totalField(kind)];
      if (Number.isFinite(value)) last = value;
      return last;
    });
    const current = Number.isFinite(totals?.[totalField(kind)]) ? totals[totalField(kind)] : null;
    if (current !== null) series[series.length - 1] = current;
    const week = days.slice(-7);
    const sum = field => week.reduce((total, day) => total + (Number(records[day]?.[field]) || 0), 0);
    const weekAgo = series[series.length - 1 - FLAT_DAYS];
    out[kind] = {
      total: current,
      today: Number(records[days[days.length - 1]]?.[addedField(kind)]) || 0,
      week: sum(addedField(kind)),
      removedWeek: sum(removedField(kind)),
      series,
      // Amber when the total didn't grow in 7 days (only once there is a total from 7 days ago to compare with).
      flat: current !== null && Number.isFinite(weekAgo) && current <= weekAgo
    };
  }
  return out;
}

// The one backfill and the owner's "Count again": count the directory rows by kind, plus the club splits that need the
// whole row (verified on DanzStak, with a booking email, website only, pay-to-play). Rejected rows are not assets.
export function countDirectory(items) {
  const totals = Object.fromEntries(ASSET_KINDS.map(kind => [kind, 0]));
  const clubs = { verified: 0, withEmail: 0, websiteOnly: 0, payToPlay: 0 };
  for (const item of items || []) {
    if (!item?.venueKey?.S || item.venueKey.S.startsWith("meta-")) continue;
    if (item.status?.S === "rejected") continue;
    if (item.kind?.S === "lodging") continue; // not an asset (owner 2026-12-12)
    const kind = assetKind(item.kind?.S) || "club";
    totals[kind] += 1;
    if (kind !== "club") continue;
    if (Number(item.payToPlayTickets?.N || 0) > 0 || Number(item.payToPlayFee?.N || 0) > 0) { clubs.payToPlay += 1; continue; }
    if (item.tier?.S === "verified" || item.status?.S === "approved") clubs.verified += 1;
    if (item.email?.S) clubs.withEmail += 1;
    else if (item.website?.S) clubs.websiteOnly += 1;
  }
  return { totals, clubs };
}

// One public business listing for the owner's list and its CSV. Never a member's data: the directory holds places only.
export const ASSET_CSV_COLUMNS = ["kind", "name", "locality", "address", "website", "email", "phone", "sourceName", "firstSeenAt", "lastSeenAt", "tier", "venueKey"];
export function assetRow(item) {
  const s = name => String(item?.[name]?.S || "");
  return { kind: assetKind(s("kind")) || "club", name: s("name"), locality: s("locality"), address: s("address"), website: s("website"), email: s("email"), phone: s("phone"), sourceName: s("sourceName"), firstSeenAt: s("firstSeenAt"), lastSeenAt: s("lastSeenAt"), tier: s("tier") || "found", venueKey: s("venueKey") };
}
export function assetMatches(row, query) {
  const words = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${row.name} ${row.locality} ${row.address} ${row.website}`.toLowerCase();
  return words.every(word => hay.includes(word));
}
