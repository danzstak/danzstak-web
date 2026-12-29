"use strict";
// Setting Sigmund up, the nine screens (docs/tasks/89-sigmund-server-setup.md). One file for the phone page and the laptop's window: the server says which screen
// it is, this draws it and hands back one answer. What somebody is typing stays until the screen changes. Everything goes on the screen as text.
(root => {
  const { t, lang, el, button, time } = root.sigmundServer, FIELDS = ["band", "town", "sound", "members", "latest", "email", "bio", "links", "videos"], LONG = { members: 3, bio: 4, links: 4, videos: 3 };
  const date = iso => { const at = new Date(`${iso}T12:00:00`); return Number.isFinite(at.getTime()) ? new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(at) : ""; }, month = iso => { const at = new Date(`${iso}T12:00:00`); return Number.isFinite(at.getTime()) ? new Intl.DateTimeFormat(lang, { month: "long", year: "numeric" }).format(at) : ""; };
  const host = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } }, out = (url, text) => { const link = el("a", "srv-link", text); Object.assign(link, { href: url, target: "_blank", rel: "noopener noreferrer" }); return link; };
  const row = (name, value, state = "") => { const box = el("li"); box.append(el("span", "", name), el("span", `srv-mono ${state}`.trim(), value)); return box; };
  const planList = plan => { const box = el("ul", "srv-list"); for (const one of plan || []) { const words = t(`p_${one.kind}`, { name: one.name || "" }); if (!words) continue; const line = el("li"); if (one.kind === "show") line.append(el("time", "srv-mono", date(one.at))); line.append(el("span", "", words)); box.append(line); } return box; };

  // Each screen: what it says and its buttons. `send` hands the answer over; the next screen comes from the server.
  const SCREENS = {
    1: (now, { send, phone }) => {
      const form = field("s1i", { value: now.name, maxLength: 80, autocomplete: "off" }, value => send("name", value), t("next")); return [...(phone ? [el("p", "srv-mono", t("nextBand"))] : []), el("h1", "srv-long", t("s1h")), el("p", "srv-line", t("s1p")), form];
    },
    2: (now, { send, phone }) => {
      if (now.paste) return [el("h1", "srv-long", t("s2paste")), el("p", "srv-line", t(now.paste === "more" ? "s2more" : "s2none")), field("s2link", { type: "url", inputMode: "url", maxLength: 400, autocomplete: "off", placeholder: "https://" }, value => send("link", value), t("s2look")), back(send)];
      const { card } = now, box = el("div", "srv-card"), facts = el("ul", "srv-list"); box.append(el("p", "srv-mono", card.site), el("p", "srv-big", card.name));
      for (const [name, value] of [["f_town", card.place], ["f_sound", card.genre], ["s2latest", card.latest && [card.latest.title, t(`k_${card.latest.kind}`), month(card.latest.date)].filter(Boolean).join(", ")], ["r_music", card.count || ""], ["s2mixes", card.mixes || ""]]) if (value) facts.append(row(t(name), String(value)));
      box.append(facts, phone ? out(card.url, t("s2open")) : el("p", "srv-mono", host(card.url))); return [el("h1", "srv-long", t(now.again ? "s2h2" : "s2h")), el("p", "srv-line", t(now.again ? "s2p2" : "s2p")), box, pair(button(t("yes"), "srv-btn--go", () => send("yes")), button(t("no"), "", () => send("no"))), back(send)];
    },
    3: (now, { send }) => {
      const rows = el("ul", "srv-list"), reading = now.rows.findIndex(one => one.n === undefined); now.rows.forEach((one, n) => rows.append(row(t(`r_${one.kind}`), one.failed ? t("s3fail") : one.n === undefined ? t(n === reading ? "s3now" : "s3wait") : one.n ? String(one.n) : t("s3zero"), one.n ? "srv-good" : "")));
      return [el("h1", "srv-long", t(now.ready ? "s3done" : "s3h")), el("p", "srv-line", t("s3p")), rows, ...(now.ready ? [next(send)] : []), back(send)];
    },
    4: (now, { send }) => now.have.length
      ? [el("h1", "srv-long", t("s4have")), el("p", "srv-line", t("s4what")), ...now.have.map(kit => button(t("s4use", { name: [kit.name, kit.label].filter(Boolean).join(", ") }), "srv-btn--go srv-wide", () => send("epk", kit.id))), button(t("s4new"), "srv-wide", () => send("epk", "new")), back(send)]
      : [el("h1", "srv-long", t("s4none")), el("p", "srv-line", t("s4start")), button(t("s4go"), "srv-btn--go", () => send("epk", "new")), back(send)],
    5: (now, { send }) => {
      if (!now.socials.length) return [el("h1", "srv-long", t("s5zero")), el("p", "srv-line", t("s5add")), button(t("next"), "srv-btn--go", () => send("socials", [])), back(send)];
      const said = now.socials.map(one => one.mine), rows = el("ul", "srv-list srv-asks"), go = button(t("next"), "srv-btn--go", () => send("socials", said.map(one => one === true)));
      now.socials.forEach((one, n) => { const line = el("li"), name = el("div"), ask = el("div", "srv-pick"); name.append(el("strong", "", one.site), el("span", "srv-mono", one.handle)); ask.setAttribute("role", "group"); ask.setAttribute("aria-label", `${one.site} ${one.handle}`);
        const both = [[true, "s5yes"], [false, "s5no"]].map(([value, word]) => { const node = button(t(word), "srv-btn--quiet", () => { said[n] = value; both.forEach(([other, its]) => its.setAttribute("aria-pressed", String(said[n] === other))); go.disabled = said.some(one => one === null); }); node.setAttribute("aria-pressed", String(said[n] === value)); return [value, node]; }); ask.append(...both.map(one => one[1])); line.append(name, ask); rows.append(line); });
      go.disabled = said.some(one => one === null); return [el("h1", "srv-long", t("s5h")), el("p", "srv-line", t("s5p")), rows, go, back(send)];
    },
    6: (now, { send }) => {
      const form = el("form", "srv-form"), inputs = {}; form.noValidate = true;
      for (const name of FIELDS) { const label = el("label", "srv-field srv-text", t(`f_${name}`)), input = el(LONG[name] ? "textarea" : "input"), empty = !now.facts[name]; input.value = now.facts[name] || ""; if (LONG[name]) input.rows = LONG[name]; else input.autocomplete = "off"; if (name === "email") Object.assign(input, { type: "email", inputMode: "email" }); if (empty) input.placeholder = t("s6missing"); input.name = name; inputs[name] = input; label.append(input); const hint = ["links", "videos", "members"].includes(name) ? t(name === "members" ? "s6person" : "s6lines") : (now.kit || []).includes(name) ? t("s6kit") : now.from[name] ? t("s6from", { site: now.from[name] }) : ""; if (hint) label.append(el("span", "srv-mono", hint)); form.append(label); }
      const go = el("button", "srv-btn srv-btn--go", t("s5yes")); go.type = "submit"; form.append(go); form.addEventListener("submit", event => { event.preventDefault(); void send("facts", Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name, input.value]))); }); return [el("h1", "srv-long", t("s6h")), form, back(send)];
    },
    7: (now, { send, phone }) => {
      const rows = el("ul", "srv-list srv-asks"), joined = now.connected || {}, some = joined.facebook || joined.instagram;
      for (const [site, name, hint] of [["Your page", joined.facebook, "s7fb"], ["Instagram", joined.instagram, "s7ig"]]) { const line = el("li"), box = el("div"); box.append(el("strong", "", site), el("span", name ? "srv-mono srv-good" : "srv-small", name ? t("s7as", { name }) : t(hint))); line.append(box); if (!name && hint === "s7fb") { if (phone) { const link = el("a", "srv-btn srv-btn--quiet", t("s7connect")); link.href = "facebook-page.html"; link.setAttribute("aria-label", `${t("s7connect")} ${site}`); line.append(link); } else line.append(el("span", "srv-mono", t("s7phone"))); } rows.append(line); }
      return [el("h1", "srv-long", t("s7h")), el("p", "srv-line", t("s7p")), rows, el("h2", "", t("s7tap")), el("p", "srv-small", t("s7tapp")), el("p", "srv-small", t("s7later")), button(t(some ? "next" : "s7skip"), "srv-btn--go", () => send("next")), back(send)];
    },
    8: (now, { send }) => {
      let mode = now.mode || "ask"; const box = el("div", "srv-modes"), both = ["ask", "run"].map(one => { const node = el("button", "srv-mode"); node.type = "button"; node.append(el("strong", "", t(`m_${one}`)), el("span", "", t(`m_${one}p`))); if (one === "run" && !now.runOpen) { node.disabled = true; node.append(el("span", "srv-soon", t("m_soon"))); } node.setAttribute("aria-pressed", String(mode === one)); node.addEventListener("click", () => { mode = one; both.forEach((other, n) => other.setAttribute("aria-pressed", String(["ask", "run"][n] === mode))); }); return node; }); box.setAttribute("role", "group"); box.append(...both);
      return [el("h1", "srv-long", t("s8h")), ...(now.runOpen ? [el("p", "srv-line", t("s8p"))] : []), box, el("p", "srv-line", t("s8always")), button(t("next"), "srv-btn--go", () => send("mode", mode)), back(send)];
    },
    9: (now, { send, phone }) => {
      const { note } = now, letter = el("div", "srv-card"), plan = el("section"); letter.hidden = true; plan.append(planList(now.plan)); const parts = [el("h1", "srv-long", t("s9h")), el("p", "srv-line", t("s9p")), plan, letter];
      parts.push(el("p", "srv-small", t({ sent: "n_sent", sending: "n_sending", failed: "n_failed" }[note.state] || "n_none", { to: note.to || "" })));
      if (note.text) { letter.append(el("p", "srv-big", note.subject), ...note.text.split("\n\n").map(text => el("p", "", text))); const see = button(t("n_read"), "srv-btn--quiet", node => { letter.hidden = !letter.hidden; plan.hidden = !letter.hidden; node.textContent = t(letter.hidden ? "n_read" : "s9see"); }); parts.push(see); }
      if (now.epk) { const line = el("p", "srv-small", t(now.epk === "made" ? "s9epk" : "s9noepk")); parts.push(line); if (phone) { const link = el("a", "srv-btn srv-btn--quiet", t("s9open")); link.href = "epk.html"; parts.push(link); } }
      parts.push(el("p", "srv-small", t("s9soon")), button(t("s9go"), "srv-btn--go", () => send("open"))); return parts;
    }
  };
  function field(word, given, run, go) { const form = el("form", "srv-form"), label = el("label", "srv-field srv-text", t(word)), input = el("input"), press = el("button", "srv-btn srv-btn--go", go); Object.assign(input, given); press.type = "submit"; form.noValidate = true; label.append(input); form.append(label, press); form.addEventListener("submit", event => { event.preventDefault(); if (!input.value.trim()) return input.focus(); void run(input.value); }); return form; }
  const back = send => button(t("back"), "srv-btn--quiet srv-back", () => send("back")), next = send => button(t("next"), "srv-btn--go", () => send("next")), pair = (...nodes) => { const box = el("div", "srv-pair"); box.append(...nodes); return box; };

  // `box` keeps its screen while nothing changed, so a look every few seconds never wipes what is being typed. Returns true when it drew a new one.
  function show(box, now, { send, stop, phone, problem }) {
    const seen = JSON.stringify([now, phone]); let warn = box.querySelector(".srv-warn"); if (box.dataset.seen === seen) { if (warn && problem !== undefined && warn.textContent !== problem) warn.textContent = problem; box.removeAttribute("aria-busy"); return false; }
    const same = box.dataset.step === String(now.step), top = el("div", "srv-steps"), bars = el("div", "srv-bars"); for (let n = 1; n <= 9; n += 1) bars.append(el("i", n < now.step || now.done ? "is-done" : n === now.step ? "is-now" : "")); bars.setAttribute("aria-hidden", "true"); top.append(el("span", "srv-mono", t("s_of", { n: now.step })), bars, button(t("stop"), "srv-stop", stop));
    const answer = async (what, value) => { if (box.getAttribute("aria-busy")) return; box.setAttribute("aria-busy", "true"); if (warn) warn.textContent = ""; try { await send({ do: what, step: now.step, turn: now.turn, ...(value === undefined ? {} : { value }) }); } finally { box.removeAttribute("aria-busy"); } };
    warn = el("p", "srv-warn", problem || ""); warn.setAttribute("role", "alert"); const held = box.contains(root.document.activeElement); box.className = "srv-setup"; box.replaceChildren(top, ...SCREENS[now.step](now, { send: answer, phone }), warn); box.dataset.seen = seen; box.dataset.step = String(now.step);
    if (held && !same || !phone && !same) { const input = !phone && [1, 2].includes(now.step) && box.querySelector("input"), head = box.querySelector("h1"); if (input) input.focus(); else { head.tabIndex = -1; head.focus({ preventScroll: true }); root.scrollTo?.(0, 0); } } return true;
  }
  root.sigmundServer.setup = { show, planList };
})(typeof window === "undefined" ? globalThis : window);
