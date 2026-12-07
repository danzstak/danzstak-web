// Post link previews (owner 2026-11-29, a Facebook post box showing an empty grey "danzstak.com" card for
// feed.html#post-<id>: "Shares are bad need to fix these as well the preview").
//
// A link crawler never sees what follows "#", and feed.html carries no preview tags, so every shared post looked like a
// bare link. danzstak.com/p/<postId> (an Amplify 200 rewrite to GET /share/post/<postId>) answers crawlers with og: tags
// and people with a one-line page that opens the post in Mix.
//   - Only a Public post that is still there, outside a Tribe, shows its author, its words and its photo.
//   - Everything else (Friends, Just me, Tribe posts, removed or unknown posts) gets the general DanzStak card and no
//     detail at all: the page looks the same whether or not such a post exists.
//   - The photo is served at /p/<postId>/card.jpg straight from the post's own media, so Delete everywhere ends it.
export const SHARE_SITE = "https://danzstak.com";
export const POST_CARD_MAX_BYTES = 4 * 1024 * 1024; // a Lambda reply holds 6 MB, base64 adds a third
export const validPostId = id => /^[a-f0-9-]{36}$/.test(String(id || ""));
export const postShareLink = id => `${SHARE_SITE}/p/${id}`;

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[character]);
const clean = (value, max) => { const text = String(value ?? "").replace(/\s+/g, " ").trim(); return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text; };

// What a stored post may show to the open web: null unless it is Public, in nobody's Tribe and not removed.
export function publicPostPreview(item, authorName = "") {
  if (!item || !validPostId(item.postId?.S)) return null;
  if (item.audience?.S !== "public" || item.groupId?.S || item.placementRemoved?.BOOL === true) return null;
  const type = String(item.mediaType?.S || "");
  const key = String(item.mediaKey?.S || "");
  return {
    authorName: clean(authorName, 80), text: clean(item.content?.S, 300),
    // A photo post shows its photo; a video post shows the poster frame its author's phone took, when it has one.
    photoKey: key && type === "image" ? key : key && type === "video" && /^users\/[a-f0-9]{24}\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(String(item.posterKey?.S || "")) ? item.posterKey.S : "",
    video: Boolean(key) && type === "video",
    version: String(item.updatedAt?.S || item.createdAt?.S || "").replace(/\D/g, "").slice(0, 14)
  };
}

// GET /share/post/<id>/data (GROWTH part 1, owner 6 Dec): what post.html shows a visitor who isn't signed in. Only what
// the preview already shows the open web: the author's name, the words, the photo (or a video's poster frame) through
// danzstak.com/p/<id>/card.jpg, and whether it is a video. Never the author's account, email or the post's audience.
export function publicPostData(id, post) {
  if (!post) return null;
  const photo = post.photoKey ? `${postShareLink(id)}/card.jpg${post.version ? `?v=${post.version}` : ""}` : "";
  return { id, authorName: post.authorName || "", text: post.text || "", photo, video: Boolean(post.video) };
}

// The page for GET /share/post/<id>. post: publicPostPreview()'s answer, or null.
export function postSharePage({ id, post = null }) {
  const name = post?.authorName || "";
  const title = post ? (name ? `${name} on DanzStak` : "A post on DanzStak") : "DanzStak | The Digital Clubhouse";
  const about = post?.text || (post?.video ? "A video on DanzStak, the digital clubhouse for music culture." : post?.photoKey ? "A photo on DanzStak, the digital clubhouse for music culture." : "The digital clubhouse for music culture: connect, share, organize, and find your people.");
  const url = postShareLink(id);
  const photo = Boolean(post?.photoKey);
  const image = photo ? `${url}/card.jpg${post.version ? `?v=${post.version}` : ""}` : `${SHARE_SITE}/assets/danzstak-share-card.jpg`;
  const meta = (attribute, key, value) => `<meta ${attribute}="${key}" content="${escapeHtml(value)}">`;
  const head = [
    meta("name", "description", about), meta("property", "og:type", post ? "article" : "website"), meta("property", "og:site_name", "DanzStak"),
    meta("property", "og:title", title), meta("property", "og:description", about), meta("property", "og:url", url),
    meta("property", "og:image", image), meta("property", "og:image:secure_url", image),
    // The post's own photo keeps its shape, so no size is claimed for it; the general card is 1200x630.
    ...(photo ? [] : [meta("property", "og:image:type", "image/jpeg"), meta("property", "og:image:width", "1200"), meta("property", "og:image:height", "630")]),
    meta("property", "og:image:alt", post ? (name ? `A post by ${name}` : "A post on DanzStak") : "DanzStak"),
    meta("name", "twitter:card", "summary_large_image"), meta("name", "twitter:title", title), meta("name", "twitter:description", about), meta("name", "twitter:image", image)
  ].join("");
  // People: post.html shows a Public post to a visitor who isn't signed in and opens it in Mix for a member (GROWTH part 1).
  const open = `/post.html?id=${id}`;
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>${head}<link rel="canonical" href="${escapeHtml(url)}"></head><body><p><a href="${open}">Open this post on DanzStak</a></p><script>location.replace(${JSON.stringify(open)})</script></body></html>`;
  return {
    statusCode: 200,
    headers: {
      "strict-transport-security": "max-age=63072000; includeSubDomains; preload", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
      "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300",
      "content-security-policy": "default-src 'none'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    },
    body
  };
}
