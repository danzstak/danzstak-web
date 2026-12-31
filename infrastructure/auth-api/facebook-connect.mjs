// Connect Facebook (owner 2026-12-26: "i should able tp type clean up my page and sigmud does the tasks on meta"; "Facebook first";
// docs/tasks/72-facebook-page.md part 2). Meta's own permission: the member presses Allow on Facebook and picks a Page; Sigmund reads that Page,
// lists every change, and after one Yes makes them. Meta's guides, read 26 Dec 2026 (developers.facebook.com/docs/pages-api/manage-pages,
// .../posts, .../facebook-login/guides/advanced/manual-flow, .../access-tokens/get-long-lived, .../graph-api/guides/secure-requests).
//   GET  /facebook/connect, /facebook/callback     POST /sigmund/chat { facebook: { action } }: status, pick, look, apply, undo, disconnect, and the posts (facebook-posts.mjs)
// Off without the secret danzstak/meta/app-key {"appId","appSecret","tokenKey"}. Until Meta's review only DanzStak's owners and its two house accounts (house-accounts.mjs) see it ("open": true
// opens it to everyone). The Page key is kept encrypted, on the server only; never in an answer, an address or a log.
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { WROTE_KEY } from "./sigmund-imagination.mjs";
import { VOICE_KEY, cleanVoice } from "./sigmund-voice.mjs";
import { INTRO_MOST, aimsOf } from "./sigmund-page.mjs";
import { createInstagram } from "./instagram-posts.mjs";
import { MESSAGE_SCOPE, createCommentMessages } from "./comment-messages.mjs";
import { sayDates } from "./sigmund-posts.mjs";
import { createHousePage } from "./house-page.mjs";
import { HELD, HOLDERS, createPostsHeld } from "./posts-held.mjs";
import { createPostWeek } from "./post-week.mjs";
import { CARDS_KEY, GIG_CARD, POSTS_KEY, POST_ACTIONS, WRONG_PAGE, createPosts, houseName, nextCards, wrongPage } from "./facebook-posts.mjs";

export const GRAPH = "https://graph.facebook.com/v27.0", DIALOG = "https://www.facebook.com/v27.0/dialog/oauth", CALLBACK = "https://api.danzstak.com/facebook/callback", HOME = "https://danzstak.com/facebook-page.html";
export const SCOPES = ["pages_show_list", "pages_read_engagement", "pages_read_user_content", "pages_manage_metadata", "pages_manage_posts", "pages_manage_engagement"];
// Asked only when the member taps Add Instagram: Facebook refuses the whole request when the app doesn't have one of them yet.
export const IG_SCOPES = ["instagram_basic", "instagram_content_publish"];
export const PAGE_KEY = "FACEBOOK#PAGE", STATE_KEY = "FACEBOOK#STATE", PLAN_KEY = "FACEBOOK#PLAN", UNDO_KEY = "FACEBOOK#UNDO";
// Which DanzStak accounts were connected with the same Facebook login: one row an account, `U#<account>` -> { login }, a hash and never the login itself.
export const LOGINS = "FACEBOOK#LOGINS";
// DanzStak's own posts always show the logo (owner 2026-12-26: "on any ad on any post always use the logo"): this page's link card carries it.
export { GIG_CARD };
const TEN_MINUTES = 600000, HOUR = 3600000, DAY = 86400000, REMOVE_MOST = 20, WORDS = { about: INTRO_MOST, description: 2000, website: 200, email: 120, pinned: 2000, post1: 2000, post2: 2000, post3: 2000 }, LATER = { post1: 2, post2: 4, post3: 6 };
// The parts of a Page's About an app may fill in (Meta's Page reference, "Updating", read 27 Dec 2026): about, description, website, emails. The list
// of links, the personal details and the rest can't be written by an app, so the member gets those to paste.
const FIELDS = ["about", "description", "website", "email"], fieldParams = (id, value) => id === "email" ? { emails: JSON.stringify(value ? [value] : []) } : { [id]: value };
const SHAPE = { website: /^https:\/\/[^\s/]+\.[^\s]+$/, email: /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/ };
const text = value => String(value ?? "").trim(), hash = value => createHash("sha256").update(String(value)).digest("hex"), same = value => text(value).normalize("NFC").toLowerCase().replace(/\s+/g, " ");

export function seal(value, key, owner) { const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "hex"), iv).setAAD(Buffer.from(owner)), body = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]); return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64"); }
export function unseal(value, key, owner) { const raw = Buffer.from(value, "base64"), open = createDecipheriv("aes-256-gcm", Buffer.from(key, "hex"), raw.subarray(0, 12)).setAAD(Buffer.from(owner)); open.setAuthTag(raw.subarray(12, 28)); return Buffer.concat([open.update(raw.subarray(28)), open.final()]).toString("utf8"); }

// The Page's own posts with the same words twice or more: the newest stays, the others may go. Only the Page's own, only long enough to be sure.
export function doublesOf(posts, pageId) {
  const seen = new Map(), out = [];
  for (const post of [...posts].filter(post => post?.from?.id === pageId && same(post.message).length >= 25).sort((a, b) => String(b.created_time).localeCompare(String(a.created_time)))) { const key = same(post.message); if (seen.has(key)) out.push({ id: post.id, text: text(post.message).slice(0, 200), at: String(post.created_time || "").slice(0, 10) }); else seen.set(key, post.id); }
  return out.slice(0, REMOVE_MOST);
}

