// Sigmund's plans (SIGMUND-BUILDS part 2, spec 66; owner 23 Dec 2026: "have Sigmund take over browser functions to build
// that users profile or epk or shop ai function"). An AI route that already returns a draft adds a plan beside it: the same
// draft written as the short list of actions assets/sigmund-driver.js knows, in the order he works the page. The code builds
// the plan from the checked draft; the model never writes one, so no selector, code or button name can come from it.
// Nothing here calls the AI, a table or a price. The lines he says are English keys the page translates (it/fr/es).

const line = value => String(value ?? "").replace(/\s*[\r\n]+\s*/g, " ").trim();
const whole = value => String(value ?? "").trim().slice(0, 5000);
const say = (text, n) => Number.isInteger(n) ? { do: "say", text, n } : { do: "say", text };
const fill = (field, value) => { const text = whole(value); return text ? [{ do: "fill", field, text }] : []; };
const rows = (list, values, most = 12) => {
  const kept = values.map(value => line(value).slice(0, 600)).filter(Boolean);
  return kept.length > most ? fill(list, kept.join("\n")) : kept.map(row => ({ do: "addRow", list, row }));
};
// A step is said only when it has something to do.
const step = (words, moves, n) => moves.length ? [say(words, n), ...moves] : [];
const bars = (...values) => values.map(value => line(value)).join(" | ").replace(/(\s\|\s*)+$/, "");
const array = value => Array.isArray(value) ? value : [];

export function profilePlan(draft) {
  if (!draft) return [];
  const moves = [
    ...step("Writing your bio.", fill("bio", draft.bio)),
    ...step("Adding your town and what you do.", [...fill("location", draft.location), ...fill("work", draft.work)]),
    ...step("Adding your website.", fill("website", draft.website))
  ];
  return moves.length ? [...moves, say("Your profile is written. Read it over, then tap Save.")] : [];
}

export function shopPlan(draft) {
  if (!draft) return [];
  const moves = [...step("Naming your shop.", fill("shopName", draft.name)), ...step("Writing about your shop.", fill("shopDescription", draft.about))];
  return moves.length ? [...moves, say("Your shop is written. Read it over, then tap Save shop.")] : [];
}

// The condition line goes in front of the description, as "Use this" does; the browser writes it in the member's language,
// so the plan carries the title and the description and the page adds that line. He never sets a price.
export function listingPlan(draft) {
  if (!draft) return [];
  const moves = [...step("Naming your item.", fill("productTitle", draft.title)), ...step("Writing the description.", fill("productDescription", draft.description))];
  return moves.length ? [...moves, say("Your item is written. Set your price, then tap Save product.")] : [];
}

const LOOK = /^[A-Za-z][\w-]{0,63}$/;
export function epkPlan(draft, { redesign = false } = {}) {
  const kit = draft?.kit; if (!kit) return [];
  const list = field => array(kit[field]), links = field => list(field).map(item => bars(item.label, item.url));
  const moves = [
    ...step("Writing your one-line pitch.", [...fill("hometown", kit.hometown), ...fill("genres", list("genres").join(", ")), ...fill("shortPitch", kit.shortPitch)]),
    ...step("Writing your short biography.", fill("shortBio", kit.shortBio)),
    ...step("Writing your full story.", fill("bio", kit.bio)),
    ...step("Adding your lineup.", rows("lineup", list("lineup"))),
    ...step("Adding your releases: {n}.", rows("releases", list("releases")), list("releases").length),
    ...step("Adding the shows you've played: {n}.", rows("notableShows", list("notableShows")), list("notableShows").length),
    ...step("Adding your achievements.", rows("achievements", list("achievements"))),
    ...step("Adding what a booker looks for.", [
      ...fill("bookerStats", list("stats").map(item => bars(item.value, item.label)).join("\n")),
      ...fill("fansOf", list("fansOf").join(", ")),
      ...fill("liveFacts", list("liveFacts").map(item => item.label ? bars(item.label, item.text) : line(item.text)).join("\n")),
      ...fill("formats", list("formats").map(item => item.detail ? bars(item.name, item.detail) : line(item.name)).join("\n"))
    ]),
    ...step("Adding your music links: {n}.", rows("musicLinks", links("musicLinks")), list("musicLinks").length),
    ...step("Adding your videos: {n}.", rows("videoLinks", links("videoLinks")), list("videoLinks").length),
    ...step("Adding your social links.", rows("socialLinks", links("socialLinks"))),
    ...step("Adding your cities and upcoming shows.", [
      ...fill("topCities", list("topCities").join(", ")),
      ...fill("upcomingShows", list("upcomingShows").map(item => bars(item.date, item.event, item.venue, item.city, item.time, item.tickets)).join("\n"))
    ]),
    ...step("Adding what the press said.", rows("pressQuotes", list("pressQuotes").map(item => bars(item.quote, item.source, item.url)))),
    ...step("Adding your team.", [
      ...fill("availableFor", list("availableFor").join(", ")),
      ...fill("teamContacts", list("teamContacts").map(item => bars(item.role, item.name, item.email)).join("\n"))
    ]),
    ...step("Picking a look for your EPK.", LOOK.test(draft.look || "") ? [{ do: "pickLook", name: draft.look }] : [])
  ];
  return moves.length ? [...moves, say(redesign ? "Your redesign is ready. Read it over." : "Your EPK is ready. Read it over.")] : [];
}

// The newsletter's own boxes are named only while he writes (assets/fan-join.js); Send stays the writer's.
export function newsPlan(draft) {
  if (!draft) return [];
  const moves = [...step("Writing your subject line.", fill("newsSubject", draft.subject)), ...step("Writing your newsletter.", fill("newsText", draft.text))];
  return moves.length ? [...moves, say("Your newsletter is written. Read every word before you send it.")] : [];
}
