// What Sigmund's window on the laptop may ask for (docs/tasks/92-sigmund-window.md; owner 28 Dec 2026: "Build this window"). His first job there is the week
// of posts, the same one the member has on DanzStak (post-week.mjs), and a talk with him. Nothing else: no other Facebook action has a way in from a laptop.
//   POST /machine/work { do: show | set | next | who | write | picture | yes | back | made | skip | page | photo | say, ... }  (sigmund-machine.mjs lets it in)
// Every rule of the week stays where it is: a photo first, one Yes for one post, Stop, the right Page. This only passes it on for the laptop's own band.
import { PAGES } from "./sigmund-opens.mjs";
import { cleanFilm } from "./sigmund-film.mjs";
import { cleanHad, farAway, findWho, hadLine, placeOnly, spelled } from "./sigmund-tell.mjs";
import { cleanStory, STORY_LONGEST, STORY_SHORTEST } from "./sigmund-story.mjs";
import { POST_MOST, isPicture, isSong, songsOf, titleOf } from "./sigmund-files.mjs";
import { mayUse } from "./sigmund-vinyl.mjs";
import { cleanPress, missingOf, pageOf, storyOf } from "./sigmund-press.mjs";
import { HIDDEN, hideSecrets } from "./sigmund-safety.mjs";
export const WEEK_WORK = Object.freeze(["show", "set", "next", "who", "write", "picture", "yes", "back", "made", "skip"]), WORK = Object.freeze([...WEEK_WORK, "page", "photo", "say", "flyer", "put", "due", "drawn", "flyer-show", "flyer-no", "turn", "clip", "opened", "off", "press-save", "press-state", "press-signal", "film-state", "board", "song", "story", "tell-send", "jobs", "job-show", "job-skip", "job-done", "job-again", "jobs-stop"]);
export const LOOKS = Object.freeze(["show", "page", "picture", "due", "flyer-show", "clip", "opened", "press-state", "film-state", "board", "jobs", "job-show"]); // may be asked while he is stopped or closed
export const DOES = Object.freeze({ write: "wrote", yes: "posted", back: "took_back", put: "posted", drawn: "flyer", "press-signal": "signal", off: "took_back" }), PHOTO_MOST = 3 * 1024 * 1024;
const GIVEN = ["id", "text", "at", "facts", "credit", "file", "keep", "wordsOnly", "change", "said", "who", "point", "zone"];

// The pages behind an answer, for buttons under it on the phone: the form he found first, then what he used. Https only, three at most.
export function pagesOf(data) {
  const list = [...(data.form ? [{ title: "", url: data.form }] : []), ...(Array.isArray(data.sources) ? data.sources : []), ...(Array.isArray(data.cards) ? data.cards : [])], seen = new Set(), out = [];
  for (const one of list) { let url; try { url = new URL(String(one?.url || "")); } catch { continue; } if (url.protocol !== "https:" || seen.has(url.href)) continue; seen.add(url.href); out.push({ title: String(one.title || list.find(other => other.title && other.url === one.url)?.title || "").replace(/\s+/g, " ").trim().slice(0, 80), url: url.href }); if (out.length === 3) break; }
  return out;
}

// What the one who writes is asked for one post. What was said before it goes beside this, not in it.
// A video they named is enough for a post on DanzStak: when the writer still has none, the song or record its file is named for and the act, nothing else ("" when it names neither).
const saysIn = name => String(name || "").split("/").pop().replace(/\.[a-z0-9]+$/i, "").split(" + ").map(part => part.replace(/(?: \d+s)+$/i, "").replace(/^\d{1,2} (?=\D)/, "").trim()).filter(part => part && !/logo$/i.test(part)); // no length, no logo, no track number: those are how he names files, no news
export const namedFor = (name, songs = [], act = "") => { const parts = saysIn(name), low = value => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim(), song = parts.map(part => songs.map(one => /\.[a-z0-9]{2,4}$/i.test(one) ? titleOf(one) : String(one)).find(one => low(one) && low(part).replace(/^\d+ /, "") === low(one))).find(Boolean); return song ? `${song}.${act ? `\n${act}.` : ""}` : ""; };
export const wantOf = ({ said, clip = null, file = "", now = "" }) => ["One post.", clip ? `Words only, no photo: a video goes with it. You can't see the video, so don't say what is in it, and never ask them what it shows or where to watch it: it is posted with your words. When they say nothing about it, the act's name and the song or record its file name gives are enough, in one short line. A file name with + in it (\"red-door + 01 Glass Teeth\") says which picture and which song were put together, never that the song is on that record: name the song alone, and its record only when they or their press kit say it. ${saysIn(clip.name).length ? `Its file is named for: ${saysIn(clip.name).join(", ")}.` : "Its file name says nothing about it."} A file name they typed only picks the video: its length, its logo and its ending never stand in the post.` : file ? "It goes with this picture." : "Words only, no photo.", `What they typed: ${clip ? String(said).split(clip.name.split("/").pop()).join(saysIn(clip.name).join(", ") || "this video") : said}`, "Write the post in the language they typed that in, whatever language you were told before; only when they ask for another one, in that.", now ? `Your last words for it: ${now}\nChange them the way they say. When they turn it down ("whats this", "that's not what I asked"), those words were wrong: write another post, shorter and clearly different, with the news and its day only.` : "", "Use only what stands here, what they said before it and what is on the picture. Every day, place and phone number exactly as it stands there."].filter(Boolean).join("\n");