// store: get(userId, key) → object | null; put(userId, key, value); take(userId, key) → the value, removed in the same step, or null.
export function createFacebook({ secret, store, queue, remind = null, tellMember = async () => {}, wait, authenticate, isOwner, isHouse = () => false, corsHeaders, allowedOrigin = () => true, write, contact = async () => null, acts = async () => [], stopped = async () => false, closed = async () => "", pictures, clips = null, aiLog = null, randomId, house = null, fetchImpl = fetch, clock = Date.now, log = (...line) => console.log(...line) }) {
  const reply = (event, statusCode, data) => ({ statusCode, headers: corsHeaders(event.headers?.origin || event.headers?.Origin), body: JSON.stringify(data) }), go = location => ({ statusCode: 302, headers: { location, "cache-control": "no-store", "referrer-policy": "no-referrer" }, body: "" });
  async function keys(userId) { const found = await secret().catch(() => null); if (!found?.appId || !found.appSecret || !/^[a-f0-9]{64}$/.test(found.tokenKey || "")) return null; return found.open === true || isHouse(userId) || await isOwner(userId) ? found : null; }
  // While the owner's lockdown switch closes what leaves DanzStak (sigmund-lockdown.mjs) nothing is written to Meta; reading and taking a post back still work.
  async function open() { if (await closed("en")) throw Object.assign(new Error("closed for now"), { name: "LockdownClosed", code: 0 }); }
  // One call to Meta. The token goes in the body or a header-safe query on graph.facebook.com only; an error keeps Meta's number, never its text.
  async function graph(path, { method = "GET", token = "", app, params = {} } = {}) {
    if (method === "POST") await open();
    const query = new URLSearchParams(params); if (token) { query.set("access_token", token); query.set("appsecret_proof", createHmac("sha256", app.appSecret).update(token).digest("hex")); }
    const url = `${GRAPH}${path}`, response = await fetchImpl(method === "POST" ? url : `${url}?${query}`, { method, redirect: "error", signal: AbortSignal.timeout(8000), ...(method === "POST" ? { headers: { "content-type": "application/x-www-form-urlencoded" }, body: query.toString() } : {}) }), data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) { const error = new Error("facebook refused"); error.code = Number(data.error?.code || response.status); throw error; } return data;
  }
  // A picture for a scheduled post, sent as the file itself: no address of the member's private folder leaves DanzStak.
  async function photo(path, { token, app, file, params }) {
    await open();
    const form = new FormData(); for (const [name, value] of Object.entries({ ...params, access_token: token, appsecret_proof: createHmac("sha256", app.appSecret).update(token).digest("hex") })) form.set(name, value); form.set("source", new Blob([file.bytes], { type: file.type }), file.type === "image/png" ? "picture.png" : "picture.jpg");
    const response = await fetchImpl(`${GRAPH}${path}`, { method: "POST", redirect: "error", signal: AbortSignal.timeout(12000), body: form }), data = await response.json().catch(() => ({})); if (!response.ok || data.error || !data.id) { const error = new Error("facebook refused"); error.code = Number(data.error?.code || response.status); throw error; } return data;
  }
  // A video for a scheduled post, as the file itself too. Facebook takes videos at an address of its own and answers with the video's number.
  async function film({ page, app, file, params }) {
    await open(); const { token } = page;
    const form = new FormData(); for (const [name, value] of Object.entries({ ...params, access_token: token, appsecret_proof: createHmac("sha256", app.appSecret).update(token).digest("hex") })) form.set(name, value); form.set("source", new Blob([file.bytes], { type: "video/mp4" }), "video.mp4");
    const response = await fetchImpl(`${GRAPH.replace("//graph.", "//graph-video.")}/${page.id}/videos`, { method: "POST", redirect: "error", signal: AbortSignal.timeout(20000), body: form }), data = await response.json().catch(() => ({})); if (!response.ok || data.error || !data.id) { const error = new Error("facebook refused"); error.code = Number(data.error?.code || response.status); throw error; } return data;
  }
  const instagram = createInstagram({ stopped, store, queue, graph, pictures, randomId, clock, log, wait, pageOf: async userId => { const app = await keys(userId), page = app && await pageOf(userId, app); return page ? { ...page, app } : null; } });
  const comments = createCommentMessages({ stopped, store, graph, clock, log, pageOf: async userId => { const app = await keys(userId), page = app && await pageOf(userId, app); return page ? { ...page, app } : null; } });
  // DanzStak's own Page, run by Sigmund himself once an owner switches it on in Admin (house-page.mjs).
  const ownPage = house && createHousePage({ ...house, store, graph, clock, log, authenticate, isOwner, corsHeaders, allowedOrigin, closed: async () => Boolean(await closed("en")), pageOf: async userId => { const app = await keys(userId), page = app && await pageOf(userId, app); return page ? { ...page, app } : null; }, commenters: async (userId, page) => { const now = await comments.show(userId, page); return now.on && now.ready ? now.word : ""; } });
  const posts = createPosts({ instagram, made: async (userId, page, list) => { await held.note(userId, page, list); await held.check(userId); }, changed: async (userId, id, at) => { await held.changed(userId, id, at); await week?.changed(userId, id, at); }, offered: async (userId, page) => { const now = page.house && await comments.show(userId, page); return now && now.on && now.ready ? now.word : ""; }, store, graph, photo, film, clips, aiLog, pictures, write, reply, randomId, clock, log });
  // The post plan (post-week.mjs): DanzStak's own accounts first. DanzStak's own Page has none: Sigmund runs that one from Admin.
  const week = remind && createPostWeek({ stopped, held: async userId => { await store.put(HOLDERS, `U#${userId}`, {}); await held.check(userId); }, store, remind, posts, pictures, write, tell: tellMember, reply, randomId, clock, log }), planning = async userId => Boolean(week) && (isHouse(userId) || await isOwner(userId));
  const pageOf = async (userId, app) => { const kept = await store.get(userId, PAGE_KEY); if (!kept?.token) return null; try { return { id: kept.id, name: kept.name, house: houseName(kept.name) && await isOwner(userId), token: unseal(kept.token, app.tokenKey, userId), ...(kept.instagram ? { instagram: kept.instagram } : {}), ...(kept.messages ? { messages: true } : {}), ...(kept.sure ? { sure: true } : {}) }; } catch { return null; } };
  // Whose Page is it? (owner 28 Dec 2026: "sigmund i think is getting me and danzstak mixed up": a band's account was connected to DanzStak's Page, and the
  // makeover put the band's words there.) A Page whose name has none of the member's acts in it waits for their own yes, once. No press kit: nothing to compare.
  const plain = value => text(value).normalize("NFKD").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  async function whose(userId, page) {
    if (!page || page.house || page.sure && !wrongPage(page)) return null; const name = plain(page.name), names = (await acts(userId)).map(text).filter(plain); if (!wrongPage(page) && !names.length || names.some(act => { const other = plain(act); return name === other || Math.min(name.length, other.length) > 2 && (name.includes(other) || other.includes(name)); })) return null;
    return { page: page.name, band: (names[0] || "").slice(0, 120) };
  }
  // What Take back needs is kept for each Page by itself, for 30 days: connecting another Page doesn't lose the way back. Disconnect deletes it, as the
  // Privacy page says, so the screen offers Take back first.
  const undoKey = page => `${UNDO_KEY}#${page.id}`, undosOf = async userId => (await store.list(userId, UNDO_KEY)).map(({ key, value }) => ({ key, old: value }));
  const undoOf = async (userId, page) => { let mine = null; for (const item of await undosOf(userId)) if (!(item.old.until > clock())) await store.take(userId, item.key); else if (page && item.old.page === page.id && (!mine || item.key !== UNDO_KEY)) mine = item; return mine; };

  // One Stop (posts-held.mjs): the laptop's Stop, "this isn't the band" and a lockdown reach what waits at Facebook and Instagram too.
  const held = createPostsHeld({ store, posts, week, instagram, stopped, clock, log, undoRows: undosOf, reach: async userId => { const app = await keys(userId), page = app && await pageOf(userId, app); return page ? { page, app, call: (path, options = {}) => graph(path, { app, token: page.token, ...options }) } : null; } });

  async function connect(event) {
    const userId = await authenticate(event); if (!userId) return go("https://api.danzstak.com/auth/login?next=%2Ffacebook-page.html"); const app = await keys(userId); if (!app) return go(HOME);
    const asked = event.queryStringParameters || {}; return go(await dialog(userId, app, { instagram: asked.instagram === "1", messages: asked.messages === "1" }));
  }
  // Facebook's sign-in, for this member only and for ten minutes. fresh: they said yes to clearing what they ticked before.
  async function dialog(userId, app, { instagram = false, messages = false, fresh = false } = {}) {
    const state = randomId() + randomId(); await store.put(userId, STATE_KEY, { state: hash(state), until: clock() + TEN_MINUTES, ...(instagram ? { instagram } : {}), ...(messages ? { messages } : {}), ...(fresh ? { fresh } : {}) });
    return `${DIALOG}?${new URLSearchParams({ client_id: app.appId, redirect_uri: CALLBACK, state, response_type: "code", scope: [...SCOPES, ...(instagram ? IG_SCOPES : []), ...(messages ? [MESSAGE_SCOPE] : [])].join(","), auth_type: "rerequest" })}`;
  }
  // A Page that a business owns can be missing from that list although the member ticked it (Meta since v17, unless the app may manage the whole business, which
  // Sigmund never asks for). The sign-in itself says which Pages were ticked; those are read one by one. What can't be read stays out; only numbers are logged.
  async function ticked(app, token, listed) {
    let login = null; // null: Facebook didn't answer. "": it answered, but not whose.
    try {
      const data = await tokenOf(app, token); login = loginOf(data); const scopes = Array.isArray(data?.granular_scopes) ? data.granular_scopes : [];
      const ids = [...new Set(scopes.filter(item => ["pages_show_list", "pages_manage_posts"].includes(item?.scope)).flatMap(item => Array.isArray(item.target_ids) ? item.target_ids : []).map(String))].filter(id => /^\d{1,30}$/.test(id) && !listed.some(page => page?.id === id)).slice(0, 10);
      const more = (await Promise.all(ids.map(id => graph(`/${id}`, { app, token, params: { fields: "id,name,access_token" } }).catch(() => null)))).filter(page => page?.access_token);
      log("facebook pages", { listed: listed.length, ticked: ids.length, read: more.length }); return { more, login };
    } catch (error) { log("facebook pages not checked", { code: Number(error?.code) || 0 }); return { more: [], login }; }
  }
  const tokenOf = async (app, token) => (await graph("/debug_token", { app, token: `${app.appId}|${app.appSecret}`, params: { input_token: token } })).data, loginOf = data => /^\d{1,40}$/.test(String(data?.user_id ?? "")) ? hash(`login ${data.user_id}`) : "";
  // One Facebook login, several acts (owner 28 Dec 2026: "Danzstak has it own business dashboard"; Eroticon hangs on the same login). A sign-in ends the keys the other
  // accounts got from that login, so each of them gets its own Page's new key here. Only the Page it had already, only when it was ticked again. Gives back the names it didn't get.
  async function renew(userId, app, login, usable, talks) {
    const lost = [];
    for (const { key, value } of await store.list(LOGINS, "U#")) {
      const other = key.slice(2); if (value?.login !== login || other === userId) continue;
      const { messages, ...kept } = await store.get(other, PAGE_KEY) || {}; if (!kept.token) continue;
      const page = usable.find(item => item.id === kept.id); if (!page) { lost.push(kept.name); continue; }
      await store.put(other, PAGE_KEY, { ...kept, token: seal(page.access_token, app.tokenKey, other), ...(messages && talks(page) ? { messages: true } : {}) });
    }
    return [...new Set(lost)].slice(0, 5);
  }
  async function callback(event) {
    const said = event.queryStringParameters || {}, userId = await authenticate(event), back = how => go(`${HOME}?facebook=${how}`); if (!userId) return back("signin");
    const asked = await store.take(userId, STATE_KEY), app = await keys(userId); if (!app || !asked || asked.until < clock() || !said.state || hash(said.state) !== asked.state) return back("failed"); if (said.error || !said.code) return back("cancelled");
    try {
      const first = await graph("/oauth/access_token", { params: { client_id: app.appId, redirect_uri: CALLBACK, client_secret: app.appSecret, code: said.code } });
      const long = await graph("/oauth/access_token", { params: { grant_type: "fb_exchange_token", client_id: app.appId, client_secret: app.appSecret, fb_exchange_token: first.access_token } });
      // Facebook gives back the Pages ticked the first time and doesn't ask about the others (owner 28 Dec 2026: "i should be able to log all the way in and select the
      // account"). Taking the permission back makes the next sign-in the first one again (Meta's reference, "Permissions", deleting). It ends every connection made with
      // that Facebook login, so it happens only after the button that says so, and what is kept here goes with it.
      if (asked.fresh) { await graph("/me/permissions", { method: "DELETE", app, token: long.access_token }); for (const key of [PAGE_KEY, PLAN_KEY, POSTS_KEY]) await store.take(userId, key); return go(await dialog(userId, app, { instagram: asked.instagram, messages: asked.messages })); }
      const { data: listed = [] } = await graph("/me/accounts", { app, token: long.access_token, params: { fields: "id,name,access_token,tasks", limit: "50" } }), { more, login } = await ticked(app, long.access_token, listed), data = [...listed, ...more];
      // Private messages only when Facebook itself says they were allowed.
      const allowed = (await graph("/me/permissions", { app, token: long.access_token }).catch(() => ({}))).data, granted = Array.isArray(allowed) && allowed.some(item => item?.permission === MESSAGE_SCOPE && item.status === "granted"), talks = page => granted && (!Array.isArray(page.tasks) || page.tasks.includes("MESSAGING"));
      const usable = data.filter(page => /^\d{1,30}$/.test(page?.id) && page.access_token && (!Array.isArray(page.tasks) || page.tasks.includes("CREATE_CONTENT"))), lost = login ? await renew(userId, app, login, usable, talks) : [];
      const old = await store.get(userId, PAGE_KEY), pages = usable.map(page => ({ id: page.id, name: text(page.name).slice(0, 120), token: seal(page.access_token, app.tokenKey, userId), ...(asked.instagram || old?.id === page.id && (old.instagram || old.wanted) ? { wanted: true } : {}), ...(talks(page) ? { messages: true } : {}), ...(old?.id === page.id && old.sure ? { sure: true } : {}), ...(login === null ? {} : { login }), ...(lost.length ? { lost } : {}) }));
      if (!pages.length) return back("nopage"); if (login) await store.put(LOGINS, `U#${userId}`, { login }); await store.take(userId, PLAN_KEY); await store.take(userId, POSTS_KEY);
      // The person's own key is dropped here: only the chosen Page's is kept.
      if (pages.length === 1) { await store.put(userId, PAGE_KEY, pages[0]); return back("connected"); }
      // One login runs several Pages (owner 28 Dec 2026: "it should now that this is sigmund for the eroticon account"): the one that carries this band's name is
      // taken without asking. The owner's own account runs DanzStak's Page beside others, so there he asks.
      const names = await isOwner(userId) ? [] : (await acts(userId).catch(() => [])).map(plain).filter(Boolean), own = pages.filter(page => names.includes(plain(page.name)));
      if (own.length === 1) { await store.put(userId, PAGE_KEY, own[0]); return back("connected"); }
      await store.put(userId, PAGE_KEY, { choices: pages, until: clock() + TEN_MINUTES }); return back("pick");
    } catch (error) { log("facebook not connected", { code: Number(error?.code) || 0 }); return back("failed"); }
  }

  async function status(userId, app) {
    const kept = await store.get(userId, PAGE_KEY), voice = cleanVoice((await store.get(userId, VOICE_KEY))?.text), owner = await isOwner(userId); if (kept?.choices) return kept.until > clock() ? { available: true, choices: kept.choices.map(({ id, name }) => ({ id, name })), owner } : { available: true, owner };
    // The Instagram account linked to that Page, looked up until there is one.
    if (kept?.token && app && kept.wanted && !kept.instagram) { const page = await pageOf(userId, app), found = page && (await graph(`/${page.id}`, { app, token: page.token, params: { fields: "instagram_business_account{id,username}" } }).catch(error => { log("instagram not found", { code: Number(error?.code) || 0 }); return {}; })).instagram_business_account; if (/^\d{1,30}$/.test(found?.id || "")) { kept.instagram = { id: found.id, name: text(found.username).slice(0, 60) }; await store.put(userId, PAGE_KEY, kept); } }
    const mine = kept?.token && app ? await pageOf(userId, app) : null;
    // Connected before logins were kept: asked once, and only kept when Facebook says whose it is.
    if (mine && kept.login === undefined) try { kept.login = loginOf(await tokenOf(app, mine.token)); log("facebook login", { known: Boolean(kept.login) }); await store.put(userId, PAGE_KEY, kept); if (kept.login) await store.put(LOGINS, `U#${userId}`, { login: kept.login }); } catch (error) { log("facebook login not read", { code: Number(error?.code) || 0 }); }
    const undo = await undoOf(userId, mine), check = await whose(userId, mine);
    return { available: true, owner, ...(kept?.token && app ? { page: { name: kept.name, ...(kept.lost?.length ? { lost: kept.lost } : {}), ...(check ? { check } : {}), ...(houseName(kept.name) && owner ? { house: true } : voice ? { voice } : {}), ...(kept.instagram ? { instagram: { name: kept.instagram.name } } : owner ? { addInstagram: kept.wanted ? "unlinked" : "ask" } : {}), ...(!(houseName(kept.name) && owner) && await planning(userId) ? { week: true } : {}) } } : {}), ...(undo ? { undo: true } : {}), ...(mine ? await heldState(userId) : {}) };
  }
  const heldState = async userId => { const [list, ask, still] = await Promise.all([held.list(userId), held.waiting(userId), stopped(userId)]); return { ...(list.length || ask ? { held: { list, ask: still ? 0 : ask } } : {}), ...(still ? { stopped: true } : {}) }; };
  async function look(event, userId, app, body, language) {
    const page = await pageOf(userId, app); if (!page) return reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true });
    const picked = aimsOf(body.goals ?? body.goal), goals = page.house ? ["gigs", ...picked.filter(one => !["gigs", "move"].includes(one))] : picked.filter(one => one !== "gigs"), goal = goals[0] || "", epk = page.house ? "" : body.epk; // DanzStak's own Page is always Sigmund's voice, never a band's
    const [now, feed, mails, reach] = await Promise.all([graph(`/${page.id}`, { app, token: page.token, params: { fields: "about,description,website" } }), graph(`/${page.id}/feed`, { app, token: page.token, params: { fields: "id,message,created_time,from", limit: "50" } }), graph(`/${page.id}`, { app, token: page.token, params: { fields: "emails" } }).catch(() => null), epk ? contact(userId, epk).catch(() => null) : null]);
    const posts = Array.isArray(feed.data) ? feed.data : [], own = posts.filter(post => post?.from?.id === page.id && text(post.message));
    const seen = [`Page name: ${page.name}`, `The line under the name: ${text(now.about) || "(empty)"}`, `About: ${text(now.description).slice(0, 2500) || "(empty)"}`, now.website ? `Website: ${text(now.website).slice(0, 200)}` : "Website: (empty)", "Newest posts:", ...own.slice(0, 10).map(post => `${String(post.created_time).slice(0, 10)}: ${text(post.message).slice(0, 250)}`)].join("\n").slice(0, 6000);
    const out = await write(event, userId, { page: { goal, goals, epk, voice: page.house ? "" : cleanVoice((await store.get(userId, VOICE_KEY))?.text), now: seen, want: body.want }, files: [], language }), found = JSON.parse(out.body); if (out.statusCode !== 200) return out;
    const before = { about: text(now.about), description: text(now.description) }, changes = found.pieces.filter(piece => page.house || ["intro", "about"].includes(piece.id)).map(piece => { const id = piece.id === "intro" ? "about" : piece.id === "about" ? "description" : piece.id; return { id, text: page.house ? sayDates(piece.text) : piece.text, ...(id in before ? { before: before[id] } : { on: LATER[id] ? new Date(clock() + LATER[id] * DAY).toISOString() : "" }) }; }), empty = [], doubles = doublesOf(posts, page.id), plan = randomId();
    // The website and the email only where the Page has none, and only from the press kit the member picked.
    if (reach && !text(now.website) && SHAPE.website.test(text(reach.website))) empty.push({ id: "website", text: text(reach.website), before: before.website = "" });
    if (reach && mails && !(mails.emails || []).some(text) && SHAPE.email.test(text(reach.email))) empty.push({ id: "email", text: text(reach.email), before: before.email = "" });
    changes.splice(changes.filter(change => "before" in change).length, 0, ...empty);
    const links = (reach?.links || []).map(text).filter(link => SHAPE.website.test(link) && link !== text(now.website) && !/^https:\/\/([\w-]+\.)*(facebook\.com|fb\.com|fb\.me)(\/|$)/i.test(link)).slice(0, 12);
    await store.put(userId, PLAN_KEY, { plan, page: page.id, goal: goal === "gigs" ? "gigs" : "", before, changes: changes.map(({ id }) => id), doubles: doubles.map(({ id }) => id), until: clock() + HOUR });
    return reply(event, 200, { plan, page: { name: page.name }, first: found.first, works: found.works, fixes: found.fixes, changes, links, doubles, asksLeftToday: found.asksLeftToday });
  }
  // After the member's Yes: only what was listed, only once. Words first, then posts, then the doubles.
  async function apply(event, userId, app, body) {
    const changes = Array.isArray(body.changes) ? body.changes : [], remove = Array.isArray(body.remove) ? [...new Set(body.remove)] : []; const kept = await store.get(userId, PLAN_KEY), page = await pageOf(userId, app);
    if (!page) return reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true }); if (!kept || kept.plan !== body.plan || kept.until < clock() || kept.page !== page.id) return reply(event, 409, { error: "This list is old. Look at your Page again first." });
    if (!changes.length && !remove.length || changes.some(change => !kept.changes.includes(change?.id) || !text(change.text) || [...text(change.text)].length > WORDS[change.id]) || new Set(changes.map(change => change.id)).size !== changes.length || remove.some(id => !kept.doubles.includes(id))) return reply(event, 400, { error: "Check the words: one is empty or too long." });
    if (changes.some(change => SHAPE[change.id] && !SHAPE[change.id].test(text(change.text)))) return reply(event, 400, { error: "Check the website and the email: one isn't complete." });
    if (wrongPage(page)) return reply(event, 409, { error: WRONG_PAGE }); if (!await store.take(userId, PLAN_KEY)) return reply(event, 409, { error: "This list is old. Look at your Page again first." });
    // His words on the Page say so; the short line under the name has no room for it, so the About next to it carries it.
    if (aiLog) for (const change of changes) if (!["about", "website", "email"].includes(change.id)) change.text = await aiLog.label(userId, change.text);
    const fresh = changes.filter(change => !(change.id in kept.before)), cards = kept.goal === "gigs" ? await nextCards(store, userId, fresh.length, { now: clock() }) : [], cardOf = change => cards[fresh.indexOf(change)] || GIG_CARD;
    const done = [], up = [], undo = { page: page.id, posts: [], until: clock() + 30 * DAY }, ends = clock() + 20000, call = (path, options) => graph(path, { app, token: page.token, ...options });
    const run = async (id, work) => { if (clock() > ends) { done.push({ id, ok: false }); return; } try { await work(); done.push({ id, ok: true, ...(LATER[id] ? { on: new Date(clock() + LATER[id] * DAY).toISOString() } : {}) }); } catch (error) { log("facebook change refused", { what: /^\d/.test(id) ? "remove" : id, code: Number(error?.code) || 0 }); done.push({ id, ok: false, ...(error?.code === 190 ? { reconnect: true } : {}) }); } };
    for (const change of changes) {
      if (change.id in kept.before) await run(change.id, async () => { await call(`/${page.id}`, { method: "POST", params: fieldParams(change.id, text(change.text)) }); undo[change.id] = kept.before[change.id]; (undo.wrote ||= {})[change.id] = text(change.text); });
      else await run(change.id, async () => { const later = LATER[change.id], made = await call(`/${page.id}/feed`, { method: "POST", params: { message: text(change.text), ...(kept.goal === "gigs" ? { link: cardOf(change) } : {}), ...(later ? { published: "false", scheduled_publish_time: String(Math.floor(clock() / 1000) + later * 86400) } : {}) } }); if (made.id) undo.posts.push(String(made.id)); if (made.id && later) up.push({ id: String(made.id), text: text(change.text), at: (Math.floor(clock() / 1000) + later * 86400) * 1000, link: kept.goal === "gigs" ? cardOf(change) : "" }); });
    }
    for (let at = 0; at < remove.length; at += 4) await Promise.all(remove.slice(at, at + 4).map(id => run(id, () => call(`/${id}`, { method: "DELETE" }))));
    if (undo.posts.length || FIELDS.some(field => field in undo)) await store.put(userId, undoKey(page), undo); await held.note(userId, page, up); await held.check(userId);
    return reply(event, 200, { done, undo: Boolean(undo.posts.length || FIELDS.some(field => field in undo)) });
  }
  // The words as they were, and the posts he put up taken down. A post that was deleted can't come back. What Facebook didn't take back stays for another
  // try, and a post that is still there is named by its own address.
  async function undo(event, userId, app) {
    const page = await pageOf(userId, app), found = await undoOf(userId, page), old = found && await store.take(userId, found.key); if (!old) return reply(event, 409, { error: "There is nothing to take back." });
    const left = { page: old.page, posts: [], until: old.until }, call = async (path, options, missed) => { try { await graph(path, { app, token: page.token, ...options }); } catch (error) { log("facebook change not taken back", { code: Number(error?.code) || 0 }); missed(); } };
    // Another account can work on the same Page (28 Dec 2026: a band's and DanzStak's own). Words that aren't the ones he wrote any more, or that nobody can say so
    // about, stay as they are: putting the older ones back would undo somebody else's work.
    const fields = FIELDS.filter(field => field in old), there = fields.length ? await graph(`/${page.id}`, { app, token: page.token, params: { fields: fields.map(field => field === "email" ? "emails" : field).join(",") } }).catch(async error => { await store.put(userId, undoKey(page), old); throw error; }) : {}, same = field => old.wrote && field in old.wrote && text(field === "email" ? there.emails?.[0] : there[field]) === text(old.wrote[field]), kept = fields.filter(field => !same(field)); if (old.wrote) left.wrote = old.wrote;
    for (const field of fields) if (same(field)) await call(`/${page.id}`, { method: "POST", params: fieldParams(field, old[field]) }, () => { left[field] = old[field]; }); for (const id of old.posts) if (!await store.take(userId, HELD + id)) await call(`/${id}`, { method: "DELETE" }, () => left.posts.push(id));
    const failed = left.posts.length + FIELDS.filter(field => field in left).length; if (failed) await store.put(userId, undoKey(page), left); return reply(event, 200, { failed, ...(kept.length ? { kept: kept.length } : {}), ...(left.posts.length ? { posts: left.posts.map(id => `https://www.facebook.com/${id}`) } : {}) });
  }

  async function handle(event, method, path) {
    if (method === "GET" && path === "/facebook/connect") return connect(event); if (method === "GET" && path === "/facebook/callback") return callback(event);
    if (method === "GET" && path.startsWith("/facebook/picture/")) { const bytes = await instagram.picture(path.slice(18)).catch(() => null); return bytes ? { statusCode: 200, headers: { "content-type": "image/jpeg", "cache-control": "no-store", "x-robots-tag": "noindex" }, body: Buffer.from(bytes).toString("base64"), isBase64Encoded: true } : { statusCode: 404, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: '{"error":"Not found."}' }; }
    if (method !== "POST" || path !== "/sigmund/chat") return null;
    let body; try { body = JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}"); } catch { return null; } const ask = body?.facebook; if (!ask || typeof ask !== "object") return null;
    if (!allowedOrigin(event.headers?.origin || event.headers?.Origin)) return reply(event, 403, { error: "Forbidden origin" }); const userId = await authenticate(event); if (!userId) return reply(event, 401, { error: "Authentication required." });
    if (ask.action === "disconnect") { await instagram.forget(userId); await comments.forget(userId); await ownPage?.forget(userId); await week?.forget(userId); await held.forget(userId); for (const key of [PAGE_KEY, PLAN_KEY, POSTS_KEY, STATE_KEY, VOICE_KEY, WROTE_KEY, CARDS_KEY, ...(await undosOf(userId)).map(item => item.key)]) await store.take(userId, key); await store.take(LOGINS, `U#${userId}`); return reply(event, 200, { available: Boolean(await keys(userId)) }); }
    const app = await keys(userId); if (!app) return reply(event, 200, { available: false });
    // Asked before anything is started, so a list of posts never stops halfway.
    const shut = ["apply", "undo", "schedule", "move"].includes(ask.action) || ask.action === "held" && ask.do === "back" || ask.action === "commenters" && ask.on === true || ask.action === "week" && ask.do === "yes" ? await closed(body.language) : ""; if (shut) return reply(event, 503, { error: shut, code: "LOCKDOWN" });
    try {
      if (ask.action === "status") return reply(event, 200, await status(userId, app));
      if (ask.action === "pick") { const kept = await store.get(userId, PAGE_KEY), page = kept?.until > clock() && kept.choices?.find(item => item.id === ask.id); if (!page) return reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true }); await store.put(userId, PAGE_KEY, page); return reply(event, 200, await status(userId, app)); }
      // Clears what was ticked at Facebook and asks again. Asked for on the page itself, never by a link from somewhere else, and not while posts wait on the Page.
      if (ask.action === "fresh") { const kept = await store.get(userId, PAGE_KEY); if (await held.planned(userId)) return reply(event, 409, { error: "Posts are still planned on this Page. Press Stop on the Sigmund Server page first, so I take them off. Then try again." }); return reply(event, 200, { url: await dialog(userId, app, { fresh: true, instagram: Boolean(kept?.instagram || kept?.wanted), messages: Boolean(kept?.messages) }) }); }
      if (ask.action === "sure") { const kept = await store.get(userId, PAGE_KEY); if (!kept?.token) return reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true }); if (houseName(kept.name) && !await isOwner(userId)) return reply(event, 409, { error: WRONG_PAGE, reconnect: true }); await store.put(userId, PAGE_KEY, { ...kept, sure: true }); return reply(event, 200, await status(userId, app)); }
      // Stopped: nothing new goes out. Planning, writing and taking back go on.
      if ((["apply", "schedule", "move"].includes(ask.action) || ask.action === "held" && ask.do === "back" || ask.action === "week" && ask.do === "yes") && await stopped(userId)) return reply(event, 423, { error: "I'm stopped, so I post nothing. Start me again on the Sigmund Server page.", code: "STOPPED" });
      if (ask.action === "held") { let told = {}; if (ask.do === "back") told = await held.putBack(event, userId, body.language, String(ask.id || "")); else if (ask.do === "leave") await held.leave(userId); else if (ask.do === "delete") await held.drop(userId, String(ask.id || "")); else return reply(event, 400, { error: "Unknown action." }); return reply(event, 200, { ...await status(userId, app), ...told }); }
      // What he put up that is up now, and one of them off again: always by the member's own tap, also while he is stopped.
      if (ask.action === "ups") return reply(event, 200, { ups: await held.ups(userId) });
      if (ask.action === "down") { const how = await held.takeDown(userId, String(ask.id || "")); return reply(event, how === "gone" ? 200 : 409, how === "gone" ? { gone: true } : { error: "Facebook didn't take that post down. Delete it on Facebook." }); }
      // Nothing is read for him, planned or changed on a Page that may be somebody else's. Taking back, moving and disconnecting always work.
      if (["look", "apply", "plan", "schedule"].includes(ask.action) || ask.action === "week" && ["set", "next", "write", "yes"].includes(ask.do)) { const check = await whose(userId, await pageOf(userId, app)); if (check) return reply(event, 409, { error: "Is this the right Page? Open Your Facebook Page on DanzStak and answer there first.", check }); }
      if (ask.action === "commenters") {
        const page = await pageOf(userId, app); if (!page) return reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true }); if (!page.house) return reply(event, 403, { error: "This is for DanzStak's own Page." });
        const wrong = "on" in ask ? await comments.set(userId, page, ask) : ""; return wrong ? reply(event, 400, { error: wrong }) : reply(event, 200, { commenters: await comments.show(userId, page) });
      }
      // One person's post answered (sigmund-answer.mjs): DanzStak's owners only, so nobody else's account pitches it.
      if (ask.action === "answer") { if (!await isOwner(userId)) return reply(event, 403, { error: "This is for DanzStak's own Page." }); const out = await write(event, userId, { answer: { post: String(ask.post ?? "").slice(0, 4000) }, language: body.language }); return reply(event, out.statusCode, JSON.parse(out.body)); }
      if (ask.action === "look") return await look(event, userId, app, ask, body.language); if (ask.action === "apply") return await apply(event, userId, app, ask); if (ask.action === "undo") return await undo(event, userId, app);
      if (ask.action === "week") { if (!await planning(userId)) return reply(event, 403, { error: "The post plan isn't open yet." }); const page = await pageOf(userId, app); if (!page || page.house) return reply(event, 409, { error: page ? "Sigmund runs DanzStak's own Page from Admin." : "Connect your Facebook Page first.", ...(page ? {} : { reconnect: true }) }); return await week.handle(event, userId, app, page, (path, options = {}) => graph(path, { app, token: page.token, ...options }), ask, body.language); }
      if (POST_ACTIONS.includes(ask.action)) { const page = await pageOf(userId, app); return page ? await posts(event, userId, app, page, ask, body.language) : reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true }); }
      return reply(event, 400, { error: "Unknown action." });
    } catch (error) { log("facebook failed", { action: ["week", "answer", "commenters", "look", "apply", "undo", "pick", "sure", "fresh", "held", "ups", "down", "status", ...POST_ACTIONS].includes(ask.action) ? ask.action : "other", code: Number(error?.code) || 0 }); return error?.code === 190 ? reply(event, 409, { error: "Connect your Facebook Page first.", reconnect: true }) : reply(event, 502, { error: "Facebook didn't answer. Nothing more was changed. Try again." }); }
  }
  return { handle, hold: held.hold, holdAll: held.all, waiting: held.waiting, story: held.story, putBack: (event, userId, language) => held.putBack(event, userId, language), leave: held.leave, instagram: instagram.run, comments: comments.run, ...(week ? { reminders: async options => await closed("en") ? 0 : week.run(options) } : {}), ...(ownPage ? { ownPage: ownPage.run, ownPageDesk: ownPage.handle } : {}) };
}
