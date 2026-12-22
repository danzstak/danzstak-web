"use strict";

// The homepage loads these styles after first paint (Rampify spec ee74eb6e, 19 Dec): they only style toasts and
// confirm dialogs, none of which show at load. media="print" keeps the sheet from blocking; this switches it on.
for (const link of document.querySelectorAll('link[data-load-late][media="print"]')) link.media = "all";

let appFeedbackTimer = 0;
let appFeedbackHideTimer = 0;

function feedbackElement() {
  let toast = document.querySelector(".danzstak-app-feedback");
  if (toast) return toast;
  toast = document.createElement("div");
  toast.className = "danzstak-app-feedback";
  toast.hidden = true;
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  toast.setAttribute("aria-atomic", "true");
  document.body.appendChild(toast);
  return toast;
}

window.danzstakShowFeedback = function danzstakShowFeedback(message, { urgent = false, timeout = 5000 } = {}) {
  const toast = feedbackElement();
  clearTimeout(appFeedbackTimer);
  clearTimeout(appFeedbackHideTimer);
  const source = String(message || "DanzStak could not complete that action.");
  toast.textContent = window.danzstakTranslate?.(source) || source;
  toast.setAttribute("role", urgent ? "alert" : "status");
  toast.setAttribute("aria-live", urgent ? "assertive" : "polite");
  toast.hidden = false;
  toast.classList.remove("is-visible");
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  appFeedbackTimer = setTimeout(() => {
    toast.classList.remove("is-visible");
    appFeedbackHideTimer = setTimeout(() => { toast.hidden = true; }, 180);
  }, timeout);
};

window.danzstakConfirm = function danzstakConfirm(message, {
  title = "Confirm action",
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = false,
} = {}) {
  if (typeof HTMLDialogElement === "undefined") return Promise.resolve(window.confirm(String(message || title)));
  return new Promise(resolve => {
    const opener = document.activeElement;
    const dialog = document.createElement("dialog");
    const form = document.createElement("form");
    const heading = document.createElement("h2");
    const copy = document.createElement("p");
    const actions = document.createElement("div");
    const cancel = document.createElement("button");
    const confirm = document.createElement("button");
    dialog.className = "danzstak-confirm-dialog";
    dialog.setAttribute("aria-labelledby", "danzstakConfirmTitle");
    form.method = "dialog";
    heading.id = "danzstakConfirmTitle";
    heading.textContent = title;
    copy.textContent = String(message || "Are you sure?");
    actions.className = "danzstak-confirm-actions";
    cancel.type = "submit";
    cancel.value = "cancel";
    cancel.textContent = cancelLabel;
    confirm.type = "submit";
    confirm.value = "confirm";
    confirm.textContent = confirmLabel;
    confirm.className = danger ? "is-danger" : "is-primary";
    actions.append(cancel, confirm);
    form.append(heading, copy, actions);
    dialog.append(form);
    document.body.append(dialog);
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      dialog.remove();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      resolve(value);
    };
    dialog.addEventListener("close", () => finish(dialog.returnValue === "confirm"), { once: true });
    dialog.addEventListener("cancel", event => { event.preventDefault(); dialog.close("cancel"); });
    dialog.showModal();
    cancel.focus();
  });
};

window.danzstakChoose = function danzstakChoose(message, { title = "Choose an action", choices = [] } = {}) {
  const valid = choices.filter(choice => choice && choice.value && choice.label);
  if (!valid.length) return Promise.resolve("");
  if (typeof HTMLDialogElement === "undefined") {
    const answer = window.prompt(`${title}\n\n${message}\n\n${valid.map((choice, index) => `${index + 1}. ${choice.label}`).join("\n")}`);
    return Promise.resolve(valid[Number(answer) - 1]?.value || "");
  }
  return new Promise(resolve => {
    const opener = document.activeElement;
    const dialog = document.createElement("dialog");
    const form = document.createElement("form");
    const heading = document.createElement("h2");
    const copy = document.createElement("p");
    const actions = document.createElement("div");
    dialog.className = "danzstak-confirm-dialog";
    form.method = "dialog";
    heading.textContent = title;
    copy.textContent = String(message || "Choose what DanzStak should remove.");
    actions.className = "danzstak-confirm-actions danzstak-choice-actions";
    actions.style.flexWrap = "wrap";
    const cancel = document.createElement("button");
    cancel.type = "submit"; cancel.value = ""; cancel.textContent = "Cancel";
    actions.append(cancel);
    for (const choice of valid) {
      const button = document.createElement("button");
      button.type = "submit"; button.value = choice.value; button.textContent = choice.label;
      button.className = choice.danger ? "is-danger" : "is-primary";
      actions.append(button);
    }
    form.append(heading, copy, actions); dialog.append(form); document.body.append(dialog);
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true; dialog.remove();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
      resolve(value);
    };
    dialog.addEventListener("close", () => finish(dialog.returnValue), { once: true });
    dialog.addEventListener("cancel", event => { event.preventDefault(); dialog.close(""); });
    dialog.showModal(); cancel.focus();
  });
};

window.addEventListener("danzstak:feedback", event => {
  window.danzstakShowFeedback(event.detail?.message, event.detail || {});
});