// The lines of the story on the table, for the one who reads what they type.
const storyOn = story => story && Array.isArray(story.scenes) ? `${story.scenes.map((one, i) => `${i + 1}. ${String(one?.words || "").slice(0, 80)}`).join(" ")} (${Number(story.seconds) || 0} seconds)`.slice(0, 900) : "";
// facebook(event), chat(event): the two handlers DanzStak's pages use. as(userId): an event only this server can make. sign: the member's own upload. put: the file to it.
// A message to one person, as the page hands it back: whom, the words, and whether it went out already.
// "Trash the Oakley one": the posts that hold a word they typed, when that says which. A word that stands in all of them, or in none, says nothing.
const wordsIn = value => new Set(String(value || "").toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []);
export function meant(said, posts) {
  const typed = wordsIn(said), held = posts.map(post => wordsIn(post.text)), telling = [...typed].filter(word => { const n = held.filter(words => words.has(word)).length; return n && n < posts.length; }), points = held.map(words => telling.filter(word => words.has(word)).length), most = Math.max(0, ...points);
  return most ? posts.filter((post, at) => points[at] === most) : [];
}

export function createSigmundBench({ facebook, chat, as, sign, put, flyers = null, notOurs = null, shelf = null, opens = null, press = null, film = null, vinyl = null, release = null, shows = async () => [], signal = null, home = null, tells = null, band = null, jobs = null, isOwner = async () => false, clock = Date.now, log = () => {} }) {
  const read = out => { try { return { status: out.statusCode, data: JSON.parse(out.body || "{}") }; } catch { return { status: 502, data: {} }; } };
  // A video to make or change on the laptop. What is missing comes back as one thing to say; a song waits until they said once that it is their own (part 3e).
  async function reel(userId, want) {
    const music = want.song !== undefined; if (!film || !await film.ready(userId, music)) return { app: true, music }; if (music && !want.song) return { nosong: true }; if (want.length) return { long: true };
    const song = want.song ? titleOf(want.song) : ""; if (song && !want.ours && !await film.own(userId, want.song)) return { mine: song, wish: want }; if (song && want.ours) await film.keep(userId, want.song);
    return { making: await film.ask(userId, want), ...(song ? { song, start: !want.from } : {}) };
  }
  // Songs kept to vinyl aren't his to pick, unless the band's own lines name the track (sigmund-vinyl.mjs). When that can't be read, he picks none.
  const typed = (said, talk) => [said, ...(Array.isArray(talk) ? talk : []).filter(line => line?.me === true).map(line => String(line.text || ""))].join("\n");
  const kept = userId => vinyl ? vinyl.names(userId).catch(error => { log("the vinyl list wasn't read", { reason: error?.name || "Error" }); return null; }) : [], allowed = (songs, marks, words) => marks ? mayUse(songs, marks, words) : [];
  // A video that tells something (sigmund-story.mjs). First the lines, for them to look at; the laptop gets them only after their tap. How long is asked once, when nobody ever said:
  // their words wait on the phone, and one tap on a length goes on from there.
  async function tale(userId, want, { said, talk, now, inside, ask }) {
    if (!film || !await film.ready(userId, false, true)) return { status: 200, data: { app: true, tale: true } }; const lately = await film.lately(userId), seconds = want.seconds || Number(now?.seconds) || (want.again ? lately[0]?.seconds : 0) || 0;
    if (!seconds) return { status: 200, data: { long: true, wish: { said, film: want } } }; if (seconds > STORY_LONGEST) return { status: 200, data: { far: true } }; const long = Math.max(STORY_SHORTEST, seconds), pictures = (inside || []).filter(one => isPicture(one.name) && !/(^|\/)screen\.png$/i.test(one.name)).slice(0, 60).map(one => one.name);
    const { status, data } = read(await chat({ ...ask({ story: { want: said, talk, seconds: long, now: now || null, again: want.again, photos: want.photos, quiet: want.quiet, song: want.wanted, songs: want.quiet ? [] : allowed(songsOf(inside), await kept(userId), typed(said, talk)), pictures: want.photos && want.names.length ? want.names : pictures, lately } }), fromDesk: true })); if (status !== 200) return { status, data };
    const { say, ...story } = data.story; return { status: 200, data: { answer: say, story: { ...story, seconds: long, shape: want.shape || now?.shape || "9:16", from: want.from, want: said.slice(0, 300) } } };
  }
  // A message to one person. A plain order goes out at once (owner, 29 Dec 2026: "my order is the yes"). It waits on the table when they only wondered, when two people fit, when a name is
  // only near, and when it brings bad news or something in it would be made up. → null: he answers in words instead.
  async function tell(userId, them, turn, { said, had, talk, zone, order, ask }) {
    const { name, step, place } = turn, on = data => ({ status: 200, data: { next: "tell", answer: "", ...data } }); if (step === "many") return on({ say: "many" }); if (step === "answered") return on({ came: await tells.answered(userId, them, name || had?.who.name || "") });
    const same = Boolean(had) && (!name || findWho(name, [had.who]).sure.length > 0), who = name || (same ? had.who.name : ""), waits = same && had.wait === true, at = place || (waits ? had.place : ""), far = farAway(at); if (!who && !far) return on({ who: true });
    // They only said where: there is nothing to write yet. Otherwise he writes while the people are looked up.
    const write = waits && placeOnly(said) ? { status: 200, data: { text: "", hold: "missing" } } : chat({ ...ask({ tell: { want: said, name: who, now: same && !had.out ? had.text : "", talk } }), fromDesk: true }).then(read);
    const [made, all] = await Promise.all([write, far ? [] : tells.people(them)]); if (made.status !== 200) return made; const { text, hold } = made.data; if (hold === "harm") return null; const kept_ = hold === "fee" ? { fee: true } : {}; if (far && text) return on({ cant: at, text, ...kept_ }); if (!all) return { status: 502, data: {} };
    const people = at && !far ? all.filter(one => one.way === at) : all, kept = same && people.find(one => one.id === had.who.id), { sure, near } = kept ? { sure: [kept], near: [] } : findWho(who, people), go = step === "order" && !hold;
    // No words yet: he asks, never makes them up (owner, 29 Dec 2026: "should have said ok, what do you want to say. and where to send the message"). What he knows already he doesn't ask.
    if (!text) { if (step !== "order") return null; if (!who) return on({ who: true }); if (!far && !sure.length && !near.length && !findWho(who, all).sure.length) return on({ none: who }); const where = at || await tells.wayOf(userId, sure); return on({ ...kept_, ask: { who: { id: "", name: sure.length === 1 ? sure[0].name : who }, place: where, places: where ? [] : [...new Set(sure.length ? sure.map(one => one.way) : ["danzstak"]), "instagram", "facebook"] } }); }
    if (!sure.length && at && findWho(who, all).sure.length) return on({ cant: at, text, ...kept_ }); // they are among their people, but not there
    if (sure.length !== 1) { const some = (sure.length ? sure : near).slice(0, 6).map(tells.shown); return on(some.length ? { ...kept_, pick: some, text: some.length === 1 ? spelled(text, who, some[0].name) : text, go } : { none: who }); }
    // An email goes out after they read it as it will go, and said yes to it (owner, 31 Dec 2026: "on letter and emails you the users needs a real approval", "hard consent").
    const read_ = sure[0].way !== "email" || same && !had.out && !had.wait && had.who.id === sure[0].id && had.text === text;
    if (!go || !read_) return on({ ...kept_, draft: { who: tells.shown(sure[0]), text } }); return on(await tells.send(userId, them, { id: sure[0].id, text, order, zone, among: people }));
  }
  // His talk in the window. The owner's own numbers never go to a laptop: DanzStak's account talks to him on DanzStak. door: how a message goes out from here, as this very account (index.mjs). What waits between them is kept with their account.
  async function spoken(userId, given, language, door, here = false) {
    if (!here && await isOwner(userId)) return { status: 403, data: { code: "THERE" } }; const told = given.question ? await tells.kept(userId).catch(() => null) : null;
    const { status, data } = read(await chat({ ...as(userId), body: JSON.stringify({ ...given, ...(told ? { told } : {}), language }), door })), { go = [], places = [], last = null } = data.tell || {};
    if (told || data.tell) await tells.keep(userId, last).catch(error => log("a waiting message wasn't kept", { reason: error?.name || "Error" }));
    return { status, data: { answer: String(data.answer || ""), ...(data.tell ? { tell: { go, places, wait: Boolean(last && !last.out) } } : {}), ...(data.error ? { error: data.error } : {}) } };
  }
  async function work(userId, body, here = false, them = null, aside = false) { // aside: one job of a list, done while nobody looks: nothing goes out, nothing takes the place of what lies between them. here: signed in on DanzStak itself, not a laptop's key
    const language = String(body.language || "en").slice(0, 2), ask = data => ({ ...as(userId), body: JSON.stringify({ ...data, language }) });
    if (WEEK_WORK.includes(body.do)) { const given = Object.fromEntries(GIVEN.filter(key => body[key] !== undefined).map(key => [key, body[key]])); return read(await facebook(ask({ facebook: { ...given, action: "week", do: body.do === "picture" ? "photo" : body.do } }))); }
    if (body.do === "page") { const { status, data } = read(await facebook(ask({ facebook: { action: "status" } }))); return { status, data: { available: data.available === true, page: data.page ? { name: String(data.page.name || ""), week: data.page.week === true, ...(data.page.instagram ? { instagram: true } : {}), ...(data.page.check ? { check: data.page.check } : {}) } : null } }; }
    if (body.do === "photo") {
      const bytes = typeof body.data === "string" && body.data.length <= PHOTO_MOST * 4 / 3 + 4 ? Buffer.from(body.data, "base64") : null; if (!bytes?.length || bytes.readUInt16BE(0) !== 0xffd8) return { status: 415, data: { code: "PHOTO" } };
      const { status, data } = await sign(userId, [{ type: "image/jpeg", size: bytes.length }], language), to = data.uploads?.[0]; if (status !== 200 || !to) return { status, data };
      try { await put(to.url, bytes); } catch (error) { log("a laptop's photo wasn't kept", { reason: error?.name || "Error" }); return { status: 502, data: {} }; } return { status: 200, data: { file: to.key } };
    }
    // Has the file from the Sigmund folder come? The phone asks until it has.
    if (body.do === "clip") return !here ? { status: 403, data: { code: "THERE" } } : { status: 200, data: shelf ? await shelf.clipState(userId, body.id) : { state: "gone" } };
    if (body.do === "opened") return !here ? { status: 403, data: { code: "THERE" } } : { status: 200, data: { state: opens ? await opens.state(userId, String(body.id || "")) : "gone" } };
    // The dashboard on the laptop (owner, 28 Dec 2026: "open to a dashboard"): what goes up next, the next shows, and a video he is making. A Page that doesn't answer hides nothing else.
    if (body.do === "board") {
      const soft = work => Promise.resolve().then(work).catch(() => null), today = new Date(clock() - 86400000).toISOString().slice(0, 10), [there, next, making] = await Promise.all([soft(() => facebook(ask({ facebook: { action: "coming" } }))), soft(() => shows(userId)), soft(() => film ? film.making(userId) : false)]), { status, data } = there ? read(there) : { status: 502, data: {} };
      return { status: 200, data: { coming: status === 200 && Array.isArray(data.coming) ? data.coming.filter(one => Date.parse(one.at) > clock()).slice(0, 20).map(({ at, text }) => ({ at, text: String(text || "").replace(/\s+/g, " ").trim().slice(0, 90) })) : null, shows: (next || []).filter(show => show.state === "Confirmed" && show.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5).map(show => ({ date: String(show.date).slice(0, 10), place: [show.venue, show.town].map(part => String(part || "").trim()).filter(Boolean).join(", ").slice(0, 120) })), making: making === true } };
    }
    // "Yes, it's ours" under his pick: the same video again, looked at anew against what lies there.
    // They tapped Send it, or the person: that is the order, and nothing is read or written again. Phone only, with their own sign-in.
    // One tap in the laptop's window under a message he showed. The answer comes in words, like his others there.
    if (body.do === "tell-send" && !here && tells && band) return spoken(userId, { sendTo: { id: String(body.id || ""), text: String(body.text || ""), said: "" }, timeZone: body.zone }, language, band(userId));
    if (body.do === "tell-send") return !here || !tells || !them ? { status: 403, data: { code: "THERE" } } : { status: 200, data: { next: "tell", ...await tells.send(userId, them, { id: String(body.id || ""), text: hideSecrets(String(body.text || "")), order: body.order, zone: body.zone }) } };
    if (body.do === "song") {
      if (!here) return { status: 403, data: { code: "THERE" } }; const wish = body.film && typeof body.film === "object" ? body.film : {}; if (wish.scenes) return work(userId, { ...body, do: "story", story: wish, ours: true }, here); const there = (shelf ? await shelf.inside(userId).catch(() => null) : null)?.map(one => one.name) || [], want = cleanFilm({ ...wish, files: wish.names, ours: true }, there);
      return want ? { status: 200, data: { next: "film", ...await reel(userId, want) } } : { status: 200, data: { next: "film", nosong: true } };
    }
    // "Make the video" under his lines. The song waits for their one "it's ours", like any other.
    if (body.do === "story") {
      if (!here) return { status: 403, data: { code: "THERE" } }; const raw = body.story, there = (shelf ? await shelf.inside(userId).catch(() => null) : null)?.map(one => one.name) || [], story = cleanStory(raw, there); if (!story) return { status: 400, data: { code: "BAD" } }; if (!film || !await film.ready(userId, false, true)) return { status: 200, data: { next: "film", app: true } };
      const song = story.song ? titleOf(story.song) : ""; if (song && body.ours !== true && !await film.own(userId, story.song)) return { status: 200, data: { next: "film", mine: song, wish: { ...story, want: String(raw.want || "").slice(0, 300) } } }; if (song) await film.keep(userId, story.song);
      return { status: 200, data: { next: "film", making: await film.tell(userId, story, String(raw.want || "")), ...(song ? { song, start: !story.from, strong: true } : {}) } };
    }
    // The sheet for a release (sigmund-release.mjs): a tap under his question, and one form's answers to copy.
    if (["release-tap", "release-form"].includes(body.do)) {
      if (!here || !release) return { status: 403, data: { code: "THERE" } }; const sheet = body.do === "release-form" ? await release.form(userId, String(body.form || "")) : await release.tap(userId, String(body.field || ""), String(body.value || "")); return sheet ? { status: 200, data: { sheet } } : { status: 404, data: { code: "GONE" } };
    }
    if (body.do === "film-state") return !here ? { status: 403, data: { code: "THERE" } } : { status: 200, data: film ? await film.state(userId, String(body.id || "")) : { state: "gone" } };
    // The list of jobs they gave in one message (sigmund-jobs.mjs). Phone only.
    if (["jobs", "job-show", "job-skip", "job-done", "job-again", "jobs-stop"].includes(body.do)) {
      if (!here || !jobs) return { status: 403, data: { code: "THERE" } }; const id = String(body.id || ""); if (body.do === "job-show") return jobs.show(userId, id);
      return { status: 200, data: { jobs: body.do === "job-skip" ? await jobs.skip(userId, [id]) : body.do === "job-done" ? await jobs.done(userId, id) : body.do === "job-again" ? await jobs.again(userId, id) : body.do === "jobs-stop" ? await jobs.stop(userId) : await jobs.look(userId) } };
    }
    // One door for what they type (sigmund-turn.mjs): he reads it, then the job that was already there does it. A post comes back to be looked at; only put, after their Yes, sends it. Phone only.
    if (body.do === "turn") {
      if (!here) return { status: 403, data: { code: "THERE" } }; const said = hideSecrets(body.said), secret = HIDDEN.test(said) ? { secret: true } : {}, long = body.long && typeof body.long === "object" ? body.long : null, file = String(body.file || ""), post = body.post && typeof body.post === "object" ? body.post : null, now = String(post?.text || "").slice(0, 1500);
      const told = cleanHad(body.tell), { data: state } = read(await facebook(ask({ facebook: { action: "status" } }))), page = state.page && !state.page.check ? String(state.page.name || "") : "", up = home ? await home.lately(userId).catch(() => []) : [];
      const inside = !file && shelf ? await shelf.inside(userId).catch(() => null) : null, talk = (Array.isArray(body.talk) ? body.talk : []).slice(-12), words = typed(said, talk), marks = inside ? await kept(userId) : [], folder = inside?.filter(one => !isSong(one.name) && !(/ \+ /.test(one.name) && !mayUse([one.name], marks, words).length)).slice(0, 60).map(one => one.name) || null, songs = allowed(songsOf(inside), marks, words), list = aside || !jobs ? [] : await jobs.lines(userId).catch(() => []), sheet = aside || !release ? null : await release.table(userId).catch(() => null);
      // They tapped a length under his question: what they asked for is known, so nothing is read again.
      if (long && here && String(long.said || "").trim()) { const want = cleanFilm({ ...long.film, files: long.film?.names, song: long.film?.wanted, story: true, seconds: Number(long.seconds) || 0 }, (inside || []).map(one => one.name)); if (want?.seconds) { const out = await tale(userId, want, { said: hideSecrets(String(long.said).slice(0, 1500)), talk, now: null, inside, ask }); return { status: out.status, data: out.status === 200 ? { next: "film", answer: "", ...out.data } : out.data }; } }
      const only = told?.wait && tells && them ? placeOnly(said) : ""; if (only) return tell(userId, them, { name: "", step: "order", place: only }, { said, had: told, talk, zone: body.zone, order: String(body.order || ""), ask });
      const { status, data: turn } = read(await chat({ ...ask({ turn: { said, page, post: now, at: String(post?.at || ""), card: String(body.card || ""), press: String(body.press?.headline || "").slice(0, 200), sent: String(body.sent?.text || "").slice(0, 300), clip: String(post?.clip?.name || "").slice(0, 200), picture: Boolean(file), folder, songs, story: storyOn(body.story), tell: hadLine(told), instagram: Boolean(state.page?.instagram), up, ...(sheet ? { release: `${sheet.lines}\nThe question open on it: ${sheet.asked || "(none)"}` } : {}), talk: body.talk, zone: body.zone, ...(aside ? { one: true } : list.length ? { jobs: list } : {}) } }), fromDesk: true })); if (status !== 200) return { status, data: turn }; const { next, answer } = turn;
      if (turn.worried) return work(userId, { do: "say", question: said, zone: body.zone, language, worried: true }, here).then(({ status: code, data }) => ({ status: code, data: { next, worried: true, ...data } }));
      if (turn.test) secret.test = true; // shown as it would look, with no Yes under it (owner, 31 Dec 2026: a show that was only a test went out)
      if (turn.names?.length && notOurs) await notOurs.add(userId, turn.names);
      if (turn.vinyl && vinyl) await vinyl.mark(userId, turn.vinyl);
      if (next === "jobs" && jobs && !aside) {
        const { do: what, lines, numbers = [] } = turn.jobs; if (what === "start") return { status: 200, data: { next, answer: "", ...secret, started: true, ...await jobs.add(userId, lines, { zone: body.zone, language, file }) } };
        const now = await jobs.look(userId); return { status: 200, data: { next, answer: "", jobs: what === "skip" ? await jobs.skip(userId, now.filter(one => numbers.includes(one.n)).map(one => one.id)) : what === "stop" ? await jobs.stop(userId) : now } };
      }
      const mine = next === "tell" && tells && them ? await tell(userId, them, aside ? { ...turn.tell, step: "draft" } : turn.tell, { said, had: told, talk, zone: body.zone, order: String(body.order || ""), ask }) : null; if (mine) return mine.status === 200 ? { status: 200, data: { ...secret, ...mine.data } } : mine;
      if (next === "drop" && told && !told.out && !post) return { status: 200, data: { next, answer } };
      if (next === "talk" || next === "tell") return work(userId, { do: "say", question: said, zone: body.zone, language, table: { post: now, card: String(body.card || ""), picture: Boolean(file), talk, ...(folder ? { folder, songs } : {}), ...(file ? { file } : {}) } }, here).then(({ status: code, data }) => ({ status: code, data: { next: "talk", ...data } }));
      // A page in the laptop's own browser, by its short name. The phone gets the address too, for when the laptop is off or has an older app.
      if (next === "open") { const { name, url, theirs = false } = PAGES[turn.page], page = { name, url, theirs }, able = !aside && Boolean(opens) && await opens.ready(userId, turn.page); return { status: 200, data: { next, answer: "", ...secret, page, ...(able ? { opening: await opens.ask(userId, turn.page) } : aside ? {} : { app: true }) } }; }
      // The laptop makes or changes a video, and the band looks at it before anything is posted.
      if (next === "film" && turn.film?.story) { const out = await tale(userId, turn.film, { said, talk, now: body.story && Array.isArray(body.story.scenes) && !turn.film.again ? body.story : null, inside, ask }); return { status: out.status, data: out.status === 200 ? { next, answer: "", ...secret, ...out.data } : out.data }; }
      if (next === "film") return { status: 200, data: { next, answer: "", ...secret, ...await reel(userId, turn.film) } };
      if (next === "release") {
        if (!release || aside) return work(userId, { do: "say", question: said, zone: body.zone, language }, here).then(({ status: code, data }) => ({ status: code, data: { next: "talk", ...data } })); let bad = null;
        const now = await release.say(userId, { said, talk: words, read: async open => { const got = read(await chat({ ...ask({ release: { want: said, talk, ...open, zone: body.zone } }), fromDesk: true })); if (got.status !== 200) { bad = got; return null; } return got.data; } }); return now ? { status: 200, data: { next, answer: "", ...secret, sheet: now } } : bad;
      }
      if (next === "press") {
        const made = read(await chat({ ...ask({ press: { want: said, now: body.press, talk } }), fromDesk: true })); if (made.status !== 200) return made; const one = made.data, photo = turn.file && /\.jpe?g$/i.test(turn.file) ? turn.file : String(body.press?.photo || "").slice(0, 200);
        return { status: 200, data: { next, answer: one.say, ...secret, press: { ...one.press, ...(photo ? { photo } : {}) }, page: pageOf(one.press, { language, zone: body.zone, now: clock() }), missing: one.missing } };
      }
      // "Stop that post", "cancel that" (owner's phone, 28 Dec 2026: he said he had dropped it, and it was still going up). With nothing on the table it is a post that is planned
      // already: the one from this talk comes off at once, any other only by a tap. The page says it is off when Facebook has let it go, never before.
      // A post on DanzStak is up the moment they said Yes: nothing is waiting that could be stopped, so he shows them where it stands.
      if (next === "drop" && !post && !body.press && !body.story && !body.id && body.sent?.url) return { status: 200, data: { next: "off", answer: "", there: /^https:\/\/danzstak\.com\/p\/[a-f0-9-]{36}$/.test(body.sent.url) ? body.sent.url : "" } };
      if (next === "drop" && !post && !body.press && !body.story && !body.id) {
        const { status: got, data: list } = read(await facebook(ask({ facebook: { action: "coming" } }))); if (got !== 200) return { status: got, data: list };
        const coming = (Array.isArray(list.coming) ? list.coming : []).filter(one => Date.parse(one.at) > clock()), sent = body.sent && typeof body.sent === "object" ? body.sent : null, same = sent && coming.find(one => one.text === String(sent.text || "").trim() && Math.abs(Date.parse(one.at) - Date.parse(sent.at)) < 60000);
        if (same) { const gone = await work(userId, { do: "off", id: same.id, language }, here); return { status: gone.status, data: { next: "off", answer: "", ...gone.data } }; }
        // What is up already can come off too, but never by itself: he shows the post, and their tap takes it down. Named in what they typed, or from this talk, it is that one alone.
        const { status: seen, data: out } = read(await facebook(ask({ facebook: { action: "ups" } }))), ups = seen === 200 && Array.isArray(out.ups) ? out.ups : [], from = sent && ups.find(one => one.text === String(sent.text || "").trim()), all = [...coming, ...ups], named = from ? [from] : meant(said, all), left = named.length ? named : all;
        return { status: 200, data: { next: "off", answer: "", coming: left.filter(one => coming.includes(one)).slice(0, 10).map(({ id, text, at }) => ({ id, at, text: text.replace(/\s+/g, " ").slice(0, 60) })), ups: left.filter(one => ups.includes(one)).slice(0, 5).map(({ id, text, at }) => ({ id, at, text: String(text || "").slice(0, 1500) })) } };
      }
      if (next === "drop") { if (!body.id || body.story) return { status: 200, data: { next, answer } }; const gone = await work(userId, { do: "skip", id: body.id, language }, here); return { status: gone.status, data: { next, answer, ...gone.data } }; }
      // The post on the table goes to DanzStak instead, or from there to their Page: the same words, under a new number, because each place has its own Yes.
      const moved = next === "time" && post && turn.where && (turn.where === "danzstak") !== (post.where === "danzstak"), away = moved && turn.where !== "danzstak", soon = Boolean(turn.at || turn.late);
      if (moved && !away && home) return { status: 200, data: { next: "post", answer, ...secret, post: { plan: await home.hold(userId, { clip: post.clip?.id, file }), text: now, picture: file ? 1 : 0, at: "", where: "danzstak", ...(post.clip ? { clip: { id: String(post.clip.id), name: String(post.clip.name || "").slice(0, 200) } } : {}) }, ...(soon ? { atOnce: true } : {}) } };
      if (next === "time" && !away) return post?.where === "danzstak" ? { status: 200, data: { next, answer: soon ? "" : answer, ...secret, where: "danzstak", ...(soon ? { atOnce: true } : {}) } } : { status: 200, data: post ? { next, answer, ...secret, at: turn.at || (turn.late ? String(post.at || "") : ""), where: turn.where || post.where || "", ...(["instagram", "both"].includes(turn.where || post.where) && !state.page?.instagram ? { missing: "instagram" } : {}), ...(turn.late ? { late: true } : {}) } : { next: "ask", answer } };
      if (next === "week") { if (!page) return { status: 200, data: { next: "connect", answer } }; const laid = await work(userId, { do: "set", said, who: "sigmund", point: "", zone: body.zone, language }, here); return laid.status === 400 ? { status: 200, data: { next: "week", answer } } : { status: laid.status, data: { ...laid.data, next, answer } }; }
      if (!["post", "change"].includes(next) && !away) return { status: 200, data: { next: next === "yes" && !post && !body.press && !body.story ? "ask" : next, answer, ...secret } };
      // The one they mean from what he put up lately: its words, and its video or picture (owner's phone, 29 Dec 2026: "the video you posted to FB").
      const same = turn.again ? up[turn.again - 1] : null, place = turn.where || (next === "change" ? String(post?.where || "") : "") || "facebook", athome = place === "danzstak" && Boolean(home), ready = turn.words || (away ? now : same?.text) || "";
      if (!page && !(athome && ready)) return { status: 200, data: { next: "connect", answer, ...secret } }; const known = same?.video && same.name && !turn.file ? inside?.find(one => one.name === same.name || one.name.endsWith(`/${same.name}`))?.name || "" : "", wants = turn.file || known, old = same?.file && !turn.file && !file ? same.file : "";
      if (same?.video && !wants && !file) return { status: 200, data: { next: "ask", answer: "", lost: true } };
      // One from the laptop's folder: a picture comes to the phone and goes on like one they sent; a video goes to Facebook as it is.
      const found = wants && inside?.find(one => one.name === wants); if (found && !isPicture(found.name) && found.size > POST_MOST) return { status: 200, data: { next: "ask", answer: "", heavy: found.name } };
      const bring = found ? await shelf.fetch(userId, found.name) : null; if (bring && isPicture(bring.name)) return { status: 200, data: { next, answer: "", bring } }; const clip = bring || ((next === "change" || away) && post?.clip ? { id: String(post.clip.id), name: String(post.clip.name || "").slice(0, 200) } : null);
      const lay = async (text, plan) => ({ plan: aside ? "" : athome ? await home.hold(userId, { clip: clip?.id, file: file || old }) : plan, text, picture: file || old ? 1 : 0, at: athome ? "" : turn.at || (next === "change" ? String(post?.at || "") : ""), where: place, ...(clip ? { clip } : {}), ...(old ? { image: await home.look(old), file: old } : {}) }), extra = { ...secret, ...(athome && soon ? { atOnce: true } : {}) };
      if (athome && ready) return { status: 200, data: { next: "post", answer, ...extra, post: await lay(ready) } };
      const want = wantOf({ said, clip, file: file || old, now: next === "change" ? now : "" });
      const made = read(await facebook(ask({ facebook: { action: "plan", want, talk, ...(turn.about?.length && !ready ? { about: turn.about } : {}), ...(now && !ready ? { was: now } : {}), zone: body.zone, ...(aside ? { aside: true } : {}), ...(next === "post" && !clip && !file && !old && !ready ? { mayAsk: true } : {}), files: file || old ? [file || old] : [] } }))); if (made.status !== 200) return made; const one = made.data.posts?.[0], named = !one && athome && clip ? namedFor(clip.name, songs, page) : ""; if (named) return { status: 200, data: { next: "post", answer: "", ...extra, post: await lay(named) } };
      const missing = ["instagram", "both"].includes(place) && (clip || !state.page.instagram); // a place that isn't joined yet is said with the post, never after the Yes
      return { status: 200, data: one ? { next: away ? "post" : next, answer, ...extra, post: await lay(ready || one.text, made.data.plan), ...(missing ? { missing: "instagram" } : {}), ...(turn.late && !athome ? { late: true } : {}) } : { next: "ask", answer: String(made.data.say || answer) } };
    }
    // One planned post off their Page, by its own id. Phone only.
    if (body.do === "off") {
      if (!here) return { status: 403, data: { code: "THERE" } }; const id = String(body.id || ""); if (body.up === true) { const { status, data } = read(await facebook(ask({ facebook: { action: "down", id } }))); return status === 200 && data.gone ? { status: 200, data: { down: true } } : { status: status === 200 ? 409 : status, data: { code: "THERE_STILL" } }; }
      const { status, data } = read(await facebook(ask({ facebook: { action: "cancel", id } })));
      return status === 200 && !(data.coming || []).some(one => one.id === id) ? { status: 200, data: { off: true } } : { status: status === 200 ? 409 : status, data: { code: "THERE_STILL" } };
    }
    // The press release they saw: into the laptop's Sigmund folder, and with all the wire's parts and their Yes onto The Signal. Phone only.
    if (["press-save", "press-state", "press-signal"].includes(body.do)) {
      if (!here) return { status: 403, data: { code: "THERE" } }; if (body.do === "press-state") return { status: 200, data: { state: press ? await press.state(userId, String(body.id || "")) : "gone" } };
      const one = cleanPress(body.press); if (!one) return { status: 400, data: { code: "BAD" } };
      if (body.do === "press-save") { if (!press || !await press.ready(userId)) return { status: 200, data: { app: true } }; const photo = String(body.press.photo || ""), there = photo && shelf ? (await shelf.inside(userId).catch(() => null))?.some(file => file.name === photo) : false; return { status: 200, data: { saving: await press.ask(userId, one, { language, zone: body.zone, photo: there ? photo : "" }) } }; }
      const missing = missingOf(one); if (!signal || missing.length) return { status: 409, data: { code: "PARTS", missing } }; const { status, data } = read(await signal(userId, storyOf(one, language))); return data.story ? { status: 200, data: { url: String(data.story.url || "") } } : { status, data };
    }
    // The flyer of the next gig on the calendar (sigmund-flyers.mjs): the laptop draws it, the phone shows it and answers.
    if (["due", "drawn", "flyer-show", "flyer-no"].includes(body.do)) {
      if (!flyers) return { status: 400, data: { code: "BAD" } }; if (body.do === "due") return flyers.due(userId, body.zone); if (body.do === "drawn") return here ? { status: 403, data: { code: "THERE" } } : flyers.drawn(userId, body);
      return !here ? { status: 403, data: { code: "THERE" } } : body.do === "flyer-show" ? flyers.show(userId, body) : flyers.no(userId, body);
    }
    // A flyer he made in the chat (sigmund-server-flyer.js): the post's words, then after the Yes that one post, 12 minutes on, so Stop can still take it off. Phone only.
    if (["flyer", "put"].includes(body.do)) {
      if (!here) return { status: 403, data: { code: "THERE" } }; const said = (value, most) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, most);
      if (body.do === "flyer") {
        const want = ["One post to go with this finished flyer.", `On the flyer: ${said(body.facts, 500)}.`, `What they typed: ${said(body.said, 600)}`, body.change ? `Your last words for it: ${said(body.text, 1200)}\nChange them like this: ${said(body.change, 500)}` : "", "Use only what stands here. The day, the place and any phone number exactly as on the flyer."].filter(Boolean).join("\n");
        const { status, data } = read(await facebook(ask({ facebook: { action: "plan", want, zone: body.zone, files: [String(body.file || "")] } }))); if (status !== 200) return { status, data }; const post = data.posts?.[0]; return { status, data: post ? { plan: data.plan, text: post.text } : { say: String(data.say || "") } };
      }
      if (body.where === "danzstak") { if (!home) return { status: 400, data: { code: "BAD" } }; const [status, data] = await home.put(userId, { plan: String(body.plan || ""), text: body.text, ratio: body.ratio }); return { status, data }; }
      const where = ["facebook", "instagram", "both"].includes(body.where) ? body.where : "facebook";
      const gig = flyers && body.id ? { id: String(body.id), zone: body.zone, where } : null; if (gig && !await flyers.ready(userId, gig)) return { status: 409, data: { code: "GONE" } };
      const soonest = clock() + 12 * 60000, at = new Date(Math.max(soonest, Date.parse(body.at) || 0)).toISOString(), { status, data } = read(await facebook(ask({ facebook: { action: "schedule", plan: String(body.plan || ""), posts: [{ text: String(body.text || ""), at, picture: body.picture === 0 || body.clip ? 0 : 1, where, ...(body.clip ? { clip: String(body.clip) } : {}) }] } }))); if (status !== 200) return { status, data };
      // Up in one place and not in the other still counts as up; what missed is said, and only that place is tried again.
      const one = data.done?.[0], missed = one?.missed || "", landed = Boolean(one?.ok || where === "both" && ["facebook", "instagram"].includes(missed));
      if (flyers && (gig || body.gig) && landed) await (gig ? flyers.up(userId, { ...gig, missed: one.ok ? "" : missed }) : flyers.made(userId, { key: String(body.gig), zone: body.zone })).catch(error => log("a flyer's mark wasn't kept", { reason: error?.name || "Error" })); // the post is up whatever happens here
      return { status, data: one?.ok ? { at } : { stuck: true, ...(landed ? { at, missed } : {}), ...(data.plan ? { plan: data.plan } : {}) } };
    }
    // The owner's own numbers never go to a laptop: DanzStak's account talks to him on DanzStak.
    if (body.do === "say") {
      const quiet = here && (body.worried === true || Boolean(body.table)), door = quiet || !tells ? null : them || band?.(userId) || null; // a message they order here goes out as the account this window belongs to
      if (door) return spoken(userId, { question: String(body.question || "").slice(0, 1000), timeZone: body.zone }, language, door, here);
      if (!here && await isOwner(userId)) return { status: 403, data: { code: "THERE" } }; const { status, data } = read(await chat({ ...ask({ question: String(body.question || "").slice(0, 1000), timeZone: body.zone, ...(here && body.worried === true ? { worried: true } : {}), ...(here && body.table ? { table: body.table } : {}) }), ...(here && (body.worried === true || body.table) ? { fromDesk: true } : {}) })); const links = here && body.table ? pagesOf(data) : []; return { status, data: { answer: String(data.answer || ""), ...(links.length ? { links } : {}), ...(here && body.table && data.run ? { run: data.run } : {}), ...(here && body.table && data.mark ? { mark: String(data.mark).slice(0, 80) } : {}), ...(data.error ? { error: data.error } : {}) } };
    }
    return { status: 400, data: { code: "BAD" } };
  }
  // The same message, typed in Ask Sigmund itself (sigmund-tell-chat.mjs): one way of finding, writing and sending, whichever chat they are in.
  work.tell = (userId, them, turn, { language = "en", ...given }) => tell(userId, them, turn, { ...given, ask: data => ({ ...as(userId), body: JSON.stringify({ ...data, language }) }) });
  // One job of a list: read, written and made, and nothing sent. Messages are looked up with a door that can only read.
  work.aside = (userId, body) => { const door = band?.(userId); return work(userId, body, true, door ? async (method, path, more) => method === "GET" ? door(method, path, more) : { status: 403, data: null } : null, true); };
  // What came out of it lies on the table again: a post gets its own number for its Yes, and its picture an address that still opens.
  work.renew = async (userId, data, file, language) => {
    const post = data?.post; if (!post) return data; const picture = post.file || (post.picture ? file : ""), at = post.at && Date.parse(post.at) > clock() + 11 * 60000 ? post.at : "";
    const plan = post.where === "danzstak" ? await home.hold(userId, { clip: post.clip?.id, file: picture }) : read(await facebook({ ...as(userId), body: JSON.stringify({ facebook: { action: "hold", files: picture ? [picture] : [] }, language }) })).data.plan || "";
    return { ...data, ...(post.at && !at ? { late: true } : {}), post: { ...post, plan, at, ...(picture ? { file: picture, image: home ? await home.look(picture) : "" } : {}) } };
  };
  return work;
}
