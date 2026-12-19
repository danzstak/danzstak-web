"use strict";
// Germany, Austria, Switzerland and Liechtenstein, open (owner 19 Dec 2026: "Lawyer said yes"; before it: "DACH (DE, AT,
// CH, LI): no cold email until the lawyer says yes"). With DANZSTAK_DACH_HOLD unset the hold is off in every module that
// had it; the held path stays covered by the older tests, which switch it on. Also German and Dutch words for the emails
// to places there (owner 19 Dec: "put contact to the geman clubs in german language", "and dutch for holland and belgium").
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
delete process.env.DANZSTAK_DACH_HOLD;
const api = name => import(pathToFileURL(path.join(__dirname, "infrastructure", "auth-api", name)).href);

(async () => {
  const { DACH_HOLD } = await api("dach-hold.mjs");
  assert.equal(DACH_HOLD, false, "the hold is off by default");

  const finder = await api("sigmund-finder.mjs");
  for (const [host, country] of [["club.de", ""], ["club.at", ""], ["club.ch", ""], ["", "Germany"], ["", "CH"], ["", "Österreich"]]) {
    assert.equal(finder.coldEmailBlocked(host, country), false, `${host || country} is open`);
    assert.equal(finder.isDachPlace(host, country), true, `${host || country} is still known as DACH`);
  }
  assert.equal(finder.isDachPlace("club.fr", "France"), false);

  const health = await api("directory-health.mjs");
  for (const row of [{ country: "DE" }, { locality: "Berlin" }, { website: "https://club.at" }]) assert.equal(health.heldPlace(row), false, JSON.stringify(row));

  const tasks = await api("sigmund-tasks.mjs");
  assert.equal(tasks.askRule("find email addresses for clubs in Berlin"), "", "a task may ask for addresses in Berlin");
  assert.equal(tasks.askRule("send them an email in Berlin"), "send", "sending still waits for the owner");

  const outreach = await api("sigmund-outreach.mjs");
  assert.equal(outreach.draftProblem({ to: "info@club.de", host: "club.de", country: "DE", subject: "Hallo", body: "Hallo" }), "", "a German desk address may get a draft");
  assert.equal(outreach.draftProblem({ to: "anna.schmidt@club.de", host: "club.de", country: "DE", body: "Hallo" }), "person", "a person's address is still refused");
  assert.ok(outreach.LANGS.includes("de") && outreach.LANGS.includes("nl"));
  const de = outreach.mailText({ body: "Hallo", lang: "de" }, "https://x/u");
  assert.match(de, /Von DanzStak gesendet/); assert.match(de, /Keine E-Mails mehr von DanzStak/);
  assert.match(outreach.mailText({ body: "Hoi", lang: "nl" }, "https://x/u"), /Verstuurd door DanzStak/);
  assert.match(outreach.unsubscribePage("de", "ask", "/x"), /lang="de"[\s\S]*Stoppen/);
  assert.match(outreach.unsubscribePage("nl", "done"), /lang="nl"[\s\S]*DanzStak schrijft dit adres niet meer/);
  for (const words of [...Object.values(outreach.FOOTER)]) assert.deepEqual(Object.keys(words).sort(), ["follow", "sent", "stop"]);

  const invite = await api("signal-invite.mjs");
  const outlet = { status: "candidate", host: "magazin.de", channel: "email", contactEmail: "redaktion@magazin.de", sourceUrl: "https://magazin.de/kontakt" };
  assert.equal(invite.inviteBlocked(outlet), "", "a German outlet may be invited");
  assert.equal(invite.inviteBlocked({ ...outlet, host: "zine.at" }), "");
  for (const [host, lang] of [["magazin.de", "de"], ["zine.at", "de"], ["radio.ch", "de"], ["blad.nl", "nl"], ["club.be", "nl"]]) assert.equal(invite.inviteLanguage({ host }), lang, host);
  assert.equal(invite.inviteLanguage({ host: "club.be", languages: ["fr"] }), "fr", "a Belgian outlet that lists French gets French");
  assert.ok(invite.INVITE_LANGUAGES.includes("de") && invite.INVITE_LANGUAGES.includes("nl"));
  const mail = invite.inviteMail({ outlet: { ...outlet, name: "Magazin" }, token: "a".repeat(96), language: "de" });
  const all = JSON.stringify(mail);
  assert.match(all, /News von unabhängigen Künstlern für Magazin/); assert.match(all, /Ja, schicken Sie uns News/);
  assert.match(JSON.stringify(invite.inviteMail({ outlet: { ...outlet, host: "blad.nl", name: "Blad" }, token: "b".repeat(96), language: "nl" })), /Ja, stuur ons nieuws/);

  // Every language has the same keys as English, in both files, and no word the press rules ban.
  const src = fs.readFileSync(path.join(__dirname, "infrastructure", "auth-api", "signal-invite.mjs"), "utf8");
  assert.ok(!/\bAgentur\b|\bagentschap\b|€|\bPreis\b|\bprijs\b/i.test(src.slice(src.indexOf("  de: {"), src.indexOf("export const INVITE_LANGUAGES"))));
  for (const words of Object.values(outreach.FOOTER)) assert.equal(outreach.wordsProblem(`${words.sent} ${words.stop} ${words.follow}`), "");

  // The older tests still cover the held path by switching it on.
  for (const file of ["test-sigmund-finder.cjs", "test-sigmund-outreach.cjs", "test-signal-invite.cjs", "test-directory-health.cjs", "test-sigmund-tasks.cjs"]) {
    assert.match(fs.readFileSync(path.join(__dirname, file), "utf8"), /process\.env\.DANZSTAK_DACH_HOLD = "on"/, file);
  }
  console.log("dach-open: ok");
})().catch(error => { console.error(error); process.exit(1); });
