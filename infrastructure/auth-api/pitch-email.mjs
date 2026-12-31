// The booking pitch, as it looks in the club's inbox (owner 13 Dec 2026, a phone screenshot of a pitch in Gmail: "Make
// this look better"). The email has always been plain text, so phones showed every private link as a wall of token
// characters. It now goes as text and HTML together (multipart/alternative): the text part is unchanged, the exact email
// the artist previewed and approved; the HTML part is that same text, laid out, built only from it:
// - the same words in the same paragraphs, each escaped; nothing added but the label of a button that replaces a link
//   ("View the EPK"; the reply button keeps its own words);
// - the private EPK link and the "Reply or offer dates" link as buttons, the opt-out and "build your EPK free" as short
//   links, any other address as a short link that shows where it goes (never a token);
// - DanzStak's lines (who sent it, the venue, the postal address, the opt-out) in a quieter footer under a rule.
// Mail clients take only inline styles reliably, so everything is inline; the <style> block only adds dark mode and the
// narrow-phone layout where a client honours it. No tracking pixel, no script.
//
// The EPK preview (owner 13 Dec 2026, a screenshot of the pitch: "Should have a preview to the EPK"): the EPK line is a
// card, the way the EPK's link shows in WhatsApp or Messages: the EPK's own link-preview picture (the laminate card the
// artist's browser drew, danzstak.com/e/<id>/card.jpg) when the artist has "Show my EPK card in link previews" on, then
// the act's name, "genre · home town" and the View the EPK button. With the card off it is the same card without the
// picture. The picture's address is the EPK's, the same for every club the artist pitches (no outreach id, no token), so
// fetching it can't tell DanzStak which club opened the email: Help says DanzStak doesn't track email opens.
import { isVerifiedLine, mailLanguage, mailWords } from "./mail-words.mjs";
import { epkPreviewLine, epkShareLink, validEpkId } from "./epk-share-preview.mjs";

const URL_PATTERN = /https?:\/\/[^\s<>"']+/g;
const EPK_LINK = /^https:\/\/danzstak\.com\/epk\.html\?/;
const REPLY_LINK = /^https:\/\/danzstak\.com\/booking-reply\.html#token=/;
const OPT_OUT_LINK = /^https:\/\/danzstak\.com\/booking-opt-out\.html#token=/;
const MADE_WITH_LINK = /^https:\/\/danzstak\.com\/\?src=/;
const CARD_PICTURE = /^https:\/\/danzstak\.com\/e\/[a-z0-9-]{3,64}\/card\.jpg\?v=[a-f0-9]{1,16}$/;
export const EPK_BUTTON = "View the EPK";

const INK = "#121418", MUTED = "#5f5a53", RULE = "#e7e1d8", PAGE = "#f4f1ec", ACCENT = "#c2410c";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
// A link's address, escaped for an href (only https addresses become links; any other is shown as text).
const href = url => escapeHtml(url);
// What a plain link shows: where it goes, short, never a token or a long query.
export function shortLink(url) {
  try {
    const parsed = new URL(url), path = parsed.pathname === "/" ? "" : parsed.pathname;
    const shown = `${parsed.hostname.replace(/^www\./, "")}${path}`;
    return shown.length > 42 ? `${shown.slice(0, 41)}…` : shown;
  } catch { return "link"; }
}
// Trailing punctuation belongs to the sentence, not the address.
const splitUrl = raw => { const url = raw.replace(/[.,;:!?)\]]+$/, ""); return [url, raw.slice(url.length)]; };

