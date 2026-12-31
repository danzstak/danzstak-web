"use strict";
// The Royalties page's rules (docs/tasks/69-royalties-page.md): which sign-ups an artist needs, what each form asks, and whether a song is
// ready. Shared by the page, the tests and Sigmund's extension. Facts were read on the date beside them; nothing here submits anything.
(root => {
  // form: the organisation's own sign-up page. fill: may Sigmund's extension fill it (its terms, read on that date).
  const ORGS = {
    ascap: { name: "ASCAP", form: "https://www.ascap.com/join", fill: false, readOn: "2026-12-26" }, // the site refused the reader: terms unread
    bmi: { name: "BMI", form: "https://www.bmi.com/join", fill: false, readOn: "2026-12-22" }, // terms bar "robots, scrapers, framing mechanisms or similar devices"
    soundexchange: { name: "SoundExchange", form: "https://register.soundexchange.com/", fill: true, readOn: "2026-12-26" },
    mlc: { name: "The MLC", form: "https://portal.themlc.com/sign-up", fill: true, readOn: "2026-12-26" },
    songtrust: { name: "Songtrust", form: "https://app.songtrust.com/signup", fill: false, readOn: "2026-12-26" }, // "any robot, spider, or other automatic device, process, or means"
    hfa: { name: "Harry Fox Agency (HFA)", form: "https://account.harryfox.com/apply", fill: false, readOn: "2026-12-26" } // "robots or intelligent agents"
  };
  const blank = () => ({ answers: {}, me: { first: "", last: "", stage: "", label: "", publisher: "", ipi: "", publisherIpi: "", isni: "" }, songs: [] });
  const shareOf = value => Math.round((Number(value) || 0) * 100) / 100;
  // The questions still to ask, in order. A question only comes when an earlier answer makes it matter.
  // An older sheet said only whether they live in the US (spec 98: "Where do you live?" now). "Yes" becomes US; "no" asks again.
  const normal = (answers = {}) => !answers.country && answers.us === "yes" ? { ...answers, country: "US" } : answers;
  const inUS = answers => normal(answers).country === "US";
  function questions(raw) {
    const answers = normal(raw), list = ["wrote", "role", "country"];
    if (answers.role === "performer" || answers.role === "both") list.push("part");
    if (answers.role && answers.role !== "none") list.push("recorded");
    if (answers.wrote === "yes") { list.push("pro", "admin"); if (answers.admin === "no") list.push("way"); }
    return list;
  }
  // ready: every question answered (Services). The sign-ups list needs only the first ones, so an older sheet keeps its list.
  const ready = raw => { const answers = normal(raw); return questions(answers).every(name => answers[name]); };
  const readyForPlan = raw => { const answers = normal(raw); return questions(answers).filter(name => name !== "part" && name !== "recorded").every(name => answers[name] || (name === "country" && answers.us === "no")); }; // "not in the US" still has its list while "Where do you live?" is asked again
  // Every organisation once: "do", "have", "maybe" or "skip", and why.
  function plan(raw) {
    const answers = { ...normal(raw), us: inUS(raw) ? "yes" : "no" };
    if (!readyForPlan(answers)) return [];
    const rows = [], add = (org, state, why) => rows.push({ org, state, why }), wrote = answers.wrote === "yes", alone = answers.admin === "no", self = answers.way === "self";
    if (!wrote) add("pro", "skip", "This one is for songwriters.");
    else if (answers.pro !== "none") add(answers.pro === "other" ? "pro" : answers.pro, "have", "You're with a society already. Register every new song there.");
    else if (answers.us === "yes") { add("ascap", "do", "Pick ASCAP or BMI, not both. It pays songwriters when a song is played in public. Free for songwriters."); add("bmi", "do", "Pick ASCAP or BMI, not both. It pays songwriters when a song is played in public. Free for songwriters."); }
    else add("pro", "do", "Join the songwriters' society in your own country. Ask it what it already collects for you in the United States.");
    if (answers.role === "none") add("soundexchange", "skip", "This one is for performers and owners of recordings.");
    else add("soundexchange", "do", answers.us === "yes" ? "It pays performers and owners of recordings for US digital radio. Free." : "It pays performers and owners of recordings for US digital radio. Free, and you don't have to be a US citizen. If a society at home collects from the US for you, ask it first.");
    if (!wrote) for (const org of ["mlc", "songtrust", "hfa"]) add(org, "skip", "This one is for songwriters.");
    else if (!alone) { add("mlc", "skip", "Your publisher or administrator should register your songs there. Ask them."); add("songtrust", "skip", "You already have someone who does this. Two of them can't claim the same songs."); add("hfa", "skip", "HFA is for writers who look after their own publishing."); }
    else if (self) { add("mlc", "do", "It pays songwriters for US streams and downloads. Free."); add("songtrust", "skip", "You chose to do it yourself."); add("hfa", "maybe", "Only if you want HFA to license your songs in the US: $100 to apply, and it keeps 15%. The MLC pays you without it."); }
    else { add("songtrust", "do", "It registers your songs around the world, The MLC included. $100 once per writer, and it keeps 15% of performance and 20% of other royalties."); add("mlc", "skip", "Songtrust registers your songs there. Don't claim the same songs twice."); add("hfa", "skip", "HFA is for writers who look after their own publishing."); }
    const order = { do: 0, have: 1, maybe: 2, skip: 3 };
    return rows.sort((a, b) => order[a.state] - order[b.state]);
  }
  // What stops a song from being ready, as words the page translates.
  function problems(song) {
    const out = [], total = shareOf(song.writers.reduce((sum, writer) => sum + shareOf(writer.share), 0));
    if (!song.writers.length) out.push(["Add the writers."]);
    else {
      if (song.writers.some(writer => !writer.last)) out.push(["Every writer needs a last name."]);
      if (Math.abs(total - 100) > 0.01) out.push(["The shares add up to {n}%. They have to make 100%.", { n: total }]);
      if (!song.writers.some(writer => writer.role !== "A")) out.push(["Someone has to have written the music."]);
    }
    return out;
  }
  const ROLE = { CA: "Music and words", C: "Music", A: "Words" }, PRO = { ascap: "ASCAP", bmi: "BMI" };
  const mineOf = song => shareOf(song.writers.filter(writer => writer.me).reduce((sum, writer) => sum + shareOf(writer.share), 0));
  const writerName = writer => [writer.first, writer.last].filter(Boolean).join(" ");
  // [label, value, translate the value?] for one organisation. Only what the artist typed; an empty one is left out.
  const DETAILS = {
    ascap: ["name", "stage", "publisher"], bmi: ["name", "stage", "publisher"], pro: ["name", "stage", "publisher"],
    soundexchange: ["role", "name", "stage", "label"], mlc: ["name", "member", "publisher", "pro", "ipi", "publisherIpi", "isni"], songtrust: ["name", "stage", "pro", "ipi"], hfa: ["name", "publisher", "ipi", "publisherIpi"]
  };
  const LABEL = { name: "Legal name", stage: "Artist and band names", label: "Label name", publisher: "Publisher name", ipi: "Your writer IPI", publisherIpi: "Your publisher IPI", isni: "Your ISNI", member: "Member name", pro: "Your society", role: "Register as" };
  const AS = { performer: "Performer", owner: "Sound Recording Copyright Owner", both: "Both (Performer and Sound Recording Copyright Owner)" };
  const details = (org, sheet) => DETAILS[org].map(field => [LABEL[field], field === "name" ? writerName(sheet.me) : field === "member" ? sheet.me.publisher || writerName(sheet.me) : field === "pro" ? PRO[sheet.answers.pro] || "" : field === "role" ? AS[sheet.answers.role] || "" : sheet.me[field] || ""]).filter(([, value]) => value);
  // What only the artist does there. The first three come from each organisation's own pages, read 26 Dec 2026.
  const YOURS = {
    ascap: ["A government ID and a live check of your face", "The writer applies in person. A manager can't do it for you.", "Birth date, address and tax number", "The agreement, and Submit"],
    bmi: ["Birth date, address and tax number", "The agreement, and Submit"], pro: ["ID, tax and bank details", "The agreement, and Submit"],
    soundexchange: ["Photo ID, birth date and gender", "A W-9 or W-8 tax form, or it holds back 24% or 30%", "Bank details and a voided check, or a paper check by mail", "The agreement, and Submit"],
    mlc: ["The check of who you are", "Contact, payment and tax details", "The agreement, and Submit"], songtrust: ["The $100 for each writer", "Payment and tax details", "The agreement, and Submit"],
    hfa: ["The $100 fee, by PayPal", "Payment and tax details, once you're in", "The agreement, and Submit"]
  };
  const SONG = {
    ascap: ["title", "writers", "artist", "iswc"], bmi: ["title", "writers", "artist", "iswc"], pro: ["title", "writers", "artist", "iswc"], soundexchange: ["title", "artist", "isrc", "release", "label", "year"],
    mlc: ["title", "writers", "publisher", "mine", "artist", "isrc", "iswc"], songtrust: ["title", "writers", "artist", "isrc"], hfa: ["title", "writers", "publisher", "mine", "artist", "isrc"]
  };
  // t: the page's translator, for the role and the word IPI's sentence.
  function songRows(org, song, sheet, t = text => text) {
    const value = { title: song.title, artist: song.artist, isrc: song.isrc, iswc: song.iswc, release: song.release, year: song.year, label: sheet.me.label, publisher: sheet.me.publisher, mine: mineOf(song) ? `${mineOf(song)}%` : "",
      writers: song.writers.map(writer => [writerName(writer), t(ROLE[writer.role]), `${shareOf(writer.share)}%`, writer.ipi && `IPI ${writer.ipi}`].filter(Boolean).join(", ")).join("\n") };
    const name = { title: "Song title", artist: "Recorded by", isrc: "ISRC", iswc: "ISWC", release: "Release", year: "Year", label: "Label name", publisher: "Publisher name", mine: "Your share", writers: "Writers" };
    return SONG[org].map(field => [name[field], value[field]]).filter(([, words]) => words);
  }
  const needsWriters = org => org !== "soundexchange";

  // ---- The MLC's bulk file: its columns aren't published, so the artist's own blank copy says what goes where. ----
  const plain = head => String(head || "").toLowerCase().replace(/[^a-z]/g, "").replace(/(number|optional|required)$/g, "");
  const COLUMNS = [
    [/^(primary|work|song|original)?(work|song)?title$/, "title"], [/^iswc$/, "iswc"], [/^writer(last|sur)name$/, "last"], [/^writerfirst(name)?(andmiddlename)?$/, "first"], [/^writeripi(name)?$/, "ipi"], [/^writerrole(code|type)?$/, "role"],
    [/^publisher(name)?$/, "publisher"], [/^publisheripi(name)?$/, "publisherIpi"], [/^collectionshare(percentage)?$/, "mine"], [/^recordingtitle$/, "recording"], [/^recordingartist(name)?$/, "artist"], [/^(recording)?isrc$/, "isrc"]
  ];
  const fieldOf = head => COLUMNS.find(([shape]) => shape.test(plain(head)))?.[1] || "";
  function template(sheets) {
    for (const rows of sheets) for (const row of rows.slice(0, 20)) {
      const fields = row.map(fieldOf); if (!["title", "last", "mine"].every(field => fields.includes(field))) continue;
      return { fields: fields.map((field, at) => fields.indexOf(field) === at ? field : ""), unknown: row.filter((head, at) => /\*/.test(head) && !fields[at]).map(head => head.replace(/\s+/g, " ").trim()) };
    }
    return null;
  }
  const same = title => String(title).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^\p{L}\p{N}]+/gu, "");
  // A cell that starts like a formula stays words in the spreadsheet.
  const cell = value => { const words = String(value ?? "").replace(/[\t\r\n]+/g, " "); return /^[=+\-@]/.test(words) ? `'${words}` : words; };
  // The rows to paste, at most 300 in one file, a title once. left: songs that aren't in it.
  function bulk({ fields }, sheet, most = 300) {
    const files = [[]], left = [], seen = new Set();
    for (const song of sheet.songs) {
      if (problems(song).length || !mineOf(song) || seen.has(same(song.title))) { left.push(song.title); continue; }
      seen.add(same(song.title));
      const rows = song.writers.map((writer, at) => fields.map(field => cell({ last: writer.last, first: writer.first, ipi: writer.ipi, role: writer.role, ...(at ? {} : { title: song.title, iswc: song.iswc, publisher: sheet.me.publisher, publisherIpi: sheet.me.publisherIpi, mine: mineOf(song), recording: song.artist ? song.title : "", artist: song.artist, isrc: song.isrc }) }[field])).join("\t"));
      if (files.at(-1).length + rows.length > most) files.push([]);
      files.at(-1).push(...rows);
    }
    return { files: files.filter(rows => rows.length).map(rows => rows.join("\n")), left };
  }

  // ---- Spec 98 step 1: which of the royalty services fit this artist, and why ----
  // services: the list from assets/royalty-services.js. Each row: { id, state, why, part }.
  //   state: joined, fits, invite, maybe, check, notnow.  part: song, recording, check, abroad, notnow.
  // Never a closed or not-yet service. Never picks between ASCAP and BMI. A writer is in one performing society at a time.
  const ADMINS = ["songtrust", "hfa", "tunecore-publishing", "distrokid-publishing", "symphonic-publishing"];
  const PPL = "ppl-uk";
  function fits(raw, services) {
    const answers = normal(raw), rows = [], seen = new Set(), country = answers.country || "", recorded = answers.recorded || "";
    const writer = answers.wrote === "yes", performer = answers.role === "performer" || answers.role === "both", owner = answers.role === "owner" || answers.role === "both";
    const session = performer && (answers.part === "session" || answers.part === "both"), act = performer && answers.part !== "session";
    const joined = new Set(Array.isArray(answers.joined) ? answers.joined : []), society = answers.society && answers.society !== "none" ? answers.society : answers.pro === "ascap" || answers.pro === "bmi" ? answers.pro : "";
    const hasSociety = Boolean(society) || answers.pro === "other", alone = answers.admin === "no", self = answers.way === "self";
    const usable = service => service.status !== "closed" && service.status !== "notyet";
    const byId = new Map(services.map(service => [service.id, service]));
    const add = (service, state, why, part) => { if (!service || seen.has(service.id) || !usable(service)) return; seen.add(service.id); rows.push({ id: service.id, state: joined.has(service.id) ? "joined" : state, why, part }); };
    const mine = service => service.iso === country && country;
    const asA = service => (writer && service.who.includes("writer")) || (act && service.who.includes("performer")) || (owner && service.who.includes("owner")) || (session && (service.who.includes("session") || service.who.includes("performer")));
    // A service that must have the performer or owner living there doesn't fit someone who doesn't.
    const livesThere = (service, as) => !(service.residents_only || []).includes(as) || mine(service);
    for (const id of joined) add(byId.get(id), "joined", "You've joined.", byId.get(id)?.side === "recording" ? "recording" : "song");
    // Songs: the society. One at a time, so the one they're with is all they see.
    if (writer) {
      if (society) add(byId.get(society), "joined", "You're with this society. Register every new song there.", "song");
      else if (!hasSociety) {
        const homes = services.filter(service => service.group === "society" && service.who.includes("writer") && mine(service) && service.id !== "alltrack").sort((a, b) => a.name.localeCompare(b.name));
        for (const service of homes) {
          if (service.status === "invite") add(service, "invite", "By invitation only.", "song");
          else if (service.status === "check") add(service, "check", "Check its own pages before you join.", "check");
          else add(service, "fits", country === "US" ? "Pick one: ASCAP or BMI. It pays songwriters when a song is played in public." : homes.filter(other => other.status === "open").length > 1 ? "It pays songwriters when a song is played in public. Pick one of these." : "It pays songwriters when a song is played in public.", "song");
        }
        if (country === "US") add(byId.get("alltrack"), "maybe", "Another way in the US: it collects for songs and recordings, for a cut.", "song");
      }
      // The MLC: US streams and downloads of the song.
      const mlc = byId.get("mlc");
      if (!alone) add(mlc, "notnow", "Your publisher or administrator should register your songs there. Ask them first.", "notnow");
      else if (country === "US") add(mlc, self || !answers.way ? "fits" : "notnow", self || !answers.way ? "It pays songwriters for US streams and downloads. Free." : "Your administrator registers your songs there. Don't claim the same songs twice.", self || !answers.way ? "song" : "notnow");
      else add(mlc, "maybe", "Ask your society first. It may already collect this for you.", "abroad");
      // The song side of their own country beyond the society: copies and streams, and the bodies that do both.
      for (const service of services.filter(item => mine(item) && (item.group === "mechanical" || item.group === "everything") && item.who.includes("writer") && !ADMINS.includes(item.id))) add(service, service.status === "check" ? "check" : "fits", service.status === "check" ? "Check its own pages before you join." : "It pays for copies and streams of your songs.", service.status === "check" ? "check" : "song");
      // Administrators collect for a cut. Never two that claim the same songs.
      for (const id of ADMINS) {
        const service = byId.get(id); if (!service) continue;
        if (!alone) add(service, "notnow", "You already have a publisher or administrator. Two can't claim the same songs.", "notnow");
        else if (answers.way === "songtrust" && id === "songtrust") add(service, "fits", "You chose Songtrust: it registers your songs around the world, The MLC included, for a fee and a cut.", "song");
        else if (id === "hfa" && self && country === "US") add(service, "maybe", "Only if you want HFA to license your songs in the US, for a fee and a cut. The MLC pays you without it.", "notnow");
        else add(service, "notnow", self ? "It collects for you, for a cut. Not needed while you register your songs yourself." : "Two can't claim the same songs.", "notnow");
      }
    }
    // Recordings: SoundExchange for the act and the owner, wherever they live. Session players get their own funds instead.
    if (act || owner) add(byId.get("soundexchange"), "fits", country === "US" ? "It pays performers and owners of recordings for US digital radio. Free." : "It pays performers and owners of recordings for US digital radio, and you don't have to live in the US. If a body at home collects from the US for you, ask it first.", "recording");
    for (const service of services.filter(item => mine(item) && (item.side === "recording" || item.side === "both") && item.id !== "soundexchange" && item.group !== "administrator" && item.group !== "platform")) {
      if (!asA(service) || (service.who.includes("session") && !session) || (!service.who.includes("session") && session && !act && !owner && !service.who.includes("performer"))) continue;
      if (service.id === "alltrack") continue; // shown once, under the songs' societies
      add(service, service.status === "check" ? "check" : service.status === "invite" ? "invite" : "fits", service.status === "check" ? "Check its own pages before you join." : service.status === "via" ? "You join it through another body." : service.who.includes("session") ? "It pays session players on recordings." : "It pays for plays of your recordings.", service.status === "check" ? "check" : "recording");
    }
    // Where else: the country the recordings were made in, and the UK's PPL, which pays owners from many countries.
    if (performer || owner) {
      if (recorded && recorded !== "many" && recorded !== country) for (const service of services.filter(item => item.iso === recorded && item.group === "neighbouring" && asA(item))) {
        if (!livesThere(service, act ? "performer" : "owner")) continue;
        add(service, service.status === "check" ? "check" : "maybe", "Your recordings were made there. One place collects for each country, so pick one.", "abroad");
      }
      const ppl = byId.get(PPL), linked = country === "GB" || recorded === "GB" || answers.listed === "yes";
      if (ppl && country !== "GB") {
        if (owner) add(ppl, "maybe", linked && act ? "It may pay you as the owner and as a performer, for plays in the UK." : "It may pay you as the owner, for plays in the UK.", "abroad");
        else if (act && linked) add(ppl, "maybe", "It may pay you as a performer, for plays in the UK.", "abroad");
      }
    }
    const order = { joined: 0, fits: 1, invite: 2, maybe: 3, check: 4, notnow: 5 };
    return rows.sort((a, b) => order[a.state] - order[b.state]);
  }
  // The questions on Services: the UK's list of countries matters only for someone who plays on recordings with no UK tie.
  const asksListed = raw => { const answers = normal(raw); return (answers.role === "performer" || answers.role === "both") && answers.part !== "session" && answers.country !== "GB" && answers.recorded !== "GB"; };
  // Every two-letter country code, for "Where do you live?". Names come from the reader's own language (Intl).
  const COUNTRIES = "AD AE AF AG AI AL AM AO AR AS AT AU AW AZ BA BB BD BE BF BG BH BI BJ BM BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CK CL CM CN CO CR CU CV CW CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FO FR GA GB GD GE GH GI GL GM GN GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VC VE VG VN VU WS XK YE ZA ZM ZW".split(" ");
  // ---- Spec 109 step 1: who owes you, and how to get that money (owner 31 Dec 2026: "who owes and how to get that money"). ----
  // From the sign-ups plan and the sheet only: a place the artist hasn't joined can't be paying for their songs yet. Never an amount:
  // nobody publishes what's waiting until a song is claimed, and DanzStak keeps no money or statements.
  function owes(raw, songs = []) {
    const ready = songs.filter(song => !problems(song).length).map(song => song.title), fix = songs.filter(song => problems(song).length).map(song => song.title);
    const rows = plan(raw).filter(row => row.state === "do" || row.state === "have").map(row => ({ org: row.org, kind: row.state === "do" ? "waiting" : "check", ready, fix: needsWriters(row.org) ? fix : [] }));
    // ASCAP and BMI: pick one, never both, so they are one card with a choice.
    const bmi = rows.find(row => row.org === "bmi" && row.kind === "waiting"), ascap = rows.find(row => row.org === "ascap" && row.kind === "waiting");
    return bmi && ascap ? rows.filter(row => row !== bmi).map(row => row === ascap ? { ...row, or: "bmi" } : row) : rows;
  }
  // "Split equally": whole hundredths that make exactly 100, the leftover cent on the first writers.
  function split(count) {
    const n = Math.max(0, Math.min(20, Math.floor(count))); if (!n) return [];
    const base = Math.floor(10000 / n), extra = 10000 - base * n; return Array.from({ length: n }, (_, at) => (base + (at < extra ? 1 : 0)) / 100);
  }
  const api = { ORGS, owes, split, blank, questions, ready, plan, problems, mineOf, shareOf, writerName, details, yours: org => YOURS[org], songRows, needsWriters, template, bulk, same, ROLE, normal, inUS, fits, asksListed, COUNTRIES };
  if (typeof module === "object" && module.exports) module.exports = api; else root.danzstakRoyalties = api;
})(typeof self === "undefined" ? this : self);
