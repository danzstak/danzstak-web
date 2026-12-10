// The designed newsletter email (owner 9 Dec 2026: "Should have a place for images and videos", then his checklist:
// inbox hooks, masthead, core content, calls to action, footer).
//
// - Inbox: "<act> via DanzStak", the subject, and a preview line (the preheader) that mail apps show after it.
// - Masthead: the act's name in capitals and "Issue N", the same on every newsletter, so it reads like a regular thing.
// - Content: the writer's words. A blank line starts a paragraph, a line starting "- " is a bullet, **words** are bold,
//   and links work. Then up to 4 pictures (each with a caption) and one video, shown as its picture with a play mark
//   and linked to where it plays (email can't play video).
// - One main button: the writer's words and an https link.
// - Footer: the act's EPK, DanzStak, and the fan's own unsubscribe link in their language.
// Every value is escaped; links are https only. The plain-text copy carries the same words for mail apps without HTML.
export const PREHEADER_MAX = 150;
export const IMAGES_MAX = 4;
export const CAPTION_MAX = 140;
export const BUTTON_LABEL_MAX = 40;
export const URL_MAX = 500;
export const TRACKS_MAX = 4;
export const TRACK_TITLE_MAX = 80;

const clean = value => String(value ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
export const escapeHtml = value => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
export function httpsUrl(value) {
  const text = String(value ?? "").trim();
  if (!text || text.length > URL_MAX) return "";
  try { const url = new URL(text); return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password ? url.href : ""; } catch { return ""; }
}
export function youtubeId(value) {
  try {
    const url = new URL(value), host = url.hostname.replace(/^(www|m|music)\./, "");
    if (host === "youtu.be") return url.pathname.slice(1).match(/^[\w-]{11}$/)?.[0] || "";
    if (host === "youtube.com") return (url.searchParams.get("v") || url.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/)?.[1] || "").match(/^[\w-]{11}$/)?.[0] || "";
  } catch { /* not a link */ }
  return "";
}

// What the writer sends besides the subject and the words. keyOk(key) says whether a picture is the writer's own upload.
// Returns { preheader, images: [{ key, caption }], tracks: [{ title, url }], video: { url } | null,
// button: { label, url } | null } or { error }.
export function cleanExtras(body, keyOk) {
  const preheader = clean(body?.preheader).slice(0, PREHEADER_MAX);
  const images = [];
  for (const image of Array.isArray(body?.images) ? body.images : []) {
    const key = String(image?.key || "");
    if (!keyOk(key)) return { error: "That picture isn't one you uploaded. Add it again." };
    if (images.some(item => item.key === key)) continue;
    images.push({ key, caption: clean(image?.caption).slice(0, CAPTION_MAX) });
  }
  if (images.length > IMAGES_MAX) return { error: `Up to ${IMAGES_MAX} pictures a newsletter.` };
  // Owner 9 Dec: "Users should be able to add links to tracks as well."
  const tracks = [];
  for (const track of Array.isArray(body?.tracks) ? body.tracks : []) {
    const title = clean(track?.title).slice(0, TRACK_TITLE_MAX), link = String(track?.url || "").trim();
    if (!title && !link) continue;
    const url = httpsUrl(link);
    if (!url) return { error: "Each track link has to start with https://." };
    tracks.push({ title, url });
  }
  if (tracks.length > TRACKS_MAX) return { error: `Up to ${TRACKS_MAX} tracks a newsletter.` };
  let video = null;
  if (String(body?.video?.url || "").trim()) {
    const url = httpsUrl(body.video.url);
    if (!url) return { error: "The video link has to start with https://." };
    video = { url };
  }
  let button = null;
  const label = clean(body?.button?.label).slice(0, BUTTON_LABEL_MAX), link = String(body?.button?.url || "").trim();
  if (label || link) {
    const url = httpsUrl(link);
    if (!label) return { error: "Write the words on your button." };
    if (!url) return { error: "The button link has to start with https://." };
    button = { label, url };
  }
  return { preheader, images, tracks, video, button, look: cleanLook(body?.look) };
}

