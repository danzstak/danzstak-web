// EPK search (owner 2026-11-30, the EPK page's top bar: "should say search EPK not people"). Anyone can look up a
// published EPK by the act's name, a genre or its town, the way a booker would. Only published EPKs are searched: they
// live in their own partition (the public copy is written on publish and deleted on unpublish), so no draft, private
// review link or account detail can ever come back. One Query of that partition, kept in memory for a minute.
export const EPK_SEARCH_LIMIT = 20;
export const EPK_SEARCH_TTL_MS = 60_000;
export const EPK_SEARCH_MAX_RECORDS = 5000;

export const searchText = value => String(value ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const clean = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// What one published EPK contributes to the index: words to match, and what a result row shows.
export function indexEntry(publicId, kit, updatedAt = "", verified = false, proof = {}) {
  if (!kit || typeof kit !== "object" || !clean(kit.artistName, 120)) return null;
  const genres = [...new Set((Array.isArray(kit.genres) ? kit.genres : String(kit.genres || "").split(",")).map(value => clean(value, 40)).filter(Boolean).map(value => value))]
    .filter((value, index, all) => all.findIndex(other => other.toLowerCase() === value.toLowerCase()) === index).slice(0, 4);
  const media = (Array.isArray(kit.media) ? kit.media : []).filter(item => item && item.public && String(item.contentType || "").startsWith("image/") && item.key);
  // Owner 2026-12-01, a Mix EPK card drawn as a letter beside a Bazaar card with its photo: "Need to get the epks to look
  // like the bazaar item". Any public picture the EPK has: its logo, the featured one, a press photo, a record jacket,
  // then the picture link the artist typed (https only).
  const picture = media.find(item => item.role === "logo") || media.find(item => item.featured) || media.find(item => item.role === "press-photo") || media.find(item => item.role === "artwork") || media.find(item => item.role === "biography") || null;
  // Owner 2026-12-04, a Mix EPK card showing a drawn record: "You can do better". The Mix poster leads with a real photo
  // of the act (the featured one, a press photo, the bio picture; never a logo or a cover), and lays the logo over it.
  const photo = media.find(item => item.featured && item.role !== "logo" && item.role !== "artwork") || media.find(item => item.role === "press-photo") || media.find(item => item.role === "biography") || null;
  const logo = media.find(item => item.role === "logo") || null;
  const linked = [kit.heroImage, kit.logoImage].map(value => String(value || "").trim()).find(value => /^https:\/\/[^\s"'<>]{4,600}$/i.test(value)) || "";
  // Mix cards show the small display copy when the EPK has one (owner 2026-12-08: "so its not loading this fat image").
  const name = clean(kit.artistName, 120), hometown = clean(kit.hometown, 80);
  return { publicId, name, genres, hometown, pitch: clean(kit.shortPitch, 140), pictureKey: picture?.displayKey || picture?.key || "", pictureUrl: picture ? "" : linked, photoKey: photo?.displayKey || photo?.key || "", logoKey: logo?.displayKey || logo?.key || "", updatedAt: String(updatedAt || ""), verified: Boolean(verified), verifiedAt: verified ? String(proof.at || "") : "", verifiedUrl: verified && /^https:\/\//.test(proof.url || "") ? String(proof.url).slice(0, 600) : "",
    words: { name: searchText(name), rest: searchText([...genres, hometown].join(" ")) } };
}

// Every word must be found; the act's own name counts most, then its start, then genre and town.
export function rank(entries, query, limit = EPK_SEARCH_LIMIT) {
  const terms = searchText(query).split(" ").filter(Boolean).slice(0, 6);
  if (!terms.length || terms.join("").length < 2) return [];
  const scored = [];
  for (const entry of entries) {
    let score = 0, ok = true;
    for (const term of terms) {
      const inName = entry.words.name.split(" ").some(word => word.startsWith(term)) ? 3 : entry.words.name.includes(term) ? 2 : 0;
      const inRest = entry.words.rest.split(" ").some(word => word.startsWith(term)) ? 1 : 0;
      if (!inName && !inRest) { ok = false; break; }
      score += inName || inRest;
    }
    if (!ok) continue;
    if (entry.words.name === terms.join(" ")) score += 5;
    else if (entry.words.name.startsWith(terms.join(" "))) score += 2;
    scored.push({ entry, score });
  }
  return scored.sort((a, b) => b.score - a.score || b.entry.updatedAt.localeCompare(a.entry.updatedAt) || a.entry.name.localeCompare(b.entry.name)).slice(0, limit).map(item => item.entry);
}

export function createEpkSearch({ db, QueryCommand, tableName, partition, cardPartition = "", sign = () => "", shareLink = id => `https://danzstak.com/e/${id}`, clock = Date.now, log = () => {} }) {
  let cache = null;
  async function entries() {
    if (cache && clock() - cache.at < EPK_SEARCH_TTL_MS) return cache.entries;
    const list = [];
    let startKey;
    do {
      const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: partition } }, ProjectionExpression: "tourId, #plan, updatedAt, verifiedAt, verifiedUrl, ownerId", ExpressionAttributeNames: { "#plan": "plan" }, ...(startKey ? { ExclusiveStartKey: startKey } : {}) }));
      for (const item of page.Items || []) {
        let kit = null; try { kit = JSON.parse(item.plan?.S || "null"); } catch { kit = null; }
        const entry = indexEntry(item.tourId?.S || "", kit, item.updatedAt?.S, Boolean(item.verifiedAt?.S), { at: item.verifiedAt?.S, url: item.verifiedUrl?.S });
        if (entry) entry.ownerId = item.ownerId?.S || "";
        if (entry && /^[a-z0-9-]{3,64}$/i.test(entry.publicId)) list.push(entry);
      }
      startKey = page.LastEvaluatedKey;
    } while (startKey && list.length < EPK_SEARCH_MAX_RECORDS);
    // The EPK's own link-preview card (owner 2026-12-03, a Mix EPK card with a letter "E": "Also need the epk preview when
    // it's in the mix"): the 1200x630 picture Facebook shows, served at /e/<id>/card.jpg while the artist's card is on.
    if (cardPartition && list.length) {
      try {
        const cards = new Map(); let cardKey;
        do {
          const page = await db.send(new QueryCommand({ TableName: tableName, KeyConditionExpression: "userId = :p", ExpressionAttributeValues: { ":p": { S: cardPartition } }, ProjectionExpression: "tourId, ownerId, cardKey, sig", ...(cardKey ? { ExclusiveStartKey: cardKey } : {}) }));
          for (const item of page.Items || []) if (item.cardKey?.S && /^[a-f0-9]{16,64}$/.test(item.sig?.S || "")) cards.set(item.tourId?.S, { owner: item.ownerId?.S || "", sig: item.sig.S.slice(0, 16) });
          cardKey = page.LastEvaluatedKey;
        } while (cardKey && cards.size < EPK_SEARCH_MAX_RECORDS);
        for (const entry of list) { const card = cards.get(entry.publicId); if (card && card.owner && card.owner === entry.ownerId) entry.cardSig = card.sig; }
      } catch (error) { log("epk cards unavailable", { reason: error?.name || "Error" }); } // the cards are an extra: Mix still shows the EPK
    }
    cache = { at: clock(), entries: list };
    return list;
  }
  // For Mix (owner 2026-12-01: a newly published EPK and a newly verified artist take turns in every fifth post): the
  // newest published EPKs and the newest verified acts, with where each act proved it is them.
  const card = entry => ({ publicId: entry.publicId, name: entry.name, genres: entry.genres, hometown: entry.hometown, pitch: entry.pitch, verified: entry.verified, url: shareLink(entry.publicId), picture: entry.pictureKey ? sign(entry.pictureKey) : entry.pictureUrl || "", photo: entry.photoKey ? sign(entry.photoKey) : "", logo: entry.logoKey ? sign(entry.logoKey) : "", preview: entry.cardSig ? `${shareLink(entry.publicId)}/card.jpg?v=${entry.cardSig}` : "", updatedAt: entry.updatedAt, verifiedAt: entry.verifiedAt, verifiedUrl: entry.verifiedUrl });
  async function recent(limit = 12) {
    let all;
    try { all = await entries(); } catch (error) { log("mix slots unavailable", { reason: error?.name || "Error" }); return { status: 503, body: { error: "Not available right now.", epks: [], verified: [] } }; }
    // One card per act: an act with several published EPKs shows its newest only.
    const oncePerAct = list => list.filter((entry, index) => list.findIndex(other => other.name.toLowerCase() === entry.name.toLowerCase()) === index);
    const epks = oncePerAct([...all].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))).slice(0, limit).map(card);
    const verified = oncePerAct(all.filter(entry => entry.verified && entry.verifiedAt).sort((a, b) => b.verifiedAt.localeCompare(a.verifiedAt))).slice(0, limit).map(card);
    return { status: 200, body: { epks, verified } };
  }
  // GET /epk/search?q=…
  const search = async function search(query) {
    const q = clean(query, 80);
    if (searchText(q).replace(/\s/g, "").length < 2) return { status: 400, body: { error: "Type at least 2 letters.", results: [] } };
    let all;
    try { all = await entries(); } catch (error) { log("epk search unavailable", { reason: error?.name || "Error" }); return { status: 503, body: { error: "EPK search is unavailable right now. Try again in a minute.", results: [] } }; }
    const results = rank(all, q).map(entry => ({ publicId: entry.publicId, name: entry.name, genres: entry.genres, hometown: entry.hometown, pitch: entry.pitch, verified: entry.verified, url: shareLink(entry.publicId), picture: entry.pictureKey ? sign(entry.pictureKey) : entry.pictureUrl || "" }));
    return { status: 200, body: { results } };
  };
  search.recent = recent;
  return search;
}
