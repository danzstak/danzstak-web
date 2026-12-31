// "AI content" on Mix posts (owner 31 Dec 2026: "if someone posts a picture that looks ai i want an ai label in the post
// similar to facebook", with his Facebook post that reads "AI content" beside its date). Like Facebook, the label comes from
// what the photo file itself says, not from a guess at how it looks: AI tools and phone AI editors write it into the file.
// - IPTC's digital source type "trainedAlgorithmicMedia" (made by AI) or "compositeWithTrainedAlgorithmicMedia" (a photo
//   with AI parts), in the file's XMP or in its C2PA content credentials (ChatGPT, Gemini, Firefly, Google and Samsung
//   AI edits write it);
// - the settings Stable Diffusion tools (Automatic1111, ComfyUI) leave in a PNG.
// A photo with none of these says nothing either way, and gets no label unless its poster marks the post.
export const AI_MARKERS = [
  /trainedAlgorithmicMedia/i,
  /parameters\0[\s\S]{0,6000}?Steps: \d+, Sampler: /,
  /prompt\0\{[\s\S]{0,20000}?"class_type"/
];

export const aiMarked = bytes => {
  if (!bytes?.length) return false;
  const text = Buffer.from(bytes).toString("latin1");
  return AI_MARKERS.some(marker => marker.test(text));
};

// The start of the file holds XMP, EXIF and JPEG's C2PA segments; a PNG can keep its C2PA chunk at the end, so a large PNG
// is read at both ends. read(key, range) returns the bytes of that range, or null.
export const HEAD_BYTES = 1024 * 1024, TAIL_BYTES = 512 * 1024;
export async function aiMarkedMedia(key, read) {
  try {
    const head = await read(key, `bytes=0-${HEAD_BYTES - 1}`);
    if (aiMarked(head)) return true;
    if (/\.png$/i.test(key) && head?.length >= HEAD_BYTES) return aiMarked(await read(key, `bytes=-${TAIL_BYTES}`));
    return false;
  } catch { return false; }
}
