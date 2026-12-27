// Sigmund obeys the owner's lockdown switch (lockdown.mjs; owner 26 Dec 2026: "know how to lock down the site", "yes from the admin console"). The switch
// already refuses members' requests; this covers what Sigmund does by himself or through Meta, which never passes that gate. He reads the level and never
// sets it: no chat, page, email or other session can lock or unlock DanzStak.
//   2 and up: nothing of his leaves DanzStak: no Facebook or Instagram post or change, private message, outreach email or official newsletter.
//   3:        his own timed work on DanzStak stops too: his posts, reminders, release watch, tests and the night finder.
// Taking a waiting post back, disconnecting a Page and unsubscribing always work.
export const OUT_CLOSED = 2, WORK_CLOSED = 3;
export const HELD = Object.freeze({ held: "LOCKDOWN" });

// A timed or background job: run at this level, or held. Held work stays in its queue and goes on after the switch is opened.
export async function unlessLocked(lockdownLevel, closedAt, run) { return await lockdownLevel() >= closedAt ? { ...HELD } : run(); }

// For the chat while something is closed. What and that it is short; never why or how.
export const lockdownKnowledge = level => level >= OUT_CLOSED
  ? `DanzStak right now: ${level >= WORK_CLOSED ? "changes, posts, messages, uploads, new sign-ups and outgoing mail are" : "new sign-ups, uploads and outgoing mail, and posts and messages to Facebook and Instagram, are"} closed for a short while. If what they ask needs one of these, say it is closed for a short while and to try again later, and help with what can be done now, such as writing it so it is ready. Don't say why, don't guess, and don't promise when it opens.`
  : "";

// The level from the admin log, for the morning check and the night finder: their read-only role sees the log, not the switch itself. Every change of the
// switch is written with its log line in one step ("level 3 · note"). Newest first by time.
export function levelFromLog(entries) {
  const last = (entries || []).filter(entry => /^level [023]\b/.test(entry?.note || "")).sort((a, b) => String(b.at).localeCompare(String(a.at)))[0];
  return last ? Number(last.note[6]) : 0;
}
