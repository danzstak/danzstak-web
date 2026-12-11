const assert = require("node:assert/strict");

(async () => {
  const { NEWS_VIDEO_SOURCES } = await import("./infrastructure/auth-api/news-video-sources.mjs");
  const { videoSources, parseVideoFeed, mergeVideos, brandedVideo, createNewsVideos, createVideoFeedReader, PER_CHANNEL, NEWS_VIDEO_REFRESH_MS } = await import("./infrastructure/auth-api/news-videos.mjs");

  // The channel list: real ids (UC + 22), no duplicates, a name, a kind, a region and tags each; Pollstar is in it.
  const ids = new Set();
  for (const source of NEWS_VIDEO_SOURCES) {
    assert.match(source.id, /^UC[\w-]{22}$/, `${source.name}: channel id`);
    assert.ok(!ids.has(source.id), `${source.name}: listed once`); ids.add(source.id);
    assert.ok(source.name && ["news", "interview", "gear", "lesson", "making", "business"].includes(source.kind), `${source.name}: kind`);
    assert.ok(["world", "north-america", "latin-america", "europe", "africa", "asia"].includes(source.region), `${source.name}: region`);
    assert.ok(Array.isArray(source.tags) && source.tags.length, `${source.name}: tags`);
  }
  assert.ok(NEWS_VIDEO_SOURCES.some(source => source.name === "Pollstar" && source.id === "UCTpkJ48dh_qk1F8yIqbXFng"), "Pollstar is in the list (spec: a necessity)");
  assert.equal(videoSources().length, NEWS_VIDEO_SOURCES.length);

  const source = { id: "UCTpkJ48dh_qk1F8yIqbXFng", name: "Pollstar", kind: "business", region: "north-america", tags: ["business"] };
  const entry = (id, title, at, { channel = source.id, link = `https://www.youtube.com/watch?v=${id}` } = {}) => `<entry><id>yt:video:${id}</id><yt:videoId>${id}</yt:videoId><yt:channelId>${channel}</yt:channelId><title>${title}</title><link rel="alternate" href="${link}"/><published>${at}</published></entry>`;
  const xml = `<?xml version="1.0"?><feed xmlns:yt="http://www.youtube.com/xml/schemas/2015">`
    + entry("l6MzmmCcLyQ", "Why the Industry Comes to Pollstar Live!", "2026-12-08T14:54:45+00:00")
    + entry("396kCqvTjh8", "Pollstar &amp; the &quot;2027&quot; Awards", "2026-12-10T10:00:00+00:00")
    + entry("aaaaaaaaaaa", "A Short", "2026-12-10T11:00:00+00:00", { link: "https://www.youtube.com/shorts/aaaaaaaaaaa" })
    + entry("bbbbbbbbbbb", "Someone else's video", "2026-12-10T12:00:00+00:00", { channel: "UCxxxxxxxxxxxxxxxxxxxxxx" })
    + entry("bad id", "Broken", "2026-12-10T12:00:00+00:00")
    + entry("ccccccccccc", "<b>No date</b>", "not a date")
    + `</feed>`;
  const rows = parseVideoFeed(xml, source);
  assert.deepEqual(rows.map(row => row.id), ["396kCqvTjh8", "l6MzmmCcLyQ"], "newest first; Shorts, other channels, bad ids and undated entries left out");
  assert.equal(rows[0].title, "Pollstar & the \"2027\" Awards", "titles decoded as the channel wrote them");
  assert.deepEqual(Object.keys(rows[0]).sort(), ["at", "channel", "channelId", "id", "kind", "region", "tags", "title"], "a row keeps only the video id, title, channel, date and the channel's kind, region and tags");

  // Merging: one row per video, 30 days, PER_CHANNEL per channel, channels off the list dropped.
  const now = Date.parse("2026-12-11T00:00:00Z");
  const many = Array.from({ length: 9 }, (_, i) => ({ id: `v${String(i).padStart(10, "0")}`, title: `T${i}`, channelId: source.id, at: new Date(now - i * 3600000).toISOString() }));
  const old = { id: "olderthan30", title: "Old", channelId: source.id, at: new Date(now - 31 * 86400000).toISOString() };
  const gone = { id: "otherchanne", title: "Gone", channelId: "UCyyyyyyyyyyyyyyyyyyyyyy", at: new Date(now).toISOString() };
  const merged = mergeVideos([...many, old], [many[0], gone], [source], now);
  assert.equal(merged.length, PER_CHANNEL, "newest few per channel");
  assert.ok(!merged.some(row => row.id === old.id || row.id === gone.id), "older than 30 days and channels off the list are dropped");
  assert.equal(new Set(merged.map(row => row.id)).size, merged.length, "each video once");

  // The reader asks YouTube's own feed address for a checked channel id, and nothing else.
  const asked = [];
  const reader = createVideoFeedReader({ fetcher: async (url, options) => { asked.push([url, options.redirect]); return { ok: true, text: async () => xml }; } });
  assert.ok((await reader(source.id)).xml);
  assert.deepEqual(asked, [["https://www.youtube.com/feeds/videos.xml?channel_id=UCTpkJ48dh_qk1F8yIqbXFng", "manual"]]);
  assert.equal((await reader("https://evil.example/feed")).reason, "bad_channel", "only a channel id, never an address");
  assert.equal((await createVideoFeedReader({ fetcher: async () => ({ ok: false }) })(source.id)).reason, "unreachable");

  // Refresh: one lease every 30 minutes; a failing feed leaves the others; a saved list is served in between.
  const second = { id: "UC3I2GFN_F8WudD_2jUZbojA", name: "KEXP", kind: "interview", region: "north-america", tags: ["indie"] };
  let saved = null, leases = 0, reads = 0, clock = now;
  const store = { load: async () => saved, lease: async previous => { leases += 1; return (saved?.fetchedAt || 0) === previous; }, save: async value => { saved = value; } };
  const videos = createNewsVideos({ sources: [source, second], store, clock: () => clock, readFeed: async id => { reads += 1; if (id === second.id) throw new Error("down"); return { xml }; } });
  const first = await videos();
  assert.deepEqual(first.map(row => row.id), ["396kCqvTjh8", "l6MzmmCcLyQ"], "the working channel's videos come through when another feed fails");
  assert.equal(reads, 2); assert.equal(leases, 1);
  clock = now + 10 * 60000;
  const fresh = createNewsVideos({ sources: [source, second], store, clock: () => clock, readFeed: async () => { reads += 1; return { xml }; } });
  await fresh();
  assert.equal(reads, 2, "inside 30 minutes the saved list is served, no feed read");
  clock = now + NEWS_VIDEO_REFRESH_MS + 1;
  await createNewsVideos({ sources: [source, second], store, clock: () => clock, readFeed: async () => { reads += 1; return { xml }; } })();
  assert.equal(reads, 4, "after 30 minutes the feeds are read again");

  // Owner 11 Dec ("This is kind of an ad"): a brand-paid video never reaches Mix or The Signal.
  assert.equal(brandedVideo("Honda | Hit-Boy | SPIN", "enters his zone with @hondamotorcycles and SPIN Magazine"), true);
  assert.equal(brandedVideo("Live set", "This video is sponsored by NordVPN"), true);
  assert.equal(brandedVideo("Red Bull x Skrillex"), true);
  assert.equal(brandedVideo("Studio tour #ad"), true);
  assert.equal(brandedVideo("BEHIND THE NAME: Fruit Bats", "Eric D. Johnson gives us the lowdown"), false);
  assert.equal(brandedVideo("Red Bull Music Academy lecture"), false, "a brand named in passing is not an ad");
  assert.equal(brandedVideo("Interview: Ford Pier on the new album"), false);
  const adFeed = `<feed><entry><yt:videoId>AAAAAAAAAAA</yt:videoId><yt:channelId>${source.id}</yt:channelId><link rel="alternate" href="https://www.youtube.com/watch?v=AAAAAAAAAAA"/><title>Honda | Hit-Boy | SPIN</title><published>${new Date(now - 3600000).toISOString()}</published><media:group><media:description>with @hondamotorcycles</media:description></media:group></entry><entry><yt:videoId>BBBBBBBBBBB</yt:videoId><yt:channelId>${source.id}</yt:channelId><link rel="alternate" href="https://www.youtube.com/watch?v=BBBBBBBBBBB"/><title>BEHIND THE NAME: Wavves</title><published>${new Date(now - 7200000).toISOString()}</published></entry></feed>`;
  assert.deepEqual(parseVideoFeed(adFeed, source).map(row => row.id), ["BBBBBBBBBBB"], "the brand video is left out of the feed");
  assert.deepEqual(mergeVideos([], [{ id: "AAAAAAAAAAA", title: "Honda | Hit-Boy | SPIN", channelId: source.id, at: new Date(now - 3600000).toISOString() }], [source], now).map(row => row.id), [], "a brand video kept from before is dropped");

  // Wiring: the public route, Mix's slot data and the smoke check.
  const fs = require("node:fs");
  const index = fs.readFileSync("infrastructure/auth-api/index.mjs", "utf8");
  assert.match(index, /method === "GET" && path === "\/signal\/videos"\) return await signalVideos\(event\)/);
  assert.match(index, /news, videos: videos\.slice\(0, 120\)/, "Mix's slots carry the videos");
  assert.match(fs.readFileSync("scripts/deploy-smoke.cjs", "utf8"), /path: "\/signal\/videos"/);
  console.log("News video checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
