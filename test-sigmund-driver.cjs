"use strict";
// Sigmund's driver (SIGMUND-BUILDS part 1, spec 66): the eight actions and nothing else, only inside [data-sigmund-zone],
// empty boxes only, Stop at once, Undo all puts back every box he changed, and no way to reach Save, Publish or Pay.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const read = file => fs.readFileSync(path.join(__dirname, file), "utf8");
const source = read("assets/sigmund-driver.js");

// A page small enough to read: elements, attributes, the few selectors the driver uses, bubbling events.
class El {
  constructor(tag, attrs = {}, kids = []) {
    this.tagName = tag.toUpperCase(); this.nodeType = 1; this.attrs = {}; this.kids = []; this.on = {}; this.parentElement = null; this.disabled = this.readOnly = this.hidden = this.checked = this.open = false; this.own = ""; this.value = ""; this.type = tag === "button" ? "submit" : tag === "input" ? "text" : ""; this.style = {};
    for (const [key, value] of Object.entries(attrs)) if (key in this && !["id", "name"].includes(key)) this[key] = value; else this.setAttribute(key, value);
    this.append(...kids);
    const self = this;
    this.dataset = new Proxy({}, { get: (_, key) => self.getAttribute(`data-${key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`) ?? undefined, set: (_, key, value) => { self.setAttribute(`data-${key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`, value); return true; } });
    this.classList = { add: name => { this.className = [...new Set([...this.className.split(" "), name])].join(" ").trim(); }, remove: name => { this.className = this.className.split(" ").filter(item => item !== name).join(" "); } };
  }
  get id() { return this.attrs.id || ""; } set id(value) { this.attrs.id = value; }
  get name() { return this.attrs.name || ""; }
  get className() { return this.attrs.class || ""; } set className(value) { this.attrs.class = value; }
  get options() { return this.kids; } get children() { return this.kids; } get childNodes() { return [...(this.own ? [{ nodeType: 3, textContent: this.own }] : []), ...this.kids]; }
  get textContent() { return this.own + this.kids.map(kid => kid.textContent).join(""); } set textContent(value) { this.own = String(value); this.kids = []; }
  get isConnected() { return this === root || Boolean(this.parentElement?.isConnected); }
  setAttribute(key, value) { this.attrs[key] = String(value); } getAttribute(key) { return this.attrs[key] ?? null; } hasAttribute(key) { return key in this.attrs; }
  append(...nodes) { for (const node of nodes) { node.remove(); node.parentElement = this; this.kids.push(node); } }
  remove() { if (this.parentElement) this.parentElement.kids = this.parentElement.kids.filter(kid => kid !== this); this.parentElement = null; }
  replaceChildren(...nodes) { for (const kid of [...this.kids]) kid.remove(); this.append(...nodes); }
  all() { return this.kids.flatMap(kid => [kid, ...kid.all()]); }
  matches(selector) { return selector.split(",").some(part => { const m = part.trim().match(/^([a-z]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/); if (!m) throw new Error(`selector ${part}`); return (!m[1] || this.tagName === m[1].toUpperCase()) && (m[2].match(/[\w-]+/g) || []).every(name => this.className.split(" ").includes(name)) && (m[3].match(/\[[^\]]+\]/g) || []).every(attr => { const [, key, , value] = attr.match(/^\[([\w-]+)(="([^"]*)")?\]$/); return value === undefined ? key in this.attrs : this.attrs[key] === value; }); }); }
  querySelectorAll(selector) { return this.all().filter(node => node.matches(selector)); } querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
  closest(selector) { for (let node = this; node; node = node.parentElement) if (node.matches(selector)) return node; return null; }
  addEventListener(type, run) { (this.on[type] ||= []).push(run); } removeEventListener(type, run) { this.on[type] = (this.on[type] || []).filter(item => item !== run); }
  dispatchEvent(event) { for (let node = this; node; node = event.bubbles ? node.parentElement : null) for (const run of [...(node.on[event.type] || [])]) run(event); }
  click() { if (this.disabled) return; if (this.type === "checkbox") this.checked = !this.checked; this.dispatchEvent({ type: "click", bubbles: true, target: this }); }
  scrollIntoView() {}
}
let root;
function page({ reduced = true, lang = "en" } = {}) {
  const h = (tag, attrs, ...kids) => new El(tag, attrs, kids), taps = [], events = [];
  const button = (id, attrs = {}) => { const node = h("button", { id, ...attrs }); node.addEventListener("click", () => taps.push(id)); return node; };
  const label = (words, node) => { const wrap = h("label", {}, node); wrap.own = words; return wrap; };
  const option = value => h("option", { value });
  const mix = button("mix", { type: "button", "aria-pressed": "false", "data-sigmund-item": "mix-1" });
  mix.addEventListener("click", () => mix.setAttribute("aria-pressed", String(mix.getAttribute("aria-pressed") !== "true")));
  root = h("html", {}); root.lang = lang;
  const body = h("body", {},
    h("section", { "data-sigmund-zone": "story" },
      label("Short biography", h("textarea", { id: "shortBio" })), label("Full biography", h("textarea", { id: "bio" })), label("Releases", h("textarea", { id: "releases" })), label("Shows", h("textarea", { id: "shows" })),
      h("details", {}, label("Work", h("input", { name: "work" }))),
      h("select", { id: "look", "data-sigmund-look": "", value: "techno" }, option("techno"), option("punk")),
      h("input", { id: "photo", type: "checkbox", "data-sigmund-item": "photo-1" }), mix,
      h("input", { id: "public", type: "checkbox" }), h("input", { id: "secret", type: "password" }), h("input", { id: "file", type: "file" }), h("input", { id: "revision", type: "hidden" }), h("input", { id: "locked", readOnly: true }),
      button("submitInside", { "data-sigmund-item": "submit", "aria-pressed": "false" }), button("trap", { type: "button", "data-sigmund-member": "trap" })),
    h("input", { id: "outside" }), h("textarea", { id: "outsideList" }), h("input", { id: "outsideTick", type: "checkbox", "data-sigmund-item": "outside" }),
    button("save", { "data-sigmund-member": "save" }), button("publish", { "data-sigmund-member": "publish" }), button("pay", { "data-sigmund-member": "pay" }));
  root.append(body);
  const document = { documentElement: root, body, createElement: tag => new El(tag), querySelectorAll: selector => root.querySelectorAll(selector) };
  const window = { on: {}, addEventListener() {}, dispatchEvent: event => events.push(event), matchMedia: () => ({ matches: reduced }), history: { pushState() {}, back() {} } };
  const context = vm.createContext({ window, document, HTMLElement: El, Event: class { constructor(type, init) { Object.assign(this, { type }, init); } }, CustomEvent: class { constructor(type, init) { Object.assign(this, { type }, init); } }, setTimeout, clearTimeout });
  vm.runInContext(source, context);
  const by = id => root.all().find(node => node.id === id || node.name === id);
  return { driver: window.danzstakSigmundDriver, by, taps, events, panel: () => root.querySelector(".sigmund-work"), line: () => root.querySelector(".sigmund-work-now").textContent };
}
const values = p => ["shortBio", "bio", "releases", "shows", "work", "look", "outside", "outsideList"].map(id => p.by(id).value).concat(["photo", "public", "outsideTick"].map(id => p.by(id).checked), p.by("mix").getAttribute("aria-pressed"));
const later = ms => new Promise(done => setTimeout(done, ms));

(async () => {
  // 1. The list is closed: one action that isn't on it, or one stray key, refuses the whole plan before anything moves.
  {
    const p = page(), before = values(p), good = { do: "fill", field: "bio", text: "Loud since 1988." };
    assert.deepEqual([...p.driver.actions].sort(), ["addRow", "fill", "highlight", "pickLook", "say", "scrollTo", "tick", "waitForMember"]);
    for (const bad of [{ do: "click", target: "save" }, { do: "eval", code: "1" }, { do: "constructor" }, { do: "__proto__" }, { do: "goto", url: "https://example.com" }, {}, null, "fill", [],
      { ...good, selector: "#save" }, { ...good, replace: true }, { do: "fill", field: "#save", text: "x" }, { do: "fill", field: "bio, #outside", text: "x" }, { do: "fill", field: "bio", text: 4 }, { do: "fill", field: "bio", text: " " }, { do: "fill", field: "bio", text: "x".repeat(5001) },
      { do: "highlight", target: "body *" }, { do: "scrollTo", section: "[data-x]" }, { do: "addRow", list: "releases", row: "one\ntwo" }, { do: "say", text: "hi", n: "<b>" }, { do: "waitForMember", button: "#publish" }]) {
      assert.equal(p.driver.check([good, bad]), false, JSON.stringify(bad));
      const result = await p.driver.run([good, bad]);
      assert.equal(result.ok, false); assert.deepEqual(values(p), before, `nothing moved: ${JSON.stringify(bad)}`);
    }
    for (const bad of [[], {}, "plan", undefined, Array(301).fill(good)]) assert.equal(p.driver.check(bad), false);
    assert.equal(p.driver.check([good]), true);
    assert.match(p.line(), /Nothing was changed/);
  }
  // 2. Outside the zone nothing can be reached, whatever the name; the rest of the plan still runs.
  {
    const p = page();
    const result = await p.driver.run([{ do: "fill", field: "outside", text: "x" }, { do: "addRow", list: "outsideList", row: "x" }, { do: "tick", item: "outside" }, { do: "scrollTo", section: "save" }, { do: "highlight", target: "outside" }, { do: "fill", field: "save", text: "x" }, { do: "tick", item: "save" }, { do: "tick", item: "publish" }, { do: "fill", field: "bio", text: "Loud since 1988." }]);
    assert.equal(result.refused, 8); assert.equal(p.by("bio").value, "Loud since 1988.");
    assert.equal(p.by("outside").value, ""); assert.equal(p.by("outsideList").value, ""); assert.equal(p.by("outsideTick").checked, false); assert.deepEqual(p.taps, []);
    assert.deepEqual(Object.keys(p.events[0].detail).sort(), ["filled", "offered", "ok", "refused", "stopped", "undone"], "counts only");
  }
  // 3. Inside the zone: no password, file, hidden or read-only box, no unmarked tick box (what is public stays the member's), no submit button, no look or choice that isn't in the list.
  {
    const p = page();
    const result = await p.driver.run([...["secret", "file", "revision", "locked", "public"].map(field => ({ do: "fill", field, text: "x" })), { do: "tick", item: "public" }, { do: "tick", item: "submit" }, { do: "pickLook", name: "polka" }, { do: "fill", field: "look", text: "polka" }]);
    assert.equal(result.refused, 9); assert.equal(result.filled, 0); assert.deepEqual(p.taps, []); assert.equal(p.by("public").checked, false);
  }
  // 4. Empty boxes only. The member's own words stay; his version waits behind Use mine; Undo all puts every box back.
  {
    const p = page(); p.by("bio").value = "My own words."; p.by("shows").value = "CBGB, 1989";
    const before = values(p);
    const result = await p.driver.run([{ do: "say", text: "Adding your {n} releases…", n: 2 }, { do: "fill", field: "shortBio", text: "Short." }, { do: "fill", field: "bio", text: "His words." }, { do: "addRow", list: "releases", row: "One — LP — 1996" }, { do: "addRow", list: "releases", row: "Two — EP — 1998" }, { do: "addRow", list: "releases", row: "Two — EP — 1998" }, { do: "addRow", list: "shows", row: "Gilman, 1991" }, { do: "addRow", list: "shows", row: "Slim's, 1992" }, { do: "fill", field: "work", text: "DJ" }, { do: "tick", item: "photo-1" }, { do: "tick", item: "mix-1" }, { do: "pickLook", name: "punk" }]);
    assert.equal(result.ok, true); assert.equal(result.offered, 2);
    assert.deepEqual([p.by("shortBio").value, p.by("bio").value, p.by("shows").value, p.by("releases").value, p.by("work").value, p.by("look").value, p.by("photo").checked, p.by("mix").getAttribute("aria-pressed")], ["Short.", "My own words.", "CBGB, 1989", "One — LP — 1996\nTwo — EP — 1998", "DJ", "punk", true, "true"]);
    assert.equal(p.by("work").closest("details").open, true, "a folded part opens so the member sees it");
    assert.match(p.line(), /Nothing is saved until you save it/);
    const offers = p.panel().querySelector(".sigmund-work-offers").querySelectorAll("li"); assert.equal(offers.length, 2);
    assert.match(offers[0].textContent, /I left this as you wrote it: Full biography/); assert.match(offers[1].textContent, /Gilman, 1991\nSlim's, 1992/);
    offers[0].querySelector(".sigmund-work-use").click();
    assert.equal(p.by("bio").value, "His words.", "Use mine is the member's tap");
    p.by("outside").value = "typed meanwhile";
    p.driver.undoAll(); await later(5);
    before[6] = "typed meanwhile";
    assert.deepEqual(values(p), before); assert.equal(p.panel().querySelector(".sigmund-work-offers").querySelectorAll("li").length, 0);
    assert.match(p.line(), /back as it was/); assert.deepEqual(p.taps, ["mix", "mix"], "the only taps are the marked item, on and off");
  }
  // 5. A look the member chose is theirs too.
  {
    const p = page(); p.by("look").value = "punk";
    const result = await p.driver.run([{ do: "pickLook", name: "techno" }]);
    assert.equal(p.by("look").value, "punk"); assert.equal(result.offered, 1);
  }
  // 6. Stop halts mid-word: no half-typed line, what was finished stays, Undo all still works. The member's typing wins.
  {
    const p = page({ reduced: false });
    const running = p.driver.run([{ do: "fill", field: "shortBio", text: "Short." }, { do: "fill", field: "bio", text: "A line long enough to be typed out letter by letter." }, { do: "fill", field: "work", text: "DJ" }], { pace: 0.2 });
    while (!p.by("bio").value) await later(1);
    assert.equal(p.panel().querySelector(".sigmund-work-stop").disabled, false);
    p.panel().querySelector(".sigmund-work-stop").click();
    const result = await running;
    assert.equal(result.stopped, true); assert.deepEqual([p.by("shortBio").value, p.by("bio").value, p.by("work").value], ["Short.", "", ""]);
    assert.match(p.line(), /still here and not saved/);
    p.panel().querySelector(".sigmund-work-undo").click(); await later(5); assert.equal(p.by("shortBio").value, "");
    const typing = p.driver.run([{ do: "fill", field: "bio", text: "A line long enough to be typed out letter by letter." }], { pace: 0.2 });
    while (!p.by("bio").value) await later(1);
    p.by("bio").value = "Mine"; await typing; assert.equal(p.by("bio").value, "Mine");
  }
  // 7. waitForMember watches the member's own button, never taps it, and only one outside the zone counts.
  {
    const p = page(); let over = false;
    const running = p.driver.run([{ do: "waitForMember", button: "trap" }, { do: "waitForMember", button: "save" }, { do: "fill", field: "work", text: "DJ" }]).then(result => { over = true; return result; });
    await later(20); assert.equal(over, false); assert.deepEqual(p.taps, []); assert.equal(p.by("work").value, "");
    assert.equal((await p.driver.run([{ do: "say", text: "again" }])).busy, true, "one build at a time");
    p.by("save").click(); const result = await running;
    assert.equal(result.refused, 1); assert.equal(p.by("work").value, "DJ"); assert.deepEqual(p.taps, ["save"]);
  }
  // 8. Stop and Undo all are there from the first moment; a polite live region; the member's language.
  {
    const p = page({ lang: "it" }); p.driver.open();
    assert.equal(p.panel().querySelector(".sigmund-work-stop").textContent, "Ferma"); assert.equal(p.panel().querySelector(".sigmund-work-undo").textContent, "Annulla tutto");
    assert.equal(p.panel().querySelector(".sigmund-work-now").getAttribute("aria-live"), "polite");
  }
  // 9. The code and the real pages.
  assert.doesNotMatch(source, /\beval\b|new Function|innerHTML|insertAdjacentHTML|\bfetch\(|location\s*[.=]|\.submit\(|requestSubmit|\.focus\(/, "no code from outside, no requests, no page changes, no moved focus");
  assert.equal((source.match(/\.click\(\)/g) || []).length, 2, "his only taps: a marked item, and putting it back");
  const languages = source.match(/const WORDS = \{[\s\S]*?\n  \};/)[0], keys = Object.keys(vm.runInNewContext(`(${source.match(/const EN = (\{.*\});/)[1]})`)).sort();
  const spoken = vm.runInNewContext(`(${languages.replace("const WORDS = ", "").replace(/;$/, "")})`);
  for (const code of ["it", "fr", "es"]) { assert.deepEqual(Object.keys(spoken[code]).sort(), keys, code); for (const key of ["left", "used"]) assert.match(spoken[code][key], /\{field\}/); }
  const editor = read("assets/profile-editor.js"), form = editor.slice(editor.indexOf("panel.innerHTML ="), editor.indexOf("// Keep profile controls beside"));
  // Every zone on the real pages holds no Save, Publish, Pay, List, Delete or submit button and none of the member's own marked buttons.
  const zonesIn = html => [...html.matchAll(/<(\w+)[^>]*\sdata-sigmund-zone="(\w+)"[^>]*>/g)].map(match => {
    const tags = new RegExp(`<(/?)${match[1]}\\b[^>]*>`, "g"); tags.lastIndex = match.index; let depth = 0, tag;
    while ((tag = tags.exec(html))) { depth += tag[1] ? -1 : 1; if (!depth) return { name: match[2], html: html.slice(match.index, tag.index) }; }
    throw new Error(`zone ${match[2]} never closes`);
  });
  for (const [file, html, names] of [["epk.html", read("epk.html"), ["quick", "start", "story", "music", "files", "production", "booking"]], ["store.html", read("store.html"), ["shop", "about", "item", "description", "price"]], ["profile-editor.js", form, ["name", "username", "details"]]]) {
    const found = zonesIn(html); assert.deepEqual(found.map(zone => zone.name), names, file);
    for (const zone of found) {
      assert.doesNotMatch(zone.html, /type="submit"|data-sigmund-member|id="(saveDraft|publishEpk|unpublishEpk|deleteEpk|removeProduct|saveProduct|productStatus|shopStatus)"|data-profile-delete/, `${file} ${zone.name}`);
      for (const button of zone.html.match(/<button\b[^>]*>/g) || []) assert.match(button, /type="button"/, `${file} ${zone.name}`);
    }
    assert.match(html, /data-sigmund-member="save/, file);
  }
  for (const file of ["epk.html", "profile.html", "store.html"]) { assert.match(read(file), /assets\/sigmund-driver\.js\?v=\d+" defer/); assert.match(read(file), /assets\/sigmund-driver\.css\?v=\d+/); }
  const css = read("assets/sigmund-driver.css");
  assert.match(css, /min-height:44px/); assert.match(css, /prefers-reduced-motion:no-preference\)\{\.sigmund-work\{animation/);
  assert.ok(/browser-checks\\sigmund-builds\.cjs/.test(read(".github/workflows/review.yml")), "the browser check runs in CI");
  console.log("Sigmund's driver: eight actions only, one unknown refuses the whole plan, nothing outside the zone, empty boxes only with Use mine, Stop mid-word, Undo all, the member's own buttons never tapped.");
})().catch(error => { console.error(error); process.exitCode = 1; });