// Owner 9 Dec (with email template galleries: "There are many"): the writer picks one of these looks. Each is a set
// of colours, a heading face and a layout (where the first picture goes, how the masthead sits). Original designs;
// web-safe fonts only, so every mail app shows them. Contrast of ink on card and of the button words ≥ 4.5:1.
export const LOOKS = Object.freeze({
  backstage: { page: "#F4F4F2", card: "#FFFFFF", ink: "#0B0B0C", muted: "#55585E", line: "#E4E4E0", link: "#C2410C", headBg: "#0B0B0C", headInk: "#EDEDEA", headMuted: "#C9CCD1", rule: "#FF5A1F", play: "#FF5A1F", button: "#15803D", buttonInk: "#FFFFFF", font: "Arial,Helvetica,sans-serif", heading: "Arial Black,Arial,Helvetica,sans-serif", align: "left", hero: false, radius: 12, imageRadius: 8, upper: true },
  poster: { page: "#0B0B0C", card: "#151517", ink: "#EDEDEA", muted: "#A6A9AF", line: "#2E2E33", link: "#FF8A5B", headBg: "#FF5A1F", headInk: "#0B0B0C", headMuted: "#2A0E02", rule: "#0B0B0C", play: "#FF5A1F", button: "#FF5A1F", buttonInk: "#0B0B0C", font: "Arial,Helvetica,sans-serif", heading: "Impact,Arial Black,Arial,sans-serif", align: "center", hero: true, radius: 0, imageRadius: 0, upper: true },
  zine: { page: "#E6DDCB", card: "#FBF7EE", ink: "#121110", muted: "#4A4540", line: "#121110", link: "#B3261E", headBg: "#FBF7EE", headInk: "#121110", headMuted: "#4A4540", rule: "#E5452E", play: "#E5452E", button: "#121110", buttonInk: "#FBF7EE", font: "Georgia,'Times New Roman',serif", heading: "'Courier New',Courier,monospace", align: "left", hero: false, radius: 0, imageRadius: 0, upper: true, dashed: true },
  studio: { page: "#FFFFFF", card: "#FFFFFF", ink: "#16181D", muted: "#5B606B", line: "#E6E8EC", link: "#0F766E", headBg: "#FFFFFF", headInk: "#0F766E", headMuted: "#5B606B", rule: "#E6E8EC", play: "#0F766E", button: "#0F766E", buttonInk: "#FFFFFF", font: "'Helvetica Neue',Helvetica,Arial,sans-serif", heading: "'Helvetica Neue',Helvetica,Arial,sans-serif", align: "center", hero: true, radius: 16, imageRadius: 12, upper: false },
  neon: { page: "#07040F", card: "#120A24", ink: "#F1ECFF", muted: "#B9ADD9", line: "#2B1D4D", link: "#00E5FF", headBg: "#120A24", headInk: "#FF4FD8", headMuted: "#B9ADD9", rule: "#00E5FF", play: "#FF4FD8", button: "#00E5FF", buttonInk: "#07040F", font: "Arial,Helvetica,sans-serif", heading: "'Arial Black',Arial,sans-serif", align: "center", hero: true, radius: 14, imageRadius: 10, upper: true },
  festival: { page: "#0F2E26", card: "#FFF4E0", ink: "#14241F", muted: "#4E5D57", line: "#E8D9BC", link: "#9A3412", headBg: "#0F2E26", headInk: "#FFC93C", headMuted: "#FFE7A8", rule: "#FF6FA8", play: "#C2410C", button: "#0F2E26", buttonInk: "#FFC93C", font: "Verdana,Geneva,sans-serif", heading: "'Trebuchet MS',Verdana,sans-serif", align: "left", hero: false, radius: 24, imageRadius: 20, upper: false }
});
export const LOOK_IDS = Object.freeze(Object.keys(LOOKS));
export const cleanLook = value => LOOK_IDS.includes(String(value || "")) ? String(value) : "backstage";

