// Which pitch a mail answers. A club presses Reply and its mail goes to the band's own address; the mail names the one it answers (In-Reply-To, References), and every pitch's
// name from the post office is kept with its thread. Only mail to that band counts: another band's pitch is never opened by it.
import { createHash } from "node:crypto";
export const answeredIds = (...headers) => [...new Set(headers.flatMap(value => [...String(value || "").matchAll(/<([\w-]{20,100})@(?:[a-z0-9-]+\.)?amazonses\.com>/gi)].map(match => match[1])))].slice(-12).reverse();
export async function pitchOf({ read, ids, artistId }) {
  for (const id of ids) {
    const row = await read({ userId: { S: "TOUR_MANAGER#PROVIDER_MESSAGE" }, tourId: { S: createHash("sha256").update(id).digest("hex") } });
    if (row?.artistId?.S === artistId && row.sendId?.S) return row.sendId.S;
  }
  return "";
}
