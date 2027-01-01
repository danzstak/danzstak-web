"use strict";
// Same as last time (owner 1 Jan 2027: "it should remember the last one it did and ask to use the same info"). Put in the page
// with form.js when the member taps Fill or Use the same as last time. When they send the form or leave the page, the answers
// in its text boxes and lists (form.js answers(): never a private box) go to the extension, kept on this computer only.
(root => {
  if (root.sigmundKeep) return; root.sigmundKeep = true;
  let before = "";
  const send = () => { const list = root.sigmundForm?.answers() || [], now = JSON.stringify(list); if (!list.length || now === before) return; before = now; try { void chrome.runtime.sendMessage({ type: "form-last", answers: list }); } catch { /* the extension was reloaded */ } };
  document.addEventListener("submit", send, true); root.addEventListener("pagehide", send);
  document.addEventListener("click", event => { if (root.sigmundForm?.sends(event.target.closest?.("button,input[type='submit'],[role='button']"))) send(); }, true);
})(globalThis);
