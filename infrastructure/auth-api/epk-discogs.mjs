// Discogs research for the AI EPK (owner 2026-12-02: "look up the record companies and band members socials and find more
// stuff and make a detailed epk", "if we charge the AI ones need to be really good"). Discogs' web pages refuse automated
// reads; its API answers for artists, releases and labels, with a key (checked 23 Dec 2026: every call without one is 401). From the act's own Discogs artist page
// (a link the artist ticked or typed): its profile, real name, other names, members (and each member's other bands),
// the groups it belongs to, its own sites, and the labels it released on (each label's profile and a few of its other
// artists). Everything becomes one plain-text page for the fact reader, sourced to the act's Discogs page.
// Reads only api.discogs.com, through the public-address guard. Never stores what Discogs returns beyond the build.
import { lookup } from "node:dns/promises";
import { safePublicUrl } from "./link-preview.mjs";

export const DISCOGS_API = "https://api.discogs.com";
const clip = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
// Discogs marks links and names in profiles: [a=Name], [l=Label], [a123], [url=...]text[/url], [b]bold[/b].
export function plainProfile(value) {
  return clip(String(value || "")
    .replace(/\[url=[^\]]*\]([^[]*)\[\/url\]/gi, "$1")
    .replace(/\[(?:a|l|m|r)=([^\]]+)\]/gi, "$1")
    .replace(/\[(?:a|l|m|r)\d+\]/gi, "")
    .replace(/\[\/?(?:b|i|u)\]/gi, "")
    .replace(/https?:\/\/\S+/g, ""), 1800);
}
// "https://www.discogs.com/artist/123456-Eroticon" (or /fr/artist/…) → 123456.
export function discogsArtistId(value) {
  try {
    const url = new URL(String(value || ""));
    if (!/(^|\.)discogs\.com$/i.test(url.hostname)) return "";
    return (url.pathname.match(/^\/(?:[a-z]{2}\/)?artist\/(\d{1,10})(?:-|$)/i) || [])[1] || "";
  } catch { return ""; }
}
const nameOf = value => clip(String(value || "").replace(/\s*\(\d+\)$/, ""), 120); // "Eroticon (2)" → "Eroticon"

export function safeFetchDiscogs({ fetcher = fetch, resolver = lookup, timeoutMs = 6000, maxBytes = 900000, token = async () => "", log = () => {} } = {}) {
  return async function fetchJson(path) {
    const url = new URL(path, DISCOGS_API);
    if (url.origin !== DISCOGS_API) return null;
    const safe = await safePublicUrl(url.href, resolver).catch(() => null);
    if (!safe || safe.origin !== DISCOGS_API) return null;
    const key = String(await token().catch(() => "") || "").trim();
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetcher(url.href, { redirect: "error", signal: controller.signal, headers: { accept: "application/vnd.discogs.v2.plaintext+json", "user-agent": "DanzStakEPKBot/1.0 +https://danzstak.com", ...(key ? { authorization: `Discogs token=${key}` } : {}) } });
      if (!response.ok) log("discogs refused", { status: response.status, key: Boolean(key) });
      if (!response.ok || !/json/i.test(String(response.headers.get("content-type") || ""))) return null;
      const body = await response.text();
      return body.length > maxBytes ? null : JSON.parse(body);
    } catch { return null; } finally { clearTimeout(timer); }
  };
}

