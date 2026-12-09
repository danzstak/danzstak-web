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
  return { preheader, images, tracks, video, button };
}

const LINK = /https:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]]/g;
// One line of the writer's words: escaped, **bold**, links made into links.
function inline(text) {
  let html = "", at = 0;
  for (const match of String(text).matchAll(LINK)) {
    html += escapeHtml(text.slice(at, match.index)) + `<a href="${escapeHtml(match[0])}" style="color:#C2410C;text-decoration:underline">${escapeHtml(match[0])}</a>`;
    at = match.index + match[0].length;
  }
  html += escapeHtml(text.slice(at));
  return html.replace(/\*\*([^*\n]{1,200})\*\*/g, "<strong>$1</strong>");
}
// The words: paragraphs on blank lines, "- " bullets, single line breaks kept.
export function bodyHtml(text) {
  return String(text || "").split(/\n{2,}/).map(block => {
    const lines = block.split("\n");
    if (lines.every(line => /^\s*[-•]\s+/.test(line))) return `<ul style="margin:0 0 16px;padding-left:22px">${lines.map(line => `<li style="margin:0 0 6px">${inline(line.replace(/^\s*[-•]\s+/, ""))}</li>`).join("")}</ul>`;
    return `<p style="margin:0 0 16px">${lines.map(inline).join("<br>")}</p>`;
  }).join("");
}

const WORDS = {
  en: { listen: "Listen", issue: "Issue {n}", watch: "Watch the video", epk: "{act} on DanzStak", sent: "Sent with DanzStak", unsubscribe: "Unsubscribe", why: "You're getting this because you joined {act}'s list on DanzStak.", test: "This is a test. Only you got it.", picture: "Picture" },
  it: { listen: "Ascolta", issue: "Numero {n}", watch: "Guarda il video", epk: "{act} su DanzStak", sent: "Inviata con DanzStak", unsubscribe: "Annulla l'iscrizione", why: "Ricevi questa email perché ti sei iscritto alla lista di {act} su DanzStak.", test: "Questa è una prova. L'hai ricevuta solo tu.", picture: "Foto" },
  fr: { listen: "Écouter", issue: "Numéro {n}", watch: "Voir la vidéo", epk: "{act} sur DanzStak", sent: "Envoyée avec DanzStak", unsubscribe: "Se désabonner", why: "Vous recevez cet e-mail parce que vous êtes inscrit à la liste de {act} sur DanzStak.", test: "Ceci est un test. Vous seul l'avez reçu.", picture: "Photo" },
  es: { listen: "Escuchar", issue: "Número {n}", watch: "Ver el vídeo", epk: "{act} en DanzStak", sent: "Enviada con DanzStak", unsubscribe: "Darse de baja", why: "Recibes este correo porque te apuntaste a la lista de {act} en DanzStak.", test: "Esto es una prueba. Solo te ha llegado a ti.", picture: "Foto" }
};
export const wordsFor = language => WORDS[language] || WORDS.en;
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => key in values ? values[key] : all);

