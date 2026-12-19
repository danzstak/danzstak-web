// Germany, Austria, Switzerland and Liechtenstein (DACH). From the start: "DACH (DE, AT, CH, LI): no cold email until the
// lawyer says yes". Owner 19 Dec 2026: "Lawyer said yes". The hold is off, everywhere at once: the finder reads and checks
// desk addresses there, the Day Verifier and the watch go there, Sigmund's tasks may ask for them, and the outreach mail
// and The Signal's invites may write there. Every send still waits for the owner's yes, as everywhere else.
// To hold them again everywhere at once: set DANZSTAK_DACH_HOLD=on on the function, or change the default here. The
// variable can only turn the hold on, never lift it; the tests of the held path set it.
export const DACH_HOLD = String(process.env.DANZSTAK_DACH_HOLD || "").trim().toLowerCase() === "on";
