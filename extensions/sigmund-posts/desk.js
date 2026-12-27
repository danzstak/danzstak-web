"use strict";
// The member's own DanzStak tab (sigmund-posts.html), opened in the background for what the side panel asks and closed after it. That
// page is signed in; the extension never is.
(root => {
  const DESK = "https://danzstak.com/sigmund-posts.html", PATIENCE = 20000;
  let desk = 0;
  const close = () => { if (desk) void chrome.tabs.remove(desk).catch(() => {}); desk = 0; };
  async function open() {
    if (desk) { try { await chrome.tabs.get(desk); return; } catch { desk = 0; } }
    let ready;
    const heard = new Promise((done, fail) => {
      ready = (message, sender) => { if (sender.id === chrome.runtime.id && message?.type === "posts-ready" && sender.tab?.id === desk && String(sender.url).startsWith(DESK)) done(); };
      chrome.runtime.onMessage.addListener(ready);
      setTimeout(() => fail(new Error("desk")), PATIENCE);
    });
    heard.catch(() => {});
    try { desk = (await chrome.tabs.create({ url: DESK, active: false })).id; await heard; }
    catch (error) { close(); throw error; }
    finally { chrome.runtime.onMessage.removeListener(ready); }
  }
  // Signed out: the tab comes forward to log in, and stays the member's.
  const show = () => { const login = desk; desk = 0; void chrome.tabs.update(login, { active: true }); };
  const ask = message => chrome.tabs.sendMessage(desk, { ...message, type: "posts-ask" });
  root.postsDesk = { open, close, show, ask };
})(self);
