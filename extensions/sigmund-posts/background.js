"use strict";
// The toolbar button opens the side panel, and the agreement opens once after install. Nothing else happens here.
void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
chrome.runtime.onInstalled.addListener(({ reason }) => { if (reason === "install") void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") }); });
