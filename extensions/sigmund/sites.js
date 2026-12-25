"use strict";
// Where Sigmund never fills: there the member gets copy buttons. `why` "terms" = the site's own terms, read on that date;
// "unread" = its terms weren't read yet, or it is a place where a wrong word costs money or goes out to people at once.
(root => {
  const terms = (readOn, ...hosts) => hosts.map(host => ({ host, why: "terms", readOn })), unread = (...hosts) => hosts.map(host => ({ host, why: "unread", readOn: "" }));
  const off = [
    ...terms("2026-12-22", "bmi.com"), // "robots, scrapers, framing mechanisms or similar devices"
    // Newsmatics' terms cover EIN Presswire: "automated or non-human means, whether through a bot, script, or otherwise".
    ...terms("2026-12-24", "einpresswire.com", "newsmatics.com"),
    ...terms("2026-12-24", "pr.com"), // only "through the interface that is provided by PR": unclear, so off until PR.com says it's fine
    // "You may not access the Jotform Platform through automated methods, such as using bots or computer code": it stands among
    // the rules for account holders, so it may not mean a visitor's form. Unclear, so off until Jotform says it's fine.
    // (Google's terms, read the same day, bar only automated access its robots.txt disallows: Google Forms may be filled.)
    ...terms("2026-12-25", "jotform.com", "jotformeu.com", "jotformpro.com"),
    ...unread("bumastemra.nl", "facebook.com", "messenger.com", "instagram.com", "threads.net", "threads.com", "whatsapp.com", "x.com", "twitter.com", "tiktok.com", "youtube.com", "linkedin.com", "reddit.com", "pinterest.com", "snapchat.com", "discord.com", "bsky.app",
      "mail.google.com", "accounts.google.com", "outlook.com", "outlook.live.com", "outlook.office.com", "mail.yahoo.com", "mail.proton.me", "icloud.com", "mail.zoho.com",
      "ticketmaster.com", "eventbrite.com", "eventbrite.co.uk", "seetickets.com", "dice.fm", "axs.com", "ticketweb.com", "ra.co",
      "paypal.com", "stripe.com", "venmo.com", "wise.com", "revolut.com"),
    { host: "danzstak.com", why: "home", readOn: "" } // Sigmund already works there
  ];
  // "" = he may fill; otherwise why not. Only https pages: a form on an open page sends what is typed in the clear.
  function reason(address) {
    let url; try { url = new URL(address); } catch { return "page"; }
    if (url.protocol !== "https:") return "page";
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    return off.find(site => host === site.host || host.endsWith(`.${site.host}`))?.why || "";
  }
  const api = { off, reason };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundSites = api;
})(typeof self === "undefined" ? this : self);
