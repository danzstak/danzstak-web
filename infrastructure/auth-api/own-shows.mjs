// OWN-SHOWS (owner 8 Dec 2026: "users should be able to add show to the calendar that danzstak did not book";
// owner 21 Dec: "make the calendar so that when band s get a gig they can see it on the calendar they should be able
// to put thier own dates on there as well", "this should go in the hq").
// A show the band booked outside DanzStak. Kept in the booking workspace record (ownShows), beside the venues, so the
// Tour Manager and Music HQ read one store. It never emails anyone and is never counted as a DanzStak booking.

export const OWN_SHOW_STATES = ["Confirmed", "Hold", "Offer"];
export const MAX_OWN_SHOWS = 200;

const text = (value, max = 300) => typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max) : "";
const note = (value, max = 2000) => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").trim().slice(0, max) : "";
const date = value => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value ? value : "";
const time = value => typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : "";
const https = value => { const url = text(value, 600); try { return /^https:\/\//i.test(url) && new URL(url).protocol === "https:" ? url : ""; } catch { return ""; } };
const showId = value => /^own_[a-f0-9]{12}$/.test(String(value || "")) ? String(value) : "";

// One show from the member. Returns { show } or { error }.
// `source` is never taken from the member's form: "danzstak" is a gig a club confirmed by mail (tour-manager-billing.mjs).
export function cleanOwnShow(input, { id, source } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { error: "Add the show's date and venue." };
  const showDate = date(input.date), venue = text(input.venue, 160);
  if (!showDate || !venue) return { error: "Add the show's date and venue." };
  const state = OWN_SHOW_STATES.includes(input.state) ? input.state : "Confirmed";
  const fee = Math.max(0, Math.min(10000000, Math.round((Number(input.fee) || 0) * 100) / 100));
  const currency = /^[A-Z]{3}$/.test(String(input.currency || "").toUpperCase()) ? String(input.currency).toUpperCase() : "USD";
  const ticketUrl = https(input.ticketUrl);
  if (text(input.ticketUrl, 600) && !ticketUrl) return { error: "The ticket link must start with https://." };
  return { show: {
    id: showId(id) || showId(input.id),
    date: showDate, venue, town: text(input.town, 160), address: text(input.address, 300),
    loadIn: time(input.loadIn), doors: time(input.doors), setTime: time(input.setTime),
    fee, currency, contact: text(input.contact, 200), ticketUrl, notes: note(input.notes),
    state, source: source === "danzstak" ? "danzstak" : "outside"
  } };
}

// What the workspace keeps: only clean shows with an id, newest list order kept, at most MAX_OWN_SHOWS.
export function storedOwnShows(list) {
  return (Array.isArray(list) ? list : []).map(item => { const { show } = cleanOwnShow(item, { id: item?.id, source: item?.source }); return show && show.id ? show : null; }).filter(Boolean).slice(0, MAX_OWN_SHOWS);
}

// add / update / delete on the saved list. newId() makes the id for an added show.
export function applyOwnShowOp(list, data, newId, source = "outside") {
  const shows = storedOwnShows(list), op = String(data?.op || "");
  if (op === "delete") {
    const id = showId(data.id), next = shows.filter(show => show.id !== id);
    return next.length === shows.length ? { error: "That show is already gone.", status: 404 } : { shows: next };
  }
  if (op !== "add" && op !== "update") return { error: "Choose add, update or delete.", status: 400 };
  const { show, error } = cleanOwnShow(data.show, { source });
  if (error) return { error, status: 400 };
  if (op === "add") {
    if (shows.length >= MAX_OWN_SHOWS) return { error: "Your calendar is full. Delete an old show first.", status: 400 };
    show.id = newId();
    return { shows: [...shows, show], show };
  }
  const id = showId(data.id), index = shows.findIndex(item => item.id === id);
  if (index < 0) return { error: "That show is already gone.", status: 404 };
  show.id = id; show.source = shows[index].source;
  const next = shows.slice(); next[index] = show;
  return { shows: next, show };
}

// Money in: a member's own show counts like a booked show in the tour estimate (Confirmed in confirmed revenue,
// Hold/Offer in potential), in the same venue-shaped form tourBudgetEstimate reads. Never a DanzStak booking stat.
export function ownShowFees(list) {
  return storedOwnShows(list).map(show => ({ booking: { status: show.state === "Confirmed" ? "Confirmed" : "Negotiating", performanceFee: show.fee, feeCurrency: show.currency } }));
}
