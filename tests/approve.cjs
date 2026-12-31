"use strict";
// What the page sends when somebody ticks one email: the print of exactly these words, now (assets/booking-billing.js danzstakApproveEmail).
module.exports = (to, subject, message, at = Date.now()) => ({ print: require("node:crypto").createHash("sha256").update(`${to.trim().toLowerCase()}\n${subject.trim()}\n${message.trim()}`).digest("hex"), at: new Date(at).toISOString() });
