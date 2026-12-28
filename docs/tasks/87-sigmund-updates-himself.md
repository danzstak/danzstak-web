# 87. Sigmund updates himself

Owner, 28 Dec 2026: "sigmund should know how to udate itself".

## What Chrome does already
Read 28 Dec in Chrome's own pages ([update lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/extensions-update-lifecycle), [runtime](https://developer.chrome.com/docs/extensions/reference/api/runtime), [permission warnings](https://developer.chrome.com/docs/extensions/develop/concepts/permission-warnings)):
- It looks for new versions at startup and every few hours, and installs one only when the extension is idle. An open popup or side panel holds it back.
- A copy added from a folder is never updated.
- A version that asks for a permission with a new warning is switched off until the person says yes.

## What was missing: he never said any of it
- **Under his chat:** "Version 2.8.0" and a Check now button: up to date, a new version is ready, or try later.
- **After an update, once:** "I updated myself to version 2.8.0. New: …". The new part is written for each version (`NEW` in `update.js`).
- **In his chat:** "are you up to date?" is answered on the spot, with no question used.
- **A copy from a folder** says it can't update itself. The store's kind gives the button to the store. DanzStak's own full copy does more than the store's (whole jobs, the Facebook Page beside), so it says new versions come as a file and never tells anyone to swap it.
- **Permissions:** the store's copy has the same three in 2.4.2, 2.7.0 and 2.8.0, on danzstak.com only, so nobody is switched off. `sidePanel`, `debugger` and "any site" are in the full copy alone. **The day the paid version brings them to the store, everyone is switched off until they say yes:** warn members and the owner first. A test fails if the store's list grows.

## Limits
- What he holds in session memory (a handed-over EPK, today's chat) is cleared by an update, as when the browser closes.
- The website can't see which version someone has; only the popup knows.
- The Server app gets the same idea in its own build: updates itself when idle, and Stop still works.
