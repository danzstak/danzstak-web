// Newsletters (NEWS part 2; owner 7 Dec 2026: "yes artist get to send newsletters", free for the artist).
//
// - The artist writes a subject and a plain-text message to the fans on their list (fan-list.mjs), sends themselves a
//   test, sees how many fans it goes to, and taps Send. One newsletter a day per artist.
// - It goes out in batches: up to 100 emails at a time, about 10 a second, at most 2,000 a day per artist. A list bigger
//   than that carries on the next day. Each send keeps where it got to, so a batch that stops halfway carries on later
//   and nobody gets it twice.
// - The brake: a newsletter stops on its own when 5% of what it sent bounced (after 20 sent) or a complaint comes in for
//   every 1,000 sent (so the first complaint stops a small list). A fan whose address bounced or complained is taken
//   off that artist's list.
// - Every email is sent from "<act> via DanzStak" <news@danzstak.com>, ends with the fan's own unsubscribe link in their
//   language, and carries List-Unsubscribe headers for one-tap unsubscribe in mail apps. Replies aren't read.
// - The artist sees counts only (sent, bounced, complaints), never an address.
//
// Records (tours table):
//   news#<artistId> / <sortable newsId>   one per newsletter: subject, text, status, counts, cursor, lease
//   news-gate / <artistId>                 when this artist may send the next newsletter
//   news-waiting / <artistId>#<newsId>     a send that hit the day's limit, and when it may carry on
import { cleanExtras, cleanSignoff, newsletterHtml, extrasText, textLinks } from "./newsletter-design.mjs";

export const NEWS_PARTITION = artistId => `news#${artistId}`;
export const NEWS_GATE = "news-gate";
export const NEWS_MIX_PARTITION = "news-mix";
export const NEWS_WAITING = "news-waiting";
export const SUBJECT_MAX = 120;
export const TEXT_MAX = 8000;
export const BATCH = 100;
export const AT_ONCE = 10;
export const PER_DAY = 2000;
export const GAP_HOURS = 24;
export const TESTS_PER_DAY = 5;
export const RUN_MS = 12000;
export const LEASE_SECONDS = 60;
export const FROM_ADDRESS = "news@danzstak.com";
// Owner 9 Dec: "Users should be able to create their own template that they can save". Kept on the writer's account.
export const TEMPLATES_MAX = 12;
export const TEMPLATE_NAME_MAX = 40;

