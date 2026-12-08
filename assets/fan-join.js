"use strict";
// NEWS part 1 (owner 8 Dec 2026): "Get emails from <act>" on an act's public EPK and on an artist's profile.
// - A signed-in member joins in one tap (their account email) and can leave from the same place.
// - Anyone else types an email and gets one link to confirm it; nothing is sent to them before that.
// - The artist sees, in the same place on their own EPK, how many are on their list. Counts only, never an address.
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

  // ---- The EPK block: a small DanzStak card right under the Book button (or the pitch).
  function epkBlock(source, data, signedIn) {
    const box = el("section", "ds-fan-join"); box.dataset.noTranslate = "";
    box.setAttribute("aria-label", t("Emails from {act}", { act: data.act }));
    const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status");
    const draw = () => {
      box.replaceChildren();
      if (data.own) {
        box.append(el("p", "ds-fan-join-line", t("Your email list")));
        const count = el("p", "ds-fan-join-count", "…"); box.append(count);
        api("/fans/count").then(c => { count.textContent = t(c.fans === 1 ? "1 fan on your list" : "{count} fans on your list", { count: c.fans }) + (c.thisWeek ? " · " + t(c.thisWeek === 1 ? "1 new this week" : "{count} new this week", { count: c.thisWeek }) : ""); }).catch(() => { count.remove(); });
        api("/fans/newsletter").then(news => {
          box.append(writer(news));
          // NEWS part 3: a label, manager or agency can send for the artist (newsletters.html).
          const more = el("a", "ds-fan-join-quiet ds-fan-news-senders", t("Let a label or manager send for you")); more.href = "newsletters.html";
          box.append(more);
        }).catch(() => {});
        return;
      }
      if (data.joined) {
        box.append(el("p", "ds-fan-join-line", t("You're on {act}'s list.", { act: data.act })));
        const leave = el("button", "ds-fan-join-quiet", t("Stop emails")); leave.type = "button";
        leave.addEventListener("click", async () => { leave.disabled = true; try { data = { ...data, ...await api("/fans/me", { method: "POST", body: JSON.stringify(source) }) }; draw(); } catch (error) { status.textContent = sorry(error); leave.disabled = false; } });
        box.append(leave, status);
        return;
      }
      if (data.pending) { box.append(el("p", "ds-fan-join-line", t("Check your email to confirm. The link works for 48 hours."))); return; }
      const go = el("button", "ds-fan-join-go", t("Get emails from {act}", { act: data.act })); go.type = "button";
      go.prepend(window.danzstakIcon?.("mail", { size: "sm" }) || "");
      box.append(go);
      go.addEventListener("click", async () => {
        if (signedIn) {
          go.disabled = true;
          try { data = { ...data, ...await api("/fans/join", { method: "POST", body: JSON.stringify({ ...source, language: language() }) }) }; draw(); }
          catch (error) { if (error.status === 401) { signedIn = false; go.disabled = false; go.click(); return; } status.textContent = sorry(error); go.disabled = false; }
          return;
        }
        // Signed out: the email field, in place of the button.
        const form = el("form", "ds-fan-join-form"); form.noValidate = true;
        const label = el("label", "ds-fan-join-label", t("Your email")); const input = el("input", "ds-fan-join-input");
        Object.assign(input, { type: "email", name: "email", autocomplete: "email", inputMode: "email", required: true, id: "dsFanJoinEmail" }); label.htmlFor = input.id;
        const send = el("button", "ds-fan-join-go", t("Send me a link")); send.type = "submit";
        const note = el("p", "ds-fan-join-note", t("We'll email you one link to confirm. Every email from {act} has an unsubscribe link.", { act: data.act }));
        form.append(label, input, send, note);
        input.addEventListener("input", () => { status.textContent = ""; });
        form.addEventListener("submit", async event => {
          event.preventDefault();
          const email = input.value.trim();
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.textContent = t("Enter a valid email address."); input.focus(); return; }
          send.disabled = true;
          try { data = { ...data, ...await api("/fans/join", { method: "POST", body: JSON.stringify({ ...source, email, language: language() }) }) }; draw(); }
          catch (error) { status.textContent = sorry(error); send.disabled = false; }
        });
        go.replaceWith(form); input.focus();
      });
      box.append(status);
    };
    draw();
    return box;
  }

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
  // ---- NEWS part 4: Sigmund writes it ($6.30 a newsletter; as many versions as the writer wants, 3 every 24 hours).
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
        if (ai.open || ai.paid > 0) {
          go.textContent = t(ai.open && ai.drafts > 0 ? "Make another version" : "Write it");
          go.disabled = ai.usesLeft <= 0;
          usesLine();
          if (!ai.open) panel.append(el("p", "ds-fan-join-note", t("You have a paid newsletter ready.")));
          panel.append(go, left, status);
        } else if (/[?&]ai-news=paid\b/.test(location.search) && !checked) {
          // Back from Stripe before the payment reached DanzStak: never offer to pay twice.
          go.textContent = t("Check again"); go.disabled = false;
          panel.append(el("p", "ds-fan-join-note", t("Your payment is still being confirmed. Try again in a moment.")), go, status);
        } else {
          const price = el("p", "ds-fan-join-note ds-fan-news-ai-price", t("{price} a newsletter ({base} + {fee} fee). Make as many versions of it as you want, 3 every 24 hours.", { price: money(ai.totalCents), base: money(ai.priceCents), fee: money(ai.feeCents) }));
          const rule = el("p", "ds-fan-join-note", t("No refund once Sigmund has written it. If you don't use it, the refund is the price minus Stripe's fee."));
          const disclaimer = el("p", "ds-fan-join-note", t(ai.disclaimer));
          go.textContent = t("Pay {price}", { price: money(ai.totalCents) }); go.disabled = false;
          panel.append(price, rule, disclaimer, go, status);
        }
      };
      note.addEventListener("input", () => { keep(forId, note.value); status.textContent = ""; });
      go.addEventListener("click", async () => {
        status.textContent = ""; delete status.dataset.tone;
        if (!(ai.open || ai.paid > 0) && /[?&]ai-news=paid\b/.test(location.search) && !checked) {
          go.disabled = true;
          try { const fresh = await api(`/fans/newsletter${forId ? `?for=${encodeURIComponent(forId)}` : ""}`); if (fresh.ai) ai = fresh.ai; } catch { /* try again */ }
          if (ai.open || ai.paid > 0) checked = true; else { checks += 1; if (checks >= 3) checked = true; }
          draw(); return;
        }
        if (!(ai.open || ai.paid > 0)) {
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
          ai = { ...ai, open: true, paid: ai.open ? ai.paid : Math.max(0, ai.paid - 1), drafts: ai.drafts + 1, usesLeft: made.usesLeft, nextAt: made.nextAt };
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

  // forId: the artist whose list it is, when a label, manager or agency writes for them (NEWS part 3).
  function writer(news, forId = "") {
    const target = forId ? { for: forId } : {};
    const part = el("div", "ds-fan-news");
    const info = el("p", "ds-fan-news-last", lastLine(news.last));
    const next = news.nextAt ? el("p", "ds-fan-news-last", t("Your next newsletter can go out {when}.", { when: when(news.nextAt) })) : null;
    if (info.textContent) part.append(info); if (next) part.append(next);
    if (!news.fans) { part.append(el("p", "ds-fan-news-last", t("When fans join, you can write to them here."))); return part; }
    if (news.nextAt) return part;
    const open = el("button", "ds-fan-join-go", forId && news.act ? t("Write to {act}'s fans", { act: news.act }) : t("Write to your fans")); open.type = "button";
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
      const note = el("p", "ds-fan-join-note", t("Plain text. Links work. Every email ends with the fan's own unsubscribe link."));
      const status = el("p", "ds-fan-join-status"); status.setAttribute("role", "status");
      const testButton = el("button", "ds-fan-join-quiet", t("Send me a test")); testButton.type = "button";
      const send = el("button", "ds-fan-join-go", t(news.fans === 1 ? "Send to 1 fan" : "Send to {count} fans", { count: news.fans })); send.type = "submit";
      const row = el("div", "ds-fan-news-row"); row.append(send, testButton);
      form.append(subjectLabel, subject, textLabel, text, counter, note, row, status);
      if (news.ai?.available) form.prepend(sigmundBox(news.ai, forId, draft => {
        subject.value = draft.subject; text.value = draft.text;
        counter.textContent = `${text.value.length} / ${TEXT_MAX}`; status.textContent = ""; if (armed) disarm();
      }));
      const words = () => ({ subject: subject.value.trim(), text: text.value.trim(), language: language(), ...target });
      const check = () => { const w = words(); delete status.dataset.tone; if (!w.subject) { status.textContent = t("Write a subject."); subject.focus(); return null; } if (!w.text) { status.textContent = t("Write your message."); text.focus(); return null; } return w; };
      let armed = false;
      const disarm = () => { armed = false; send.textContent = t(news.fans === 1 ? "Send to 1 fan" : "Send to {count} fans", { count: news.fans }); };
      for (const field of [subject, text]) field.addEventListener("input", () => { status.textContent = ""; delete status.dataset.tone; counter.textContent = `${text.value.length} / ${TEXT_MAX}`; if (armed) disarm(); });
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
          keep(forId, "");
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

  async function onEpk(detail) {
    const query = new URLSearchParams(location.search), id = query.get("id");
    if (!id || query.get("share") || query.get("outreach") || query.get("version") || detail?.bookingShare || detail?.private) return;
    if (document.querySelector(".ds-fan-join")) return;
    const source = { epk: id };
    let data, signedIn = true;
    try { data = await api(`/fans/me?epk=${encodeURIComponent(id)}`); }
    catch (error) {
      if (error.status !== 401) return; // no list for this page, or the server isn't there yet: draw nothing
      signedIn = false; data = { act: detail?.kit?.artistName || "", joined: false };
    }
    if (!data.act) return;
    const box = epkBlock(source, data, signedIn);
    const book = document.querySelector("#epkPreview .epk-lean-book"), pitch = document.querySelector("#epkPreview .lead");
    const after = book || pitch;
    if (after) after.after(box); else document.querySelector("#epkPreview")?.prepend(box);
  }
  // epk-lean.js draws the Book button on the same event: wait a frame so it is there.
  window.addEventListener("danzstak:epk-loaded", event => requestAnimationFrame(() => onEpk(event.detail)));
  if (window.danzstakEpkLoaded) requestAnimationFrame(() => onEpk(window.danzstakEpkLoaded));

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
