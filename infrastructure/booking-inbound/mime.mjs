const unfold = value => String(value || "").replace(/\r?\n[ \t]+/g, " ");
export const headerValue = (raw, name) => unfold(raw.split(/\r?\n\r?\n/, 1)[0]).match(new RegExp(`(?:^|\\r?\\n)${name}:\\s*([^\\r\\n]+)`, "i"))?.[1]?.trim() || "";
// The letters a mail was written in: Italian mail still comes as iso-8859-1 or windows-1252. Unknown ones read as UTF-8.
const lettersOf = type => { const named = type.match(/charset="?([\w-]+)/i)?.[1] || "utf-8"; try { return new TextDecoder(named); } catch { return new TextDecoder("utf-8"); } };
// Some programs send only a web page. Its words, without the page: nothing in it is opened or followed.
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", agrave: "à", egrave: "è", eacute: "é", igrave: "ì", ograve: "ò", ugrave: "ù", euro: "€" };
export const pageWords = html => String(html || "").replace(/<(style|script|head|title|blockquote)\b[\s\S]*?<\/\1\s*>/gi, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<br\s*\/?>|<\/(?:p|div|tr|li|h[1-6])\s*>/gi, "\n").replace(/<[^>]*>/g, "").replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,5})|([a-z]+));/gi, (whole, ten, hex, named) => { const code = ten ? Number(ten) : hex ? parseInt(hex, 16) : 0; return code ? (code <= 0x10ffff ? String.fromCodePoint(code) : "") : ENTITIES[named.toLowerCase()] ?? whole; }).replace(/[ \t\u00a0]+/g, " ").replace(/ ?\r?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const decodeQuotedPrintable = (value, letters) => {
  const source = String(value || "").replace(/=\r?\n/g, ""), chunks = [];
  for (let index = 0; index < source.length;) {
    const encoded = source.slice(index, index + 3);
    if (/^=[0-9A-F]{2}$/i.test(encoded)) {
      chunks.push(Buffer.from([parseInt(encoded.slice(1), 16)]));
      index += 3;
      continue;
    }
    const character = String.fromCodePoint(source.codePointAt(index));
    chunks.push(Buffer.from(character, "utf8"));
    index += character.length;
  }
  return letters.decode(Buffer.concat(chunks));
};
// "=?UTF-8?B?...?=": how a subject with accents travels.
export const decodeSubject = value => String(value || "").replace(/\?=\s+=\?/g, "?==?").replace(/=\?([\w-]+)\?([bq])\?([^?]*)\?=/gi, (whole, charset, how, text) => { try { return new TextDecoder(charset).decode(/b/i.test(how) ? Buffer.from(text, "base64") : Buffer.from(text.replace(/_/g, " ").replace(/=([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))), "latin1")); } catch { return whole; } });
export function decodePart(raw) { return partWords(raw, "text/plain") || pageWords(partWords(raw, "text/html")); }
function partWords(raw, wanted) {
  const split = raw.search(/\r?\n\r?\n/), headers = split >= 0 ? raw.slice(0, split) : "", body = split >= 0 ? raw.slice(split).replace(/^\r?\n\r?\n/, "") : raw;
  const type = headerValue(`${headers}\n\n`, "Content-Type").toLowerCase(), encoding = headerValue(`${headers}\n\n`, "Content-Transfer-Encoding").toLowerCase(), disposition = headerValue(`${headers}\n\n`, "Content-Disposition").toLowerCase();
  if (disposition.startsWith("attachment")) return "";
  if (type.includes("multipart/")) {
    const boundary = headerValue(`${headers}\n\n`, "Content-Type").match(/boundary=(?:"([^"]+)"|([^;\s]+))/i)?.slice(1).find(Boolean);
    if (!boundary) return "";
    return body.split(`--${boundary}`).slice(1).filter(part => part.trim() && !part.trimStart().startsWith("--")).map(part => partWords(part.replace(/^\r?\n/, "").replace(/\r?\n$/, ""), wanted)).find(text => text.trim()) || "";
  }
  if (!(type || "text/plain").includes(wanted)) return "";
  if (encoding === "base64") { try { return lettersOf(type).decode(Buffer.from(body.replace(/\s/g, ""), "base64")); } catch { return ""; } }
  return encoding === "quoted-printable" ? decodeQuotedPrintable(body, lettersOf(type)) : body;
}
// Where the old mail begins under an answer, in the languages clubs write in. Gmail breaks that line in two when it is long.
const QUOTED = /\r?\nOn .+wrote:\s*$|\r?\n(?:On|Il|Le|El|Am)\s[^\n]{0,200}(?:\n[^\n]{0,200})?(?:wrote|ha scritto|a écrit|escribió|schrieb)[ \u00a0]?:[ \t]*\r?$|\r?\n(?:From|Da|De|Von):\s.+$/im;
export function cleanReply(text) {
  return String(text || "").replace(/\u0000/g, "").split(QUOTED)[0].trim().slice(0, 4000);
}
export function receiptIsSafe(receipt) {
  const verdict = item => String(item?.status || "").trim().toUpperCase();
  const spam = verdict(receipt?.spamVerdict), virus = verdict(receipt?.virusVerdict);
  const authentication = [receipt?.dmarcVerdict, receipt?.dkimVerdict, receipt?.spfVerdict].map(verdict);
  return spam === "PASS" && virus === "PASS" && authentication.includes("PASS");
}

// Who answered a pitch. A club often answers from another address than the one it was written to (booking@ goes to somebody's own mailbox). The reply address
// carries a 64-character secret that only the mail to that club holds, so whoever has it got the pitch or was handed it. A machine's mail from elsewhere stays out.
export const fromAddress = value => String(value || "").match(/<?([^\s<>@]+@[^\s<>@]+)>?\s*$/)?.[1]?.toLowerCase() || "";
export function replySender({ from, envelope, recipient, automatic }) {
  const wrote = fromAddress(from), sent = fromAddress(envelope), club = fromAddress(recipient);
  if (!club) return { sender: "", other: false };
  if (wrote === club || sent === club) return { sender: club, other: false };
  return !wrote || automatic ? { sender: "", other: false } : { sender: wrote, other: true };
}
