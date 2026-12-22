// What Sigmund knows about DanzStak's own database (finder.md Part 24, owner 18 Dec: "sigmund need to kknow and understand
// the danzstak dbase", "a lot of the answers to your questions are in the dbase").
//
// One entry per kind DanzStak keeps: where it lives (read only), what each field means in plain words, which fields a
// member may see, and how a row was found. test-sigmund-data-map.cjs reads the code that writes and reads each kind and
// fails when a field there is missing here, so the map stays as current as the code.
//
// Table names and keys are for the code and the tests only: dataKnowledge() (what Sigmund reads) carries plain words, and
// nothing here ever goes to a member as a raw name or key (Part 24, point 3).
import { publicRow, isDach } from "./sigmund-mcp.mjs";
import { DACH_HOLD } from "./dach-hold.mjs";

// [meaning, public]. public: a member may see it (on a card, in words). Everything else stays inside DanzStak.
const PUBLIC = true, PRIVATE = false;

// Clubs, promoters, record shops, radio and news outlets share one row shape in the venue directory (ASSET_KINDS).
const DIRECTORY_FIELDS = Object.freeze({
  venueKey: ["the row's own key", PRIVATE],
  kind: ["club, promoter, record shop, radio station or news outlet", PUBLIC],
  name: ["the place's name", PUBLIC],
  address: ["street address, as the place publishes it", PUBLIC],
  locality: ["town or city", PUBLIC],
  country: ["country", PUBLIC],
  regions: ["regions or cities it covers (outlets and radio)", PUBLIC],
  languages: ["languages it publishes or broadcasts in", PUBLIC],
  genres: ["genres it books, plays or covers", PUBLIC],
  categories: ["what kind of place it is (bar, club, live venue, label night...)", PUBLIC],
  website: ["its own website", PUBLIC],
  outletKind: ["for outlets: magazine, blog, newspaper, podcast, agency...", PUBLIC],
  lon: ["map position (longitude)", PRIVATE],
  lat: ["map position (latitude)", PRIVATE],
  email: ["booking or desk email: sold by the contact unlock, never said by Sigmund", PRIVATE],
  phone: ["phone: sold by the contact unlock, never said by Sigmund", PRIVATE],
  sourceName: ["how the row was found (OpenStreetMap, AWS Places, the place's own site, a web lead, Sigmund's finder)", PRIVATE],
  sourceUrl: ["the page it was found on", PRIVATE],
  status: ["owner review: found, approved or rejected; rejected rows are never shown", PRIVATE],
  rejectedWhy: ["why a row is held or rejected (google-terms-hold and others); such rows are never shown or counted", PRIVATE],
  outletStatus: ["for outlets: active, left, maybe closed, closed; anything but active is never shown", PRIVATE],
  contactVerdict: ["verified when checked on the place's own site by the four-part test: said as \"checked\"", PUBLIC],
  checkedAt: ["when the row was last checked: said as \"checked on <date>\"", PUBLIC],
  firstSeenAt: ["when DanzStak first found it", PRIVATE],
  lastSeenAt: ["when a finder last saw it", PUBLIC],
  tier: ["standing with DanzStak bands: verified (booked them), replied, found, quiet, removed (never shown)", PUBLIC],
  bookings: ["how many DanzStak bands it booked: said as its standing", PUBLIC],
  replies: ["replies to DanzStak pitches: said as \"they answer pitches\"", PUBLIC],
  pitches: ["DanzStak pitches sent to it", PRIVATE],
  opens: ["pitches opened", PRIVATE],
  unopened: ["pitches still unopened after 30 days", PRIVATE],
  bounces: ["pitches that bounced", PRIVATE],
  optOuts: ["asked DanzStak to stop writing", PRIVATE],
  lastOpenedAt: ["when a pitch was last opened", PRIVATE],
  lastReplyAt: ["when it last replied", PRIVATE],
  lastBookedAt: ["when it last booked a DanzStak band", PRIVATE],
  medianReplyHours: ["how fast it usually answers", PRIVATE],
  removedReason: ["why it was removed (bounced, asked to stop, unopened)", PRIVATE],
  payToPlayTickets: ["bands who said it asked them to sell tickets to play: said as \"they ask bands to pay to play\"", PUBLIC],
  payToPlayFee: ["bands who said it charged them a fee to play: said as \"they ask bands to pay to play\"", PUBLIC],
  statsAt: ["when the pitch counts were last worked out", PRIVATE]
});

