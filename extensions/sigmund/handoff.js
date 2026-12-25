"use strict";
// On DanzStak's own track lists, EPK and Signal pages only: says the extension is here, and passes on the one thing the
// member taps to send.
document.documentElement.dataset.sigmundExtension = "3";
document.dispatchEvent(new CustomEvent("danzstak:sigmund-extension"));
window.addEventListener("message", event => {
  if (event.source !== window || event.origin !== location.origin) return;
  const data = event.data;
  if (data?.type === "danzstak:track-list") chrome.runtime.sendMessage({ type: "track-list", list: data.list });
  else if (data?.type === "danzstak:act") chrome.runtime.sendMessage({ type: "act", kit: data.kit, epkUrl: data.epkUrl, photos: data.photos });
  else if (data?.type === "danzstak:release") chrome.runtime.sendMessage({ type: "release", story: data.story });
});
