// Fill the EPK from your own Facebook download (owner 2026-12-02: "i have downloaded my data from facebook i now want to
// scan the data and add things to the epk. users should be able to do this", "its in json format").
// The phone reads the download (a .zip in JSON format, or the .json files themselves); nothing of it is uploaded except a
// short text of the member's own posts and events that the AI reads to pick out shows, releases and the line-up.
// Plain functions, no DOM: used by assets/epk-facebook.js and tested in Node (test-epk-facebook.cjs).
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.danzstakEpkFacebookCore = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const DIGEST_MAX = 60000; // characters of posts and events sent to the AI
  const PHOTOS_MAX = 24;
  const MUSIC_HOSTS = /(^|\.)(bandcamp\.com|soundcloud\.com|mixcloud\.com|open\.spotify\.com|spotify\.com|music\.apple\.com|deezer\.com|tidal\.com|beatport\.com|discogs\.com|audiomack\.com|traxsource\.com|junodownload\.com)$/i;
  const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/i;
  const MUSIC_WORDS = /\b(show|gig|tour|live|tonight|festival|club|venue|stage|set|dj|album|ep|lp|single|release|vinyl|record|label|remix|track|mix|radio|interview|band|lineup|line-up|support|headlin\w*|sold out|tickets?|studio|mastered|pressing|concerto|serata|concert|soirée|gira|tournée)\b/i;

  // Facebook writes accented letters as one byte per character ("CittÃ "); turn them back into the real letters.
  function fix(value) {
    if (typeof value !== "string") return "";
    try { if (/[Â-ô]/.test(value) && [...value].every(c => c.charCodeAt(0) <= 255)) return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from([...value], c => c.charCodeAt(0))); } catch { /* already fine */ }
    return value;
  }
  const clip = (value, max) => fix(value).replace(/\s+/g, " ").trim().slice(0, max);
  const day = seconds => { const at = new Date(Number(seconds) * 1000); return Number.isFinite(at.getTime()) && Number(seconds) > 0 ? at.toISOString().slice(0, 10) : ""; };
  function https(value) {
    try { const url = new URL(String(value || "").trim()); if (url.protocol !== "https:") return ""; url.hash = ""; return url.href.slice(0, 600); } catch { return ""; }
  }
  // Facebook wraps outside links (l.facebook.com/l.php?u=…): keep the real one.
  function realLink(value) {
    const url = https(value); if (!url) return "";
    try { const parsed = new URL(url); if (/(^|\.)facebook\.com$/i.test(parsed.hostname) && parsed.pathname === "/l.php") return https(parsed.searchParams.get("u")); } catch { /* as it is */ }
    return url;
  }
  const kindOf = url => { try { const host = new URL(url).hostname.replace(/^www\./, ""); return MUSIC_HOSTS.test(host) ? "music" : VIDEO_HOSTS.test(host) ? "video" : ""; } catch { return ""; } };
  const linksIn = value => (fix(value).match(/https:\/\/[^\s"'<>)\]]+/g) || []).map(realLink).filter(Boolean);

  // Which files in the download matter: the profile, posts and events (named the same in every recent export).
  function wanted(name) {
    const file = String(name || "").split("/").pop().toLowerCase();
    if (!file.endsWith(".json")) return "";
    if (/^profile_information\.json$/.test(file)) return "profile";
    // your_posts__check_ins__photos_and_videos_1.json (2024 on), your_posts_1.json, posts_1.json, profile_posts_1.json
    if (/^your_posts.*\.json$/.test(file) || /^(profile_)?posts(_\d+)?\.json$/.test(file)) return "posts";
    if (/^(your_events|your_event_responses|event_invitations)(_\d+)?\.json$/.test(file)) return "events";
    return "";
  }
  const isPhoto = name => /\.(jpe?g|png|webp)$/i.test(String(name || ""));

  // files: [{ name, kind, data }] (data = parsed JSON). Returns what the review sheet shows and the AI reads.
  function scan(files, { today = new Date().toISOString().slice(0, 10) } = {}) {
    const profile = { name: "", bio: "", city: "", hometown: "", websites: [] }, posts = [], events = [], seenEvents = new Set();
    for (const { kind, data } of files) {
      if (kind === "profile") {
        const info = data?.profile_v2 || data?.profile || data || {};
        profile.name ||= clip(typeof info.name === "string" ? info.name : info.name?.full_name, 120);
        profile.bio ||= clip(typeof info.intro_bio === "string" ? info.intro_bio : info.intro_bio?.text || info.about_me || info.bio, 1000);
        profile.city ||= clip(info.current_city?.name, 120);
        profile.hometown ||= clip(info.hometown?.name, 120);
        for (const site of Array.isArray(info.websites) ? info.websites : []) { const url = realLink(site?.address || site); if (url) profile.websites.push(url); }
      } else if (kind === "posts") {
        const list = Array.isArray(data) ? data : Array.isArray(data?.status_updates_v2) ? data.status_updates_v2 : Array.isArray(data?.status_updates) ? data.status_updates : Array.isArray(data?.wall_posts_sent_to_you) ? [] : Array.isArray(data?.posts) ? data.posts : [];
        for (const post of list) {
          if (!post || typeof post !== "object") continue;
          const words = (Array.isArray(post.data) ? post.data.map(part => typeof part?.post === "string" ? part.post : "") : [post.post || ""]).map(value => clip(value, 3000)).filter(Boolean).join(" ");
          const date = day(post.timestamp);
          const links = [], photos = [];
          for (const attachment of Array.isArray(post.attachments) ? post.attachments : []) for (const part of Array.isArray(attachment?.data) ? attachment.data : []) {
            const outside = realLink(part?.external_context?.url || part?.external_context?.link); if (outside) links.push({ url: outside, title: clip(part.external_context.name || part.external_context.source, 160) });
            const uri = String(part?.media?.uri || ""); if (uri && !/^https?:/i.test(uri) && isPhoto(uri)) photos.push({ path: uri, title: clip(part.media.title || part.media.description, 160) });
          }
          for (const url of linksIn(words)) if (!links.some(link => link.url === url)) links.push({ url, title: "" });
          if (!words && !links.length && !photos.length) continue;
          posts.push({ date, text: words, links, photos });
        }
      } else if (kind === "events") {
        const groups = [data?.your_events_v2, data?.event_responses_v2?.events_joined, data?.events_invited_v2, data?.your_events, data?.event_responses?.events_joined].filter(Array.isArray);
        const hosted = Array.isArray(data?.your_events_v2) || Array.isArray(data?.your_events);
        for (const list of groups) for (const item of list) {
          const name = clip(item?.name, 160), date = day(item?.start_timestamp);
          if (!name || !date) continue;
          const key = `${date}|${name.toLowerCase()}`; if (seenEvents.has(key)) continue; seenEvents.add(key);
          events.push({ date, name, place: clip(item?.place?.name, 160), address: clip(item?.place?.address, 200), hosted: hosted && list === groups[0], upcoming: date >= today });
        }
      }
    }
    posts.sort((a, b) => b.date.localeCompare(a.date));
    events.sort((a, b) => b.date.localeCompare(a.date));

    // Links found by their own site: music to Listen, video to Video, each once.
    const music = [], video = [], seen = new Set();
    for (const url of profile.websites) seen.add(url);
    for (const post of posts) for (const link of post.links) {
      if (seen.has(link.url)) continue; seen.add(link.url);
      const kind = kindOf(link.url);
      if (kind === "music" && music.length < 40) music.push(link);
      if (kind === "video" && video.length < 20) video.push(link);
    }
    // Photos from the member's own posts, newest first, to offer as press photos (they choose; nothing is added unasked).
    const photos = [], seenPhotos = new Set();
    for (const post of posts) for (const photo of post.photos) if (!seenPhotos.has(photo.path) && photos.length < PHOTOS_MAX) { seenPhotos.add(photo.path); photos.push({ ...photo, date: post.date }); }

    // The text the AI reads: the profile, every event, then music posts first and the rest by date, to the limit.
    const lines = [];
    if (profile.name) lines.push(`Name: ${profile.name}`);
    if (profile.bio) lines.push(`About: ${profile.bio}`);
    if (profile.city || profile.hometown) lines.push(`Lives in: ${profile.city || "-"}; from: ${profile.hometown || "-"}`);
    if (profile.websites.length) lines.push(`Websites: ${profile.websites.join(" ")}`);
    if (events.length) { lines.push("", "EVENTS (hosted or going):"); for (const event of events.slice(0, 300)) lines.push(`${event.date} | ${event.name}${event.place ? ` | ${event.place}` : ""}${event.address ? `, ${event.address}` : ""}${event.hosted ? " | hosted" : ""}`); }
    const ranked = [...posts.filter(post => MUSIC_WORDS.test(post.text) || post.links.some(link => kindOf(link.url))), ...posts.filter(post => !(MUSIC_WORDS.test(post.text) || post.links.some(link => kindOf(link.url))))];
    lines.push("", "POSTS (newest first, music posts first):");
    let digest = lines.join("\n"), used = 0;
    for (const post of ranked) {
      const line = `\n${post.date} | ${post.text.slice(0, 600)}${post.links.length ? ` | links: ${post.links.slice(0, 3).map(link => link.url).join(" ")}` : ""}`;
      if (digest.length + line.length > DIGEST_MAX) break;
      digest += line; used++;
    }
    return { profile, posts: posts.length, postsRead: used, events, music, video, photos, digest };
  }
  return { scan, wanted, isPhoto, realLink, kindOf, fix, DIGEST_MAX, PHOTOS_MAX };
});