const directory = (kind, say) => Object.freeze({
  kind, say, lives: { table: "DANZSTAK-VenueDirectory", partition: `rows with kind ${kind}` },
  source: "Sigmund's finder, the club search (OpenStreetMap, AWS Places, a web lead or the place's own site) and the owner's review; never Google",
  fields: DIRECTORY_FIELDS
});

export const SIGMUND_DATA_MAP = Object.freeze([
  directory("club", "clubs and venues to play"),
  directory("promoter", "promoters"),
  directory("record_shop", "record shops"),
  directory("radio", "radio stations"),
  directory("outlet", "news outlets (press, blogs, magazines)"),
  Object.freeze({
    kind: "epk", say: "published EPKs (artists' press kits)",
    lives: { table: "DANZSTAK-Tours", partition: "the public EPK partition (published EPKs only)" },
    source: "the artist publishes it",
    fields: Object.freeze({
      publicId: ["the EPK's public address on danzstak.com/e/", PUBLIC], name: ["the act's name", PUBLIC], genres: ["genres", PUBLIC],
      hometown: ["home town", PUBLIC], pitch: ["the short pitch", PUBLIC], verified: ["the artist proved the act is theirs", PUBLIC],
      url: ["where to open it", PUBLIC], picture: ["its picture", PUBLIC], photo: ["its photo", PUBLIC], logo: ["its logo", PUBLIC],
      preview: ["its share card", PUBLIC], updatedAt: ["last changed", PUBLIC], verifiedAt: ["when the act was proved", PUBLIC],
      verifiedUrl: ["the page that proves it", PUBLIC]
    })
  }),
  Object.freeze({
    kind: "shop_item", say: "shop items in The Bazaar",
    lives: { table: "DANZSTAK-Marketplace", partition: "BAZAAR, PRODUCT# rows" },
    source: "a member lists it in their shop",
    fields: Object.freeze({
      id: ["the item's page id", PUBLIC], title: ["the item", PUBLIC], description: ["what it is", PUBLIC], imageUrl: ["its picture", PUBLIC],
      productType: ["physical or digital", PUBLIC], priceCents: ["price", PUBLIC], shippingCents: ["shipping", PUBLIC],
      danzstakFeeCents: ["DanzStak's fee", PRIVATE], sellerReceivesCents: ["what the seller gets", PRIVATE], currency: ["currency", PUBLIC],
      available: ["published and in stock", PUBLIC], createdAt: ["listed on", PUBLIC], updatedAt: ["last changed", PUBLIC],
      inventory: ["stock count (the seller's own)", PRIVATE], status: ["draft or published", PRIVATE], revision: ["edit count", PRIVATE],
      imageKey: ["where the picture is stored", PRIVATE], memberId: ["the seller's member id", PRIVATE], shopName: ["the shop's name", PUBLIC]
    })
  }),
  Object.freeze({
    kind: "event", say: "events with tickets on DanzStak",
    lives: { table: "DANZSTAK-Marketplace", partition: "EVENT#<id> rows (published only)" },
    source: "a member creates the event",
    fields: Object.freeze({
      id: ["the event's page id", PUBLIC], title: ["the event", PUBLIC], description: ["what it is", PUBLIC], venueName: ["where", PUBLIC],
      venueAddress: ["the venue's address", PUBLIC], startsAt: ["starts", PUBLIC], endsAt: ["ends", PUBLIC], salesEndsAt: ["ticket sales stop", PUBLIC], timezone: ["its time zone", PUBLIC],
      status: ["draft, published or cancelled; only published is shown", PUBLIC], capacity: ["how many it holds", PRIVATE],
      ticketSalesEnabled: ["tickets on sale on DanzStak", PUBLIC], ticketUrl: ["tickets sold elsewhere", PUBLIC], tiers: ["ticket types and prices", PUBLIC],
      namedTickets: ["tickets carry the buyer's name", PRIVATE], mediaType: ["picture or video", PUBLIC], mediaUrl: ["its picture or video", PUBLIC],
      organizerId: ["the organiser's member id", PRIVATE], createdAt: ["created", PRIVATE], updatedAt: ["last changed", PRIVATE], revision: ["edit count", PRIVATE]
    })
  }),
  Object.freeze({
    kind: "signal_story", say: "The Signal's stories (DanzStak's music news)",
    lives: { table: "DANZSTAK-Tours", partition: "signal" },
    source: "an artist posts it, or The Signal and DanzStak write it",
    fields: Object.freeze({
      id: ["the story's id", PUBLIC], url: ["where to read it", PUBLIC], act: ["the act it is about", PUBLIC], headline: ["headline", PUBLIC],
      city: ["town", PUBLIC], kind: ["release, tour, video, signing or news", PUBLIC], language: ["language", PUBLIC], genres: ["genres", PUBLIC],
      createdAt: ["published", PUBLIC], updatedAt: ["last changed", PUBLIC], link: ["the link it carries", PUBLIC], epk: ["the act's EPK", PUBLIC],
      photo: ["its photo", PUBLIC], logo: ["the act's logo", PUBLIC], byline: ["who wrote it: the artist, The Signal or DanzStak", PUBLIC],
      issue: ["the issue it is in", PUBLIC], deck: ["the first lines", PUBLIC], video: ["its video frame", PUBLIC], picture: ["its picture", PUBLIC],
      points: ["DanzStak updates: the points", PUBLIC], body: ["the story", PUBLIC], summary: ["a short summary", PUBLIC],
      translatedFrom: ["the language it was written in", PUBLIC]
    })
  }),
  Object.freeze({
    kind: "newsletter", say: "artists' newsletters (subject and issue only)",
    lives: { table: "DANZSTAK-Tours", partition: "news#<artist>" },
    source: "an artist sends it to their own fans",
    fields: Object.freeze({
      id: ["the newsletter's id", PRIVATE], subject: ["subject line", PUBLIC], issue: ["issue number", PUBLIC], status: ["sending, sent or stopped", PRIVATE],
      total: ["how many fans it went to", PRIVATE], sent: ["sent count", PRIVATE], bounced: ["bounces", PRIVATE], complained: ["complaints", PRIVATE],
      createdAt: ["written", PUBLIC], finishedAt: ["finished sending", PRIVATE], stoppedFor: ["why it stopped", PRIVATE], resumeAt: ["when it goes on", PRIVATE],
      byName: ["the team member who sent it", PRIVATE], mix: ["also shown in Mix", PUBLIC]
    })
  }),
  Object.freeze({
    kind: "tribe", say: "Tribes (groups)",
    lives: { table: "DANZSTAK-GroupMembers", partition: "GROUP#<id>, META" },
    source: "a member founds it",
    fields: Object.freeze({
      userEmail: ["the row's key", PRIVATE], groupId: ["the row's key", PRIVATE], ownerId: ["the Elder's member id", PRIVATE],
      name: ["the Tribe's name", PUBLIC], category: ["its category", PUBLIC], description: ["what it is about", PUBLIC], createdAt: ["founded", PUBLIC]
    })
  }),
  Object.freeze({
    kind: "profile", say: "members, only as their public profile",
    lives: { table: "DanzStak-UserSettings", partition: "one row per member" },
    source: "the member writes it",
    fields: Object.freeze({
      name: ["display name", PUBLIC], handle: ["@username", PUBLIC], location: ["town, as they wrote it", PUBLIC], bio: ["public bio", PUBLIC],
      story: ["their story", PRIVATE], website: ["their website", PRIVATE], picture: ["profile picture", PRIVATE], cover: ["cover picture", PRIVATE]
    })
  })
]);