// The email. images: [{ url, caption }] with url already public; video: { url }; button: { label, url };
// epkUrl: the act's public EPK (optional).
export function newsletterHtml({ act, subject, text, preheader = "", images = [], tracks = [], video = null, button = null, issue = 0, language = "en", unsubscribeLink, epkUrl = "", test = false }) {
  const w = wordsFor(language), name = act || "DanzStak", lang = WORDS[language] ? language : "en";
  const thumb = video ? youtubeId(video.url) : "";
  const parts = [];
  parts.push(`<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escapeHtml(subject)}</title></head>`);
  parts.push(`<body style="margin:0;padding:0;background:#F4F4F2;color:#0B0B0C;font-family:Arial,Helvetica,sans-serif">`);
  // The preheader: shown by mail apps after the subject, hidden in the email itself.
  if (preheader) parts.push(`<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(preheader)}${"&#847;&zwnj;&nbsp;".repeat(30)}</div>`);
  parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F4F4F2"><tr><td align="center" style="padding:16px 8px">`);
  parts.push(`<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden">`);
  if (test) parts.push(`<tr><td style="padding:10px 24px;background:#FFF4E0;color:#7C2D12;font-size:14px">${escapeHtml(w.test)}</td></tr>`);
  // Masthead.
  parts.push(`<tr><td style="padding:22px 24px 18px;background:#0B0B0C;color:#EDEDEA"><div style="font-size:26px;line-height:30px;font-weight:900;letter-spacing:1px;text-transform:uppercase">${escapeHtml(name)}</div>`);
  if (issue > 0) parts.push(`<div style="margin-top:6px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#C9CCD1">${escapeHtml(fill(w.issue, { n: issue }))}</div>`);
  parts.push(`</td></tr><tr><td style="height:4px;background:#FF5A1F;font-size:0;line-height:0">&nbsp;</td></tr>`);
  // Lead: the subject as the headline, then the words.
  parts.push(`<tr><td style="padding:24px 24px 8px;font-size:16px;line-height:25px"><h1 style="margin:0 0 16px;font-size:24px;line-height:30px">${escapeHtml(subject)}</h1>${bodyHtml(text)}</td></tr>`);
  for (const image of images) {
    parts.push(`<tr><td style="padding:0 24px 16px"><img src="${escapeHtml(image.url)}" alt="${escapeHtml(image.caption || w.picture)}" width="552" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:8px">`);
    if (image.caption) parts.push(`<div style="margin-top:6px;font-size:14px;line-height:20px;color:#55585E">${escapeHtml(image.caption)}</div>`);
    parts.push(`</td></tr>`);
  }
  if (tracks.length) {
    parts.push(`<tr><td style="padding:0 24px 16px"><div style="margin:0 0 8px;font-family:'Courier New',monospace;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#55585E">${escapeHtml(w.listen)}</div>`);
    for (const track of tracks) parts.push(`<a href="${escapeHtml(track.url)}" style="display:block;margin:0 0 8px;padding:12px 14px;border:1px solid #E4E4E0;border-radius:10px;color:#0B0B0C;font-weight:700;text-decoration:none"><span style="color:#FF5A1F">&#9654;</span>&nbsp; ${escapeHtml(track.title || track.url)}</a>`);
    parts.push(`</td></tr>`);
  }
  if (video) {
    parts.push(`<tr><td style="padding:0 24px 16px">`);
    if (thumb) parts.push(`<a href="${escapeHtml(video.url)}" style="display:block;position:relative;text-decoration:none"><img src="https://i.ytimg.com/vi/${thumb}/hqdefault.jpg" alt="${escapeHtml(w.watch)}" width="552" style="display:block;width:100%;max-width:552px;height:auto;border:0;border-radius:8px"></a>`);
    parts.push(`<a href="${escapeHtml(video.url)}" style="display:inline-block;margin-top:8px;padding:12px 18px;border-radius:999px;background:#0B0B0C;color:#FFFFFF;font-weight:700;text-decoration:none">&#9654; ${escapeHtml(w.watch)}</a></td></tr>`);
  }
  if (button) parts.push(`<tr><td align="center" style="padding:8px 24px 24px"><a href="${escapeHtml(button.url)}" style="display:inline-block;min-width:200px;padding:14px 24px;border-radius:999px;background:#15803D;color:#FFFFFF;font-size:16px;font-weight:700;text-align:center;text-decoration:none">${escapeHtml(button.label)}</a></td></tr>`);
  // Footer.
  parts.push(`<tr><td style="padding:18px 24px 24px;border-top:1px solid #E4E4E0;font-size:13px;line-height:20px;color:#55585E">`);
  if (epkUrl) parts.push(`<div style="margin-bottom:8px"><a href="${escapeHtml(epkUrl)}" style="color:#0B0B0C;font-weight:700">${escapeHtml(fill(w.epk, { act: name }))}</a></div>`);
  parts.push(`<div>${escapeHtml(fill(w.why, { act: name }))}</div>`);
  parts.push(`<div style="margin-top:8px"><a href="${escapeHtml(unsubscribeLink)}" style="color:#55585E;text-decoration:underline">${escapeHtml(w.unsubscribe)}</a> · <a href="https://danzstak.com/?src=news" style="color:#55585E;text-decoration:underline">${escapeHtml(w.sent)}</a></div>`);
  parts.push(`</td></tr></table></td></tr></table></body></html>`);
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
