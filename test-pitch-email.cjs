"use strict";
// The booking pitch's HTML part (infrastructure/auth-api/pitch-email.mjs; owner 13 Dec 2026, a phone screenshot of a
// pitch in Gmail: "Make this look better"). Phones showed the plain-text pitch's private links as walls of token
// characters. The HTML part must show no token and no long unbroken string, keep every word of the text the artist
// approved, link each private link exactly once, escape whatever the artist typed, and carry the postal address and the
// opt-out. The text part is unchanged.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

(async () => {
  const P = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/pitch-email.mjs")).href);
  const { pitchFooter, MADE_WITH_PITCH_LINK } = await import(pathToFileURL(path.join(__dirname, "infrastructure/auth-api/made-with.mjs")).href);
  const token = "ab".repeat(32), outreach = "cd".repeat(16);
  const epk = `https://danzstak.com/epk.html?outreach=${outreach}#token=${token}`;
  const reply = `https://danzstak.com/booking-reply.html#token=${token}`;
  const optOut = `https://danzstak.com/booking-opt-out.html#token=${token}`;
  const music = "https://thegills.bandcamp.com/album/the-bay?utm_source=very-long-tracking-value-1234567890";
  const message = [
    "Hello The Tide Pool booking team,", "",
    "I'm reaching out about The Gills from San Francisco, CA (Surf punk). We'd like to discuss a live performance on 2027-01-22.", "",
    `Listen: ${music}.`, "",
    `EPK: ${epk}`, "",
    "Are you accepting bookings for this date? Please share your availability, submission requirements, and deal terms.", "",
    "Thank you,", "The Gills",
    "---",
    "DanzStak LLC, 2063 Main St. #237, Oakley, CA 94561, USA",
    `Reply or offer dates securely: ${reply}`,
    `Don't want booking pitches through DanzStak? Opt out: ${optOut}`
  ].join("\n");
  const footer = pitchFooter({ artistName: "The Gills", venueName: "The Tide Pool", verified: true });
  const html = P.bookingEmailHtml({ body: message, footer, title: "The Gills — booking enquiry" });

  const visible = value => value.replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<title>[\s\S]*?<\/title>/g, " ").replace(/<div style="display:none[\s\S]*?<\/div>/, " ")
    .replace(/<[^>]+>/g, " ").replace(/&#10003;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const shown = visible(html);
  const hrefs = [...html.matchAll(/href="([^"]+)"/g)].map(match => match[1].replace(/&amp;/g, "&"));

  // What the screenshot showed: no token, no long unbroken string a phone has to wrap mid-word.
  assert.ok(!/[a-f0-9]{24,}/.test(shown), "no token is ever shown");
  assert.ok(!/https?:\/\//.test(shown), "no raw address is shown");
  for (const word of shown.split(/\s+/)) assert.ok(word.length <= 42, `nothing long and unbroken: ${word}`);

  // Every word of the text the artist approved is there (addresses become their labels), in the same order of facts.
  const words = text => text.replace(/https?:\/\/\S+/g, " ").split(/\s+/).map(word => word.replace(/:$/, "")).filter(Boolean);
  const pool = words(shown);
  for (const word of words(`${message}\n\n${footer}`)) {
    if (word === "---") continue;
    const at = pool.indexOf(word);
    assert.ok(at >= 0, `the word "${word}" is in the HTML`);
    pool.splice(at, 1);
  }
  assert.ok(shown.indexOf("Hello The Tide Pool") < shown.indexOf("Thank you,"), "the artist's words in their order");

  // Each private link exactly once, as a button or a short link; the music link shows where it goes.
  for (const url of [epk, reply, optOut, MADE_WITH_PITCH_LINK, music]) assert.equal(hrefs.filter(value => value === url).length, 1, `linked once: ${url.slice(0, 40)}`);
  assert.equal(hrefs.length, 5, "no other link");
  assert.match(html, />View the EPK<\/a>/);
  assert.match(html, />Reply or offer dates securely<\/a>/, "the reply button keeps its own words");
  assert.match(html, />Opt out<\/a>/);
  assert.match(html, />build your EPK free<\/a>/);
  assert.match(html, />thegills\.bandcamp\.com\/album\/the-bay<\/a>\./, "a plain link shows its site and path, never the query; the full stop stays outside");
  assert.equal(P.shortLink("https://www.example.com/a/very/long/path/that/goes/on/and/on/forever"), "example.com/a/very/long/path/that/goes/on…");

  // The law's lines are there: the postal address and the opt-out.
  assert.ok(shown.includes("DanzStak LLC, 2063 Main St. #237, Oakley, CA 94561, USA"));
  assert.ok(shown.includes("Don't want booking pitches through DanzStak?"));
  assert.ok(shown.includes("Verified artist on DanzStak."));
  assert.ok(!P.bookingEmailHtml({ body: message, footer: pitchFooter({ artistName: "A", venueName: "B" }) }).includes("Verified artist"), "the badge only for a verified act");

  // Whatever the artist typed is escaped; only https addresses become links.
  const typed = P.bookingEmailHtml({ body: `<script>alert(1)</script> "quoted" & <b>bold</b>\njavascript:alert(1) http://plain.example/x\n<img src=x onerror=alert(1)>`, footer: "" });
  assert.ok(!/<script>|<b>|<img/.test(typed), "no tag the artist typed survives");
  assert.match(typed, /&lt;script&gt;alert\(1\)&lt;\/script&gt; &quot;quoted&quot; &amp; &lt;b&gt;bold&lt;\/b&gt;/);
  assert.ok(!/href="(?:javascript|http:)/.test(typed), "no javascript: or http: link");
  assert.ok(!/<img|<script|<iframe|<form|<link /i.test(html), "no image, pixel, script or form in the email");

  // A reply in a thread: the same layout, no EPK button needed, no made-with line.
  const replyHtml = P.bookingEmailHtml({ body: "Thanks! 22 January works for us.", footer: "Reply from The Gills through DanzStak.\nVenue: The Tide Pool\nReply to this email to continue securely in the artist's DanzStak SYNC booking thread." });
  assert.ok(visible(replyHtml).includes("Reply from The Gills through DanzStak."));
  assert.ok(!replyHtml.includes("src=pitch"));

  // Sent as text and HTML together: the text is unchanged (the exact email the artist previewed).
  const index = fs.readFileSync(path.join(__dirname, "infrastructure/auth-api/index.mjs"), "utf8");
  assert.match(index, /import \{ bookingEmailHtml \} from "\.\/pitch-email\.mjs";/);
  const send = index.slice(index.indexOf("sendBookingEmail: async"), index.indexOf("sendBookingReply: async"));
  assert.match(send, /Text: \{ Data: `\$\{message\}\\n\\n\$\{pitchFooter\(\{ artistName, venueName, verified \}\)\}`, Charset: "UTF-8" \}/, "the text part as before");
  assert.match(send, /Html: \{ Data: bookingEmailHtml\(\{ body: message, footer: pitchFooter\(\{ artistName, venueName, verified \}\), title: subject \}\), Charset: "UTF-8" \}/, "the HTML from the same words");
  const replySend = index.slice(index.indexOf("sendBookingReply: async"), index.indexOf("sendBookingReply: async") + 2000);
  assert.match(replySend, /Text: \{ Data: `\$\{message\}\\n\\n\$\{replyFooter\}`/);
  assert.match(replySend, /Html: \{ Data: bookingEmailHtml\(\{ body: message, footer: replyFooter, title: subject \}\)/);
  assert.match(replySend, /const replyFooter = `Reply from \$\{safeArtistName\} through DanzStak\.\\nVenue: \$\{venueName\}\\nReply to this email to continue securely in the artist's DanzStak SYNC booking thread\.`;/, "the reply's words unchanged");

  console.log("Booking emails: HTML part with buttons, no token shown, every approved word kept, typed text escaped, text part unchanged.");
})().catch(error => { console.error(error); process.exit(1); });
