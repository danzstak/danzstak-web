"use strict";
// Rampify conversions (owner 19 Dec 2026, Rampify spec cd50acec): the moments that matter are marked so the Traffic page
// shows which sources bring members. Only a label is sent, never personal data. This file loads (defer) right before
// the tracker tag, so it runs first. It is Rampify's documented "call before it loads" stub: an early call is queued and
// the tracker sends it in order after the page view. It is a file, not inline, because the CSP allows no inline script.
(() => {
  const rampify = window.rampify || (window.rampify = { q: [] });
  for (const method of ["trackConversion", "ready"]) {
    if (!rampify[method]) rampify[method] = function () { (rampify.q || (rampify.q = [])).push([method, arguments]); };
  }
  if (!rampify.decorateUrl) rampify.decorateUrl = url => url;
  // Labels: Rampify's standard ones (waitlist, signup, purchase, contact) or a short custom one. A fixed shape keeps
  // anything else (a name, an email address) from ever being sent by mistake.
  const LABEL = /^[a-z][a-z_]{1,31}$/;
  window.danzstakConversion = label => {
    if (typeof label !== "string" || !LABEL.test(label)) return false;
    try { window.rampify.trackConversion({ label }); return true; } catch { return false; }
  };
})();
