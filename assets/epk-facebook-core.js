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
  const MUSIC_WORDS = /\b(show|gig|tour|live|tonight|festival|club|venue|stage|set|dj|album|ep|lp|single|release|vinyl|record|label|remix|track|mix|radio|interview|band|lineup|line-up|support|headlin\w*|sold out|tickets?|studio|mastered|pressing|concerto|serata|concert|soirée|gira|tournée|techno|tekno|rave|free ?party|teknival|sound ?system|soundsystem|rig|prototype|logo|flyers?|posters?|artwork|merch|cover art|press (?:photo|shot|kit)|photo ?shoot|locandina|affiche|cartel)\b/i;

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
  // Hosts that are never a page about the act: social sites (they refuse automated reads), shorteners, shops and maps.
  const NOT_PAGES = /(^|\.)(facebook\.com|fb\.me|fb\.com|instagram\.com|twitter\.com|x\.com|tiktok\.com|threads\.net|whatsapp\.com|messenger\.com|bit\.ly|t\.co|goo\.gl|tinyurl\.com|ow\.ly|google\.[a-z.]+|maps\.app\.goo\.gl|amazon\.[a-z.]+|ebay\.[a-z.]+|paypal\.com|gofundme\.com)$/i;
  const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
  const kindOf = url => { try { const host = new URL(url).hostname.replace(/^www\./, ""); return MUSIC_HOSTS.test(host) ? "music" : VIDEO_HOSTS.test(host) ? "video" : ""; } catch { return ""; } };
  // The act's own profile on a social site (owner 2026-12-03: "ai should know the social links from the fb download", "Ai
  // should find all the links"): a profile or page address, never a single post, story or share link. Returns
  // { url, site, handle } or null.
  const SOCIAL = [
    [/^instagram\.com$/i, "Instagram", /^\/([A-Za-z0-9._]{2,30})\/?$/, /^(p|reel|reels|stories|explore|accounts|direct|tv)$/i],
    [/^tiktok\.com$/i, "TikTok", /^\/@([A-Za-z0-9._]{2,30})\/?$/, null],
    [/^(x|twitter)\.com$/i, "X", /^\/([A-Za-z0-9_]{1,15})\/?$/, /^(home|intent|share|search|hashtag|i|status|settings|explore|login)$/i],
    [/^threads\.(net|com)$/i, "Threads", /^\/@([A-Za-z0-9._]{2,30})\/?$/, null],
    [/^(m\.)?facebook\.com$/i, "Facebook", /^\/([A-Za-z0-9.]{3,60})\/?$/, /^(groups|events|photo|photos|watch|story\.php|permalink\.php|sharer|share|hashtag|reel|videos|l\.php|login|marketplace|gaming|profile\.php)$/i],
    [/^youtube\.com$/i, "YouTube", /^\/(@[A-Za-z0-9._-]{2,40}|channel\/[A-Za-z0-9_-]{10,40}|c\/[A-Za-z0-9._-]{2,60}|user\/[A-Za-z0-9._-]{2,60})\/?$/, null],
    [/^linktr\.ee$/i, "Linktree", /^\/([A-Za-z0-9._]{2,40})\/?$/, null],
    [/^bandsintown\.com$/i, "Bandsintown", /^\/(?:[a-z]{2}\/)?a\/([0-9]+[A-Za-z0-9-]*)\/?$/, null]
  ];
  function socialProfile(value) {
    let url; try { url = new URL(realLink(value)); } catch { return null; }
    const host = url.hostname.replace(/^www\./, "");
    for (const [hostPattern, site, pathPattern, notHandle] of SOCIAL) {
      if (!hostPattern.test(host)) continue;
      const found = url.pathname.match(pathPattern); if (!found) return null;
      const handle = found[1].replace(/^@/, "");
      if (notHandle && notHandle.test(handle)) return null;
      return { url: `https://${host === "twitter.com" ? "x.com" : host.replace(/^m\./, "")}${url.pathname.replace(/\/$/, "")}`, site, handle };
    }
    return null;
  }
  const squashName = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/^(the|dj)\s+/, "").replace(/[^a-z0-9]/g, "");
  const linksIn = value => (fix(value).match(/https:\/\/[^\s"'<>)\]]+/g) || []).map(realLink).filter(Boolean);

  // A Facebook download is thousands of files whose names change between years (owner 2026-12-02, a 2.5 GB download:
  // "the ai should distinquish what is what in the data"). Every .json is opened except the private kinds never read
  // (messages, friends, comments, searches, logins, ads, location), and classify() tells what it holds by its contents.
  const PRIVATE = /(^|\/)(messages|inbox|archived_threads|message_requests|filtered_threads|e2ee_cutover|your_messages|friends(_and_followers)?|connections|comments(_and_reactions)?|likes_and_reactions|search(_history)?|security_and_login_information|logged_information|ads_information|apps_and_websites_off_of_facebook|location|preferences|your_interactions_on_facebook|activity_messages|other_activity|payments|voice_recording)(\/|_|\.)/i;
  // Facebook's download comes in JSON or, by default, HTML (owner 2026-12-03: "There are many in that Facebook says non
  // found"). Both are read; HTML only for the pages that hold posts, events or the profile.
  const HTML_PAGES = /(^|\/)(posts?|your_posts|groups?|pages?|events?|profile_information|your_facebook_activity|this_profile)/i;
  function wanted(name) {
    const path = String(name || "").replace(/\\/g, "/").toLowerCase();
    if (PRIVATE.test(path)) return "";
    if (path.endsWith(".json")) return "json";
    return /\.html?$/.test(path) && HTML_PAGES.test(path) ? "html" : "";
  }
  // An HTML page from the download, turned into the JSON shape the rest reads: a post is the text and links before each
  // date line ("Dec 02, 2026 5:57:00 pm"), its pictures the <img> files beside it. Never fetches anything.
  const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  const DATE_IN_HTML = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.? (\d{1,2}), (\d{4})(?:,? \d{1,2}:\d{2}(?::\d{2})? ?(?:[AaPp]\.?[Mm]\.?)?)?/g;
  const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", "#39": "'" };
  const decode = value => String(value || "").replace(/&(#x[0-9a-f]+|#\d+|[a-z0-9]+);/gi, (all, code) => code[0] === "#" ? (() => { const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : Number(code.slice(1)); return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : ""; })() : ENTITIES[code.toLowerCase()] ?? all);
  const htmlText = html => decode(String(html || "").replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, " ").replace(/<(br|\/div|\/p|\/li|\/tr|\/h\d|\/td)\b[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ")).split("\n").map(line => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
  function fromHtml(html) {
    const body = String(html || "").replace(/<(script|style|head)\b[\s\S]*?<\/\1>/gi, " ");
    const posts = []; let last = 0, match;
    DATE_IN_HTML.lastIndex = 0;
    const text = htmlText(body); if (!text) return posts;
    const take = (part, timestamp) => {
      const words = htmlText(part).split("\n").filter(line => !/^(your posts|posts|events|your events|photos|videos|profile information|generated by|download your information)$/i.test(line)).join(" ");
      const links = [...part.matchAll(/href="(https:\/\/[^"]+)"/gi)].map(found => realLink(decode(found[1]))).filter(url => url && !/(^|\.)facebook\.com$/i.test(hostOf(url)));
      const pictures = [...part.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)].map(found => decode(found[1])).filter(src => !/^(https?:|data:)/i.test(src) && isPhoto(src));
      if (!words && !links.length && !pictures.length) return;
      posts.push({ timestamp, data: [{ post: words.slice(0, 3000) }], attachments: [{ data: [...links.map(url => ({ external_context: { url } })), ...pictures.map(uri => ({ media: { uri } }))] }] });
    };
    while ((match = DATE_IN_HTML.exec(body))) {
      const month = MONTHS[match[1].slice(0, 3).toLowerCase()], at = Date.UTC(Number(match[3]), month, Number(match[2]), 12) / 1000;
      take(body.slice(last, match.index), at); last = match.index + match[0].length;
    }
    if (!posts.length) take(body, 0); // no dates found: the page is one block of text, still read by the AI
    return posts;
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
    // Facebook Marketplace: what the member was selling (owner 2026-12-23: "or the shops"). Things they bought are never read.
    if (marketList(data).length) return { kind: "market", source: "marketplace" };
    const list = postList(data);
    if (!list.length) return null;
    const source = /group/.test(path) || "group_posts_v2" in data ? "group" : /(^|\/)pages?\//.test(path) || /page/.test(path.split("/").pop()) ? "page" : "timeline";
    return { kind: "posts", source };
  }
  const marketList = data => ["items_selling_v2", "items_selling", "items_sold_v2", "items_sold"].flatMap(key => Array.isArray(data?.[key]) ? data[key] : []).filter(item => item && typeof item === "object" && typeof (item.title || item.name) === "string");
  // The array of posts inside a file, whatever the key: items with a time and words, links or pictures.
  function postList(data) {
    const looksLikePosts = list => Array.isArray(list) && list.length > 0 && list.slice(0, 5).some(item => item && typeof item === "object" && (item.timestamp || item.creation_timestamp) && (Array.isArray(item.data) || Array.isArray(item.attachments) || typeof item.post === "string" || typeof item.title === "string"));
    if (looksLikePosts(data)) return data;
    for (const value of Object.values(data)) if (looksLikePosts(value)) return value;
    return [];
  }
  const PORTRAIT_ALBUM = /^(profile pictures|profile photos|immagini del profilo|foto del profilo|photos de profil|fotos del perfil)$/i;
  const COVER_ALBUM = /^(cover photos|foto di copertina|immagini di copertina|photos de couverture|fotos de portada)$/i;
  const isPhoto = name => /\.(jpe?g|png|webp)$/i.test(String(name || ""));
  // Owner 2026-12-03: "videos … playing … need to extract some of those". Only MP4 and WebM (what the EPK can play).
  const isVideo = name => /\.(mp4|webm)$/i.test(String(name || ""));

  // files: [{ name, kind, data }] (data = parsed JSON). Returns what the review sheet shows and the AI reads.
  function scan(files, { today = new Date().toISOString().slice(0, 10), actName = "" } = {}) {
    const market = [], profile = { name: "", bio: "", city: "", hometown: "", websites: [] }, posts = [], events = [], seenEvents = new Set(), seenPosts = new Set();
    for (const file of files) {
      const { data } = file, { kind, source } = file.kind ? { kind: file.kind, source: file.source || file.kind } : classify(file.name, data) || {};
      if (kind === "profile") {
        const info = data?.profile_v2 || data?.profile || data || {};
        profile.name ||= clip(typeof info.name === "string" ? info.name : info.name?.full_name, 120);
        profile.bio ||= clip(typeof info.intro_bio === "string" ? info.intro_bio : info.intro_bio?.text || info.about_me || info.bio, 1000);
        profile.city ||= clip(info.current_city?.name, 120);
        profile.hometown ||= clip(info.hometown?.name, 120);
        for (const site of Array.isArray(info.websites) ? info.websites : []) { const url = realLink(site?.address || site); if (url) profile.websites.push(url); }
      } else if (kind === "market") {
        for (const item of marketList(data)) {
          const title = clip(item.title || item.name, 120), price = (String(item.price?.amount ?? item.price ?? "").replace(/,(?=\d{3}\b)/g, "").match(/\d+(?:[.,]\d{1,2})?/) || [""])[0].replace(",", ".");
          if (title && !market.some(had => had.title === title && had.price === price) && market.length < 100) market.push({ title, price, description: clip(item.description, 2000), date: day(item.created_timestamp || item.updated_timestamp), photos: (Array.isArray(item.photos) ? item.photos : Array.isArray(item.images) ? item.images : []).map(photo => String(photo?.uri || photo || "")).filter(uri => uri && !/^https?:/i.test(uri) && isPhoto(uri)).slice(0, 4) });
        }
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
          posts.push({ date, text: words, links, photos, videos: videos.map(video => ({ ...video, title: video.title || clip(words, 200) })), source, where, others: /\b(shared (?!a (?:photo|video|link|memory)\b).*?(?:'s|’s) |wrote on .*? timeline|ha condiviso (?:il|un) post di|a partagé (?:la publication|une publication) de|compartió (?:la|una) publicación de)/i.test(clip(post.title, 200)) });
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
        // The member's own profile pictures and cover photos (owner 2026-12-06: "the best picture is not me"): flagged, so
        // they are offered first. Facebook names these albums in the member's language.
        const albumName = clip(data.name, 120) || source, role = PORTRAIT_ALBUM.test(albumName) ? "profile" : COVER_ALBUM.test(albumName) ? "cover" : "";
        for (const photo of data.photos) { const uri = String(photo?.uri || ""); if (uri && !/^https?:/i.test(uri) && isPhoto(uri)) photos.push({ path: uri, title: clip(photo.title || photo.description, 160) || source, ...(role ? { role, date: day(photo.creation_timestamp) } : {}) }); }
        const words = [clip(data.description, 600), ...data.photos.map(photo => clip(photo?.description, 200)).filter(Boolean).slice(0, 10)].filter(Boolean).join(" ");
        const date = day(data.last_modified_timestamp || data.photos[0]?.creation_timestamp);
        if (photos.length || words) posts.push({ date, text: `Album "${source}" (${data.photos.length} photos)${words ? `: ${words}` : ""}`, links: linksIn(words).map(url => ({ url, title: "" })), photos, videos: [], source: "album", where: "", album: role });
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

    // Links found by their own site: music to Listen, video to Video, each once. Every other outside link (an article, a
    // venue's page, a label's site) goes to the AI EPK, which opens it and decides whether it is about the act (owner 2026-12-03).
    const music = [], video = [], other = [], social = [], seen = new Set();
    // The profile's own Websites first: they are the act's own, so each goes where it belongs (music, video, social, or the
    // official website).
    let website = "";
    const socialSeen = new Map(), addSocial = (found, own, date = "") => { if (!found) return; const key = found.url.toLowerCase(); const had = socialSeen.get(key); if (had) { had.count++; had.own ||= own; return; } socialSeen.set(key, { url: found.url, title: found.site, handle: found.handle, own, count: 1, date }); };
    for (const url of profile.websites) {
      seen.add(url);
      const kind = kindOf(url), found = socialProfile(url);
      if (found) addSocial(found, true);
      else if (kind === "music") music.push({ url, title: "", date: "", own: true });
      else if (kind === "video") video.push({ url, title: "", date: "", own: true });
      else if (!website && !NOT_PAGES.test(hostOf(url))) website = url;
    }
    for (const post of posts) for (const link of post.links) {
      if (seen.has(link.url)) { const again = socialProfile(link.url); if (again) addSocial(again, false); continue; }
      seen.add(link.url);
      const found = socialProfile(link.url); if (found) { addSocial(found, false, post.date); continue; }
      const kind = kindOf(link.url);
      if (kind === "music" && music.length < 40) music.push({ ...link, date: post.date });
      if (kind === "video" && video.length < 20) video.push({ ...link, date: post.date });
      if (!kind && other.length < 40 && !NOT_PAGES.test(hostOf(link.url)) && (MUSIC_WORDS.test(post.text) || MUSIC_WORDS.test(link.title || ""))) other.push({ ...link, date: post.date });
    }
    // Social profiles: the profile's own, any whose handle is the act's name, and any the act posted twice or more (a friend's
    // Instagram in one post is not the act's). Own first, then by how often they were posted.
    // The act's name from the builder counts as well as the account's (a person's account, an act's Instagram).
    const nameKeys = [squashName(actName), squashName(profile.name)].filter(key => key.length >= 3);
    for (const entry of [...socialSeen.values()].sort((a, b) => Number(b.own) - Number(a.own) || b.count - a.count)) {
      const handle = squashName(entry.handle), named = nameKeys.some(key => handle.includes(key) || key.includes(handle) && handle.length >= 4);
      if ((entry.own || named || entry.count >= 2) && social.length < 12) social.push({ url: entry.url, title: entry.title, date: entry.date, own: entry.own });
    }
    // The text the AI reads: the profile, every event, then music posts first and the rest by date, to the limit.
    // The act's name from the builder (owner 2026-12-04: a Page account read fine, a person's own account gave nothing):
    // a person's own account is named after the person and is mostly their life, so the posts that name the act
    // are read first and the AI is told which act it is reading for.
    const act = clip(actName, 120), actKey = squashName(act);
    // The act is the account itself (a Page, or a person who performs under their own name): every post is the act's.
    const ownAccount = actKey.length >= 3 && squashName(profile.name) === actKey;
    const namesAct = post => ownAccount || actKey.length >= 3 && squashName([post.text, post.where, ...(post.videos || []).map(video => video.title), ...post.links.map(link => `${link.url} ${link.title}`)].join(" ")).includes(actKey);
    const lines = [];
    if (act) lines.push(`Act: ${act}`);
    if (profile.name) lines.push(`Account name: ${profile.name}`);
    if (act && profile.name && squashName(profile.name) !== actKey) lines.push(`The account's name is not the act's: this can be the personal account of a person behind ${act}.`);
    if (profile.bio) lines.push(`About: ${profile.bio}`);
    if (profile.city || profile.hometown) lines.push(`Lives in: ${profile.city || "-"}; from: ${profile.hometown || "-"}`);
    if (profile.websites.length) lines.push(`Websites: ${profile.websites.join(" ")}`);
    // Events: the ones the account hosted, and others only when their name names the act (owner 2026-12-06, his EPK listing
    // other bands' shows he was invited to or going to: "not my gigs"). Going to a show is not playing it.
    const ownEvents = events.filter(event => event.hosted || (actKey.length >= 3 && squashName(event.name).includes(actKey)));
    if (ownEvents.length) { lines.push("", `EVENTS the account hosted, or whose name names ${act || "the act"} (shows the act plays):`); for (const event of ownEvents.slice(0, 300)) lines.push(`${event.date} | ${event.name}${event.place ? ` | ${event.place}` : ""}${event.address ? `, ${event.address}` : ""}${event.hosted ? " | hosted" : ""}`); }
    const musical = post => MUSIC_WORDS.test(post.text) || post.links.some(link => kindOf(link.url)) || (post.videos || []).length > 0;
    const rank = post => namesAct(post) ? 0 : musical(post) ? 1 : 2;
    const ranked = [0, 1, 2].flatMap(tier => posts.filter(post => rank(post) === tier));
    const actPosts = posts.filter(namesAct).length;
    // Photos and video files from the member's own posts, offered as press photos and live videos (they choose; nothing is
    // added unasked). Posts that name the act first, then music posts; when either holds media, the rest of a person's life
    // is left out (owner 2026-12-04: "only the other project's files": a personal account's newest posts were another project's promos).
    // A video alone doesn't make a post about music here (a promo video is a video too): its words or a music link must,
    // or it has no words at all (a bare clip posted by itself). Newest first within the posts kept.
    const hasMedia = post => post.photos.length || post.videos?.length;
    const wordless = post => !post.text.trim() && !(post.videos || []).some(video => video.title) && !post.photos.some(photo => photo.title);
    // An album's line starts with the word "Album": only its name and captions say whether it is about music.
    const aboutMusic = post => MUSIC_WORDS.test([post.source === "album" ? post.text.replace(/^Album /, "") : post.text, ...(post.videos || []).map(video => video.title), ...post.photos.map(photo => photo.title)].join(" ")) || post.links.some(link => kindOf(link.url)) || wordless(post);
    // Owner 2026-12-06: "It's not offer many videos to choose from": posts that name the act, then music posts, both kept
    // (the act's name alone left a person's account with a handful); the rest of their life only when neither has media.
    const ownAlbum = post => post.source === "album" && post.album;
    const actMedia = posts.filter(post => !ownAlbum(post) && namesAct(post)), musicMedia = posts.filter(post => !ownAlbum(post) && !namesAct(post) && aboutMusic(post));
    const mediaPosts = [...actMedia, ...musicMedia].some(hasMedia) ? [...actMedia, ...musicMedia] : posts.filter(post => !ownAlbum(post));
    const photos = [], seenPhotos = new Set();
    // Profile pictures first (newest first, 8 at most: the person behind the act, who a press photo is usually of), then
    // cover photos (3), then the posts' photos.
    const portraits = posts.filter(ownAlbum).flatMap(post => post.photos).sort((a, b) => (a.role === b.role ? 0 : a.role === "profile" ? -1 : 1) || String(b.date || "").localeCompare(String(a.date || "")));
    const roleCount = { profile: 0, cover: 0 };
    for (const photo of portraits) if (!seenPhotos.has(photo.path) && roleCount[photo.role] < (photo.role === "profile" ? 8 : 3)) { roleCount[photo.role]++; seenPhotos.add(photo.path); photos.push(photo); }
    for (const post of mediaPosts) for (const photo of post.photos) if (!seenPhotos.has(photo.path) && photos.length < PHOTOS_MAX) { seenPhotos.add(photo.path); photos.push({ ...photo, date: post.date }); }
    // The AI picks the gigs among the videos by caption and date; the files stay here.
    const videos = [], seenVideos = new Set();
    for (const post of mediaPosts) for (const video of post.videos || []) if (!seenVideos.has(video.path) && videos.length < VIDEOS_MAX) { seenVideos.add(video.path); videos.push({ ...video, title: video.title || "", date: post.date }); }
    lines.push("", `POSTS (newest first; ${act ? `posts that name ${act} first, then ` : ""}music posts, then the rest). Each line says where it was posted: timeline = the account's own timeline, page = a Facebook Page the account runs, group = a post the account made in a group (named after 'in'), album = a photo album.`);
    let digest = lines.join("\n"), used = 0;
    for (const post of ranked) {
      const line = `\n${post.date} | ${post.source}${post.where ? ` in ${post.where}` : ""} | ${post.text.slice(0, 600)}${post.videos?.length ? ` | video: ${post.videos[0].title || "untitled"}` : ""}${post.links.length ? ` | links: ${post.links.slice(0, 3).map(link => link.url).join(" ")}` : ""}`;
      if (digest.length + line.length > DIGEST_MAX) break;
      digest += line; used++;
    }
    return { profile, posts: posts.length, postsRead: used, actPosts, events, music, video, other, social, website, photos, videos, digest, market, timeline: posts.filter(post => post.source === "timeline" || post.source === "page").map(({ date, text, others }) => ({ date, text, others: others === true })) };
  }
  return { scan, wanted, classify, postList, isPhoto, isVideo, realLink, kindOf, socialProfile, fix, fromHtml, DIGEST_MAX, PHOTOS_MAX, VIDEOS_MAX };
});
