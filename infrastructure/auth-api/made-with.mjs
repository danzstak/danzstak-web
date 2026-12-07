// GROWTH part 2 (owner 2026-12-06: "a plan to get users with out paying fb or google"): one quiet line at the foot of
// every booking pitch email, after the artist's own words and DanzStak's footer, never inside them. The rest of the
// pitch footer is English (the venue's language is unknown), so this line is too.
export const MADE_WITH_PITCH_LINK = "https://danzstak.com/?src=pitch";
export const madeWithPitchLine = () => `Made with DanzStak · build your EPK free: ${MADE_WITH_PITCH_LINK}`;
export function pitchFooter({ artistName, venueName, verified = false }) {
  return `Sent by ${artistName} using DanzStak Tour Manager.${verified ? "\nVerified artist on DanzStak." : ""}\nVenue: ${venueName}\nReply to this email to continue securely in the artist's DanzStak SYNC booking thread.\n\n${madeWithPitchLine()}`;
}
