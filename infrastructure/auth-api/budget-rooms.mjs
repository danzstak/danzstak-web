// Budget rooms only, on the server (the same rules as assets/budget-rooms.js; test-budget-rooms.cjs keeps them equal).
// Owner 2026-12-01: "Stop suggesting $400 a night hotel rooms", "Parc 55 is an expensive hotel".
const UPSCALE = /\b(hilton|parc 55|marriott|hyatt|westin|sheraton|four seasons|ritz|st\.? regis|fairmont|intercontinental|kimpton|waldorf|conrad|omni|loews|jw |le m[eé]ridien|renaissance|autograph|curio|tapestry|canopy|thompson|w hotel|w san|edition|nobu|mandarin|peninsula|shangri|langham|rosewood|park hyatt|andaz|hyatt regency|embassy suites|doubletree|signia|palace|grand hyatt|resort|spa\b|luxury|boutique)\b/i;
const TIERS = [
  { tier: "hostel", night: 45, test: /\b(hostel|hi [a-z]|bunk|backpacker)/i },
  { tier: "motel", night: 85, test: /\b(motel|motor inn|motor lodge|super 8|red roof|travelodge|days inn|econo lodge|rodeway|americas best value|america's best value|knights inn|budget inn|budget host)\b/i },
  { tier: "inn", night: 125, test: /\b(inn|lodge|quality|comfort|la quinta|best western|hampton|holiday inn express|sleep inn|extended stay|studio 6|guest ?house|b&b|bed and breakfast)\b/i }
];
export function roomTier(name) {
  const text = String(name || "").toLowerCase();
  if (!text || UPSCALE.test(text)) return null;
  for (const { tier, night, test } of TIERS) if (test.test(text)) return { tier, night };
  return null;
}
export function budgetRooms(places) {
  const order = { hostel: 0, motel: 1, inn: 2 };
  return (places || []).map(place => ({ place, kind: roomTier(place?.name) })).filter(item => item.kind)
    .sort((a, b) => order[a.kind.tier] - order[b.kind.tier] || (a.place.distanceMiles ?? 999) - (b.place.distanceMiles ?? 999))
    .map(item => ({ ...item.place, roomTier: item.kind.tier, nightly: item.kind.night }));
}
