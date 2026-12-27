"use strict";
// Opens once after install: the agreement first, then the way in.
(async () => {
  const { el, button, t } = postsWords, main = document.getElementById("welcome");
  const tab = await chrome.tabs.getCurrent(); // before the tap: Chrome opens a side panel only straight from one
  function ready() {
    const title = el("h1", "", t("Sigmund Posts is ready")), said = el("p", "small"), connect = el("a", "quiet", t("Connect my Page on DanzStak"));
    said.setAttribute("role", "status"); title.tabIndex = -1; connect.href = "https://danzstak.com/facebook-page.html"; connect.target = "_blank"; connect.rel = "noopener noreferrer";
    const open = button("go", t("Open Sigmund Posts"), () => chrome.sidePanel.open({ tabId: tab.id }).catch(() => { said.textContent = t("Tap the Sigmund Posts icon in Chrome's toolbar."); }));
    const acts = el("div", "acts"); acts.append(open, connect);
    main.replaceChildren(title, el("p", "", t("He opens at the side of any page, from his icon in Chrome's toolbar. You need a DanzStak account with your Facebook Page connected.")), acts, said, postsConsent.more());
    title.focus();
  }
  if (await postsAgreed.has()) ready(); else postsConsent.ask(main, ready);
})();