export const DATA_KINDS = Object.freeze(SIGMUND_DATA_MAP.map(entry => entry.kind));
export const mapOf = kind => SIGMUND_DATA_MAP.find(entry => entry.kind === kind) || null;
export const publicFields = kind => Object.entries(mapOf(kind)?.fields || {}).filter(([, [, open]]) => open).map(([name]) => name);

// What never leaves for a member, whatever the kind (Part 24, point 3): contact details, member ids, keys, counts of money.
export const NEVER_SHOWN = Object.freeze(["email", "phone", "bookingEmail", "contactEmail", "memberId", "ownerId", "organizerId", "userId", "userEmail", "venueKey", "pk", "sk", "groupId", "imageKey", "inventory", "sellerReceivesCents", "danzstakFeeCents"]);

// A directory row Sigmund may show or count: public, not held, not rejected, not removed, and not in DACH while the DACH
// hold is on (it is off since the owner's 19 Dec "Lawyer said yes"; the switch in dach-hold.mjs can turn it back on).
export function shownRow(row) {
  const open = publicRow(row);
  if (!open) return null;
  if (DACH_HOLD && isDach(open)) return null;
  return open;
}

export const STALE_DAYS = 60;
const dayOf = value => { const ms = Date.parse(String(value || "")); return Number.isFinite(ms) ? ms : null; };
const dateWords = ms => new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", day: "numeric", month: "short", year: "numeric" }).format(new Date(ms));

