"use strict";
// The search guides (owner approved the page map on 25 Dec 2026): seven new pages and the EPK guide, each answering one
// group of searches. Every page: one H1, its own title, description, canonical and social tags, structured data that says
// what the page says, links to and from the others, in the sitemap, no sign-in needed. DanzStak's prices match the
// knowledge base, the sums add up, and the words never promise a gig or call DanzStak an agent.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const NEW = ["epk-builder", "music-business-network", "dj-gigs", "how-to-get-booked", "find-venues-for-bands", "plan-a-band-tour", "sell-band-merch"];
const PAGES = [...NEW, "how-to-make-an-epk"];
const plain = html => html.replace(/<br>/g, " ").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').trim();
const sitemap = read("sitemap.xml"), home = read("index.html"), kb = read("docs/KNOWLEDGE-BASE.md"), rules = JSON.parse(read("infrastructure/amplify-custom-rules.json"));
const titles = new Set(), descriptions = new Set(), linked = new Set();

for (const name of PAGES) {
  const file = `${name}.html`, page = read(file), url = `https://danzstak.com/${file}`;
  const body = page.split("<body>")[1], text = plain(body);
  const meta = (attr, key) => plain((page.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)">`)) || [])[1] || "");
  assert.equal((page.match(/<h1[ >]/g) || []).length, 1, `${file}: one H1`);
  const title = plain(page.match(/<title>([^<]*)<\/title>/)[1]), description = meta("name", "description"), h1 = plain(page.match(/<h1>([\s\S]*?)<\/h1>/)[1]);
  assert.ok(title.length >= 45 && title.length <= 70, `${file}: title is ${title.length} characters`);
  assert.ok(description.length >= 130 && description.length <= 165, `${file}: description is ${description.length} characters`);
  assert.ok(!titles.has(title) && !descriptions.has(description), `${file}: its own title and description`); titles.add(title); descriptions.add(description);
  assert.deepEqual([...page.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [url], `${file}: one canonical, to itself`);
  assert.doesNotMatch(page, /noindex/, `${file}: may be listed`);
  assert.equal(meta("property", "og:url"), url); assert.equal(meta("property", "og:title"), h1); assert.equal(meta("name", "twitter:title"), h1);
  assert.equal(meta("name", "twitter:card"), "summary_large_image");
  for (const image of [meta("property", "og:image"), meta("name", "twitter:image")]) {
    assert.equal(image, `https://danzstak.com/assets/search-guides/cards/${name}.jpg`);
    const card = fs.readFileSync(`assets/search-guides/cards/${name}.jpg`); assert.ok(card[0] === 0xff && card[1] === 0xd8 && card.length < 200000, `${file}: a small JPEG card`);
  }
  // Open to everyone: nothing that asks who you are, no inline script or style (the page's CSP refuses them).
  assert.doesNotMatch(page, /session-guard|session-activity|<script>|style="/, `${file}: no sign-in, no inline code`);
  assert.ok(body.split(/<h2/)[0].replace(/<[^>]+>/g, "").length > 250, `${file}: the answer comes before the first section`);
  assert.ok(text.split(/\s+/).length >= 550, `${file}: enough to be useful`);
  assert.match(body, /class="howto-go" href="\/(epk\.html)?"/, `${file}: a clear way to start`);
  // Structured data says what the page says.
  const graph = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];
  const article = graph.find(item => item["@type"] === "Article"), faq = graph.find(item => item["@type"] === "FAQPage");
  assert.equal(article.headline, h1); assert.equal(article.description, description); assert.equal(article.mainEntityOfPage, url);
  assert.doesNotMatch(JSON.stringify(graph), /aggregateRating|"Review"|ratingValue/, `${file}: no ratings or reviews`);
  const questions = body.slice(body.indexOf("<h2>Questions</h2>"));
  assert.deepEqual(faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), [...questions.matchAll(/<h3>([^<]+)<\/h3>\s*<p>([^<]+)<\/p>/g)].map(m => [plain(m[1]), plain(m[2])]), `${file}: the questions match word for word`);
  assert.ok(faq.mainEntity.length >= 4);
  // Links: every one of ours exists, and at least three other guides are one tap away.
  const links = [...body.matchAll(/href="(\/[^"#]*)"/g)].map(m => m[1]);
  for (const link of links) assert.ok(link === "/" || fs.existsSync(link.slice(1)), `${file}: ${link} exists`);
  const others = new Set(links.map(link => link.slice(1).replace(".html", "")).filter(link => PAGES.includes(link) && link !== name));
  assert.ok(others.size >= 3, `${file}: links to ${others.size} related guides`); for (const other of others) linked.add(other);
  for (const image of body.matchAll(/<img [^>]*src="\/([^"]+)"[^>]*>/g)) { assert.ok(fs.existsSync(image[1]), image[1]); assert.match(image[0], /alt="[^"]+"/); assert.match(image[0], /width="\d+" height="\d+"/); }
  assert.ok(sitemap.includes(`<loc>${url}</loc>`), `${file} is in the sitemap`);
  assert.ok(home.includes(`href="${file}"`), `the homepage links to ${file}`);
  assert.ok(rules.some(rule => rule.source === `/${file}/` && rule.target === `/${file}` && rule.status === "301"), `/${file}/ goes to /${file}`);
  // The words: never an agent, never a promise, never a member count.
  assert.doesNotMatch(text, /booking agen(t|cy)/i, `${file}: DanzStak isn't an agent`);
  assert.doesNotMatch(text, /guaranteed gigs?|get you booked|\d[\d,]* (members|musicians|artists|venues) (have|on|use|trust)/i, `${file}: no promises, no counts`);
  // Owner 25 Dec 2026: "Digital club house", "Not social network", "Music business network".
  assert.doesNotMatch(text, /DanzStak is (a|another) social network|DanzStak[^.]{0,20} social network for/i, `${file}: DanzStak is not a social network`);
  assert.doesNotMatch(text, /ad[- ]free/i, `${file}: the Bazaar and The Signal carry ads, so DanzStak is never called ad free`);
}
for (const name of PAGES) assert.ok(linked.has(name), `${name}.html is linked from another guide`);

assert.match(read("music-business-network.html"), /<h1>The Digital Clubhouse: a music business network<\/h1>/);
assert.match(home, /<title>DanzStak: The Digital Clubhouse \| Music Business Network<\/title>/);
// Owner 25 Dec 2026, word for word.
for (const page of [home, read("music-business-network.html")]) assert.ok(page.includes("Everything in one box to get a band out of the rehearsal room and on stage."));
assert.doesNotMatch(plain(home), /social network/i, "the homepage never calls DanzStak a social network");

// DanzStak's prices are the knowledge base's.
const all = PAGES.map(name => plain(read(`${name}.html`))).join("\n");
for (const [pattern, price] of [[/AI EPK, (\$[\d.]+) all-in/, "$6.30"], [/One booking email is (\$[\d.]+) all-in/, "$3.65"], [/unlock them, at (\$[\d.]+) all-in/, "$1.80"]]) {
  assert.equal(all.match(pattern)?.[1], price); assert.ok(kb.includes(price), `${price} is in the knowledge base`);
}
// The selling page's sums, from the fees it prints.
const sell = plain(read("sell-band-merch.html"));
const price = 2500, shipping = 500, fee = Math.round(price * 0.06) + (price < 3000 ? 100 : 0);
assert.ok(sell.includes(`$${((price + shipping + fee) / 100).toFixed(2)}`) && fee === 250, "what a DanzStak buyer pays for a $25 shirt");
assert.ok(sell.includes(`$${(30 - (30 * 0.029 + 0.3)).toFixed(2)}`), "what Shopify Basic leaves");
assert.ok(sell.includes("$25.70") && sell.includes("$26.30"), "what Bandcamp leaves: 10% of $25 and 4 to 6% of $30");
// The tour budget adds up.
const tour = plain(read("plan-a-band-tour.html"));
const fuel = Math.round(530 / 18 * 4), costs = fuel + 4 * 5 * 25 + 4 * 85, total = costs + Math.round(costs * 0.1);
assert.ok(tour.includes(`$${fuel}`) && tour.includes(`$${total.toLocaleString("en-US")}`) && tour.includes(`About $${Math.round(total / 5)}`) && tour.includes(`$${total - 700} short`), `the budget: fuel ${fuel}, total ${total}`);
console.log(`Search guides: ok (${PAGES.length} pages, titles, descriptions, canonicals, social cards, matching data, links, prices and sums).`);
