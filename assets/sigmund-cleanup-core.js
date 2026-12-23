"use strict";
// "Clean up my profile" (owner 23 Dec 2026: "i should be able to ask sigmund to clean up my profile then it suggest posts to
// delete"; "sigmund should already delete duplicate posts", then "One tap first"). Plain functions, no DOM, no network: what
// the profile is missing, which posts are exact copies, and which others he'd let go, each with a reason worked out from
// the post itself. He only suggests; the member's tap does it. Tested in Node (test-sigmund-cleanup.cjs).
(function (root, factory) {
  const api = factory(typeof module === "object" && module.exports ? require("./sigmund-sort-core.js") : root.danzstakSigmundSort);
  if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakSigmundCleanup = api;
})(typeof globalThis === "object" ? globalThis : this, function (sorting) {
  const squash = value => String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
  const MONTH = 30 * 86400000;
  // Their own posts on their own page: not a Tribe's, not on somebody else's wall, not pinned.
  const own = posts => posts.filter(post => post.isOwner && !post.groupId && !post.pinnedUntil && (!post.profileOwnerMemberId || post.profileOwnerMemberId === post.userId));
  const pictures = post => [post.mediaUrl, ...(post.moreMediaUrls || [])].filter(Boolean);

  // Could be copies: the same words, the same original moment, the same kind and number of pictures, the same shared post.
  // One Facebook post with three photos comes in as three posts like that, so the pictures still have to match (copies).
  function alike(posts) {
    const groups = new Map();
    for (const post of own(posts)) { const key = JSON.stringify([squash(post.content), post.createdAt, post.mediaType || "", pictures(post).length, post.sharedPostId || ""]); groups.set(key, [...(groups.get(key) || []), post]); }
    return [...groups.values()].filter(group => group.length > 1);
  }
  // prints: postId → a fingerprint of its pictures ("" when there are none; missing when one couldn't be read: never a copy).
  // liked: postId → comments, reactions and shares. The one people answered stays, else the first one.
  function copies(posts, { prints = new Map(), liked = new Map() } = {}) {
    const out = [];
    for (const group of alike(posts)) {
      const same = new Map();
      for (const post of group) { const print = pictures(post).length ? prints.get(post.postId) : ""; if (print === undefined) continue; same.set(print, [...(same.get(print) || []), post]); }
      for (const list of same.values()) {
        if (list.length < 2) continue;
        const [keep, ...rest] = [...list].sort((a, b) => (liked.get(b.postId) || 0) - (liked.get(a.postId) || 0) || a.postId.localeCompare(b.postId));
        // A copy people answered is not thrown away with the rest: the member decides that one.
        for (const post of rest) if (!(liked.get(post.postId) > 0)) out.push({ post, keep: keep.postId });
      }
    }
    return out;
  }

  const SHOW_SOON = /\b(tonight|tomorrow|this (?:friday|saturday|sunday|weekend)|doors at|doors open|tickets? (?:here|on sale)|last chance|stasera|domani|questo (?:venerdi|sabato)|ce soir|demain|ce (?:vendredi|samedi)|esta noche|manana|este (?:viernes|sabado))\b/;
  const plain = value => squash(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // { post, reason, act }: act is what he'd do, "private" (Just me) or "delete".
  function letGo(posts, { now = Date.now(), kept = new Set(), skip = new Set() } = {}) {
    const out = [];
    for (const post of own(posts)) {
      if (kept.has(post.postId) || skip.has(post.postId) || post.featured) continue;
      const media = pictures(post).length > 0, words = squash(post.content), bare = words.replace(/https?:\/\/\S+/g, "").replace(/shared source:?/g, "").replace(/[^\p{L}\p{N}]+/gu, "");
      const add = (reason, act) => out.push({ post, reason, act });
      if (post.audience !== "private" && sorting.isPrivate(post.content)) add("private", "private");
      else if (!media && !post.sharedPostId && /^(imported photo|imported video|shared image)$/.test(words)) add("empty", "delete");
      else if (!media && !post.sharedPostId && !bare) add("link", "delete");
      else if (now - Date.parse(post.createdAt) > 2 * MONTH && SHOW_SOON.test(plain(post.content)) && !media) add("oldShow", "delete");
    }
    return out;
  }
  // What the profile itself still needs.
  function missing(profile) {
    const name = squash(profile.name).replace(/[^\p{L}\p{N}]/gu, ""), bio = squash(profile.bio).replace(/[^\p{L}\p{N}]/gu, "");
    return [!(profile.picture || profile.avatar) && "photo", !(profile.cover) && "cover", !bio && "bio", bio && bio === name && "bioName", !squash(profile.location) && "town", !squash(profile.website) && "link"].filter(Boolean);
  }
  // Their own public words for the AI profile: never a Just me post, never private life.
  function digest(profile, posts, max = 28000) {
    const lines = [`Account name: ${profile.name || ""}`, profile.bio ? `About: ${profile.bio}` : "", profile.location ? `Lives in: ${profile.location}` : "", "", "POSTS (newest first), from the member's own DanzStak profile:"].filter((line, index) => line || index === 3);
    let text = lines.join("\n"), used = 0;
    for (const post of own(posts).filter(post => post.audience !== "private" && !sorting.isPrivate(post.content)).sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
      const line = `\n${post.createdAt.slice(0, 10)} | timeline | ${String(post.content).replace(/\s+/g, " ").slice(0, 500)}`;
      if (text.length + line.length > max) break;
      text += line; used += 1;
    }
    return { text, posts: used };
  }
  const photos = posts => own(posts).filter(post => post.mediaType === "image" && post.mediaUrl && post.audience !== "private" && !sorting.isPrivate(post.content)).slice(0, 24);
  return { alike, copies, letGo, missing, digest, photos, pictures };
});
