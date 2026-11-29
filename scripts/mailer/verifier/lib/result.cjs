"use strict";
// One address's answer, in Bouncer's four words, with a reason and a 0-100 score.
//   deliverable    the server said this mailbox exists, and it says no to a made-up one
//   undeliverable  bad shape, no such domain, no mail server, or the server said no such mailbox
//   risky          the domain says yes to everything (accept-all), or the mailbox is full
//   unknown        we couldn't get an answer. Never treated as deliverable.

const SCORES = {
  "deliverable:mailbox_exists": 95,
  "risky:accept_all": 55,
  "risky:mailbox_full": 25,
  "unknown:*": 40,
  "undeliverable:*": 0,
};

function score(status, reason, shared) {
  const base = SCORES[`${status}:${reason}`] ?? SCORES[`${status}:*`] ?? 40;
  return status === "deliverable" || status === "risky" ? Math.max(0, base - (shared ? 10 : 0)) : base;
}

// retryable: an unknown that a later run may ask again (`--retry-unknown`); everything else is final.
function makeResult({ status, reason, acceptAll = "unknown", shared = false, free = false, provider = "", mx = "", reply = null, retryable = false, now = Date.now() }) {
  return {
    status, reason, acceptAll, shared, free, provider, mx,
    code: reply ? `${reply.code}${reply.enhanced ? ` ${reply.enhanced}` : ""}` : "",
    reply: reply ? reply.text.slice(0, 160) : "",
    score: score(status, reason, shared),
    retryable: status === "unknown" ? retryable : false,
    checkedAt: new Date(now).toISOString(),
  };
}

module.exports = { makeResult, score };
