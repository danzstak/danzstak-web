// NEWS part 3 (owner 8 Dec 2026: "Invite by @username"). An artist lets a label, manager or agency send newsletters
// for them: the artist adds that account by its @username, and from then on it can write to the artist's own list in
// the artist's name (newsletter.mjs, with `for`). The artist sees who sent each newsletter and can take the account
// off any time; the account can also stop sending for an artist on its own.
//
// - Only an artist (an account with an EPK) can add anyone, and only to its own list. No list is ever shared, merged
//   or shown: the sender sees the count, like the artist, never an address.
// - Up to 3 artists a sender works for is free (owner 7 Dec 2026: "more than 3 artists is an agency"). Sending for
//   more is paid ($3.12 per 1,000 emails), which isn't open yet, so a fourth artist can't add that account until it is.
// - At most 5 senders an artist.
//
// Records (tours table):
//   news-senders#<artistId> / <senderId>   who may send for this artist (their name and @username when added)
//   news-sends-for#<senderId> / <artistId>  the same pair, from the sender's side (the act's name when added)
export const SENDERS_PARTITION = artistId => `news-senders#${artistId}`;
export const SENDS_FOR_PARTITION = senderId => `news-sends-for#${senderId}`;
export const FREE_ARTISTS = 3;
export const MAX_SENDERS = 5;

const ID = /^[a-f0-9-]{36}$/;
export const cleanHandle = value => String(value ?? "").trim().replace(/^@+/, "");
export const validHandle = handle => /^[A-Za-z0-9._]{2,24}$/.test(handle);

// store: {
//   senders(artistId) → [{ userId, name, handle, addedAt }]
//   sendsFor(senderId) → [{ artistId, act, addedAt }]
//   add({ artistId, act, sender: { userId, name, handle }, at }) → true | false (false: already there)
//   remove(artistId, senderId)
//   allowed(senderId, artistId) → true | false
// }
// findMember(handle) → { userId, name, handle } | null     hasEpk(userId) → boolean
// actOf(userId) → the act's name                         paused(userId) → boolean
export function createNewsSenders({ authenticate, corsHeaders, allowedOrigins, findMember, hasEpk, actOf, paused, store, clock = Date.now, log = () => {} }) {
  const reply = (event, statusCode, body) => ({ statusCode, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });
  const readBody = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return null; } };

  async function both(session) {
    const [senders, sendsFor] = await Promise.all([store.senders(session.userId), store.sendsFor(session.userId)]);
    return {
      artist: await hasEpk(session.userId),
      senders: senders.map(({ userId, name, handle, addedAt }) => ({ userId, name, handle, addedAt })),
      sendsFor: sendsFor.map(({ artistId, act, addedAt }) => ({ artistId, act, addedAt })),
      freeArtists: FREE_ARTISTS, maxSenders: MAX_SENDERS
    };
  }

  async function add(event, session, value) {
    const handle = cleanHandle(value);
    if (!validHandle(handle)) return reply(event, 400, { error: "Type their @username." });
    if (!await hasEpk(session.userId)) return reply(event, 409, { error: "Make your EPK first. Then your fans can join your list." });
    const sender = await findMember(handle);
    if (!sender || !ID.test(sender.userId)) return reply(event, 404, { error: "Nobody on DanzStak has that @username." });
    if (sender.userId === session.userId) return reply(event, 400, { error: "That's you. You can already send to your list." });
    if (await paused(sender.userId)) return reply(event, 409, { error: "That account can't send newsletters right now." });
    const [senders, theirs] = await Promise.all([store.senders(session.userId), store.sendsFor(sender.userId)]);
    if (senders.some(one => one.userId === sender.userId)) return reply(event, 200, await both(session));
    if (senders.length >= MAX_SENDERS) return reply(event, 409, { error: `Up to ${MAX_SENDERS} accounts can send for you. Take one off first.` });
    if (theirs.length >= FREE_ARTISTS) return reply(event, 409, { error: `That account already sends for ${FREE_ARTISTS} artists. Sending for more artists will be paid, and that isn't open yet.` });
    await store.add({ artistId: session.userId, act: await actOf(session.userId), sender: { userId: sender.userId, name: String(sender.name || "").slice(0, 80), handle: cleanHandle(sender.handle || handle).slice(0, 24) }, at: new Date(clock()).toISOString() });
    return reply(event, 200, await both(session));
  }

  async function handle(event, method, path) {
    if (path !== "/fans/senders") return null;
    try {
      const origin = event.headers?.origin || event.headers?.Origin || "";
      if (method !== "GET" && !allowedOrigins.has(origin)) return reply(event, 403, { error: "Forbidden." });
      const session = await authenticate(event);
      if (!session?.userId) return reply(event, 401, { error: "Sign in first." });
      if (method === "GET") return reply(event, 200, await both(session));
      if (method !== "POST") return reply(event, 405, { error: "Method not allowed." });
      const body = readBody(event);
      if (!body) return reply(event, 400, { error: "Bad request." });
      if (body.add !== undefined) return await add(event, session, body.add);
      // The artist takes an account off, or the account stops sending for an artist. Either side, any time.
      if (ID.test(String(body.remove || ""))) { await store.remove(session.userId, body.remove); return reply(event, 200, await both(session)); }
      if (ID.test(String(body.leave || ""))) { await store.remove(body.leave, session.userId); return reply(event, 200, await both(session)); }
      return reply(event, 400, { error: "Bad request." });
    } catch (error) {
      log("Newsletter senders unavailable", error?.name || "Error");
      return reply(event, 503, { error: "That didn't work just now. Try again in a minute." });
    }
  }

  return { handle };
}
