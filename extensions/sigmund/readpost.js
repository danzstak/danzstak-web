"use strict";
// One post, read on one tap (owner 26 Dec 2026: "sigmund needs to be able to read the posts and answer them"): the words the member marked, or else
// the words of the one post in the middle of the screen. Never its writer's name, never a second post, a comment list, a chat or a page of people.
(root => {
  if (root.sigmundReadPost) return;
  const MOST = 2000, tidy = text => String(text || "").replace(/[ \t\u00a0]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, MOST), OWN = "[data-ad-rendering-role='story_message'],[data-ad-comet-preview='message'],[data-ad-preview='message']";
  const box = node => node.getBoundingClientRect(), seen = node => { const at = box(node); return at.width > 40 && at.height > 10 && at.bottom > 60 && at.top < innerHeight && at.right > 0 && at.left < innerWidth; };
  const away = node => { const at = box(node), middle = innerHeight / 2; return at.top <= middle && at.bottom >= middle ? 0 : Math.min(Math.abs(at.top - middle), Math.abs(at.bottom - middle)); };
  const nearest = nodes => nodes.filter(seen).sort((a, b) => away(a) - away(b))[0];
  function read() {
    if (/^\/(messages|messenger_media)(\/|$)/.test(location.pathname)) return { result: "private" };
    const marked = tidy(getSelection()); if (marked.length >= 5) return { result: "ok", text: marked };
    // A post opened by itself lies over the group: then only that one counts.
    const open = [...document.querySelectorAll("[role='dialog']")].filter(node => seen(node) && node.querySelector(`${OWN},[role='article'],div[dir='auto']`)).at(-1);
    // First the post nearest the middle, then its own words. Words on a coloured background carry no mark of their own: then the longest in that post,
    // outside its comments, names, buttons and boxes.
    const POST = "[role='article'],[aria-posinset]", post = open || nearest([...document.querySelectorAll(POST)].filter(node => !node.parentElement.closest(POST))), long = (node, least) => tidy(node.innerText).length >= least;
    let found = post ? [...post.querySelectorAll(OWN)].find(node => long(node, 5)) : nearest([...document.querySelectorAll(OWN)].filter(node => long(node, 5)));
    if (!found && post) found = [...post.querySelectorAll("div[dir='auto']")].filter(node => { const inside = node.closest("[role='article']"); return !node.closest("a,button,h1,h2,h3,h4,[role='button'],[contenteditable='true'],[role='textbox']") && (!inside || inside === post || inside.contains(post) || !inside.parentElement.closest("[role='article']") && !/^(comment|reply|commento|risposta|commentaire|réponse|comentario|respuesta)/i.test(inside.getAttribute("aria-label") || "")) && long(node, 15); }).sort((a, b) => b.innerText.length - a.innerText.length)[0];
    return found ? { result: "ok", text: tidy(found.innerText) } : { result: "none" };
  }
  root.sigmundReadPost = { read };
})(globalThis);
