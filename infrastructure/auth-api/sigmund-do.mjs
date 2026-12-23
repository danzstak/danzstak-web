// What Sigmund can be asked to do (owner 23 Dec 2026: "make sigmund more ai like"; "sigmund should be able to perform every
// task oj danzstak"; "with out open the epk biulder or newsletter i should be able to ask sigmund to do it"). The small model
// call that already reads every message also says, in any wording or language, when it is something to do and which task on
// this list it is. The list is closed: anything else is a question. "act" tasks he does himself on the page; the others he
// can't do yet, says so, and opens the right screen. He never saves, sends, publishes, pays or deletes by himself.
export const SIGMUND_TASKS = Object.freeze({
  make_profile: { act: "profile", what: "write, fill in, finish or improve the member's own profile (\"make my profile dope\")" },
  make_epk: { act: "epk", what: "make, write, build or fill an EPK or press kit" },
  make_shop: { act: "shop", what: "set up the member's shop, or write listings for things they sell" },
  make_newsletter: { act: "newsletter", what: "write a newsletter or an email to their fans" },
  clean_profile: { act: "cleanup", what: "clean up or tidy the profile, find duplicate posts, suggest posts to delete" },
  import_facebook: { act: "sort", what: "bring in, sort or import a Facebook download, with no single product named" },
  write_post: { url: "/feed.html", what: "write or publish a post, photo or video" },
  add_friends: { url: "/friends.html", what: "find, add or remove friends" },
  message: { url: "/messages.html", what: "send a SYNC message, start a chat or a call" },
  tribe: { url: "/feed.html?view=groups", what: "create, join or run a Tribe" },
  hq: { url: "/feed.html?view=hq", what: "show how the band is doing, or add their own show to the gig calendar" },
  book: { url: "/booking.html", what: "find clubs for them to play, plan a run of dates, pitch venues" },
  tour: { url: "/booking-selections.html#tourManagerTitle", what: "manage the tour: dates, route, costs, replies from venues" },
  record_shops: { url: "/record-stores.html", what: "contact or line up record shops" },
  track_list: { url: "/setlists.html", what: "make a track list or set list for royalties" },
  event: { url: "/feed.html?view=events", what: "create or edit an event, sell tickets" },
  bazaar: { url: "/bazaar.html", what: "buy or browse items in the Bazaar" },
  signal: { url: "/signal.html", what: "write or publish a story on The Signal" },
  dashboard: { url: "/dashboard.html", what: "show their own numbers, or arrange their Control Panel" },
  orders: { url: "/orders.html", what: "check or confirm something they ordered" },
  redeem: { url: "/redeem.html", what: "redeem a gift code" },
  saved: { url: "/profile.html?saved=1#videos", what: "show what they saved" },
  settings: { url: "/feed.html?view=settings", what: "change a setting, download their data, sign out devices, delete the account" }
});
const IDS = Object.keys(SIGMUND_TASKS), FROM = ["", "facebook", "danzstak"];
export const TASK_SYSTEM = [
  "task: what the member asks you to DO for them on DanzStak, in any wording, language, slang or spelling, picked from this list by meaning; do is \"none\" for everything else.",
  IDS.map(id => `${id}: ${SIGMUND_TASKS[id].what}`).join("; ") + ".",
  "A task is an ask for action: \"make me a new epk\", \"can you do my newsletter\", \"yo fix my profile\", \"mi fai l'EPK\". A question is not a task: \"how do I make an EPK\", \"what goes in a press kit\", \"how much is it\", \"is my bio any good\", \"which clubs book punk in Oakland\" are do \"none\".",
  "Words to be written here in the chat (a caption, an email to a promoter, a bio to read) are do \"none\" too, unless they name a DanzStak thing to make.",
  "A short follow-up takes its meaning from the conversation: after an EPK, \"same with the newsletter\" is make_newsletter; \"yes do it\" is what Sigmund just offered to do.",
  "from: \"facebook\" when they say to use their Facebook data, download or posts; \"danzstak\" when they say to use their profile, posts, photos or EPK here; else empty."
].join(" ");
export const TASK_PROPERTY = { type: "object", additionalProperties: false, required: ["do", "from"], properties: { do: { type: "string", enum: ["none", ...IDS] }, from: { type: "string", enum: FROM } } };
export const withTask = schema => ({ ...schema, required: [...schema.required, "task"], properties: { ...schema.properties, task: TASK_PROPERTY } });
const LINES = Object.freeze({
  on: { en: "On it. Watch the page.", it: "Ci penso io. Guarda la pagina.", fr: "Je m'en occupe. Regarde la page.", es: "Voy yo. Mira la página." },
  open: { en: "I can't do that one for you yet, but this is the place for it.", it: "Questo non so ancora farlo io, ma il posto giusto è questo.", fr: "Ça, je ne sais pas encore le faire à ta place, mais c'est ici que ça se passe.", es: "Eso todavía no lo hago yo, pero este es el sitio." }
});
export const TASK_LINES = LINES;
// What the page is told: only ever a task on the list, and only these fields.
export function cleanTask(value, language = "en") {
  const task = Object.hasOwn(SIGMUND_TASKS, String(value?.do)) ? SIGMUND_TASKS[value.do] : null;
  if (!task) return null;
  const line = LINES[task.act ? "on" : "open"];
  return { task: { id: value.do, ...(task.act ? { act: task.act, from: FROM.includes(value.from) ? value.from : "" } : { url: task.url }) }, answer: line[language] || line.en };
}
// Asks to do something don't use the day's questions, up to this many a day; after that they count like a question.
export const FREE_TASKS_A_DAY = 40;
