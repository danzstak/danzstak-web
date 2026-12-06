"use strict";
(() => {
  const api = "https://api.danzstak.com", form = document.getElementById("venueQuickForm"), query = document.getElementById("venueQuickQuery"), status = document.getElementById("venueQuickStatus"), results = document.getElementById("venueQuickResults"), more = document.getElementById("venueQuickMore");
  if (!form || !query || !status || !results || !more) return;
  let page = 0, activeQuery = "", radiusMiles = 25, hasMore = false, canExpand = false, seen = new Set(), quickVenues = new Map();
  const link = (label, href) => { const a = document.createElement("a"); a.textContent = label; a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer"; return a; };
  const isRouteRequest = value => /\bbetween\s+.+\s+and\s+.+/i.test(value) || /\bfrom\s+.+\s+to\s+.+/i.test(value) || /\b\d{1,3}\s*(?:-| )?day\b.*\b(?:tour|route|run)\b/i.test(value);
  function handOffRouteRequest(value) {
    const brief = document.getElementById("bookingBrief"), briefForm = document.getElementById("bookingBriefForm");
    if (!brief || !briefForm) return false;
    brief.value = value;
    status.textContent = "Building this as a multi-city route instead of a one-city search…";
    briefForm.requestSubmit();
    brief.scrollIntoView({ behavior: "smooth", block: "center" });
    return true;
  }
  function syncQuickSelectionButtons() {
    for (const button of results.querySelectorAll?.(".venue-quick-select") || []) {
      const venue = quickVenues.get(button.dataset.venueKey || "");
      const selected = venue && window.danzstakBookingVenueSelected?.(venue) === true;
      button.textContent = selected ? "Remove from booking list" : "Add to booking list";
      button.setAttribute("aria-pressed", String(Boolean(selected)));
    }
  }
  function render(venues, append) {
    if (!append) {
      results.replaceChildren();
      seen = new Set();
      quickVenues = new Map();
    }
    for (const venue of venues) {
      const identity = venue.venueKey || `${venue.name || ""}|${venue.address || ""}`.toLowerCase();
      if (seen.has(identity)) continue;
      seen.add(identity);
      quickVenues.set(identity, venue);
      // Owner 2026-12-01, the club finder: "you can do better. make this page better looking and more friendly". One
      // friendly card: the name with its distance, the street, honest chips, one short tip, icon links and a green button.
      const card = document.createElement("article"), top = document.createElement("div"), heading = document.createElement("h3"), address = document.createElement("p"), chips = document.createElement("div"), tip = document.createElement("p"), actions = document.createElement("div"), select = document.createElement("button");
      card.className = "venue-card";
      top.className = "venue-card-top";
      heading.textContent = venue.name || "Live music venue";
      top.append(heading);
      if (Number.isFinite(venue.distanceMiles)) { const away = document.createElement("span"); away.className = "venue-away"; away.textContent = `${venue.distanceMiles} mi`; away.dataset.noTranslate = ""; top.append(away); }
      const street = String(venue.address || venue.locality || "").replace(new RegExp(`^${String(venue.name || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")},\\s*`, "i"), "").replace(/,\s*(United States|USA|United Kingdom|Italia|Italy|France|Deutschland|Germany|España|Spain)$/i, "");
      address.className = "venue-street"; address.textContent = street || "Address unavailable"; address.dataset.noTranslate = "";
      chips.className = "venue-chips";
      const freshnessChip = window.danzstakVenueFreshness?.chip(venue);
      if (freshnessChip) chips.append(freshnessChip);
      const has = (label, ok) => { if (!ok) return; const chip = document.createElement("span"); chip.className = "venue-has"; chip.textContent = label; chips.append(chip); };
      has("Website", (venue.websites || []).length); has("Email", (venue.emails || []).length); has("Phone", (venue.phones || []).length);
      tip.className = "venue-tip";
      tip.textContent = venue.bookingSuitability === "contact-found" ? "Check their calendar and booking page before you pitch." : `Needs a little research${venue.suitabilityReasons?.length ? `: ${venue.suitabilityReasons[0]}` : "."}`;
      actions.className = "venue-quick-actions";
      const iconLink = (label, href, icon) => { const a = link(label, href); a.className = `venue-link venue-link-${icon}`; return a; };
      for (const website of (venue.websites || []).slice(0,1)) if (/^https:\/\//i.test(website)) actions.append(iconLink("Website", website, "site"));
      if (venue.position?.length === 2) actions.append(iconLink("Map", `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${venue.position[1]},${venue.position[0]}`)}`, "map"));
      const source = (venue.sources || []).find(item => item.name && /^https:\/\//i.test(item.url || ""));
      if (source) { const a = iconLink("Source", source.url, "source"); a.title = source.name; a.setAttribute("aria-label", `Source: ${source.name}`); actions.append(a); }
      select.type = "button";
      select.className = "venue-quick-select";
      select.dataset.venueKey = identity;
      select.addEventListener("click", () => {
        if (typeof window.danzstakToggleBookingVenue !== "function") {
          status.textContent = "Venue selection is unavailable. Refresh the Booking Agent and try again.";
          return;
        }
        window.danzstakToggleBookingVenue(venue);
        syncQuickSelectionButtons();
      });
      actions.append(select);
      card.append(top, address, chips, tip, actions);
      if (window.danzstakVenueFreshness?.hidden(venue)) { card.hidden = true; card.classList.add("venue-closed"); }
      results.append(card);
    }
    syncClosedToggle();
    syncQuickSelectionButtons();
  }
  // Closed clubs (owner-confirmed or reported by 2+ members) stay out of the way, one tap to see them.
  function syncClosedToggle() {
    const closed = [...(results.querySelectorAll?.(".venue-closed[hidden]") || [])];
    let toggle = results.querySelector?.(".venue-closed-toggle");
    if (!closed.length) { toggle?.remove(); return; }
    if (!toggle) {
      toggle = document.createElement("button"); toggle.type = "button"; toggle.className = "venue-closed-toggle secondary";
      toggle.addEventListener("click", () => { for (const card of results.querySelectorAll(".venue-closed[hidden]")) card.hidden = false; toggle.remove(); });
    }
    toggle.textContent = `Show ${closed.length} closed club${closed.length === 1 ? "" : "s"}`;
    results.append(toggle);
  }
  // Leads saved before the server decoded them still hold HTML codes ("We&#x27;re"); read them as text (never run as HTML).
  const plainText = value => { const raw = String(value || ""); if (!/&[#a-z0-9]+;/i.test(raw)) return raw; try { return new DOMParser().parseFromString(raw, "text/html").documentElement.textContent || raw; } catch { return raw; } };
  function renderResearch(leads) { for (const lead of (leads || []).slice(0, 10)) { if (!/^https:\/\//i.test(lead.url || "") || seen.has(lead.url)) continue; seen.add(lead.url); const card = document.createElement("article"), heading = document.createElement("h3"), copy = document.createElement("p"), warning = document.createElement("p"), actions = document.createElement("div"); heading.textContent = plainText(lead.title) || "Web research lead"; copy.textContent = plainText(lead.description) || "A web result may contain current venue or event information."; warning.textContent = "Web research lead only. Verify that this is a real venue, currently active, and appropriate before contacting it."; warning.className = "venue-evidence"; actions.className = "venue-quick-actions"; actions.append(link("Research source", lead.url)); card.append(heading, copy, warning, actions); results.append(card); } }
  async function search(nextPage = 0, nextRadius = radiusMiles, append = nextPage > 0) { const value = append || nextPage ? activeQuery : query.value.trim(); if (!value) return; activeQuery = value; page = nextPage; radiusMiles = nextRadius; more.hidden = true; status.textContent = `Finding sourced venue listings for “${value}”…`; if (!append) { results.replaceChildren(); seen = new Set(); } const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 30000); try { const response = await fetch(`${api}/venues/search`, { method:"POST", credentials:"include", headers:{"content-type":"application/json"}, body:JSON.stringify({query:value,page,radiusMiles}), signal:controller.signal }), data = await response.json().catch(() => ({})), providerStatus = (data.providers || []).some(provider => provider.ok) ? "" : "The club sources didn't answer just now. Try again in a minute."; /* never the internal per-provider list (owner 2026-12-01, a source list shown to members) */ if (!response.ok) throw new Error(`${data.error || "Venue search failed."}${providerStatus ? ` ${providerStatus}` : ""}`); render(data.venues || [], append); renderResearch(data.researchLeads || []); page = data.page || 0; radiusMiles = data.radiusMiles || radiusMiles; hasMore = data.hasMore === true; canExpand = data.canExpand === true; more.hidden = !hasMore && !canExpand; more.textContent = hasMore ? "More clubs" : "Search a wider area"; const expansion = data.expandedFromMiles ? ` Search expanded from ${data.expandedFromMiles} to ${data.radiusMiles} miles.` : ""; status.textContent = data.venues?.length ? `${data.venues.length} places to play near ${data.location?.label || "the requested area"}.${expansion} ${data.coverageNotice || ""}` : `${data.coverageNotice || "No relevant leads were found; try a wider area."}${expansion} ${providerStatus}`; window.dispatchEvent(new CustomEvent("danzstak:venue-search-results", { detail:data })); } catch (error) { status.textContent = error.name === "AbortError" ? "The search took too long. Try a city and country." : error.message; } finally { clearTimeout(timer); } }
  // Gigs near home (owner 2026-12-03: "hometown gigs should go up above tours", "if they're hometown to say Wichita Kansas
  // … it should find gigs within 100 miles"): one tap searches clubs within 150 miles of the home city (owner: "150 mi is good that's a two hour drive") typed above.
  const homeFind = document.getElementById("bookingHomeFind"), homeStatus = document.getElementById("bookingHomeStatus"), homeCity = document.getElementById("startCity");
  homeFind?.addEventListener("click", () => {
    const city = String(homeCity?.value || "").trim();
    if (!city) { homeStatus.textContent = "Add your home city above first."; homeCity?.focus(); return; }
    homeStatus.textContent = "";
    query.value = `clubs in ${city}`;
    form.closest("section")?.scrollIntoView({ block: "start", behavior: "smooth" });
    search(0, 150, false);
  });
  window.addEventListener?.("danzstak:booking-selection", syncQuickSelectionButtons);
  form.addEventListener("submit", event => { event.preventDefault(); const value = query.value.trim(); if (isRouteRequest(value) && handOffRouteRequest(value)) return; radiusMiles = 25; search(0, radiusMiles, false); }); more.addEventListener("click", () => hasMore ? search(page + 1, radiusMiles, true) : canExpand && search(0, Math.min(150, radiusMiles + 25), true));
})();
