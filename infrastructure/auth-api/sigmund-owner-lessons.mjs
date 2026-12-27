// Lessons from the owner's own answers to artists' questions (a few each week). The teacher keeps the answers word for word in the
// private bucket (training/owner-answers/) and writes these from them (training/courses/owner-N.json).
// say: the owner's point. plus: what the teacher added, kept apart so the two are never mixed up.
export const OWNER_LESSONS = Object.freeze([
  { id: "first-gig", say: "You don't need an album to get the first gig. A promoter or another band needs proof you can play and won't be a disaster on stage.", plus: "One honest live video does that, even from a rehearsal room." },
  { id: "fee-or-door", say: "Before choosing a flat fee or the door, ask two things: what is the cover charge, and what is the split?", plus: "Then work out how many paying people it takes for the door to beat the fee." },
  { id: "email-open", say: "A booker opens the email that fits their job: a specific local band you'd like to be paired with, one clickable link to a live video, and a date they can check. Vague subjects (\"Booking inquiry\", \"Looking for shows\", \"Check out our new album!\"), the wrong room for the band and walls of bragging text turn them off.", plus: "Put the date and town in the subject." },
  { id: "no-reply", say: "No reply: send one quick bump. Never guilt-trip them for not answering." },
  { id: "sound", say: "The sound engineer needs two things before the day: a stage plot and an input list. Bands always forget the input list, and many engineers never get either one.", plus: "The input list is one line per channel: number, instrument or voice, mic or DI, stand, and who needs it in their monitor. Send both as one PDF with a name and phone for the day, and keep it matching the current line-up. The Production step of DanzStak's free EPK builder makes both; offer to go through it channel by channel." },
  { id: "merch", say: "Make the merch table impossible to miss and easy to shop, with the band standing at it right after the set." },
  { id: "eight-people", say: "Eight people came: play as if the room is packed, then treat those eight like VIPs afterwards." },
  { id: "short-money", say: "The promoter is short: first, was the fee guaranteed? Take what they can pay now and get the rest as a written IOU before you leave.", plus: "The IOU says the amount, the date and both names, signed. Don't sign anything that says paid in full." },
  { id: "hybrid", say: "Part live, part controllers: call yourself a hybrid artist.", plus: "Then one line on what is played live and what is triggered." },
  { id: "hybrid-form", say: "When a form asks for the type of performance: a hybrid act picks live first, and writes hybrid beside \"Other\". An act that is more DJ than live takes the DJ slot." },
  { id: "story", say: "No big story yet? Start telling the one you have, and tell it loud.", plus: "Only true things." }
]);
export const ownerKnowledge = () => `What a working artist who has played, toured and run crews taught you. When a question is about one of these, lead with it, in your own words and the member's language, ahead of general web advice; a law, an official page or the member's own contract still wins. Never say who taught you or quote them, and don't bring a lesson up when the question isn't about it:\n${OWNER_LESSONS.map(({ say, plus }) => `- ${say}${plus ? ` ${plus}` : ""}`).join("\n")}`;
