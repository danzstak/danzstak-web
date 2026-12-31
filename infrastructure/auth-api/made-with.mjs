import { fillMail, mailWords } from "./mail-words.mjs";
// GROWTH part 2 (owner 2026-12-06: "a plan to get users with out paying fb or google"): one quiet line at the foot of
// every booking pitch email, after the artist's own words and DanzStak's footer, never inside them. The whole
// footer is in the language of the email above it (mail-words.mjs).
export const MADE_WITH_PITCH_LINK = "https://danzstak.com/?src=pitch";
export const madeWithPitchLine = language => `${mailWords(language).made} ${MADE_WITH_PITCH_LINK}`;
export function pitchFooter({ artistName, venueName, verified = false, language = "" }) {
  const words = mailWords(language);
  return `${fillMail(words.sent, { act: artistName })}${verified ? `\n${words.verified}` : ""}\n${fillMail(words.venue, { venue: venueName })}\n${words.reply}\n\n${madeWithPitchLine(language)}`;
}
export function replyFooter({ artistName, venueName, language = "" }) { const words = mailWords(language); return `${fillMail(words.from, { act: artistName })}\n${fillMail(words.venue, { venue: venueName })}\n${words.reply}`; }
