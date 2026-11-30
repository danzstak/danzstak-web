"use strict";
// ACCT part 1 (owner 2026-11-30): Delete my account, from Settings. One kit sheet: what happens, type DELETE, one red
// button. The server signs the member out everywhere and locks the account; it is erased 7 days later unless they log
// in and keep it. A member who signed in more than 10 minutes ago is asked to sign in again first.
(() => {
  const API = "https://api.danzstak.com";
  const t = (text, values = {}) => String(window.danzstakTranslate?.(text) || text).replace(/\{(\w+)\}/g, (all, key) => key in values ? String(values[key]) : all);
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };

  function open(opener) {
    const box = el("form", "account-delete"); box.noValidate = true;
    const list = el("ul", "account-delete__list");
    for (const line of [
      "Your account is locked now and erased in 7 days.",
      "Log in within 7 days to keep it.",
      "Posts, photos, videos, messages, your EPK and shop are erased for everyone.",
      "Ticket and sale records stay, without your name.",
      "Screenshots and copies outside DanzStak can't be recalled."
    ]) list.append(el("li", "", t(line)));
    const field = el("label", "ds-field"), input = el("input", "ds-field__input");
    input.type = "text"; input.autocomplete = "off"; input.autocapitalize = "characters"; input.spellcheck = false; input.maxLength = 12; input.placeholder = " ";
    input.setAttribute("aria-label", t("Type DELETE to confirm"));
    field.append(input, el("span", "ds-field__label", t("Type DELETE to confirm")));
    const status = el("p", "ds-note account-delete__status"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    const button = el("button", "ds-btn ds-btn--danger ds-btn--block", t("Delete my account")); button.type = "submit"; button.disabled = true;
    input.addEventListener("input", () => { button.disabled = input.value.trim().toUpperCase() !== "DELETE"; });
    box.append(list, field, status, button);
    box.addEventListener("submit", async event => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true; status.textContent = "";
      try {
        const response = await fetch(API + "/account/deletion", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
        const data = await response.json().catch(() => ({}));
        if (response.status === 403 && data.reauthenticationRequired === true && /^https:\/\/api\.danzstak\.com\/auth\/reauth$/.test(data.reauthenticationUrl || "")) {
          const again = el("a", "ds-btn ds-btn--quiet ds-btn--block", t("Sign in again")); again.href = data.reauthenticationUrl;
          status.textContent = t("Sign in again before deleting your account."); status.after(again); button.hidden = true;
          return;
        }
        if (!response.ok || data.pending !== true) throw new Error(data.error || "");
        // The same clean-up as Log out: push off, this account's data and kept photos leave the phone.
        try { await Promise.race([Promise.resolve(window.danzstakDisablePush?.()).catch(() => false), new Promise(resolve => setTimeout(resolve, 1500))]); } catch {}
        try { window.danzstakClearAccountData?.(); navigator.serviceWorker?.controller?.postMessage({ type: "CLEAR_MEDIA_CACHE" }); } catch {}
        location.replace(`/?account=requested&on=${encodeURIComponent(String(data.eraseAfter || "").slice(0, 10))}`);
      } catch (error) {
        status.textContent = window.danzstakFriendlyError?.(error, t("That didn't go through. Try again in a moment.")) || t("That didn't go through. Try again in a moment.");
        button.disabled = false;
      }
    });
    window.danzstakSheet?.open({ title: t("Delete my account"), content: box, opener });
    requestAnimationFrame(() => input.focus());
  }
  window.danzstakDeleteAccount = open;
})();
