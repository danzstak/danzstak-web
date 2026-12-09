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
  function sigmundBox(ai, forId, fill) {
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
      const panel = el("div", "ds-fan-news-ai-panel");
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
          fill(made.draft);
          draw();
          status.textContent = t("Sigmund wrote this. Read every word and change anything before you send."); status.dataset.tone = "ok";
        } catch (error) {
          if (error.status === 402) { ai = { ...ai, open: false, paid: 0 }; draw(); }
          else { if (error.status === 429) { ai.usesLeft = 0; } draw(); }
          status.textContent = t(error.message) || sorry(error);
        }
      });
      draw();
      open.replaceWith(panel);
      note.focus();
    });
    return box;
  }

  // Owner 9 Dec: "a couple templates and users can make their own or have ai assisted news letters".
  // A template fills the subject and the message; the parts in [brackets] are the writer's to fill, and nothing is
  // sent or tested while one is left. Blank starts from nothing; Sigmund (NEWS part 4) writes one for a price.
  const TEMPLATES = [
    { id: "release", name: "New release", subject: "New release: {title}", text: "Our new release {title} is out {date}.\n\nListen here: {link}\n\nThank you for listening." },
    { id: "show", name: "Show coming up", subject: "We're playing {city} on {date}", text: "We're playing {venue}, {city} on {date}.\n\nTickets: {link}\n\nHope to see you there." },
    { id: "tour", name: "Tour dates", subject: "Tour dates", text: "We're on the road. Here's where to find us:\n\n{date} · {city} · {venue}\n{date} · {city} · {venue}\n\nTickets: {link}" },
    { id: "merch", name: "Merch drop", subject: "New merch is in", text: "New {item} just landed in the shop.\n\nGet yours: {link}\n\nEvery order keeps us making music." },
    { id: "thanks", name: "Thank you", subject: "Thank you", text: "Thank you for being on this list and for coming out to the shows.\n\n{news}\n\nSee you soon." }
  ];
  const SLOTS = { title: "[title]", date: "[date]", link: "[link]", city: "[city]", venue: "[venue]", item: "[item]", news: "[what's next]" };
  const slot = key => t(SLOTS[key]);
  const fillSlots = text => t(text).replace(/\{(\w+)\}/g, (all, key) => key in SLOTS ? slot(key) : all);
  const leftSlot = value => Object.keys(SLOTS).map(slot).find(mark => value.includes(mark)) || "";
  const DRAFT_KEY = forId => `danzstak-news-draft${forId ? "-" + forId : ""}`;
  const readDraft = forId => { try { return JSON.parse(localStorage.getItem(DRAFT_KEY(forId)) || "null"); } catch { return null; } };
  const saveDraft = (forId, value) => { try { if (value && (value.subject || value.text)) localStorage.setItem(DRAFT_KEY(forId), JSON.stringify(value)); else localStorage.removeItem(DRAFT_KEY(forId)); } catch { /* fine without it */ } };

  // forId: the artist whose list it is, when a label, manager or agency writes for them (NEWS part 3).
  function writer(news, forId = "") {
    const target = forId ? { for: forId } : {};
    const part = el("div", "ds-fan-news");
    const info = el("p", "ds-fan-news-last", lastLine(news.last));
    const next = news.nextAt ? el("p", "ds-fan-news-last", t("Your next newsletter can go out {when}.", { when: when(news.nextAt) })) : null;
    if (info.textContent) part.append(info); if (next) part.append(next);
    if (news.nextAt) return part;
    // No fans yet: the writer still opens so the newsletter is ready (and can be tested) when they join.
    if (!news.fans) part.append(el("p", "ds-fan-news-last", t("No fans on your list yet. Write your first newsletter now and send yourself a test; you can send it when fans join.")));
    const open = el("button", "ds-fan-join-go", !news.fans ? t("Write a newsletter") : forId && news.act ? t("Write to {act}'s fans", { act: news.act }) : t("Write to your fans")); open.type = "button";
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
      const remember = () => saveDraft(forId, { subject: subject.value, text: text.value, preheader: preheader.value, video: video.value, buttonLabel: buttonWords.value, buttonLink: buttonLink.value, images: images.map(({ key, caption }) => ({ key, caption })), tracks: tracks.map(({ title, url }) => ({ title, url })) });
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
      pictureInput.addEventListener("change", async () => {
        const file = pictureInput.files?.[0]; pictureInput.value = "";
        if (!file) return;
        if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { status.textContent = t("Pictures can be JPEG, PNG or WebP."); return; }
        if (file.size > 10 * 1024 * 1024) { status.textContent = t("That picture is over 10 MB. Pick a smaller one."); return; }
        addPicture.disabled = true; status.textContent = t("Uploading the picture…"); delete status.dataset.tone;
        try {
          const ticket = await api("/stories", { method: "POST", body: JSON.stringify({ contentType: file.type, purpose: "epk" }) });
          if (!ticket.uploadUrl || !ticket.mediaKey) throw new Error("");
          const put = await fetch(ticket.uploadUrl, { method: "PUT", headers: { "content-type": file.type }, body: file });
          if (!put.ok) throw new Error("");
          images.push({ key: ticket.mediaKey, caption: "", preview: URL.createObjectURL(file) });
          drawPictures(); remember(); status.textContent = "";
        } catch (error) { status.textContent = t("The picture didn't upload. Try again."); }
        finally { addPicture.disabled = false; }
      });
      for (const field of [preheader, video, buttonWords, buttonLink]) field.addEventListener("input", () => { status.textContent = ""; if (armed) disarm(); remember(); });
      const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status");
      const testButton = el("button", "ds-fan-join-quiet", t("Send me a test")); testButton.type = "button";
      const send = el("button", "ds-fan-join-go", t(news.fans === 1 ? "Send to 1 fan" : "Send to {count} fans", { count: news.fans })); send.type = "submit";
      const row = el("div", "ds-fan-news-row"); if (news.fans) row.append(send); row.append(testButton);
      // Templates: one row of chips. Over words already written, the first tap only asks.
      const templates = el("div", "ds-fan-news-templates"); templates.setAttribute("role", "group");
      const templatesTitle = el("p", "ds-fan-join-label", t("Start from a template")); templatesTitle.id = `dsFanNewsTemplates${tag}`;
      templates.setAttribute("aria-labelledby", templatesTitle.id);
      let asking = null;
      const chipWords = (chip, item) => { chip.textContent = t(item ? item.name : "Blank"); };
      const use = item => {
        subject.value = item ? fillSlots(item.subject) : ""; text.value = item ? fillSlots(item.text) : "";
        counter.textContent = `${text.value.length} / ${TEXT_MAX}`; status.textContent = ""; delete status.dataset.tone; if (armed) disarm();
        remember();
        const mark = leftSlot(text.value) || leftSlot(subject.value);
        if (mark) { const at = text.value.indexOf(mark); if (at >= 0) { text.focus(); text.setSelectionRange(at, at + mark.length); } else { subject.focus(); } } else subject.focus();
      };
      for (const item of [...TEMPLATES, null]) {
        const chip = el("button", "ds-fan-news-chip"); chip.type = "button"; chip.dataset.template = item ? item.id : "blank"; chipWords(chip, item);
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
        templates.append(chip);
      }
      const later = !news.fans ? el("p", "ds-fan-join-note", t("Send it when fans join. Your draft stays on this phone.")) : null;
      const media = el("div", "ds-fan-news-media"); media.append(picturesLabel, pictures, addPicture, pictureInput, tracksLabel, trackRows, addTrack, videoLabel, video, buttonLabel, buttonWords, buttonLinkLabel, buttonLink);
      form.append(templatesTitle, templates, subjectLabel, subject, preheaderLabel, preheader, textLabel, text, counter, note, media, row, ...(later ? [later] : []), status);
      const kept = readDraft(forId);
      if (kept) {
        subject.value = String(kept.subject || "").slice(0, SUBJECT_MAX); text.value = String(kept.text || "").slice(0, TEXT_MAX); counter.textContent = `${text.value.length} / ${TEXT_MAX}`;
        preheader.value = String(kept.preheader || "").slice(0, 150); video.value = String(kept.video || ""); buttonWords.value = String(kept.buttonLabel || "").slice(0, 40); buttonLink.value = String(kept.buttonLink || "");
        for (const image of (Array.isArray(kept.images) ? kept.images : []).slice(0, 4)) if (/^epk\/[a-f0-9]+\/[a-f0-9-]{36}\.(jpg|png|webp)$/.test(image?.key || "")) images.push({ key: image.key, caption: String(image.caption || "") });
      }
      for (const track of (Array.isArray(kept?.tracks) ? kept.tracks : []).slice(0, 4)) tracks.push({ title: String(track?.title || "").slice(0, 80), url: String(track?.url || "") });
      drawPictures(); drawTracks();
      if (news.ai?.available) form.prepend(sigmundBox(news.ai, forId, draft => {
        subject.value = draft.subject; text.value = draft.text; remember();
        counter.textContent = `${text.value.length} / ${TEXT_MAX}`; status.textContent = ""; if (armed) disarm();
      }));
      const words = () => ({ subject: subject.value.trim(), text: text.value.trim(), preheader: preheader.value.trim(), images: images.map(({ key, caption }) => ({ key, caption: String(caption || "").trim() })), tracks: tracks.map(({ title, url }) => ({ title: String(title || "").trim(), url: String(url || "").trim() })).filter(track => track.title || track.url), ...(video.value.trim() ? { video: { url: video.value.trim() } } : {}), ...(buttonWords.value.trim() || buttonLink.value.trim() ? { button: { label: buttonWords.value.trim(), url: buttonLink.value.trim() } } : {}), language: language(), ...target });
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
          const done = await api("/fans/newsletter", { method: "POST", body: JSON.stringify({ ...w, fans: news.fans }) });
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
