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
    ...terms("2026-12-25", "distrokid.com"), // "any high volume, automated, or electronic means … robots, spiders or scripts"
    ...terms("2026-12-25", "tunecore.com"), // "any robot, spider, scraper, or other automated means"
    ...terms("2026-12-25", "cdbaby.com"), // "a robot, spider or other device or process to monitor the activity on or copy pages"
    ...terms("2026-12-25", "spotify.com"), // "any automated means (including bots, scrapers, and spiders), to view, access or collect information"
    // Trademarks: the terms, the user roles page and the account agreement (February 2024) were read 27 Dec 2026. Nothing against software, but the
    // account is for the member's sole use, signatures can't be given to anyone, and "non-attorney trademark preparation or filing entities are not
    // authorized to prepare and file trademark submissions on behalf of others". The owner's call (26 Dec): a self-help tool. Copy buttons until filling is built, tried and OK'd.
    ...unread("uspto.gov"),
    // Royalty sign-ups (docs/tasks/69-royalties-page.md). ASCAP refused the reader. Songtrust: "any robot, spider, or other automatic device".
    ...terms("2026-12-26", "harryfox.com", "songtrust.com"), // HFA: "any data mining, robots or intelligent agents"
    ...unread("ascap.com"),
    // Places an act's page or a gig lives, read for Save this gig (B3) and the act's own page (B4).
    ...terms("2026-12-25", "bandcamp.com"), // "scripts, robots, bots, spiders, scrapers, crawlers, or other automated means"
    ...terms("2026-12-25", "linktr.ee"), // "as a user, a Profile Visitor or in any other capacity, use scripts, bots, scraping tools"
    ...terms("2026-12-25", "songkick.com"), // "or other manual or automatic device" to "retrieve, index, scrape"
    ...terms("2026-12-25", "bandzoogle.com"), // "crawls", "scrapes" by "manual or automated means"; a band's own domain there can't be told apart
    ...unread("soundcloud.com", "bandsintown.com"), // SoundCloud's page showed no terms, Bandsintown refused the reader
    // Form makers whose terms couldn't be opened on 25 Dec 2026 (Typeform, Tally), refused the reader (Submittable,
    // FilmFreeway), or whose business terms weren't read (Microsoft).
    ...unread("typeform.com", "tally.so", "submittable.com", "filmfreeway.com", "forms.office.com", "forms.microsoft.com", "forms.cloud.microsoft"),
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
  // Read, and nothing found against a member's own browser filling a form they check and send themselves.
  const read = [{ host: "soundexchange.com", readOn: "2026-12-26" }, { host: "themlc.com", readOn: "2026-12-26" }, { host: "docs.google.com", readOn: "2026-12-25" }, { host: "prlog.org", readOn: "2026-12-24" }, { host: "openpr.com", readOn: "2026-12-24" }];
  // "" = he may fill; otherwise why not. Only https pages: a form on an open page sends what is typed in the clear.
  function reason(address) {
    let url; try { url = new URL(address); } catch { return "page"; }
    if (url.protocol !== "https:") return "page";
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    return off.find(site => host === site.host || host.endsWith(`.${site.host}`))?.why || "";
  }
  // Private messages, one person at a time, Send always the member's (docs/tasks/70-social-messages.md). fill: the terms read on that date bar
  // spam and collecting data, and say nothing against a member's own words put in their own message box. copy: automated messages or any
  // automated means barred (LinkedIn, WhatsApp, YouTube), or terms not read. Nothing else is done on these sites.
  const chats = { fill: [["facebook.com", "2026-12-26"], ["messenger.com", "2026-12-26"], ["tiktok.com", "2026-12-26"], ["bsky.app", "2026-12-26"]], copy: ["instagram.com", "threads.net", "threads.com", "x.com", "twitter.com", "linkedin.com", "reddit.com", "whatsapp.com", "youtube.com", "discord.com", "snapchat.com", "telegram.org"] };
  function chat(address) {
    let url; try { url = new URL(address); } catch { return ""; }
    const host = url.hostname.toLowerCase().replace(/\.$/, ""), at = name => host === name || host.endsWith(`.${name}`);
    return url.protocol !== "https:" ? "" : chats.fill.some(([name]) => at(name)) ? "fill" : chats.copy.some(at) ? "copy" : "";
  }
  // The member's own Facebook Page: only words they send over, into the box they tapped (docs/tasks/72-facebook-page.md; terms as for chats above).
  const pageBox = address => { try { const url = new URL(address), host = url.hostname.toLowerCase(); return url.protocol === "https:" && (host === "facebook.com" || host.endsWith(".facebook.com")); } catch { return false; } };
  // A social page the member has open, read once when they tap (owner 27 Dec 2026: "and socials as well"). He presses, scrolls and opens nothing
  // there: these networks bar automated control. Never a private chat: those words are someone else's too.
  const READS = ["facebook.com", "instagram.com", "threads.net", "threads.com", "tiktok.com", "bsky.app"];
  const social = address => { try { const url = new URL(address), host = url.hostname.toLowerCase(); return url.protocol === "https:" && READS.some(name => host === name || host.endsWith(`.${name}`)) && !/\/(messages?|messenger_media|direct|chat|inbox|t)(\/|$)/i.test(url.pathname); } catch { return false; } };
  // DanzStak itself (owner 27 Dec 2026: "sigmund ext should work really well on danzstak", "the side panel should open the pages that the user needs
  // and start doing the work"): the pages a job may open and work on. Not here, so never opened, read or touched: SYNC and other private messages,
  // Mix and Friends (other people's posts), orders and money, sign-in, Admin.
  const HOME = [["epk.html", "My EPK: build it, fix it, publish it"], ["booking.html", "The Stage: plan a run of shows, find clubs, pitch them, open calls and applications"], ["shows.html", "My shows: the calendar of gigs"], ["gigs.html", "Open calls: who wants acts now"], ["post-gig.html", "Post a gig that wants acts"], ["flyer.html", "Make a flyer for a show"], ["show-pack.html", "Show pack: everything for one show day"], ["setlists.html", "Track lists of what was played"], ["store.html", "My shop: sell merch and records"], ["royalties.html", "Royalties: the sheet and the sign-ups"], ["trademark.html", "Trademark sheet for a band name"], ["signal.html", "The Signal: news stories and press releases"], ["newsletters.html", "Newsletters to fans"], ["social.html", "Write social messages"], ["facebook-page.html", "Words and pictures for the act's Facebook Page"], ["profile.html", "My profile"], ["record-stores.html", "Find independent record stores"], ["numbers.html", "My numbers"], ["dashboard.html", "Control Panel"], ["help.html", "Help: how things on DanzStak work"]].map(([page, label]) => ({ label, href: `https://danzstak.com/${page}` }));
  const atHome = address => { try { const url = new URL(address); return url.origin === "https://danzstak.com" && HOME.some(to => new URL(to.href).pathname.replace(/\.html$/, "") === url.pathname.replace(/\.html$/, "")); } catch { return false; } };
  // Why a job may not go somewhere, or "".
  const barred = address => { const why = reason(address); return why === "home" && atHome(address) ? "" : why; };
  // The band's own release at its distributor (owner, 30 Dec 2026: "no switch it on for tunecore"). The site stays on the list above: nothing there is read for an answer, nothing goes to the AI, no
  // job runs there. Only the boxes of the open form, on this computer, from the release sheet, and only for an account DanzStak opened it for (sigmund-release.mjs decides, not this list).
  const music = address => { try { const url = new URL(address), host = url.hostname.toLowerCase(); return url.protocol === "https:" && (host === "tunecore.com" || host.endsWith(".tunecore.com")) ? "tunecore" : ""; } catch { return ""; } };
  // Where he gets the member's royalty sheet by himself and works from it beside the page (owner, 1 Jan 2027). fills: he puts it in; else every answer is there to copy and the page isn't touched.
  const SHEETS = [["soundexchange.com", "soundexchange", true], ["themlc.com", "mlc", true], ["bmi.com", "bmi", false], ["tunecore.com", "tunecore", false]];
  const sheet = address => { try { const url = new URL(address), host = url.hostname.toLowerCase(), found = url.protocol === "https:" && SHEETS.find(([name]) => host === name || host.endsWith(`.${name}`)); return found ? { id: found[1], site: found[0], fills: found[2] } : null; } catch { return null; } };
  const NAMES = { bmi: "BMI", tunecore: "TuneCore", soundexchange: "SoundExchange", mlc: "The MLC" };
  const api = { HOME, NAMES, sheet, music, barred, social, pageBox, chats, chat, off, read, reason };
  if (typeof module === "object" && module.exports) module.exports = api; else root.sigmundSites = api;
})(typeof self === "undefined" ? this : self);
