"use strict";
// The member's yes to what Sigmund handles (consent.js shows it). Until then nothing is taken from DanzStak or any page.
// Only the number of the text they agreed to is kept: a changed text gets a new number, and is asked again.
(root => {
  const VERSION = 13, MOST = 20;
  // Social messages today, a number only: at most 20, so nobody's account looks like a spammer's.
  const today = () => { const now = new Date(); return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`; };
  async function messages(one = false) {
    const { sent } = await chrome.storage.local.get("sent"), count = (sent?.day === today() ? sent.count : 0) + (one ? 1 : 0);
    if (one) await chrome.storage.local.set({ sent: { day: today(), count } }); return { left: Math.max(0, MOST - count) };
  }
  root.sigmundAgreed = { messages,
    has: async () => (await chrome.storage.local.get("agreed")).agreed === VERSION,
    yes: () => chrome.storage.local.set({ agreed: VERSION }),
    // Taking it back forgets everything he holds.
    no: async () => { const origins = ((await chrome.permissions?.getAll())?.origins || []).filter(origin => !origin.startsWith("https://danzstak.com/")); if (origins.length) await chrome.permissions.remove({ origins }).catch(() => {}); await chrome.storage.session.clear(); await chrome.storage.local.remove("agreed"); }
  };
})(self);
