"use strict";
// Sigmund Posts, in Chrome's side panel: one box to say what to post and when, the posts to read and change, one Yes, Coming up with Move
// and Delete, and Clean up my Page. Everything goes through the member's own DanzStak tab (desk.js, bridge.js) and their connected Page.
// Facebook's own pages are never read or pressed.
(async () => {
  const { el, button, t, lang } = postsWords;
  const main = document.getElementById("panel"), say = document.getElementById("say");
  const MOST = 3, SOONEST = 10 * 60000, LATEST = 30 * 86400000;
  const FAILED = "That didn't work. Nothing new was put on Facebook. Try again.", UNSURE = "No answer came back. Look at Coming up and at your Page before you try again.";
  const tell = text => { say.textContent = text; };
  const row = (...nodes) => { const box = el("div", "acts"); box.append(...nodes); return box; };
  const labelled = (name, control) => { const label = el("label", "ask", name); label.append(control); return label; };
  const onDanzStak = name => { const link = el("a", "text", name); link.href = "https://danzstak.com/facebook-page.html"; link.target = "_blank"; link.rel = "noopener noreferrer"; return link; };

  if (!await postsAgreed.has()) { postsConsent.ask(main, () => location.reload()); return; }
  // The yes taken back in another window stops this one too.
  chrome.storage.onChanged.addListener(changes => { if (changes.agreed && !changes.agreed.newValue) { postsDesk.close(); location.reload(); } });
  addEventListener("pagehide", postsDesk.close);

  // Days and times on the member's own clock.
  const day = when => new Intl.DateTimeFormat(navigator.language, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" }).format(new Date(when));
  const local = when => { const at = new Date(when); return new Date(at.getTime() - at.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const clock = when => { const box = el("input"); box.type = "datetime-local"; box.min = local(Date.now() + SOONEST + 60000); box.max = local(Date.now() + LATEST - 60000); if (when) box.value = local(when); return box; };
  const moment = box => { const at = box.value ? new Date(box.value).getTime() : 0; return at >= Date.now() + SOONEST && at <= Date.now() + LATEST ? new Date(at).toISOString() : ""; };

  const title = el("h1", "", t("Sigmund Posts")), form = el("div"), made = el("div"), sound = el("div"), later = el("div");
  let instagram = "", addInstagram = false, mayAddPictures = false, pictures = [], busy = false, started = false, limit = () => {};

  // One question at a time, through the member's own DanzStak tab. null: it was already said why.
  const stop = (text, ...more) => { tell(""); main.replaceChildren(title, el("p", "", text), ...more, button("go", t("Try again"), () => location.reload()), postsConsent.more()); };
  const unsent = text => { if (started) tell(t(text)); else stop(t(text)); return null; };
  const connect = () => stop(t("Connect your Facebook Page on DanzStak first, then tap Try again here."), onDanzStak(t("Open it on DanzStak")));
  async function ask(action, more = {}, shots = []) {
    if (!navigator.onLine) return unsent("You're offline, so nothing was sent. Try again when you're back online.");
    try { await postsDesk.open(); } catch { return unsent("DanzStak didn't open, so nothing was sent. Try again."); }
    const answer = await postsDesk.ask({ language: lang, ask: { action, ...more }, pictures: shots });
    if (answer?.status === 401) { postsDesk.show(); stop(t("Log in to DanzStak in the tab that just opened, then tap Try again here.")); return null; }
    if (answer?.data?.reconnect) { connect(); return null; }
    return answer || { status: 0, data: {} };
  }
  async function working(text, run, lost = FAILED) {
    if (busy) return;
    busy = true; main.setAttribute("aria-busy", "true"); for (const node of main.querySelectorAll("button")) node.disabled = true; tell(text);
    try { await run(); } catch { tell(t(lost)); }
    busy = false; main.removeAttribute("aria-busy"); for (const node of main.querySelectorAll("button")) node.disabled = false; limit();
  }
  const wrong = ({ status, data }, other = FAILED) => tell(
    status === 429 ? data.error || t("You've used today's questions. They come back tomorrow.")
      : /^Facebook didn't answer/.test(data.error) ? t("Facebook didn't answer. Look at your Page before you try again.")
        : t(data.error || other));

  // The one box, the pictures, two buttons.
  const what = el("textarea");
  function box(name) {
    const starter = t("3 posts for the coming week, at 6 p.m., about my music."), shots = el("div", "acts"), files = el("input"), choose = el("label", "quiet choose", t("Add pictures"));
    what.rows = 4; what.maxLength = 1000; what.value = starter;
    files.type = "file"; files.accept = "image/jpeg,image/png,image/webp"; files.multiple = true; choose.append(files);
    limit = () => { files.disabled = busy || pictures.length >= MOST; choose.classList.toggle("off", files.disabled); };
    const draw = () => {
      shots.replaceChildren(...pictures.map((picture, at) => {
        const node = button("photo", "", () => { pictures.splice(at, 1); draw(); }), image = el("img");
        image.src = picture; image.alt = ""; node.setAttribute("aria-label", t("Take out picture {n}", { n: at + 1 })); node.append(image, el("span", "small", "✕")); return node;
      })); limit();
    };
    files.addEventListener("change", async () => {
      tell("");
      for (const file of [...files.files].slice(0, MOST - pictures.length)) { try { pictures.push(paint(await createImageBitmap(file))); } catch { tell(t("That picture couldn't be opened. Use a JPG, PNG or WebP.")); } }
      files.value = ""; draw();
    });
    const places = instagram ? [el("p", "", t("Instagram: @{name}", { name: instagram }))] : addInstagram ? [el("p", "small", t("Want these on Instagram too? Add it on DanzStak, then open this again.")), onDanzStak(t("Add Instagram on DanzStak"))] : [];
    const adding = mayAddPictures ? [choose, el("p", "small", t("Up to 3 pictures. Only ones you may use.")), shots]
      : [el("p", "small", t("Adding pictures isn't open to your account yet. Instagram needs a picture on every post, so these posts go to Facebook only."))];
    form.replaceChildren(el("p", "", t("Connected: {name}", { name })), ...places, labelled(t("What should Sigmund post, and when?"), what), ...adding,
      button("go", t("Write the posts"), write), button("quiet", t("Clean up my Page"), () => tidy(what.value.trim() === starter ? "" : what.value.trim())),
      el("p", "small", t("What you type, your pictures, your EPK and your Page's words go to DanzStak's AI. Each go uses one of today's questions. Nothing on Facebook changes until you say yes.")));
    draw();
  }
  // A picture as Facebook takes it: a JPG no wider or taller than 2048. Instagram takes 320 to 1440 wide and between 4:5 and 1.91:1: a longer or
  // wider picture gets white at its sides, never a cut.
  function paint(image) {
    const sheet = el("canvas"), pen = sheet.getContext("2d");
    const wideAs = instagram ? Math.max(image.width, image.height * 0.8) : image.width, highAs = instagram ? Math.max(image.height, image.width / 1.9) : image.height;
    const scale = instagram ? Math.min(Math.max(1, 320 / wideAs), 1440 / wideAs) : Math.min(1, 2048 / Math.max(image.width, image.height));
    sheet.width = Math.max(1, Math.round(wideAs * scale)); sheet.height = Math.max(1, Math.round(highAs * scale));
    const across = Math.round(image.width * scale), down = Math.round(image.height * scale);
    pen.fillStyle = "#fff"; pen.fillRect(0, 0, sheet.width, sheet.height); pen.drawImage(image, Math.round((sheet.width - across) / 2), Math.round((sheet.height - down) / 2), across, down);
    return sheet.toDataURL("image/jpeg", 0.88);
  }
  function write() {
    const want = what.value.trim(); if (want.length < 3) { what.focus(); tell(t("Tell Sigmund what to post first.")); return; }
    return working(t("Sigmund is writing"), async () => {
      const used = [...pictures], answer = await ask("plan", { want, zone: Intl.DateTimeFormat().resolvedOptions().timeZone }, used); if (!answer) return;
      if (answer.status !== 200 || !Array.isArray(answer.data.posts)) { wrong(answer); return; }
      tell(""); voice(answer.data.voice, answer.data.learned === true); review(answer.data, used); made.scrollIntoView({ block: "start" });
    });
  }

  // How the member sounds, as Sigmund worked it out from their own posts: theirs to read, change or empty.
  function voice(text, open = false) {
    if (!text && !sound.childElementCount) return;
    const piece = el("details", "piece"), words = el("textarea"), name = t("How Sigmund thinks you sound");
    piece.open = open; words.rows = 4; words.maxLength = 400; words.value = text || ""; words.setAttribute("aria-label", name);
    const save = button("quiet", t("Save how I sound"), () => working("", async () => {
      const answer = await ask("voice", { text: words.value.trim() }); if (!answer) return; if (answer.status !== 200) { wrong(answer); return; }
      words.value = answer.data.voice; tell(t(answer.data.voice ? "Saved. Your next posts will sound like that." : "Emptied. Sigmund works it out again with your next posts."));
    }));
    piece.append(el("summary", "", name), el("p", "small", t("He writes your posts this way. If it's wrong, change it. Empty it and he works it out again from your own posts and your EPK.")), words, save); sound.replaceChildren(piece);
  }

  // Each post to read and change; one Yes for all of them.
  function review(found, used, note = "") {
    let posts = found.posts.map(post => ({ ...post })); if (!posts.length) { made.replaceChildren(el("h2", "", t("Read these")), el("p", "", found.say)); return; }
    const list = el("div"), yes = button("go", "", schedule);
    const count = () => { yes.textContent = t(posts.length === 1 ? "Yes, schedule 1 post" : "Yes, schedule {n} posts", { n: posts.length }); [...list.children].forEach((card, at) => { card.firstChild.textContent = t("Post {n}", { n: at + 1 }); }); };
    const picker = (options, value, picked) => { const pick = el("select"); for (const [key, name] of options) { const option = el("option", "", name); option.value = key; pick.append(option); } pick.value = value; pick.addEventListener("change", () => picked(pick.value)); return pick; };
    for (const post of posts) {
      const card = el("div", "card"), words = el("textarea"), when = clock(post.at);
      words.rows = 6; words.maxLength = 2000; words.value = post.text; words.addEventListener("input", () => { post.text = words.value; }); post.when = when;
      card.append(el("h3"), labelled(t("Day and time"), when), labelled(t("Words"), words));
      if (used.length) {
        const image = el("img", "shown"), show = () => { image.hidden = !post.picture; if (post.picture) image.src = used[post.picture - 1]; }; image.alt = ""; show();
        card.append(labelled(t("Picture"), picker([["0", t("No picture")], ...used.map((picture, at) => [String(at + 1), t("Picture {n}", { n: at + 1 })])], String(post.picture), value => { post.picture = Number(value); show(); })), image);
      }
      if (instagram && mayAddPictures) {
        post.where ||= post.picture ? "both" : "facebook";
        card.append(labelled(t("Where"), picker([["both", t("Facebook and Instagram")], ["facebook", t("Only Facebook")], ["instagram", t("Only Instagram")]], post.where, value => { post.where = value; })));
      }
      card.append(button("quiet", t("Leave this one out"), () => { posts = posts.filter(other => other !== post); card.remove(); if (posts.length) count(); else made.replaceChildren(); })); list.append(card);
    }
    async function schedule() {
      const ready = posts.map(post => ({ text: post.text.trim(), at: moment(post.when), picture: post.picture, ...(post.where ? { where: post.where } : {}) })), bad = ready.findIndex(post => !post.text || !post.at);
      if (bad >= 0) { tell(t("Give every post some words, and a time 10 minutes to 30 days ahead.")); posts[bad].when.focus(); return; }
      if (ready.some(post => post.where && post.where !== "facebook" && !post.picture)) { tell(t("Instagram needs a picture on every post.")); return; }
      await working(t("Sigmund is scheduling. Keep this open."), async () => {
        const answer = await ask("schedule", { plan: found.plan, posts: ready }); if (!answer) return;
        if (answer.status !== 200) { wrong(answer, UNSURE); if (!answer.status) await refresh(); return; }
        const left = answer.data.done.filter(item => !item.ok).map(item => ({ ...ready[item.index], ...(item.missed ? { where: item.missed } : {}) })), numbers = { n: ready.length - left.length, all: ready.length };
        if (Array.isArray(answer.data.coming)) coming(answer.data.coming);
        tell(ready.some(post => post.where && post.where !== "facebook") ? `${t("{n} of {all} scheduled.", numbers)} ${t("Facebook puts its posts up at their time. DanzStak sends the Instagram ones, up to a few minutes after.")}` : t("{n} of {all} scheduled. Facebook puts them up at their time.", numbers));
        if (!left.length) made.replaceChildren();
        else if (answer.data.plan) review({ plan: answer.data.plan, say: "", posts: left }, used, t("These didn't go through. You can try them again."));
        else made.replaceChildren(el("p", "", t("These may not have gone through. Look at your Page on Facebook before you try again.")), ...left.map(post => el("p", "preview", post.text)));
        (left.length ? made : later).scrollIntoView({ block: "start" });
      }, UNSURE);
    }
    made.replaceChildren(el("h2", "", t("Read these")), ...(note || found.say ? [el("p", "", note || found.say)] : []), el("p", "small", t("Change any word, day or time. Nothing goes up until you say yes.")), list, yes); count();
  }

  // What is waiting to go up: each one moved or taken off by itself.
  function coming(list) {
    const change = (action, more, done) => working("", async () => {
      const answer = await ask(action, more); if (!answer) return; if (Array.isArray(answer.data.coming)) coming(answer.data.coming);
      if (answer.status === 200) tell(t(done)); else wrong(answer, UNSURE);
    }, UNSURE);
    const pieces = list.map(post => {
      const piece = el("details", "piece"), when = clock(post.at); let sure = false;
      const save = button("quiet", t("Save the new time"), () => { const at = moment(when); if (!at) { tell(t("Facebook takes a post 10 minutes to 30 days ahead. Pick another time.")); return; } return change("move", { id: post.id, at }, "Moved."); });
      const gone = button("quiet", t("Delete it"), () => { if (!sure) { sure = true; gone.textContent = t("Tap again to delete"); return; } return change("cancel", { id: post.id }, "Deleted."); });
      piece.append(el("summary", "", `${day(post.at)}${post.place === "instagram" ? " · Instagram" : ""}`), el("p", "preview", post.text || t("(a post without words)")),
        ...(post.failed ? [el("p", "", t("This one may not have gone up. Look at Instagram, then delete it here.")), gone] : [labelled(t("Move it"), when), row(save, gone)]));
      return piece;
    });
    later.replaceChildren(el("h2", "", t("Coming up")), ...(pieces.length ? pieces : [el("p", "small", t("Nothing is scheduled."))]));
  }
  const refresh = async () => { const answer = await ask("coming"); if (answer?.status === 200) coming(answer.data.coming); };

  // The clean-up: every change with a tick, before and after, one Yes. Deleting a double starts unticked.
  const NAMES = { about: "The line under your name", description: "About", pinned: "Post to pin" }, nameOf = id => NAMES[id] ? t(NAMES[id]) : t("Post {n}", { n: id.slice(4) });
  const tidy = want => working(t("Sigmund is looking at your Page"), async () => {
    const answer = await ask("look", { goal: "", want: want || t("Clean up my Page"), epk: "own" }); if (!answer) return; if (answer.status !== 200 || !Array.isArray(answer.data.changes)) { wrong(answer); return; }
    tell("");
    const found = answer.data, on = new Set(found.changes.map(item => item.id)), gone = new Set(), yes = button("go", "", apply);
    const count = () => { const n = on.size + gone.size; yes.textContent = t(n === 1 ? "Yes, make 1 change" : "Yes, make {n} changes", { n }); };
    const ticked = (set, id, name) => { const label = el("label", "tick"), tick = el("input"); tick.type = "checkbox"; tick.checked = set.has(id); tick.addEventListener("change", () => { if (tick.checked) set.add(id); else set.delete(id); count(); }); label.append(tick, el("span", "", name)); return label; };
    const now = item => "before" in item ? t("Now: {text}", { text: item.before || t("Nothing yet") }) : item.on ? t("Goes up {date}", { date: day(item.on) }) : t("Goes up right away");
    const cards = found.changes.map(item => {
      const card = el("div", "card"), words = el("textarea"); words.rows = item.id === "about" ? 3 : 6; words.maxLength = item.id === "about" ? 100 : 2000; words.value = item.text; words.setAttribute("aria-label", nameOf(item.id));
      words.addEventListener("input", () => { item.text = words.value; }); card.append(ticked(on, item.id, nameOf(item.id)), el("p", "small", now(item)), words); return card;
    });
    const short = at => new Intl.DateTimeFormat(navigator.language, { day: "numeric", month: "long" }).format(new Date(`${at}T12:00:00`));
    const doubles = found.doubles.map(item => { const card = el("div", "card"); card.append(ticked(gone, item.id, t("Delete this double, from {date}", { date: short(item.at) })), el("p", "small", item.text)); return card; });
    async function apply() {
      if (!on.size && !gone.size) { tell(t("Tick at least one change.")); return; }
      await working(t("Sigmund is changing your Page. Keep this open."), async () => {
        const result = await ask("apply", { plan: found.plan, changes: found.changes.filter(item => on.has(item.id)).map(({ id, text }) => ({ id, text })), remove: [...gone] }); if (!result) return; if (result.status !== 200) { wrong(result, UNSURE); return; }
        const { done, undo } = result.data, missed = done.filter(item => !item.ok), whatOf = id => found.changes.some(change => change.id === id) ? nameOf(id) : found.doubles.find(post => post.id === id)?.text || "";
        made.replaceChildren(el("h2", "", t("{n} of {all} done.", { n: done.length - missed.length, all: done.length })), ...missed.map(item => el("p", "", t("Not done: {what}", { what: whatOf(item.id) }))), ...(undo ? [takeBack()] : [])); tell(""); await refresh();
      }, UNSURE);
    }
    count(); made.replaceChildren(el("h2", "", t("What Sigmund will change")), ...(found.first ? [el("p", "", found.first)] : []), el("p", "small", t("Untick what you don't want and change any word. Nothing happens until you say yes. A deleted post can't come back.")), ...cards, ...doubles, yes); made.scrollIntoView({ block: "start" });
  });
  const takeBack = () => button("quiet", t("Take back the last changes"), () => working("", async () => {
    const answer = await ask("undo"); if (!answer) return; if (answer.status !== 200) { wrong(answer, UNSURE); return; }
    made.replaceChildren(); tell(t(answer.data.failed ? "Some of it couldn't be taken back. Look at your Page." : "Taken back.")); await refresh();
  }, UNSURE));

  main.replaceChildren(title, postsConsent.more()); tell(t("Opening your DanzStak"));
  try {
    const answer = await ask("status"); if (!answer) return; tell("");
    if (answer.status !== 200) { stop(t(FAILED)); return; }
    if (!answer.data.available) { stop(t("Connecting a Facebook Page isn't on for your account yet.")); return; }
    const { page, undo, pictures: open } = answer.data; if (!page) { connect(); return; }
    mayAddPictures = open === true; instagram = page.instagram?.name || ""; addInstagram = Boolean(page.addInstagram) && mayAddPictures; started = true;
    box(page.name); voice(page.voice || ""); if (undo) made.append(takeBack());
    main.replaceChildren(title, form, made, sound, later, postsConsent.more()); await refresh();
  } catch { stop(t(FAILED)); }
})();
