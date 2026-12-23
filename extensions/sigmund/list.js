"use strict";
// The only fields the extension keeps, as plain text.
(root => {
  const text = (value, max) => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "";
  function clean(input) {
    if (!input || typeof input !== "object" || !Array.isArray(input.tracks)) return null;
    const tracks = input.tracks.slice(0, 200).map(track => ({ title: text(track?.title, 200), artist: text(track?.artist, 200), writers: text(track?.writers, 300), spotify: /^https:\/\/open\.spotify\.com\/track\/[A-Za-z0-9]{22}$/.test(track?.spotify) ? track.spotify : "" })).filter(track => track.title);
    if (!tracks.length) return null;
    return { event: text(input.event, 160), date: text(input.date, 10), time: text(input.time, 5), venue: text(input.venue, 160), address: text(input.address, 300), city: text(input.city, 120), country: text(input.country, 2), performer: text(input.performer, 160), society: text(input.society, 40), tracks };
  }
  const api = { clean };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundList = api;
})(typeof self === "undefined" ? this : self);
