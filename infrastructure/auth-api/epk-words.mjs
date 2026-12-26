// A DanzStak press kit as words (owner 2026-12-23). The EPK page draws itself in the browser, so whoever opened its link the
// way it opens other sites got an empty page: Sigmund couldn't roast or review a kit made on DanzStak. These are the words
// a visitor sees on the published kit; an email or phone is only said to be there, never given.
const HOSTS = new Set(["danzstak.com", "www.danzstak.com"]), ID = /^[a-z0-9-]{3,64}$/i;

// The public id in a DanzStak EPK link, or "". A private review link (its token sits after #) is never read.
export function danzstakEpkId(raw) {
  let url; try { url = new URL(String(raw || "")); } catch { return ""; }
  if (!HOSTS.has(url.hostname) || /token=/i.test(url.hash)) return "";
  const id = /^\/e\/([^/]+)\/?$/.exec(url.pathname)?.[1] || (/^\/epk(?:\.html)?\/?$/.test(url.pathname) ? url.searchParams.get("id") : "") || "";
  return ID.test(id) ? id : "";
}

const words = value => String(value ?? "").replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "(an email)").replace(/\s+/g, " ").trim();
const site = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
const line = item => typeof item === "string" ? words(item) : item && typeof item === "object"
  ? [item.quote, item.title || item.label || item.name || item.value, item.role || item.source || item.outlet, item.date, item.venue, item.city, site(item.url)].map(words).filter(Boolean).join(", ") : "";

// kit: the published kit as a visitor gets it (epkForViewer, public), so what the act hid is already gone.
export function epkWords(kit) {
  if (!kit?.artistName) return "";
  const out = [`Press kit on DanzStak: ${words(kit.artistName)}`];
  const say = (label, value) => { const said = (Array.isArray(value) ? value.map(line).filter(Boolean).slice(0, 30).join("; ") : words(value)); if (said) out.push(`${label}: ${said}`); };
  say("Home town", kit.hometown); say("Genres", kit.genres); say("One-line pitch", kit.shortPitch); say("Short bio", kit.shortBio); say("Full bio", kit.bio);
  say("Line-up", kit.lineup); say("Numbers", kit.stats); say("For fans of", kit.fansOf); say("Releases", kit.releases); say("Highlights", kit.achievements);
  say("Shows played", kit.notableShows); say("Upcoming shows", kit.upcomingShows); say("Press quotes", kit.pressQuotes); say("Articles about the act", (kit.pressMentions || []).map(item => `${item?.headline || ""} (${[item?.outlet, item?.date].filter(Boolean).join(", ")})`)); say("What you're booking", kit.liveFacts); say("Formats", kit.formats);
  say("Available for", kit.availableFor); say("Open dates", kit.openDates); say("Reply time", kit.replyTime);
  say("Music links", kit.musicLinks); say("Videos", kit.videoLinks); say("Socials", kit.socialLinks); say("Stage needs", kit.stageRequirements); say("Tech rider", kit.techRequirements); say("Hospitality", kit.hospitalityRequirements);
  const roles = (kit.media || []).map(item => words(item?.role).replace(/-/g, " ")).filter(Boolean), counts = new Map(); for (const role of roles) counts.set(role, (counts.get(role) || 0) + 1);
  if (counts.size) out.push(`Files shown: ${[...counts].map(([role, n]) => `${n} ${role}`).join(", ")}`);
  out.push(`Booking contact shown: ${[kit.bookingName && "a name", kit.bookingEmail && "an email", kit.bookingPhone && "a phone"].filter(Boolean).join(", ") || "none"}`);
  const missing = [["a full bio", kit.bio], ["press quotes or articles", kit.pressQuotes?.length || kit.pressMentions?.length], ["shows played", kit.notableShows?.length], ["upcoming shows", kit.upcomingShows?.length], ["video", kit.videoLinks?.length || roles.includes("live video")], ["music", kit.musicLinks?.length], ["photos", roles.length || kit.heroImage]].filter(([, there]) => !there).map(([name]) => name);
  if (missing.length) out.push(`Not on this kit: ${missing.join(", ")}`);
  return out.join("\n");
}

// readKit(id) gives the published kit or null; every other address goes to the ordinary page reader.
export function withDanzstakEpks(readPage, readKit) {
  return async url => {
    const id = danzstakEpkId(url);
    if (!id) return readPage(url);
    const text = epkWords(await readKit(id));
    return text ? { ok: true, url, title: "Press kit", text } : { ok: false, reason: "not_public" };
  };
}