// The act's Discogs, read in at most 1 + 4 members + 1 releases + 3 labels = 9 calls (Discogs allows 25 a minute unsigned).
export async function researchDiscogs(fetchJson, { links = [], maxMembers = 4, maxLabels = 3 } = {}) {
  const id = links.map(discogsArtistId).find(Boolean);
  if (!id) return null;
  const artist = await fetchJson(`/artists/${id}`);
  if (!artist?.name) return null;
  const pageUrl = `https://www.discogs.com/artist/${id}`;
  const act = nameOf(artist.name);
  const lines = [`Discogs artist: ${act}.`];
  const profile = plainProfile(artist.profile);
  if (profile) lines.push(`Profile: ${profile}`);
  if (artist.realname) lines.push(`Real name as credited: ${clip(artist.realname, 120)}.`);
  const aliases = (artist.aliases || []).map(item => nameOf(item.name)).filter(Boolean).slice(0, 8);
  if (aliases.length) lines.push(`Also records as: ${aliases.join(", ")}.`);
  const variations = (artist.namevariations || []).map(nameOf).filter(Boolean).slice(0, 6);
  if (variations.length) lines.push(`Name variations: ${variations.join(", ")}.`);
  const groups = (artist.groups || []).map(item => nameOf(item.name)).filter(Boolean).slice(0, 8);
  if (groups.length) lines.push(`Member of: ${groups.join(", ")}.`);
  const sites = (artist.urls || []).filter(url => /^https:\/\//i.test(url)).slice(0, 12);
  // Members, each with the other bands Discogs lists for them.
  const members = (artist.members || []).filter(item => item?.name).slice(0, 8);
  if (members.length) {
    const details = await Promise.all(members.slice(0, maxMembers).map(member => member.id ? fetchJson(`/artists/${member.id}`).catch(() => null) : null));
    lines.push("Members:");
    members.forEach((member, index) => {
      const info = details[index], other = (info?.groups || []).map(item => nameOf(item.name)).filter(name => name && name.toLowerCase() !== act.toLowerCase()).slice(0, 6);
      lines.push(`- ${nameOf(member.name)}${member.active === false ? " (former member)" : ""}${info?.realname ? `, credited as ${clip(info.realname, 80)}` : ""}${other.length ? `; also in ${other.join(", ")}` : ""}.`);
    });
  }
  // Releases with years, labels and formats; then the labels themselves.
  const releases = await fetchJson(`/artists/${id}/releases?sort=year&sort_order=asc&per_page=100`);
  const own = (releases?.releases || []).filter(item => item?.title && (item.role === "Main" || !item.role)).slice(0, 60);
  if (own.length) {
    lines.push("Releases, oldest first:");
    for (const item of own.slice(0, 40)) lines.push(`- ${clip(item.title, 120)}${item.year ? ` (${item.year})` : ""}${item.label ? `, ${clip(item.label, 80)}` : ""}${item.format ? `, ${clip(item.format, 60)}` : ""}${item.type === "master" ? "" : ""}.`);
    const first = own.find(item => Number(item.year) > 1900);
    if (first) lines.push(`First release on Discogs: ${first.year}.`);
  }
  const labelCounts = new Map();
  for (const item of own) for (const label of String(item.label || "").split(",").map(value => nameOf(value)).filter(value => value && !/^not on label|^self-released/i.test(value))) labelCounts.set(label, (labelCounts.get(label) || 0) + 1);
  const labelIds = new Map();
  // The releases list names labels but not their ids; a release's own page gives them (only for the top labels).
  const top = [...labelCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, maxLabels).map(([name]) => name);
  for (const name of top) {
    const release = own.find(item => String(item.label || "").includes(name) && item.type !== "master" && item.id);
    if (!release) continue;
    const full = await fetchJson(`/releases/${release.id}`).catch(() => null);
    const label = (full?.labels || []).find(item => nameOf(item.name) === name && item.id);
    if (label) labelIds.set(name, label.id);
  }
  for (const [name, labelId] of labelIds) {
    const label = await fetchJson(`/labels/${labelId}`).catch(() => null);
    if (!label) continue;
    const roster = await fetchJson(`/labels/${labelId}/releases?per_page=50`).catch(() => null);
    const others = [...new Set((roster?.releases || []).map(item => nameOf(item.artist)).filter(value => value && value.toLowerCase() !== act.toLowerCase() && !/^various$/i.test(value)))].slice(0, 6);
    lines.push(`Label ${name} (${labelCounts.get(name)} releases with this act): ${plainProfile(label.profile).slice(0, 500) || "no profile on Discogs"}${others.length ? ` Other artists on the label: ${others.join(", ")}.` : ""}`);
  }
  return { url: pageUrl, title: `${act} on Discogs`, text: lines.join("\n").slice(0, 9000), sites, members: members.map(member => nameOf(member.name)), aliases, labels: top };
}
