"use strict";
// The laptop's window. It shows what the app says and passes on what the band says: a code, Stop, Start, "start me with Windows", the answers while he is set up, and his work (sigmund-server-desk.js). The key never comes here.
(() => {
  const { t, el, button, time, list, look, lang, setup } = window.sigmundServer, invoke = window.__TAURI__.core.invoke, main = document.getElementById("main"), moon = document.getElementById("look");
  document.documentElement.lang = lang; look(); moon.setAttribute("aria-label", t("light")); moon.addEventListener("click", () => look(true));
  const nine = document.createElement("section"); let desk = null, last = null, drawn = "", busy = false, reading = false;
  // An answer to one of the nine screens. The app hands it to DanzStak with the key; what comes back is the screen that follows.
  const tell = async answer => { const got = await invoke("setup", { answer }); draw(got.now, got.problem ? t(`e_${got.problem}`) || t(got.problem === "SIGNAL" ? "noNet" : got.problem === "LOCKDOWN" ? "closedNow" : got.problem === "CHANGED" ? "changed" : "failed") : ""); };
  async function readOn({ step, turn }) { if (reading) return; reading = true; try { const got = await invoke("setup", { answer: { do: "read", step, turn } }); if (!busy) draw(got.now); } catch { /* the next look asks again */ } reading = false; }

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
    const stop = () => press("stop", "srv-btn--stop", "stop"), start = () => press("start", "srv-btn--go", "start"), half = now.setup && !now.setup.done, by = now.by === "phone" ? "byPhone" : now.by === "email" ? "byEmail" : now.by === "himself" ? "byHimself" : at ? "byLaptop" : "byLaptopNow";
    if (state === "held") box.append(line("srv-dot--no", t("byHimself", { time: at })), el("h1", "", t("heldTitle")), el("p", "srv-line", t("heldLine")), el("p", "srv-small", t("write")));
    else if (state === "stopped") box.append(line("", t(by, { time: at })), el("h1", "", t("stopTitle")), el("p", "srv-line", t(half ? "stopSetup" : "stopLaptop")), start());
    else if (state === "offline") box.append(el("h1", "", t("offTitle")), el("p", "srv-line", t("offLaptop")), stop());
    else if (state === "waiting") box.append(el("h1", "", t("waitTitle")), el("p", "srv-line", t("waitLine")), stop());
    else box.append(line("srv-dot--on", t("onSince", { time: at })), el("h1", "", t("onTitle")), el("p", "srv-line", t(state === "closed" ? "closedLine" : now.setup?.done ? "setLine" : "onLine")), stop());
    if (now.band) box.append(el("p", "srv-small", t("pairedWith", { band: now.band })));
    // Windows won't bring him back after a restart: said plainly, with the one button that puts it right. He never changes it on his own.
    if (!now.starts) { const note = el("p", "srv-warn", t("startOff")); note.setAttribute("role", "status"); box.append(note, press("startOn", "srv-btn--quiet", "startup")); }
    const plan = el("section", "srv-plan"); if (now.setup?.done) plan.append(el("h2", "", t("plan")), setup.planList(now.setup.plan)); main.replaceChildren(box, plan, el("h2", "", t("did")), list(now.list));
  }
  // Set up, on and open: his work takes the window (sigmund-server-desk.js). Anything else is said plainly on the page above.
  const startNote = now => { if (now.starts) return null; const box = el("div"), text = el("p", "srv-warn", t("startOff")); text.setAttribute("role", "status"); box.append(text, button(t("startOn"), "srv-btn--quiet", async node => { node.disabled = true; try { draw(await invoke("startup")); } catch { node.disabled = false; } })); return box; };
  const more = () => { const page = el("div", "dk-more-page"); page.append(el("h1", "", t("w_more")), el("h2", "", t("did")), list(last.list), el("h2", "", t("plan")), setup.planList(last.setup.plan)); return page; };
  function atWork(now) {
    if (!desk) { desk = window.sigmundDesk.mount({ work: job => invoke("work", { job }), open: () => { void invoke("danzstak"); }, stop: async () => draw(await invoke("stop")), more, done: () => list(last.list.slice(0, 12)) }); document.body.classList.add("is-desk"); main.replaceChildren(desk.root); }
    desk.tell({ band: now.band, note: startNote(now) });
  }
  const away = () => { if (!desk) return; desk.away(); desk = null; document.body.classList.remove("is-desk"); };
  function draw(now, problem) {
    document.getElementById("band").textContent = now.band; last = now; const works = now.state === "on" && now.setup?.done && now.setup.seen; if (!works) away();
    if (now.state === "on" && now.setup && !now.setup.seen) {
      if (!nine.isConnected) { main.replaceChildren(nine); drawn = ""; } setup.show(nine, now.setup, { phone: false, problem, send: tell, stop: async () => draw(await invoke("stop")) });
      if (now.setup.step === 3 && !now.setup.ready) void readOn(now.setup); return;
    }
    const seen = JSON.stringify(now); if (seen === drawn) return; drawn = seen;
    const held = document.activeElement?.className || ""; if (works) atWork(now); else if (now.state === "pair") pairing(now); else { working(now); if (/srv-btn/.test(held)) main.querySelector(".srv-now .srv-btn")?.focus(); }
  }
  async function tick(once) { try { const now = await invoke("shown"); if (!busy) draw(now); } catch { /* the next look */ } if (once !== true) setTimeout(tick, 1000); }
  tick();
})();
