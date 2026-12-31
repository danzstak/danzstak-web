"use strict";
// OWN-SHOWS gig calendar (owner 8 Dec 2026: "users should be able to add show to the calendar that danzstak did not
// book"; owner 21 Dec: "make the calendar so that when band s get a gig they can see it on the calendar they should be
// able to put thier own dates on there as well", "this should go in the hq").
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = file => fs.readFileSync(`${__dirname}/${file}`, "utf8").replace(/\r\n/g, "\n");

(async () => {
  const own = await import("./infrastructure/auth-api/own-shows.mjs");
  const cal = require("./assets/gig-calendar.js");

  // 1. Cleaning one show.
  assert.equal(own.cleanOwnShow({ venue: "The Room" }).error, "Add the show's date and venue.");
  assert.equal(own.cleanOwnShow({ date: "2027-03-12" }).error, "Add the show's date and venue.");
  assert.equal(own.cleanOwnShow({ date: "2027-02-30", venue: "The Room" }).error, "Add the show's date and venue.", "no impossible dates");
  assert.equal(own.cleanOwnShow({ date: "2027-03-12", venue: "The Room", ticketUrl: "http://tickets.example" }).error, "The ticket link must start with https://.");
  assert.equal(own.cleanOwnShow({ date: "2027-03-12", venue: "The Room", ticketUrl: "javascript:alert(1)" }).error, "The ticket link must start with https://.");
  const { show } = own.cleanOwnShow({ date: "2027-03-12", venue: "  The Room  ", town: "Oakland, CA", doors: "20:00", setTime: "25:00", loadIn: "6pm", fee: "350.555", currency: "usd", ticketUrl: "https://tickets.example/x", state: "Maybe", notes: "Line one\r\nLine two", contact: "Sam" });
  assert.equal(show.venue, "The Room");
  assert.equal(show.state, "Confirmed", "an unknown state falls back to Confirmed");
  assert.equal(show.doors, "20:00"); assert.equal(show.setTime, ""); assert.equal(show.loadIn, "", "only HH:MM times");
  assert.equal(show.fee, 350.56); assert.equal(show.currency, "USD");
  assert.equal(show.notes, "Line one\nLine two", "notes keep their line breaks");
  assert.equal(show.source, "outside");
  assert.deepEqual(own.OWN_SHOW_STATES, ["Confirmed", "Hold", "Offer"]);

  // 2. Add, edit, delete on the stored list.
  let n = 0; const newId = () => `own_${String(++n).padStart(12, "0")}`;
  let r = own.applyOwnShowOp([], { op: "add", show: { date: "2027-03-12", venue: "The Room", state: "Hold" } }, newId);
  assert.equal(r.shows.length, 1); assert.equal(r.show.id, "own_000000000001"); assert.equal(r.show.state, "Hold");
  r = own.applyOwnShowOp(r.shows, { op: "update", id: "own_000000000001", show: { date: "2027-03-13", venue: "The Room", state: "Confirmed", fee: 200 } }, newId);
  assert.equal(r.shows[0].date, "2027-03-13"); assert.equal(r.shows[0].id, "own_000000000001", "editing keeps the id");
  assert.equal(own.applyOwnShowOp(r.shows, { op: "update", id: "own_999999999999", show: { date: "2027-03-13", venue: "X" } }, newId).status, 404);
  assert.equal(own.applyOwnShowOp(r.shows, { op: "delete", id: "own_999999999999" }, newId).status, 404);
  assert.equal(own.applyOwnShowOp(r.shows, { op: "delete", id: "own_000000000001" }, newId).shows.length, 0);
  assert.equal(own.applyOwnShowOp(r.shows, { op: "send" }, newId).status, 400, "only add, update and delete");
  const fullIds = own.storedOwnShows(Array.from({ length: own.MAX_OWN_SHOWS }, (_, i) => ({ id: `own_${i.toString(16).padStart(12, "0")}`, date: "2027-01-01", venue: `V${i}` })));
  assert.equal(fullIds.length, own.MAX_OWN_SHOWS);
  assert.match(own.applyOwnShowOp(fullIds, { op: "add", show: { date: "2027-03-12", venue: "One more" } }, newId).error, /Your calendar is full/);
  assert.equal(own.storedOwnShows([{ id: "bad", date: "2027-01-01", venue: "No id" }]).length, 0, "a stored show always has a server id");

  // A gig a club confirmed by mail is DanzStak's: only the server says so, and an edit keeps it.
  r = own.applyOwnShowOp([], { op: "add", show: { date: "2027-03-15", venue: "Mail Club", source: "danzstak" } }, newId); assert.equal(r.show.source, "outside", "the member's form can't say it");
  r = own.applyOwnShowOp(r.shows, { op: "add", show: { date: "2027-03-16", venue: "Mail Club" } }, newId, "danzstak"); r = own.applyOwnShowOp(r.shows, { op: "update", id: r.show.id, show: { date: "2027-03-17", venue: "Mail Club" } }, newId); assert.deepEqual(own.storedOwnShows(r.shows).map(show => [show.date, show.source]), [["2027-03-15", "outside"], ["2027-03-17", "danzstak"]]);

  // 3. Money in: Confirmed counts as confirmed, Hold/Offer as potential; never a DanzStak booking.
  assert.deepEqual(own.ownShowFees([{ id: "own_000000000001", date: "2027-03-12", venue: "A", state: "Confirmed", fee: 100, currency: "EUR" }, { id: "own_000000000002", date: "2027-03-13", venue: "B", state: "Hold", fee: 50 }]).map(item => item.booking),
    [{ status: "Confirmed", performanceFee: 100, feeCurrency: "EUR" }, { status: "Negotiating", performanceFee: 50, feeCurrency: "USD" }]);

  // 4. The calendar: a DanzStak gig shows by itself once dated and offered/confirmed/played; own shows beside it.
  const workspace = { venues: [
    { venueKey: "v1", name: "Club One", address: "Tacoma, WA", booking: { status: "Confirmed", showDate: "2027-03-12", performanceFee: 300 } },
    { venueKey: "v2", name: "Club Two", booking: { status: "Date proposed", showDate: "2027-03-14" } },
    { venueKey: "v3", name: "Club Three", booking: { status: "Email sent", showDate: "2027-03-15" } },
    { venueKey: "v4", name: "Club Four", booking: { status: "Confirmed", showDate: "" } }
  ], ownShows: [{ id: "own_000000000001", date: "2027-03-12", venue: "Back Bar", state: "Hold" }, { id: "own_000000000002", date: "2027-03-20", venue: "Home Gig", state: "Confirmed" }] };
  const list = cal.entries(workspace);
  assert.deepEqual(list.map(entry => [entry.date, entry.venue, entry.state, entry.outside]), [
    ["2027-03-12", "Back Bar", "Hold", true], ["2027-03-12", "Club One", "Confirmed", false], ["2027-03-14", "Club Two", "Offer", false], ["2027-03-20", "Home Gig", "Confirmed", true]
  ], "pitches without an offer and gigs without a date stay off the calendar");
  assert.deepEqual([...cal.clashes(list)], ["2027-03-12"], "two shows on one date are flagged");
  assert.equal(cal.upcomingConfirmed(workspace, "2027-01-01"), 2, "Next gigs counts the band's own confirmed shows");
  assert.equal(cal.upcomingConfirmed(workspace, "2027-03-13"), 1);
  const ics = cal.icsFile(list.filter(entry => entry.date >= "2027-03-13"), "Test; Act");
  assert.match(ics, /^BEGIN:VCALENDAR\r\nVERSION:2\.0\r\n/);
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  assert.match(ics, /DTSTART;VALUE=DATE:20270314\r\nDTEND;VALUE=DATE:20270315/);
  assert.match(ics, /SUMMARY:Test\\; Act · Club Two \(Offer\)/, "text is escaped; a not-yet-confirmed show says so");

  // 5. Server wiring: one store, kept by every save, nothing sent.
  const api = read("infrastructure/auth-api/index.mjs");
  const handler = api.slice(api.indexOf("async function bookingOwnShow"), api.indexOf("// Accept a date (task 07-E)."));
  assert.match(api, /import \{ applyOwnShowOp, ownShowFees, storedOwnShows \} from "\.\/own-shows\.mjs";/);
  assert.match(api, /if \(data\?\.action === "own_show"\) return await bookingOwnShow\(userId, data, reply\);/, "own shows ride POST /booking-pipeline");
  assert.match(handler, /ConditionExpression: currentRevision \? "revision = :revision" : "attribute_not_exists\(userId\)"/, "no lost updates across devices");
  assert.doesNotMatch(handler, /SendEmail|sendBooking|outreach|reserve|recordVenueSignal/i, "an own show never emails anyone, spends no credit and is no venue signal");
  assert.match(api, /savedOwnShows = storedOwnShows\(savedPlan\.ownShows\)/, "the venue save reads the saved own shows");
  assert.match(api, /tour, \.\.\.\(savedOwnShows\.length \? \{ ownShows: savedOwnShows \} : \{\}\) \}\);/, "the venue save keeps them");
  assert.match(api, /\.\.\.\(Array\.isArray\(saved\.ownShows\) && saved\.ownShows\.length \? \{ ownShows: storedOwnShows\(saved\.ownShows\) \} : \{\}\)/, "the identity save keeps them");
  assert.match(api, /tourBudgetEstimate\(tour, bookingEmailCount, \[\.\.\.venues, \.\.\.ownShowFees\(ownShows\)\]\)/, "money in counts own fees on load");
  assert.doesNotMatch(api.slice(api.indexOf("const booked = venues.filter"), api.indexOf("const booked = venues.filter") + 400), /ownShows/, "own shows are never DanzStak booking signals");

  // 5b. The real handler against a fake table: add, edit, delete, revision guard, other fields untouched.
  const run = new Function("deps", `const { db, GetItemCommand, PutItemCommand, toursTable, bookingWorkspaceId, applyOwnShowOp, cleanTourBudget, randomUUID, Buffer } = deps; ${handler} return bookingOwnShow;`);
  const store = new Map(), key = item => `${item.userId.S}|${item.tourId.S}`;
  class GetItemCommand { constructor(input) { this.input = input; } }
  class PutItemCommand { constructor(input) { this.input = input; } }
  const db = { async send(command) {
    if (command instanceof GetItemCommand) { const item = store.get(key(command.input.Key)); return item ? { Item: structuredClone(item) } : {}; }
    const { Item, ConditionExpression, ExpressionAttributeValues } = command.input, current = store.get(key(Item));
    if (ConditionExpression === "attribute_not_exists(userId)" ? current : current?.revision?.S !== ExpressionAttributeValues[":revision"].S) { const error = new Error("cond"); error.name = "ConditionalCheckFailedException"; throw error; }
    store.set(key(Item), structuredClone(Item)); return {};
  } };
  let uuid = 0;
  const bookingOwnShow = run({ db, GetItemCommand, PutItemCommand, toursTable: "T", bookingWorkspaceId: "booking-workspace", applyOwnShowOp: own.applyOwnShowOp, cleanTourBudget: () => ({ currency: "USD" }), randomUUID: () => `00000000-0000-4000-8000-${String(++uuid).padStart(12, "0")}`, Buffer });
  const reply = (statusCode, data) => ({ statusCode, data });
  store.set("u1|booking-workspace", { userId: { S: "u1" }, tourId: { S: "booking-workspace" }, plan: { S: JSON.stringify({ venues: [{ name: "Club One", booking: { status: "Confirmed", showDate: "2027-03-12" } }], artist: { name: "Act" }, tour: { currency: "USD" } }) }, revision: { S: "rev-0" } });
  let res = await bookingOwnShow("u1", { op: "add", revision: "rev-0", show: { date: "2027-04-01", venue: "Back Bar", state: "Offer" } }, reply);
  assert.equal(res.statusCode, 200); assert.equal(res.data.ownShows.length, 1);
  const added = res.data.show.id, saved = JSON.parse(store.get("u1|booking-workspace").plan.S);
  assert.equal(saved.venues[0].name, "Club One", "the venues stay as they were"); assert.equal(saved.artist.name, "Act");
  assert.equal((await bookingOwnShow("u1", { op: "add", revision: "rev-0", show: { date: "2027-04-02", venue: "Stale" } }, reply)).statusCode, 409, "a stale revision is refused");
  res = await bookingOwnShow("u1", { op: "update", id: added, revision: res.data.revision, show: { date: "2027-04-01", venue: "Back Bar", state: "Confirmed" } }, reply);
  assert.equal(res.data.ownShows[0].state, "Confirmed");
  res = await bookingOwnShow("u1", { op: "delete", id: added, revision: res.data.revision }, reply);
  assert.equal(res.statusCode, 200); assert.equal(res.data.ownShows.length, 0);
  assert.equal((await bookingOwnShow("u2", { op: "add", revision: "", show: { date: "2027-04-01", venue: "First" } }, reply)).statusCode, 200, "a member with no workspace yet can add a show");
  assert.equal((await bookingOwnShow("u2", { op: "add", revision: "", show: { venue: "No date" } }, reply)).statusCode, 400);

  // 6. Music HQ and the Tour Manager read the same store.
  const hq = read("assets/artist-hq.js"), feed = read("feed.html"), tm = read("assets/booking-selections.js"), css = read("assets/artist-hq.css"), gig = read("assets/gig-calendar.js");
  assert.match(feed, /<script src="assets\/gig-calendar\.js\?v=\d+" defer><\/script>\n<script src="assets\/artist-hq\.js\?v=\d+" defer><\/script>/, "the calendar loads before Music HQ");
  assert.match(hq, /window\.danzstakGigCalendar\.render\(calendar, workspace,/, "Music HQ draws the calendar from GET /booking-pipeline");
  assert.match(gig, /\$\{API\}\/booking-pipeline`, \{ method: "POST"[^\n]*action: "own_show"/);
  assert.doesNotMatch(gig, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.match(tm, /ownShows = Array\.isArray\(data\.ownShows\) \? data\.ownShows : \[\];/, "the Tour Manager loads the same own shows");
  assert.match(tm, /kit\.shows\(venues, ownShows,/, "and lists them on its calendar (test-tour-calendar.cjs)");
  assert.match(css, /\.gig-calendar-add,[^{]*\{[^}]*min-height:44px/, "44px tap targets");
  assert.match(css, /\.gig-calendar-field input,[^{]*\{[^}]*font-size:16px/, "16px inputs so iPhones don't zoom");
  assert.match(read("service-worker.js"), /"\/assets\/gig-calendar\.js"/);
  // "I don't see a calendar": the bottom bar's calendar icon is Events; its first line opens the HQ calendar.
  const mix = read("assets/feed-enhancements.js");
  assert.match(read("assets/app-tabs.js"), /\{ id: "events", label: "Events", href: "feed\.html\?view=events"/);
  assert.match(mix, /calendarLink\.href = "feed\.html\?view=hq#hq-calendar";/);
  assert.match(mix, /window\.danzstakOpenGigCalendar = true;\n\s*hqTab\.click\(\);/);
  assert.match(hq, /if \(window\.danzstakOpenGigCalendar \|\| location\.hash === "#hq-calendar"\)/);

  // 7. Words in the member's language; Help says where it is.
  for (const lang of ["en", "es", "it", "fr"]) assert.match(read(`assets/help-content.${lang}.js`), /Booked outside DanzStak|Reservado fuera de DanzStak|Prenotato fuori da DanzStak|Réservé hors DanzStak/, `Help ${lang}`);
  assert.match(read("infrastructure/auth-api/sigmund-help.mjs"), /Booked outside DanzStak/, "Sigmund's Help copy is regenerated");
  const music = read("assets/i18n-music.js");
  for (const word of ["Calendar", "Add a show", "Booked outside DanzStak", "Two shows on this date", "Save show", "Delete this show?"]) assert.equal((music.match(new RegExp(`^"${word.replace(/[?]/g, "\\?")}": `, "gm")) || []).length, 3, `it/fr/es: ${word}`);

  console.log("Own shows / gig calendar checks passed.");
})().catch(error => { console.error(error); process.exit(1); });