// The dark (ink) button turns light in dark mode, so it never sinks into a dark card.
const button = (label, url, background) => {
  const ink = background === INK ? " ds-ink" : "";
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 18px;"><tr><td class="ds-btn-cell${ink}" style="border-radius:999px;background:${background};">` +
  `<a class="ds-btn${ink}" href="${href(url)}" style="display:inline-block;padding:13px 24px;border-radius:999px;background:${background};color:#ffffff;font-family:${FONT};font-size:15px;font-weight:600;line-height:1.2;text-decoration:none;">${escapeHtml(label)}</a>` +
  `</td></tr></table>`;
};
// The EPK preview for a pitch: epkItem is the EPK the pitch carries (its record), card its link-preview record
// (EPK_CARD_PARTITION). The picture only when that card is on, belongs to the same account and the EPK is published
// (the card's address answers only then); otherwise the name and line alone. null without an EPK.
export function bookingEpkPreview({ epkItem = null, card = null, userId = "", artistName = "" } = {}) {
  if (!epkItem?.plan?.S) return null;
  let kit = {};
  try { kit = JSON.parse(epkItem.plan.S) || {}; } catch { kit = {}; }
  const name = String(artistName || kit.artistName || "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (!name) return null;
  const publicId = epkItem.publicId?.S || "", version = String(card?.sig?.S || "").replace(/[^a-f0-9]/g, "").slice(0, 16);
  const on = epkItem.published?.BOOL === true && validEpkId(publicId) && Boolean(userId) && card?.ownerId?.S === userId && Boolean(card?.cardKey?.S) && card?.off?.BOOL !== true && Boolean(version);
  return { name, line: epkPreviewLine(kit), image: on ? `${epkShareLink(publicId)}/card.jpg?v=${version}` : "" };
}
// The card: picture (when there is one), "Electronic press kit", the name, the line, the button. Every part links to the
// EPK the pitch carries. Only a danzstak.com/e/<id>/card.jpg address is ever drawn as a picture.
function epkCard(epk, url, say) {
  const picture = CARD_PICTURE.test(epk.image || "")
    ? `<tr><td style="padding:0;line-height:0;"><a href="${href(url)}" style="display:block;text-decoration:none;"><img src="${escapeHtml(epk.image)}" width="480" height="252" alt="${escapeHtml(`${epk.name} EPK`)}" style="display:block;width:100%;max-width:480px;height:auto;border:0;border-radius:12px 12px 0 0;"></a></td></tr>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ds-epk" style="max-width:480px;margin:4px 0 18px;border:1px solid ${RULE};border-radius:12px;border-collapse:separate;">${picture}` +
    `<tr><td style="padding:14px 16px 0;"><p class="ds-muted" style="margin:0 0 2px;font-size:11px;line-height:1.4;letter-spacing:.08em;text-transform:uppercase;color:${MUTED};">${escapeHtml(say.kit)}</p>` +
    `<p style="margin:0;font-size:18px;font-weight:700;line-height:1.3;color:${INK};">${escapeHtml(epk.name)}</p>` +
    (epk.line ? `<p class="ds-muted" style="margin:2px 0 0;font-size:14px;line-height:1.4;color:${MUTED};">${escapeHtml(epk.line)}</p>` : "") +
    `</td></tr><tr><td style="padding:12px 16px 0;">${button(say.button, url, INK)}</td></tr></table>`;
}
const link = (label, url, color = ACCENT) => `<a class="ds-link" href="${href(url)}" style="color:${color};text-decoration:underline;">${escapeHtml(label)}</a>`;

// One line of the artist's words: text escaped, every address a short link (the EPK link reads "View the EPK").
function inline(line, say = mailWords("en")) {
  let out = "", at = 0;
  for (const match of line.matchAll(URL_PATTERN)) {
    const [url, rest] = splitUrl(match[0]);
    out += escapeHtml(line.slice(at, match.index));
    out += /^https:\/\//.test(url) ? link(EPK_LINK.test(url) ? say.button : shortLink(url), url) : escapeHtml(url);
    out += escapeHtml(rest);
    at = match.index + match[0].length;
  }
  return out + escapeHtml(line.slice(at));
}
// "<words>: <address>" on a line of its own.
const labelled = line => {
  const match = String(line).trim().match(/^(.*?)\s*(https:\/\/\S+)$/);
  return match ? { words: match[1].replace(/:\s*$/, "").trim(), url: match[2] } : null;
};
// "Don't want booking pitches through DanzStak? Opt out" → the sentence, and the words to link ("Opt out").
const leadAndLabel = words => {
  const cut = Math.max(words.lastIndexOf("? "), words.lastIndexOf(" · "));
  if (cut < 0) return ["", words];
  const sep = words.startsWith(" · ", cut) ? 3 : 2;
  return [words.slice(0, cut + sep), words.slice(cut + sep)];
};

const paragraphsOf = lines => {
  const out = [];
  let current = [];
  for (const line of lines) {
    if (line.trim()) current.push(line.trimEnd());
    else if (current.length) { out.push(current); current = []; }
  }
  if (current.length) out.push(current);
  return out;
};

// The booking email's HTML, from its text: `body` is the artist's words (with DanzStak's postal and opt-out lines after
// a line of "---", as the pitch has them), `footer` is DanzStak's own lines (pitchFooter, or a reply's footer), `epk` the
// EPK preview (bookingEpkPreview) that turns the EPK line into a card.
export function bookingEmailHtml({ body = "", footer = "", title = "", epk = null, language = mailLanguage(body) } = {}) {
  const say = mailWords(language);
  const lines = String(body).replace(/\r\n?/g, "\n").split("\n");
  const rule = lines.map(line => line.trim()).lastIndexOf("---");
  const words = rule >= 0 ? lines.slice(0, rule) : lines;
  const legal = rule >= 0 ? lines.slice(rule + 1) : [];

  // The artist's words: paragraphs as written; a paragraph that is only the EPK link (or "EPK: link") is a button.
  const bodyHtml = paragraphsOf(words).map(paragraph => {
    const only = paragraph.length === 1 ? labelled(paragraph[0]) : null;
    if (only && EPK_LINK.test(only.url) && (!only.words || only.words.length <= 40)) {
      const lead = only.words && !/^epk$/i.test(only.words) ? `<p style="margin:0 0 6px;">${escapeHtml(only.words)}</p>` : "";
      return lead + (epk?.name ? epkCard(epk, only.url, say) : button(say.button, only.url, INK));
    }
    return `<p style="margin:0 0 16px;">${paragraph.map(line => inline(line, say)).join("<br>")}</p>`;
  }).join("");

  // DanzStak's lines: the reply button first, then who sent it and for which venue, then the small print.
  let replyButton = "";
  const small = [], about = [];
  let verified = false, madeWith = "";
  for (const raw of [...legal, ...String(footer).replace(/\r\n?/g, "\n").split("\n")]) {
    const line = raw.trim();
    if (!line) continue;
    const parts = labelled(line);
    if (parts && REPLY_LINK.test(parts.url)) { replyButton = button(parts.words || "Reply or offer dates", parts.url, ACCENT); continue; }
    if (parts && (OPT_OUT_LINK.test(parts.url) || MADE_WITH_LINK.test(parts.url))) {
      const [lead, label] = leadAndLabel(parts.words);
      const html = `${escapeHtml(lead)}${link(label || shortLink(parts.url), parts.url, MUTED)}`;
      if (MADE_WITH_LINK.test(parts.url)) madeWith = html; else small.push(html);
      continue;
    }
    if (isVerifiedLine(line)) { verified = true; continue; }
    if (/^DanzStak LLC, /.test(line)) { small.unshift(escapeHtml(line)); continue; }
    about.push(inline(line));
  }
  const badge = verified
    ? `<p style="margin:0 0 10px;"><span style="display:inline-block;padding:4px 10px;border:1px solid ${RULE};border-radius:999px;font-size:12px;font-weight:600;color:${INK};" class="ds-badge">&#10003; ${escapeHtml(say.verified)}</span></p>`
    : "";
  const preheader = escapeHtml(words.find(line => line.trim()) || "").slice(0, 140);

  return `<!doctype html>
<html lang="${language || "en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeHtml(title)}</title>
<style>
@media (prefers-color-scheme: dark) {
  .ds-page { background:#0d0e10 !important; }
  .ds-card { background:#1a1b1e !important; border-color:#2c2d31 !important; }
  .ds-text, .ds-text p { color:#ecebe8 !important; }
  .ds-foot, .ds-foot p, .ds-made { color:#a6a29b !important; }
  .ds-rule { border-color:#2c2d31 !important; }
  .ds-link { color:#ff9a6b !important; }
  .ds-badge { color:#ecebe8 !important; border-color:#3a3b40 !important; }
  .ds-ink { background:#ecebe8 !important; color:#121418 !important; }
  .ds-epk { border-color:#2c2d31 !important; }
  .ds-text p.ds-muted { color:#a6a29b !important; }
}
@media (max-width: 480px) {
  .ds-pad { padding-left:20px !important; padding-right:20px !important; }
  .ds-btn-cell, .ds-btn { display:block !important; text-align:center !important; }
}
</style></head>
<body class="ds-page" style="margin:0;padding:0;background:${PAGE};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ds-page" style="background:${PAGE};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ds-card" style="max-width:560px;background:#ffffff;border:1px solid ${RULE};border-radius:16px;">
<tr><td class="ds-pad ds-text" style="padding:28px 28px 4px;font-family:${FONT};font-size:16px;line-height:1.55;color:${INK};">${bodyHtml}</td></tr>
<tr><td class="ds-pad" style="padding:0 28px 26px;"><div class="ds-rule ds-foot" style="border-top:1px solid ${RULE};padding-top:20px;font-family:${FONT};font-size:13px;line-height:1.5;color:${MUTED};">
${replyButton}${badge}${about.length ? `<p style="margin:0 0 14px;">${about.join("<br>")}</p>` : ""}${small.length ? `<p style="margin:0;font-size:12px;">${small.join("<br>")}</p>` : ""}
</div></td></tr>
</table>
${madeWith ? `<p class="ds-made" style="margin:16px 0 0;font-family:${FONT};font-size:12px;line-height:1.5;color:${MUTED};">${madeWith}</p>` : ""}
</td></tr></table>
</body></html>`;
}
