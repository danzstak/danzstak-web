// What Sigmund's window on the laptop may ask for (docs/tasks/92-sigmund-window.md; owner 28 Dec 2026: "Build this window"). His first job there is the week
// of posts, the same one the member has on DanzStak (post-week.mjs), and a talk with him. Nothing else: no other Facebook action has a way in from a laptop.
//   POST /machine/work { do: show | set | next | who | write | picture | yes | back | made | skip | page | photo | say, ... }  (sigmund-machine.mjs lets it in)
// Every rule of the week stays where it is: a photo first, one Yes for one post, Stop, the right Page. This only passes it on for the laptop's own band.
export const WEEK_WORK = Object.freeze(["show", "set", "next", "who", "write", "picture", "yes", "back", "made", "skip"]), WORK = Object.freeze([...WEEK_WORK, "page", "photo", "say"]);
export const LOOKS = Object.freeze(["show", "page", "picture"]); // may be asked while he is stopped or closed
export const DOES = Object.freeze({ write: "wrote", yes: "posted", back: "took_back" }), PHOTO_MOST = 3 * 1024 * 1024;
const GIVEN = ["id", "text", "at", "facts", "credit", "file", "keep", "wordsOnly", "change", "said", "who", "point", "zone"];

// facebook(event), chat(event): the two handlers DanzStak's pages use. as(userId): an event only this server can make. sign: the member's own upload. put: the file to it.
export function createSigmundBench({ facebook, chat, as, sign, put, isOwner = async () => false, log = () => {} }) {
  const read = out => { try { return { status: out.statusCode, data: JSON.parse(out.body || "{}") }; } catch { return { status: 502, data: {} }; } };
  return async function work(userId, body, here = false) { // here: signed in on DanzStak itself, not a laptop's key
    const language = String(body.language || "en").slice(0, 2), ask = data => ({ ...as(userId), body: JSON.stringify({ ...data, language }) });
    if (WEEK_WORK.includes(body.do)) { const given = Object.fromEntries(GIVEN.filter(key => body[key] !== undefined).map(key => [key, body[key]])); return read(await facebook(ask({ facebook: { ...given, action: "week", do: body.do === "picture" ? "photo" : body.do } }))); }
    if (body.do === "page") { const { status, data } = read(await facebook(ask({ facebook: { action: "status" } }))); return { status, data: { available: data.available === true, page: data.page ? { name: String(data.page.name || ""), week: data.page.week === true, ...(data.page.check ? { check: data.page.check } : {}) } : null } }; }
    if (body.do === "photo") {
      const bytes = typeof body.data === "string" && body.data.length <= PHOTO_MOST * 4 / 3 + 4 ? Buffer.from(body.data, "base64") : null; if (!bytes?.length || bytes.readUInt16BE(0) !== 0xffd8) return { status: 415, data: { code: "PHOTO" } };
      const { status, data } = await sign(userId, [{ type: "image/jpeg", size: bytes.length }], language), to = data.uploads?.[0]; if (status !== 200 || !to) return { status, data };
      try { await put(to.url, bytes); } catch (error) { log("a laptop's photo wasn't kept", { reason: error?.name || "Error" }); return { status: 502, data: {} }; } return { status: 200, data: { file: to.key } };
    }
    // The owner's own numbers never go to a laptop: DanzStak's account talks to him on DanzStak.
    if (body.do === "say") { if (!here && await isOwner(userId)) return { status: 403, data: { code: "THERE" } }; const { status, data } = read(await chat(ask({ question: String(body.question || "").slice(0, 1000), timeZone: body.zone }))); return { status, data: { answer: String(data.answer || ""), ...(data.error ? { error: data.error } : {}) } }; }
    return { status: 400, data: { code: "BAD" } };
  };
}
