"use strict";
// A member's photo made ready for a post, in their own browser (docs/tasks/90-sigmund-post-plan.md): the right way up, straight, light and colour put right,
// cut only where the place takes no such shape. The photo they picked is never changed or kept. Nothing here touches a face, a body, a crowd or a place:
// it only turns, cuts and re-lights the whole picture.
//   danzstakPhotoFix.look(file) -> { width, height, dark, blurry, tilt, shades, paint({ fix, turn, at, whole }) -> { canvas, did, cut } }
(() => {
  const WIDEST = 1.9, TALLEST = 0.8, LONG = 1440, SMALL = 480, clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const sheet = (width, height) => { const canvas = document.createElement("canvas"); canvas.width = Math.max(1, Math.round(width)); canvas.height = Math.max(1, Math.round(height)); return canvas; };
  const small = image => { const scale = Math.min(1, SMALL / Math.max(image.width, image.height)), canvas = sheet(image.width * scale, image.height * scale), pen = canvas.getContext("2d", { willReadFrequently: true }); pen.drawImage(image, 0, 0, canvas.width, canvas.height); return pen.getImageData(0, 0, canvas.width, canvas.height); };
  const grey = ({ data, width, height }) => { const out = new Float32Array(width * height); for (let at = 0; at < out.length; at += 1) out[at] = data[at * 4] * 0.299 + data[at * 4 + 1] * 0.587 + data[at * 4 + 2] * 0.114; return out; };

  // How light it is, and where its darkest and lightest parts sit.
  function measure(pixels) {
    const light = grey(pixels), { width, height, data } = pixels, count = new Uint32Array(256); let sum = 0; for (const value of light) { count[Math.round(value)] += 1; sum += value; }
    const part = share => { let seen = 0; for (let value = 0; value < 256; value += 1) { seen += count[value]; if (seen >= light.length * share) return value; } return 255; }, mean = sum / light.length;
    // Sharpness: the strongest edges in a grid of parts, so a sharp singer in front of a soft crowd counts as sharp. A dark photo's grain has edges too, all over it:
    // so the photo is first made small and smooth (grain goes, real edges stay), and what the quieter parts still show is taken off.
    const times = Math.max(1, Math.round(Math.max(width, height) / 160)), wide = Math.floor(width / times), high = Math.floor(height / times), tiny = new Float32Array(wide * high), calm = new Float32Array(wide * high);
    for (let y = 0; y < high * times; y += 1) for (let x = 0; x < wide * times; x += 1) tiny[Math.floor(y / times) * wide + Math.floor(x / times)] += light[y * width + x] / (times * times);
    for (let y = 1; y < high - 1; y += 1) for (let x = 1; x < wide - 1; x += 1) { const at = y * wide + x; calm[at] = (4 * tiny[at] + 2 * (tiny[at - 1] + tiny[at + 1] + tiny[at - wide] + tiny[at + wide]) + tiny[at - wide - 1] + tiny[at - wide + 1] + tiny[at + wide - 1] + tiny[at + wide + 1]) / 16; }
    const across = 6, parts = []; for (let row = 0; row < across; row += 1) for (let column = 0; column < across; column += 1) { let total = 0, square = 0, n = 0; for (let y = Math.max(2, Math.floor(row * high / across)); y < Math.min(high - 2, Math.floor((row + 1) * high / across)); y += 1) for (let x = Math.max(2, Math.floor(column * wide / across)); x < Math.min(wide - 2, Math.floor((column + 1) * wide / across)); x += 1) { const at = y * wide + x, edge = 4 * calm[at] - calm[at - 1] - calm[at + 1] - calm[at - wide] - calm[at + wide]; total += edge; square += edge * edge; n += 1; } if (n) parts.push(square / n - (total / n) ** 2); }
    parts.sort((a, b) => b - a); const range = Math.max(12, part(0.98) - part(0.02)), sharp = ((parts[1] ?? parts[0] ?? 0) - (parts[Math.floor(parts.length * 0.67)] ?? 0)) / (range * range) * 1e4;
    // A colour cast only counts on parts that should be grey: neither dark, nor burnt out, nor plainly coloured (stage light stays as it is).
    const tone = [0, 0, 0]; let greys = 0; for (let at = 0; at < light.length; at += 1) { const red = data[at * 4], green = data[at * 4 + 1], blue = data[at * 4 + 2], high = Math.max(red, green, blue), low = Math.min(red, green, blue); if (light[at] > 60 && light[at] < 235 && high - low < high * 0.22) { tone[0] += red; tone[1] += green; tone[2] += blue; greys += 1; } }
    return { mean, low: part(0.005), high: part(0.995), bright: part(0.98), middle: part(0.5), sharp, cast: greys > light.length * 0.25 ? tone.map(value => value / greys) : null };
  }
  // The tilt of the long straight lines (a stage edge, a wall, a horizon), only when most of them agree. A line is many edge points in one row.
  function tiltOf(pixels) {
    const { width, height } = pixels, rough = grey(pixels), light = rough.slice(), STEP = 0.5, ANGLES = 37, reach = Math.ceil(Math.hypot(width, height)), votes = new Uint16Array(2 * ANGLES * reach * 2), long = Math.min(width, height) * 0.45;
    for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) { const at = y * width + x; light[at] = (rough[at] * 4 + 2 * (rough[at - 1] + rough[at + 1] + rough[at - width] + rough[at + width]) + rough[at - width - 1] + rough[at - width + 1] + rough[at + width - 1] + rough[at + width + 1]) / 16; }
    const turnOf = Array.from({ length: ANGLES }, (_, at) => { const turn = (at * STEP - 9) * Math.PI / 180; return [Math.cos(turn), Math.sin(turn)]; });
    for (let y = 1; y < height - 1; y += 1) for (let x = 1; x < width - 1; x += 1) {
      const at = y * width + x, across = light[at - width + 1] + 2 * light[at + 1] + light[at + width + 1] - light[at - width - 1] - 2 * light[at - 1] - light[at + width - 1], down = light[at + width - 1] + 2 * light[at + width] + light[at + width + 1] - light[at - width - 1] - 2 * light[at - width] - light[at - width + 1]; if (Math.hypot(across, down) < 40) continue;
      const upright = Math.abs(across) > Math.abs(down), turn = (upright ? Math.atan2(down * Math.sign(across), Math.abs(across)) : Math.atan2(-across * Math.sign(down), Math.abs(down))) * 180 / Math.PI; if (Math.abs(turn) > 13) continue;
      for (let bin = Math.max(0, Math.ceil((turn - 4 + 9) / STEP)); bin < ANGLES && bin * STEP - 9 <= turn + 4; bin += 1) { const [cos, sin] = turnOf[bin], row = Math.round(upright ? x * cos + y * sin : y * cos - x * sin) + reach; votes[((upright ? 0 : ANGLES) + bin) * reach * 2 + row] += 1; }
    }
    // The strongest first; its neighbours are the same line seen again, so they don't count twice.
    const lines = []; for (let set = 0; set < 2; set += 1) { const found = []; for (let bin = 0; bin < ANGLES; bin += 1) for (let row = 0; row < reach * 2 - 1; row += 1) { const from = (set * ANGLES + bin) * reach * 2 + row, many = votes[from] + votes[from + 1]; if (many >= long) found.push([many, bin * STEP - 9, row]); } found.sort((a, b) => b[0] - a[0]); const kept = []; for (const line of found.slice(0, 4000)) if (!kept.some(other => Math.abs(other[2] - line[2]) < 40 && Math.abs(other[1] - line[1]) <= 6)) kept.push(line); lines.push(...kept.slice(0, 12)); }
    if (!lines.length) return 0; const all = lines.reduce((sum, line) => sum + line[0], 0); lines.sort((a, b) => a[1] - b[1]); let seen = 0, middle = 0; for (const line of lines) { seen += line[0]; if (seen >= all / 2) { middle = line[1]; break; } }
    const agree = lines.filter(line => Math.abs(line[1] - middle) <= 1), power = agree.reduce((sum, line) => sum + line[0], 0), tilt = agree.reduce((sum, line) => sum + line[0] * line[1], 0) / power;
    return agree.length > 2 && power >= all * 0.7 && power >= Math.min(width, height) && Math.abs(tilt) >= 0.8 && Math.abs(tilt) <= 8 ? tilt : 0;
  }
  // One table for each colour: the ends pulled out, the middle lifted when the whole photo is dark (a dark room with bright stage lights stays as it is), a slight cast taken off. All of it held to gentle limits.
  function shades(seen) {
    const dim = seen.mean < 75 && seen.high < 185, low = Math.min(seen.low, 30), high = dim ? Math.max(seen.bright, 48) : Math.max(seen.high, 170), stretch = 255 / (high - low), middle = clamp((seen.middle - low) * stretch / 255, 0.02, 0.98), lift = dim ? clamp(Math.log(clamp(middle * 1.9, 0.32, 0.42)) / Math.log(middle), 0.5, 1) : seen.mean < 40 ? clamp(Math.log(clamp(middle * 1.9, 0.2, 0.42)) / Math.log(middle), 0.55, 1) : 1, even = seen.cast ? (seen.cast[0] + seen.cast[1] + seen.cast[2]) / 3 : 0, pull = seen.cast ? seen.cast.map(value => clamp(even / value, 0.88, 1.12)) : [1, 1, 1];
    const light = low > 22 || high < 205 || lift < 0.95, colour = pull.some(value => Math.abs(value - 1) > 0.03), table = pull.map(part => Uint8ClampedArray.from({ length: 256 }, (_, value) => { const one = light ? 255 * clamp((value - low) * stretch / 255, 0, 1) ** lift : value; return one * (colour ? part : 1); }));
    return { light: light ? lift < 0.95 ? "lighter" : "clearer" : "", colour, table };
  }

  async function look(file) {
    const image = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null); if (!image || image.width < 320 || image.height < 200) { image?.close(); return null; }
    const pixels = small(image), seen = measure(pixels), tilt = tiltOf(pixels), better = shades(seen);
    // fix: with his changes or the photo as it was; whole: nothing cut, to show what it was; turn: degrees; at: 0 to 1, which part stays when it has to be cut. The place's shape always holds.
    function paint({ fix = true, turn = fix ? -tilt : 0, at = 0.5, whole = false } = {}) {
      const angle = Math.abs(turn) * Math.PI / 180, wide = image.width, high = image.height, long = Math.max(wide, high) / Math.min(wide, high), keep = turn ? 1 / (Math.cos(angle) + long * Math.sin(angle)) : 1, inWide = wide * keep, inHigh = high * keep, shape = whole ? inWide / inHigh : clamp(inWide / inHigh, TALLEST, WIDEST), cutWide = Math.min(inWide, inHigh * shape), cutHigh = Math.min(inHigh, inWide / shape), cut = cutWide < inWide * 0.98 || cutHigh < inHigh * 0.98;
      const scale = Math.min(1, LONG / Math.max(cutWide, cutHigh)), canvas = sheet(cutWide * scale, cutHigh * scale), pen = canvas.getContext("2d"), left = (inWide - cutWide) * (at - 0.5), top = (inHigh - cutHigh) * (at - 0.5);
      pen.imageSmoothingQuality = "high"; pen.scale(scale, scale); pen.translate(cutWide / 2 - left, cutHigh / 2 - top); pen.rotate(turn * Math.PI / 180); pen.drawImage(image, -wide / 2, -high / 2); pen.setTransform(1, 0, 0, 1, 0, 0);
      if (fix && (better.light || better.colour)) { const sheetful = pen.getImageData(0, 0, canvas.width, canvas.height), all = sheetful.data; for (let dot = 0; dot < all.length; dot += 4) { all[dot] = better.table[0][all[dot]]; all[dot + 1] = better.table[1][all[dot + 1]]; all[dot + 2] = better.table[2][all[dot + 2]]; } pen.putImageData(sheetful, 0, 0); }
      return { canvas, cut, did: [...(turn ? ["straight"] : []), ...(cut ? ["cut"] : []), ...(fix && better.light ? [better.light] : []), ...(fix && better.colour ? ["colour"] : [])] };
    }
    return { width: image.width, height: image.height, dark: seen.high < 32 || seen.mean < 6, blurry: seen.sharp < 38, tilt, seen, paint, close: () => image.close() };
  }
  window.danzstakPhotoFix = { look, file: canvas => new Promise(done => canvas.toBlob(blob => done(blob), "image/jpeg", 0.88)) };
})();
