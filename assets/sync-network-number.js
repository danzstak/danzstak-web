"use strict";
(() => {
  const API = "https://api.danzstak.com";
  const status = document.getElementById("syncNetworkNumberStatus");
  const buy = document.getElementById("buySyncNetworkNumber");
  if (!status || !buy) return;
  const own = document.getElementById("syncOwnNumber"), t = value => window.danzstakTranslate?.(value) || value;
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

  document.addEventListener("danzstak:calling-devices-opened", load);
  // call-devices.js shows this card only while the device is not registered.
  document.addEventListener("danzstak:ds-number-shown", showWanted);
  document.addEventListener("DOMContentLoaded", () => {
    const result = new URLSearchParams(location.search).get("sync-number");
    if (result === "payment-success") status.textContent = "Payment received. Waiting for your DS number…";
    else if (result === "payment-cancelled") status.textContent = "Checkout cancelled. No DS number was assigned.";
    load();
  });
})();
