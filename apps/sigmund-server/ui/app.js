"use strict";
// The laptop's window. It shows what the app says and passes on three things: a code, Stop and Start. The key never comes here.
(() => {
  const { t, el, button, time, list, look, lang } = window.sigmundServer, invoke = window.__TAURI__.core.invoke, main = document.getElementById("main"), moon = document.getElementById("look");
  document.documentElement.lang = lang; look(); moon.setAttribute("aria-label", t("light")); moon.addEventListener("click", () => look(true));
  let drawn = "", busy = false;

  function pairing(now) {
    const form = el("form"), label = el("label", "srv-field", t("code")), input = el("input"), wrong = el("p", "srv-warn"), go = el("button", "srv-btn srv-btn--go", t("pair")); wrong.setAttribute("role", "alert"); go.type = "submit";
    Object.assign(input, { id: "code", autocomplete: "off", spellcheck: false, maxLength: 14, required: true }); label.append(input); form.append(label, go, wrong); form.noValidate = true;
    form.addEventListener("submit", async event => {
      event.preventDefault(); if (busy || !input.value.trim()) return input.focus(); busy = true; go.disabled = true; wrong.textContent = ""; let said = "signal";
      try { said = await invoke("pair", { code: input.value }); } catch { /* said stays */ }
      busy = false; go.disabled = false; if (said === "yes") return tick(true); wrong.textContent = t({ code: "wrong", vault: "noVault", closed: "closedNow" }[said] || "noNet"); input.select();
    });
    const head = el("h1", "srv-long", t("pairTitle")); main.replaceChildren(...(now.removed ? [el("p", "srv-line", t("removed"))] : []), head, el("p", "srv-line", t("pairLine")), form); input.focus();
  }
  function working(now) {
    const state = now.state, at = time(now.at), line = (kind, text) => el("p", `srv-mono srv-dot ${kind}`.trim(), text), box = el("section", "srv-now"), press = (word, kind, act) => button(t(word), kind, async node => { node.disabled = true; try { draw(await invoke(act)); } catch { node.disabled = false; } });
    const stop = () => press("stop", "srv-btn--stop", "stop"), start = () => press("start", "srv-btn--go", "start"), by = now.by === "phone" ? "byPhone" : now.by === "himself" ? "byHimself" : at ? "byLaptop" : "byLaptopNow";
    if (state === "held") box.append(line("srv-dot--no", t("byHimself", { time: at })), el("h1", "", t("heldTitle")), el("p", "srv-line", t("heldLine")), el("p", "srv-small", t("write")));
    else if (state === "stopped") box.append(line("", t(by, { time: at })), el("h1", "", t("stopTitle")), el("p", "srv-line", t("stopLine")), start());
    else if (state === "offline") box.append(el("h1", "", t("offTitle")), el("p", "srv-line", t("offLaptop")), stop());
    else if (state === "waiting") box.append(el("h1", "", t("waitTitle")), el("p", "srv-line", t("waitLine")), stop());
    else box.append(line("srv-dot--on", t("onSince", { time: at })), el("h1", "", t("onTitle")), el("p", "srv-line", t(state === "closed" ? "closedLine" : "onLine")), stop());
    if (now.band) box.append(el("p", "srv-small", t("pairedWith", { band: now.band })));
    main.replaceChildren(box, el("h2", "", t("did")), list(now.list));
  }
  function draw(now) {
    const seen = JSON.stringify(now); if (seen === drawn) return; drawn = seen; document.getElementById("band").textContent = now.band;
    const held = document.activeElement?.className || ""; if (now.state === "pair") pairing(now); else { working(now); if (/srv-btn/.test(held)) main.querySelector(".srv-now .srv-btn")?.focus(); }
  }
  async function tick(once) { try { const now = await invoke("shown"); if (!busy) draw(now); } catch { /* the next look */ } if (once !== true) setTimeout(tick, 1000); }
  tick();
})();
