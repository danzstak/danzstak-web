"use strict";
// Sigmund's mouse and keyboard (owner 27 Dec 2026: "sigmund needs browser and keyboard controls to take over the process";
// docs/tasks/76-browser-control.md). Real presses and real keys, through Chrome's own debugger, in the one tab the member started him on. Chrome shows
// a bar the whole time, and Cancel there ends it like Stop does. Where he may press is decided in the page (works.js): click() asks it before the
// button goes down. There is no Enter key here, so no form is ever sent from the keyboard.
(root => {
  const KEYS = Object.freeze({ Escape: 27 }), wait = ms => new Promise(done => setTimeout(done, ms));
  let on = null, ended = null, zoom = 1, down = false, leaving = Promise.resolve();
  const send = (method, params) => { if (!on) throw new Error("hands"); let late; return Promise.race([chrome.debugger.sendCommand(on, method, params), new Promise((done, fail) => { late = setTimeout(() => fail(new Error("silent")), 5000); })]).finally(() => clearTimeout(late)); };
  chrome.debugger.onDetach.addListener((from, why) => { if (!on || from.tabId !== on.tabId) return; on = null; ended?.(why); });
  async function take(tabId, whenEnded) { ended = whenEnded; if (on?.tabId === tabId) return; await free(); await leaving; const tab = { tabId }; try { await chrome.debugger.attach(tab, "1.3"); } catch { await chrome.debugger.detach(tab).catch(() => {}); await wait(300); await chrome.debugger.attach(tab, "1.3"); } /* his own earlier panel may still hold it; another tool's hold he can't end */ on = tab; await wait(250); } // the bar moves the page down a little
  async function free() { const tab = on, held = down; on = null; down = false; if (tab) leaving = (async () => { if (held) void chrome.debugger.sendCommand(tab, "Input.dispatchMouseEvent", { type: "mouseReleased", x: 0, y: 0, button: "left", clickCount: 1 }).catch(() => {}); await chrome.debugger.detach(tab).catch(() => {}); })(); await leaving; } // a button still down is let go away from its target, so it never counts as a press
  const mouse = (type, { x, y }, more = {}) => send("Input.dispatchMouseEvent", { type, x: x * zoom, y: y * zoom, ...more });
  // One press on a place works.js gave. `ready` is the page's own word that the mouse is over that very thing.
  async function click(point, ready) {
    if (!point) return false; zoom = await chrome.tabs.getZoom(on?.tabId).catch(() => 1);
    await mouse("mouseMoved", { x: Math.max(0, point.x - 6), y: point.y }); await wait(160); await mouse("mouseMoved", point); await wait(60);
    if (!await ready() || !on) return false;
    // From here on it counts as pressed, also when the page goes away before it says so: he looks again, he never presses again for that.
    try { down = true; await mouse("mousePressed", point, { button: "left", buttons: 1, clickCount: 1 }); await wait(40); await mouse("mouseReleased", point, { button: "left", clickCount: 1 }); } catch { if (!on) return false; } finally { down = false; } return Boolean(on);
  }
  // A short answer key by key, so a page that suggests or checks as you type works; a long one a few words at a time.
  async function type(text, going) {
    const parts = text.length <= 60 && !text.includes("\n") ? [...text] : text.match(/[\s\S]{1,24}/gu) || [];
    for (const part of parts) {
      if (!await going()) return false;
      if ([...part].length === 1 && part >= " ") { await send("Input.dispatchKeyEvent", { type: "keyDown", key: part, text: part, unmodifiedText: part }); await send("Input.dispatchKeyEvent", { type: "keyUp", key: part }); } else await send("Input.insertText", { text: part });
      await wait(12);
    }
    return true;
  }
  async function press(key) { if (!Object.hasOwn(KEYS, key)) return; const code = { key, code: key, windowsVirtualKeyCode: KEYS[key] }; await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...code }); await send("Input.dispatchKeyEvent", { type: "keyUp", ...code }); }
  const scroll = async (up, { x, y }) => { await mouse("mouseWheel", { x, y }, { deltaX: 0, deltaY: up ? -y * 1.6 : y * 1.6 }); await wait(500); };
  root.sigmundHands = { take, free, click, type, press, scroll };
})(self);
