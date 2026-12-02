"use strict";
// A video post's picture box inside its frame, "x,y,w,h" as parts of the whole (0..1, 4 decimals), or "none".
// The box keeps at least a fifth of each side (a 2.39:1 film in a tall phone video is about a quarter), so a bad reading can never shrink a video to a sliver.
export function cleanMediaCrop(value) {
  if (value === "none") return "none";
  const parts = String(value ?? "").split(",");
  if (parts.length !== 4 || !parts.every(part => /^(0(\.\d{1,4})?|1(\.0{1,4})?)$/.test(part))) return undefined;
  const [x, y, w, h] = parts.map(Number);
  if (w < 0.2 || h < 0.2 || x + w > 1.0001 || y + h > 1.0001) return undefined;
  return parts.join(",");
}
