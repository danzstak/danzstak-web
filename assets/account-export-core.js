(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.danzstakAccountExportCore = api;
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";

  function ownedActivity(posts, engagementByPost) {
    const comments = [], reactions = [];
    for (const post of Array.isArray(posts) ? posts : []) {
      const engagement = engagementByPost?.[post.postId] || {};
      if (engagement.myReaction) reactions.push({ postId: post.postId, reaction: engagement.myReaction });
      for (const comment of Array.isArray(engagement.comments) ? engagement.comments : []) {
        if (comment.isOwner === true) comments.push({ postId: post.postId, ...comment });
        if (comment.myReaction) reactions.push({ postId: post.postId, commentId: comment.commentId, reaction: comment.myReaction });
      }
    }
    return { comments, reactions };
  }

  async function collectAccountEngagement(posts, requestEngagement, options = {}) {
    const items = Array.isArray(posts) ? posts : [];
    const request = typeof requestEngagement === "function" ? requestEngagement : async () => ({});
    const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
    const concurrency = Math.max(1, Math.min(8, Number(options.concurrency) || 3));
    const engagementByPost = {};
    const incompleteSources = [];
    let next = 0, completed = 0;

    async function worker() {
      while (next < items.length) {
        const post = items[next++];
        const postId = String(post?.postId || "").trim();
        if (postId) {
          try { engagementByPost[postId] = await request(postId); }
          catch { incompleteSources.push(`engagement:${postId}`); }
        }
        completed += 1;
        onProgress(completed, items.length);
      }
    }

    await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
    return { engagementByPost, incompleteSources };
  }

  function buildAccountArchive(sources, engagementByPost, messagesByContact, generatedAt = new Date().toISOString()) {
    const posts = Array.isArray(sources.posts?.posts) ? sources.posts.posts : [];
    const activity = ownedActivity(posts, engagementByPost);
    const stories = Array.isArray(sources.stories?.stories) ? sources.stories.stories.filter(item => item.isOwner === true) : [];
    const reels = Array.isArray(sources.stories?.reels) ? sources.stories.reels.filter(item => item.isOwner === true) : [];
    return {
      format: "DanzStak account export",
      formatVersion: 2,
      generatedAt,
      notice: "Your own photos and videos are in the media folder next to this file; each media link here points to its file there.",
      notIncluded: NOT_INCLUDED,
      account: sources.account || {},
      profile: sources.profile?.profile || {},
      settings: sources.settings || {},
      posts: posts.filter(post => post.isOwner === true),
      comments: activity.comments,
      reactions: activity.reactions,
      friends: sources.friends?.friends || [],
      groupMemberships: sources.groups?.groupIds || [],
      stories,
      reels,
      conversations: sources.conversations?.conversations || [],
      messagesByContact: messagesByContact || {},
      notifications: {
        social: sources.notifications?.notifications || [],
        engagement: sources.engagementNotifications?.notifications || []
      },
      tours: sources.tours?.tours || [],
      bookingWorkspace: sources.bookingWorkspace || { venues: [], artist: {} },
      // Your track lists for royalties, as you saved them.
      trackLists: Array.isArray(sources.trackLists?.lists) ? sources.trackLists.lists : [],
      // The songs you saved with them, and your royalty sheet (your details, songs, writers and shares).
      mySongs: Array.isArray(sources.trackLists?.songs) ? sources.trackLists.songs : [],
      royaltySheet: sources.trackLists?.royalties || sources.trackLists?.savedSheet || null,
      // My Numbers: your releases and what you reported from shows (all of it), and the last 90 days of Bazaar units.
      numbers: { releases: Array.isArray(sources.numbers?.releases) ? sources.numbers.releases : [], listings: Array.isArray(sources.numbers?.listings) ? sources.numbers.listings : [], showSales: Array.isArray(sources.numbers?.reports) ? sources.numbers.reports : [], days: Array.isArray(sources.numbers?.series) ? sources.numbers.series : [], streams: Array.isArray(sources.streams) ? sources.streams : [] },
      // Queue 5a2: your albums, with which of your uploads are in each (the files themselves are listed, not included).
      albums: Array.isArray(sources.albums?.albums) ? sources.albums.albums : [],
      // Sigmund's memory of you: your chats with him and the notes he keeps about you (you can clear both in his panel).
      sigmund: { chats: Array.isArray(sources.sigmund?.history) ? sources.sigmund.history : [], savedChats: Array.isArray(sources.sigmund?.saved) ? sources.sigmund.saved : [], notes: Array.isArray(sources.sigmund?.notes) ? sources.sigmund.notes : [] },
      // Owner 2026-12-02 ("yes" to putting the EPK in the download): every EPK you own, as the builder holds it.
      epks: Array.isArray(sources.epks) ? sources.epks : [],
      incompleteSources: Array.isArray(sources.incompleteSources) ? sources.incompleteSources : []
    };
  }

  // What the download leaves out, and why (owner 2026-12-02, comparing Facebook's export screen).
  const NOT_INCLUDED = [
    "Things other people shared: their posts and photos you're tagged in, their comments and reactions on your posts.",
    "Your password and card details. DanzStak never sees your card; Stripe keeps it.",
    "Your full phone number. DanzStak keeps only a scrambled copy, so it can't give it back.",
    "Support emails, which stay in the support mailbox."
  ];

  // Your own photos, videos and files: the media host's links (they stop working after an hour), so the download keeps
  // the files themselves. Only https links to DanzStak's media host or its storage, with a media file's ending.
  const MEDIA_FILE = /\.(jpe?g|png|webp|gif|mp4|webm|mov|m4v|pdf)$/i;
  function isMediaUrl(value) {
    if (typeof value !== "string" || !/^https:\/\//i.test(value)) return false;
    try { const url = new URL(value); return /(\.cloudfront\.net|\.amazonaws\.com)$/i.test(url.hostname) && MEDIA_FILE.test(url.pathname); } catch { return false; }
  }
  function mediaUrls(value, found = new Set()) {
    if (isMediaUrl(value)) found.add(value);
    else if (Array.isArray(value)) value.forEach(item => mediaUrls(item, found));
    else if (value && typeof value === "object") Object.values(value).forEach(item => mediaUrls(item, found));
    return [...found];
  }
  // media/<the stored file's own name>; the same name twice gets -2, -3.
  function mediaNames(urls) {
    const names = new Map(), taken = new Set();
    for (const url of urls) {
      const last = decodeURIComponent(new URL(url).pathname.split("/").pop() || "file").replace(/[^\w.-]+/g, "_").slice(-80) || "file";
      let name = `media/${last}`, n = 1;
      while (taken.has(name.toLowerCase())) { n++; name = `media/${last.replace(/(\.[^.]+)?$/, `-${n}$1`)}`; }
      taken.add(name.toLowerCase()); names.set(url, name);
    }
    return names;
  }
  // A copy of the archive with each downloaded link swapped for its file in the zip.
  function swapUrls(value, names) {
    if (typeof value === "string") return names.get(value) || value;
    if (Array.isArray(value)) return value.map(item => swapUrls(item, names));
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, swapUrls(item, names)]));
    return value;
  }

  // A plain ZIP (stored, not squeezed: photos and videos are already compressed), written as parts so a big video is
  // never copied into memory twice. Each file: { name, data (Uint8Array or Blob), size, crc }.
  let table = null;
  function crc32(bytes, crc = 0) {
    if (!table) { table = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; } }
    crc = ~crc >>> 0;
    for (let i = 0; i < bytes.length; i++) crc = table[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    return ~crc >>> 0;
  }
  const ZIP_LIMIT = 0xffffffff - 1024 * 1024; // past 4 GB a ZIP needs a format phones don't all open
  function zipParts(files, when = new Date()) {
    const encoder = new TextEncoder(), parts = [], central = [];
    const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
    const day = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
    let offset = 0;
    for (const file of files) {
      const name = encoder.encode(file.name), local = new DataView(new ArrayBuffer(30));
      local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true); local.setUint16(6, 0x0800, true); local.setUint16(8, 0, true);
      local.setUint16(10, time, true); local.setUint16(12, day, true); local.setUint32(14, file.crc, true);
      local.setUint32(18, file.size, true); local.setUint32(22, file.size, true); local.setUint16(26, name.length, true); local.setUint16(28, 0, true);
      parts.push(new Uint8Array(local.buffer), name, file.data);
      const entry = new DataView(new ArrayBuffer(46));
      entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(8, 0x0800, true); entry.setUint16(10, 0, true);
      entry.setUint16(12, time, true); entry.setUint16(14, day, true); entry.setUint32(16, file.crc, true); entry.setUint32(20, file.size, true); entry.setUint32(24, file.size, true);
      entry.setUint16(28, name.length, true); entry.setUint32(42, offset, true);
      central.push(new Uint8Array(entry.buffer), name);
      offset += 30 + name.length + file.size;
    }
    const centralSize = central.reduce((sum, part) => sum + part.length, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
    return [...parts, ...central, new Uint8Array(end.buffer)];
  }

  return { buildAccountArchive, collectAccountEngagement, ownedActivity, NOT_INCLUDED, isMediaUrl, mediaUrls, mediaNames, swapUrls, crc32, zipParts, ZIP_LIMIT };
});
