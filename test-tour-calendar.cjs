"use strict";
// The Tour Manager's calendar (owner 31 Dec 2026: "The calendar needs to be editable and it looks funky. You can do better").
const assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const cal = require("./assets/tour-calendar.js"), read = file => fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
const page = read("booking-selections.html"), js = read("assets/booking-selections.js"), code = read("assets/tour-calendar.js"), css = read("assets/tour-calendar.css"), stage = read("assets/stage-sigmund.js"), worker = read("service-worker.js");

// Months: March 2027 starts on a Monday, February 2028 is a leap month, and a year turns both ways.
assert.deepEqual(cal.monthDays("2027-03", 0).slice(0, 2), ["", "2027-03-01"]); assert.equal(cal.monthDays("2027-03", 1)[0], "2027-03-01"); assert.equal(cal.monthDays("2028-02", 1).at(-1), "2028-02-29");
assert.equal(cal.step("2027-12", 1), "2028-01"); assert.equal(cal.step("2027-01", -1), "2026-12");
// Clubs with a night and the band's own shows, oldest first; no night or a declined club isn't on it.
const rules = { statusOf: venue => venue.booking?.status || "Not contacted", identity: venue => venue.venueKey };
const list = cal.shows([{ name: "Milk", venueKey: "a", address: "Torino", booking: { status: "Not contacted", showDate: "2027-03-18" } }, { name: "No night", venueKey: "b", booking: {} }, { name: "Passed", venueKey: "c", booking: { status: "Declined", showDate: "2027-03-19" } }], [{ id: "own_1", venue: "Back Bar", date: "2027-03-15", source: "outside" }, { id: "own_2", venue: "Mail Club", date: "2027-04-02", state: "Hold", source: "danzstak" }, { venue: "", date: "2027-04-03" }], rules);
assert.deepEqual(list.map(item => [item.kind, item.name, item.state, Boolean(item.outside)]), [["own", "Back Bar", "Confirmed", true], ["club", "Milk", "Not contacted", false], ["own", "Mail Club", "Hold", false]]);
// It opens on the gig asked for, else the next show, else the last one, else today.
assert.equal(cal.startMonth(list, "2027-03-20"), "2027-04"); assert.equal(cal.startMonth(list, "2027-03-20", "2027-03-15"), "2027-03"); assert.equal(cal.startMonth(list, "2028-01-01"), "2027-04"); assert.equal(cal.startMonth([], "2026-12-31", "junk"), "2026-12");
// Its own words are in every language.
const words = Object.keys(cal.WORDS.it); for (const language of ["it", "fr", "es"]) assert.deepEqual(Object.keys(cal.WORDS[language]), words, language);
for (const text of words) assert.ok(code.split(`"${text}"`).length >= 5, `${text} is used`);
// Moving a night moves it in the email that is still waiting to go, in the email's language.
const line = stage.split("\n").find(row => row.includes("window.danzstakStageMoveNight = ")), helper = stage.split("\n").find(row => row.includes("const day = (date, language) =>"));
const box = { window: {}, WORDS: { it: { or: "o" }, fr: { or: "ou" }, es: { or: "o" } }, Intl, Date }; vm.runInNewContext(`${helper}\n${line}`, box);
const booking = { showDate: "2027-03-19", outreachDraft: "Vorremmo suonare venerdì 19 marzo da voi.", outreachSubject: "Eroticon, venerdì 19 marzo" }; box.window.danzstakStageMoveNight(booking, "2027-03-23");
assert.equal(booking.outreachDraft, "Vorremmo suonare martedì 23 marzo da voi."); assert.equal(booking.outreachSubject, "Eroticon, martedì 23 marzo");
// The page: calendar code before the page's own, no raw date list left, nothing here writes to a club, offline copies kept.
assert.match(page, /gig-calendar\.js\?v=\d+" defer><\/script>\n\s*<script src="assets\/tour-calendar\.js\?v=\d+" defer><\/script>\n\s*<script src="assets\/booking-selections\.js/);
assert.match(page, /<div id="tourManagerCalendar"><\/div>/); assert.doesNotMatch(js, /search the route for replacement leads/);
assert.doesNotMatch(code, /fetch\(|innerHTML|outreach\/send/); assert.match(js, /status !== "Confirmed" \|\| bookingStatus\(venue\) === "Confirmed" \|\| String\(venue\.booking\?\.confirmationEvidence/, "Confirmed still needs the club's written yes");
for (const file of ["tour-calendar.js", "tour-calendar.css"]) assert.ok(worker.includes(`"/assets/${file}"`), file);
assert.match(css, /\.tour-cal-day\{[^}]*min-height:46px/); assert.match(css, /font:400 16px\/22px/, "16px fields so iPhones don't zoom");
console.log("Tour calendar checks passed.");
