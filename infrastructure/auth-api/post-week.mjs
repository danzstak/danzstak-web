// The post plan (owner 2026-12-27: "i user should be able to tell sigmund it wants 3-5 posts a week on facebook"; "sigmund should ask do i make the post or
// you"; docs/tasks/90-sigmund-post-plan.md part 1). How many a week and who makes them, the week as cards, one Yes for each post, one reminder the day before.
//   { facebook: { action: "week", do } }: show, set (the plan, and its first week), next (another week), who, write, photo (what goes with it), yes, back, made, skip, hold, on
// One row for the plan and one for each card, with the member's own records, so Delete my account and Disconnect take them. Facebook holds a post after its Yes.
import { createHash } from "node:crypto";
import { LATEST, PHOTO_FIRST, POST_WORDS, SOONEST, momentOf, validZone } from "./sigmund-posts.mjs";
import { aim, countsFrom } from "./sigmund-week.mjs";
import { TODO_TYPE } from "./sigmund-surroundings.mjs";

export const WEEK_KEY = "FACEBOOK#WEEK", CARD = "FACEBOOK#CARD#", YES = "FACEBOOK#CARDYES#", WEEK_PLACE = "facebook-page.html#week", SENDING = 30000;
export const WEEK_DOES = Object.freeze(["show", "set", "next", "who", "write", "photo", "yes", "back", "made", "skip", "hold", "on"]);
const DAY = 86400000, KEEP = 45 * DAY, WHO = ["sigmund", "band", "each"], S = value => ({ S: String(value) }), text = value => String(value ?? "").trim(), one = (value, most) => text(value).replace(/\s+/g, " ").slice(0, most), CREDIT = { en: "Photo", it: "Foto", fr: "Photo", es: "Foto" };
const SAYS = {
  photo: { en: "Tomorrow's post is about {topic}. Send me a photo for it.", it: "Il post di domani parla di {topic}. Mandami una foto.", fr: "La publication de demain parle de {topic}. Envoie-moi une photo.", es: "La publicación de mañana es sobre {topic}. Mándame una foto." },
  ready: { en: "Tomorrow's post is written. It waits for your Yes.", it: "Il post di domani è scritto. Aspetta il tuo Sì.", fr: "La publication de demain est écrite. Elle attend ton Oui.", es: "La publicación de mañana está escrita. Espera tu Sí." },
  band: { en: "Tomorrow you post. An idea: {topic}.", it: "Domani tocca a te pubblicare. Un'idea: {topic}.", fr: "Demain, c'est toi qui publies. Une idée : {topic}.", es: "Mañana publicas tú. Una idea: {topic}." },
  next: { en: "Your week of posts is done. Shall we plan the next one?", it: "La tua settimana di post è finita. Prepariamo la prossima?", fr: "Ta semaine de publications est finie. On prépare la suivante ?", es: "Tu semana de publicaciones terminó. ¿Planeamos la siguiente?" }
};
// One line in the member's own bell, and from there on their devices. The same reminder can't be there twice.
export function weekNotice({ tableName, email, language, kind, topic = "", key, at }) {
  const address = text(email).toLowerCase(); if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return null;
  return { TableName: tableName, Item: { userEmail: S(address), eventId: S(`${TODO_TYPE}#post#${createHash("sha256").update(key).digest("hex").slice(0, 16)}`), type: S(TODO_TYPE), title: S((SAYS[kind][language] || SAYS[kind].en).replace("{topic}", topic)), place: S(WEEK_PLACE), createdAt: S(at), read: { BOOL: false }, expiresAt: { N: String(Math.floor(Date.parse(at) / 1000) + 14 * 86400) } }, ConditionExpression: "attribute_not_exists(eventId)" };
}
// That many days before a moment, at 11 in the morning on the member's clock.
export function morningBefore(at, zone, days = 1) { const day = new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(at)); return momentOf(new Date(Date.parse(`${day}T12:00:00Z`) - days * DAY).toISOString().slice(0, 10), "11:00", zone); }

