// Everything DanzStak already knows about the band, for Sigmund in the band's own chat (owner 28 Dec 2026, over an answer that asked Eroticon for
// their own shop and press kit: "You should know everything", "It should cover hella shit"). Read only, and only ever the signed-in member's own.
// Two parts: what may stand in a post, and what is for the talk between them alone. Another member's things never come in here.
const APP = "https://danzstak.com", LINKS = 30, GOODS = 25, SHOWS = 10, CALLS = 8, MOST = 9000;
const flat = (value, most = 160) => String(value ?? "").normalize("NFKC").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, most);
const link = value => { try { const url = new URL(String(value || "").trim()); return url.protocol === "https:" || url.protocol === "http:" ? url.href.slice(0, 300) : ""; } catch { return ""; } };
const money = (cents, currency) => Number.isFinite(Number(cents)) && Number(cents) > 0 ? `${(Number(cents) / 100).toFixed(2)} ${flat(currency, 3).toUpperCase() || "USD"}` : "";
const links = (title, list) => { const rows = (Array.isArray(list) ? list : []).map(item => { const url = link(typeof item === "string" ? item : item?.url), label = flat(typeof item === "string" ? "" : item?.label || item?.title, 100); return url ? `- ${label ? `${label}: ` : ""}${url}` : ""; }).filter(Boolean); return rows.length ? `${title}:\n${rows.slice(0, LINKS).join("\n")}` : ""; };

// kit: the kit picked at setup, whole; seen: the same kit as a visitor gets it. A press email or phone is given only when the band shows it there.
export function bandFacts({ userId = "", kit = null, seen = null, kits = [], shop = null, goods = [], shows = [], calls = [], today = "" } = {}) {
  const open = [], id = encodeURIComponent(userId), more = kits.filter(one => one.published && /^[\w-]{1,80}$/.test(one.link || "")).map(one => `- ${flat(one.label || one.artistName, 80)}: ${APP}/epk.html?id=${one.link}`);
  if (more.length) open.push(`Their published press kits:\n${more.slice(0, 10).join("\n")}`);
  if (shop?.status === "published") {
    open.push(`Their shop, "${flat(shop.name, 80)}": ${APP}/store.html?member=${id}`);
    const rows = goods.filter(one => one.available).map(one => `- ${flat(one.title, 120)}${money(one.priceCents, one.currency) ? `, ${money(one.priceCents, one.currency)} plus the buyer's fee and shipping` : ""}: ${APP}/product.html?id=${encodeURIComponent(one.id)}`);
    if (rows.length) open.push(`For sale there now (${rows.length}):\n${rows.slice(0, GOODS).join("\n")}`);
  } else open.push(shop ? "Their shop on DanzStak isn't open to buyers yet." : "They have no shop on DanzStak yet.");
  if (seen) {
    open.push(links("Where to listen", seen.musicLinks), links("Videos", seen.videoLinks), links("Their socials", seen.socialLinks), link(seen.website) ? `Website: ${link(seen.website)}` : "");
    const who = [flat(seen.bookingName, 80), flat(seen.bookingEmail, 120), flat(seen.bookingPhone, 40)].filter(Boolean); if (who.length) open.push(`Press and booking contact, as shown on their press kit: ${who.join(", ")}`);
    const kept = [kit?.bookingEmail && !seen.bookingEmail && "email", kit?.bookingPhone && !seen.bookingPhone && "phone"].filter(Boolean); if (kept.length) open.push(`Their contact ${kept.join(" and ")} is on the press kit but not shown to visitors, so you can't see it. Leave it out of a post, or ask which one people may use.`);
  }
  const next = shows.filter(show => show.state === "Confirmed" && show.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, SHOWS);
  open.push(next.length ? `Confirmed shows on their calendar:\n${next.map(show => `- ${show.date}: ${[flat(show.venue, 100), flat(show.town, 80)].filter(Boolean).join(", ")}`).join("\n")}` : "No confirmed show coming up on their DanzStak calendar.");
  const saved = calls.filter(call => call?.name).slice(0, CALLS).map(call => `- ${flat(call.name, 100)}${flat(call.when, 80) ? `, ${flat(call.when, 80)}` : ""}${flat(call.applyBy, 12) ? `, apply by ${flat(call.applyBy, 12)}` : ""}`);
  return { open: open.filter(Boolean).join("\n").slice(0, MOST), calls: saved.length ? `Open calls they saved to apply to:\n${saved.join("\n")}` : "" };
}

// Where their royalties stand, from their own royalty sheet: which society, how many songs, never a name, a share or a number from it.
export function royaltyFacts(sheet) {
  if (!sheet) return "Royalties: they haven't filled in their royalty sheet yet (danzstak.com/royalties.html).";
  const said = sheet.answers || {}, songs = Array.isArray(sheet.songs) ? sheet.songs : [], done = song => Math.abs((song.writers || []).reduce((sum, writer) => sum + Number(writer.share || 0), 0) - 100) < 0.01;
  return [`Royalties, from their own royalty sheet (danzstak.com/royalties.html). Songwriters' society: ${{ ascap: "ASCAP", bmi: "BMI", other: "another one", none: "none yet" }[said.pro] || "not said"}. Writes songs: ${said.wrote || "not said"}. Has a publisher or administrator: ${said.admin || "not said"}.`, `Songs on the sheet: ${songs.length}; with writers and shares complete: ${songs.filter(done).length}${songs.length ? `; still open: ${songs.filter(song => !done(song)).slice(0, 8).map(song => flat(song.title, 80)).join("; ") || "none"}` : ""}.`, "You can't see into ASCAP, BMI, SoundExchange, The MLC, Songtrust or HFA: say so when they ask what is registered or paid there, and which of them to look at first."].join("\n");
}

// load.*: each reads one thing of this member's. One that is down or slow leaves only its own part out.
export function createBand({ load, clock = Date.now, waitMs = 2500 }) {
  const soft = (work, none) => { let timer; return Promise.race([Promise.resolve().then(work).catch(() => none), new Promise(done => { timer = setTimeout(done, waitMs, none); })]).finally(() => clearTimeout(timer)); };
  return async (userId, kitId = "", kits = []) => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(clock()));
    const [kit, store, shows, calls, desk, numbers, sheet] = await Promise.all([soft(() => kitId ? load.kit(userId, kitId) : null, null), soft(() => load.shop(userId), undefined), soft(() => load.shows(userId), []), soft(() => load.calls(userId), []), soft(() => load.desk(userId, today), null), soft(() => load.numbers(userId), null), soft(() => load.royalties(userId), undefined)]);
    const facts = bandFacts({ userId, kit: kit?.kit, seen: kit?.seen, kits, shop: store?.shop, goods: store?.goods || [], shows: shows || [], calls: calls || [], today });
    // A shop that couldn't be read is not a shop they don't have.
    if (store === undefined) facts.open = facts.open.replace("They have no shop on DanzStak yet.", "Their shop couldn't be read just now.");
    return { open: facts.open, own: [desk?.facts, facts.calls, sheet === undefined ? "" : royaltyFacts(sheet), numbers?.facts].filter(Boolean).join("\n").slice(0, 8000) };
  };
}
