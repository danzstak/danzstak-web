"use strict";
// What a mail server's answer means. Order matters: the enhanced status code (5.1.1 ...) is the most reliable signal,
// then the wording. Anything unclear stays unclear: it never becomes "the mailbox exists".

const BLOCKED = /\b(block(ed|list)?|black ?list|spamhaus|barracuda|sorbs|spamcop|rbl|dnsbl|listed|reputation|banned|policy|not (allowed|permitted)|access denied|denied|prohibited|abuse|spam|S3150|PTR|reverse dns|rdns|helo|too many (connections|recipients|invalid)|rate limit|try again later|service unavailable|blocked using)\b/i;
const NOT_FOUND = /\b(user unknown|unknown user|unknown recipient|no such (user|mailbox|recipient|address|account)|does ?n[o']t exist|not exist|invalid (recipient|mailbox|address|user)|recipient (address )?rejected|mailbox (is )?(unavailable|not found|does not exist)|address rejected|undeliverable|not a valid (recipient|mailbox|address)|no mailbox|unrouteable|unroutable|account (has been )?(disabled|deactivated|closed|suspended)|disabled|inactive|not found|address unknown|user not found|does ?n[o']t have an? [\w.-]+ account)\b/i;
const FULL = /\b(mailbox (is )?full|over ?quota|quota exceeded|exceeded (storage|quota)|insufficient (system )?storage|out of storage)\b/i;

// reply -> one of: accepted | not_found | full | blocked | temporary | throttled | unclear
function classifyRcpt(reply) {
  const { code, enhanced, text } = reply;
  if (code === 250 || code === 251) return "accepted";
  if (code === 421) return "throttled";
  if (code >= 400 && code < 500) return /\b(block|spam|reputation|rate|too many|throttl|deferred due to)\b/i.test(text) ? "throttled" : "temporary";
  if (code < 500) return "unclear";
  if (/^5\.1\.(1|0|10|6)$/.test(enhanced) || /^5\.2\.1$/.test(enhanced)) return "not_found";
  if (enhanced === "5.2.2" || (code === 552 && FULL.test(text))) return "full";
  // Microsoft 365's directory check answers an unknown recipient with this exact wording.
  if (enhanced === "5.4.1" && /Recipient address rejected: Access denied/i.test(text)) return "not_found";
  if (/^5\.7\./.test(enhanced) || (code === 554 && !NOT_FOUND.test(text))) return "blocked";
  // "Relay access denied": this server doesn't take mail for the domain at all. Not a mailbox answer.
  if (/\brelay(ing)? (access )?denied\b/i.test(text)) return "unclear";
  if (BLOCKED.test(text) && !NOT_FOUND.test(text)) return "blocked";
  if (NOT_FOUND.test(text)) return "not_found";
  if (FULL.test(text)) return "full";
  return "unclear";
}

// Banner, EHLO and MAIL FROM answers: anything but success means the server won't talk to us.
function classifyStep(reply) {
  if (reply.code >= 200 && reply.code < 400) return "ok";
  if (reply.code === 421) return "throttled";
  if (reply.code >= 400 && reply.code < 500) return "temporary";
  return "blocked";
}

module.exports = { classifyRcpt, classifyStep };
