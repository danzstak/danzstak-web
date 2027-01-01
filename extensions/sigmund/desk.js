"use strict";
// The member's own DanzStak tab (sigmund-works.html), opened in the background for what the side panel asks and closed after it. That page is signed
// in; the extension never is.
(root => {
  const DESK = "https://danzstak.com/sigmund-works.html"; let desk = 0;
  const close = () => { if (desk) void chrome.tabs.remove(desk).catch(() => {}); desk = 0; };
  async function open() {
    if (desk) { try { await chrome.tabs.get(desk); return; } catch { desk = 0; } }
    let ready; const heard = new Promise((done, fail) => { ready = (message, sender) => { if (sender.id === chrome.runtime.id && message?.type === "works-ready" && sender.tab?.id === desk && String(sender.url).startsWith(DESK)) done(); }; chrome.runtime.onMessage.addListener(ready); setTimeout(() => fail(new Error("desk")), 20000); });
    heard.catch(() => {}); try { desk = (await chrome.tabs.create({ url: DESK, active: false })).id; await heard; } catch (error) { close(); throw error; } finally { chrome.runtime.onMessage.removeListener(ready); }
  }
  // Signed out: the tab comes forward to log in, and stays the member's.
  const show = () => { const login = desk; desk = 0; void chrome.tabs.update(login, { active: true }); };
  // Two minutes at most, far longer than an answer takes: a tab that is lost never holds him up for good.
  const ask = message => { let late; return Promise.race([chrome.tabs.sendMessage(desk, { ...message, type: "works-ask" }), new Promise((done, fail) => { late = setTimeout(() => fail(new Error("desk")), 120000); })]).finally(() => clearTimeout(late)); };
  root.sigmundDesk = { open, close, show, ask };
})(self);