// posts: facebook-posts.mjs (one post put up, one taken off, what the Page says). remind: { put({ at, userId, id }), take(key), due(iso) }. tell(userId, { kind, topic, key }).
export function createPostWeek({ store, remind, stopped = async () => false, held = async () => {}, posts, pictures, write, tell, reply, randomId, clock, log }) {
  const iso = at => new Date(at).toISOString(), cardsOf = async userId => (await store.list(userId, CARD)).map(({ key, value }) => ({ id: key.slice(CARD.length), ...value })).sort((a, b) => a.at.localeCompare(b.at));
  const keep = (userId, { id, ...card }) => store.put(userId, CARD + id, card), arm = (userId, id) => store.put(userId, YES + id, { ready: true });
  const later = async (userId, card, zone) => { await remind.take(card.due); const at = morningBefore(card.at, zone); card.due = at > clock() ? await remind.put({ at: iso(at), userId, id: card.id }) : ""; };
  const drop = async (userId, card) => { await remind.take(card.due); await store.take(userId, YES + card.id); await store.take(userId, CARD + card.id); };
  const seen = ({ id, at, topic, shot, ask, who, state, text: words = "", said = "", credit = "", facts = "", file = "", held = false }) => ({ id, at, topic, shot, ask, who, state, text: words, said, credit, facts, photo: Boolean(file), ...(held ? { held } : {}), past: Date.parse(at) < clock() });
  async function show(event, userId, page, more = {}) {
    const plan = await store.get(userId, WEEK_KEY); if (!plan || plan.page !== page.id) return reply(event, 200, { plan: null, cards: [], ...more });
    const cards = (await cardsOf(userId)).filter(card => card.page === page.id && Date.parse(card.at) > clock() - 2 * DAY);
    return reply(event, 200, { plan: { facebook: plan.facebook || null, instagram: plan.instagram || null, who: plan.who, point: plan.point, said: plan.said, say: plan.say, held: plan.held === true, ...(await stopped(userId) ? { stopped: true } : {}) }, instagramReady: Boolean(page.instagram), cards: cards.map(seen), ...more });
  }
  // What people did under his older posts of this plan: counts only, once the plan is two weeks old.
  async function answered(userId, page, call, plan) {
    if (!plan.since || clock() - Date.parse(plan.since) < 14 * DAY) return ""; const up = (await cardsOf(userId)).filter(card => card.page === page.id && card.state === "up" && card.post && Date.parse(card.at) < clock() - DAY).slice(-10);
    const rows = await Promise.all(up.map(async card => { try { const got = await call(`/${card.post}`, { params: { fields: "reactions.limit(0).summary(true),comments.limit(0).summary(true)" } }), n = part => Number(got[part]?.summary?.total_count); return Number.isInteger(n("reactions")) && Number.isInteger(n("comments")) ? `${card.at.slice(0, 10)}, ${card.topic}: ${n("reactions")} reactions, ${n("comments")} comments` : ""; } catch { return ""; } }));
    const told = rows.filter(Boolean); return told.length >= 3 ? told.join("\n") : "";
  }
  // The plan is kept first, so a week he couldn't think up doesn't lose it. Then the week: what is on Facebook already stays, the cards nobody said Yes to go.
  async function week(event, userId, page, call, plan, language) {
    if (!plan.facebook) return show(event, userId, page);
    const [now, told] = await Promise.all([posts.seenOf(userId, page, call), answered(userId, page, call, plan)]), out = await write(event, userId, { week: { count: aim(plan.facebook), low: plan.facebook.low, now, zone: plan.zone, point: plan.point, answered: told }, language }), found = JSON.parse(out.body); if (out.statusCode !== 200) return out;
    for (const card of await cardsOf(userId)) if (Date.parse(card.at) < clock() - KEEP || !["up", "made"].includes(card.state) || card.page !== page.id) await drop(userId, card);
    for (const [at, idea] of found.ideas.entries()) { const card = { id: randomId(), page: page.id, ...idea, who: plan.who === "each" ? at % 2 ? "band" : "sigmund" : plan.who, state: "open" }; await later(userId, card, plan.zone); await keep(userId, card); }
    await remind.take(plan.due); const last = found.ideas.at(-1); plan.due = last ? await remind.put({ at: iso(Date.parse(last.at) + 2 * 3600000), userId, id: "week" }) : ""; plan.say = found.say; plan.since ||= iso(clock()); plan.held = false; await store.put(userId, WEEK_KEY, plan);
    return show(event, userId, page, { asksLeftToday: found.asksLeftToday });
  }
  async function set(event, userId, page, call, body, language) {
    const said = one(body.said, 200), counts = countsFrom(said); if (!counts) return reply(event, 400, { error: "How many a week? Write a number, like 3." });
    if (!WHO.includes(body.who)) return reply(event, 400, { error: "Who makes them, you or me?" }); if (!validZone(body.zone)) return reply(event, 400, { error: "Unknown time zone." });
    const old = await store.get(userId, WEEK_KEY), plan = { page: page.id, ...counts, who: body.who, point: one(body.point, 300), said, zone: body.zone, language, say: "", ...(old?.page === page.id ? { since: old.since, due: old.due } : {}) }; await store.put(userId, WEEK_KEY, plan);
    return week(event, userId, page, call, plan, language);
  }
  async function words(event, userId, page, call, plan, card, body, language) {
    if (card.who !== "sigmund" || card.state === "up") return reply(event, 409, { error: "This card has changed. Open it again." }); const file = body.keep === true ? card.file || "" : text(body.file), facts = one(body.facts, 500), credit = one(body.credit, 80), change = card.text ? one(body.change, 200) : "", day = new Intl.DateTimeFormat("en-GB", { timeZone: plan.zone, weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(card.at));
    // Media first (owner 28 Dec 2026): a photo, or "words only" with something they told him. Without either he asks, and spends no question.
    const stuck = async say => reply(event, 200, { ...JSON.parse((await show(event, userId, page)).body), stuck: { id: card.id, say } });
    if (!file && body.wordsOnly !== true) return stuck(PHOTO_FIRST[language] || PHOTO_FIRST.en); if (!file && facts.length < 3 && !change) return stuck("");
    const ask = `Exactly one post, about ${card.topic}. It goes up on ${day}.${change ? ` They read this: "${text(card.text).slice(0, 300)}" and want it changed: ${change}` : ""} ${card.ask && facts ? `You asked them: ${card.ask} They said: ${facts}` : facts ? `They told you: ${facts}` : "They told you nothing more, so leave out what you don't know."}${plan.point ? ` What the week leads to: ${plan.point}` : ""}`.slice(0, 1000);
    const out = await write(event, userId, { posts: { want: ask, now: await posts.seenOf(userId, page, call), zone: plan.zone, house: false, instagram: false, wordsOnly: !file, voice: await posts.voiceOf(userId) }, files: file ? [file] : [], language }), found = JSON.parse(out.body); if (out.statusCode !== 200) return out;
    const post = found.posts[0]; if (!post) return reply(event, 200, { ...JSON.parse((await show(event, userId, page)).body), stuck: { id: card.id, say: found.say }, asksLeftToday: found.asksLeftToday });
    delete card.held; Object.assign(card, { state: "ready", text: `${post.text}${file && credit ? `\n\n${CREDIT[language] || CREDIT.en}: ${credit}` : ""}`.slice(0, POST_WORDS), said: found.say, facts, credit, file }); await keep(userId, card); await arm(userId, card.id); return show(event, userId, page, { asksLeftToday: found.asksLeftToday });
  }
  // Was it put up by a Yes that never got its answer? Facebook's own list says, and once its time has gone by the Page itself.
  const going = card => !card.unsure && card.sent > clock() - SENDING; // another tap is sending it this moment: it is left alone, and its Yes isn't opened again
  async function find(userId, page, call, card) {
    if (going(card)) return false;
    let there = (await posts.coming(page, call)).find(post => post.text === text(card.text)); if (!there && Date.parse(card.at) < clock() + SOONEST) { const { data } = await call(`/${page.id}/feed`, { params: { fields: "id,message,created_time", limit: "25" } }), up = (Array.isArray(data) ? data : []).find(post => text(post.message) === text(card.text)); if (up) there = { id: up.id, at: card.at }; }
    delete card.unsure; delete card.sent; if (there) { Object.assign(card, { state: "up", post: there.id, at: there.at }); delete card.held; await remind.take(card.due); card.due = ""; } await keep(userId, card); if (!there) await arm(userId, card.id); return Boolean(there);
  }
  // Puts one card up → "" when it is there, or why not. No answer at all, not even about what is there: its Yes stays out, so nothing can send it twice.
  async function send(event, userId, page, call, card, language, app) {
    delete card.held; card.sent = clock(); await keep(userId, card); const out = await posts.one(event, userId, page, call, { text: card.text, at: card.at, picture: card.file ? 1 : 0 }, card.file, language, app), got = JSON.parse(out.body), done = got.done?.[0]; delete card.sent;
    if (!done?.ok) { if (done && !got.coming && !done.reconnect) { card.unsure = true; await keep(userId, card); return { why: "unsure" }; } await keep(userId, card); await arm(userId, card.id); return { why: done?.reconnect ? "reconnect" : done ? "refused" : "other", out }; }
    Object.assign(card, { state: "up", post: done.post || "" }); await remind.take(card.due); card.due = ""; await keep(userId, card); await held(userId); return { why: "" };
  }
  // One Yes puts up one post, once: whoever takes the card's own Yes out sends it.
  async function yes(event, userId, page, call, plan, card, body, language, app) {
    const said = posts.label ? await posts.label(userId, body.text, language) : text(body.text), at = Date.parse(body.at); if (card.state !== "ready") return reply(event, 409, { error: "This card has changed. Open it again." });
    if (!said || [...said].length > POST_WORDS) return reply(event, 400, { error: "Check the words: one is empty or too long." }); if (!(at >= clock() + SOONEST && at <= clock() + LATEST)) return reply(event, 400, { error: "Facebook takes a post 10 minutes to 30 days ahead. Pick another time." });
    if (!await store.take(userId, YES + card.id)) { if (!await find(userId, page, call, card)) return reply(event, 409, { error: "That didn't go through. Try once more." }); await held(userId); return show(event, userId, page); }
    Object.assign(card, { text: said, at: iso(at) }); const { why, out } = await send(event, userId, page, call, card, language, app); // the words he looks for are the ones that go
    if (why === "unsure") return reply(event, 502, { error: "Facebook didn't answer, so I don't know if that post is there. Tap Yes again: I look first." });
    if (why) return out.statusCode === 200 ? reply(event, why === "reconnect" ? 409 : 502, { error: why === "reconnect" ? "Connect your Facebook Page first." : "Facebook didn't take that post. Your words are still here. Try again.", ...(why === "reconnect" ? { reconnect: true } : {}) }) : out;
    return show(event, userId, page);
  }
  // Stopped (posts-held.mjs): what is up and still to come goes back on its card, marked, and comes back only when the member says so.
  async function holdUp(userId, page, call, { deadline }) {
    const plan = await store.get(userId, WEEK_KEY), ids = []; let failed = false; if (!plan) return { failed, ids };
    for (const card of await cardsOf(userId)) if (card.page === page.id && Date.parse(card.at) > clock() && (card.state === "up" || card.unsure)) { if (card.post) ids.push(card.post); if (clock() > deadline) { failed = true; continue; } try { if (card.unsure) { if (!await find(userId, page, call, card)) continue; ids.push(card.post); } card.held = true; await back(userId, page, call, plan, card); } catch (error) { failed = true; log("post not held", { code: Number(error?.code) || 0 }); } }
    return { failed, ids };
  }
  // This member's cards that wait at Facebook, or may.
  const planned = async userId => (await cardsOf(userId)).filter(card => Date.parse(card.at) > clock() && (card.state === "up" || card.unsure)).length;
  const marked = async (userId, page) => (await cardsOf(userId)).filter(card => card.page === page.id && card.held && card.state === "ready"), waiting = async (userId, page) => (await marked(userId, page)).length, leave = async (userId, page) => { for (const card of await marked(userId, page)) { delete card.held; await keep(userId, card); } };
  async function putBack(event, userId, page, call, language, app) {
    const told = { back: 0, late: 0, failed: 0 }; for (const card of await marked(userId, page)) { if (!(Date.parse(card.at) > clock() + SOONEST)) { delete card.held; await keep(userId, card); told.late += 1; continue; } if (!await store.take(userId, YES + card.id)) { const fresh = await store.get(userId, CARD + card.id); if (!fresh || fresh.state !== "ready" || going(fresh)) continue; if (await find(userId, page, call, card)) told.back += 1; else told.failed += 1; continue; } const { why } = await send(event, userId, page, call, card, language, app); if (why === "") told.back += 1; else { if (why !== "unsure") { card.held = true; await keep(userId, card); } told.failed += 1; } } return told;
  }
  // Moved or taken off in Coming up: the card says so too.
  async function changed(userId, post, at) { const card = (await cardsOf(userId)).find(item => item.state === "up" && item.post === post); if (!card) return; if (at) { card.at = at; await keep(userId, card); return; } const plan = await store.get(userId, WEEK_KEY); Object.assign(card, { state: "ready", post: "" }); if (plan) await later(userId, card, plan.zone); await keep(userId, card); await arm(userId, card.id); }
  // Off Facebook again, and back on the card with its words.
  async function back(userId, page, call, plan, card) {
    if (card.state !== "up" || Date.parse(card.at) < clock()) return false; const there = (await posts.coming(page, call)).find(post => post.id === card.post || !card.post && post.text === text(card.text));
    if (there) await call(`/${there.id}`, { method: "DELETE" }); Object.assign(card, { state: "ready", post: "" }); await later(userId, card, plan.zone); await keep(userId, card); await arm(userId, card.id); return true;
  }
  async function handle(event, userId, app, page, call, body, language) {
    const does = body.do; if (!WEEK_DOES.includes(does)) return reply(event, 400, { error: "Unknown action." }); if (does === "show") return show(event, userId, page); if (does === "set") return set(event, userId, page, call, body, language);
    const plan = await store.get(userId, WEEK_KEY); if (!plan || plan.page !== page.id) return reply(event, 409, { error: "Make a plan first." }); if (does === "next") return week(event, userId, page, call, plan, language);
    if (does === "hold") { let left = 0; for (const card of await cardsOf(userId)) if (card.page === page.id && card.state === "up" && Date.parse(card.at) > clock()) await back(userId, page, call, plan, card).catch(error => { log("post not held", { code: Number(error?.code) || 0 }); left += 1; }); plan.held = true; await store.put(userId, WEEK_KEY, plan); return show(event, userId, page, { left }); }
    if (does === "on") { plan.held = false; await store.put(userId, WEEK_KEY, plan); return show(event, userId, page); }
    const kept = /^[\w-]{1,64}$/.test(body.id || "") ? await store.get(userId, CARD + body.id) : null, card = kept && { id: body.id, ...kept }; if (!card || card.page !== page.id) return reply(event, 409, { error: "This card has changed. Open it again." });
    if (card.unsure && does !== "yes" && does !== "photo" && await find(userId, page, call, card)) return reply(event, 409, { error: "This card has changed. Open it again." });
    if (does === "write") return words(event, userId, page, call, plan, card, body, language); if (does === "yes") return yes(event, userId, page, call, plan, card, body, language, app);
    if (does === "photo") { const read = card.file ? await pictures(userId, [card.file], language) : null, file = read?.files?.[0]; return file?.type?.startsWith("image/") && file.bytes.length < 4e6 ? reply(event, 200, { photo: `data:${file.type};base64,${Buffer.from(file.bytes).toString("base64")}` }) : reply(event, 409, { error: "That photo can't be opened. Send it again." }); }
    if (does === "back") return await back(userId, page, call, plan, card) ? show(event, userId, page) : reply(event, 409, { error: "That post isn't scheduled any more." });
    if (card.state === "up") return reply(event, 409, { error: "This card has changed. Open it again." });
    if (does === "skip") { await drop(userId, card); return show(event, userId, page); } if (does === "made") { await remind.take(card.due); Object.assign(card, { state: "made", due: "" }); await keep(userId, card); return show(event, userId, page); }
    Object.assign(card, { who: card.who === "band" ? "sigmund" : "band", state: "open" }); await keep(userId, card); return show(event, userId, page);
  }
  async function forget(userId) { const plan = await store.take(userId, WEEK_KEY); if (plan?.due) await remind.take(plan.due); for (const card of await cardsOf(userId)) await drop(userId, card); }
  // Each hour: whoever's morning it is hears once about tomorrow's post. Nothing while they hold their posts, nothing about one that is up, never twice.
  async function run({ deadline = clock() + 5000 } = {}) {
    let told = 0; for (const item of await remind.due(iso(clock()))) {
      if (clock() > deadline) break; if (!await remind.take(item.key)) continue; const plan = await store.get(item.userId, WEEK_KEY); if (!plan || plan.held || await stopped(item.userId)) continue;
      try {
        if (item.id === "week") { if (plan.due === item.key) { await tell(item.userId, { kind: "next", key: `week#${item.key}` }); told += 1; } continue; }
        const card = await store.get(item.userId, CARD + item.id); if (!card || card.due !== item.key || !["open", "ready"].includes(card.state) || Date.parse(card.at) < clock()) continue;
        await tell(item.userId, { kind: card.who === "band" ? "band" : card.state === "ready" ? "ready" : "photo", topic: card.topic, key: item.id }); told += 1;
      } catch (error) { log("post reminder not told", { reason: error?.name || "Error" }); }
    }
    return told;
  }
  const told = async (userId, page) => (await cardsOf(userId)).filter(card => card.page === page.id && card.state === "up" && card.post).map(card => ({ id: card.post, text: card.text, at: card.at }));
  const gone = async (userId, post) => { for (const card of await cardsOf(userId)) if (card.post === post) await drop(userId, card); };
  return { told, gone, planned, handle, forget, run, holdUp, waiting, leave, putBack, changed };
}
