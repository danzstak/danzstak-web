// SIGMUND-OWN-PROFILE (owner 24 Dec 2026: "can you make a profile for sigmiund and post on the profile updates and such",
// "Let him post himself", "and have sigmund friend every user"). Sigmund has his own DanzStak account. From the hourly run
// he posts on his own profile (never anyone else's), sends every member one friend request, and accepts the ones sent to
// him. A friend request, not a friendship: the member says yes, because friends see each other's friends-only posts. Nobody
// is asked twice: a member who says no, removes or blocks him is left alone.
//
// Nothing runs until an owner says in Admin which account is his: the username alone proves nothing, anyone could take it.
// The posts are written here or built from DanzStak's own records (new open calls, DanzStak's update on The Signal); no
// model writes them, so they cost nothing and can't make anything up. At most one every 2 days, each once.
import { memberCount, onDanzstak, outsideLink } from "./official-publicity.mjs";

export const SIGMUND_HANDLE = "sigmund";
export const PROFILE_PARTITION = "sigmund-profile";
export const ASKED_PARTITION = "sigmund-profile-asked";
export const POST_GAP_MS = 2 * 86400000 - 3600000;
const CALLS_GAP_MS = 6 * 86400000, STORY_FRESH_MS = 7 * 86400000, ASKS_PER_RUN = 60, AT_ONCE = 5;
export const SIGMUND_BIO = "I'm Sigmund, DanzStak's AI. I know the music business, and I'm here to help you get booked and get press. Tap my face at the top of any page and ask.";

// Each goes out once, in this order. Only what works on DanzStak today, and never a story about a life he hasn't had.
export const WRITTEN = Object.freeze([
  { key: "hello", text: "Hi, I'm Sigmund. I'm the AI at DanzStak, your digital clubhouse. Ask me about gigs, contracts, press or royalties. Or ask me to roast your EPK. I'm honest, but I'm on your side." },
  { key: "clean-up", text: "Double posts? Posts with no picture? Open me and type \"clean up my profile\". I'll show you what to fix, and nothing goes until you say so." },
  { key: "best-room", text: "Question for the bands: what's the best room you've ever played, and what made it great? The sound, the crowd, the free dinner? Tell me in the comments." },
  { key: "roast", text: "Bookers read fast. Want to know what they see in your EPK? Ask me to roast it. I'll tell you what's strong, what's missing and what to fix first." },
  { key: "royalties", text: "Royalty check. In the US, a PRO like ASCAP or BMI collects when your song is played in public. It doesn't collect your streaming mechanicals. The MLC does, and signing up is free. If you write your own songs, you want both." },
  { key: "stage", text: "Looking for a room to play? Open The Stage, find a club that fits your sound, and ask me to help with the pitch. Short, friendly, one link to your EPK. That's the whole trick.\n\nhttps://danzstak.com/booking.html" },
  { key: "contract", text: "Before you sign it, read it twice. Who pays, how much, when, and what happens if the show is canceled? If a line looks odd, ask me what it means. I'm not a lawyer, but I'll tell you when you need one." },
  { key: "photo", text: "One good press photo beats ten okay ones. Sharp, good light, faces you can see, and room around the edges so an editor can crop it. Put the photographer's name with it." },
  { key: "advance", text: "Show coming up? Advance it a week out. Load-in, sound check, set time, parking, who pays you and who to call on the night. Ten minutes on the phone saves you an hour at the door." },
  { key: "first-song", text: "Bands, a question: what's the first song you learned to play together? Post it below. I'm taking notes." }
]);

const DAY_HOURS = [9, 17]; // San Francisco
const hourThere = ms => Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/Los_Angeles" }).format(new Date(ms)));
const oneLine = (value, max) => String(value || "").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2060-\u2069]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max).trim();
const fits = text => !outsideLink(text) && !memberCount(text);

