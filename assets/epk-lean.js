"use strict";
// A lean EPK made to get the act booked (owner 2026-12-03: "Don't make the epks so bulky and make them so bands can get
// booked on gigs"). A full EPK ran over 8 phone screens with the booking contact at the very bottom. After the page is
// drawn (epk.js render, then epk-booker.js), this puts it in a booker's order, shows only the best few of each long list
// with "Show all", folds the venue's tech and riders into one closed section, puts a Book button right under the pitch,
// and on the public page keeps a slim Book bar at the bottom once that button has scrolled away. Paper prints it all.
(() => {
  const say = value => window.danzstakTranslate?.(value) || value;
  // A booker's order: who and why, the music, the live show, where they played, what press says; then the rest.
  const ORDER = ["listen", "watch", "upcoming-shows", "notable-shows", "press", "what-youre-booking", "about", "lineup", "releases", "achievements", "top-cities", "follow", "press-photos"];
  const VENUE = ["stage", "stage-plot-and-input-list", "booth-plot-and-input-list", "technical", "hospitality", "downloads", "press-materials"];
  const CAPS = { watch: 2, "notable-shows": 6, press: 2, releases: 4, achievements: 3, "press-photos": 3, "upcoming-shows": 4, lineup: 8 };
  const el = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const listOf = section => [...section.children].filter(child => !/^H[1-6]$/.test(child.tagName) && !child.classList.contains("epk-booker-kicker")).sort((a, b) => b.children.length - a.children.length)[0];

  // Counted again whenever an item leaves the list (a video found removed from YouTube drops out after the page draws),
  // so the first places are always filled while the rest wait behind "Show all".
  function cap(section, max) {
    const list = listOf(section); if (!list || list.dataset.leanCapped) return;
    list.dataset.leanCapped = "";
    let open = false, more = null;
    const count = () => {
      const items = [...list.children].filter(child => !child.classList.contains("epk-lean-more"));
      const hide = !open && items.length > max + 1; // never hide just one
      items.forEach((item, index) => { if (hide && index >= max) item.dataset.leanHidden = ""; else delete item.dataset.leanHidden; });
      if (hide && !more) {
        more = el("button", "epk-lean-more", ""); more.type = "button"; more.setAttribute("aria-expanded", "false");
        more.addEventListener("click", () => { open = true; more.remove(); more = null; count(); });
        list.after(more);
      }
      if (!hide && more) { more.remove(); more = null; }
      if (more) more.textContent = say("Show all {n}").replace("{n}", items.length);
    };
    count();
    new MutationObserver(records => { if (records.some(record => record.removedNodes.length || record.addedNodes.length)) count(); }).observe(list, { childList: true });
  }
  function contact(kit) {
    const details = kit.publicDetails && typeof kit.publicDetails === "object" ? kit.publicDetails : { bookingEmail: true, bookingPhone: true };
    const email = details.bookingEmail && /@/.test(kit.bookingEmail || "") ? kit.bookingEmail : "", phone = details.bookingPhone && /^\+?[0-9 ()-]{7,24}$/.test(kit.bookingPhone || "") ? kit.bookingPhone : "";
    const act = kit.artistName || say("this act");
    if (email) return { href: `mailto:${email}?subject=${encodeURIComponent(say("Booking {act}").replace("{act}", act))}`, label: say("Book {act}").replace("{act}", act) };
    if (phone) return { href: `tel:${phone.replace(/[^+\d]/g, "")}`, label: say("Book {act}").replace("{act}", act) };
    return null;
  }

  function apply(kit = {}, preview) {
    const body = preview?.querySelector(".epk-body"); if (!body) return;
    const sections = key => body.querySelector(`:scope > [data-epk-section="${key}"]`);
    // Order: whatever leads (numbers, pitch, the booker card) stays on top; then the booker's order; anything else after.
    const anchor = body.querySelector(":scope > .epk-numbers, :scope > .epk-stats, :scope > .lead");
    const lead = [...body.children].filter(child => !child.dataset.epkSection || child.dataset.epkSection === "lead");
    let after = lead.at(-1) || null;
    for (const key of ORDER) { const node = sections(key); if (!node) continue; after ? after.after(node) : body.prepend(node); after = node; }
    // The venue's tech and riders: one closed section, just before the contact.
    const venue = VENUE.map(sections).filter(Boolean);
    if (venue.length) {
      const fold = el("details", "epk-venue"); fold.dataset.epkSection = "for-the-venue";
      fold.append(el("summary", "", say("Tech and riders")));
      venue.forEach(node => fold.append(node));
      const booking = sections("booking"); booking ? booking.before(fold) : body.append(fold);
    }
    const booking = sections("booking"); if (booking) body.append(booking);
    for (const [key, max] of Object.entries(CAPS)) { const node = sections(key); if (node) cap(node, max); }
    // Book, right under the pitch, and a slim bar on the public page once it has scrolled away.
    const book = contact(kit);
    if (book) {
      const button = el("a", "epk-cta epk-lean-book", book.label); button.href = book.href;
      const pitch = body.querySelector(":scope > .lead") || anchor; pitch ? pitch.after(button) : body.prepend(button);
      if (document.body.classList.contains("public-mode")) {
        document.querySelector(".epk-lean-bar")?.remove();
        const bar = el("div", "epk-lean-bar"), link = el("a", "epk-cta", book.label); link.href = book.href; bar.append(link); bar.hidden = true;
        document.body.append(bar);
        // The bar sits outside the EPK, so it takes the look's colours from the Book button under the pitch.
        requestAnimationFrame(() => { const style = getComputedStyle(button); Object.assign(link.style, { background: style.backgroundColor, color: style.color, fontFamily: style.fontFamily, border: style.border }); });
        if ("IntersectionObserver" in window) {
          let buttonGone = false, contactSeen = false; const show = () => { bar.hidden = !buttonGone || contactSeen; };
          new IntersectionObserver(([entry]) => { buttonGone = !entry.isIntersecting && entry.boundingClientRect.top < 0; show(); }).observe(button);
          if (booking) new IntersectionObserver(([entry]) => { contactSeen = entry.isIntersecting; show(); }).observe(booking);
        }
      }
    }
  }
  // Paper has no "Show all": everything prints, then folds back.
  window.addEventListener("beforeprint", () => {
    document.querySelectorAll("[data-lean-hidden]").forEach(node => { delete node.dataset.leanHidden; node.dataset.leanPrinted = ""; });
    document.querySelectorAll("details.epk-venue:not([open])").forEach(fold => { fold.open = true; fold.dataset.leanPrinted = ""; });
  });
  window.addEventListener("afterprint", () => {
    document.querySelectorAll("[data-lean-printed]").forEach(node => { delete node.dataset.leanPrinted; if (node.tagName === "DETAILS") node.open = false; else node.dataset.leanHidden = ""; });
  });
  window.danzstakEpkLean = { apply };
})();
