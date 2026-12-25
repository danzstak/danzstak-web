"use strict";
// "Write it with AI" on Edit profile (task 19, queue 5b2; server in ai-profile.mjs). A single row under the title;
// the price ($6.30) shows only until bought. A few quick questions draft the bio, the "More profile details"
// fields and @username ideas; "Use this" fills the editor and the member checks every word and saves it themselves.
// Nothing is saved or published here. Without the key: "AI coming soon". Shares the sheet styles in epk-ai.css.
(() => {
  const api = "https://api.danzstak.com";
  const t = value => window.danzstakTranslate?.(value) || value;
  const money = cents => new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(cents / 100);
  const el = (tag, className = "", textValue = "") => { const node = document.createElement(tag); if (className) node.className = className; if (textValue) node.textContent = t(textValue); return node; };
  const button = (label, kind = "primary", type = "button") => { const node = el("button", `ds-btn-${kind}`, label); node.type = type; return node; };
  const ROLES = [["band", "I play in a band"], ["dj", "DJ"], ["solo", "Solo artist"], ["producer", "Producer"], ["fan", "Music fan"], ["promoter", "Promoter"], ["record-shop", "Record shop"], ["venue", "Venue"], ["crew", "Stage or production crew"]];
  const SPARKLE = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path fill="currentColor" d="M10 2l1.8 5.2L17 9l-5.2 1.8L10 16l-1.8-5.2L3 9l5.2-1.8zM18 13l1 2.8 2.8 1.2-2.8 1-1 3-1-3-2.8-1 2.8-1.2z"/></svg>';
  // What Sigmund says when a screen opens in his panel; any other screen is announced by its own title.
  const HIS_LINES = { "A few quick questions": "Tell me a little and I'll write your profile on the page.", "Pay for Write it with AI": "This part is yours. Tap Pay when you're ready and I'll carry on when you're back." };
  let state = null, sheet = null, pushed = false, lastDraft = null, download = [], listening = false;
  // Owner 2026-11-30: "I paid 2 times and still it comes back to an empty profile" / "Should only need to pay 1 time".
  // After Stripe the app said nothing while the unlock was on its way, and offered to charge again. Now it says the
  // payment arrived, keeps looking, and for 30 minutes after a payment never opens the pay screen a second time.
  const PAID_KEY = "danzstak_ai_profile_paid_at", PAID_HOLD_MS = 30 * 60 * 1000;
  const paidRecently = () => { try { const at = Number(localStorage.getItem(PAID_KEY)); return at > 0 && Date.now() - at < PAID_HOLD_MS; } catch { return false; } };
  const rememberPaid = on => { try { if (on) localStorage.setItem(PAID_KEY, String(Date.now())); else localStorage.removeItem(PAID_KEY); } catch { /* private window */ } };
  const say = text => { const status = document.getElementById("profileAiStatus"); if (status) { status.hidden = !text; status.textContent = text ? t(text) : ""; } };
  const UNLOCKING = "Payment received. Unlocking Write it with AI…";
  const STILL_UNLOCKING = "Your payment arrived and is still unlocking. You won't be asked to pay again. Try Write it with AI in a minute.";
  let watching = false;
  async function waitForUnlock(tries = 40) {
    if (watching) return state?.owned === true;
    watching = true;
    try {
      for (let i = 0; i < tries; i++) { if (await loadState() && state.owned) { rememberPaid(false); return true; } await new Promise(done => setTimeout(done, 1500)); }
      return false;
    } finally { watching = false; }
  }
  async function rowTapped() {
    if (state?.owned) { rememberPaid(false); return openSheet("ask"); }
    if (!paidRecently()) return openSheet("start");
    say(UNLOCKING);
    if (await waitForUnlock(8)) { say(""); return openSheet("ask"); }
    say(STILL_UNLOCKING);
  }

  async function call(path, options = {}) {
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000);
    try {
      const response = await fetch(`${api}${path}`, { credentials: "include", cache: "no-store", signal: controller.signal, ...options, headers: options.body ? { "content-type": "application/json" } : undefined });
      return { ok: response.ok, status: response.status, data: await response.json().catch(() => ({})) };
    } catch { return { ok: false, status: 0, data: { error: "You're offline or the connection dropped. Try again." } }; } finally { clearTimeout(timer); }
  }
  const post = (path, body = {}) => call(path, { method: "POST", body: JSON.stringify(body) });
  const panel = () => document.querySelector(".edit-profile-panel");

  // ---------- the row under "Edit your profile" ----------
  function mountRow() {
    const form = panel(); if (!form || form.querySelector("#profileAiRow")) return;
    const row = button("", "tonal"); row.id = "profileAiRow"; row.className = "ds-btn-tonal profile-ai-row";
    row.innerHTML = `${SPARKLE}<span class="profile-ai-label"></span><span class="profile-ai-price"></span>`;
    row.addEventListener("click", () => { void rowTapped(); });
    const status = el("p", "profile-ai-status"); status.id = "profileAiStatus"; status.setAttribute("role", "status"); status.hidden = true;
    // Right under the title: below the Edit profile screen's top bar when it has one (#547), else below the heading.
    (form.querySelector(".edit-screen-bar") || form.querySelector("h2"))?.after(row, status);
    renderRow();
  }
  function renderRow() {
    const row = document.getElementById("profileAiRow"); if (!row || !state) return;
    const label = row.querySelector(".profile-ai-label"), price = row.querySelector(".profile-ai-price");
    row.disabled = !state.available;
    label.textContent = t(state.available ? "Write it with AI" : "AI coming soon");
    price.textContent = state.available && !state.owned && !paidRecently() ? money(state.totalCents) : "";
    row.setAttribute("aria-label", [label.textContent, price.textContent].filter(Boolean).join(", "));
  }
  async function loadState() {
    const res = await call("/profile/ai");
    if (!res.ok) return false;
    state = res.data; renderRow(); return true;
  }

  // ---------- the sheet ----------
  function openSheet(screen) {
    if (!state?.available) return;
    const builds = window.danzstakSigmundBuilds, his = Boolean(builds?.can(state));
    if (sheet && Boolean(sheet.sigmund) !== his && !sheet.open) { sheet.remove(); sheet = null; }
    if (!sheet) {
      sheet = his ? builds.sheet("epk-ai-sheet profile-ai-sheet") : el("dialog", "epk-ai-sheet profile-ai-sheet"); sheet.setAttribute("aria-labelledby", "profileAiTitle");
      const head = el("div", "epk-ai-head"), title = el("h2", "", "Write it with AI"); title.id = "profileAiTitle";
      const close = button("", "icon"); close.className = "ds-btn-icon epk-ai-close"; close.setAttribute("aria-label", t("Close"));
      close.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="currentColor" d="M18.3 5.7 12 12l6.3 6.3-1.4 1.4L12 13.4l-6.3 6.3-1.4-1.4L10.6 12 4.3 5.7l1.4-1.4L12 10.6l6.3-6.3z"/></svg>';
      close.addEventListener("click", () => closeSheet(false));
      head.append(title, close); sheet.append(head, el("div", "epk-ai-body"));
      // A file picker the member backs out of sends its own "cancel" up here: only the sheet's own one (Escape, Back) closes it.
      sheet.addEventListener("cancel", event => { if (event.target !== sheet) return; event.preventDefault(); closeSheet(false); });
      if (!his) document.body.append(sheet);
      if (!listening) { listening = true; for (const type of ["popstate", "danzstak:sigmund-closed"]) window.addEventListener(type, () => { if (sheet?.open) closeSheet(true); }); }
    }
    if (!sheet.open) {
      sheet.showModal();
      // Device Back closes the sheet and stays on Edit profile. (His panel has its own Back step.)
      if (!his) try { history.pushState({ profileAiSheet: true }, ""); pushed = true; } catch { pushed = false; }
    }
    ({ start: screenStart, pay: screenPay, ask: screenAsk, result: screenResult })[screen]?.();
  }
  function closeSheet(fromHistory) {
    if (!sheet?.open) return;
    sheet.close();
    if (!fromHistory && pushed) history.back();
    pushed = false;
    // Posts came in and no draft is waiting for Save: show them now.
    if (imported && !filled) { setTimeout(() => location.reload(), 250); return; }
    document.getElementById("profileAiRow")?.focus();
  }
  function body(titleText, ...nodes) {
    const box = sheet.querySelector(".epk-ai-body"); box.replaceChildren();
    sheet.querySelector("#profileAiTitle").textContent = t(titleText);
    if (sheet.sigmund && titleText) window.danzstakSigmundBuilds.say(HIS_LINES[titleText] || titleText);
    box.append(...nodes.filter(Boolean)); box.scrollTop = 0;
  }
  const note = (value, className = "epk-ai-note") => el("p", className, value);
  const statusLine = () => { const p = el("p", "epk-ai-status"); p.setAttribute("role", "status"); p.setAttribute("aria-live", "polite"); return p; };
  const actions = (...buttons) => { const row = el("div", "epk-ai-actions"); row.append(...buttons); return row; };
  const refundRule = () => note("No refund once a draft is made. If you don't use it, the refund is the price minus Stripe's fee.");

  function screenStart() {
    const list = el("ul", "epk-ai-included");
    for (const item of ["A bio, profile details and @username ideas from your answers and your EPK", "Redraft as often as you like, up to 5 a day", "You check every word and save it yourself"]) list.append(el("li", "", item));
    const price = el("p", "epk-ai-total", money(state.totalCents));
    price.append(el("small", "", ` (${money(state.priceCents)} + ${money(state.feeCents)} ${t("fee")})`));
    const go = button("Continue"); go.addEventListener("click", screenPay);
    body("Write it with AI", list, price, refundRule(), note(state.disclaimer, "epk-ai-disclaimer"), actions(go));
    go.focus();
  }
  function screenPay() {
    const bill = el("dl", "epk-ai-bill");
    for (const [label, cents] of [["AI profile", state.priceCents], ["DanzStak fee", state.feeCents], ["Total", state.totalCents]]) bill.append(el("dt", "", label), Object.assign(el("dd"), { textContent: money(cents) }));
    const status = statusLine(), pay = button(`${t("Pay")} ${money(state.totalCents)}`);
    pay.addEventListener("click", async () => {
      pay.disabled = true; status.textContent = t("Opening secure checkout…");
      const res = await post("/tour-manager/ai-epk/checkout", { kind: "profile" });
      if (res.ok && /^https:\/\/checkout\.stripe\.com\//.test(res.data.checkoutUrl || "")) { location.assign(res.data.checkoutUrl); return; }
      pay.disabled = false; status.textContent = t(res.data.error || "Checkout couldn't start. Try again.");
    });
    body("Pay for Write it with AI", bill, refundRule(), note(state.disclaimer, "epk-ai-disclaimer"), status, actions(pay));
  }

  // A few quick questions (spec: what you do, scene/genres, city, one line about you, links).
  function screenAsk() {
    const form = el("form", "epk-ai-form"), editor = panel();
    const field = (labelText, input) => { const label = el("label", "", labelText); label.append(input); return label; };
    const role = el("select"); role.name = "role";
    role.append(Object.assign(el("option", "", "Choose one"), { value: "" }));
    for (const [value, label] of ROLES) role.append(Object.assign(el("option", "", label), { value }));
    const genres = Object.assign(el("input"), { name: "genres", maxLength: 120, placeholder: t("punk, metal, techno…") });
    const city = Object.assign(el("input"), { name: "city", maxLength: 80, value: editor?.elements.location?.value || "" });
    const oneLine = Object.assign(el("input"), { name: "oneLine", maxLength: 200 });
    const links = Object.assign(el("textarea"), { name: "links", rows: 3, value: editor?.elements.website?.value ? (window.danzstakNormalizeUserUrl?.(editor.elements.website.value) || "") : "", placeholder: "https://" });
    // Their own Facebook download (owner 2026-12-03): read on this device; the AI picks what fits a profile from it.
    let social = null;
    // Owner 2026-12-23 ("it's there but does not show. I did it 2 times"): this download only writes the words. Say so, and
    // hand the same files to the import that brings the posts, photos and videos.
    const bring = el("div", "profile-ai-bring"), bringGo = button("Bring in my posts and photos");
    bring.hidden = true; bring.append(note("This writes your words only. Your posts, photos and videos come in separately."), bringGo);
    bringGo.addEventListener("click", () => openImport(bringGo));
    const fb = el("div", "epk-ai-social"), fbPick = button("Add my Facebook download", "tonal"), fbNote = el("p", "epk-ai-note");
    const fbInput = Object.assign(el("input"), { type: "file", accept: ".zip,.json,application/zip,application/x-zip-compressed,application/json,application/octet-stream", multiple: true, hidden: true });
    fbNote.textContent = t("Optional. The AI picks what fits your profile from your own posts and events, and leaves your private life out. Read on this device; the download is never uploaded.");
    fb.append(fbPick, fbInput, fbNote, bring, el("p", "epk-ai-note", `${t("Each file must be smaller than 2 GB.")} ${t("Ask Facebook for 3 to 5 years of data. If you post a lot, choose fewer years.")}`));
    fbPick.addEventListener("click", () => fbInput.click());
    fbInput.addEventListener("change", async () => {
      const files = [...fbInput.files]; fbInput.value = "";
      if (!files.length) return;
      fbPick.disabled = true;
      try {
        // The reader and its progress lines' translations load only when a download is picked.
        const load = src => new Promise((done, fail) => { const s = document.createElement("script"); s.src = src; s.onload = done; s.onerror = fail; document.head.append(s); });
        if (!window.danzstakEpkFacebook?.scanDownload) await Promise.all([load("assets/epk-facebook.js?v=28"), document.querySelector('script[src*="i18n-music.js"]') ? null : load("assets/i18n-music.js?v=92").catch(() => {})]);
        social = await window.danzstakEpkFacebook.scanDownload(files, line => { fbNote.textContent = line; });
        if (social) {
          download = files; bring.hidden = false;
          fbNote.textContent = t("Facebook download read: {posts} posts, {events} events.").replace("{posts}", social.posts).replace("{events}", social.events.length);
          fbPick.textContent = t("Facebook download added ✓");
          if (!city.value.trim()) city.value = social.profile?.city || social.profile?.hometown || "";
        }
      } catch { fbNote.textContent = t("That download couldn't be read. Pick the .zip files Facebook sent."); }
      finally { fbPick.disabled = false; }
    });
    const status = statusLine(), go = button("Draft it with AI", "primary", "submit");
    // 3 drafts every 24 hours (owner 2026-12-07): how many are left, or when the next one opens.
    const leftText = () => state.draftsLeftToday > 0 ? t(state.draftsLeftToday === 1 ? "1 of 3 drafts left" : "{n} of 3 drafts left").replace("{n}", state.draftsLeftToday) : t(window.danzstakAiWait(state.nextDraftAt));
    const left = note(leftText()), wait = () => { go.disabled = !(state.draftsLeftToday > 0); }; wait(); // none left: the line says when, once
    form.append(fb, field("What do you do?", role), field("Scene or genres", genres), field("City", city), field("One line about you", oneLine), field("Your links (one per line)", links),
      note("Your answers, your EPK text and what's read from your Facebook download are sent to our AI provider to write the draft. They are never used to train AI."), left, status, actions(go));
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const answers = { role: role.value, genres: genres.value.trim(), city: city.value.trim(), oneLine: oneLine.value.trim(), links: links.value.split(/\s+/).filter(Boolean) };
      if (!answers.role && !answers.oneLine && !social) { status.textContent = t("Tell us what you do, or one line about you, or add your Facebook download."); role.focus(); return; }
      go.disabled = true; status.textContent = t("Writing your profile…");
      const asLinks = list => list.map(link => ({ url: link.url, title: link.title || "" }));
      const res = await post("/profile/ai/draft", { answers, ...(social ? { social: { digest: social.digest, music: asLinks(social.music), video: asLinks(social.video), other: asLinks(social.other || []) } } : {}) });
      go.disabled = false;
      if (res.status === 402) { state.owned = false; renderRow(); return screenStart(); }
      if (!res.ok) {
        if (Number.isInteger(res.data.draftsLeftToday)) { state.draftsLeftToday = res.data.draftsLeftToday; state.nextDraftAt = res.data.nextDraftAt || state.nextDraftAt; left.textContent = leftText(); wait(); }
        status.textContent = res.status === 429 && go.disabled ? "" : t(res.data.error || "Something went wrong. Try again."); return;
      }
      lastDraft = res.data.draft; state.draftsLeftToday = res.data.draftsLeftToday; state.nextDraftAt = res.data.nextDraftAt || "";
      if (sheet?.sigmund && res.data.plan) { void sigmundWrites(res.data.plan); return; }
      screenResult();
    });
    if (download.length && !imported) bring.hidden = false;
    body("A few quick questions", form);
    role.focus({ preventScroll: Boolean(sheet.sigmund) });
  }

  // Sigmund writes the draft into the editor himself; then the @username ideas wait in his panel for the member's tap.
  async function sigmundWrites(plan) {
    sheet.close();
    const result = await window.danzstakSigmundBuilds.work(plan);
    if (!result) { sheet.showModal(); screenResult(); return; }
    if (result.stopped || !document.querySelector(".sigmund-work")) return;
    filled = true;
    const d = lastDraft, box = el("div", "epk-ai-form"), chips = el("div", "epk-ai-chips");
    for (const handle of d.handles || []) {
      const chip = button(`@${handle}`, "tonal"); chip.setAttribute("aria-pressed", "false");
      chip.addEventListener("click", () => { putHandle(handle); chips.querySelectorAll("button").forEach(node => node.setAttribute("aria-pressed", String(node === chip))); });
      chips.append(chip);
    }
    if (chips.children.length) box.append(note("@username ideas"), chips);
    if (Array.isArray(d.picked) && d.picked.length) { box.append(note("Picked from your Facebook download")); const ul = el("ul"); for (const item of d.picked) ul.append(Object.assign(el("li"), { textContent: item })); box.append(ul); }
    if (download.length && !imported) { const go = button("Bring in my posts and photos", "tonal"); go.addEventListener("click", () => openImport(go)); box.append(go); }
    box.append(note(state.disclaimer, "epk-ai-disclaimer"));
    sheet.showModal(); body("", box);
  }
  function screenResult() {
    const d = lastDraft, list = el("dl", "profile-ai-draft");
    for (const [label, value] of [["Bio", d.bio], ["Your story", d.story], ["Location", d.location], ["Work", d.work], ["Website", d.website]]) if (value) list.append(el("dt", "", label), Object.assign(el("dd"), { textContent: value }));
    const handles = el("div", "epk-ai-chips"); let picked = "";
    if (d.handles.length) {
      list.append(el("dt", "", "@username ideas"), Object.assign(el("dd"), {}));
      for (const handle of d.handles) {
        const chip = button(`@${handle}`, "tonal"); chip.setAttribute("aria-pressed", "false");
        chip.addEventListener("click", () => { picked = picked === handle ? "" : handle; handles.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.textContent === `@${picked}`))); });
        handles.append(chip);
      }
      list.lastChild.append(handles);
    }
    // What the AI took from the Facebook download, so the member sees what it picked.
    let fromFacebook = null;
    if (Array.isArray(d.picked) && d.picked.length) {
      fromFacebook = el("div", "profile-ai-picked"); fromFacebook.append(el("p", "epk-ai-note", "Picked from your Facebook download"));
      const ul = el("ul"); for (const item of d.picked) ul.append(Object.assign(el("li"), { textContent: item })); fromFacebook.append(ul);
    }
    const use = button("Use this"), again = button("Redraft", "text");
    again.disabled = state.draftsLeftToday < 1;
    again.addEventListener("click", screenAsk);
    use.addEventListener("click", () => { fill(d, picked); closeSheet(false); });
    body("Your AI draft", note("Check every word. Nothing is saved until you tap Save."), note(state.disclaimer, "epk-ai-disclaimer"), fromFacebook, list, actions(again, use));
    use.focus();
  }

  // The Facebook import with the files already picked. An unsaved draft stays as it is; the page shows the new posts after Save.
  let imported = false, filled = false;
  function openImport(from) {
    window.openDanzStakFacebookImport?.(from, { files: download, done: () => {
      imported = true;
      const line = sheet?.open && sheet.querySelector(".profile-ai-bring .epk-ai-note");
      if (line) { line.textContent = t("Your posts are in. They show on your profile when you close this."); from.hidden = true; }
      else say("Your posts are in. Tap Save to keep your words and see them on your profile.");
    } });
  }
  window.addEventListener("danzstak:profile-saved", () => { if (imported) location.reload(); });

  function putHandle(handle) {
    const form = panel(), input = form?.elements.handle; if (!input) return;
    input.value = handle; input.dispatchEvent(new Event("input", { bubbles: true })); form.querySelector(".profile-username")?.setAttribute("open", "");
  }
  // Fill the editor; the member reviews and saves (never auto-saved).
  function fill(d, handle) {
    const form = panel(); if (!form) return;
    filled = true;
    const set = (name, value) => { if (value && form.elements[name]) { form.elements[name].value = value; form.elements[name].dispatchEvent(new Event("input", { bubbles: true })); } };
    if (!form.elements.story?.value.trim()) set("story", d.story); // never over the member's own story
    set("bio", d.bio); set("location", d.location); set("work", d.work); set("website", d.website);
    if (handle) putHandle(handle);
    form.elements.bio?.closest("details")?.setAttribute("open", "");
    const status = document.getElementById("profileAiStatus");
    if (status) {
      status.hidden = false; status.textContent = t("AI draft filled in. Check every word, then Save.");
      if (download.length && !imported) { const go = button("Bring in my posts and photos", "tonal"); go.classList.add("profile-ai-bring-row"); go.addEventListener("click", () => openImport(go)); status.append(go); }
    }
    form.elements.bio?.focus();
  }

  // ---------- start ----------
  function watchPanel() {
    const form = panel(); if (!form) return false;
    const opened = async () => { if (form.hidden) return; mountRow(); if (!state) await loadState(); };
    new MutationObserver(opened).observe(form, { attributes: true, attributeFilter: ["hidden"] });
    opened();
    return true;
  }
  async function start() {
    if (!watchPanel()) { const wait = new MutationObserver(() => { if (watchPanel()) wait.disconnect(); }); wait.observe(document.body, { childList: true, subtree: true }); setTimeout(() => wait.disconnect(), 10000); }
    const params = new URLSearchParams(location.search);
    if (params.get("ai-profile") === "paid") {
      // Back from Stripe: open Edit profile and the questions once the webhook has granted it.
      try { history.replaceState(history.state, "", location.pathname); } catch {}
      rememberPaid(true);
      // Say so at once: open Edit profile with the line under the row, then open the questions the moment it unlocks.
      await openEditor();
      mountRow(); renderRow(); say(UNLOCKING);
      if (await waitForUnlock()) { say(""); renderRow(); openSheet("ask"); } else { renderRow(); say(STILL_UNLOCKING); }
    }
  }
  // Opens Edit profile once the profile itself is here: opened sooner, its boxes would be empty and a Save could blank the name.
  async function openEditor() {
    for (let tries = 0; tries < 40 && (!panel() || panel().hidden); tries++) {
      const edit = document.querySelector('button[data-icon="edit"]:not([hidden])');
      if (edit && window.danzstakCurrentProfile?.cloudProfile) edit.click();
      if (tries === 12 && /[?&](id|member|user|u)=/.test(location.search)) return; // someone else's profile has no Edit
      await new Promise(done => setTimeout(done, 250));
    }
  }
  // "You drive": open Edit profile, then the questions (or the price, until it's bought).
  async function drive() {
    await openEditor();
    // Someone else's profile: go to your own.
    if (!panel() || panel().hidden) { if (/[?&](id|member|user|u)=/.test(location.search)) location.assign("/profile.html?sigmund=drive"); return; }
    mountRow(); if (!state && !await loadState()) return;
    renderRow(); if (state.available) await rowTapped();
  }
  window.danzstakSigmundBuilds?.offer("profile", () => { void drive(); });
  window.danzstakProfileAi = { fill, openEditor, editing: () => Boolean(panel() && !panel().hidden) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
