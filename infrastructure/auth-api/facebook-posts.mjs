// Scheduled posts on the member's connected Facebook Page (docs/tasks/72-facebook-page.md part 3). Meta's guides, read 26 Dec 2026
// (developers.facebook.com/docs/pages-api/posts, .../graph-api/reference/page/scheduled_posts, .../page/photos, .../page-post): Facebook holds the post
// and puts it up itself; "between 10 minutes and 30 days"; a scheduled post's photo goes up first with published=false and temporary=true; "An app can
// only update a Page post if the post was made using that app".
// A post can go to the linked Instagram account too, or only there (where: facebook, instagram, both): instagram-posts.mjs keeps and sends that one.
//   { facebook: { action } }: plan (writes, changes nothing), schedule (after the Yes, once), coming, move, cancel, voice (how the member sounds: theirs to change or empty)
import { fitsInstagram } from "./instagram-posts.mjs";
import { pastOf, WROTE_KEPT, WROTE_KEY } from "./sigmund-imagination.mjs";
import { VOICE_KEY, VOICE_MOST, cleanVoice } from "./sigmund-voice.mjs";
import { LATEST, PHOTO_OR_TYPED, POSTS_MOST, POST_WORDS, SOONEST, validZone, wordsOnly, sayDates } from "./sigmund-posts.mjs";

export const POSTS_KEY = "FACEBOOK#POSTS", GIG_CARD = "https://danzstak.com/gigs.html?src=facebook";
export const POST_ACTIONS = Object.freeze(["plan", "schedule", "coming", "move", "cancel", "voice"]);
// DanzStak's own Page: its name says so and one of DanzStak's owners connected it. A Page of that name on another account is nobody special.
export const houseName = name => /\bdanzstak\b/i.test(String(name || ""));
// One Page, one voice (owner, 30 Dec 2026: a band's old posts came up "on the danzstak page and not the eroticon page"): on a Page of that name nobody but its owner's DanzStak voice posts.
export const wrongPage = page => houseName(page?.name) && page.house !== true, WRONG_PAGE = "This is DanzStak's own Page, so your band's posts don't go here. Connect your band's Page.";
// The pictures under DanzStak's own posts (owner, 30 Dec 2026: "it posted the same thing twice"): each page has its own card with the logo. The one that wasn't
// used for longest comes next, so none is back before the others have had their turn.
export const CARDS_KEY = "FACEBOOK#CARDS", HOUSE_CARDS = Object.freeze({ call: Object.freeze(["gigs", "dj-gigs", "how-to-get-booked", "find-venues-for-bands"]), subject: Object.freeze(["how-to-make-an-epk", "epk-builder", "plan-a-band-tour", "sell-band-merch", "music-business-network"]) });
const cardLink = name => name === "gigs" ? GIG_CARD : `https://danzstak.com/${name}.html?src=facebook`;
export async function nextCards(store, userId, count, { kind = "call", now }) {
  const used = { ...((await store.get(userId, CARDS_KEY))?.used || {}) }, out = []; for (let turn = 0; turn < count; turn += 1) { const name = [...HOUSE_CARDS[kind]].sort((a, b) => (used[a] || 0) - (used[b] || 0))[0]; used[name] = now + turn; out.push(cardLink(name)); }
  if (count) await store.put(userId, CARDS_KEY, { used }); return out;
}
const HOUR = 3600000, text = value => String(value ?? "").trim(), OLD = "This list is old. Ask Sigmund again.", NO_PICTURE = "Instagram needs a picture on every post.", TIME = "Facebook takes a post 10 minutes to 30 days ahead. Pick another time.";

