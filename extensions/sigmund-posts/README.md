# Sigmund Posts by DanzStak, the second browser extension

Helps an artist write, check and schedule posts for their own connected Facebook Page and linked Instagram, in Chrome's side panel. Made from the parts the store's Sigmund 2.4.0 leaves out. Spec: `docs/tasks/85-sigmund-posts-extension.md`. Listing and risks: `store/LISTING.md`. Not in any store.

- **How it goes:** `posts.js` (side panel) → `desk.js` opens the member's own DanzStak tab, `sigmund-posts.html` → `bridge.js` passes the question to that page → `assets/sigmund-posts.js` asks DanzStak → the connected Page through Meta's API. The extension holds no sign-in, calls no server and never touches Facebook's own pages.
- **Agreement first:** `consent.js` says who gets what and for how long. Until the yes, nothing is asked or sent. Change what it handles and `VERSION` in `agreed.js` goes up, so everyone is asked again. Only that number is kept.
- **Permissions:** `storage` (that number) and `sidePanel`, and one script on one DanzStak page. `tabs.create`, `get`, `update` and `remove` on its own tab need no permission.
- **Beside Sigmund:** its marker is `data-sigmund-posts-extension` and its messages start with `danzstak:sigmund-posts-`. Sigmund's are others, so neither answers for the other.
- **Its code is a copy, on purpose:** Sigmund's `posts.js` also has DanzStak's own Page (logo, answers, private messages), and that folder is in store review. A fix to planning, scheduling or the clean-up belongs in both. The words they share must stay the same (`test-sigmund-posts-extension.cjs`).

Build: `node scripts/build-sigmund-posts-extension.cjs`. Test: `node test-sigmund-posts-extension.cjs` and `node browser-checks/sigmund-posts-extension.cjs`. Store pictures: `scripts/sigmund-posts-store-pictures.cjs`.
