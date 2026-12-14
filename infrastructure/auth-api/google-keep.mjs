// What the directory may keep from a club search (owner 2026-12-14: "ok do it"). Google's Places policy says not to
// "copy and save business names, addresses, or user reviews" and to store content "only as expressly permitted under the
// Google Maps Platform Service Specific Terms"; only the place ID may be kept for good. So Google's results are shown to
// the member live and never saved: a place is saved only from what another source gave (AWS Places, OpenStreetMap, a web
// lead, the club's own website), and a place that only Google found is not saved at all. Keeping Google's place ID and
// fetching its details live is queue row GOOGLE-TERMS.
//
// withProvenance(place) marks a search result once: fromGoogle, and `own`, the websites, phones and categories that came
// from a source other than Google. mergeVenue(current, place) folds a second sighting of the same place into the first;
// when the first was Google's and the second isn't, the record takes the other source's key, name, address and position.
// savable(place) is what saveFoundPlaces may write: null for a Google-only place, else the place with only its own values.

// Google Places is off (owner 2026-12-14, "you choose", between keeping only the place ID with live details and switching
// Places off). Google's terms (section 3.2.3) also say a customer will not "use the Google Maps Core Services in a listings
// or directory service" nor "display or use Places content on a non-Google Map"; the club finder is a directory and the
// Booking map is Leaflet on Esri tiles, so keeping only the place ID would not be enough. Off, the club search and
// Sigmund's finder never read the key or call Google. The code stays for the day the terms or the product change.
export const GOOGLE_PLACES_ON = false;
// The 1,069 rows Google gave before it was switched off are held out of use, not deleted: status "rejected" (every
// reader of the directory already skips that) with rejectedWhy set to this word, and statusBeforeHold kept when a row
// already had a status, so the hold can be undone exactly. Sigmund's finder may add such a club again from its own site.
export const GOOGLE_HOLD = "google-terms-hold";

export const GOOGLE_SOURCE = "Google Places";
const list = value => (Array.isArray(value) ? value.filter(Boolean) : []);
const union = (left, right) => [...new Set([...list(left), ...list(right)])];

export function isGooglePlace(place) {
  if (!place) return false;
  if (typeof place.fromGoogle === "boolean") return place.fromGoogle;
  return String(place.venueKey || "").startsWith("google-") || place.sourceName === GOOGLE_SOURCE;
}

export function withProvenance(place) {
  if (!place || place.own) return place;
  const fromGoogle = isGooglePlace(place);
  place.fromGoogle = fromGoogle;
  place.own = fromGoogle
    ? { websites: [], phones: [], categories: [] }
    : { websites: list(place.websites), phones: list(place.phones), categories: list(place.categories) };
  return place;
}

const IDENTITY = ["venueKey", "name", "address", "locality", "position", "distanceMiles", "sourceName", "sourceUrl"];

// The lists the member sees are merged as before by the caller; this keeps what may be saved and who the record is.
export function mergeVenue(current, place) {
  withProvenance(current); withProvenance(place);
  if (current.fromGoogle && !place.fromGoogle) for (const field of IDENTITY) if (place[field] !== undefined) current[field] = place[field];
  current.own = {
    websites: union(current.own.websites, place.own.websites),
    phones: union(current.own.phones, place.own.phones),
    categories: union(current.own.categories, place.own.categories)
  };
  current.fromGoogle = current.fromGoogle && place.fromGoogle;
  return current;
}

export function savable(place) {
  if (!place || isGooglePlace(place)) return null;
  if (!place.own) return place;
  const { own } = place, keep = (value, allowed) => (value && allowed.includes(value) ? value : "");
  return {
    ...place,
    websites: own.websites.slice(0, 2), phones: own.phones.slice(0, 2), categories: own.categories.slice(0, 8),
    website: place.website ? keep(place.website, own.websites) : "",
    phone: place.phone ? keep(place.phone, own.phones) : ""
  };
}
