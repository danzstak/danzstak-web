"use strict";
// The member's yes to what Sigmund handles (consent.js shows it). Until then nothing is taken from DanzStak or any page.
// Only the number of the text they agreed to is kept: a changed text gets a new number, and is asked again.
(root => {
  const VERSION = 22, MOST = 20;
  // Social messages today, a number only: at most 20, so nobody's account looks like a spammer's.
  const today = () => { const now = new Date(); return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`; };
  async function messages(one = false) {
    const { sent } = await chrome.storage.local.get("sent"), count = (sent?.day === today() ? sent.count : 0) + (one ? 1 : 0);
    if (one) await chrome.storage.local.set({ sent: { day: today(), count } }); return { left: Math.max(0, MOST - count) };
  }
  // Same as last time: each site's last form answers (keep.js sends them), on this computer only, twenty sites at most.
  // Taking back the yes forgets them; so does Forget last time.
  const last = {
    get: async host => (await chrome.storage.local.get("last")).last?.[host] || null,
    put: async (host, answers) => { const { last: all = {} } = await chrome.storage.local.get("last"); all[host] = { at: Date.now(), answers }; await chrome.storage.local.set({ last: Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at - a[1].at).slice(0, 20)) }); },
    forget: async host => { const { last: all = {} } = await chrome.storage.local.get("last"); delete all[host]; for (const key of Object.keys(all)) if (key.startsWith("chat ") && `.${host}`.endsWith(`.${key.slice(5)}`)) delete all[key]; await chrome.storage.local.set({ last: all }); }
  };
  // Songs the member said are submitted or there already, by site: the code or the title, on this computer only.
  const done = {
    get: async site => { const list = (await chrome.storage.local.get("registered")).registered?.[site]; return Array.isArray(list) ? list : []; },
    add: async (site, song) => { const { registered = {} } = await chrome.storage.local.get("registered"); registered[site] = [...new Set([...(registered[site] || []), song])].slice(-500); await chrome.storage.local.set({ registered }); }
  };
  root.sigmundAgreed = { messages, last, done,
    has: async () => (await chrome.storage.local.get("agreed")).agreed === VERSION,
    yes: () => chrome.storage.local.set({ agreed: VERSION }),
    // Taking it back forgets everything he holds.
    no: async () => { const origins = ((await chrome.permissions?.getAll())?.origins || []).filter(origin => !origin.startsWith("https://danzstak.com/")); if (origins.length) await chrome.permissions.remove({ origins }).catch(() => {}); await chrome.storage.session.clear(); await chrome.storage.local.remove(["agreed", "last", "registered"]); }
  };
})(self);
