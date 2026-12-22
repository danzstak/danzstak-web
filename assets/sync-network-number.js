"use strict";
(() => {
  const API = "https://api.danzstak.com";
  const status = document.getElementById("syncNetworkNumberStatus");
  const buy = document.getElementById("buySyncNetworkNumber");
  if (!status || !buy) return;
  const own = document.getElementById("syncOwnNumber"), t = value => window.danzstakTranslate?.(value) || value;
  const use = document.getElementById("useSyncNetworkNumber"), calls = document.getElementById("syncNetworkNumberCalls");
  let owned = false;
  // The call service says when it accepts a DS number for calls; until then the card keeps saying a text code is needed.
  function showCalls() {
    const on = window.danzstakDsNumberCalls?.() === true;
    if (calls) calls.textContent = t(on ? "It turns on calls and voice messages on this device, with no text code." : "It doesn't turn on calls on this device yet: calls still need a text code.");
    if (use) use.hidden = !(on && owned);
  }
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
    showTestMode(data?.testMode);
    status.dataset.state = active ? "active" : "";
    // Owner 2026-12-22: the member's own DS number sits in SYNC's header. Only that member sees it.
    if (own) {
      own.textContent = active ? data.alias : "";
      if (active) own.setAttribute("aria-label", `${t("Your DS number is")} ${data.alias}`);
      own.hidden = !active;
    }
    status.textContent = active ? `${t("Your DS number is")} ${data.alias}` : data?.checkoutAvailable === false ? "DS number checkout isn't open right now." : "No DS number is assigned to this account yet.";
    owned = active;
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

  use?.addEventListener("click", async () => {
    use.disabled = true;
    status.dataset.state = "active";
    status.textContent = t("Turning on calls on this device…");
    try { await window.danzstakRegisterWithDsNumber(); }
    catch (error) { status.dataset.state = "error"; status.textContent = t(error.message); }
    finally { use.disabled = false; }
  });
  window.addEventListener?.("danzstak:call-device-state", showCalls);
  // Back from Stripe: the number arrives with Stripe's confirmation, usually within seconds. Then open the card.
  async function waitForNumber() {
    for (let tries = 0; tries < 15 && !owned; tries += 1) {
      if (tries) await new Promise(resolve => setTimeout(resolve, 2000));
      await request("/sync-network-number/entitlement").then(data => { if (data?.entitled === true) render(data); }).catch(() => {});
    }
    if (!owned) { status.textContent = t("Your number is taking longer than usual. Reload SYNC in a minute."); return; }
    if (window.danzstakSyncDeviceRegistered?.() !== true) window.danzstakOpenCallingDevices?.();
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
