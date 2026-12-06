const assert = require("node:assert/strict");
const fs = require("node:fs");

const markup = fs.readFileSync("booking-selections.html", "utf8");
const client = fs.readFileSync("assets/booking-selections.js", "utf8");
const styles = fs.readFileSync("assets/booking-selections.css", "utf8");

for (const control of ["printVenueSheet", "downloadVenueCsv", "clearVenueSelections", "selectedVenueCards"]) {
  assert.match(markup, new RegExp(`id=["']${control}["']`), `${control} must be available on the contact sheet`);
}
// Task 25 (owner 2026-11-18): Booking never re-asks for what the EPK has; act details come from the published EPK.
assert.doesNotMatch(markup, /id="usePublishedEpk"|Your act, ready to pitch|Short pitch|Public EPK link|Act name<input/, "no act form on the booking pipeline");
for (const id of ["pitchArtist", "pitchGenre", "pitchHometown", "pitchEpk", "pitchSummary"]) assert.match(markup, new RegExp(`<input type="hidden" id="${id}">`), `${id} is filled from the published EPK`);
assert.match(markup, /id="pitchingAs"/, "shows which act and EPK the pitches use");
assert.match(client, /fetchWithTimeout\(`https:\/\/api\.danzstak\.com\/epk\$\{query\}`/, "booking should load the signed-in artist's published EPK (the original, else the first published one) without retyping its URL");
assert.match(client, /AbortController/, "EPK loading must recover from a stalled network request");
assert.match(client, /DanzStak cannot connect right now/, "EPK loading must not expose a raw browser network error");
assert.match(client, /sessionStorage\.setItem\(storageKey, JSON\.stringify\(venues\)\)/, "removed leads must stay removed");
assert.match(client, /venues\.splice\(index, 1\)/, "individual leads must be removable");
assert.match(client, /danzstakConfirm\("This removes every selected club/, "clearing every lead must use an accessible confirmation");
assert.doesNotMatch(client, /window\.(?:alert|confirm)\(/, "the booking pipeline should not use blocking browser popups");
assert.match(client, /window\.print\(\)/, "the contact sheet must be printable");
assert.match(client, /text\/csv;charset=utf-8/, "the contact sheet must export CSV");
assert.match(client, /booking\.outreachDraft = draft\.value/, "edited outreach drafts must survive rerenders and tab refreshes");
assert.match(client, /venue\.booking\?\.outreachDraft/, "CSV exports must include the reviewed outreach draft");
assert.match(client, /venue\.activityEvidence/, "current-activity evidence must remain visible");
assert.match(client, /listingCheckedText\(venue\.discoveredAt\)/, "the discovery date must remain visible on the saved contact sheet");
assert.match(client, /source\.textContent = `Source: \$\{String\(evidence\.name\)\}`/, "sources without an external URL must remain visible");
assert.match(client, /venueSources\(venue\)\.map\(source => source\.name\)/, "CSV exports must preserve every discovery source");
assert.match(client, /"Source name", "Source URL", "Listing checked"/, "CSV exports must preserve separate source and freshness evidence");
assert.match(client, /\^https:\\\/\\\//, "only HTTPS venue and source links may open externally");
assert.match(styles, /@media print/, "the printed contact sheet needs a dedicated layout");
assert.match(styles, /button:focus-visible,a:focus-visible/, "contact-sheet actions need a visible keyboard focus state");

console.log("Booking contact-sheet checks passed: removable leads, evidence, source attribution, print, and CSV export.");
{
  const js = fs.readFileSync("assets/booking-selections.js", "utf8");
  assert.doesNotMatch(js, /\$5 with AI/, "AI is sold only in the EPK builder");
  assert.match(js, /else if \(loaded && \(epkGate\?\.published \|\| epkChoices\.length\)\) await usePublishedEpk\(\{ save:true, auto:true \}\);/, "a published EPK (any of the act's) fills the pitch details on every visit");
  assert.match(js, /if \(!auto && current\.name && next\.name/, "the published EPK wins without an act-switch prompt");
  console.log("Booking reads the act from the published EPK.");
}
{
  const js = fs.readFileSync("assets/booking-selections.js", "utf8");
  assert.match(js, /creditPrompt\.hidden = true;/, "no standing credit prompt on venue cards");
  assert.match(js, /if \(error\.status === 402 && \/booking-email credits\/i\.test\(error\.message\)\) \{\s*creditPrompt\.hidden = false;/, "the buy prompt opens only when Send needs a credit");
  console.log("Credits are asked for only at Send.");
}
// Owner 6 Dec: "When clicking use this for booking it should show up in the booking agent and tour manager to send out".
{
  const library = require("node:fs").readFileSync(require("node:path").join(__dirname, "assets/epk-library.js"), "utf8");
  require("node:assert/strict").match(library, /link\.href = `booking-selections\.html\?from=epk&epk=\$\{encodeURIComponent\(id\)\}`/, "Use this EPK for booking names the EPK being edited");
}
