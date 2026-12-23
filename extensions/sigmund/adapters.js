"use strict";
// One entry per society's form. `enabled` stays false until BOTH are true and written here with their date:
//   1. the portal's own terms were read and allow a member's browser to fill the form for them;
//   2. the real form was seen, so every selector below is a fact and not a guess.
// While it is false the extension only shows the list to copy from. It can't touch the page: the manifest asks for no
// permission on any society's site.
(root => {
  const adapters = {
    bumastemra: { name: "BumaStemra", portalName: "MijnBumaStemra", portal: "https://mijn.bumastemra.nl", enabled: false, termsReadOn: "", formSeenOn: "", show: {}, row: "", track: {}, addRow: "" },
    bmi: { name: "BMI", portalName: "BMI Live", portal: "https://www.bmi.com/special/bmi_live", enabled: false, termsReadOn: "", formSeenOn: "", show: {}, row: "", track: {}, addRow: "" }
  };
  if (typeof module === "object" && module.exports) module.exports = adapters; else root.sigmundAdapters = adapters;
})(typeof self === "undefined" ? this : self);
