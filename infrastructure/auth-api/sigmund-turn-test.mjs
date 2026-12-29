// The teacher's test of the one door (sigmund-turn.mjs) on the real model: his lines from the private bucket, each read twice, nothing done with any of them.
// Only by a direct call to the function ({ source: "danzstak.modeltest", turns: "<run>", at: 0 }), one line per call; the site can't reach it and no account is used.
//   sigmund-eval/self-test/turns.json          { turns: [{ table, said, pass }] }, the teacher's
//   sigmund-eval/self-test/picture.txt         a made-up flyer, JPEG in base64: what he sees when the table holds a picture
//   sigmund-eval/self-test/turns-<run>.json    { run, cents, turns: [{ at, table, said, pass, got: [what he read, twice] }] }, for the teacher to judge
import { wantOf } from "./sigmund-bench.mjs";
import { newDate } from "./sigmund-memory.mjs";
export const TALKS = "sigmund-eval/self-test/listen-talks.json", TALKS_2 = "sigmund-eval/self-test/listen-talks-2.json", TALKS_3 = "sigmund-eval/self-test/listen-talks-3.json", TALK_TEST_CENTS = 200;
// His teacher's test of imagination: one thing to ask, some ten times in a row. `course` "off" writes as members have it today, to lay beside it; `model` tries a stronger writer.
export const IMAGINES = "sigmund-eval/self-test/imagination-1.json", IMAGINES_2 = "sigmund-eval/self-test/imagination-2.json", MODELS = Object.freeze({ "opus-low": { writeModel: "claude-opus-5-6", writeEffort: "low" }, "opus-medium": { writeModel: "claude-opus-5-6", writeEffort: "medium" } });
export const TURNS = "sigmund-eval/self-test/turns.json", TURN_TEST_CENTS = 100, TURN_TEST_RESERVE = 15;
// Made up: no real band, song or number.
export const SAMPLE = "New Year's Eve in Oakley. We play Red Room and Glass Teeth. No drugs at the door. Call 510-555-0100 on the day for the spot.";
// His record as the live one gives it (posts-held.mjs): one that went up this afternoon and one that is planned.
export const samplePosts = now => ({ page: "Wrecking Hymn", instagram: false, posts: [{ place: "Facebook", text: SAMPLE, at: new Date(now - 3 * 3600000).toISOString(), state: "up" }, { place: "Facebook", text: "Red Room, live. First clip Friday.", at: new Date(now + 3 * 86400000).toISOString(), state: "planned" }] });
const round = cents => Math.round(cents * 100) / 100;
export function createTurnTest({ turn, answer = null, post = null, story = null, brainFor = async () => null, putObject, getObject, clock = Date.now }) {
  const read = async (key, empty) => { try { return JSON.parse(await getObject(key)); } catch (error) { if (empty && ["NoSuchKey", "AccessDenied"].includes(error?.name)) return empty; throw error; } };
  // A whole talk (listen-talks.json): one typed line per call ({ talks: "<run>", id, round }), because a line takes two or three asks. What was said, the post on the table and what
  // he was told stay in talks-<run>.json between the calls, with a made-up act and shop.
  async function talkLine({ talks: name, id, round: nth = 1, set: which = 1 }) {
    if (!/^[a-z0-9-]{1,40}$/.test(String(name)) || ![1, 2].includes(nth) || ![1, 2, 3].includes(which)) return { stopped: "unknown" }; const given = await read([TALKS, TALKS_2, TALKS_3][which - 1]), one = given.talks?.find(talk => talk.id === id); if (!one) return { stopped: "none" };
    const key = `sigmund-eval/self-test/talks-${name}.json`, kept = await read(key, { run: name, cents: 0, talks: {} }), talk = kept.talks[`${id}-${nth}`] ||= { pass: one.pass, post: "", told: [], lines: [] }, said = one.says?.[talk.lines.length]; if (!said) return { stopped: "done" }; if (kept.cents + TURN_TEST_RESERVE > TALK_TEST_CENTS) return { stopped: "cost" };
    const set = given.setting || {}, zone = "America/Los_Angeles", kit = `${set.act}\n${set.kit}\nTheir shop:\n${(set.shop || []).join("\n")}${set.shows?.length ? `\nTheir shows:\n${set.shows.join("\n")}` : ""}`; let cents = 0; // The third set (owner's phone, 29 Dec 2026) has a folder on the laptop and what he put up lately, `ago` in hours.
    const laid = set.up ? { folder: set.folder || [], songs: set.songs || [], instagram: false, up: set.up.map(({ ago, ...one }) => ({ ...one, at: new Date(clock() - ago * 3600000).toISOString() })) } : {}, charge = async spent => { cents += spent; }, before = talk.lines.flatMap(line => [{ me: true, text: line.said }, { me: false, text: line.told || line.answer }]).slice(-12);
    const got = await turn({ said, page: String(set.act || ""), picture: false, post: talk.post, card: "", talk: before, told: talk.told.join("\n"), zone, ...laid }, charge), out = { said, next: got.next, answer: got.answer, ...(set.up ? { where: got.where, again: got.again, file: got.file } : {}) };
    if (got.next === "talk") out.answer = await answer({ question: said, language: "en", signedIn: true, timeZone: zone, history: before.map(line => ({ role: line.me ? "member" : "sigmund", text: line.text })), table: { post: talk.post, talk: before }, act: { name: String(set.act || ""), kit, facts: "", own: "", link: "" }, charge }).then(({ data }) => String(data?.answer || data?.error || ""), error => `failed: ${String(error?.message || "error").slice(0, 120)}`);
    // As the live memory does it: what this very line told him is there for its own post, and a new day takes the old one's place.
    if (got.told?.length) talk.told = [...got.told, ...talk.told.filter(old => !got.told.some(line => line === old || newDate(line, old)))]; if (got.next === "drop") talk.post = "";
    if (["post", "change"].includes(got.next)) { const made = got.words ? { posts: [{ text: got.words }] } : await post({ want: wantOf({ said, now: got.next === "change" ? talk.post : "" }), talk: before, kit, told: talk.told.join("\n"), about: got.about, was: talk.post, zone }, charge).catch(error => ({ say: `failed: ${String(error?.message || "error").slice(0, 120)}`, posts: [] })); out.post = String(made.posts?.[0]?.text || ""); if (out.post) talk.post = out.post; else out.told = out.answer = String(made.say || out.answer); }
    talk.lines.push(out); kept.cents = round(kept.cents + cents); await putObject(key, JSON.stringify(kept, null, 1)); return { ...out, cents: round(cents), left: one.says.length - talk.lines.length };
  }
  // One ask per call ({ imagines: "<run>", id, course, model, set }), set 2 being a second made-up act; the run keeps what he wrote, so the next one is held against it as it is for a band.
  async function imagined({ imagines: name, id, course = "on", model = "", set: which = 1 }) {
    if (!/^[a-z0-9-]{1,40}$/.test(String(name)) || !["on", "off"].includes(course) || model && !Object.hasOwn(MODELS, model) || ![1, 2].includes(which)) return { stopped: "unknown" }; const given = await read(which === 2 ? IMAGINES_2 : IMAGINES), one = given.asks?.find(ask => ask.id === id); if (!one) return { stopped: "none" };
    const key = `sigmund-eval/self-test/imagines-${name}.json`, kept = await read(key, { run: name, course, model, cents: 0, got: [] }); if (kept.cents + TURN_TEST_RESERVE > TALK_TEST_CENTS) return { stopped: "cost" };
    const set = given.setting || {}, imagine = course === "on", by = new Set(), real = model ? await brainFor(MODELS[model]) : null, brain = real && { ...real, complete: async request => { const result = await real.complete(request); by.add(result.model); return result; } }; if (model && !real) return { stopped: "no model" }; const from = clock(), list = (title, lines) => lines?.length ? `\n${title}:\n${lines.join("\n")}` : "", kit = `${set.act}\n${set.kit}${list("Their shop", set.shop)}${list("Their shows", set.shows)}`, films = kept.got.filter(got => got.film).map(got => ({ words: got.film })).reverse(); let cents = 0;
    const charge = async spent => { cents += spent; }, film = /\bvideo\b/i.test(one.say) || films.length > 0 && /\banother\b/i.test(one.say), had = kept.got.map(got => got.post).filter(Boolean).reverse().slice(0, 10), before = films.length && !/\bvideo\b/i.test(one.say) ? [{ me: true, text: given.asks.find(ask => /\bvideo\b/i.test(ask.say))?.say || "" }] : [];
    const got = await (film ? story({ want: one.say, talk: before, kit, lately: films, imagine, brain }, charge) : post({ want: wantOf({ said: one.say, now: "" }), kit, zone: "America/Los_Angeles", had, imagine, brain }, charge)).catch(error => ({ failed: String(error?.message || "error").slice(0, 120) })), out = { id, said: one.say, pass: one.pass, ms: clock() - from, ...(by.size ? { by: [...by] } : {}), ...(got?.failed ? got : film ? { film: got?.scenes?.map(scene => scene.words) || null } : { post: String(got?.posts?.[0]?.text || ""), told: String(got?.say || "") }) };
    kept.got.push(out); kept.cents = round(kept.cents + cents); await putObject(key, JSON.stringify(kept, null, 1)); return { ...out, cents: round(cents), run: kept.cents };
  }
  return async function run(event) {
    if (event.imagines) return imagined(event);
    if (event.talks) return talkLine(event); const { turns: name, at } = event;
    if (!/^[a-z0-9-]{1,40}$/.test(String(name))) return { stopped: "unknown" }; const line = (await read(TURNS)).turns?.[at]; if (!line) return { stopped: "none" };
    const key = `sigmund-eval/self-test/turns-${name}.json`, kept = await read(key, { run: name, cents: 0, turns: [] }); if (kept.turns.some(one => one.at === at)) return { stopped: "done" }; if (kept.cents + TURN_TEST_RESERVE > TURN_TEST_CENTS) return { stopped: "cost" };
    let cents = 0; const table = String(line.table || ""), ask = { said: String(line.said || ""), page: "Wrecking Hymn", picture: /^picture/.test(table), post: /^post shown/.test(table) ? SAMPLE : "", card: "", talk: [], zone: "America/Los_Angeles" };
    const got = await Promise.all([1, 2].map(() => turn(ask, async spent => { cents += spent; }).catch(error => ({ failed: String(error?.message || "error").slice(0, 120) }))));
    // A line that is talk gets its full answer too, once, with the same table: that is what the band reads.
    const flyer = ask.picture ? await getObject("sigmund-eval/self-test/picture.txt").catch(() => "") : "", look = flyer ? { type: "image/jpeg", bytes: Buffer.from(flyer, "base64") } : null;
    if (answer && got[0]?.next === "talk") got.push({ full: await answer({ did: samplePosts(clock()), look, question: ask.said, language: "en", signedIn: true, timeZone: ask.zone, table: { post: ask.post, picture: ask.picture }, charge: async spent => { cents += spent; } }).then(({ data }) => String(data?.answer || data?.error || ""), error => `failed: ${String(error?.message || "error").slice(0, 120)}`) });
    kept.turns.push({ at, table, said: line.said, pass: line.pass, got }); kept.cents = round(kept.cents + cents); await putObject(key, JSON.stringify(kept, null, 1)); return { at, got, cents: round(cents), run: kept.cents };
  };
}
