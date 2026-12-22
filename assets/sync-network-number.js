"use strict";
(() => {
  const API = "https://api.danzstak.com";
  const status = document.getElementById("syncNetworkNumberStatus");
  const buy = document.getElementById("buySyncNetworkNumber");
  if (!status || !buy) return;
  const own = document.getElementById("syncOwnNumber"), t = value => window.danzstakTranslate?.(value) || value;
  const use = document.getElementById("useSyncNetworkNumber"), calls = document.getElementById("syncNetworkNumberCalls");
  const title = document.getElementById("syncNetworkNumberTitle"), textLink = document.getElementById("useTextCode");
  let owned = false, alias = "", textCode = false, wasFirst = false;
  // The call service says when it accepts a DS number for calls; until then the card keeps saying a text code is needed.
  function showCalls() {
    const on = window.danzstakDsNumberCalls?.() === true;
    if (calls) calls.textContent = t(on ? "It turns on calls and voice messages on this device, with no text code." : "It doesn't turn on calls on this device yet: calls still need a text code.");
    if (use) use.hidden = !(on && owned);
    // Owner 2026-12-22: with a DS number the card is the number and one button; the text code waits behind one line.
    const first = on && owned && window.danzstakSyncDeviceRegistered?.() !== true;
    const dialog = section?.closest?.("dialog");
    if (dialog) {
      dialog.classList.toggle("ds-first", first && !textCode);
      if (textLink) textLink.hidden = !(first && !textCode);
      const heading = document.getElementById("callingDevicesTitle");
      if (heading && first) heading.textContent = t(textCode ? "Verify this device by SMS" : "Turn on calls");
    }
    if (title) title.textContent = owned ? alias : t("No phone number? Get a DS number");
    if (first !== wasFirst) { wasFirst = first; window.dispatchEvent?.(new CustomEvent("danzstak:ds-number-ready")); }
  }
  textLink?.addEventListener("click", () => { textCode = true; showCalls(); document.getElementById("syncPhoneNumber")?.focus(); });
  let loading = false, wantsNumber = new URLSearchParams(location.search).get("ds") === "1", testMode = false;
  // STRIPE-LIVE: the "Test Mode" words show only while the server says checkout runs in Stripe test mode.
  const section = status.closest(".sync-network-number");
  function showTestMode(value) {
    testMode = value === true;
    section?.querySelectorAll(".sync-network-number-test-tag, .sync-network-number-test-note").forEach(node => { node.hidden = !testMode; });
  }

  async function request(path, options = {}) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(API + path, { credentials: "include", cache: "no-store", signal: controller.signal, ...options });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "DanzStak Network number settings are unavailable.");
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  function render(data) {
    const active = data?.entitled === true && /^DS-[1-9][0-9]{2}-[0-9]{4}$/.test(String(data.alias || ""));
    showTestMode(data?.testMode === true && !active);
    status.dataset.state = active ? "active" : "";
    // Owner 2026-12-22: the member's own DS number sits in SYNC's header. Only that member sees it.
    if (own) {
      own.textContent = active ? data.alias : "";
      if (active) own.setAttribute("aria-label", `${t("Your DS number is")} ${data.alias}`);
      own.hidden = !active;
    }
    status.textContent = active ? `${t("Your DS number is")} ${data.alias}` : data?.checkoutAvailable === false ? "DS number checkout isn't open right now." : "No DS number is assigned to this account yet.";
    owned = active; alias = active ? data.alias : "";
    // The number is the card's own title, so the line under it only speaks when it has something to say.
    if (active || (data?.checkoutAvailable !== false && data?.entitled !== true)) status.textContent = "";
    showCalls();
    buy.hidden = active || data?.checkoutAvailable === false;
    buy.disabled = false;
    // Arrived from the "No phone number? Get a DS number" notification: show the button.
    showWanted();
  }

  function showWanted() {
    if (!wantsNumber || buy.hidden || section?.hidden || !buy.closest?.("dialog")?.open) return;
    wantsNumber = false;
    // After the panel's own opening focus, which goes to its close button.
    setTimeout(() => { buy.scrollIntoView({ block: "center" }); buy.focus({ preventScroll: true }); }, 60);
  }

  async function load() {
    if (loading) return;
    loading = true;
    status.textContent = "Checking your DS number…";
    try {
      render(await request("/sync-network-number/entitlement"));
    } catch (error) {
      status.dataset.state = "error";
      status.textContent = error.name === "AbortError" ? "DS number settings took too long to respond." : error.message;
      buy.hidden = true;
    } finally {
      loading = false;
    }
  }

  buy.addEventListener("click", async () => {
    if (window.danzstakConfirmPurchase && !(await window.danzstakConfirmPurchase({ kind: "network", priceCents: 300 }))) return;
    buy.disabled = true;
    status.dataset.state = "";
    status.textContent = testMode ? "Opening secure Stripe Test Mode checkout…" : "Opening secure Stripe Checkout…";
    try {
      const data = await request("/sync-network-number/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
      if (data.entitled && data.alias) return render(data);
      if (!/^https:\/\/checkout\.stripe\.com\//.test(String(data.checkoutUrl || ""))) throw new Error("Stripe did not return a secure checkout link.");
      location.assign(data.checkoutUrl);
    } catch (error) {
      status.dataset.state = "error";
      status.textContent = error.name === "AbortError" ? "Stripe checkout took too long to respond." : error.message;
      buy.disabled = false;
    }
  });

  // Turns calls on with the member's own number. True when this device is registered; otherwise the card says why.
  async function turnOn() {
    if (use) use.disabled = true;
    status.dataset.state = "active";
    status.textContent = t("Turning on calls on this device…");
    try {
      await window.danzstakRegisterWithDsNumber();
      ready();
      return true;
    } catch (error) { status.dataset.state = "error"; status.textContent = t(error.message); return false; }
    finally { if (use) use.disabled = false; }
  }
  // One line over SYNC: the number, and that calls are on.
  function ready() {
    document.getElementById("callingDevicesDialog")?.close?.();
    document.querySelector(".ds-number-ready")?.remove();
    const note = document.createElement("p");
    note.className = "ds-number-ready"; note.setAttribute("role", "status");
    note.textContent = t("{number} is ready. Calls are on.").replace("{number}", alias);
    document.body.append(note);
    setTimeout(() => note.remove(), 8000);
  }
  use?.addEventListener("click", turnOn);
  window.danzstakTurnOnDsCalls = turnOn;
  window.danzstakDsNumberReady = () => owned && window.danzstakDsNumberCalls?.() === true && window.danzstakSyncDeviceRegistered?.() !== true;
  window.addEventListener?.("danzstak:call-device-state", showCalls);
  // Owner 2026-12-22: "It should come back from stripe ready to use". The number arrives with Stripe's confirmation, usually
  // within seconds; calls then turn on by themselves. The card opens only when that didn't work.
  async function waitForNumber() {
    // Once per payment: a reload, or a device revoked later, never turns calls on by itself.
    const url = new URL(location.href); url.searchParams.delete("sync-number"); history.replaceState(history.state, "", url);
    for (let tries = 0; tries < 15 && !owned; tries += 1) {
      if (tries) await new Promise(resolve => setTimeout(resolve, 2000));
      await request("/sync-network-number/entitlement").then(data => { if (data?.entitled === true) render(data); }).catch(() => {});
    }
    if (!owned) { window.danzstakOpenCallingDevices?.(); status.textContent = t("Your number is taking longer than usual. Reload SYNC in a minute."); return; }
    await window.danzstakSyncDeviceReady;
    const registered = await window.danzstakRefreshCallingDevice?.();
    if (registered === true) { ready(); return; }
    if (registered === false && window.danzstakDsNumberReady() && await turnOn()) return;
    window.danzstakOpenCallingDevices?.();
  }
  document.addEventListener("danzstak:calling-devices-opened", load);
  // call-devices.js shows this card only while the device is not registered.
  document.addEventListener("danzstak:ds-number-shown", showWanted);
  document.addEventListener("DOMContentLoaded", () => {
    const result = new URLSearchParams(location.search).get("sync-number");
    if (result === "payment-success") { status.textContent = "Payment received. Waiting for your DS number…"; waitForNumber(); return; }
    else if (result === "payment-cancelled") status.textContent = "Checkout cancelled. No DS number was assigned.";
    load();
  });
})();
