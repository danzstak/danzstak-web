// What a band keeps to vinyl (docs/tasks/104-one-release-sheet.md, step 0; owner, 30 Dec 2026: "vinyl tracks never go to streaming").
// It is that band's own rule, said once in the chat and kept: he never picks such a track by himself for a video or under a post. They name the track, and he uses it.
import { titleOf } from "./sigmund-files.mjs";
export const VINYL_ROW = "SIGMUND#VINYL", VINYL_MOST = 100, VINYL_AT_ONCE = 20;
const bare = value => ` ${(String(value || "").normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).join(" ")} `, plain = title => String(title).replace(/\s*[([].*$/, "") || String(title);
// The songs in a file's name: the song itself, or what one of his own videos was made with ("seven-judges + 01 The Delta 30s.mp4").
const titlesIn = name => { const file = String(name).split("/").pop(), made = file.match(/^(.+ \+ .+?) \d+s(?: \(\d+\))?\.mp4$/i); return made ? made[1].split(" + ").slice(1).map(titleOf) : [titleOf(file)]; };
const folderOf = name => String(name).split("/").slice(0, -1).join("/");
// A mark is a song or a whole record: a record's songs are the ones that lie in its folder. Another mix of a kept song is kept too.
export function heldBack(name, marks) { return (marks || []).some(mark => titlesIn(name).some(title => [title, plain(title)].some(one => bare(one) === bare(mark))) || bare(folderOf(name)).includes(bare(mark))); }
// What he may choose from: everything but those, unless their own words name the very song.
export const mayUse = (names, marks, said = "") => (names || []).filter(name => !heldBack(name, marks) || titlesIn(name).some(title => bare(said).includes(bare(plain(title)))));
// Only names they typed.
export function cleanVinyl(raw, typed) {
  const list = value => [...new Set((Array.isArray(value) ? value : []).map(name => String(name || "").replace(/\s+/g, " ").trim().slice(0, 80)).filter(name => bare(name).trim() && bare(typed).includes(bare(name))))].slice(0, VINYL_AT_ONCE), only = list(raw?.only), off = list(raw?.off).filter(name => !only.includes(name));
  return only.length || off.length ? { only, off } : null;
}
export const VINYL_SCHEMA = { type: "object", additionalProperties: false, required: ["only", "off"], properties: { only: { type: "array", items: { type: "string" } }, off: { type: "array", items: { type: "string" } } } };
export const VINYL_TURN = "vinyl: when they say that a song or a record of theirs is only on vinyl, or never goes to streaming or online, vinyl.only holds its names as they typed them. When they say that one may go online after all, vinyl.off holds them. That changes nothing about next. A question about vinyl, a plan to press a record, or a record that comes on vinyl and online is neither: then both are empty.";
export const vinylNote = names => names?.length ? `Kept to vinyl, their own rule: ${names.join(", ")}. Never offer it for streaming or a distributor, never write "out on all platforms" or a streaming link for it; say vinyl. You leave it out of videos and posts with music unless they name that very track.` : "";
// store: sigmund-machine.mjs. The row stays when a laptop goes: it is about the music, not about the machine.
export function createSigmundVinyl({ store }) {
  const names = async userId => (await store.list(userId, VINYL_ROW, { limit: 1 })).find(row => row.key === VINYL_ROW)?.names || [];
  return { names, mark: async (userId, { only = [], off = [] }) => { const had = await names(userId), gone = new Set([...only, ...off].map(bare)), now = [...only, ...had.filter(name => !gone.has(bare(name)))].slice(0, VINYL_MOST); if (now.length) await store.put(userId, VINYL_ROW, { names: now }); else if (had.length) await store.take(userId, VINYL_ROW); return now; } };
}
