"use strict";
// Opens a .zip by its table of contents (owner 2026-12-03: "Some Facebook guys will have a lot more than 2.5 GB of data").
// Instead of reading the whole download from start to finish, it reads the zip's directory at the end of the file and then
// only the files asked for, each with File.slice, so a 10 GB download costs the size of what is kept, not 10 GB of reading.
// Handles zip64 (downloads over 4 GB or with over 65,535 files). Returns null when the directory can't be read (a split or
// damaged zip): the caller falls back to reading the zip from the start.
(() => {
  const SIG_EOCD = 0x06054b50, SIG_LOC64 = 0x07064b50, SIG_EOCD64 = 0x06064b50, SIG_CENTRAL = 0x02014b50, SIG_LOCAL = 0x04034b50;
  const MAX_DIRECTORY = 256 * 1024 * 1024;
  const cache = new WeakMap();
  const bytesOf = async (file, start, end) => new Uint8Array(await file.slice(start, end).arrayBuffer());
  const u64 = (view, at) => view.getUint32(at, true) + view.getUint32(at + 4, true) * 2 ** 32;
  const decoder = new TextDecoder("utf-8");

  async function directory(file) {
    const tailStart = Math.max(0, file.size - (22 + 65535 + 20));
    const tail = await bytesOf(file, tailStart, file.size), view = new DataView(tail.buffer);
    let end = -1;
    for (let at = tail.length - 22; at >= 0; at--) if (view.getUint32(at, true) === SIG_EOCD) { end = at; break; }
    if (end < 0) return null;
    let count = view.getUint16(end + 10, true), size = view.getUint32(end + 12, true), offset = view.getUint32(end + 16, true);
    if (count === 0xffff || size === 0xffffffff || offset === 0xffffffff) {
      if (end < 20 || view.getUint32(end - 20, true) !== SIG_LOC64) return null;
      const at64 = u64(view, end - 20 + 8), head = await bytesOf(file, at64, at64 + 56), view64 = new DataView(head.buffer);
      if (head.length < 56 || view64.getUint32(0, true) !== SIG_EOCD64) return null;
      count = u64(view64, 32); size = u64(view64, 40); offset = u64(view64, 48);
    }
    if (size > MAX_DIRECTORY || offset + size > file.size) return null;
    const table = await bytesOf(file, offset, offset + size), tv = new DataView(table.buffer), entries = [];
    let at = 0;
    while (entries.length < count && at + 46 <= table.length) {
      if (tv.getUint32(at, true) !== SIG_CENTRAL) return null;
      const flags = tv.getUint16(at + 8, true), method = tv.getUint16(at + 10, true);
      let compressed = tv.getUint32(at + 20, true), length = tv.getUint32(at + 24, true), local = tv.getUint32(at + 42, true);
      const nameLength = tv.getUint16(at + 28, true), extraLength = tv.getUint16(at + 30, true), commentLength = tv.getUint16(at + 32, true);
      const name = decoder.decode(table.subarray(at + 46, at + 46 + nameLength));
      // zip64: the real sizes and offset sit in extra field 0x0001, in this order, only for the ones marked 0xffffffff.
      for (let x = at + 46 + nameLength, stop = x + extraLength; x + 4 <= stop;) {
        const id = tv.getUint16(x, true), len = tv.getUint16(x + 2, true);
        if (id === 1) {
          let y = x + 4;
          if (length === 0xffffffff) { length = u64(tv, y); y += 8; }
          if (compressed === 0xffffffff) { compressed = u64(tv, y); y += 8; }
          if (local === 0xffffffff) local = u64(tv, y);
        }
        x += 4 + len;
      }
      if (!name.endsWith("/") && !(flags & 1)) entries.push({ name, method, compressedSize: compressed, originalSize: length, offset: local });
      at += 46 + nameLength + extraLength + commentLength;
    }
    return entries;
  }

  // The file's bytes, or null if it can't be read (an unknown packing). Stored files are only sliced, never copied twice.
  async function extract(file, entry, inflateSync) {
    const head = await bytesOf(file, entry.offset, entry.offset + 30), view = new DataView(head.buffer);
    if (head.length < 30 || view.getUint32(0, true) !== SIG_LOCAL) return null;
    const start = entry.offset + 30 + view.getUint16(26, true) + view.getUint16(28, true);
    const raw = await bytesOf(file, start, start + entry.compressedSize);
    if (entry.method === 0) return raw;
    if (entry.method === 8 && inflateSync) return inflateSync(raw, { out: new Uint8Array(entry.originalSize) });
    return null;
  }

  async function open(file) {
    if (!file || typeof file.slice !== "function") return null;
    if (!cache.has(file)) cache.set(file, directory(file).catch(() => null));
    return cache.get(file);
  }

  window.danzstakZipIndex = { open, extract };
})();
