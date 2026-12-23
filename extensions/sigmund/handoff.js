"use strict";
// On DanzStak's track lists page only: says the extension is here, and passes on the one list the member taps to send.
document.documentElement.dataset.sigmundExtension = "1";
window.addEventListener("message", event => {
  if (event.source !== window || event.origin !== location.origin || event.data?.type !== "danzstak:track-list") return;
  chrome.runtime.sendMessage({ type: "track-list", list: event.data.list });
});
