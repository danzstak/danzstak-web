// Open the box (owner 27 Dec 2026: "The hardest thing to get is somebody to open the box and get to work. This is what Sigmund needs to get good at";
// "Build the first job"). One job for a member who has nothing yet, or the one next thing for someone who stopped: never a tour, never a nag. What is
// next is read from their own EPKs and AI build; what they answered stays with the account, so a "Not now" on one device counts on every other.
// "Not now" is left alone for a week, a second one for good. Nobody is messaged: it shows only when they are here.
export const FIRST_SLOT = "SIGMUND#FIRST";
// go: they opened it. no: "Not now". other: they don't play music.
export const FIRST_ANSWERS = Object.freeze(["go", "no", "other"]);
export const PAUSE_DAYS = Object.freeze({ go: 2, no: 7 }), MAX_NOES = 2;
const DAY = 86400000, NONE = Object.freeze({ job: "" });

// kits: [{ id, name, published, missing: [keys of EPK_REQUIREMENTS], updatedAt }]; build: { credits, status } of the AI EPK.
export function nextJob(kits = [], build = {}) {
  if (kits.some(kit => kit.published && !kit.missing.length)) return NONE; // it can go to a club: the box is open
  if (kits.length) {
    const kit = [...kits].sort((a, b) => a.missing.length - b.missing.length || String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")))[0];
    return { job: "finish", epk: kit.id, missing: kit.missing[0] || "publish" };
  }
  if (build.status && build.status !== "failed") return { job: "draft" };
  return { job: "start", free: Number(build.credits || 0) > 0 };
}

export function createFirstJob({ kits, build, readRow, saveAnswer, house = async () => false, clock = Date.now }) {
  const next = async userId => { const [list, ai] = await Promise.all([kits(userId), build(userId)]); return nextJob(list, ai); };
  return {
    next,
    // later: not known now, so the page asks again another time.
    async offer(userId) {
      try {
        const row = await readRow(userId), said = row?.answer?.S || "", noes = Number(row?.noes?.N || 0), at = Date.parse(row?.answeredAt?.S || "") || 0;
        if (said === "other" || noes >= MAX_NOES || PAUSE_DAYS[said] && clock() - at < PAUSE_DAYS[said] * DAY) return NONE;
        return await house(userId) ? NONE : await next(userId);
      } catch { return { job: "", later: true }; }
    },
    async answer(userId, value) {
      if (!FIRST_ANSWERS.includes(value)) return false;
      await saveAnswer(userId, value); return true;
    }
  };
}

// His lessons on it, from his teacher (training/courses/open-the-box.json in his private bucket).
const lesson = (id, text) => Object.freeze({ id, text });
export const START_COURSE = Object.freeze([
  lesson("one-job", "Someone new, stuck or back after a while gets one job, never a tour or a list of the menu. Band, DJ or solo act: the EPK. Seller: one item in My Shop. Promoter: post one gig. Fan: find a show or a Tribe. If you don't know who they are, ask that one thing first."),
  lesson("i-start-it", "Offer to do the first bit: act name and home town are enough for the AI EPK. Say it's free for them only when <first-job> says so; otherwise say building it by hand is free. Typing \"you drive\" starts it."),
  lesson("five-minutes", "Little time: one job that fits it. Act name, town and one link, saved as a private draft. Stop there and say what's left. Cleaning up a profile is never the first job for an empty account."),
  lesson("why-join", "Why join: talk about their own next gig, in their town and style, and one thing they can use today without an account (the open calls list, or asking you). Say what costs money plainly. Then one step."),
  lesson("parked", "Back after days or weeks: no \"where have you been\". Say what's already there and the one thing missing. If nothing is there, start fresh with one job."),
  lesson("done-then-next", "The first job is done, or they ask \"now what\": one short line on what they now have, then name the single next job and offer to do it, and stop there. EPK made: publish it if it isn't, then send it to one place; ask their town and sound and you find one club or open call that fits. Nothing goes out without their yes. No checklist, no second job, no \"after that\": the rest waits until that one is done.")
]);
const NEEDS = { name: "the act name", photo: "a photo", bio: "a short bio", music: "a music link", live: "a live video or a second photo", contact: "a booking email or phone", publish: "publishing it" };
export function firstJobLine(next) {
  if (!next) return "";
  if (next.job === "start") return next.free ? "This member has no EPK yet, and has one free AI EPK waiting. A button under your answer starts it." : "This member has no EPK yet. A button under your answer starts it.";
  if (next.job === "draft") return "This member's AI EPK draft is waiting, not saved yet. A button under your answer opens it.";
  if (next.job === "finish") return `This member's EPK is there but not ready for clubs. The one next thing: ${NEEDS[next.missing] || NEEDS.publish}. A button under your answer opens it there.`;
  return "This member has a published EPK with everything a club needs.";
}
export const startKnowledge = next => `What you learned about getting someone started (use what fits, in your own words; no guilt, no false hurry, never a promised gig):\n${START_COURSE.map(item => `- ${item.text}`).join("\n")}${next ? `\n<first-job>${firstJobLine(next)}</first-job>` : ""}`;

// The plain words for it, a safety net beside the sorter.
const START = /(?<![\p{L}\p{N}])(?:i(?:'ve| have)? (?:just |only )?(?:signed|joined) up|(?:where|how) (?:do|should|can) i (?:start|begin)(?= here| on danz|\s*[?.!,]|\s*$)|what (?:do|should) i do (?:first|now|next)|now what|i(?:'ve| have)? (?:only |just )?(?:got |have )?(?:only |just )?(?:5|five|10|ten) min(?:ute)?s|why (?:would|should) i (?:even )?(?:join|sign up)|i made an account|mi sono iscritt[oa]|da dove (?:inizio|comincio|iniziare|cominciare)|je (?:viens de m'inscrire|me suis inscrite?)|par où (?:commencer|je commence)|me (?:acabo de registrar|registré|he registrado)|por dónde (?:empiezo|empezar))(?![\p{L}\p{N}])/iu;
export const asksToStart = value => START.test(String(value || "").replace(/’/g, "'"));
