// The teacher's test of the one door (sigmund-turn.mjs) on the real model: his lines from the private bucket, each read twice, nothing done with any of them.
// Only by a direct call to the function ({ source: "danzstak.modeltest", turns: "<run>", at: 0 }), one line per call; the site can't reach it and no account is used.
//   sigmund-eval/self-test/turns.json          { turns: [{ table, said, pass }] }, the teacher's
//   sigmund-eval/self-test/picture.txt         a made-up flyer, JPEG in base64: what he sees when the table holds a picture
//   sigmund-eval/self-test/turns-<run>.json    { run, cents, turns: [{ at, table, said, pass, got: [what he read, twice] }] }, for the teacher to judge
export const TURNS = "sigmund-eval/self-test/turns.json", TURN_TEST_CENTS = 100, TURN_TEST_RESERVE = 15;
// Made up: no real band, song or number.
export const SAMPLE = "New Year's Eve in Oakley. We play Red Room and Glass Teeth. No drugs at the door. Call 510-555-0100 on the day for the spot.";
// His record as the live one gives it (posts-held.mjs): one that went up this afternoon and one that is planned.
export const samplePosts = now => ({ page: "Wrecking Hymn", instagram: false, posts: [{ place: "Facebook", text: SAMPLE, at: new Date(now - 3 * 3600000).toISOString(), state: "up" }, { place: "Facebook", text: "Red Room, live. First clip Friday.", at: new Date(now + 3 * 86400000).toISOString(), state: "planned" }] });
const round = cents => Math.round(cents * 100) / 100;
export function createTurnTest({ turn, answer = null, putObject, getObject, clock = Date.now }) {
  const read = async (key, empty) => { try { return JSON.parse(await getObject(key)); } catch (error) { if (empty && ["NoSuchKey", "AccessDenied"].includes(error?.name)) return empty; throw error; } };
  return async function run({ turns: name, at }) {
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