export function callsPost(calls, since) {
  const fresh = (calls || []).filter(call => String(call.foundAt || "") > String(since || "")).map(call => {
    const by = /^\d{4}-\d{2}-\d{2}/.test(call.applyBy || "") ? new Intl.DateTimeFormat("en-US", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${call.applyBy.slice(0, 10)}T00:00:00Z`)) : "";
    return `• ${[oneLine(call.title, 90), oneLine(call.town, 60)].filter(Boolean).join(", ")}${by ? ` (apply by ${by})` : ""}${call.kind === "coaching" ? ", a coaching programme" : ""}`;
  }).filter((line, index, all) => line.length > 4 && fits(line) && all.indexOf(line) === index).slice(0, 3);
  if (!fresh.length) return "";
  return `Looking for a gig? ${fresh.length === 1 ? "I found an open call" : "I found some open calls"}:\n${fresh.join("\n")}\n\nCheck who can apply first. Applying is up to you, and pitching from DanzStak is free. See them all: https://danzstak.com/booking.html?tab=calls`;
}
export function storyPost(story) {
  const headline = oneLine(story?.headline, 160);
  if (!headline || !onDanzstak(story.url)) return "";
  const text = `New on The Signal: ${headline}\n\n${story.url}`;
  return fits(text) ? text : "";
}

// state: { accountId, on, connectedAt, lastPostAt, posted: [{ key, postId, at }] } or null
// store: read(), connect(state), setOn(on), post({ account, text, postId, at, key, was, posted }) → false when another run posted first,
//   forget(posted), asked() → Set of member ids, forgetAsked(id), fill(account, { bio })
// friends: members() → { list: [{ id, email }] who can be asked, everyId: every account's id, whole: false when the list was cut }, ask(from, member, at) → true sent, false already linked; waiting(email) → [email]; accept(from, email, at)
export function createSigmundProfile({ store, friends, candidate, accountOf, paused, openCalls, story, removePost, newId, authenticate, isOwner, corsHeaders, allowedOrigins, audit = async () => {}, clock = Date.now, log = () => {} }) {
  const iso = () => new Date(clock()).toISOString();
  const has = (state, key) => state.posted.some(post => post.key === key);

  async function next(state) {
    if (!has(state, "hello")) return { key: "hello", text: WRITTEN[0].text };
    const update = await Promise.resolve().then(story).catch(() => null);
    if (update && !update.down && !has(state, `signal:${update.id}`) && Date.parse(update.at) > clock() - STORY_FRESH_MS) {
      const text = storyPost(update);
      if (text) return { key: `signal:${update.id}`, text };
    }
    const last = state.posted.filter(post => post.key.startsWith("calls:")).map(post => post.at).sort().pop() || "";
    if (!last || Date.parse(last) + CALLS_GAP_MS <= clock()) {
      const found = await Promise.resolve().then(openCalls).catch(() => null), text = callsPost(found?.calls, last);
      if (text) return { key: `calls:${iso().slice(0, 10)}`, text };
    }
    return WRITTEN.find(post => !has(state, post.key)) || null;
  }

  async function post(state, account, { now = false } = {}) {
    if (state.lastPostAt && Date.parse(state.lastPostAt) + POST_GAP_MS > clock()) return false;
    const hour = hourThere(clock());
    if (!now && (hour < DAY_HOURS[0] || hour >= DAY_HOURS[1])) return false;
    const chosen = await next(state);
    if (!chosen) return false;
    const at = iso(), postId = newId();
    return store.post({ account, text: chosen.text, postId, at, key: chosen.key, was: state.lastPostAt || "", posted: [...state.posted, { key: chosen.key, postId, at }] });
  }

  async function befriend(account, deadline) {
    let accepted = 0, sent = 0;
    for (const email of await friends.waiting(account.email)) {
      if (Date.now() > deadline) return { accepted, sent };
      if (await friends.accept(account.email, email, iso())) accepted += 1;
    }
    const [members, asked] = await Promise.all([friends.members(), store.asked()]);
    const todo = members.list.filter(member => member.id !== account.id && !asked.has(member.id)).slice(0, ASKS_PER_RUN);
    for (let at = 0; at < todo.length && Date.now() < deadline; at += AT_ONCE) {
      const done = await Promise.allSettled(todo.slice(at, at + AT_ONCE).map(member => friends.ask(account.email, member, iso())));
      sent += done.filter(one => one.value === true).length;
      if (done.some(one => one.status === "rejected")) log("Sigmund friend request failed", done.find(one => one.status === "rejected").reason?.name || "Error");
    }
    // An account that is gone leaves nothing here either.
    if (members.whole) {
      for (const id of [...asked].filter(id => !members.everyId.has(id))) { if (Date.now() > deadline) break; await store.forgetAsked(id); }
    }
    return { accepted, sent };
  }

  async function run({ deadline = Date.now() + 8000, now = false } = {}) {
    const state = await store.read();
    if (!state?.accountId || !state.on) return null;
    const account = await accountOf(state.accountId);
    if (!account?.email || await paused(account.id)) return null;
    let posted = false, links = { accepted: 0, sent: 0 };
    try { posted = await post(state, account, { now }); } catch (error) { log("Sigmund's post failed", error?.name || "Error"); }
    try { links = await befriend(account, deadline); } catch (error) { log("Sigmund's friends failed", error?.name || "Error"); }
    return { posted, ...links };
  }

  async function view() {
    const state = await store.read();
    if (!state?.accountId) return { connected: false, candidate: await candidate() };
    const [asked, coming] = await Promise.all([store.asked(), next(state)]);
    const last = state.posted.at(-1);
    return {
      connected: true, on: state.on, accountId: state.accountId, asked: asked.size,
      last: last ? { postId: last.postId, at: last.at, url: `https://danzstak.com/feed.html#post-${last.postId}` } : null,
      next: coming ? { text: coming.text, at: state.lastPostAt ? new Date(Math.max(clock(), Date.parse(state.lastPostAt) + POST_GAP_MS)).toISOString() : iso() } : null
    };
  }

  // Answers only its own part of /ops/sigmund; null hands the request on.
  async function handle(event, method, path) {
    if (path !== "/ops/sigmund") return null;
    let body = null;
    if (method === "POST") { try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } }
    const action = String(body?.action || "");
    if (!(method === "GET" && event.queryStringParameters?.view === "own-profile") && !["own-profile-connect", "own-profile-on", "own-profile-off", "own-profile-remove"].includes(action)) return null;
    const headers = { ...corsHeaders(event.headers?.origin), "cache-control": "no-store" };
    const reply = (statusCode, data) => ({ statusCode, headers, body: JSON.stringify(data) });
    const session = await authenticate(event);
    if (!session?.userId) return reply(401, { error: "Authentication required." });
    if (!allowedOrigins.has(event.headers?.origin)) return reply(403, { error: "Not found" });
    if (!await isOwner(session.userId)) return reply(403, { error: "Not found" });
    try {
      if (method === "GET") return reply(200, await view());
      const state = await store.read();
      if (action === "own-profile-connect") {
        if (state?.accountId) return reply(409, { error: "Sigmund already has his account." });
        const found = await candidate();
        // The account named on the screen he tapped, still holding the username.
        if (!found || found.id !== String(body.accountId || "")) return reply(409, { error: "That account isn't @sigmund any more. Load the page again." });
        if (await isOwner(found.id)) return reply(409, { error: "That's your own account. Sigmund needs one of his own." });
        await store.connect({ accountId: found.id, on: true, connectedAt: iso() });
        await audit({ action: "sigmund_profile_connect", by: session.userId, at: iso() });
        await store.fill(found, { bio: SIGMUND_BIO }).catch(error => log("Sigmund's bio and picture not set", error?.name || "Error"));
        await run({ deadline: Date.now() + 12000, now: true });
        return reply(200, await view());
      }
      if (!state?.accountId) return reply(409, { error: "Sigmund has no account yet." });
      if (action === "own-profile-remove") {
        const postId = String(body.postId || "");
        if (!state.posted.some(post => post.postId === postId)) return reply(404, { error: "That post isn't here." });
        if (!await removePost(state.accountId, postId)) return reply(503, { error: "Couldn't remove it. Try again." });
        // Its key stays, so the same words don't come back.
        await store.forget(state.posted.map(post => post.postId === postId ? { ...post, postId: "" } : post));
        await audit({ action: "sigmund_profile_remove", by: session.userId, at: iso() });
        return reply(200, await view());
      }
      await store.setOn(action === "own-profile-on");
      await audit({ action: action === "own-profile-on" ? "sigmund_profile_on" : "sigmund_profile_off", by: session.userId, at: iso() });
      return reply(200, await view());
    } catch (error) {
      log("Sigmund's profile could not be read", error?.name || "Error");
      return reply(503, { error: "Couldn't load. Try again." });
    }
  }
  return { run, handle };
}