const LINK = /https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;
// One line of the writer's words: escaped, **bold**, links made into links.
// wrap(url) gives the address the link points to (NEWS-DASHBOARD: a counted tap); without it, the link itself.
function inline(text, link = "#C2410C", wrap = url => url) {
  let html = "", at = 0;
  for (const match of String(text).matchAll(LINK)) {
    html += escapeHtml(text.slice(at, match.index)) + `<a href="${escapeHtml(wrap(match[0]))}" style="color:${link};text-decoration:underline">${escapeHtml(match[0])}</a>`;
    at = match.index + match[0].length;
  }
  html += escapeHtml(text.slice(at));
  return html.replace(/\*\*([^*\n]{1,200})\*\*/g, "<strong>$1</strong>");
}
// The words: paragraphs on blank lines, "- " bullets, single line breaks kept.
// The links in the words, in order (a counted tap names its link by this place).
export const textLinks = text => [...String(text || "").matchAll(LINK)].map(match => match[0]);
export function bodyHtml(text, link, track = null) {
  let n = 0;
  const wrap = track ? url => track("link", n++, url) : url => url;
  return String(text || "").split(/\n{2,}/).map(block => {
    const lines = block.split("\n");
    if (lines.every(line => /^\s*[-•]\s+/.test(line))) return `<ul style="margin:0 0 16px;padding-left:22px">${lines.map(line => `<li style="margin:0 0 6px">${inline(line.replace(/^\s*[-•]\s+/, ""), link, wrap)}</li>`).join("")}</ul>`;
    return `<p style="margin:0 0 16px">${lines.map(line => inline(line, link, wrap)).join("<br>")}</p>`;
  }).join("");
}

const WORDS = {
  en: { listen: "Listen", issue: "Issue {n}", watch: "Watch the video", epk: "{act} on DanzStak", sent: "Sent with DanzStak", unsubscribe: "Unsubscribe", why: "You're getting this because you joined {act}'s list on DanzStak.", test: "This is a test. Only you got it.", picture: "Picture", counted: "{act} sees how many opened this and tapped its links, never who." },
  it: { listen: "Ascolta", issue: "Numero {n}", watch: "Guarda il video", epk: "{act} su DanzStak", sent: "Inviata con DanzStak", unsubscribe: "Annulla l'iscrizione", why: "Ricevi questa email perché ti sei iscritto alla lista di {act} su DanzStak.", test: "Questa è una prova. L'hai ricevuta solo tu.", picture: "Foto", counted: "{act} vede quanti hanno aperto questa email e toccato i link, mai chi." },
  fr: { listen: "Écouter", issue: "Numéro {n}", watch: "Voir la vidéo", epk: "{act} sur DanzStak", sent: "Envoyée avec DanzStak", unsubscribe: "Se désabonner", why: "Vous recevez cet e-mail parce que vous êtes inscrit à la liste de {act} sur DanzStak.", test: "Ceci est un test. Vous seul l'avez reçu.", picture: "Photo", counted: "{act} voit combien ont ouvert cet e-mail et touché ses liens, jamais qui." },
  es: { listen: "Escuchar", issue: "Número {n}", watch: "Ver el vídeo", epk: "{act} en DanzStak", sent: "Enviada con DanzStak", unsubscribe: "Darse de baja", why: "Recibes este correo porque te apuntaste a la lista de {act} en DanzStak.", test: "Esto es una prueba. Solo te ha llegado a ti.", picture: "Foto", counted: "{act} ve cuántos abrieron este correo y tocaron sus enlaces, nunca quién." }
};
// The act's sign-off (owner 9 Dec: Eroticon's "Peace & Happiness - Love & Friendliness" on every newsletter, like every
// 12-inch he sells): one line the artist sets once, printed under the words of every newsletter on their list.
export const SIGNOFF_MAX = 120;
export const cleanSignoff = value => clean(value).slice(0, SIGNOFF_MAX);
export const signoffHtml = (signoff, L) => {
  const line = cleanSignoff(signoff);
  return line ? `<p style="margin:22px 0 4px;padding-top:14px;border-top:1px ${L.dashed ? "dashed" : "solid"} ${L.line};font-family:${L.heading};font-size:17px;line-height:24px;letter-spacing:0.5px;text-align:center;color:${L.ink}">${escapeHtml(line)}</p>` : "";
};
export const wordsFor = language => WORDS[language] || WORDS.en;
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => key in values ? values[key] : all);