// What a row's status means, in the words Sigmund says to a member (Part 24, point 2).
export function plainStatus(row, now = Date.now()) {
  const words = [];
  words.push(row?.contactVerdict === "verified" ? "checked" : "found, not checked yet");
  if (row?.kind === "club" || row?.kind === "promoter") {
    const bookings = Number(row.bookings) || 0;
    if (row.tier === "verified" && bookings > 0) words.push(`booked ${bookings} DanzStak ${bookings === 1 ? "band" : "bands"}`);
    else if (row.tier === "replied" || Number(row.replies) > 0) words.push("they answer pitches");
    else if (row.tier === "quiet") words.push("a DanzStak pitch went unopened");
    if ((Number(row.payToPlayTickets) || 0) + (Number(row.payToPlayFee) || 0) > 0) words.push("they ask bands to pay to play");
  }
  const at = dayOf(row?.checkedAt) ?? dayOf(row?.lastSeenAt);
  if (at !== null) words.push(now - at > STALE_DAYS * 86400000 ? `checked on ${dateWords(at)}, may have changed` : `checked on ${dateWords(at)}`);
  return words.join(" · ");
}

// What Sigmund reads about the database, in plain words: no table, partition or key ever (Part 24, points 0, 3 and 6).
export function dataKnowledge() {
  const kinds = SIGMUND_DATA_MAP.map(entry => `- ${entry.say}: ${Object.entries(entry.fields).filter(([, [, open]]) => open).map(([, [meaning]]) => meaning).filter((meaning, index, all) => all.indexOf(meaning) === index).slice(0, 12).join("; ")}`);
  return [
    "What DanzStak keeps, and what you may say about it:",
    ...kinds,
    "Statuses: \"checked\" means DanzStak checked it on the place's own site; \"found, not checked yet\" means found but not checked, so say so and never send to it. Say standing in words (they answer pitches, they ask bands to pay to play). Say dates as \"checked on <date>\"; past 60 days add that it may have changed. Held, rejected and removed rows never come to you; never guess at them.",
    "Never say or show: booking emails or phones (the contact unlock sells them), any member's email, phone, private posts or messages, the owner's private lists, raw table names or keys. Counts only to a signed-in member and only as \"about N\"; never in anything public.",
    "How DanzStak works with the data: a venue contact unlock shows one venue's booking contact; its price is in Help. A pitch a venue has not opened 30 days after it was sent gives the band its booking-email credit back, inside DanzStak. Any other pitch rule or price comes from Help; never state one that Help does not give. Outlets get only what they opted into. Delete removes a thing everywhere: never mention a deleted thing. You find and check; the member books."
  ].join("\n");
}
