"use strict";
// Sigmund makes a short upright video on the band's own laptop (docs/tasks/95-sigmund-makes-the-media.md part 3b; owner 28 Dec 2026: "Sigmund needs to be able to make media used in
// posts", "Sigmund can use the server machines to do the work"). Drawn on a canvas from the band's own art and facts, packed by the web view's own encoder: nothing to install, nothing
// uploaded while it is made. No sound: DanzStak holds no music, and a library track is added in the app where it is posted.
(() => {
  // ---- One H.264 track in an MP4, the index first so it plays while it loads. Pure. samples: [{ bytes, key }], avcc: the encoder's own description. ----
  const join = parts => { const all = new Uint8Array(parts.reduce((n, one) => n + one.length, 0)); let at = 0; for (const one of parts) { all.set(one, at); at += one.length; } return all; };
  const u32 = (...list) => { const out = new Uint8Array(list.length * 4), view = new DataView(out.buffer); list.forEach((n, i) => view.setUint32(i * 4, n)); return out; }, u16 = (...list) => Uint8Array.from(list.flatMap(n => [n >> 8 & 255, n & 255])), word = text => Uint8Array.from(text, c => c.charCodeAt(0)), zero = n => new Uint8Array(n);
  const box = (name, ...parts) => { const body = join(parts); return join([u32(body.length + 8), word(name), body]); }, full = (name, flags, ...parts) => box(name, u32(flags), ...parts);
  const MATRIX = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);
  function mp4({ samples, avcc, width, height, fps }) {
    const long = samples.length, keys = samples.flatMap((one, i) => one.key ? [i + 1] : []), ftyp = box("ftyp", word("isom"), u32(512), word("isomiso2avc1mp41"));
    const avc1 = box("avc1", zero(6), u16(1), zero(16), u16(width, height), u32(0x480000, 0x480000, 0), u16(1), zero(32), u16(24, 0xffff), box("avcC", avcc));
    const index = at => box("moov", full("mvhd", 0, u32(0, 0, fps, long, 0x10000), u16(0x100, 0), zero(8), MATRIX, zero(24), u32(2)),
      box("trak", full("tkhd", 3, u32(0, 0, 1, 0, long), zero(8), u16(0, 0, 0, 0), MATRIX, u32(width * 65536, height * 65536)),
        box("mdia", full("mdhd", 0, u32(0, 0, fps, long), u16(0x55c4, 0)), full("hdlr", 0, u32(0), word("vide"), zero(12), word("Sigmund\0")),
          box("minf", full("vmhd", 1, zero(8)), box("dinf", full("dref", 0, u32(1), full("url ", 1))),
            box("stbl", full("stsd", 0, u32(1), avc1), full("stts", 0, u32(1, long, 1)), full("stss", 0, u32(keys.length, ...keys)), full("stsc", 0, u32(1, 1, long, 1)), full("stsz", 0, u32(0, long, ...samples.map(one => one.bytes.length))), full("stco", 0, u32(1, at)))))));
    return join([ftyp, index(ftyp.length + index(0).length + 8), box("mdat", ...samples.map(one => one.bytes))]);
  }
  if (typeof module === "object" && module.exports) { module.exports = { mp4 }; return; }

  // ---- The drawing. facts: { title, when, label }; look: { ground, ink, accent }; art: { mark, scene, logo } (the band's name as it draws it, its picture, DanzStak's logo). ----
  // Everything that matters stays between 200 and 1660: above and below it the app where it plays puts its own buttons and words.
  const W = 1080, H = 1920, FPS = 30, ease = n => 1 - (1 - Math.min(1, Math.max(0, n))) ** 4, fit = (g, text, most, size, face) => { do g.font = `${size}px ${face}`; while (g.measureText(text).width > most && (size -= 4) > 20); return size; };
  // seconds: what the band said when he asked how long. There is no length of his own; everything lands in step with theirs.
  const asked = seconds => { if (!(Number.isInteger(seconds) && seconds >= 5 && seconds <= 90)) throw new Error("HOW_LONG"); return seconds; };
  function draw(g, at, { facts, look, art, face, seconds }) {
    const t = at * 10 / asked(seconds);
    g.globalAlpha = 1; g.fillStyle = look.ground; g.fillRect(0, 0, W, H); const near = 1 + 0.005 * t, strips = 7, beat = 0.45, wide = 860 * near, tall = wide * art.scene.height / art.scene.width, left = (W - wide) / 2, top = 525;
    // The picture lands in seven strips, one a beat, from above and below in turn. Slow enough never to flicker.
    for (let i = 0; i < strips; i += 1) { const seat = [3, 1, 5, 0, 6, 2, 4][i], come = ease((t - 0.2 - i * beat) / 0.4); if (!come) continue; const cut = art.scene.width / strips; g.globalAlpha = come; g.drawImage(art.scene, seat * cut, 0, cut, art.scene.height, left + seat * wide / strips, top + (1 - come) * (i % 2 ? 700 : -700), wide / strips + 1, tall); }
    const name = ease((t - 3.5) / 0.6), mw = 900, mh = mw * art.mark.height / art.mark.width; if (name) { g.globalAlpha = name; g.drawImage(art.mark, (W - mw) / 2, 200 - (1 - name) * 160, mw, mh); }
    const line = (text, from, y, size, colour) => { const come = ease((t - from) / 0.5); if (!text || !come) return; g.globalAlpha = come; g.fillStyle = colour; g.textAlign = "center"; g.textBaseline = "alphabetic"; fit(g, text, 940, size, face); g.fillText(text, W / 2, y + (1 - come) * 60); };
    line(facts.title.toUpperCase(), 4.3, 1400, 210, look.accent); line(facts.when.toUpperCase(), 5.4, 1500, 84, look.ink); line(facts.label, 6.2, 1562, 44, look.ink);
    const end = ease((t - 7) / 0.6), lh = 72; if (end && art.logo) { g.globalAlpha = end; const lw = lh * art.logo.width / art.logo.height; g.drawImage(art.logo, (W - lw) / 2, 1590, lw, lh); } g.globalAlpha = 1;
  }
  async function make(all) {
    const count = FPS * asked(all.seconds), canvas = new OffscreenCanvas(W, H), g = canvas.getContext("2d", { alpha: false }), samples = []; let avcc = null, bad = null;
    const settings = { width: W, height: H, bitrate: 6e6, framerate: FPS, avc: { format: "avc" } }, codec = await (async () => { for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028"]) if ((await VideoEncoder.isConfigSupported({ ...settings, codec }).catch(() => ({}))).supported) return codec; return ""; })(); if (!codec) throw new Error("NO_H264");
    const coder = new VideoEncoder({ error: error => { bad = error; }, output: (chunk, extra) => { const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); samples.push({ bytes, key: chunk.type === "key" }); const own = extra?.decoderConfig?.description; if (own) avcc = new Uint8Array(ArrayBuffer.isView(own) ? own.buffer.slice(own.byteOffset, own.byteOffset + own.byteLength) : own.slice(0)); } });
    coder.configure({ ...settings, codec, latencyMode: "quality" });
    for (let i = 0; i < count && !bad; i += 1) { draw(g, i / FPS, all); const frame = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); coder.encode(frame, { keyFrame: i % 60 === 0 }); frame.close(); while (coder.encodeQueueSize > 8 && !bad) await new Promise(done => setTimeout(done, 5)); }
    if (!bad) await coder.flush(); if (bad || !avcc || samples.length !== count) throw bad || new Error("HALF"); coder.close(); return { bytes: mp4({ samples, avcc, width: W, height: H, fps: FPS }), codec };
  }
  window.danzstakVideo = { W, H, draw, make };
})();
