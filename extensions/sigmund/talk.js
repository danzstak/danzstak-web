"use strict";
// Sigmund opens to his chat (owner 27 Dec 2026: 'sigmund should open to a chat bot. "what we doing today"'). The member types, background.js asks
// DanzStak through a tab of the member's own, and the answer waits in session memory, so closing this window loses nothing. Everything he can do on the
// open page sits under it, one tap away. Before the member agreed there is no chat: popup-form.js asks for that first.
void (async () => {
  const WORDS = {"it": {"What we doing today?": "Che facciamo oggi?", "Type to Sigmund": "Scrivi a Sigmund", "Send": "Invia", "Fill in this form": "Compila questo modulo", "Save this gig": "Salva questa data", "Find me a gig": "Trovami una data", "What should I do next?": "Cosa faccio adesso?", "Tools for this page": "Strumenti per questa pagina", "Thinking…": "Ci penso…", "Here you go. It's just below.": "Ecco, è qui sotto.", "Log in to DanzStak, then ask me again.": "Accedi a DanzStak, poi chiedimelo di nuovo.", "Open DanzStak": "Apri DanzStak", "I couldn't get through. Try again.": "Non sono riuscito a collegarmi. Riprova.", "Sources": "Fonti", "Open the form": "Apri il modulo", "Open the full chat": "Apri la chat completa", "Forget this chat": "Dimentica questa chat", "You": "Tu", "You're at {site}. Pick a song.": "Sei su {site}. Scegli una canzone.", "Open the chat": "Apri la chat", "Which song?": "Quale canzone?"}, "fr": {"What we doing today?": "On fait quoi aujourd'hui ?", "Type to Sigmund": "Écris à Sigmund", "Send": "Envoyer", "Fill in this form": "Remplis ce formulaire", "Save this gig": "Enregistre cette date", "Find me a gig": "Trouve-moi une date", "What should I do next?": "Je fais quoi maintenant ?", "Tools for this page": "Outils pour cette page", "Thinking…": "Je réfléchis…", "Here you go. It's just below.": "Voilà, c'est juste en dessous.", "Log in to DanzStak, then ask me again.": "Connecte-toi à DanzStak, puis redemande-moi.", "Open DanzStak": "Ouvrir DanzStak", "I couldn't get through. Try again.": "Je n'ai pas réussi à me connecter. Réessaie.", "Sources": "Sources", "Open the form": "Ouvrir le formulaire", "Open the full chat": "Ouvrir le chat complet", "Forget this chat": "Oublier ce chat", "You": "Toi", "You're at {site}. Pick a song.": "Tu es sur {site}. Choisis une chanson.", "Open the chat": "Ouvrir le chat", "Which song?": "Quelle chanson ?"}, "es": {"What we doing today?": "¿Qué hacemos hoy?", "Type to Sigmund": "Escribe a Sigmund", "Send": "Enviar", "Fill in this form": "Rellena este formulario", "Save this gig": "Guarda esta fecha", "Find me a gig": "Encuéntrame una fecha", "What should I do next?": "¿Qué hago ahora?", "Tools for this page": "Herramientas para esta página", "Thinking…": "Pensando…", "Here you go. It's just below.": "Aquí tienes, está justo debajo.", "Log in to DanzStak, then ask me again.": "Inicia sesión en DanzStak y pregúntame otra vez.", "Open DanzStak": "Abrir DanzStak", "I couldn't get through. Try again.": "No he podido conectar. Inténtalo otra vez.", "Sources": "Fuentes", "Open the form": "Abrir el formulario", "Open the full chat": "Abrir el chat completo", "Forget this chat": "Olvidar este chat", "You": "Tú", "You're at {site}. Pick a song.": "Estás en {site}. Elige una canción.", "Open the chat": "Abrir el chat", "Which song?": "¿Qué canción?"}};
  if (!await sigmundAgreed.has()) return;
  const language = String(navigator.language || "en").slice(0, 2), t = text => WORDS[language]?.[text] || text, box = document.getElementById("talk"), main = box.parentElement;
  const el = (tag, className = "", text = "") => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
  const button = (className, text, run) => { const node = el("button", className, text); node.type = "button"; node.addEventListener("click", run); return node; };
  const link = (className, text, href) => { const node = el("a", className, text); node.href = href; node.target = "_blank"; node.rel = "noopener noreferrer"; return node; };
  // His tools, folded away under the chat.
  const tools = el("details", "tools"), inside = el("div", "inside"); for (const part of [...main.children]) if (part !== box && part.id !== "more") inside.append(part); tools.append(el("summary", "", t("Tools for this page")), inside); box.after(tools);
  tools.open = sessionStorage.getItem("tools") === "1"; tools.addEventListener("toggle", () => sessionStorage.setItem("tools", tools.open ? "1" : "")); // a tool that draws him again (Forget) finds them as they were
  const show = id => { tools.open = true; document.getElementById(id).scrollIntoView({ block: "start" }); };
  const log = el("ol", "log"), form = el("form", "type"), input = el("textarea"), send = el("button", "go", t("Send")), chips = el("div", "acts"), foot = el("div", "acts");
  log.setAttribute("aria-live", "polite"); input.rows = 2; input.maxLength = 1000; input.placeholder = t("Type to Sigmund"); input.setAttribute("aria-label", t("Type to Sigmund")); send.type = "submit"; form.append(input, send);
  const here = { form: /\b(fill(?: ?(?:out|in|up))?|(?:do|finish|complete)(?= (?:this|the) form)|apply|compil\w*|rempli\w*|rellen\w*)\b[^?]*\b(this|here|form|questo|qui|modulo|ce|ici|formulaire|este|aquí|formulario)\b/i };
  // "Register Dog of Hades", or "fill in this form", on a site he knows the sheet for: he opens beside the page and starts. Chrome allows that only straight from the tap or Enter.
  const REGISTER = /^(?:(?:please|can you|per favore|s'il te pla[iî]t|por favor),? )?(?:register|registra|iscrivi|enregistre|inscris|d[eé]clare|fill ?(?:in|out)|compila|remplis|rellena)\s+(?:(?:the|my|la|il|le|ma|mi) (?:song|track|canzone|brano|chanson|titre|canci[oó]n|tema) )?["“«]?\s*(.+?)\s*["”»]?(?:\s+(?:with|at|on|in|to|con|su|presso|chez|sur|à|en)\s+(?:the )?(?:bmi|tune ?core(?: publishing)?|sound ?exchange|mlc))?\s*[.!]*$/i;
  const wanted = text => here.form.test(text) ? "" : /^(me|myself|my account|mi|moi|yo|(?:(?:all |the |my )*(?:songs?|tracks?|music)))$/i.test(REGISTER.exec(text)?.[1] || "") ? "" : REGISTER.exec(text)?.[1] ?? null;
  function beside(text) {
    const song = globalThis.sigmundSheet ? wanted(text.trim()) : null; if (song === null) return false; globalThis.sigmundSheet(song, () => show("form")); return true; // popup-form.js opens him
  }
  const fillHere = () => { if (beside("fill in this form")) return; show("form"); document.querySelector("#form [data-fill]")?.click(); };
  const WAIT = 75000; let turns = [], since = 0, timer = 0, chat = null;
  const busy = () => since > 0 && Date.now() - since < WAIT;
  function draw() {
    log.replaceChildren(...turns.map(turn => {
      const row = el("li", turn.role === "member" ? "me" : "him"); if (turn.role === "member") { const who = el("span", "who", `${t("You")}: `); row.append(who); } row.append(el("p", "", turn.known ? t(turn.text) : turn.text));
      if (turn.login) row.append(link("go", t("Open DanzStak"), "https://danzstak.com/")); if (turn.form) row.append(link("go", t("Open the form"), turn.form));
      if (turn.sources?.length) { const from = el("details"), list = el("ul"); for (const source of turn.sources) { const line = el("li"); line.append(link("text", source.title, source.url)); list.append(line); } from.append(el("summary", "", t("Sources")), list); row.append(from); } return row;
    }), ...(busy() ? [el("li", "him small", t("Thinking…"))] : []));
    log.hidden = !turns.length && !busy(); chips.hidden = turns.length > 0; forget.hidden = !turns.length; send.disabled = busy(); log.scrollTop = log.scrollHeight; if (turns.length && turns.at(-1).role !== "member") log.lastElementChild.scrollIntoView({ block: "nearest" });
    clearTimeout(timer); if (busy()) timer = setTimeout(draw, WAIT - (Date.now() - since) + 100);
  }
  const say = (question, text) => chrome.storage.session.set({ talk: [...turns, { role: "member", text: question }, { role: "sigmund", text, known: true }].slice(-30) });
  async function ask(question) {
    const text = question.trim(); if (!text || beside(text) || busy()) return; input.value = "";
    if (here.form.test(text)) { await say(text, "Here you go. It's just below."); fillHere(); return; } // his tool on this page: no question used
    if (sigmundUpdate.asked(text)) { await say(text, await sigmundUpdate.said()); return; } // about his own version: no question used either
    const fresh = Boolean(chat) && !chat.open; if (chat) chat.open = true; // asked here, so the old talk about something else stays out of it
    void chrome.runtime.sendMessage({ type: "talk", ...(fresh ? { fresh } : {}), question: text, language: WORDS[language] ? language : "en" }).catch(() => {});
  }
  form.addEventListener("submit", event => { event.preventDefault(); void ask(input.value); }); input.addEventListener("keydown", event => { if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); void ask(input.value); } });
  for (const [words, run] of [["Fill in this form", fillHere], ["Save this gig", () => show("gig")], ["Find me a gig", () => ask(t("Find me a gig"))], ["What should I do next?", () => ask(t("What should I do next?"))]]) chips.append(button("quiet", t(words), run));
  const forget = button("quiet", t("Forget this chat"), () => { void chrome.storage.session.remove(["talk", "talking"]); }); foot.append(button("quiet", t("Open the full chat"), () => { void sigmundAsk(); }), forget);
  // On a society's or distributor's page he starts with that page, and the chat waits folded under it (owner's first try at BMI, 1 Jan 2027).
  if (chrome.sidePanel) await sigmundFormReady.catch(() => {}); const start = globalThis.sigmundStart;
  if (start) {
    const pick = (className, text, song) => button(className, text, () => globalThis.sigmundSheet(song, () => show("form"))), songs = el("div", "acts"); songs.append(...start.songs.slice(0, 8).map(song => pick("go", song, song)), pick(start.songs.length ? "quiet" : "go", t("Which song?"), ""));
    chat = el("details"); chat.append(el("summary", "", t("Open the chat")), log, chips, foot); box.append(el("h1", "", t("You're at {site}. Pick a song.").replace("{site}", start.site)), songs, chat, form);
  } else box.append(el("h1", "", t("What we doing today?")), log, chips, form, foot);
  const read = async () => { const kept = await chrome.storage.session.get(["talk", "talking"]); turns = Array.isArray(kept.talk) ? kept.talk : []; since = Number(kept.talking) || 0; draw(); };
  chrome.storage.onChanged.addListener((changes, area) => { if (area === "session" && (changes.talk || changes.talking)) void read(); });
  // Handed something over just now, or a form he already filled in here: his tools are open.
  const { message, makeover } = await chrome.storage.session.get(["message", "makeover"]); if (message || makeover) tools.open = true;
  await read(); if (chat && busy()) chat.open = true; await sigmundFormReady; if (document.querySelector("#form .rows")) tools.open = true; if (!tools.open) input.focus();
})();
