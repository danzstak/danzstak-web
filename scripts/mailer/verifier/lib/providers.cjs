"use strict";
// Who runs a domain's mail, read from its MX hosts. Big providers share one set of servers for millions of domains
// (a Google Workspace band domain lands on the same Google servers as gmail.com), so limits, back-off and the stop
// switch are kept per provider, and per MX host for everyone else.

const RULES = [
  { provider: "Gmail", key: "gmail", test: mx => /(^|\.)(google|googlemail)\.com$/.test(mx) || /\.l\.google\.com$/.test(mx) },
  { provider: "Outlook", key: "outlook", test: mx => /\.protection\.outlook\.com$/.test(mx) || /(^|\.)(hotmail|outlook|live)\.com$/.test(mx) },
  { provider: "Yahoo", key: "yahoo", test: mx => /(^|\.)yahoodns\.net$/.test(mx) || /(^|\.)(yahoo|aol)\.com$/.test(mx) },
];

// Last two labels (three for co.uk-style names) of a host: the "other" limiter key.
function hostBase(host) {
  const labels = String(host || "").toLowerCase().replace(/\.$/, "").split(".");
  const n = labels.length >= 3 && /^(co|com|net|org|ac|gov|edu)$/.test(labels.at(-2)) && labels.at(-1).length === 2 ? 3 : 2;
  return labels.slice(-n).join(".");
}

function providerFor(domain, mxHosts) {
  const hosts = (mxHosts || []).map(h => String(h).toLowerCase().replace(/\.$/, ""));
  for (const rule of RULES) if (hosts.some(rule.test)) return { provider: rule.provider, key: rule.key };
  if (/^(gmail|googlemail)\.com$/.test(domain)) return { provider: "Gmail", key: "gmail" };
  return { provider: "other", key: `other:${hostBase(hosts[0] || domain)}` };
}

// Bouncer's provider column names the MX operator ("google.com", "hotmail.com" ...): same four groups.
function groupOfBouncerProvider(value) {
  const v = String(value || "").toLowerCase();
  if (/google|gmail/.test(v)) return "Gmail";
  if (/outlook|hotmail|microsoft|live\.com|office365/.test(v)) return "Outlook";
  if (/yahoo|aol/.test(v)) return "Yahoo";
  return "other";
}

module.exports = { providerFor, hostBase, groupOfBouncerProvider };
