"use strict";
// Newsletters (NEWS part 3; owner 8 Dec 2026: "Invite by @username"). One page for both sides:
// - An artist writes to their own list and chooses who else may send for them: a label, manager or agency added by
//   its @username, taken off any time.
// - A label, manager or agency sees the artists that added it and writes to each artist's list, in that artist's name.
// The writer is fan-join.js's window.danzstakNewsWriter; the EPK no longer carries it (owner 9 Dec). Counts only, never an address.
(() => {
  const API = "https://api.danzstak.com";
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const byId = id => document.getElementById(id);
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text != null) node.textContent = text; return node; };
  async function api(path, options = {}) {
    const response = await fetch(API + path, { credentials: "include", cache: "no-store", ...options, ...(options.body ? { headers: { "Content-Type": "application/json" } } : {}) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw Object.assign(new Error(data.error || ""), { status: response.status });
    return data;
  }
  const sorry = error => window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || error?.message || t("That didn't go through. Try again in a moment.");
  const main = byId("newsMain"), status = byId("newsStatus");

  // A button that asks once more before it acts (taking someone off can't be undone without adding them again).
  function twoTap(label, again, act) {
    const button = el("button", "ds-btn ds-btn--quiet news__small", label); button.type = "button";
    let armed = false;
    button.addEventListener("click", async () => {
      if (!armed) { armed = true; button.textContent = again; return; }
      button.disabled = true;
      try { await act(); } catch (error) { status.textContent = sorry(error); button.disabled = false; armed = false; button.textContent = label; }
    });
    return button;
  }

  // NEWS-DASHBOARD (task 45): each newsletter sent to a list, newest first, with what it did. Counts only, never who.
  const day = iso => { try { return new Date(iso).toLocaleDateString(document.documentElement.lang || undefined, { day: "numeric", month: "short", year: "numeric" }); } catch { return ""; } };
  const TAP_WORDS = { track: "Track", video: "Video", button: "Button", epk: "EPK", link: "Link" };
  function pastCard(news) {
    const card = el("article", "news__past");
    const head = el("div", "news__past-head"), subject = el("h3", "news__past-subject", news.subject); subject.dataset.noTranslate = "";
    head.append(subject);
    if (news.mix) head.append(el("span", "news__past-tag", t("In Mix")));
    const meta = [day(news.createdAt), news.issue ? t("Issue {n}", { n: news.issue }) : "", news.byName ? t("Sent by {name}.", { name: news.byName }) : ""].filter(Boolean).join(" · ");
    card.append(head, el("p", "news__past-meta", meta));
    const stats = el("dl", "news__stats");
    const stat = (label, value) => { const box = el("div", "news__stat"); box.append(el("dt", "", label), el("dd", "", String(value))); stats.append(box); };
    stat(t("Sent to"), news.total ? t("{sent} of {total}", { sent: news.sent, total: news.total }) : news.sent);
    stat(t("Opened"), news.opens); stat(t("Taps"), news.tapped); stat(t("Unsubscribed"), news.unsubs);
    stat(t("Bounced"), news.bounced); stat(t("Spam reports"), news.complained);
    card.append(stats);
    if (news.taps?.length) {
      const more = el("details", "news__taps"), summary = el("summary", "", t("Taps on each link")), list = el("ul", "news__tap-list");
      for (const tap of news.taps) {
        const row = el("li", "news__tap"), what = el("span", "news__tap-what");
        what.append(el("span", "news__tap-kind", t(TAP_WORDS[tap.kind] || "Link")));
        if (tap.label) { const label = el("span", "news__tap-label", tap.label); label.dataset.noTranslate = ""; what.append(label); }
        row.append(what, el("span", "news__tap-count", String(tap.count))); list.append(row);
      }
      more.append(summary, list); card.append(more);
    }
    return card;
  }
  function historyBlock(forId = "") {
    const block = el("section", "news__block news__history"), titleId = `newsHistoryTitle${forId ? "-" + forId.slice(0, 8) : ""}`;
    const title = el(forId ? "h3" : "h2", "news__title", t("Your newsletters")); title.id = titleId; block.setAttribute("aria-labelledby", titleId);
    if (forId) title.textContent = t("Newsletters sent");
    const slot = el("div", "news__past-list", "…");
    block.append(title, slot);
    api(`/fans/newsletter/history${forId ? `?for=${encodeURIComponent(forId)}` : ""}`).then(data => {
      const list = data.newsletters || [];
      if (!list.length) { slot.replaceChildren(el("p", "news__note", t("Your sent newsletters show here, with how many opened them and tapped their links."))); return; }
      slot.replaceChildren(...list.map(pastCard), el("p", "news__note news__fine", t("Opens are a guide: some mail apps load pictures by themselves, and that counts as an open. Opens and taps are counted, never who.")));
    }).catch(error => { slot.textContent = sorry(error); });
    return block;
  }

  function sendersBlock(data) {
    const block = el("section", "news__block"); block.setAttribute("aria-labelledby", "newsSendersTitle");
    const title = el("h2", "news__title", t("Who can send for you")); title.id = "newsSendersTitle";
    block.append(title, el("p", "news__note", t("A label, manager or agency you add writes to your list in your name. You see who sent each newsletter, and you can take them off any time.")));
    const list = el("ul", "news__list");
    for (const sender of data.senders) {
      const row = el("li", "news__row"), who = el("div", "news__who");
      who.append(el("span", "news__name", sender.name || `@${sender.handle}`));
      if (sender.handle) who.append(el("span", "news__handle", `@${sender.handle}`));
      row.append(who, twoTap(t("Take off"), t("Tap again to take off"), async () => draw(await api("/fans/senders", { method: "POST", body: JSON.stringify({ remove: sender.userId }) }))));
      list.append(row);
    }
    if (data.senders.length) block.append(list);
    if (data.senders.length < data.maxSenders) {
      const form = el("form", "news__add"); form.noValidate = true;
      const label = el("label", "news__label", t("Add by @username")), input = el("input", "news__input");
      Object.assign(input, { id: "newsAddHandle", type: "text", autocomplete: "off", autocapitalize: "none", spellcheck: false, maxLength: 25, placeholder: "@username" }); label.htmlFor = input.id;
      const add = el("button", "ds-btn ds-btn--go news__go", t("Add")); add.type = "submit";
      const line = el("div", "news__add-row"); line.append(input, add);
      form.append(label, line);
      form.addEventListener("submit", async event => {
        event.preventDefault();
        const handle = input.value.trim().replace(/^@+/, "");
        if (!/^[A-Za-z0-9._]{2,24}$/.test(handle)) { status.textContent = t("Type their @username."); input.focus(); return; }
        add.disabled = true; status.textContent = "";
        try { draw(await api("/fans/senders", { method: "POST", body: JSON.stringify({ add: handle }) })); byId("newsAddHandle")?.focus(); }
        catch (error) { status.textContent = sorry(error); add.disabled = false; }
      });
      block.append(form);
    }
    return block;
  }

  function artistCard(artist) {
    const card = el("article", "news__card"); card.setAttribute("aria-label", artist.act || t("An artist"));
    card.append(el("h3", "news__act", artist.act || t("An artist")));
    const slot = el("div", "news__writer ds-fan-join", "…"); card.append(slot);
    api(`/fans/newsletter?for=${encodeURIComponent(artist.artistId)}`)
      .then(news => slot.replaceChildren(window.danzstakNewsWriter({ ...news, act: news.act || artist.act }, artist.artistId)))
      .catch(error => { slot.textContent = sorry(error); });
    card.append(historyBlock(artist.artistId));
    card.append(twoTap(t("Stop sending for {act}", { act: artist.act || t("this artist") }), t("Tap again to stop"), async () => draw(await api("/fans/senders", { method: "POST", body: JSON.stringify({ leave: artist.artistId }) }))));
    return card;
  }

  function draw(data) {
    status.textContent = "";
    const parts = [];
    if (data.artist) {
      const own = el("section", "news__block"); own.setAttribute("aria-labelledby", "newsOwnTitle");
      const title = el("h2", "news__title", t("Your list")); title.id = "newsOwnTitle";
      const slot = el("div", "news__writer ds-fan-join", "…");
      own.append(title, slot);
      api("/fans/newsletter").then(news => slot.replaceChildren(window.danzstakNewsWriter(news))).catch(error => { slot.textContent = sorry(error); });
      // The count moved here from the EPK (owner 9 Dec: the EPK goes to bookers; the list is the artist's own).
      const count = el("p", "news__count");
      api("/fans/count").then(c => { if (typeof c?.fans !== "number") return; count.textContent = t(c.fans === 1 ? "1 fan on your list" : "{count} fans on your list", { count: c.fans }) + (c.thisWeek ? " · " + t(c.thisWeek === 1 ? "1 new this week" : "{count} new this week", { count: c.thisWeek }) : ""); title.after(count); }).catch(() => {});
      parts.push(own, historyBlock(), sendersBlock(data));
    }
    if (data.sendsFor.length) {
      const theirs = el("section", "news__block"); theirs.setAttribute("aria-labelledby", "newsForTitle");
      const title = el("h2", "news__title", t("Artists you send for")); title.id = "newsForTitle";
      theirs.append(title, el("p", "news__note", t("Up to {count} artists, free. Each newsletter goes to that artist's list, in their name.", { count: data.freeArtists })));
      for (const artist of data.sendsFor) theirs.append(artistCard(artist));
      parts.push(theirs);
    }
    if (!data.artist && !data.sendsFor.length) {
      const empty = el("section", "news__block");
      empty.append(el("p", "news__note", t("When an artist adds your @username, you can write to their fans here.")));
      const make = el("a", "ds-btn ds-btn--go news__go", t("Make your EPK to start your own list")); make.href = "epk.html";
      empty.append(make);
      parts.push(empty);
    }
    main.replaceChildren(...parts, status);
    // Back from Stripe (NEWS part 4): say where Sigmund is, once.
    const paid = new URLSearchParams(location.search).get("ai-news");
    if (paid && !draw.told) { draw.told = true; status.textContent = t(paid === "paid" ? "Paid. Tap Write to your fans, then Let Sigmund write it." : "Payment cancelled. Nothing was charged."); }
  }

  function start() {
    document.title = `${t("Newsletters")} | DanzStak`;
    byId("newsTitle").textContent = t("Newsletters");
    byId("newsBack").setAttribute("aria-label", t("Back to Mix"));
    byId("newsSignInText").textContent = t("Sign in to write to your fans.");
    byId("newsSignal").textContent = t("The Signal: publish your news");
    byId("newsSignIn").textContent = t("Log In");
    api("/fans/senders").then(draw).catch(error => {
      if (error.status === 401) { byId("newsSignedOut").hidden = false; main.replaceChildren(byId("newsSignedOut")); return; }
      status.textContent = sorry(error);
    });
  }
  // i18n.js loads deferred too; wait for it so every word is in the member's language.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
