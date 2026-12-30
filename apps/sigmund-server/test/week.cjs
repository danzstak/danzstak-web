"use strict";
// A made-up week of posts for the checks of Sigmund's window (docs/tasks/92-sigmund-window.md): the answers DanzStak's own week gives, with no Facebook and no model.
module.exports = ({ planned = false, page = { name: "Wrecking Hymn", week: true }, words = {}, clock = Date.now } = {}) => {
  const day = 86400000, asked = [], state = { page, fail: null, plan: null, cards: [] }; let writes = 0;
  const say = { topic: ["Friday at the Kesselhaus", "Sound check", "The day after"], shot: ["The band on stage, close up", "The desk or the drums, before doors", ""], ask: ["Who's opening, and when are doors?", "What went wrong at sound check?", "How did it go?"], text: "Friday we're back at the Kesselhaus. Rust Choir open, doors at eight.", ...words };
  const make = who => { state.plan = { facebook: { low: 3, high: 3 }, instagram: null, who, point: "", said: "3", say: "", held: false }; state.cards = say.topic.map((topic, n) => ({ id: `c${n}`, at: new Date(clock() + (n + 2) * day).toISOString(), topic, shot: say.shot[n], ask: say.ask[n], who: who === "each" ? n % 2 ? "band" : "sigmund" : who, state: "open", text: "", said: "", credit: "", facts: "", file: "" })); };
  if (planned) make("sigmund"); const shown = (more = {}) => ({ status: 200, data: { plan: state.plan, cards: state.cards.map(({ file, ...card }) => ({ ...card, photo: Boolean(file), past: Date.parse(card.at) < clock() })), ...more } });
  const work = async (_, body) => {
    asked.push(body); if (state.fail) { const fail = state.fail; state.fail = null; return fail; } if (body.do === "page") return { status: 200, data: { available: true, page: state.page } }; if (body.do === "photo") return { status: 200, data: { file: `kept-${asked.length}` } }; 
    // A message to somebody (test-sigmund-laptop-tells.cjs holds the real thing): where, what, gone; bad news waits.
    const words = globalThis.sigmundServer?.WORDS?.[body.language] || {}, tell = (answer, more) => ({ status: 200, data: { answer, tell: { go: [], places: [], wait: false, ...more } } });
    if (body.do === "tell-send") return tell(`Sent: ${body.text}`); if (body.do === "say" && /^tell sfscoop on/.test(body.question)) return tell(words.tl_ask, { places: ["DanzStak", "Instagram", "Facebook"], wait: true }); if (body.do === "say" && body.question === "DanzStak") return tell(words.tl_what, { wait: true });
    if (body.do === "say" && /^say hey/.test(body.question)) return tell(`Sent: ${body.question}`); if (body.do === "say" && /show is off$/.test(body.question)) return tell("The show is off.", { go: [{ id: "a1", name: "SFScoop", label: "Send it", text: "The show is off." }], wait: true });
    if (body.do === "say") return { status: 200, data: { answer: "Eight of ten clubs answer in a week." } };
    if (body.do === "board") return { status: 200, data: { coming: state.page && !state.page.check ? [{ at: new Date(clock() + 3 * day).toISOString(), text: "New EP on Valentine's Day" }] : null, shows: [{ date: "2027-02-14", place: "Kesselhaus, Berlin" }], making: true } };
    if (body.do === "show") return shown(); if (body.do === "set") { if (!/\d/.test(body.said)) return { status: 400, data: { error: "How many a week? Write a number, like 3." } }; make(body.who); return shown(); } if (body.do === "next") { make(state.plan.who); return shown(); }
    const card = state.cards.find(one => one.id === body.id); if (!card) return { status: 409, data: { error: "This card has changed. Open it again." } };
    if (body.do === "write") { if (!body.file && !body.keep && !body.wordsOnly) return shown({ stuck: { id: card.id, say: "Send me a photo first." } }); writes += 1; Object.assign(card, { state: "ready", text: body.change ? `${say.text} (${writes})` : say.text, facts: body.facts || "", file: body.file || (body.keep ? card.file : "") }); return shown(); }
    if (body.do === "yes") { Object.assign(card, { state: "up", text: body.text, at: body.at }); return shown(); } if (body.do === "back") { card.state = "ready"; return shown(); } if (body.do === "made") { card.state = "made"; return shown(); } if (body.do === "who") { card.who = card.who === "band" ? "sigmund" : "band"; return shown(); }
    if (body.do === "skip") { state.cards = state.cards.filter(one => one !== card); return shown(); } return { status: 409, data: { error: "That photo can't be opened. Send it again." } };
  };
  return { work, asked, state };
};
