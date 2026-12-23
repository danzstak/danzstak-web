"use strict";
// SIGMUND-BUILDS part 3: where Sigmund puts what a Facebook download holds. A made-up download, read by the same reader the
// EPK uses, then sorted: private kinds never opened, private life and other people's posts left out, the shop drafts only.
const assert = require("node:assert/strict");
const core = require("./assets/epk-facebook-core.js"), S = require("./assets/sigmund-sort-core.js");
const at = day => Date.parse(`${day}T12:00:00Z`) / 1000;
const post = (day, text, extra = {}) => ({ timestamp: at(day), data: [{ post: text }], ...extra });

for (const path of ["your_facebook_activity/messages/inbox/ana/message_1.json", "connections/friends/your_friends.json", "your_facebook_activity/comments_and_reactions/comments.json", "logged_information/search/your_search_history.json", "logged_information/location/primary_location.json", "security_and_login_information/logins.json"]) assert.equal(core.wanted(path), "", `${path} is never opened`);
assert.equal(core.wanted("your_facebook_activity/facebook_marketplace/items_sold.json"), "json");

const market = { items_selling_v2: [{ title: "Night Shift tour shirt", price: "$1,250.50", description: "Black, large", created_timestamp: at("2024-02-01"), photos: [{ uri: "marketplace/shirt.jpg" }, { uri: "https://elsewhere.example/x.jpg" }] }, { title: "Night Shift tour shirt", price: "$1,250.50" }, { price: "$5" }], items_bought: [{ title: "Someone's sofa" }] };
assert.deepEqual(core.classify("x/items_selling.json", market), { kind: "market", source: "marketplace" });
assert.equal(core.classify("x/bought.json", { items_bought_v2: [{ title: "Someone's sofa" }] }), null, "what they bought is not read");
const scanned = core.scan([
  { name: "profile_information.json", kind: "profile", data: { profile_v2: { name: { full_name: "Night Shift" }, intro_bio: { text: "Punk trio, loud since 1998" }, current_city: { name: "Oakland, California" }, websites: [{ address: "https://nightshift.example/" }] } } },
  { name: "items_selling.json", kind: "market", data: market },
  { name: "your_posts_1.json", kind: "posts", source: "timeline", data: [
    post("2024-03-01", "Our new single is out https://nightshift.bandcamp.com/track/glass", { attachments: [{ data: [{ media: { uri: "posts/media/gig.jpg", title: "Live at the club" } }] }] }),
    post("2024-04-02", "My mom is in the hospital, please pray"),
    post("2024-05-03", "Call me on 415 555 0100"),
    post("2024-06-04", "Lovely photo", { title: "Night Shift shared Ana Rossi's post." }),
    post("2024-07-05", "Rehearsal tonight")
  ] },
  { name: "0.json", kind: "album", source: "Profile pictures", data: { name: "Profile pictures", photos: [{ uri: "posts/profile/new.jpg", creation_timestamp: at("2024-01-02") }, { uri: "posts/profile/old.jpg", creation_timestamp: at("2020-01-02") }] } }
], { actName: "Night Shift" });
assert.deepEqual(scanned.market.map(item => [item.title, item.price, item.photos]), [["Night Shift tour shirt", "1250.50", ["marketplace/shirt.jpg"]]], "one item, its own photo, a plain price");

const kit = { shortPitch: "Punk from Oakland", notableShows: ["Gilman, 2023", "Bottom of the Hill, 2022"], pressQuotes: [{ quote: "Loud", source: "Zine" }], musicLinks: [] };
const items = S.sort(scanned, { kit, picks: { notableShows: [0] } });
const find = (kind, text = "") => items.find(item => item.kind === kind && item.title.includes(text));
assert.equal(find("name").to, "profile"); assert.equal(find("bio").to, "profile"); assert.equal(find("town").value, "Oakland, California"); assert.equal(find("website").to, "profile");
assert.deepEqual(items.filter(item => item.kind === "portrait").map(item => [item.value, item.to]), [["posts/profile/new.jpg", "profile"], ["posts/profile/old.jpg", "epk"]], "the newest profile picture is the profile's");
assert.equal(find("photo").to, "epk"); assert.equal(find("music").to, "epk"); assert.equal(find("story").to, "epk");
assert.equal(items.filter(item => item.kind === "show").length, 1, "only the shows the AI picked");
assert.equal(find("item").to, "shop");
assert.equal(find("post", "Rehearsal").to, "mix"); assert.equal(find("post", "Our new single").to, "mix");
for (const left of ["My mom", "Call me", "Lovely"]) assert.equal(find("post", left).to, "left", `${left}… is left out`);
const counts = S.counts(items); assert.equal(Object.values(counts).reduce((a, b) => a + b), items.length); assert.deepEqual(Object.keys(counts), ["profile", "epk", "shop", "mix", "left"]);

// One tap moves an item, only to a place that kind may go.
const item = find("item"), bio = find("bio");
assert.equal(S.move(items, item.id, "profile"), false); assert.equal(item.to, "shop");
assert.equal(S.move(items, bio.id, "epk"), true); assert.equal(S.move(items, bio.id, "profile"), true); assert.equal(S.move(items, "nope", "epk"), false);
for (const each of items) assert.ok(S.may(each).includes("left"), "anything can be left out");

// What goes in: the driver's own actions only, drafts only, nothing that was left out.
const source = require("node:fs").readFileSync("assets/sigmund-driver.js", "utf8"), start = source.indexOf("  const NAME ="), end = source.indexOf("  const EN =");
const check = new Function(`${source.slice(start, end)}; return check;`)(), plans = S.plans(items);
for (const place of ["profile", "epk"]) { assert.ok(plans[place].length); for (const step of plans[place]) assert.equal(check([step]), true, JSON.stringify(step)); }
assert.deepEqual(plans.shop.map(draft => [draft.status, draft.price]), [["draft", "1250.50"]]);
assert.ok(plans.epk.some(step => step.do === "addRow" && step.list === "pressQuotes" && step.row === "Loud | Zine"));
S.move(items, item.id, "left"); S.move(items, find("photo").id, "left");
assert.equal(S.plans(items).shop.length, 0); assert.equal(S.plans(items).media.epk.some(photo => photo.kind === "photo"), false);
for (const [text, out] of [["Il funerale di mio padre", true], ["Suis enceinte", true], ["Votar en las elecciones", true], ["Find us at 924 Gilman Street", true], ["Serata techno a Milano", false], ["New LP pressed on 180 gram vinyl", false], ["Tour 2024-2025 dates", false], ["Family band set at the festival", false]]) assert.equal(S.isPrivate(text), out, text);
console.log("Sigmund sorts a Facebook download: profile, EPK, shop drafts, Mix and left out; private kinds never opened; moves by one tap; plans the driver accepts.");