// graph and photo are Meta's calls (facebook-connect.mjs); pictures(userId, keys, language) → the member's own checked uploads.
export function createPosts({ instagram, made = async () => {}, changed = async () => {}, offered = async () => "", store, graph, photo, film = null, clips = null, aiLog = null, pictures, write, reply, randomId, clock, log }) {
  const moment = value => { const at = typeof value === "number" || /^\d+$/.test(value || "") ? Number(value) * 1000 : Date.parse(value || ""); return Number.isFinite(at) ? at : 0; };
  const inTime = at => at >= clock() + SOONEST && at <= clock() + LATEST;
  async function all(userId, page, call) { const [there, here] = await Promise.all([coming(page, call), instagram.coming(userId, page)]); return [...there, ...here].sort((a, b) => a.at.localeCompare(b.at)); }
  async function coming(page, call) {
    const { data } = await call(`/${page.id}/scheduled_posts`, { params: { fields: "id,message,scheduled_publish_time", limit: "100" } });
    return (Array.isArray(data) ? data : []).filter(post => /^[\d_]{3,80}$/.test(post?.id || "")).map(post => ({ id: post.id, text: text(post.message).slice(0, POST_WORDS), at: moment(post.scheduled_publish_time) })).filter(post => post.at).sort((a, b) => a.at - b.at).map(post => ({ ...post, at: new Date(post.at).toISOString() }));
  }
  const voiceOf = async userId => cleanVoice((await store.get(userId, VOICE_KEY))?.text);
  async function voice(event, userId, page, body) {
    if (page.house) return reply(event, 400, { error: "This Page has Sigmund's own voice." }); if (typeof body.text !== "string" || body.text.length > VOICE_MOST) return reply(event, 400, { error: "That's too long. Keep it to the main point." });
    const said = cleanVoice(body.text); if (said) await store.put(userId, VOICE_KEY, { text: said }); else await store.take(userId, VOICE_KEY); return reply(event, 200, { voice: said });
  }
  // What his writing goes by: the Page's own words, its newest posts and what is already waiting.
  async function seenOf(userId, page, call) {
    const [now, feed, later] = await Promise.all([call(`/${page.id}`, { params: { fields: "about,description" } }), call(`/${page.id}/feed`, { params: { fields: "message,created_time,from", limit: "15" } }), all(userId, page, call)]), own = (Array.isArray(feed.data) ? feed.data : []).filter(post => post?.from?.id === page.id && text(post.message)).slice(0, 8);
    return [`Page name: ${page.name}`, `The line under the name: ${text(now.about) || "(empty)"}`, `About: ${text(now.description).slice(0, 1500) || "(empty)"}`, "Newest posts:", ...own.map(post => text(post.message).slice(0, 400)), "Already scheduled:", ...later.slice(0, 20).map(post => `${post.at}: ${post.text.slice(0, 120)}`)].join("\n").slice(0, 6000);
  }
  async function plan(event, userId, page, call, body, language) {
    if (!validZone(body.zone)) return reply(event, 400, { error: "Unknown time zone." }); const keys = Array.isArray(body.files) ? body.files.slice(0, 3).map(String) : [], house = page.house === true, bare = !house && !keys.length;
    // Media first: no photo and no "words only" gets one line back, and no question is spent.
    if (bare && !wordsOnly(body.want)) return reply(event, 200, { plan: "", say: PHOTO_OR_TYPED[language] || PHOTO_OR_TYPED.en, posts: [], voice: await voiceOf(userId), learned: false });
    const seen = await seenOf(userId, page, call), voice = house ? "" : await voiceOf(userId), wrote = house ? [] : ((await store.get(userId, WROTE_KEY))?.texts || []).map(text).slice(0, WROTE_KEPT);
    const out = await write(event, userId, { posts: { want: body.want, ...(Array.isArray(body.talk) ? { talk: body.talk.slice(-12) } : {}), ...(Array.isArray(body.about) ? { about: body.about } : {}), ...(typeof body.was === "string" ? { was: body.was.slice(0, 2000) } : {}), now: seen, ...(body.mayAsk === true && bare ? { mayAsk: true } : {}), had: house ? [] : [...wrote, ...pastOf(seen)], zone: body.zone, house, instagram: Boolean(page.instagram), voice, wordsOnly: bare, word: await offered(userId, page) }, files: keys, language }), found = JSON.parse(out.body); if (out.statusCode !== 200) return out;
    if (!house && !bare) found.posts = found.posts.filter(post => post.picture); if (house) for (const post of found.posts) post.text = sayDates(post.text);
    const learned = !house && !voice && cleanVoice(found.voice); if (learned) await store.put(userId, VOICE_KEY, { text: learned }); // kept once, then only the member changes it
    // What he wrote last, so that the next one doesn't open or end the same way; another try at the one on the table takes its place.
    if (!house && found.posts.length) await store.put(userId, WROTE_KEY, { texts: [...found.posts.map(post => post.text.slice(0, 600)), ...wrote.filter(old => old !== text(body.was))].slice(0, WROTE_KEPT) });
    const id = randomId(); if (found.posts.length && body.aside !== true) await store.put(userId, POSTS_KEY, { plan: id, page: page.id, count: found.posts.length, files: keys, until: clock() + HOUR });
    return reply(event, 200, { plan: id, say: found.say || (found.posts.length || house ? "" : PHOTO_OR_TYPED[language] || PHOTO_OR_TYPED.en), posts: found.posts, ...(house ? {} : { voice: voice || learned || "", learned: Boolean(learned) }), asksLeftToday: found.asksLeftToday });
  }
  // After the member's Yes: no more posts than he showed, once. A post Facebook didn't answer about is looked for before it is called not done, so
  // trying again can't put it up twice.
  // `own` is one card of the week (post-week.mjs), which keeps its own Yes and wants to know the post's number on Facebook.
  // What he wrote says so, also when the line was taken out (ai-label.mjs). From here on these are the words: what goes up, what is looked for and what is kept.
  const label = async (userId, words, language) => aiLog ? aiLog.label(userId, words, language) : text(words);
  async function schedule(event, userId, page, call, body, language, app, own = null) {
    if (wrongPage(page)) return reply(event, 409, { error: WRONG_PAGE });
    const posts = Array.isArray(body.posts) ? body.posts.map(post => ({ ...post })) : [], kept = own || await store.get(userId, POSTS_KEY); if (!kept || kept.plan !== body.plan || kept.until < clock() || kept.page !== page.id) return reply(event, 409, { error: OLD });
    if (!posts.length || posts.length > Math.min(kept.count, POSTS_MOST) || posts.some(post => !text(post?.text) || [...text(post.text)].length > POST_WORDS || !Number.isInteger(post.picture) || post.picture < 0 || post.picture > kept.files.length)) return reply(event, 400, { error: "Check the words: one is empty or too long." });
    if (posts.some(post => !inTime(Date.parse(post.at)))) return reply(event, 400, { error: TIME });
    const there = post => post.where !== "instagram", here = post => ["instagram", "both"].includes(post.where);
    if (posts.some(post => post.where !== undefined && !["facebook", "instagram", "both"].includes(post.where)) || posts.some(here) && !page.instagram) return reply(event, 400, { error: "Add your Instagram on DanzStak first." });
    if (posts.some(post => here(post) && !post.picture && !page.house)) return reply(event, 400, { error: NO_PICTURE });
    // A video from the laptop's folder (sigmund-files.mjs): one, on its own, to the Page.
    const video = posts.find(post => post.clip); let reel = null; if (video) { if (posts.length > 1 || video.picture || here(video)) return reply(event, 400, { error: "One video, one post, on the Page." }); reel = clips && await clips.read(userId, video.clip); if (!reel) return reply(event, 409, { error: OLD }); }
    let files = []; if (posts.some(post => post.picture)) { const loaded = await pictures(userId, kept.files, language); if (loaded.error) return reply(event, loaded.status || 400, { error: loaded.error }); files = loaded.files; }
    if (posts.some(post => here(post) && post.picture && !fitsInstagram(files[post.picture - 1]))) return reply(event, 400, { error: "Instagram can't take that picture. Add it again in Sigmund." });
    for (const post of posts) post.text = await label(userId, post.text, language);
    if (!own && !await store.take(userId, POSTS_KEY)) return reply(event, 409, { error: OLD });
    const keptFile = post => kept.files[post.picture - 1], ends = clock() + 18000, done = [];
    const cards = page.house ? await nextCards(store, userId, posts.filter(post => !post.picture && !post.clip && there(post)).length, { now: clock() }) : [], cardOf = post => cards[posts.filter(one => !one.picture && !one.clip && there(one)).indexOf(post)] || GIG_CARD;
    const one = async (post, index) => {
      const at = Math.floor(Date.parse(post.at) / 1000), message = text(post.text), told = { index, ok: false, at: post.at }; if (!there(post)) return;
      try {
        if (clock() > ends) { done.push(told); return; }
        if (post.clip) { const put = await film({ page, app, file: reel, params: { description: message, published: "false", scheduled_publish_time: String(at) } }); done.push({ ...told, ok: true, post: String(put.id) }); return; }
        const params = { message, published: "false", scheduled_publish_time: String(at), unpublished_content_type: "SCHEDULED" };
        if (post.picture) params["attached_media[0]"] = JSON.stringify({ media_fbid: String((await photo(`/${page.id}/photos`, { token: page.token, app, file: files[post.picture - 1], params: { published: "false", temporary: "true" } })).id) });
        else if (page.house || own?.link) params.link = page.house ? cardOf(post) : own.link; // DanzStak's own posts always show the logo: the card carries it, a picture has it on it
        const put = await call(`/${page.id}/feed`, { method: "POST", params }); done.push({ ...told, ok: true, post: String(put.id || "") });
      } catch (error) { log("facebook post not scheduled", { picture: Boolean(post.picture), video: Boolean(post.clip), code: Number(error?.code) || 0 }); if (post.clip && !Number(error?.code)) told.unsure = true; // no answer: it may be there, so it isn't offered again
        done.push({ ...told, ...(error?.code === 190 ? { reconnect: true } : {}) }); }
    };
    for (let at = 0; at < posts.length; at += 4) await Promise.all(posts.slice(at, at + 4).map((post, index) => one(post, at + index)));
    let later = await coming(page, call).catch(() => null);
    for (const item of done) if (!item.ok) { const there = later?.find(post => post.text === text(posts[item.index].text) && Math.abs(Date.parse(post.at) - Date.parse(item.at)) < 60000); if (there) { item.ok = true; item.post = there.id; } }
    if (video && later && done[0]?.ok) { const there = later.find(post => post.text === text(video.text) && Math.abs(Date.parse(post.at) - Date.parse(video.at)) < 60000); if (there) done[0].post = there.id; } // the post it lies in, once Facebook lists it
    // What went up is noted, so Stop can take it off and put it back; and a Stop pressed meanwhile counts (posts-held.mjs).
    const up = done.filter(item => item.ok && item.post).map(item => ({ id: item.post, text: posts[item.index].text, at: item.at, file: posts[item.index].picture ? keptFile(posts[item.index]) : "", link: page.house && !posts[item.index].picture ? cardOf(posts[item.index]) : "", ...(posts[item.index].clip ? { clip: posts[item.index].clip, name: String(reel?.name || "") } : {}) })); if (video && up.length) await clips.used(userId, video.clip, video.at); if (!own) for (const item of done) delete item.post;
    // Then Instagram, on DanzStak's own list. One that missed says where, so only that place is tried again.
    for (const [index, post] of posts.entries()) if (here(post)) {
      const ok = await instagram.schedule(userId, page, { text: text(post.text), at: post.at, file: post.picture ? keptFile(post) : "", house: page.house === true }).catch(error => { log("instagram post not kept", { reason: error?.name || "Error" }); return false; });
      const told = done.find(item => item.index === index); if (!told) done.push({ index, ok, at: post.at, ...(ok ? {} : { missed: "instagram" }) }); else if (!ok) { told.missed = told.ok ? "instagram" : "both"; told.ok = false; } else if (!told.ok) told.missed = "facebook";
    }
    if (aiLog) for (const item of done) if (item.ok) await aiLog.out(userId, { place: here(posts[item.index]) ? there(posts[item.index]) ? "facebook+instagram" : "instagram" : "facebook", words: posts[item.index].text });
    if (!own) await made(userId, page, up); if (later) later = await all(userId, page, call).catch(() => null);
    const missed = done.filter(item => !item.ok).length, again = missed && later && !own && !done.some(item => item.unsure) ? randomId() : ""; if (again) await store.put(userId, POSTS_KEY, { ...kept, plan: again, count: missed });
    return reply(event, 200, { done: done.sort((a, b) => a.index - b.index), ...(again ? { plan: again } : {}), ...(later ? { coming: later } : {}) });
  }
  // One post on Facebook's own list of what is coming. The rest stays as it is.
  async function change(event, userId, page, call, body) {
    if (String(body.id).startsWith("ig_")) {
      if (body.action === "move" && !inTime(Date.parse(body.at))) return reply(event, 400, { error: TIME }); const why = await instagram.change(userId, page, body), list = await all(userId, page, call);
      return why ? reply(event, 409, { error: why === "gone" ? "That post isn't scheduled any more." : "That post is going up now. Look at Instagram.", coming: list }) : reply(event, 200, { coming: list });
    }
    const more = await instagram.coming(userId, page), withMore = list => [...list, ...more].sort((a, b) => a.at.localeCompare(b.at));
    const later = await coming(page, call), post = later.find(item => item.id === body.id); if (!post) return reply(event, 409, { error: "That post isn't scheduled any more.", coming: withMore(later) });
    const at = Date.parse(body.at); if (body.action === "move" && !inTime(at)) return reply(event, 400, { error: TIME });
    try { await call(`/${post.id}`, body.action === "move" ? { method: "POST", params: { scheduled_publish_time: String(Math.floor(at / 1000)) } } : { method: "DELETE" }); }
    catch (error) { if (error?.code === 190) throw error; log("facebook post not changed", { action: body.action, code: Number(error?.code) || 0 }); return reply(event, 409, { error: "Facebook didn't let Sigmund change that post. Change it on Facebook.", coming: withMore(later) }); }
    await changed(userId, post.id, body.action === "move" ? new Date(at).toISOString() : "");
    return reply(event, 200, { coming: withMore(await coming(page, call).catch(() => body.action === "move" ? later.map(item => item.id === post.id ? { ...item, at: new Date(at).toISOString() } : item) : later.filter(item => item.id !== post.id))) });
  }
  const one = (event, userId, page, call, post, file, language, app, link = "") => { const files = file ? [file] : []; return schedule(event, userId, page, call, { plan: "card", posts: [post] }, language, app, { plan: "card", page: page.id, count: 1, files, link, until: clock() + HOUR }); };
  return Object.assign(async (event, userId, app, page, body, language) => {
    const call = (path, options = {}) => graph(path, { app, token: page.token, ...options });
    if (body.action === "plan") return plan(event, userId, page, call, body, language); if (body.action === "schedule") return schedule(event, userId, page, call, body, language, app);
    // One post he wrote while they were away (sigmund-jobs.mjs) is on the table now: its own number for its own Yes, nothing written anew.
    if (body.action === "hold") { const files = Array.isArray(body.files) ? body.files.slice(0, 1).map(String).filter(Boolean) : [], id = randomId(); await store.put(userId, POSTS_KEY, { plan: id, page: page.id, count: 1, files, until: clock() + HOUR }); return reply(event, 200, { plan: id }); }
    if (body.action === "voice") return voice(event, userId, page, body);
    if (body.action === "coming") return reply(event, 200, { coming: await all(userId, page, call) }); return change(event, userId, page, call, body);
  }, { label, coming, one, seenOf, voiceOf });
}
