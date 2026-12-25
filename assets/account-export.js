"use strict";

(function () {
  const api = "https://api.danzstak.com";

  async function request(path, signal, options = {}) {
    const response = await fetch(api + path, { credentials: "include", cache: "no-store", signal, ...options });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Export request failed for ${path}`);
    return data;
  }

  async function mapLimit(items, limit, worker) {
    let next = 0;
    const output = new Array(items.length);
    const run = async () => {
      while (next < items.length) {
        const index = next++;
        output[index] = await worker(items[index], index);
      }
    };
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
    return output;
  }

  async function messageHistory(contactEmail, signal) {
    const messages = [];
    let before = "";
    for (let page = 0; page < 100; page++) {
      const query = new URLSearchParams({ contact: contactEmail });
      if (before) query.set("before", before);
      const data = await request("/messages?" + query, signal);
      messages.push(...(data.messages || []));
      if (!data.nextCursor || data.nextCursor === before) break;
      before = data.nextCursor;
    }
    return messages;
  }

  const say = words => window.danzstakTranslate?.(words) || words;
  async function fetchFile(url) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 3 * 60 * 1000);
    try {
      const response = await fetch(url, { mode: "cors", credentials: "omit", cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error("file unavailable");
      return await response.blob();
    } finally { clearTimeout(timer); }
  }
  // The file's check number, read 8 MB at a time so a long video is never held twice.
  async function crcOf(blob, core) {
    let crc = 0;
    for (let at = 0; at < blob.size; at += 8 * 1024 * 1024) crc = core.crc32(new Uint8Array(await blob.slice(at, at + 8 * 1024 * 1024).arrayBuffer()), crc);
    return crc;
  }
  function readMe(data, mediaCount) {
    const lines = [
      say("Your DanzStak data"), "",
      say("data.json: your account, profile, settings, posts, comments, reactions, SYNC messages, friends, Tribes, Dailies, The Roll, albums, EPKs, tours, booking work and notifications."),
      say("media: your own photos, videos and files ({n}). Each link in data.json points to its file here.").replace("{n}", mediaCount), "",
      say("Not included:"), ...data.notIncluded.map(line => "- " + say(line))
    ];
    if (data.incompleteSources.length) lines.push("", say("Couldn't be saved this time (try the download again later):"), ...data.incompleteSources.map(line => "- " + line));
    lines.push("", say("Made on {date}.").replace("{date}", data.generatedAt));
    return lines.join("\r\n") + "\r\n";
  }

  async function downloadAccountData(onStatus) {
    const status = typeof onStatus === "function" ? onStatus : () => {};
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5 * 60 * 1000);
    status(say("Collecting your DanzStak data…"));
    try {
      const endpoints = {
        account: "/auth/me",
        profile: "/profiles",
        settings: "/settings/presence",
        posts: "/secure-posts",
        friends: "/friends",
        groups: "/groups/membership",
        stories: "/stories",
        conversations: "/conversations",
        notifications: "/notifications",
        engagementNotifications: "/engagement-notifications",
        tours: "/tours",
        bookingWorkspace: "/booking-pipeline",
        trackLists: "/set-lists",
        numbers: "/me/numbers?days=90",
        albums: "/albums?full=1",
        sigmund: "/sigmund?saved=all"
      };
      const names = Object.keys(endpoints);
      const results = await Promise.allSettled(names.map(name => request(endpoints[name], controller.signal, name === "groups" ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "list" }) } : {})));
      const sources = { incompleteSources: [] };
      results.forEach((result, index) => {
        const name = names[index];
        if (result.status === "fulfilled") sources[name] = result.value;
        else sources.incompleteSources.push(name);
      });
      if (!sources.account && !sources.profile) throw new Error("Your account could not be verified for export.");

      status(say("Collecting your posts, comments, reactions, and messages…"));
      const posts = Array.isArray(sources.posts?.posts) ? sources.posts.posts : [];
      if (posts.length >= 5000) sources.incompleteSources.push("posts:server-limit-reached");
      const engagement = await window.danzstakAccountExportCore.collectAccountEngagement(posts, postId => (
        request("/engagement?postId=" + encodeURIComponent(postId), controller.signal)
      ), {
        concurrency: 3,
        onProgress(completed, total) {
          if (total > 25 && (completed % 25 === 0 || completed === total)) status(say("Collecting your post activity… {n} of {total}").replace("{n}", completed).replace("{total}", total));
        }
      });
      const engagementByPost = engagement.engagementByPost;
      sources.incompleteSources.push(...engagement.incompleteSources);
      const conversations = Array.isArray(sources.conversations?.conversations) ? sources.conversations.conversations : [];
      const messagesByContact = {};
      await mapLimit(conversations, 2, async conversation => {
        const contact = String(conversation.contactEmail || "").toLowerCase();
        if (!contact) return;
        try { messagesByContact[contact] = await messageHistory(contact, controller.signal); }
        catch { sources.incompleteSources.push("messages:" + contact); }
      });

      // Your EPKs (owner 2026-12-02): each one as the builder holds it.
      status(say("Collecting your EPKs…"));
      sources.epks = [];
      try {
        const listing = await request("/epk?list=1", controller.signal);
        for (const epk of Array.isArray(listing.epks) ? listing.epks : []) {
          const id = String(epk.epkId || "");
          try { sources.epks.push(await request(id && id !== "main" ? `/epk?epk=${encodeURIComponent(id)}` : "/epk", controller.signal)); }
          catch { sources.incompleteSources.push("epk:" + (id || "main")); }
        }
      } catch { sources.incompleteSources.push("epks"); }

      // Your streams (My Numbers): every line you added from your own reports, month by month.
      sources.streams = [];
      try {
        const listing = await request("/me/numbers?view=streams", controller.signal);
        const months = (Array.isArray(listing.sources) ? listing.sources : []).flatMap(entry => entry.buckets.map(item => ({ source: entry.source, bucket: item.bucket })));
        await mapLimit(months, 3, async ({ source, bucket }) => {
          try { sources.streams.push(await request(`/me/numbers?view=streams&full=1&source=${encodeURIComponent(source)}&bucket=${encodeURIComponent(bucket)}`, controller.signal)); }
          catch { sources.incompleteSources.push(`streams:${source}:${bucket}`); }
        });
      } catch { sources.incompleteSources.push("streams"); }

      const core = window.danzstakAccountExportCore;
      const archive = core.buildAccountArchive(sources, engagementByPost, messagesByContact);
      clearTimeout(timeout); // the files below get their own time, one at a time

      // Your own photos and videos as files (owner 2026-12-02: the links in the old download stopped working after an hour).
      const urls = core.mediaUrls(archive), fileNames = core.mediaNames(urls), files = [], got = new Map();
      let total = 0;
      for (const [index, url] of urls.entries()) {
        status(say("Saving your photos and videos… {n} of {total}").replace("{n}", index + 1).replace("{total}", urls.length));
        try {
          const blob = await fetchFile(url);
          if (total + blob.size > core.ZIP_LIMIT) { archive.incompleteSources.push("media:over-4GB"); break; }
          files.push({ name: fileNames.get(url), data: blob, size: blob.size, crc: await crcOf(blob, core) });
          got.set(url, fileNames.get(url)); total += blob.size;
        } catch { archive.incompleteSources.push("media:" + fileNames.get(url)); }
      }
      const data = core.swapUrls(archive, got), encoder = new TextEncoder();
      const json = encoder.encode(JSON.stringify(data, null, 2)), readme = encoder.encode(readMe(data, files.length));
      files.unshift({ name: "data.json", data: json, size: json.length, crc: core.crc32(json) }, { name: "READ ME.txt", data: readme, size: readme.length, crc: core.crc32(readme) });
      const zip = new Blob(core.zipParts(files), { type: "application/zip" });
      const url = URL.createObjectURL(zip);
      const link = document.createElement("a");
      link.href = url;
      link.download = `danzstak-account-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      const incomplete = data.incompleteSources.length;
      status(incomplete ? say("Your download is ready. {n} item(s) couldn't be saved; they're listed in READ ME.txt.").replace("{n}", incomplete) : say("Your download is ready."));
      return data;
    } catch (error) {
      const message = error.name === "AbortError" ? "The export took too long. Please try again." : error.message;
      status(message);
      throw new Error(message);
    } finally { clearTimeout(timeout); }
  }

  window.danzstakDownloadAccountData = downloadAccountData;
})();
