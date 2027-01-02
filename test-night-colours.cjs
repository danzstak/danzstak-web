"use strict";
// Night on full accounts (2 Jan 2027). Night follows the phone on every page that has moved to the magazine look. The first batches were looked at on
// empty accounts, so the calendar, follow-up notes and tour money, which show only with real data, kept Day's black words on a black page.
// Every fixed Day colour in these stylesheets now has its Night value right behind it. This test keeps it so, for what is added later too:
//   .card{background:#fff;color:#111}:where(.look-night) .card{background:#151517;color:#EDEDEA}
// :where() adds no strength, so Night shows exactly where that Day colour would have, and Day never reads it.
const assert = require("node:assert/strict"), fs = require("node:fs");
const MARK = ":where(.look-night)";
// A QR code has to stay dark on white to be read at the door.
const staysLight = [".is-ready .ticket-stub img"];
// Drawings that are pale in both looks: the film strip behind an empty Daily, a switch's knob, the route map's paper.
const paleDrawing = /story-placeholder|profile-share-toggle input|\.route-map svg/;
const files = fs.readdirSync("assets").filter(name => name.endsWith(".css") && !/^(ds-looks|sync-night)\.css$/.test(name) && fs.readFileSync(`assets/${name}`, "utf8").includes(MARK));
assert.ok(files.length >= 60, `the page stylesheets carry their Night values (${files.length})`);

const light = hex => { let h = hex.slice(1); if (h.length < 6) h = [...h].map(c => c + c).join(""); const [r, g, b] = [0, 2, 4].map(i => { const x = parseInt(h.slice(i, i + 2), 16) / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const blank = text => " ".repeat(text.length);
// The leaf rules of a stylesheet in order, each with the at-rules around it.
function rules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/"[^"\n]*"|'[^'\n]*'/g, quoted => quoted.replace(/[{};]/g, "_")), found = [], around = []; let from = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "{") { around.push([text.slice(from, i).trim(), i + 1]); from = i + 1; }
    else if (text[i] === "}") { const [selector, start] = around.pop(), body = text.slice(start, i); if (!body.includes("{")) found.push({ selector, body, around: around.map(([name]) => name).join(" ") }); from = i + 1; }
    else if (text[i] === ";" && (!around.length || around.at(-1)[0].startsWith("@"))) from = i + 1;
  }
  return found;
}
// What a rule needs at Night: a pale ground a dark one, dark words light ones. Words on a coloured or dark ground are right as they are.
function needs({ selector, body, around }) {
  if (/look-night|dark-mode|data-look|::backdrop|::-webkit|%|^from$|^to$|^@/.test(selector) || /keyframes|print|prefers-color-scheme/.test(around)) return [];
  const ground = body.match(/(?<![-\w])background(?:-color)?\s*:\s*([^;]*)/)?.[1] || "", pale = ground.match(/#[0-9a-f]{3,8}\b|\bwhite\b/i)?.[0], words = body.match(/(?<![-\w])color\s*:\s*(#[0-9a-f]{3,8})\s*(?:!important)?\s*(?:;|$)/i)?.[1];
  const art = /gradient|url\(/.test(ground), isPale = pale && !art && (pale.toLowerCase() === "white" || light(pale) > .55), out = [];
  // A fade between pale colours is a pale ground too. Stops with their own see-through amount (#fff8) are only a tint.
  const stops = /gradient/.test(ground) && !paleDrawing.test(selector) ? ground.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/gi) || [] : [];
  if (isPale || (stops.length && stops.every(stop => light(stop) > .55))) out.push("background");
  if (words && light(words) < .2 && !art && (isPale || !ground || /^(transparent|none|inherit|0)\b/.test(ground.trim()))) out.push("color");
  return out;
}
assert.deepEqual(needs({ selector: ".bar", body: "background:linear-gradient(transparent,#fff 30%)", around: "" }), ["background"], "a white fade needs a Night one");
assert.deepEqual(needs({ selector: ".bar", body: "background:linear-gradient(135deg,#fff8,#171717)", around: "" }), [], "a tint or a dark fade does not");
const missing = []; let counted = 0;
for (const file of files) {
  const all = rules(fs.readFileSync(`assets/${file}`, "utf8"));
  all.forEach((rule, index) => {
    const wanted = needs(rule); if (!wanted.length || staysLight.includes(rule.selector)) return;
    counted++;
    const next = all[index + 1], night = next && next.selector.includes(MARK) ? next.body : "";
    for (const property of wanted) if (!new RegExp(`(?<![-\\w])${property}(?:-color|-image)?\\s*:`).test(night)) missing.push(`${file}: ${rule.selector.replace(/\s+/g, " ").slice(0, 90)} sets a Day ${property} and has no Night ${property} right behind it`);
  });
}
// Main buttons and chosen tabs turn light at Night. A light ground names its dark words too, or the shared button:hover (light words) hides the label.
const wordless = [];
for (const file of files) for (const { selector, body } of rules(fs.readFileSync(`assets/${file}`, "utf8"))) {
  if (!selector.includes(MARK) || !/button|primary|submit|tab|chip|:hover/.test(selector)) continue;
  const ground = body.match(/(?<![-\w])background(?:-color)?\s*:\s*(#[0-9a-f]{3,8})\b/i)?.[1];
  if (ground && light(ground) > .55 && !/(?<![-\w])color\s*:/.test(body)) wordless.push(`${file}: ${selector.replace(/\s+/g, " ").slice(0, 110)}`);
}
assert.deepEqual(wordless, [], "a light ground at Night needs its dark words in the same rule");
assert.ok(counted > 700, `Day colours were found (${counted})`);
assert.deepEqual(missing, [], `Add the Night value right behind the rule, like  .card{background:#fff}${MARK} .card{background:#151517}`);
console.log(`Night colours: ${counted} rules with a fixed Day colour in ${files.length} stylesheets each carry their Night value.`);