// The email. images: [{ url, caption }] with url already public; video: { url }; button: { label, url };
// epkUrl: the act's public EPK (optional).
export function newsletterHtml({ act, subject, text, preheader = "", images = [], tracks = [], video = null, button = null, issue = 0, language = "en", unsubscribeLink, epkUrl = "", test = false, look = "backstage", web = false, track = null, openPixel = "", signoff = "" }) {
  // NEWS-DASHBOARD: track(kind, index, url) gives a counted tap's address; openPixel counts an open. Counts only, never who.
  const go = (kind, index, url) => track ? track(kind, index, url) : url;
  const w = wordsFor(language), name = act || "DanzStak", lang = WORDS[language] ? language : "en", L = LOOKS[cleanLook(look)];
  const thumb = video ? youtubeId(video.url) : "";
  const parts = [], pad = "24px", dash = L.dashed ? `border:2px dashed ${L.line};` : "";
  const picture = (image, edge) => `<img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.caption || w.picture)}" width="${edge ? 600 : 552}" style="display:block;width:100%;max-width:${edge ? 600 : 552}px;height:auto;border:0;border-radius:${edge ? 0 : L.imageRadius}px${L.dashed && !edge ? `;outline:2px solid ${L.ink}` : ""}">`;
  const caption = image => image.caption ? `<div style="margin-top:6px;font-size:14px;line-height:20px;color:${L.muted}">${escapeHtml(image.caption)}</div>` : "";
  const label = words => `<div style="margin:0 0 8px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${L.muted}">${escapeHtml(words)}</div>`;
  parts.push(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">${web ? '<base target="_blank">' : ""}<title>${escapeHtml(subject)}</title></head>`);
  parts.push(`<body style="margin:0;padding:0;background:${L.page};color:${L.ink};font-family:${L.font}">`);
  // The preheader: shown by mail apps after the subject, hidden in the email itself.
  if (preheader) parts.push(`<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preheader)}${"&#847;&zwnj;&nbsp;".repeat(30)}</div>`);
  parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${L.page}"><tr><td align="center" style="padding:16px 8px">`);
  parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:${L.card};border-radius:${L.radius}px;overflow:hidden;${dash}">`);
  if (test) parts.push(`<tr><td style="padding:10px ${pad};background:#FFF4E0;color:#7C2D12;font-size:14px">${escapeHtml(w.test)}</td></tr>`);
  // Masthead.
  parts.push(`<tr><td align="${L.align}" style="padding:22px ${pad} 18px;background:${L.headBg};color:${L.headInk};text-align:${L.align}${L.headBg === L.card ? `;border-bottom:${L.dashed ? `2px dashed ${L.line}` : `1px solid ${L.line}`}` : ""}"><div style="font-family:${L.heading};font-size:${L.align === "center" ? 30 : 26}px;line-height:34px;font-weight:900;letter-spacing:1px;${L.upper ? "text-transform:uppercase" : ""}">${escapeHtml(name)}</div>`);
  if (issue > 0) parts.push(`<div style="margin-top:6px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${L.headMuted}">${escapeHtml(fill(w.issue, { n: issue }))}</div>`);
  parts.push(`</td></tr><tr><td style="height:4px;background:${L.rule};font-size:0;line-height:0">&nbsp;</td></tr>`);
  // A hero look puts the first picture edge to edge under the masthead.
  const rest = L.hero && images.length ? images.slice(1) : images;
  if (rest !== images) parts.push(`<tr><td style="padding:0">${picture(images[0], true)}${images[0].caption ? `<div style="padding:6px ${pad} 0;font-size:14px;line-height:20px;color:${L.muted}">${escapeHtml(images[0].caption)}</div>` : ""}</td></tr>`);
  // Lead: the subject as the headline, then the words.
  parts.push(`<tr><td style="padding:24px ${pad} 8px;font-size:16px;line-height:25px;color:${L.ink}"><h1 style="margin:0 0 16px;font-family:${L.heading};font-size:24px;line-height:30px;color:${L.ink};text-align:${L.align}">${escapeHtml(subject)}</h1>${bodyHtml(text, L.link, track)}${signoffHtml(signoff, L)}</td></tr>`);
  for (const image of rest) parts.push(`<tr><td style="padding:0 ${pad} 16px">${picture(image, false)}${caption(image)}</td></tr>`);
  if (tracks.length) {
    parts.push(`<tr><td style="padding:0 ${pad} 16px">${label(w.listen)}`);
    for (const [index, item] of tracks.entries()) parts.push(`<a href="${escapeHtml(go("track", index, item.url))}" style="display:block;margin:0 0 8px;padding:12px 14px;border:1px ${L.dashed ? "dashed" : "solid"} ${L.line};border-radius:${Math.min(L.imageRadius, 10)}px;color:${L.ink};font-weight:700;text-decoration:none"><span style="color:${L.play}">&#9654;</span>&nbsp; ${escapeHtml(item.title || item.url)}</a>`);
    parts.push(`</td></tr>`);
  }
  if (video) {
    parts.push(`<tr><td style="padding:0 ${pad} 16px">`);
    if (thumb) parts.push(`<a href="${escapeHtml(go("video", 0, video.url))}" style="display:block;position:relative;text-decoration:none"><img src="https://i.ytimg.com/vi/${thumb}/hqdefault.jpg" alt="${escapeHtml(w.watch)}" width="552" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:${L.imageRadius}px"></a>`);
    parts.push(`<a href="${escapeHtml(go("video", 0, video.url))}" style="display:inline-block;margin-top:8px;padding:12px 18px;border-radius:999px;background:${L.ink};color:${L.card};font-weight:700;text-decoration:none">&#9654; ${escapeHtml(w.watch)}</a></td></tr>`);
  }
  if (button) parts.push(`<tr><td align="center" style="padding:8px ${pad} 24px"><a href="${escapeHtml(go("button", 0, button.url))}" style="display:inline-block;min-width:200px;padding:14px 24px;border-radius:${L.radius === 0 ? 0 : 999}px;background:${L.button};color:${L.buttonInk};font-size:16px;font-weight:700;text-align:center;text-decoration:none;${L.upper ? "text-transform:uppercase;letter-spacing:1px" : ""}">${escapeHtml(button.label)}</a></td></tr>`);
  // Footer.
  parts.push(`<tr><td style="padding:18px ${pad} 24px;border-top:1px ${L.dashed ? "dashed" : "solid"} ${L.line};font-size:13px;line-height:20px;color:${L.muted}">`);
  if (epkUrl) parts.push(`<div style="margin-bottom:8px"><a href="${escapeHtml(go("epk", 0, epkUrl))}" style="color:${L.ink};font-weight:700">${escapeHtml(fill(w.epk, { act: name }))}</a></div>`);
  // The web copy (NEWS-MIX) has no fan: no "why you got this", no unsubscribe link.
  if (!web) parts.push(`<div>${escapeHtml(fill(w.why, { act: name }))}</div>`);
  if (track || openPixel) parts.push(`<div style="margin-top:6px">${escapeHtml(fill(w.counted, { act: name }))}</div>`);
  parts.push(`<div style="margin-top:8px">${web ? "" : `<a href="${escapeHtml(unsubscribeLink)}" style="color:${L.muted};text-decoration:underline">${escapeHtml(w.unsubscribe)}</a> · `}<a href="https://danzstak.com/?src=news" style="color:${L.muted};text-decoration:underline">${escapeHtml(w.sent)}</a></div>`);
  parts.push(`</td></tr></table></td></tr></table>${openPixel ? `<img src="${escapeHtml(openPixel)}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0">` : ""}</body></html>`);
  return parts.join("");
}

// The plain-text copy of the extras, after the words.
export function extrasText({ images = [], tracks = [], video = null, button = null, language = "en" }) {
  const w = wordsFor(language), lines = [];
  for (const image of images) if (image.caption) lines.push(`[${w.picture}: ${image.caption}]`);
  for (const track of tracks) lines.push(`${w.listen}: ${track.title ? `${track.title} ` : ""}${track.url}`);
  if (video) lines.push(`${w.watch}: ${video.url}`);
  if (button) lines.push(`${button.label}: ${button.url}`);
  return lines.length ? `\n\n${lines.join("\n")}` : "";
}
