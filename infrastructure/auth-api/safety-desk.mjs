// MEDIA-SAFETY, the owner's side (infrastructure/safety finds; the owner decides). Lists what DANZSTAK-Safety wrote down and
// carries out his tap: put it back, take it down, or take it down and pause the account. Reached only through ops.mjs, which
// has already checked he is the owner. A picture where someone may be under 18 is never shown and can only be paused or marked
// as reported: its copy is kept, locked, for the lawyer and the NCMEC report.
export const SAFETY_ACTIONS = Object.freeze(["ok", "remove", "pause", "reported"]);
const ID = /^[a-f0-9]{40}$/, KEEP = 30;

// rows() → every record; invoke(event) → the safety function's answer; url(key, type) → a short-lived private link;
// prefixOf(email) → the member's media folder; close(id, entry) marks a words row; logLine(entry) writes the admin log
export function createSafetyDesk({ rows, invoke, url, prefixOf, close, takeDown, deleteComment, pause, isOwner, logLine, clock = Date.now, log = () => {} }) {
  function memberFor(row, members) {
    if (row.memberId) return members.find(member => member.userId === row.memberId) || null;
    const folder = String(row.key || "").split("/").find(part => /^[a-f0-9]{24}$/.test(part)) || "";
    return folder ? members.find(member => member.email && prefixOf(member.email) === folder) || null : null;
  }

  async function list(members = []) {
    const all = (await rows()).filter(row => ID.test(row?.id || "") && row.at);
    const waiting = all.filter(row => row.status === "waiting").sort((a, b) => Number(b.minor === true) - Number(a.minor === true) || b.at.localeCompare(a.at));
    const done = all.filter(row => row.status !== "waiting").sort((a, b) => String(b.decidedAt).localeCompare(String(a.decidedAt))).slice(0, KEEP);
    return [...waiting, ...done].map(row => {
      const who = memberFor(row, members), open = row.status === "waiting", minor = row.minor === true;
      return {
        id: row.id, kind: row.kind, status: row.status, place: row.place || "", label: String(row.label || ""), sure: Number(row.sure) || 0, minor, hidden: row.hidden === true, video: row.video === true, at: row.at,
        text: open ? String(row.text || "").slice(0, 300) : "", postId: open ? row.postId || "" : "",
        // Private links end after five minutes, and only for something still waiting. Never one for a possible minor.
        view: open && !minor && row.kind === "picture" ? url(row.hidden ? `quarantine/${row.key}` : row.key, row.type) : "",
        member: who ? { id: who.userId, name: String(who.name || ""), handle: String(who.handle || "") } : null
      };
    });
  }

  async function act({ id, action, requestId, by, members = [] }) {
    if (!ID.test(id) || !SAFETY_ACTIONS.includes(action)) return { status: 400, error: "Bad request." };
    const row = (await rows()).find(item => item.id === id);
    if (!row) return { status: 404, error: "Report not found." };
    if (row.status !== "waiting") return { status: 409, error: "Already done." };
    if (action === "reported") {
      if (!row.minor) return { status: 400, error: "Bad request." };
      await close(id, { status: "reported", by, at: new Date(clock()).toISOString() }); // the locked copy stays
      await logLine({ action: "safety_reported", accountId: memberFor(row, members)?.userId || "", reason: "underage", note: "", by, requestId, at: new Date(clock()).toISOString() }).catch(error => log("Safety log line could not be written", error?.name || "Error"));
      return { done: action };
    }
    if (row.place === "item" && action === "remove") return { status: 400, error: "Bad request." }; // a shop listing: pause the seller
    if (row.minor && action !== "pause") return { status: 409, error: "This one stays locked. Talk to your lawyer first." };
    const who = memberFor(row, members), at = new Date(clock()).toISOString();
    if (action === "pause") {
      if (!who) return { status: 404, error: "No account found." };
      if (await isOwner(who.userId)) return { status: 400, error: "An owner account can't be paused or signed out from here." };
      if (!who.paused) await pause({ action: "pause", accountId: who.userId, reason: "other", note: "Safety check", by, requestId, at, paused: true });
      if (row.minor) return { done: "pause" }; // the picture stays locked and the row stays open
    }
    if (row.kind === "picture") {
      const answer = await invoke({ job: "decide", id, action: action === "ok" ? "back" : "remove", by });
      if (answer?.ok !== true) { if (answer?.error === "gone") return { status: 409, error: "Already done." }; throw new Error("Safety decision refused"); }
    } else {
      if (action !== "ok" && row.place === "post") { if ((await takeDown({ postId: row.postId, reason: "other" }))?.gone !== true) return { status: 503, error: "The post is still being removed. Try again." }; }
      if (action !== "ok" && row.place === "comment") await deleteComment({ postId: row.postId, commentId: row.commentId, userId: row.memberId });
      await close(id, { status: action === "ok" ? "back" : "removed", by, at });
    }
    // The pause wrote its own line under this request id.
    if (action !== "pause") await logLine({ action: action === "ok" ? "safety_ok" : "safety_remove", accountId: who?.userId || "", reason: "other", note: "", by, requestId, at }).catch(error => log("Safety log line could not be written", error?.name || "Error"));
    return { done: action };
  }
  return { list, act };
}
