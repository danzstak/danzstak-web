"use strict";
// NEWS part 1 (owner 8 Dec 2026): "Get emails from <act>" on an artist's profile; a member joins in one tap and leaves
// from the same place. Owner 9 Dec: "The newsletter is for the artist only and not the recipient of the EPK", so no EPK
// page (public, pitch or private link) carries the list: the artist's count and writer live on newsletters.html.
// Nothing is drawn until the server has answered, so it is never a dead button; a page with no list shows nothing.
(() => {
  const API = "https://api.danzstak.com";
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const language = () => String(document.documentElement.lang || navigator.language || "en").slice(0, 2).toLowerCase();

  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status, fans: data.fans });
    return data;
  }
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  const sorry = error => window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || error?.message || t("That didn't go through. Try again in a moment.");

  // ---- NEWS part 2: the artist writes to the fans on their list (own EPK only). Free; one a day.
  const SUBJECT_MAX = 120, TEXT_MAX = 8000;
  const when = iso => { try { return new Date(iso).toLocaleString(document.documentElement.lang || undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }); } catch { return iso; } };
  function lastLine(last) {
    if (!last) return "";
    const values = { sent: last.sent, total: last.total };
    let line = "";
    if (last.status === "sent") line = t("Last newsletter sent to {sent} of {total} fans.", values);
    else if (last.status === "sending") line = t("Sending: {sent} of {total} so far.", values);
    else if (last.status === "waiting") line = t("{sent} of {total} sent. The rest go out tomorrow.", values);
    else if (last.status === "stopped") line = t(last.stoppedFor === "complaints" ? "Stopped after {sent}: someone marked it as spam." : "Stopped after {sent}: too many addresses bounced.", values);
    // The artist sees who sent it when a label, manager or agency did.
    return line && last.byName ? `${line} ${t("Sent by {name}.", { name: last.byName })}` : line;
  }
  // ---- NEWS part 4: Sigmund writes it ($6.30 a newsletter, free with an AI EPK; as many versions as the writer wants, 3 every 24 hours).
  // He fills the subject and the message; the writer reads every word, can change it, and still taps Send.
  const money = cents => new Intl.NumberFormat(document.documentElement.lang || undefined, { style: "currency", currency: "USD" }).format(cents / 100);
  const NOTE_KEY = forId => `danzstak-news-note${forId ? "-" + forId : ""}`;
  const keep = (forId, value) => { try { if (value) sessionStorage.setItem(NOTE_KEY(forId), value); else sessionStorage.removeItem(NOTE_KEY(forId)); } catch { /* fine without it */ } };
  const kept = forId => { try { return sessionStorage.getItem(NOTE_KEY(forId)) || ""; } catch { return ""; } };
  function sigmundBox(ai, forId, fill, boxes) {
    const box = el("div", "ds-fan-news-ai");
    const open = el("button", "ds-fan-join-quiet ds-fan-news-ai-open", t("Let Sigmund write it")); open.type = "button";
    const face = el("img", "ds-fan-news-ai-face"); Object.assign(face, { src: "/assets/sigmund-face.jpg", alt: "", width: 28, height: 28, decoding: "async" });
    open.prepend(face);
    box.append(open);
    open.addEventListener("click", () => {
      const tag = forId ? `-${forId.slice(0, 8)}` : "";
      const noteLabel = el("label", "ds-fan-join-label", t("What's new?")), note = el("textarea", "ds-fan-join-input ds-fan-news-ai-note");
      Object.assign(note, { id: `dsFanNewsNote${tag}`, rows: 3, maxLength: 1500, value: kept(forId) }); noteLabel.htmlFor = note.id;
      const hint = el("p", "ds-fan-join-note", t("Sigmund also reads your EPK: releases, upcoming shows and links."));
      const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
      const left = el("p", "ds-fan-join-note");
      const go = el("button", "ds-fan-join-go"); go.type = "button";
      const panel = el("div", "ds-fan-news-ai-panel"), builds = window.danzstakSigmundBuilds, his = builds?.can(ai) ? builds.sheet("ds-fan-news-ai-sheet") : null;
      let earlier = null, checked = false, checks = 0;
      const usesLine = () => { left.textContent = ai.usesLeft > 0 ? t(ai.usesLeft === 1 ? "1 of 3 versions left for now. Each opens again 24 hours after it was used." : "{count} of 3 versions left for now. Each opens again 24 hours after it was used.", { count: ai.usesLeft }) : (ai.nextAt ? t("The next version opens {when}.", { when: when(ai.nextAt) }) : ""); };
      const draw = () => {
        panel.replaceChildren(noteLabel, note, hint);
        if (ai.open || ai.free || ai.paid > 0) {
          go.textContent = t(ai.open && ai.drafts > 0 ? "Make another version" : "Write it");
          go.disabled = ai.usesLeft <= 0;
          usesLine();
          if (!ai.open) panel.append(el("p", "ds-fan-join-note", t(ai.free ? "Free with your AI EPK." : "You have a paid newsletter ready.")));
          panel.append(go, left, status);
        } else if (/[?&]ai-news=paid\b/.test(location.search) && !checked) {
          // Back from Stripe before the payment reached DanzStak: never offer to pay twice.
          go.textContent = t("Check again"); go.disabled = false;
          panel.append(el("p", "ds-fan-join-note", t("Your payment is still being confirmed. Try again in a moment.")), go, status);
        } else {
          const price = el("p", "ds-fan-join-note ds-fan-news-ai-price", t("{price} a newsletter ({base} + {fee} fee). Make as many versions of it as you want, 3 every 24 hours.", { price: money(ai.totalCents), base: money(ai.priceCents), fee: money(ai.feeCents) }));
          const freeLine = el("p", "ds-fan-join-note", t("Free for anyone with an AI EPK."));
          const rule = el("p", "ds-fan-join-note", t("No refund once Sigmund has written it. If you don't use it, the refund is the price minus Stripe's fee."));
          const disclaimer = el("p", "ds-fan-join-note", t(ai.disclaimer));
          go.textContent = t("Pay {price}", { price: money(ai.totalCents) }); go.disabled = false;
          panel.append(price, freeLine, rule, disclaimer, go, status);
        }
      };
      note.addEventListener("input", () => { keep(forId, note.value); status.textContent = ""; });
      go.addEventListener("click", async () => {
        status.textContent = ""; delete status.dataset.tone;
        if (!(ai.open || ai.free || ai.paid > 0) && /[?&]ai-news=paid\b/.test(location.search) && !checked) {
          go.disabled = true;
          try { const fresh = await api(`/fans/newsletter${forId ? `?for=${encodeURIComponent(forId)}` : ""}`); if (fresh.ai) ai = fresh.ai; } catch { /* try again */ }
          if (ai.open || ai.free || ai.paid > 0) checked = true; else { checks += 1; if (checks >= 3) checked = true; }
          draw(); return;
        }
        if (!(ai.open || ai.free || ai.paid > 0)) {
          go.disabled = true; status.textContent = t("Opening secure checkout…"); keep(forId, note.value);
          try {
            const res = await api("/tour-manager/ai-epk/checkout", { method: "POST", body: JSON.stringify({ kind: "news" }) });
            if (/^https:\/\/checkout\.stripe\.com\//.test(res.checkoutUrl || "")) { location.assign(res.checkoutUrl); return; }
            throw new Error("Checkout couldn't start. Try again.");
          } catch (error) { status.textContent = t(error.message || "Checkout couldn't start. Try again."); go.disabled = false; }
          return;
        }
        go.disabled = true; status.textContent = t("Sigmund is writing…");
        try {
          const made = await api("/fans/newsletter/ai", { method: "POST", body: JSON.stringify({ note: note.value.trim(), language: language(), ...(forId ? { for: forId } : {}), ...(earlier ? { earlier } : {}) }) });
          earlier = made.draft;
          ai = { ...ai, open: true, paid: ai.open || ai.free ? ai.paid : Math.max(0, ai.paid - 1), drafts: ai.drafts + 1, usesLeft: made.usesLeft, nextAt: made.nextAt };
          // He writes it into the boxes himself; words already there stay, with his version beside them.
          if (his?.open) {
            document.querySelectorAll('[data-sigmund-zone="news"]').forEach(zone => zone.removeAttribute("data-sigmund-zone"));
            document.querySelectorAll('[name="newsSubject"], [name="newsText"]').forEach(node => node.removeAttribute("name"));
            boxes.zone.dataset.sigmundZone = "news"; boxes.subject.name = "newsSubject"; boxes.text.name = "newsText";
            his.close();
            const done = await builds.work(made.plan);
            if (!done) fill(made.draft);
            draw(); if (document.querySelector(".sigmund-work")) his.showModal();
          } else { fill(made.draft); draw(); }
          status.textContent = t("Sigmund wrote this. Read every word and change anything before you send."); status.dataset.tone = "ok";
        } catch (error) {
          if (error.status === 402) { ai = { ...ai, open: false, paid: 0 }; draw(); }
          else { if (error.status === 429) { ai.usesLeft = 0; } draw(); }
          status.textContent = t(error.message) || sorry(error);
        }
      });
      draw();
      if (his) { his.append(panel); his.showModal(); builds.say("What's new? Tell me and I'll write your newsletter."); }
      else open.replaceWith(panel);
      note.focus({ preventScroll: Boolean(his) });
    });
    window.danzstakSigmundBuilds?.offer("newsletter", () => open.click());
    return box;
  }

  // Owner 9 Dec: "a couple templates and users can make their own or have ai assisted news letters", then "make a good
  // newsletter templates that users can just plug the info & assets into and send it". A template is a short form of
  // plain fields (title, date, link, venue…) and picture slots; "Use these" writes the whole newsletter from them in the
  // member's language: subject, preview line, message, pictures, button and video. The writer can change any of it.
  // Blank starts from nothing; Sigmund (NEWS part 4) writes one from a note.
  const nice = value => String(value || "").trim();
  const day = value => { const at = /^\d{4}-\d{2}-\d{2}$/.test(value || "") ? new Date(`${value}T12:00:00`) : null; return at && !Number.isNaN(at.getTime()) ? new Intl.DateTimeFormat(document.documentElement.lang || undefined, { weekday: "short", day: "numeric", month: "short" }).format(at) : nice(value); };
  const paragraphs = (...parts) => parts.map(nice).filter(Boolean).join("\n\n");
  const TEMPLATES = [
    { id: "release", look: "poster", name: "New release", fields: [
      { key: "title", label: "Release title", required: true },
      { key: "date", label: "Out on", type: "date", required: true },
      { key: "link", label: "Where to listen (link)", type: "url", required: true },
      { key: "cover", label: "Cover art", type: "picture", max: 1 },
      { key: "about", label: "A few words about it (optional)", type: "textarea" },
      { key: "video", label: "Video link (optional)", type: "url" }],
      build: v => ({ subject: t("New release: {title}", v), preheader: t("Out {date}. Listen now.", { date: day(v.date) }),
        text: paragraphs(t("{title} is out {date}.", { title: v.title, date: day(v.date) }), v.about, t("Thank you for listening.")),
        images: v.cover.map(image => ({ ...image, caption: v.title })), button: { label: t("Listen now"), url: v.link }, video: v.video }) },
    { id: "show", look: "poster", name: "Show coming up", fields: [
      { key: "venue", label: "Venue", required: true },
      { key: "city", label: "City", required: true },
      { key: "date", label: "Date", type: "date", required: true },
      { key: "time", label: "Doors (optional)", type: "time" },
      { key: "with", label: "Playing with (optional)" },
      { key: "link", label: "Tickets link (optional)", type: "url" },
      { key: "flyer", label: "Flyer", type: "picture", max: 1 },
      { key: "about", label: "A few words (optional)", type: "textarea" }],
      build: v => ({ subject: t("{city}, {date}: we're playing {venue}", { city: v.city, venue: v.venue, date: day(v.date) }), preheader: t(v.link ? "Tickets are on sale now." : "Hope to see you there."),
        text: paragraphs(t("We're playing {venue} in {city} on {date}.", { venue: v.venue, city: v.city, date: day(v.date) }) + (v.time ? " " + t("Doors at {time}.", v) : "") + (v.with ? " " + t("With {with}.", v) : ""), v.about, t("Hope to see you there.")),
        images: v.flyer.map(image => ({ ...image, caption: `${v.venue} · ${day(v.date)}` })), button: v.link ? { label: t("Get tickets"), url: v.link } : null }) },
    { id: "tour", look: "zine", name: "Tour dates", fields: [
      { key: "dates", label: "Dates", type: "rows", required: true },
      { key: "link", label: "Tickets link (optional)", type: "url" },
      { key: "poster", label: "Tour poster", type: "picture", max: 1 },
      { key: "about", label: "A few words (optional)", type: "textarea" }],
      build: v => {
        const rows = v.dates, first = rows[0], last = rows[rows.length - 1];
        return { subject: rows.length > 1 ? t("Tour dates: {first} to {last}", { first: first.city, last: last.city }) : t("{city}, {date}: we're playing {venue}", { city: first.city, venue: first.venue, date: day(first.date) }),
          preheader: t(rows.length === 1 ? "1 date. Find yours." : "{count} dates. Find yours.", { count: rows.length }),
          text: paragraphs(t("We're on the road. Here's where to find us:"), rows.map(row => `- ${[day(row.date), row.city, row.venue].filter(Boolean).join(" · ")}`).join("\n"), v.about, t("See you out there.")),
          images: v.poster.map(image => ({ ...image, caption: "" })), button: v.link ? { label: t("Get tickets"), url: v.link } : null };
      } },
    { id: "merch", look: "studio", name: "Merch drop", fields: [
      { key: "item", label: "What's new in the shop", required: true },
      { key: "price", label: "Price (optional)" },
      { key: "link", label: "Shop link", type: "url", required: true },
      { key: "photos", label: "Photos (up to 4)", type: "picture", max: 4 },
      { key: "about", label: "A few words (optional)", type: "textarea" }],
      build: v => ({ subject: t("New in the shop: {item}", v), preheader: v.price ? t("{item}, {price}. While they last.", v) : t("While they last."),
        text: paragraphs(t("{item} just landed in the shop.", v) + (v.price ? " " + t("Price: {price}.", v) : ""), v.about, t("Every order keeps us making music.")),
        images: v.photos.map(image => ({ ...image, caption: v.item })), button: { label: t("Shop now"), url: v.link } }) },
    { id: "video", look: "neon", name: "New video", fields: [
      { key: "title", label: "Video title", required: true },
      { key: "video", label: "Video link", type: "url", required: true },
      { key: "about", label: "A few words (optional)", type: "textarea" }],
      build: v => ({ subject: t("New video: {title}", v), preheader: t("Watch it now."),
        text: paragraphs(t("Our new video for {title} is out now.", v), v.about, t("Thank you for watching.")), video: v.video, button: { label: t("Watch the video"), url: v.video } }) },
    { id: "thanks", look: "festival", name: "Thank you", fields: [
      { key: "next", label: "What's next (optional)", type: "textarea" },
      { key: "photo", label: "A photo (optional)", type: "picture", max: 1 }],
      build: v => ({ subject: t("Thank you"), preheader: t("From all of us."),
        text: paragraphs(t("Thank you for being on this list and for coming out to the shows."), v.next, t("See you soon.")), images: v.photo.map(image => ({ ...image, caption: "" })) }) }
  ];
  // Owner 9 Dec: email designs to pick from. Colours for the swatches only; the email itself is drawn on the server
  // (newsletter-design.mjs LOOKS, the same names and colours).
  const LOOKS = [
    { id: "backstage", name: "Backstage", head: "#0B0B0C", headInk: "#EDEDEA", card: "#FFFFFF", accent: "#FF5A1F", button: "#15803D" },
    { id: "poster", name: "Poster", head: "#FF5A1F", headInk: "#0B0B0C", card: "#151517", accent: "#0B0B0C", button: "#FF5A1F" },
    { id: "zine", name: "Zine", head: "#FBF7EE", headInk: "#121110", card: "#FBF7EE", accent: "#E5452E", button: "#121110" },
    { id: "studio", name: "Studio", head: "#FFFFFF", headInk: "#0F766E", card: "#FFFFFF", accent: "#E6E8EC", button: "#0F766E" },
    { id: "neon", name: "Neon", head: "#120A24", headInk: "#FF4FD8", card: "#120A24", accent: "#00E5FF", button: "#00E5FF" },
    { id: "festival", name: "Festival", head: "#0F2E26", headInk: "#FFC93C", card: "#FFF4E0", accent: "#FF6FA8", button: "#0F2E26" }
  ];
  // Newsletters written from the old [bracket] templates: nothing is sent or tested while a bracket is left.
  const SLOTS = { title: "[title]", date: "[date]", link: "[link]", city: "[city]", venue: "[venue]", item: "[item]", news: "[what's next]" };
  const slot = key => t(SLOTS[key]);
  const leftSlot = value => Object.keys(SLOTS).map(slot).find(mark => value.includes(mark)) || "";
  const DRAFT_KEY = forId => `danzstak-news-draft${forId ? "-" + forId : ""}`;
  const readDraft = forId => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY(forId)) || "null"); } catch { return null; } };
  const saveDraft = (forId, value) => { try { if (value && (value.subject || value.text)) localStorage.setItem(DRAFT_KEY(forId), JSON.stringify(value)); else localStorage.removeItem(DRAFT_KEY(forId)); } catch { /* fine without it */ } };

  // forId: the artist whose list it is, when a label, manager or agency writes for them (NEWS part 3).
  // The act's sign-off (owner 9 Dec: "make sure every newsletter from eroticon says Peace & Happiness - Love &
  // Friendliness", "like every 12' i sell"): one line set once, printed under the words of every newsletter on the list.
  function signoffRow(news, forId) {
    const box = el("div", "ds-fan-news-signoff");
    if (forId || news.ownList === false) {
      if (news.signoff) box.append(el("p", "ds-fan-news-last", t("Every newsletter ends with: {line}", { line: news.signoff })));
      return box;
    }
    const label = el("label", "ds-fan-join-label", t("Sign-off on every newsletter")), input = el("input", "ds-fan-join-input");
    Object.assign(input, { type: "text", id: "dsFanNewsSignoff", maxLength: 120, autocomplete: "off", value: news.signoff || "", placeholder: t("Your motto, on one line") });
    label.htmlFor = input.id;
    const note = el("p", "ds-fan-join-note", t("One line printed at the end of every newsletter you send, whoever writes it."));
    const save = el("button", "ds-fan-join-quiet", t("Save sign-off")); save.type = "button";
    const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status");
    input.addEventListener("input", () => { status.textContent = ""; delete status.dataset.tone; });
    save.addEventListener("click", async () => {
      save.disabled = true;
      try {
        const done = await api("/fans/newsletter", { method: "POST", body: JSON.stringify({ action: "signoff", signoff: input.value.trim() }) });
        news.signoff = done.signoff || ""; input.value = news.signoff;
        status.textContent = t(news.signoff ? "Sign-off saved. Every newsletter ends with it." : "Sign-off taken off."); status.dataset.tone = "ok";
      } catch (error) { delete status.dataset.tone; status.textContent = sorry(error); }
      finally { save.disabled = false; }
    });
    box.append(label, input, note, save, status);
    return box;
  }

  function writer(news, forId = "") {
    const target = forId ? { for: forId } : {};
    const part = el("div", "ds-fan-news");
    const info = el("p", "ds-fan-news-last", lastLine(news.last));
    const next = news.nextAt ? el("p", "ds-fan-news-last", t("Your next newsletter can go out {when}.", { when: when(news.nextAt) })) : null;
    if (info.textContent) part.append(info);
    // NEWS-MIX: the last newsletter's place in Mix, with one tap to take it off (or put it back).
    if (news.last && news.last.id && news.last.status !== "draft") {
      const mixRow = el("p", "ds-fan-news-last ds-fan-news-mixline");
      const mixWords = el("span", "", t(news.last.mix ? "It's in Mix, where everyone on DanzStak can read it." : "It isn't in Mix."));
      const mixButton = el("button", "ds-fan-join-quiet ds-fan-news-mixtoggle", t(news.last.mix ? "Take it off Mix" : "Put it in Mix")); mixButton.type = "button";
      mixButton.addEventListener("click", async () => {
        mixButton.disabled = true;
        try { const done = await api("/fans/newsletter", { method: "POST", body: JSON.stringify({ action: news.last.mix ? "mix-off" : "mix-on", id: news.last.id, ...target }) }); part.replaceWith(writer({ ...news, last: done.last }, forId)); }
        catch (error) { mixWords.textContent = sorry(error); mixButton.disabled = false; }
      });
      mixRow.append(mixWords, mixButton); part.append(mixRow);
    }
    if (next) part.append(next);
    part.append(signoffRow(news, forId));
    if (news.nextAt) return part;
    // No fans yet: the writer still opens so the newsletter is ready (and can be tested) when they join.
    if (!news.fans) part.append(el("p", "ds-fan-news-last", t("No fans on your list yet. Write your first newsletter now and send yourself a test; you can send it when fans join.")));
    const open = el("button", "ds-fan-join-go", !news.fans ? t("Write a newsletter") : forId && news.act ? t("Write to {act}'s fans", { act: news.act }) : t("Write to your fans")); open.type = "button";
    if (!forId && window.danzstakSigmundBuilds?.driving() && /newsletters/.test(location.pathname)) setTimeout(() => open.click(), 0); // "you drive"
    open.prepend(window.danzstakIcon?.("mail", { size: "sm" }) || "");
    part.append(open);
    open.addEventListener("click", () => {
      const form = el("form", "ds-fan-join-form ds-fan-news-form"); form.noValidate = true;
      const subjectLabel = el("label", "ds-fan-join-label", t("Subject")), subject = el("input", "ds-fan-join-input");
      const tag = forId ? `-${forId.slice(0, 8)}` : "";
      Object.assign(subject, { type: "text", id: `dsFanNewsSubject${tag}`, maxLength: SUBJECT_MAX, autocomplete: "off" }); subjectLabel.htmlFor = subject.id;
      const textLabel = el("label", "ds-fan-join-label", t("Message")), text = el("textarea", "ds-fan-join-input ds-fan-news-text");
      Object.assign(text, { id: `dsFanNewsText${tag}`, rows: 8, maxLength: TEXT_MAX }); textLabel.htmlFor = text.id;
      const counter = el("p", "ds-fan-join-note ds-fan-news-counter", `0 / ${TEXT_MAX}`);
      const note = el("p", "ds-fan-join-note", t("A blank line starts a new paragraph. Start a line with - for a list, put **words** between two stars for bold. Links work. Every email ends with the fan's own unsubscribe link."));
      // Owner 9 Dec: a preview line, pictures, a video and one button (newsletter-design.mjs draws the email).
      const preheaderLabel = el("label", "ds-fan-join-label", t("Preview line")), preheader = el("input", "ds-fan-join-input");
      Object.assign(preheader, { type: "text", id: `dsFanNewsPreheader${tag}`, maxLength: 150, autocomplete: "off", placeholder: t("Shown after the subject in the inbox") }); preheaderLabel.htmlFor = preheader.id;
      const pictures = el("div", "ds-fan-news-pictures"), picturesLabel = el("p", "ds-fan-join-label", t("Pictures (up to 4)"));
      const pictureInput = el("input"); Object.assign(pictureInput, { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
      const addPicture = el("button", "ds-fan-join-quiet ds-fan-news-add", t("Add a picture")); addPicture.type = "button";
      addPicture.prepend(window.danzstakIcon?.("image", { size: "sm" }) || "");
      const images = [];
      // Owner 9 Dec: "add links to tracks": up to 4, each a name and its link, shown in the email as play rows.
      const tracksLabel = el("p", "ds-fan-join-label", t("Tracks (up to 4)")), trackRows = el("div", "ds-fan-news-tracks"), tracks = [];
      const addTrack = el("button", "ds-fan-join-quiet ds-fan-news-add", t("Add a track")); addTrack.type = "button";
      addTrack.prepend(window.danzstakIcon?.("music", { size: "sm" }) || "");
      const drawTracks = () => {
        trackRows.replaceChildren(...tracks.map((track, index) => {
          const row = el("div", "ds-fan-news-track");
          const name = el("input", "ds-fan-join-input"); Object.assign(name, { type: "text", maxLength: 80, value: track.title || "", placeholder: t("Track name"), autocomplete: "off" });
          name.setAttribute("aria-label", t("Name of track {n}", { n: index + 1 }));
          const link = el("input", "ds-fan-join-input"); Object.assign(link, { type: "url", inputMode: "url", value: track.url || "", placeholder: "https://", autocomplete: "off" });
          link.setAttribute("aria-label", t("Link to track {n}", { n: index + 1 }));
          name.addEventListener("input", () => { track.title = name.value; status.textContent = ""; if (armed) disarm(); remember(); });
          link.addEventListener("input", () => { track.url = link.value; status.textContent = ""; if (armed) disarm(); remember(); });
          const remove = el("button", "ds-fan-news-picture-remove"); remove.type = "button"; remove.setAttribute("aria-label", t("Remove track {n}", { n: index + 1 }));
          remove.append(window.danzstakIcon?.("x", { size: "sm" }) || "✕");
          remove.addEventListener("click", () => { tracks.splice(index, 1); drawTracks(); remember(); });
          row.append(name, link, remove);
          return row;
        }));
        addTrack.hidden = tracks.length >= 4;
      };
      addTrack.addEventListener("click", () => { tracks.push({ title: "", url: "" }); drawTracks(); trackRows.lastElementChild?.querySelector("input")?.focus(); });
      const videoLabel = el("label", "ds-fan-join-label", t("Video link")), video = el("input", "ds-fan-join-input");
      Object.assign(video, { type: "url", id: `dsFanNewsVideo${tag}`, inputMode: "url", autocomplete: "off", placeholder: "https://youtu.be/…" }); videoLabel.htmlFor = video.id;
      const buttonLabel = el("label", "ds-fan-join-label", t("Button words")), buttonWords = el("input", "ds-fan-join-input");
      Object.assign(buttonWords, { type: "text", id: `dsFanNewsButton${tag}`, maxLength: 40, autocomplete: "off", placeholder: t("Listen now") }); buttonLabel.htmlFor = buttonWords.id;
      const buttonLinkLabel = el("label", "ds-fan-join-label", t("Button link")), buttonLink = el("input", "ds-fan-join-input");
      Object.assign(buttonLink, { type: "url", id: `dsFanNewsButtonLink${tag}`, inputMode: "url", autocomplete: "off", placeholder: "https://" }); buttonLinkLabel.htmlFor = buttonLink.id;
      // The design: one swatch per look, a small picture of the email (masthead, card, button).
      let look = "backstage";
      const looksTitle = el("p", "ds-fan-join-label", t("Design")); looksTitle.id = `dsFanNewsLooks${tag}`;
      const looks = el("div", "ds-fan-news-looks"); looks.setAttribute("role", "radiogroup"); looks.setAttribute("aria-labelledby", looksTitle.id);
      const pickLook = id => {
        look = LOOKS.some(item => item.id === id) ? id : "backstage";
        for (const swatch of looks.children) { const on = swatch.dataset.look === look; swatch.setAttribute("aria-checked", String(on)); swatch.tabIndex = on ? 0 : -1; }
      };
      for (const item of LOOKS) {
        const swatch = el("button", "ds-fan-news-look"); swatch.type = "button"; swatch.dataset.look = item.id; swatch.setAttribute("role", "radio");
        const mini = el("span", "ds-fan-news-look-mini"); mini.setAttribute("aria-hidden", "true");
        const head = el("span", "ds-fan-news-look-head"); head.style.background = item.head; head.style.color = item.headInk; head.textContent = "Aa";
        const body = el("span", "ds-fan-news-look-body"); body.style.background = item.card;
        const bar = el("span", "ds-fan-news-look-bar"); bar.style.background = item.accent;
        const pill = el("span", "ds-fan-news-look-pill"); pill.style.background = item.button;
        body.append(bar, pill); mini.append(head, body);
        swatch.append(mini, el("span", "ds-fan-news-look-name", t(item.name)));
        swatch.addEventListener("click", () => { pickLook(item.id); if (armed) disarm(); remember(); });
        swatch.addEventListener("keydown", event => {
          const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key]; if (!step) return;
          event.preventDefault(); const at = (LOOKS.findIndex(entry => entry.id === look) + step + LOOKS.length) % LOOKS.length;
          pickLook(LOOKS[at].id); looks.children[at].focus(); remember();
        });
        looks.append(swatch);
      }
      pickLook("backstage");
      const remember = () => saveDraft(forId, { look, subject: subject.value, text: text.value, preheader: preheader.value, video: video.value, buttonLabel: buttonWords.value, buttonLink: buttonLink.value, images: images.map(({ key, caption }) => ({ key, caption })), tracks: tracks.map(({ title, url }) => ({ title, url })) });
      const drawPictures = () => {
        pictures.replaceChildren(...images.map((image, index) => {
          const tile = el("div", "ds-fan-news-picture");
          const shot = image.preview ? Object.assign(el("img"), { src: image.preview, alt: "" }) : el("span", "ds-fan-news-picture-blank", String(index + 1));
          const caption = el("input", "ds-fan-join-input ds-fan-news-caption"); Object.assign(caption, { type: "text", maxLength: 140, value: image.caption || "", placeholder: t("Caption (optional)") });
          caption.setAttribute("aria-label", t("Caption for picture {n}", { n: index + 1 }));
          caption.addEventListener("input", () => { image.caption = caption.value; remember(); });
          const remove = el("button", "ds-fan-news-picture-remove"); remove.type = "button"; remove.setAttribute("aria-label", t("Remove picture {n}", { n: index + 1 }));
          remove.append(window.danzstakIcon?.("x", { size: "sm" }) || "✕");
          remove.addEventListener("click", () => { images.splice(index, 1); drawPictures(); remember(); });
          tile.append(shot, caption, remove);
          return tile;
        }));
        addPicture.hidden = images.length >= 4;
      };
      addPicture.addEventListener("click", () => pictureInput.click());
      // One upload for the writer and the template forms: → { key, preview }, or throws with the words to show.
      async function upload(file) {
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error(t("Pictures can be JPEG, PNG or WebP."));
        if (file.size > 10 * 1024 * 1024) throw new Error(t("That picture is over 10 MB. Pick a smaller one."));
        try {
          const ticket = await api("/stories", { method: "POST", body: JSON.stringify({ contentType: file.type, purpose: "epk" }) });
          if (!ticket.uploadUrl || !ticket.mediaKey) throw new Error("");
          const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
          if (!put.ok) throw new Error("");
          return { key: ticket.mediaKey, preview: URL.createObjectURL(file) };
        } catch { throw new Error(t("The picture didn't upload. Try again.")); }
      }
      pictureInput.addEventListener("change", async () => {
        const file = pictureInput.files?.[0]; pictureInput.value = "";
        if (!file) return;
        addPicture.disabled = true; status.textContent = t("Uploading the picture…"); delete status.dataset.tone;
        try { images.push({ ...await upload(file), caption: "" }); drawPictures(); remember(); status.textContent = ""; }
        catch (error) { status.textContent = error.message; }
        finally { addPicture.disabled = false; }
      });
      for (const field of [preheader, video, buttonWords, buttonLink]) field.addEventListener("input", () => { status.textContent = ""; if (armed) disarm(); remember(); });
      const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status");
      const testButton = el("button", "ds-fan-join-quiet", t("Send me a test")); testButton.type = "button";
      const send = el("button", "ds-fan-join-go", t(news.fans === 1 ? "Send to 1 fan" : "Send to {count} fans", { count: news.fans })); send.type = "submit";
      const row = el("div", "ds-fan-news-row"); if (news.fans) row.append(send); row.append(testButton);
      // NEWS-MIX (owner 9 Dec): the newsletter also shows in Mix unless the writer turns this off.
      const mixChoice = el("label", "ds-fan-news-mix"), mixBox = el("input"); mixBox.type = "checkbox"; mixBox.checked = true; mixBox.id = `dsFanNewsMix${tag}`;
      const mixText = el("span", "ds-fan-news-mix-words");
      mixText.append(el("strong", "", t("Also post it in Mix")), el("span", "", t("Everyone on DanzStak can read it there. Your fans' emails are never shown.")));
      mixChoice.append(mixBox, mixText);
      // Templates: one row of chips. Over words already written, the first tap only asks.
      const templates = el("div", "ds-fan-news-templates"); templates.setAttribute("role", "group");
      const templatesTitle = el("p", "ds-fan-join-label", t("Start from a template")); templatesTitle.id = `dsFanNewsTemplates${tag}`;
      templates.setAttribute("aria-labelledby", templatesTitle.id);
      let asking = null;
      const chipWords = (chip, item) => { chip.textContent = item ? (item.fields ? t(item.name) : item.name) : t("Blank"); };
      // Put a built newsletter into the writer (every part replaced; a part the template has none of is emptied).
      const apply = made => {
        subject.value = String(made.subject || "").slice(0, SUBJECT_MAX); text.value = String(made.text || "").slice(0, TEXT_MAX);
        preheader.value = String(made.preheader || "").slice(0, 150); video.value = made.video || "";
        buttonWords.value = made.button?.label || ""; buttonLink.value = made.button?.url || "";
        images.splice(0, images.length, ...(made.images || []).slice(0, 4).map(({ key, caption, preview }) => ({ key, caption: caption || "", preview })));
        tracks.splice(0, tracks.length, ...(made.tracks || []).slice(0, 4));
        if (made.look) pickLook(made.look);
        drawPictures(); drawTracks();
        counter.textContent = `${text.value.length} / ${TEXT_MAX}`; status.textContent = ""; delete status.dataset.tone; if (armed) disarm();
        remember();
      };
      // The template's form: plain fields and picture slots, then "Use these".
      const plug = item => {
        form.querySelector(".ds-fan-news-plug")?.remove();
        const panel = el("div", "ds-fan-news-plug"), values = {}, pics = {}, rows = [];
        const heading = el("p", "ds-fan-news-plug-title", t("Fill in: {name}", { name: t(item.name) }));
        const help = el("p", "ds-fan-join-note", t("Fill these in and DanzStak writes the newsletter. You can change any of it before you send."));
        const plugStatus = el("p", "ds-fan-join-status"); plugStatus.setAttribute("role", "status"); plugStatus.setAttribute("aria-live", "polite");
        panel.append(heading, help);
        for (const field of item.fields) {
          const id = `dsFanPlug-${item.id}-${field.key}${tag}`;
          if (field.type === "picture") {
            pics[field.key] = [];
            const label = el("p", "ds-fan-join-label", t(field.label)), list = el("div", "ds-fan-news-pictures");
            const input = el("input"); Object.assign(input, { type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true });
            const add = el("button", "ds-fan-join-quiet ds-fan-news-add", t(field.max > 1 ? "Add a picture" : "Choose a picture")); add.type = "button"; add.dataset.plug = field.key;
            add.prepend(window.danzstakIcon?.("image", { size: "sm" }) || "");
            const draw = () => {
              list.replaceChildren(...pics[field.key].map((image, index) => {
                const tile = el("div", "ds-fan-news-picture ds-fan-news-plug-picture");
                const remove = el("button", "ds-fan-news-picture-remove"); remove.type = "button"; remove.setAttribute("aria-label", t("Remove picture {n}", { n: index + 1 }));
                remove.append(window.danzstakIcon?.("x", { size: "sm" }) || "✕");
                remove.addEventListener("click", () => { pics[field.key].splice(index, 1); draw(); });
                tile.append(Object.assign(el("img"), { src: image.preview, alt: "" }), remove);
                return tile;
              }));
              add.hidden = pics[field.key].length >= field.max;
            };
            add.addEventListener("click", () => input.click());
            input.addEventListener("change", async () => {
              const file = input.files?.[0]; input.value = ""; if (!file) return;
              add.disabled = true; plugStatus.textContent = t("Uploading the picture…"); delete plugStatus.dataset.tone;
              try { pics[field.key].push(await upload(file)); draw(); plugStatus.textContent = ""; }
              catch (error) { plugStatus.textContent = error.message; }
              finally { add.disabled = false; }
            });
            draw();
            panel.append(label, list, add, input);
          } else if (field.type === "rows") {
            const label = el("p", "ds-fan-join-label", t(field.label)), list = el("div", "ds-fan-news-plug-rows");
            const add = el("button", "ds-fan-join-quiet ds-fan-news-add", t("Add a date")); add.type = "button";
            add.prepend(window.danzstakIcon?.("plus", { size: "sm" }) || "");
            const addRow = () => {
              const n = rows.length + 1, row = el("div", "ds-fan-news-plug-row"), entry = {};
              for (const [key, words, type] of [["date", "Date {n}", "date"], ["city", "City {n}", "text"], ["venue", "Venue {n}", "text"]]) {
                const input = el("input", "ds-fan-join-input"); Object.assign(input, { type, autocomplete: "off", maxLength: 80, placeholder: type === "text" ? t(key === "city" ? "City" : "Venue") : "" });
                input.setAttribute("aria-label", t(words, { n })); input.dataset.plug = `${key}-${n}`;
                entry[key] = input; row.append(input);
              }
              rows.push(entry); list.append(row); add.hidden = rows.length >= 8;
            };
            add.addEventListener("click", () => { addRow(); rows[rows.length - 1].date.focus(); });
            addRow(); addRow();
            panel.append(label, list, add);
          } else {
            const label = el("label", "ds-fan-join-label", t(field.label));
            const input = el(field.type === "textarea" ? "textarea" : "input", "ds-fan-join-input");
            if (field.type === "textarea") Object.assign(input, { rows: 3, maxLength: 1200 });
            else Object.assign(input, { type: field.type || "text", autocomplete: "off", maxLength: field.type === "url" ? 500 : 100, ...(field.type === "url" ? { inputMode: "url", placeholder: "https://" } : {}) });
            input.id = id; label.htmlFor = id; input.dataset.plug = field.key;
            values[field.key] = input;
            panel.append(label, input);
          }
        }
        const go = el("button", "ds-fan-join-go", t("Use these")); go.type = "button";
        const cancel = el("button", "ds-fan-join-quiet", t("Cancel")); cancel.type = "button";
        const buttons = el("div", "ds-fan-news-actions"); buttons.append(go, cancel);
        panel.append(buttons, plugStatus);
        const close = () => { panel.remove(); templates.hidden = false; templatesTitle.hidden = false; drawMine(); };
        cancel.addEventListener("click", () => { close(); templates.querySelector(`[data-template="${item.id}"]`)?.focus(); });
        go.addEventListener("click", () => {
          const v = {}; delete plugStatus.dataset.tone;
          for (const field of item.fields) {
            if (field.type === "picture") { v[field.key] = pics[field.key].slice(); continue; }
            if (field.type === "rows") {
              v[field.key] = rows.map(row => ({ date: row.date.value, city: nice(row.city.value), venue: nice(row.venue.value) })).filter(row => row.date || row.city || row.venue);
              if (field.required && !v[field.key].length) { plugStatus.textContent = t("Fill in {part} first.", { part: t(field.label) }); rows[0].date.focus(); return; }
              const half = v[field.key].findIndex(row => !row.date || !row.city);
              if (half >= 0) { plugStatus.textContent = t("Give date {n} a day and a city.", { n: half + 1 }); (rows.find((row, index) => index >= half && (!row.date.value || !row.city.value.trim()))?.[!v[field.key][half].date ? "date" : "city"])?.focus(); return; }
              continue;
            }
            const value = nice(values[field.key].value);
            if (field.required && !value) { plugStatus.textContent = t("Fill in {part} first.", { part: t(field.label) }); values[field.key].focus(); return; }
            if (value && field.type === "url" && !/^https:\/\/[^\s]+\.[^\s]+/.test(value)) { plugStatus.textContent = t("Links start with https://"); values[field.key].focus(); return; }
            v[field.key] = value;
          }
          apply({ look: item.look, ...item.build(v) });
          close();
          status.textContent = t("Your newsletter is written. Read it, change anything you like, send yourself a test, then send."); status.dataset.tone = "ok";
          subject.focus();
        });
        templates.hidden = true; templatesTitle.hidden = true; mine.hidden = true; mineTitle.hidden = true;
        templates.after(panel);
        (panel.querySelector("[data-plug]:not([type=file])"))?.focus();
      };
      const use = item => {
        if (item?.fields) { plug(item); return; }
        form.querySelector(".ds-fan-news-plug")?.remove();
        // A saved template (owner 9 Dec: "create their own template that they can save") goes straight in; Blank empties.
        apply(item ? { ...item, video: item.video?.url || "" } : {});
        if (item) { status.textContent = t("Template {name} is in. Change what's new, then send.", { name: item.name }); status.dataset.tone = "ok"; }
        subject.focus();
      };
      // Your own templates: a chip each (with a delete button), and Save as my template under the writer.
      let saved = Array.isArray(news.templates) ? news.templates : [];
      const mineTitle = el("p", "ds-fan-join-label", t("Your templates")); mineTitle.id = `dsFanNewsMine${tag}`;
      const mine = el("div", "ds-fan-news-templates ds-fan-news-mine"); mine.setAttribute("role", "group"); mine.setAttribute("aria-labelledby", mineTitle.id);
      const chipFor = item => {
        const chip = el("button", "ds-fan-news-chip"); chip.type = "button"; chip.dataset.template = item ? (item.fields ? item.id : `mine-${item.id}`) : "blank"; chipWords(chip, item);
        chip.addEventListener("click", () => {
          const written = subject.value.trim() || text.value.trim();
          if (written && asking?.chip !== chip) {
            if (asking) chipWords(asking.chip, asking.item);
            asking = { chip, item };
            chip.textContent = t("Tap again to replace your words"); return;
          }
          if (asking) { chipWords(asking.chip, asking.item); asking = null; }
          use(item);
        });
        return chip;
      };
      const drawMine = () => {
        mine.replaceChildren(...saved.map(item => {
          const pair = el("span", "ds-fan-news-mine-item");
          const remove = el("button", "ds-fan-news-picture-remove ds-fan-news-mine-remove"); remove.type = "button";
          remove.setAttribute("aria-label", t("Delete template {name}", { name: item.name }));
          remove.append(window.danzstakIcon?.("x", { size: "sm" }) || "✕");
          let sure = false;
          remove.addEventListener("click", async () => {
            if (!sure) { sure = true; remove.setAttribute("aria-label", t("Tap again to delete {name}", { name: item.name })); status.textContent = t("Tap again to delete {name}", { name: item.name }); delete status.dataset.tone; return; }
            remove.disabled = true;
            try { saved = (await api("/fans/newsletter/templates", { method: "POST", body: JSON.stringify({ action: "delete", id: item.id }) })).templates || []; drawMine(); status.textContent = t("Template deleted."); status.dataset.tone = "ok"; }
            catch (error) { remove.disabled = false; status.textContent = sorry(error); }
          });
          pair.append(chipFor(item), remove);
          return pair;
        }));
        mine.hidden = mineTitle.hidden = !saved.length;
      };
      const saveOpen = el("button", "ds-fan-join-quiet ds-fan-news-save-open", t("Save as my template")); saveOpen.type = "button";
      saveOpen.prepend(window.danzstakIcon?.("bookmark", { size: "sm" }) || "");
      const saveBox = el("div", "ds-fan-news-save"); saveBox.hidden = true;
      const saveLabel = el("label", "ds-fan-join-label", t("Template name")), saveName = el("input", "ds-fan-join-input");
      Object.assign(saveName, { type: "text", id: `dsFanNewsTemplateName${tag}`, maxLength: 40, autocomplete: "off", placeholder: t("Monthly update") }); saveLabel.htmlFor = saveName.id;
      const saveGo = el("button", "ds-fan-join-go", t("Save template")); saveGo.type = "button";
      const saveCancel = el("button", "ds-fan-join-quiet", t("Cancel")); saveCancel.type = "button";
      const saveRow = el("div", "ds-fan-news-actions"); saveRow.append(saveGo, saveCancel);
      saveBox.append(saveLabel, saveName, el("p", "ds-fan-join-note", t("Saves the words, pictures, tracks, video and button so you can start the next newsletter from them.")), saveRow);
      saveOpen.addEventListener("click", () => { saveOpen.hidden = true; saveBox.hidden = false; saveName.focus(); });
      saveCancel.addEventListener("click", () => { saveBox.hidden = true; saveOpen.hidden = false; saveOpen.focus(); });
      saveGo.addEventListener("click", async () => {
        const name = saveName.value.trim(), w = words(); delete status.dataset.tone;
        if (!name) { status.textContent = t("Give your template a name."); saveName.focus(); return; }
        if (!w.subject && !w.text) { status.textContent = t("Write something before you save it as a template."); subject.focus(); return; }
        saveGo.disabled = true;
        try {
          const { language: _language, for: _for, ...content } = w;
          const done = await api("/fans/newsletter/templates", { method: "POST", body: JSON.stringify({ action: "save", name, ...content }) });
          saved = done.templates || saved; drawMine();
          saveBox.hidden = true; saveOpen.hidden = false; saveName.value = "";
          status.textContent = t("Saved as {name}. It's under Your templates.", { name }); status.dataset.tone = "ok";
        } catch (error) { status.textContent = sorry(error); }
        finally { saveGo.disabled = false; }
      });
      for (const item of [...TEMPLATES, null]) templates.append(chipFor(item));
      drawMine();
      const later = !news.fans ? el("p", "ds-fan-join-note", t("Send it when fans join. Your draft stays on this phone.")) : null;
      const media = el("div", "ds-fan-news-media"); media.append(picturesLabel, pictures, addPicture, pictureInput, tracksLabel, trackRows, addTrack, videoLabel, video, buttonLabel, buttonWords, buttonLinkLabel, buttonLink);
      const boxes = el("div", "ds-fan-news-boxes"); boxes.append(subjectLabel, subject, preheaderLabel, preheader, textLabel, text, counter, note);
      form.append(templatesTitle, templates, mineTitle, mine, boxes, looksTitle, looks, media, saveOpen, saveBox, ...(news.fans ? [mixChoice] : []), row, ...(later ? [later] : []), status);
      const kept = readDraft(forId);
      if (kept) {
        subject.value = String(kept.subject || "").slice(0, SUBJECT_MAX); text.value = String(kept.text || "").slice(0, TEXT_MAX); counter.textContent = `${text.value.length} / ${TEXT_MAX}`;
        pickLook(kept.look);
        preheader.value = String(kept.preheader || "").slice(0, 150); video.value = String(kept.video || ""); buttonWords.value = String(kept.buttonLabel || "").slice(0, 40); buttonLink.value = String(kept.buttonLink || "");
        for (const image of (Array.isArray(kept.images) ? kept.images : []).slice(0, 4)) if (/^epk\/[a-f0-9]+\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(image?.key || "")) images.push({ key: image.key, caption: String(image.caption || "") });
      }
      for (const track of (Array.isArray(kept?.tracks) ? kept.tracks : []).slice(0, 4)) tracks.push({ title: String(track?.title || "").slice(0, 80), url: String(track?.url || "") });
      drawPictures(); drawTracks();
      if (news.ai?.available) form.prepend(sigmundBox(news.ai, forId, draft => {
        subject.value = draft.subject; text.value = draft.text; remember();
        counter.textContent = `${text.value.length} / ${TEXT_MAX}`; status.textContent = ""; if (armed) disarm();
      }, { zone: boxes, subject, text }));
      const words = () => ({ look, subject: subject.value.trim(), text: text.value.trim(), preheader: preheader.value.trim(), images: images.map(({ key, caption }) => ({ key, caption: String(caption || "").trim() })), tracks: tracks.map(({ title, url }) => ({ title: String(title || "").trim(), url: String(url || "").trim() })).filter(track => track.title || track.url), ...(video.value.trim() ? { video: { url: video.value.trim() } } : {}), ...(buttonWords.value.trim() || buttonLink.value.trim() ? { button: { label: buttonWords.value.trim(), url: buttonLink.value.trim() } } : {}), language: language(), ...target });
      const check = () => {
        const w = words(); delete status.dataset.tone;
        if (!w.subject) { status.textContent = t("Write a subject."); subject.focus(); return null; }
        if (!w.text) { status.textContent = t("Write your message."); text.focus(); return null; }
        const mark = leftSlot(w.subject) || leftSlot(w.text);
        if (mark) { status.textContent = t("Fill in {part} first.", { part: mark }); const at = text.value.indexOf(mark); if (at >= 0) { text.focus(); text.setSelectionRange(at, at + mark.length); } else subject.focus(); return null; }
        return w;
      };
      let armed = false;
      const disarm = () => { armed = false; send.textContent = t(news.fans === 1 ? "Send to 1 fan" : "Send to {count} fans", { count: news.fans }); };
      for (const field of [subject, text]) field.addEventListener("input", () => { status.textContent = ""; delete status.dataset.tone; counter.textContent = `${text.value.length} / ${TEXT_MAX}`; if (armed) disarm(); remember(); });
      testButton.addEventListener("click", async () => {
        const w = check(); if (!w) return;
        testButton.disabled = true;
        try { await api("/fans/newsletter/test", { method: "POST", body: JSON.stringify(w) }); status.textContent = t("Test sent to your account's email."); status.dataset.tone = "ok"; }
        catch (error) { delete status.dataset.tone; status.textContent = sorry(error); }
        finally { testButton.disabled = false; }
      });
      form.addEventListener("submit", async event => {
        event.preventDefault();
        const w = check(); if (!w) return;
        // The second tap sends: a newsletter can't be taken back.
        if (!armed) { armed = true; send.textContent = t("Tap again to send to {count}", { count: news.fans }); return; }
        send.disabled = true; testButton.disabled = true;
        try {
          const done = await api("/fans/newsletter", { method: "POST", body: JSON.stringify({ ...w, fans: news.fans, mix: mixBox.checked }) });
          keep(forId, ""); saveDraft(forId, null);
          part.replaceWith(writer({ ...news, last: done.last, nextAt: done.nextAt, ai: news.ai && { ...news.ai, open: false, drafts: 0 } }, forId));
        } catch (error) {
          if (error.status === 409 && error.fans != null) news.fans = error.fans;
          status.textContent = sorry(error); send.disabled = false; testButton.disabled = false; disarm();
        }
      });
      open.replaceWith(form); subject.focus();
    });
    return part;
  }

  window.danzstakNewsWriter = writer;


  // ---- The profile: an icon button in the visitor's action row, only on an artist's profile (the server says).
  let profileFor = "";
  async function onProfile(profile) {
    if (!profile || profile.isOwner || !/^[a-f0-9-]{36}$/.test(profile.memberId || "") || profileFor === profile.memberId) return;
    profileFor = profile.memberId;
    document.querySelector(".profile-fan-offer")?.remove(); profileState = null;
    const source = { member: profile.memberId };
    let data;
    try { data = await api(`/fans/me?member=${encodeURIComponent(profile.memberId)}`); } catch { profileFor = ""; return; }
    const actions = document.querySelector(".profile-actions");
    if (!actions || data.own || !data.act) return;
    actions.querySelector(".profile-fan-action")?.remove();
    const button = el("button", "profile-fan-action"); button.type = "button";
    const draw = () => {
      const on = data.joined === true;
      window.danzstakIconButton?.(button, on ? "mail-fill" : "mail", t(on ? "Stop emails from {act}" : "Get emails from {act}", { act: data.act }), "quiet");
      button.dataset.state = on ? "joined" : "none"; button.setAttribute("aria-pressed", String(on));
    };
    draw();
    button.addEventListener("click", async () => {
      button.disabled = true;
      try {
        const on = data.joined === true;
        data = { ...data, ...(on ? await api("/fans/me", { method: "POST", body: JSON.stringify(source) }) : await api("/fans/join", { method: "POST", body: JSON.stringify({ ...source, language: language() }) })) };
        draw(); document.querySelector(".profile-fan-offer")?.remove();
        window.danzstakShowFeedback?.(t(data.joined ? "You're on {act}'s list." : "No more emails from {act}.", { act: data.act }));
      } catch (error) { window.danzstakShowFeedback?.(sorry(error), { urgent: true }); }
      finally { button.disabled = false; }
    });
    // After Follow (or Add friend), before Message.
    const after = actions.querySelector(".profile-follow-action") || actions.querySelector(".profile-friend-action");
    if (after) after.insertAdjacentElement("afterend", button); else actions.prepend(button);
    profileState = { source, get data() { return data; }, set data(value) { data = value; draw(); } };
  }

  // ---- Owner 8 Dec 2026: "When users click follow or friend they should automatically go into the newsletter", then
  // chose a one-tap yes right after (GDPR: a follow alone, or a box that starts ticked, is not a yes to emails).
  // After Follow or Add friend on an artist's profile: one line under the buttons, "Get <act>'s emails too?" with Yes.
  // Yes joins with the account email (no confirm email, as the mail button). ✕ hides it; not asked again this visit.
  let profileState = null;
  const declined = new Set();
  function offer(memberId) {
    const state = profileState, data = state?.data;
    if (!state || state.source.member !== memberId || !data?.act || data.own || data.joined || declined.has(memberId)) return;
    const actions = document.querySelector(".profile-actions");
    if (!actions || document.querySelector(".profile-fan-offer")) return;
    const box = el("div", "profile-fan-offer"); box.setAttribute("role", "group");
    const text = el("p", "profile-fan-offer-text", t("Get {act}'s emails too?", { act: data.act }));
    const yes = el("button", "profile-fan-offer-yes", t("Yes")); yes.type = "button";
    const no = el("button", "profile-fan-offer-no"); no.type = "button";
    window.danzstakIconButton?.(no, "x", t("No thanks"), "quiet");
    if (!no.childElementCount) { no.textContent = "✕"; no.setAttribute("aria-label", t("No thanks")); }
    box.id = "profileFanOffer"; text.id = "profileFanOfferText"; box.setAttribute("aria-labelledby", text.id);
    yes.addEventListener("click", async () => {
      yes.disabled = true; no.disabled = true;
      try {
        state.data = { ...state.data, ...await api("/fans/join", { method: "POST", body: JSON.stringify({ ...state.source, language: language() }) }) };
        box.remove();
        window.danzstakShowFeedback?.(t("You're on {act}'s list.", { act: data.act }));
      } catch (error) { window.danzstakShowFeedback?.(sorry(error), { urgent: true }); yes.disabled = false; no.disabled = false; }
    });
    no.addEventListener("click", () => { declined.add(memberId); box.remove(); });
    box.append(text, yes, no);
    actions.insertAdjacentElement("afterend", box);
  }
  window.addEventListener("danzstak:connected", event => offer(event.detail?.memberId));
  window.addEventListener("danzstak:profile-loaded", event => onProfile(event.detail || window.danzstakCurrentProfile));
  if (window.danzstakCurrentProfile) onProfile(window.danzstakCurrentProfile);
})();
