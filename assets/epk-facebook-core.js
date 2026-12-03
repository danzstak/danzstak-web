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
  const PHOTOS_MAX = 36;
  const VIDEOS_MAX = 40; // video files from the act's own posts offered to the AI (by caption and date) for the EPK's live videos
  const MUSIC_HOSTS = /(^|\.)(bandcamp\.com|soundcloud\.com|mixcloud\.com|open\.spotify\.com|spotify\.com|music\.apple\.com|deezer\.com|tidal\.com|beatport\.com|discogs\.com|audiomack\.com|traxsource\.com|junodownload\.com)$/i;
  const VIDEO_HOSTS = /(^|\.)(youtube\.com|youtu\.be|vimeo\.com)$/i;
  const MUSIC_WORDS = /\b(show|gig|tour|live|tonight|festival|club|venue|stage|set|dj|album|ep|lp|single|release|vinyl|record|label|remix|track|mix|radio|interview|band|lineup|line-up|support|headlin\w*|sold out|tickets?|studio|mastered|pressing|concerto|serata|concert|soirée|gira|tournée|techno|tekno|rave|free ?party|teknival|sound ?system|soundsystem|rig|prototype)\b/i;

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

  // A Facebook download is thousands of files whose names change between years (owner 2026-12-02, a 2.5 GB download:
  // "the ai should distinquish what is what in the data"). Every .json is opened except the private kinds never read
  // (messages, friends, comments, searches, logins, ads, location), and classify() tells what it holds by its contents.
  const PRIVATE = /(^|\/)(messages|inbox|archived_threads|message_requests|filtered_threads|e2ee_cutover|your_messages|friends(_and_followers)?|connections|comments(_and_reactions)?|likes_and_reactions|search(_history)?|security_and_login_information|logged_information|ads_information|apps_and_websites_off_of_facebook|location|preferences|your_interactions_on_facebook|activity_messages|other_activity|payments|voice_recording)(\/|_|\.)/i;
  function wanted(name) {
    const path = String(name || "").replace(/\\/g, "/").toLowerCase();
    return path.endsWith(".json") && !PRIVATE.test(path) ? "json" : "";
  }
  // What a file holds: { kind: "profile" | "events" | "posts" | "album", source } or null when it isn't press-kit material.
  function classify(name, data) {
    const path = String(name || "").toLowerCase();
    if (!data || typeof data !== "object") return null;
    if (data.profile_v2 || (data.profile && typeof data.profile === "object" && (data.profile.name || data.profile.intro_bio))) return { kind: "profile", source: "profile" };
    if (["your_events_v2", "event_responses_v2", "events_invited_v2", "your_events", "event_responses"].some(key => key in data)) return { kind: "events", source: "events" };
    // "Your videos" (videos_v2): the act's own uploaded videos, each with its caption.
    if (Array.isArray(data.videos_v2) && data.videos_v2.some(video => video?.uri)) return { kind: "videos", source: "videos" };
    if (Array.isArray(data.photos) && (data.name || data.description) && data.photos.some(photo => photo?.uri)) return { kind: "album", source: clip(data.name, 120) || "album" };
    const list = postList(data);
    if (!list.length) return null;
    const source = /group/.test(path) || "group_posts_v2" in data ? "group" : /(^|\/)pages?\//.test(path) || /page/.test(path.split("/").pop()) ? "page" : "timeline";
    return { kind: "posts", source };
  }
  // The array of posts inside a file, whatever the key: items with a time and words, links or pictures.
  function postList(data) {
    const looksLikePosts = list => Array.isArray(list) && list.length > 0 && list.slice(0, 5).some(item => item && typeof item === "object" && (item.timestamp || item.creation_timestamp) && (Array.isArray(item.data) || Array.isArray(item.attachments) || typeof item.post === "string" || typeof item.title === "string"));
    if (looksLikePosts(data)) return data;
    for (const value of Object.values(data)) if (looksLikePosts(value)) return value;
    return [];
  }
  const isPhoto = name => /\.(jpe?g|png|webp)$/i.test(String(name || ""));
  // Owner 2026-12-03: "videos … playing … need to extract some of those". Only MP4 and WebM (what the EPK can play).
  const isVideo = name => /\.(mp4|webm)$/i.test(String(name || ""));

  // files: [{ name, kind, data }] (data = parsed JSON). Returns what the review sheet shows and the AI reads.
  function scan(files, { today = new Date().toISOString().slice(0, 10) } = {}) {
    const profile = { name: "", bio: "", city: "", hometown: "", websites: [] }, posts = [], events = [], seenEvents = new Set(), seenPosts = new Set();
    for (const file of files) {
      const { data } = file, { kind, source } = file.kind ? { kind: file.kind, source: file.source || file.kind } : classify(file.name, data) || {};
      if (kind === "profile") {
        const info = data?.profile_v2 || data?.profile || data || {};
        profile.name ||= clip(typeof info.name === "string" ? info.name : info.name?.full_name, 120);
        profile.bio ||= clip(typeof info.intro_bio === "string" ? info.intro_bio : info.intro_bio?.text || info.about_me || info.bio, 1000);
        profile.city ||= clip(info.current_city?.name, 120);
        profile.hometown ||= clip(info.hometown?.name, 120);
        for (const site of Array.isArray(info.websites) ? info.websites : []) { const url = realLink(site?.address || site); if (url) profile.websites.push(url); }
      } else if (kind === "posts") {
        for (const post of postList(data)) {
          if (!post || typeof post !== "object") continue;
          const words = (Array.isArray(post.data) ? post.data.map(part => typeof part?.post === "string" ? part.post : "") : [post.post || ""]).map(value => clip(value, 3000)).filter(Boolean).join(" ");
          const date = day(post.timestamp || post.creation_timestamp);
          // "Night Shift posted in Bay Area Punk": where a post went says what it is (a gig flyer in a scene group).
          const where = source === "group" ? clip((String(post.title || "").match(/\b(?:posted|shared|wrote|added)\b.*?\bin\s+(.+)$/i) || [])[1] || "", 120) : "";
          const links = [], photos = [], videos = [];
          for (const attachment of Array.isArray(post.attachments) ? post.attachments : []) for (const part of Array.isArray(attachment?.data) ? attachment.data : []) {
            const outside = realLink(part?.external_context?.url || part?.external_context?.link); if (outside) links.push({ url: outside, title: clip(part.external_context.name || part.external_context.source, 160) });
            const uri = String(part?.media?.uri || ""); if (uri && !/^https?:/i.test(uri) && isPhoto(uri)) photos.push({ path: uri, title: clip(part.media.title || part.media.description, 160) });
            if (uri && !/^https?:/i.test(uri) && isVideo(uri)) videos.push({ path: uri, title: clip(part.media.description || part.media.title, 200) });
          }
          for (const url of linksIn(words)) if (!links.some(link => link.url === url)) links.push({ url, title: "" });
          if (!words && !links.length && !photos.length && !videos.length) continue;
          const key = `${date}|${words.slice(0, 120)}`; if (seenPosts.has(key)) continue; seenPosts.add(key); // the same post in two files counts once
          posts.push({ date, text: words, links, photos, videos: videos.map(video => ({ ...video, title: video.title || clip(words, 200) })), source, where });
        }
      } else if (kind === "videos") {
        for (const video of data.videos_v2) {
          const uri = String(video?.uri || ""); if (!uri || /^https?:/i.test(uri) || !isVideo(uri)) continue;
          const words = clip(video.description || video.title, 600), date = day(video.creation_timestamp);
          const key = `${date}|${words.slice(0, 120)}`; if (seenPosts.has(key)) { const same = posts.find(post => `${post.date}|${post.text.slice(0, 120)}` === key); if (same && !same.videos.some(item => item.path === uri)) same.videos.push({ path: uri, title: clip(words, 200) }); continue; }
          seenPosts.add(key);
          posts.push({ date, text: words, links: linksIn(words).map(url => ({ url, title: "" })), photos: [], videos: [{ path: uri, title: clip(words, 200) }], source: "videos", where: "" });
        }
      } else if (kind === "album") {
        // A photo album: its own name and each photo's caption say what the pictures are (a tour, a show, a session).
        const photos = [];
        for (const photo of data.photos) { const uri = String(photo?.uri || ""); if (uri && !/^https?:/i.test(uri) && isPhoto(uri)) photos.push({ path: uri, title: clip(photo.title || photo.description, 160) || source }); }
        const words = [clip(data.description, 600), ...data.photos.map(photo => clip(photo?.description, 200)).filter(Boolean).slice(0, 10)].filter(Boolean).join(" ");
        const date = day(data.last_modified_timestamp || data.photos[0]?.creation_timestamp);
        if (photos.length || words) posts.push({ date, text: `Album "${source}" (${data.photos.length} photos)${words ? `: ${words}` : ""}`, links: linksIn(words).map(url => ({ url, title: "" })), photos, videos: [], source: "album", where: "" });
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
      if (kind === "music" && music.length < 40) music.push({ ...link, date: post.date });
      if (kind === "video" && video.length < 20) video.push({ ...link, date: post.date });
    }
    // Photos from the member's own posts, newest first, to offer as press photos (they choose; nothing is added unasked).
    const photos = [], seenPhotos = new Set();
    for (const post of posts) for (const photo of post.photos) if (!seenPhotos.has(photo.path) && photos.length < PHOTOS_MAX) { seenPhotos.add(photo.path); photos.push({ ...photo, date: post.date }); }
    // Video files from the act's own posts, newest first: the AI picks the gigs by caption and date; the files stay here.
    const videos = [], seenVideos = new Set();
    for (const post of posts) for (const video of post.videos || []) if (!seenVideos.has(video.path) && videos.length < VIDEOS_MAX) { seenVideos.add(video.path); videos.push({ ...video, title: video.title || "", date: post.date }); }

    // The text the AI reads: the profile, every event, then music posts first and the rest by date, to the limit.
    const lines = [];
    if (profile.name) lines.push(`Name: ${profile.name}`);
    if (profile.bio) lines.push(`About: ${profile.bio}`);
    if (profile.city || profile.hometown) lines.push(`Lives in: ${profile.city || "-"}; from: ${profile.hometown || "-"}`);
    if (profile.websites.length) lines.push(`Websites: ${profile.websites.join(" ")}`);
    if (events.length) { lines.push("", "EVENTS (hosted or going):"); for (const event of events.slice(0, 300)) lines.push(`${event.date} | ${event.name}${event.place ? ` | ${event.place}` : ""}${event.address ? `, ${event.address}` : ""}${event.hosted ? " | hosted" : ""}`); }
    const ranked = [...posts.filter(post => MUSIC_WORDS.test(post.text) || post.links.some(link => kindOf(link.url))), ...posts.filter(post => !(MUSIC_WORDS.test(post.text) || post.links.some(link => kindOf(link.url))))];
    lines.push("", "POSTS (newest first, music posts first). Each line says where it was posted: timeline = the account's own timeline, page = a Facebook Page the account runs, group = a post the account made in a group (named after 'in'), album = a photo album.");
    let digest = lines.join("\n"), used = 0;
    for (const post of ranked) {
      const line = `\n${post.date} | ${post.source}${post.where ? ` in ${post.where}` : ""} | ${post.text.slice(0, 600)}${post.videos?.length ? ` | video: ${post.videos[0].title || "untitled"}` : ""}${post.links.length ? ` | links: ${post.links.slice(0, 3).map(link => link.url).join(" ")}` : ""}`;
      if (digest.length + line.length > DIGEST_MAX) break;
      digest += line; used++;
    }
    return { profile, posts: posts.length, postsRead: used, events, music, video, photos, videos, digest };
  }
  return { scan, wanted, classify, postList, isPhoto, isVideo, realLink, kindOf, fix, DIGEST_MAX, PHOTOS_MAX, VIDEOS_MAX };
});