const clean = value => String(value ?? "").replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
export const cleanSubject = value => clean(value).replace(/\s+/g, " ").trim().slice(0, SUBJECT_MAX);
export const cleanText = value => clean(value).replace(/[ \t]+\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim();

const FOOTER = {
  en: "You're getting this because you joined {act}'s list on DanzStak. Replies to this email aren't read.\nUnsubscribe: {link}",
  it: "Ricevi questa email perché ti sei iscritto alla lista di {act} su DanzStak. Le risposte a questa email non vengono lette.\nAnnulla l'iscrizione: {link}",
  fr: "Vous recevez cet e-mail parce que vous êtes inscrit à la liste de {act} sur DanzStak. Les réponses à cet e-mail ne sont pas lues.\nSe désabonner : {link}",
  es: "Recibes este correo porque te apuntaste a la lista de {act} en DanzStak. Las respuestas a este correo no se leen.\nDarse de baja: {link}"
};
const TEST_LINE = {
  en: "This is a test. Only you got it.", it: "Questa è una prova. L'hai ricevuta solo tu.",
  fr: "Ceci est un test. Vous seul l'avez reçu.", es: "Esto es una prueba. Solo te ha llegado a ti."
};
export function footer(language, act, link) {
  const words = FOOTER[language] || FOOTER.en;
  return words.replaceAll("{act}", act || "DanzStak").replace("{link}", link);
}

// The whole email, as the fan gets it: the designed HTML (newsletter-design.mjs) and a plain-text copy.
// images: [{ url, caption }] already public; video, button, preheader, issue and epkUrl are optional.
export function newsletterMail({ act, subject, text, language, unsubscribeLink, test = false, preheader = "", images = [], tracks = [], video = null, button = null, issue = 0, epkUrl = "", look = "backstage", track = null, openPixel = "", signoff = "" }) {
  const lead = test ? `${TEST_LINE[language] || TEST_LINE.en}\n\n` : "";
  const html = newsletterHtml({ act, subject, text, preheader, images, tracks, video, button, issue, language, unsubscribeLink, epkUrl, test, look, track, openPixel, signoff });
  const closing = cleanSignoff(signoff) ? `\n\n${cleanSignoff(signoff)}` : "";
  return { subject, text: `${lead}${text}${closing}${extrasText({ images, tracks, video, button, language })}\n\n--\n${footer(language, act, unsubscribeLink)}`, html, unsubscribeLink };
}
// A stored newsletter's extras as the email needs them; imageUrl(index, key) gives each picture's public address.
export function mailExtras(job, imageUrl) {
  return { preheader: job.preheader || "", images: (job.images || []).map((image, index) => ({ url: imageUrl(index, image.key), caption: image.caption || "" })), tracks: job.tracks || [], video: job.video || null, button: job.button || null, issue: job.issue || 0, look: job.look || "backstage", signoff: job.signoff || "" };
}

// The brake, on the newsletter's own counts.
export function braked({ sent = 0, bounced = 0, complained = 0 }) {
  if (complained > 0 && complained * 1000 >= sent) return "complaints";
  if (sent >= 20 && bounced / sent >= 0.05) return "bounces";
  return "";
}

const dayOf = ms => new Date(ms).toISOString().slice(0, 10);
const nextDayMs = ms => Date.parse(dayOf(ms) + "T00:00:00Z") + 86400000;

// What the artist sees of a newsletter: words and counts, never an address.
export const publicNews = job => job ? {
  id: job.id, subject: job.subject, issue: job.issue || 0, status: job.status, total: job.total, sent: job.sent, bounced: job.bounced, complained: job.complained,
  createdAt: job.createdAt, finishedAt: job.finishedAt || "", stoppedFor: job.stoppedFor || "", resumeAt: job.resumeAt || "",
  byName: job.by && job.by !== job.artistId ? job.byName || "" : "", mix: job.mix === "yes"
} : null;

// NEWS-DASHBOARD (task 45): what each newsletter did, counts only. Opens come from a 1-pixel picture (a mail app that
// loads pictures by itself counts too, so it is a guide); a tap goes through /fans/go/…, which counts it and sends the
// reader on to that link (only a link the newsletter itself carries, never one from the address). Unsubscribes are
// counted against the newsletter whose link was used. Nobody is ever named.
export const TAP_KINDS = { track: 4, video: 1, button: 1, epk: 1, link: 20 };
export const tapField = (kind, index) => Number.isInteger(index) && index >= 0 && index < (TAP_KINDS[kind] || 0) ? `tap_${kind}_${index}` : "";
export const COUNT_FIELDS = new Set(["opens", "unsubs"]);
const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
// Where a tap goes: a link this newsletter carries, by its kind and place. "" when there is none.
export function tapTarget(job, kind, index, epkUrl = "") {
  if (!tapField(kind, index)) return "";
  if (kind === "track") return job.tracks?.[index]?.url || "";
  if (kind === "video") return job.video?.url || "";
  if (kind === "button") return job.button?.url || "";
  if (kind === "epk") return epkUrl;
  return textLinks(job.text)[index] || "";
}
export function newsStats(job, epkUrl = "") {
  const taps = [];
  for (const [kind, max] of Object.entries(TAP_KINDS)) for (let index = 0; index < max; index += 1) {
    const count = Number(job.taps?.[tapField(kind, index)] || 0), url = tapTarget(job, kind, index, epkUrl);
    if (!url) continue; // a link the newsletter no longer carries isn't shown
    const label = kind === "track" ? job.tracks[index].title || hostOf(url) : kind === "button" ? job.button.label || hostOf(url) : kind === "link" ? hostOf(url) : "";
    taps.push({ kind, label, count });
  }
  return { opens: Number(job.opens || 0), unsubs: Number(job.unsubs || 0), taps, tapped: taps.reduce((sum, tap) => sum + tap.count, 0) };
}

// NEWS-MIX (owner 9 Dec 2026: "add publish newsletter to the mix as well showing up in the rotation with bazaar items
// and epks"): a sent newsletter the writer left on "Also post it in Mix" gets one public record that Mix rotates with
// Bazaar items and EPKs; danzstak.com/news.html?a=<artist>&n=<id> shows it (words, pictures, tracks, video, button),
// never a fan's address. The artist (or the account that sent it) takes it off Mix any time.
export const MIX_DAYS = 30;
export const mixEntry = (job, imageLink) => ({
  artistId: job.artistId, id: job.id, act: job.act, subject: job.subject, preheader: job.preheader || "", createdAt: job.createdAt,
  picture: (job.images || []).length ? imageLink(job.artistId, job.id, 0) : ""
});

// store: {
//   fansPage(artistId, afterKey, limit) → { items: [{ emailKey, email, status, language, unsubToken }], next }
//   fanCount(artistId) → number on the list (status yes)
//   latest(artistId) → job | null           getJob(artistId, id) → job | null
//   createJob(job, gateUntilMs) → true | false   (false: the day's newsletter is already out)
//   claim(artistId, id, nowMs) → job | null      (a lease, so one invocation sends a batch at a time)
//   progress(artistId, id, fields)                (sent, cursor, status, day counts; ends the lease)
//   addEvent(artistId, id, field) → job           (ADD 1 to bounced or complained)
//   fanOff(artistId, emailKey, why)               (a bounced or complaining address leaves the list)
//   waiting(job, resumeMs) / dueWaiting(nowMs) → [{ artistId, id }] / unwait(artistId, id)
//   countTest(artistId, day) → true | false       (5 tests a day)
//   templates(userId) → [saved template]          saveTemplates(userId, list)   (the writer's own templates)
//   signoff(artistId) → string                    saveSignoff(artistId, text)   (the act's sign-off line; "" clears it)
//   count(artistId, id, field) → ADD 1 to a counter (opens, unsubs, tap_<kind>_<n>) on a sent newsletter
//   askStop(artistId, id) → job | null            (Admin's Stop: marks a send still going out; progress never clears the mark)
//   history(artistId, limit) → [job] newest first
//   mixAdd(entry) / mixRemove(artistId, id)       (NEWS-MIX: the newsletter's public record Mix rotates)
//   setMix(artistId, id, "yes" | "no")             (the newsletter's own mark; leaves a running send alone)
// }
// mail.send({ to, act, subject, text, html, unsubscribeLink, tags }) → sends one email; throws { name: "TooManyRequestsException" … } when busy.
// NEWS part 3: a label, manager or agency the artist added (news-senders.mjs) sends with `for: <artistId>`; the
// newsletter goes to the artist's list in the artist's name, and the artist sees who sent it.
// canSendFor(senderId, artistId) → boolean        paused(userId) → boolean
// Pictures (owner 9 Dec): imagePrefix(userId) → the writer's own media prefix (a picture must be one of their uploads);
// imageLink(artistId, newsId, index) → the picture's lasting public address in a sent newsletter (GET /fans/img/…);
// signImage(key) → a picture's address for a test; epkUrlOf(artistId) → the act's public EPK, or "".
export function createNewsletter({ tapLink = null, openLink = null, imagePrefix = async () => "", imageLink = () => "", signImage = () => "", epkUrlOf = async () => "", authenticate, accountEmail, actOf, corsHeaders, allowedOrigins, store, mail, unsubscribeLink, newId, ai = null, canSendFor = async () => false, paused = async () => false, nameOf = async () => "", clock = Date.now, sleep = ms => new Promise(done => setTimeout(done, ms)), log = () => {} }) {
  const reply = (event, statusCode, body) => ({ statusCode, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify(body) });
  const readBody = event => { try { return JSON.parse(event.isBase64Encoded ? Buffer.from(event.body || "", "base64").toString("utf8") : event.body || "{}") || {}; } catch { return null; } };
  const iso = ms => new Date(ms).toISOString();

  function words(body) {
    const subject = cleanSubject(body?.subject), text = cleanText(body?.text);
    if (!subject) return { error: "Write a subject." };
    if (!text) return { error: "Write your message." };
    if (text.length > TEXT_MAX) return { error: `Keep it under ${TEXT_MAX} characters.` };
    return { subject, text };
  }
  async function extras(body, userId) {
    const prefix = await imagePrefix(userId);
    const pattern = prefix ? new RegExp(`^epk/${prefix}/[a-f0-9-]{36}\\.(jpg|png|webp)$`) : null;
    return cleanExtras(body, key => Boolean(pattern?.test(key)));
  }

  const stopAsked = async (artistId, id) => Boolean(store.askStop) && (await store.getJob(artistId, id))?.stopAsked === "owner";

  // Send what this invocation has time for. Returns the job as it stands.
  async function run(artistId, id, started = clock()) {
    let job = await store.claim(artistId, id, clock());
    if (!job) return store.getJob(artistId, id);
    const look = { ...mailExtras(job, index => imageLink(artistId, id, index)), epkUrl: await epkUrlOf(artistId).catch(() => "") };
    if (tapLink) look.track = (kind, index) => tapLink(artistId, id, kind, index);
    if (openLink) look.openPixel = openLink(artistId, id);
    for (;;) {
      const now = clock(), today = dayOf(now);
      if (await stopAsked(artistId, id)) { await store.progress(artistId, id, { status: "stopped", stoppedFor: "owner", finishedAt: iso(now) }); break; }
      const sentToday = job.day === today ? job.sentToday : 0;
      const brake = braked(job);
      if (brake) { await store.progress(artistId, id, { status: "stopped", stoppedFor: brake, finishedAt: iso(now) }); break; }
      if (sentToday >= PER_DAY) {
        const resumeMs = nextDayMs(now);
        await store.progress(artistId, id, { status: "waiting", resumeAt: iso(resumeMs), day: today, sentToday });
        await store.waiting(job, resumeMs);
        break;
      }
      const page = await store.fansPage(artistId, job.cursor || null, Math.min(BATCH, PER_DAY - sentToday));
      const fans = page.items.filter(fan => fan.status === "yes");
      let sent = 0, stop = "", lastKey = job.cursor || "";
      for (let at = 0; at < fans.length && !stop; at += AT_ONCE) {
        const group = fans.slice(at, at + AT_ONCE), tick = clock();
        const results = await Promise.allSettled(group.map(fan => mail.send({
          to: fan.email, act: job.act, ...newsletterMail({ act: job.act, subject: job.subject, text: job.text, language: fan.language, unsubscribeLink: unsubscribeLink(fan.unsubToken, id), ...look }),
          tags: { artistId, newsId: id, fanKey: fan.emailKey }
        })));
        // Keep the cursor at the last fan who was sent (or failed for good); a busy mail service stops the batch there.
        for (let index = 0; index < results.length; index += 1) {
          const result = results[index];
          if (result.status === "rejected" && /TooManyRequests|Throttl|LimitExceeded/.test(result.reason?.name || "")) { stop = "busy"; break; }
          if (result.status === "fulfilled") sent += 1;
          else log("Newsletter email not sent", result.reason?.name || "Error");
          lastKey = group[index].emailKey;
        }
        // Stop on Admin → Newsletters halts here, at most ten emails later.
        if (!stop && await stopAsked(artistId, id)) stop = "owner";
        if (!stop && at + AT_ONCE < fans.length) await sleep(Math.max(0, 1000 - (clock() - tick)));
      }
      // A whole page done (fans who left the list are skipped) moves the cursor past its last record.
      if (!stop && page.items.length) lastKey = page.items[page.items.length - 1].emailKey;
      const done = !stop && !page.next;
      job = { ...job, sent: job.sent + sent, cursor: done ? "" : lastKey, day: today, sentToday: sentToday + sent };
      const fields = { sent: job.sent, cursor: job.cursor, day: today, sentToday: job.sentToday };
      if (stop === "owner" && page.items.length) { await store.progress(artistId, id, { ...fields, status: "stopped", stoppedFor: "owner", finishedAt: iso(clock()) }); break; }
      if (done) { await store.progress(artistId, id, { ...fields, status: "sent", finishedAt: iso(clock()) }); job.status = "sent"; break; }
      if (stop || clock() - started > RUN_MS) { await store.progress(artistId, id, { ...fields, status: "sending" }); break; }
      await store.progress(artistId, id, { ...fields, status: "sending", keepLease: true });
    }
    return store.getJob(artistId, id);
  }

  // Sends that waited for a new day carry on when anyone's newsletter is touched (sending, reading or an email event).
  async function resumeWaiting() {
    for (const due of (await store.dueWaiting(clock())).slice(0, 2)) {
      await store.unwait(due.artistId, due.id);
      const job = await store.getJob(due.artistId, due.id);
      if (job?.status === "waiting") { await store.progress(due.artistId, due.id, { status: "sending", resumeAt: "" }); await run(due.artistId, due.id); }
    }
  }

  async function status(event, session, artistId) {
    const now = clock();
    let job = await store.latest(artistId);
    // A send left halfway (the server stopped, the mail service was busy) carries on when the artist looks.
    if (job?.status === "sending" && !(job.leaseUntil > now / 1000)) job = await run(artistId, job.id);
    const nextAt = job ? Date.parse(job.createdAt) + GAP_HOURS * 3600000 : 0;
    const sigmund = ai ? await ai.status(session.userId, artistId).catch(() => null) : null;
    const templates = await Promise.resolve().then(() => store.templates(session.userId)).catch(() => []);
    const signoff = await signoffOf(artistId);
    return reply(event, 200, { templates, signoff, ownList: artistId === session.userId, fans: await store.fanCount(artistId), last: publicNews(job), nextAt: nextAt > now ? iso(nextAt) : "", perDay: PER_DAY, ...(artistId !== session.userId ? { act: await actOf(artistId) } : {}), ...(sigmund ? { ai: sigmund } : {}) });
  }

  // The act's sign-off: one line printed under the words of every newsletter on that list, whoever writes it.
  const signoffOf = artistId => Promise.resolve().then(() => store.signoff(artistId)).then(cleanSignoff).catch(() => "");
  // POST /fans/newsletter { action: "signoff", signoff }: only the artist sets it, on their own list; empty clears it.
  async function signoffRoute(event, session, artistId, body) {
    if (artistId !== session.userId) return reply(event, 403, { error: "Only the artist can change their sign-off." });
    if (typeof body.signoff !== "string" || /[\r\n]/.test(body.signoff.trim())) return reply(event, 400, { error: "Write the sign-off on one line." });
    const signoff = cleanSignoff(body.signoff);
    await store.saveSignoff(artistId, signoff);
    return reply(event, 200, { signoff });
  }

  async function test(event, session, artistId, body) {
    if (!body) return reply(event, 400, { error: "Bad request." });
    const written = words(body);
    if (written.error) return reply(event, 400, { error: written.error });
    const added = await extras(body, session.userId);
    if (added.error) return reply(event, 400, { error: added.error });
    const email = String(await accountEmail(session.userId) || "").trim().toLowerCase();
    if (!email) return reply(event, 409, { error: "Your account has no email we can use." });
    if (!await store.countTest(session.userId, dayOf(clock()))) return reply(event, 429, { error: "That's 5 tests today. Try again tomorrow." });
    const act = await actOf(artistId), language = String(body.language || "en").slice(0, 2);
    const latest = await store.latest(artistId);
    const look = { ...mailExtras({ ...added, issue: (latest?.issue || 0) + 1, signoff: await signoffOf(artistId) }, (index, key) => signImage(key)), epkUrl: await epkUrlOf(artistId).catch(() => "") };
    await mail.send({ to: email, act, ...newsletterMail({ act, ...written, language: FOOTER[language] ? language : "en", unsubscribeLink: unsubscribeLink(""), test: true, ...look }), tags: { artistId, newsId: "test", fanKey: "test" } });
    return reply(event, 200, { tested: true });
  }

  async function send(event, session, artistId, body) {
    const written = words(body);
    if (written.error) return reply(event, 400, { error: written.error });
    const added = await extras(body, session.userId);
    if (added.error) return reply(event, 400, { error: added.error });
    const total = await store.fanCount(artistId);
    if (!total) return reply(event, 409, { error: "Nobody is on your list yet." });
    // The screen shows the number it goes to; a list that changed since says so instead of sending.
    if (Number.isFinite(Number(body.fans)) && Number(body.fans) !== total) return reply(event, 409, { error: "Your list changed. Check the number and send again.", fans: total });
    const now = clock(), act = await actOf(artistId);
    const by = artistId === session.userId ? {} : { by: session.userId, byName: String(await nameOf(session.userId) || "").slice(0, 80) };
    const latest = await store.latest(artistId);
    const mix = body.mix === false ? "no" : "yes";
    const signoff = await signoffOf(artistId);
    const job = { artistId, id: newId(now), act, ...written, ...added, ...(signoff ? { signoff } : {}), issue: (latest?.issue || 0) + 1, ...by, mix, status: "sending", total, sent: 0, bounced: 0, complained: 0, cursor: "", day: dayOf(now), sentToday: 0, createdAt: iso(now) };
    if (!await store.createJob(job, now + GAP_HOURS * 3600000)) return reply(event, 429, { error: "One newsletter a day. Your next one can go out 24 hours after the last." });
    // NEWS part 4: sending closes the newsletter Sigmund was writing for this list; the next one is a new purchase.
    if (ai) await ai.close(session.userId, artistId);
    // NEWS-MIX: a newsletter that can't be put in Mix still goes out; the writer can try again from its line.
    if (mix === "yes") await Promise.resolve().then(() => store.mixAdd(mixEntry(job, imageLink))).catch(error => { log("Newsletter not put in Mix", error?.name || "Error"); });
    const after = await run(artistId, job.id, now);
    return reply(event, 200, { last: publicNews(after), nextAt: iso(now + GAP_HOURS * 3600000) });
  }

  // DanzStak News, sent by Sigmund as the official account (official-publicity.mjs; spec 53 Part 4e): the same list, the
  // same send and brakes as a member's newsletter, and always in Mix. Refuses a second within gapMs, however the last
  // one was sent. → { job } | { error } | { nextAt }
  async function official(artistId, act, letter, { gapMs, beforeSend = async () => {} }) {
    const written = words(letter);
    if (written.error) return { error: written.error };
    const added = await extras(letter, artistId);
    if (added.error) return { error: added.error };
    const now = clock(), latest = await store.latest(artistId), nextMs = latest ? Date.parse(latest.createdAt) + gapMs : 0;
    if (nextMs > now) return { nextAt: iso(nextMs) };
    const total = await store.fanCount(artistId);
    if (!total) return { error: "Nobody is on DanzStak News yet." };
    const signoff = await signoffOf(artistId);
    const job = { artistId, id: newId(now), act, ...written, ...added, ...(signoff ? { signoff } : {}), issue: (latest?.issue || 0) + 1, mix: "yes", status: "sending", total, sent: 0, bounced: 0, complained: 0, cursor: "", day: dayOf(now), sentToday: 0, createdAt: iso(now) };
    if (!await store.createJob(job, now + GAP_HOURS * 3600000)) return { nextAt: iso(now + gapMs) };
    await beforeSend(job);
    await Promise.resolve().then(() => store.mixAdd(mixEntry(job, imageLink))).catch(error => { log("Newsletter not put in Mix", error?.name || "Error"); });
    return { job: await run(artistId, job.id, now) };
  }
  // The last one, for Admin. A stop whose batch never came back to write it (the server went away) is written here.
  async function latestOf(artistId) {
    const job = await store.latest(artistId);
    if (job?.stopAsked !== "owner" || job.status !== "sending") return publicNews(job);
    if (job.leaseUntil > clock() / 1000) return { ...publicNews(job), status: "stopping" };
    await store.progress(artistId, job.id, { status: "stopped", stoppedFor: "owner", finishedAt: iso(clock()) });
    return publicNews({ ...job, status: "stopped", stoppedFor: "owner" });
  }
  // Stop a newsletter still going out (or waiting for tomorrow): nobody else gets it. → the newsletter, or null.
  async function stop(artistId, id) {
    const job = await store.askStop(artistId, id);
    if (!job) return null;
    if (job.status === "waiting") await store.unwait(artistId, id);
    // While a batch is going out, that batch writes the stop itself with the right count; otherwise write it here.
    if (!(job.leaseUntil > clock() / 1000)) await store.progress(artistId, id, { status: "stopped", stoppedFor: "owner", finishedAt: iso(clock()) });
    return publicNews(job);
  }

  // Mail events (SES through SNS) tagged as a newsletter: count bounces and complaints, take those addresses off the
  // list, then let the send carry on (or stop, if the brake is on).
  async function events(records) {
    let handled = 0;
    const touched = new Map();
    for (const record of records) {
      let note;
      try { note = JSON.parse(record?.Sns?.Message || ""); } catch { continue; }
      const tags = note?.mail?.tags || {}, artistId = String(tags.DanzStakNewsArtist?.[0] || ""), id = String(tags.DanzStakNewsId?.[0] || ""), fanKey = String(tags.DanzStakNewsFan?.[0] || "");
      const type = String(note?.eventType || note?.notificationType || "").toLowerCase();
      if (!/^[a-f0-9-]{36}$/.test(artistId) || !/^[a-z0-9-]{8,40}$/.test(id)) continue;
      handled += 1;
      if (type === "bounce" && String(note?.bounce?.bounceType || "").toLowerCase() === "permanent") {
        await store.addEvent(artistId, id, "bounced");
        if (/^[a-f0-9]{64}$/.test(fanKey)) await store.fanOff(artistId, fanKey, "bounced");
      } else if (type === "complaint") {
        await store.addEvent(artistId, id, "complained");
        if (/^[a-f0-9]{64}$/.test(fanKey)) await store.fanOff(artistId, fanKey, "complained");
      }
      touched.set(`${artistId}/${id}`, { artistId, id });
    }
    for (const { artistId, id } of touched.values()) {
      const job = await store.getJob(artistId, id);
      if (job?.status !== "sending") continue;
      if (braked(job)) { await store.progress(artistId, id, { status: "stopped", stoppedFor: braked(job), finishedAt: iso(clock()) }); continue; }
      if (!(job.leaseUntil > clock() / 1000)) await run(artistId, id);
    }
    if (handled) await resumeWaiting().catch(error => log("Waiting newsletters not resumed", error?.name || "Error"));
    return handled;
  }

  // POST /fans/newsletter/templates: { action: "save", name, subject, text, preheader, images, tracks, video, button, look }
  // saves the writer's own template (same name replaces it); { action: "delete", id } removes one. → { templates }
  async function templatesRoute(event, session, body) {
    const list = await store.templates(session.userId);
    if (body.action === "delete") {
      const next = list.filter(item => item.id !== String(body.id || ""));
      if (next.length === list.length) return reply(event, 404, { error: "That template isn't here." });
      await store.saveTemplates(session.userId, next);
      return reply(event, 200, { templates: next });
    }
    if (body.action !== "save") return reply(event, 400, { error: "Bad request." });
    const name = clean(body.name).replace(/\s+/g, " ").trim().slice(0, TEMPLATE_NAME_MAX);
    if (!name) return reply(event, 400, { error: "Give your template a name." });
    const subject = cleanSubject(body.subject), text = cleanText(body.text);
    if (!subject && !text) return reply(event, 400, { error: "Write something before you save it as a template." });
    if (text.length > TEXT_MAX) return reply(event, 400, { error: `Keep it under ${TEXT_MAX} characters.` });
    const added = await extras(body, session.userId);
    if (added.error) return reply(event, 400, { error: added.error });
    const same = list.find(item => item.name.toLowerCase() === name.toLowerCase());
    if (!same && list.length >= TEMPLATES_MAX) return reply(event, 409, { error: `You can keep ${TEMPLATES_MAX} templates. Delete one first.` });
    const item = { id: same?.id || newId(clock()), name, subject, text, ...added, savedAt: iso(clock()) };
    const next = same ? list.map(old => old.id === same.id ? item : old) : [...list, item];
    await store.saveTemplates(session.userId, next);
    return reply(event, 200, { templates: next, saved: item.id });
  }

  // GET /fans/o/<artist>/<id>: the open counter, a 1-pixel GIF. Always the same picture, whatever the address.
  const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
  async function opened(path) {
    const match = path.match(/^\/fans\/o\/([a-f0-9-]{36})\/([a-z0-9-]{8,40})$/);
    if (match) await counted(match[1], match[2], "opens");
    return { statusCode: 200, headers: { "content-type": "image/gif", "cache-control": "no-store, max-age=0" }, isBase64Encoded: true, body: PIXEL.toString("base64") };
  }
  // GET /fans/go/<artist>/<id>/<kind>/<n>: count the tap, then on to the link the newsletter carries there.
  async function tapped(event, path) {
    const match = path.match(/^\/fans\/go\/([a-f0-9-]{36})\/([a-z0-9-]{8,40})\/([a-z]{3,8})\/(\d{1,2})$/);
    const job = match ? await store.getJob(match[1], match[2]).catch(() => null) : null;
    const kind = match?.[3] || "", index = Number(match?.[4]);
    const url = job && job.status !== "draft" ? tapTarget(job, kind, index, kind === "epk" ? await epkUrlOf(job.artistId).catch(() => "") : "") : "";
    if (!/^https:\/\//.test(url)) return { statusCode: 404, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify({ error: "That link isn't here." }) };
    await counted(job.artistId, job.id, tapField(kind, index));
    return { statusCode: 302, headers: { location: url, "cache-control": "no-store", "referrer-policy": "no-referrer" }, body: "" };
  }
  // A count never stops the reader: a failed write is only logged.
  async function counted(artistId, id, field) {
    if (!field || !(COUNT_FIELDS.has(field) || field.startsWith("tap_"))) return;
    await Promise.resolve().then(() => store.count(artistId, id, field)).catch(error => { if (error?.name !== "ConditionalCheckFailedException") log("Newsletter count not kept", error?.name || "Error"); });
  }
  // GET /fans/newsletter/history[?for=]: the newsletters sent to this list, newest first, with their counts.
  async function history(event, artistId) {
    const epkUrl = await epkUrlOf(artistId).catch(() => "");
    const jobs = (await store.history(artistId, 20)).filter(job => job && job.status !== "draft");
    return reply(event, 200, { newsletters: jobs.map(job => ({ ...publicNews(job), ...newsStats(job, epkUrl) })) });
  }
  // From the unsubscribe page (fan-list.mjs): count it against the newsletter whose link was used.
  async function unsubscribed(artistId, id) { if (/^[a-f0-9-]{36}$/.test(artistId) && /^[a-z0-9-]{8,40}$/.test(id)) await counted(artistId, id, "unsubs"); }

  // POST /fans/newsletter { action: "mix-off" | "mix-on", id }: take a sent newsletter off Mix, or put it back.
  async function mixRoute(event, artistId, body) {
    const id = String(body.id || "");
    const job = /^[a-z0-9-]{8,40}$/.test(id) ? await store.getJob(artistId, id) : null;
    if (!job || job.status === "draft") return reply(event, 404, { error: "That newsletter isn't here." });
    // Its own write (never progress(), which ends a running send's lease).
    if (body.action === "mix-off") { await store.mixRemove(artistId, id); await store.setMix(artistId, id, "no"); }
    else { await store.mixAdd(mixEntry(job, imageLink)); await store.setMix(artistId, id, "yes"); }
    return reply(event, 200, { last: publicNews({ ...job, mix: body.action === "mix-off" ? "no" : "yes" }) });
  }

  // GET /fans/view/<artistId>/<newsId>?lang=: a newsletter its writer put in Mix, as a web page (no fan's link or address).
  // Public, like a shared post: anyone may read what the artist chose to show everyone.
  async function view(event, path) {
    const match = path.match(/^\/fans\/view\/([a-f0-9-]{36})\/([a-z0-9-]{8,40})$/);
    const job = match ? await store.getJob(match[1], match[2]).catch(() => null) : null;
    const headers = { ...corsHeaders(event), "content-type": "application/json", "cache-control": "public, max-age=60" };
    if (!job || job.mix !== "yes" || job.status === "draft") return { statusCode: 404, headers: { ...headers, "cache-control": "no-store" }, body: JSON.stringify({ error: "This newsletter isn't public." }) };
    const language = String(event.queryStringParameters?.lang || "en").slice(0, 2);
    const look = { ...mailExtras(job, index => imageLink(job.artistId, job.id, index)), epkUrl: await epkUrlOf(job.artistId).catch(() => "") };
    const html = newsletterHtml({ act: job.act, subject: job.subject, text: job.text, language, web: true, ...look });
    return { statusCode: 200, headers, body: JSON.stringify({ news: { artistId: job.artistId, id: job.id, act: job.act, subject: job.subject, issue: job.issue || 0, createdAt: job.createdAt, html } }) };
  }

  // GET /fans/img/<artistId>/<newsId>/<index>: a picture in a sent newsletter, for the fans' mail apps. Public (mail
  // apps aren't signed in), but only a picture that newsletter carries; it answers with a fresh address to the picture.
  async function picture(event, path) {
    const match = path.match(/^\/fans\/img\/([a-f0-9-]{36})\/([a-z0-9-]{8,40})\/([0-3])$/);
    const notFound = { statusCode: 404, headers: { "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify({ error: "That picture isn't here." }) };
    if (!match) return notFound;
    const job = await store.getJob(match[1], match[2]).catch(() => null);
    const image = job && job.status !== "draft" ? (job.images || [])[Number(match[3])] : null;
    const url = image ? signImage(image.key) : "";
    if (!url) return notFound;
    return { statusCode: 302, headers: { location: url, "cache-control": "public, max-age=3600" }, body: "" };
  }

  async function handle(event, method, path) {
    if (path.startsWith("/fans/o/")) return method === "GET" ? await opened(path) : { statusCode: 405, headers: { "cache-control": "no-store" }, body: "" };
    if (path.startsWith("/fans/go/")) return method === "GET" ? await tapped(event, path).catch(() => ({ statusCode: 404, headers: { "cache-control": "no-store" }, body: "" })) : { statusCode: 405, headers: { "cache-control": "no-store" }, body: "" };
    if (path.startsWith("/fans/view/")) return method === "GET" ? await view(event, path).catch(() => ({ statusCode: 503, headers: { ...corsHeaders(event), "content-type": "application/json", "cache-control": "no-store" }, body: JSON.stringify({ error: "That didn't work just now. Try again in a minute." }) })) : { statusCode: 405, headers: { "cache-control": "no-store" }, body: "" };
    if (path.startsWith("/fans/img/")) return method === "GET" ? await picture(event, path).catch(() => ({ statusCode: 404, headers: { "cache-control": "no-store" }, body: "" })) : { statusCode: 405, headers: { "cache-control": "no-store" }, body: "" };
    if (path !== "/fans/newsletter" && path !== "/fans/newsletter/test" && path !== "/fans/newsletter/ai" && path !== "/fans/newsletter/templates" && path !== "/fans/newsletter/history") return null;
    try {
      const origin = event.headers?.origin || event.headers?.Origin || "";
      if (method !== "GET" && !allowedOrigins.has(origin)) return reply(event, 403, { error: "Forbidden." });
      const session = await authenticate(event);
      if (!session?.userId) return reply(event, 401, { error: "Sign in first." });
      await resumeWaiting().catch(error => log("Waiting newsletters not resumed", error?.name || "Error"));
      if (method !== "GET" && method !== "POST") return reply(event, 405, { error: "Method not allowed." });
      if ((path === "/fans/newsletter/test" || path === "/fans/newsletter/ai" || path === "/fans/newsletter/templates") && method !== "POST") return reply(event, 405, { error: "Method not allowed." });
      const body = method === "POST" ? readBody(event) : {};
      if (!body) return reply(event, 400, { error: "Bad request." });
      // A template is the writer's own, whichever list they write to.
      if (path === "/fans/newsletter/templates") return await templatesRoute(event, session, body);
      // Whose list: your own, or an artist's who added you (`for`). Checked on every call, so a removed account stops at once.
      const asked = String((method === "GET" ? event.queryStringParameters?.for : body.for) || "");
      let artistId = session.userId;
      if (asked && asked !== session.userId) {
        if (!/^[a-f0-9-]{36}$/.test(asked) || !await canSendFor(session.userId, asked)) return reply(event, 403, { error: "That artist hasn't added you to send their newsletters." });
        if (method === "POST" && await paused(asked)) return reply(event, 409, { error: "That artist's account is paused, so their newsletters are off for now." });
        artistId = asked;
      }
      if (path === "/fans/newsletter/test") return await test(event, session, artistId, body);
      if (path === "/fans/newsletter/ai") {
        if (!ai) return reply(event, 503, { error: "Sigmund can't write newsletters just now.", comingSoon: true });
        const made = await ai.draft(session.userId, artistId, body);
        return reply(event, made.status, made.body);
      }
      if (path === "/fans/newsletter/history") return method === "GET" ? await history(event, artistId) : reply(event, 405, { error: "Method not allowed." });
      if (method === "GET") return await status(event, session, artistId);
      if (body.action === "mix-off" || body.action === "mix-on") return await mixRoute(event, artistId, body);
      if (body.action === "signoff") return await signoffRoute(event, session, artistId, body);
      return await send(event, session, artistId, body);
    } catch (error) {
      log("Newsletter unavailable", error?.name || "Error");
      return reply(event, 503, { error: "That didn't work just now. Try again in a minute." });
    }
  }

  return { handle, events, run, unsubscribed, official, stop, latestOf };
}

// Is this SNS record a newsletter's mail event? (So the booking mail handler never sees it.)
export function isNewsletterRecord(record) {
  try { return Boolean(JSON.parse(record?.Sns?.Message || "")?.mail?.tags?.DanzStakNewsId?.[0]); } catch { return false; }
}
