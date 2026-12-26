"use strict";
// The member's yes to what Sigmund handles (consent.js shows it). Until then nothing is taken from DanzStak or any page.
// Only the number of the text they agreed to is kept: a changed text gets a new number, and is asked again.
(root => {
  const VERSION = 5;
  root.sigmundAgreed = {
    has: async () => (await chrome.storage.local.get("agreed")).agreed === VERSION,
    yes: () => chrome.storage.local.set({ agreed: VERSION }),
    // Taking it back forgets everything he holds.
    no: async () => { await chrome.storage.session.clear(); await chrome.storage.local.remove("agreed"); }
  };
})(self);
