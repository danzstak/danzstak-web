"use strict";
// One entry per society's form. `enabled` stays false until BOTH are true and written here with their date:
//   1. the portal's own terms were read and allow a member's browser to fill the form for them;
//   2. the real form was seen, so every selector below is a fact and not a guess.
// While it is false the extension only shows the list to copy from. It can't touch the page: the manifest asks for no
// permission on any society's site.
(root => {
  const adapters = {
    bumastemra: { name: "BumaStemra", portalName: "MijnBumaStemra", portal: "https://mijn.bumastemra.nl", enabled: false, termsReadOn: "", formSeenOn: "", show: {}, row: "", track: {}, addRow: "" },
    // Terms read 22 Dec 2026 (bmi.com/legal/entry/terms_of_use_for_bmi_online_services, updated 19 Oct 2026): section 3 bars
    // "robots, scrapers, framing mechanisms or similar devices". Stays off until BMI says yes in writing.
    bmi: { name: "BMI", portalName: "BMI Live", portal: "https://www.bmi.com/special/bmi_live", enabled: false, termsReadOn: "", formSeenOn: "", show: {}, row: "", track: {}, addRow: "" }
  };
  if (typeof module === "object" && module.exports) module.exports = adapters; else root.sigmundAdapters = adapters;
})(typeof self === "undefined" ? this : self);
