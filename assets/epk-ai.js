"use strict";
// AI EPK builder, the artist's side (task 08, queue 5b; server in ai-epk.mjs). Phone first, five screens:
// 1 Start (what's included, price, refund rule, disclaimer) · 2 Tell us who you are · 3 Is this you? (free)
// 4 Pay ($5 + fees, Stripe Test Mode) · 5 Build (progress), then the normal editor opens pre-filled with every
// AI-written section marked "AI draft — check it" with its sources. Publishing is blocked on the server until
// each marked section is checked (or the artist ticks "I reviewed all AI-written sections…").
// The price shows only when the artist chooses AI and hasn't bought it (owner 2026-11-18: once bought, never again).
// Building by hand never shows a price.
(() => {
  const api = "https://api.danzstak.com";
  const byId = id => document.getElementById(id);
  const t = value => window.danzstakTranslate?.(value) || value;
  const money = cents => new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(cents / 100);
  const el = (tag, className = "", textValue = "") => { const node = document.createElement(tag); if (className) node.className = className; if (textValue) node.textContent = t(textValue); return node; };
  const button = (label, kind = "primary", type = "button") => { const node = el("button", `ds-btn-${kind}`, label); node.type = type; return node; };
  const LIST_FIELDS = ["lineup", "releases", "notableShows", "achievements"], LINK_FIELDS = ["musicLinks", "videoLinks", "socialLinks"];
  // The Facebook download the artist gave the AI screen, kept in memory for the draft (never uploaded, never stored).
  let socialFiles = null, facebookPending = false; const SOCIAL_KEY = "danzstak_ai_epk_facebook";
  // The booker sections (assets/epk-booker.js) live in their own boxes: the kit's field → the builder's input.
  const INPUT_IDS = { stats: "bookerStats" };
  const inputFor = field => byId(INPUT_IDS[field] || field);
  const BOOKER_TEXT = {
    stats: value => value.map(item => `${item.value} | ${item.label}`).join("\n"),
    fansOf: value => value.join(", "), topCities: value => value.join(", "),
    liveFacts: value => value.map(item => item.label ? `${item.label} | ${item.text}` : item.text).join("\n"),
    upcomingShows: value => value.map(item => [item.date, item.event, item.venue, item.city, item.time, item.tickets].join(" | ").replace(/(\s\|\s)+$/, "")).join("\n"),
    teamContacts: value => value.map(item => [item.role, item.name, item.email].join(" | ").replace(/(\s\|\s)+$/, "")).join("\n"),
    formats: value => value.map(item => item.detail ? `${item.name} | ${item.detail}` : item.name).join("\n"),
    availableFor: value => value.join(", ")
  };
  const LABELS = { stats: "Big numbers", fansOf: "For fans of", liveFacts: "What you're booking", upcomingShows: "Upcoming shows", topCities: "Top cities", teamContacts: "Your team", shortPitch: "One-line pitch", shortBio: "Short biography", bio: "Full biography", genres: "Genres", hometown: "Home town", lineup: "Lineup", releases: "Releases", notableShows: "Notable shows", achievements: "Achievements", pressQuotes: "Press quotes", musicLinks: "Music links", videoLinks: "Video links", socialLinks: "Social links" };
  // What Sigmund says when a screen opens in his panel; any other screen is announced by its own title.
  const HIS_LINES = { "Building your EPK": "I'm reading your pages and writing. Then I'll fill the page in and you watch.", "Pay for your AI EPK": "This part is yours. Tap Pay when you're ready and I'll carry on when you're back.", "Ready to build": "I found you. Ready when you are.", "Pictures found on your pages": "I found these pictures on your pages. Leave out any you don't want." };
  let offer = null, sheet = null, pollTimer = 0, pushed = false, listening = false;

  async function call(path, options = {}) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), options.timeout || 30000);
    try {
      const response = await fetch(`${api}${path}`, { credentials: "include", cache: "no-store", signal: controller.signal, ...options, headers: options.body ? { "content-type": "application/json" } : undefined });
      const data = await response.json().catch(() => ({}));
      return { ok: response.ok, status: response.status, data };
    } catch { return { ok: false, status: 0, data: { error: "You're offline or the connection dropped. Try again." } }; } finally { clearTimeout(timer); }
  }
  const post = (path, body = {}) => call(path, { method: "POST", body: JSON.stringify(body) });

  // ---------- the entry in the builder ----------
  function mountChoice() {
    const guide = byId("epkGuide");
    if (!guide || byId("epkAiChoice")) return;
    const row = el("div", "epk-ai-choice"); row.id = "epkAiChoice";
    const self = button("Build it myself", "tonal"), aiButton = button("", "primary");
    aiButton.id = "epkAiStart";
    const label = el("span", "", "Let AI build it"), price = el("span", "epk-ai-price");
    aiButton.append(label, price);
    self.append(el("span", "epk-ai-free", "free"));
    self.setAttribute("aria-label", `${t("Build it myself")}, ${t("free")}`);
    self.addEventListener("click", () => { row.dataset.chosen = "self"; byId("artistName")?.focus(); });
    aiButton.addEventListener("click", () => openSheet(aiButton.dataset.mode === "redesign" ? "redesign" : undefined));
    row.append(self, aiButton);
    // Right under the four boxes at the top of a new EPK (owner 2026-12-03: "I do nothing but add the name of the artist the
    // hometown the booking name and the booking email those should be right at the top").
    // Once an AI EPK exists (the button becomes Continue or AI redesign), it stays at the top of the page as before.
    const quick = byId("epkQuick");
    if (quick && !offer?.job && !offer?.owned) quick.after(row); else if (quick) quick.before(row); else guide.querySelector(".epk-guide-heading")?.after(row);
    renderChoice();
  }
  function renderChoice() {
    const aiButton = byId("epkAiStart"); if (!aiButton || !offer) return;
    const price = aiButton.querySelector(".epk-ai-price");
    if (!offer.available) { aiButton.disabled = true; aiButton.firstChild.textContent = t("AI builder coming soon"); price.textContent = ""; aiButton.removeAttribute("aria-label"); return; }
    aiButton.disabled = false;
    const running = offer.job && !["draft_ready", "failed"].includes(offer.job.status);
    // Once the AI EPK is bought and built, the button becomes the AI redesign: included, never a price (owner 2026-12-07).
    const redesign = !running && offer.owned && offer.job?.status === "draft_ready" && offer.credits < 1;
    aiButton.dataset.mode = redesign ? "redesign" : "build";
    aiButton.firstChild.textContent = t(running ? "Continue your AI build" : redesign ? "AI redesign" : "Let AI build it");
    // The price only until it's bought (or while a paid build is waiting to be used).
    price.textContent = redesign || offer.owned || offer.credits > 0 ? "" : money(offer.totalCents);
    aiButton.setAttribute("aria-label", [aiButton.firstChild.textContent, price.textContent].filter(Boolean).join(", "));
  }

  // ---------- the full-screen sheet ----------
  function openSheet(screen) {
    if (!offer?.available) return;
    const builds = window.danzstakSigmundBuilds, his = Boolean(builds?.can(offer));
    if (sheet && Boolean(sheet.sigmund) !== his && !sheet.open) { sheet.remove(); sheet = null; }
    if (!sheet) {
      sheet = his ? builds.sheet("epk-ai-sheet") : el("dialog", "epk-ai-sheet"); sheet.setAttribute("aria-labelledby", "epkAiTitle");
      const head = el("div", "epk-ai-head"), title = el("h2", "", "AI EPK"); title.id = "epkAiTitle";
      const close = button("", "icon"); close.className = "ds-btn-icon epk-ai-close"; close.setAttribute("aria-label", t("Close")); close.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L12 13.4l-6.3 6.3-1.4-1.4L10.6 12 4.3 5.7l1.4-1.4L12 10.6l6.3-6.3z"/></svg>';
      close.addEventListener("click", () => closeSheet(false));
      head.append(title, close);
      sheet.append(head, el("div", "epk-ai-body"));
      // A file picker the member backs out of sends its own "cancel" up here: only the sheet's own one (Escape, Back) closes it.
      sheet.addEventListener("cancel", event => { if (event.target !== sheet) return; event.preventDefault(); closeSheet(false); });
      if (!his) document.body.append(sheet);
      if (!listening) { listening = true; for (const type of ["popstate", "danzstak:sigmund-closed"]) window.addEventListener(type, () => { if (sheet?.open) closeSheet(true); }); }
    }
    if (!sheet.open) {
      sheet.showModal();
      // Device Back closes the sheet and stays on the EPK builder; drafts and the build keep going. (His panel has its own Back step.)
      if (!his) try { history.pushState({ epkAiSheet: true }, ""); pushed = true; } catch { pushed = false; }
    }
    show(screen || firstScreen());
  }
  function closeSheet(fromHistory) {
    if (!sheet?.open) return;
    clearTimeout(pollTimer);
    sheet.close();
    if (!fromHistory && pushed) history.back();
    pushed = false;
    if (facebookPending) { facebookPending = false; offerFacebook(); }
    byId("epkAiStart")?.focus();
  }
  function firstScreen() {
    const job = offer.job;
    if (job && !["failed"].includes(job.status)) return "build";
    if (offer.credits > 0 && offer.draft?.confirmed?.length) return "ready";
    return "start";
  }
  function body(titleText, ...nodes) {
    const box = sheet.querySelector(".epk-ai-body"); box.replaceChildren();
    sheet.querySelector("#epkAiTitle").textContent = t(titleText);
    if (sheet.sigmund) window.danzstakSigmundBuilds.say(HIS_LINES[titleText] || titleText);
    box.append(...nodes.filter(Boolean)); box.scrollTop = 0;
    return box;
  }
  const note = (value, className = "epk-ai-note") => el("p", className, value);
  const statusLine = () => { const p = el("p", "epk-ai-status"); p.setAttribute("role", "status"); p.setAttribute("aria-live", "polite"); return p; };
  function actions(...buttons) { const row = el("div", "epk-ai-actions"); row.append(...buttons); return row; }

  function show(screen) {
    if (screen === "start") return screenStart();
    if (screen === "who") return screenWho();
    if (screen === "who-auto") return screenWho(true);
    if (screen === "confirm") return screenConfirm();
    if (screen === "ready") return screenReady();
    if (screen === "pay") return screenPay();
    if (screen === "redesign") return screenRedesign();
    if (screen === "pictures") return screenPictures();
    if (String(screen).startsWith("rewrite:")) return screenRewrite(screen.slice(8));
    return screenBuild();
  }

  // 1. Start
  function screenStart() {
    const list = el("ul", "epk-ai-included");
    for (const item of ["1 full build: from your name and home town, the AI searches the web and decides which pages are you", "Deep research: your Discogs, members and their other bands, your labels, numbers, dates and team", `${offer.rewritesIncluded} AI rewrites of any section`, t("AI redesigns whenever you want, 3 every 24 hours"), "1 booking pitch email to one venue, included"]) list.append(el("li", "", item));
    const price = offer.owned || offer.credits > 0 ? null : el("p", "epk-ai-total", `${money(offer.totalCents)}`);
    if (price) price.append(el("small", "", ` (${money(offer.priceCents)} + ${money(offer.feeCents)} ${t("fee")})`));
    const start = button("Start");
    // Name and home town already at the top of the builder: the AI starts from them, no form to fill again.
    start.addEventListener("click", () => show(byId("artistName")?.value.trim() && byId("hometown")?.value.trim() ? "who-auto" : "who"));
    body("Let AI build your EPK", list, price,
      offer.owned || offer.credits > 0 ? null : note("No refund once a draft is made. If you don't use it, the refund is the price minus Stripe's fee."),
      note(offer.disclaimer, "epk-ai-disclaimer"), actions(start));
    start.focus();
  }

  // 2. Tell us who you are (owner 2026-12-03: "user should add artist name and home town and ai does the rest", "users
  // should not have to select anything unless its wrong data"). Act name and home town; the Facebook download, the genre
  // and links are optional extras. The AI finds and picks the pages itself.
  function screenWho(auto = false) {
    const form = el("form", "epk-ai-form"), d = offer.draft?.input || {};
    const field = (labelText, input) => { const label = el("label", "", labelText); label.append(input); return label; };
    const name = Object.assign(el("input"), { name: "artistName", required: true, maxLength: 120, value: byId("artistName")?.value.trim() || d.artistName || "" });
    const city = Object.assign(el("input"), { name: "city", required: true, maxLength: 120, value: byId("hometown")?.value.trim() || d.city || "", autocomplete: "address-level2" });
    const genre = Object.assign(el("input"), { name: "genre", maxLength: 80, value: d.genre || "", placeholder: t("punk, metal, techno…") });
    const act = el("select"); act.name = "actType";
    for (const [value, label] of [["band", "Band"], ["dj", "DJ"], ["electronic", "Electronic live act"], ["solo", "Solo artist"]]) { const o = el("option", "", label); o.value = value; act.append(o); }
    act.value = d.actType || byId("actType")?.value || "band";
    // Booking contact (owner 2026-12-03: "add the artist name hometown booking contact name phone, email and then ai does
    // the rest"): the one thing the AI can't find for you. It goes straight into the EPK's Booking boxes.
    const contactName = Object.assign(el("input"), { name: "bookingName", maxLength: 120, autocomplete: "name", value: byId("bookingName")?.value || "" });
    const contactEmail = Object.assign(el("input"), { name: "bookingEmail", type: "email", maxLength: 254, autocomplete: "email", inputMode: "email", value: byId("bookingEmail")?.value || "" });
    const contactPhone = Object.assign(el("input"), { name: "bookingPhone", type: "tel", maxLength: 40, autocomplete: "tel", inputMode: "tel", value: byId("bookingPhone")?.value || "" });
    const contact = el("fieldset", "epk-ai-contact"); contact.append(el("legend", "", "Booking contact"), field("Name", contactName), field("Email", contactEmail), field("Phone", contactPhone));
    const links = Object.assign(el("textarea"), { name: "links", rows: 3, value: (d.links || []).join("\n"), placeholder: "https://yourband.bandcamp.com" });
    // The member's own Facebook download (optional): read on this device; only a short text and the links go to the AI.
    let social = null;
    const fb = el("div", "epk-ai-social"), fbPick = button("Add my Facebook download", "tonal"), fbNote = el("p", "epk-ai-note");
    const fbInput = Object.assign(el("input"), { type: "file", accept: ".zip,.json,application/zip,application/x-zip-compressed,application/json,application/octet-stream", multiple: true, hidden: true });
    fbNote.textContent = t("Optional. Makes it better: your shows, releases and links from your own posts. Read on this device; the download is never uploaded.");
    fb.append(fbPick, fbInput, fbNote, el("p", "epk-ai-note", `${t("Each file must be smaller than 2 GB.")} ${t("Ask Facebook for 3 to 5 years of data. If you post a lot, choose fewer years.")}`));
    fbPick.addEventListener("click", () => fbInput.click());
    fbInput.addEventListener("change", async () => {
      const files = [...fbInput.files]; fbInput.value = "";
      if (!files.length || !window.danzstakEpkFacebook?.scanDownload) return;
      fbPick.disabled = true;
      try {
        social = await window.danzstakEpkFacebook.scanDownload(files, line => { fbNote.textContent = line; }, { actName: name.value.trim() });
        if (social) fbNote.textContent = t("Facebook download read: {posts} posts, {events} events.").replace("{posts}", social.posts).replace("{events}", social.events.length); // otherwise the reader has said why
        if (social) { fbPick.textContent = t("Facebook download added ✓"); socialFiles = files; try { localStorage.setItem(SOCIAL_KEY, "1"); } catch {} }
      } catch { fbNote.textContent = t("That download couldn't be read. Pick the .zip files Facebook sent."); }
      finally { fbPick.disabled = false; }
    });
    const more = el("details", "epk-ai-extra"); more.append(el("summary", "", t("More about you (optional)")), field("Genre", genre), field("Band or DJ", act), field("Your links (one per line)", links));
    const status = statusLine(), go = button("Build it for me", "primary", "submit");
    form.append(field("Act name", name), field("Home town", city), contact, fb, more,
      note("The AI searches the web for you, decides which pages are really you, and writes the EPK. You only fix what's wrong."),
      note("Your name, home town and public information about you are sent to our AI provider to write the draft. They are never used to train AI."), status, actions(go));
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const input = { artistName: name.value.trim(), city: city.value.trim(), genre: genre.value.trim(), actType: act.value, links: links.value.split(/\s+/).map(v => v.trim()).filter(Boolean) };
      // The act's own website and social profiles from its Facebook download count as its own links (owner 2026-12-03:
      // "Ai should find all the links"); the typed ones first, 12 in all.
      if (social) for (const url of [social.website, ...(social.social || []).map(link => link.url)].filter(Boolean)) if (input.links.length < 12 && !input.links.includes(url)) input.links.push(url);
      if (!input.artistName) { name.focus(); return; }
      if (!input.city) { status.textContent = t("Add your home town, so the AI finds you and not someone with the same name."); city.focus(); return; }
      const email = contactEmail.value.trim();
      if (email && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(email)) { status.textContent = t("Check the booking email."); contactEmail.focus(); return; }
      // Into the EPK's own Booking boxes now (the AI never writes these); saved with the EPK.
      let typed = false;
      for (const [id, value] of [["bookingName", contactName.value.trim()], ["bookingEmail", email], ["bookingPhone", contactPhone.value.trim()]]) { const box = byId(id); if (box && value && box.value !== value) { box.value = value; typed = true; } }
      if (typed) byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
      go.disabled = true; status.textContent = t("Searching the web and reading the pages…");
      const res = await post("/epk/ai/identify", { input, ...(social ? { social: { digest: social.digest, music: social.music.map(link => ({ url: link.url, title: link.title || "" })), video: social.video.map(link => ({ url: link.url, title: link.title || "" })), other: (social.other || []).map(link => ({ url: link.url, title: link.title || "" })) } } : {}) });
      go.disabled = false;
      if (!res.ok) { status.textContent = t(res.data.error || "Something went wrong. Try again."); return; }
      offer.draft = res.data.draft; offer.searchNote = res.data.note || "";
      if (offer.credits > 0) return startBuild(status, go);
      show("ready");
    });
    body("Tell us who you are", form);
    if (auto) form.requestSubmit(); else name.focus();
  }

  // 2b. Ready: what the AI picked, then Build (or Pay). The list stays one tap away, only to take a wrong page out.
  function screenReady() {
    const draft = offer.draft || {}, found = (draft.confirmed || []).length;
    const summary = note(t("The AI picked {n} pages and videos that are you.").replace("{n}", found) + (draft.social ? ` ${t("It will also read your Facebook download.")}` : ""));
    const status = statusLine();
    const go = offer.credits > 0 ? button("Build my EPK") : button(`${t("Pay")} ${money(offer.totalCents)}`);
    go.addEventListener("click", () => { if (offer.credits > 0) { go.disabled = true; startBuild(status, go); } else show("pay"); });
    // Only for a wrong page: a quiet link, not a step.
    const check = el("button", "epk-ai-check-link", "Something wrong? Check the pages"); check.type = "button";
    check.addEventListener("click", () => show("confirm"));
    body("Ready to build", summary, offer.searchNote ? note(offer.searchNote) : null, status, actions(go), check);
    go.focus();
  }


  // 3. Is this you? (free)
  function screenConfirm() {
    const draft = offer.draft, form = el("form", "epk-ai-form"), list = el("ul", "epk-ai-found");
    // Videos (owner 2026-11-30: "also need to search youtube for videos and such") come after the pages, under their own
    // heading, each marked as a live set, a video or the act's channel. Ticked ones fill the EPK's Video section.
    const KIND = { live: "Live set", video: "Video", channel: "Channel" };
    let videoHeading = false;
    const row = item => {
      const li = el("li"), label = el("label", "epk-ai-pick"), box = Object.assign(el("input"), { type: "checkbox", value: item.url, checked: offer.draft.confirmed.includes(item.url) });
      const copy = el("span", "epk-ai-pick-copy");
      const where = item.own ? `${item.site} · ${t("your link")}` : item.video ? `${t(KIND[item.video] || "Video")} · ${item.site}` : item.site;
      copy.append(el("strong", "", item.title || item.site), el("small", "", where));
      if (item.snippet && !item.own) copy.append(el("span", "epk-ai-snippet", item.snippet));
      if (item.video) li.classList.add("is-video");
      label.append(box, copy); li.append(label);
      return li;
    };
    for (const item of draft.candidates.filter(item => !item.more)) {
      if (item.video && !videoHeading) { videoHeading = true; const head = el("li", "epk-ai-found-head"); head.append(el("strong", "", t("Videos and live sets")), el("small", "", t("Tick yours. They go in your EPK's Video section."))); list.append(head); }
      list.append(row(item));
    }
    // "Find more" (owner 2026-12-01: "need a get more links in the ai because their are a lot more links than what is
    // displayed"): more places asked by name, two rounds, free; new pages join the list under their own heading.
    const moreRow = item => { const li = row(item); li.classList.add("is-more"); return li; };
    const addMore = items => { if (!items.length) return; const head = el("li", "epk-ai-found-head"); head.append(el("strong", "", t("More we found")), el("small", "", t("Tick only the ones that are really you."))); list.append(head, ...items.map(moreRow)); };
    for (const round of [1, 2]) addMore(draft.candidates.filter(item => item.more === round));
    const more = button("Find more", "tonal"); more.classList.add("epk-ai-more"); more.hidden = !draft.searched || Number(draft.moreRounds || 0) >= 2;
    more.addEventListener("click", async () => {
      more.disabled = true; const label = more.textContent; more.textContent = t("Looking…");
      const res = await post("/epk/ai/identify/more", {});
      more.disabled = false; more.textContent = label;
      if (!res.ok) { status.textContent = t(res.data.error || "Something went wrong. Try again."); return; }
      const before = new Set(offer.draft.candidates.map(item => item.url)), ticked = new Set([...list.querySelectorAll("input:checked")].map(box => box.value));
      offer.draft = { ...res.data.draft, confirmed: [...ticked] };
      const fresh = offer.draft.candidates.filter(item => !before.has(item.url));
      addMore(fresh);
      status.textContent = fresh.length ? `${t("Found more:")} ${fresh.length}` : t("Nothing more found. Add any page of yours below.");
      if (res.data.done) more.hidden = true;
    });
    const add = Object.assign(el("input"), { type: "url", placeholder: "https://", inputMode: "url" }); add.setAttribute("aria-label", t("Add another page that is you"));
    const addRow = el("div", "epk-ai-add"), addButton = button("Add", "tonal");
    addRow.append(add, addButton);
    const status = statusLine(), go = button(offer.credits > 0 ? "Build my EPK" : "These are me", "primary", "submit");
    const extra = [];
    addButton.addEventListener("click", () => { const value = add.value.trim(); if (/^https:\/\//i.test(value)) { extra.push(value); const li = el("li"), label = el("label", "epk-ai-pick"), box = Object.assign(el("input"), { type: "checkbox", value, checked: true }); const copy = el("span", "epk-ai-pick-copy"); copy.append(el("strong", "", value), el("small", "", "your link")); label.append(box, copy); li.append(label); list.append(li); add.value = ""; } else status.textContent = t("Links start with https://"); });
    form.append(...[note("The AI ticked the pages it thinks are you. Untick any that aren't; you don't need to tick anything else."), offer.searchNote ? note(offer.searchNote) : null, list, more, addRow, status, actions(go)].filter(Boolean));
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const urls = [...list.querySelectorAll("input:checked")].map(box => box.value);
      go.disabled = true; status.textContent = "";
      const res = await post("/epk/ai/confirm", { urls, add: extra });
      if (!res.ok) { go.disabled = false; status.textContent = t(res.data.error || "Something went wrong. Try again."); return; }
      offer.draft = res.data.draft;
      if (offer.credits > 0) return startBuild(status, go);
      go.disabled = false; show("pay");
    });
    body("Pages the AI picked", form);
  }

  // 4. Pay
  function screenPay(kind = "build") {
    const table = el("dl", "epk-ai-bill");
    for (const [label, cents] of [[kind === "redesign" ? "AI redesign" : "AI EPK", offer.priceCents], ["DanzStak fee", offer.feeCents], ["Total", offer.totalCents]]) table.append(el("dt", "", label), Object.assign(el("dd"), { textContent: money(cents) }));
    const status = statusLine(), pay = button(`${t("Pay")} ${money(offer.totalCents)}`);
    pay.addEventListener("click", async () => {
      pay.disabled = true; status.textContent = t("Opening secure checkout…");
      const res = await post("/tour-manager/ai-epk/checkout", { kind });
      if (res.ok && /^https:\/\/checkout\.stripe\.com\//.test(res.data.checkoutUrl || "")) { location.assign(res.data.checkoutUrl); return; }
      pay.disabled = false; status.textContent = t(res.data.error || "Checkout couldn't start. Try again.");
    });
    body(kind === "redesign" ? "Pay for your AI redesign" : "Pay for your AI EPK", table, note("No refund once a draft is made. If you don't use it, the refund is the price minus Stripe's fee."), note(offer.disclaimer, "epk-ai-disclaimer"), status, actions(pay));
  }

  // The artist's current EPK text for a redesign (text fields only; never images, files or contacts).
  function currentKitText() {
    const lines = id => (byId(id)?.value || "").split("\n").map(v => v.trim()).filter(Boolean);
    return { shortPitch: byId("shortPitch")?.value || "", shortBio: byId("shortBio")?.value || "", bio: byId("bio")?.value || "", genres: (byId("genres")?.value || "").split(",").map(v => v.trim()).filter(Boolean), releases: lines("releases"), notableShows: lines("notableShows"), achievements: lines("achievements"), lineup: lines("lineup") };
  }
  // AI redesign: included with the AI EPK, as many as the artist wants, 3 every 24 hours (owner 2026-12-07; never sold alone).
  // A fresh draft from the current EPK and the confirmed pages, 3 rewrites included. The screen says how many are left
  // and, when none are, when the next one opens.
  function screenRedesign() {
    const list = el("ul", "epk-ai-included");
    for (const item of ["A fresh draft of your pitch and bios, and a suggested look, from your current EPK and your confirmed pages", "3 AI rewrites included", "As many redesigns as you want, included with your AI EPK: 3 every 24 hours", "Your saved EPK doesn't change until you save"]) list.append(el("li", "", item));
    const uses = offer.redesigns || { usesLeft: 3, nextAt: "" }, status = statusLine();
    const left = uses.usesLeft > 0 ? t(uses.usesLeft === 1 ? "1 of 3 redesigns left" : "{n} of 3 redesigns left").replace("{n}", uses.usesLeft) : t(window.danzstakAiWait(uses.nextAt));
    const count = el("p", "epk-ai-note epk-ai-left", left);
    const go = button("Redesign my EPK");
    go.disabled = uses.usesLeft < 1;
    go.addEventListener("click", () => { go.disabled = true; startBuild(status, go, "redesign"); });
    body("AI redesign", list, count, note(offer.disclaimer, "epk-ai-disclaimer"), status, actions(go));
    go.focus();
  }

  // One of the included rewrites of a prose section ("shorter", "more punk", "in Italian").
  function screenRewrite(field) {
    const input = byId(field); if (!input) return closeSheet(false);
    const look = byId("epkLook")?.value || "techno", scene = { punk: "More punk", metal: "More metal" }[look] || "More electronic";
    const status = statusLine(), result = el("div", "epk-ai-rewrite-result"), chips = el("div", "epk-ai-chips");
    const custom = Object.assign(el("input"), { maxLength: 120, placeholder: t("Or say how") });
    custom.setAttribute("aria-label", t("Say how to rewrite it"));
    const left = el("p", "epk-ai-note"); left.textContent = `${offer.job.rewritesLeft} ${t(offer.job.rewritesLeft === 1 ? "rewrite left" : "rewrites left")}`;
    const run = async instruction => {
      if (!instruction) { custom.focus(); return; }
      chips.querySelectorAll("button").forEach(b => { b.disabled = true; }); status.textContent = t("Rewriting…"); result.replaceChildren();
      const res = await post("/epk/ai/rewrite", { section: field, instruction, text: input.value });
      chips.querySelectorAll("button").forEach(b => { b.disabled = false; });
      if (res.status === 402) { offer.job.rewritesLeft = 0; mountRewriteButtons(); renderChoice(); show("redesign"); return; }
      if (!res.ok) { status.textContent = t(res.data.error || "Something went wrong. Try again."); if (Number.isInteger(res.data.rewritesLeft)) offer.job.rewritesLeft = res.data.rewritesLeft; return; }
      offer.job.rewritesLeft = res.data.rewritesLeft; status.textContent = ""; left.textContent = `${res.data.rewritesLeft} ${t(res.data.rewritesLeft === 1 ? "rewrite left" : "rewrites left")}`;
      const use = button("Use this"), keep = button("Keep mine", "text");
      use.addEventListener("click", () => {
        input.value = res.data.text;
        document.querySelector(`.epk-ai-mark[data-field="${field}"]`)?.remove();
        markSections([field], offer.job.draft);
        byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
        mountRewriteButtons(); closeSheet(false);
      });
      keep.addEventListener("click", () => { mountRewriteButtons(); closeSheet(false); });
      result.append(el("p", "epk-ai-rewrite-text"), actions(keep, use));
      result.firstChild.textContent = res.data.text;
      use.focus();
    };
    for (const label of ["Shorter", scene, "In Italian", "In French", "In Spanish"]) { const chip = button(label, "tonal"); chip.addEventListener("click", () => run(label.toLowerCase())); chips.append(chip); }
    const customRow = el("div", "epk-ai-add"), go = button("Rewrite", "tonal"); go.addEventListener("click", () => run(custom.value.trim())); customRow.append(custom, go);
    const now = el("blockquote", "epk-ai-current"); now.textContent = input.value;
    body(`${t("Rewrite")}: ${t(LABELS[field] || field)}`, now, chips, customRow, left, status, result);
  }
  function mountRewriteButtons() {
    const left = offer?.job?.status === "draft_ready" ? offer.job.rewritesLeft || 0 : 0;
    for (const field of ["shortPitch", "shortBio", "bio"]) {
      const input = byId(field), label = input?.closest("label"); if (!label) continue;
      let control = label.querySelector(".epk-ai-rewrite");
      if (!left || !input.value.trim()) { control?.remove(); continue; }
      if (!control) { control = button("", "text"); control.className = "ds-btn-text epk-ai-rewrite"; control.addEventListener("click", event => { event.preventDefault(); openSheet(`rewrite:${field}`); }); label.insertBefore(control, input); }
      control.textContent = `${t("Rewrite with AI")} · ${left} ${t("left")}`;
    }
  }

  async function startBuild(status, go, kind = "build") {
    const res = await post("/epk/ai/build", kind === "redesign" ? { kind, kit: currentKitText() } : { kind });
    if (go) go.disabled = false;
    if (res.status === 402) { show("pay"); return; }
    // 3 every 24 hours: the line says when the next one opens.
    if (res.status === 429 && kind === "redesign") { offer.redesigns = res.data.redesigns || { usesLeft: 0, nextAt: res.data.nextAt }; if (go) go.disabled = true; }
    if (!res.ok) { if (status) status.textContent = t(res.data.error || "The build couldn't start. Try again."); return; }
    offer.job = res.data.job;
    if (kind === "redesign") offer.redesigns = { ...(offer.redesigns || {}), usesLeft: Math.max(0, (offer.redesigns?.usesLeft ?? 3) - 1) }; else offer.credits = Math.max(0, offer.credits - 1);
    renderChoice();
    show("build");
  }

  // 5. Build (progress), then open the draft in the editor
  function screenBuild() {
    const list = el("ol", "epk-ai-progress"); list.setAttribute("aria-live", "polite");
    const status = statusLine(), done = button(offer.job?.kind === "redesign" ? "Open my redesign" : "Open my draft"); done.hidden = true;
    const retry = button("Try again"); retry.hidden = true;
    const found = el("div", "epk-ai-alsofound");
    const openDraft = async () => {
      done.hidden = true;
      if (!sheet?.sigmund) applyDraft(offer.job); else if (!await sigmundApplies(offer.job)) return;
      if (offer.job?.pictures?.length) show("pictures"); else closeSheet(false);
    };
    done.addEventListener("click", () => { void openDraft(); });
    retry.addEventListener("click", () => { retry.hidden = true; startBuild(status, null, offer.job?.kind === "redesign" ? "redesign" : "build"); });
    body("Building your EPK", note("This takes a minute or two. You can close this; the build continues when you come back."), note(offer.disclaimer, "epk-ai-disclaimer"), list, status, found, actions(done, retry));
    const paint = job => {
      list.replaceChildren(...(job?.progress || []).map(line => el("li", "", line)));
      if (job?.status === "draft_ready") {
        done.hidden = false; done.focus();
        if (job.alsoFound?.length) {
          found.replaceChildren(el("h3", "", "Also found — is this you?"), note("These weren't used. Tick them next time if they're really you."));
          const ul = el("ul"); for (const item of job.alsoFound.slice(0, 6)) { const li = el("li"); const a = Object.assign(el("a"), { href: item.url, target: "_blank", rel: "noopener noreferrer", textContent: item.title || item.site }); li.append(a); ul.append(li); } found.append(ul);
        }
      }
      if (job?.status === "failed") { status.textContent = t(job.error || "The build didn't finish."); retry.hidden = !job.restored; }
    };
    paint(offer.job);
    const tick = async () => {
      if (!sheet?.open || !offer.job || ["draft_ready", "failed"].includes(offer.job.status)) return;
      const res = await post("/epk/ai/step");
      if (res.ok && res.data.job) {
        offer.job = res.data.job; paint(offer.job); renderChoice();
        // Ready while the member is watching: he starts on the page at once.
        if (sheet?.sigmund && offer.job.status === "draft_ready") { void openDraft(); return; }
      }
      else if (!res.ok && res.status !== 0) status.textContent = t(res.data.error || "Something went wrong. Retrying…");
      pollTimer = setTimeout(tick, 1200);
    };
    clearTimeout(pollTimer); pollTimer = setTimeout(tick, 300);
  }

  // ---------- the pictures the build found (owner 2026-11-30: "ai should find the assets on the web") ----------
  // Record jackets, photos and a logo from the pages the artist confirmed, as tiles. Nothing is added until the artist
  // ticks that the pictures are theirs to use; then this browser uploads the chosen ones like any picture dropped in.
  const PICTURE_GROUPS = [["jacket", "Record jackets"], ["photo", "Photos"], ["artwork", "Track and mix artwork"], ["logo", "Logo"]];
  // Where a picture came from, by the site's own name ("eroticon.bandcamp.com" → "Bandcamp").
  function siteName(host) {
    const h = String(host).replace(/^www\.|^m\./, "").toLowerCase();
    for (const [domain, label] of [["bandcamp.com", "Bandcamp"], ["soundcloud.com", "SoundCloud"], ["mixcloud.com", "Mixcloud"], ["spotify.com", "Spotify"], ["music.apple.com", "Apple Music"], ["deezer.com", "Deezer"], ["tidal.com", "Tidal"], ["beatport.com", "Beatport"], ["youtube.com", "YouTube"], ["youtu.be", "YouTube"], ["discogs.com", "Discogs"], ["vimeo.com", "Vimeo"]]) if (h === domain || h.endsWith(`.${domain}`)) return label;
    return h;
  }
  async function pictureBlob(id) {
    try { const response = await fetch(`${api}/epk/ai/picture/${id}`, { credentials: "include" }); if (!response.ok) return null; const blob = await response.blob(); return /^image\/(jpeg|png|webp)$/.test(blob.type) ? blob : null; } catch { return null; }
  }
  function screenPictures() {
    const job = offer.job, wrap = el("div", "epk-ai-pictures"), status = statusLine(), tiles = [];
    const mine = el("label", "epk-ai-mine"), tick = Object.assign(el("input"), { type: "checkbox", id: "epkAiPicturesMine" });
    mine.append(tick, el("span", "", "These pictures are mine to use."));
    const add = button("Add pictures"), skip = button("Not now", "tonal");
    const chosen = () => tiles.filter(tile => tile.blob && tile.node.getAttribute("aria-pressed") === "true"), loads = [];
    const refresh = () => { const count = chosen().length; add.disabled = !count || !tick.checked; add.textContent = count ? `${t("Add pictures")} (${count})` : t("Add pictures"); };
    for (const [kind, title] of PICTURE_GROUPS) {
      const found = (job.pictures || []).filter(picture => picture.kind === kind); if (!found.length) continue;
      const group = el("section", "epk-ai-picture-group"), grid = el("div", "epk-ai-picture-grid"); group.dataset.kind = kind;
      group.append(el("h3", "", title), grid);
      for (const picture of found) {
        const node = el("button", "epk-ai-picture"), image = el("img"), name = el("span", "epk-ai-picture-name"), tile = { picture, node, blob: null, name };
        node.type = "button"; node.setAttribute("aria-pressed", String(kind === "jacket" || (["photo", "artwork"].includes(kind) && found.indexOf(picture) < 6) || (kind === "logo" && found.indexOf(picture) === 0))); // every cover, the first six photos and one logo start chosen
        node.disabled = true; node.dataset.loading = "true";
        image.alt = ""; name.textContent = picture.title || t(kind === "jacket" ? "Record jacket" : kind === "logo" ? "Logo" : kind === "artwork" ? "Artwork" : "Photo"); if (picture.title) name.dataset.noTranslate = "";
        node.setAttribute("aria-label", name.textContent);
        const site = el("span", "epk-ai-picture-site"); try { site.textContent = siteName(new URL(picture.source).hostname); site.dataset.noTranslate = ""; } catch { site.hidden = true; }
        node.setAttribute("aria-label", [name.textContent, site.hidden ? "" : site.textContent].filter(Boolean).join(" · ")); name.title = name.textContent;
        node.append(image, name, site); grid.append(node); tiles.push(tile);
        node.addEventListener("click", () => { node.setAttribute("aria-pressed", String(node.getAttribute("aria-pressed") !== "true")); refresh(); });
        loads.push(pictureBlob(picture.id).then(blob => {
          delete node.dataset.loading;
          if (!blob) { node.remove(); if (!grid.children.length) group.remove(); if (!wrap.querySelector(".epk-ai-picture")) { status.textContent = t("These pictures couldn't be read from their pages. Add your own in Press files."); mine.hidden = true; add.hidden = true; } return; }
          tile.blob = blob; image.src = URL.createObjectURL(blob); node.disabled = false; refresh();
        }));
      }
      wrap.append(group);
    }
    // The press photo the act already uses (owner 2026-12-03: "Ai should find the press foto I use"): the photo found on the
    // most of its sites, else the AI's best pick. It starts chosen, first, with a badge; copies of it are left out.
    const finding = el("p", "epk-ai-note epk-ai-finding"); finding.setAttribute("role", "status");
    Promise.all(loads).then(async () => {
      const photos = tiles.filter(tile => tile.blob && tile.picture.kind === "photo" && tile.node.isConnected);
      if (!photos.length || !window.danzstakEpkPressPhoto || !sheet?.open) return;
      if (photos.length > 1) { finding.textContent = t("Finding the press photo you use…"); wrap.prepend(finding); }
      const found = await window.danzstakEpkPressPhoto.find(photos.map(tile => { let site = ""; try { site = siteName(new URL(tile.picture.source).hostname); } catch { /* no source */ } return { blob: tile.blob, site }; }));
      if (!sheet?.open) return;
      for (const index of found.copies) photos[index].node.setAttribute("aria-pressed", "false");
      const best = photos[found.best];
      if (!best) { finding.remove(); refresh(); return; }
      best.pressPhoto = true; best.node.classList.add("is-press-photo"); best.node.setAttribute("aria-pressed", "true");
      best.node.append(el("span", "epk-ai-press-badge", "Press photo"));
      best.node.parentElement.prepend(best.node); tiles.splice(tiles.indexOf(best), 1); tiles.unshift(best);
      finding.textContent = found.how === "used"
        ? t("Your press photo: the one you use on {sites}.").replace("{sites}", found.sites.join(", "))
        : `${t("The AI picked your best press photo")}${found.reason ? `: ${found.reason}` : "."}`;
      if (!finding.isConnected) wrap.prepend(finding);
      refresh();
    });
    tick.addEventListener("change", refresh);
    skip.addEventListener("click", () => closeSheet(false));
    // A record's cover left out (owner 2026-12-01, the singles he unticked still on his EPK: "I deselect these and they are
    // still showing up"): leaving a cover out never deletes words by itself, so ask once whether those releases go too.
    let askedReleases = false;
    const releaseName = line => (window.danzstakEpkReleasePlayer?.releaseName?.(line) ?? String(line).split(/\s+[—–-]\s+/)[0]).trim();
    const squash = value => String(value || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    const leftOutReleases = () => {
      const out = tiles.filter(tile => tile.picture.kind === "jacket" && tile.picture.title && tile.node.getAttribute("aria-pressed") !== "true").map(tile => squash(tile.picture.title)).filter(Boolean);
      const kept = tiles.filter(tile => tile.picture.kind === "jacket" && tile.picture.title && tile.node.getAttribute("aria-pressed") === "true").map(tile => squash(tile.picture.title));
      return (byId("releases")?.value || "").split("\n").filter(line => { const name = squash(releaseName(line)); return name && out.includes(name) && !kept.includes(name); });
    };
    function askReleases(lines) {
      return new Promise(done => {
        const box = el("div", "epk-ai-leftout"); box.setAttribute("role", "group");
        const list = el("ul"); for (const line of lines) { const li = el("li", "", releaseName(line)); li.dataset.noTranslate = ""; list.append(li); }
        const off = button("Take them off"), keep = button("Keep them", "tonal");
        box.append(el("h3", "", "Also take these releases off your EPK?"), list, actions(off, keep));
        status.before(box); off.focus();
        const finish = remove => { box.remove(); done(remove); };
        off.addEventListener("click", () => finish(true)); keep.addEventListener("click", () => finish(false));
      });
    }
    function takeOff(lines) {
      const field = byId("releases"); if (!field) return;
      field.value = field.value.split("\n").filter(line => !lines.includes(line)).join("\n");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    }
    add.addEventListener("click", async () => {
      const picked = chosen(), builder = window.danzstakEpkBuilder; if (!picked.length || !tick.checked || !builder?.addPicture) return;
      const gone = askedReleases ? [] : leftOutReleases();
      if (gone.length) { askedReleases = true; add.disabled = skip.disabled = true; if (await askReleases(gone)) takeOff(gone); skip.disabled = false; refresh(); }
      add.disabled = skip.disabled = true; let done = 0, photos = 0;
      for (const tile of picked) {
        status.textContent = `${t("Adding your pictures…")} ${done + 1} / ${picked.length}`;
        // The first photo is the press photo (it becomes the picture at the top), the second sits beside the bio.
        const role = tile.picture.kind === "jacket" ? "artwork" : tile.picture.kind === "logo" ? "logo" : tile.picture.kind === "artwork" ? "artwork" : photos++ === 1 ? "biography" : "press-photo"; // track and mix artwork is artwork, never a press photo (owner: "The 8x10 should be of band members not an album cover")
        const ending = tile.blob.type === "image/png" ? "png" : tile.blob.type === "image/webp" ? "webp" : "jpg", label = tile.picture.title || tile.name.textContent;
        if (await builder.addPicture(new File([tile.blob], `${label.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "picture"}.${ending}`, { type: tile.blob.type }), role, label, { featured: tile.pressPhoto === true })) done += 1;
      }
      tiles.forEach(tile => { if (tile.node.querySelector("img")?.src.startsWith("blob:")) URL.revokeObjectURL(tile.node.querySelector("img").src); });
      closeSheet(false);
      const line = byId("epkStatus"); if (line) line.textContent = done ? t("Your draft is ready with its pictures. Check it, then save.") : t("The pictures couldn't be added. Add your own in Press files.");
      document.querySelector(".epk-preview-toggle")?.scrollIntoView({ block: "center" });
    });
    body("Pictures found on your pages", note("Tap a picture to choose it or leave it out. You can change or remove any of them later in Press files."), wrap, mine, status, actions(skip, add));
    refresh();
  }

  // ---------- the draft in the editor ----------
  function setField(id, value, replace = false) {
    const input = inputFor(id); if (!input) return false;
    let next = "";
    if (BOOKER_TEXT[id]) next = Array.isArray(value) ? BOOKER_TEXT[id](value) : "";
    else if (id === "genres") next = value.join(", ");
    else if (LIST_FIELDS.includes(id)) next = value.join("\n");
    else if (LINK_FIELDS.includes(id)) next = value.map(item => `${item.label} | ${item.url}`).join("\n");
    else if (id === "pressQuotes") next = value.map(item => `${item.quote} | ${item.source}${item.url ? ` | ${item.url}` : ""}`).join("\n");
    else next = String(value || "");
    if (!next || (input.value.trim() && !replace)) return false; // never overwrite what the artist already wrote (except a paid redesign of the prose)
    input.value = next;
    return true;
  }
  // Owner 2026-12-03: "It goes through the Facebook download but doesn't add anything from Facebook to it". The AI reads
  // only the download's words; its photos, gig videos and links go in through the Facebook sheet, which opens by itself on
  // the draft with the AI's picks ticked (best press photo, videos, links). When the files are gone (the page reloaded
  // after paying), one button picks the download again.
  function offerFacebook() {
    let wanted = !!socialFiles; try { wanted = wanted || localStorage.getItem(SOCIAL_KEY) === "1"; localStorage.removeItem(SOCIAL_KEY); } catch {}
    const facebook = window.danzstakEpkFacebook; if (!wanted || !facebook?.run) return;
    if (socialFiles) { const files = socialFiles; socialFiles = null; setTimeout(() => facebook.run(files), 0); return; }
    const guide = byId("epkGuide"); if (!guide || guide.querySelector(".epk-ai-facebook")) return;
    const card = el("div", "epk-ai-facebook"), pick = button("Add photos and videos from my Facebook download", "primary");
    const input = Object.assign(el("input"), { type: "file", accept: ".zip,.json,.html,application/zip,application/x-zip-compressed,application/json,application/octet-stream", multiple: true, hidden: true });
    card.append(el("p", "", "The AI read your Facebook posts. Pick the download again to add its photos, gig videos and links."), el("p", "", `${t("Each file must be smaller than 2 GB.")} ${t("Ask Facebook for 3 to 5 years of data. If you post a lot, choose fewer years.")}`), pick, input);
    pick.addEventListener("click", () => input.click());
    input.addEventListener("change", () => { const files = [...input.files]; input.value = ""; if (files.length) { card.remove(); facebook.run(files); } });
    guide.prepend(card);
  }
  // Sigmund puts the draft in (empty boxes; the artist's own words get his version beside them). False: stopped or closed.
  async function sigmundApplies(job) {
    const builds = window.danzstakSigmundBuilds, draft = job?.draft; if (!draft) return false;
    if (document.querySelector(".epk-guided")) byId("showAllFields")?.click();
    const before = new Map(draft.aiFields.map(field => [field, inputFor(field)?.value]));
    sheet.close();
    const result = await builds.work(job.plan);
    if (!result) { sheet.showModal(); applyDraft(job); return true; }
    if (job.kind !== "redesign") facebookPending = true;
    if (!result.undone) finishDraft(job, draft.aiFields.filter(field => inputFor(field) && inputFor(field).value !== before.get(field)));
    window.addEventListener("danzstak:sigmund-undone", () => { document.querySelectorAll(".epk-ai-mark").forEach(node => node.remove()); renderReviewGate(); try { localStorage.removeItem(`danzstak_ai_epk_applied_${job.id}`); } catch {} }, { once: true });
    if (result.stopped || !document.querySelector(".sigmund-work")) return false;
    sheet.showModal(); return true;
  }
  function applyDraft(job) {
    const draft = job?.draft; if (!draft) return;
    if (job.kind !== "redesign") facebookPending = true; // offered once the AI's sheet (draft, then pictures) has closed
    const filled = [];
    const redesign = job.kind === "redesign";
    for (const field of draft.aiFields) if (setField(field, draft.kit[field], redesign && ["shortPitch", "shortBio", "bio"].includes(field))) filled.push(field);
    if (draft.look && byId("epkLook") && (redesign || byId("epkLook").value === "techno")) { byId("epkLook").value = draft.look; byId("epkLook").dispatchEvent(new Event("change", { bubbles: true })); }
    byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
    finishDraft(job, filled);
    if (byId("showAllFields") && document.querySelector("[data-epk-step].is-hidden-step, .epk-guided")) byId("showAllFields").click();
    inputFor(filled[0])?.closest("label")?.scrollIntoView({ block: "center" });
  }
  function finishDraft(job, filled) {
    const draft = job.draft;
    // Sections the artist had already written aren't AI drafts: clear them from the review list.
    const untouched = draft.aiFields.filter(field => !filled.includes(field));
    if (untouched.length) post("/epk/ai/review", { sections: untouched });
    try { localStorage.setItem(`danzstak_ai_epk_applied_${job.id}`, "1"); } catch {}
    for (const field of filled) document.querySelector(`.epk-ai-mark[data-field="${field}"]`)?.remove();
    markSections(filled, draft);
    mountRewriteButtons();
    if (draft.checklist?.length) {
      const guide = byId("epkGuide"); guide?.querySelector(".epk-ai-todo")?.remove();
      const todo = el("div", "epk-ai-todo"); todo.append(el("h3", "", "Still missing"));
      const ul = el("ul"); for (const item of draft.checklist) ul.append(el("li", "", item)); todo.append(ul);
      guide?.append(todo);
    }
  }
  function markSections(fields, draft) {
    for (const field of fields) {
      const input = inputFor(field), label = input?.closest("label");
      if (!label || label.querySelector(".epk-ai-mark")) continue;
      const mark = el("span", "epk-ai-mark"); mark.dataset.field = field;
      mark.append(el("span", "epk-ai-badge", "AI draft — check it"));
      const sources = (draft?.sources?.[field] || []).slice(0, 4);
      if (sources.length) {
        const src = el("span", "epk-ai-sources"); src.append(el("span", "", "Sources:"));
        for (const url of sources) { const a = Object.assign(el("a"), { href: url, target: "_blank", rel: "noopener noreferrer" }); try { a.textContent = new URL(url).hostname.replace(/^www\./, ""); } catch { a.textContent = url; } src.append(" ", a); }
        mark.append(src);
      }
      const ok = button("Looks right", "text"); ok.addEventListener("click", event => { event.preventDefault(); reviewed(field); });
      mark.append(ok);
      label.insertBefore(mark, input);
      // Editing the section counts as checking it.
      input.addEventListener("input", () => reviewed(field), { once: true });
    }
    renderReviewGate();
  }
  async function reviewed(field) {
    document.querySelector(`.epk-ai-mark[data-field="${field}"]`)?.remove();
    renderReviewGate();
    await post("/epk/ai/review", { sections: [field], quotesPermission: false });
  }
  function renderReviewGate() {
    const pending = document.querySelectorAll(".epk-ai-mark").length, actionsRow = document.querySelector("#epkForm .form-actions");
    let gate = byId("epkAiReviewGate");
    if (!pending) { gate?.remove(); return; }
    if (!gate && actionsRow) {
      gate = el("label", "epk-ai-gate"); gate.id = "epkAiReviewGate";
      const box = Object.assign(el("input"), { type: "checkbox" });
      gate.append(box, el("span", "", "I reviewed all AI-written sections and have permission for every quote and image."));
      box.addEventListener("change", async () => {
        if (!box.checked) return;
        const res = await post("/epk/ai/review", { all: true, confirmed: true });
        if (res.ok) { document.querySelectorAll(".epk-ai-mark").forEach(node => node.remove()); gate.remove(); }
        else box.checked = false;
      });
      actionsRow.before(gate);
    }
  }

  // ---------- a draft that was opened but never saved (owner 2026-12-02: "Ai is not writing these parts") ----------
  // Opening the draft only fills the form; leaving before Save lost it, and the builder never offered it again.
  // Once epk.js has filled the form from the saved EPK, the AI's words go back into the boxes that are still empty:
  // by themselves when the EPK is the act the AI wrote for, else from one button, so another act's EPK never gets them.
  const squash = value => String(value || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "");
  function whenBuilderLoaded(run) {
    if (window.danzstakEpkBuilderLoaded) { setTimeout(run, 0); return; }
    window.addEventListener("danzstak:epk-builder-loaded", () => setTimeout(run, 0), { once: true });
  }
  function emptyDraftFields(job) {
    const draft = job?.draft; if (!draft?.kit) return [];
    return (draft.aiFields || []).filter(field => { const input = inputFor(field); return input && !input.value.trim() && draft.kit[field] !== undefined; });
  }
  function fillEmpty(job, fields) {
    const filled = fields.filter(field => setField(field, job.draft.kit[field]));
    if (!filled.length) return filled;
    byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
    markSections(filled, job.draft);
    return filled;
  }
  function refillDraft(job) {
    byId("epkAiRefill")?.remove();
    const empty = emptyDraftFields(job);
    if (!empty.some(field => ["shortPitch", "shortBio", "bio"].includes(field))) return;
    const name = job.artistName || job.draft?.artistName || "", here = byId("artistName")?.value || "";
    if (name && squash(name) === squash(here)) { fillEmpty(job, empty); return; }
    const row = byId("epkAiChoice"); if (!row) return;
    const refill = button(name ? t("Put the AI draft for {name} here").replace("{name}", name) : "Put my AI draft here", "tonal");
    refill.id = "epkAiRefill"; refill.className = "ds-btn-tonal epk-ai-refill";
    refill.addEventListener("click", () => { const filled = fillEmpty(job, emptyDraftFields(job)); refill.remove(); mountRewriteButtons(); inputFor(filled[0])?.closest("label")?.scrollIntoView({ block: "center" }); });
    row.after(refill);
  }

  // ---------- start ----------
  async function load() {
    // Never on a public, pitch or past-version EPK: that page is only the EPK (owner 9 Dec: "the edits should not be there").
    if ([...new URLSearchParams(location.search).keys()].some(key => ["id", "share", "outreach", "version"].includes(key))) return;
    const res = await call("/epk/ai");
    if (!res.ok) return; // signed out or offline: the builder works by hand as before
    offer = res.data;
    mountChoice(); renderChoice();
    const paid = new URLSearchParams(location.search).get("ai-epk") === "paid";
    const drive = () => {
      // From his first-job window (sigmund-first-job.js): the act and town they just told him, straight into the build when it's free for them.
      const told = !offer.job && window.danzstakSigmundFirstJob?.brought();
      if (!told) { openSheet(byId("epkAiStart")?.dataset.mode === "redesign" ? "redesign" : undefined); return; }
      whenBuilderLoaded(() => {
        for (const [id, value] of [["artistName", told.name], ["hometown", told.town], ["actType", told.act]]) { const box = byId(id); if (box) box.value = value; }
        byId("epkForm")?.dispatchEvent(new Event("input", { bubbles: true }));
        openSheet(offer.credits > 0 ? "who-auto" : "start");
      });
    };
    if (offer.available && !paid) window.danzstakSigmundBuilds?.offer("epk", drive);
    if (sheet?.open) return; // "you drive" opened it
        if (paid) { try { history.replaceState(history.state, "", location.pathname); } catch {} }
    const job = offer.job;
    if (job?.status === "draft_ready") {
      let applied = false; try { applied = localStorage.getItem(`danzstak_ai_epk_applied_${job.id}`) === "1"; } catch {}
      if (!applied) openSheet("build");
      else whenBuilderLoaded(() => { refillDraft(job); if (offer.review?.pending?.length) markSections(offer.review.pending, job.draft); mountRewriteButtons(); });
    } else if (job && job.status !== "failed") openSheet("build");
    else if (paid && offer.available) {
      // Back from Stripe: the webhook may take a moment to grant the build.
      openSheet("build");
      const ready = () => offer.credits > 0;
      for (let tries = 0; tries < 10 && !ready(); tries++) { await new Promise(r => setTimeout(r, 1500)); const again = await call("/epk/ai"); if (again.ok) offer = again.data; }
      if (ready()) startBuild(null, null, "build"); else body("Payment received", note("We're still waiting for Stripe to confirm. This page will be ready in a minute — reopen Let AI build it."));
    }
  }
  window.danzstakEpkAi = { applyDraft, setField, markSections, mountRewriteButtons, refillDraft };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load, { once: true }); else load();
})();
