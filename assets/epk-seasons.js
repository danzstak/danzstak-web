"use strict";
// Holiday and season looks for the EPK (owner 2026-12-01: "theme looks for up coming holidays", "they should change
// with the seasons", "i want to be able to select the looks and see them").
// "holiday" (shown as "Seasonal") follows the calendar by itself; every season below can also be picked on its own.
// Each season is a token set on top of the holiday frame in epk-looks.css: colours and one heading mark, no artwork.
// Data only, no DOM. Dates follow the northern-hemisphere calendar most DanzStak scenes live by.
(function (root) {
  // Easter Sunday (Gregorian, anonymous algorithm): Carnival ends the day before Ash Wednesday, 47 days earlier.
  function easter(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return Date.UTC(year, month - 1, day);
  }
  const DAY = 86400000;
  const md = (month, day) => month * 100 + day;
  // Checked in this order; the first that matches wins (Valentine's week, 10-15 Feb, before Carnival when they overlap).
  // ground/ink/accent/ribbon: every text pair is 4.5:1 or better (test-epk-seasons.cjs checks it).
  const SEASONS = Object.freeze([
    { id: "christmas", name: "Christmas", hint: "snow, gold and a red ribbon", mark: "✦", from: md(12, 1), to: md(12, 26),
      ground: "#101c2c", ink: "#f4efe6", accent: "#e0b354", ribbon: "#c8343a", page: "#0a1320" },
    { id: "newyear", name: "New Year's Eve", hint: "midnight, champagne and silver", mark: "✵", from: md(12, 27), to: md(1, 6),
      ground: "#0c0b14", ink: "#f5f1e8", accent: "#e8c766", ribbon: "#c9ccd1", page: "#06060c" },
    { id: "valentine", name: "Valentine's", hint: "deep red and pink", mark: "♥", from: md(2, 10), to: md(2, 15),
      ground: "#2a0f17", ink: "#fbeef0", accent: "#ff8fab", ribbon: "#e0294a", page: "#1c0910" },
    { id: "carnival", name: "Carnival", hint: "masks, gold and teal", mark: "◆", easterFrom: -60, easterTo: -47,
      ground: "#1d0f2e", ink: "#f7f0ff", accent: "#ffd23f", ribbon: "#2ec4b6", page: "#120820" },
    { id: "winter", name: "Winter", hint: "ice blue and white", mark: "❄", from: md(1, 7), to: md(2, 28),
      ground: "#0f1a24", ink: "#eef4f8", accent: "#8fd3ff", ribbon: "#dfe9f0", page: "#09111a" },
    { id: "spring", name: "Spring", hint: "new green and blossom pink", mark: "✿", from: md(3, 1), to: md(5, 31),
      ground: "#12261b", ink: "#f0f7ee", accent: "#9be37a", ribbon: "#ff8fb1", page: "#0b1a12" },
    { id: "summer", name: "Summer", hint: "sea, sun and sunset red", mark: "☼", from: md(6, 1), to: md(8, 31),
      ground: "#0d2a33", ink: "#f2fbfb", accent: "#ffb347", ribbon: "#ff6b5b", page: "#081d24" },
    { id: "halloween", name: "Halloween and Day of the Dead", hint: "pumpkin orange and marigold on night purple", mark: "☾", from: md(10, 15), to: md(11, 2),
      ground: "#140d1c", ink: "#f4ecff", accent: "#ff8a2a", ribbon: "#f5b82e", page: "#0c0712" },
    { id: "autumn", name: "Autumn", hint: "rust, amber and falling leaves", mark: "❁", from: md(9, 1), to: md(11, 30),
      ground: "#2a1a10", ink: "#f7eee4", accent: "#f0a04b", ribbon: "#d0603a", page: "#1c1009" }
  ].map(season => Object.freeze(season)));
  const IDS = Object.freeze(SEASONS.map(season => season.id));
  const byId = id => SEASONS.find(season => season.id === id) || null;

  function inWindow(season, date) {
    if (season.easterFrom !== undefined) {
      const day = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()), e = easter(date.getUTCFullYear());
      return day >= e + season.easterFrom * DAY && day <= e + season.easterTo * DAY;
    }
    const now = md(date.getUTCMonth() + 1, date.getUTCDate());
    return season.from <= season.to ? now >= season.from && now <= season.to : now >= season.from || now <= season.to;
  }
  // The season the calendar is in on this date (local date of the reader's device).
  function seasonFor(date = new Date()) {
    const local = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    return SEASONS.find(season => inWindow(season, local)) || byId("winter");
  }
  // A saved EPK look → the season it shows today, or null for a look that isn't seasonal.
  function resolve(look, date = new Date()) {
    if (look === "holiday") return seasonFor(date);
    return byId(look);
  }
  // The closet (owner 14 Dec 2026, asked what happens to an EPK that picked a holiday look by name: "goes back to
  // default"). Holidays, not the four seasons: outside its own dates a holiday look picked by name shows the default
  // look, Techno. The member's saved choice is kept as it is, so it comes back by itself on next year's dates.
  const HOLIDAYS = Object.freeze(["christmas", "newyear", "valentine", "carnival", "halloween"]);
  function inCloset(look, date = new Date()) {
    if (!HOLIDAYS.includes(look)) return false;
    return !inWindow(byId(look), new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())));
  }
  const api = Object.freeze({ SEASONS, IDS, HOLIDAYS, byId, seasonFor, resolve, inCloset, easter });
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.danzstakEpkSeasons = api;
})(typeof window !== "undefined" ? window : globalThis);
