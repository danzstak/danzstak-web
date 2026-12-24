// Stills from a video, or one JPEG from a picture Rekognition can't open (WebP, HEIC), with the ffmpeg binary in the zip.
// The file is read from the function's own temporary disk only: ffmpeg gets no network protocol and no key.
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const run = (binary, args) => new Promise(resolve => execFile(binary, args, { timeout: 40000, maxBuffer: 4 * 1024 * 1024, env: {} }, (error, out, told) => resolve(String(told || ""))));
export async function stills(buffer, kind, count, binary = process.env.FFMPEG || fileURLToPath(new URL("./ffmpeg", import.meta.url))) {
  const folder = await mkdtemp(path.join(tmpdir(), "look-"));
  try {
    const file = path.join(folder, `in${/^[a-z0-9]{2,5}$/.test(kind || "") ? `.${kind}` : ""}`), safe = ["-hide_banner", "-nostdin", "-protocol_whitelist", "file"];
    await writeFile(file, buffer);
    const length = /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(await run(binary, [...safe, "-i", file]));
    const seconds = length ? Number(length[1]) * 3600 + Number(length[2]) * 60 + Number(length[3]) : 0;
    // Spread over the whole length, the first moment included.
    const moments = count > 1 && seconds > 0.5 ? Array.from({ length: Math.min(count, Math.max(2, Math.ceil(seconds))) }, (_, index, all) => index * seconds / Math.min(count, Math.max(2, Math.ceil(seconds)))) : [0];
    const found = [];
    for (let at = 0; at < moments.length; at += 4) {
      await Promise.all(moments.slice(at, at + 4).map(async (moment, offset) => {
        const out = path.join(folder, `${at + offset}.jpg`);
        await run(binary, [...safe, ...(moment ? ["-ss", moment.toFixed(2)] : []), "-i", file, "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2", "-q:v", "4", "-y", out]);
        const still = await readFile(out).catch(() => null);
        if (still?.length) found.push(still);
      }));
    }
    return found;
  } finally { await rm(folder, { recursive: true, force: true }); }
}
