"use strict";
// Budget rooms only (owner 2026-12-01: "Stop suggesting $400 a night hotel rooms", "Parc 55 is an expensive hotel"). A tour
// plan suggests hostels, motels and budget inns, never upscale chains, and shows a typical nightly price for each kind of
// room. The price is a typical US figure for that kind of room, not a quote: no booking site is asked.
// The same rules run on the server (infrastructure/auth-api/budget-rooms.mjs); test-budget-rooms.cjs keeps them equal.
(root => {
  const UPSCALE = /\b(hilton|parc 55|marriott|hyatt|westin|sheraton|four seasons|ritz|st\.? regis|fairmont|intercontinental|kimpton|waldorf|conrad|omni|loews|jw |le m[eé]ridien|renaissance|autograph|curio|tapestry|canopy|thompson|w hotel|w san|edition|nobu|mandarin|peninsula|shangri|langham|rosewood|park hyatt|andaz|hyatt regency|embassy suites|doubletree|signia|palace|grand hyatt|resort|spa\b|luxury|boutique)\b/i;
  const TIERS = [
    { tier: "hostel", night: 45, test: /\b(hostel|hi [a-z]|bunk|backpacker)/i },
    { tier: "motel", night: 85, test: /\b(motel|motor inn|motor lodge|super 8|red roof|travelodge|days inn|econo lodge|rodeway|americas best value|america's best value|knights inn|budget inn|budget host)\b/i },
    { tier: "inn", night: 125, test: /\b(inn|lodge|quality|comfort|la quinta|best western|hampton|holiday inn express|sleep inn|extended stay|studio 6|guest ?house|b&b|bed and breakfast)\b/i }
  ];
  // What kind of room a place is, by its name: null for an upscale hotel or one whose name says nothing about price.
  function roomTier(name) {
    const text = String(name || "").toLowerCase();
    if (!text || UPSCALE.test(text)) return null;
    for (const { tier, night, test } of TIERS) if (test.test(text)) return { tier, night };
    return null;
  }
  // The rooms worth suggesting, cheapest kind first, then nearest.
  function budgetRooms(places) {
    const order = { hostel: 0, motel: 1, inn: 2 };
    return (places || []).map(place => ({ place, kind: roomTier(place?.name) })).filter(item => item.kind)
      .sort((a, b) => order[a.kind.tier] - order[b.kind.tier] || (a.place.distanceMiles ?? 999) - (b.place.distanceMiles ?? 999))
      .map(item => ({ ...item.place, roomTier: item.kind.tier, nightly: item.kind.night }));
  }
  const api = { roomTier, budgetRooms };
  if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakBudgetRooms = api;
})(typeof window === "undefined" ? globalThis : window);
